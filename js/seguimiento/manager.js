/**
 * Comunicación del seguimiento de recursos con la API.
 *
 * Script clásico (sin módulos): se carga en index.html después de
 * js/seguimiento/credenciales.js.
 *
 * 1. iniciarSeguimientoRecurso(): registra la sesión al abrir el recurso.
 *    { "id_sesion": "<uuid>", "id_usuario": "15", "id_curso": "2", "id_recurso": "1", "finalizada": "0" }
 *    El id_usuario y el id_curso los envía el LMS (ver js/ui/resource-viewer.js).
 * 2. guardarAvanceRecurso(): guarda el avance de la visualización usando
 *    el id_sesion iniciado. Espera a que termine el inicio para que la API
 *    reciba siempre primero la sesión y después su avance.
 */

/**
 * Endpoint único de seguimiento: recibe tanto el inicio de sesión como los
 * avances. Pendiente: escribir aquí la URL de la API.
 */
const API_URL_SEGUIMIENTO = 'https://unabdigital.unab.edu.co/UNABVirtualAPI_seguimientoLMS/api/';

/** Códigos `ps` de la API: inicio de sesión y avance de cada tipo de recurso. */
const PS_INICIO_SESION = 119;
const PS_AVANCE_DOCUMENTO = 120;
const PS_AVANCE_VIDEO = 121;
const PS_CONSULTA_SEGUIMIENTO = 122;
/** ps 123 queda reservado para el avance del multimedia. */
const PS_CONSULTA_AVANCE_RECURSO = 124;

/** Envíos a la API aún en curso (para consultar el avance después de guardarlo). */
const enviosPendientes = new Set();

function registrarEnvio(promesa) {
  enviosPendientes.add(promesa);
  promesa.finally(() => enviosPendientes.delete(promesa));
  return promesa;
}

/** Resuelve cuando terminan todos los envíos en curso (nunca falla). */
function esperarEnviosSeguimiento() {
  return Promise.allSettled([...enviosPendientes]);
}

/**
 * Credenciales de la API (correo, session, _token1, _token2).
 * Se definen en js/seguimiento/credenciales.js, archivo excluido del
 * repositorio (plantilla: credenciales.example.js), que debe cargarse
 * antes que este script.
 */
function credencialesSeguimiento() {
  const credenciales = window.CREDENCIALES_SEGUIMIENTO;
  if (!credenciales) {
    console.warn('Seguimiento: falta js/seguimiento/credenciales.js (ver credenciales.example.js).');
    return {};
  }
  return { ...credenciales };
}

/** Promesa del inicio de cada sesión: id_sesion -> Promise<boolean|null>. */
const iniciosSeguimiento = new Map();
/** Datos de cada sesión iniciada: id_sesion -> { idUsuario, idCurso, idRecurso } (se envían en cada avance). */
const datosSesion = new Map();

/**
 * Convierte el cuerpo a formulario (application/x-www-form-urlencoded),
 * el formato que espera la API (lo lee como $_POST).
 * Los valores que son objetos (p. ej. el detalle de páginas o secciones)
 * se envían como texto JSON en su campo.
 */
function aFormularioSeguimiento(cuerpo) {
  const formulario = new URLSearchParams();
  Object.entries(cuerpo).forEach(([campo, valor]) => {
    if (valor === null || valor === undefined) return;
    formulario.append(campo, typeof valor === 'object' ? JSON.stringify(valor) : String(valor));
  });
  return formulario;
}

/** POST (formulario) a la API. Nunca lanza: devuelve true/false (respuesta) o null (no enviado). */
function enviarJsonSeguimiento(url, cuerpo) {
  return solicitudSeguimiento(url, cuerpo).then((resultado) => (resultado ? resultado.ok : resultado));
}

/**
 * POST (formulario) a la API. Nunca lanza.
 * @returns {Promise<{ok: boolean, contenido: unknown}|null|false>}
 *          { ok, contenido } con la respuesta (JSON si se puede leer),
 *          false si falló la red y null si no se envió.
 */
