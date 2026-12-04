import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { config } from '../config.js';
import { isApprovedOfficialUrl } from '../knowledge/ingestion.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
]);

const DANGEROUS_MIME_PREFIXES = [
  'application/x-msdownload',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'application/x-shellscript',
  'application/javascript',
  'text/javascript',
  'application/x-msi',
];

function ipv4ToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return ((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + (parts[3] >>> 0);
}

function inCidr4(ipInt, baseStr, maskBits) {
  const baseInt = ipv4ToInt(baseStr);
  if (baseInt === null || ipInt === null) return false;
  const mask = maskBits === 0 ? 0 : (~((1 << (32 - maskBits)) - 1)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateIpAddress(rawIp) {
  const ip = String(rawIp || '').trim().toLowerCase();
  if (!ip) return true;

  // Handle IPv4-mapped IPv6 like ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIpAddress(mapped);
    const hexParts = mapped.split(':');
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (Number.isFinite(hi) && Number.isFinite(lo)) {
        const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateIpAddress(v4);
      }
    }
  }

  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    return (
      inCidr4(n, '0.0.0.0', 8) ||
      inCidr4(n, '10.0.0.0', 8) ||
      inCidr4(n, '100.64.0.0', 10) ||
      inCidr4(n, '127.0.0.0', 8) ||
      inCidr4(n, '169.254.0.0', 16) ||
      inCidr4(n, '172.16.0.0', 12) ||
      inCidr4(n, '192.0.0.0', 24) ||
      inCidr4(n, '192.168.0.0', 16) ||
      inCidr4(n, '198.18.0.0', 15) ||
      inCidr4(n, '224.0.0.0', 4) ||
      inCidr4(n, '240.0.0.0', 4)
    );
  }

  if (net.isIPv6(ip)) {
    const clean = ip.split('%')[0];
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // fc00::/7 ULA
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (clean.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

function isLoopbackHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

export async function validateSafeSourceUrl(
  urlString,
  { allowLocalhostForTests = false, requireOfficialDomain = true, dnsLookupImpl = dns.lookup } = {}
) {
  let parsed;
  try {
    parsed = new URL(String(urlString || '').trim());
  } catch {
    return { valid: false, reason: 'invalid_url_syntax', url: null };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'embedded_credentials_forbidden', url: null };
  }

  const host = parsed.hostname.toLowerCase();
  const isLoopback = isLoopbackHost(host);

  if (allowLocalhostForTests && isLoopback) {
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, reason: 'unsupported_protocol', url: null };
    }
    return { valid: true, reason: 'localhost_test_allowed', url: parsed.toString(), parsed };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'https_required', url: null };
  }

  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    return { valid: false, reason: 'ssrf_blocked_hostname', url: null };
  }

  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      return { valid: false, reason: 'ssrf_blocked_private_ip', url: null };
    }
  }

  if (requireOfficialDomain && !isApprovedOfficialUrl(parsed.toString())) {
    return { valid: false, reason: 'unapproved_official_domain', url: null };
  }

  if (!net.isIP(host) && typeof dnsLookupImpl === 'function') {
    try {
      const records = await dnsLookupImpl(host, { all: true });
      if (!Array.isArray(records) || records.length === 0) {
        return { valid: false, reason: 'dns_resolution_empty', url: null };
      }
      for (const rec of records) {
        if (isPrivateIpAddress(rec.address)) {
          return { valid: false, reason: 'ssrf_dns_private_ip', url: null };
        }
      }
    } catch {
      return { valid: false, reason: 'dns_resolution_failed', url: null };
    }
  }

  return { valid: true, reason: 'ok', url: parsed.toString(), parsed };
}

function isDangerousMimeType(contentType) {
  const ct = String(contentType || '').toLowerCase().split(';')[0].trim();
  if (!ct) return false;
  return DANGEROUS_MIME_PREFIXES.some((prefix) => ct === prefix || ct.startsWith(prefix));
}

