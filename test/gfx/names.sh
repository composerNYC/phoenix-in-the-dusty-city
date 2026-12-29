#!/bin/bash
# Finds names that are used but never defined (check.sh cannot): a crash that waits for the first player who gets there.
# Needs the internet once: ESLint is put in a folder of its own under ~/Library/Caches, never in this repository. usage: test/gfx/names.sh
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; D="$HOME/Library/Caches/phoenix-names"; mkdir -p "$D"; cd "$D"
[ -d node_modules/eslint ] || { echo '{"private":true}' > package.json; npm i --silent --ignore-scripts eslint@9 globals@15; }
cat > eslint.config.mjs <<'C'
import globals from 'globals';
export default [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: globals.browser }, linterOptions: { noInlineConfig: true }, rules: { 'no-undef': 2, 'no-redeclare': 2, 'no-const-assign': 2, 'no-import-assign': 2, 'no-dupe-args': 2 } }];
C
rm -rf src; mkdir -p src/gfx; cp "$ROOT"/*.js src/; cp "$ROOT"/gfx/*.js src/gfx/
node_modules/.bin/eslint src && echo "names clean"
