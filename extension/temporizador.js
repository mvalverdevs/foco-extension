// Cuenta el tiempo que pasas en la página (solo con la pestaña delante y la
// ventana activa), lo enseña en una píldora y la tapa al llegar al límite.
// Desde el muro se puede pedir un desbloqueo: motivo, espera y unos minutos más.
(async () => {
  let ajustes = await focoLeerAjustes();
  let sitio = focoSitioDe(location.hostname, ajustes);
  if (!sitio) return;
  let uso = await focoLeerUso();

  // Para el logo del panel: la dirección de esta web que Chrome tiene con icono.
  const { vistas = {} } = await chrome.storage.local.get('vistas');
  const aqui = location.origin + '/';
  if (vistas[sitio.id] !== aqui) chrome.storage.local.set({ vistas: { ...vistas, [sitio.id]: aqui } });
  let ocupado = false;
  let paso = 'muro';
  let reloj = null;
  let ultimoAvisoPanel = 0;
  const ESPERA = 20;

  // Con el panel de Foco abierto la pestaña pierde el foco, pero sigues
  // delante de la red: el panel avisa cada segundo y se sigue contando.
  chrome.runtime.onMessage.addListener((mensaje) => {
    if (mensaje?.tipo === 'panel-abierto') ultimoAvisoPanel = Date.now();
  });
  const conPanel = () => Date.now() - ultimoAvisoPanel < 2500;

  const anfitrion = document.createElement('div');
  anfitrion.style.cssText = 'all: initial; position: fixed; z-index: 2147483647;';
  const raiz = anfitrion.attachShadow({ mode: 'closed' });
  raiz.innerHTML = `
    <style>
      * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
      [hidden] { display: none !important; }
      .pildora {
        position: fixed; left: 16px; bottom: 16px;
        background: #1f2328; color: #fff; border-radius: 999px;
        padding: 9px 16px; font-size: 13px; font-weight: 600; line-height: 1;
        box-shadow: 0 2px 10px rgba(0,0,0,.3); user-select: none; cursor: pointer;
        font-variant-numeric: tabular-nums;
      }
      .pildora.poco { background: #c0392b; }
      .pildora.mini .nombre { display: none; }
      .muro {
        position: fixed; inset: 0; color: #fff;
        background: rgba(16, 18, 22, .62);
        -webkit-backdrop-filter: blur(22px) saturate(1.1); backdrop-filter: blur(22px) saturate(1.1);
        display: flex; align-items: center; justify-content: center; text-align: center;
        padding: 40px; font-size: 16px; line-height: 1.5;
      }
      .caja { max-width: 520px; display: flex; flex-direction: column; gap: 14px; align-items: center; }
      .caja.izq { width: 480px; align-items: stretch; text-align: left; }
      h1 { margin: 0; font-size: 30px; line-height: 1.2; }
      p { margin: 0; color: #dde1e6; }
      h1, p, .cuenta { text-shadow: 0 1px 12px rgba(0, 0, 0, .35); }
      .flojo { font-size: 13px; color: #c3c8cf; }
      .cuenta { font-size: 72px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; }
      button { font: 600 15px system-ui, sans-serif; border-radius: 8px; padding: 12px 20px; cursor: pointer; }
      .borde { background: rgba(255, 255, 255, .12); color: #fff; border: 1px solid rgba(255, 255, 255, .3); }
      .plano { background: transparent; color: #dde1e6; border: 0; }
      .verde { background: #2f6f4f; color: #fff; border: 0; }
      .verde:disabled { background: #3d434d; cursor: default; }
      textarea {
        background: rgba(20, 22, 26, .7); color: #fff; border: 1px solid rgba(255, 255, 255, .25); border-radius: 8px;
        padding: 12px; font-size: 15px; resize: none;
      }
      .botones { display: flex; gap: 10px; justify-content: flex-end; }
    </style>
    <div class="pildora" title="Clic para encoger"><span class="nombre"></span><span class="tiempo"></span></div>
    <div class="muro" hidden>
      <div class="caja" data-paso="muro">
        <h1 class="titulo"></h1>
        <p class="detalle"></p>
        <button class="borde pedir-ir"></button>
        <p class="flojo quedan-desbloqueos"></p>
      </div>
      <div class="caja izq" data-paso="pedir">
        <h1>¿Para qué necesitas entrar?</h1>
        <p>Escríbelo con tus palabras. Si es para ver vídeos, mejor no.</p>
        <textarea rows="3" placeholder="Quiero ver cómo va mi publicación de ayer"></textarea>
        <div class="botones"><button class="plano volver">Mejor no</button><button class="verde pedir" disabled>Pedir</button></div>
      </div>
      <div class="caja" data-paso="espera">
        <div class="cuenta"></div>
        <p>Respira. Si cuando llegue a cero sigues queriendo entrar, son tuyos.</p>
        <p class="flojo motivo"></p>
        <button class="borde volver">Mejor no, cierro</button>
      </div>
      <div class="caja" data-paso="concedido">
        <h1 class="titulo-concedido"></h1>
        <p class="detalle-concedido"></p>
        <button class="verde seguir"></button>
      </div>
    </div>
  `;
  const $ = (sel) => raiz.querySelector(sel);
  const pildora = $('.pildora');
  const muro = $('.muro');
  const motivo = $('textarea');
  pildora.addEventListener('click', () => pildora.classList.toggle('mini'));

  // Que los atajos de teclado de la red no se coman lo que escribes en el muro.
  for (const tipo of ['keydown', 'keyup', 'keypress']) {
    muro.addEventListener(tipo, (e) => e.stopPropagation());
  }

  const irA = (nuevo) => { paso = nuevo; pintar(); };
  const cancelar = () => { clearInterval(reloj); irA('muro'); };
  raiz.querySelectorAll('.volver').forEach((b) => b.addEventListener('click', cancelar));
  $('.pedir-ir').addEventListener('click', () => {
    motivo.value = '';
    $('.pedir').disabled = true;
    irA('pedir');
    motivo.focus();
  });
  motivo.addEventListener('input', () => { $('.pedir').disabled = motivo.value.trim().length < 10; });
  $('.pedir').addEventListener('click', () => {
    $('.motivo').textContent = `«${motivo.value.trim()}»`;
    let quedan = ESPERA;
    $('.cuenta').textContent = quedan;
    irA('espera');
    clearInterval(reloj);
    reloj = setInterval(async () => {
      quedan -= 1;
      $('.cuenta').textContent = quedan;
      if (quedan > 0) return;
      clearInterval(reloj);
      await conceder();
    }, 1000);
  });
  $('.seguir').addEventListener('click', () => irA('muro'));

  async function conceder() {
    const actual = await focoLeerUso();
    if (actual.desbloqueos >= ajustes.desbloqueosAlDia) { uso = actual; irA('muro'); return; }
    actual.desbloqueos += 1;
    actual.extra[sitio.id] = (actual.extra[sitio.id] || 0) + ajustes.minutosDesbloqueo * 60;
    await chrome.storage.local.set({ uso: actual });
    uso = actual;
    irA('concedido');
  }

  document.documentElement.appendChild(anfitrion);

  const agotado = () => (uso.segundos[sitio.id] || 0) >= focoLimite(sitio, uso);

  function pintar() {
    if (!sitio || !sitio.activo) { anfitrion.style.display = 'none'; return; }
    anfitrion.style.display = '';
    const usados = uso.segundos[sitio.id] || 0;
    const quedan = focoLimite(sitio, uso) - usados;
    const restantes = Math.max(0, ajustes.desbloqueosAlDia - uso.desbloqueos);

    $('.nombre').textContent = `${sitio.nombre} · `;
    $('.tiempo').textContent = `quedan ${focoFormato(quedan)}`;
    pildora.classList.toggle('poco', quedan <= 120);

    // Si se acaba el tiempo a mitad de pedir, se sigue con la petición.
    const tapar = agotado() || paso === 'concedido';
    if (!agotado() && paso !== 'concedido') paso = 'muro';
    muro.hidden = !tapar;
    pildora.hidden = tapar;
    document.documentElement.style.overflow = tapar ? 'hidden' : '';
    raiz.querySelectorAll('[data-paso]').forEach((c) => { c.hidden = c.dataset.paso !== paso; });

    $('.titulo').textContent = `Se acabó el tiempo de ${sitio.nombre} por hoy`;
    $('.detalle').textContent = `Hoy llevas ${focoFormato(usados)} de un límite de ${sitio.minutos} min. Mañana vuelve a contar desde cero.`;
    $('.pedir-ir').textContent = `Pedir ${ajustes.minutosDesbloqueo} minutos más`;
    $('.pedir-ir').hidden = restantes === 0;
    $('.quedan-desbloqueos').textContent = restantes
      ? `Te quedan ${restantes} de ${ajustes.desbloqueosAlDia} desbloqueos hoy.`
      : 'Ya no te quedan desbloqueos hoy.';
    $('.titulo-concedido').textContent = `Tienes ${ajustes.minutosDesbloqueo} minutos más`;
    $('.detalle-concedido').textContent = `La página se vuelve a tapar al acabar. Te quedan ${restantes} de ${ajustes.desbloqueosAlDia} desbloqueos hoy.`;
    $('.seguir').textContent = `Volver a ${sitio.nombre}`;

    if (tapar) document.querySelectorAll('video, audio').forEach((m) => m.pause());
  }

  setInterval(async () => {
    if (!sitio || !sitio.activo || ocupado || agotado() || paso === 'concedido') return;
    if (document.visibilityState !== 'visible' || !(document.hasFocus() || conPanel())) return;
    ocupado = true;
    try {
      const actual = await focoLeerUso();
      actual.segundos[sitio.id] = (actual.segundos[sitio.id] || 0) + 1;
      await chrome.storage.local.set({ uso: actual });
      uso = actual;
    } finally {
      ocupado = false;
    }
    pintar();
  }, 1000);

  // Otras pestañas de la misma página, el cambio de día o un ajuste nuevo.
  chrome.storage.onChanged.addListener(async (cambios) => {
    if (cambios.ajustes) {
      ajustes = await focoLeerAjustes();
      sitio = focoSitioDe(location.hostname, ajustes);
    }
    if (cambios.uso) uso = await focoLeerUso();
    pintar();
  });

  pintar();
})();
