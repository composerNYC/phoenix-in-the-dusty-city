#!/bin/bash
# Builds Phoenix.app and installs it in ~/Applications.
# The app loads the game live from this repo folder, so you only rebuild
# when desktop/main.js or the icon changes, not when the game changes.
set -euo pipefail
cd "$(dirname "$0")"
GAME_DIR="$(cd .. && pwd)"
[ -d node_modules ] || npm install --no-audit --no-fund

# Icon: icon.png (1024px) -> icon.icns
ICONSET="$(mktemp -d)/Phoenix.iconset"; mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s icon.png --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) icon.png --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o icon.icns

echo "$GAME_DIR" > game-dir.txt
rm -rf dist
npx @electron/packager . Phoenix --platform=darwin --out=dist --icon=icon.icns \
  --app-bundle-id=org.composernyc.phoenix --extra-resource=game-dir.txt \
  --ignore='^/dist' --ignore='^/icon\.(html|icns)' --ignore='^/build\.sh' --overwrite >/dev/null

mkdir -p "$HOME/Applications"
rm -rf "$HOME/Applications/Phoenix.app"
cp -R "dist/Phoenix-darwin-$(uname -m | sed 's/x86_64/x64/')/Phoenix.app" "$HOME/Applications/"
echo "Installed: $HOME/Applications/Phoenix.app (game folder: $GAME_DIR)"
