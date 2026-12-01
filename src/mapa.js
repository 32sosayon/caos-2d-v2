import MC from './mapa_compartido.js';
// Mapa compartido con leonida-city, bahia-omega, gta6-minecraft-caos y neon-coast (www/mapa_compartido.json).
export async function cargarMapaCompartido() {
  try {
    const m = await MC.cargar('mapa_compartido.json');
    window.__mapaCompartido = { data: m, resumen: MC.resumen(m), huella: MC.huella(m) };
    console.log('[mapa_compartido][caos-2d-v2] ' + JSON.stringify(window.__mapaCompartido.resumen));
    console.log('[mapa_compartido][caos-2d-v2] HUELLA ' + window.__mapaCompartido.huella);
    return m;
  } catch (e) { console.warn('[mapa_compartido] no se pudo cargar', e); return null; }
}
