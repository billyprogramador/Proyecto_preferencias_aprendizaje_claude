# Seguimiento del multimedia con la API (guía para otro proyecto)

Esta guía explica cómo la plantilla del curso se conecta con la API de seguimiento (`UNABVirtualAPI_seguimientoLMS`) y cómo envía el avance de los **multimedias interactivos** (los generados con la skill `pptx-a-multimedia-accesible`). Incluye el código de las funciones que hacen falta para reutilizarlo.

> El código PHP de la API no está en este repositorio. Aquí se documenta lo que la plantilla envía y lo que espera recibir.

---

## 1. Visión general

```
Canvas (ventana padre)
  │  1. postMessage { subject: 'openBridge' }          ← la plantilla abre el puente
  │  2. postMessage { subject: 'conection', datos, token_session, urlModulos }
  ▼
Plantilla (index.html, en un iframe de Canvas)
  │  3. ps 118  datos del LMS  ──────────────►  API  → responde session, _token1, _token2
  │  4. ps 122  consulta del avance  ────────►  API  → responde recursos[] (con avance_multimedia)
  │
  │  Al abrir el multimedia (iframe del mismo origen):
  │  5. deja en localStorage el avance guardado (API + navegador)
  │  6. ps 119  inicio de sesión del recurso ►  API
  │  7. ps 123  avance (cada cambio y al cerrar) ► API
  ▼
Multimedia (contenido/tema-N/actividad/index.html)
     guarda su avance en localStorage["<RECURSO>-avance"]
```

Idea clave: **el multimedia no se modifica**. Guarda su propio avance en `localStorage`, y la plantilla, que es del mismo origen, lo lee, lo envía a la API y, al volver a abrirlo, le deja preparado el avance que viene de la API.

---

## 2. Archivos y orden de carga

```html
<script src="js/config/course-config.js" defer></script>     <!-- ids de recursos, orígenes del LMS -->
<script src="js/ui/resource-viewer.js" defer></script>       <!-- puente con el LMS y visor de recursos -->
<script src="js/integration/tracking-adapter.js" defer></script> <!-- interpreta la respuesta del ps 122 -->
<script src="js/seguimiento/credenciales.js" defer></script> <!-- credenciales (NO va al repositorio) -->
<script src="js/seguimiento/manager.js" defer></script>      <!-- comunicación con la API -->
<script src="js/seguimiento/multimedia.js" defer></script>   <!-- seguimiento del multimedia -->
<script src="js/app.js" defer></script>                      <!-- conecta todo -->
```

`credenciales.js` debe cargarse **antes** que `manager.js`. Si no existe, se envía sin credenciales y la consola lo avisa.

---

## 3. Configuración

### 3.1 Credenciales (`js/seguimiento/credenciales.js`)

Se copia desde `credenciales.example.js` y se excluye del repositorio (`.gitignore`). **Al subir la plantilla al LMS hay que subir este archivo aparte.**

```js
window.CREDENCIALES_SEGUIMIENTO = Object.freeze({
  correo: '',
  session: '',
  _token1: '',
  _token2: '',
});
```

`session`, `_token1` y `_token2` son valores de respaldo: los reales llegan en la respuesta del ps 118 y reemplazan a estos en memoria.

### 3.2 Curso (`js/config/course-config.js`)

```js
// Cada tema declara el id_recurso de la tabla preferencias_recursos
defineTopic({
  number: 5,
  resourceIds: { video: 13, document: 14, multimedia: 15 },
  title: 'Subsistema de riesgos laborales',
  // ...
});
// El multimedia de cada tema se busca en contenido/tema-N/actividad/index.html

MiRed.courseConfig = Object.freeze({
  // Origen de Canvas: solo se aceptan sus mensajes
  lmsOrigins: Object.freeze(['https://unab.instructure.com']),
  // Nombres de los campos que traen cada dato en el mensaje del LMS
  lmsDataKeys: Object.freeze({
    userId: Object.freeze(['id']),               // id de Canvas (users/self)
    courseId: Object.freeze(['idcurso']),
    session: Object.freeze(['token_session']),   // sesión de Canvas, va como `session` en el ps 118
  }),
  // Un tema se completa con UNO de estos recursos (multimedia: desde el 90 %)
  completionResources: Object.freeze(['video', 'document', 'multimedia']),
  // ...
});
```

