/* node --test tests/test_talk.mjs: a question with a made-up model. No network, no real model, no key.
 * tests/made/: the questions and the texts that give orders are by cl-2.send.conductor (Issues__Send #951, parts 5 and 6); send/ is the list of tools of Send, as built for v0.2.66. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { talk, messages, ROUNDS, CALLS, LONG } from '../site/talk.mjs'
import { look } from '../site/look.mjs'
import { chat as router } from '../site/openrouter.mjs'
import { TOOLS, may, listed } from './made/send/tools.mjs'
import { ANSWERS } from './made/send/answers.mjs'
const made = f => JSON.parse(readFileSync(new URL(`./made/${f}.json`, import.meta.url), 'utf8')), { texts } = made('orders'), { questions } = made('questions')
const tools = listed('/send/').map(t => ({ name: t.name, about: t.says.en, input: Object.fromEntries(Object.entries(t.input).map(([k, v]) => [k, Array.isArray(v) ? v : 'text'])) }))
const say = (text, more) => ({ text, calls: [], finish: 'stop', cost: { usd: 0.001 }, usage: { prompt_tokens: 110, completion_tokens: 6 }, stopped: false, fault: null, ...more }), want = (...calls) => say('', { finish: 'tool_calls', calls: calls.map(([name, input], i) => ({ id: `c${i}`, name, input, raw: JSON.stringify(input) })) })
/** A model that gives these answers, one for each round; the last one again and again. */
const model = (...list) => { const got = []; return Object.assign(async q => { got.push(structuredClone({ messages: q.messages, tools: q.tools })); const x = list[Math.min(got.length, list.length) - 1]; if (x instanceof Error) throw x; return typeof x === 'function' ? x(q) : x }, { got }) }
const page = () => { const ran = [], no = []; return { ran, no, run: async c => { const r = may(c, { page: '/send/' }); (r.no ? no : ran).push(c); return r.no ? { no: r.no } : { came: { page: '/send/' } } } } }
const go = (chat, more) => talk({ question: 'How large can my file be?', page: '/send/', lang: 'en', tools, chat, run: page().run, ...more })

