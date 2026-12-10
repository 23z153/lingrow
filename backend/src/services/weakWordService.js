/**
 * weakWordService.js — Weak Words Lab Daily Internet Scraper, Progress & Spaced Repetition Engine
 */

const WeakWord = require('../models/WeakWord');
const DailyWeakWordSet = require('../models/DailyWeakWordSet');
const WeakWordDailyProgress = require('../models/WeakWordDailyProgress');
const User = require('../models/User');
const { chatCompletion, DEFAULT_FAST_MODEL } = require('./ollamaClient');
const { awardXP, maybeAwardBadge, getDragonEvolution } = require('./progressService');

// Built-in phonetic dictionary for instant fallback without network latency
const LOCAL_PHONETICS = {
  algorithm: { phonetic: '/ˈæl.ɡə.rɪ.ðəm/', exampleSentence: 'The search algorithm processes millions of queries efficiently.' },
  asynchronous: { phonetic: '/eɪˈsɪŋ.krə.nəs/', exampleSentence: 'Node.js uses asynchronous non-blocking event loops for scalability.' },
  architecture: { phonetic: '/ˈɑː.kɪ.tek.tʃər/', exampleSentence: 'A clean software architecture decouples business logic from frameworks.' },
  scalable: { phonetic: '/ˈskeɪ.lə.bəl/', exampleSentence: 'Cloud microservices provide a scalable foundation for modern web apps.' },
  optimization: { phonetic: '/ˌɒp.tɪ.maɪˈzeɪ.ʃən/', exampleSentence: 'Database query optimization drastically reduced API response times.' },
  repository: { phonetic: '/rɪˈpɒz.ɪ.tər.i/', exampleSentence: 'Clone the Git repository to your local development environment.' },
  infrastructure: { phonetic: '/ˈɪn.frə.strʌk.tʃər/', exampleSentence: 'Serverless infrastructure removes the operational overhead of server maintenance.' },
  relational: { phonetic: '/rɪˈleɪ.ʃən.əl/', exampleSentence: 'PostgreSQL is a powerful open-source relational database management system.' },
  indexing: { phonetic: '/ˈɪn.deks.ɪŋ/', exampleSentence: 'Proper indexing speeds up query filtering on high-volume tables.' },
  efficiency: { phonetic: '/ɪˈfɪʃ.ən.si/', exampleSentence: 'Code refactoring improved the memory efficiency of the backend process.' },
  benchmark: { phonetic: '/ˈbentʃ.mɑːk/', exampleSentence: 'We ran a performance benchmark to compare HTTP throughput under load.' },
  compliance: { phonetic: '/kəmˈplaɪ.əns/', exampleSentence: 'The engineering team ensured data privacy compliance with regulatory standards.' },
  synchronization: { phonetic: '/ˌsɪŋ.krə.naɪˈzeɪ.ʃən/', exampleSentence: 'Thread synchronization prevents race conditions during concurrent data access.' },
  parameter: { phonetic: '/pəˈræm.ɪ.tər/', exampleSentence: 'Pass the configuration parameter to initialize the API client.' },
  hierarchy: { phonetic: '/ˈhaɪə.rɑː.ki/', exampleSentence: 'The class hierarchy defines clean object inheritance across the module.' },
};

/**
 * Enriches a word with IPA phonetic transcription and an example sentence
 * Uses the fast qwen2.5:3b model without verifier loop. Gracefully falls back to empty strings.
 */
async function enrichWordWithFastModel(word) {
  const cleanWord = (word || '').toLowerCase().trim();
  if (!cleanWord) return { phonetic: '', exampleSentence: '' };

  // Check instant local lookup
  if (LOCAL_PHONETICS[cleanWord]) {
    return { ...LOCAL_PHONETICS[cleanWord] };
  }

  const promptMessages = [
    {
      role: 'system',
      content:
        'You are an English pronunciation and vocabulary tutor. For the given English word, provide its IPA phonetic transcription (e.g. "/ˈkɒn.trækt/") and ONE clear, natural example sentence in an academic or workplace context.\nOutput strictly valid JSON with keys "phonetic" and "exampleSentence" only.',
    },
    {
      role: 'user',
      content: `Word: "${cleanWord}"\nJSON format: {"phonetic":"/IPA/","exampleSentence":"Sentence using the word."}`,
    },
  ];

  try {
    const res = await chatCompletion({
      model: DEFAULT_FAST_MODEL,
      messages: promptMessages,
      temperature: 0.3,
      numPredict: 90,
      timeoutMs: 4000,
    });

    if (res && res.content) {
      const cleaned = res.content.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        phonetic: typeof parsed.phonetic === 'string' ? parsed.phonetic.trim() : '',
        exampleSentence: typeof parsed.exampleSentence === 'string' ? parsed.exampleSentence.trim() : '',
      };
    }
  } catch (err) {
    // Model offline or invalid JSON response — safe fallback
  }

  return {
    phonetic: `/${cleanWord}/`,
    exampleSentence: `Practice pronouncing the word "${cleanWord}" clearly in a sentence.`,
  };
}

