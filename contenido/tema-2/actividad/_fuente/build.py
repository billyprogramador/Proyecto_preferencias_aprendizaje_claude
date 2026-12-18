"""Construye el multimedia «Principios constitucionales, internacionales y legales de la Seguridad Social»
(Derecho de la Seguridad Social, Unidad 1, temas 2-4) con la skill local pptx-a-multimedia-accesible.
Uso: python build.py   (después de gen.py)"""
import glob, os, re, subprocess, sys
F = os.path.dirname(os.path.abspath(__file__))
SK = glob.glob(r'C:/Users/Produc*/Documents/Billy/2026/Skills_locales/Multimedias*/pptx-a-multimedia-accesible')[0]
O = os.environ.get('MM_OUT') or os.path.dirname(F)
TIT = 'Principios constitucionales, internacionales y legales de la Seguridad Social'
open(F + '/vacio.css', 'w', encoding='utf-8').write('/* layouts en --css-final */\n')
r = subprocess.run([sys.executable, SK + '/scripts/ensamblar.py',
    '--titulo', TIT, '--titulo-corto', TIT,
    '--recurso', 'dss-u1-t2-principios', '--unidad', '1',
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
open(p, 'w', encoding='utf-8').write(s)
print('data-audio:', s.count('data-audio="'))
