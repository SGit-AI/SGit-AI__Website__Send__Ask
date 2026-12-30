#!/usr/bin/env python3
"""The gate of ask.send.sgit.ai: python3 tools/check.py. Exactly these files, exactly this policy, and nothing that the policy would have to stop."""
import json, re, sys
from pathlib import Path
SITE = Path(__file__).resolve().parent.parent / 'site'
FILES = {'.nojekyll', '404.html', 'ask.css', 'ask.mjs', 'index.html', 'robots.txt', 'version.json'}
POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
NEVER = {r"""postMessage\([^)]*,""": 'a message by window: it speaks on the channel alone', r'innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|Function\(': 'markup or code from a string',
         r'localStorage|sessionStorage|indexedDB|document\.cookie|caches\b': 'keeps something: not before security has read it', r'\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\b': 'asks for something'}
bad = []
have = {str(p.relative_to(SITE)) for p in SITE.rglob('*') if p.is_file() or p.is_symlink()}
bad += [f'{f}: is not on the list of tools/check.py' for f in sorted(have - FILES)] + [f'{f}: is missing' for f in sorted(FILES - have)]
for f in sorted(have):
    text = (SITE / f).read_text(encoding='utf-8')
    bad += [f'{f}: an address outside Send: {a}' for a in re.findall(r'(?:https?:)?//[a-z0-9.-]+\.[a-z]+[^\s"\'`<)]*', text) if not re.match(r'https://send\.sgit\.ai(?:/|$)', a)]
    if f.endswith('.html'):
        first = re.search(r'<head>\s*<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="([^"]*)">', text)
        if not first or first[1] != POLICY: bad.append(f'{f}: the policy is not the one of tools/check.py, or not at the top')
        if re.search(r'<style|\sstyle=|\son[a-z]+=|<script(?![^>]*\ssrc="/ask\.mjs"></script>)|<iframe|<form|<img', text): bad.append(f'{f}: something that belongs in no page here')
    if f.endswith('.mjs'): bad += [f'{f}: {why}' for rule, why in NEVER.items() if re.search(rule, text)]
if not re.fullmatch(r'v\d+\.\d+\.\d+', json.loads((SITE / 'version.json').read_text())['version']): bad.append('version.json: no version')
for b in bad: print(f'::error::{b}')
print('gate: ' + ('FAILED' if bad else 'PASSED')); sys.exit(bool(bad))
