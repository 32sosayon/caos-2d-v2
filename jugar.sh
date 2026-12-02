#!/usr/bin/env sh
set -eu
cd -- "$(dirname -- "$0")"
case "${1:-}" in
    ''|main) page=index.html; required='game.js';;
    classic) page=classic.html; required='';;
    bajo) page=bajo/index.html; required='bajo/bajo.js bajo/mapa.json';;
    --help|-h) echo 'Uso: sh jugar.sh [main|classic|bajo]. PORT cambia el puerto (8080).'; exit 0;;
    *) echo 'Modo desconocido. Usa --help.' >&2; exit 2;;
esac
case "${PORT:-8080}" in ''|*[!0-9]*) echo 'PORT debe ser un puerto numérico (1024 a 65535).' >&2; exit 2;; esac
port=${PORT:-8080}
if ! [ "$port" -ge 1024 ] || ! [ "$port" -le 65535 ]; then
    echo 'PORT debe estar entre 1024 y 65535.' >&2; exit 2
fi
command -v python3 >/dev/null 2>&1 || { echo 'Instala Python 3 para iniciar el juego.' >&2; exit 127; }
for file in "$page" $required; do
    if [ ! -s "www/$file" ]; then
        echo "Falta www/$file. Para reconstruir los paquetes JS: npm ci && npm run build && npm run build:bajo." >&2
        exit 1
    fi
done
printf 'Abre http://127.0.0.1:%s/%s (Ctrl+C para detener).\n' "$port" "$page"
exec python3 -m http.server --bind 127.0.0.1 --directory www "$port"