/**
 * Spaced repetition interval calculator
 * Review schedule:
 *  - Streak 1: +1 day (Learning)
 *  - Streak 2: +2 days (Almost)
 *  - Streak 3: +4 days (Mastered)
 *  - Streak 4+: +7 days (Mastered)
 */
function calculateNextReview({ correct, currentStreak = 0 }) {
  if (!correct) {
    return {
      nextStreak: 0,
      stage: 'learning',
      nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // +1 day
      xpAwarded: 0,
      becameMastered: false,
    };
  }

  const nextStreak = currentStreak + 1;
  let intervalDays = 1;
  let stage = 'learning';

  if (nextStreak === 1) {
    intervalDays = 1;
    stage = 'learning';
  } else if (nextStreak === 2) {
    intervalDays = 2;
    stage = 'almost';
  } else if (nextStreak >= 3) {
    intervalDays = nextStreak === 3 ? 4 : 7;
    stage = 'mastered';
  }

  const becameMastered = nextStreak >= 3;
  const baseXP = 5;
  const masteryBonus = becameMastered && currentStreak < 3 ? 10 : 0;
  const xpAwarded = baseXP + masteryBonus;

  const nextReviewAt = new Date(Date.now() + intervalDays * 24 * 60 * 60 * 1000);

  return {
    nextStreak,
    stage,
    nextReviewAt,
    xpAwarded,
    becameMastered,
  };
}

/**
 * Processes a practice review result for a weak word
 */
async function recordReviewResult({ weakWord, correct, user }) {
  const result = calculateNextReview({
    correct,
    currentStreak: weakWord.correctStreak,
  });

  weakWord.correctStreak = result.nextStreak;
  weakWord.stage = result.stage;
  weakWord.nextReviewAt = result.nextReviewAt;
  weakWord.lastResult = correct ? 'correct' : 'wrong';

  await weakWord.save();

  // Award XP if correct
  if (result.xpAwarded > 0) {
    await awardXP(user, result.xpAwarded);
  }

  // Check if Word Smith badge should be unlocked (10 mastered words)
  let badgeUnlocked = null;
  if (result.becameMastered) {
    const masteredCount = await WeakWord.countDocuments({
      userId: user._id,
      stage: 'mastered',
    });
    if (masteredCount >= 10) {
      badgeUnlocked = await maybeAwardBadge(user, 'word_smith', 50);
    }
  }

  return {
    weakWord,
    xpAwarded: result.xpAwarded,
    becameMastered: result.becameMastered,
    badgeUnlocked,
  };
}

/**
 * Aggregates top 10 most missed words across a teacher's students
 */
async function getClassWeakWordsSummary({ teacherUser }) {
  // Find all students
  const studentFilter = { role: 'student' };
  if (teacherUser.batch) {
    studentFilter.batch = new RegExp(`^${teacherUser.batch}$`, 'i');
  }

  const students = await User.find(studentFilter).select('_id name');
  const studentIds = students.map((s) => s._id);

  if (studentIds.length === 0) {
    return { topMissed: [], totalStudents: 0 };
  }

  const summary = await WeakWord.aggregate([
    { $match: { userId: { $in: studentIds } } },
    {
      $group: {
        _id: '$word',
        totalMisses: { $sum: '$missCount' },
        studentIds: { $addToSet: '$userId' },
        masteredCount: {
          $sum: { $cond: [{ $eq: ['$stage', 'mastered'] }, 1, 0] },
        },
        learningCount: {
          $sum: { $cond: [{ $ne: ['$stage', 'mastered'] }, 1, 0] },
        },
      },
    },
    {
      $project: {
        word: '$_id',
        totalMisses: 1,
        studentCount: { $size: '$studentIds' },
        masteredCount: 1,
        learningCount: 1,
      },
    },
    { $sort: { totalMisses: -1, studentCount: -1 } },
    { $limit: 10 },
  ]);

  return {
    topMissed: summary,
    totalStudents: studentIds.length,
  };
}

