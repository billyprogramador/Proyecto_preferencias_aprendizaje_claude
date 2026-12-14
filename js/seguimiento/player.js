/**
 * Seguimiento del reproductor de video de Vimeo (Vimeo Player SDK).
 *
 * Un video puede estar dividido en partes. Una apertura del recurso es UNA
 * sesión, aunque se vean varias partes; cada parte lleva su propio registro.
 * Un video sin dividir es simplemente un video de una parte: se sigue igual.
 *
 * - seguimiento_reproductor_video(idIframe, contexto): inicia el seguimiento.
 *   `contexto`: { idSesion, idUsuario, idCurso, idRecurso,
 *                 partes: [{ parte: 1, idVideo: '1234' }, ...], parteInicial,
 *                 partesCompletadas: [2], alCambiarEstado(estado) }
 *   `partesCompletadas`: las ya completadas según la consulta del seguimiento
 *   (ps 122, campo `partes_completadas` del video).
 *   `alCambiarEstado` recibe { completadas: [1, 3] } cuando cambia qué partes
 *   están completas (las de antes más las de esta sesión).
 * - cambiar_parte_video(numero, iframe): la persona eligió otra parte; guarda
 *   la que estaba y sigue la nueva en el iframe que la muestra.
 * - detener_seguimiento_video(): guarda el avance final (finalizada = 1)
 *   y libera el reproductor y sus listeners.
 *
 * Con la API (js/seguimiento/manager.js), ps 121, tabla
 * preferencias_seguimientoVideoPartes:
 *   { evento, partes: [{ parte, id_video, duracion_video, segundos_reproducidos,
 *     posicion_actual, posicion_maxima, porcentaje_alcanzado,
 *     velocidad_reproduccion, velocidad_maxima, cant_play, cant_pausa,
 *     cant_saltos, parte_completada }] }
 *   Solo van las partes con datos en esta sesión. El porcentaje del video y si
 *   está completo los calcula la API al consultar (ps 122), juntando las sesiones.
 *
 * Se guarda en cada play, pausa, salto, fin de parte, cambio de parte y cada
 * 60 s. Al ocultar la pestaña del navegador se guarda el último estado sin
 * finalizar y se pausan los envíos; se finaliza al cerrar el modal o pasar a
 * otro recurso. Cada acción se emite además como evento `seguimiento:video`.
 */
let player = null;
/** Guarda el avance final de la sesión de video en curso. */
let finalizarSesionVideo = null;
/** Cambia la parte seguida en la sesión en curso (null si no hay sesión). */
let cambiarParteSesionVideo = null;
/** Guardado periódico mientras el video está abierto. */
let intervaloAvanceVideo = null;

const INTERVALO_AVANCE_VIDEO_MS = 60000;
const EVENTOS_REPRODUCTOR_VIDEO = ['play', 'pause', 'seeked', 'ended', 'timeupdate', 'playbackratechange'];

/** Quita los listeners del reproductor (y lo destruye al cerrar). */
function soltarReproductorVideo(destruir) {
  if (!player) return;
  try {
    EVENTOS_REPRODUCTOR_VIDEO.forEach((evento) => player.off(evento));
    if (destruir) player.destroy();
  } catch (e) {
    // El iframe pudo haberse retirado del DOM antes; no es un error.
  }
  player = null;
}

function detener_seguimiento_video() {
  if (intervaloAvanceVideo) {
    clearInterval(intervaloAvanceVideo);
    intervaloAvanceVideo = null;
  }
  if (finalizarSesionVideo) {
    finalizarSesionVideo();
    finalizarSesionVideo = null;
  }
  cambiarParteSesionVideo = null;
  soltarReproductorVideo(true);
}

/**
 * La persona eligió otra parte del video.
 * @param {number} numero  parte elegida (desde 1)
 * @param {HTMLIFrameElement} iframe  iframe que ahora muestra esa parte
 */
function cambiar_parte_video(numero, iframe) {
  if (cambiarParteSesionVideo) cambiarParteSesionVideo(numero, iframe);
}

/** Id del video en Vimeo a partir de su URL (player.vimeo.com/video/123 o vimeo.com/123). */
function idVideoVimeo(url) {
  const encontrado = String(url || '').match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return encontrado ? encontrado[1] : '';
}

