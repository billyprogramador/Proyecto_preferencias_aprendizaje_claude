"""Genera diapositivas.html del multimedia «Tema 1. Paradigmas de la Seguridad Social»
(Derecho de la Seguridad Social, Unidad 1) y recorta las imágenes de img/.
Textos literales del PPTX; solo ortografía corregida (ver CORRECCIONES.md).
Las diapositivas de continuación (sin título en el PPTX) llevan un título según su contenido
(pedido de la persona, 9-dic-2026; lista en CORRECCIONES.md).
Uso: python gen.py [carpeta_renders_3x]   (renders PNG 2880x1620 «sNN.png», portada sin texto)"""
import glob, html, os, re, sys
from pptx import Presentation
from PIL import Image

F = os.path.dirname(os.path.abspath(__file__))
O = os.path.dirname(F)
PPTX = glob.glob(os.path.join(O, '..', '*.pptx'))[0]
HI = sys.argv[1] if len(sys.argv) > 1 else os.path.join(F, 'renders')
IMG = os.path.join(O, 'img')
os.makedirs(IMG, exist_ok=True)
prs = Presentation(PPTX)
PT = 12700
K = 3  # px por punto en los renders

# ---------- Títulos ----------
SEC = {}  # título del PPTX (encabezado de sección), ya corregido
TIT = {
 1: 'Tema 1. Paradigmas de la Seguridad Social',
 3: 'Necesidad y necesidad social', 4: 'Riesgo y contingencia', 5: 'Del riesgo a la protección de la necesidad',
 7: 'Diferencias entre previsión y provisión',
 9: 'El deber de autocuidado en la Constitución', 10: 'El autocuidado como previsión individual en salud',
 12: 'Adicciones y obesidad en la jurisprudencia constitucional',
 15: 'El ahorro: una forma elemental de provisión', 16: 'Ventajas y limitaciones del ahorro individual',
 18: 'Los colegios romanos', 19: 'Las hansas y las corporaciones de arte y oficio', 20: 'Cofradías y montepíos',
 21: 'Alcances y límites de las formas asociativas',
 23: 'Del ahorro individual a la organización colectiva', 24: 'Expansión mercantil y seguros marítimos',
 25: 'Riesgo, prima y prestación', 26: 'Los límites del seguro privado',
 28: 'Un ejemplo: cien familias y el riesgo de incendio', 29: 'Expectativa estadística y ventaja del seguro',
 30: 'Reservas, capital e incertidumbre',
 32: 'Las limitaciones de la voluntariedad', 33: 'La industrialización alemana y la cuestión social',
 34: 'La obligatoriedad como respuesta', 35: 'El contexto político de la legislación de Bismarck',
 36: 'Los seguros de 1883, 1884 y 1889', 37: 'Contingencias protegidas por las primeras leyes',
 38: 'Seguro privado y seguro social: el papel del salario', 39: 'El aporte del modelo alemán',
 41: 'La Gran Depresión y el <span lang="en">Social Security Act</span> de 1935',
 42: 'Una ley que combinó técnicas de protección', 43: 'Seguro social contributivo y asistencia social',
 44: 'Un puente entre Bismarck y Beveridge',
 46: 'El desempleo y los límites del modelo bismarckiano', 47: 'El Informe Beveridge de 1942',
 48: 'Contribución y prestación uniformes', 49: 'La financiación en la propuesta de Beveridge',
 50: 'El empleo y los cinco gigantes', 51: 'Bismarck y Beveridge: dos paradigmas',
 53: 'La formación de la clase trabajadora colombiana', 54: 'Conflictividad política y derecho privado en el siglo XIX',
 55: 'De la legislación fragmentaria a CAJANAL y el ICSS', 56: 'Implantación gradual y dispersión de regímenes',
 57: 'De la fragmentación a la Ley 100 de 1993',
}
# Correcciones ortográficas (original → corregido); cada una debe aplicarse
FIX = [
 ('<strong>Idea Principal: </strong>', '<strong>Idea principal:</strong> '),
 ('protección. (Podetti, 1997).', 'protección (Podetti, 1997).'),
 ('Código Sustantivo del trabajo', 'Código Sustantivo del Trabajo'),
 ('en especial los sistemas de salud pueden promover', 'en especial los sistemas de salud, pueden promover'),
 ('5. El ahorro como expresión de la provisión. ', '5. El ahorro como expresión de la provisión'),
 ('formas tempranas de previsión colectiva.', 'formas tempranas de previsión colectiva'),
 ('distribución del riesgo</p>', 'distribución del riesgo.</p>'),
 ('las condiciones del contrato</p>', 'las condiciones del contrato.</p>'),
 ('EL modelo estadounidense: la seguridad social frente a la crisis económica: ', 'El modelo estadounidense: la seguridad social frente a la crisis económica'),
 ('(Arenas Monsalve, 2007, p. 64)</p>', '(Arenas Monsalve, 2007, p. 64).</p>'),
 ('párrs. 273, 303-305)</p>', 'párrs. 273, 303-305).</p>'),
 ('Arenas Monsalve (2018)</p>', 'Arenas Monsalve (2018).</p>'),
]
used = set()
# Palabras en inglés u otros idiomas (cursivas del PPTX) y títulos de obras
LANG = {'pool': 'en', 'flat rate contribution': 'en', 'flat rate benefit': 'en', 'Want': 'en', 'Disease': 'en',
        'Ignorance': 'en', 'Squalor': 'en', 'Idleness': 'en',
        'Report on Social Insurance and Allied Services': 'en', 'Social insurance and allied services': 'en',
        'Bismarcks Sozialgesetzgebung: Hintergründe, Motive und Bewertungen': 'de',
        'Keeping the promise of social security in Latin America': 'en', 'Health Economics, Policy and Law': 'en',
        'Asia-Pacific Journal of Risk and Insurance, 17': 'en', 'Compulsory sickness insurance': 'en',
        'Frequently asked questions: Social Security (Minimum Standards) Convention, 1952 (No. 102).': 'en',
        'Lavoro e arte. Le corporazioni di mestiere nel Rinascimento bolognese': 'it'}
