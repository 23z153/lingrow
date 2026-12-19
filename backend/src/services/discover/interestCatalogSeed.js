'use strict';

const Interest = require('../../models/discover/Interest');
const VideoSource = require('../../models/discover/VideoSource');

const DEFAULT_INTERESTS = [
  // TECHNOLOGY
  { slug: 'artificial-intelligence', name: 'Artificial Intelligence', group: 'Technology', icon: 'bi-cpu', keywords: ['ai', 'llm', 'neural', 'generative ai', 'prompt'], order: 1 },
  { slug: 'machine-learning', name: 'Machine Learning', group: 'Technology', icon: 'bi-diagram-3', keywords: ['ml', 'deep learning', 'model', 'training', 'dataset'], order: 2 },
  { slug: 'robotics', name: 'Robotics', group: 'Technology', icon: 'bi-robot', keywords: ['robot', 'automation', 'drone', 'actuator'], order: 3 },
  { slug: 'cybersecurity', name: 'Cybersecurity', group: 'Technology', icon: 'bi-shield-lock', keywords: ['security', 'encryption', 'phishing', 'network', 'cyber'], order: 4 },
  { slug: 'gadgets', name: 'Gadgets', group: 'Technology', icon: 'bi-phone', keywords: ['hardware', 'device', 'wearable', 'smartphone', 'tech'], order: 5 },
  { slug: 'space-technology', name: 'Space Technology', group: 'Technology', icon: 'bi-rocket-takeoff', keywords: ['rocket', 'satellite', 'orbit', 'aerospace'], order: 6 },

  // PROGRAMMING
  { slug: 'python', name: 'Python', group: 'Programming', icon: 'bi-filetype-py', keywords: ['python', 'pandas', 'django', 'flask'], order: 10 },
  { slug: 'javascript', name: 'JavaScript', group: 'Programming', icon: 'bi-filetype-js', keywords: ['javascript', 'js', 'node', 'typescript', 'async'], order: 11 },
  { slug: 'java', name: 'Java', group: 'Programming', icon: 'bi-cup-hot', keywords: ['java', 'jvm', 'spring', 'oop'], order: 12 },
  { slug: 'web-development', name: 'Web Development', group: 'Programming', icon: 'bi-globe', keywords: ['html', 'css', 'web', 'frontend', 'api', 'http'], order: 13 },
  { slug: 'app-development', name: 'App Development', group: 'Programming', icon: 'bi-app-indicator', keywords: ['mobile', 'android', 'ios', 'flutter', 'app'], order: 14 },
  { slug: 'software-engineering', name: 'Software Engineering', group: 'Programming', icon: 'bi-gear-wide-connected', keywords: ['architecture', 'testing', 'git', 'clean code', 'design pattern'], order: 15 },
  { slug: 'open-source', name: 'Open Source', group: 'Programming', icon: 'bi-git', keywords: ['open source', 'github', 'contributor', 'maintainer'], order: 16 },

  // SCIENCE
  { slug: 'physics', name: 'Physics', group: 'Science', icon: 'bi-magnet', keywords: ['physics', 'quantum', 'gravity', 'energy', 'relativity'], order: 20 },
  { slug: 'biology', name: 'Biology', group: 'Science', icon: 'bi-heart-pulse', keywords: ['biology', 'cell', 'dna', 'genetics', 'ecology'], order: 21 },
  { slug: 'chemistry', name: 'Chemistry', group: 'Science', icon: 'bi-eyedropper', keywords: ['chemistry', 'molecule', 'reaction', 'atom'], order: 22 },
  { slug: 'astronomy', name: 'Astronomy', group: 'Science', icon: 'bi-moon-stars', keywords: ['astronomy', 'star', 'galaxy', 'telescope', 'planet'], order: 23 },
  { slug: 'space-exploration', name: 'Space Exploration', group: 'Science', icon: 'bi-stars', keywords: ['nasa', 'mars', 'astronaut', 'moon', 'cosmos'], order: 24 },

  // BUSINESS
  { slug: 'entrepreneurship', name: 'Entrepreneurship', group: 'Business', icon: 'bi-lightbulb', keywords: ['founder', 'entrepreneur', 'venture', 'business'], order: 30 },
  { slug: 'startups', name: 'Startups', group: 'Business', icon: 'bi-graph-up-arrow', keywords: ['startup', 'pitch', 'mvp', 'seed', 'product'], order: 31 },
  { slug: 'marketing', name: 'Marketing', group: 'Business', icon: 'bi-megaphone', keywords: ['marketing', 'brand', 'audience', 'growth', 'storytelling'], order: 32 },
  { slug: 'finance', name: 'Finance', group: 'Business', icon: 'bi-currency-dollar', keywords: ['finance', 'investing', 'budget', 'economics'], order: 33 },
  { slug: 'management', name: 'Management', group: 'Business', icon: 'bi-people', keywords: ['leadership', 'management', 'team', 'agile'], order: 34 },

  // OTHER INTERESTS
  { slug: 'gaming', name: 'Gaming', group: 'Other Interests', icon: 'bi-controller', keywords: ['gaming', 'esports', 'game design'], order: 40 },
  { slug: 'sports', name: 'Sports', group: 'Other Interests', icon: 'bi-trophy', keywords: ['sports', 'athletics', 'fitness', 'training'], order: 41 },
  { slug: 'cricket', name: 'Cricket', group: 'Other Interests', icon: 'bi-award', keywords: ['cricket', 'wicket', 'batting', 'bowling'], order: 42 },
  { slug: 'football', name: 'Football', group: 'Other Interests', icon: 'bi-dribbble', keywords: ['football', 'soccer', 'goal', 'tactics'], order: 43 },
  { slug: 'movies', name: 'Movies', group: 'Other Interests', icon: 'bi-film', keywords: ['cinema', 'film', 'director', 'screenplay'], order: 44 },
  { slug: 'music', name: 'Music', group: 'Other Interests', icon: 'bi-music-note-beamed', keywords: ['music', 'melody', 'rhythm', 'song'], order: 45 },
  { slug: 'travel', name: 'Travel', group: 'Other Interests', icon: 'bi-compass', keywords: ['travel', 'culture', 'destination', 'explore'], order: 46 },
  { slug: 'psychology', name: 'Psychology', group: 'Other Interests', icon: 'bi-person-heart', keywords: ['psychology', 'mindset', 'behavior', 'habit'], order: 47 },
  { slug: 'history', name: 'History', group: 'Other Interests', icon: 'bi-hourglass-split', keywords: ['history', 'civilization', 'ancient', 'heritage'], order: 48 },
  { slug: 'education', name: 'Education', group: 'Other Interests', icon: 'bi-mortarboard', keywords: ['education', 'learning', 'study', 'english'], order: 49 },
  { slug: 'productivity', name: 'Productivity', group: 'Other Interests', icon: 'bi-check2-circle', keywords: ['productivity', 'focus', 'time management', 'notes'], order: 50 },
  { slug: 'career-development', name: 'Career Development', group: 'Other Interests', icon: 'bi-briefcase', keywords: ['career', 'interview', 'resume', 'communication'], order: 51 },
];

