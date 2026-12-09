/**
 * Public configuration, verified emergency information, feedback and the optional AI assistant proxy.
 */
import { HttpError, bad, str, oneOf, newId, EMAIL_RE, reply } from '../util.js';

const SYSTEM_PROMPT = `You are the SafeMap safety assistant. Give short, practical personal-safety and travel-safety guidance.
Rules:
- Use ONLY the "Reference material" provided for specific facts such as emergency numbers, laws, statistics or incidents. If the material does not contain a fact, say you do not have verified information and suggest checking an official source.
- Never invent emergency numbers, incidents, statistics, or claims about the safety of a particular place.
- Say clearly when something is a general suggestion rather than a verified fact.
- If someone may be in immediate danger, tell them first to contact local emergency services, then give brief steps.
- You cannot call, message, or alert anyone, and you have no live data. Never claim otherwise.
- Do not give medical diagnoses or legal advice; point to qualified professionals.
- Keep answers under 200 words unless asked for more. Use plain language.`;

export function registerMisc(router, { db, config }) {
  router.add('GET', '/api/config', {}, () => ({
    accounts: true,
    assistant: { generative: !!config.llm },
    // Published on purpose: the demo account is shared and holds no personal data
    demo: config.demo ? { email: config.demo.email, password: config.demo.password } : null,
    time: Date.now()
  }));

  // Server-managed emergency information (maintained by administrators, with source and verification date)
  router.add('GET', '/api/emergency', {}, () => ({
    items: db.prepare('SELECT id, country, category, number, label, source, source_url AS sourceUrl, verified_at AS verifiedAt, instructions, status, updated_at AS updatedAt FROM emergency_info ORDER BY country, category').all()
  }));

  router.add('POST', '/api/feedback', { limit: ['feedback', 10, 3600_000] }, ({ body, user }) => {
    const kind = oneOf(body.kind, 'Type', ['feedback', 'suggestion', 'correction', 'bug']);
    const message = str(body.message, 'Message', { min: 10, max: 2000, required: true });
    const contact = str(body.contact, 'Contact', { max: 254 });
    if (contact && !EMAIL_RE.test(contact)) throw bad('Contact must be an email address (or leave it empty)');
    const reportId = body.reportId ? str(body.reportId, 'Report', { max: 40 }) : null;
    if (reportId && !db.prepare('SELECT 1 FROM reports WHERE id = ?').get(reportId)) throw bad('That report does not exist');
    const id = newId();
    db.prepare('INSERT INTO feedback (id, user_id, kind, report_id, message, contact, created_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, user?.id ?? null, kind, reportId, message, contact, Date.now());
    return reply(201, { id });
  });

  // Optional generative assistant. The browser sends reference snippets from SafeMap's own guides and emergency data.
  router.add('POST', '/api/assistant', { limit: ['assistant', 30, 3600_000] }, async ({ body }) => {
    if (!config.llm) throw new HttpError(503, 'The generative assistant is not configured on this server');
    const question = str(body.question, 'Question', { required: true, max: 1000 });
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const sources = Array.isArray(body.sources) ? body.sources.slice(0, 6) : [];
    const material = sources.map((s, i) => `[${i + 1}] ${str(s.title, 'title', { max: 120 })} (${str(s.kind, 'kind', { max: 40 })}): ${str(s.text, 'text', { max: 1200 })}`).join('\n');
    const context = str(body.context, 'Context', { max: 600 });
    const messages = [
      { role: 'system', content: `${SYSTEM_PROMPT}\n\nReference material:\n${material || '(none)'}${context ? `\n\nUser context: ${context}` : ''}` },
      ...history.filter(m => m && (m.role === 'user' || m.role === 'assistant')).map(m => ({ role: m.role, content: str(m.content, 'history', { max: 1500 }) })),
      { role: 'user', content: question }
    ];
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25_000);
    try {
      const resp = await fetch(`${config.llm.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.llm.apiKey}` },
        body: JSON.stringify({ model: config.llm.model, messages, temperature: 0.2, max_tokens: 500 }),
        signal: ctrl.signal
      });
      if (!resp.ok) throw new HttpError(502, 'The assistant service returned an error');
      const data = await resp.json();
      const answer = data?.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || !answer.trim()) throw new HttpError(502, 'The assistant returned an empty answer');
      return { answer: answer.trim(), model: config.llm.model };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(502, err.name === 'AbortError' ? 'The assistant took too long to respond' : 'Could not reach the assistant service');
    } finally {
      clearTimeout(timer);
    }
  });
}
