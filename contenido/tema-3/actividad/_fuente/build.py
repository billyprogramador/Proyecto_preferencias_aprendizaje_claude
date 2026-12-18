"""Construye el multimedia «Funcionamiento y prestaciones del Subsistema de Pensiones»
(Derecho de la Seguridad Social, tema 3; «Unidad 2» en el Word) con la skill local pptx-a-multimedia-accesible.
Uso: python build.py   (después de gen.py)"""
import glob, os, re, subprocess, sys
F = os.path.dirname(os.path.abspath(__file__))
SK = glob.glob(r'C:/Users/Produc*/Documents/Billy/2026/Skills_locales/Multimedias*/pptx-a-multimedia-accesible')[0]
O = os.environ.get('MM_OUT') or os.path.dirname(F)
TIT = 'Funcionamiento y prestaciones del Subsistema de Pensiones'
open(F + '/vacio.css', 'w', encoding='utf-8').write('/* layouts en --css-final */\n')
r = subprocess.run([sys.executable, SK + '/scripts/ensamblar.py',
    '--titulo', TIT, '--titulo-corto', TIT,
    '--recurso', 'dss-u2-t3-pensiones', '--unidad', '2',
    '--slides', F + '/diapositivas.html', '--css', F + '/vacio.css',
    '--css-final', F + '/layouts.css', '--html-extra', F + '/ventanas.html',
    '--fuentes', 'family=Raleway:ital,wght@0,400;0,500;0,600;0,700;1,400;1,700',
    '--salida', O + '/index.html'], capture_output=True, text=True, encoding='utf-8')
print(r.stdout, r.stderr)
if r.returncode: sys.exit(1)
p = O + '/index.html'
s = open(p, encoding='utf-8').read()
# data-audio solo si el MP3 existe
s = re.sub(r' data-audio="(audio/[^"]+)"', lambda m: m.group(0) if os.path.exists(O + '/' + m.group(1)) else '', s)
# La plantilla solo acepta #d1–#d99; este multimedia tiene 165 diapositivas
n = s.count('/^#d(\\d{1,2})$/') + s.count('/^#d\\d{1,2}$/')
assert n == 2, n
s = s.replace('/^#d(\\d{1,2})$/', '/^#d(\\d{1,3})$/').replace('/^#d\\d{1,2}$/', '/^#d\\d{1,3}$/')
# «Índice interactivo» / «Ir al índice» abren el menú lateral (no hay diapositiva de índice en el PPTX)
parche = """<script>
(function () {
  var mt = document.getElementById("menu-toggle"), from = null;
  if (!mt) return;
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-open-menu]");
    if (b) { from = b; mt.click(); }
  });
  /* al cerrar el menú, el foco vuelve al botón que lo abrió (si sigue visible) */
  new MutationObserver(function () {
    if (mt.getAttribute("aria-expanded") === "false" && from) {
      var b = from; from = null;
      setTimeout(function () { if (b.offsetParent !== null && document.activeElement === mt) b.focus(); }, 60);
    }
  }).observe(mt, { attributes: true, attributeFilter: ["aria-expanded"] });
})();
</script>
</body>"""
assert s.count('</body>') == 1
s = s.replace('</body>', parche)
open(p, 'w', encoding='utf-8').write(s)
print('data-audio:', s.count('data-audio="'))
