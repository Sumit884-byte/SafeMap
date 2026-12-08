/**
 * Outgoing email. Three modes:
 *  - SMTP (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM; SMTP_SECURE=1 for implicit TLS on 465,
 *    otherwise STARTTLS is used when the server offers it).
 *  - Development: when no SMTP is configured and NODE_ENV is not production, messages are kept in memory
 *    and printed to the console so the flow can be tried without an email account.
 *  - Production without SMTP: no mailer, so reset and verification are reported as unavailable.
 */
import net from 'node:net';
import tls from 'node:tls';

const CRLF = '\r\n';

function readReply(socket) {
  return new Promise((resolve, reject) => {
    let buf = '';
    const onData = (d) => {
      buf += d.toString('utf8');
      const lines = buf.split(/\r?\n/).filter(Boolean);
      const last = lines[lines.length - 1];
      if (last && /^\d{3} /.test(last)) { cleanup(); resolve({ code: Number(last.slice(0, 3)), text: buf }); }
    };
    const onErr = (e) => { cleanup(); reject(e); };
    const onClose = () => { cleanup(); reject(new Error('SMTP connection closed')); };
    const cleanup = () => { socket.off('data', onData); socket.off('error', onErr); socket.off('close', onClose); };
    socket.on('data', onData); socket.on('error', onErr); socket.on('close', onClose);
  });
}

// Strip anything that could add headers or end the message early
const headerSafe = (s) => String(s).replace(/[\r\n]+/g, ' ').trim();
const dotStuff = (s) => s.replace(/\r?\n/g, CRLF).replace(/^\./gm, '..');

export async function sendSmtp(cfg, { to, subject, text }) {
  const timeoutMs = 20000;
  let socket = await new Promise((resolve, reject) => {
    const s = cfg.secure ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }, () => resolve(s)) : net.connect({ host: cfg.host, port: cfg.port }, () => resolve(s));
    s.setTimeout(timeoutMs, () => { s.destroy(new Error('SMTP timeout')); });
    s.once('error', reject);
  });
  const expect = async (codes, label) => {
    const r = await readReply(socket);
    if (!codes.includes(r.code)) throw new Error(`SMTP ${label} failed: ${r.text.trim().slice(0, 120)}`);
    return r;
  };
  const cmd = async (line, codes, label) => { socket.write(line + CRLF); return expect(codes, label); };
  try {
    await expect([220], 'greeting');
    let ehlo = await cmd(`EHLO safemap.local`, [250], 'EHLO');
    if (!cfg.secure && /STARTTLS/i.test(ehlo.text)) {
      await cmd('STARTTLS', [220], 'STARTTLS');
      socket = tls.connect({ socket, servername: cfg.host });
      await new Promise((res, rej) => { socket.once('secureConnect', res); socket.once('error', rej); });
      ehlo = await cmd('EHLO safemap.local', [250], 'EHLO');
    }
    if (cfg.user) {
      const secureNow = cfg.secure || socket instanceof tls.TLSSocket;
      if (!secureNow && !cfg.allowInsecureAuth) throw new Error('Refusing to send SMTP credentials over an unencrypted connection');
      await cmd(`AUTH PLAIN ${Buffer.from(`\0${cfg.user}\0${cfg.pass}`).toString('base64')}`, [235], 'AUTH');
    }
    await cmd(`MAIL FROM:<${headerSafe(cfg.from)}>`, [250], 'MAIL FROM');
    await cmd(`RCPT TO:<${headerSafe(to)}>`, [250, 251], 'RCPT TO');
    await cmd('DATA', [354], 'DATA');
    const msg = [`From: SafeMap <${headerSafe(cfg.from)}>`, `To: ${headerSafe(to)}`, `Subject: ${headerSafe(subject)}`, `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', '', dotStuff(text), '.'].join(CRLF);
    await cmd(msg, [250], 'message');
    socket.write(`QUIT${CRLF}`);
  } finally { socket.end(); }
}

export function createMailer(config) {
  if (config.smtp) {
    return { mode: 'smtp', send: (m) => sendSmtp(config.smtp, m) };
  }
  if (!config.isProd) {
    const sent = [];
    return {
      mode: 'console', sent,
      async send(m) { sent.push({ ...m, at: Date.now() }); console.log(`[dev mail] to ${m.to}: ${m.subject}\n${m.text}\n`); }
    };
  }
  return null;
}