async function readResponseWithSizeLimit(res, maxBytes) {
  const contentLen = Number(res.headers.get('content-length') || 0);
  if (Number.isFinite(contentLen) && contentLen > maxBytes) {
    return { ok: false, error: 'file_too_large_header', statusCode: res.status };
  }

  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
  if (buf.byteLength > maxBytes) {
    return { ok: false, error: 'file_too_large_body', statusCode: res.status };
  }
  return { ok: true, buffer: buf };
}

export async function safeFetchResource(
  urlString,
  {
    maxRedirects = 3,
    maxBytes = config.collectionMaxBytes,
    timeoutMs = config.collectionFetchTimeoutMs,
    fetchImpl = globalThis.fetch,
    allowLocalhostForTests = false,
    requireOfficialDomain = true,
    dnsLookupImpl = dns.lookup,
    headers = {},
  } = {}
) {
  if (typeof fetchImpl !== 'function') {
    return { ok: false, reason: 'fetch_unavailable', statusCode: 0 };
  }

  let currentUrl = urlString;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await validateSafeSourceUrl(currentUrl, {
      allowLocalhostForTests,
      requireOfficialDomain,
      dnsLookupImpl,
    });
    if (!check.valid) {
      return { ok: false, reason: check.reason, statusCode: 0, finalUrl: currentUrl };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(check.url, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'HaqKnowledgeCollector/2.0 (+https://haq.local; respectful-civic-indexing)',
          ...headers,
        },
      });

      // Handle redirects safely by re-validating every Location hop
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const location = res.headers.get('location');
        if (!location) {
          return { ok: false, reason: 'redirect_missing_location', statusCode: res.status, finalUrl: check.url };
        }
        if (hop === maxRedirects) {
          return { ok: false, reason: 'too_many_redirects', statusCode: res.status, finalUrl: check.url };
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }

      if (res.status === 401 || res.status === 403 || res.status === 429) {
        return { ok: false, reason: `access_restricted_http_${res.status}`, statusCode: res.status, finalUrl: check.url };
      }
      if (res.status === 404 || res.status === 410) {
        return { ok: false, reason: `source_unavailable_http_${res.status}`, statusCode: res.status, finalUrl: check.url };
      }
      if (!res.ok) {
        return { ok: false, reason: `http_error_${res.status}`, statusCode: res.status, finalUrl: check.url };
      }

      const contentType = res.headers.get('content-type') || '';
      if (isDangerousMimeType(contentType)) {
        return { ok: false, reason: 'dangerous_content_type', statusCode: res.status, finalUrl: check.url };
      }

      const bodyResult = await readResponseWithSizeLimit(res, maxBytes);
      if (!bodyResult.ok) {
        return { ok: false, reason: bodyResult.error, statusCode: res.status, finalUrl: check.url };
      }

      return {
        ok: true,
        statusCode: res.status,
        finalUrl: check.url,
        contentType,
        lastModified: res.headers.get('last-modified') || null,
        etag: res.headers.get('etag') || null,
        buffer: bodyResult.buffer,
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { ok: false, reason: 'fetch_timeout', statusCode: 0, finalUrl: check.url };
      }
      return { ok: false, reason: `network_error:${err?.message || 'unknown'}`, statusCode: 0, finalUrl: check.url };
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: 'too_many_redirects', statusCode: 0, finalUrl: currentUrl };
}

function constantTimeMatch(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf-8');
  const bufB = Buffer.from(String(b || ''), 'utf-8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function requireAdminAuth(req, res, next) {
  const configuredToken = (process.env.HAQ_ADMIN_TOKEN || config.adminApiToken || '').trim();
  const authHeader = String(req.headers?.authorization || '');
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = String(req.headers?.['x-admin-token'] || '').trim();
  const provided = bearerToken || headerToken;

  if (!configuredToken) {
    return res.status(503).json({
      error: 'Administrative collection endpoints are disabled until HAQ_ADMIN_TOKEN is configured.',
    });
  }

  if (provided && constantTimeMatch(provided, configuredToken)) {
    req.adminActor = 'shared-admin-token';
    return next();
  }

  return res.status(401).json({
    error: 'Unauthorized: valid admin credentials required for source management and ingestion.',
  });
}
