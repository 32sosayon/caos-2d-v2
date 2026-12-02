# CAOS 3D - GTA VI x Minecraft
Mundo 3D infinito (three.js + planificador Rust/WASM), 6 temas, coches, tiempo bala, misiones, tienda, mods y NPC con IA.
APK: Releases o `apk/caos-2d-v2.apk`. Versión clásica 2D: `www/classic.html`.

## Novedades de la versión 6
- **Modo Aventura** (por defecto): emboscadas, camión blindado (punto dorado en el minimapa) y jefes que aparecen solos, sucesos psicodélicos y retos.
- **Nivel y XP**: cada nivel sube tu daño un 7 % y la vida de enemigos y jefes; al subir curas y cobras dinero.
- **Enemigos nuevos**: bruto (cuerpo a cuerpo), francotirador (largo alcance), corredor (rápido) y el jefe **Gólem de hierro**; los jefes escalan con tu nivel.
- **Combos, potenciadores** (❤ vida, 🛡 chaleco, ⚡ disparo x2, 🔥 daño x2), números de daño flotantes, marcador de impacto y nuevos sonidos.
- **3 retos rotativos** (pestaña 🏆) con recompensa en dinero y XP.
- Arreglos: se veía el inventario en vez del arma, teclas atascadas al perder el foco, guardado antiguo con campos que faltaban (NaN), la IA en línea ya no viene activada por defecto, calidad gráfica menor en móvil, pausa automática al salir de la app, HUD sin reconstruir el DOM cada frame.

## Versión 7: mezcla de todos mis juegos
- **Bahía Omega:** diario de 9 capítulos (se desbloquea al subir de nivel), voz TTS para NPC y diario, portal DMT psicodélico, arena de choques, granja/economía pasiva.
- **Neon Coast:** bandas con territorios (vence sus emboscadas 3 veces y cobras renta por minuto), cajas de botín y combos.
- **Caos Voxel / Leonida:** jefe nuevo El Segador (parpadea y golpea el suelo), Gólem, Wither y Dragón escalan con tu nivel.
- **Ideas externas:** mejoras roguelike (elige 1 de 3 al subir de nivel u oleada: daño, cadencia, regeneración, imán, codicia, muerte explosiva, vampiro), modo **Oleadas** estilo survivors, granja con cultivos.

## Versión 8
- **Ciudad Aurora** (secreta, original y generada por código: auroras, torres de cristal y nieve). Huevo de pascua: toca 7 veces el contador de dinero o escribe `aurora` para desbloquearla (+$7777). No usa assets de terceros.

## Versión 9: Bajo de Mena (mapa real)
- Nuevo modo **Bajo de Mena** (`www/bajo/`): calles y edificios reales del barrio, con datos de **OpenStreetMap** (© OpenStreetMap contributors, licencia ODbL). Código y modelos propios; no usa assets de terceros.
- Pelea cuerpo a cuerpo: puñetazos en combo, patada, bloqueo, esquiva, parry (bloquear justo al llegar el golpe) y pandilleros con telegrafía.
- Coches en las calles, avioneta para volar y sabotaje de cajas eléctricas (minijuego de flechas) que apaga farolas.
- Regenerar el mapa: `python tools/build-bajo-map.py osm.json www/bajo/mapa.json` (osm.json = export de Overpass de la zona).

## Versión 10: Bajo de Mena, física y calidad
- Física a paso fijo de 60 Hz con interpolación visual. Coche con agarre lateral, freno, marcha atrás y choques con impulso. Personaje con salto (coyote time y buffer), aceleración y fricción separadas.
- Calidad BAJO / MEDIO / ALTO con benchmark inicial (90 cuadros) y escala de resolución dinámica (DRS).
- **Modo cine 24 fps**: render a 24 fps con física a 60 Hz, letterbox 2.39:1, grano animado, viñeta y cámara más suave.
- Controles táctiles: joystick flotante analógico, arrastre de cámara con aceleración, 6 botones de 64 px o más, vibración y reset al perder el foco. Opción zurdo.
- Gráficos: cielo con día, atardecer y noche; ACES; sombras en ALTO; bloom en ALTO; fachadas procedurales con ventanas iluminadas de noche.
- Autopruebas físicas (caída, frenada, círculo, choque): `?selftest` en la URL.
- Créditos y licencias en `CREDITS.md`.

## Versión 11: caos, interiores y mundos
- **Jefes invocables** (botón 💥 CAOS): Wither (3 cabezas que lanzan cráneos explosivos) y Dragón (bolas de fuego que dejan fuego en el suelo). Lluvia de meteoros.
- **Explosiones**: daño por radio, escombros, civiles y pandilleros que huyen, coches que arden, farolas que se apagan. Los edificios no se destruyen (son una malla fusionada): **sin hacer**.
- **Interiores**: tiendas (cajas registradoras) y casas (caja fuerte). Entra con E en la puerta verde/amarilla, roba con E junto a la caja (2 s, la gente huye), sal por la puerta verde.
- **Civiles**: 16 vecinos que caminan, miran, huyen de ti o de explosiones, y se pueden golpear o robar (E).
- **Portales**: 3 portales llevan a otro punto del mapa y cambian el ambiente (Barrio real, Neón, Atardecer).
- Controles: 4 botones a pie (PUÑO, ACCIÓN, BLOQUEO, ESQUIVA).
- No incluido: fusión con fogleman/craft (no encajó en el motor web sin reescribirlo; no se copió código).

## Compilar
- Web: `npm run build` (esbuild -> `www/game.js`) y servir `www/`.
- APK: `.\build-apk.ps1` (JDK 17, Android SDK y keystore propia; la keystore NO está en el repo).

## Jugar en Linux sin compilar

Los paquetes web ya están en esta rama. Usa Python 3 y abre la dirección que imprime el comando (no abras `index.html` directamente con `file://`).

| Modo | Inicio |
| --- | --- |
| CAOS 3D | `sh jugar.sh` (requiere WebGL) |
| Clásico 2D | `sh jugar.sh classic` |
| Bajo de Mena | `sh jugar.sh bajo` (requiere WebGL) |

Si 8080 está ocupado, usa por ejemplo `PORT=8090 sh jugar.sh bajo`. Detén el servidor con Ctrl+C. No necesitas el APK, Android Studio ni Node.js para jugar con los paquetes incluidos. Solo para reconstruirlos: `npm ci && npm run build && npm run build:bajo`.
