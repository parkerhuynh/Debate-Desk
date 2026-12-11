#!/bin/bash
# Double-click to update Debate Desk to the newest version (Mac).
# Your tasks, map, tracked time and Google connection are kept.
REPO="parkerhuynh/debate-desk"
cd "$(dirname "$0")" || exit 1
if ! ls . >/dev/null 2>&1; then
  echo "macOS isn't letting Terminal open this folder. Move debate-desk into your home folder (Finder: Shift+Cmd+H) and try again."
  read -p "Press Enter to close."; exit 1
fi
TMP="$(mktemp -d)"
echo "Downloading the newest Debate Desk..."
if ! curl -fsSL "https://codeload.github.com/$REPO/zip/refs/heads/main" -o "$TMP/dd.zip"; then
  echo "Download failed. Check your internet connection and try again."
  read -p "Press Enter to close."; exit 1
fi
unzip -q "$TMP/dd.zip" -d "$TMP" || { echo "Could not unzip the download."; read -p "Press Enter to close."; exit 1; }
SRC="$(find "$TMP" -mindepth 1 -maxdepth 1 -type d | head -1)"
# Stop the app if it's running, so the new version loads
PIDS="$(lsof -ti tcp:4317 -sTCP:LISTEN 2>/dev/null)"; [ -n "$PIDS" ] && kill $PIDS 2>/dev/null && sleep 1
# Copy the new code over. The download never contains your data folder or
# google-credentials.json, so those are left exactly as they are.
cp -R "$SRC"/. ./
chmod +x start.command update.command 2>/dev/null
rm -rf "$TMP"
echo "Updated to version $(grep -m1 '"version"' package.json | sed 's/[^0-9.]//g'). Starting Debate Desk..."
exec node server.js --open
