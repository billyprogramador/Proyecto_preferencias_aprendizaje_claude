"""Genera diapositivas.html del multimedia «Principios constitucionales, internacionales y legales de la
Seguridad Social» (Derecho de la Seguridad Social, Unidad 1, temas 2-4) y recorta las imágenes de img/.
Textos literales del PPTX; solo ortografía y puntuación corregidas (ver CORRECCIONES.md).
Las diapositivas de continuación (sin título en el PPTX) llevan un título según su contenido
(criterio del tema 1; lista en CORRECCIONES.md para aprobación).
Uso: python gen.py CARPETA_RENDERS
  CARPETA_RENDERS: PNG 2880x1620 «sNN.png» del PPTX sin textos (clean.pptx) y «cover.png» (portada a 320 ppp).
  Sin renders, reutiliza las imágenes que ya estén en img/."""
import glob, html, io, os, re, sys
from pptx import Presentation
from PIL import Image

F = os.path.dirname(os.path.abspath(__file__))
O = os.path.dirname(F)
PPTX = glob.glob(os.path.join(O, '*.pptx'))[0]
HI = sys.argv[1] if len(sys.argv) > 1 else os.path.join(F, 'renders')
IMG = os.path.join(O, 'img')
os.makedirs(IMG, exist_ok=True)
prs = Presentation(PPTX)
PT = 12700
K = 3  # px por punto en los renders

# ---------- Títulos asignados a las diapositivas sin título (pendientes de aprobación) ----------
TIT = {
 1: 'Principios constitucionales, internacionales y legales de la Seguridad Social',
 3: 'Niveles normativos de los principios',
 4: 'El seguimiento de cada principio a través de las fuentes',
 6: 'Disposiciones constitucionales e instrumentos internacionales',
 7: 'Normas de la OIT y principios de la Ley 100 de 1993',
 9: 'La universalidad en el derecho internacional y en la ley',
 10: 'Función jurídica de la universalidad y el Convenio 102',
 11: 'Flexibilidad y progresividad en el Convenio 102',
 12: 'Colombia frente al Convenio 102',
 14: 'La solidaridad en los estándares internacionales y en la ley',
 15: 'Solidaridad intergeneracional y por ingresos en pensiones',
 16: 'La solidaridad en el sistema de salud',
 18: 'La eficiencia en la ley y su función',
 19: 'Términos para decidir y pagar las prestaciones pensionales',
 20: 'La gestión de los bonos pensionales',
 21: 'La historia laboral y su corrección',
 22: 'Simplificación de trámites y coordinación administrativa',
 23: 'La dimensión práctica de la eficiencia',
 25: 'La integralidad en el derecho internacional y en la ley',
 26: 'La integralidad en la calificación de la pérdida de capacidad laboral',
 27: 'La Sentencia T-170 de 2024',
 29: 'La unidad en la Ley 100 y la duplicidad de prestaciones',
 30: 'El Sistema General de Pensiones y el régimen de transición',
 31: 'El Acto Legislativo 1 de 2005 y la unificación pensional',
 32: 'La multiafiliación',
 34: 'La participación en la ley y en las instituciones de salud',
 35: 'La participación en las decisiones del sistema de salud',
 37: 'La irrenunciabilidad en la ley y frente a la conciliación',
 38: 'Imprescriptibilidad de los aportes pensionales omitidos',
 40: 'La progresividad en el derecho internacional y en salud',
 41: 'La Sentencia C-428 de 2009 y la pensión de invalidez',
 42: 'La Sentencia C-556 de 2009 y la pensión de sobrevivientes',
 44: 'Igualdad y equidad en el derecho internacional y en la ley',
 45: 'La Sentencia T-760 de 2008 y los planes de beneficios',
 47: 'La suficiencia en el derecho internacional y en las incapacidades',
 48: 'La garantía de una pensión mínima',
 50: 'La responsabilidad del Estado en el derecho internacional y en la ley',
 51: 'La Superintendencia Nacional de Salud',
 53: 'Sostenibilidad y financiamiento en el derecho internacional y en salud',
 54: 'La Sentencia C-258 de 2013',
 56: 'La Sentencia C-313 de 2014 y el criterio pro persona',
 59: 'La continuidad en el cambio de EPS',
 60: 'Continuidad y movilidad entre regímenes',
 62: 'La Sentencia T-370 de 2023 y la libertad de escogencia',
 64: 'La Sentencia T-349 de 2025 y la medicina ancestral',
 67: 'La disponibilidad frente a las dificultades administrativas',
 70: 'La Sentencia T-476 de 2016 y la autonomía del paciente',
 71: 'La Sentencia T-970 de 2014 y la muerte digna',
 73: 'La idoneidad y el concepto del médico tratante',
}
BIB = 'Bibliografía'

