/* Real browser speech I/O, standing in for the self-hosted Whisper (STT) and
   Coqui VITS (TTS) services described in the architecture doc. Works in
   Chrome/Edge out of the box; Safari/Firefox support for SpeechRecognition
   varies, so we degrade gracefully with a warning. */

const SpeechInput = {
  supported: !!(typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)),
  recognizer: null,
  listening: false,
  accumulatedFinal: '',
  _explicitStop: false,
  _sessionId: 0,
  _restartTimer: null,
  _lastInterim: '',
  _onEndCallback: null,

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
    if (!SR) {
      this.listening = false;
      onError && onError('SpeechRecognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    // Cancel any previous session cleanly before starting a new one
    this._clearRestartTimer();
    this._disposeRecognizer();

    const sessionId = ++this._sessionId;
    this._explicitStop = false;
    this.accumulatedFinal = '';
    this._lastInterim = '';
    this.listening = true;
    this._onEndCallback = onEnd || null;
    let restartCount = 0;

    const mergeFinal = (chunk) => {
      const trimmed = (chunk || '').trim();
      if (!trimmed) return;
      if (!this.accumulatedFinal) {
        this.accumulatedFinal = trimmed;
      } else {
        // Prevent duplicate overlapping phrases emitted across restarts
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

        // If user/app explicitly stopped, let onend finish gracefully without an error toast
        if (this._explicitStop) {
          return;
        }

        // Never auto-restart on permission denial or missing mic hardware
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
          onError && onError(e.error || 'Microphone access denied');
          return;
        }

        const isRecoverable = e.error === 'no-speech' || e.error === 'network' || e.error === 'aborted';
        const capturedBeforeError = (this.accumulatedFinal + ' ' + sessionFinal).trim() || sessionInterim || this._lastInterim;

        // In single-utterance mode, if we already captured speech and hit aborted/no-speech,
        // deliver the captured speech cleanly instead of failing.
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
          const backoff = Math.min(1000, 150 + restartCount * 100);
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

        // Fatal error or exhausted restarts — prevent subsequent onend from double-firing onEnd
        handledByError = true;
        mergeFinal(sessionFinal);
        sessionFinal = '';
        if (capturedBeforeError && isRecoverable) {
          finishWithEnd(sessionInterim);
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
        finishWithEnd('');
      }
    };

    window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: true } }));
    launchRecognizer();
  },

  stop() {
    this._explicitStop = true;
    this.listening = false;
    window.dispatchEvent(new CustomEvent('lingrow:recording', { detail: { recording: false } }));

    // If we were waiting on a restart backoff timer, no active recognizer exists to emit onend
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

// Export to window for global browser availability
if (typeof window !== 'undefined') {
  window.SpeechInput = SpeechInput;
  window.SpeechOutput = SpeechOutput;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SpeechInput, SpeechOutput };
}
