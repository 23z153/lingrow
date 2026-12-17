'use strict';

let asrPipelinePromise = null;

async function getWhisperPipeline() {
  if (!asrPipelinePromise) {
    asrPipelinePromise = (async () => {
      const { pipeline } = require('@xenova/transformers');
      return pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en');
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
 * Transcribes 16kHz mono Int16LE PCM buffer using local Xenova/whisper-tiny.en.
 */
async function transcribePcm16(pcmBuffer) {
  if (!pcmBuffer || pcmBuffer.length < 3200) {
    return { text: '', engine: 'whisper-local' };
  }

  const sampleCount = Math.floor(pcmBuffer.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = pcmBuffer.readInt16LE(i * 2) / 32768;
  }

  if (!hasAudioEnergy(float32)) {
    return { text: '', engine: 'whisper-local' };
  }

  const asr = await getWhisperPipeline();
  const result = await asr(float32, {
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: false,
  });

  const text = cleanWhisperTranscript(result?.text || '');
  return { text, engine: 'whisper-local' };
}

function preloadWhisperModel() {
  if (process.env.NODE_ENV === 'test') return;
  getWhisperPipeline().catch((err) => {
    console.warn('[localStt] Preload warning:', err.message);
  });
}

module.exports = {
  getWhisperPipeline,
  cleanWhisperTranscript,
  transcribePcm16,
  preloadWhisperModel,
};