function solicitudSeguimiento(url, cuerpo) {
  if (!url) {
    console.warn('Seguimiento: falta configurar la URL de la API en js/seguimiento/manager.js.');
    return Promise.resolve(null);
  }

  return fetch(url, {
    method: 'POST',
    // Con URLSearchParams el navegador pone
    // Content-Type: application/x-www-form-urlencoded;charset=UTF-8
    body: aFormularioSeguimiento(cuerpo),
    // Permite que el último envío termine aunque el modal se cierre
    // y el iframe del visor se destruya.
    keepalive: true,
  })
    .then((respuesta) =>
      // La API puede rechazar los datos (p. ej. validar_datos_seguimiento)
      // respondiendo HTTP 200: se muestra en consola el cuerpo de la respuesta.
      respuesta.text().then((texto) => {
        let contenido = texto;
        try {
          contenido = JSON.parse(texto);
        } catch (e) {
          // No es JSON: se muestra el texto tal cual.
        }
        const registrar = respuesta.ok ? console.log : console.error;
        registrar('Seguimiento: respuesta de la API (ps ' + cuerpo.ps + ', HTTP ' + respuesta.status + '):', contenido);
        return { ok: respuesta.ok, contenido };
      })
    )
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
 * @param {string|number} datos.idUsuario  id de la persona en el LMS
 * @param {string|number} datos.idCurso
 * @param {string|number} datos.idRecurso
 * @returns {Promise<boolean|null>}
 */
function iniciarSeguimientoRecurso({ idSesion, idUsuario, idCurso, idRecurso } = {}) {
  const faltantes = datosFaltantes({ idSesion, idUsuario, idCurso, idRecurso });
  if (faltantes.length > 0) {
    console.warn('Seguimiento: no se inicia la sesión, faltan datos:', faltantes.join(', '));
    return Promise.resolve(null);
  }
  if (iniciosSeguimiento.has(idSesion)) {
    return iniciosSeguimiento.get(idSesion);
  }

  const inicio = enviarJsonSeguimiento(API_URL_SEGUIMIENTO, {
    id_sesion: String(idSesion),
    id_usuario: String(idUsuario),
    id_curso: String(idCurso),
    id_recurso: String(idRecurso),
    ps: PS_INICIO_SESION,
    finalizada: '0',
    ...credencialesSeguimiento(),
  });
  registrarEnvio(inicio);
  iniciosSeguimiento.set(idSesion, inicio);
  datosSesion.set(idSesion, {
    idUsuario: String(idUsuario),
    idCurso: String(idCurso),
    idRecurso: String(idRecurso),
  });
  return inicio;
}

/**
 * Guarda el avance de la visualización de una sesión ya iniciada.
 * @param {string} idSesion
 * El id_usuario, el id_curso y el id_recurso se toman de la sesión iniciada
 * (o de avance.id_usuario / avance.id_curso / avance.id_recurso si se pasan).
 * @param {object} avance  datos del avance (se envían tal cual junto al id_sesion, id_usuario, id_curso e id_recurso)
 * @param {boolean} [avance.finalizada]
 * @param {number} [avance.ps]  código de avance de la API (por defecto el del documento, 120)
 * @returns {Promise<boolean|null>}
 */
function guardarAvanceRecurso(idSesion, avance = {}) {
  if (!idSesion) return Promise.resolve(null);

  const inicio = iniciosSeguimiento.get(idSesion) ?? Promise.resolve(null);
  const sesion = datosSesion.get(idSesion) ?? {};
  const idUsuario = avance.id_usuario ?? sesion.idUsuario;
  const idCurso = avance.id_curso ?? sesion.idCurso;
  const idRecurso = avance.id_recurso ?? sesion.idRecurso;
  const faltantes = datosFaltantes({ id_usuario: idUsuario, id_curso: idCurso, id_recurso: idRecurso });
  if (faltantes.length > 0) {
    console.warn('Seguimiento: no se guarda el avance, faltan datos de la sesión', idSesion, faltantes.join(', '));
    return Promise.resolve(null);
  }
  // `ps` indica a la API dónde guardar el avance:
  // 120 = documento (preferencias_seguimientoPDF), 121 = video (preferencias_seguimientoVideo).
  const { ps = PS_AVANCE_DOCUMENTO, ...datosAvance } = avance;
  const cuerpo = {
    ...datosAvance,
    id_sesion: String(idSesion),
    id_usuario: String(idUsuario),
    id_curso: String(idCurso),
    id_recurso: String(idRecurso),
    finalizada: avance.finalizada ? '1' : '0',
    ...credencialesSeguimiento(),
    ps,
  };

  return registrarEnvio(inicio.then(() => enviarJsonSeguimiento(API_URL_SEGUIMIENTO, cuerpo)));
}

/**
 * Consulta los recursos que la persona ya completó en el curso (ps 122).
 * Espera antes a que terminen los envíos en curso, para que la API
 * responda con el último avance guardado.
 * @param {string|number} idCurso
 * @param {string|number} idUsuario  id de la persona en el LMS
 * @returns {Promise<unknown|null>} respuesta de la API o null si no se pudo consultar
 */
function consultarSeguimientoCurso(idCurso, idUsuario) {
  const faltantes = datosFaltantes({ id_curso: idCurso, id_usuario: idUsuario });
  if (faltantes.length > 0) {
    console.warn('Seguimiento: no se consulta el avance, faltan datos del LMS:', faltantes.join(', '));
    return Promise.resolve(null);
  }
  return esperarEnviosSeguimiento()
    .then(() =>
      solicitudSeguimiento(API_URL_SEGUIMIENTO, {
        id_usuario: String(idUsuario),
        id_curso: String(idCurso),
        ...credencialesSeguimiento(),
        ps: PS_CONSULTA_SEGUIMIENTO,
      })
    )
    .then((resultado) => (resultado && resultado.ok ? resultado.contenido : null));
}

/**
 * Consulta el avance guardado de un recurso de la persona (ps 124), para
 * restaurarlo al abrirlo (p. ej. en otro navegador).
 * Documento: la API responde { ..., paginas_vistas: [1, 2, 5] }.
 * @param {object} datos
 * @param {string|number} datos.idUsuario
 * @param {string|number} datos.idCurso
 * @param {string|number} datos.idRecurso
 * @returns {Promise<unknown|null>} respuesta de la API o null si no se pudo consultar
 */
function consultarAvanceRecurso({ idUsuario, idCurso, idRecurso } = {}) {
  const faltantes = datosFaltantes({ id_usuario: idUsuario, id_curso: idCurso, id_recurso: idRecurso });
  if (faltantes.length > 0) {
    console.warn('Seguimiento: no se consulta el avance del recurso, faltan datos:', faltantes.join(', '));
    return Promise.resolve(null);
  }
  return solicitudSeguimiento(API_URL_SEGUIMIENTO, {
    id_usuario: String(idUsuario),
    id_curso: String(idCurso),
    id_recurso: String(idRecurso),
    ...credencialesSeguimiento(),
    ps: PS_CONSULTA_AVANCE_RECURSO,
  }).then((resultado) => (resultado && resultado.ok ? resultado.contenido : null));
}
