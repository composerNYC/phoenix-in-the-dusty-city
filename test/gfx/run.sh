#!/bin/bash
# Runs the offscreen harness against THIS worktree. One Electron at a time on this Mac (a shared lock), so timings stay honest.
# usage: [BATCH=nightA ONLY=man GFX=high OUT=shots-x EVAL_FILE=owners.js QUERY='?gfxdebug'] test/gfx/run.sh
# Serves the worktree on a free port, stops its own server afterwards. Never opens a window.
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
MAIN="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
# the system holds this lock for as long as descriptor 9 is open here, so a run that dies can never leave it behind
exec 9>/tmp/phoenix-gfx-electron.flock
perl -MFcntl=:flock -e 'open(F,">&=9") or die; if(!flock(F,LOCK_EX|LOCK_NB)){print STDERR "waiting for another test run\n"; flock(F,LOCK_EX) or die}' || exit 1
PORT="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')"; export PORT
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 9>&- & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
"$MAIN/desktop/node_modules/.bin/electron" --mute-audio "test/gfx${RUNNER:+/$RUNNER}" 2>&1 9>&- | grep --line-buffered -vE '^[^E].*ERROR:|Security Warning|^$|Policy set|this app|For more info|electronjs|This warning|once the app'
