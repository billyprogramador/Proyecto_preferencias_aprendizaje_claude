/**
 * Seguimiento del multimedia interactivo de cada tema
 * (contenido/tema-N/actividad/index.html).
 *
 * El multimedia guarda su propio avance en localStorage, en la clave
 * `<RECURSO>-avance`, con este formato:
 *   { seen: { d1: 1, d2: 1, ... }, tabs: { d3: ['d3-tab1', ...] }, last: 4 }
 *   seen -> diapositivas abiertas; tabs -> pestañas/contenidos vistos de cada
 *   una; last -> índice (desde 0) de la última diapositiva abierta.
 * Una diapositiva cuenta como VISTA cuando se abrió y se vieron todas sus
 * pestañas o contenidos (la misma regla que muestra el propio multimedia).
 *
 * La plantilla no modifica el multimedia: es del mismo origen, así que
 *   1. antes de cargarlo, toma el avance guardado en la API (lo entrega la
 *      consulta del seguimiento, ps 122: `avance_multimedia`), lo combina con
 *      el de este navegador y lo deja en esa clave: el multimedia lo muestra
 *      como suyo (también en otro navegador);
 *   2. después lee esa clave cuando cambia y envía el avance a la API (ps 123):
 *      total_diapositivas, diapositivas_vistas, ultima_diapositiva (desde 1),
 *      porcentaje, multimedia_completado (1 desde el 90 %) y avance (el JSON).
 *
 * La clave se toma del `var RECURSO = "..."` del propio multimedia; también
 * puede indicarse en course-config (resources.multimedia.storageKey). Un
 * multimedia sin esa variable (p. ej. un ejemplo provisional) no tiene seguimiento.
 *
 * - seguimiento_multimedia(iframe, src, contexto): prepara el avance, carga el
 *   multimedia en el iframe e inicia el seguimiento.
 *   `contexto`: { idSesion, idUsuario, idCurso, idRecurso, storageKey?, avanceGuardado?, historialConsultado? }
 *   (`avanceGuardado`: el `avance_multimedia` del ps 122, objeto o texto JSON;
 *   con `historialConsultado` la API reemplaza lo guardado en el navegador).
 * - detener_seguimiento_multimedia(): guarda el avance final (finalizada = 1).
 */
const UMBRAL_MULTIMEDIA_COMPLETO = 90;
/** Cada cuánto se revisa la clave por si el evento `storage` no llegó. */
const REVISION_MULTIMEDIA_MS = 5000;
/** Espera tras un cambio antes de enviarlo (agrupa varios cambios seguidos). */
const RETARDO_ENVIO_MULTIMEDIA_MS = 1500;

/** Libera la sesión de multimedia en curso (null si no hay ninguna). */
let detenerSesionMultimedia = null;

function detener_seguimiento_multimedia() {
  if (detenerSesionMultimedia) {
    detenerSesionMultimedia();
    detenerSesionMultimedia = null;
  }
}

/* ---------- Avance guardado ---------- */

/** Deja el avance con el formato del multimedia, descartando lo que no corresponda. */
function normalizarAvanceMultimedia(valor) {
  let datos = valor;
  if (typeof datos === 'string') {
    try {
      datos = JSON.parse(datos);
    } catch {
      datos = null;
    }
  }
  const avance = { seen: {}, tabs: {}, last: 0 };
  if (!datos || typeof datos !== 'object') return avance;

  if (datos.seen && typeof datos.seen === 'object') {
    Object.keys(datos.seen).forEach((id) => {
      if (datos.seen[id]) avance.seen[id] = 1;
    });
  }
  if (datos.tabs && typeof datos.tabs === 'object') {
    Object.entries(datos.tabs).forEach(([id, lista]) => {
      if (Array.isArray(lista)) avance.tabs[id] = [...new Set(lista.filter((tab) => typeof tab === 'string'))];
    });
  }
  avance.last = Math.max(0, Number.parseInt(datos.last, 10) || 0);
  return avance;
}