function seguimiento_reproductor_video(idIframe, contexto = {}) {
  const iframeInicial = document.getElementById(idIframe);
  if (!iframeInicial) return;
  if (!window.Vimeo) {
    console.warn('Seguimiento: no se cargó el SDK de Vimeo (https://player.vimeo.com/api/player.js); el video no se sigue.');
    return;
  }

  // Evita reproductores/listeners duplicados al reabrir el video.
  detener_seguimiento_video();

  const partes = Array.isArray(contexto.partes) && contexto.partes.length > 0
    ? contexto.partes
    : [{ parte: 1, idVideo: idVideoVimeo(iframeInicial.src) }];
  const MAX_AVANCE_CONTINUO_S = 1.5;

  const redondear = (valor, decimales) => {
    const factor = 10 ** decimales;
    return Math.round((Number(valor) || 0) * factor) / factor;
  };

  /** Registro de cada parte en esta sesión. */
  const registros = new Map();
  function registroDe(numero) {
    if (!registros.has(numero)) {
      const definicion = partes.find((parte) => parte.parte === numero) ?? {};
      registros.set(numero, {
        parte: numero,
        idVideo: definicion.idVideo ?? '',
        duracion: 0,
        segundosReproducidos: 0,
        posicionActual: 0,
        posicionMaxima: 0,
        velocidadActual: 1,
        velocidadMaxima: 1,
        cantPlay: 0,
        cantPausa: 0,
        cantSaltos: 0,
        completada: false,
      });
    }
    return registros.get(numero);
  }

  let parteActual = partes.some((parte) => parte.parte === contexto.parteInicial)
    ? contexto.parteInicial
    : partes[0].parte;
  let reproduciendo = false;
  /** Partes completadas en sesiones anteriores (solo para la marca ✓). */
  const completadasAntes = new Set(
    (contexto.partesCompletadas ?? []).filter((numero) => partes.some((parte) => parte.parte === numero))
  );

  function avisarEstado() {
    if (typeof contexto.alCambiarEstado !== 'function') return;
    const completadas = new Set(completadasAntes);
    registros.forEach((registro) => {
      if (registro.completada) completadas.add(registro.parte);
    });
    contexto.alCambiarEstado({ completadas: [...completadas].sort((a, b) => a - b) });
  }

  const apiDisponible =
    typeof iniciarSeguimientoRecurso === 'function' && typeof guardarAvanceRecurso === 'function';

  // 1. Iniciar la sesión del recurso en la API.
  if (apiDisponible) {
    iniciarSeguimientoRecurso({
      idSesion: contexto.idSesion,
      idUsuario: contexto.idUsuario,
      idCurso: contexto.idCurso,
      idRecurso: contexto.idRecurso,
    });
  }

  function datosParte(registro) {
    const duracion = registro.duracion;
    return {
      parte: registro.parte,
      id_video: registro.idVideo,
      duracion_video: redondear(duracion, 2),
      segundos_reproducidos: redondear(registro.segundosReproducidos, 2),
      posicion_actual: redondear(Math.min(registro.posicionActual, duracion), 2),
      posicion_maxima: redondear(Math.min(registro.posicionMaxima, duracion), 2),
      porcentaje_alcanzado: redondear(Math.min(100, (registro.posicionMaxima / duracion) * 100), 2),
      velocidad_reproduccion: registro.velocidadActual,
      velocidad_maxima: registro.velocidadMaxima,
      cant_play: registro.cantPlay,
      cant_pausa: registro.cantPausa,
      cant_saltos: registro.cantSaltos,
      parte_completada: registro.completada ? '1' : '0',
    };
  }

  function guardarAvanceVideo(evento, finalizada = false, forzar = false) {
    if (!apiDisponible || !contexto.idSesion) return;
    // Con la pestaña del navegador oculta no se siguen enviando avances
    // (la persona no está en el recurso). Se envían igual el último estado
    // al ocultar (forzar) y el cierre (finalizada).
    if (document.hidden && !finalizada && !forzar) return;
    // La API rechaza duraciones menores a 1 s: una parte cuya duración aún no
    // entrega Vimeo no tiene avance que guardar.
    const conDatos = [...registros.values()].filter((registro) => registro.duracion >= 1);
    if (conDatos.length === 0) return;
    guardarAvanceRecurso(contexto.idSesion, {
      ps: typeof PS_AVANCE_VIDEO === 'number' ? PS_AVANCE_VIDEO : 121,
      evento,
      partes: conDatos.map(datosParte),
      finalizada,
    });
  }

  function emitir(tipo, extra = {}) {
    window.dispatchEvent(
      new CustomEvent('seguimiento:video', {
        detail: { ...contexto, tipo, parte: parteActual, ...registroDe(parteActual), ...extra },
      })
    );
    guardarAvanceVideo(tipo);
  }

  /** Conecta el reproductor de Vimeo al iframe de la parte actual. */
  function seguirIframe(iframe) {
    soltarReproductorVideo(false);
    reproduciendo = false;
    const actual = new Vimeo.Player(iframe);
    player = actual;
    const numero = parteActual;
    const registro = registroDe(numero);
    // Los eventos de un reproductor anterior (otra parte) se ignoran.
    const vigente = () => player === actual && parteActual === numero;

    actual.getDuration().then((duracion) => {
      if (vigente()) registro.duracion = duracion;
    }).catch(() => {});

    // Posición en tiempo real (sin llamadas a la API).
    actual.on('timeupdate', (data) => {
      if (!vigente()) return;
      const avance = data.seconds - registro.posicionActual;
      if (reproduciendo && avance > 0 && avance <= MAX_AVANCE_CONTINUO_S) {
        registro.segundosReproducidos += avance;
      }
      registro.posicionActual = data.seconds;
      if (data.seconds > registro.posicionMaxima) registro.posicionMaxima = data.seconds;
      if (data.duration >= 1) registro.duracion = data.duration;
    });

    // Cambio de velocidad de reproducción (0.5x, 1x, 1.5x, 2x...).
    function registrarVelocidad(velocidad) {
      if (!(velocidad > 0)) return;
      registro.velocidadActual = velocidad;
      if (velocidad > registro.velocidadMaxima) registro.velocidadMaxima = velocidad;
    }
    actual.getPlaybackRate().then((velocidad) => vigente() && registrarVelocidad(velocidad)).catch(() => {});
    actual.on('playbackratechange', (data) => {
      if (!vigente()) return;
      registrarVelocidad(data && data.playbackRate);
      emitir('velocidad', { velocidad: registro.velocidadActual });
    });

    // 2. Guardar avance en cada acción.
    actual.on('play', () => {
      if (!vigente()) return;
      reproduciendo = true;
      registro.cantPlay++;
      emitir('play');
    });

    actual.on('pause', () => {
      if (!vigente()) return;
      reproduciendo = false;
      registro.cantPausa++;
      actual.getCurrentTime().then((segundos) => {
        if (!vigente()) return;
        registro.posicionActual = segundos;
        emitir('pause', { posicion: segundos });
      }).catch(() => {});
    });

    // Adelantar o atrasar la línea de tiempo.
    actual.on('seeked', (data) => {
      if (!vigente()) return;
      registro.cantSaltos++;
      if (data) registro.posicionActual = data.seconds;
      emitir('seeked', { posicion: data && data.seconds });
    });

    // Parte vista completa (llegó al final).
    actual.on('ended', () => {
      if (!vigente()) return;
      reproduciendo = false;
      registro.completada = true;
      registro.posicionMaxima = registro.duracion || registro.posicionMaxima;
      registro.posicionActual = registro.posicionMaxima;
      emitir('ended');
      avisarEstado();
    });
  }

  // Al ocultar la pestaña del navegador: guardar el último estado sin
  // finalizar la sesión; luego se pausan los envíos hasta que vuelva.
  function alCambiarVisibilidad() {
    if (document.hidden) guardarAvanceVideo('oculta', false, true);
  }
  document.addEventListener('visibilitychange', alCambiarVisibilidad);

  // Cambio de parte dentro de la misma sesión.
  cambiarParteSesionVideo = (numero, iframe) => {
    if (!partes.some((parte) => parte.parte === numero) || !iframe) return;
    guardarAvanceVideo('cambio_parte');
    parteActual = numero;
    seguirIframe(iframe);
  };

  // 3. Cierre de la sesión (cierre del modal o paso a otro recurso).
  finalizarSesionVideo = () => {
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    guardarAvanceVideo('cierre', true);
  };

  // Guardado periódico (se omite con la pestaña oculta).
  intervaloAvanceVideo = setInterval(() => {
    guardarAvanceVideo('intervalo');
  }, INTERVALO_AVANCE_VIDEO_MS);

  seguirIframe(iframeInicial);
}