// ============================================================================
// DAILY 5 INTERNET-SCRAPED WORDS PIPELINE (Weak Words Lab Revamp)
// ============================================================================

const DAILY_THEMES = [
  'eloquence', 'resilience', 'persuasion', 'strategy', 'cognition',
  'diplomacy', 'innovation', 'clarity', 'precision', 'integrity',
  'leadership', 'collaboration', 'momentum', 'empathy', 'rhetoric',
  'efficiency', 'analysis', 'adaptability', 'architecture', 'discourse',
];

const CURATED_FALLBACK_DAILY_WORDS = [
  { word: 'eloquence', displayWord: 'Eloquence', phonetic: '/ˈɛl.ə.kwəns/', partOfSpeech: 'noun', meaning: 'Fluent, persuasive, and expressive speaking or writing.', exampleSentence: 'Her eloquence during the conference keynote captivated every listener.', source: 'Curated Lexicon' },
  { word: 'ubiquitous', displayWord: 'Ubiquitous', phonetic: '/juːˈbɪk.wɪ.təs/', partOfSpeech: 'adjective', meaning: 'Present, appearing, or found everywhere at the same time.', exampleSentence: 'Cloud storage tools have become ubiquitous in modern engineering teams.', source: 'Curated Lexicon' },
  { word: 'ephemeral', displayWord: 'Ephemeral', phonetic: '/ɪˈfɛm.ər.əl/', partOfSpeech: 'adjective', meaning: 'Lasting for only a very short period of time.', exampleSentence: 'Viral social trends are often ephemeral compared to timeless fundamentals.', source: 'Curated Lexicon' },
  { word: 'perspicacious', displayWord: 'Perspicacious', phonetic: '/ˌpɜː.spɪˈkeɪ.ʃəs/', partOfSpeech: 'adjective', meaning: 'Having keen mental perception and deep understanding of complex matters.', exampleSentence: 'The perspicacious analyst detected the hidden anomaly within minutes.', source: 'Curated Lexicon' },
  { word: 'equanimity', displayWord: 'Equanimity', phonetic: '/ˌɛk.wəˈnɪm.ɪ.ti/', partOfSpeech: 'noun', meaning: 'Mental calmness and composure, especially in a difficult or high-pressure situation.', exampleSentence: 'He fielded tough interview questions with remarkable equanimity.', source: 'Curated Lexicon' },
  { word: 'magnanimous', displayWord: 'Magnanimous', phonetic: '/mæɡˈnæn.ɪ.məs/', partOfSpeech: 'adjective', meaning: 'Generous or forgiving, especially toward a rival or less powerful person.', exampleSentence: 'Even after winning the debate, she was magnanimous in praising her opponents.', source: 'Curated Lexicon' },
  { word: 'fastidious', displayWord: 'Fastidious', phonetic: '/fæsˈtɪd.i.əs/', partOfSpeech: 'adjective', meaning: 'Very attentive to and concerned about accuracy, precision, and detail.', exampleSentence: 'The lead architect was fastidious about API contract documentation.', source: 'Curated Lexicon' },
  { word: 'paradigm', displayWord: 'Paradigm', phonetic: '/ˈpær.ə.daɪm/', partOfSpeech: 'noun', meaning: 'A typical example, pattern, or underlying framework of something.', exampleSentence: 'Serverless computing introduced a new paradigm for deploying microservices.', source: 'Curated Lexicon' },
  { word: 'resilience', displayWord: 'Resilience', phonetic: '/rɪˈzɪl.i.əns/', partOfSpeech: 'noun', meaning: 'The capacity to recover quickly from difficulties and adapt to adversity.', exampleSentence: 'System resilience ensures the service stays online during traffic spikes.', source: 'Curated Lexicon' },
  { word: 'ambiguous', displayWord: 'Ambiguous', phonetic: '/æmˈbɪɡ.ju.əs/', partOfSpeech: 'adjective', meaning: 'Open to more than one interpretation; not having one clear meaning.', exampleSentence: 'Avoid ambiguous requirements when writing technical specifications.', source: 'Curated Lexicon' },
  { word: 'cogent', displayWord: 'Cogent', phonetic: '/ˈkoʊ.dʒənt/', partOfSpeech: 'adjective', meaning: 'Clear, logical, and convincing in argument or presentation.', exampleSentence: 'She presented a cogent defense for migrating the database cluster.', source: 'Curated Lexicon' },
  { word: 'pragmatic', displayWord: 'Pragmatic', phonetic: '/præɡˈmæt.ɪk/', partOfSpeech: 'adjective', meaning: 'Dealing with things sensibly and realistically based on practical outcomes.', exampleSentence: 'They adopted a pragmatic release plan to ship core features before finals.', source: 'Curated Lexicon' },
  { word: 'mitigate', displayWord: 'Mitigate', phonetic: '/ˈmɪt.ɪ.ɡeɪt/', partOfSpeech: 'verb', meaning: 'To make something less severe, harmful, or painful.', exampleSentence: 'Rate limiting helps mitigate the risk of denial-of-service attacks.', source: 'Curated Lexicon' },
  { word: 'nuance', displayWord: 'Nuance', phonetic: '/ˈnjuː.ɑːns/', partOfSpeech: 'noun', meaning: 'A subtle difference in meaning, expression, tone, or shading.', exampleSentence: 'Understanding cultural nuance strengthens cross-border team communication.', source: 'Curated Lexicon' },
  { word: 'synthesize', displayWord: 'Synthesize', phonetic: '/ˈsɪn.θə.saɪz/', partOfSpeech: 'verb', meaning: 'To combine separate ideas, facts, or elements into a coherent whole.', exampleSentence: 'Good researchers synthesize insights from multiple peer-reviewed studies.', source: 'Curated Lexicon' },
  { word: 'lucid', displayWord: 'Lucid', phonetic: '/ˈluː.sɪd/', partOfSpeech: 'adjective', meaning: 'Expressed clearly; easy to understand and logically structured.', exampleSentence: 'The mentor gave a lucid explanation of asynchronous callbacks.', source: 'Curated Lexicon' },
  { word: 'tenacious', displayWord: 'Tenacious', phonetic: '/təˈneɪ.ʃəs/', partOfSpeech: 'adjective', meaning: 'Holding firmly to a purpose or goal; persistent and determined.', exampleSentence: 'Her tenacious debugging uncovered the race condition late at night.', source: 'Curated Lexicon' },
  { word: 'candid', displayWord: 'Candid', phonetic: '/ˈkæn.dɪd/', partOfSpeech: 'adjective', meaning: 'Truthful and straightforward; frank and open in expression.', exampleSentence: 'The retrospective meeting encouraged candid feedback from every developer.', source: 'Curated Lexicon' },
  { word: 'collaborate', displayWord: 'Collaborate', phonetic: '/kəˈlæb.ə.reɪt/', partOfSpeech: 'verb', meaning: 'To work jointly with others on an activity or shared project.', exampleSentence: 'Designers and engineers collaborate closely during sprint planning.', source: 'Curated Lexicon' },
  { word: 'veracity', displayWord: 'Veracity', phonetic: '/vəˈræs.ɪ.ti/', partOfSpeech: 'noun', meaning: 'Conformity to facts; accuracy and habitual truthfulness.', exampleSentence: 'Always verify the veracity of cited statistics before quoting them.', source: 'Curated Lexicon' },
];