TEXT_EXTRA = [
 ('El <em lang="en">Report on Social Insurance and Allied Services</em>', None),
]

def esc(t):
    return html.escape(t, quote=False)

def clean_url(u):
    u = re.sub(r'[?&]utm_source=[^&]*$', '', u)
    u = u.replace('&utm_source=chatgpt.com', '')
    return u

def para_html(p):
    out = []
    for r in p.runs:
        t = r.text
        if not t:
            continue
        e = esc(t)
        link = r.hyperlink.address if r.hyperlink and r.hyperlink.address else None
        if r.font.italic and t.strip():
            core = t.strip()
            lang = LANG.get(core)
            pre, post = t[:len(t) - len(t.lstrip())], t[len(t.rstrip()):]
            e = pre + ('<em lang="%s">%s</em>' % (lang, esc(core)) if lang else '<em>%s</em>' % esc(core)) + post
        if r.font.bold and t.strip():
            e = '<strong>%s</strong>' % e
        if link:
            e = ('\x00LINK%s\x00' % clean_url(link)) + e + '\x00ENDLINK\x00'
        out.append(e)
    s = ''.join(out)
    s = s.replace('</strong><strong>', '').replace('</strong> <strong>', ' ').replace('</em><em>', '')
    s = re.sub(r' {2,}', ' ', s)
    return s.strip()

def shape_paras(sh):
    ps = [para_html(p) for p in sh.text_frame.paragraphs]
    return [p for p in ps if p]

def fix(h):
    for a, b in FIX:
        if a in h:
            h = h.replace(a, b); used.add(a)
    return h

def fixp(p):
    return fix('<p>%s</p>' % p)[3:-4]

def box(sh):
    return sh.left / PT, sh.top / PT, sh.width / PT, sh.height / PT

