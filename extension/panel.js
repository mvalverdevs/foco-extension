// El panel de Foco: «Hoy» (lo que llevas) y «Páginas» (límites, páginas
// nuevas, vídeos de LinkedIn y desbloqueos). Lo usan el popup y las opciones.
(() => {
  const $ = (sel) => document.querySelector(sel);
  const crear = (etiqueta, props = {}, hijos = []) => {
    const el = Object.assign(document.createElement(etiqueta), props);
    el.append(...hijos);
    return el;
  };

  let ajustes;
  let vistas = {};

  const logo = (sitio) => {
    const img = crear('img', { className: 'logo', src: focoLogo(sitio, vistas), alt: '' });
    img.width = 16;
    img.height = 16;
    return img;
  };

  async function guardar() {
    await focoGuardarAjustes(ajustes);
  }

  // Por id y no por el objeto: los ajustes se recargan cada vez que cambian.
  function cambiar(id, fn) {
    const sitio = ajustes.sitios.find((s) => s.id === id);
    if (!sitio) return;
    fn(sitio);
    guardar();
  }

  async function pintarHoy() {
    const uso = await focoLeerUso();
    const lista = $('#hoy-lista');
    lista.replaceChildren();
    for (const sitio of ajustes.sitios) {
      const usados = uso.segundos[sitio.id] || 0;
      const limite = focoLimite(sitio, uso);
      const parte = Math.min(100, (usados / limite) * 100);
      const relleno = crear('div', { className: parte >= 100 ? 'lleno' : '' });
      relleno.style.width = parte + '%';
      lista.append(crear('div', { className: 'fila' + (sitio.activo ? '' : ' apagado') }, [
        crear('div', { className: 'arriba' }, [
          crear('span', { className: 'nombre' }, [logo(sitio), sitio.nombre]),
          crear('span', { className: 'cifra', textContent: `${focoFormato(usados)} / ${Math.round(limite / 60)} min` }),
        ]),
        crear('div', { className: 'barra' }, [relleno]),
      ]));
    }
    $('#hoy-desbloqueos').textContent = `Desbloqueos usados hoy: ${uso.desbloqueos} de ${ajustes.desbloqueosAlDia}`;
  }

  // Pide el permiso del navegador para una página nueva. Tiene que salir
  // directamente del clic, sin esperar antes a nada.
  function pedirPermiso(sitio) {
    return chrome.permissions.request({ origins: sitio.dominios.flatMap(focoPatrones) });
  }

  // Puede llamarse dos veces a la vez (al guardar y al volver del permiso):
  // solo la última dibuja, y lo hace de una vez al final.
  let ultimoPintado = 0;

  async function pintarPaginas() {
    const turno = ++ultimoPintado;
    const filas = [];
    for (const sitio of ajustes.sitios) {
      const nombre = crear('span', { className: 'dominio', title: sitio.dominios.join(', ') }, [
        crear('span', { className: 'nombre' }, [logo(sitio), sitio.dominios[0]]),
      ]);
      if (!sitio.fija && !(await chrome.permissions.contains({ origins: sitio.dominios.flatMap(focoPatrones) }))) {
        const dar = crear('button', { className: 'enlace', textContent: 'Falta el permiso: darlo' });
        dar.addEventListener('click', () => pedirPermiso(sitio).then(pintarPaginas));
        nombre.append(crear('span', { className: 'aviso' }, [dar]));
      }

      const activo = crear('input', { type: 'checkbox', checked: sitio.activo, title: 'Vigilar esta página' });
      activo.setAttribute('aria-label', `Vigilar ${sitio.nombre}`);
      activo.addEventListener('change', () => cambiar(sitio.id, (s) => { s.activo = activo.checked; }));

      const minutos = crear('input', { type: 'number', min: 1, max: 600, value: sitio.minutos });
      minutos.setAttribute('aria-label', `Minutos al día en ${sitio.nombre}`);
      minutos.addEventListener('change', () => {
        const valor = Math.min(600, Math.max(1, parseInt(minutos.value, 10) || 15));
        minutos.value = valor;
        cambiar(sitio.id, (s) => { s.minutos = valor; });
      });

      const fila = crear('div', { className: 'pagina' }, [activo, nombre, minutos, crear('span', { className: 'nota', textContent: 'min' })]);
      if (!sitio.fija) {
        const quitar = crear('button', { className: 'quitar', textContent: '×' });
        quitar.setAttribute('aria-label', `Quitar ${sitio.nombre}`);
        quitar.addEventListener('click', async () => {
          ajustes.sitios = ajustes.sitios.filter((s) => s.id !== sitio.id);
          await guardar();
          chrome.permissions.remove({ origins: sitio.dominios.flatMap(focoPatrones) });
          pintarPaginas();
        });
        fila.append(quitar);
      } else {
        fila.append(crear('span', { className: 'quitar' }));
      }
      filas.push(fila);
    }
    if (turno !== ultimoPintado) return;
    $('#paginas-lista').replaceChildren(...filas);
    $('#videos-linkedin').checked = ajustes.bloquearVideosLinkedin;
    $('#videos-instagram').checked = ajustes.bloquearVideosInstagram;
    $('#desbloqueos').value = ajustes.desbloqueosAlDia;
  }

  function anadir() {
    const error = $('#error');
    error.textContent = '';
    const dominio = focoLimpiarDominio($('#nueva').value);
    if (!dominio) { error.textContent = 'Escribe una web, por ejemplo youtube.com'; return; }
    if (focoSitioDe(dominio, ajustes)) { error.textContent = 'Esa página ya está en la lista.'; return; }
    const base = dominio.split('.').slice(-2, -1)[0] || dominio;
    const sitio = {
      id: dominio,
      nombre: base.charAt(0).toUpperCase() + base.slice(1),
      dominios: [dominio],
      minutos: Math.min(600, Math.max(1, parseInt($('#nueva-minutos').value, 10) || 15)),
      activo: true,
      fija: false,
    };
    // Primero el permiso (sigue dentro del clic) y a la vez se guarda: si el
    // popup se cierra con la ventana del permiso, la página ya está apuntada.
    const permiso = pedirPermiso(sitio);
    ajustes.sitios.push(sitio);
    $('#nueva').value = '';
    guardar().then(pintarPaginas);
    permiso.then(pintarPaginas, pintarPaginas);
  }

  function verPestana(cual) {
    for (const p of ['hoy', 'paginas']) {
      $(`#tab-${p}`).setAttribute('aria-selected', String(p === cual));
      $(`#${p}`).hidden = p !== cual;
    }
    if (cual === 'hoy') pintarHoy(); else pintarPaginas();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    ajustes = await focoLeerAjustes();
    ({ vistas = {} } = await chrome.storage.local.get('vistas'));
    $('#tab-hoy').addEventListener('click', () => verPestana('hoy'));
    $('#tab-paginas').addEventListener('click', () => verPestana('paginas'));
    $('#anadir').addEventListener('click', anadir);
    $('#nueva').addEventListener('keydown', (e) => { if (e.key === 'Enter') anadir(); });
    $('#videos-linkedin').addEventListener('change', () => { ajustes.bloquearVideosLinkedin = $('#videos-linkedin').checked; guardar(); });
    $('#videos-instagram').addEventListener('change', () => { ajustes.bloquearVideosInstagram = $('#videos-instagram').checked; guardar(); });
    $('#desbloqueos').addEventListener('change', () => {
      ajustes.desbloqueosAlDia = Math.min(10, Math.max(0, parseInt($('#desbloqueos').value, 10) || 0));
      $('#desbloqueos').value = ajustes.desbloqueosAlDia;
      guardar();
    });
    chrome.storage.onChanged.addListener(async (cambios) => {
      if (cambios.ajustes) ajustes = await focoLeerAjustes();
      if (!$('#hoy').hidden) pintarHoy();
    });
    verPestana(document.body.dataset.inicio || 'hoy');

    // Solo el popup: avisa a la pestaña de delante de que sigues mirándola.
    if (document.body.dataset.inicio !== 'paginas') {
      const avisar = async () => {
        const [pestana] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (pestana?.id) chrome.tabs.sendMessage(pestana.id, { tipo: 'panel-abierto' }).catch(() => {});
      };
      avisar();
      setInterval(avisar, 1000);
    }
  });
})();
