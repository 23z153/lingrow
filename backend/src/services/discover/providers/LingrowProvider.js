'use strict';

const BaseContentProvider = require('./BaseContentProvider');

/**
 * Handles LinGrow-created, Institution-uploaded, and Creator-authorized short-form videos.
 * Does not require external API keys and is always available as a compliant fallback.
 */
class LingrowProvider extends BaseContentProvider {
  constructor(sourceType = 'lingrow', config = {}) {
    super(sourceType, config);
  }

  getProviderCapabilities() {
    return {
      sourceType: this.sourceType,
      supportsDiscovery: false,
      supportsCaptions: true,
      supportsEmbed: true,
      requiresApiKey: false,
      configured: true,
    };
  }

  async discoverCandidates() {
    // Admin/Creator/Institution content is submitted via authorized admin/teacher endpoints.
    return [];
  }

  async verifyAvailability(externalId, videoDoc = null) {
    if (!videoDoc) return { available: true, reason: 'Managed internal asset' };
    if (videoDoc.expiresAt && new Date(videoDoc.expiresAt) <= new Date()) {
      return { available: false, reason: 'License or asset expired' };
    }
    return { available: true, reason: 'Authorized internal asset active' };
  }

  async verifyShortFormEligibility(meta = {}) {
    const duration = Number(meta.durationSeconds || 0);
    const isVertical = meta.isVertical === true || meta.aspectRatio === '9:16';
    const methodMap = {
      lingrow: 'lingrow_studio_vertical_asset',
      institution: 'institution_uploaded_vertical_asset',
      creator: 'creator_submission_vertical_declaration',
      licensed: 'licensed_partner_short_form_feed',
    };

    if (isVertical && duration >= 5 && duration <= 180) {
      return {
        eligible: true,
        method: methodMap[this.sourceType] || 'lingrow_studio_vertical_asset',
        evidence: {
          durationSeconds: duration,
          aspectRatio: meta.aspectRatio || '9:16',
          isVertical: true,
          verifiedAt: new Date().toISOString(),
        },
      };
    }

    return {
      eligible: false,
      method: 'unverified',
      evidence: {
        durationSeconds: duration || null,
        isVertical: Boolean(meta.isVertical),
        reason: 'Requires vertical orientation and duration between 5s and 180s',
      },
    };
  }

  getPlaybackReference(video) {
    return {
      playbackType: video.playbackType || 'html5_video',
      playbackRef: video.playbackRef,
    };
  }
}

module.exports = LingrowProvider;
