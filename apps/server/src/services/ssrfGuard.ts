import net from 'node:net';
import { BadRequestError } from '../middleware/errors.js';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Cloud metadata / link-local
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA
  if (lower.startsWith('fe80:')) return true; // Link-local
  if (lower.startsWith('::ffff:')) {
    return isPrivateIpv4(lower.slice(7));
  }
  return false;
}

export function assertSafeLlmBaseUrl(rawUrl: string, allowPrivateHosts = false): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestError('Invalid LLM base URL', 'SSRF_BLOCKED');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestError(`Unsupported protocol: ${parsed.protocol}`, 'SSRF_BLOCKED');
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestError('Credentials in LLM URL are not allowed', 'SSRF_BLOCKED');
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'metadata.google.internal' || host === '0.0.0.0') {
    throw new BadRequestError('Blocked metadata/wildcard host', 'SSRF_BLOCKED');
  }

  const isLoopback = LOOPBACK_HOSTS.has(host) || host.startsWith('127.');
  if (isLoopback) {
    return parsed;
  }

  const ipVer = net.isIP(host.replace(/^\[|\]$/g, ''));
  if (ipVer === 4 && isPrivateIpv4(host) && !allowPrivateHosts) {
    throw new BadRequestError('Private IPv4 LLM endpoints are blocked', 'SSRF_BLOCKED');
  }
  if (ipVer === 6 && isPrivateIpv6(host) && !allowPrivateHosts) {
    throw new BadRequestError('Private IPv6 LLM endpoints are blocked', 'SSRF_BLOCKED');
  }

  if (!allowPrivateHosts && parsed.protocol !== 'https:') {
    throw new BadRequestError('Non-localhost LLM endpoints must use HTTPS', 'SSRF_BLOCKED');
  }

  return parsed;
}
