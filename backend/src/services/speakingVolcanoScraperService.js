'use strict';

const crypto = require('crypto');
const Passage = require('../models/Passage');
const ReadAloudAttempt = require('../models/ReadAloudAttempt');
const ReadingPassage = require('../models/ReadingPassage');
const {
  DEFAULT_INTEREST_TAXONOMY,
  DEFAULT_SKIP_INTERESTS,
  getActiveTaxonomy,
  mapFreeTextToInterests,
} = require('./interestTaxonomyService');
const { getDateInTimezone } = require('./activityService');

const SCRAPER_USER_AGENT = 'LinGrowAI-SpeakingVolcano/1.0 (https://github.com/23z153/lingrow; educational-read-aloud)';

const LEVEL_WORD_TARGETS = {
  Beginner: { min: 50, max: 80, ideal: 68 },
  Intermediate: { min: 65, max: 98, ideal: 82 },
  Advanced: { min: 75, max: 112, ideal: 92 },
};

const INTEREST_SEARCH_TOPICS = {
  'technology-software': [
    'Open-source software', 'Cloud computing', 'Cybersecurity', 'Linux kernel',
    'World Wide Web', 'Version control', 'Encryption', 'Computer network',
    'Software engineering', 'Mobile operating system', 'Web browser', 'Database',
  ],
  'ai-data': [
    'Artificial intelligence', 'Machine learning', 'Neural network', 'Natural language processing',
    'Computer vision', 'Data science', 'Robotics', 'Turing test',
    'Speech recognition', 'Deep learning', 'Recommendation system', 'Automation',
  ],
  engineering: [
    'Civil engineering', 'Electrical engineering', 'Mechanical engineering', 'Semiconductor',
    'Suspension bridge', 'Steam turbine', 'Solar panel', 'Robotics engineering',
    'Aerospace engineering', 'Integrated circuit', 'Wind turbine', 'Electric motor',
  ],
  'medicine-health': [
    'Public health', 'Vaccination', 'Human nutrition', 'Sleep',
    'Mental health', 'Physical exercise', 'Immune system', 'Preventive healthcare',
    'Cardiovascular fitness', 'Medical ethics', 'Biotechnology', 'Antibiotics',
  ],
  'business-startups': [
    'Entrepreneurship', 'Startup company', 'Product management', 'Supply chain',
    'Leadership', 'Teamwork', 'Digital marketing', 'Social enterprise',
    'Remote work', 'Project management', 'Innovation', 'Organizational culture',
  ],
  'finance-economics': [
    'Personal finance', 'Macroeconomics', 'International trade', 'Financial literacy',
    'Microfinance', 'Central bank', 'Sustainable investing', 'Inflation',
    'Behavioral economics', 'Fintech', 'Compound interest', 'Supply and demand',
  ],
  'science-space': [
    'Space exploration', 'Solar System', 'Hubble Space Telescope', 'James Webb Space Telescope',
    'Mars rover', 'Quantum mechanics', 'Photosynthesis', 'Periodic table',
    'Exoplanet', 'International Space Station', 'Gravity', 'Black hole',
  ],
  environment: [
    'Renewable energy', 'Biodiversity', 'Coral reef', 'Rainforest',
    'Climate resilience', 'Urban forest', 'Water conservation', 'Circular economy',
    'Ocean conservation', 'Geothermal energy', 'Recycling', 'Reforestation',
  ],
  sports: [
    'Olympic Games', 'Sports psychology', 'Marathon', 'Association football',
    'Cricket', 'Badminton', 'Swimming', 'Basketball',
    'Endurance training', 'Gymnastics', 'Tennis', 'Athletics',
  ],
  'entertainment-media': [
    'History of cinema', 'Animation', 'Podcast', 'Video game design',
    'Journalism', 'Public broadcasting', 'Sound recording', 'Storytelling',
    'Documentary film', 'Symphony orchestra', 'Digital media', 'Theatre',
  ],
  'arts-design': [
    'Architecture', 'User experience design', 'Typography', 'Photography',
    'Renaissance art', 'Industrial design', 'Watercolor painting', 'Origami',
    'Graphic design', 'Pottery', 'Impressionism', 'Museum',
  ],
  'history-culture': [
    'Silk Road', 'Ancient Egypt', 'Library of Alexandria', 'Printing press',
    'Industrial Revolution', 'World Heritage Site', 'Linguistics', 'Ancient Greece',
    'Maritime history', 'Paper', 'Compass', 'Renaissance',
  ],
  'law-politics': [
    'Rule of law', 'United Nations', 'Human rights', 'Digital privacy',
    'Constitutional law', 'Diplomacy', 'Freedom of the press', 'Democracy',
    'Environmental law', 'Civic engagement', 'Intellectual property', 'Public policy',
  ],
  'education-careers': [
    'Lifelong learning', 'Critical thinking', 'Public speaking', 'Time management',
    'Mentorship', 'Active listening', 'Higher education', 'Study skills',
    'Scientific method', 'Literacy', 'Library', 'Collaboration',
  ],
  'travel-food': [
    'Culinary arts', 'Mediterranean cuisine', 'Coffee', 'Tea',
    'Ecotourism', 'Spices', 'Rail transport', 'Bread',
    'Street food', 'Chocolate', 'Botanical garden', 'National park',
  ],
};

