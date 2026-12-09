/**
 * Configuración del curso: única fuente de verdad del contenido publicado.
 *
 * - Para cambiar textos, duraciones o rutas de los recursos, edita solo este archivo.
 * - Los archivos de cada tema viven en /contenido/tema-N/.
 * - `video.url` admite enlaces de YouTube o Vimeo (watch, youtu.be o embed).
 *   Si se dejan vacíos, el visor muestra un aviso de "recurso pendiente".
 *   El seguimiento (play, pausa, etc.) solo funciona con enlaces de Vimeo.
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
   * @param {string} [topic.videoUrl]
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
    resourceIds = {},
  }) {
    const folder = `contenido/tema-${number}`;
    const idOf = (key) => resourceIds[key] ?? null;
    return Object.freeze({
      id: `tema-${number}`,
      number,
      title,
      description,
      durationMinutes,
      icon,
      resources: Object.freeze({
        video: Object.freeze({ url: videoUrl, id: idOf('video') }),
        document: Object.freeze({ src: `${folder}/documento.html`, id: idOf('document') }),
        multimedia: Object.freeze({ src: `${folder}/actividad/index.html`, id: idOf('multimedia') }),
      }),
    });
  }

  const TOPICS = Object.freeze([
    defineTopic({
      number: 1,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 1, document: 2, multimedia: 4 },
      title: 'Paradigmas de la Seguridad Social',
      description:
        'Qué es la seguridad social, sus principios (universalidad, solidaridad, integralidad, unidad y participación) y cómo está organizada.',
      durationMinutes: 20,
      icon: 'topic-shield',
      videoUrl: 'https://player.vimeo.com/video/1234190581?h=a9d9a65ef2&badge=0&autopause=0&player_id=0&app_id=58479',
    }),
    defineTopic({
      number: 2,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 5, document: 6, multimedia: 8 },
      title: 'Principios constitucionales, internacionales y legales de la Seguridad Social',
      description:
        'Salud, riesgos laborales y maternidad, con el caso de Camilo, mensajero que sufre un accidente de trabajo.',
      durationMinutes: 25,
      icon: 'topic-helmet',
    }),
    defineTopic({
      number: 3,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 9, document: 10, multimedia: 12 },
      title: 'El Subsistema de Pensiones',
      description: 'Pensión, semanas de cotización y qué hacer al perder el empleo.',
      durationMinutes: 20,
      icon: 'topic-elder',
    }),
    // Temas 4 a 7: textos de ejemplo. Reemplázalos con el contenido definitivo.
    defineTopic({
      number: 4,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 13, document: 14, multimedia: 16 },
      title: 'El Subsistema de Salud',
      description: 'Descripción pendiente del tema 4.',
      durationMinutes: 20,
      icon: 'topic-family',
    }),
    defineTopic({
      number: 5,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 17, document: 18, multimedia: 20 },
      title: 'El Subsistema de Salud',
      description: 'Descripción pendiente del tema 5.',
      durationMinutes: 20,
      icon: 'topic-briefcase',
    }),
    defineTopic({
      number: 6,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 21, document: 22, multimedia: 24 },
      title: 'Título del tema 6',
      description: 'Descripción pendiente del tema 6.',
      durationMinutes: 20,
      icon: 'topic-health',
    }),
    defineTopic({
      number: 7,
      // id_recurso en la API (ejemplo: reemplazar por los ids reales).
      resourceIds: { video: 25, document: 26, multimedia: 28 },
      title: 'Título del tema 7',
      description: 'Descripción pendiente del tema 7.',
      durationMinutes: 20,
      icon: 'topic-scale',
    }),
  ]);

  MiRed.courseConfig = Object.freeze({
    /** Etiqueta que se muestra antes del número ("Unidad 1"). */
    topicLabel: 'Tema',
    /**
     * Orígenes del LMS (ventana padre) desde los que se acepta el id del curso
     * por postMessage: { tipo: 'ID_CURSO', idCurso: '2' }.
     * El mismo origen del sitio siempre se acepta (pruebas locales).
     * Ejemplo: ['https://campus.unab.edu.co']
     */
    lmsOrigins: Object.freeze([]),
    lockedMessage: 'Se activa al terminar la unidad anterior.',
    statusLabels: Object.freeze({ pending: 'Pendiente', completed: 'Completado' }),
    resourceTypes: RESOURCE_TYPES,
    topics: TOPICS,
  });
})((window.MiRed = window.MiRed || {}));
