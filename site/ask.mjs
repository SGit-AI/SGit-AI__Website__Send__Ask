/* ask.mjs: the empty page of Ask Send at an address of its own (Issues__Send #933).
 *
 * GitHub Pages sets no header of ours, and frame-ancestors does not count in a <meta>. So any site can put this page in a frame, and the page itself has to refuse:
 * in a frame it shows nothing and does nothing until the page around it, at exactly SEND, has handed it one end of a channel.
 * It never speaks first, and never by window: so there is no message that another site could catch. Send waits for the frame to load, and then posts to exactly this address.
 * Opened by itself, it says what it is and shows the way to Send. */
const SEND = 'https://send.sgit.ai', WORDS = {
    en: { what: 'Ask Send', says: 'This is a part of Send, and it works only inside it.', way: 'Go to Send', empty: 'There is nothing here yet.' },
    pt: { what: 'Pergunta ao Send', says: 'Isto é uma parte do Send, e só funciona dentro dele.', way: 'Ir para o Send', empty: 'Ainda não há nada aqui.' } }
const el = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e }
const show = (lang, ...inside) => { document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en-GB'; document.body.replaceChildren(el('main', {}, ...inside)) }

/** Send has to be the whole tab, and not itself in the frame of somebody else. That the page around us is the top one, every browser says; that it is Send, its message proves.
 *  Where the browser also lists who is around us, the whole list has to be Send. What is not proven is refused. */
const alone = () => parent === top && !others()
const others = () => [...location.ancestorOrigins ?? []].some(o => o !== SEND)
let port
function hear(e) {
    if (port || e.origin !== SEND || e.source !== parent || e.data !== 'ask-port' || e.ports.length !== 1 || !alone()) return
    port = e.ports[0]; removeEventListener('message', hear)
    port.onmessage = ({ data }) => { if (data?.hello === 1) show(data.lang, el('p', { textContent: WORDS[data.lang === 'pt' ? 'pt' : 'en'].empty })) }
    port.postMessage('ask-here')
}
if (parent !== window) addEventListener('message', hear)
else { const lang = /^pt/i.test(navigator.language) ? 'pt' : 'en', W = WORDS[lang]; show(lang, el('h1', { textContent: W.what }), el('p', { textContent: W.says }), el('p', {}, el('a', { href: `${SEND}/${lang === 'pt' ? 'pt/' : ''}`, textContent: W.way }))) }
