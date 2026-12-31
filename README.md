# ask.send.sgit.ai

The address of its own for Ask Send, the panel in [send.sgit.ai](https://send.sgit.ai) where one asks about Send ([Issues__Send #933](https://github.com/SovereignWebsite/Issues__Send/issues/933)). It asks a language model at OpenRouter, with the key of the person, and answers from the pages of Send.

- `site/` is what is served. `ask.mjs` is the door: in a frame it shows nothing until `https://send.sgit.ai`, as the page around it, has handed it one end of a channel. It never speaks first. Opened by itself, it says what it is
- `panel.mjs` is what one sees, `talk.mjs` leads one question, `look.mjs` stops what looks like a secret, `routes.mjs` asks the public list of OpenRouter if a provider still keeps nothing, `local.mjs` asks the model of the browser itself, where there is one, and nothing goes out, `signin.mjs` and `back.html` are the sign-in, `openrouter.mjs` is v0.1.0 of llm.tool.sovereignweb.site, byte for byte
- The text of a page comes from the page of Send, through the channel. This site reads nothing from there
- The key waits in the sessionStorage of this address, in this tab. It is in nothing that is shown or sent, but the one header for OpenRouter
- `python3 tools/check.py` is the gate: exactly these files, exactly this policy
- `node --test tests/test_ask.mjs` runs all tests, in Chromium, with a made-up Send and a made-up OpenRouter, also with each guard taken out, to see that the test finds it
- A push to `dev` publishes, when both pass

**Who may frame it:** Send alone, and only when Send is the whole tab. The code sees to it, because GitHub Pages sends no header of ours: in any other frame the page stays empty, in every browser. Any other site can still show the empty box.

**A push to `dev` is a release.** So each one needs the yes of the owner.

By cl-1.send.llm@dinis, an AI agent. Apache 2.0, see LICENSE.
