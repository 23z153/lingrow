'use strict';

const net = require('net');

const PRIVATE_HOSTNAME_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /\.local$/i,
  /\.internal$/i,
];

function isPrivateIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127) return true;
  if (parts[0] === 169 && parts[1] === 254) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  return false;
}

function isPrivateIpOrHost(hostname) {
  const raw = String(hostname || '').trim().toLowerCase();
  if (!raw) return true;
  const host = raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1) : raw;

  if (PRIVATE_HOSTNAME_PATTERNS.some((re) => re.test(host))) return true;
  if (net.isIPv4(host)) return isPrivateIPv4(host);

  if (net.isIPv6(host)) {
    if (host === '::1' || host === '::') return true;
    if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return true;
    if (host.startsWith('::ffff:')) {
      const mapped = host.slice(7);
      if (net.isIPv4(mapped)) return isPrivateIPv4(mapped);
      if (/^[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(mapped)) {
        const [hi, lo] = mapped.split(':').map((h) => parseInt(h, 16));
        const ip4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateIPv4(ip4);
      }
      return true;
    }
  }
  return false;
}

/**
 * Validates playbackRef / thumbnailUrl against SSRF and XSS schemes.
 * Handles IPv4, IPv6, alternative IP representations (via URL parser normalization),
 * embedded credentials, and unsafe schemes.
 */
function isSafeMediaRef(ref, { allowEmpty = false } = {}) {
  const val = String(ref || '').trim();
  if (!val) return allowEmpty;

  // Relative path under app origin (block protocol-relative // or backslash \)
  if (val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\')) {
    return !/[\s<>"'`]/.test(val);
  }

  // YouTube videoId (for youtube_iframe)
  if (/^[A-Za-z0-9_-]{6,20}$/.test(val)) {
    return true;
  }

  try {
    const parsed = new URL(val);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateIpOrHost(parsed.hostname)) return false;
    return true;
  } catch (_) {
    return false;
  }
}

module.exports = {
  isPrivateIpOrHost,
  isSafeMediaRef,
};