function getFormattedDateStr(d = new Date()) {
  return d.toISOString().split('T')[0]; // YYYY-MM-DD
}

function getDaySeed(dateStr) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function capitalizeWord(w) {
  if (!w) return '';
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

const KNOWN_SYLLABLES = {
  orotund: 'or · o · tund',
  debonair: 'deb · o · nair',
  aficionado: 'a · fi · cio · na · do',
  permeable: 'per · me · a · ble',
  erstwhile: 'erst · while',
  maelstrom: 'mael · strom',
  eloquence: 'el · o · quence',
  ubiquitous: 'u · biq · ui · tous',
  ephemeral: 'e · phem · er · al',
  perspicacious: 'per · spi · ca · cious',
  equanimity: 'e · qua · nim · i · ty',
  magnanimous: 'mag · nan · i · mous',
  fastidious: 'fas · tid · i · ous',
  paradigm: 'par · a · digm',
  resilience: 're · sil · ience',
  ambiguous: 'am · big · u · ous',
  cogent: 'co · gent',
  pragmatic: 'prag · mat · ic',
  mitigate: 'mit · i · gate',
  nuance: 'nu · ance',
  synthesize: 'syn · the · size',
  lucid: 'lu · cid',
  tenacious: 'te · na · cious',
  candid: 'can · did',
  collaborate: 'col · lab · o · rate',
  veracity: 've · rac · i · ty',
};

function syllabifyWord(word) {
  const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return '';
  if (KNOWN_SYLLABLES[w]) return KNOWN_SYLLABLES[w];
  if (w.length <= 3) return w;

  const vowels = 'aeiouy';
  const isVowel = (idx) => {
    const c = w[idx];
    if (!c || !vowels.includes(c)) return false;
    if (c === 'u' && idx > 0 && w[idx - 1] === 'q') return false;
    return true;
  };

  const groups = [];
  let i = 0;
  while (i < w.length) {
    if (isVowel(i)) {
      const start = i;
      while (i < w.length && isVowel(i)) {
        if (i > start) {
          const pair = w[i - 1] + w[i];
          const prev = w[start - 1] || '';
          if (['ee', 'oo', 'ai', 'au', 'ay', 'oa', 'oi', 'ou', 'oy', 'eu', 'ei', 'ey', 'ie', 'ui'].includes(pair)) {
            // keep digraph together
          } else if (pair === 'ea' && !w.slice(Math.max(0, start - 2), i + 4).includes('eable')) {
            // keep common ea except -eable
          } else if ((prev === 't' || prev === 'c' || prev === 's') && pair === 'io') {
            // -tion / -sion / -cious
          } else {
            break;
          }
        }
        i++;
      }
      groups.push({ start, end: i });
    } else {
      i++;
    }
  }

  if (groups.length > 1) {
    const last = groups[groups.length - 1];
    if (last.start === w.length - 1 && w[last.start] === 'e' && !(w[last.start - 1] === 'l' && !isVowel(last.start - 2))) {
      groups.pop();
    }
  }
  if (groups.length <= 1) return w;

  const digraphs = new Set(['ch', 'sh', 'th', 'ph', 'wh', 'gh', 'ck', 'qu', 'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'sc', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr', 'tw']);
  const cuts = [0];
  for (let g = 0; g < groups.length - 1; g++) {
    const cStart = groups[g].end;
    const cEnd = groups[g + 1].start;
    const cluster = w.slice(cStart, cEnd);
    let cut;
    if (cluster.length === 0) cut = cStart;
    else if (cluster.length === 1) cut = cStart;
    else if (cluster.length === 2) cut = digraphs.has(cluster) ? cStart : cStart + 1;
    else cut = cStart + 1;
    cuts.push(cut);
  }
  cuts.push(w.length);

  const segs = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    const seg = w.slice(cuts[k], cuts[k + 1]);
    if (seg) segs.push(seg);
  }
  return segs.join(' · ');
}

