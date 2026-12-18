# Accesibilidad — Multimedia «Funcionamiento y prestaciones del Sistema General de Seguridad Social en Salud»

Derecho de la Seguridad Social · Tema 4 («Unidad 3» en el PPTX) · 165 diapositivas · WCAG 2.2 AA · skill local `pptx-a-multimedia-accesible` (estándar 14-dic-2026). Fecha: 15-dic-2026. Identificador `RECURSO`: `dss-u3-t4-salud` (lo usa también el seguimiento del curso, `js/seguimiento/multimedia.js`).

## Diseño
- Identidad del PPTX (la misma de los temas 1 y 2): azul `#003869`/`#102B46`, naranja `#FF9D27` (solo decorativo y borde de botones), fondo claro `#EEF6FC` con recuadros blancos, recuadros de pregunta `#0E558A` (fondo oscuro) y `#E6F2FD` (fondo claro), tipografía Raleway (también en los controles).
- Layouts: portada (texto + foto original del PPTX); portada de parte (franja naranja, título, tarjeta con ícono y botón «Índice interactivo»); pregunta (panel con foto a la izquierda o a la derecha + título + recuadro con el texto inicial); contenido (párrafos con barra naranja, en recuadro o sobre el fondo, con persona recortada en 5 diapositivas); referencias con subtítulos; cierre.
- Fotos, paneles e íconos: recortes del PPTX sin textos (render en alta resolución) o imágenes originales de `ppt/media`; todos decorativos (`alt=""`). Las personas no se recortan.
- Con poco ancho (< 56em de texto) todo pasa a una columna y se ocultan las fotos decorativas; en celular girado y en alto contraste también se ocultan.
- Contrastes: blanco sobre `#003869`, `#102B46` y `#0E558A` ≥ 7:1; `#102B46` sobre blanco, `#EEF6FC` y `#E6F2FD` ≥ 12:1; enlaces `#07558F` sobre blanco ≈ 7:1.

## Controles (plantilla de la skill, sin cambios de forma)
Pantalla de inicio, barra (Menú, Audio, Opciones, Pantalla completa, % de avance, Anterior / N de T / Siguiente), menú lateral con avance, menús «Audio» y «Opciones» (texto 100–200 %, animaciones, alto contraste claro y oscuro). Locución de los títulos al entrar a cada diapositiva.

### Ajustes hechos en `_fuente/build.py` (no en la plantilla)
- **Más de 99 diapositivas:** la plantilla solo reconocía enlaces `#d1`–`#d99`; con 165 diapositivas, al recargar en `#d100` o más volvía a la portada. Se amplió a 3 dígitos (2 expresiones regulares). **Conviene corregirlo también en la plantilla de la skill.**
- **«Índice interactivo» / «Ir al índice»** abren el menú lateral (nombre accesible: «… (abre el menú con todas las diapositivas)», `aria-haspopup="dialog"`); al cerrarlo, el foco vuelve al botón.

## Avance
Se guarda en `localStorage` de ese navegador. Dentro del curso lo envía `js/seguimiento/multimedia.js`; fuera del curso el LMS no lo recibe (haría falta SCORM).

## Enlaces
Los «Enlace» de las referencias se abren en otra pestaña y su nombre accesible dice a qué fuente llevan.

## Pruebas (Playwright + Chromium + axe-core 4.10.2), 15-dic-2026
| Prueba | Resultado |
|---|---|
| `qa-axe.js`: inicio, 165 diapositivas, menú lateral, Audio, Opciones; 1366×768, 390×844, texto 150 y 200 %, alto contraste claro y oscuro, 844×390 | **0 errores** |
| `qa-recortes.js`: 1366×768 (100–200 %), 1280×720 (125 %), 1920×1080, 820×1180, 390×844, 844×390, 740×360, 667×375, 915×412, 320×640 (100 y 200 %), 1366×768 alto contraste claro y oscuro | **Sin recortes** |
| Botones «Índice interactivo» / «Ir al índice» (2, 22, 156): abren el menú; Esc lo cierra y el foco vuelve al botón | OK |
| `qa-ventanas.js` (no hay ventanas «Ver más»; objetivos ≥ 24 px) | OK |
| `qa-funcional.js`: espaciado de texto, reflow 320 px, teclado hasta la última diapositiva, foco visible, 2.4.11, texto al 200 %, inicio y avance, animaciones, `prefers-reduced-motion` | OK |
| `qa-funcional.js`: audio (lectura al entrar, subtítulos, sonidos de clic, detener) | OK |
| `qa-ventanas.js`: carga de los MP3 | OK |
| `transcribir.py` (transcripción local de cada MP3 contra su título) | OK: 1 marcado («Traslado entre E, PS»), es la sigla deletreada; el audio está bien |
| `qa-contraste-fotos.js` | Todo ≥ 4,5:1 |
| Revisión visual de las 165 diapositivas (escritorio) | OK |

## Pendientes
- Locución de los títulos: hecha el 18-dic-2026 (157 MP3, ElevenLabs Eleven v4, voz Enrique M. Nieto, una versión por audio). Si alguno no convence, se regenera desde la web de ElevenLabs y se reemplaza el MP3 con el mismo nombre.
- Aprobación de los títulos asignados y de las decisiones sobre los botones; incoherencias de numeración y referencias (CORRECCIONES.md).
- No probado: lector de pantalla real, dispositivos físicos y el iframe del LMS (en Canvas el iframe necesita `allowfullscreen`).

## Archivos de trabajo
`_fuente/gen.py` (diapositivas e imágenes desde el PPTX; recibe la carpeta de renders sin textos), `_fuente/layouts.css`, `_fuente/build.py` (ensambla con la skill local y aplica los dos ajustes). No se suben al LMS.
