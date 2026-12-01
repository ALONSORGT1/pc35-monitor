import { marked, DOMPurify, hljs } from "../vendor/libs.js";

// Render seguro de Markdown para las respuestas del asistente.
// Cadena: marked (HTML crudo escapado) → DOMPurify (lista blanca) → DOM (tablas, enlaces, código).
// Nunca se inserta HTML sin sanear y no se permiten imágenes, scripts, estilos ni formularios.

const escapar = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

marked.use({
  gfm: true,
  breaks: false,
  renderer: {
    // El HTML escrito dentro de la respuesta se muestra como texto, no se interpreta.
    html(h) { return escapar(typeof h === "string" ? h : h?.text ?? ""); },
  },
});

const PERMITIDAS = [
  "p", "br", "strong", "b", "em", "i", "del", "s", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "hr", "table", "thead", "tbody", "tr", "th", "td",
  "code", "pre", "span", "a", "sup", "sub",
];
const CONFIG_SANEAR = {
  ALLOWED_TAGS: PERMITIDAS,
  ALLOWED_ATTR: ["href", "title", "class", "start"],
  ALLOW_DATA_ATTR: false,
  ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
  RETURN_DOM_FRAGMENT: true,
};

// Solo se conservan clases que genera el propio render (language-* y los tokens hljs-*), nunca clases arbitrarias.
DOMPurify.addHook("afterSanitizeAttributes", (nodo) => {
  if (!nodo.hasAttribute?.("class")) return;
  const clase = nodo.getAttribute("class");
  const ok = nodo.tagName === "CODE" ? /^language-[\w+#.-]{1,20}$/.test(clase)
    : nodo.tagName === "SPAN" ? clase.split(/\s+/).every((t) => /^(hljs-[\w-]+|\w+_)$/.test(t))
    : false;
  if (!ok) nodo.removeAttribute("class");
});

const ROTULOS = { javascript: "JavaScript", typescript: "TypeScript", python: "Python", java: "Java", c: "C", cpp: "C++",
  csharp: "C#", sql: "SQL", bash: "Bash", shell: "Shell", powershell: "PowerShell", json: "JSON", yaml: "YAML",
  xml: "HTML/XML", css: "CSS", php: "PHP", go: "Go", rust: "Rust", kotlin: "Kotlin", dockerfile: "Dockerfile",
  ini: "INI", markdown: "Markdown", plaintext: "Texto", arduino: "Arduino", nginx: "Nginx", diff: "Diff" };

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const t = document.createElement("textarea"); // respaldo si el portapapeles moderno no está disponible
    t.value = texto; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

function resaltar(code, lenguaje) {
  const texto = code.textContent;
  let res;
  try {
    res = lenguaje && hljs.getLanguage(lenguaje) ? hljs.highlight(texto, { language: lenguaje, ignoreIllegals: true }) : hljs.highlightAuto(texto, Object.keys(ROTULOS));
  } catch { return null; }
  // hljs ya escapa el texto; se vuelve a sanear como defensa adicional (solo <span class="hljs-…">).
  const frag = DOMPurify.sanitize(res.value, { ALLOWED_TAGS: ["span"], ALLOWED_ATTR: ["class"], RETURN_DOM_FRAGMENT: true });
  code.replaceChildren(frag);
  code.classList.add("hljs");
  return res.language || lenguaje || null;
}

function envolverCodigo(pre) {
  const code = pre.querySelector("code");
  if (!code) return;
  const texto = code.textContent.replace(/\n$/, "");
  const declarado = (code.className.match(/language-([\w+#.-]+)/) || [])[1]?.toLowerCase() || "";
  const detectado = resaltar(code, declarado);
  const lenguaje = detectado && ROTULOS[detectado] ? detectado : declarado;

  const caja = document.createElement("figure");
  caja.className = "md-codigo";
  const barra = document.createElement("figcaption");
  barra.className = "md-codigo-barra";
  const etiqueta = document.createElement("span");
  etiqueta.className = "md-codigo-lang";
  etiqueta.textContent = ROTULOS[lenguaje] || (declarado ? declarado : "Código");
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "md-copiar";
  boton.textContent = "Copiar";
  boton.setAttribute("aria-label", `Copiar código ${etiqueta.textContent}`);
  boton.addEventListener("click", async () => {
    const ok = await copiar(texto);
    boton.textContent = ok ? "Copiado" : "No se pudo copiar";
    setTimeout(() => { boton.textContent = "Copiar"; }, 1800);
  });
  barra.append(etiqueta, boton);
  pre.tabIndex = 0; // permite desplazarse con teclado en bloques anchos
  pre.setAttribute("role", "region");
  pre.setAttribute("aria-label", `Código ${etiqueta.textContent}`);
  pre.replaceWith(caja);
  caja.append(barra, pre);
}

/** Pinta `texto` (Markdown) dentro de `destino` de forma segura. */
export function renderizarMarkdown(texto, destino) {
  const html = marked.parse(String(texto ?? ""), { async: false });
  const frag = DOMPurify.sanitize(html, CONFIG_SANEAR);

  frag.querySelectorAll("a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (!/^(https?:|mailto:)/i.test(href)) { a.removeAttribute("href"); return; }
    a.target = "_blank";
    a.rel = "noopener noreferrer nofollow";
  });
  frag.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((h) => {
    const nivel = Number(h.tagName[1]);
    const nuevo = document.createElement(`h${Math.min(nivel + 2, 6)}`); // los h1/h2 de la página no se repiten dentro de los mensajes
    nuevo.className = `md-h${nivel}`;
    nuevo.append(...h.childNodes);
    h.replaceWith(nuevo);
  });
  frag.querySelectorAll("table").forEach((t) => {
    const cont = document.createElement("div");
    cont.className = "md-tabla";
    cont.tabIndex = 0;
    cont.setAttribute("role", "region");
    cont.setAttribute("aria-label", "Tabla (desplazable)");
    t.replaceWith(cont);
    cont.append(t);
  });
  frag.querySelectorAll("pre").forEach(envolverCodigo);
  destino.replaceChildren(frag);
}
