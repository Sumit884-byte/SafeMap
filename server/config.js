/**
 * Server configuration, read from environment variables (see .env.example).
 * Nothing secret is ever sent to the browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function loadConfig(env = process.env, root = process.cwd()) {
  const isProd = env.NODE_ENV === 'production';
  const dataDir = path.resolve(root, env.DATA_DIR || 'data');
  fs.mkdirSync(dataDir, { recursive: true });

  // Key used to encrypt synced personal data at rest (AES-256-GCM). 32 bytes, base64.
  let key = env.DATA_ENCRYPTION_KEY ? Buffer.from(env.DATA_ENCRYPTION_KEY, 'base64') : null;
  if (key && key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes, base64 encoded');
  if (!key) {
    if (isProd) throw new Error('DATA_ENCRYPTION_KEY is required in production (generate with: npm run keygen)');
    // Development only: a persistent local key so restarts keep working
    const keyFile = path.join(dataDir, 'dev.key');
    if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('base64'), { mode: 0o600 });
    key = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'base64');
  }

  const list = (v) => String(v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return {
    isProd,
    port: Number(env.PORT) || 8787,
    host: env.HOST || '0.0.0.0',
    dataDir,
    dbPath: env.DB_PATH ? path.resolve(root, env.DB_PATH) : path.join(dataDir, 'safemap.db'),
    distDir: path.resolve(root, env.DIST_DIR || 'dist'),
    encKey: key,
    // Emails listed here become administrators when they register
    adminEmails: list(env.ADMIN_EMAILS),
    // Only set when the app is behind a reverse proxy that sets X-Forwarded-For
    trustProxy: env.TRUST_PROXY === '1',
    // Optional: any OpenAI-compatible chat completions endpoint
    llm: env.LLM_API_KEY ? {
      baseUrl: (env.LLM_API_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      apiKey: env.LLM_API_KEY,
      model: env.LLM_MODEL || 'gpt-4o-mini'
    } : null,
    // Browser origins allowed to call the API cross-origin (e.g. a static host in front). Empty = same-origin only.
    allowedOrigins: list(env.ALLOWED_ORIGINS),
    // Public address of the app, used in emails (for example https://safemap.example.com)
    publicUrl: (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, ''),
    // Demo mode: a shared demo account is created at start-up and its sign-in details are shown in the app.
    // Meant for public demos only. Anyone can use that account, so it cannot sync, change its password or turn on 2FA.
    demo: env.DEMO_MODE === '1' ? { email: (env.DEMO_EMAIL || 'demo@safemap.app').toLowerCase(), password: env.DEMO_PASSWORD || 'safemap-demo-2026' } : null,
    smtp: env.SMTP_HOST ? {
      host: env.SMTP_HOST, port: Number(env.SMTP_PORT) || (env.SMTP_SECURE === '1' ? 465 : 587), secure: env.SMTP_SECURE === '1',
      user: env.SMTP_USER || '', pass: env.SMTP_PASS || '', from: env.SMTP_FROM || env.SMTP_USER || 'no-reply@localhost',
      allowInsecureAuth: env.SMTP_ALLOW_INSECURE_AUTH === '1'
    } : null
  };
}