### 3.3 API (`js/seguimiento/manager.js`)

```js
const API_URL_SEGUIMIENTO = 'https://unabdigital.unab.edu.co/UNABVirtualAPI_seguimientoLMS/api/';

const PS_DATOS_LMS = 118;           // datos que entrega el LMS → devuelve session y tokens
const PS_INICIO_SESION = 119;       // inicio de la sesión de un recurso
const PS_AVANCE_DOCUMENTO = 120;    // preferencias_seguimientoPDF
const PS_AVANCE_VIDEO = 121;        // preferencias_seguimientoVideo
const PS_CONSULTA_SEGUIMIENTO = 122;// avance de la persona en el curso
const PS_AVANCE_MULTIMEDIA = 123;   // preferencias_seguimientoMultimedia
```

Un **único endpoint** recibe todo; el campo `ps` dice a la API qué hacer.

### 3.4 Base de datos

Cada multimedia debe existir en `preferencias_recursos` con su `id_recurso` (el mismo de `resourceIds.multimedia`) y el `idcurso` **real de Canvas**.

---

## 4. Paso 1: puente con el LMS (`resource-viewer.js`)

La plantilla está dentro de un iframe de Canvas. Al iniciar, le pide los datos a la ventana padre:

```js
function requestLmsData() {
  if (window.parent === window) return;            // fuera de Canvas no hay puente
  const message = { subject: 'openBridge', mensaje: window.location.href };
  const origins = config.lmsOrigins ?? [];
  if (origins.length === 0) window.parent.postMessage(message, '*');
  else origins.forEach((origin) => window.parent.postMessage(message, origin));
}
```

Canvas responde `{ subject: 'conection', urlModulos, token_session, datos }`. La plantilla solo acepta mensajes de la ventana padre y de los orígenes configurados:

```js
function handleLmsMessage(event) {
  if (event.source !== window.parent) return;
  const origins = config.lmsOrigins ?? [];
  const sameOrigin = event.origin === window.location.origin;
  if (!sameOrigin && origins.length > 0 && !origins.includes(event.origin)) return;
  const data = event.data;

  if (data?.subject === 'conection') {
    let datos = data.datos;
    if (typeof datos === 'string') { try { datos = JSON.parse(datos); } catch { /* texto */ } }
    const keys = config.lmsDataKeys ?? {};
    const newUserId = findValue(datos, keys.userId ?? []);
    const newCourseId = findValue(datos, keys.courseId ?? []);
    const { datos: _omitido, ...mensaje } = data;
    const lmsSession = findValue(mensaje, keys.session ?? [], 3);

    // Primero el ps 118 (queda pendiente) y después los ids, que disparan la
    // consulta ps 122: así la consulta espera a tener los tokens.
    registrarDatosLms({ idUsuario: newUserId, idCurso: newCourseId, datos, session: lmsSession });
    applyLmsIds(newCourseId, newUserId);   // guarda los ids y llama a onLmsDataChange → ps 122
  }
}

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

window.addEventListener('message', handleLmsMessage);
requestLmsData();
```

> Para probar fuera de Canvas se pueden fijar `courseId` y `userId` en `resource-viewer.js`, pero **deben volver a `null` antes de subir al LMS**.

---

## 5. Paso 2: comunicación con la API (`manager.js`)

### 5.1 Formato de los envíos

La API lee `$_POST`: todo se envía como **formulario** (`application/x-www-form-urlencoded`). Los objetos van como texto JSON en su campo.

