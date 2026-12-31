#!/usr/bin/env python3
"""The gate of ask.send.sgit.ai: python3 tools/check.py. Exactly these files, exactly this policy, and nothing that the policy would have to stop."""
import hashlib, json, re, sys
from pathlib import Path
SITE = Path(__file__).resolve().parent.parent / 'site'
FILES = {'.nojekyll', '404.html', 'ask.css', 'ask.mjs', 'back.html', 'back.mjs', 'history.mjs', 'index.html', 'local.mjs', 'look.mjs', 'openrouter.mjs', 'panel.mjs', 'robots.txt', 'routes.mjs', 'signin.mjs', 'talk.mjs', 'version.json', 'words.mjs'}
POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
ASKS = POLICY.replace("style-src 'self'", "style-src 'self'; connect-src https://openrouter.ai")          # the panel alone, and OpenRouter alone (cl-3.security-accountant, LL2)
SCRIPT = {'index.html': 'ask.mjs', 'back.html': 'back.mjs', '404.html': None}
ROUTER = '4efef6f74734e8d7c8248568475cfcb74b443236b25287107498cb94c6f2366d'          # openrouter.mjs v0.1.0 of llm.tool.sovereignweb.site, byte for byte
# What only the named files may do, so that a reader knows where to look.
NEVER = {r"""(?<!port\.)(?<!way\.)postMessage\((?!['"]ask-here|x\)|\{ id)""": ((), 'a message by window: it speaks on the channel alone'), r'innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|Function\(|createPolicy': ((), 'markup or code from a string'),
         r'indexedDB|document\.cookie|\bcaches\b|console\.': ((), 'keeps or tells something'), r'localStorage': (('history.mjs',), 'keeps something for longer than the tab'), r'sessionStorage': (('signin.mjs', 'history.mjs'), 'keeps something'), r'\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\(': (('signin.mjs', 'routes.mjs'), 'asks for something'),
         r'window\.open|location\.(?:assign|replace|href)': (('signin.mjs',), 'opens another page'), r'BroadcastChannel': (('signin.mjs', 'back.mjs'), 'speaks with another window'), r'\bLanguageModel\b': (('local.mjs',), 'uses the model of the browser')}
bad = []
have = {str(p.relative_to(SITE)) for p in SITE.rglob('*') if p.is_file() or p.is_symlink()}
bad += [f'{f}: is not on the list of tools/check.py' for f in sorted(have - FILES)] + [f'{f}: is missing' for f in sorted(FILES - have)]
for f in sorted(have):
    text = (SITE / f).read_text(encoding='utf-8')
    bad += [f'{f}: an address outside Send: {a}' for a in re.findall(r'(?:https?:)?//[a-z0-9.-]+\.[a-z]+[^\s"\'`<)]*', text) if not re.match(r'https://send\.sgit\.ai(?:/|$)', a) and not (a.startswith('https://openrouter.ai') and f in ('index.html', 'openrouter.mjs', 'signin.mjs')) and a not in ('https://ask.send.sgit.ai', 'https://openrouter.ai')]
    if f.endswith('.html'):
        first = re.search(r'<head>\s*<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="([^"]*)">', text)
        if not first or first[1] != (ASKS if f == 'index.html' else POLICY): bad.append(f'{f}: the policy is not the one of tools/check.py, or not at the top')
        if re.search(r'<style|\sstyle=|\son[a-z]+=|<iframe|<form|<img', text): bad.append(f'{f}: something that belongs in no page here')
        if re.findall(r'<script[^>]*>', text) != ([f'<script type="module" src="/{SCRIPT[f]}">'] if SCRIPT.get(f) else []): bad.append(f'{f}: another script')
    if f == 'openrouter.mjs':
        if hashlib.sha256((SITE / f).read_bytes()).hexdigest() != ROUTER: bad.append(f'{f}: is not the released file')
    elif f.endswith('.mjs'): bad += [f'{f}: {why}' for rule, (free, why) in NEVER.items() if f not in free and re.search(rule, text)]
if not re.fullmatch(r'v\d+\.\d+\.\d+', json.loads((SITE / 'version.json').read_text())['version']): bad.append('version.json: no version')
if f"VERSION = '{json.loads((SITE / 'version.json').read_text())['version']}'" not in (SITE / 'panel.mjs').read_text(encoding='utf-8'): bad.append('panel.mjs: its VERSION is not the one of version.json')
if 'ask.key' in (SITE / 'history.mjs').read_text(encoding='utf-8'): bad.append('history.mjs: it knows the name of the key')
for b in bad: print(f'::error::{b}')
print('gate: ' + ('FAILED' if bad else 'PASSED')); sys.exit(bool(bad))