hi_cache = {}
def hi(n):
    if n not in hi_cache:
        hi_cache[n] = Image.open(os.path.join(HI, 's%02d.png' % n)).convert('RGB')
    return hi_cache[n]

def crop(n, x, y, w, h, name, maxw=None, q=86):
    if not os.path.exists(os.path.join(HI, 's%02d.png' % n)) and os.path.exists(os.path.join(IMG, name)):
        im = Image.open(os.path.join(IMG, name)); return 'img/' + name, im.width, im.height  # sin renders: reutiliza
    im = hi(n).crop((round(max(x, 0) * K), round(max(y, 0) * K), round(min(x + w, 960) * K), round(min(y + h, 540) * K)))
    if maxw and im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    im.save(os.path.join(IMG, name), 'WEBP', quality=q, method=6)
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
        m2 = re.match(r'(.*?\(.*?\))', t)
        lab = 'Enlace: %s, se abre en otra pestaña' % (m2.group(1) if m2 else t[:60])
        return '<a href="%s" target="_blank" rel="noopener" aria-label="%s">%s</a>' % (html.escape(url), html.escape(lab), inner)
    return re.sub('\x00LINK(.*?)\x00(.*?)\x00ENDLINK\x00', rep, h)

# ---------- Construcción ----------
out = []
n_out = 0
deco = '<span class="deco-bar" aria-hidden="true"></span>'

def section(n, cls, title_h, body, dark=False, side='l'):
    global n_out
    n_out += 1
    k = n_out
    t = plain(title_h)
    hid = '' if k == 1 else ' hidden'
    return ('  <section class="slide %s%s" id="d%d" data-audio="%s" aria-roledescription="diapositiva" aria-labelledby="t%d"%s>\n%s\n  </section>\n'
            % (cls, ' dk' if dark else ' lt', k, audio_for(t), k, hid, body.replace('{K}', str(k))))

def h2(title, cls='', d=0):
    return '<h2 id="t{K}" class="slide-title %s a l" style="--d:%d" tabindex="-1">%s</h2>' % (cls, d, title)

def ps(lst, d0=2):
    return '\n'.join('<p class="a" style="--d:%d">%s</p>' % (d0 + i, links(fixp(p))) for i, p in enumerate(lst))

