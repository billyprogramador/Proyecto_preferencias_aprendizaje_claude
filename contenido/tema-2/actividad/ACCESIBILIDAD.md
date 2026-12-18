# Accesibilidad — Multimedia «Principios constitucionales, internacionales y legales de la Seguridad Social»

Derecho de la Seguridad Social · Unidad 1 · Temas 2, 3 y 4 · 79 diapositivas · WCAG 2.2 AA · skill local `pptx-a-multimedia-accesible` (estándar 14-dic-2026). Fecha: 15-dic-2026. Identificador `RECURSO`: `dss-u1-t2-principios` (lo usa también el seguimiento del curso, `js/seguimiento/multimedia.js`).

## Diseño
- Identidad del PPTX (la misma del tema 1): azul `#003869`/`#102B46`, naranja `#FF9D27` (solo decorativo: líneas, bloques, franja del título), recuadros de idea principal `#0C4978` (fondo oscuro) y `#E6F2FD` (fondo claro), tipografía Raleway (también en los controles).
- Layouts: portada; sección o subsección (panel con foto a la izquierda o a la derecha + título + idea principal + texto); texto con franja fotográfica o persona recortada; solo texto con barras naranjas; tarjeta central con ícono (en la 30, con la persona del PPTX); bibliografía.
- Fotos, paneles e íconos son recortes del PPTX sin textos (render en alta resolución) y son decorativos (`alt=""`). Las personas no se recortan.
- Con poco ancho (< 56em de texto) todo pasa a una columna y se ocultan las fotos decorativas; la portada pasa a texto + foto debajo. En celular girado y en alto contraste se ocultan las fotos.
- Contrastes: blanco sobre `#003869`, `#102B46` y `#0C4978` ≥ 7:1; `#102B46` sobre blanco y `#E6F2FD` ≥ 12:1; enlaces `#07558F` sobre blanco ≈ 7:1; título del tema `#10233B` sobre naranja ≈ 8:1. No hubo que ajustar la paleta.

## Controles (plantilla de la skill, sin cambios de forma ni de comportamiento)
Pantalla de inicio siempre al cargar («Iniciar» / «Continuar en la diapositiva N»), barra con Menú, Audio, Opciones, Pantalla completa, % de avance y Anterior / N de T / Siguiente; menú lateral con barra y % de avance y estado de cada diapositiva; menú «Audio» (lectura de títulos, sonidos de clic, subtítulos); menú «Opciones» (tamaño del texto 100–200 %, animaciones, contraste estándar / alto claro / alto oscuro). Locución de los títulos al entrar a cada diapositiva (sin locución de contenido).

## Avance
Se guarda en `localStorage` de ese navegador (diapositivas vistas, última diapositiva). Fuera del curso, el LMS no lo recibe (haría falta SCORM); dentro del curso lo envía `js/seguimiento/multimedia.js`.

## Enlaces
Los «Enlace» de la bibliografía se abren en otra pestaña y su nombre accesible dice a qué fuente llevan (p. ej., «Enlace: Corte Constitucional de Colombia. (2007). Sentencia C-543 de 2007, se abre en otra pestaña»).

## Pruebas (Playwright + Chromium + axe-core 4.10.2), 15-dic-2026
| Prueba | Resultado |
|---|---|
| `qa-axe.js`: inicio, 79 diapositivas, menú lateral, Audio, Opciones; 1366×768, 390×844, texto 150 y 200 %, alto contraste claro y oscuro, 844×390 | **0 errores** |
| `qa-recortes.js`: 1366×768 (100–200 %), 1280×720 (125 %), 1920×1080, 820×1180, 390×844, 844×390, 740×360, 667×375, 915×412, 320×640 (100 y 200 %), 1366×768 alto contraste claro y oscuro | **Sin recortes** (en celular girado las diapositivas largas usan scroll interno, enfocable) |
| `qa-ventanas.js` (no hay ventanas «Ver más»; objetivos ≥ 24 px) | OK |
| `qa-funcional.js`: espaciado de texto, reflow 320 px, teclado hasta la última diapositiva, foco visible, 2.4.11, texto al 200 %, inicio y avance, animaciones, `prefers-reduced-motion` | OK |
| `qa-funcional.js`: audio (lectura al entrar, subtítulos, sonidos de clic, detener) | OK |
| `qa-ventanas.js`: carga de los MP3 | OK |
| `transcribir.py` (transcripción local de cada MP3 contra su título) | OK: 2 marcados por la transcripción («multi afiliación», «Acesibilidad») que son solo ortografía del reconocedor; el audio dice bien el título |
| `qa-contraste-fotos.js` | Todo ≥ 4,5:1 |
| Revisión visual: escritorio, celular, alto contraste oscuro | OK |

## Pendientes
- Locución de los títulos: hecha el 18-dic-2026 (74 MP3, ElevenLabs Eleven v4, voz Enrique M. Nieto, una versión por audio). Si alguno no convence, se regenera desde la web de ElevenLabs y se reemplaza el MP3 con el mismo nombre.
- Aprobación de los títulos asignados y decisiones sobre las incoherencias (CORRECCIONES.md).
- No probado: lector de pantalla real, dispositivos físicos y el iframe del LMS (en Canvas el iframe necesita `allowfullscreen` para el botón «Pantalla completa»).

## Archivos de trabajo
`_fuente/gen.py` (diapositivas e imágenes desde el PPTX; recibe la carpeta de renders sin textos), `_fuente/layouts.css`, `_fuente/build.py` (ensambla con la skill local). No se suben al LMS.
