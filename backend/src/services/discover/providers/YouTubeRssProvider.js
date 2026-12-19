'use strict';

const BaseContentProvider = require('./BaseContentProvider');
const { getDiscoverConfig } = require('../discoverConfig');

/**
 * Keyless YouTube discovery via the official channel Atom/RSS feed:
 *   https://www.youtube.com/feeds/videos.xml?channel_id=<CHANNEL_ID>
 *
 * Compliance notes:
 * - Uses only the documented public feed mechanism. No HTML scraping, no
 *   hidden endpoints, no downloads/proxying of streams.
 * - The Atom feed does NOT expose duration, aspect ratio, embeddability, or
 *   official Shorts status. Entries therefore carry durationSeconds=null and
 *   shortFormStatus=UNKNOWN_DURATION downstream; they can never be labelled
 *   VERIFIED_SHORT from feed evidence alone.
 */

const FEED_BASE = 'https://www.youtube.com/feeds/videos.xml';
const MAX_FEED_BYTES = 2 * 1024 * 1024;
const CHANNEL_ID_RE = /^UC[\w-]{22}$/;

function isValidChannelId(channelId) {
  return typeof channelId === 'string' && CHANNEL_ID_RE.test(channelId.trim());
}

function buildFeedUrl(channelId) {
  if (!isValidChannelId(channelId)) {
    const err = new Error('Invalid YouTube channel ID');
    err.code = 'INVALID_CHANNEL_ID';
    throw err;
  }
  return `${FEED_BASE}?channel_id=${encodeURIComponent(channelId.trim())}`;
}

function decodeXmlEntities(text) {
  if (!text) return '';
  return String(text)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function tagText(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`);
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1].trim()) : '';
}

/**
 * Parses a channel Atom feed into normalized entries.
 * Throws code=INVALID_FEED when the document is not a YouTube Atom feed.
 * Malformed individual entries are skipped, never trusted.
 */
function parseChannelFeed(xml) {
  if (typeof xml !== 'string' || !xml.includes('<feed') || !xml.includes('http://www.w3.org/2005/Atom')) {
    const err = new Error('Input is not a YouTube Atom channel feed');
    err.code = 'INVALID_FEED';
    throw err;
  }
  const entries = [];
  const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = entryRe.exec(xml)) !== null) {
    const block = match[1];
    const videoId = tagText(block, 'yt:videoId') || tagText(block, 'videoId');
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) continue;
    const linkMatch = block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) || block.match(/<link[^>]*href="([^"]+)"[^>]*rel="alternate"/);
    const thumbMatch = block.match(/<media:thumbnail[^>]*url="([^"]+)"/);
    const publishedRaw = tagText(block, 'published');
    const published = publishedRaw && !Number.isNaN(Date.parse(publishedRaw)) ? new Date(publishedRaw) : null;
    entries.push({
      externalId: videoId,
      title: tagText(block, 'title').slice(0, 300),
      description: tagText(block, 'media:description').slice(0, 5000) || tagText(block, 'summary').slice(0, 5000),
      link: linkMatch ? decodeXmlEntities(linkMatch[1]) : `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: thumbMatch ? decodeXmlEntities(thumbMatch[1]) : '',
      publishedAt: published,
      channelTitle: tagText(block, 'name').slice(0, 150),
      // Atom channel feeds do not expose duration/aspect/embed status.
      durationSeconds: null,
      isVertical: null,
      embeddable: null,
      privacyStatus: 'public',
    });
  }
  return entries;
}

class YouTubeRssProvider extends BaseContentProvider {
  constructor(config = {}) {
    super('youtube', config);
    this.fetchImpl = config.fetchImpl || global.fetch;
  }

  getProviderCapabilities() {
    return {
      sourceType: 'youtube',
      supportsDiscovery: true,
      supportsCaptions: false,
      supportsEmbed: true,
      requiresApiKey: false,
      configured: getDiscoverConfig().youtubeRssEnabled,
      discoveryMode: 'channel_rss',
    };
  }

  isConfigured() {
    return getDiscoverConfig().youtubeRssEnabled;
  }

  async fetchChannelFeed(channelId, { timeoutMs = 10000 } = {}) {
    const url = buildFeedUrl(channelId);
    if (typeof this.fetchImpl !== 'function') throw new Error('Fetch implementation unavailable');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await this.fetchImpl(url, { signal: controller.signal, redirect: 'error' });
      if (!res.ok) {
        const err = new Error(`YouTube channel feed HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const len = Number(res.headers?.get?.('content-length') || 0);
      if (len && len > MAX_FEED_BYTES) {
        const err = new Error('YouTube channel feed exceeds size limit');
        err.code = 'FEED_TOO_LARGE';
        throw err;
      }
      const xml = await res.text();
      if (xml.length > MAX_FEED_BYTES) {
        const err = new Error('YouTube channel feed exceeds size limit');
        err.code = 'FEED_TOO_LARGE';
        throw err;
      }
      return parseChannelFeed(xml);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Maps a feed entry to the shared candidate shape used by the pipeline. */
  toCandidate(entry, channel) {
    return {
      sourceType: 'youtube',
      externalId: entry.externalId,
      topicSlug: (channel.interestSlugs && channel.interestSlugs[0]) || channel.category || 'education',
      rawTitle: entry.title || 'Untitled video',
      rawDescription: entry.description || '',
      channelTitle: entry.channelTitle || channel.displayName || '',
      channelId: channel.channelId,
      durationSeconds: null,
      aspectRatio: null,
      isVertical: null,
      language: (channel.language || 'en').slice(0, 5).toLowerCase(),
      thumbnailUrl: entry.thumbnailUrl || '',
      publishedAt: entry.publishedAt,
      embeddable: null, // unknown from RSS; embed permission is NOT assumed
      privacyStatus: 'public',
      shortFormVerificationMethod: 'unverified',
      shortFormEvidence: { source: 'youtube_channel_rss', durationKnown: false },
      feedLink: entry.link,
    };
  }

  async discoverCandidates() {
    // RSS discovery is channel-scoped; the pipeline calls fetchChannelFeed per
    // trusted channel instead of topic search.
    return [];
  }

  getPlaybackReference(video) {
    return {
      playbackType: 'youtube_iframe',
      videoId: video.externalId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.externalId)}?enablejsapi=1&rel=0&modestbranding=1`,
    };
  }
}

module.exports = YouTubeRssProvider;
module.exports.parseChannelFeed = parseChannelFeed;
module.exports.buildFeedUrl = buildFeedUrl;
module.exports.isValidChannelId = isValidChannelId;
module.exports.decodeXmlEntities = decodeXmlEntities;
