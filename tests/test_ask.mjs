/* node --test tests/test_ask.mjs: the page speaks with Send alone. All addresses are answered here, from site/ or made up: nothing leaves this machine. */
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const ASK = 'https://ask.send.sgit.ai', SEND = 'https://send.sgit.ai', OTHER = 'https://other.example', SITE = new URL('../site/', import.meta.url)
const TYPES = { html: 'text/html', mjs: 'text/javascript', css: 'text/css', json: 'application/json', txt: 'text/plain' }
let browser; before(async () => { browser = await chromium.launch() }); after(() => browser.close())

const frame = src => `<iframe src="${src}"></iframe>`
/** pages: address -> the HTML that stands there. change: how ask.mjs is broken on purpose. */
async function open(at, pages = {}, { change = s => s, lang = 'en-GB' } = {}) {
    const context = await browser.newContext({ locale: lang }), asked = []
    await context.route('**/*', route => {
        const u = new URL(route.request().url()); asked.push(u.href)
        if (pages[u.href]) return route.fulfill({ contentType: 'text/html', body: `<!doctype html><script>heard = []; addEventListener('message', e => heard.push(e.data))</script>${pages[u.href]}` })
        const file = new URL('.' + (u.pathname === '/' ? '/index.html' : u.pathname), SITE); if (u.origin !== ASK || !existsSync(file)) return route.fulfill({ status: 404, body: '' })
        const body = readFileSync(file, 'utf8'); return route.fulfill({ contentType: TYPES[file.pathname.split('.').at(-1)], body: u.pathname === '/ask.mjs' ? change(body) : body })
    })
    const page = await context.newPage(); await page.goto(at)
    return { page, asked, context, ask: () => page.frames().find(f => f.url() === `${ASK}/`), end: () => context.close() }
}
/** The page `from` gives the frame a port and says hello, as Send will. Comes back with what the frame said on the port. */
const greet = (from, { say = 'ask-port', to = ASK, ports = 1, hello = { hello: 1, lang: 'en', page: '/send/', tools: [] }, find = 'document.querySelector("iframe").contentWindow' } = {}) => from.evaluate(async ({ say, to, ports, hello, find }) => {
    const c = Array.from({ length: ports }, () => new MessageChannel()), came = []; for (const x of c) x.port1.onmessage = e => came.push(e.data)
    eval(find).postMessage(say, to, c.map(x => x.port2)); for (const x of c) x.port1.postMessage(hello); await new Promise(r => setTimeout(r, 150)); return came
}, { say, to, ports, hello, find })
const seen = f => f.evaluate(() => document.body.innerText.trim())

test('opened by itself it says what it is, in the language of the browser, with the way to Send', async () => {
    for (const [lang, h1, way] of [['en-GB', 'Ask Send', `${SEND}/`], ['pt-PT', 'Pergunta ao Send', `${SEND}/pt/`]]) { const v = await open(`${ASK}/`, {}, { lang }); assert.equal(await v.page.textContent('h1'), h1); assert.equal(await v.page.getAttribute('a', 'href'), way); assert.equal(await v.page.getAttribute('html', 'lang'), lang); await v.end() }
})
test('Send gives it a channel, and then it shows', async () => {
    const v = await open(`${SEND}/`, { [`${SEND}/`]: frame(`${ASK}/`) }); assert.equal(await seen(v.ask()), ''); assert.deepEqual(await greet(v.page), ['ask-here']); assert.match(await seen(v.ask()), /Ask in your own words/); await v.end()
})
test('before the handshake there is nothing: no element, nothing to focus, nothing to click', async () => {
    for (const at of [SEND, OTHER]) { const v = await open(`${at}/`, { [`${at}/`]: frame(`${ASK}/`) }), f = v.ask(); assert.deepEqual(await f.evaluate(() => [document.body.childElementCount + document.body.innerText.trim().length, document.querySelectorAll('a, button, input, [tabindex]').length, document.elementFromPoint(5, 5)?.tagName ?? 'HTML']), [0, 0, 'HTML'], at); await v.page.keyboard.press('Tab'); assert.equal(await f.evaluate(() => document.activeElement?.tagName), 'BODY', at); await v.end() }
})
test('a second channel is not taken', async () => { const v = await open(`${SEND}/`, { [`${SEND}/`]: frame(`${ASK}/`) }); await greet(v.page); assert.deepEqual(await greet(v.page, { hello: { hello: 1, lang: 'pt', page: '/send/', tools: [] } }), []); assert.match(await seen(v.ask()), /Ask in your own words/); await v.end() })
test('another word, no channel, or two: nothing', async () => { for (const how of [{ say: 'hello' }, { say: { 'ask-port': 1 } }, { ports: 0 }, { ports: 2 }]) { const v = await open(`${SEND}/`, { [`${SEND}/`]: frame(`${ASK}/`) }); assert.deepEqual(await greet(v.page, how), []); assert.equal(await seen(v.ask()), ''); await v.end() } })
test('it never speaks first, and never by window, with anybody', async () => { for (const at of [SEND, OTHER]) { const v = await open(`${at}/`, { [`${at}/`]: frame(`${ASK}/`) }); await greet(v.page); assert.deepEqual(await v.page.evaluate(() => heard), [], at); await v.end() } })

