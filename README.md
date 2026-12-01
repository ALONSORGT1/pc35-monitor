# 3.5 Plataforma conversacional · Monitor

Web estática pública (HTML5, Bootstrap 5, Chart.js por CDN) con KPIs, actividad diaria, conversaciones por tema, tabla con filtros y paginación, detalle de mensajes y eventos en vivo por WebSocket (sin login, tickets ni JWT; reconexión con backoff y resincronización REST). Solo datos ficticios.

Configura en `js/config.js`: `API_BASE` (Invoke URL de la HTTP API) y `WS_URL` (`wss://…/STAGE`). CORS de la HTTP API debe permitir el origen de este sitio.
Ejecutar local: `python -m http.server 8001`. Publicar en GitHub Pages (main / root).
