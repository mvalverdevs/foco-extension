# Foco

Extensión de Chrome (también Brave y Edge) de uso personal:

- **Temporizador** en Instagram, Facebook, TikTok, LinkedIn y X: una píldora abajo
  a la izquierda con el tiempo que queda hoy. Solo cuenta con la pestaña delante y
  la ventana activa. Al llegar al límite, la página se tapa hasta medianoche.
- **Vídeos de LinkedIn bloqueados**: el hueco queda tachado con «Vídeo bloqueado»
  y el vídeo no se reproduce ni suena.
- **Páginas propias**: en el icono de Foco → «Páginas» → «Añadir página». El
  navegador pide permiso para esa web; sin él no hay temporizador (la lista lo avisa
  y deja darlo después).
- **Pedir más tiempo**: desde la página tapada, «Pedir 5 minutos más». Hay que
  escribir para qué (10 letras como mínimo) y esperar 20 segundos. 2 al día por
  defecto, en total, no por página.

Los límites (15 min por red por defecto), los desbloqueos al día y el bloqueo de
vídeos se cambian en el icono de Foco → «Páginas».

## Cómo está hecho

- `comun.js`: ajustes (`chrome.storage.sync`) y uso de hoy (`chrome.storage.local`).
- `temporizador.js`: píldora, muro y desbloqueo, en un shadow root cerrado.
- `linkedin.js`: bloqueo de vídeos.
- `fondo.js`: registra el temporizador en las páginas añadidas que tienen permiso.
- `panel.js` / `panel.css`: el popup y las opciones (el mismo panel).

## Instalar

1. `chrome://extensions` → activar **Modo de desarrollador**.
2. **Cargar descomprimida** → elegir la carpeta `extension/` (o descomprimir
   `foco.zip` y elegir esa carpeta).
3. Tras cambiar el código: botón de recargar de la extensión y recargar las pestañas.

Sin dependencias ni compilación: JavaScript plano, Manifest V3.