```js
function aFormularioSeguimiento(cuerpo) {
  const formulario = new URLSearchParams();
  Object.entries(cuerpo).forEach(([campo, valor]) => {
    if (valor === null || valor === undefined) return;
    formulario.append(campo, typeof valor === 'object' ? JSON.stringify(valor) : String(valor));
  });
  return formulario;
}
```

### 5.2 Envío único (añade credenciales y espera al ps 118)

```js
let credencialesApi = {};                       // session/_token1/_token2 del ps 118 (en memoria)
let esperaCredencialesApi = Promise.resolve();  // los envíos esperan al ps 118 en curso

function credencialesSeguimiento() {
  return { ...(window.CREDENCIALES_SEGUIMIENTO ?? {}), ...credencialesApi };
}

/** El ps 118 lleva solo el correo; los demás, todas las credenciales. */
function credencialesEnvio(esDatosLms) {
  const c = credencialesSeguimiento();
  if (!esDatosLms) return c;
  return c.correo === undefined ? {} : { correo: c.correo };
}

/** POST a la API. Nunca lanza: { ok, contenido } | false (red) | null (no enviado). */
function solicitudSeguimiento(url, cuerpo) {
  if (!url) return Promise.resolve(null);
  const esDatosLms = cuerpo.ps === PS_DATOS_LMS;
  const esperar = esDatosLms ? Promise.resolve() : esperaCredencialesApi;
  return esperar.then(() => fetch(url, {
    method: 'POST',
    body: aFormularioSeguimiento({ ...credencialesEnvio(esDatosLms), ...cuerpo }),
    keepalive: true,   // el último envío termina aunque se cierre el visor
  }))
    .then((r) => r.text().then((texto) => {
      let contenido = texto;
      try { contenido = JSON.parse(texto); } catch { /* no es JSON */ }
      // La API puede rechazar datos respondiendo HTTP 200: revisar el cuerpo en la consola.
      (r.ok ? console.log : console.error)(`Seguimiento: ps ${cuerpo.ps}, HTTP ${r.status}`, ocultarCredenciales(contenido));
      return { ok: r.ok, contenido };
    }))
    .catch((error) => { console.error('Seguimiento: error al enviar a la API.', error); return false; });
}

function enviarJsonSeguimiento(url, cuerpo) {
  return solicitudSeguimiento(url, cuerpo).then((res) => (res ? res.ok : res));
}
```

`ocultarCredenciales()` copia la respuesta reemplazando `session`, `_token1` y `_token2` por `(oculto)`, para no mostrarlos en la consola.

### 5.3 ps 118: datos del LMS y tokens

Se envía una vez por persona y curso. La respuesta trae los tokens reales (en `data.datosUsuario`); se buscan hasta 3 niveles con `extraerCredencialesApi()`.

```js
function registrarDatosLms({ idUsuario, idCurso, datos, session = null } = {}) {
  // ... valida datos y evita repetir el mismo usuario|curso
  const envio = solicitudSeguimiento(API_URL_SEGUIMIENTO, {
    id_usuario: String(idUsuario),
    id_curso: String(idCurso),
    datos,                                   // objeto del LMS → texto JSON
    ...(session ? { session: String(session) } : {}),   // token_session de Canvas
    ps: PS_DATOS_LMS,
  }).then((res) => {
    const recibidas = res && res.ok ? extraerCredencialesApi(res.contenido) : {};
    credencialesApi = { ...credencialesApi, ...recibidas };
    return res ? res.ok : res;
  });
  esperaCredencialesApi = envio.then(() => undefined);
  return registrarEnvio(envio);
}
```

**Cuerpo enviado:** `correo, id_usuario, id_curso, datos (JSON), session, ps=118`.

### 5.4 ps 119: inicio de la sesión del recurso

Cada vez que se abre un recurso se genera un `id_sesion` nuevo (`crypto.randomUUID()`).

