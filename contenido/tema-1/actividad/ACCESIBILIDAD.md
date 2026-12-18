# Accesibilidad — Multimedia «Tema 1. Paradigmas de la Seguridad Social»

Derecho de la Seguridad Social · Unidad 1 · 63 diapositivas · WCAG 2.2 AA · skill local `pptx-a-multimedia-accesible` (estándar 27-nov-2026). Fecha: 9-dic-2026. Identificador `RECURSO`: `dss-u1-t1-paradigmas`.

## Diseño
- Identidad del PPTX: azul `#003869`/`#102B46`, naranja `#FF9D27` (solo decorativo: líneas, bloques, franja del título del tema), recuadro de idea principal `#0E558A`, fondo claro `#EEF6FC`, tipografía Raleway (también en los controles).
- Layouts: portada; sección (panel con foto + título + idea principal + texto); texto con franja fotográfica a la izquierda o a la derecha; franja superior con dos columnas; tarjeta central con bloques naranjas; pestañas (4.1 / 4.2); bibliografía.
- Las franjas fotográficas son recortes del PPTX en alta resolución (decorativas, `alt=""`) y no se recortan: `object-fit: contain`.
- Con poco ancho (< 56em de texto) todo pasa a una columna y se ocultan las fotos decorativas; la portada pasa a logo + texto + foto debajo (< 72em). En celular girado se ocultan las fotos.
- Contrastes: blanco sobre `#003869` y `#0E558A` ≥ 7:1; `#102B46` sobre `#EEF6FC` ≥ 13:1; enlaces `#07558F` sobre `#EEF6FC` ≈ 6.9:1; título del tema `#10233B` sobre naranja ≈ 8:1. No hubo que ajustar la paleta.

## Controles (plantilla de la skill, sin cambios de forma ni de comportamiento)
Pantalla de inicio siempre al cargar («Iniciar» / «Continuar en la diapositiva N»), barra con Menú, Audio, Opciones, Pantalla completa, % de avance y Anterior / N de T / Siguiente; menú lateral con barra y % de avance y estado de cada diapositiva; menú «Audio» (lectura de títulos, sonidos de clic, subtítulos); menú «Opciones» (tamaño del texto 100–200 %, animaciones, contraste estándar / alto claro / alto oscuro). Pestañas con el parche aprobado: todas en el orden de Tab y el texto de la pestaña abierta justo después de su pestaña.

## Avance
Se guarda en `localStorage` de ese navegador (diapositivas vistas, pestañas vistas, última diapositiva). El LMS no lo recibe (para eso haría falta SCORM).

## Enlaces
Los «Enlace» de la bibliografía se abren en otra pestaña y su nombre accesible dice a qué fuente llevan (p. ej., «Enlace: Beveridge, W. (1942), se abre en otra pestaña»).

## Pruebas (Playwright + Chromium + axe-core 4.10.2), 9-dic-2026
| Prueba | Resultado |
|---|---|
| `qa-axe.js`: inicio, 63 diapositivas, pestañas, menú lateral, Audio, Opciones; 1366×768, 390×844, texto 150 y 200 %, alto contraste claro y oscuro, 844×390 | **0 errores** |
| `qa-recortes.js`: 1366×768 (100–200 %), 1280×720 (125 %), 1920×1080, 820×1180, 390×844, 844×390, 740×360, 667×375, 915×412, 320×640 (100 y 200 %), 1366×768 alto contraste claro y oscuro | **Sin recortes** (en celular girado algunas diapositivas usan scroll interno, enfocable) |
| `qa-ventanas.js` (no hay ventanas «Ver más»; objetivos ≥ 24 px) | OK |
| `qa-funcional.js`: espaciado de texto, reflow 320 px, teclado hasta la última diapositiva, foco visible, 2.4.11, texto al 200 %, inicio y avance, animaciones, `prefers-reduced-motion` | OK |
| `qa-funcional.js`: audio (lectura al entrar, subtítulos, sonidos de clic, detener) | OK |
| `qa-ventanas.js`: carga de los MP3 | OK |
| `transcribir.py` (transcripción local de cada MP3 contra su título) | OK: 0 por revisar |
| `qa-contraste-fotos.js` | Todo ≥ 4,5:1 |
| Revisión visual: escritorio, celular, alto contraste claro y oscuro | OK |

## Pendientes
- Locución de los títulos: hecha el 18-dic-2026 (57 MP3, ElevenLabs Eleven v4, voz Enrique M. Nieto, una versión por audio). Si alguno no convence, se regenera desde la web de ElevenLabs y se reemplaza el MP3 con el mismo nombre.
- Aprobación de los títulos asignados a las diapositivas de continuación (CORRECCIONES.md).
- No probado: lector de pantalla real, dispositivos físicos y el iframe del LMS (en Canvas el iframe necesita `allowfullscreen` para el botón «Pantalla completa»).

## Archivos de trabajo
`_fuente/gen.py` (diapositivas e imágenes desde el PPTX), `_fuente/layouts.css`, `_fuente/build.py` (ensambla con la skill y aplica el parche de pestañas). No se suben al LMS.
