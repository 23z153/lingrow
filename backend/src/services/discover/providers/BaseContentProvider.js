'use strict';

/**
 * Conceptual ContentProvider interface for LinGrow Discover.
 * All provider adapters (YouTube, Lingrow, Institution, Creator, Licensed)
 * implement these methods without leaking credentials or bypassing permissions.
 */
class BaseContentProvider {
  constructor(sourceType, config = {}) {
    this.sourceType = sourceType;
    this.config = config;
  }

  getProviderCapabilities() {
    return {
      sourceType: this.sourceType,
      supportsDiscovery: false,
      supportsCaptions: false,
      supportsEmbed: true,
      requiresApiKey: false,
      configured: true,
    };
  }

  async discoverCandidates(/* { topic, maxResults = 10 } */) {
    return [];
  }

  async getMetadata(/* externalId */) {
    return null;
  }

  async verifyAvailability(/* externalId */) {
    return { available: false, reason: 'Not implemented' };
  }

  async verifyShortFormEligibility(/* candidateOrMeta */) {
    return {
      eligible: false,
      method: 'unverified',
      evidence: { reason: 'Not implemented' },
    };
  }

  getPlaybackReference(/* video */) {
    return null;
  }
}

module.exports = BaseContentProvider;
