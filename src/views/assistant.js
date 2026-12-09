/**
 * Safety assistant. The built-in assistant answers from SafeMap's guides and emergency records and works offline.
 * An optional generative answer (if the server has one configured) is clearly labelled and opt-in per question.
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader } from '../core/ui.js';
import { badge } from '../core/quality.js';
import { toast } from '../core/toast.js';
import { store } from '../core/store.js';
import { state, post } from '../core/api.js';
import { answerQuestion, retrieveSources } from '../assistant/engine.js';
import { emergencyFor, kindLabel } from '../content/emergency.js';
import { getCountryCode } from '../core/safety.js';
import { countryName } from '../i18n.js';
import { telLink } from '../core/util.js';

const EXAMPLES = ['I think I am being followed', 'What is the emergency number in Spain?', 'Make a checklist for a solo trip abroad', 'I lost my phone', 'Is Paris safe?', 'What do I do in an earthquake?'];

function nextTrip() {
  const today = new Date().toISOString().slice(0, 10);
  return store.list('trips').filter(t => !t.end || t.end >= today).sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'))[0] || null;
}

const makeCtx = () => {
  const trip = nextTrip();
  return { country: getCountryCode(), trip: trip?.options || null, lookupEmergency: emergencyFor, countryName };
};

function renderAnswer(a) {
  return html`${a.sections.map(s => {
    if (s.kind === 'alert') return html`<div class="callout danger sec"><strong>${s.title}</strong><ul>${s.items.map(i => html`<li>${i}</li>`)}</ul></div>`;
    return html`<div class="sec"><h3>${s.title} ${s.kind === 'fact' ? badge(s.level || 'unknown') : s.kind === 'guidance' ? badge('guidance') : ''}</h3>
      ${s.numbers ? html`<ul>${s.numbers.map(n => html`<li><a href="${telLink(n.number)}"><strong>${n.number}</strong></a> ${kindLabel(n.kind)}${n.label ? `, ${n.label}` : ''} <span class="small muted">(${n.level === 'official' ? 'official source' : 'unverified public list'})</span></li>`)}</ul>` : ''}
      ${s.checklist ? html`<ul>${s.checklist.slice(0, 40).map(c => html`<li>${c.text} <span class="small muted">(${c.group})</span></li>`)}</ul>` : ''}
      <ul>${s.items.map(i => html`<li>${i}</li>`)}</ul></div>`;
  })}
  ${a.actions.length ? html`<div class="item-actions">${a.actions.map((x, i) => x.hash ? html`<a class="btn btn-outline btn-sm" href="${x.hash}">${x.label}</a>` : html`<button type="button" class="btn btn-outline btn-sm" data-action="${i}">${x.label}</button>`)}</div>` : ''}
  ${a.disclaimer ? html`<p class="small muted sec">SafeMap's assistant is not an emergency service and cannot contact anyone. In an emergency, call your local emergency number.</p>` : ''}`;
}

export function mount(root) {
  const messages = [];
  const draw = () => {
    render(root, html`
      ${pageHeader({ title: 'Safety assistant', subtitle: 'Ask about personal safety, travel precautions and emergency steps. Answers come from SafeMap\'s guides and emergency records.', offline: 'partial' })}
      <div class="callout info"><strong>How it answers.</strong> Facts such as emergency numbers show their source and whether they are verified. Advice is labelled general guidance. The assistant has no live data and will say when it does not know. It never rates a place as safe or unsafe.
        ${state.generative ? '' : ' Generative AI is not enabled on this server, so answers are built from the built-in guides only.'}</div>
      <div class="card"><div class="chat" id="chat" aria-live="polite">
        ${messages.length ? messages.map(m => m.role === 'user' ? html`<div class="msg user">${m.text}</div>` : html`<div class="msg bot">${m.body}</div>`)
          : html`<div class="msg bot"><p>Ask a question, or try one of these:</p><div class="chips" style="margin-top:8px">${EXAMPLES.map(e => html`<button type="button" class="chip" data-ex="${e}">${e}</button>`)}</div></div>`}</div>
        <form class="chat-input" id="askForm"><label class="visually-hidden" for="askBox">Your question</label>
          <input type="text" id="askBox" class="input" maxlength="500" placeholder="Ask a safety question" autocomplete="off" autofocus>
          <button type="submit" class="btn btn-primary">Ask</button></form>
        ${state.generative ? html`<label class="check"><input type="checkbox" id="useAi" ${store.getValue('useAi', false) ? raw('checked') : ''}><span>Also ask the generative AI (needs internet). Your question and the reference text above are sent to the SafeMap server and its AI provider. AI answers can be wrong.</span></label>` : ''}
        ${messages.length ? html`<button type="button" class="btn btn-outline btn-sm" id="btnClear">Clear conversation</button>` : ''}
      </div>`);
    wire();
  };

  async function ask(text) {
    const q = text.trim();
    if (!q) return;
    const ctx = makeCtx();
    const a = answerQuestion(q, ctx);
    const msg = { role: 'bot', body: renderAnswer(a), actions: a.actions };
    messages.push({ role: 'user', text: q }, msg);
    draw();
    const useAi = root.querySelector('#useAi')?.checked;
    if (!useAi || !state.generative) return;
    if (!navigator.onLine) { toast('You are offline, so only the built-in answer is available.'); return; }
    try {
      const history = messages.slice(0, -2).filter(m => m.role === 'user').slice(-3).map(m => ({ role: 'user', content: m.text }));
      const r = await post('/api/assistant', { question: q, history, sources: retrieveSources(q, ctx), context: ctx.country ? `User's country: ${countryName(ctx.country)}` : '' }, { timeoutMs: 40000 });
      msg.body = html`${msg.body}<div class="sec"><h3>AI-generated answer <span class="q-badge q-warn">Not verified</span></h3><p style="white-space:pre-wrap">${r.answer}</p>
        <p class="small muted">Written by an AI model from the reference text above. It can be wrong. Check emergency numbers and legal points with official sources.</p></div>`;
    } catch (e) { msg.body = html`${msg.body}<div class="sec"><p class="small">The AI answer could not be loaded: ${e.message}. The built-in answer above still applies.</p></div>`; }
    draw();
  }

  function wire() {
    root.querySelector('#askForm').addEventListener('submit', (e) => { e.preventDefault(); const box = root.querySelector('#askBox'); const v = box.value; box.value = ''; ask(v); });
    root.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => ask(b.dataset.ex)));
    root.querySelector('#btnClear')?.addEventListener('click', () => { messages.length = 0; draw(); });
    root.querySelector('#useAi')?.addEventListener('change', (e) => store.setValue('useAi', e.target.checked));
    root.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => {
      const botMsgs = messages.filter(m => m.role === 'bot');
      const a = botMsgs[botMsgs.length - 1].actions[Number(b.dataset.action)];
      if (a.action === 'saveChecklist') {
        const t = store.put('trips', { destination: 'New trip', options: a.payload, checks: [], custom: [] });
        location.hash = `#/plan/trip/${t.id}`;
      }
    }));
    const chat = root.querySelector('#chat'); chat.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }
  draw();
}
