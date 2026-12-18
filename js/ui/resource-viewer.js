/**
 * Visor de recursos de un tema (video, documento y multimedia interactivo).
 * Usa el modal de Bootstrap. El contenido de cada formato se carga solo cuando
 * se selecciona y se descarta al cerrar, para no reproducir medios en segundo plano.
 */
(function (MiRed) {
  'use strict';

  /** @type {bootstrap.Modal | null} */
  let modal = null;
  let elements = null;
  let config = null;
  let activeTopic = null;
  /** Elemento que abrió el visor; recibe de nuevo el foco al cerrarlo (WCAG 2.4.3). */
  let returnFocusTo = null;

  // ---------------------------------------------------------------------------
  // Utilidades
  // ---------------------------------------------------------------------------

  /**
   * Convierte un enlace de YouTube o Vimeo en su URL de inserción.
   * @param {string} url
   * @returns {string | null}
   */
  function toVideoEmbedUrl(url) {
    if (!url) return null;
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return null;
    }

    const host = parsed.hostname.replace(/^www\./, '');
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be' && segments[0]) {
      return `https://www.youtube-nocookie.com/embed/${segments[0]}`;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const id =
        parsed.searchParams.get('v') ||
        (['embed', 'shorts', 'live'].includes(segments[0]) ? segments[1] : null);
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === 'vimeo.com' && /^\d+$/.test(segments[0] ?? '')) {
      return `https://player.vimeo.com/video/${segments[0]}`;
    }
    if (host === 'player.vimeo.com') return parsed.href;
    return null;
  }

  function createElement(tag, attributes = {}, text) {
    const element = document.createElement(tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    if (text) element.textContent = text;
    return element;
  }

  const VIDEO_IFRAME_ID = 'video-tema';
  /** Recursos de Vimeo con seguimiento: clave del recurso -> id de su iframe. */
  const VIMEO_TRACKED_IFRAMES = Object.freeze({
    video: VIDEO_IFRAME_ID,
  });
  const DOCUMENT_IFRAME_ID = 'documento-tema';
  const MULTIMEDIA_IFRAME_ID = 'multimedia-tema';

  /** Identifica cada interacción con un recurso (una apertura = una sesión). */
  let activeSessionId = null;
  /** Id del curso que envía el LMS (ventana padre) por postMessage. */
  let courseId = 2; // PRUEBAS fuera de Canvas: volver a null antes de subir al LMS
  /** Id de la persona que envía el LMS por postMessage (sin él no hay seguimiento). */
  let userId = 74; // PRUEBAS fuera de Canvas: volver a null antes de subir al LMS
  /** Avisos hacia app.js: cierre del visor y llegada de datos del LMS. */
  let callbacks = { onClose: null, onLmsDataChange: null };

  /** Datos completos que envió el LMS (por si se necesitan otros campos). */
  let lmsData = null;
  /** URL de los módulos que envía el LMS junto con los datos. */
  let lmsModulesUrl = null;

  /** Busca el primer campo con alguno de los nombres dados (hasta 3 niveles). */
  function findValue(source, names, depth = 0) {
    if (!source || typeof source !== 'object' || depth > 3) return null;
    for (const name of names) {
      const value = source[name];
      if (value !== undefined && value !== null && value !== '' && typeof value !== 'object') return value;
    }
    for (const value of Object.values(source)) {
      const found = findValue(value, names, depth + 1);
      if (found !== null) return found;
    }
    return null;
  }

  /** Actualiza los ids y avisa a app.js si cambiaron. */
  function applyLmsIds(newCourseId, newUserId) {
    let changed = false;
    if (newCourseId !== null && newCourseId !== undefined && newCourseId !== '' && String(newCourseId) !== String(courseId)) {
      courseId = String(newCourseId);
      changed = true;
    }
    if (newUserId !== null && newUserId !== undefined && newUserId !== '' && String(newUserId) !== String(userId)) {
      userId = String(newUserId);
      changed = true;
    }
    if (changed) {
      // El avance consultado era de otra persona o de otro curso.
      resourceProgress = {};
      progressConsulted = false;
      callbacks.onLmsDataChange?.({ courseId, userId });
    }
  }

  /**
   * Recibe los datos que envía el LMS (ventana padre):
   *   Puente del LMS: { subject: 'conection', urlModulos, token_session, datos }
   *     (respuesta al { subject: 'openBridge' } que envía requestLmsData).
   *     Los ids se leen de `datos` con los nombres de `config.lmsDataKeys`.
   *   Pruebas locales: { tipo: 'ID_CURSO', idCurso, idUsuario } o { tipo: 'ID_USUARIO', idUsuario }
   */
  function handleLmsMessage(event) {
    if (event.source !== window.parent) return;
    const origins = config.lmsOrigins ?? [];
    const sameOrigin = event.origin === window.location.origin;
    // Con orígenes configurados solo se aceptan esos; sin configurar se acepta
    // la ventana padre (el LMS) pero se avisa en la consola.
    if (!sameOrigin && origins.length > 0 && !origins.includes(event.origin)) return;
    const data = event.data;

    if (data?.subject === 'conection') {
      if (!sameOrigin && origins.length === 0) {
        console.warn(`Seguimiento: datos del LMS aceptados desde ${event.origin}; agrega ese origen en lmsOrigins (course-config.js).`);
      }
      let datos = data.datos;
      if (typeof datos === 'string') {
        try {
          datos = JSON.parse(datos);
        } catch {
          /* se deja como texto */
        }
      }
      lmsData = datos ?? null;
      lmsModulesUrl = data.urlModulos ?? null;
      const keys = config.lmsDataKeys ?? {};
      const newUserId = findValue(datos, keys.userId ?? []);
      const newCourseId = findValue(datos, keys.courseId ?? []);
      // Sesión de Canvas (`token_session`, en el mensaje del puente) para el ps 118.
      const { datos: _datosOriginales, ...mensaje } = data;
      const lmsSession = findValue(mensaje, keys.session ?? [], 3);
      if (lmsSession === null) {
        console.warn('Seguimiento: no se encontró la sesión de Canvas en el mensaje del LMS; revisa lmsDataKeys.session.');
      }
      // Solo los ids: `datos` trae correo y nombre, que no hace falta mostrar.
      console.log('Seguimiento: datos del LMS recibidos', { idUsuario: newUserId, idCurso: newCourseId });
      if (newUserId === null) {
        console.warn('Seguimiento: no se encontró el id de la persona en los datos del LMS; revisa lmsDataKeys.userId.');
      }
      if (newCourseId === null) {
        console.warn('Seguimiento: no se encontró el id del curso en los datos del LMS; revisa lmsDataKeys.courseId.');
      }
      // Primero el ps 118 (queda como envío pendiente) y después los ids, que
      // disparan la consulta del seguimiento (ps 122): así esta espera al 118.
      if (typeof registrarDatosLms === 'function') {
        registrarDatosLms({ idUsuario: newUserId, idCurso: newCourseId, datos, session: lmsSession });
      }
      applyLmsIds(newCourseId, newUserId);
      return;
    }

    // Mensajes de prueba (solo desde el mismo sitio o un origen configurado).
    if (!sameOrigin && origins.length === 0) return;
    if (data?.tipo === 'ID_CURSO') applyLmsIds(data.idCurso, data.idUsuario);
    else if (data?.tipo === 'ID_USUARIO') applyLmsIds(null, data.idUsuario);
  }

  /**
   * Si la página está embebida en el LMS, abre el puente: le envía su URL y
   * el LMS responde con { subject: 'conection', urlModulos, datos }.
   */
  function requestLmsData() {
    if (window.parent === window) return;
    const message = { subject: 'openBridge', mensaje: window.location.href };
    const origins = config.lmsOrigins ?? [];
    // Sin orígenes configurados se envía a cualquier origen, como lo requiere el LMS.
    if (origins.length === 0) window.parent.postMessage(message, '*');
    else origins.forEach((origin) => window.parent.postMessage(message, origin));
  }

  function stopVideoTracking() {
    if (typeof detener_seguimiento_video === 'function') detener_seguimiento_video();
  }

  /** Guarda el avance final de la sesión del documento HTML en curso. */
  function stopDocumentTracking() {
    if (typeof detener_seguimiento_documento === 'function') detener_seguimiento_documento();
  }

  /** Guarda el avance final de la sesión del multimedia en curso. */
  function stopMultimediaTracking() {
    if (typeof detener_seguimiento_multimedia === 'function') detener_seguimiento_multimedia();
  }

  function stopAllTracking() {
    stopDocumentTracking();
    stopMultimediaTracking();
    stopVideoTracking();
  }

  /** `src` null: el iframe se crea vacío y se carga después (p. ej. el multimedia). */
  function createFrame(src, title, extraClass, id) {
    const wrapper = createElement('div', { class: `resource-frame ${extraClass}` });
    wrapper.append(
      createElement('iframe', {
        ...(id ? { id } : {}),
        ...(src ? { src } : {}),
        title,
        loading: 'lazy',
        // Sin "autoplay": ningún recurso se reproduce solo (WCAG 1.4.2).
        allow: 'encrypted-media; fullscreen; picture-in-picture',
        allowfullscreen: '',
        referrerpolicy: 'strict-origin-when-cross-origin',
      })
    );
    return wrapper;
  }

  function createOpenLink(href, label) {
    const link = createElement('a', {
      class: 'btn-resource-link',
      href,
      target: '_blank',
      rel: 'noopener',
    });
    link.append(document.createTextNode(label));
    link.insertAdjacentHTML(
      'beforeend',
      '<svg class="icon" aria-hidden="true"><use href="#icon-external"/></svg>'
    );
    return link;
  }

  function createEmptyState(label) {
    return createElement(
      'p',
      { class: 'resource-empty' },
      `El recurso "${label}" de este tema aún no está disponible.`
    );
  }

  // ---------------------------------------------------------------------------
  // Renderizado por formato
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // Video por partes: paginación dentro de la pestaña Video
  // ---------------------------------------------------------------------------

  /** Partes del video del tema abierto: [{ number, title, url, embedUrl }]. */
  let videoParts = [];
  let currentVideoPart = 1;
  let completedVideoParts = new Set();
  /** Título base del iframe del video ("Video: <tema>"). */
  let videoFrameTitle = '';
  /** Último avance por recurso de la consulta del seguimiento (ps 122). */
  let resourceProgress = {};
  /**
   * true cuando ya respondió la consulta (ps 122) de la persona actual. Desde
   * ese momento la API manda: lo que no esté en la consulta se borra del
   * navegador, para no enviar un avance que no le corresponde.
   */
  let progressConsulted = false;

  /**
   * Guarda el avance consultado (ps 122) para marcar las partes de video ya
   * completadas al abrir el video.
   * @param {Record<string, Record<string, {completed: boolean, completedParts?: number[]}>>} progress
   */
  function setResourceProgress(progress) {
    resourceProgress = progress ?? {};
    progressConsulted = true;
  }

  /** Partes del video de un tema que la consulta da por completadas. */
  function savedCompletedParts(topicId) {
    const info = resourceProgress[topicId]?.video;
    if (!info) return [];
    // Video completo: todas sus partes están completadas.
    if (info.completed) return videoParts.map((part) => part.number);
    return (info.completedParts ?? []).filter((number) => videoParts.some((part) => part.number === number));
  }

  function videoPartsOf(resource) {
    const parts = Array.isArray(resource.parts) && resource.parts.length > 0
      ? resource.parts
      : resource.url ? [{ number: 1, title: '', url: resource.url }] : [];
    return parts
      .map((part) => ({ ...part, embedUrl: toVideoEmbedUrl(part.url) }))
      .filter((part) => part.embedUrl);
  }

  function partLabel(part) {
    return `Parte ${part.number} de ${videoParts.length}${part.title ? `: ${part.title}` : ''}`;
  }

  function frameTitleFor(part) {
    return videoParts.length > 1 ? `${videoFrameTitle}, ${partLabel(part)}` : videoFrameTitle;
  }

  function createVideoPager() {
    const nav = createElement('nav', { class: 'video-parts', 'aria-label': 'Partes del video' });
    const status = createElement('p', {
      class: 'video-parts__status',
      'data-video-status': '',
      'aria-live': 'polite',
    });
    const list = createElement('ol', { class: 'video-parts__list' });
    videoParts.forEach((part) => {
      const item = createElement('li');
      const button = createElement('button', {
        type: 'button',
        class: 'video-parts__item',
        'data-video-part': String(part.number),
      });
      button.append(createElement('span', { class: 'video-parts__number', 'aria-hidden': 'true' }, String(part.number)));
      button.append(createElement('span', { class: 'visually-hidden', 'data-video-part-label': '' }));
      button.append(createElement('span', { class: 'video-parts__check', 'aria-hidden': 'true', hidden: '' }, '✓'));
      item.append(button);
      list.append(item);
    });

    const controls = createElement('div', { class: 'video-parts__controls' });
    const prev = createElement('button', { type: 'button', class: 'btn btn-outline-secondary btn-sm', 'data-video-prev': '' });
    prev.innerHTML = '<span aria-hidden="true">‹</span> Parte anterior';
    const next = createElement('button', { type: 'button', class: 'btn btn-outline-secondary btn-sm', 'data-video-next': '' });
    next.innerHTML = 'Parte siguiente <span aria-hidden="true">›</span>';
    controls.append(prev, list, next);
    nav.append(status, controls);

    nav.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-video-prev')) selectVideoPart(currentVideoPart - 1);
      else if (button.hasAttribute('data-video-next')) selectVideoPart(currentVideoPart + 1);
      else if (button.dataset.videoPart) selectVideoPart(Number(button.dataset.videoPart));
    });
    return nav;
  }

  /** Refleja en la paginación la parte actual y las completadas. */
  function updateVideoPager(announce = '') {
    const nav = elements.panel.querySelector('.video-parts');
    if (!nav) return;
    const part = videoParts.find((item) => item.number === currentVideoPart);
    nav.querySelectorAll('[data-video-part]').forEach((button) => {
      const number = Number(button.dataset.videoPart);
      const item = videoParts.find((candidate) => candidate.number === number);
      const done = completedVideoParts.has(number);
      const isCurrent = number === currentVideoPart;
      button.classList.toggle('is-current', isCurrent);
      button.classList.toggle('is-completed', done);
      if (isCurrent) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.querySelector('.video-parts__check').hidden = !done;
      button.querySelector('[data-video-part-label]').textContent =
        `${partLabel(item)}${done ? ', completada' : ''}`;
    });
    nav.querySelector('[data-video-prev]').disabled = currentVideoPart <= 1;
    nav.querySelector('[data-video-next]').disabled = currentVideoPart >= videoParts.length;
    const done = completedVideoParts.size;
    nav.querySelector('[data-video-status]').textContent =
      `${announce}${partLabel(part)} · ${done} de ${videoParts.length} completadas`;
  }

  /** Cambia a otra parte: un iframe nuevo para la parte y el seguimiento continúa en la misma sesión. */
  function selectVideoPart(number) {
    const part = videoParts.find((item) => item.number === number);
    if (!part || number === currentVideoPart) return;
    const frame = document.getElementById(VIDEO_IFRAME_ID);
    if (!frame) return;

    currentVideoPart = number;
    const newFrame = frame.cloneNode(false);
    newFrame.src = part.embedUrl;
    newFrame.title = frameTitleFor(part);
    frame.replaceWith(newFrame);

    if (typeof cambiar_parte_video === 'function') cambiar_parte_video(number, newFrame);
    updateVideoPager();
  }

  /** El seguimiento avisa qué partes están completas (también las de sesiones anteriores). */
  function handleVideoState({ completadas = [] } = {}) {
    const before = completedVideoParts;
    completedVideoParts = new Set(completadas);
    const justCompleted = completedVideoParts.has(currentVideoPart) && !before.has(currentVideoPart);
    const nextPart = videoParts.find((item) => item.number === currentVideoPart + 1);
    // Sin avance automático: se avisa que puede continuar con la siguiente parte.
    const announce = justCompleted
      ? `Parte ${currentVideoPart} completada.${nextPart ? ' Puedes continuar con la siguiente. ' : ' '}`
      : '';
    updateVideoPager(announce);
  }

  const renderers = Object.freeze({
    video(resource, type, topic) {
      videoParts = videoPartsOf(resource);
      currentVideoPart = videoParts[0]?.number ?? 1;
      completedVideoParts = new Set(savedCompletedParts(topic.id));
      videoFrameTitle = `${type.label}: ${topic.title}`;
      if (videoParts.length === 0) return [createEmptyState(type.label)];

      const frame = createFrame(videoParts[0].embedUrl, frameTitleFor(videoParts[0]), 'resource-frame--fill', VIDEO_IFRAME_ID);
      // Con una sola parte no hay paginación.
      return videoParts.length > 1 ? [frame, createVideoPager()] : [frame];
    },

    document(resource, type, topic) {
      if (!resource.src) return [createEmptyState(type.label)];
      return [
        createFrame(
          resource.src,
          `${type.label}: ${topic.title}`,
          'resource-frame--fill resource-frame--document',
          DOCUMENT_IFRAME_ID
        ),
        // En otra pestaña no hay sesión ni seguimiento.
        createOpenLink(resource.src, 'Abrir el documento en una pestaña nueva'),
      ];
    },

    multimedia(resource, type, topic) {
      if (!resource.src) return [createEmptyState(type.label)];
      // Se carga después de preparar su avance guardado (ver selectResource).
      return [
        createFrame(null, `${type.label}: ${topic.title}`, 'resource-frame--fill', MULTIMEDIA_IFRAME_ID),
        createOpenLink(resource.src, 'Abrir el multimedia en una pestaña nueva'),
      ];
    },
  });

  // ---------------------------------------------------------------------------
  // Pestañas
  // ---------------------------------------------------------------------------

  function getTabs() {
    return [...elements.tabs.querySelectorAll('[role="tab"]')];
  }

  function selectResource(resourceKey, { focus = false } = {}) {
    const type = config.resourceTypes.find((item) => item.key === resourceKey);
    if (!type || !activeTopic) return;

    getTabs().forEach((tab) => {
      const isSelected = tab.dataset.resourceKey === resourceKey;
      tab.classList.toggle('active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      if (isSelected) {
        elements.panel.setAttribute('aria-labelledby', tab.id);
        if (focus) tab.focus();
      }
    });

    const resource = activeTopic.resources[resourceKey] ?? {};
    stopAllTracking();
    activeSessionId = crypto.randomUUID();
    elements.panel.replaceChildren(...renderers[resourceKey](resource, type, activeTopic));
    if (resourceKey === 'video') updateVideoPager();

    // El seguimiento solo aplica a videos de Vimeo (el SDK no soporta YouTube).
    const trackedIframeId = VIMEO_TRACKED_IFRAMES[resourceKey];
    if (trackedIframeId) {
      const iframe = document.getElementById(trackedIframeId);
      const allVimeo = videoParts.every((part) => new URL(part.embedUrl).hostname === 'player.vimeo.com');
      if (iframe && allVimeo && typeof seguimiento_reproductor_video === 'function') {
        seguimiento_reproductor_video(trackedIframeId, {
          topicId: activeTopic.id,
          idSesion: activeSessionId,
          recurso: resourceKey,
          idUsuario: userId,
          idCurso: courseId,
          idRecurso: resource.id ?? null,
          partes: videoParts.map((part) => ({
            parte: part.number,
            idVideo: (new URL(part.embedUrl).pathname.match(/\/video\/(\d+)/) ?? [])[1] ?? '',
          })),
          parteInicial: currentVideoPart,
          partesCompletadas: [...completedVideoParts],
          alCambiarEstado: handleVideoState,
        });
      }
    }

    // El documento HTML es del mismo origen: se sigue al terminar de cargar.
    if (resourceKey === 'document' && typeof seguimiento_documento_html === 'function') {
      const frame = document.getElementById(DOCUMENT_IFRAME_ID);
      const sessionId = activeSessionId;
      const topicId = activeTopic.id;
      frame?.addEventListener('load', () => {
        // Se ignora si ya se cambió de recurso mientras cargaba.
        if (sessionId !== activeSessionId) return;
        seguimiento_documento_html(frame, {
          idSesion: sessionId,
          idUsuario: userId,
          idCurso: courseId,
          idRecurso: resource.id ?? null,
          // Secciones ya vistas según la consulta del seguimiento (ps 122).
          paginasVistas: resourceProgress[topicId]?.document?.seenPages ?? [],
          // Con la consulta hecha, la API manda sobre lo guardado en el navegador.
          historialConsultado: progressConsulted,
        });
      });
    }

    // El multimedia es del mismo origen: antes de cargarlo se deja listo su
    // avance guardado (también el de la API) y luego se sigue lo que se marca.
    if (resourceKey === 'multimedia' && resource.src) {
      const frame = document.getElementById(MULTIMEDIA_IFRAME_ID);
      if (frame && typeof seguimiento_multimedia === 'function') {
        seguimiento_multimedia(frame, resource.src, {
          idSesion: activeSessionId,
          idUsuario: userId,
          idCurso: courseId,
          idRecurso: resource.id ?? null,
          storageKey: resource.storageKey ?? null,
          // Avance guardado en la API según la consulta del seguimiento (ps 122).
          avanceGuardado: resourceProgress[activeTopic.id]?.multimedia?.savedState ?? null,
          historialConsultado: progressConsulted,
        });
      } else if (frame) {
        frame.src = resource.src;
      }
    }
  }

  function buildTabs() {
    const tabs = config.resourceTypes.map((type) => {
      const tab = createElement('button', {
        type: 'button',
        class: `nav-link resource-tab resource-tab--${type.key}`,
        role: 'tab',
        id: `resource-tab-${type.key}`,
        'aria-controls': 'resource-panel',
      });
      tab.dataset.resourceKey = type.key;
      tab.insertAdjacentHTML(
        'afterbegin',
        `<span class="resource-tab__icon"><svg aria-hidden="true"><use href="#${type.icon}"/></svg></span>`
      );
      tab.append(document.createTextNode(type.label));
      return tab;
    });
    elements.tabs.replaceChildren(...tabs);
  }

  function handleTabKeydown(event) {
    const tabs = getTabs();
    const index = tabs.indexOf(document.activeElement);
    if (index === -1) return;

    const moves = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let nextIndex = null;
    if (event.key in moves) nextIndex = (index + moves[event.key] + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    selectResource(tabs[nextIndex].dataset.resourceKey, { focus: true });
  }

  // ---------------------------------------------------------------------------
  // API pública
  // ---------------------------------------------------------------------------

  /**
   * @param {object} options
   * @param {HTMLElement} options.modalElement
   * @param {typeof MiRed.courseConfig} options.courseConfig
   */
  /**
   * @param {object} options
   * @param {HTMLElement} options.modalElement
   * @param {object} options.courseConfig
   * @param {() => void} [options.onClose]  al cerrar el visor (tras guardar el avance final)
   * @param {(data: {courseId: string, userId: string|null}) => void} [options.onLmsDataChange]
   *        cuando el LMS envía otro id de curso o de persona
   */
  function initResourceViewer({ modalElement, courseConfig, onClose, onLmsDataChange }) {
    config = courseConfig;
    callbacks = { onClose: onClose ?? null, onLmsDataChange: onLmsDataChange ?? null };
    modal = bootstrap.Modal.getOrCreateInstance(modalElement);
    elements = {
      eyebrow: modalElement.querySelector('[data-viewer-eyebrow]'),
      title: modalElement.querySelector('[data-viewer-title]'),
      tabs: modalElement.querySelector('[data-viewer-tabs]'),
      panel: modalElement.querySelector('[data-viewer-panel]'),
    };

    buildTabs();
    elements.tabs.addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) selectResource(tab.dataset.resourceKey);
    });
    elements.tabs.addEventListener('keydown', handleTabKeydown);

    window.addEventListener('message', handleLmsMessage);
    requestLmsData();

    // Antes de ocultar: el iframe aún existe y se guarda el avance final.
    modalElement.addEventListener('hide.bs.modal', () => {
      stopDocumentTracking();
      stopMultimediaTracking();
    });

    modalElement.addEventListener('hidden.bs.modal', () => {
      stopAllTracking();
      activeSessionId = null;
      elements.panel.replaceChildren();
      activeTopic = null;
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
      returnFocusTo = null;
      // El historial consultado ya no incluye lo que se acaba de hacer: hasta
      // que llegue la nueva consulta se usa también lo guardado en el navegador.
      progressConsulted = false;
      callbacks.onClose?.();
    });
  }

  /**
   * Abre el visor de un tema en el formato indicado.
   * @param {string} topicId
   * @param {string} resourceKey
   */
  function openResource(topicId, resourceKey) {
    const topic = config.topics.find((item) => item.id === topicId);
    if (!topic) return;

    activeTopic = topic;
    returnFocusTo = document.activeElement;
    elements.eyebrow.textContent = `${config.topicLabel} ${topic.number}`;
    elements.title.textContent = topic.title;
    selectResource(resourceKey);
    modal.show();
  }

  /** Id del curso actual (el que envió el LMS o el valor por defecto). */
  function getCourseId() {
    return courseId;
  }

  /** Id de la persona que envió el LMS (null mientras no llegue). */
  function getUserId() {
    return userId;
  }

  /** Datos completos que envió el LMS y la URL de sus módulos (null mientras no lleguen). */
  function getLmsData() {
    return { datos: lmsData, urlModulos: lmsModulesUrl };
  }

  MiRed.resourceViewer = Object.freeze({
    initResourceViewer,
    openResource,
    toVideoEmbedUrl,
    getCourseId,
    getUserId,
    getLmsData,
    setResourceProgress,
  });
})((window.MiRed = window.MiRed || {}));