```js
const iniciosSeguimiento = new Map();   // id_sesion → promesa del inicio
const datosSesion = new Map();          // id_sesion → { idUsuario, idCurso, idRecurso }

function iniciarSeguimientoRecurso({ idSesion, idUsuario, idCurso, idRecurso } = {}) {
  if (iniciosSeguimiento.has(idSesion)) return iniciosSeguimiento.get(idSesion);
  const inicio = enviarJsonSeguimiento(API_URL_SEGUIMIENTO, {
    id_sesion: String(idSesion),
    id_usuario: String(idUsuario),
    id_curso: String(idCurso),
    id_recurso: String(idRecurso),
    ps: PS_INICIO_SESION,
    finalizada: '0',
  });
  registrarEnvio(inicio);
  iniciosSeguimiento.set(idSesion, inicio);
  datosSesion.set(idSesion, { idUsuario: String(idUsuario), idCurso: String(idCurso), idRecurso: String(idRecurso) });
  return inicio;
}
```

### 5.5 ps 123: avance (genérico, con `ps` según el recurso)

Espera a que termine el inicio de la sesión, para que la API reciba siempre primero la sesión y luego su avance.

```js
function guardarAvanceRecurso(idSesion, avance = {}) {
  const inicio = iniciosSeguimiento.get(idSesion) ?? Promise.resolve(null);
  const s = datosSesion.get(idSesion) ?? {};
  const { ps = PS_AVANCE_DOCUMENTO, ...datosAvance } = avance;
  const cuerpo = {
    ...datosAvance,
    id_sesion: String(idSesion),
    id_usuario: String(avance.id_usuario ?? s.idUsuario),
    id_curso: String(avance.id_curso ?? s.idCurso),
    id_recurso: String(avance.id_recurso ?? s.idRecurso),
    finalizada: avance.finalizada ? '1' : '0',
    ps,
  };
  return registrarEnvio(inicio.then(() => enviarJsonSeguimiento(API_URL_SEGUIMIENTO, cuerpo)));
}
```

### 5.6 ps 122: consulta del avance

Espera a que terminen todos los envíos en curso (incluido el ps 118 y el avance final al cerrar), para leer el último estado.

```js
const enviosPendientes = new Set();
function registrarEnvio(p) { enviosPendientes.add(p); p.finally(() => enviosPendientes.delete(p)); return p; }
function esperarEnviosSeguimiento() { return Promise.allSettled([...enviosPendientes]); }

function consultarSeguimientoCurso(idCurso, idUsuario) {
  return esperarEnviosSeguimiento()
    .then(() => solicitudSeguimiento(API_URL_SEGUIMIENTO, {
      id_usuario: String(idUsuario),
      id_curso: String(idCurso),
      ps: PS_CONSULTA_SEGUIMIENTO,
    }))
    .then((res) => (res && res.ok ? res.contenido : null));
}
```

**Respuesta esperada** (se busca el arreglo `recursos` a cualquier profundidad):

```json
{ "recursos": [
  { "id_recurso": 15, "porcentaje": 40.63, "completado": 0,
    "avance_multimedia": { "seen": { "d1": 1, "d2": 1 }, "tabs": { "d2": ["d2-t1"] }, "last": 1 } }
] }
```

`tracking-adapter.js` (`extractResourceProgress`) lo traduce por tema: `progress['tema-5'].multimedia = { percentage, completed, savedState }`. `savedState` es el `avance_multimedia` (objeto o texto JSON).

---

## 6. Paso 3: seguimiento del multimedia (`multimedia.js`)

### 6.1 Qué guarda el multimedia

La plantilla de la skill guarda en `localStorage`, clave `RECURSO + "-avance"`:

```json
{ "seen": { "d1": 1, "d2": 1 }, "tabs": { "d3": ["d3-t1", "d3-t2"], "d15": ["btn-d15-1"] }, "last": 4 }
```

- `seen`: diapositivas abiertas.
- `tabs`: pestañas y botones con ventana abiertos en cada diapositiva.
- `last`: índice (desde 0) de la última diapositiva.

La clave sale de la variable del propio multimedia: `var RECURSO = "dss-u3-t5-riesgos";` (o de `resources.multimedia.storageKey` en la configuración).

