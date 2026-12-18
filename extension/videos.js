// Bloquea los vídeos de LinkedIn e Instagram: el hueco se queda con la
// portada (o el primer fotograma) muy desenfocada y un candado con «Vídeo
// bloqueado», y el vídeo ni se reproduce ni suena. Sin imagen, fondo grafito.
(async () => {
  const ajustes = await focoLeerAjustes();
  const sitio = focoSitioDe(location.hostname, ajustes);
  const activo = { linkedin: ajustes.bloquearVideosLinkedin, instagram: ajustes.bloquearVideosInstagram };
  if (!sitio || !activo[sitio.id]) return;

  const estilo = document.createElement('style');
  estilo.textContent = `
    video { visibility: hidden !important; }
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
      position: absolute; inset: -40px; width: calc(100% + 80px); height: calc(100% + 80px);
      background: center / cover no-repeat; object-fit: cover; filter: blur(24px) saturate(1.1);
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

  function portadaDe(video, hueco) {
    const directa = video.poster || video.getAttribute('data-poster');
    if (directa) return comoFondo(directa);

    const cajas = [video.parentElement, hueco];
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

  // Corta el vídeo: sin fuente no se descarga ni suena.
  function cortar(video) {
    delete video.dataset.focoEsperando;
    if (video.getAttribute('src') || video.querySelector('source')) {
      video.removeAttribute('src');
      video.querySelectorAll('source').forEach((s) => s.remove());
      video.load();
    }
  }

  // Sin portada (Instagram no la pone), el fondo es el primer fotograma: se
  // pinta en un canvas, que se ve aunque el vídeo sea de otro dominio.
  function pintarFotograma(video, aviso) {
    if (!video.videoWidth) return false;
    const lienzo = document.createElement('canvas');
    lienzo.className = 'foco-portada';
    lienzo.width = Math.min(video.videoWidth, 320);
    lienzo.height = Math.round(lienzo.width * video.videoHeight / video.videoWidth);
    try {
      lienzo.getContext('2d').drawImage(video, 0, 0, lienzo.width, lienzo.height);
    } catch {
      return false;
    }
    aviso.querySelector('.foco-portada').replaceWith(lienzo);
    return true;
  }

  // La caja que ocupa el sitio del vídeo en pantalla, con lo que la red pinta
  // encima (miniatura, botones). En LinkedIn se conoce por su nombre; en
  // Instagram no, y el vídeo puede colgar de una caja sin altura: se sube
  // mientras las cajas midan lo mismo que el vídeo.
  function huecoDe(video) {
    const conocido = video.closest('.update-components-linkedin-video, .feed-shared-linkedin-video')
      || video.closest('.video-js, [data-vjs-player]');
    if (conocido) return conocido;
    const r = video.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const igual = (a, b, margen) => Math.abs(a - b) <= margen;
    let hueco = video.parentElement;
    for (let e = video.parentElement, i = 0; e && e !== document.body && i < 8; e = e.parentElement, i++) {
      const q = e.getBoundingClientRect();
      if (igual(q.left, r.left, 8) && igual(q.top, r.top, 8) && igual(q.width, r.width, 16) && igual(q.height, r.height, 16)) {
        hueco = e;
      } else if (q.width > r.width + 16 || q.height > r.height + 16) {
        break;
      }
    }
    return hueco;
  }

  function apagar(video) {
    video.pause();
    video.muted = true;
    video.autoplay = false;

    // El aviso tapa la caja entera del vídeo, con el reproductor y sus botones dentro.
    // Si el vídeo aún no tiene tamaño, se vuelve a mirar en el siguiente repaso.
    const hueco = huecoDe(video);
    if (!hueco) return;
    video.dataset.focoHecho = '1';
    let aviso = hueco.querySelector(':scope > .foco-bloqueado');
    if (!aviso) {
      hueco.classList.add('foco-hueco');
      if (getComputedStyle(hueco).position === 'static') hueco.style.position = 'relative';
      aviso = document.createElement('div');
      aviso.className = 'foco-bloqueado';
      aviso.innerHTML = `<div class="foco-portada"></div><div class="foco-velo"></div>
        <div class="foco-centro"><div class="foco-sello">${CANDADO}<span>Vídeo bloqueado</span></div></div>`;
      // Que un clic en el aviso no abra ni active el vídeo.
      aviso.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, true);
      hueco.appendChild(aviso);
    }

    // La portada a veces llega después que el vídeo: se busca hasta encontrarla.
    const capa = aviso.querySelector('.foco-portada');
    const tieneImagen = capa.tagName === 'CANVAS' || !!capa.style.backgroundImage;
    if (!tieneImagen) {
      const portada = portadaDe(video, hueco);
      if (portada) capa.style.backgroundImage = portada;
      else if (!pintarFotograma(video, aviso) && video.getAttribute('src')) {
        // Se espera a tener imagen: el fotograma 0 suele llegar en negro, así
        // que se salta un segundo y se pinta ese. Como mucho, cuatro segundos.
        if (video.dataset.focoEsperando) return;
        video.dataset.focoEsperando = '1';
        const pintar = () => { pintarFotograma(video, aviso); cortar(video); };
        video.addEventListener('loadeddata', () => {
          video.addEventListener('seeked', pintar, { once: true });
          video.currentTime = Math.min(1, (video.duration || 2) / 2);
        }, { once: true });
        if (video.readyState >= 2) video.dispatchEvent(new Event('loadeddata'));
        setTimeout(() => { if (video.dataset.focoEsperando) cortar(video); }, 4000);
        return;
      }
    }
    if (!video.dataset.focoEsperando) cortar(video);
  }

  // Lo fijo en pantalla (la barra de arriba de LinkedIn, el chat) pasa por
  // encima del vídeo al hacer scroll: eso nunca se toca.
  function esFijo(el) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const pos = getComputedStyle(e).position;
      if (pos === 'fixed' || pos === 'sticky') return true;
    }
    return false;
  }

  // Lo que LinkedIn pinta encima del aviso desde fuera de la caja (el botón de
  // play, por ejemplo): se mira qué hay en varios puntos del aviso y se esconde
  // lo que quede por encima y dentro de su recuadro.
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
  // Las redes pintan cosas un poco después y sin avisar (el play de LinkedIn,
  // el tamaño de los vídeos del feed de Instagram): se repasa también así.
  setInterval(() => {
    document.querySelectorAll('video:not([data-foco-hecho])').forEach(apagar);
    revisarEncima();
  }, 500);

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
