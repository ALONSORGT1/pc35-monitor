# 3.5 Plataforma conversacional · Monitor

Web estática (HTML5, Bootstrap 5, Chart.js alojado en `vendor/`, sin CDN) con KPIs, actividad diaria, conversaciones por tema, tabla con filtros y paginación, detalle de mensajes (con Markdown sanitizado, igual que el Chat) y eventos en vivo por WebSocket (sin login, tickets ni JWT; reconexión con backoff y resincronización REST).

## Tiempo real en el detalle
Si tienes abierta una conversación, el Monitor la actualiza solo: `message.created` (llegó una pregunta; se muestra "Generando respuesta…") y `message.completed` (llegó la respuesta) vuelven a pedir los mensajes por REST. Si estabas leyendo hacia arriba, el scroll no se mueve; si estabas al final, sigue el final. Tras una reconexión también se refresca.

## Presentación
Comparte el sistema de diseño del Chat: misma paleta, tipografía IBM Plex, barra superior y modo claro/oscuro. La preferencia de modo se guarda en `localStorage` (`pc35-tema`) y se comparte con el Chat al estar ambos bajo el mismo dominio de GitHub Pages. Las gráficas toman sus colores de las variables CSS del tema y se repintan al cambiarlo; cada gráfica tiene un resumen en texto para lectores de pantalla y la lista de temas repite sus datos como texto.

Configura en `js/config.js`: `API_BASE` (Invoke URL de la HTTP API) y `WS_URL` (`wss://…/STAGE`). CORS de la HTTP API debe permitir el origen de este sitio.
Ejecutar local: `python -m http.server 8001`. Publicar en GitHub Pages (main / root).
