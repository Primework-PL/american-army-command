#!/bin/sh
# Starts the AAO285 dedicated server with the settings from server.env (see README.md). Linux and macOS.
# Usage: ./start.sh [server.env]   (another env file = another server from the same folder)
set -e
cd "$(dirname "$0")"
ENV="${1:-server.env}"
if [ ! -f "$ENV" ]; then echo "No $ENV: copy server.env.example to server.env and fill it in (README.md)"; exit 1; fi
if ! command -v node >/dev/null 2>&1; then echo "Node.js is not installed: https://nodejs.org (22 or newer)"; exit 1; fi
# server.env: KEY=value lines, no quotes needed (spaces in the name are fine), # = comment
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in ''|'#'*) continue;; esac
  k="${line%%=*}"; v="${line#*=}"; k="$(printf '%s' "$k" | tr -d '[:space:]')"
  case "$k" in AAC_SERVER_KEY|SERVER_NAME|MAP|GAME|OPTIONS|AAC_ADMIN_PASSWORD|TICKRATE|AAC_GAME_ROOT|RELAY) eval "$k=\$v";; esac
done < "$ENV"
: "${AAC_GAME_ROOT:=./game}"; : "${MAP:=Bridge}"; : "${GAME:=AGP_Gameplay.AGP_GameTeamObjective}"; : "${SERVER_NAME:=AAO285 community server}"
: "${RELAY:=wss://play.aao285.gg/net}"; : "${TICKRATE:=64}"
if [ ! -f "$AAC_GAME_ROOT/startup.wasm" ]; then echo "Game files missing in $AAC_GAME_ROOT: run  python3 get-game-files.py  first"; exit 1; fi
export AAC_GAME_ROOT AAC_SERVER_KEY AAC_ADMIN_PASSWORD
exec node --stack-size=48000 engine/aa-server.mjs --root "$AAC_GAME_ROOT" --relay "$RELAY" --map "$MAP" --game "$GAME" \
  --name "$SERVER_NAME" --options "${OPTIONS:-}" --tickrate "$TICKRATE"