const DEFAULT_SOURCES = [
  {
    sourceType: 'lingrow',
    displayName: 'LinGrow Studio Originals',
    isActive: true,
    capabilities: { supportsDiscovery: false, supportsCaptions: true, supportsEmbed: true, requiresApiKey: false },
    rateLimitPerMinute: 120,
    dailyQuotaLimit: 100000,
    envKeyName: '',
    notes: 'First-party Lingrow educational short-form videos and lessons.',
  },
  {
    sourceType: 'institution',
    displayName: 'Institution & Teacher Uploads',
    isActive: true,
    capabilities: { supportsDiscovery: false, supportsCaptions: true, supportsEmbed: true, requiresApiKey: false },
    rateLimitPerMinute: 60,
    dailyQuotaLimit: 50000,
    envKeyName: '',
    notes: 'Authorized campus and faculty-uploaded short-form clips.',
  },
  {
    sourceType: 'creator',
    displayName: 'Creator-Authorized Submissions',
    isActive: true,
    capabilities: { supportsDiscovery: false, supportsCaptions: true, supportsEmbed: true, requiresApiKey: false },
    rateLimitPerMinute: 60,
    dailyQuotaLimit: 50000,
    envKeyName: '',
    notes: 'Submissions with explicit creator distribution permission.',
  },
  {
    sourceType: 'youtube',
    displayName: 'YouTube Data API v3',
    isActive: Boolean((process.env.YOUTUBE_API_KEY || '').trim()),
    capabilities: { supportsDiscovery: true, supportsCaptions: false, supportsEmbed: true, requiresApiKey: true },
    rateLimitPerMinute: 30,
    dailyQuotaLimit: 10000,
    envKeyName: 'YOUTUBE_API_KEY',
    lastStatus: (process.env.YOUTUBE_API_KEY || '').trim() ? 'idle' : 'unconfigured',
    notes: 'Official YouTube Data API v3 discovery + IFrame Player embed.',
  },
  {
    sourceType: 'licensed',
    displayName: 'Licensed Content Partners',
    isActive: false,
    capabilities: { supportsDiscovery: false, supportsCaptions: true, supportsEmbed: true, requiresApiKey: true },
    rateLimitPerMinute: 30,
    dailyQuotaLimit: 10000,
    envKeyName: 'LICENSED_PROVIDER_API_KEY',
    lastStatus: 'unconfigured',
    notes: 'Reserved adapter for licensed partner video feeds.',
  },
];

let seededOnce = false;

async function ensureDiscoverCatalogSeeded() {
  if (seededOnce) {
    const count = await Interest.countDocuments();
    if (count > 0) return;
  }

  for (const item of DEFAULT_INTERESTS) {
    await Interest.updateOne({ slug: item.slug }, { $setOnInsert: item }, { upsert: true });
  }

  for (const src of DEFAULT_SOURCES) {
    await VideoSource.updateOne({ sourceType: src.sourceType }, { $setOnInsert: src }, { upsert: true });
  }

  seededOnce = true;
}

module.exports = {
  DEFAULT_INTERESTS,
  DEFAULT_SOURCES,
  ensureDiscoverCatalogSeeded,
};
