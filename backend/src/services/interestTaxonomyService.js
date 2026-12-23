'use strict';

const InterestCategory = require('../models/InterestCategory');
const { chatCompletion, DEFAULT_FAST_MODEL } = require('./ollamaClient');

const DEFAULT_SKIP_INTERESTS = [
  'technology-software',
  'science-space',
  'education-careers',
];

const DEFAULT_INTEREST_TAXONOMY = [
  {
    key: 'technology-software',
    label: 'Technology & Software',
    icon: '💻',
    description: 'Programming, cloud architecture, cybersecurity, apps, and digital systems.',
    subtopics: ['Web & Mobile Apps', 'Cybersecurity', 'Cloud Computing', 'Open Source', 'Operating Systems'],
    keywords: ['coding', 'programming', 'software', 'developer', 'tech', 'computer', 'app', 'cloud', 'cyber', 'security', 'internet', 'code', 'web', 'database', 'linux'],
    adjacentKeys: ['ai-data', 'engineering', 'business-startups'],
    order: 1,
  },
  {
    key: 'ai-data',
    label: 'AI & Data',
    icon: '🤖',
    description: 'Machine learning, analytics, automation, robotics intelligence, and data science.',
    subtopics: ['Machine Learning', 'Data Analytics', 'Natural Language', 'Computer Vision', 'Ethics of AI'],
    keywords: ['ai', 'artificial intelligence', 'machine learning', 'ml', 'data', 'analytics', 'neural', 'algorithm', 'llm', 'chatbot', 'prediction', 'statistics', 'deep learning'],
    adjacentKeys: ['technology-software', 'science-space', 'engineering'],
    order: 2,
  },
  {
    key: 'engineering',
    label: 'Engineering',
    icon: '⚙️',
    description: 'Mechanical systems, civil infrastructure, electronics, clean energy, and manufacturing.',
    subtopics: ['Robotics & Mechatronics', 'Civil Infrastructure', 'Semiconductors', 'Power Grids', 'Aerospace Mechanics'],
    keywords: ['engineering', 'mechanical', 'electrical', 'civil', 'circuits', 'bridge', 'robotics', 'hardware', 'semiconductor', 'motors', 'turbine', 'cad', 'electronics'],
    adjacentKeys: ['technology-software', 'science-space', 'environment'],
    order: 3,
  },
  {
    key: 'medicine-health',
    label: 'Medicine & Health',
    icon: '🩺',
    description: 'Public health, clinical breakthroughs, nutrition, mental wellness, and biotechnology.',
    subtopics: ['Preventive Healthcare', 'Biotech & Genetics', 'Mental Wellbeing', 'Nutrition Science', 'Medical Ethics'],
    keywords: ['medicine', 'medical', 'health', 'doctor', 'hospital', 'biology', 'vaccine', 'nutrition', 'mental', 'wellness', 'clinic', 'therapy', 'disease', 'anatomy'],
    adjacentKeys: ['science-space', 'sports', 'environment'],
    order: 4,
  },
  {
    key: 'business-startups',
    label: 'Business & Startups',
    icon: '🚀',
    description: 'Entrepreneurship, product strategy, leadership, marketing, and organizational culture.',
    subtopics: ['Startup Founders', 'Product Strategy', 'Leadership & Teams', 'Digital Marketing', 'Supply Chains'],
    keywords: ['business', 'startup', 'entrepreneur', 'management', 'marketing', 'product', 'company', 'strategy', 'sales', 'founder', 'commerce', 'leadership', 'brand'],
    adjacentKeys: ['finance-economics', 'technology-software', 'education-careers'],
    order: 5,
  },
  {
    key: 'finance-economics',
    label: 'Finance & Economics',
    icon: '📈',
    description: 'Personal finance, macroeconomics, global trade, banking, and sustainable investing.',
    subtopics: ['Personal Budgeting', 'Global Markets', 'Inflation & Policy', 'Fintech', 'Behavioral Economics'],
    keywords: ['finance', 'economy', 'economics', 'money', 'bank', 'investing', 'stock', 'market', 'trade', 'inflation', 'budget', 'tax', 'fintech', 'cryptocurrency'],
    adjacentKeys: ['business-startups', 'law-politics', 'education-careers'],
    order: 6,
  },
  {
    key: 'science-space',
    label: 'Science & Space',
    icon: '🔭',
    description: 'Astronomy, physics, chemistry, scientific discovery, and planetary exploration.',
    subtopics: ['Space Exploration', 'Quantum Physics', 'Earth & Geology', 'Materials Chemistry', 'Scientific Method'],
    keywords: ['science', 'space', 'astronomy', 'planet', 'physics', 'chemistry', 'rocket', 'telescope', 'galaxy', 'experiment', 'laboratory', 'nasa', 'isro', 'mars'],
    adjacentKeys: ['ai-data', 'engineering', 'environment'],
    order: 7,
  },
  {
    key: 'environment',
    label: 'Environment',
    icon: '🌱',
    description: 'Renewable energy, wildlife conservation, climate resilience, and green urban planning.',
    subtopics: ['Renewable Energy', 'Biodiversity', 'Sustainable Cities', 'Water Conservation', 'Circular Economy'],
    keywords: ['environment', 'climate', 'nature', 'green', 'solar', 'renewable', 'wildlife', 'ocean', 'forest', 'sustainability', 'ecology', 'pollution', 'recycling'],
    adjacentKeys: ['science-space', 'engineering', 'travel-food'],
    order: 8,
  },
  {
    key: 'sports',
    label: 'Sports',
    icon: '⚽',
    description: 'Athletics, sports psychology, teamwork, endurance science, and global tournaments.',
    subtopics: ['Athletic Training', 'Team Tactics', 'Sports Psychology', 'Cricket & Football', 'Olympic History'],
    keywords: ['sport', 'sports', 'football', 'soccer', 'cricket', 'tennis', 'basketball', 'athlete', 'fitness', 'workout', 'running', 'olympics', 'coach', 'championship'],
    adjacentKeys: ['medicine-health', 'entertainment-media', 'education-careers'],
    order: 9,
  },
  {
    key: 'entertainment-media',
    label: 'Entertainment & Media',
    icon: '🎬',
    description: 'Cinema, storytelling, gaming culture, journalism, and streaming media evolution.',
    subtopics: ['Film & Animation', 'Video Game Design', 'Music Production', 'Podcasting & Radio', 'Digital Storytelling'],
    keywords: ['movie', 'film', 'cinema', 'music', 'game', 'gaming', 'media', 'tv', 'animation', 'podcast', 'youtube', 'novel', 'entertainment', 'streaming'],
    adjacentKeys: ['arts-design', 'sports', 'history-culture'],
    order: 10,
  },
  {
    key: 'arts-design',
    label: 'Arts & Design',
    icon: '🎨',
    description: 'Architecture, typography, visual aesthetics, user experience, and fine arts heritage.',
    subtopics: ['UX & Visual Design', 'Architecture', 'Photography', 'Classical & Modern Art', 'Crafts & Textiles'],
    keywords: ['art', 'design', 'drawing', 'painting', 'ux', 'ui', 'architecture', 'photography', 'sculpture', 'fashion', 'illustration', 'museum', 'creative', 'graphic'],
    adjacentKeys: ['entertainment-media', 'history-culture', 'technology-software'],
    order: 11,
  },
  {
    key: 'history-culture',
    label: 'History & Culture',
    icon: '🏛️',
    description: 'World civilizations, languages, cultural traditions, heritage sites, and turning points.',
    subtopics: ['Ancient Civilizations', 'Silk Road Trade', 'Languages & Scripts', 'Cultural Festivals', 'Inventions Through Time'],
    keywords: ['history', 'culture', 'ancient', 'civilization', 'heritage', 'tradition', 'archaeology', 'museum', 'empire', 'language', 'festival', 'historical'],
    adjacentKeys: ['arts-design', 'law-politics', 'travel-food'],
    order: 12,
  },
  {
    key: 'law-politics',
    label: 'Law & Politics',
    icon: '⚖️',
    description: 'Constitutional principles, civic governance, digital rights, diplomacy, and public policy.',
    subtopics: ['Civic Governance', 'Digital Privacy Rights', 'International Diplomacy', 'Environmental Law', 'Media Literacy'],
    keywords: ['law', 'legal', 'politics', 'policy', 'government', 'constitution', 'court', 'rights', 'diplomacy', 'civic', 'regulation', 'democracy', 'justice'],
    adjacentKeys: ['history-culture', 'finance-economics', 'environment'],
    order: 13,
  },
  {
    key: 'education-careers',
    label: 'Education & Careers',
    icon: '🎓',
    description: 'Study techniques, interview readiness, lifelong learning, mentorship, and career skills.',
    subtopics: ['Study Strategies', 'Workplace Communication', 'Career Transitions', 'Critical Thinking', 'Remote Collaboration'],
    keywords: ['education', 'career', 'job', 'interview', 'study', 'learning', 'university', 'college', 'mentor', 'skills', 'resume', 'teaching', 'internship'],
    adjacentKeys: ['business-startups', 'technology-software', 'finance-economics'],
    order: 14,
  },
  {
    key: 'travel-food',
    label: 'Travel & Food',
    icon: '🍜',
    description: 'Culinary traditions, global geography, eco-tourism, street cuisine, and regional flavors.',
    subtopics: ['Regional Cuisines', 'Sustainable Travel', 'Spice & Food History', 'Rail Journeys', 'Hospitality Craft'],
    keywords: ['travel', 'food', 'cooking', 'cuisine', 'culinary', 'chef', 'tourism', 'journey', 'city', 'restaurant', 'baking', 'coffee', 'spice', 'recipe'],
    adjacentKeys: ['history-culture', 'environment', 'arts-design'],
    order: 15,
  },
];

