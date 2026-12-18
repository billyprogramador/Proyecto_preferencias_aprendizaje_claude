# Accesibilidad — Multimedia «El Subsistema de Riesgos Laborales»

Derecho de la Seguridad Social · Tema 5 («Unidad 3» en el Word) · 32 diapositivas · WCAG 2.2 AA · skill local `pptx-a-multimedia-accesible`. Fecha: 18-dic-2026. Identificador `RECURSO`: `dss-u3-t5-riesgos` (lo usa también el seguimiento del curso, `js/seguimiento/multimedia.js`).

## Origen y organización
No hay PPTX: el contenido es el texto completo del Word (el mismo del documento HTML del tema 5), sin cambios de palabras, organizado así:
- Portada.
- 24 preguntas en 30 diapositivas: pestañas (con acordeones en las largas), texto con barras (pregunta 7) y texto con recuadro y ventanas (preguntas 12 y 13: el caso del terremoto, la Sentencia SL13074-2014, ejemplos y límites). Las preguntas 3, 15, 16, 19, 22 y 24 ocupan dos diapositivas («1 de 2» y «2 de 2»).
- Referencias en pestañas: Leyes y Constitución, Decretos, Resoluciones, Corte Suprema de Justicia, Corte Constitucional y Lecturas complementarias.
- Totales: 136 pestañas y 6 botones con ventana (todos cuentan para el avance); los acordeones no cuentan.

## Diseño
- Línea gráfica de los temas 1 a 4: azul `#003869`/`#102B46`, naranja `#FF9D27` (decorativo y bordes), fondo claro `#EEF6FC`, tipografía Raleway; estilos de `layouts.css` del tema 3 (los botones con ventana pasan a otra fila cuando no caben).
- Imágenes: 6 generadas con Canva (portada; organización del sistema; afiliación y cotización; accidente de trabajo; enfermedad laboral, calificación y reporte; prestaciones), todas decorativas (`alt=""`), personas completas y sin textos. **Son miniaturas de 200 px ampliadas (provisionales, se ven borrosas):** hay que descargar las imágenes completas desde Canva y reemplazar los archivos de `img/` con el mismo nombre.
- En las diapositivas con pestañas la foto del bloque va de fondo, cubierta por un velo claro; el texto va en el panel blanco sólido.

## Controles (plantilla de la skill, sin cambios de forma)
Pantalla de inicio, barra (Menú, Audio, Opciones, Pantalla completa, % de avance, Anterior / N de T / Siguiente), menú lateral con avance, menús «Audio» y «Opciones» (texto 100–200 %, animaciones, alto contraste claro y oscuro). Locución de los 32 títulos (Eleven v4, voz Enrique M. Nieto, 1.952 créditos); no hay locución de contenido, así que no aparece el reproductor.

## Avance
Se guarda en `localStorage` de ese navegador. Dentro del curso lo envía `js/seguimiento/multimedia.js` (diapositivas vistas + pestañas y ventanas abiertas); fuera del curso el LMS no lo recibe (haría falta SCORM).

## Enlaces
Los «Enlace» de las referencias se abren en otra pestaña y su nombre accesible dice a qué fuente llevan.

## Pruebas (Playwright + Chromium + axe-core 4.10.2), 18-dic-2026
| Prueba | Resultado |
|---|---|
| `qa-axe.js`: inicio, 32 diapositivas con sus pestañas y acordeones, ventanas, menú lateral, Audio, Opciones; 1366×768, 390×844, texto 150 y 200 %, alto contraste claro y oscuro, 844×390 | **0 errores** |
| `qa-recortes.js`: 1366×768 (100, 125, 150, 175 y 200 %), 1280×720 (125 %), 1920×1080, 820×1180, 390×844, 844×390, 740×360, 667×375, 915×412, 320×640 (100 y 200 %), 1366×768 alto contraste claro y oscuro | **Sin recortes** (se corrigió la fila de 4 botones de la diapositiva 15 a 320 px y 200 %) |
| `qa-ventanas.js`: 6 ventanas, objetivos ≥ 24 px, carga de los 32 MP3 | OK |
| `qa-funcional.js`: espaciado de texto, reflow, teclado, foco visible, 2.4.11, texto al 200 %, inicio y avance, animaciones, `prefers-reduced-motion`, audio (lectura al entrar, subtítulos, sonidos, detener) | **Todo OK** |
| `qa-contraste-fotos.js` | Todo ≥ 4,5:1 |
| Transcripción local de los 32 MP3 (`transcribir.py`) | Todos dicen su título |
| Revisión visual de diapositivas representativas | OK |

## Pendientes
- Reemplazar las 6 imágenes provisionales por las completas de Canva.
- Decisiones de CORRECCIONES.md.
- No probado: lector de pantalla real, dispositivos físicos y el iframe del LMS (en Canvas el iframe necesita `allowfullscreen`).
