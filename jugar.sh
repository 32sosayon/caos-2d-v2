#!/usr/bin/env sh
set -eu
cd -- "$(dirname -- "$0")"
command -v python3 >/dev/null 2>&1 || { echo 'Instala Python 3 para iniciar el juego.' >&2; exit 127; }
test -f www/game.js || { echo 'No está www/game.js; genera el archivo con npm ci && npm run build.' >&2; exit 1; }
exec python3 -m http.server --bind 127.0.0.1 --directory www "${PORT:-8080}"
