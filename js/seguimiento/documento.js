/**
 * Seguimiento del documento HTML de cada tema (contenido/tema-N/documento.html).
 *
 * El documento es un acordeón: cada `.acc-item` es una sección y solo una
 * puede estar abierta a la vez. La sección abierta hace el papel de la
 * "página actual" del antiguo visor PDF, por lo que se reutilizan los mismos
 * campos que ya recibe la API:
 *   total_paginas      -> total de secciones
 *   paginas_distintas  -> secciones visitadas (abiertas al menos una vez)
 *   porcentaje         -> secciones visitadas / total
 *   paginas            -> { "1": { pagina, titulo, visitas, segundos }, ... }
 *                         (pagina: "s4" -> 4; "bibliografia" -> su posición)
 *   vista_completa     -> '1' cuando se han visitado todas las secciones
 *
 * Una sección cuenta como visitada en cuanto se abre (sin tiempo mínimo).
 * El documento queda visto al visitar todas sus secciones.
 *
 * El documento se sirve desde el mismo origen, así que se lee directamente
 * desde la página (no hace falta modificar los HTML de contenido).
 *
 * - seguimiento_documento_html(iframe, contexto): inicia el seguimiento.
 *   `contexto`: { idSesion, idCurso, idRecurso }.
 * - detener_seguimiento_documento(): guarda el avance final (finalizada = 1)
 *   y libera los listeners.
 *
 * Igual que el video: se guarda al cambiar de sección y cada 60 s; al ocultar
 * la pestaña del navegador se guarda el último estado sin finalizar y se
 * pausan los envíos; se finaliza al cerrar el modal o pasar a otro recurso.
 */
const INTERVALO_AVANCE_DOCUMENTO_MS = 60000;

/** Libera la sesión de documento en curso (null si no hay ninguna). */
let detenerSesionDocumento = null;

function detener_seguimiento_documento() {
  if (detenerSesionDocumento) {
    detenerSesionDocumento();
    detenerSesionDocumento = null;
  }
}

function seguimiento_documento_html(iframe, contexto = {}) {
  detener_seguimiento_documento();

  let doc;
  try {
    doc = iframe?.contentDocument;
  } catch (e) {
    doc = null; // Otro origen: no se puede seguir.
  }
  if (!doc) return;

  const secciones = [...doc.querySelectorAll('.acc-item')];
  // Sin acordeón (p. ej. el documento aún no existe): no se inicia sesión.
  if (secciones.length === 0) return;

  const apiDisponible =
    typeof iniciarSeguimientoRecurso === 'function' && typeof guardarAvanceRecurso === 'function';

  // Registro por sección, con la misma forma que las páginas del PDF.
  const registro = {};
  // id numérico de la sección: "s4" -> 4. Las que no tienen número en su id
  // (p. ej. "bibliografia") usan su posición en el documento.
  const idNumerico = (seccion, indice) => {
    const coincidencia = /^s(\d+)$/.exec(seccion.id);
    return coincidencia ? Number(coincidencia[1]) : indice + 1;
  };
  secciones.forEach((seccion, indice) => {
    registro[indice + 1] = {
      pagina: idNumerico(seccion, indice),
      titulo: seccion.querySelector('.acc-title')?.textContent.trim() ?? '',
      visitas: 0,
      segundos: 0,
    };
  });

  let seccionActual = null; // número de sección (1..n) abierta, o null
  let inicioTiempo = null;

  function numeroSeccionAbierta() {
    const indice = secciones.findIndex(
      (seccion) => seccion.querySelector('.acc-btn')?.getAttribute('aria-expanded') === 'true'
    );
    return indice === -1 ? null : indice + 1;
  }

  function iniciarTiempo() {
    if (seccionActual !== null && inicioTiempo === null && !document.hidden) {
      inicioTiempo = performance.now();
    }
  }

  function pausarTiempo() {
    if (seccionActual !== null && inicioTiempo !== null) {
      registro[seccionActual].segundos += (performance.now() - inicioTiempo) / 1000;
      inicioTiempo = null;
    }
  }

  function datosAvance() {
    pausarTiempo();
    const paginas = Object.fromEntries(
      Object.entries(registro).map(([numero, datos]) => [
        numero,
        { ...datos, segundos: Math.round(datos.segundos * 10) / 10 },
      ])
    );
    iniciarTiempo();

    const total = secciones.length;
    const visitadas = Object.values(registro).filter((datos) => datos.visitas > 0).length;
    return {
      total_paginas: total,
      paginas_distintas: visitadas,
      porcentaje: Math.round((visitadas / total) * 100),
      paginas,
      vista_completa: visitadas === total ? '1' : '0',
    };
  }

  function guardarAvance(finalizada = false, forzar = false) {
    if (!apiDisponible || !contexto.idSesion) return;
    // Con la pestaña oculta no se envían avances, salvo el último estado
    // al ocultarla (forzar) y el cierre (finalizada).
    if (document.hidden && !finalizada && !forzar) return;
    guardarAvanceRecurso(contexto.idSesion, { ...datosAvance(), finalizada });
  }

  function alCambiarSeccion() {
    const numero = numeroSeccionAbierta();
    if (numero === seccionActual) return;
    pausarTiempo();
    seccionActual = numero;
    if (numero !== null) registro[numero].visitas++;
    iniciarTiempo();
    guardarAvance();
  }

  function alCambiarVisibilidad() {
    if (document.hidden) {
      pausarTiempo();
      guardarAvance(false, true);
    } else {
      iniciarTiempo();
    }
  }

  // 1. Iniciar la sesión del recurso en la API.
  if (apiDisponible) {
    iniciarSeguimientoRecurso({
      idSesion: contexto.idSesion,
      idCurso: contexto.idCurso,
      idRecurso: contexto.idRecurso,
    });
  }

  // 2. Detectar la apertura de secciones (el acordeón cambia aria-expanded).
  const observador = new MutationObserver(alCambiarSeccion);
  secciones.forEach((seccion) => {
    const boton = seccion.querySelector('.acc-btn');
    if (boton) observador.observe(boton, { attributes: true, attributeFilter: ['aria-expanded'] });
  });
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  const intervalo = setInterval(() => guardarAvance(), INTERVALO_AVANCE_DOCUMENTO_MS);

  // La primera sección ya viene abierta al cargar el documento.
  alCambiarSeccion();

  // 3. Cierre de la sesión (cierre del modal o paso a otro recurso).
  detenerSesionDocumento = () => {
    observador.disconnect();
    clearInterval(intervalo);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    pausarTiempo();
    guardarAvance(true);
  };
}
