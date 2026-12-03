/**
 * Seguimiento del reproductor de video de Vimeo (Vimeo Player SDK).
 *
 * - seguimiento_reproductor_video(idIframe, contexto): inicia el seguimiento.
 *   `contexto`: { topicId, idSesion, recurso, idCurso, idRecurso }, donde
 *   `recurso` ('video' | 'podcast') distingue el avance de cada pestaña.
 * - detener_seguimiento_video(): guarda el avance final (finalizada = 1)
 *   y libera el reproductor y sus listeners.
 *
 * Con la API (js/seguimiento/manager.js):
 *   1. Al abrir el recurso se inicia la sesión (iniciarSeguimientoRecurso).
 *   2. En cada play, pausa, salto en la línea de tiempo y fin del video
 *      se guarda el avance (guardarAvanceRecurso), igual que el PDF.
 *   3. Al cerrar el modal o pasar a otro recurso se guarda con finalizada = 1.
 *   Al ocultar la pestaña del navegador se guarda el último estado (sin
 *   finalizar) y se pausan los envíos hasta que la persona vuelva.
 *
 * Además, cada acción se emite como evento `seguimiento:video` en `window`.
 */
let player = null;
/** Guarda el avance final de la sesión de video en curso. */
let finalizarSesionVideo = null;
/** Guardado periódico mientras el video está abierto. */
let intervaloAvanceVideo = null;

const INTERVALO_AVANCE_VIDEO_MS = 60000;

function detener_seguimiento_video() {
  if (intervaloAvanceVideo) {
    clearInterval(intervaloAvanceVideo);
    intervaloAvanceVideo = null;
  }
  if (finalizarSesionVideo) {
    finalizarSesionVideo();
    finalizarSesionVideo = null;
  }
  if (!player) return;
  try {
    player.off('play');
    player.off('pause');
    player.off('seeked');
    player.off('ended');
    player.off('timeupdate');
    player.destroy();
  } catch (e) {
    // El iframe pudo haberse retirado del DOM antes; no es un error.
  }
  player = null;
}

function seguimiento_reproductor_video(idIframe, contexto = {}) {
  const iframe = document.getElementById(idIframe);
  if (!iframe || !window.Vimeo) return;

  // Evita reproductores/listeners duplicados al reabrir el video.
  detener_seguimiento_video();

  const actual = new Vimeo.Player(iframe);
  player = actual;

  const datos = {
    duracionVideo: 0,
    posicionPausaVideo: 0,
    cantPlay: 0,
    cantPausa: 0,
    cantmanipulacionLineaTiempo: 0,
  };
  // Última posición conocida y máxima posición alcanzada (segundos).
  let posicionActual = 0;
  let posicionMaxima = 0;
  let vistaCompleta = false;

  const apiDisponible = typeof iniciarSeguimientoRecurso === 'function';

  // 1. Iniciar la sesión del recurso en la API.
  if (apiDisponible) {
    iniciarSeguimientoRecurso({
      idSesion: contexto.idSesion,
      idCurso: contexto.idCurso,
      idRecurso: contexto.idRecurso,
    });
  }

  function guardarAvanceVideo(evento, finalizada = false, forzar = false) {
    if (!apiDisponible || !contexto.idSesion) return;
    // Con la pestaña del navegador oculta no se siguen enviando avances
    // (la persona no está en el recurso). Se envían igual el último estado
    // al ocultar (forzar) y el cierre (finalizada).
    if (document.hidden && !finalizada && !forzar) return;
    const duracion = datos.duracionVideo;
    guardarAvanceRecurso(contexto.idSesion, {
      evento,
      duracion_video: duracion,
      posicion_actual: posicionActual,
      posicion_maxima: posicionMaxima,
      porcentaje: duracion > 0
        ? Math.min(100, Math.round((posicionMaxima / duracion) * 100))
        : 0,
      cant_play: datos.cantPlay,
      cant_pausa: datos.cantPausa,
      cant_manipulacion_linea_tiempo: datos.cantmanipulacionLineaTiempo,
      vista_completa: vistaCompleta ? '1' : '0',
      finalizada,
    });
  }

  function emitir(tipo, extra = {}) {
    window.dispatchEvent(
      new CustomEvent('seguimiento:video', {
        detail: { ...contexto, tipo, ...datos, ...extra },
      })
    );
    guardarAvanceVideo(tipo);
  }

  // Al ocultar la pestaña del navegador: guardar el último estado sin
  // finalizar la sesión; luego se pausan los envíos hasta que vuelva.
  function alCambiarVisibilidad() {
    if (document.hidden) guardarAvanceVideo('oculta', false, true);
  }
  document.addEventListener('visibilitychange', alCambiarVisibilidad);

  // 3. Cierre de la sesión (cierre del modal o paso a otro recurso).
  finalizarSesionVideo = () => {
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    guardarAvanceVideo('cierre', true);
  };

  // Guardado periódico, como en el PDF (se omite con la pestaña oculta).
  intervaloAvanceVideo = setInterval(() => {
    guardarAvanceVideo('intervalo');
  }, INTERVALO_AVANCE_VIDEO_MS);

  actual.getDuration().then(function (duration) {
    datos.duracionVideo = duration;
  });

  // Posición en tiempo real (sin llamadas a la API).
  actual.on('timeupdate', function (data) {
    posicionActual = data.seconds;
    if (data.seconds > posicionMaxima) posicionMaxima = data.seconds;
  });

  // 2. Guardar avance en cada acción.
  actual.on('play', function () {
    datos.cantPlay++;
    emitir('play');
  });

  actual.on('pause', function () {
    datos.cantPausa++;
    actual.getCurrentTime().then(function (seconds) {
      datos.posicionPausaVideo = seconds;
      posicionActual = seconds;
      emitir('pause', { posicion: seconds });
    });
  });

  // Adelantar o atrasar la línea de tiempo.
  actual.on('seeked', function (data) {
    datos.cantmanipulacionLineaTiempo++;
    if (data) posicionActual = data.seconds;
    emitir('seeked', { posicion: data && data.seconds });
  });

  // Vista completa del video.
  actual.on('ended', function () {
    vistaCompleta = true;
    posicionMaxima = datos.duracionVideo || posicionMaxima;
    emitir('ended');
  });
}