/** Une dos avances: lo visto en cualquiera de los dos queda visto. */
function combinarAvancesMultimedia(local, remoto) {
  const avance = normalizarAvanceMultimedia(local);
  const otro = normalizarAvanceMultimedia(remoto);
  Object.keys(otro.seen).forEach((id) => {
    avance.seen[id] = 1;
  });
  Object.entries(otro.tabs).forEach(([id, lista]) => {
    avance.tabs[id] = [...new Set([...(avance.tabs[id] ?? []), ...lista])];
  });
  // Se conserva la última diapositiva de este navegador; si no hay, la de la API.
  if (!avance.last) avance.last = otro.last;
  return avance;
}

function avanceTieneDatos(avance) {
  return Object.keys(avance.seen).length > 0 || Object.keys(avance.tabs).length > 0;
}

/** Clave de localStorage del multimedia: la indicada o la de su `var RECURSO`. */
async function claveAvanceMultimedia(src, claveIndicada) {
  if (claveIndicada) return claveIndicada;
  try {
    const respuesta = await fetch(src, { cache: 'no-cache' });
    if (!respuesta.ok) return null;
    const html = await respuesta.text();
    const recurso = html.match(/\bvar\s+RECURSO\s*=\s*["']([^"']+)["']/);
    return recurso ? `${recurso[1]}-avance` : null;
  } catch {
    return null;
  }
}

function leerLocalMultimedia(clave) {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribirLocalMultimedia(clave, valor) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* sin almacenamiento: el multimedia empezará sin avance */
  }
}

/**
 * Prepara en localStorage el avance de esta persona antes de cargar el
 * multimedia. La clave del multimedia no distingue personas: se anota de
 * quién es el avance guardado y, si es de otra persona, no se usa.
 */
function prepararAvanceMultimedia(clave, contexto) {
  const claveDueno = `${clave}-seguimiento-usuario`;
  const usuario = contexto.idUsuario == null ? '' : String(contexto.idUsuario);
  // Sin saber quién es la persona no se toca el avance guardado.
  if (!usuario) return;
  const dueno = leerLocalMultimedia(claveDueno);
  // Si la consulta del seguimiento (ps 122) ya respondió, manda la API: sin
  // historial el multimedia empieza en blanco, aunque el navegador tenga avance.
  const local = !contexto.historialConsultado && (dueno === null || dueno === usuario)
    ? leerLocalMultimedia(clave)
    : null;

  const guardado = contexto.avanceGuardado;
  const remoto = guardado === null || guardado === undefined || guardado === '' ? null : guardado;

  const avance = combinarAvancesMultimedia(local, remoto);
  if (avanceTieneDatos(avance) || local !== null) {
    escribirLocalMultimedia(clave, JSON.stringify(avance));
  } else {
    try {
      localStorage.removeItem(clave);
    } catch {
      /* sin almacenamiento */
    }
  }
  escribirLocalMultimedia(claveDueno, usuario);
}

/* ---------- Seguimiento ---------- */

/**
 * @param {HTMLIFrameElement} iframe  iframe del visor (aún sin cargar)
 * @param {string} src  ruta del multimedia
 * @param {{idSesion: string, idUsuario: string|number|null, idCurso: string|number,
 *          idRecurso: string|number|null, storageKey?: string}} contexto
 */
