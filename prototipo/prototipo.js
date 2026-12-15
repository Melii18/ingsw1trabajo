// BiblioStock — comportamiento mínimo del prototipo navegable.
// No guarda datos: solo simula las respuestas del sistema con datos de ejemplo.
(function () {
  // Con ?captura en la dirección se oculta el distintivo (para sacar las imágenes del documento).
  if (location.search.indexOf("captura") !== -1) document.documentElement.classList.add("captura");

  function avisar(texto) {
    var viejo = document.querySelector(".aviso-flotante");
    if (viejo) viejo.remove();
    var div = document.createElement("div");
    div.className = "aviso-flotante";
    div.textContent = texto;
    document.body.appendChild(div);
    setTimeout(function () { div.remove(); }, 2600);
  }

  // Pantallas que no forman parte del prototipo.
  document.querySelectorAll("[data-pendiente]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      avisar("Esta pantalla no forma parte del prototipo.");
    });
  });

  // Búsqueda del catálogo: en el prototipo siempre muestra los mismos resultados.
  var buscador = document.getElementById("form-busqueda");
  if (buscador) buscador.addEventListener("submit", function (e) {
    e.preventDefault();
    avisar("En el prototipo la búsqueda muestra siempre resultados de ejemplo.");
  });

  // Registrar préstamo.
  var formPrestamo = document.getElementById("form-prestamo");
  if (formPrestamo) formPrestamo.addEventListener("submit", function (e) {
    e.preventDefault();
    document.getElementById("paso-confirmar").classList.add("oculto");
    document.getElementById("prestamo-ok").classList.remove("oculto");
    document.querySelectorAll(".pasos .item").forEach(function (i) {
      i.classList.remove("actual"); i.classList.add("listo");
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Registrar devolución: el motivo solo se pide si el ejemplar volvió dañado (RN-08).
  var radios = document.querySelectorAll("input[name=estado-final]");
  var motivo = document.getElementById("motivo");
  radios.forEach(function (r) {
    r.addEventListener("change", function () {
      var danado = document.querySelector("input[name=estado-final]:checked").value === "DANADO";
      motivo.disabled = !danado;
      motivo.required = danado;
      if (danado) motivo.focus();
    });
  });
  var formDevolucion = document.getElementById("form-devolucion");
  if (formDevolucion) formDevolucion.addEventListener("submit", function (e) {
    e.preventDefault();
    var danado = document.querySelector("input[name=estado-final]:checked").value === "DANADO";
    document.getElementById("devolucion-ok-texto").textContent = danado
      ? "El ejemplar L-0045-01 quedó como DAÑADO y no vuelve al stock disponible."
      : "El ejemplar L-0045-01 vuelve a estar DISPONIBLE.";
    document.getElementById("devolucion-paso").classList.add("oculto");
    document.getElementById("devolucion-ok").classList.remove("oculto");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();
