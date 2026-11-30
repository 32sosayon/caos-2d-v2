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

## Compilar
- Web: `npm run build` (esbuild -> `www/game.js`) y servir `www/`.
- APK: `.\build-apk.ps1` (JDK 17, Android SDK y keystore propia; la keystore NO está en el repo).