async function seguimiento_multimedia(iframe, src, contexto = {}) {
  detener_seguimiento_multimedia();

  let activo = true;
  let liberar = () => {};
  detenerSesionMultimedia = () => {
    activo = false;
    liberar();
  };

  const cargar = () => {
    if (iframe.isConnected && !iframe.getAttribute('src')) iframe.setAttribute('src', src);
  };

  const clave = await claveAvanceMultimedia(src, contexto.storageKey);
  if (!activo) return;
  if (!clave) {
    // Sin clave de avance no hay qué seguir (p. ej. un multimedia provisional).
    cargar();
    return;
  }

  prepararAvanceMultimedia(clave, contexto);

  const apiDisponible =
    typeof iniciarSeguimientoRecurso === 'function' && typeof guardarAvanceRecurso === 'function';

  /** Diapositivas y sus pestañas/contenidos, leídos del multimedia una vez cargado. */
  let estructura = null;
  let ultimoEnviado = null;
  let envioPendiente = null;

  function leerEstructura() {
    const doc = iframe.contentDocument;
    if (!doc) return null;
    const diapositivas = [...doc.querySelectorAll('.slide')]
      .filter((diapositiva) => diapositiva.id)
      .map((diapositiva) => ({
        id: diapositiva.id,
        pestanas: [...diapositiva.querySelectorAll('[role=tab], [data-pop][id]')].map((tab) => tab.id),
      }));
    return diapositivas.length > 0 ? diapositivas : null;
  }

  function datosAvance() {
    const avance = normalizarAvanceMultimedia(leerLocalMultimedia(clave));
    const vistas = estructura.filter(({ id, pestanas }) => {
      if (!avance.seen[id]) return false;
      const vistasDeEsta = avance.tabs[id] ?? [];
      return pestanas.every((tab) => vistasDeEsta.includes(tab));
    }).length;
    const total = estructura.length;
    const porcentaje = Math.round((vistas / total) * 10000) / 100;
    return {
      ps: PS_AVANCE_MULTIMEDIA,
      total_diapositivas: total,
      diapositivas_vistas: vistas,
      ultima_diapositiva: Math.min(total, avance.last + 1),
      porcentaje,
      multimedia_completado: porcentaje >= UMBRAL_MULTIMEDIA_COMPLETO ? '1' : '0',
      avance,
    };
  }

  function guardarAvance(finalizada = false, forzar = false) {
    if (!apiDisponible || !estructura || !contexto.idSesion) return;
    if (document.hidden && !finalizada && !forzar) return;
    const datos = datosAvance();
    const firma = JSON.stringify(datos);
    // Sin cambios no se reenvía, salvo el cierre.
    if (!finalizada && firma === ultimoEnviado) return;
    ultimoEnviado = firma;
    guardarAvanceRecurso(contexto.idSesion, { ...datos, finalizada });
  }

  function programarEnvio() {
    if (envioPendiente !== null) return;
    envioPendiente = setTimeout(() => {
      envioPendiente = null;
      guardarAvance();
    }, RETARDO_ENVIO_MULTIMEDIA_MS);
  }

  function alCambiarAlmacenamiento(evento) {
    if (evento.key === clave) programarEnvio();
  }

  function alCambiarVisibilidad() {
    if (document.hidden) guardarAvance(false, true);
  }

  function alCargar() {
    if (!activo) return;
    estructura = leerEstructura();
    if (!estructura) return; // no es un multimedia con diapositivas
    guardarAvance();
  }

  if (apiDisponible) {
    iniciarSeguimientoRecurso({
      idSesion: contexto.idSesion,
      idUsuario: contexto.idUsuario,
      idCurso: contexto.idCurso,
      idRecurso: contexto.idRecurso,
    });
  }

  iframe.addEventListener('load', alCargar);
  // El multimedia escribe en localStorage desde su propia página: aquí llega el evento `storage`.
  window.addEventListener('storage', alCambiarAlmacenamiento);
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  const revision = setInterval(() => guardarAvance(), REVISION_MULTIMEDIA_MS);

  liberar = () => {
    if (envioPendiente !== null) clearTimeout(envioPendiente);
    clearInterval(revision);
    iframe.removeEventListener('load', alCargar);
    window.removeEventListener('storage', alCambiarAlmacenamiento);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    guardarAvance(true);
  };

  cargar();
}