function getWikimediaEndpoint(interestKey, level, attemptIdx = 0) {
  if (level === 'Beginner') {
    return {
      api: 'https://simple.wikipedia.org/w/api.php',
      sourceName: 'Simple English Wikipedia',
      license: 'CC BY-SA 4.0',
    };
  }
  if ((interestKey === 'travel-food' || interestKey === 'history-culture') && attemptIdx % 3 === 1) {
    return {
      api: 'https://en.wikivoyage.org/w/api.php',
      sourceName: 'Wikivoyage',
      license: 'CC BY-SA 4.0',
    };
  }
  return {
    api: 'https://en.wikipedia.org/w/api.php',
    sourceName: 'Wikipedia',
    license: 'CC BY-SA 4.0',
  };
}

function cleanScrapedExtract(rawText) {
  if (!rawText) return '';
  let text = String(rawText)
    .replace(/\[[^\]]*\]/g, '') // remove [1], [citation needed]
    .replace(/\((?:listen|pronounced|\/[^)]+\/|[^)]*[ˈˌɪʊəɛæɑɔʌʃʒθðŋ][^)]*)\)/gi, '') // remove IPA/audio notes
    .replace(/\s*\([^)]{0,40}\blisten\b[^)]*\)/gi, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Remove stray empty parentheses left after cleaning
  text = text.replace(/\(\s*[;,]?\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  // Clean space before punctuation
  text = text.replace(/\s+([.,;:!?])/g, '$1');
  return text;
}

function isDisambiguationOrList(title, text) {
  const t = String(title || '').toLowerCase();
  const body = String(text || '').toLowerCase();
  if (/^(list of|index of|outline of|timeline of|glossary of|category:|portal:|template:)/i.test(t)) return true;
  if (body.includes('may refer to:') || body.includes('can refer to:')) return true;
  if (body.includes('is a disambiguation page')) return true;
  return false;
}

function trimToShortPassage(cleanText, level = 'Intermediate') {
  const targets = LEVEL_WORD_TARGETS[level] || LEVEL_WORD_TARGETS.Intermediate;
  const sentences = cleanText.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [cleanText];

  let selected = '';
  let words = 0;

  for (const s of sentences) {
    const sentence = s.trim();
    if (!sentence) continue;
    const sWords = sentence.split(/\s+/).length;
    if (words > 0 && words + sWords > targets.max) {
      break;
    }
    selected = selected ? `${selected} ${sentence}` : sentence;
    words += sWords;
    if (words >= targets.ideal) break;
  }

  // If the first sentence alone exceeded max, gracefully cap at max words on a clean comma/word boundary
  if (!selected && sentences[0]) {
    const parts = sentences[0].trim().split(/\s+/).slice(0, targets.max);
    selected = parts.join(' ').replace(/[,;:\-]+$/, '') + '.';
    words = parts.length;
  }

  if (words < targets.min) return null;
  // Ensure clean ending punctuation
  if (!/[.!?]$/.test(selected)) selected += '.';
  return { text: selected, wordCount: selected.split(/\s+/).length };
}

function userHashOffset(userId, salt = '') {
  const hex = crypto.createHash('sha256').update(`${userId}:${salt}`).digest('hex');
  return parseInt(hex.slice(0, 8), 16);
}

async function fetchWikimediaCandidates(query, endpoint, offset = 0) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: '8',
    gsroffset: String(offset % 15),
    prop: 'extracts|info',
    exintro: '1',
    explaintext: '1',
    exsectionformat: 'plain',
    inprop: 'url',
    format: 'json',
    origin: '*',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(`${endpoint.api}?${params.toString()}`, {
      headers: { 'User-Agent': SCRAPER_USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    return pages
      .filter((p) => p && p.title && p.extract)
      .map((p) => ({
        pageId: p.pageid,
        title: String(p.title).trim(),
        rawExtract: String(p.extract),
        url: p.fullurl || '',
        sourceName: endpoint.sourceName,
        license: endpoint.license,
      }));
  } catch (_err) {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveUserInterestKeys(user, taxonomy) {
  const validKeys = new Set(taxonomy.map((t) => t.key));
  const keys = [];

  if (Array.isArray(user?.interests)) {
    for (const raw of user.interests) {
      const k = String(raw || '').trim().toLowerCase();
      if (validKeys.has(k) && !keys.includes(k)) keys.push(k);
    }
  }

  if (user?.interestsFreeText) {
    const mapped = await mapFreeTextToInterests(user.interestsFreeText, taxonomy);
    for (const mk of mapped) {
      if (validKeys.has(mk) && !keys.includes(mk)) keys.push(mk);
    }
  }

  const personalizedFromSurvey = keys.length > 0;
  if (!personalizedFromSurvey) {
    for (const def of DEFAULT_SKIP_INTERESTS) {
      if (validKeys.has(def) && !keys.includes(def)) keys.push(def);
    }
  }

  return { interestKeys: keys, personalizedFromSurvey };
}

function buildSearchSlots(interestKeys, freeText, userId, count, salt) {
  const slots = [];
  const seed = userHashOffset(String(userId || 'anon'), String(salt || '0'));

  // If user entered freeText interests in the survey, dedicate the first slot directly to their custom phrase!
  const cleanFreeText = String(freeText || '').trim();
  if (cleanFreeText) {
    slots.push({
      interestKey: interestKeys[0] || 'education-careers',
      query: cleanFreeText,
      offset: seed % 4,
    });
  }

  for (let i = 0; slots.length < count; i += 1) {
    const key = interestKeys[i % interestKeys.length];
    const pool = INTEREST_SEARCH_TOPICS[key] || [key.replace(/-/g, ' ')];
    const idx = (seed + i * 3 + Math.floor(i / interestKeys.length) * 5) % pool.length;
    slots.push({
      interestKey: key,
      query: pool[idx],
      offset: (seed + i * 7) % 15,
    });
  }

  return slots;
}

/**
 * Fallback helper: creates a unique user-scoped read-aloud excerpt from curated ReadingPassage
 * when live network scraping is offline or rate-limited.
 */
async function fillFromCuratedReadingPassages({
  user,
  targetLevel,
  interestKeys,
  taxonomyMap,
  needed,
  excludedTitles,
  batchDate,
}) {
  if (needed <= 0) return [];
  const query = { status: 'approved', interestKeys: { $in: interestKeys } };
  let curated = await ReadingPassage.find(query).limit(30).lean();
  if (curated.length === 0) {
    curated = await ReadingPassage.find({ status: 'approved' }).limit(20).lean();
  }

  const seed = userHashOffset(String(user._id), `${Date.now()}`);
  const rotated = [...curated].sort((a, b) => {
    const ha = userHashOffset(String(user._id), a.slug || a.title);
    const hb = userHashOffset(String(user._id), b.slug || b.title);
    return (ha % 97) - (hb % 97);
  });

  const created = [];
  for (const rp of rotated) {
    if (created.length >= needed) break;
    const normTitle = rp.title.toLowerCase();
    if (excludedTitles.has(normTitle)) continue;

    const clean = cleanScrapedExtract(rp.body);
    const trimmed = trimToShortPassage(clean, targetLevel);
    if (!trimmed) continue;

    const matchedKey = (rp.interestKeys || []).find((k) => interestKeys.includes(k)) || interestKeys[0];
    const cat = taxonomyMap.get(matchedKey);
    const doc = await Passage.create({
      title: rp.title,
      level: targetLevel,
      department: 'General',
      text: trimmed.text,
      wordCount: trimmed.wordCount,
      source: 'curated',
      sourceName: "LinGrow Scholar's Library",
      sourceUrl: '',
      license: 'Curated Educational Content',
      interestKeys: [matchedKey],
      interestLabel: cat ? cat.label : matchedKey,
      targetUser: user._id,
      externalKey: `curated:${rp.slug || rp._id}:${user._id}:${seed}`,
      batchDate: batchDate || getDateInTimezone(new Date(), user?.timezone),
      active: true,
    });
    excludedTitles.add(normTitle);
    created.push(doc.toObject());
  }
  return created;
}

/**
 * Main entry point: returns 5 short Read Aloud passages personalized to `user.interests`
 * and `user.interestsFreeText`, scraped from copyright-free Wikimedia sources and made
 * unique for every user.
 */
async function getPersonalizedSpeakingVolcanoPassages({
  user,
  targetLevel = 'Intermediate',
  refresh = false,
  count = 5,
  forceScrape = false,
  now = new Date(),
} = {}) {
  const taxonomy = await getActiveTaxonomy();
  const taxonomyMap = new Map(taxonomy.map((t) => [t.key, t]));
  const { interestKeys, personalizedFromSurvey } = await resolveUserInterestKeys(user, taxonomy);
  const batchDate = getDateInTimezone(now, user?.timezone);

  // Exclude passages the user has already attempted
  const attemptedIds = await ReadAloudAttempt.find({ user: user._id }).distinct('passage');
  const attemptedIdSet = new Set(attemptedIds.map((id) => String(id)));

  // Check if user already has unattempted personalized passages for TODAY's date, interests & level
  const existingForUser = await Passage.find({
    active: true,
    targetUser: user._id,
    level: targetLevel,
    batchDate,
    interestKeys: { $in: interestKeys },
    _id: { $nin: attemptedIds },
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!refresh && existingForUser.length >= count) {
    return {
      passages: existingForUser.slice(0, count),
      interestKeys,
      personalizedFromSurvey,
      batchDate,
    };
  }

  // Gather titles/externalKeys already assigned to this user OR to other users so every user gets unique articles
  const [userOwned, otherOwned] = await Promise.all([
    Passage.find({ targetUser: user._id }).select('title externalKey').lean(),
    Passage.find({ targetUser: { $ne: null, $ne: user._id } }).select('title externalKey').limit(400).lean(),
  ]);

  const excludedTitles = new Set();
  const excludedExternalKeys = new Set();
  for (const p of [...userOwned, ...otherOwned]) {
    if (p.title) excludedTitles.add(p.title.toLowerCase());
    if (p.externalKey) excludedExternalKeys.add(p.externalKey);
  }

  // If refreshing, also exclude the currently displayed unattempted ones so "Show different passages" always yields new ones
  if (refresh) {
    for (const p of existingForUser) {
      if (p.title) excludedTitles.add(p.title.toLowerCase());
    }
  }

  const salt = refresh ? `${batchDate}:${Date.now()}` : batchDate;
  const slots = buildSearchSlots(interestKeys, user?.interestsFreeText, user._id, count, salt);
  const allowLiveNetwork = process.env.NODE_ENV !== 'test' || forceScrape || process.env.ENABLE_LIVE_SCRAPER_IN_TEST === '1';

  const newlyScraped = [];
  if (allowLiveNetwork) {
    const candidateGroups = await Promise.all(
      slots.map(async (slot, idx) => {
        const endpoint = getWikimediaEndpoint(slot.interestKey, targetLevel, idx);
        let candidates = await fetchWikimediaCandidates(slot.query, endpoint, slot.offset);
        // Fallback from Simple Wikipedia / Wikivoyage to main Wikipedia if sparse
        if (candidates.length === 0 && endpoint.api !== 'https://en.wikipedia.org/w/api.php') {
          candidates = await fetchWikimediaCandidates(
            slot.query,
            { api: 'https://en.wikipedia.org/w/api.php', sourceName: 'Wikipedia', license: 'CC BY-SA 4.0' },
            slot.offset
          );
        }
        return { slot, candidates };
      })
    );

    for (const { slot, candidates } of candidateGroups) {
      if (newlyScraped.length >= count) break;
      const cat = taxonomyMap.get(slot.interestKey);

      for (const cand of candidates) {
        const normTitle = cand.title.toLowerCase();
        const extKey = `${cand.sourceName}:${cand.pageId}`;
        if (excludedTitles.has(normTitle) || excludedExternalKeys.has(extKey)) continue;
        if (isDisambiguationOrList(cand.title, cand.rawExtract)) continue;

        const clean = cleanScrapedExtract(cand.rawExtract);
        const trimmed = trimToShortPassage(clean, targetLevel);
        if (!trimmed) continue;

        const saved = await Passage.create({
          title: cand.title,
          level: targetLevel,
          department: 'General',
          text: trimmed.text,
          wordCount: trimmed.wordCount,
          source: 'scraped',
          sourceName: cand.sourceName,
          sourceUrl: cand.url,
          license: cand.license,
          interestKeys: [slot.interestKey],
          interestLabel: cat ? cat.label : slot.interestKey,
          targetUser: user._id,
          externalKey: extKey,
          batchDate,
          active: true,
        });

        excludedTitles.add(normTitle);
        excludedExternalKeys.add(extKey);
        newlyScraped.push(saved.toObject());
        break;
      }
    }
  }

  let combined = [...newlyScraped];

  // Fill any remaining slots from unattempted existing user passages (if not refreshing)
  if (!refresh && combined.length < count) {
    for (const p of existingForUser) {
      if (combined.length >= count) break;
      if (!combined.some((c) => String(c._id) === String(p._id)) && !attemptedIdSet.has(String(p._id))) {
        combined.push(p);
      }
    }
  }

  // Offline / curated fallback scoped uniquely to this user
  if (combined.length < count) {
    const curatedFill = await fillFromCuratedReadingPassages({
      user,
      targetLevel,
      interestKeys,
      taxonomyMap,
      needed: count - combined.length,
      excludedTitles,
      batchDate,
    });
    combined = [...combined, ...curatedFill];
  }

  return {
    passages: combined.slice(0, count),
    interestKeys,
    personalizedFromSurvey,
    batchDate,
  };
}

module.exports = {
  INTEREST_SEARCH_TOPICS,
  cleanScrapedExtract,
  trimToShortPassage,
  isDisambiguationOrList,
  resolveUserInterestKeys,
  getPersonalizedSpeakingVolcanoPassages,
};