**Regla de «vista»:** una diapositiva cuenta cuando se abrió **y** se abrieron todas sus pestañas (`[role=tab]`) y botones con ventana (`[data-pop][id]`). Los acordeones no cuentan. Es la misma regla que muestra el menú del multimedia.

### 6.2 Llamada desde el visor

```js
// resource-viewer.js, al seleccionar la pestaña «Recurso interactivo»
activeSessionId = crypto.randomUUID();
// El iframe se crea SIN src: se carga después de preparar el avance.
seguimiento_multimedia(frame, resource.src, {
  idSesion: activeSessionId,
  idUsuario: userId,
  idCurso: courseId,
  idRecurso: resource.id,                 // resourceIds.multimedia
  storageKey: resource.storageKey ?? null,
  avanceGuardado: resourceProgress[topicId]?.multimedia?.savedState ?? null,  // del ps 122
  historialConsultado: progressConsulted, // true si el ps 122 ya respondió
});

// Al cerrar el visor (hide.bs.modal), con el iframe todavía vivo:
detener_seguimiento_multimedia();         // envía el avance final con finalizada = 1
```

### 6.3 Funciones

**Clave del avance:** lee el HTML del multimedia y saca `var RECURSO`.

```js
async function claveAvanceMultimedia(src, claveIndicada) {
  if (claveIndicada) return claveIndicada;
  try {
    const r = await fetch(src, { cache: 'no-cache' });
    if (!r.ok) return null;
    const m = (await r.text()).match(/\bvar\s+RECURSO\s*=\s*["']([^"']+)["']/);
    return m ? `${m[1]}-avance` : null;
  } catch { return null; }
}
```

**Normalizar y combinar avances** (lo visto en el navegador o en la API queda visto):

```js
function normalizarAvanceMultimedia(valor) {
  let d = valor;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = null; } }
  const a = { seen: {}, tabs: {}, last: 0 };
  if (!d || typeof d !== 'object') return a;
  if (d.seen && typeof d.seen === 'object') Object.keys(d.seen).forEach((id) => { if (d.seen[id]) a.seen[id] = 1; });
  if (d.tabs && typeof d.tabs === 'object') Object.entries(d.tabs).forEach(([id, l]) => {
    if (Array.isArray(l)) a.tabs[id] = [...new Set(l.filter((t) => typeof t === 'string'))];
  });
  a.last = Math.max(0, Number.parseInt(d.last, 10) || 0);
  return a;
}

function combinarAvancesMultimedia(local, remoto) {
  const a = normalizarAvanceMultimedia(local);
  const o = normalizarAvanceMultimedia(remoto);
  Object.keys(o.seen).forEach((id) => { a.seen[id] = 1; });
  Object.entries(o.tabs).forEach(([id, l]) => { a.tabs[id] = [...new Set([...(a.tabs[id] ?? []), ...l])]; });
  if (!a.last) a.last = o.last;   // se prefiere la última diapositiva de este navegador
  return a;
}
```

**Preparar el avance antes de cargar** (con la regla «la API manda»):

```js
function prepararAvanceMultimedia(clave, contexto) {
  const claveDueno = `${clave}-seguimiento-usuario`;   // de quién es el avance del navegador
  const usuario = contexto.idUsuario == null ? '' : String(contexto.idUsuario);
  if (!usuario) return;
  const dueno = localStorage.getItem(claveDueno);
  // Si el ps 122 ya respondió, NO se usa lo del navegador: sin historial en la API,
  // el multimedia empieza en blanco (evita enviar un avance que no corresponde).
  const local = !contexto.historialConsultado && (dueno === null || dueno === usuario)
    ? localStorage.getItem(clave) : null;
  const remoto = contexto.avanceGuardado || null;
  const avance = combinarAvancesMultimedia(local, remoto);
  if (Object.keys(avance.seen).length || Object.keys(avance.tabs).length || local !== null) {
    localStorage.setItem(clave, JSON.stringify(avance));
  } else {
    localStorage.removeItem(clave);
  }
  localStorage.setItem(claveDueno, usuario);
}
```