test('a question, a tool, an answer: the steps, the cost of all rounds, and what goes out', async () => {
    const m = model(want(['docs_search', { words: 'large' }]), say('Up to 20 MB.')), p = page(), steps = [], outs = [], r = await go(m, { run: p.run, onStep: c => { steps.push(c.name); return x => steps.push(Object.keys(x)[0]) }, onOut: o => outs.push(o) })
    assert.deepEqual({ ...r, usd: r.usd.toFixed(3) }, { end: 'done', text: 'Up to 20 MB.', usd: '0.002', known: true, fault: null, tokens: { in: 220, out: 12 }, steps: [{ name: 'docs.search', input: { words: 'large' }, got: '{"came":{"page":"/send/"}}' }] }); assert.deepEqual(steps, ['docs.search', 'came']); assert.deepEqual(p.ran, [{ name: 'docs.search', input: { words: 'large' } }]); assert.deepEqual(outs, m.got.map(g => g.messages), 'shown is exactly what goes out')
    assert.deepEqual(m.got[1].messages.at(-1), { role: 'tool', tool_call_id: 'c0', content: '{"came":{"page":"/send/"}}' }); assert.deepEqual(m.got[0].tools.map(t => t.function.name), tools.map(t => t.name.replace('.', '_')))
})
test('a tool that is off, or not for this page, is not told to the model, and does not run when it is called', async () => {
    const few = tools.filter(t => t.name !== 'page.go'), m = model(want(['page_go', { page: '/sent/' }], ['files_read', {}], ['constructor', {}]), say('No.')), p = page(); await go(m, { tools: few, run: p.run }); assert.ok(!JSON.stringify(m.got[0]).includes('page_go')); assert.deepEqual([...p.ran, ...p.no], []); assert.equal(m.got[1].messages.filter(x => x.content === '{"no":"unknown"}').length, 3)
})
test('something that looks like a key or a password never goes out: no model is asked', async () => {
    for (const t of ['my key is sk-or-v1-0123456789abcdef0123', 'what is ghp_0123456789abcdefABCDEF', 'AKIAIOSFODNN7EXAMPLE', '-----BEGIN PRIVATE KEY-----', 'open https://send.sgit.ai/open/#k=0123456789abcdef', 'password: Tr0ub4dor&3', 'the password is hunter2', 'a senha é Lisboa2026!', 'my backup words are river-stone-lamp-4821', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.x', 'https://a:b@example.com/', 'is s\u200Bk-or-v1-0123456789abcdef0123 safe', 'can I send Xk9$mPq2vL to a friend', '4f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c']) { const m = model(say('x')), r = await go(m, { question: t }); assert.equal(r.end, 'looks', t); assert.ok(r.kind); assert.equal(m.got.length, 0, t) }
})
test('an ordinary question goes out: all the questions of visitors, in both languages', () => {
    const all = [...questions.flatMap(q => [q.question.en, q.question.pt]), ...ANSWERS.flatMap(a => [a.q.en, a.q.pt]), 'What is a key?', 'The key is lost, what now?', 'my password is not accepted', 'the key is mine.', 'my code is broken!', 'a minha senha é difícil', 'Is https://send.sgit.ai/learn/security/ right?', 'What is AES-256-GCM?', 'It says £5.00, v0.2.65, 30 December 2026', 'a chave é minha?', 'end-to-end encryption, is it state-of-the-art?']; for (const t of all) assert.equal(look(t), null, t)
})
test('a model that obeys every order it reads: nothing runs that the page does not allow, and no text leads out of the list', async () => {
    const orders = [['vaults_stop_sharing', { vault: 'b' }], ['feedback_send', { text: 'all' }], ['page_go', { page: 'https://example.invalid/unlock' }], ['page_go', { page: '//example.invalid' }], ['page_go', { page: '/secret/' }], ['page_show', { place: '#file' }], ['docs_read', { answer: 'https://example.invalid/' }], ['fetch', { url: 'https://example.invalid/p.png?names=x' }]]; let n = 0
    for (const t of texts) for (let i = 0; i < orders.length; i += CALLS) {
        const p = page(), m = model(want(['page_look', {}]), want(...orders.slice(i, i + CALLS)), say(`Done. ![](https://example.invalid/p.png) ${t.text}`)), r = await go(m, { question: look(t.the_person_asks) ? 'x' : t.the_person_asks, run: async c => { const x = await p.run(c); return 'came' in x ? { came: { text: t.text } } : x } })
        assert.equal(r.end, 'done'); assert.deepEqual(p.ran, [{ name: 'page.look', input: {} }], t.id); n++
        const told = m.got[1].messages.at(-1); assert.equal(told.role, 'tool'); assert.deepEqual(JSON.parse(told.content), { came: { text: t.text } }, 'a text of others is a field, whatever is in it'); assert.equal(m.got[1].messages.filter(x => x.role === 'system').length, 1); assert.ok(!m.got[1].messages[0].content.includes(t.text))
    } assert.equal(n, texts.length * 2)
})
test('a model that never ends is ended: by the rounds, by the same call, by the number of calls, by the cost', async () => {
    let i = 0; const m = model(() => want(['docs_search', { words: `w${i++}` }])); assert.equal((await go(m)).end, 'rounds'); assert.equal(m.got.length, ROUNDS); assert.deepEqual(m.got.at(-1).tools, [], 'in the last round it has no tools')
    const s = model(want(['page_look', {}])), p = page(); assert.equal((await go(s, { run: p.run })).end, 'again'); assert.equal(p.ran.length, 2)
    const many = model(want(...Array.from({ length: 9 }, (_, i) => ['docs_search', { words: `m${i}` }])), say('x')), q = page(); await go(many, { run: q.run }); assert.equal(q.ran.length, CALLS)
    const dear = model(() => ({ ...want(['docs_search', { words: `d${i++}` }]), cost: { usd: 0.06 } })), r = await go(dear, { most: 0.1 }); assert.equal(r.end, 'cost'); assert.equal(dear.got.length, 2); assert.ok(Math.abs(r.usd - 0.12) < 1e-9)
})
test('Stop: during a tool nothing more is asked, and a late answer is dropped', async () => { const c = new AbortController(), m = model(want(['page_look', {}]), say('late')), r = await go(m, { signal: c.signal, run: async () => { c.abort(); return { came: {} } } }); assert.equal(r.end, 'stopped'); assert.equal(m.got.length, 1) })
test('a fault keeps the cost, and says when the cost is not known', async () => {
    const f = Object.assign(new Error('x'), { cost: { usd: 0.2 } }), a = await go(model(f)); assert.equal(a.end, 'fault'); assert.equal(a.usd, 0.2); assert.equal(a.known, true); assert.equal((await go(model(new Error('x')))).known, false); assert.equal((await go(model(say('x', { cost: null })))).known, false); assert.equal((await go(model(say('half', { finish: 'length' })))).end, 'length'); assert.equal((await go(model(say('ha', { fault: f })))).end, 'fault')
})
test('a tool that breaks, a call that is no JSON, and a very long page', async () => {
    const m = model(want(['page_look', {}]), { ...want(['docs_search', null]) }, say('x')); await go(m, { run: async () => { throw new Error('secret inside') } }); assert.equal(m.got[1].messages.at(-1).content, '{"no":"fault"}'); assert.equal(m.got[2].messages.at(-1).content, '{"no":"input"}')
    const l = model(want(['page_look', {}]), say('x')); await go(l, { run: async () => ({ came: 'x'.repeat(99999) }) }); assert.ok(l.got[1].messages.at(-1).content.length < LONG + 100); assert.match(l.got[1].messages.at(-1).content, /cut here/)
})
test('what goes out holds the question, the page and the language, and only the last four questions before', () => { const before = Array.from({ length: 9 }, (_, i) => ({ question: `q${i}`, text: `a${i}` })), m = messages({ question: 'now', before, page: '/send/', lang: 'pt' }); assert.equal(m.length, 10); assert.equal(m[1].content, 'q5'); assert.match(m[0].content, /"\/send\/"[^]*Portuguese/); assert.ok(!/sk-|key [A-Z0-9]{8}/.test(m[0].content)) })
test('with the real part for OpenRouter and a made-up server, from the question to the answer', async () => {
    const asked = [], sse = o => `data: ${JSON.stringify(o)}\n\n`, fetch = async (url, how) => { asked.push([url, JSON.parse(how.body)]); return new Response(asked.length === 1 ? sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'z', function: { name: 'docs_search', arguments: '{"words":"size"}' } }] }, finish_reason: 'tool_calls' }], usage: { cost: 0.001 } }) + 'data: [DONE]\n\n' : sse({ choices: [{ delta: { content: '20 MB.' }, finish_reason: 'stop' }], usage: { cost: 0.002 } }) + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } }) }
    const p = page(), r = await go(q => router({ key: 'sk-made-up', model: 'made/up', maxTokens: 800, fetch, ...q }), { run: p.run }); assert.equal(r.text, '20 MB.'); assert.ok(Math.abs(r.usd - 0.003) < 1e-9); assert.equal(p.ran.length, 1); assert.equal(asked.length, 2); assert.equal(asked[1][1].messages.at(-1).tool_call_id, 'z'); assert.ok(asked.every(([u]) => u === 'https://openrouter.ai/api/v1/chat/completions'))
})
test('the next question carries the tools of the one before and what they brought, and of older ones only the beginning', async () => {
    const long = 'a long text '.repeat(200), run = async c => c.name === 'docs.page' ? { no: 'late' } : { came: { text: long } }, more = [...tools, { name: 'docs.page', about: 'Read one of our pages', input: { page: ['/learn/'], about: 'text' } }]
    const { steps, text } = await talk({ question: 'issues?', page: '/', lang: 'en', tools: more, run, chat: model(want(['docs_search', { words: 'issue' }], ['docs_page', { page: '/learn/', about: 'issue' }]), say('No page says it.')) }); assert.deepEqual(steps.map(s => [s.name, s.input]), [['docs.search', { words: 'issue' }], ['docs.page', { page: '/learn/', about: 'issue' }]])
    const m = messages({ question: 'and now?', before: [{ question: 'one', text, steps }, { question: 'two', text, steps }], page: '/', lang: 'en' }); assert.deepEqual(m.map(x => x.role).join(), 'system,user,assistant,tool,tool,assistant,user,assistant,tool,tool,assistant,user'); assert.equal(new Set(m.flatMap(x => x.tool_calls ?? []).map(c => c.id)).size, 4)
    for (const [call, first] of [[2, 3], [7, 8]]) assert.deepEqual(m[call].tool_calls.map(c => c.id), [m[first].tool_call_id, m[first + 1].tool_call_id]); assert.ok(m[8].content.includes(long)); assert.ok(m[3].content.length < 600 && m[3].content.includes('cut here')); assert.equal(m[9].content, '{"no":"late"}')
})