/**
 * Enriches a scraped candidate word using the public Free Dictionary API
 */
async function enrichScrapedWordFromDictionaryApi(candidate) {
  const cleanWord = String(candidate.word || '').toLowerCase().trim();
  const displayWord = capitalizeWord(cleanWord);
  let phonetic = candidate.phonetic || '';
  let audioUrl = '';
  let partOfSpeech = candidate.partOfSpeech || '';
  let meaning = candidate.meaning || '';
  let exampleSentence = candidate.exampleSentence || '';

  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`, {
      headers: { 'User-Agent': 'LinGrowAI-WeakWordsScraper/1.0' },
      signal: AbortSignal.timeout(4000),
    });

    if (res.ok) {
      const entries = await res.json();
      if (Array.isArray(entries) && entries.length > 0) {
        const entry = entries[0];
        if (!phonetic) {
          phonetic = entry.phonetic || (entry.phonetics || []).find((p) => p.text)?.text || '';
        }
        const audioObj = (entry.phonetics || []).find((p) => p.audio && p.audio.startsWith('http'));
        if (audioObj) audioUrl = audioObj.audio;

        for (const m of entry.meanings || []) {
          if (!partOfSpeech && m.partOfSpeech) partOfSpeech = m.partOfSpeech;
          for (const def of m.definitions || []) {
            if (!meaning && def.definition) {
              meaning = def.definition;
            }
            if (!exampleSentence && def.example) {
              exampleSentence = def.example;
            }
            if (meaning && exampleSentence) break;
          }
          if (meaning && exampleSentence) break;
        }
      }
    }
  } catch (_) {
    // Graceful dictionary enrichment fallback
  }

  return {
    word: cleanWord,
    displayWord,
    syllabification: candidate.syllabification || syllabifyWord(cleanWord),
    pronunciationGuide: candidate.pronunciationGuide || '',
    phonetic: phonetic || `/${cleanWord}/`,
    audioUrl,
    partOfSpeech: partOfSpeech || 'vocabulary',
    meaning: meaning || `An important English vocabulary term: "${displayWord}".`,
    exampleSentence: exampleSentence || `Practice pronouncing "${displayWord}" clearly in a complete sentence.`,
    source: candidate.source || 'Internet Dictionary',
  };
}

/**
 * Scrapes candidate English words from Merriam-Webster WOTD RSS and Datamuse API
 */
async function scrapeInternetWordCandidates(dateStr, excludeSet = new Set()) {
  const candidates = [];
  const seen = new Set(excludeSet);

  // 1. Scrape Merriam-Webster Word of the Day RSS feed
  try {
    const res = await fetch('https://www.merriam-webster.com/wotd/feed/rss2', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinGrowAI-Scraper/1.0)' },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const xml = await res.text();
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
      const offset = getDaySeed(dateStr) % Math.max(1, items.length);
      const rotated = [...items.slice(offset), ...items.slice(0, offset)];

      for (const match of rotated) {
        const itemXml = match[1];
        const rawWord = itemXml.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim().toLowerCase();
        const shortDef = itemXml.match(/<merriam:shortdef>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/merriam:shortdef>/i)?.[1]?.trim();
        const summary = itemXml.match(/<itunes:summary>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/itunes:summary>/i)?.[1]?.trim();
        const description = itemXml.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i)?.[1]?.trim();

        // Keep standard ASCII alphabet words for clean speech recognition
        if (rawWord && /^[a-z]{4,18}$/.test(rawWord) && shortDef && !seen.has(rawWord)) {
          seen.add(rawWord);
          const posMatch = summary?.match(/\b(noun|verb|adjective|adverb)\b/i);
          const exampleMatch = summary?.match(/\/\/\s*(.*?)(?=\n|\[|$)/);
          const pronGuideMatch = (description || summary || '').match(/\\([^\\]+)\\/);
          candidates.push({
            word: rawWord,
            syllabification: syllabifyWord(rawWord),
            pronunciationGuide: pronGuideMatch ? pronGuideMatch[1].trim() : '',
            meaning: shortDef.charAt(0).toUpperCase() + shortDef.slice(1),
            partOfSpeech: posMatch ? posMatch[1].toLowerCase() : '',
            exampleSentence: exampleMatch ? exampleMatch[1].trim() : '',
            source: 'Merriam-Webster WOTD',
          });
        }
        if (candidates.length >= 5) break;
      }
    }
  } catch (err) {
    // Graceful network fallback
  }

  // 2. Scrape rich academic/professional words from Datamuse API using daily rotating theme
  if (candidates.length < 5) {
    try {
      const themeIdx = getDaySeed(dateStr) % DAILY_THEMES.length;
      const theme = DAILY_THEMES[themeIdx];
      const res = await fetch(`https://api.datamuse.com/words?ml=${encodeURIComponent(theme)}&md=dp&max=30`, {
        headers: { 'User-Agent': 'LinGrowAI-WeakWordsScraper/1.0' },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const posMap = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' };
          for (const item of data) {
            const w = String(item.word || '').toLowerCase().trim();
            if (!/^[a-z]{5,15}$/.test(w) || seen.has(w)) continue;
            // Skip simple plurals (e.g., "leaders") for cleaner vocabulary practice
            if (w.endsWith('s') && !/(ss|us|is|ous)$/.test(w)) continue;

            const firstDef = Array.isArray(item.defs) && item.defs.length > 0 ? item.defs[0] : '';
            if (!firstDef) continue;

            const [rawPos, rawMeaning] = firstDef.split('\t');
            const cleanMeaning = (rawMeaning || firstDef).trim();
            if (!cleanMeaning || /\b(band|album|film|surname)\b/i.test(cleanMeaning)) continue;

            seen.add(w);
            candidates.push({
              word: w,
              meaning: cleanMeaning.charAt(0).toUpperCase() + cleanMeaning.slice(1),
              partOfSpeech: posMap[rawPos] || '',
              source: 'Datamuse & Dictionary API',
            });
            if (candidates.length >= 5) break;
          }
        }
      }
    } catch (err) {
      // Graceful network fallback
    }
  }

  return candidates.slice(0, 5);
}

