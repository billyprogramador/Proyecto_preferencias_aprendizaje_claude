/**
 * Seguimiento del documento HTML de cada tema (contenido/tema-N/documento.html).
 *
 * El documento es un acordeón de secciones. Hay dos estructuras:
 *   - `.acc-item` con su botón `.acc-btn` (aria-expanded), p. ej. el tema 2;
 *   - `<details class="topic">` con su `<summary>`, p. ej. los temas 1, 3 y 4
 *     (pueden tener casos anidados: `<details class="case">`).
 *
 * Cada sección hace el papel de una "página" del antiguo visor PDF, así que
 * se reutilizan los campos que ya recibe la API (ps 120):
 *   total_paginas      -> total de secciones
 *   paginas_distintas  -> secciones VISTAS
 *   porcentaje         -> secciones vistas / total
 *   paginas            -> { "1": { pagina, titulo, visitas, segundos, vista }, ... }
 *                         (solo las secciones con actividad en la sesión)
 *                         (pagina: "s4" -> 4; si el id no tiene número, su posición)
 *   vista_completa     -> '1' cuando todas las secciones están vistas
 *
 * Una sección queda VISTA cuando todos sus párrafos (incluidos los de sus
 * casos) pasaron por la pantalla. No mide si se leyó, solo obliga a recorrer
 * el texto. Las secciones sin texto se marcan vistas al abrirlas.
 * No se guarda en qué párrafo quedó: solo qué secciones están vistas.
 *
 * Las secciones vistas se marcan con ✓ dentro del documento y el avance se
 * muestra en su barra inferior (la del documento si la tiene, si no se agrega).
 * El avance se guarda en este navegador (localStorage) y en la API, y al abrir
 * el documento se restaura de los dos (la API lo entrega en la consulta del
 * seguimiento, ps 122: `paginas_vistas` del documento), así se conserva en otro navegador.
 *
 * El documento se sirve desde el mismo origen, así que se lee y se marca
 * directamente desde la página (no hace falta modificar los HTML de contenido).
 *
 * - seguimiento_documento_html(iframe, contexto): inicia el seguimiento.
 *   `contexto`: { idSesion, idUsuario, idCurso, idRecurso, paginasVistas, historialConsultado }
 *   (`paginasVistas`: secciones ya vistas según el ps 122; con `historialConsultado`
 *   la API reemplaza lo guardado en el navegador).
 * - detener_seguimiento_documento(): guarda el avance final (finalizada = 1)
 *   y libera los listeners.
 *
 * Se guarda al cambiar de sección, al completar una sección y cada 60 s; al
 * ocultar la pestaña del navegador se guarda el último estado sin finalizar y
 * se pausan los envíos; se finaliza al cerrar el modal o pasar a otro recurso.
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

/* ---------- Estructura del documento ---------- */

/** Secciones de primer nivel (las "páginas"). */
function seccionesDelDocumento(doc) {
  const acordeon = [...doc.querySelectorAll('.acc-item')];
  if (acordeon.length > 0) return acordeon;
  return [...doc.querySelectorAll('details.topic:not(.index)')].filter(
    (seccion) => !seccion.parentElement?.closest('details.topic, details.case')
  );
}

/** Encabezado clicable de una sección o de un caso. */
function encabezadoDe(seccion) {
  return seccion.matches('details')
    ? seccion.querySelector(':scope > summary')
    : seccion.querySelector('.acc-btn');
}

function estaAbierta(seccion) {
  return seccion.matches('details')
    ? seccion.open
    : seccion.querySelector('.acc-btn')?.getAttribute('aria-expanded') === 'true';
}

/** Texto donde se marca "Visto" (título de la sección o del caso). */
function tituloDe(seccion) {
  const encabezado = encabezadoDe(seccion);
  return (
    encabezado?.querySelector('.acc-title, .title-text, h3, h4') ?? encabezado ?? seccion
  );
}

/** Párrafos y elementos de lista con texto, fuera del encabezado. */
function parrafosDe(seccion) {
  const encabezado = encabezadoDe(seccion);
  return [...seccion.querySelectorAll('p, li')].filter(
    (nodo) => !encabezado?.contains(nodo) && nodo.textContent.trim() !== ''
  );
}

/* ---------- Marcas y barra dentro del documento ---------- */

const ID_ESTILOS_SEGUIMIENTO = 'seguimiento-documento-estilos';
const ID_BARRA_SEGUIMIENTO = 'seguimiento-documento-barra';

/** ¿El documento ya trae estilos propios para [data-visto]? (p. ej. el tema 1) */
function tieneEstilosDeVisto(doc) {
  return [...doc.styleSheets].some((hoja) => {
    try {
      return [...hoja.cssRules].some((regla) => regla.cssText.includes('data-visto'));
    } catch (e) {
      return false; // hoja de otro origen
    }
  });
}

