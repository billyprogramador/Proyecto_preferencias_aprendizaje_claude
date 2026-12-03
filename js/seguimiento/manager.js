/**
 * Comunicación del seguimiento de recursos con la API.
 *
 * Script clásico (sin módulos): se carga en el visor PDF
 * (lib/visor/web/viewer.html) y puede cargarse en otras plantillas.
 *
 * 1. iniciarSeguimientoRecurso(): registra la sesión al abrir el recurso.
 *    { "id_sesion": "<uuid>", "id_curso": "2", "id_recurso": "1", "finalizada": "0" }
 * 2. guardarAvanceRecurso(): guarda el avance de la visualización usando
 *    el id_sesion iniciado. Espera a que termine el inicio para que la API
 *    reciba siempre primero la sesión y después su avance.
 */

/**
 * Endpoint único de seguimiento: recibe tanto el inicio de sesión como los
 * avances. Pendiente: escribir aquí la URL de la API.
 */
const API_URL_SEGUIMIENTO = '';

/** Promesa del inicio de cada sesión: id_sesion -> Promise<boolean|null>. */
const iniciosSeguimiento = new Map();

/** POST JSON a la API. Nunca lanza: devuelve true/false (respuesta) o null (no enviado). */
function enviarJsonSeguimiento(url, cuerpo) {
  if (!url) {
    console.warn('Seguimiento: falta configurar la URL de la API en js/seguimiento/manager.js.');
    return Promise.resolve(null);
  }

  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
    // Permite que el último envío termine aunque el modal se cierre
    // y el iframe del visor se destruya.
    keepalive: true,
  })
    .then((respuesta) => {
      if (!respuesta.ok) {
        console.error('Seguimiento: la API respondió', respuesta.status, url);
      }
      return respuesta.ok;
    })
    .catch((error) => {
      console.error('Seguimiento: error al enviar a la API.', url, error);
      return false;
    });
}

function datosFaltantes(datos) {
  return Object.entries(datos)
    .filter(([, valor]) => valor === null || valor === undefined || valor === '')
    .map(([nombre]) => nombre);
}

/**
 * Inicia el seguimiento de un recurso (una vez por sesión).
 * @param {object} datos
 * @param {string} datos.idSesion   uuid generado al abrir el recurso
 * @param {string|number} datos.idCurso
 * @param {string|number} datos.idRecurso
 * @returns {Promise<boolean|null>}
 */
function iniciarSeguimientoRecurso({ idSesion, idCurso, idRecurso } = {}) {
  const faltantes = datosFaltantes({ idSesion, idCurso, idRecurso });
  if (faltantes.length > 0) {
    console.warn('Seguimiento: no se inicia la sesión, faltan datos:', faltantes.join(', '));
    return Promise.resolve(null);
  }
  if (iniciosSeguimiento.has(idSesion)) {
    return iniciosSeguimiento.get(idSesion);
  }

  const inicio = enviarJsonSeguimiento(API_URL_SEGUIMIENTO, {
    id_sesion: String(idSesion),
    id_curso: String(idCurso),
    id_recurso: String(idRecurso),
    finalizada: '0',
  });
  iniciosSeguimiento.set(idSesion, inicio);
  return inicio;
}

/**
 * Guarda el avance de la visualización de una sesión ya iniciada.
 * @param {string} idSesion
 * @param {object} avance  datos del avance (se envían tal cual junto al id_sesion)
 * @param {boolean} [avance.finalizada]
 * @returns {Promise<boolean|null>}
 */
function guardarAvanceRecurso(idSesion, avance = {}) {
  if (!idSesion) return Promise.resolve(null);

  const inicio = iniciosSeguimiento.get(idSesion) ?? Promise.resolve(null);
  const cuerpo = {
    ...avance,
    id_sesion: String(idSesion),
    finalizada: avance.finalizada ? '1' : '0',
  };

  return inicio.then(() => enviarJsonSeguimiento(API_URL_SEGUIMIENTO, cuerpo));
}
