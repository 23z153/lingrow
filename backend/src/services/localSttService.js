'use strict';

const WHISPER_MODEL = process.env.LOCAL_STT_MODEL || 'Xenova/whisper-base.en';
const SAMPLE_RATE = 16000;
const PAUSE_THRESHOLD_SEC = 0.45;
const LONG_PAUSE_THRESHOLD_SEC = 1.2;

let asrPipelinePromise = null;

async function getWhisperPipeline() {
  if (!asrPipelinePromise) {
    asrPipelinePromise = (async () => {
      const { pipeline } = require('@xenova/transformers');
      return pipeline('automatic-speech-recognition', WHISPER_MODEL);
    })().catch((err) => {
      asrPipelinePromise = null;
      throw err;
    });
  }
  return asrPipelinePromise;
}

function cleanWhisperTranscript(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/\[(?:BLANK_AUDIO|SILENCE|NOISE|MUSIC|INAUDIBLE|APPLAUSE)\]/gi, ' ')
    .replace(/\((?:silence|inaudible|music|blank audio|noise)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes RMS energy of a Float32 audio array to skip pure silence quickly.
 */
function hasAudioEnergy(float32, threshold = 0.004) {
  if (!float32 || float32.length === 0) return false;
  let sumSq = 0;
  const step = Math.max(1, Math.floor(float32.length / 4000));
  let count = 0;
  for (let i = 0; i < float32.length; i += step) {
    const v = float32[i];
    sumSq += v * v;
    count += 1;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, count));
  return rms >= threshold;
}

/**
 * Derives pause, hesitation, active speech time, and articulation rate metrics
 * from Whisper word-level timestamp chunks.
 */
function computeSpeechTimingMetrics(chunks, totalAudioSeconds = 0, wordCountFallback = 0) {
  const safeTotal = Math.max(0, Number(totalAudioSeconds) || 0);
  const wordTimestamps = [];

  if (Array.isArray(chunks)) {
    for (const c of chunks) {
      if (!c || !Array.isArray(c.timestamp) || c.timestamp.length < 2) continue;
      const start = Number(c.timestamp[0]);
      const rawEnd = c.timestamp[1] === null || c.timestamp[1] === undefined ? start + 0.15 : Number(c.timestamp[1]);
      if (!Number.isFinite(start) || !Number.isFinite(rawEnd) || start < 0) continue;
      const end = Math.max(start, Math.min(safeTotal > 0 ? safeTotal + 0.5 : rawEnd, rawEnd));
      const word = cleanWhisperTranscript(c.text || '');
      if (!word) continue;
      wordTimestamps.push({
        word,
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
      });
    }
  }

  if (wordTimestamps.length === 0) {
    return null;
  }

  let pauseCount = 0;
  let longPauseCount = 0;
  let totalPauseSeconds = 0;
  let maxPauseSeconds = 0;

  for (let i = 1; i < wordTimestamps.length; i += 1) {
    const gap = Math.max(0, wordTimestamps[i].start - wordTimestamps[i - 1].end);
    if (gap >= PAUSE_THRESHOLD_SEC) {
      pauseCount += 1;
      totalPauseSeconds += gap;
      if (gap > maxPauseSeconds) maxPauseSeconds = gap;
      if (gap >= LONG_PAUSE_THRESHOLD_SEC) longPauseCount += 1;
    }
  }

  const firstStart = wordTimestamps[0].start;
  const lastEnd = wordTimestamps[wordTimestamps.length - 1].end;
  const spanSeconds = Math.max(0.2, lastEnd - firstStart);
  const effectiveTotal = Math.max(safeTotal, lastEnd, 0.2);
  const activeSpeechSeconds = Math.max(0.2, spanSeconds - totalPauseSeconds);
  const wordTotal = wordCountFallback > 0 ? wordCountFallback : wordTimestamps.length;
  const articulationWpm = Math.round((wordTotal / activeSpeechSeconds) * 60);
  const silenceRatio = Number(Math.min(1, Math.max(0, (effectiveTotal - activeSpeechSeconds) / effectiveTotal)).toFixed(2));

  return {
    engine: 'whisper-local',
    model: WHISPER_MODEL,
    audioSeconds: Number(effectiveTotal.toFixed(2)),
    activeSpeechSeconds: Number(activeSpeechSeconds.toFixed(2)),
    pauseCount,
    longPauseCount,
    avgPauseSeconds: pauseCount > 0 ? Number((totalPauseSeconds / pauseCount).toFixed(2)) : 0,
    maxPauseSeconds: Number(maxPauseSeconds.toFixed(2)),
    silenceRatio,
    articulationWpm: Math.min(350, Math.max(0, articulationWpm)),
    wordTimestamps: wordTimestamps.slice(0, 120),
  };
}

/**
 * Transcribes 16kHz mono Int16LE PCM buffer using local Whisper model.
 * Computes word-timestamp fluency metrics on final passes (skipped for live previews).
 */
async function transcribePcm16(pcmBuffer, options = {}) {
  const includeTimestamps = options.includeTimestamps !== false;
  if (!pcmBuffer || pcmBuffer.length < 3200) {
    return { text: '', engine: 'whisper-local', model: WHISPER_MODEL, speechMetrics: null };
  }

  const sampleCount = Math.floor(pcmBuffer.byteLength / 2);
  const audioSeconds = sampleCount / SAMPLE_RATE;
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = pcmBuffer.readInt16LE(i * 2) / 32768;
  }

  if (!hasAudioEnergy(float32)) {
    return { text: '', engine: 'whisper-local', model: WHISPER_MODEL, speechMetrics: null };
  }

  const asr = await getWhisperPipeline();
  let result = null;
  let speechMetrics = null;

  if (includeTimestamps) {
    try {
      result = await asr(float32, {
        chunk_length_s: 30,
        stride_length_s: 5,
        return_timestamps: 'word',
      });
    } catch (_tsErr) {
      // Fallback safely if a cached ONNX graph doesn't support word-level timestamps
      result = await asr(float32, {
        chunk_length_s: 30,
        stride_length_s: 5,
        return_timestamps: false,
      });
    }
  } else {
    result = await asr(float32, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: false,
    });
  }

  const text = cleanWhisperTranscript(result?.text || '');
  if (includeTimestamps && result && Array.isArray(result.chunks) && result.chunks.length > 0) {
    const wc = text ? text.split(/\s+/).filter(Boolean).length : 0;
    speechMetrics = computeSpeechTimingMetrics(result.chunks, audioSeconds, wc);
  }

  return {
    text,
    engine: 'whisper-local',
    model: WHISPER_MODEL,
    speechMetrics,
  };
}

function preloadWhisperModel() {
  if (process.env.NODE_ENV === 'test') return;
  getWhisperPipeline().catch((err) => {
    console.warn('[localStt] Preload warning:', err.message);
  });
}

module.exports = {
  WHISPER_MODEL,
  getWhisperPipeline,
  cleanWhisperTranscript,
  computeSpeechTimingMetrics,
  transcribePcm16,
  preloadWhisperModel,
};
