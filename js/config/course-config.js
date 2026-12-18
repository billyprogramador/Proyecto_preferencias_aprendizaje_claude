/**
 * Configuración del curso: única fuente de verdad del contenido publicado.
 *
 * - Para cambiar textos, duraciones o rutas de los recursos, edita solo este archivo.
 * - Los archivos de cada tema viven en /contenido/tema-N/.
 * - El video admite enlaces de YouTube o Vimeo (watch, youtu.be o embed).
 *   Si se dejan vacíos, el visor muestra un aviso de "recurso pendiente".
 *   El seguimiento (play, pausa, etc.) solo funciona con enlaces de Vimeo.
 * - Un video largo puede dividirse en partes con `videoParts`; el visor
 *   muestra entonces una paginación. Con una sola parte (o con `videoUrl`)
 *   no hay paginación. El seguimiento es el mismo en los dos casos.
 *   En la API, `total_paginas` del recurso de video = número de partes.
 */
(function (MiRed) {
  'use strict';

  /** Formatos disponibles para cada tema, en el orden en que se muestran. */
  const RESOURCE_TYPES = Object.freeze([
    Object.freeze({ key: 'video', label: 'Video', icon: 'icon-video' }),
    Object.freeze({ key: 'document', label: 'Documento', icon: 'icon-document' }),
    Object.freeze({ key: 'multimedia', label: 'Recurso interactivo', icon: 'icon-multimedia' }),
  ]);

  /**
   * Crea la definición de un tema con las rutas estándar de sus recursos.
   * @param {object} topic
   * @param {number} topic.number
   * @param {string} topic.title
   * @param {string} topic.description
   * @param {number} topic.durationMinutes
   * @param {string} topic.icon   id del símbolo SVG definido en index.html
   * @param {string|string[]} [topic.videoUrl]  un enlace, o una lista de enlaces (una parte cada uno)
   * @param {Array<{title?: string, url: string}>} [topic.videoParts]  partes del video, en orden
   * @param {{video?: number, document?: number, multimedia?: number}} [topic.resourceIds]
   *        id de cada recurso en la API de seguimiento (se envía como `id_recurso`)
   */
  function defineTopic({
    number,
    title,
    description,
    durationMinutes,
    icon,
    videoUrl = '',
    videoParts = null,
    resourceIds = {},
  }) {
    const folder = `contenido/tema-${number}`;
    const idOf = (key) => resourceIds[key] ?? null;
    // Partes del video: { number, title, url }. Un video sin dividir es una sola parte.
    // `videoUrl` admite un enlace o una lista de enlaces (una parte por enlace).
    const urls = (Array.isArray(videoUrl) ? videoUrl : [videoUrl]).filter(Boolean);
    const sourceParts = Array.isArray(videoParts) && videoParts.length > 0
      ? videoParts.map((part) => (typeof part === 'string' ? { url: part } : part))
      : urls.map((url) => ({ url }));
    const parts = Object.freeze(
      sourceParts
        .filter((part) => part && part.url)
        .map((part, index) =>
          Object.freeze({ number: index + 1, title: part.title ?? '', url: part.url })
        )
    );
    return Object.freeze({
      id: `tema-${number}`,
      number,
      title,
      description,
      durationMinutes,
      icon,
      resources: Object.freeze({
        video: Object.freeze({ url: parts[0]?.url ?? '', parts, id: idOf('video') }),
        document: Object.freeze({ src: `${folder}/documento.html`, id: idOf('document') }),
        multimedia: Object.freeze({ src: `${folder}/actividad/index.html`, id: idOf('multimedia') }),
      }),
    });
  }

  const TOPICS = Object.freeze([
    defineTopic({
      number: 1,
      // id_recurso en la API (tabla preferencias_recursos).
      resourceIds: { video: 1, document: 2, multimedia: 3 },
      title: 'Paradigmas de la Seguridad Social',
      description:
        'Qué es la seguridad social, sus principios (universalidad, solidaridad, integralidad, unidad y participación) y cómo está organizada.',
      durationMinutes: 20,
      icon: 'topic-shield',
      videoUrl: ['https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479','https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479'],
    }),
    defineTopic({
      number: 2,
      // id_recurso en la API (tabla preferencias_recursos).
      resourceIds: { video: 4, document: 5, multimedia: 6 },
      title: 'Principios constitucionales, internacionales y legales de la Seguridad Social',
      description:
        'Salud, riesgos laborales y maternidad, con el caso de Camilo, mensajero que sufre un accidente de trabajo.',
      durationMinutes: 25,
      icon: 'topic-helmet',
      // Video provisional (mismo de la bienvenida): reemplazar por el definitivo.
      videoUrl: 'https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479',
    }),
    defineTopic({
      number: 3,
      // id_recurso en la API (tabla preferencias_recursos).
      resourceIds: { video: 7, document: 8, multimedia: 9 },
      title: 'El Subsistema de Pensiones',
      description: 'Pensión, semanas de cotización y qué hacer al perder el empleo.',
      durationMinutes: 20,
      icon: 'topic-elder',
      // Video provisional (mismo de la bienvenida): reemplazar por el definitivo.
      videoUrl: 'https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479',
    }),
    // Temas 4 a 7: textos de ejemplo. Reemplázalos con el contenido definitivo.
    defineTopic({
      number: 4,
      // id_recurso en la API (tabla preferencias_recursos).
      resourceIds: { video: 10, document: 11, multimedia: 12 },
      title: 'El Subsistema de Salud',
      description: 'Descripción pendiente del tema 4.',
      durationMinutes: 20,
      icon: 'topic-family',
      // Video provisional (mismo de la bienvenida): reemplazar por el definitivo.
      videoUrl: 'https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479',
    }),
    defineTopic({
      number: 5,
      // id_recurso en la API (tabla preferencias_recursos).
      resourceIds: { video: 13, document: 14, multimedia: 15 },
      title: 'Subsistema de riesgos laborales',
      description: 'Descripción pendiente del tema 5.',
      durationMinutes: 20,
      icon: 'topic-briefcase',
      // Video provisional (mismo de la bienvenida): reemplazar por el definitivo.
      videoUrl: 'https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479',
    }),
  ]);

  MiRed.courseConfig = Object.freeze({
    /** Etiqueta que se muestra antes del número ("Unidad 1"). */
    topicLabel: 'Tema',
    /**
     * Orígenes del LMS (ventana padre). La plantilla le envía
     * { subject: 'openBridge', mensaje: <url> } y el LMS responde
     * { subject: 'conection', urlModulos, datos }.
     * Vacío: se acepta la respuesta de la ventana padre desde cualquier origen
     * (con aviso en la consola). Conviene poner aquí el del LMS.
     * Ejemplo: ['https://campus.unab.edu.co']
     */
    lmsOrigins: Object.freeze(['https://unab.instructure.com']),
    /**
     * Nombres de los campos de `datos` (respuesta del LMS) que traen cada id.
     * Se usa el primero que exista, buscando también dentro de objetos anidados.
     * Canvas envía el usuario (/api/v1/users/self) más `idcurso`:
     *   id: 12873 (id de Canvas), sis_user_id: "U00159863", idcurso: "14696".
     */
    lmsDataKeys: Object.freeze({
      userId: Object.freeze(['id']),
      courseId: Object.freeze(['idcurso']),
      /** Sesión de Canvas (viene en el mensaje del puente) que se envía como `session` en el ps 118. */
      session: Object.freeze(['token_session']),
    }),
    /**
     * Recursos que completan un tema según la consulta del seguimiento (ps 122):
     * basta con completar UNO de ellos (video visto, documento leído completo
     * o multimedia visto al menos al 90 %).
     */
    completionResources: Object.freeze(['video', 'document', 'multimedia']),
    lockedMessage: 'Se activa al terminar la unidad anterior.',
    statusLabels: Object.freeze({ pending: 'Pendiente', completed: 'Completado' }),
    resourceTypes: RESOURCE_TYPES,
    topics: TOPICS,
  });
})((window.MiRed = window.MiRed || {}));
