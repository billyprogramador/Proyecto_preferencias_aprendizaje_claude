/**
 * Seguimiento del reproductor de video de Vimeo (Vimeo Player SDK).
 *
 * - seguimiento_reproductor_video(idIframe, contexto): inicia el seguimiento.
 *   `contexto`: { topicId, idSesion, recurso, idUsuario, idCurso, idRecurso }, donde
 *   `recurso` es la clave del recurso ('video').
 * - detener_seguimiento_video(): guarda el avance final (finalizada = 1)
 *   y libera el reproductor y sus listeners.
 *
 * Con la API (js/seguimiento/manager.js):
 *   1. Al abrir el recurso se inicia la sesión (iniciarSeguimientoRecurso).
 *   2. En cada play, pausa, salto en la línea de tiempo y fin del video
 *      se guarda el avance (guardarAvanceRecurso), igual que el documento.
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
    player.off('playbackratechange');
    player.destroy();
  } catch (e) {
    // El iframe pudo haberse retirado del DOM antes; no es un error.
  }
  player = null;
}

function seguimiento_reproductor_video(idIframe, contexto = {}) {
  const iframe = document.getElementById(idIframe);
  if (!iframe) return;
  if (!window.Vimeo) {
    console.warn('Seguimiento: no se cargó el SDK de Vimeo (https://player.vimeo.com/api/player.js); el video no se sigue.');
    return;
  }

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
  // Tiempo realmente reproducido (segundos): suma el avance entre
  // timeupdate consecutivos mientras se reproduce, sin contar los saltos.
  let segundosReproducidos = 0;
  let reproduciendo = false;
  const MAX_AVANCE_CONTINUO_S = 1.5;
  // Velocidad de reproducción (1 = normal): la última usada y la más alta.
  let velocidadActual = 1;
  let velocidadMaxima = 1;

  const redondear = (valor, decimales) => {
    const factor = 10 ** decimales;
    return Math.round((Number(valor) || 0) * factor) / factor;
  };

  const apiDisponible = typeof iniciarSeguimientoRecurso === 'function';

  // 1. Iniciar la sesión del recurso en la API.
  if (apiDisponible) {
    iniciarSeguimientoRecurso({
      idSesion: contexto.idSesion,
      idUsuario: contexto.idUsuario,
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
    // La API rechaza duraciones menores a 1 s: mientras Vimeo no entrega la
    // duración no hay avance que guardar (el siguiente evento lo enviará).
    if (!(duracion >= 1)) return;
    // Campos de la tabla preferencias_seguimientoVideo (ps 121).
    guardarAvanceRecurso(contexto.idSesion, {
      ps: typeof PS_AVANCE_VIDEO === 'number' ? PS_AVANCE_VIDEO : 121,
      evento,
      duracion_video: redondear(duracion, 3),
      segundos_reproducidos: redondear(segundosReproducidos, 3),
      posicion_actual: redondear(posicionActual, 3),
      // La API calcula porcentaje_alcanzado con la posición máxima alcanzada.
      posicion_maxima: redondear(Math.min(posicionMaxima, duracion), 3),
      porcentaje_alcanzado: redondear(Math.min(100, (posicionMaxima / duracion) * 100), 2),
      velocidad_reproduccion: velocidadActual,
      velocidad_maxima: velocidadMaxima,
      cant_play: datos.cantPlay,
      cant_pausa: datos.cantPausa,
      cant_saltos: datos.cantmanipulacionLineaTiempo,
      video_completado: vistaCompleta ? '1' : '0',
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
    const avance = data.seconds - posicionActual;
    if (reproduciendo && avance > 0 && avance <= MAX_AVANCE_CONTINUO_S) {
      segundosReproducidos += avance;
    }
    posicionActual = data.seconds;
    if (data.seconds > posicionMaxima) posicionMaxima = data.seconds;
  });

  // Cambio de velocidad de reproducción (0.5x, 1x, 1.5x, 2x...).
  function registrarVelocidad(velocidad) {
    if (!(velocidad > 0)) return;
    velocidadActual = velocidad;
    if (velocidad > velocidadMaxima) velocidadMaxima = velocidad;
  }
  actual.getPlaybackRate().then(registrarVelocidad).catch(() => {});
  actual.on('playbackratechange', function (data) {
    registrarVelocidad(data && data.playbackRate);
    emitir('velocidad', { velocidad: velocidadActual });
  });

  // 2. Guardar avance en cada acción.
  actual.on('play', function () {
    reproduciendo = true;
    datos.cantPlay++;
    emitir('play');
  });

  actual.on('pause', function () {
    reproduciendo = false;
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
    reproduciendo = false;
    vistaCompleta = true;
    posicionMaxima = datos.duracionVideo || posicionMaxima;
    emitir('ended');
  });
}
