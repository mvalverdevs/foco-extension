// Bloquea los vídeos de LinkedIn: el hueco se queda con la portada muy
// desenfocada y un candado con «Vídeo bloqueado», y el vídeo ni se reproduce
// ni suena. Sin portada, fondo grafito.
(async () => {
  const ajustes = await focoLeerAjustes();
  if (!ajustes.bloquearVideosLinkedin) return;

  const estilo = document.createElement('style');
  estilo.textContent = `
    video { visibility: hidden !important; }
    .foco-hueco { position: relative !important; min-height: 120px; }
    /* Los botones del reproductor (play, barra, carga) no deben asomar. */
    .foco-hueco button, .foco-hueco .vjs-big-play-button, .foco-hueco .vjs-control-bar,
    .foco-hueco .vjs-loading-spinner, .foco-hueco [class*="play-button"],
    .foco-hueco [class*="play-icon"], .foco-hueco [class*="controls"] {
      visibility: hidden !important; pointer-events: none !important;
    }
    .foco-hueco > :not(.foco-bloqueado) { visibility: hidden !important; }
    .foco-bloqueado {
      position: absolute; inset: 0; z-index: 5; overflow: hidden;
      border-radius: inherit; background: #1f2328; cursor: default;
    }
    .foco-bloqueado .foco-portada {
      position: absolute; inset: -40px;
      background: center / cover no-repeat; filter: blur(24px) saturate(1.1);
    }
    .foco-bloqueado .foco-velo { position: absolute; inset: 0; background: rgba(15, 17, 20, .45); }
    .foco-bloqueado .foco-centro {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    }
    .foco-bloqueado .foco-sello {
      display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 999px;
      background: rgba(255, 255, 255, .14); border: 1px solid rgba(255, 255, 255, .28);
      -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
      color: #fff; font: 600 14px/1 system-ui, -apple-system, sans-serif; letter-spacing: .01em;
    }
  `;
  (document.head || document.documentElement).appendChild(estilo);

  const CANDADO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>';

  // La portada del vídeo. LinkedIn no siempre la pone en el propio <video>:
  // su reproductor la suele pintar como imagen o fondo junto a él. Se busca
  // dentro del reproductor y de la caja del vídeo, nunca más arriba (ahí ya
  // estarían la foto del autor y otras imágenes de la publicación).
  const CAJAS = '.video-js, [data-vjs-player], .update-components-linkedin-video, '
    + '.feed-shared-linkedin-video, [class*="linkedin-video"], [class*="video-player"]';
  const comoFondo = (url) => `url("${url.replace(/"/g, '%22')}")`;

  function portadaDe(video) {
    const directa = video.poster || video.getAttribute('data-poster');
    if (directa) return comoFondo(directa);

    const cajas = [video.parentElement];
    for (let caja = video.parentElement?.closest(CAJAS); caja; caja = caja.parentElement?.closest(CAJAS)) {
      cajas.push(caja);
    }
    for (const caja of cajas.filter(Boolean)) {
      let mejor = null;
      let area = 0;
      for (const img of caja.querySelectorAll('img')) {
        if (img.closest('.foco-bloqueado')) continue;
        const src = img.currentSrc || img.src;
        if (!src || src.startsWith('data:')) continue;
        const ancho = img.naturalWidth || img.getBoundingClientRect().width;
        const alto = img.naturalHeight || img.getBoundingClientRect().height;
        if (ancho < 120 && alto < 120) continue;
        if (ancho * alto >= area) { mejor = src; area = ancho * alto; }
      }
      if (mejor) return comoFondo(mejor);
      for (const el of caja.querySelectorAll('*')) {
        if (el.closest('.foco-bloqueado')) continue;
        const fondo = getComputedStyle(el).backgroundImage;
        if (fondo && fondo.startsWith('url(') && !fondo.includes('data:')) return fondo;
      }
    }
    return '';
  }

  function apagar(video) {
    video.pause();
    video.muted = true;
    video.autoplay = false;
    if (video.getAttribute('src') || video.querySelector('source')) {
      video.removeAttribute('src');
      video.querySelectorAll('source').forEach((s) => s.remove());
      video.load();
    }
    // El aviso tapa la caja entera del vídeo, con el reproductor y sus botones dentro.
    const hueco = video.closest('.update-components-linkedin-video, .feed-shared-linkedin-video')
      || video.closest('.video-js, [data-vjs-player]')
      || video.parentElement;
    if (!hueco) return;
    let aviso = hueco.querySelector(':scope > .foco-bloqueado');
    if (!aviso) {
      hueco.classList.add('foco-hueco');
      aviso = document.createElement('div');
      aviso.className = 'foco-bloqueado';
      aviso.innerHTML = `<div class="foco-portada"></div><div class="foco-velo"></div>
        <div class="foco-centro"><div class="foco-sello">${CANDADO}<span>Vídeo bloqueado</span></div></div>`;
      // Que un clic en el aviso no abra el vídeo.
      aviso.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, true);
      hueco.appendChild(aviso);
    }
    // La portada a veces llega después que el vídeo: se busca hasta encontrarla.
    const capa = aviso.querySelector('.foco-portada');
    if (!capa.style.backgroundImage) {
      const portada = portadaDe(video);
      if (portada) capa.style.backgroundImage = portada;
    }
  }

  // Lo que LinkedIn pinta encima del aviso desde fuera de la caja (el botón de
  // play, por ejemplo): se mira qué hay en varios puntos del aviso y se esconde
  // lo que quede por encima y dentro de su recuadro. Lo más grande (la barra
  // superior de LinkedIn al hacer scroll) no cabe dentro y no se toca.
  // Lo fijo en pantalla (la barra de arriba de LinkedIn, el chat) pasa por
  // encima del vídeo al hacer scroll: eso nunca se toca.
  function esFijo(el) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const pos = getComputedStyle(e).position;
      if (pos === 'fixed' || pos === 'sticky') return true;
    }
    return false;
  }

  function quitarLoQueTapa(aviso) {
    const r = aviso.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) return;
    const margen = 4;
    // Solo se esconde lo que es de la misma publicación: lo que cuelga, como
    // mucho, cuatro niveles por encima de la caja del vídeo.
    let publicacion = aviso.parentElement;
    for (let i = 0; i < 4 && publicacion?.parentElement && publicacion.parentElement !== document.body; i++) {
      publicacion = publicacion.parentElement;
    }
    for (const [fx, fy] of [[.5, .5], [.5, .3], [.5, .7], [.3, .5], [.7, .5], [.1, .9], [.9, .9]]) {
      for (const el of document.elementsFromPoint(r.left + r.width * fx, r.top + r.height * fy)) {
        if (el === aviso || aviso.contains(el)) break;
        if (el.contains(aviso) || !publicacion.contains(el) || esFijo(el)) continue;
        const e = el.getBoundingClientRect();
        const dentro = e.left >= r.left - margen && e.right <= r.right + margen
          && e.top >= r.top - margen && e.bottom <= r.bottom + margen;
        if (dentro) el.style.setProperty('visibility', 'hidden', 'important');
      }
    }
  }

  let pendiente = false;
  function revisarEncima() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      document.querySelectorAll('.foco-bloqueado').forEach(quitarLoQueTapa);
    });
  }
  addEventListener('scroll', revisarEncima, { passive: true, capture: true });
  addEventListener('resize', revisarEncima);
  // LinkedIn pinta el play un poco después y sin avisar: se repasa también así.
  setInterval(revisarEncima, 500);

  // Por si LinkedIn intenta reproducir uno que se nos haya escapado.
  document.addEventListener('play', (e) => {
    if (e.target instanceof HTMLVideoElement) apagar(e.target);
  }, true);

  const repasar = () => { document.querySelectorAll('video').forEach(apagar); revisarEncima(); };
  new MutationObserver(repasar).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'poster'],
  });
  // Una portada que termina de cargar después del vídeo.
  document.addEventListener('load', (e) => { if (e.target instanceof HTMLImageElement) repasar(); }, true);
  repasar();
})();
