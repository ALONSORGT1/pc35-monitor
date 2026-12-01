import { CONFIG } from "./config.js";
import { renderizarMarkdown } from "./markdown.js";

const $ = (id) => document.getElementById(id);
let grafDiaria = null, grafTemas = null;

export const hora = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "medium" });
};

export function error(msg) {
  $("area-error").textContent = msg || "";
  $("area-error").classList.toggle("d-none", !msg);
}

export function estadoWs(clase, texto) {
  $("ws-punto").className = `punto ${clase}`;
  $("ws-texto").textContent = texto;
}

export function kpis(s) {
  $("kpi-conversaciones").textContent = s.total_conversaciones;
  $("kpi-mensajes").textContent = s.total_mensajes;
  $("kpi-temas").textContent = s.total_temas;
  $("kpi-actividad").textContent = s.actividad_24h;
}

// Colores de las gráficas: salen de las variables CSS del tema activo (claro/oscuro), igual que el Chat.
const css = (nombre) => getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();

function estilo(g) {
  if (!g) return;
  const tinta = css("--ink-2"), linea = css("--line");
  g.data.datasets.forEach((d) => { d.backgroundColor = css("--barra-datos"); });
  Object.values(g.options.scales).forEach((e) => {
    e.ticks.color = tinta;
    e.grid = { ...(e.grid || {}), color: linea };
    e.border = { ...(e.border || {}), color: css("--line-fuerte") };
  });
  g.update();
}

function grafica(actual, canvas, config) {
  if (typeof Chart === "undefined") return null; // librería no disponible: quedan KPIs y tablas
  actual?.destroy();
  Chart.defaults.font.family = '"IBM Plex Sans", system-ui, sans-serif';
  Chart.defaults.color = css("--ink-2");
  const g = new Chart(canvas, config);
  estilo(g);
  return g;
}

// Al cambiar de modo claro/oscuro se repintan las gráficas ya dibujadas.
new MutationObserver(() => { estilo(grafDiaria); estilo(grafTemas); })
  .observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });

const resumen = (items, rotulo, valor) => items.map((x) => `${rotulo(x)}: ${valor(x)}`).join("; ");

