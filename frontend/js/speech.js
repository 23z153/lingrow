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

const TTS_ACCENT_KEY = 'lingrow_tts_accent';
const TTS_VOICE_KEY = 'lingrow_tts_voice';

function splitTextIntoSpeechChunks(text, maxLen = 180) {
  const sentences = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .match(/[^.!?;]+[.!?;]?/g) || [];
  const chunks = [];
  let buf = '';

  for (const raw of sentences) {
    const s = raw.trim();
    if (!s) continue;
    if (s.length <= maxLen) {
      if ((buf + ' ' + s).trim().length <= maxLen) {
        buf = (buf ? buf + ' ' + s : s).trim();
      } else {
        if (buf) chunks.push(buf);
        buf = s;
      }
      continue;
    }
    // Sentence exceeds maxLen — break gently at commas/spaces
    if (buf) {
      chunks.push(buf);
      buf = '';
    }
    const parts = s.split(/(?<=,)\s+/);
    for (const part of parts) {
      if (part.length <= maxLen) {
        if ((buf + ' ' + part).trim().length <= maxLen) {
          buf = (buf ? buf + ' ' + part : part).trim();
        } else {
          if (buf) chunks.push(buf);
          buf = part;
        }
      } else {
        const words = part.split(/\s+/);
        for (const w of words) {
          if ((buf + ' ' + w).trim().length <= maxLen) {
            buf = (buf ? buf + ' ' + w : w).trim();
          } else {
            if (buf) chunks.push(buf);
            buf = w;
          }
        }
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function scoreTtsVoice(voice, desiredLang) {
  if (!voice || !voice.lang) return -1;
  const vLang = voice.lang.toLowerCase();
  if (!vLang.startsWith('en')) return -1;

  const target = String(desiredLang || 'en-IN').toLowerCase();
  const name = String(voice.name || '').toLowerCase();
  let score = 0;

  // Locale match preference (strongly respect explicit accent choice IN / US / GB)
  if (vLang === target) score += 120;
  else if (vLang.startsWith(target.slice(0, 2))) score += 20;

  // Slight quality bias toward clear widely available English neural voices
  if (/\b(natural|neural|online|wavenet|studio)\b/.test(name)) score += 55;
  if (/google/.test(name)) score += 45;
  if (/microsoft.*(neerja|prabhat|aria|jenny|guy|sonia|ryan|libby|natasha|ava|andrew)/.test(name)) score += 45;
  if (/\b(samantha|daniel|karen|moira|tessa|rishi|serena|martha|oliver|allison|ava|zoe|evan)\b/.test(name)) score += 32;
  if (voice.localService === false) score += 12; // cloud neural voices are usually much cleaner

  // Penalize robotic legacy synthesizers common on Linux
  if (/\b(espeak|festival|flite|mbrola|compact|klatt|whisper|bad news|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|junior|organ|pipe|princess|ralph|trinoids|zarvox)\b/.test(name)) {
    score -= 90;
  }

  return score;
}

const SpeechOutput = {
  supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
  speaking: false,
  _playId: 0,
  _voices: [],
  _voicesHooked: false,
  _audioEl: null,
  _keepAliveTimer: null,

  _ensureVoices() {
    if (!this.supported) return [];
    try {
      const list = window.speechSynthesis.getVoices();
      if (Array.isArray(list) && list.length) this._voices = list;
      if (!this._voicesHooked && typeof window.speechSynthesis.addEventListener === 'function') {
        this._voicesHooked = true;
        window.speechSynthesis.addEventListener('voiceschanged', () => {
          try {
            const updated = window.speechSynthesis.getVoices();
            if (Array.isArray(updated) && updated.length) this._voices = updated;
          } catch (_) {}
        });
      }
    } catch (_) {}
    return this._voices;
  },

  getAccent() {
    try {
      const saved = localStorage.getItem(TTS_ACCENT_KEY);
      if (saved === 'en-IN' || saved === 'en-US' || saved === 'en-GB') return saved;
    } catch (_) {}
    return 'en-IN';
  },

  setAccent(lang) {
    if (lang !== 'en-IN' && lang !== 'en-US' && lang !== 'en-GB') return;
    try { localStorage.setItem(TTS_ACCENT_KEY, lang); } catch (_) {}
  },

  getVoiceName() {
    try { return localStorage.getItem(TTS_VOICE_KEY) || ''; } catch (_) { return ''; }
  },

  setVoiceName(name) {
    try {
      if (name) localStorage.setItem(TTS_VOICE_KEY, name);
      else localStorage.removeItem(TTS_VOICE_KEY);
    } catch (_) {}
  },

  getAvailableEnglishVoices() {
    return this._ensureVoices().filter((v) => String(v.lang || '').toLowerCase().startsWith('en'));
  },

  getBestVoice(lang = 'en-IN') {
    const voices = this.getAvailableEnglishVoices();
    if (!voices.length) return null;

    const preferredName = this.getVoiceName();
    if (preferredName) {
      const exact = voices.find((v) => v.name === preferredName);
      if (exact) return exact;
    }

    let best = null;
    let bestScore = -Infinity;
    for (const v of voices) {
      const sc = scoreTtsVoice(v, lang);
      if (sc > bestScore) {
        bestScore = sc;
        best = v;
      }
    }
    return best;
  },

  _cleanText(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' Code block. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_#~>]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\n+/g, ' ')
      .trim();
  },

  _clearKeepAlive() {
    if (this._keepAliveTimer) {
      clearInterval(this._keepAliveTimer);
      this._keepAliveTimer = null;
    }
  },

  _stopAudioEl() {
    if (this._audioEl) {
      try {
        this._audioEl.pause();
        this._audioEl.onended = null;
        this._audioEl.onerror = null;
        this._audioEl.src = '';
      } catch (_) {}
      this._audioEl = null;
    }
  },

  _speakWithSynthesis(cleanText, { playId, rate, pitch, lang, onEnd, onError }) {
    if (!this.supported) {
      this.speaking = false;
      if (onError) onError('Speech synthesis not supported.');
      else if (onEnd) onEnd();
      return;
    }

    const chunks = splitTextIntoSpeechChunks(cleanText, 180);
    if (!chunks.length) {
      this.speaking = false;
      if (onEnd) onEnd();
      return;
    }

    const voice = this.getBestVoice(lang);
    let idx = 0;
    this.speaking = true;

    // Gentle keep-alive prevents Chromium from pausing long utterances mid-stream
    this._clearKeepAlive();
    this._keepAliveTimer = setInterval(() => {
      if (!this.speaking || playId !== this._playId) {
        this._clearKeepAlive();
        return;
      }
      try {
        if (window.speechSynthesis.speaking && window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch (_) {}
    }, 5000);

    const speakNext = () => {
      if (playId !== this._playId) return;
      if (idx >= chunks.length) {
        this._clearKeepAlive();
        this.speaking = false;
        if (onEnd) onEnd();
        return;
      }
      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      idx += 1;
      utter.rate = rate;
      utter.pitch = pitch;
      utter.lang = voice ? voice.lang : lang;
      if (voice) utter.voice = voice;

      utter.onend = () => {
        if (playId !== this._playId) return;
        speakNext();
      };
      utter.onerror = (evt) => {
        if (playId !== this._playId) return;
        this._clearKeepAlive();
        this.speaking = false;
        // 'interrupted' / 'canceled' happen normally on stop()
        const code = evt && evt.error;
        if (code === 'interrupted' || code === 'canceled') {
          if (onEnd) onEnd();
          return;
        }
        if (onError) onError(code || 'TTS error');
        else if (onEnd) onEnd();
      };
      try {
        window.speechSynthesis.speak(utter);
      } catch (err) {
        this._clearKeepAlive();
        this.speaking = false;
        if (onError) onError(err && err.message);
        else if (onEnd) onEnd();
      }
    };

    speakNext();
  },

  speak(text, { rate = 0.98, pitch = 1.0, lang = null, audioUrl = '', onEnd, onError } = {}) {
    const cleanText = this._cleanText(text);
    const hasAudioUrl = typeof audioUrl === 'string' && /^(\/|https?:\/\/)/.test(audioUrl.trim());
    if (!cleanText && !hasAudioUrl) return;

    this.stop();
    const playId = ++this._playId;
    const targetLang = lang || this.getAccent();

    // If a cached neural MP3 audioUrl is present, play it natively for studio-grade quality
    if (hasAudioUrl && typeof Audio === 'function') {
      try {
        const audio = new Audio(audioUrl.trim());
        audio.playbackRate = Math.max(0.5, Math.min(2.0, Number(rate) || 1.0));
        if ('preservesPitch' in audio) audio.preservesPitch = true;
        this._audioEl = audio;
        this.speaking = true;

        audio.onended = () => {
          if (playId !== this._playId) return;
          this._stopAudioEl();
          this.speaking = false;
          if (onEnd) onEnd();
        };
        audio.onerror = () => {
          if (playId !== this._playId) return;
          this._stopAudioEl();
          if (cleanText) {
            this._speakWithSynthesis(cleanText, { playId, rate, pitch, lang: targetLang, onEnd, onError });
          } else {
            this.speaking = false;
            if (onError) onError('Audio failed to load.');
            else if (onEnd) onEnd();
          }
        };

        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (playId !== this._playId) return;
            this._stopAudioEl();
            if (cleanText) {
              this._speakWithSynthesis(cleanText, { playId, rate, pitch, lang: targetLang, onEnd, onError });
            } else {
              this.speaking = false;
              if (onEnd) onEnd();
            }
          });
        }
        return;
      } catch (_) {
        this._stopAudioEl();
      }
    }

    this._speakWithSynthesis(cleanText, { playId, rate, pitch, lang: targetLang, onEnd, onError });
  },

  stop() {
    this._playId += 1;
    this._clearKeepAlive();
    this._stopAudioEl();
    if (this.supported) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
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