/* Each of these has to stay shut, and has to open when its guard is taken out of ask.mjs: otherwise the test proves nothing. */
const SIBLING = { [`${SEND}/`]: frame(`${ASK}/`) + frame(`${SEND}/beside`), [`${SEND}/beside`]: 'beside' }
const shut = [
    ['another site around it', "e.origin !== SEND || ", s => s.replace(' || !alone()', ''), `${OTHER}/`, { [`${OTHER}/`]: frame(`${ASK}/`) }, v => greet(v.page)],
    ['a site whose name only begins like Send', "e.origin !== SEND || ", s => s.replace(' || !alone()', ''), `${SEND}.other.example/`, { [`${SEND}.other.example/`]: frame(`${ASK}/`) }, v => greet(v.page)],
    ['a frame beside it, and not the page around it', "e.source !== parent || ", s => s, `${SEND}/`, SIBLING, v => greet(v.page.frames().find(f => f.url() === `${SEND}/beside`), { find: 'parent.frames[0]' })],
    ['Send, in the frame of another site', " || !alone()", s => s, `${OTHER}/`, { [`${OTHER}/`]: frame(`${SEND}/`), [`${SEND}/`]: frame(`${ASK}/`) }, v => greet(v.page.frames().find(f => f.url() === `${SEND}/`))],
]
for (const [name, guard, alone, at, pages, attack] of shut) test(`shut: ${name}`, async () => {
    const v = await open(at, pages); assert.deepEqual(await attack(v), []); assert.equal(await seen(v.ask()), ''); await v.end()
    const w = await open(at, pages, { change: s => { const t = alone(s).replace(guard, ''); assert.ok(s.includes(guard)); return t } }); assert.deepEqual(await attack(w), ['ask-here'], 'without the guard it has to open'); await w.end()
})
test('shut: Send, in the frame of another site, also in a browser that does not say who is around us', async () => {
    const pages = { [`${OTHER}/`]: frame(`${SEND}/`), [`${SEND}/`]: frame(`${ASK}/`) }, attack = v => greet(v.page.frames().find(f => f.url() === `${SEND}/`)), silent = s => s.replace('[...location.ancestorOrigins ?? []]', '[]')
    const v = await open(`${OTHER}/`, pages, { change: s => { assert.notEqual(silent(s), s); return silent(s) } }); assert.deepEqual(await attack(v), []); assert.equal(await seen(v.ask()), ''); await v.end()
    const w = await open(`${OTHER}/`, pages, { change: s => silent(s).replace('parent === top && ', '') }); assert.deepEqual(await attack(w), ['ask-here'], 'without the guard it has to open'); await w.end()
    const x = await open(`${SEND}/`, { [`${SEND}/`]: frame(`${ASK}/`) }, { change: silent }); assert.deepEqual(await greet(x.page), ['ask-here'], 'and Send itself, as the whole tab, still opens it there'); await x.end()
})
test('no script from the page or from elsewhere, no request, no markup from a string', async () => {
    const v = await open(`${ASK}/`), n = v.asked.length
    const r = await v.page.evaluate(async other => {
        const out = {}; const s = document.createElement('script'); try { s.textContent = 'globalThis.ran = 1' } catch { /* Trusted Types */ } document.head.append(s); out.ran = !!globalThis.ran
        out.fetch = await fetch(other).then(() => 'went', () => 'refused'); out.own = await fetch('/version.json').then(() => 'went', () => 'refused'); try { document.body.innerHTML = '<b>x</b>'; out.html = 'went' } catch { out.html = 'refused' }
        const i = new Image(); out.image = await new Promise(d => { i.onload = () => d('went'); i.onerror = () => d('refused'); i.src = `${other}/x.png` }); return out
    }, OTHER)
    assert.deepEqual(r, { ran: false, fetch: 'refused', own: 'refused', html: 'refused', image: 'refused' }); assert.equal(v.asked.length, n); await v.end()
})

/* The deploy runs this file: the other two with it. */
import './test_talk.mjs'
import './test_panel.mjs'