(En el código real cada acceso a `localStorage` va dentro de `try/catch`.)

**Seguimiento** (estructura, cálculo y envío):

```js
const UMBRAL_MULTIMEDIA_COMPLETO = 90;     // % para multimedia_completado = 1
const REVISION_MULTIMEDIA_MS = 5000;       // revisión periódica por si no llega `storage`
const RETARDO_ENVIO_MULTIMEDIA_MS = 1500;  // agrupa cambios seguidos

async function seguimiento_multimedia(iframe, src, contexto = {}) {
  detener_seguimiento_multimedia();
  const clave = await claveAvanceMultimedia(src, contexto.storageKey);
  if (!clave) { iframe.src = src; return; }        // sin RECURSO no hay seguimiento
  prepararAvanceMultimedia(clave, contexto);

  let estructura = null, ultimoEnviado = null, envioPendiente = null;

  // Diapositivas y sus pestañas/ventanas, leídas del multimedia ya cargado.
  function leerEstructura() {
    const doc = iframe.contentDocument;
    const ds = [...doc.querySelectorAll('.slide')].filter((d) => d.id).map((d) => ({
      id: d.id,
      pestanas: [...d.querySelectorAll('[role=tab], [data-pop][id]')].map((t) => t.id),
    }));
    return ds.length ? ds : null;
  }

  function datosAvance() {
    const a = normalizarAvanceMultimedia(localStorage.getItem(clave));
    const vistas = estructura.filter(({ id, pestanas }) =>
      a.seen[id] && pestanas.every((t) => (a.tabs[id] ?? []).includes(t))).length;
    const total = estructura.length;
    const porcentaje = Math.round((vistas / total) * 10000) / 100;
    return {
      ps: PS_AVANCE_MULTIMEDIA,
      total_diapositivas: total,
      diapositivas_vistas: vistas,
      ultima_diapositiva: Math.min(total, a.last + 1),   // desde 1
      porcentaje,
      multimedia_completado: porcentaje >= UMBRAL_MULTIMEDIA_COMPLETO ? '1' : '0',
      avance: a,                                          // JSON completo (se guarda para restaurar)
    };
  }

  function guardarAvance(finalizada = false, forzar = false) {
    if (!estructura || !contexto.idSesion) return;
    if (document.hidden && !finalizada && !forzar) return;
    const datos = datosAvance();
    const firma = JSON.stringify(datos);
    if (!finalizada && firma === ultimoEnviado) return;   // sin cambios no se reenvía
    ultimoEnviado = firma;
    guardarAvanceRecurso(contexto.idSesion, { ...datos, finalizada });
  }

  const programarEnvio = () => {
    if (envioPendiente !== null) return;
    envioPendiente = setTimeout(() => { envioPendiente = null; guardarAvance(); }, RETARDO_ENVIO_MULTIMEDIA_MS);
  };
  const alCambiarAlmacenamiento = (e) => { if (e.key === clave) programarEnvio(); };
  const alCambiarVisibilidad = () => { if (document.hidden) guardarAvance(false, true); };
  const alCargar = () => { estructura = leerEstructura(); if (estructura) guardarAvance(); };

  iniciarSeguimientoRecurso({                    // ps 119
    idSesion: contexto.idSesion, idUsuario: contexto.idUsuario,
    idCurso: contexto.idCurso, idRecurso: contexto.idRecurso,
  });

  iframe.addEventListener('load', alCargar);
  window.addEventListener('storage', alCambiarAlmacenamiento);  // el multimedia escribe en localStorage
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  const revision = setInterval(() => guardarAvance(), REVISION_MULTIMEDIA_MS);

  detenerSesionMultimedia = () => {               // lo llama detener_seguimiento_multimedia()
    if (envioPendiente !== null) clearTimeout(envioPendiente);
    clearInterval(revision);
    iframe.removeEventListener('load', alCargar);
    window.removeEventListener('storage', alCambiarAlmacenamiento);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    guardarAvance(true);                          // envío final: finalizada = 1
  };

  iframe.src = src;
}
```

