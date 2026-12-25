#!/bin/zsh
# Double-click to play.
cd "$(dirname "$0")" && [ -d node_modules ] || npm install --ignore-scripts
node server.mjs --open
