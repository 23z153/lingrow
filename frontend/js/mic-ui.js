/* ==========================================================================
   LinGrow AI — MicUI
   Shared microphone control with explicit states:
     idle · denied · unsupported · recording · processing · result · retry
   The waveform is driven by the real microphone volume (WebAudio analyser)
   and animates transform only. The media stream is always released on stop
   or when the view changes (app.js calls MicUI.stopAll() in setView).
   ========================================================================== */

window.MicUI = (function () {
  const BAR_COUNT = 16;
  let active = null; // { stream, ctx, analyser, raf, bars }

  function supported() {
    if (typeof SpeechInput !== 'undefined' && SpeechInput.supported) return true;
    return Boolean(
      (window.SpeechRecognition || window.webkitSpeechRecognition) ||
        (navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
    );
  }

  function barsHtml(count = BAR_COUNT) {
    return `<span class="mic-wave" aria-hidden="true">${Array.from({ length: count })
      .map(() => '<span class="mic-wave__bar"></span>')
      .join('')}</span>`;
  }

  /**
   * HTML for the control. `state` is one of the documented states.
   */
  function markup(state = 'idle', opts = {}) {
    const labels = {
      idle: opts.idleLabel || 'Tap to start recording',
      denied: 'Microphone access is blocked',
      unsupported: 'Speech recognition is not supported in this browser',
      recording: 'Listening… speak clearly',
      processing: 'Processing your speech…',
      result: opts.resultLabel || 'Result ready',
      retry: 'No speech captured',
    };
    const recoveries = {
      denied: 'Allow the microphone in your browser settings, then try again.',
      unsupported: 'Try Chrome or Edge on a device with a microphone.',
      retry: 'Tap the mic and speak a little louder.',
    };
    const label = labels[state] || labels.idle;
    const recovery = recoveries[state] || '';
    const isRecording = state === 'recording';
    const isBusy = state === 'processing';
    const canPress = ['idle', 'retry', 'result'].includes(state);

    return `
      <div class="mic-control" data-mic-state="${state}">
        <div class="mic-control__row">
          <button type="button" class="mic-btn ${isRecording ? 'is-recording' : ''} ${state === 'denied' || state === 'unsupported' ? 'is-blocked' : ''}"
            data-mic-action="${isRecording ? 'stop' : 'start'}"
            ${isBusy ? 'disabled' : ''}
            aria-label="${isRecording ? 'Stop recording' : 'Start recording'}"
            aria-pressed="${isRecording}">
            ${isRecording ? lucide('circle', 22) : lucide('mic', 22)}
          </button>
          <div class="mic-control__text">
            <div class="mic-control__label" role="status" aria-live="polite">${label}</div>
            ${recovery ? `<div class="mic-control__recovery">${recovery}</div>` : ''}
          </div>
          ${isRecording || isBusy ? barsHtml() : ''}
        </div>
        ${isRecording ? '<div class="mic-control__hint">Tap the button again to stop.</div>' : ''}
      </div>`;
  }

  /** Start the real-volume waveform inside the given container element. */
  async function startWaveform(container) {
    stopWaveform();
    if (!container || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, reason: 'unsupported' };
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.name === 'SecurityError');
      return { ok: false, reason: denied ? 'denied' : 'error', error: err };
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const bars = [...container.querySelectorAll('.mic-wave__bar')];

      const draw = () => {
        if (!active) return;
        analyser.getByteFrequencyData(data);
        const step = Math.max(1, Math.floor(data.length / Math.max(1, bars.length)));
        bars.forEach((bar, i) => {
          const value = data[i * step] / 255;
          bar.style.transform = `scaleY(${Math.max(0.12, value)})`;
        });
        active.raf = requestAnimationFrame(draw);
      };

      active = { stream, ctx, analyser, raf: null, bars };
      draw();
      return { ok: true };
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop());
      return { ok: false, reason: 'error', error: err };
    }
  }

  function stopWaveform() {
    if (!active) return;
    try {
      cancelAnimationFrame(active.raf);
    } catch (_) {}
    try {
      active.stream.getTracks().forEach((t) => t.stop());
    } catch (_) {}
    try {
      active.ctx.close();
    } catch (_) {}
    active = null;
  }

  /** Full stop: waveform + speech recognizer. Called on view changes too. */
  function stopAll() {
    stopWaveform();
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening && typeof SpeechInput.stop === 'function') {
      try {
        SpeechInput.stop();
      } catch (_) {}
    }
  }

  /** Map a SpeechInput error into one of the UI states. */
  function classifyError(err) {
    const message = String((err && err.message) || err || '').toLowerCase();
    if (message.includes('not-allowed') || message.includes('permission') || message.includes('denied')) return 'denied';
    if (message.includes('not supported') || message.includes('unsupported')) return 'unsupported';
    return 'retry';
  }

  return { supported, markup, startWaveform, stopWaveform, stopAll, classifyError, barsHtml };
})();
