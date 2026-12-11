#!/bin/bash
# Double-click to start Debate Desk (Mac)
cd "$(dirname "$0")" || exit 1
if ! ls . >/dev/null 2>&1; then
  echo ""
  echo "macOS isn't letting Terminal open this folder: $(pwd)"
  echo "Fix: move the debate-desk folder into your home folder (in Finder press Shift+Cmd+H),"
  echo "then double-click start.command again."
  echo ""
  read -p "Press Enter to close."
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Debate Desk needs Node.js. Install it from https://nodejs.org (LTS), then double-click this again."
  read -p "Press Enter to close."
  exit 1
fi
node server.js --open
