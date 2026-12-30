/* panel.mjs: Ask Send with a model, as the person sees it (Issues__Send #933). It is drawn only after ask.mjs has the channel to Send, and `alive` is asked again at each press.
 *
 * Everything is built of nodes and shown as text: nothing that a model or a page says becomes a link, a picture or markup. The two addresses that it can open are OpenRouter's sign-in and the key there. */
import { WORDS } from './words.mjs'
import { chat, keyInfo } from './openrouter.mjs'
import { talk } from './talk.mjs'
import { clean } from './routes.mjs'
import { kept, drop, signIn, stop as stopSignIn } from './signin.mjs'
/** The choices, and who gets the question. OpenRouter may use this provider alone, and only a route of its public list that keeps nothing: `zdr`, and there `safety_retention: false`, or it may keep a question to look for abuse. So this one of OpenAI goes to Microsoft, and nothing of Google is here today. routes.mjs looks again in each tab. A change here is a release, after tools/models.py. */
export const MODELS = [
    { id: 'mistralai/mistral-5-flash', at: 'mistral', who: 'Mistral' },
    { id: 'anthropic/claude-haiku-5.5', at: 'amazon-bedrock', who: 'Amazon' },
    { id: 'openai/gpt-6-luna', at: 'azure', who: 'Microsoft' },
    { id: 'anthropic/claude-sonnet-5.6', at: 'amazon-bedrock', who: 'Amazon' },
]
const MOST = 0.1, el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside.filter(x => x != null)); return e }, fill = (t, ...v) => t.replace(/\{\}/g, () => v.shift())
const money = usd => usd > 0 && usd < 0.0001 ? '< $0.0001' : `$${usd.toFixed(usd < 0.1 ? 4 : 2)}`

