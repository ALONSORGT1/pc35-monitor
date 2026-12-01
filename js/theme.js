// Modo claro / oscuro. Se carga en <head> (sin "module") para fijar el tema antes del primer pintado.
(function () {
  var KEY = "pc35-tema";
  var raiz = document.documentElement;
  function leer() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* almacenamiento bloqueado: solo se pierde la preferencia */ } }
  var sistema = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function aplicar(t) {
    raiz.setAttribute("data-bs-theme", t); // el botón muestra la acción disponible ("Modo oscuro" / "Modo claro")
  }
  var inicial = leerValido();
  function leerValido() { var v = leer(); return v === "dark" || v === "light" ? v : (sistema && sistema.matches ? "dark" : "light"); }
  aplicar(inicial);
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.getElementById("btn-tema");
    if (b) b.addEventListener("click", function () {
      var nuevo = raiz.getAttribute("data-bs-theme") === "dark" ? "light" : "dark";
      guardar(nuevo);
      aplicar(nuevo);
    });
  });
  if (sistema && sistema.addEventListener) sistema.addEventListener("change", function (e) {
    if (!leer()) aplicar(e.matches ? "dark" : "light"); // solo si la persona no eligió un modo
  });
})();