export function actividadDiaria(filas) {
  $("diaria-vacia").classList.toggle("d-none", filas.length > 0);
  const f = [...filas].reverse();
  $("graf-diaria").setAttribute("aria-label", f.length
    ? `Mensajes por día (UTC). ${resumen(f, (x) => x.fecha_utc, (x) => x.total_mensajes)}.`
    : "Mensajes por día: sin actividad registrada.");
  grafDiaria = grafica(grafDiaria, $("graf-diaria"), {
    type: "bar",
    data: { labels: f.map((x) => x.fecha_utc), datasets: [{ label: "Mensajes", data: f.map((x) => x.total_mensajes), backgroundColor: css("--barra-datos"), borderRadius: 4, maxBarThickness: 28 }] },
    options: { maintainAspectRatio: false, animation: false, plugins: { legend: { display: false } }, scales: { x: { ticks: {}, grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

export function distribucionTemas(items) {
  $("graf-temas").setAttribute("aria-label", items.length
    ? `Conversaciones por tema. ${resumen(items, (x) => x.tema, (x) => x.total_conversaciones)}.`
    : "Conversaciones por tema: sin datos.");
  grafTemas = grafica(grafTemas, $("graf-temas"), {
    type: "bar",
    data: { labels: items.map((x) => x.tema), datasets: [{ label: "Conversaciones", data: items.map((x) => x.total_conversaciones), backgroundColor: css("--barra-datos"), borderRadius: 4, maxBarThickness: 22 }] },
    options: { indexAxis: "y", maintainAspectRatio: false, animation: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { ticks: {}, grid: { display: false } } } },
  });
  const ul = $("lista-temas");
  ul.replaceChildren(...items.map((x) => {
    const li = document.createElement("li");
    li.textContent = `${x.tema}: ${x.total_conversaciones}`; // incluye temas con 0
    return li;
  }));
  const sel = $("f-tema");
  if (sel.options.length === 1) items.forEach((x) => sel.append(new Option(x.tema, String(x.tema_id))));
}

export function tabla(items, onDetalle) {
  const tb = $("tabla");
  tb.replaceChildren(...items.map((c) => {
    const tr = document.createElement("tr");
    const celdas = [c.titulo, c.tema, String(c.total_mensajes), hora(c.creada_en)];
    celdas.forEach((t, i) => {
      const td = document.createElement(i === 0 ? "th" : "td");
      if (i === 0) td.scope = "row";
      if (i === 2) td.className = "num";
      td.textContent = t; // textContent: nunca HTML
      tr.append(td);
    });
    const td = document.createElement("td");
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn btn-suave"; b.textContent = "Ver mensajes";
    b.setAttribute("aria-label", `Ver mensajes de ${c.titulo}`);
    b.addEventListener("click", () => onDetalle(c));
    td.append(b); tr.append(td);
    return tr;
  }));
  $("tabla-vacia").classList.toggle("d-none", items.length > 0);
}

export function paginacion(pagina, hayAnterior, haySiguiente) {
  $("pagina").textContent = String(pagina);
  $("btn-ant").disabled = !hayAnterior;
  $("btn-sig").disabled = !haySiguiente;
}

export function detalle(conv, msgs) {
  const cuerpo = $("detalle-cuerpo");
  const yaAbierto = $("detalle").open;
  // Si la persona venía leyendo el final, se sigue el final; si subió a leer, no se le mueve nada.
  const alFinal = !yaAbierto || cuerpo.scrollHeight - cuerpo.scrollTop - cuerpo.clientHeight < 80;
  const previo = cuerpo.scrollTop;
  $("detalle-titulo").textContent = `${conv.titulo} · ${conv.tema}`;
  const nodos = msgs.map((m) => {
    const d = document.createElement("div");
    d.className = `msg ${m.rol}`;
    if (m.rol === "assistant") {
      // Mismo render que el Chat: Markdown sanitizado (marked + DOMPurify).
      const md = document.createElement("div");
      md.className = "md";
      try { renderizarMarkdown(m.contenido, md); } catch { md.textContent = m.contenido; }
      d.append(md);
    } else {
      d.append(document.createTextNode(m.contenido)); // preguntas: texto plano, jamás innerHTML
    }
    const s = document.createElement("span");
    s.className = "meta";
    s.textContent = `${m.rol === "user" ? "Pregunta" : "Respuesta"} · ${hora(m.creado_en)}`;
    d.append(s);
    return d;
  });
  // La pregunta ya llegó pero la respuesta aún no: se muestra mientras la IA responde.
  const ultimo = msgs[msgs.length - 1];
  if (ultimo && ultimo.rol === "user" && ultimo.estado !== "completado") {
    const p = document.createElement("div");
    p.className = "msg assistant pendiente";
    p.setAttribute("role", "status");
    p.textContent = "Generando respuesta…";
    nodos.push(p);
  }
  cuerpo.replaceChildren(...nodos);
  if (!yaAbierto) $("detalle").showModal();
  cuerpo.scrollTop = alFinal ? cuerpo.scrollHeight : previo;
}

export function evento(e) {
  $("eventos-vacio").classList.add("d-none");
  const ul = $("eventos");
  const li = document.createElement("li");
  const t = document.createElement("span");
  t.className = "hora";
  t.textContent = hora(e.timestamp);
  li.append(t, document.createTextNode(` ${e.type} · conv. ${String(e.conversation_id).slice(0, 8)}… · evento ${e.event_id ?? "—"}`));
  ul.prepend(li);
  while (ul.children.length > CONFIG.MAX_EVENTOS) ul.lastChild.remove();
}
