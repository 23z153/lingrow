'use strict';

const YouTubeProvider = require('./YouTubeProvider');
const LingrowProvider = require('./LingrowProvider');

const providers = new Map([
  ['youtube', new YouTubeProvider()],
  ['lingrow', new LingrowProvider('lingrow')],
  ['institution', new LingrowProvider('institution')],
  ['creator', new LingrowProvider('creator')],
  ['licensed', new LingrowProvider('licensed')],
]);

function getProvider(sourceType) {
  return providers.get(sourceType) || null;
}

function getAllProviderCapabilities() {
  return Array.from(providers.values()).map((p) => p.getProviderCapabilities());
}

module.exports = {
  getProvider,
  getAllProviderCapabilities,
  YouTubeProvider,
  LingrowProvider,
};
