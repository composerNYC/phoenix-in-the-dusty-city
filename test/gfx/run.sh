#!/bin/bash
# Runs the offscreen harness against THIS worktree. One Electron at a time on this Mac (a shared lock), so timings stay honest.
# usage: [BATCH=nightA ONLY=man GFX=high OUT=shots-x EVAL_FILE=owners.js QUERY='?gfxdebug'] test/gfx/run.sh
# Serves the worktree on a free port, stops its own server afterwards. Never opens a window.
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
MAIN="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
LOCK=/tmp/phoenix-gfx-electron.lock; W=0
while ! mkdir "$LOCK" 2>/dev/null; do
  P=$(cat "$LOCK/pid" 2>/dev/null || echo 0)
  if [ "$P" != 0 ] && ! kill -0 "$P" 2>/dev/null; then rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null; continue; fi
  sleep 2; W=$((W+2)); [ $((W%60)) = 0 ] && echo "waiting for another test run ($W s)" >&2
done
echo $$ > "$LOCK/pid"
PORT="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')"; export PORT
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null' EXIT
sleep 1
"$MAIN/desktop/node_modules/.bin/electron" "test/gfx${RUNNER:+/$RUNNER}" 2>&1 | grep --line-buffered -vE '^[^E].*ERROR:|Security Warning|^$|Policy set|this app|For more info|electronjs|This warning|once the app'
