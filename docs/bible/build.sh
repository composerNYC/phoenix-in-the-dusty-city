#!/bin/bash
# Assemble docs/bible/dist: the page, its chapter data, the photos as plain JPEG files (ph/<id>.jpg, 900 px)
# and the game's own model builders (copied from the game folder). Publish everything in dist.
set -e
cd "$(dirname "$0")"; G=../..
rm -rf dist; mkdir -p dist/mod dist/data; T=$(mktemp -d)
cp index.html dist/
for m in artkit.js artcars.js artcars2.js gunkit.js fortvehicles.js props.js dali.js masters.js tents.js stadium.js moon.js; do cp $G/$m dist/mod/; done
mkdir -p dist/mod/gfx; cp $G/gfx/airfield.js dist/mod/gfx/   # the plane of the first jump
# and whatever those import (./gfx/look.js and friends), so no model fails to load
while :; do N=0; for q in $(cd dist/mod && grep -oE "from '\./[^'?]+\.js" *.js $(ls gfx/*.js 2>/dev/null) | sed "s/:from '\.\//|/"); do d=$(dirname "${q%%|*}"); p="${q##*|}"; [ "$d" = . ] || p="$d/$p"; if [ ! -f "dist/mod/$p" ]; then mkdir -p "dist/mod/$(dirname "$p")"; cp "$G/$p" "dist/mod/$p"; N=1; fi; done; [ $N = 1 ] || break; done
# the page asks for mod/artkit.js without a ?v= tag; a tagged import inside a module would load a second copy of it
sed -i '' -E "s/(from '\.[^']*\.js)\?v=[0-9]+'/\1'/g" dist/mod/*.js dist/mod/gfx/*.js
# the bible needs two builders moon.js keeps private
sed -i '' -e 's/^function buildSaucer(/export function buildSaucer(/' -e 's/^function buildRocket(/export function buildRocket(/' dist/mod/moon.js
mkdir -p dist/ph
for f in img/photos/*.jpg; do sips -s format jpeg -s formatOptions 72 -Z 900 "$f" --out "dist/ph/$(basename "$f")" >/dev/null 2>&1; done
python3 - <<'PY'
import json, glob, os
have = {os.path.basename(f)[:-4] for f in glob.glob('dist/ph/*.jpg')}
used = set()
for f in sorted(glob.glob('data/*.json')):
    b = json.load(open(f)); allp = []
    for s in b['sections']:
        sp = []
        for c in s['cards']:
            if not c.get('photo') or c.get('model'): continue
            ph = c['photo'] if isinstance(c['photo'], list) else [c['photo']]
            for i, q in enumerate(ph):
                pid = q.get('same') if isinstance(q, dict) and q.get('same') else (c['id'] if i == 0 else f"{c['id']}--{i+1}")
                if pid in have: sp.append(pid); used.add(pid)
        s['photos'] = sp; allp += sp
    b['photos'] = allp
    json.dump(b, open('dist/data/' + os.path.basename(f), 'w'), ensure_ascii=False)
for x in have - used: os.remove(f'dist/ph/{x}.jpg')
print('photos used', len(used), 'unused removed', len(have - used))
PY
rm -rf "$T"
echo "dist: $(find dist -type f | wc -l) files, $(du -sh dist | cut -f1)"; ls dist/ph | wc -l
# The game's own copy: the start screen's GAME BIBLE button opens bible/index.html (gamebible.js)
if [ "$1" = "--game" ]; then rm -rf "$G/bible"; cp -R dist "$G/bible"
python3 - "$G/bible" <<'PY'
import json, glob, sys
n = 0
for f in glob.glob(sys.argv[1] + '/data/*.json'):
    b = json.load(open(f))
    for s in b['sections']:
        for c in s['cards']: n += c.pop('dev', None) is not None
    json.dump(b, open(f, 'w'), ensure_ascii=False)
p = sys.argv[1] + '/index.html'; h = open(p).read(); a = h.index('${c.dev ?'); e = h.index('\n', a); open(p, 'w').write(h[:a] + h[e + 1:])
print('developer notes removed from the players\' copy:', n)
PY
echo "copied to the game: bible/ ($(du -sh $G/bible | cut -f1))"; fi