# ---------- Correcciones ortográficas y de puntuación (original → corregido); todas deben aplicarse ----------
FIX = [
 ('sistema de salud, deben compensar', 'sistema de salud deben compensar'),
 ('financiar el sservicio prestado', 'financiar el servicio prestado'),
 ('articulación de instituciones y procedimientos</p>', 'articulación de instituciones y procedimientos.</p>'),
 ('Por último, Los problemas', 'Por último, los problemas'),
 ('art. 12; Corte Constitucional, 2025)</p>', 'art. 12; Corte Constitucional, 2025).</p>'),
 ('Una ejemplo concreto', 'Un ejemplo concreto'),
 ('constitucionales de la seguridad social</p>', 'constitucionales de la seguridad social.</p>'),
 ('y, en concreto de la libertad', 'y, en concreto, de la libertad'),
 ('al paciente (Corte Constitucional, 2024)</p>', 'al paciente (Corte Constitucional, 2024).</p>'),
 ('<strong>(Corte Constitucional, 2008)</strong></p>', '(Corte Constitucional, 2008).</p>'),
 ('(Corte Constitucional 2016)', '(Corte Constitucional, 2016)'),
 ('denominación pro homine', 'denominación <em lang="la">pro homine</em>'),
 ('Sentencia C-543 de 2007</em> \x00', 'Sentencia C-543 de 2007</em>. \x00'),
 ('Sentencia C-258 de 2013</em> \x00', 'Sentencia C-258 de 2013</em>. \x00'),
 ('(2014). Sentencia C-313 de 2014.', '(2014). <em>Sentencia C-313 de 2014</em>.'),
 ('Enlace.\x00ENDLINK\x00', 'Enlace\x00ENDLINK\x00'),
]
# «… final. (Corte Constitucional, 2009a).» → «… final (Corte Constitucional, 2009a).»
CITA = re.compile(r'\. \((Corte Constitucional[^)]*)\)\.?(?=</p>)')
used = set()
cita_fix = []

def esc(t):
    return html.escape(t, quote=False)

def para_html(p):
    out = []
    for r in p.runs:
        t = r.text
        if not t:
            continue
        e = esc(t)
        link = r.hyperlink.address if r.hyperlink and r.hyperlink.address else None
        if r.font.italic and t.strip():
            pre, post = t[:len(t) - len(t.lstrip())], t[len(t.rstrip()):]
            e = pre + '<em>%s</em>' % esc(t.strip()) + post
        if r.font.bold and t.strip():
            e = '<strong>%s</strong>' % e
        if link:
            e = ('\x00LINK%s\x00' % link) + e + '\x00ENDLINK\x00'
        out.append(e)
    s = ''.join(out)
    s = s.replace('</strong><strong>', '').replace('</strong> <strong>', ' ').replace('</em><em>', '')
    s = re.sub(r' {2,}', ' ', s)
    return s.strip()

def shape_paras(sh):
    return [p for p in (para_html(p) for p in sh.text_frame.paragraphs) if p]

def fix(h):
    for a, b in FIX:
        if a in h:
            h = h.replace(a, b); used.add(a)
    def rep(m):
        cita_fix.append(m.group(0))
        return ' (%s).' % m.group(1)
    return CITA.sub(rep, h)

def fixp(p):
    return fix('<p>%s</p>' % p)[3:-4]

def box(sh):
    return sh.left / PT, sh.top / PT, sh.width / PT, sh.height / PT

hi_cache = {}
def hi(n):
    if n not in hi_cache:
        hi_cache[n] = Image.open(os.path.join(HI, 's%02d.png' % n)).convert('RGB')
    return hi_cache[n]

def have(n):
    return os.path.exists(os.path.join(HI, 's%02d.png' % n))

