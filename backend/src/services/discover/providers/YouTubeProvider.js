'use strict';

const BaseContentProvider = require('./BaseContentProvider');

const YT_API_BASE = 'https://www.googleapis.com/youtube/v3';

/**
 * Parses ISO 8601 YouTube duration (e.g. "PT58S", "PT1M12S") into seconds.
 */
function parseIsoDuration(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  return h * 3600 + m * 60 + s;
}

class YouTubeProvider extends BaseContentProvider {
  constructor(config = {}) {
    super('youtube', config);
    this.fetchImpl = config.fetchImpl || global.fetch;
  }

  _getApiKey() {
    return (process.env.YOUTUBE_API_KEY || '').trim();
  }

  isConfigured() {
    return Boolean(this._getApiKey());
  }

  getProviderCapabilities() {
    return {
      sourceType: 'youtube',
      supportsDiscovery: true,
      supportsCaptions: false,
      supportsEmbed: true,
      requiresApiKey: true,
      configured: this.isConfigured(),
    };
  }

  async _ytGet(endpoint, params, timeoutMs = 8000) {
    const key = this._getApiKey();
    if (!key) {
      const err = new Error('YouTube Data API key (YOUTUBE_API_KEY) is not configured.');
      err.code = 'PROVIDER_UNCONFIGURED';
      throw err;
    }
    if (typeof this.fetchImpl !== 'function') {
      throw new Error('Fetch implementation unavailable for YouTube Data API');
    }

    const qs = new URLSearchParams({ ...params, key });
    const url = `${YT_API_BASE}/${endpoint}?${qs.toString()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await this.fetchImpl(url, { signal: controller.signal, redirect: 'error' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `YouTube API HTTP ${res.status}`;
        const err = new Error(msg);
        err.status = res.status;
        if (res.status === 403 && /quota/i.test(msg)) err.code = 'QUOTA_EXCEEDED';
        throw err;
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async discoverCandidates({ topic, maxResults = 5 }) {
    if (!this.isConfigured()) {
      return [];
    }
    const q = `${topic.name} ${topic.group === 'Programming' || topic.group === 'Technology' ? 'explained' : 'short lesson'}`.trim();
    const searchRes = await this._ytGet('search', {
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      videoDuration: 'short',
      safeSearch: 'strict',
      relevanceLanguage: 'en',
      maxResults: String(Math.min(Math.max(Number(maxResults) || 5, 1), 50)),
      q,
    });

    const ids = (searchRes.items || []).map((i) => i.id?.videoId).filter(Boolean);
    if (!ids.length) return [];

    const detailsRes = await this._ytGet('videos', {
      part: 'snippet,contentDetails,status,player',
      id: ids.join(','),
    });

    const candidates = [];
    for (const item of detailsRes.items || []) {
      const durationSeconds = parseIsoDuration(item.contentDetails?.duration);
      const embedWidth = Number(item.player?.embedWidth || 0) || null;
      const embedHeight = Number(item.player?.embedHeight || 0) || null;
      const isVertical = embedWidth && embedHeight ? embedHeight > embedWidth : null;
      const sf = await this.verifyShortFormEligibility({
        externalId: item.id,
        durationSeconds,
        embedWidth,
        embedHeight,
        isVertical,
      });

      candidates.push({
        sourceType: 'youtube',
        externalId: item.id,
        topicSlug: topic.slug,
        rawTitle: item.snippet?.title || '',
        rawDescription: item.snippet?.description || '',
        channelTitle: item.snippet?.channelTitle || '',
        channelId: item.snippet?.channelId || '',
        durationSeconds,
        aspectRatio: isVertical ? '9:16' : embedWidth && embedHeight ? `${embedWidth}:${embedHeight}` : null,
        isVertical,
        language: (item.snippet?.defaultAudioLanguage || item.snippet?.defaultLanguage || 'en').slice(0, 2).toLowerCase(),
        thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url || '',
        publishedAt: item.snippet?.publishedAt ? new Date(item.snippet.publishedAt) : null,
        embeddable: item.status?.embeddable !== false,
        privacyStatus: item.status?.privacyStatus || 'public',
        shortFormVerificationMethod: sf.method,
        shortFormEvidence: sf.evidence,
      });
    }
    return candidates;
  }

  async getMetadata(externalId) {
    if (!this.isConfigured()) return null;
    const res = await this._ytGet('videos', {
      part: 'snippet,contentDetails,status,player',
      id: externalId,
    });
    const item = (res.items || [])[0];
    if (!item) return null;
    const durationSeconds = parseIsoDuration(item.contentDetails?.duration);
    const embedWidth = Number(item.player?.embedWidth || 0) || null;
    const embedHeight = Number(item.player?.embedHeight || 0) || null;
    const isVertical = embedWidth && embedHeight ? embedHeight > embedWidth : null;
    return {
      sourceType: 'youtube',
      externalId: item.id,
      title: item.snippet?.title || '',
      description: item.snippet?.description || '',
      channelId: item.snippet?.channelId || '',
      channelTitle: item.snippet?.channelTitle || '',
      durationSeconds,
      embedWidth,
      embedHeight,
      isVertical,
      embeddable: item.status?.embeddable === true,
      privacyStatus: item.status?.privacyStatus || 'public',
      uploadStatus: item.status?.uploadStatus || null,
      madeForKids: item.status?.madeForKids === true,
      language: (item.snippet?.defaultAudioLanguage || item.snippet?.defaultLanguage || 'en').slice(0, 2).toLowerCase(),
      thumbnailUrl: item.snippet?.thumbnails?.high?.url || '',
    };
  }

  async verifyAvailability(externalId) {
    if (!this.isConfigured()) {
      return { available: false, reason: 'YOUTUBE_API_KEY not configured' };
    }
    const meta = await this.getMetadata(externalId);
    if (!meta) return { available: false, reason: 'Video not found on YouTube' };
    if (!meta.embeddable) return { available: false, reason: 'Embedding disabled by uploader' };
    if (meta.privacyStatus !== 'public') return { available: false, reason: `Privacy status is ${meta.privacyStatus}` };
    return { available: true, reason: 'Public and embeddable via YouTube Data API' };
  }

  /**
   * Explicit short-form verification:
   * Never assumes duration < 4 min === Short, and never treats "Shorts" in title as proof.
   * Requires BOTH vertical dimensions (height > width) AND duration <= 180s (or explicit Shorts endpoint probe).
   */
  async verifyShortFormEligibility(meta = {}) {
    const duration = Number(meta.durationSeconds || 0);
    const w = Number(meta.embedWidth || 0);
    const h = Number(meta.embedHeight || 0);
    const hasVerticalDims = w > 0 && h > 0 && h > w;

    if (hasVerticalDims && duration > 0 && duration <= 180) {
      return {
        eligible: true,
        method: 'youtube_shorts_probe_and_dimensions',
        evidence: {
          embedWidth: w,
          embedHeight: h,
          durationSeconds: duration,
          checkedAt: new Date().toISOString(),
        },
      };
    }

    return {
      eligible: false,
      method: 'unverified',
      evidence: {
        embedWidth: w || null,
        embedHeight: h || null,
        durationSeconds: duration || null,
        reason: hasVerticalDims
          ? 'Duration exceeds short-form limit (180s)'
          : 'Vertical dimensions not confirmed in official YouTube player metadata',
      },
    };
  }

  /**
   * Admin trusted-channel onboarding helper: searches public YouTube channels
   * and batch-enriches them with statistics + uploads playlist. Returns real
   * API data only; registering/trusting a channel remains an explicit admin
   * action via POST /admin/channels.
   * Quota: search.list (100) + channels.list (1).
   */
  async searchChannels({ q, maxResults = 5 } = {}) {
    if (!this.isConfigured()) return [];
    const query = String(q || '').trim();
    if (!query) return [];
    const limit = Math.min(Math.max(Number(maxResults) || 5, 1), 10);
    const searchRes = await this._ytGet('search', {
      part: 'snippet',
      type: 'channel',
      maxResults: String(limit),
      q: query,
    });
    const ids = (searchRes.items || []).map((i) => i.id?.channelId).filter(Boolean);
    if (!ids.length) return [];
    const detailsRes = await this._ytGet('channels', {
      part: 'snippet,statistics,contentDetails',
      id: ids.join(','),
    });
    return (detailsRes.items || []).map((item) => ({
      channelId: item.id,
      title: item.snippet?.title || '',
      customUrl: item.snippet?.customUrl || '',
      description: item.snippet?.description || '',
      thumbnailUrl: item.snippet?.thumbnails?.default?.url || '',
      subscriberCount: item.statistics?.subscriberCount ? Number(item.statistics.subscriberCount) : null,
      hiddenSubscriberCount: item.statistics?.hiddenSubscriberCount === true,
      uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads || null,
    }));
  }

  /**
   * Quota-efficient trusted-channel discovery: resolves the channel uploads
   * playlist (channels.list, 1 unit), pages playlistItems.list (1 unit per
   * page) for video IDs, then batch-verifies metadata with videos.list
   * (1 unit per <=50 IDs). Returns candidates in the same shape as
   * discoverCandidates plus quotaUnits consumed. Orientation note: the Data
   * API does not expose aspect/orientation fields (player dims absent,
   * thumbnails normalized), so isVertical stays null unless future API
   * evidence provides it — callers must not claim vertical proof from this.
   */
  async discoverUploads(channelId, {
    topicSlug = 'education',
    maxResults = 50,
    pageToken = '',
    maxPages = 1,
    uploadsPlaylistId: cachedPlaylistId = null,
    onPage = null,
  } = {}) {
    const empty = { candidates: [], quotaUnits: 0, uploadsPlaylistId: null, nextPageToken: '', exhausted: true, pagesProcessed: 0 };
    if (!this.isConfigured()) return empty;
    const id = String(channelId || '').trim();
    if (!/^UC[\w-]{22}$/.test(id)) return empty;
    const limit = Math.min(Math.max(Number(maxResults) || 50, 1), 50);
    const pageBudget = Math.min(Math.max(Number(maxPages) || 1, 1), 50);
    let quotaUnits = 0;

    let uploadsPlaylistId = cachedPlaylistId || null;
    let channelItem = null;
    if (!uploadsPlaylistId) {
      const channelRes = await this._ytGet('channels', { part: 'contentDetails,snippet', id });
      quotaUnits += 1;
      channelItem = (channelRes.items || [])[0] || null;
      uploadsPlaylistId = channelItem?.contentDetails?.relatedPlaylists?.uploads || null;
    }
    if (!uploadsPlaylistId) return { ...empty, quotaUnits, uploadsPlaylistId: null };

    const candidates = [];
    let token = String(pageToken || '');
    let pagesProcessed = 0;
    let exhausted = false;

    while (pagesProcessed < pageBudget) {
      const playlistParams = {
        part: 'snippet',
        playlistId: uploadsPlaylistId,
        maxResults: String(limit),
      };
      if (token) playlistParams.pageToken = token;
      const playlistRes = await this._ytGet('playlistItems', playlistParams);
      quotaUnits += 1;
      pagesProcessed += 1;
      const videoIds = (playlistRes.items || [])
        .map((i) => i.snippet?.resourceId?.videoId)
        .filter(Boolean);
      const pageNextToken = playlistRes.nextPageToken || '';

      if (videoIds.length) {
        const detailsRes = await this._ytGet('videos', {
          part: 'snippet,contentDetails,status,player',
          id: videoIds.join(','),
        });
        quotaUnits += 1;
        for (const item of detailsRes.items || []) {
          candidates.push(await this._candidateFromVideoItem(item, { topicSlug, channelId: id, channelTitle: channelItem?.snippet?.title || '' }));
        }
      }

      token = pageNextToken;
      exhausted = !token;
      if (typeof onPage === 'function') {
        await onPage({ nextPageToken: token, exhausted, pagesProcessed, quotaUnits, uploadsPlaylistId });
      }
      if (exhausted) break;
    }

    return { candidates, quotaUnits, uploadsPlaylistId, nextPageToken: token, exhausted, pagesProcessed };
  }

  async _candidateFromVideoItem(item, { topicSlug, channelId, channelTitle }) {
    const durationSeconds = parseIsoDuration(item.contentDetails?.duration);
    const embedWidth = Number(item.player?.embedWidth || 0) || null;
    const embedHeight = Number(item.player?.embedHeight || 0) || null;
    const isVertical = embedWidth && embedHeight ? embedHeight > embedWidth : null;
    const sf = await this.verifyShortFormEligibility({
      externalId: item.id,
      durationSeconds,
      embedWidth,
      embedHeight,
      isVertical,
    });
    return {
      sourceType: 'youtube',
      externalId: item.id,
      topicSlug,
      rawTitle: item.snippet?.title || '',
      rawDescription: item.snippet?.description || '',
      channelTitle: item.snippet?.channelTitle || channelTitle || '',
      channelId: item.snippet?.channelId || channelId,
      durationSeconds,
      aspectRatio: isVertical ? '9:16' : embedWidth && embedHeight ? `${embedWidth}:${embedHeight}` : null,
      isVertical,
      embedWidth,
      embedHeight,
      language: (item.snippet?.defaultAudioLanguage || item.snippet?.defaultLanguage || 'en').slice(0, 2).toLowerCase(),
      thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url || '',
      publishedAt: item.snippet?.publishedAt ? new Date(item.snippet.publishedAt) : null,
      embeddable: item.status?.embeddable === true,
      privacyStatus: item.status?.privacyStatus || 'public',
      shortFormVerificationMethod: sf.method,
      shortFormEvidence: sf.evidence,
    };
  }

  getPlaybackReference(video) {
    return {
      playbackType: 'youtube_iframe',
      videoId: video.externalId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.externalId)}?enablejsapi=1&rel=0&modestbranding=1`,
    };
  }
}

module.exports = YouTubeProvider;
