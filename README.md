# Foco

Extensión para Chrome (también funciona en Brave y Edge) para no quedarte
enganchado en las redes sociales sin darte cuenta.

- **Temporizador** en Instagram, Facebook, TikTok, LinkedIn y X: una píldora
  abajo a la izquierda con el tiempo que te queda hoy en esa web. Solo cuenta
  mientras tienes la pestaña delante (o el panel de Foco abierto encima). Al
  llegar al límite, la página se desenfoca y se tapa hasta medianoche.
- **Vídeos de LinkedIn e Instagram bloqueados** (publicaciones, reels e
  historias): en el hueco del vídeo se ve su portada, o un fotograma, muy
  desenfocada con un candado y «Vídeo bloqueado». El vídeo ni se reproduce ni
  suena. Se activa o se quita para cada red en el panel.
- **Tus propias páginas**: en el icono de Foco → «Páginas» → «Añadir página».
  El navegador pide permiso para esa web; sin él no hay temporizador (la lista
  lo avisa y deja darlo después).
- **Pedir más tiempo**: desde la página tapada, «Pedir 5 minutos más». Hay que
  escribir para qué (10 letras como mínimo) y esperar 20 segundos. Por
  defecto, 2 veces al día en total.
- **Panel**: «Hoy» muestra lo que llevas en cada web, en directo y con su logo;
  en «Páginas» se cambian los minutos de cada una (15 por defecto), los
  desbloqueos al día y el bloqueo de vídeos de cada red.

## Instalar

1. Descarga o clona este repositorio.
2. Abre `chrome://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta `extension/`.
4. Tras cambiar el código: botón de recargar de la extensión y recargar las
   pestañas abiertas.

No hay dependencias ni compilación: JavaScript plano con Manifest V3.

## Privacidad

Foco no se conecta a ningún sitio. Los ajustes se guardan en
`chrome.storage.sync` (se sincronizan con tu cuenta de Chrome si la tienes
activada) y el uso de cada día en `chrome.storage.local`. Los logos salen del
almacén de iconos del propio Chrome, no de ningún servicio externo.

## Limitaciones

- El bloqueo de vídeos depende de cómo LinkedIn e Instagram montan su página,
  que cambia a menudo: si un día vuelven a verse los vídeos o el botón de play,
  es por eso.
- En Instagram, para el fondo desenfocado se descarga el primer segundo del
  vídeo; luego se corta.
- El bloqueo de vídeos es solo para LinkedIn e Instagram. En el resto de webs
  hay temporizador, pero los vídeos se ven.
- Es un freno, no un candado: el límite se puede subir desde el panel.

## Cómo está hecho

| Archivo | Qué hace |
|---|---|
| `extension/comun.js` | Ajustes, uso de hoy y utilidades que comparten todas las piezas. |
| `extension/temporizador.js` | La píldora, el muro de tiempo agotado y el desbloqueo (en un shadow root cerrado). |
| `extension/videos.js` | El bloqueo de los vídeos de LinkedIn e Instagram. |
| `extension/fondo.js` | Registra el temporizador en las páginas añadidas que tienen permiso. |
| `extension/panel.js`, `panel.css` | El panel del icono y la página de opciones (son el mismo). |

## Licencia

[MIT](LICENSE).