def crop(n, x, y, w, h, name, maxw=None, q=86):
    if not have(n) and os.path.exists(os.path.join(IMG, name)):
        im = Image.open(os.path.join(IMG, name)); return 'img/' + name, im.width, im.height
    im = hi(n).crop((round(max(x, 0) * K), round(max(y, 0) * K), round(min(x + w, 960) * K), round(min(y + h, 540) * K)))
    if maxw and im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    im.save(os.path.join(IMG, name), 'WEBP', quality=q, method=6)
    return 'img/' + name, im.width, im.height

def px(n, x, y):
    return hi(n).getpixel((round(x * K), round(y * K)))

def hexc(c):
    return '#%02X%02X%02X' % c

def is_dark(c):
    return sum(c) / 3 < 110

def icon(n, b, name):
    """Recorta el ícono (forma libre) y vuelve transparente el fondo del recuadro."""
    if not have(n) and os.path.exists(os.path.join(IMG, name)):
        im = Image.open(os.path.join(IMG, name)); return 'img/' + name, im.width, im.height
    x, y, w, h = b
    im = hi(n).crop((round((x - 1) * K), round((y - 1) * K), round((x + w + 1) * K), round((y + h + 1) * K)))
    bg = im.getpixel((1, 1))
    d = lambda c: sum((c[i] - bg[i]) ** 2 for i in range(3)) ** .5
    pix = list(im.get_flattened_data()) if hasattr(im, "get_flattened_data") else list(im.getdata())
    fg = max(pix, key=d); dm = d(fg) or 1
    out = Image.new('RGBA', im.size)
    out.putdata([fg + (min(255, round(255 * d(c) / dm * 1.15)),) for c in pix])
    out.save(os.path.join(IMG, name), 'WEBP', quality=90, lossless=True)
    return 'img/' + name, out.width, out.height

def blob_cut(sh, name, maxh=900):
    """Imagen recortada (persona) desde ppt/media, sin fondo, ajustada a su contenido."""
    im = Image.open(io.BytesIO(sh.image.blob)).convert('RGBA')
    c = sh.crop_left, sh.crop_top, sh.crop_right, sh.crop_bottom
    W, H = im.size
    im = im.crop((round(c[0] * W), round(c[1] * H), round(W - c[2] * W), round(H - c[3] * H)))
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    if im.height > maxh:
        im = im.resize((round(im.width * maxh / im.height), maxh), Image.LANCZOS)
    im.save(os.path.join(IMG, name), 'WEBP', quality=88, method=6)
    return 'img/' + name, im.width, im.height

def img_tag(src, w, h, cls, alt=''):
    return '<img class="%s" src="%s" width="%d" height="%d" alt="%s">' % (cls, src, w, h, alt)

# ---------- Audio por título (los títulos iguales comparten archivo) ----------
audio_of = {}
def audio_for(title_plain):
    if title_plain not in audio_of:
        audio_of[title_plain] = 'audio/titulo-%02d.mp3' % (len(audio_of) + 1)
    return audio_of[title_plain]

def plain(h):
    return html.unescape(re.sub(r'<[^>]+>', '', h))

def links(h, bibtxt=''):
    def rep(m):
        url, inner = m.group(1), m.group(2)
        t = re.sub(r'\s+', ' ', plain(bibtxt)).strip()
        m2 = re.match(r'(.*?\(\d{4}[a-z]?\)\.\s*[^.]*)', t)
        lab = 'Enlace: %s, se abre en otra pestaña' % (m2.group(1).strip() if m2 else t[:80])
        return '<a href="%s" target="_blank" rel="noopener" aria-label="%s">%s</a>' % (html.escape(url), html.escape(lab), inner)
    return re.sub('\x00LINK(.*?)\x00(.*?)\x00ENDLINK\x00', rep, h)

# ---------- Construcción ----------
out = []
n_out = 0

def section(cls, title_h, body, dark):
    global n_out
    n_out += 1
    k = n_out
    hid = '' if k == 1 else ' hidden'
    return ('  <section class="slide %s%s" id="d%d" data-audio="%s" aria-roledescription="diapositiva" aria-labelledby="t%d"%s>\n%s\n  </section>\n'
            % (cls, ' dk' if dark else ' lt', k, audio_for(plain(title_h)), k, hid, body.replace('{K}', str(k))))

def h2(title, cls, d=0):
    return '<h2 id="t{K}" class="slide-title %s a l" style="--d:%d" tabindex="-1">%s</h2>' % (cls, d, title)

