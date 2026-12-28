#!/usr/bin/env python3
# Applies docs/graphics/wiring/effects.json (exact find/replace, each text once per file). Run from the repository root.
# usage: python3 docs/graphics/wiring/apply-effects.py [--check]     A text that is not found exactly once is reported and skipped.
import json, sys
W = json.load(open('docs/graphics/wiring/effects.json')); T = {}; bad = 0
for i, w in enumerate(W):
    f = w['file']; s = T.setdefault(f, open(f, encoding='utf8').read()); n = s.count(w['find'])
    if n != 1:
        bad += 1; print(f"SKIPPED #{i + 1} {f}: found {n} times" + (' (already applied?)' if w['replace'] and w['replace'] in s else '') + f": {w['find'][:90]!r}"); continue
    T[f] = s.replace(w['find'], w['replace'])
if '--check' not in sys.argv:
    for f, s in T.items(): open(f, 'w', encoding='utf8').write(s)
print(len(W) - bad, 'of', len(W), 'fit')
