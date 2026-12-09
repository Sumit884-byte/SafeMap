/**
 * SafeMap HTTP server: JSON API under /api plus the built frontend (dist/).
 * No framework: a small router, security headers, CSRF and rate limiting.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { openDb } from './db.js';
import { HttpError, Reply, sendJson, readJson, parseCookies, createLimiter, sha256 } from './util.js';
import { registerAuth, sessionUser, seedDemo } from './handlers/auth.js';
import { registerReports } from './handlers/reports.js';
import { registerSync } from './handlers/sync.js';
import { registerAdmin } from './handlers/admin.js';
import { registerMisc } from './handlers/misc.js';
import { createMailer } from './mailer.js';
import { registerShare } from './handlers/share.js';

const ROLE_RANK = { user: 1, moderator: 2, admin: 3 };

// Content Security Policy for the app shell. Keep in sync with vercel.json.
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://server.arcgisonline.com",
  "connect-src 'self' https://photon.komoot.io https://api.bigdatacloud.net https://overpass-api.de https://maps.mail.ru https://overpass.kumi.systems https://overpass.private.coffee https://routing.openstreetmap.de https://data.police.uk https://data.cityofchicago.org https://data.sf.gov",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.geojson': 'application/geo+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};

export function createServer(config) {
  const db = openDb(config.dbPath);
  const limiter = createLimiter();
  const routes = [];
  const ctx = { db, config, limiter, mailer: createMailer(config) };

  // route(method, '/api/x/:id', { role, limit: [name, max, windowMs] }, handler)
  const router = {
    add(method, pattern, opts, handler) {
      const keys = [];
      const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
      routes.push({ method, re, keys, opts: opts || {}, handler });
    }
  };
  [registerAuth, registerReports, registerSync, registerAdmin, registerMisc, registerShare].forEach(reg => reg(router, ctx));
  ctx.ready = seedDemo(db, config).catch(e => console.error('[demo seed]', e));

  const clientIp = (req) => {
    if (config.trustProxy) {
      const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (fwd) return fwd;
    }
    return req.socket.remoteAddress || 'unknown';
  };

  function baseHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    // Geolocation only for this origin; camera/mic never needed
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    if (config.isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  async function handleApi(req, res, url) {
    const ip = clientIp(req);
    const origin = req.headers.origin;
    const sameOrigin = !origin || new URL(origin).host === req.headers.host;
    const crossAllowed = origin && config.allowedOrigins.includes(origin.toLowerCase());
    if (crossAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-SafeMap-Client');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    }

    if (!limiter.check(`ip:${ip}`, 300, 60_000)) throw new HttpError(429, 'Too many requests. Please slow down.');

    const route = routes.find(r => r.method === req.method && r.re.test(url.pathname));
    if (!route) {
      if (routes.some(r => r.re.test(url.pathname))) throw new HttpError(405, 'Method not allowed');
      throw new HttpError(404, 'Not found');
    }

    // CSRF: state-changing calls must come from our own pages (custom header forces a CORS preflight)
    const mutating = req.method !== 'GET' && req.method !== 'HEAD';
    if (mutating) {
      if (!sameOrigin && !crossAllowed) throw new HttpError(403, 'Cross-origin request blocked');
      if (req.headers['x-safemap-client'] !== '1') throw new HttpError(403, 'Missing client header');
    }

    const match = route.re.exec(url.pathname);
    const params = {};
    route.keys.forEach((k, i) => { params[k] = decodeURIComponent(match[i + 1]); });

    const [limitName, limitMax, limitWindow] = route.opts.limit || [];
    if (limitName && !limiter.check(`${limitName}:${ip}`, limitMax, limitWindow)) {
      throw new HttpError(429, 'Too many attempts. Please try again later.');
    }

    const cookies = parseCookies(req.headers.cookie);
    const user = cookies.sm_session ? sessionUser(db, cookies.sm_session) : null;
    const role = route.opts.role;
    if (role) {
      if (!user) throw new HttpError(401, 'Please sign in');
      if (ROLE_RANK[user.role] < ROLE_RANK[role]) throw new HttpError(403, 'You do not have permission to do this');
    }

    const body = mutating && route.opts.body !== false ? await readJson(req, route.opts.maxBody) : {};
    const result = await route.handler({ req, res, url, params, body, user, ip, ctx, secureCookie: config.isProd || req.headers['x-forwarded-proto'] === 'https' });
    if (res.writableEnded) return;
    if (result instanceof Reply) {
      if (result.raw) {
        res.writeHead(result.status, result.headers);
        res.end(result.raw);
      } else {
        sendJson(res, result.status, result.body, result.headers);
      }
      return;
    }
    sendJson(res, 200, result ?? {});
  }
  function serveStatic(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
    const dist = config.distDir;
    let rel = decodeURIComponent(url.pathname);
    if (rel.includes('\0')) throw new HttpError(400, 'Bad path');
    let file = path.join(dist, path.normalize(rel));
    if (!file.startsWith(dist)) throw new HttpError(403, 'Forbidden'); // path traversal guard
    let isFallback = false;
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (path.extname(rel)) throw new HttpError(404, 'Not found');
      file = path.join(dist, 'index.html');
      isFallback = true;
    }
    if (!fs.existsSync(file)) throw new HttpError(404, 'Frontend not built. Run: npm run build');
    const ext = path.extname(file);
    const hashed = file.includes(`${path.sep}assets${path.sep}`);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache'
    };
    if (ext === '.html' || isFallback) headers['Content-Security-Policy'] = CSP;
    if (path.basename(file) === 'sw.js') headers['Service-Worker-Allowed'] = '/';
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    baseHeaders(res);
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
      else serveStatic(req, res, url);
    } catch (err) {
      if (res.headersSent) { res.end(); return; }
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message, ...err.extra });
      } else {
        console.error('[server error]', err);
        sendJson(res, 500, { error: 'Something went wrong on the server' });
      }
    }
  });
  server.requestTimeout = 30_000;
  server.on('close', () => { try { db.close(); } catch { /* already closed */ } });
  return { server, db, ctx };
}

export { sha256 };