/**
 * Scrapes and builds a 5-word set for the given dateStr
 */
async function scrapeDailyFiveWords(dateStr) {
  const recentDocs = await DailyWeakWordSet.find({ dateStr: { $lt: dateStr } })
    .sort({ dateStr: -1 })
    .limit(3)
    .select('words.word')
    .lean();

  const recentSet = new Set();
  for (const doc of recentDocs) {
    for (const w of doc.words || []) {
      if (w.word) recentSet.add(w.word.toLowerCase());
    }
  }

  let scrapedCandidates = [];
  const skipLiveScrape = process.env.NODE_ENV === 'test' && process.env.ALLOW_LIVE_SCRAPE_IN_TEST !== '1';
  if (!skipLiveScrape) {
    scrapedCandidates = await scrapeInternetWordCandidates(dateStr, recentSet);
  }

  const enrichedWords = await Promise.all(
    scrapedCandidates.map((c) => enrichScrapedWordFromDictionaryApi(c))
  );

  const usedWords = new Set(enrichedWords.map((w) => w.word));
  const seed = getDaySeed(dateStr);
  let fallbackAdded = 0;

  for (let i = 0; i < CURATED_FALLBACK_DAILY_WORDS.length && enrichedWords.length < 5; i++) {
    const item = CURATED_FALLBACK_DAILY_WORDS[(seed + i) % CURATED_FALLBACK_DAILY_WORDS.length];
    if (!usedWords.has(item.word) && !recentSet.has(item.word)) {
      usedWords.add(item.word);
      enrichedWords.push({ ...item, syllabification: syllabifyWord(item.word) });
      fallbackAdded += 1;
    }
  }

  // Final safety pass ignoring recentSet if needed to ensure 5 words
  for (let i = 0; i < CURATED_FALLBACK_DAILY_WORDS.length && enrichedWords.length < 5; i++) {
    const item = CURATED_FALLBACK_DAILY_WORDS[(seed + i) % CURATED_FALLBACK_DAILY_WORDS.length];
    if (!usedWords.has(item.word)) {
      usedWords.add(item.word);
      enrichedWords.push({ ...item, syllabification: syllabifyWord(item.word) });
      fallbackAdded += 1;
    }
  }

  const sourceType =
    fallbackAdded === 0 ? 'scraped' : fallbackAdded === enrichedWords.length ? 'curated' : 'mixed';

  return {
    words: enrichedWords.slice(0, 5),
    sourceType,
  };
}

