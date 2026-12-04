import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { UnauthorizedError } from './errors.js';

const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self' ws: wss:",
  "object-src 'none'",
  "base-uri 'self'",
];

const CSP_POLICY = [...BASE_CSP_DIRECTIVES, "frame-ancestors 'none'"].join('; ');
const EMBED_CSP_POLICY = [...BASE_CSP_DIRECTIVES, 'frame-ancestors *'].join('; ');

function isEmbedPageRequest(url: string): boolean {
  const pathOnly = url.split('?')[0] ?? url;
  if (pathOnly.startsWith('/api/') || pathOnly.startsWith('/ws/')) return false;
  return new URL(url, 'http://127.0.0.1').searchParams.get('embed') === '1';
}

export function registerSecurityHeaders(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply, payload) => {
    const embedAllowed = isEmbedPageRequest(request.url);
    reply.header('X-Content-Type-Options', 'nosniff');
    if (!embedAllowed) {
      reply.header('X-Frame-Options', 'DENY');
    }
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    reply.header('Content-Security-Policy', embedAllowed ? EMBED_CSP_POLICY : CSP_POLICY);
    return payload;
  });
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function registerAuthGuard(app: FastifyInstance, authToken: string): void {
  if (!authToken) return;

  app.addHook('onRequest', async (request) => {
    const urlPath = request.url.split('?')[0] ?? request.url;
    if (urlPath === '/api/health') return;

    const isProtected = urlPath.startsWith('/api/') || urlPath === '/ws/jobs';
    if (!isProtected) return;

    const authHeader = request.headers.authorization ?? '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const queryToken =
      urlPath === '/ws/jobs'
        ? new URL(request.url, 'http://127.0.0.1').searchParams.get('token') ?? ''
        : '';

    const candidate = bearer || queryToken;
    if (!candidate || !timingSafeMatch(candidate, authToken)) {
      throw new UnauthorizedError('Valid Bearer token required');
    }
  });
}
