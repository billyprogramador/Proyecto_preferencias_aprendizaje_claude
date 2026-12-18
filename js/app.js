/**
 * Arranque de la aplicación: conecta los módulos una vez cargado el DOM.
 * (Los scripts usan `defer`, por lo que se ejecutan con el DOM ya disponible.)
 */
(function (MiRed) {
  'use strict';

  const { courseConfig, displayPreferences, topicCards, resourceViewer, courseProgress, trackingAdapter } = MiRed;

  /**
   * Consulta en la API (ps 122) qué recursos completó la persona y actualiza
   * el progreso y el acceso a los temas. Un tema queda completado cuando se
   * completa cualquiera de sus recursos.
   */
  function syncProgressFromApi() {
    trackingAdapter.syncCourseProgress({
      courseId: resourceViewer.getCourseId(),
      userId: resourceViewer.getUserId(),
      courseConfig,
      consult: typeof consultarSeguimientoCurso === 'function' ? consultarSeguimientoCurso : null,
      // Avance de cada recurso: solo como guía en la tarjeta (no se suma al del tema).
      // y partes ya completadas de cada video (✓ en su paginación al abrirlo).
      onResourceProgress: (progress) => {
        topicCards.applyResourceProgress(progress);
        resourceViewer.setResourceProgress(progress);
      },
    });
  }

  /**
   * Botón "Actividades" de cada tarjeta: abre en una pestaña nueva la URL de
   * los módulos que envía el LMS en el puente (`urlModulos`).
   * Solo se aceptan enlaces http(s).
   */
  function openLmsActivities() {
    const { urlModulos } = resourceViewer.getLmsData();
    let url = null;
    try {
      url = urlModulos ? new URL(urlModulos, window.location.href) : null;
    } catch {
      url = null;
    }
    if (!url || !['https:', 'http:'].includes(url.protocol)) {
      console.warn('Seguimiento: todavía no llega una URL de módulos válida del LMS (urlModulos).');
      return;
    }
    window.open(url.href, '_blank', 'noopener');
  }

  displayPreferences.initDisplayPreferences();

  resourceViewer.initResourceViewer({
    modalElement: document.getElementById('resource-viewer'),
    courseConfig,
    // Al cerrar el visor se consulta de nuevo (espera a que se guarde el avance final).
    onClose: syncProgressFromApi,
    // Cuando el LMS envía el id del curso o de la persona, se consulta con esos datos.
    onLmsDataChange: syncProgressFromApi,
  });

  topicCards.renderTopicCards({
    container: document.querySelector('[data-topic-list]'),
    courseConfig,
    onOpenResource: resourceViewer.openResource,
    onOpenActivities: openLmsActivities,
  });

  // Estado inicial: ningún tema completado → solo el tema 1 disponible.
  // Luego se consulta el seguimiento guardado para restaurar el avance.
  courseProgress.initCourseProgress(courseConfig.topics);
  syncProgressFromApi();
})(window.MiRed);
