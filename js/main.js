import { CONFIG } from "./config.js";
import * as api from "./api.js";
import * as ui from "./ui.js";
import { conectar } from "./ws.js";

const $ = (id) => document.getElementById(id);
let pagina = 1;
let timerResync = null;

async function cargarResumen() {
  try {
    const [s, t] = await Promise.all([api.stats(), api.temas()]);
    ui.kpis(s);
    ui.actividadDiaria(s.actividad_diaria || []);
    ui.distribucionTemas(t.items || []);
    ui.error("");
  } catch (e) { ui.error(e.message); }
}

async function cargarTabla() {
  try {
    const r = await api.conversaciones({
      tema_id: $("f-tema").value, desde: $("f-desde").value, hasta: $("f-hasta").value,
      limit: CONFIG.PAGINA + 1, offset: (pagina - 1) * CONFIG.PAGINA, // +1 para saber si hay otra página
    });
    const items = r.items || [];
    ui.tabla(items.slice(0, CONFIG.PAGINA), verDetalle);
    ui.paginacion(pagina, pagina > 1, items.length > CONFIG.PAGINA);
    ui.error("");
  } catch (e) { ui.error(e.message); }
}

// Conversación abierta en el detalle (null si el diálogo está cerrado) y número de la última consulta,
// para descartar respuestas viejas si dos avisos WebSocket llegan casi juntos.
let abierta = null;
let consulta = 0;

async function verDetalle(conv) {
  abierta = conv;
  await refrescarDetalle();
}

async function refrescarDetalle() {
  const conv = abierta;
  if (!conv) return;
  const n = ++consulta;
  try {
    const items = (await api.mensajes(conv.id)).items || [];
    if (n === consulta && abierta === conv) ui.detalle(conv, items);
  } catch (e) { if (n === consulta) ui.error(e.message); }
}

// Un aviso de la conversación abierta (pregunta recibida o respuesta lista) actualiza el detalle al instante.
function eventoEnVivo(e) {
  ui.evento(e);
  resincronizar();
  if (abierta && e.conversation_id === abierta.id) refrescarDetalle();
}

// Resincronización por REST (tras evento WSS o reconexión), con antirrebote.
function resincronizar() {
  clearTimeout(timerResync);
  timerResync = setTimeout(() => { cargarResumen(); cargarTabla(); }, 400);
}

$("filtros").addEventListener("submit", (e) => { e.preventDefault(); pagina = 1; cargarTabla(); });
$("btn-ant").addEventListener("click", () => { pagina = Math.max(1, pagina - 1); cargarTabla(); });
$("btn-sig").addEventListener("click", () => { pagina += 1; cargarTabla(); });
$("detalle-cerrar").addEventListener("click", () => $("detalle").close());
$("detalle").addEventListener("close", () => { abierta = null; consulta++; });

cargarResumen();
cargarTabla();
conectar({
  onEstado: ui.estadoWs,
  onEvento: eventoEnVivo,
  onReconectado: () => { resincronizar(); refrescarDetalle(); }, // los eventos perdidos no se reenvían
});