/** Agrega al documento los estilos del ✓ y de la barra (solo lo que le falte). */
function prepararDocumento(doc) {
  if (doc.getElementById(ID_ESTILOS_SEGUIMIENTO)) return;
  const reglas = [
    '.seg-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}',
  ];
  if (!tieneEstilosDeVisto(doc)) {
    reglas.push(
      '.seg-visto-titulo::after{content:"\\2713";display:inline-block;margin-left:.45em;padding:0 .35em;' +
        'border-radius:1em;background:#167343;color:#fff;font-size:.8em;font-weight:700;line-height:1.5}'
    );
  }
  if (!doc.getElementById('reading-meter')) {
    reglas.push(
      `#${ID_BARRA_SEGUIMIENTO}{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;gap:.75rem;` +
        'align-items:center;padding:.5rem 1rem;background:#0d3a52;color:#fff;font:600 .95rem/1.3 system-ui,sans-serif}',
      `#${ID_BARRA_SEGUIMIENTO} progress{flex:1;height:.6rem;accent-color:#f26a1b}`,
      `#${ID_BARRA_SEGUIMIENTO} output{min-width:3em;text-align:right;font-variant-numeric:tabular-nums}`,
      `body{padding-bottom:3rem}`
    );
  }
  const estilos = doc.createElement('style');
  estilos.id = ID_ESTILOS_SEGUIMIENTO;
  estilos.textContent = reglas.join('\n');
  doc.head.append(estilos);

  // Barra de avance para los documentos que no traen la suya.
  if (!doc.getElementById('reading-meter') && !doc.getElementById(ID_BARRA_SEGUIMIENTO)) {
    const barra = doc.createElement('div');
    barra.id = ID_BARRA_SEGUIMIENTO;
    barra.innerHTML =
      '<label for="seguimiento-meter">Avance</label>' +
      '<progress id="seguimiento-meter" max="100" value="0"></progress>' +
      '<output id="seguimiento-percent" for="seguimiento-meter">0%</output>';
    doc.body.append(barra);
  }
}

function marcarVista(seccion) {
  if (seccion.dataset.visto === 'true') return;
  seccion.dataset.visto = 'true';
  // Solo se ve si el documento no trae su propio ✓ (ver prepararDocumento).
  tituloDe(seccion).classList.add('seg-visto-titulo');
  const aviso = seccion.ownerDocument.createElement('span');
  aviso.className = 'seg-sr';
  aviso.textContent = ' · Visto';
  tituloDe(seccion).append(aviso);
}

function mostrarAvance(doc, vistas, total) {
  const porcentaje = total > 0 ? Math.round((vistas / total) * 100) : 0;
  const barra = doc.getElementById('reading-meter') ?? doc.getElementById('seguimiento-meter');
  const texto = doc.getElementById('reading-percent') ?? doc.getElementById('seguimiento-percent');
  if (barra) {
    barra.value = porcentaje;
    barra.setAttribute('aria-valuetext', `${vistas} de ${total} secciones vistas (${porcentaje} %)`);
  }
  if (texto) texto.textContent = `${porcentaje}%`;
}

/* ---------- Avance guardado (navegador y API) ---------- */

function claveLocal(contexto) {
  return `seguimiento-documento-${contexto.idUsuario ?? 'anonimo'}-${contexto.idRecurso ?? 'sin-id'}`;
}

function leerAvanceLocal(contexto) {
  try {
    const guardado = JSON.parse(localStorage.getItem(claveLocal(contexto)) || '[]');
    return Array.isArray(guardado) ? guardado.map(Number).filter(Number.isFinite) : [];
  } catch (e) {
    return [];
  }
}

function guardarAvanceLocal(contexto, paginasVistas) {
  try {
    localStorage.setItem(claveLocal(contexto), JSON.stringify(paginasVistas));
  } catch (e) {
    // Sin almacenamiento disponible: se sigue con la API.
  }
}

/* ---------- Seguimiento ---------- */

