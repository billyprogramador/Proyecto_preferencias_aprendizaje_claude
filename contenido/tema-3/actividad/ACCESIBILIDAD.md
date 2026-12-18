# Accesibilidad — Multimedia «Funcionamiento y prestaciones del Subsistema de Pensiones»

Derecho de la Seguridad Social · Tema 3 («Unidad 2» en el Word) · 56 diapositivas · WCAG 2.2 AA · skill local `pptx-a-multimedia-accesible` (estándar 14-dic-2026). Fecha: 18-dic-2026. Identificador `RECURSO`: `dss-u2-t3-pensiones` (lo usa también el seguimiento del curso, `js/seguimiento/multimedia.js`).

## Origen y organización
No hay PPTX: el contenido es el texto completo del Word (el mismo del documento HTML del tema 3), sin cambios de palabras, organizado así:
- Portada, metodología (con la ventana «Normas, vigencia y transición»), portada de la Parte I y de la Parte II.
- 49 preguntas en 51 diapositivas: pestañas (con acordeones en las largas), texto con recuadro o con barra, y ventanas para los 5 casos (pregunta 1) y los 5 ejemplos del ingreso base de cotización. La pregunta 18 (pensión familiar) ocupa dos diapositivas.
- Referencias en pestañas: Normativas, Corte Suprema de Justicia y Corte Constitucional.
- Totales: 144 pestañas y 11 botones con ventana (todos cuentan para el avance); los acordeones no cuentan.

## Diseño
- Línea gráfica de los temas 1, 2 y 4 (misma unidad): azul `#003869`/`#102B46`, naranja `#FF9D27` (decorativo y bordes), fondo claro `#EEF6FC`, tipografía Raleway; estilos de `layouts.css` del tema 4 más la cuadrícula de botones con ventana.
- Imágenes: 9 generadas con Canva (portada, metodología, Parte I, Parte II, RAIS, reforma, invalidez, sobrevivientes y pensión familiar), todas decorativas (`alt=""`), personas completas y sin textos. **Son miniaturas de 200 px ampliadas (provisionales, se ven borrosas):** hay que descargar las imágenes completas desde Canva y reemplazar los archivos de `img/` con el mismo nombre.
- En las diapositivas con pestañas la foto de la sección va de fondo, cubierta por un velo claro; el texto va en el panel blanco sólido.

## Controles (plantilla de la skill, sin cambios de forma)
Pantalla de inicio, barra (Menú, Audio, Opciones, Pantalla completa, % de avance, Anterior / N de T / Siguiente), menú lateral con avance, menús «Audio» y «Opciones» (texto 100–200 %, animaciones, alto contraste claro y oscuro). Locución de los 56 títulos (Eleven v4, voz Enrique M. Nieto); no hay locución de contenido, así que no aparece el reproductor.

### Ajustes hechos en `_fuente/build.py` (no en la plantilla)
- Hash ampliado a `#d1`–`#d999` (como en el tema 4).
- «Índice interactivo» (portadas de parte) abre el menú lateral; al cerrarlo, el foco vuelve al botón.

## Avance
Se guarda en `localStorage` de ese navegador. Dentro del curso lo envía `js/seguimiento/multimedia.js` (diapositivas vistas + pestañas y ventanas abiertas); fuera del curso el LMS no lo recibe (haría falta SCORM).

## Enlaces
Los «Enlace» de las referencias se abren en otra pestaña y su nombre accesible dice a qué fuente llevan.

## Pruebas (Playwright 1.65.2 + Chromium + axe-core 4.10.2), 18-dic-2026
| Prueba | Resultado |
|---|---|
| `qa-axe.js`: inicio, 56 diapositivas con sus pestañas y acordeones, ventanas, menú lateral, Audio, Opciones; 1366×768, 390×844, texto 150 y 200 %, alto contraste claro y oscuro, 844×390 | **0 errores** |
| `qa-recortes.js`: 1366×768 (100, 125, 150, 175 y 200 %), 1280×720 (125 %), 1920×1080, 820×1180, 390×844, 844×390, 740×360, 667×375, 915×412, 320×640 (100 y 200 %), 1366×768 alto contraste claro y oscuro | **Sin recortes** |
| `qa-ventanas.js`: 11 ventanas, objetivos ≥ 24 px, carga de los 56 MP3 | OK |
| `qa-funcional.js`: espaciado de texto, reflow, teclado hasta la última diapositiva, foco visible, 2.4.11, texto al 200 %, inicio y avance, animaciones, `prefers-reduced-motion`, audio (nada suena antes de «Iniciar», lectura al entrar, subtítulos, sonidos, detener) | **Todo OK** |
| `qa-contraste-fotos.js` | Un aviso en la diapositiva 33 (1,04:1): falso positivo; el texto «Haz clic en las pestañas…» quedaba debajo del panel (la diapositiva se desplaza) y al verlo tiene su fondo blanco sólido. |
| Transcripción local de los 56 MP3 (`transcribir.py`) | Todos dicen su título |
| Revisión visual de diapositivas representativas | OK |

## Pendientes
- Reemplazar las 9 imágenes provisionales por las completas de Canva.
- Decisiones de CORRECCIONES.md (redacción e incoherencias).
- No probado: lector de pantalla real, dispositivos físicos y el iframe del LMS (en Canvas el iframe necesita `allowfullscreen`).
