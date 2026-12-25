/* Real browser speech I/O with automatic local Whisper STT fallback when
   cloud Web Speech API hits network/service restrictions (e.g. Brave, Chromium,
   offline/firewalled environments). */

const CLOUD_BLOCK_STORAGE_KEY = 'lingrow_stt_cloud_blocked_until';
const CLOUD_BLOCK_TTL_MS = 10 * 60 * 1000;

function isCloudSttBlocked() {
  try {
    const until = Number(localStorage.getItem(CLOUD_BLOCK_STORAGE_KEY) || 0);
    return until > Date.now();
  } catch (e) {
    return false;
  }
}

function markCloudSttBlocked() {
  try {
    localStorage.setItem(CLOUD_BLOCK_STORAGE_KEY, String(Date.now() + CLOUD_BLOCK_TTL_MS));
  } catch (e) {}
}

function hasMediaMicSupport() {
  return !!(
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof window !== 'undefined' &&
    (window.AudioContext || window.webkitAudioContext)
  );
}

function downsampleTo16kInt16(floatChunks, sourceRate) {
  let totalLen = 0;
  for (let i = 0; i < floatChunks.length; i += 1) totalLen += floatChunks[i].length;
  if (totalLen === 0) return new Int16Array(0);

  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (let i = 0; i < floatChunks.length; i += 1) {
    merged.set(floatChunks[i], offset);
    offset += floatChunks[i].length;
  }

  const targetRate = 16000;
  if (sourceRate === targetRate) {
    const out = new Int16Array(merged.length);
    for (let i = 0; i < merged.length; i += 1) {
      const s = Math.max(-1, Math.min(1, merged[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.round(merged.length / ratio));
  const out = new Int16Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += merged[j];
      count += 1;
    }
    const avg = count > 0 ? sum / count : merged[Math.min(start, merged.length - 1)];
    const clamped = Math.max(-1, Math.min(1, avg));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

const SpeechInput = {
  supported: !!(
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition || hasMediaMicSupport())
  ),
  recognizer: null,
  listening: false,
  accumulatedFinal: '',
  _explicitStop: false,
  _sessionId: 0,
  _restartTimer: null,
  _lastInterim: '',
  _onEndCallback: null,
  _localStopFn: null,

  _clearRestartTimer() {
    if (this._restartTimer) {
      clearTimeout(this._restartTimer);
      this._restartTimer = null;
    }
  },

  _disposeRecognizer() {
    if (this.recognizer) {
      const oldRec = this.recognizer;
      this.recognizer = null;
      try { oldRec.onresult = null; } catch (e) {}
      try { oldRec.onerror = null; } catch (e) {}
      try { oldRec.onend = null; } catch (e) {}
      try { oldRec.abort(); } catch (e) {
        try { oldRec.stop(); } catch (e2) {}
      }
    }
  },

  _cleanupLocalRecorder() {
    this._localStopFn = null;
  },

  async _startLocalRecorder({ sessionId, onResult, onEnd, onError }) {
    if (!hasMediaMicSupport() || typeof Api === 'undefined' || typeof Api.transcribeAudio !== 'function') {
      this.listening = false;
      window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));
      onError && onError('Voice transcription unavailable — check microphone permissions.');
      return;
    }

    let stream = null;
    let audioCtx = null;
    let sourceNode = null;
    let processorNode = null;
    let previewTimer = null;
    let previewInFlight = false;
    let stopped = false;
    const chunks = [];
    let lastPreviewSampleCount = 0;

    const releaseAudioHardware = () => {
      if (previewTimer) {
        clearInterval(previewTimer);
        previewTimer = null;
      }
      if (processorNode) {
        try { processorNode.disconnect(); } catch (e) {}
        processorNode.onaudioprocess = null;
        processorNode = null;
      }
      if (sourceNode) {
        try { sourceNode.disconnect(); } catch (e) {}
        sourceNode = null;
      }
      if (audioCtx) {
        try { audioCtx.close(); } catch (e) {}
        audioCtx = null;
      }
      if (stream) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
        stream = null;
      }
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      if (sessionId !== this._sessionId) return;
      this.listening = false;
      this._localStopFn = null;
      window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));
      const msg = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
        ? 'Microphone permission denied — allow mic access in your browser.'
        : err && err.name === 'NotFoundError'
        ? 'No microphone hardware found.'
        : 'Could not access microphone.';
      onError && onError(msg);
      return;
    }

    if (stopped || this._explicitStop || sessionId !== this._sessionId) {
      releaseAudioHardware();
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      try { await audioCtx.resume(); } catch (e) {}
    }
    const sampleRate = audioCtx.sampleRate || 48000;
    sourceNode = audioCtx.createMediaStreamSource(stream);
    processorNode = audioCtx.createScriptProcessor(4096, 1, 1);

    processorNode.onaudioprocess = (ev) => {
      if (stopped || sessionId !== this._sessionId) return;
      const input = ev.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(input));
    };

    // Route through a silent gain node so onaudioprocess fires without echoing mic audio to speakers
    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;
    sourceNode.connect(processorNode);
    processorNode.connect(silentGain);
    silentGain.connect(audioCtx.destination);

    // Periodic live transcription preview so spoken words appear in the UI as the user speaks
    previewTimer = setInterval(async () => {
      if (stopped || previewInFlight || sessionId !== this._sessionId) return;
      const totalSamples = chunks.reduce((acc, c) => acc + c.length, 0);
      if (totalSamples - lastPreviewSampleCount < sampleRate * 1.5) return;

      previewInFlight = true;
      lastPreviewSampleCount = totalSamples;
      try {
        const pcm16 = downsampleTo16kInt16(chunks, sampleRate);
        if (pcm16.length >= 3200) {
          const res = await Api.transcribeAudio(pcm16.buffer, { preview: true });
          if (!stopped && sessionId === this._sessionId && res && res.text) {
            this.accumulatedFinal = res.text;
            onResult && onResult({ final: res.text, interim: '' });
          }
        }
      } catch (_err) {
        // Ignore transient preview errors; final pass on stop will transcribe cleanly
      } finally {
        previewInFlight = false;
      }
    }, 3000);

    this._localStopFn = async () => {
      if (stopped) return;
      stopped = true;
      this._localStopFn = null;
      this.listening = false;
      window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));
      releaseAudioHardware();

      let finalText = (this.accumulatedFinal || '').trim();
      this.lastSpeechMetrics = null;
      try {
        const pcm16 = downsampleTo16kInt16(chunks, sampleRate);
        if (pcm16.length >= 1600) {
          const res = await Api.transcribeAudio(pcm16.buffer, { preview: false });
          if (res && res.speechMetrics) {
            this.lastSpeechMetrics = res.speechMetrics;
          }
          if (res && typeof res.text === 'string' && res.text.trim()) {
            finalText = res.text.trim();
            this.accumulatedFinal = finalText;
            onResult && onResult({ final: finalText, interim: '' });
          }
        }
      } catch (err) {
        if (!finalText) {
          onError && onError(err?.message || 'Could not transcribe audio.');
          return;
        }
      }

      const cb = this._onEndCallback;
      this._onEndCallback = null;
      cb && cb(finalText);
    };
  },

  start({
    onResult,
    onEnd,
    onError,
    shouldContinue = null,
    continuous = true,
    lang = 'en-IN',
    maxRestarts = 10,
  }) {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    const mediaSupported = hasMediaMicSupport();

    if (!SR && !mediaSupported) {
      this.listening = false;
      onError && onError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    // Cancel any previous session cleanly before starting a new one
    this.lastSpeechMetrics = null;
    this._clearRestartTimer();
    this._disposeRecognizer();
    this._cleanupLocalRecorder();

    const sessionId = ++this._sessionId;
    this._explicitStop = false;
    this.accumulatedFinal = '';
    this._lastInterim = '';
    this.listening = true;
    this._onEndCallback = onEnd || null;

    window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: true } }));

    // If cloud Web Speech API is unavailable or recently failed with 'network', use local mic + Whisper directly
    if (!SR || (isCloudSttBlocked() && mediaSupported)) {
      this._startLocalRecorder({ sessionId, onResult, onEnd, onError });
      return;
    }

    let restartCount = 0;
    let consecutiveNetworkErrors = 0;
    let hasReceivedResult = false;

    const mergeFinal = (chunk) => {
      const trimmed = (chunk || '').trim();
      if (!trimmed) return;
      if (!this.accumulatedFinal) {
        this.accumulatedFinal = trimmed;
      } else {
        const existingWords = this.accumulatedFinal.split(/\s+/);
        const newWords = trimmed.split(/\s+/);
        let overlap = 0;
        for (let len = Math.min(existingWords.length, newWords.length, 6); len > 0; len--) {
          const endSlice = existingWords.slice(-len).join(' ').toLowerCase();
          const startSlice = newWords.slice(0, len).join(' ').toLowerCase();
          if (endSlice === startSlice) {
            overlap = len;
            break;
          }
        }
        const wordsToAdd = newWords.slice(overlap);
        if (wordsToAdd.length > 0) {
          this.accumulatedFinal = (this.accumulatedFinal + ' ' + wordsToAdd.join(' ')).replace(/\s+/g, ' ').trim();
        }
      }
    };

    const getCapturedText = (sessionInterim = '') => {
      const fin = (this.accumulatedFinal || '').trim();
      if (fin) return fin;
      return (sessionInterim || this._lastInterim || '').trim();
    };

    const finishWithEnd = (sessionInterim = '') => {
      if (sessionId !== this._sessionId) return;
      this.listening = false;
      this.recognizer = null;
      this._clearRestartTimer();
      window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));
      const cb = this._onEndCallback;
      this._onEndCallback = null;
      cb && cb(getCapturedText(sessionInterim));
    };

    const launchRecognizer = () => {
      if (this._explicitStop || sessionId !== this._sessionId) return;
      this._disposeRecognizer();

      const rec = new SR();
      rec.lang = lang;
      rec.continuous = continuous;
      rec.interimResults = true;

      let sessionFinal = '';
      let sessionInterim = '';
      let handledByError = false;

      rec.onresult = (e) => {
        if (sessionId !== this._sessionId) return;
        hasReceivedResult = true;
        consecutiveNetworkErrors = 0;
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) sessionFinal += t + ' ';
          else interim += t;
        }
        sessionInterim = interim.trim();
        if (sessionInterim) this._lastInterim = sessionInterim;
        else if (sessionFinal.trim()) this._lastInterim = '';
        const fullFinal = (this.accumulatedFinal + ' ' + sessionFinal).trim();
        onResult && onResult({ final: fullFinal, interim: sessionInterim });
      };

      rec.onerror = (e) => {
        if (sessionId !== this._sessionId) return;
        if (this._explicitStop) return;

        const isPermissionDenied =
          e.error === 'not-allowed' ||
          e.error === 'service-not-allowed' ||
          e.error === 'audio-capture';
        if (isPermissionDenied) {
          handledByError = true;
          this.listening = false;
          this._explicitStop = true;
          this._clearRestartTimer();
          this.recognizer = null;
          this._onEndCallback = null;
          window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));
          const msg = e.error === 'audio-capture'
            ? 'No microphone detected — check your audio input device.'
            : 'Microphone permission denied — allow mic access in your browser.';
          onError && onError(msg);
          return;
        }

        // Fast-switch to local Whisper recorder if cloud Web Speech API keeps failing with 'network'
        if (e.error === 'network') {
          consecutiveNetworkErrors += 1;
          if (!hasReceivedResult && consecutiveNetworkErrors >= 2 && mediaSupported) {
            handledByError = true;
            markCloudSttBlocked();
            this._clearRestartTimer();
            this._disposeRecognizer();
            this._startLocalRecorder({ sessionId, onResult, onEnd, onError });
            return;
          }
        } else {
          consecutiveNetworkErrors = 0;
        }

        const isRecoverable = e.error === 'no-speech' || e.error === 'network' || e.error === 'aborted';
        const capturedBeforeError = (this.accumulatedFinal + ' ' + sessionFinal).trim() || sessionInterim || this._lastInterim;

        if (!continuous && isRecoverable && capturedBeforeError) {
          handledByError = true;
          mergeFinal(sessionFinal);
          sessionFinal = '';
          finishWithEnd(sessionInterim);
          return;
        }

        const canRestart =
          !this._explicitStop &&
          this.listening &&
          restartCount < maxRestarts &&
          (!shouldContinue || shouldContinue());

        if (isRecoverable && canRestart) {
          handledByError = true;
          mergeFinal(sessionFinal);
          sessionFinal = '';
          const backoff = e.error === 'network' ? 200 : Math.min(1000, 150 + restartCount * 100);
          restartCount++;
          this._clearRestartTimer();
          this._restartTimer = setTimeout(() => {
            this._restartTimer = null;
            if (!this._explicitStop && this.listening && sessionId === this._sessionId && (!shouldContinue || shouldContinue())) {
              launchRecognizer();
            }
          }, backoff);
          return;
        }

        handledByError = true;
        mergeFinal(sessionFinal);
        sessionFinal = '';
        if (capturedBeforeError && isRecoverable) {
          finishWithEnd(sessionInterim);
          return;
        }
        if (e.error === 'network' && mediaSupported) {
          markCloudSttBlocked();
          this._clearRestartTimer();
          this._disposeRecognizer();
          this._startLocalRecorder({ sessionId, onResult, onEnd, onError });
          return;
        }
        this.listening = false;
        this._clearRestartTimer();
        this.recognizer = null;
        this._onEndCallback = null;
        window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));
        onError && onError(e.error || 'Speech recognition error');
      };

      rec.onend = () => {
        if (sessionId !== this._sessionId || handledByError) return;
        mergeFinal(sessionFinal);
        sessionFinal = '';

        const canRestart =
          continuous &&
          !this._explicitStop &&
          this.listening &&
          restartCount < maxRestarts &&
          (!shouldContinue || shouldContinue());

        if (canRestart) {
          const backoff = Math.min(1000, 120 + restartCount * 80);
          restartCount++;
          this._clearRestartTimer();
          this._restartTimer = setTimeout(() => {
            this._restartTimer = null;
            if (!this._explicitStop && this.listening && sessionId === this._sessionId && (!shouldContinue || shouldContinue())) {
              launchRecognizer();
            }
          }, backoff);
          return;
        }

        finishWithEnd(sessionInterim);
      };

      this.recognizer = rec;
      try {
        rec.start();
      } catch (err) {
        if (mediaSupported) {
          this._disposeRecognizer();
          this._startLocalRecorder({ sessionId, onResult, onEnd, onError });
        } else {
          finishWithEnd('');
        }
      }
    };

    launchRecognizer();
  },

  stop() {
    this._explicitStop = true;
    this.listening = false;
    window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));

    if (typeof this._localStopFn === 'function') {
      const fn = this._localStopFn;
      fn();
      return;
    }

    if (this._restartTimer) {
      this._clearRestartTimer();
      const cb = this._onEndCallback;
      this._onEndCallback = null;
      const finalText = (this.accumulatedFinal || this._lastInterim || '').trim();
      cb && cb(finalText);
      return;
    }

    if (this.recognizer) {
      try { this.recognizer.stop(); } catch (e) {}
    }
  },
};

const SpeechOutput = {
  supported: 'speechSynthesis' in window,
  speaking: false,
  speak(text, { rate = 0.98, pitch = 1.0, lang = 'en-IN', onEnd } = {}) {
    if (!this.supported || !text) return;
    window.speechSynthesis.cancel();
    const cleanText = text
      .replace(/```[\s\S]*?```/g, ' Code block. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_#~>]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\n+/g, ' ')
      .trim();
    if (!cleanText) return;
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.rate = rate;
    utter.pitch = pitch;
    utter.lang = lang;
    this.speaking = true;
    utter.onend = () => {
      this.speaking = false;
      if (onEnd) onEnd();
    };
    utter.onerror = () => {
      this.speaking = false;
      if (onEnd) onEnd();
    };
    window.speechSynthesis.speak(utter);
  },
  stop() {
    if (!this.supported) return;
    window.speechSynthesis.cancel();
    this.speaking = false;
  },
};

if (typeof window !== 'undefined') {
  window.SpeechInput = SpeechInput;
  window.SpeechOutput = SpeechOutput;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SpeechInput, SpeechOutput };
}