/** ask(call): a tool, at the page of Send: { came } or { no }. send(message): to Send. */
export function panel({ lang, page, tools, ask, send, alive }) {
    const T = WORDS[lang], press = f => (...a) => alive() ? f(...a) : document.body.replaceChildren(), button = (className, textContent, f) => el('button', { type: 'button', className, textContent, onclick: press(f) })
    const log = el('div', { className: 'log', tabIndex: 0 }), foot = el('div', { className: 'foot' }), live = el('p', { className: 'vh' }), before = []; log.setAttribute('role', 'group'); log.setAttribute('aria-label', T.title); live.setAttribute('role', 'status'); document.body.replaceChildren(log, foot, live)
    let model = MODELS[0], busy = null, unfolded = false, routes = null, outs = null, info = null, last = null; const say = t => { live.textContent = t }, p = (className, textContent) => el('p', { className, textContent })
    const choose = () => { const s = el('select', { onchange: press(() => { model = MODELS[s.selectedIndex]; info ? draw() : door(); document.querySelector('select').focus() }) }, ...MODELS.map(m => el('option', { textContent: `${m.id.split('/')[1]} (${m.who})`, selected: m === model }))); return el('label', { className: 'row' }, `${T.model} `, s) }
    const out = () => el('details', { className: 'what', ontoggle: e => { if (e.target.open) e.target.replaceChildren(el('summary', { textContent: T.out }), p('low', outs ? T.outs : T.none), ...outs ? [el('pre', { textContent: JSON.stringify(outs, null, 1) })] : []) } }, el('summary', { textContent: T.out }))

    /** Who keeps what, by their own pages. */
    const keeps = () => el('details', { className: 'who' }, el('summary', { textContent: T.whokeeps }), ...T.kept.map(t => p('low', fill(t, model.who))))
    /** Not signed in: what it is, what it costs, who gets it, and the button. */
    function door(said) {
        info = null; const wait = el('div', { className: 'row' }), go = button('go', T.signin, async () => {
            go.hidden = true; wait.replaceChildren(p('low', T.opened), button('pick', T.cancel, stopSignIn)); let ok, how; try { ok = await signIn() } catch (e) { how = T.fault[e.code] ?? T.fault.other } if (!alive()) return; if (ok) return check(); door(how ?? T.closed)
        })
        foot.replaceChildren(button('pick', T.back, () => send({ back: 1 }))); log.replaceChildren(el('div', { className: 'box' }, el('h1', { textContent: T.title }), said && el('p', { className: 'said', textContent: said }) || null, p('', T.lead), p('low', T.trial), choose(), p('low', T.keeps), keeps(), go, wait)); if (said) say(said)
    }
    /** What OpenRouter says about the key. One without a limit, or without an end, is dropped (cl-3.security-accountant, cl-1.security.semgrep). */
    async function check() {
        const key = kept(); if (!key) return door(); try { info = await keyInfo({ key }) } catch (e) { if (e.code === 'key') { drop(); return door(T.fault.key) } return door(T.fault[e.code] ?? T.fault.other) }
        if (info.limit === null || !(Date.parse(info.ends) > 0)) { drop(); return door(info.limit === null ? T.end.nolimit : T.end.noend) } if (!foot.querySelector('.ask')) log.replaceChildren(el('div', { className: 'box' }, el('h1', { textContent: T.title }), p('low', T.made))); draw()
    }
    function draw() {
        const old = foot.querySelector('.ask input'); if (!info) return
        const box = old ?? el('input', { type: 'text', autocomplete: 'off', maxLength: 600, placeholder: T.box, enterKeyHint: 'send', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing && !busy && alive()) { e.preventDefault(); question(box) } } }); box.setAttribute('aria-label', T.boxes); box.setAttribute('aria-describedby', 'line')
        const had = document.activeElement === old, act = button('go act', busy ? T.stop : T.ask, () => busy ? busy.abort() : question(box)), read = Object.assign(button('go read', T.read, () => last?.focus()), { hidden: !last || !!busy })
        foot.replaceChildren(Object.assign(p('line', fill(T.line, model.who)), { id: 'line' }), el('div', { className: 'ask' }, box, act, read), el('details', { className: 'more', open: unfolded, ontoggle: e => { if (e.target.className === 'more') unfolded = e.target.open } }, el('summary', { textContent: `${model.id.split('/')[1]} · ${fill(T.left, (info.left ?? 0).toFixed(2))}` }), el('div', { className: 'box' }, choose(), p('low', `${fill(T.ends, new Date(info.ends).toLocaleString(lang === 'pt' ? 'pt-PT' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}`), out(), keeps(), el('div', { className: 'row' }, button('pick', T.leave, leave), button('pick', T.back, () => send({ back: 1 })))))); if (had) box.focus()
    }
    const leave = () => { busy?.abort(); drop(); outs = null; last = null; before.length = 0; door() }
    async function question(box) {
        const q = box.value.trim(), key = kept(); if (!q) return box.focus(); if (!key) return door(T.fault.key); const asked = el('h2', { className: 'asked', textContent: q, tabIndex: -1 }), steps = el('ol', { className: 'steps' }), text = p('text', ''), mine = new AbortController(), used = model, read = new Set(), room = el('div', { className: 'box' }, steps, text)
        busy = mine; log.append(asked, room); draw(); asked.scrollIntoView({ block: 'start' }); say(T.working)
        let r; try { routes ??= await clean(MODELS) } catch (e) { r = { end: 'fault', fault: e, text: '', usd: 0, known: true, unsent: true } } if (mine.signal.aborted) r = { end: 'stopped', text: '', usd: 0, known: true }; else if (!r && !routes.has(used.id)) r = { end: 'keeps', text: '', usd: 0, known: true, unsent: true }          // nothing has gone out yet
        r ??= await talk({ question: q, before, page, lang, tools, most: MOST, signal: mine.signal, chat: m => chat({ key, model: used.id, maxTokens: 1200, more: { provider: { only: [used.at], data_collection: 'deny', zdr: true } }, ...m }), run: async c => { const x = await ask(c); if (c.name === 'docs.page' && 'came' in x) read.add(c.input.page); return x },
            onOut: m => { outs = { to: `OpenRouter, ${used.who}`, model: used.id, messages: m, tools: tools.map(t => t.name) } }, onText: (_, all) => { text.textContent = all },
            onStep: c => { text.textContent = ''; const name = tools.find(t => t.name === c.name).about, li = el('li', { textContent: name }); steps.append(li); return x => { li.className = 'no' in x ? 'no' : 'ok'; li.replaceChildren(el('details', {}, el('summary', { textContent: name }), el('p', {}, `${T.asked}: `, el('code', { textContent: `${c.name} ${JSON.stringify(c.input)}` })), el('p', { textContent: `${T.came}: ${'no' in x ? T.no : JSON.stringify(x.came).slice(0, 1500)}` }))) } } })
        if (!alive() || busy !== mine) return; busy = null; text.textContent = r.text; const cost = r.known ? fill(T.cost, money(r.usd)) : r.usd > 0 ? fill(T.least, money(r.usd)) : T.unknown, more = r.end === 'done' ? null : r.end === 'looks' ? T.looks[r.kind] : r.end === 'fault' ? T.fault[r.fault?.code] ?? T.fault.other : r.end === 'cost' ? fill(T.end.cost, money(MOST)) : r.end === 'keeps' ? fill(T.end.keeps, used.who) : T.end[r.end]
        room.append(...more ? [el('p', { className: 'said', textContent: more })] : [], ...r.end === 'looks' || r.unsent ? [] : [p('low', cost)], ...[...read].map(way)); if (r.end === 'done') { box.value = ''; before.push({ question: q, text: r.text }) } else if (r.end === 'looks') { asked.textContent = '•••'; box.value = '' }
        last = asked; draw(); say(more ?? T.ready); if (r.fault?.code === 'key') { drop(); return door(T.fault.key) } if (r.end !== 'looks' && !r.unsent) try { info = await keyInfo({ key }) ?? info; if (alive() && !busy) draw() } catch { /* the old number stays */ }
    }
    /** The way to a page that was read: a press, and the page of Send opens it. */
    const way = to => { const name = tools.find(t => t.name === 'docs.page').names[to], row = el('div', { className: 'row' }), go = async leaves => { const r = await ask({ name: 'page.go', input: { page: to } }, leaves); if (r.no === 'unsent') row.replaceChildren(p('', T.unsent), button('pick', T.anyway, () => go(true))); else if ('no' in r) row.append(p('low', T.late)) }; row.append(button('go', fill(T.open, name), () => go(false))); return row }
    addEventListener('keydown', e => { if (e.key === 'Escape' && alive()) busy ? busy.abort() : send({ close: 1 }) }); check()
}