let taxonomySeeded = false;
let taxonomyCache = null;
let taxonomyCacheExpiresAt = 0;
const TAXONOMY_CACHE_TTL_MS = 5 * 60 * 1000;

function invalidateTaxonomyCache() {
  taxonomyCache = null;
  taxonomyCacheExpiresAt = 0;
}

/**
 * Strips HTML tags, scripts, control chars, and extra whitespace from free-text inputs.
 */
function sanitizeText(raw, maxLen = 240) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Ensures default 15-category taxonomy is seeded without overwriting admin edits.
 */
async function ensureSeededTaxonomy() {
  if (!taxonomySeeded) {
    const existingCount = await InterestCategory.countDocuments();
    if (existingCount === 0) {
      await InterestCategory.insertMany(DEFAULT_INTEREST_TAXONOMY, { ordered: false }).catch(() => {});
    }
    taxonomySeeded = true;
  }
  return InterestCategory.find({ active: true }).sort({ order: 1, label: 1 }).lean();
}

/**
 * Forces a check/upsert of default taxonomy categories (useful after test afterEach resets).
 */
async function getActiveTaxonomy() {
  const useCache = process.env.NODE_ENV !== 'test';
  const now = Date.now();
  if (useCache && taxonomyCache && now < taxonomyCacheExpiresAt) {
    return taxonomyCache;
  }
  const existing = await InterestCategory.find({ active: true }).sort({ order: 1, label: 1 }).lean();
  if (existing.length > 0) {
    if (useCache) {
      taxonomyCache = existing;
      taxonomyCacheExpiresAt = now + TAXONOMY_CACHE_TTL_MS;
    }
    return existing;
  }
  // Re-seed if DB was wiped (e.g. Jest test suite)
  taxonomySeeded = false;
  const seeded = await ensureSeededTaxonomy();
  if (useCache && seeded.length > 0) {
    taxonomyCache = seeded;
    taxonomyCacheExpiresAt = Date.now() + TAXONOMY_CACHE_TTL_MS;
  }
  return seeded;
}