/**
 * Gets or creates today's 5-word DailyWeakWordSet
 */
async function getDailyWeakWordSet(dateStr = getFormattedDateStr()) {
  let existing = await DailyWeakWordSet.findOne({ dateStr });
  const isTest = process.env.NODE_ENV === 'test' && process.env.ALLOW_LIVE_SCRAPE_IN_TEST !== '1';

  if (existing && Array.isArray(existing.words) && existing.words.length >= 5) {
    if (existing.sourceType !== 'curated' || isTest) {
      return existing;
    }
  }

  const { words, sourceType } = await scrapeDailyFiveWords(dateStr);

  if (existing) {
    if (sourceType !== 'curated' || !existing.words || existing.words.length < 5) {
      existing.words = words;
      existing.sourceType = sourceType;
      await existing.save();
    }
    return existing;
  }

  try {
    const doc = await DailyWeakWordSet.findOneAndUpdate(
      { dateStr },
      { $setOnInsert: { dateStr, words, sourceType } },
      { upsert: true, new: true }
    );
    return doc;
  } catch (err) {
    return await DailyWeakWordSet.findOne({ dateStr });
  }
}

/**
 * Computes total unique words learnt across all daily sessions for a user
 */
async function getTotalWordsLearntCount(userId) {
  const docs = await WeakWordDailyProgress.find({ userId }).select('completedWords').lean();
  const unique = new Set();
  for (const d of docs) {
    for (const w of d.completedWords || []) {
      unique.add(String(w).toLowerCase());
    }
  }
  return unique.size;
}

/**
 * Returns today's 5 scraped words + user's EXP and words-learnt progress
 */
