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

  /** Identifica cada interacción con un recurso (una apertura = una sesión). */
  let activeSessionId = null;
  /** Id del curso que envía el LMS (ventana padre) por postMessage. */
  let courseId = 2;
  /** Id de la persona que envía el LMS por postMessage (sin él no hay seguimiento). */
  let userId = 74;
  /** Avisos hacia app.js: cierre del visor y llegada de datos del LMS. */
  let callbacks = { onClose: null, onLmsDataChange: null };

  /**
   * Recibe los datos que envía el LMS:
   *   { tipo: 'ID_CURSO', idCurso, idUsuario }   (idUsuario puede venir aquí)
   *   { tipo: 'ID_USUARIO', idUsuario }
   */
  function handleLmsMessage(event) {
    if (event.source !== window.parent) return;
    const allowed =
      event.origin === window.location.origin || (config.lmsOrigins ?? []).includes(event.origin);
    if (!allowed) return;
    const data = event.data;
    if (data?.tipo !== 'ID_CURSO' && data?.tipo !== 'ID_USUARIO') return;

    let changed = false;
    if (data.tipo === 'ID_CURSO' && data.idCurso != null && String(data.idCurso) !== String(courseId)) {
      courseId = String(data.idCurso);
      changed = true;
    }
    if (data.idUsuario != null && data.idUsuario !== '' && String(data.idUsuario) !== userId) {
      userId = String(data.idUsuario);
      changed = true;
    }
    if (changed) callbacks.onLmsDataChange?.({ courseId, userId });
  }

  /** Si la página está embebida en el LMS, le pide el id del curso y el de la persona. */
  function requestLmsData() {
    if (window.parent === window) return;
    const origins = config.lmsOrigins ?? [];
    // Sin orígenes configurados no se sabe a quién enviar: se espera el mensaje del LMS.
    origins.forEach((origin) => {
      window.parent.postMessage({ tipo: 'SOLICITAR_ID_CURSO' }, origin);
      window.parent.postMessage({ tipo: 'SOLICITAR_ID_USUARIO' }, origin);
    });
  }

  function stopVideoTracking() {
    if (typeof detener_seguimiento_video === 'function') detener_seguimiento_video();
  }

  /** Guarda el avance final de la sesión del documento HTML en curso. */
  function stopDocumentTracking() {
    if (typeof detener_seguimiento_documento === 'function') detener_seguimiento_documento();
  }

  function createFrame(src, title, extraClass, id) {
    const wrapper = createElement('div', { class: `resource-frame ${extraClass}` });
    wrapper.append(
      createElement('iframe', {
        ...(id ? { id } : {}),
        src,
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

  const renderers = Object.freeze({
    video(resource, type, topic) {
      const embedUrl = toVideoEmbedUrl(resource.url);
      if (!embedUrl) return [createEmptyState(type.label)];
      return [
        createFrame(embedUrl, `${type.label}: ${topic.title}`, 'ratio ratio-16x9', VIDEO_IFRAME_ID),
      ];
    },

    document(resource, type, topic) {
      if (!resource.src) return [createEmptyState(type.label)];
      return [
        createFrame(
          resource.src,
          `${type.label}: ${topic.title}`,
          'resource-frame--document',
          DOCUMENT_IFRAME_ID
        ),
        // En otra pestaña no hay sesión ni seguimiento.
        createOpenLink(resource.src, 'Abrir el documento en una pestaña nueva'),
      ];
    },

    multimedia(resource, type, topic) {
      if (!resource.src) return [createEmptyState(type.label)];
      return [
        createFrame(resource.src, `${type.label}: ${topic.title}`, 'ratio ratio-16x9'),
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
    stopDocumentTracking();
    stopVideoTracking();
    activeSessionId = crypto.randomUUID();
    elements.panel.replaceChildren(...renderers[resourceKey](resource, type, activeTopic));

    // El seguimiento solo aplica a videos de Vimeo (el SDK no soporta YouTube).
    const trackedIframeId = VIMEO_TRACKED_IFRAMES[resourceKey];
    if (trackedIframeId) {
      const iframe = document.getElementById(trackedIframeId);
      if (iframe && new URL(iframe.src).hostname === 'player.vimeo.com') {
        seguimiento_reproductor_video(trackedIframeId, {
          topicId: activeTopic.id,
          idSesion: activeSessionId,
          recurso: resourceKey,
          idUsuario: userId,
          idCurso: courseId,
          idRecurso: resource.id ?? null,
        });
      }
    }

    // El documento HTML es del mismo origen: se sigue al terminar de cargar.
    if (resourceKey === 'document' && typeof seguimiento_documento_html === 'function') {
      const frame = document.getElementById(DOCUMENT_IFRAME_ID);
      const sessionId = activeSessionId;
      frame?.addEventListener('load', () => {
        // Se ignora si ya se cambió de recurso mientras cargaba.
        if (sessionId !== activeSessionId) return;
        seguimiento_documento_html(frame, {
          idSesion: sessionId,
          idUsuario: userId,
          idCurso: courseId,
          idRecurso: resource.id ?? null,
        });
      });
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
    modalElement.addEventListener('hide.bs.modal', stopDocumentTracking);

    modalElement.addEventListener('hidden.bs.modal', () => {
      stopDocumentTracking();
      stopVideoTracking();
      activeSessionId = null;
      elements.panel.replaceChildren();
      activeTopic = null;
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
      returnFocusTo = null;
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

  MiRed.resourceViewer = Object.freeze({
    initResourceViewer,
    openResource,
    toVideoEmbedUrl,
    getCourseId,
    getUserId,
  });
})((window.MiRed = window.MiRed || {}));
