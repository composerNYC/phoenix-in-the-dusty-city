#!/bin/bash
# Builds "Phoenix Preview.app": plays the game from THIS folder (the graphics branch), on its own port,
# with its own saves. It never touches the normal Phoenix.app. Do not run desktop/build.sh from here.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MAIN="$(dirname "$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)")"
T="$(mktemp -d)"; cp "$ROOT/desktop/main.js" "$ROOT/desktop/package.json" "$MAIN/desktop/icon.icns" "$T/"
sed -i '' 's/const PORT = 8778/const PORT = 8779/; s/Phoenix in the Dusty City'"'"',/Phoenix PREVIEW (new graphics)'"'"',/' "$T/main.js"
grep -q 'PORT = 8779' "$T/main.js"
sed -i '' 's/"productName": "Phoenix"/"productName": "Phoenix Preview"/; s/phoenix-desktop/phoenix-preview/' "$T/package.json"
echo "$ROOT" > "$T/game-dir.txt"
VER="$(node -p "require('$MAIN/desktop/node_modules/electron/package.json').version")"
"$MAIN/desktop/node_modules/.bin/electron-packager" "$T" "Phoenix Preview" --platform=darwin --out="$T/dist" --icon="$T/icon.icns" \
  --electron-version="$VER" --app-bundle-id=org.composernyc.phoenix-preview --extra-resource="$T/game-dir.txt" --no-prune --overwrite >/dev/null
rm -rf "$HOME/Applications/Phoenix Preview.app"
cp -R "$T"/dist/*/"Phoenix Preview.app" "$HOME/Applications/"
rm -rf "$T"; echo "Installed: ~/Applications/Phoenix Preview.app (game folder: $ROOT)"
