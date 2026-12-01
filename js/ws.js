import { CONFIG } from "./config.js";

const TIPOS = new Set(["conversation.created", "message.created", "message.completed"]);

/** WebSocket público (sin ticket ni JWT) con reconexión controlada (backoff exponencial). */
export function conectar({ onEstado, onEvento, onReconectado }) {
  let ws = null, espera = CONFIG.RECONEXION_MIN_MS, timer = null, cerradoAPropósito = false, habiaConectado = false;

  function abrir() {
    if (!CONFIG.WS_URL || CONFIG.WS_URL.includes("API_ID")) { onEstado("off", "WS sin configurar"); return; }
    onEstado("wait", "Conectando…");
    try { ws = new WebSocket(CONFIG.WS_URL); } catch { programar(); return; }
    ws.onopen = () => {
      onEstado("on", "Conectado");
      espera = CONFIG.RECONEXION_MIN_MS;
      // Los eventos perdidos NO se reenvían: al reconectar se resincroniza por REST.
      if (habiaConectado) onReconectado();
      habiaConectado = true;
    };
    ws.onmessage = (m) => {
      let e;
      try { e = JSON.parse(m.data); } catch { return; }
      if (e && typeof e === "object" && TIPOS.has(e.type)) onEvento(e);
    };
    ws.onclose = () => { if (!cerradoAPropósito) programar(); };
    ws.onerror = () => ws.close();
  }

  function programar() {
    onEstado("off", `Desconectado · reintento en ${Math.round(espera / 1000)} s`);
    clearTimeout(timer);
    timer = setTimeout(abrir, espera);
    espera = Math.min(espera * 2, CONFIG.RECONEXION_MAX_MS);
  }

  abrir();
  return { cerrar() { cerradoAPropósito = true; clearTimeout(timer); ws?.close(); } };
}