async function getDailyWeakWordsForUser(user, dateStr = getFormattedDateStr()) {
  const [wordSet, dailyProgress, totalWordsLearnt] = await Promise.all([
    getDailyWeakWordSet(dateStr),
    WeakWordDailyProgress.findOne({ userId: user._id, dateStr }).lean(),
    getTotalWordsLearntCount(user._id),
  ]);

  const completedSet = new Set((dailyProgress?.completedWords || []).map((w) => w.toLowerCase()));
  const words = (wordSet?.words || []).slice(0, 5).map((w) => ({
    _id: w._id,
    word: w.word,
    displayWord: w.displayWord || capitalizeWord(w.word),
    syllabification: w.syllabification || syllabifyWord(w.word),
    pronunciationGuide: w.pronunciationGuide || '',
    phonetic: w.phonetic || `/${w.word}/`,
    audioUrl: w.audioUrl || '',
    partOfSpeech: w.partOfSpeech || 'vocabulary',
    meaning: w.meaning,
    exampleSentence: w.exampleSentence || '',
    source: w.source || 'Internet Dictionary',
    completed: completedSet.has(w.word.toLowerCase()),
  }));

  const currentXp = Number(user.xp) || 0;

  return {
    dateStr,
    sourceType: wordSet?.sourceType || 'scraped',
    words,
    completedWords: Array.from(completedSet),
    wordsLearntToday: completedSet.size,
    dailyGoal: words.length || 5,
    totalWordsLearnt,
    xp: currentXp,
    xpEarnedToday: dailyProgress?.xpEarnedToday || 0,
    xpProgress: getDragonEvolution(currentXp),
  };
}

/**
 * Marks one of today's daily words as learnt and awards XP
 */
async function completeDailyWeakWord({ user, word, dateStr = getFormattedDateStr() }) {
  const cleanWord = String(word || '').toLowerCase().trim();
  if (!cleanWord) {
    const err = new Error('word is required');
    err.status = 400;
    throw err;
  }

  const wordSet = await getDailyWeakWordSet(dateStr);
  const validToday = (wordSet?.words || []).some((w) => w.word.toLowerCase() === cleanWord);
  if (!validToday) {
    const err = new Error('Word is not in today\'s daily 5 practice set');
    err.status = 400;
    throw err;
  }

  // Ensure daily progress document exists
  await WeakWordDailyProgress.findOneAndUpdate(
    { userId: user._id, dateStr },
    { $setOnInsert: { userId: user._id, dateStr, completedWords: [], xpEarnedToday: 0 } },
    { upsert: true, new: true }
  );

  // Atomically add word only once per day so XP cannot be farmed by repeats
  const updatedProgress = await WeakWordDailyProgress.findOneAndUpdate(
    { userId: user._id, dateStr, completedWords: { $ne: cleanWord } },
    { $addToSet: { completedWords: cleanWord }, $inc: { xpEarnedToday: 10 } },
    { new: true }
  );

  let newlyCompleted = false;
  let xpAwarded = 0;
  let bonusAwarded = 0;
  let badgeUnlocked = null;
  let progressDoc = updatedProgress;

  if (updatedProgress) {
    newlyCompleted = true;
    xpAwarded = 10;

    // Daily 5-word goal completion bonus (+20 XP when completing all 5 words)
    const dailyGoal = Math.min(5, (wordSet?.words || []).length || 5);
    if (updatedProgress.completedWords.length === dailyGoal) {
      bonusAwarded = 20;
      xpAwarded += bonusAwarded;
      progressDoc = await WeakWordDailyProgress.findByIdAndUpdate(
        updatedProgress._id,
        { $inc: { xpEarnedToday: bonusAwarded } },
        { new: true }
      );
    }

    await awardXP(user, xpAwarded);
  } else {
    progressDoc = await WeakWordDailyProgress.findOne({ userId: user._id, dateStr });
  }

  const totalWordsLearnt = await getTotalWordsLearntCount(user._id);
  if (newlyCompleted && totalWordsLearnt >= 10) {
    badgeUnlocked = await maybeAwardBadge(user, 'word_smith', 50);
  }

  const currentXp = Number(user.xp) || 0;

  return {
    word: cleanWord,
    newlyCompleted,
    xpAwarded,
    bonusAwarded,
    xp: currentXp,
    xpEarnedToday: progressDoc?.xpEarnedToday || 0,
    wordsLearntToday: (progressDoc?.completedWords || []).length,
    dailyGoal: (wordSet?.words || []).length || 5,
    totalWordsLearnt,
    completedWords: progressDoc?.completedWords || [],
    xpProgress: getDragonEvolution(currentXp),
    badgeUnlocked,
  };
}

module.exports = {
  enrichWordWithFastModel,
  calculateNextReview,
  recordReviewResult,
  getClassWeakWordsSummary,
  getFormattedDateStr,
  enrichScrapedWordFromDictionaryApi,
  scrapeInternetWordCandidates,
  scrapeDailyFiveWords,
  getDailyWeakWordSet,
  getDailyWeakWordsForUser,
  completeDailyWeakWord,
};

