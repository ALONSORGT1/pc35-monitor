import { CONFIG } from "./config.js";

async function get(ruta, query = {}) {
  if (!CONFIG.API_BASE || CONFIG.API_BASE.includes("API_ID")) throw new Error("API_BASE aún no está configurada.");
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== "" && v != null)).toString();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), CONFIG.TIMEOUT_MS);
  try {
    const r = await fetch(`${CONFIG.API_BASE}${ruta}${qs ? "?" + qs : ""}`, { signal: ctrl.signal });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.ok === false) throw new Error(j?.error?.message || `Error ${r.status} al consultar ${ruta}`);
    return j;
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "La consulta tardó demasiado." : e.message || "No se pudo conectar con la API.");
  } finally {
    clearTimeout(t);
  }
}

export const stats = () => get("/monitor/stats");
export const temas = () => get("/monitor/topics");
export const conversaciones = (q) => get("/monitor/conversations", q);
export const mensajes = (id) => get(`/monitor/conversations/${encodeURIComponent(id)}/messages`, { limit: 100 });