### 6.4 Cuerpo del ps 123

| Campo | Ejemplo | Descripción |
|---|---|---|
| `ps` | `123` | avance de multimedia |
| `id_sesion` | `b1f0…` | uuid de la apertura |
| `id_usuario`, `id_curso`, `id_recurso` | `12873`, `14696`, `15` | de la sesión iniciada |
| `total_diapositivas` | `32` | diapositivas del multimedia |
| `diapositivas_vistas` | `13` | con todas sus pestañas y ventanas abiertas |
| `ultima_diapositiva` | `14` | desde 1 |
| `porcentaje` | `40.63` | dos decimales |
| `multimedia_completado` | `0` / `1` | 1 desde el 90 % |
| `avance` | `{"seen":…,"tabs":…,"last":13}` | JSON para restaurar el avance; la API lo devuelve como `avance_multimedia` en el ps 122 |
| `finalizada` | `0` / `1` | 1 en el envío al cerrar |
| `correo`, `session`, `_token1`, `_token2` | | credenciales (las añade `solicitudSeguimiento`) |

**Cuándo se envía:** al cargar el multimedia, 1,5 s después de cada cambio (evento `storage`), cada 5 s si algo cambió, al ocultarse la pestaña y al cerrar el visor (`finalizada = 1`). Nunca se repite un envío idéntico, salvo el de cierre.

---

## 7. Cómo aplicarlo en otro proyecto

1. **Copiar** `js/seguimiento/manager.js` y `js/seguimiento/multimedia.js`, y crear `js/seguimiento/credenciales.js` desde la plantilla (excluido de git).
2. **Ajustar** `API_URL_SEGUIMIENTO` y los códigos `ps` si la API del otro proyecto usa otros.
3. **Puente con el LMS:** copiar `requestLmsData()`, `handleLmsMessage()` y `findValue()` de `resource-viewer.js`, y configurar `lmsOrigins` y `lmsDataKeys` (nombres de los campos del usuario, el curso y la sesión).
4. **Registrar los recursos** en `preferencias_recursos` (con el `idcurso` real) y poner su `id_recurso` en la configuración.
5. **Multimedia:**
   - Debe ser **del mismo origen** que la plantilla (si no, no se puede leer su `localStorage` ni su DOM).
   - Debe declarar `var RECURSO = "…"` y guardar `{seen, tabs, last}` en `RECURSO-avance` (lo hace la plantilla de la skill).
   - Cada multimedia necesita un `RECURSO` **distinto**.
   - Crear el iframe **sin `src`** y llamar a `seguimiento_multimedia(iframe, src, contexto)`.
   - Al cerrar, llamar a `detener_seguimiento_multimedia()` **antes** de destruir el iframe.
6. **Consulta (ps 122):** llamar a `consultarSeguimientoCurso()` al recibir los ids del LMS y al cerrar cada recurso, y pasar `avance_multimedia` como `avanceGuardado` la próxima vez que se abra.
7. **Probar:** en la consola (F12) se ve cada respuesta: `Seguimiento: respuesta de la API (ps 123, HTTP 200)`. La API puede rechazar datos con HTTP 200; el motivo viene en el cuerpo.

### Puntos a tener en cuenta

- **Fuera de Canvas** no llegan los ids y no hay seguimiento (salvo que se fijen ids de prueba, que deben volver a `null`).
- **El peso de las páginas:** documentos HTML muy pesados (imágenes en base64 sin optimizar) bloquearon el seguimiento en el LMS; mantener las páginas livianas.
- **El avance del navegador no distingue personas:** por eso se guarda `RECURSO-avance-seguimiento-usuario` y, cuando el ps 122 ya respondió, manda la API.
- **Iframe en Canvas:** necesita `allowfullscreen` para el botón de pantalla completa del multimedia.
