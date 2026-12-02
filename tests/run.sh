#!/bin/bash
# Run a test script:   tests/run.sh play.js roots,spin
#   PLAYWRIGHT_BROWSERS_PATH  where Chromium is installed (default: Playwright's own cache)
#   OUT       where pictures go (default tests/out)
#   GAME_DIR  which copy of the game to test (default: this repository); GAME_URL tests a website instead
#   TIMEOUT   seconds before the run is stopped (default 300)
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --silent
exec timeout "${TIMEOUT:-300}" node "$@"
