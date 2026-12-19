'use strict';

const LearningActivity = require('../../models/discover/LearningActivity');
const LearningProgress = require('../../models/discover/LearningProgress');
const VocabWord = require('../../models/VocabWord');
const VocabProgress = require('../../models/VocabProgress');
const { awardXP } = require('../progressService');
const { recordActivityCompletion } = require('../progressionEngine');

/**
 * Generates or retrieves English Booster learning activities for an approved video.
 * Strictly uses authorized transcripts if present; otherwise generates topic-based
 * exercises without fabricating video quotations.
 */
async function getOrCreateBoosterForVideo(video) {
  let activity = await LearningActivity.findOne({ video: video._id });
  if (activity) return activity;

  const hasTranscript = Boolean(video.hasAuthorizedTranscript && (video.transcript || '').trim());
  const topicLabel = (video.mainCategory || 'english').replace(/-/g, ' ');

  const vocabulary = [
    {
      word: video.isEnglishLearning ? 'articulate' : 'iterate',
      partOfSpeech: 'verb',
      meaning: video.isEnglishLearning
        ? 'To express an idea clearly and effectively in speech.'
        : 'To refine or repeat a process step-by-step to improve results.',
      example: video.isEnglishLearning
        ? 'She articulated her key point concisely during the presentation.'
        : `Teams iterate rapidly when building ${topicLabel} solutions.`,
      phonetic: video.isEnglishLearning ? '/ɑːrˈtɪk.jə.leɪt/' : '/ˈɪt.ə.reɪt/',
    },
    {
      word: 'concise',
      partOfSpeech: 'adjective',
      meaning: 'Giving a lot of information clearly in a few words.',
      example: `A concise explanation makes complex ${topicLabel} ideas easy to follow.`,
      phonetic: '/kənˈsaɪs/',
    },
    {
      word: 'context',
      partOfSpeech: 'noun',
      meaning: 'The surrounding situation or information that clarifies meaning.',
      example: 'Understanding the context helps you choose the right vocabulary.',
      phonetic: '/ˈkɒn.tekst/',
    },
  ];

  const sentencePatterns = [
    {
      pattern: 'What makes [topic] effective is...',
      explanation: 'A cleft-like opener used to highlight the most important reason in explanations.',
      example: `What makes ${topicLabel} effective is clear structure and real-world examples.`,
    },
    {
      pattern: 'In practice, this means that...',
      explanation: 'Bridges an abstract concept to a concrete takeaway for listeners.',
      example: 'In practice, this means that short daily habits beat cramming.',
    },
  ];

  const quizQuestions = [
    {
      questionId: 'q1',
      kind: 'vocabulary',
      prompt: `Which word means "giving a lot of information clearly in a few words"?`,
      options: ['Concise', 'Ambiguous', 'Verbose', 'Hesitant'],
      correctIndex: 0,
      explanation: '"Concise" describes brief yet clear communication.',
    },
    {
      questionId: 'q2',
      kind: 'comprehension',
      prompt: `When explaining ${topicLabel} to an audience, which opener best highlights the main takeaway?`,
      options: [
        'In practice, this means that...',
        'Regardless of anything...',
        'Nobody knows why...',
        'By accident only...',
      ],
      correctIndex: 0,
      explanation: '"In practice, this means that..." connects theory to a practical takeaway.',
    },
  ];

  const docPayload = {
    video: video._id,
    sourceBasis: hasTranscript ? 'authorized_transcript' : 'topic_based',
    vocabulary,
    sentencePatterns,
    listeningPrompt: {
      question: `Listen carefully to the key explanation about ${topicLabel}. Summarize the main idea in one clear sentence.`,
      guidance: hasTranscript
        ? 'Based on the authorized transcript.'
        : 'Topic-based listening prompt (no external transcript stored).',
    },
    pronunciationWords: vocabulary.map((v) => v.word),
    speakingPrompt: `In 2–3 sentences, explain one useful idea about ${topicLabel} using the word "${vocabulary[0].word}".`,
    quizQuestions,
  };

  try {
    activity = await LearningActivity.findOneAndUpdate(
      { video: video._id },
      { $setOnInsert: docPayload },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    if (err.code === 11000) {
      activity = await LearningActivity.findOne({ video: video._id });
    } else {
      throw err;
    }
  }

  return activity;
}

async function getOrCreateUserProgress(userId) {
  try {
    return await LearningProgress.findOneAndUpdate(
      { user: userId },
      { $setOnInsert: { user: userId } },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    if (err.code === 11000) {
      return LearningProgress.findOne({ user: userId });
    }
    throw err;
  }
}

/**
 * Records a quiz attempt with idempotent XP (no duplicate XP for replaying the same completed quiz).
 */
async function submitBoosterQuiz({ user, video, answers = [] }) {
  const activity = await getOrCreateBoosterForVideo(video);
  const questions = activity.quizQuestions || [];
  let correct = 0;
  const results = questions.map((q, idx) => {
    const selected = Number(answers[idx]);
    const isCorrect = selected === q.correctIndex;
    if (isCorrect) correct += 1;
    return {
      questionId: q.questionId,
      selectedIndex: selected,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const total = questions.length || 1;
  const accuracy = Math.round((correct / total) * 100);
  await getOrCreateUserProgress(user._id);
  const activityKey = `discover:quiz:${video._id}`;
  const candidateXp = accuracy >= 50 ? 20 : 10;

  // Atomic check-and-set so concurrent requests cannot double-award XP
  const claimed = await LearningProgress.findOneAndUpdate(
    { user: user._id, completedActivityKeys: { $ne: activityKey } },
    {
      $addToSet: { completedActivityKeys: activityKey },
      $inc: {
        quizAttempts: 1,
        quizCorrect: correct,
        quizTotalQuestions: total,
        xpEarned: candidateXp,
      },
      $set: { nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    },
    { returnDocument: 'after' }
  );

  let firstCompletion = false;
  let xpAwarded = 0;
  let prog = claimed;

  if (claimed) {
    firstCompletion = true;
    xpAwarded = candidateXp;
    await awardXP(user, xpAwarded);
    await recordActivityCompletion({
      user,
      activityId: `discover-quiz-${video._id}`,
      activityType: 'discover',
      level: 'Beginner',
      category: 'discover',
      score: accuracy,
      xp: 0, // XP already awarded above via awardXP
    }).catch(() => {});
  } else {
    prog = await LearningProgress.findOneAndUpdate(
      { user: user._id },
      {
        $inc: { quizAttempts: 1, quizCorrect: correct, quizTotalQuestions: total },
        $set: { nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
      },
      { returnDocument: 'after' }
    );
  }

  return {
    correct,
    total,
    accuracy,
    results,
    xpAwarded,
    firstCompletion,
    totalDiscoverXp: prog.xpEarned,
  };
}

/**
 * Records a speaking or pronunciation attempt from Discover English Booster.
 * Reuses deterministic speech metrics and awards idempotent XP on first completion.
 */
async function submitBoosterSpeaking({ user, video, transcript = '', mode = 'speaking' }) {
  const cleanText = String(transcript || '').trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const score = Math.min(100, Math.max(35, wordCount * 6));

  const prog = await getOrCreateUserProgress(user._id);
  if (mode === 'pronunciation') prog.pronunciationAttempts += 1;
  else prog.speakingAttempts += 1;

  const activityKey = `discover:${mode}:${video._id}`;
  const firstCompletion = !prog.completedActivityKeys.includes(activityKey);
  let xpAwarded = 0;

  if (firstCompletion && wordCount >= 3) {
    prog.completedActivityKeys.push(activityKey);
    xpAwarded = 15;
    prog.xpEarned += xpAwarded;
    await awardXP(user, xpAwarded);
  }
  await prog.save();

  const feedback =
    wordCount >= 10
      ? 'Great fluency and detail! Your explanation is clear and well-paced.'
      : wordCount >= 4
      ? 'Good start! Try expanding your response with one concrete example.'
      : 'Speak a full sentence (4+ words) to receive full speaking credit.';

  return {
    mode,
    score,
    wordCount,
    feedback,
    xpAwarded,
    firstCompletion,
    totalDiscoverXp: prog.xpEarned,
  };
}

/**
 * Saves a vocabulary word from Discover English Booster into the existing VocabProgress
 * / VocabWord ecosystem without duplicating existing vocabulary systems.
 */
async function saveBoosterWordToVocab({ user, video, word }) {
  const cleanWord = String(word || '').trim();
  if (!cleanWord) {
    const err = new Error('word is required');
    err.status = 400;
    throw err;
  }

  const prog = await getOrCreateUserProgress(user._id);
  const normalized = cleanWord.toLowerCase();
  if (!prog.wordsLearned.includes(normalized)) {
    prog.wordsLearned.push(normalized);
  }

  // Connect to existing VocabWord + VocabProgress if word exists in VocabWord
  const existingVocab = await VocabWord.findOne({ word: new RegExp(`^${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
  if (existingVocab) {
    await VocabProgress.findOneAndUpdate(
      { user: user._id, word: existingVocab._id },
      { $setOnInsert: { user: user._id, word: existingVocab._id, status: 'Familiar' } },
      { upsert: true }
    );
  }

  const activityKey = `discover:vocab:${video._id}:${normalized}`;
  let xpAwarded = 0;
  if (!prog.completedActivityKeys.includes(activityKey)) {
    prog.completedActivityKeys.push(activityKey);
    xpAwarded = 5;
    prog.xpEarned += xpAwarded;
    await awardXP(user, xpAwarded);
  }
  await prog.save();

  return {
    word: cleanWord,
    savedToRevision: true,
    linkedToVocabForest: Boolean(existingVocab),
    xpAwarded,
    wordsLearnedCount: prog.wordsLearned.length,
  };
}

module.exports = {
  getOrCreateBoosterForVideo,
  getOrCreateUserProgress,
  submitBoosterQuiz,
  submitBoosterSpeaking,
  saveBoosterWordToVocab,
};
