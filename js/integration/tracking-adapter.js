/**
 * Punto de integración con la API externa de seguimiento.
 *
 * Esta capa no hace peticiones por sí misma: la consulta a la API (ps 122)
 * se le pasa como función (consultarSeguimientoCurso, en
 * js/seguimiento/manager.js). Se encarga de:
 *   1. Recibir la respuesta ya obtenida.
 *   2. Traducirla a una lista de identificadores de temas completados
 *      mediante una función de extracción que se escribirá cuando se conozca
 *      el formato real.
 *   3. Entregar esa lista a `courseProgress.updateCourseProgress`, que se encarga
 *      del cálculo y de la interfaz (sin duplicar esa lógica aquí).
 *
 * Los identificadores de tema esperados son los de course-config.js:
 * "tema-1", "tema-2", …, "tema-7". Si la API reporta varios formatos de un
 * mismo tema, el identificador repetido se cuenta una sola vez.
 */
(function (MiRed) {
  'use strict';

  const { updateCourseProgress } = MiRed.courseProgress;

  /**
   * Aplica directamente una lista de temas completados.
   * @param {Iterable<string>} completedTopicIds
   * @returns {{ completedTopicIds: string[], percentage: number }}
   */
  function applyCompletedTopicIds(completedTopicIds) {
    return updateCourseProgress(completedTopicIds);
  }

  /**
   * Procesa una respuesta de la API de seguimiento.
   *
   * @param {unknown} response  respuesta de la API, tal como llegue
   * @param {(response: unknown) => Iterable<string>} extractCompletedTopicIds
   *        función que, según el formato definitivo de la API, devuelve los
   *        identificadores de los temas completados
   * @returns {{ completedTopicIds: string[], percentage: number }}
   */
  function processTrackingResponse(response, extractCompletedTopicIds) {
    if (typeof extractCompletedTopicIds !== 'function') {
      throw new TypeError(
        'processTrackingResponse necesita una función que extraiga los temas completados de la respuesta.'
      );
    }
    return applyCompletedTopicIds(extractCompletedTopicIds(response));
  }

  /** Un recurso de la respuesta (ps 122) está completado si `completado` es 1. */
  function isCompletedItem(item) {
    return Number(item?.completado) === 1 || item?.completado === true;
  }

  /**
   * Traduce la respuesta de la consulta (ps 122) a los temas completados.
   * Un tema está completado si se completó al menos uno de sus recursos
   * indicados en `completionResources` (video, documento o multimedia).
   * Con los temas completados, topic-access desbloquea el siguiente.
   *
   * @param {unknown} response  { ..., recursos: [{ id_recurso: 1, porcentaje: 100, completado: 1 }, ...] }
   * @param {ReadonlyArray<{id: string, resources: object}>} topics
   * @param {ReadonlyArray<string>} completionResources  claves de recurso que completan el tema
   * @returns {string[] | null} null si la respuesta no trae el campo (no se toca el progreso)
   */
  function extractCompletedTopicIds(response, topics, completionResources) {
    const items = findArrayByKey(response, RESOURCES_KEY);
    if (!items) return null;

    const completedResourceIds = new Set(
      items
        .filter((item) => item && typeof item === 'object' && isCompletedItem(item))
        .map((item) => item.id_recurso)
        .filter((id) => id !== null && id !== undefined && id !== '')
        .map(String)
    );

    return topics
      .filter((topic) =>
        completionResources.some((key) => {
          const id = topic.resources?.[key]?.id;
          return id !== null && id !== undefined && completedResourceIds.has(String(id));
        })
      )
      .map((topic) => topic.id);
  }

  /** Campo de la respuesta de la API (ps 122) con el avance de cada recurso. */
  const RESOURCES_KEY = 'recursos';

  function findArrayByKey(response, key, depth = 0) {
    if (!response || typeof response !== 'object' || depth > 3) return null;
    if (Array.isArray(response[key])) return response[key];
    for (const value of Object.values(response)) {
      const found = findArrayByKey(value, key, depth + 1);
      if (found) return found;
    }
    return null;
  }

  /**
   * Traduce el avance de cada recurso (ps 122, campo `recursos`) al formato de
   * las tarjetas. Es solo una guía: el tema se completa con cualquiera de sus
   * recursos, los porcentajes no se suman.
   *
   * Además, para mostrar lo ya visto al abrir cada recurso:
   *   video      `partes_completadas: [1, 2]`  -> completedParts
   *   documento  `paginas_vistas: [1, 4]`      -> seenPages
   *   multimedia `avance_multimedia: {...}`    -> savedState (objeto o texto JSON)
   *
   * @param {unknown} response  { ..., recursos: [{ id_recurso: 6, porcentaje: 15, completado: 0 }, ...] }
   * @param {ReadonlyArray<{id: string, resources: object}>} topics
   * @returns {Record<string, Record<string, {percentage: number, completed: boolean, completedParts?: number[]}>> | null}
   *          { 'tema-1': { document: { percentage: 15, completed: false } } };
   *          null si la respuesta no trae el campo
   */
  function extractResourceProgress(response, topics) {
    const items = findArrayByKey(response, RESOURCES_KEY);
    if (!items) return null;

    // Si llegan varias filas de un mismo recurso, se queda el mayor avance.
    const byResourceId = new Map();
    items.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const id = item.id_recurso;
      if (id === null || id === undefined || id === '') return;
      const raw = Number(item.porcentaje);
      const percentage = Number.isFinite(raw) ? Math.min(100, Math.max(0, Math.round(raw))) : 0;
      const completed = isCompletedItem(item);
      const previous = byResourceId.get(String(id));
      const positiveIntegers = (list) =>
        Array.isArray(list) ? list.map(Number).filter((n) => Number.isInteger(n) && n > 0) : null;
      const parts = positiveIntegers(item.partes_completadas);
      const pages = positiveIntegers(item.paginas_vistas);
      const hasState = item.avance_multimedia !== undefined && item.avance_multimedia !== null && item.avance_multimedia !== '';
      byResourceId.set(String(id), {
        percentage: Math.max(percentage, previous?.percentage ?? 0),
        completed: completed || Boolean(previous?.completed),
        parts: parts || previous?.parts
          ? [...new Set([...(previous?.parts ?? []), ...(parts ?? [])])].sort((a, b) => a - b)
          : null,
        pages: pages || previous?.pages
          ? [...new Set([...(previous?.pages ?? []), ...(pages ?? [])])].sort((a, b) => a - b)
          : null,
        state: hasState ? item.avance_multimedia : previous?.state ?? null,
      });
    });

    const progress = {};
    topics.forEach((topic) => {
      Object.entries(topic.resources ?? {}).forEach(([key, resource]) => {
        const id = resource?.id;
        if (id === null || id === undefined) return;
        const found = byResourceId.get(String(id));
        if (!found) return;
        progress[topic.id] = progress[topic.id] ?? {};
        progress[topic.id][key] = {
          // Un recurso completado se muestra al 100 % aunque su porcentaje sea menor (p. ej. multimedia al 90 %).
          percentage: found.completed ? 100 : found.percentage,
          completed: found.completed,
          ...(found.parts ? { completedParts: found.parts } : {}),
          ...(found.pages ? { seenPages: found.pages } : {}),
          ...(found.state !== null ? { savedState: found.state } : {}),
        };
      });
    });
    return progress;
  }

  /** Evita que una consulta antigua pise el resultado de una más reciente. */
  let lastSyncId = 0;

  /**
   * Consulta el seguimiento en la API y actualiza el progreso del curso.
   * Si la consulta falla o no trae los datos, el progreso actual se conserva.
   *
   * @param {object} options
   * @param {string|number} options.courseId
   * @param {string|number|null} [options.userId]  id de la persona en el LMS
   * @param {{ topics: ReadonlyArray<object>, completionResources: ReadonlyArray<string> }} options.courseConfig
   * @param {(courseId: string|number, userId: string|number|null) => Promise<unknown>} options.consult  consulta a la API
   * @param {(progress: ReturnType<typeof extractResourceProgress>) => void} [options.onResourceProgress]
   *        recibe el avance de cada recurso, si la respuesta lo trae
   * @returns {Promise<{ completedTopicIds: string[], percentage: number } | null>}
   */
  function syncCourseProgress({ courseId, userId = null, courseConfig, consult, onResourceProgress }) {
    if (typeof consult !== 'function') return Promise.resolve(null);
    const syncId = ++lastSyncId;

    return Promise.resolve(consult(courseId, userId))
      .catch(() => null)
      .then((response) => {
        if (syncId !== lastSyncId || response === null || response === undefined) return null;
        const resourceProgress = extractResourceProgress(response, courseConfig.topics);
        if (resourceProgress && typeof onResourceProgress === 'function') onResourceProgress(resourceProgress);
        const topicIds = extractCompletedTopicIds(
          response,
          courseConfig.topics,
          courseConfig.completionResources ?? []
        );
        if (!topicIds) {
          console.warn('Seguimiento: la consulta no trae "recursos"; no se actualiza el progreso.', response);
          return null;
        }
        return applyCompletedTopicIds(topicIds);
      });
  }

  MiRed.trackingAdapter = Object.freeze({
    applyCompletedTopicIds,
    processTrackingResponse,
    extractCompletedTopicIds,
    extractResourceProgress,
    syncCourseProgress,
  });
})((window.MiRed = window.MiRed || {}));