def ps(lst, d0=2, cls=''):
    c = ' class="a %s"' % cls if cls else ' class="a"'
    return '\n'.join('        <p%s style="--d:%d">%s</p>' % (c, d0 + i, links(fixp(p))) for i, p in enumerate(lst))

def deco(shapes):
    bars = [box(sh) for sh in shapes if sh.name == 'Composición' and abs(box(sh)[1] - 524) < 2 and box(sh)[3] < 20]
    if not bars:
        return ''
    return '<span class="deco-bar%s" aria-hidden="true"></span>' % (' lf' if bars[0][0] < 100 else '')

slides = list(prs.slides)
for i, s in enumerate(slides, 1):
    shapes = list(s.shapes)
    texts = sorted([sh for sh in shapes if sh.has_text_frame and sh.name == 'Texto' and sh.text_frame.text.strip()], key=lambda sh: (sh.top, sh.left))
    pics = [(sh, box(sh)) for sh in shapes if sh.shape_type == 13]
    head = [sh for sh in shapes if sh.name.startswith('Encabezado de sec') or sh.name.startswith('Encabezado de subsec')]
    idea = [sh for sh in shapes if sh.name == 'Idea principal']
    icons = [box(sh) for sh in shapes if sh.name == 'Icono']
    paras = [p for t in texts for p in shape_paras(t)]

    if i == 1:
        cover = os.path.join(HI, 'cover.png')
        if os.path.exists(cover):
            im = Image.open(cover).convert('RGB'); Kc = im.width / 960
            ph = im.crop((round(580 * Kc), 0, im.width, im.height)); ph.thumbnail((1100, 1600), Image.LANCZOS)
            ph.save(os.path.join(IMG, 'portada-foto.webp'), 'WEBP', quality=88, method=6)
        ph = Image.open(os.path.join(IMG, 'portada-foto.webp'))
        unit = [sh for sh in shapes if sh.name == 'Título de unidad'][0].text_frame.text.strip()
        tema = [sh for sh in shapes if sh.name == 'Título del tema'][0].text_frame.text.strip()
        body = ('    <div class="cover-text">\n      <span class="cover-rule a l" aria-hidden="true"></span>\n'
                '      <p class="cover-unit a l" style="--d:1">%s</p>\n      %s\n    </div>\n    <figure class="cover-photo a f">%s</figure>'
                % ('Unidad 1. Elementos generales de introducción a la seguridad social' if unit.upper() == 'UNIDAD 1. ELEMENTOS GENERALES DE INTRODUCCIÓN A LA SEGURIDAD SOCIAL' else esc(unit),
                   h2(esc(tema), 'cover-title', 2), img_tag('img/portada-foto.webp', ph.width, ph.height, '')))
        out.append(section('s-cover', esc(tema), body, True))
        continue

    if i >= 74:  # bibliografía
        side = crop(i, 0, 0, 184, 540, 'bib-%02d.webp' % i, maxw=420)
        items = []
        for t in texts:
            h = fix('<p>' + ' '.join(shape_paras(t)) + '</p>')[3:-4]
            items.append('<li>%s</li>' % links(h, h.split('\x00')[0]))
        body = ('    <figure class="strip side-bg a f">%s</figure>\n    <div class="bib-main">\n      %s\n      <ul class="bib-list a" style="--d:2">\n        %s\n      </ul>\n    </div>\n    %s'
                % (img_tag(*side, ''), h2(BIB, 'tx-title', 0), '\n        '.join(items), deco(shapes)))
        out.append(section('s-bib', BIB, body, False))
        continue

    if head:  # sección o subsección: panel con foto + título (+ idea principal) + texto
        hb = box(head[0])
        right = hb[0] < 200
        sx = 706 if right else 0
        title = re.sub(r'</?strong>', '', fixp(shape_paras(head[0])[0]))
        side = crop(i, sx, 0, 254, 540, 'sec-%02d.webp' % i, maxw=560)
        dark = is_dark(px(i, (300 if right else 900), 15))
        ideah = ''
        if idea:
            rb = [box(sh) for sh in shapes if sh.name == 'Recuadro de idea principal'][0]
            ibg = px(i, rb[0] + 4, rb[1] + rb[3] / 2)
            ic = icon(i, icons[0], 'idea-%02d.webp' % i)
            ip = fixp(' '.join(shape_paras(idea[0])))
            ideah = ('      <div class="idea a" style="--d:2;--ib:%s">%s<p>%s</p></div>\n'
                     % (hexc(ibg), img_tag(*ic, 'idea-ic'), ip))
        body = ('    <figure class="sec-side side-bg a f">%s</figure>\n    <div class="sec-main">\n      %s\n%s%s    </div>\n    %s'
                % (img_tag(*side, ''), h2(title, 'tx-title', 0), ideah,
                   ('      <div class="sec-body">\n%s\n      </div>\n' % ps(paras, 3)) if paras else '', deco(shapes)))
        out.append(section('s-sec' + (' rt' if right else ''), title, body, dark))
        continue

    card = [box(sh) for sh in shapes if sh.name == 'Composición' and abs(box(sh)[2] - 819) < 2]
    if card:  # tarjeta central con ícono y línea vertical
        cb = card[0]
        dark = is_dark(px(i, 400, 40))
        cbg = px(i, cb[0] + 6, cb[1] + 6)
        ic = icon(i, icons[0], 'card-%02d.webp' % i)
        per = ''
        if pics:
            per = img_tag(*blob_cut(pics[0][0], 'card-foto-%02d.webp' % i), 'cbox-photo a f')
        body = ('    <span class="blk blk-a" aria-hidden="true"></span><span class="blk blk-b" aria-hidden="true"></span>\n    <div class="card-main">\n      %s\n'
                '      <div class="cbox a z%s" style="--d:1;--cb:%s">%s%s<div class="ctext">\n%s\n        </div></div>\n    </div>'
                % (h2(TIT[i], 'tx-title', 0), ' has-photo' if per else '', hexc(cbg), per, img_tag(*ic, 'cbox-ic'), ps(paras, 2)))
        out.append(section('s-card', TIT[i], body, dark))
        continue

    side_sh = [b for b in [box(sh) for sh in shapes if sh.name == 'Composición'] if b[3] >= 539 and 240 <= b[2] <= 256]
    if side_sh:  # franja con foto (o persona recortada) + texto
        x = side_sh[0][0]
        right = x > 600
        if right:
            sx, sw = x, 960 - x
        else:
            pr = max([b[0] + b[2] for _, b in pics] + [side_sh[0][2]])
            sw = min(max(side_sh[0][2], pr), 370)
            sx = 0
        side = crop(i, sx, 0, sw, 540, 'strip-%02d.webp' % i, maxw=640)
        dark = is_dark(px(i, (300 if right else 600), 15))
        st = ' wide' if sw > 260 else ''
        body = ('    <figure class="strip side-bg a f">%s</figure>\n    <div class="tx-main">\n      %s\n      <div class="tx-body">\n%s\n      </div>\n    </div>\n    %s'
                % (img_tag(*side, ''), h2(TIT[i], 'tx-title', 0), ps(paras, 2), deco(shapes)))
        out.append(section('s-strip' + (' rt' if right else '') + st, TIT[i], body, dark))
        continue

    # texto solo: líneas con barra naranja
    dark = is_dark(px(i, 480, 20))
    body = ('    <div class="pl-main">\n      %s\n      <div class="pl-body">\n%s\n      </div>\n    </div>\n    %s'
            % (h2(TIT[i], 'tx-title', 0), ps(paras, 2, 'bar'), deco(shapes)))
    out.append(section('s-plain', TIT[i], body, dark))

html_out = ''.join(out)
assert '\x00' not in html_out, 'enlace sin procesar'
falt = [a for a, b in FIX if a not in used]
if falt:
    sys.exit('Correcciones no aplicadas: %r' % falt)
open(os.path.join(F, 'diapositivas.html'), 'w', encoding='utf-8').write(html_out)
with open(os.path.join(F, 'titulos.tsv'), 'w', encoding='utf-8') as f:
    for m in re.finditer(r'id="d(\d+)" data-audio="([^"]+)".*?<h2[^>]*>(.*?)</h2>', html_out, re.S):
        f.write('%s\t%s\t%s\n' % (m.group(1), m.group(2), plain(m.group(3))))
print('diapositivas:', n_out, '· audios distintos:', len(audio_of), '· citas corregidas:', len(cita_fix))
for c in cita_fix:
    print('  cita:', c)
