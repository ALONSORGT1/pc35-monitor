import { CONFIG } from "./config.js";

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

function grafica(actual, canvas, config) {
  if (typeof Chart === "undefined") return null; // CDN no disponible: quedan KPIs y tablas
  actual?.destroy();
  return new Chart(canvas, config);
}

export function actividadDiaria(filas) {
  $("diaria-vacia").classList.toggle("d-none", filas.length > 0);
  const f = [...filas].reverse();
  grafDiaria = grafica(grafDiaria, $("graf-diaria"), {
    type: "bar",
    data: { labels: f.map((x) => x.fecha_utc), datasets: [{ label: "Mensajes", data: f.map((x) => x.total_mensajes), backgroundColor: "#457b9d" }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

export function distribucionTemas(items) {
  grafTemas = grafica(grafTemas, $("graf-temas"), {
    type: "bar",
    data: { labels: items.map((x) => x.tema), datasets: [{ label: "Conversaciones", data: items.map((x) => x.total_conversaciones), backgroundColor: "#1d3557" }] },
    options: { indexAxis: "y", maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } },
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
      if (i === 2) td.className = "text-end";
      td.textContent = t; // textContent: nunca HTML
      tr.append(td);
    });
    const td = document.createElement("td");
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn btn-outline-primary btn-sm"; b.textContent = "Ver mensajes";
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
  $("detalle-titulo").textContent = `${conv.titulo} · ${conv.tema}`;
  $("detalle-cuerpo").replaceChildren(...msgs.map((m) => {
    const d = document.createElement("div");
    d.className = `msg ${m.rol}`;
    d.append(document.createTextNode(m.contenido));
    const s = document.createElement("small");
    s.textContent = `${m.rol === "user" ? "Pregunta" : "Respuesta"} · ${hora(m.creado_en)}`;
    d.append(s);
    return d;
  }));
  if (!$("detalle").open) $("detalle").showModal();
}

export function evento(e) {
  $("eventos-vacio").classList.add("d-none");
  const ul = $("eventos");
  const li = document.createElement("li");
  li.className = "list-group-item";
  li.textContent = `${hora(e.timestamp)} · ${e.type} · conv. ${String(e.conversation_id).slice(0, 8)}… · evento ${e.event_id ?? "—"}`;
  ul.prepend(li);
  while (ul.children.length > CONFIG.MAX_EVENTOS) ul.lastChild.remove();
}
