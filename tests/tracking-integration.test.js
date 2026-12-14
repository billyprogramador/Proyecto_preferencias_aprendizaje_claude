/**
 * Integración: adaptador de seguimiento → coordinador → interfaz.
 * La interfaz se reemplaza por espías para verificar qué recibe y cuántas veces.
 */
'use strict';

const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts, plain } = require('./helpers/load-scripts');

const TOPICS = Array.from({ length: 7 }, (_, index) => ({ id: `tema-${index + 1}` }));

function setup() {
  const calls = { renderOverallProgress: [], applyTopicStates: [] };
  const MiRed = loadScripts(
    [
      'js/progress/progress-calculator.js',
      'js/progress/topic-access.js',
      'js/progress/course-progress.js',
      'js/integration/tracking-adapter.js',
    ],
    {
      progressIndicator: {
        renderOverallProgress: (percentage) => calls.renderOverallProgress.push(percentage),
      },
      topicCards: {
        applyTopicStates: (states) => calls.applyTopicStates.push(plain(states)),
      },
    }
  );
  MiRed.courseProgress.initCourseProgress(TOPICS);
  return { MiRed, calls };
}

describe('courseProgress', () => {
  let MiRed;
  let calls;
  beforeEach(() => ({ MiRed, calls } = setup()));

  test('el arranque pinta 0 % y bloquea desde el tema 2', () => {
    assert.deepEqual(calls.renderOverallProgress, [0]);
    const [states] = calls.applyTopicStates;
    assert.equal(states[0].status, 'available');
    assert.ok(states.slice(1).every((state) => state.status === 'locked'));
  });

  test('cada actualización pinta la interfaz exactamente una vez', () => {
    MiRed.courseProgress.updateCourseProgress(['tema-1']);
    assert.equal(calls.renderOverallProgress.length, 2);
    assert.equal(calls.applyTopicStates.length, 2);
  });

  test('getCompletedTopicIds devuelve una copia que no altera el estado interno', () => {
    MiRed.courseProgress.updateCourseProgress(['tema-1']);
    const copy = MiRed.courseProgress.getCompletedTopicIds();
    copy.push('tema-7');
    assert.deepEqual(plain(MiRed.courseProgress.getCompletedTopicIds()), ['tema-1']);
  });

  test('cada actualización reemplaza el estado anterior (no lo acumula)', () => {
    MiRed.courseProgress.updateCourseProgress(['tema-1', 'tema-2']);
    const result = MiRed.courseProgress.updateCourseProgress(['tema-1']);
    assert.equal(result.percentage, 14);
  });
});

describe('trackingAdapter', () => {
  let MiRed;
  let calls;
  beforeEach(() => ({ MiRed, calls } = setup()));

  test('applyCompletedTopicIds actualiza progreso y acceso', () => {
    const result = plain(MiRed.trackingAdapter.applyCompletedTopicIds(['tema-1', 'tema-2']));
    assert.deepEqual(result, { completedTopicIds: ['tema-1', 'tema-2'], percentage: 29 });
    assert.equal(calls.renderOverallProgress.at(-1), 29);
    assert.equal(calls.applyTopicStates.at(-1)[2].status, 'available');
  });

  test('varios formatos del mismo tema no duplican el avance', () => {
    const result = MiRed.trackingAdapter.applyCompletedTopicIds([
      'tema-1', // video
      'tema-1', // documento
      'tema-1', // multimedia
    ]);
    assert.equal(result.percentage, 14);
  });

  test('processTrackingResponse delega en la función de extracción', () => {
    const response = { cualquier: 'estructura' };
    let received;
    const result = MiRed.trackingAdapter.processTrackingResponse(response, (value) => {
      received = value;
      return ['tema-1', 'tema-2', 'tema-3'];
    });
    assert.equal(received, response);
    assert.equal(result.percentage, 43);
  });

  test('processTrackingResponse exige una función de extracción', () => {
    assert.throws(() => MiRed.trackingAdapter.processTrackingResponse({}), {
      name: 'TypeError',
    });
    assert.throws(() => MiRed.trackingAdapter.processTrackingResponse({}, 'no-es-funcion'), {
      name: 'TypeError',
    });
    // El fallo no debe modificar la interfaz.
    assert.equal(calls.renderOverallProgress.length, 1);
  });

  test('una extracción vacía o nula deja el curso en 0 %', () => {
    assert.equal(MiRed.trackingAdapter.processTrackingResponse({}, () => null).percentage, 0);
    assert.equal(MiRed.trackingAdapter.processTrackingResponse({}, () => []).percentage, 0);
  });

  test('ignora temas desconocidos en la respuesta', () => {
    const result = MiRed.trackingAdapter.applyCompletedTopicIds(['tema-1', 'tema-8', 'x']);
    assert.deepEqual(plain(result.completedTopicIds), ['tema-1']);
  });
});

