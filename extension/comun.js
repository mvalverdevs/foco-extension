// Lo que comparten las páginas, el panel, las opciones y el proceso de fondo:
// las páginas vigiladas, los ajustes y el uso de hoy.
var FOCO_POR_DEFECTO = {
  sitios: [
    { id: 'instagram', nombre: 'Instagram', dominios: ['instagram.com'], minutos: 15, activo: true, fija: true },
    { id: 'facebook', nombre: 'Facebook', dominios: ['facebook.com'], minutos: 15, activo: true, fija: true },
    { id: 'tiktok', nombre: 'TikTok', dominios: ['tiktok.com'], minutos: 15, activo: true, fija: true },
    { id: 'linkedin', nombre: 'LinkedIn', dominios: ['linkedin.com'], minutos: 15, activo: true, fija: true },
    { id: 'x', nombre: 'X', dominios: ['x.com', 'twitter.com'], minutos: 15, activo: true, fija: true },
  ],
  bloquearVideosLinkedin: true,
  desbloqueosAlDia: 2,
  minutosDesbloqueo: 5,
};

async function focoLeerAjustes() {
  const { ajustes } = await chrome.storage.sync.get('ajustes');
  const base = structuredClone(FOCO_POR_DEFECTO);
  if (!ajustes) return base;
  // Ajustes de la 1.0 (límites y activos por red, sin lista de páginas).
  if (!Array.isArray(ajustes.sitios)) {
    for (const s of base.sitios) {
      if (ajustes.limites?.[s.id]) s.minutos = ajustes.limites[s.id];
      if (ajustes.activos && s.id in ajustes.activos) s.activo = ajustes.activos[s.id];
    }
    base.bloquearVideosLinkedin = ajustes.bloquearVideosLinkedin ?? base.bloquearVideosLinkedin;
    return base;
  }
  return { ...base, ...ajustes };
}

function focoGuardarAjustes(ajustes) {
  return chrome.storage.sync.set({ ajustes });
}

function focoSitioDe(host, ajustes) {
  return ajustes.sitios.find((s) => s.dominios.some((d) => host === d || host.endsWith('.' + d))) || null;
}

// El día va en hora local: el contador vuelve a cero a medianoche.
function focoHoy() {
  const f = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

async function focoLeerUso() {
  const { uso } = await chrome.storage.local.get('uso');
  if (!uso || uso.dia !== focoHoy()) return { dia: focoHoy(), segundos: {}, extra: {}, desbloqueos: 0 };
  return { segundos: {}, extra: {}, desbloqueos: 0, ...uso };
}

// Segundos permitidos hoy: el límite más los desbloqueos concedidos.
function focoLimite(sitio, uso) {
  return sitio.minutos * 60 + (uso.extra[sitio.id] || 0);
}

// «https://www.YouTube.com/watch?v=1» → «youtube.com». Null si no parece un dominio.
function focoLimpiarDominio(texto) {
  const d = String(texto).trim().toLowerCase()
    .replace(/^[a-z]+:\/\//, '').replace(/[/?#:].*$/, '').replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) ? d : null;
}

function focoPatrones(dominio) {
  return [`*://${dominio}/*`, `*://*.${dominio}/*`];
}

function focoFormato(segundos) {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

// El logo de una página, del almacén de iconos del propio Chrome (no se pide a
// nadie de fuera). Se busca por la última dirección visitada de esa web, que
// apunta el temporizador; si no hay, por su portada. Si Chrome no la tiene,
// devuelve su icono genérico.
function focoLogo(sitio, vistas) {
  const pagina = vistas?.[sitio.id] || `https://${sitio.id === 'x' ? '' : 'www.'}${sitio.dominios[0]}/`;
  return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(pagina)}&size=32`);
}
