#!/bin/bash
# Syntax of every module (as modules, which plain `node --check` does not do) and the cache tags.
cd "$(dirname "$0")/../.."; for f in *.js gfx/*.js; do node --input-type=module --check < "$f" 2>&1 | grep -A3 SyntaxError | sed "s|^|$f: |"; done
grep -ho "\./[a-z0-9/]*\.js?v=[0-9]*" *.js gfx/*.js | sort -u | sed 's/?v=/ /' | awk '{a[$1]=a[$1]" "$2} END{for(k in a) if (split(a[k],b," ")>1) print "MISMATCH",k,a[k]}'