describe('consulta del seguimiento (ps 122)', () => {
  // Ids de recurso como en course-config: tema-N → video 4N-3, documento 4N-2, multimedia 4N.
  const CONFIG = {
    completionResources: ['video', 'document', 'multimedia'],
    topics: TOPICS.map((topic, index) => ({
      ...topic,
      resources: {
        video: { id: 4 * index + 1 },
        document: { id: 4 * index + 2 },
        multimedia: { id: 4 * index + 4 },
      },
    })),
  };

  let MiRed;
  let calls;
  beforeEach(() => ({ MiRed, calls } = setup()));

  test('un tema se completa con cualquiera de sus recursos completados', () => {
    const response = {
      recursos: [
        { id_recurso: 1, porcentaje: 100, completado: 1 }, // video del tema 1
        { id_recurso: '6', porcentaje: 100, completado: '1' }, // documento del tema 2
        { id_recurso: 16, porcentaje: 92, completado: 1 }, // multimedia del tema 4
        { id_recurso: 9, porcentaje: 40, completado: 0 }, // video del tema 3, sin completar
      ],
    };
    const ids = MiRed.trackingAdapter.extractCompletedTopicIds(
      response,
      CONFIG.topics,
      CONFIG.completionResources
    );
    assert.deepEqual(plain(ids), ['tema-1', 'tema-2', 'tema-4']);
  });

  test('solo cuentan los formatos de completionResources', () => {
    const ids = MiRed.trackingAdapter.extractCompletedTopicIds(
      { recursos: [{ id_recurso: 4, completado: 1 }] }, // multimedia del tema 1
      CONFIG.topics,
      ['video', 'document']
    );
    assert.deepEqual(plain(ids), []);
  });

  test('encuentra el campo dentro de los datos de la respuesta y acepta objetos', () => {
    const response = { success: true, data: { recursos: [{ id_recurso: '5', completado: 1 }] } };
    const ids = MiRed.trackingAdapter.extractCompletedTopicIds(
      response,
      CONFIG.topics,
      CONFIG.completionResources
    );
    assert.deepEqual(plain(ids), ['tema-2']);
  });

  test('sin el campo devuelve null', () => {
    assert.equal(
      MiRed.trackingAdapter.extractCompletedTopicIds({ success: false }, CONFIG.topics, ['video']),
      null
    );
  });

  test('avance por recurso: se asigna a su tema y formato, sin sumarse', () => {
    const response = {
      data: {
        recursos: [
          { id_recurso: 1, porcentaje: '40.6', completado: 0 }, // video tema 1
          { id_recurso: '2', porcentaje: 15, completado: 0 }, // documento tema 1
          { id_recurso: 8, porcentaje: 92, completado: 1 }, // multimedia tema 2 (≥ 90 %)
          { id_recurso: 2, porcentaje: 10, completado: 0 }, // fila repetida: gana el mayor
          { id_recurso: 999, porcentaje: 50, completado: 0 }, // recurso ajeno: se ignora
        ],
      },
    };
    assert.deepEqual(plain(MiRed.trackingAdapter.extractResourceProgress(response, CONFIG.topics)), {
      'tema-1': {
        video: { percentage: 41, completed: false },
        document: { percentage: 15, completed: false },
      },
      'tema-2': { multimedia: { percentage: 100, completed: true } },
    });
  });

  test('video por partes: entrega las partes completadas', () => {
    const response = {
      recursos: [
        { id_recurso: 1, tipo: 'video', porcentaje: 50, completado: 0, partes_completadas: [2, '1', 'x'] },
      ],
    };
    assert.deepEqual(plain(MiRed.trackingAdapter.extractResourceProgress(response, CONFIG.topics)), {
      'tema-1': { video: { percentage: 50, completed: false, completedParts: [1, 2] } },
    });
  });

  test('documento y multimedia: entrega lo ya visto', () => {
    const avance = { seen: { d1: 1 }, tabs: {}, last: 0 };
    const response = {
      recursos: [
        { id_recurso: 2, tipo: 'documento', porcentaje: 15, completado: 0, paginas_vistas: [3, 1] },
        { id_recurso: 4, tipo: 'multimedia', porcentaje: 2, completado: 0, avance_multimedia: JSON.stringify(avance) },
      ],
    };
    assert.deepEqual(plain(MiRed.trackingAdapter.extractResourceProgress(response, CONFIG.topics)), {
      'tema-1': {
        document: { percentage: 15, completed: false, seenPages: [1, 3] },
        multimedia: { percentage: 2, completed: false, savedState: JSON.stringify(avance) },
      },
    });
  });

  test('sin el campo "recursos" el avance por recurso es null y no se avisa', async () => {
    assert.equal(MiRed.trackingAdapter.extractResourceProgress({ success: true }, CONFIG.topics), null);
    let avisos = 0;
    await MiRed.trackingAdapter.syncCourseProgress({
      courseId: '2',
      courseConfig: CONFIG,
      consult: async () => ({ success: true }),
      onResourceProgress: () => avisos++,
    });
    assert.equal(avisos, 0);
  });

  test('syncCourseProgress entrega el avance por recurso', async () => {
    const recibido = [];
    await MiRed.trackingAdapter.syncCourseProgress({
      courseId: '2',
      courseConfig: CONFIG,
      consult: async () => ({
        recursos: [{ id_recurso: 6, porcentaje: 30, completado: 0 }],
      }),
      onResourceProgress: (progress) => recibido.push(plain(progress)),
    });
    assert.deepEqual(recibido, [{ 'tema-2': { document: { percentage: 30, completed: false } } }]);
  });

  test('syncCourseProgress aplica el avance consultado', async () => {
    let consultedWith;
    const result = await MiRed.trackingAdapter.syncCourseProgress({
      courseId: '2',
      userId: '15',
      courseConfig: CONFIG,
      consult: async (courseId, userId) => {
        consultedWith = [courseId, userId];
        return { recursos: [{ id_recurso: 1, completado: 1 }, { id_recurso: 6, completado: 1 }, { id_recurso: 9, completado: 1 }] };
      },
    });
    assert.deepEqual(consultedWith, ['2', '15']);
    assert.equal(result.percentage, 43);
    assert.equal(calls.renderOverallProgress.at(-1), 43);
  });

  test('si la consulta falla, el progreso actual se conserva', async () => {
    MiRed.trackingAdapter.applyCompletedTopicIds(['tema-1']);
    const before = calls.renderOverallProgress.length;
    const originalWarn = console.warn;
    console.warn = () => {};
    try {
      for (const consult of [async () => null, async () => { throw new Error('red'); }, async () => ({})]) {
        assert.equal(
          await MiRed.trackingAdapter.syncCourseProgress({ courseId: '2', courseConfig: CONFIG, consult }),
          null
        );
      }
    } finally {
      console.warn = originalWarn;
    }
    assert.equal(calls.renderOverallProgress.length, before);
    assert.deepEqual(plain(MiRed.courseProgress.getCompletedTopicIds()), ['tema-1']);
  });

  test('una consulta antigua no pisa a una más reciente', async () => {
    let releaseOld;
    const old = MiRed.trackingAdapter.syncCourseProgress({
      courseId: '2',
      courseConfig: CONFIG,
      consult: () => new Promise((resolve) => (releaseOld = () => resolve({ recursos: [] }))),
    });
    await MiRed.trackingAdapter.syncCourseProgress({
      courseId: '2',
      courseConfig: CONFIG,
      consult: async () => ({ recursos: [{ id_recurso: 1, completado: 1 }] }),
    });
    releaseOld();
    assert.equal(await old, null);
    assert.deepEqual(plain(MiRed.courseProgress.getCompletedTopicIds()), ['tema-1']);
  });
});
