"""Construye el multimedia «Tema 1. Paradigmas de la Seguridad Social» (Derecho de la Seguridad Social, Unidad 1) con la skill pptx-a-multimedia-accesible (estándar 27-nov-2026).
Uso: python build.py   (desde cualquier carpeta)"""
import glob, os, re, subprocess, sys, shutil
F = os.path.dirname(os.path.abspath(__file__))
SK = glob.glob(r'C:/Users/Produc*/Documents/Billy/2026/Skills_locales/Multimedias*/pptx-a-multimedia-accesible')[0]
O = os.environ.get('MM_OUT') or os.path.dirname(F)
open(F + '/vacio.css', 'w', encoding='utf-8').write('/* layouts en --css-final */\n')
r = subprocess.run([sys.executable, SK + '/scripts/ensamblar.py',
    '--titulo', 'Tema 1. Paradigmas de la Seguridad Social',
    '--titulo-corto', 'Tema 1. Paradigmas de la Seguridad Social',
    '--recurso', 'dss-u1-t1-paradigmas', '--unidad', '1',
    '--slides', F + '/diapositivas.html', '--css', F + '/vacio.css',
    '--css-final', F + '/layouts.css',
    '--fuentes', 'family=Raleway:ital,wght@0,400;0,500;0,600;0,700;1,400;1,700',
    '--salida', O + '/index.html'], capture_output=True, text=True, encoding='utf-8')
print(r.stdout, r.stderr)
if r.returncode: sys.exit(1)
p = O + '/index.html'
s = open(p, encoding='utf-8').read()
# data-audio solo si el MP3 existe
s = re.sub(r' data-audio="(audio/[^"]+)"', lambda m: m.group(0) if os.path.exists(O + '/' + m.group(1)) else '', s)
# Parche aprobado (memoria feedback-multimedia-ajustes): todas las pestañas en el orden de Tab
# y el texto de la pestaña abierta justo después de su pestaña.
s = s.replace('        t.tabIndex = on ? 0 : -1;', '        t.tabIndex = 0;')
s = re.sub(r'(<button class="tab" role="tab"[^>]*?) tabindex="-1"', r'\1', s)
parche = '''<script>
/* Orden del foco en las pestañas: pestaña 1 › su texto (si está abierta) › pestaña 2 › su texto… */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("[role=tablist]"), function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll("[role=tab]"));
    function panelOf(t) { return document.getElementById(t.getAttribute("aria-controls")); }
    function seq() {
      var out = [];
      tabs.forEach(function (t) { out.push(t); if (t.getAttribute("aria-selected") === "true") out.push(panelOf(t)); });
      return out;
    }
    function skipPanels() {
      var ps = tabs.map(panelOf);
      ps.forEach(function (p) { p.tabIndex = -1; });
      setTimeout(function () { ps.forEach(function (p) { p.tabIndex = 0; }); }, 0);
    }
    function onKey(e) {
      if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return;
      var el = e.target.closest("[role=tab], [role=tabpanel]");
      var order = seq(), i = order.indexOf(el);
      if (i < 0) return;
      var j = i + (e.shiftKey ? -1 : 1);
      if (j >= 0 && j < order.length) { e.preventDefault(); order[j].focus(); }
      else if (!e.shiftKey && el.getAttribute("role") === "tab") skipPanels();
    }
    tabs.forEach(function (t) { t.addEventListener("keydown", onKey); panelOf(t).addEventListener("keydown", onKey); });
  });
})();
</script>
</body>'''
assert s.count('</body>') == 1
s = s.replace('</body>', parche)
open(p, 'w', encoding='utf-8').write(s)
print('data-audio:', s.count('data-audio="'), '· pestañas sin tabindex -1:', 'tabindex="-1">' not in re.sub(r'<h2[^>]*>', '', s))