function seguimiento_documento_html(iframe, contexto = {}) {
  detener_seguimiento_documento();

  let doc;
  let ventana;
  try {
    doc = iframe?.contentDocument;
    ventana = iframe?.contentWindow;
  } catch (e) {
    doc = null; // Otro origen: no se puede seguir.
  }
  if (!doc || !ventana) return;

  const secciones = seccionesDelDocumento(doc);
  // Sin secciones (p. ej. el documento aún no existe): no se inicia sesión.
  if (secciones.length === 0) return;

  const apiDisponible =
    typeof iniciarSeguimientoRecurso === 'function' && typeof guardarAvanceRecurso === 'function';

  prepararDocumento(doc);

  // Registro por sección, con la misma forma que las páginas del PDF.
  const registro = {};
  /** Secciones que quedaron vistas en esta sesión (no las restauradas). */
  const vistasEnSesion = new Set();
  // id numérico de la sección: "s4" -> 4. Las que no tienen número al final
  // de su id (p. ej. "bibliografia") usan su posición en el documento.
  const idNumerico = (seccion, indice) => {
    const coincidencia = /^s(\d+)$/.exec(seccion.id);
    return coincidencia ? Number(coincidencia[1]) : indice + 1;
  };
  secciones.forEach((seccion, indice) => {
    registro[indice + 1] = {
      pagina: idNumerico(seccion, indice),
      titulo: tituloDe(seccion).textContent.replace(/\s+/g, ' ').trim(),
      visitas: 0,
      segundos: 0,
      vista: 0,
    };
  });
  const numeroDePagina = new Map(
    Object.entries(registro).map(([numero, datos]) => [datos.pagina, Number(numero)])
  );

  // Párrafos de cada sección y de cada caso (para marcarlos también).
  const casos = secciones.flatMap((seccion) => [...seccion.querySelectorAll('details.case')]);
  const parrafos = new Map([...secciones, ...casos].map((s) => [s, parrafosDe(s)]));
  const parrafosVistos = new Set();

  let seccionActual = null; // número de sección (1..n) abierta, o null
  let inicioTiempo = null;

  function numeroSeccionAbierta() {
    const indice = secciones.findIndex(estaAbierta);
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

  function totalVistas() {
    return Object.values(registro).filter((datos) => datos.vista).length;
  }

  function datosAvance() {
    pausarTiempo();
    // Solo las secciones con actividad en esta sesión (abiertas, con tiempo de
    // lectura o vistas ahora); las que no se tocaron no se envían en 0. Las
    // vistas en sesiones anteriores ya están guardadas y cuentan en paginas_distintas.
    const paginas = Object.fromEntries(
      Object.entries(registro)
        .filter(([numero, datos]) => datos.visitas > 0 || datos.segundos >= 0.05 || vistasEnSesion.has(Number(numero)))
        .map(([numero, datos]) => [
          numero,
          { ...datos, segundos: Math.round(datos.segundos * 10) / 10 },
        ])
    );
    iniciarTiempo();

    const total = secciones.length;
    const vistas = totalVistas();
    return {
      total_paginas: total,
      paginas_distintas: vistas,
      porcentaje: Math.round((vistas / total) * 100),
      paginas,
      vista_completa: vistas === total ? '1' : '0',
    };
  }

  function guardarAvance(finalizada = false, forzar = false) {
    if (!apiDisponible || !contexto.idSesion) return;
    // Con la pestaña oculta no se envían avances, salvo el último estado
    // al ocultarla (forzar) y el cierre (finalizada).
    if (document.hidden && !finalizada && !forzar) return;
    guardarAvanceRecurso(contexto.idSesion, { ...datosAvance(), finalizada });
  }

  function actualizarVista() {
    mostrarAvance(doc, totalVistas(), secciones.length);
    guardarAvanceLocal(
      contexto,
      Object.values(registro)
        .filter((datos) => datos.vista)
        .map((datos) => datos.pagina)
    );
  }

  /** Marca como vistas las secciones de una lista de páginas (avance restaurado). */
  function restaurar(paginasVistas) {
    let cambio = false;
    for (const pagina of paginasVistas) {
      const numero = numeroDePagina.get(pagina);
      if (!numero || registro[numero].vista) continue;
      registro[numero].vista = 1;
      marcarVista(secciones[numero - 1]);
      cambio = true;
    }
    if (cambio) actualizarVista();
    return cambio;
  }

  /** Límites visibles de la pantalla del documento (sin la cabecera fija ni la barra). */
  function limitesVisibles() {
    const cabecera = doc.querySelector('.site-head');
    const barra =
      doc.querySelector('.reading-progress') ?? doc.getElementById(ID_BARRA_SEGUIMIENTO);
    const arriba = Math.max(0, cabecera?.getBoundingClientRect().bottom ?? 0);
    const abajo = Math.min(ventana.innerHeight, barra?.getBoundingClientRect().top ?? ventana.innerHeight);
    return { arriba, abajo: abajo > arriba ? abajo : ventana.innerHeight };
  }

  /** Un párrafo cuenta como visto cuando su final pasa por la pantalla. */
  function revisarLectura() {
    const { arriba, abajo } = limitesVisibles();
    for (const lista of parrafos.values()) {
      for (const nodo of lista) {
        if (parrafosVistos.has(nodo)) continue;
        // Dentro de una sección o caso cerrado no cuenta: el contenido de un
        // <details> cerrado puede seguir teniendo tamaño (p. ej. con animación).
        if (nodo.closest('details:not([open]), [hidden]')) continue;
        const rect = nodo.getBoundingClientRect();
        if (rect.height <= 0) continue;
        if (rect.bottom > arriba && rect.bottom <= abajo) parrafosVistos.add(nodo);
      }
    }

    // Casos: solo la marca ✓ (no son páginas para la API).
    casos.forEach((caso) => {
      const lista = parrafos.get(caso);
      const visto = lista.length === 0 ? caso.open : lista.every((n) => parrafosVistos.has(n));
      if (visto) marcarVista(caso);
    });

    let nuevas = false;
    secciones.forEach((seccion, indice) => {
      const datos = registro[indice + 1];
      if (datos.vista) return;
      const lista = parrafos.get(seccion);
      const vista = lista.length === 0 ? estaAbierta(seccion) : lista.every((n) => parrafosVistos.has(n));
      if (!vista) return;
      datos.vista = 1;
      vistasEnSesion.add(indice + 1);
      marcarVista(seccion);
      nuevas = true;
    });
    if (nuevas) {
      actualizarVista();
      guardarAvance();
    }
  }

  // Revisión agrupada: como mucho una cada 100 ms mientras se desplaza.
  let revisionPendiente = null;
  function programarRevision() {
    if (revisionPendiente !== null) return;
    revisionPendiente = setTimeout(() => {
      revisionPendiente = null;
      revisarLectura();
    }, 100);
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

  function alInteractuar() {
    alCambiarSeccion();
    programarRevision();
  }

  function alCambiarVisibilidad() {
    if (document.hidden) {
      pausarTiempo();
      guardarAvance(false, true);
    } else {
      iniciarTiempo();
    }
  }

  // 1. Avance ya guardado en este navegador. Si la consulta del seguimiento
  //    (ps 122) ya respondió, manda la API: lo local se reemplaza por lo que
  //    ella trae (si no trae nada, queda vacío) para no enviar un avance ajeno.
  if (contexto.historialConsultado) {
    guardarAvanceLocal(contexto, Array.isArray(contexto.paginasVistas) ? contexto.paginasVistas : []);
  } else {
    restaurar(leerAvanceLocal(contexto));
  }
  mostrarAvance(doc, totalVistas(), secciones.length);

  // 2. Iniciar la sesión del recurso en la API y traer el avance guardado
  //    (p. ej. desde otro navegador). Lo que se restaura entra en el avance
  //    de esta sesión, así el documento puede completarse en varias visitas.
  if (apiDisponible) {
    iniciarSeguimientoRecurso({
      idSesion: contexto.idSesion,
      idUsuario: contexto.idUsuario,
      idCurso: contexto.idCurso,
      idRecurso: contexto.idRecurso,
    });
  }
  // Secciones vistas según la consulta del seguimiento (ps 122, `paginas_vistas`).
  const paginasGuardadas = Array.isArray(contexto.paginasVistas)
    ? contexto.paginasVistas.map(Number).filter(Number.isFinite)
    : [];
  if (restaurar(paginasGuardadas)) guardarAvance();

  // 3. Detectar la apertura de secciones y el recorrido del texto.
  const observador = new MutationObserver(alInteractuar);
  secciones.forEach((seccion) => {
    const boton = seccion.querySelector('.acc-btn');
    if (boton) observador.observe(boton, { attributes: true, attributeFilter: ['aria-expanded'] });
  });
  // `toggle` no burbujea: se escucha en captura para los <details>.
  doc.addEventListener('toggle', alInteractuar, true);
  // `scroll` no burbujea: en captura se recibe también el de contenedores internos.
  doc.addEventListener('scroll', programarRevision, { capture: true, passive: true });
  ventana.addEventListener('resize', programarRevision, { passive: true });
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  const intervalo = setInterval(() => guardarAvance(), INTERVALO_AVANCE_DOCUMENTO_MS);

  // La primera sección puede venir abierta al cargar el documento.
  alCambiarSeccion();
  programarRevision();

  // 4. Cierre de la sesión (cierre del modal o paso a otro recurso).
  detenerSesionDocumento = () => {
    if (revisionPendiente !== null) clearTimeout(revisionPendiente);
    observador.disconnect();
    clearInterval(intervalo);
    try {
      doc.removeEventListener('toggle', alInteractuar, true);
      doc.removeEventListener('scroll', programarRevision, { capture: true });
      ventana.removeEventListener('resize', programarRevision);
    } catch (e) {
      // El iframe pudo haberse retirado antes; no es un error.
    }
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    pausarTiempo();
    guardarAvance(true);
  };
}