/**
 * Deterministic keyword & subtopic fallback matcher for free-text student interests.
 */
function fallbackKeywordMap(cleanFreeText, taxonomy, maxResults = 3) {
  if (!cleanFreeText) return [];
  const lower = cleanFreeText.toLowerCase();
  const tokens = lower.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  if (!tokens.length) return [];

  const scored = [];
  for (const cat of taxonomy) {
    let score = 0;
    const labelLower = (cat.label || '').toLowerCase();
    const descLower = (cat.description || '').toLowerCase();
    const subLower = (cat.subtopics || []).map((s) => s.toLowerCase()).join(' ');
    const kwList = (cat.keywords || []).map((k) => k.toLowerCase());

    for (const kw of kwList) {
      if (lower.includes(kw)) {
        score += kw.length > 4 ? 5 : 3;
      }
    }
    for (const tok of tokens) {
      if (labelLower.includes(tok)) score += 4;
      if (subLower.includes(tok)) score += 3;
      if (descLower.includes(tok)) score += 1;
      if (kwList.some((kw) => kw === tok || kw.startsWith(tok))) score += 4;
    }

    if (score > 0) {
      scored.push({ key: cat.key, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((s) => s.key);
}

/**
 * Maps optional free-text interest description to nearest taxonomy keys via LLM,
 * falling back seamlessly to deterministic keyword matching when offline.
 */
async function mapFreeTextToInterests(rawFreeText, taxonomyInput = null, { allowLlm = true } = {}) {
  const clean = sanitizeText(rawFreeText, 240);
  if (!clean) return [];

  const taxonomy = Array.isArray(taxonomyInput) && taxonomyInput.length
    ? taxonomyInput
    : await getActiveTaxonomy();
  const validKeys = new Set(taxonomy.map((c) => c.key));

  // Skip slow LLM probes during unit tests unless explicitly allowed
  const shouldTryLlm = allowLlm && process.env.NODE_ENV !== 'test';
  if (shouldTryLlm) {
    try {
      const catList = taxonomy.map((c) => `${c.key}: ${c.label} (${(c.subtopics || []).join(', ')})`).join('\n');
      const res = await chatCompletion({
        model: DEFAULT_FAST_MODEL,
        messages: [
          {
            role: 'system',
            content:
              'Map the student interest note to 1-3 exact category keys from the list below. Reply ONLY with a JSON array of keys, e.g. ["ai-data","technology-software"].',
          },
          {
            role: 'user',
            content: `Categories:\n${catList}\n\nStudent note: "${clean}"`,
          },
        ],
        temperature: 0.1,
        numPredict: 80,
        timeoutMs: 2500,
      });

      if (res && res.content) {
        const match = res.content.match(/\[[\s\S]*\]/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed)) {
            const validMapped = [];
            for (const item of parsed) {
              const k = String(item || '').trim().toLowerCase();
              if (validKeys.has(k) && !validMapped.includes(k)) {
                validMapped.push(k);
              }
            }
            if (validMapped.length > 0) {
              return validMapped.slice(0, 3);
            }
          }
        }
      }
    } catch (_err) {
      // Offline / Ollama unavailable -> fall through cleanly to keyword matcher
    }
  }

  return fallbackKeywordMap(clean, taxonomy, 3);
}

module.exports = {
  DEFAULT_SKIP_INTERESTS,
  DEFAULT_INTEREST_TAXONOMY,
  sanitizeText,
  ensureSeededTaxonomy,
  getActiveTaxonomy,
  invalidateTaxonomyCache,
  fallbackKeywordMap,
  mapFreeTextToInterests,
};
