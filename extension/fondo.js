// Las páginas que añades tú no van en el manifiesto: el temporizador se les
// registra aquí, solo a las que tienen el permiso del navegador concedido.
importScripts('comun.js');

const ID_EXTRA = 'foco-extra';
let cola = Promise.resolve();

async function sincronizar() {
  const ajustes = await focoLeerAjustes();
  const patrones = [];
  for (const sitio of ajustes.sitios.filter((s) => !s.fija)) {
    for (const dominio of sitio.dominios) {
      const origenes = focoPatrones(dominio);
      if (await chrome.permissions.contains({ origins: origenes })) patrones.push(...origenes);
    }
  }
  const registrados = await chrome.scripting.getRegisteredContentScripts({ ids: [ID_EXTRA] });
  if (registrados.length) await chrome.scripting.unregisterContentScripts({ ids: [ID_EXTRA] });
  if (patrones.length) {
    await chrome.scripting.registerContentScripts([{
      id: ID_EXTRA, matches: patrones, js: ['comun.js', 'temporizador.js'], runAt: 'document_idle',
    }]);
  }
}

// En fila: dos cambios seguidos no deben registrar a la vez.
function enFila() {
  cola = cola.then(sincronizar).catch((e) => console.error('Foco:', e));
}

chrome.runtime.onInstalled.addListener(enFila);
chrome.runtime.onStartup.addListener(enFila);
chrome.permissions.onAdded.addListener(enFila);
chrome.permissions.onRemoved.addListener(enFila);
chrome.storage.onChanged.addListener((cambios, zona) => {
  if (zona === 'sync' && cambios.ajustes) enFila();
});
