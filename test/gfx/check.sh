#!/bin/bash
# Syntax of every module (as modules, which plain `node --check` does not do), the scripts and files of index.html, and the cache tags.
# Exits 1 when it finds anything.
cd "$(dirname "$0")/../.."; OUT="$({
for f in *.js gfx/*.js; do node --input-type=module --check < "$f" 2>&1 | grep -A3 SyntaxError | sed "s|^|$f: |"; done
node - <<'JS'
const fs = require('fs'), h = fs.readFileSync('index.html', 'utf8'), vm = require('vm');
for (const m of h.matchAll(/<script(?![^>]*(?:src=|importmap|module|json))[^>]*>([\s\S]*?)<\/script>/g)) try { new vm.Script(m[1]); } catch (e) { console.log('index.html line', h.slice(0, m.index).split('\n').length, e.message); }
for (const m of h.matchAll(/(?:href|src)=["']((?!https?:|data:|#|\/)[^"'?#]+)/g)) if (!/[+$<{]/.test(m[1]) && !fs.existsSync(m[1])) console.log('index.html: no such file', m[1]);
let d = 0; for (const c of fs.readFileSync('gfx/ui.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"]*"|'[^']*'/g, '')) d += c === '{' ? 1 : c === '}' ? -1 : 0; if (d) console.log('gfx/ui.css: braces do not close', d);
// one file, one ?v= number, wherever it is asked for
const tags = {}; for (const f of ['index.html', ...fs.readdirSync('.').filter(x => x.endsWith('.js')), ...fs.readdirSync('gfx').filter(x => x.endsWith('.js')).map(x => 'gfx/' + x)]) for (const m of fs.readFileSync(f, 'utf8').matchAll(/([\w./-]+\.(?:js|css|html))\?v=(\d+)/g)) { let p = m[1].replace(/^\.\//, ''); if (f.startsWith('gfx/') && /^\.\//.test(m[1])) p = 'gfx/' + p; p = require('path').normalize(p.startsWith('../') ? 'gfx/' + p : p).replace(/^\//, ''); (tags[p] = tags[p] || {})[m[2]] = f; }
for (const p in tags) if (Object.keys(tags[p]).length > 1) console.log('MISMATCH', p, JSON.stringify(tags[p]));
JS
} 2>&1)"
[ -z "$OUT" ] && exit 0
echo "$OUT"; exit 1
