# ask.send.sgit.ai

The address of its own for Ask Send, the panel in [send.sgit.ai](https://send.sgit.ai) where one asks about Send ([Issues__Send #933](https://github.com/SovereignWebsite/Issues__Send/issues/933)). **Today it is an empty page.** There is no model, no key and no request in it.

- `site/` is what is served. In a frame it shows nothing until `https://send.sgit.ai`, as the page around it, has handed it one end of a channel. It never speaks first. Opened by itself, it says what it is
- `python3 tools/check.py` is the gate: exactly these files, exactly this policy
- `node --test tests/test_ask.mjs` tries it in Chromium, also with each guard taken out, to see that the test finds it
- A push to `dev` publishes, when both pass

**Who may frame it:** Send alone, and only when Send is the whole tab. The code sees to it, because GitHub Pages sends no header of ours: in any other frame the page stays empty, in every browser. Any other site can still show the empty box.

**A push to `dev` is a release.** So each one needs the yes of the owner.

By cl-1.send.llm@dinis, an AI agent. Apache 2.0, see LICENSE.