slides = list(prs.slides)
for i, s in enumerate(slides, 1):
    if i == 13:
        continue  # se fusiona con la 12 (pestañas 4.1 / 4.2)
    shapes = list(s.shapes)
    names = [(sh, box(sh)) for sh in shapes]
    bgxml = s._element.xpath('./p:cSld/p:bg//a:srgbClr/@val')
    dark = bool(bgxml) and bgxml[0].upper() in ('003869', '102B46')
    texts = sorted([sh for sh in shapes if sh.has_text_frame and sh.name.startswith('Texto') and sh.text_frame.text.strip()], key=lambda sh: (sh.left, sh.top) if i in (20, 48, 55) else (sh.top, sh.left))
    pics = [(sh, box(sh)) for sh in shapes if sh.shape_type == 13]
    head = [sh for sh in shapes if sh.name.startswith('Encabezado de sección')]
    idea = [sh for sh in shapes if sh.name == 'Idea principal']

    if i == 1:
        import io
        lgsh = [sh for sh in shapes if sh.name == 'Imagen 5'][0]
        lim = Image.open(io.BytesIO(lgsh.image.blob)).convert('RGBA')
        lim.thumbnail((300, 300), Image.LANCZOS)
        lim.save(os.path.join(IMG, 'portada-logo.webp'), 'WEBP', quality=90)
        lg, lw, lh = 'img/portada-logo.webp', lim.width, lim.height
        bg, bw, bh = crop(1, 0, 0, 960, 540, 'portada-fondo.webp', maxw=1920)
        ph, pw, phh = crop(1, 575, 30, 385, 510, 'portada-foto.webp', maxw=760)
        body = ('    <div class="cover-bg">%s</div>\n    <div class="cover-text">\n      %s\n      <p class="cover-unit a l" style="--d:1">Unidad 1. Elementos generales de introducción a la seguridad social</p>\n      %s\n    </div>\n    %s'
                % (img_tag(bg, bw, bh, ''), img_tag(lg, lw, lh, 'cover-logo a z'),
                   h2(TIT[1], 'cover-title', 2), img_tag(ph, pw, phh, 'cover-photo a f', '')))
        out.append(section(i, 's-cover', TIT[1], body, dark=True))
        continue

    if head:  # diapositiva de sección
        title = fix('<p>' + shape_paras(head[0])[0] + '</p>')[3:-4]
        title = re.sub(r'</?strong>', '', title)
        SEC[i] = title
        side_img = crop(i, 0, 0, 252, 540, 'sec-%02d.webp' % i, maxw=560)
        ib = [b for sh, b in pics if sh.name == 'Imagen 8' and b[0] > 290]
        ideah = ''
        if idea:
            ic = crop(i, *ib[0], 'idea-%02d.webp' % i) if ib else None
            ip = fix('<p>' + ' '.join(shape_paras(idea[0])) + '</p>')
            ideah = '<div class="idea a" style="--d:2">%s%s</div>' % (img_tag(ic[0], ic[1], ic[2], 'idea-ic') if ic else '', ip)
        body = ('    <figure class="sec-side side-bg a f">%s</figure>\n    <div class="sec-main">\n      %s\n      %s\n      %s\n    </div>\n    %s'
                % (img_tag(*side_img, ''), h2(title, 'sec-title', 0), ideah, ps([p for t in texts for p in shape_paras(t)], 3), deco))
        ph = any(b[0] <= 1 and b[2] >= 250 and b[3] >= 530 for sh, b in pics)
        out.append(section(i, 's-sec' + (' ph' if ph else ''), title, body, dark=True))
        continue

    if i == 12:  # pestañas 4.1 Adicciones / 4.2 Obesidad (diapositivas 12 y 13)
        side = crop(12, 0, 0, 227, 540, 'strip-12.webp', maxw=520)
        s13 = slides[12]
        t12 = [p for t in texts for p in shape_paras(t)]
        t13 = [p for t in sorted([sh for sh in s13.shapes if sh.has_text_frame and sh.name.startswith('Texto') and sh.text_frame.text.strip()], key=lambda sh: sh.top) for p in shape_paras(t)]
        tabs = [('4.1. Adicciones', t12), ('4.2. Obesidad', t13)]
        tl = '\n'.join('          <button class="tab" role="tab" type="button" id="d{K}-t%d" aria-controls="d{K}-p%d" aria-selected="%s">%s</button>' % (j, j, 'true' if j == 1 else 'false', lab) for j, (lab, _) in enumerate(tabs, 1))
        pn = '\n'.join('          <div class="tabpanel" role="tabpanel" id="d{K}-p%d" aria-labelledby="d{K}-t%d" tabindex="0"%s>\n%s\n          </div>' % (j, j, '' if j == 1 else ' hidden', '\n'.join('            <p>%s</p>' % links(fixp(p)) for p in tx)) for j, (_, tx) in enumerate(tabs, 1))
        body = ('    <figure class="strip side-bg a f">%s</figure>\n    <div class="tb-main">\n      %s\n      <div class="tabwrap">\n        <img class="cursor" src="img/cursor.svg" width="96" height="96" alt="">\n        <div class="tablist a" style="--d:2" role="tablist" aria-labelledby="t{K}">\n%s\n        </div>\n        <div class="tabpanels a" style="--d:3">\n%s\n        </div>\n      </div>\n    </div>\n    %s'
                % (img_tag(*side, ''), h2(TIT[12], 'tx-title', 0), tl, pn, deco))
        out.append(section(i, 's-tb', TIT[12], body))
        continue

    pb = {sh.name: b for sh, b in pics}
    if any(abs(b[2] - 960) < 2 and b[3] < 140 for _, b in pics):  # franja superior + dos columnas
        band = crop(i, 0, 0, 960, 126, 'band-%02d.webp' % i, maxw=1920)
        cols = [shape_paras(t) for t in texts]
        body = ('    <figure class="band body-bg a f">%s</figure>\n    <div class="band-main">\n      %s\n      <div class="cols">\n%s\n      </div>\n    </div>'
                % (img_tag(*band, ''), h2(TIT[i], 'tx-title', 0), '\n'.join('        <div class="col a" style="--d:%d">%s</div>' % (2 + j, ''.join('<p>%s</p>' % links(fixp(p)) for p in c)) for j, c in enumerate(cols))))
        out.append(section(i, 's-band', TIT[i], body))
        continue

    if any(sh.name.startswith('Composición') and abs(box(sh)[2] - 792) < 2 for sh in shapes):  # tarjeta central
        ic = [b for sh, b in pics]
        icon = crop(i, *ic[0], 'card-%02d.webp' % i)
        body = ('    <span class="blk blk-a" aria-hidden="true"></span><span class="blk blk-b" aria-hidden="true"></span>\n    <div class="card-main">\n      %s\n      <div class="cbox a z" style="--d:1">%s<div class="ctext">%s</div></div>\n    </div>'
                % (h2(TIT[i], 'tx-title', 0), img_tag(*icon, 'cbox-ic'), ps([p for t in texts for p in shape_paras(t)], 2)))
        out.append(section(i, 's-card', TIT[i], body))
        continue

    if i >= 58:  # bibliografía
        side = crop(i, 0, 0, 180, 540, 'bib-%02d.webp' % i, maxw=420)
        items = []
        for t in texts:
            h = ' '.join(shape_paras(t))
            h = fix('<p>' + h + '</p>')[3:-4]
            h = h.replace(' \x00LINK', ' \x00LINK')
            items.append('<li>%s</li>' % links(h, h.split('\x00')[0]))
        title = 'Bibliografía y fuentes digitales'
        body = ('    <figure class="strip side-bg a f">%s</figure>\n    <div class="bib-main">\n      %s\n      <ul class="bib-list a" style="--d:2">\n        %s\n      </ul>\n    </div>\n    %s'
                % (img_tag(*side, ''), h2(title, 'tx-title', 0), '\n        '.join(items), deco))
        out.append(section(i, 's-bib', title, body))
        continue

    # franja fotográfica a la izquierda o a la derecha + texto
    strip = [b for sh, b in pics if b[3] > 500]
    x = strip[0][0]
    right = x > 600
    side = crop(i, x, 0, 960 - x if right else strip[0][2], 540, 'strip-%02d.webp' % i, maxw=520)
    body = ('    <figure class="strip side-bg a f">%s</figure>\n    <div class="tx-main">\n      %s\n      <div class="tx-body">\n%s\n      </div>\n    </div>\n    %s'
            % (img_tag(*side, ''), h2(TIT[i], 'tx-title', 0), ps([p for t in texts for p in shape_paras(t)], 2), deco))
    out.append(section(i, 's-strip' + (' rt' if right else ''), TIT[i], body, dark=dark))

# Títulos de sección para el informe
html_out = ''.join(out)
assert '\x00' not in html_out, 'enlace sin procesar'
falt = [a for a, b in FIX if a not in used]
if falt:
    sys.exit('Correcciones no aplicadas: %r' % falt)
open(os.path.join(F, 'diapositivas.html'), 'w', encoding='utf-8').write(html_out)
with open(os.path.join(F, 'titulos.tsv'), 'w', encoding='utf-8') as f:
    for m in re.finditer(r'id="d(\d+)" data-audio="([^"]+)".*?<h2[^>]*>(.*?)</h2>', html_out, re.S):
        f.write('%s\t%s\t%s\n' % (m.group(1), m.group(2), plain(m.group(3))))
print('diapositivas:', n_out, '· audios distintos:', len(audio_of), '· secciones:', len(SEC))
