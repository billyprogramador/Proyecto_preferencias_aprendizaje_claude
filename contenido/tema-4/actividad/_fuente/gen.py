"""Genera diapositivas.html del multimedia «Funcionamiento y prestaciones del Sistema General de Seguridad
Social en Salud» (Derecho de la Seguridad Social, tema 4, «Unidad 3. El subsistema de salud» en el PPTX)
y recorta las imágenes de img/.
Textos literales del PPTX; solo ortografía y puntuación corregidas (ver CORRECCIONES.md).
Las diapositivas de continuación (sin título en el PPTX) llevan un título según su contenido
(criterio de los temas 1 y 2; lista en CORRECCIONES.md para aprobación).
Uso: python gen.py CARPETA_RENDERS
  CARPETA_RENDERS: PNG 2880x1620 «sNN.png» del PPTX sin textos (clean.pptx).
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

# ---------- Títulos asignados a las diapositivas de continuación (pendientes de aprobación) ----------
TIT = {
 4: 'Fundamento constitucional y legal del sistema', 5: 'Finalidad del SGSSS y derecho a la salud',
 6: 'La salud como derecho fundamental autónomo', 7: 'La salud como servicio público esencial',
 8: 'Prestaciones asistenciales y económicas',
 10: 'Dirección, regulación e inspección del sistema', 11: 'Aseguramiento, prestación y financiación',
 12: 'Entidades territoriales y regímenes de afiliación',
 14: 'Los regímenes contributivo y subsidiado', 15: 'Financiación y beneficiarios de cada régimen',
 16: 'La contribución solidaria y los regímenes especiales', 17: 'Regímenes exceptuados y población no asegurada',
 19: 'Funciones de las EPS', 20: 'Funciones de las IPS y su relación con las EPS',
 21: 'Competencias de las entidades territoriales', 22: 'Las entidades territoriales y la población no asegurada',
 24: 'Fuentes de financiación del sistema', 25: 'Recursos públicos y territoriales',
 26: 'Otros aportes y creación de la ADRES', 27: 'Funciones de la ADRES (I)', 28: 'Funciones de la ADRES (II)',
 30: 'Fundamento y función de la UPC', 31: 'La UPC como mecanismo colectivo',
 32: 'UPC del régimen contributivo y del subsidiado', 33: 'Alcance de la UPC frente al derecho a la salud',
 35: 'Prestaciones asistenciales, financiación y exclusiones', 36: 'Servicios y tecnologías según la Ley 1751 de 2015',
 37: 'Servicios financiados con la UPC', 38: 'Servicios no financiados con la UPC', 39: 'Criterios de exclusión',
 40: 'Listado de exclusiones 2026',
 42: 'Las cuotas moderadoras', 43: 'Los copagos', 44: 'Regulación de cuotas moderadoras y copagos',
 45: 'Copagos en el régimen subsidiado', 46: 'Poblaciones exentas de copagos', 47: 'Copago y contribución solidaria',
 48: 'Límites al cobro de cuotas moderadoras y copagos', 49: 'Topes máximos de los copagos',
 52: 'Obligación de afiliación de los trabajadores dependientes', 54: 'Derechos de cotizantes y beneficiarios',
 56: 'El núcleo familiar del cotizante', 58: 'El afiliado adicional', 59: 'Requisitos de la afiliación adicional',
 61: 'Efectos de la afiliación', 63: 'Traslado entre EPS',
 65: 'Cambio de empleador', 66: 'Terminación del contrato o cese de ingresos',
 68: 'El período de protección laboral', 69: 'El Mecanismo de Protección al Cesante',
 70: 'Requisitos del Mecanismo de Protección al Cesante', 71: 'Trámite ante la caja de compensación familiar',
 73: 'Del régimen subsidiado al contributivo', 74: 'Del régimen contributivo al subsidiado',
 75: 'Movilidad de las poblaciones especiales', 76: 'Movilidad y contribución solidaria', 77: 'Trámite de la movilidad',
 79: 'Emigración ocasional y temporal', 80: 'La solicitud de portabilidad',
 81: 'Emigración permanente y cambio de residencia', 82: 'Dispersión del núcleo familiar',
 85: 'Tarifa de la cotización y su distribución', 86: 'Exoneración de aportes del empleador',
 88: 'El IBC del trabajador dependiente', 89: 'Límite de los pagos no constitutivos de salario',
 90: 'Límites mínimo y máximo del IBC',
 92: 'El IBC del trabajador independiente', 93: 'Cuenta propia, otros contratos y rentistas de capital',
 94: 'Pago de los aportes del trabajador independiente',
 96: 'Tarifas de cotización de los pensionados', 97: 'Pensionado que trabaja como empleado',
 98: 'Pensionado que trabaja como independiente',
 100: 'Cotización por todas las fuentes de ingreso', 101: 'Un ejemplo con varias fuentes de ingreso',
 102: 'Precisiones sobre la cotización por varios ingresos',
 104: 'La mora en el pago de las cotizaciones', 105: 'El allanamiento a la mora',
 107: 'Finalidad de las prestaciones económicas', 108: 'Las principales prestaciones económicas',
 110: 'Concepto de incapacidad de origen común', 111: 'Requisitos para el reconocimiento económico',
 112: 'El certificado médico de incapacidad', 113: 'Base de liquidación y casos sin reconocimiento',
 115: 'Pago de los primeros días de incapacidad', 116: 'Incapacidades entre los días 181 y 540',
 117: 'Incapacidades superiores a 540 días', 118: 'El concepto desfavorable de rehabilitación',
 120: 'Base y porcentajes de liquidación', 121: 'El salario mínimo como límite del auxilio',
 123: 'Concepto y duración de la licencia de maternidad', 124: 'Requisitos de la licencia de maternidad',
 125: 'Liquidación de la licencia de maternidad',
 127: 'Cotización inferior al período de gestación', 128: 'Regla especial para trabajadoras independientes',
 129: 'Cotizaciones incompletas y extemporáneas',
 131: 'Concepto y duración de la licencia de paternidad', 132: 'Requisitos de la licencia de paternidad',
 133: 'Liquidación de la licencia de paternidad',
 135: 'Requisitos de la licencia parental compartida', 136: 'La licencia parental flexible de tiempo parcial',
 137: 'Requisitos de la licencia parental flexible',
 140: 'Concepto y finalidad del régimen subsidiado', 141: 'Quiénes pueden afiliarse al régimen subsidiado',
 142: 'Contribución solidaria y otros mecanismos',
 144: 'Procedimiento de afiliación al régimen subsidiado', 145: 'La afiliación de oficio',
 147: 'Fuentes de financiación del régimen subsidiado', 148: 'Subsidio total y subsidio parcial',
 150: 'Concepto de la contribución solidaria', 151: 'Valor de la contribución solidaria',
 152: 'Cálculo y pago por núcleo familiar',
 154: 'Composición de la población no asegurada', 155: 'La afiliación de oficio como medida principal',
}
REF = 'Referencias'
TITULO = 'Funcionamiento y prestaciones del Sistema General de Seguridad Social en Salud'

# ---------- Correcciones ortográficas y de puntuación (original → corregido); todas deben aplicarse ----------
FIX = [
 ('32. ¿Qué es la licencia de maternidad, ¿cuáles', '32. ¿Qué es la licencia de maternidad, cuáles'),
 ('actividades: Promoción de la salud', 'actividades: promoción de la salud'),
 ('enfermedades, Diagnóstico y tratamiento', 'enfermedades, diagnóstico y tratamiento'),
 ('enfermedades, Atención de urgencias', 'enfermedades, atención de urgencias'),
 ('hospitalización, Procedimientos quirúrgicos', 'hospitalización, procedimientos quirúrgicos'),
 ('en salud, Rehabilitación y atención paliativa', 'en salud, rehabilitación y atención paliativa'),
 ('con éxito, ¡Continúa avanzando!', 'con éxito, ¡continúa avanzando!'),
]
SUBH_FIX = {'Resoluciones.': 'Resoluciones', 'Corte Constitucional.': 'Corte Constitucional', 'Circulares.': 'Circulares'}
used = set()
split_log = []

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
            pre, post = e[:len(e) - len(e.lstrip())], e[len(e.rstrip()):]
            e = pre + '<strong>%s</strong>' % e.strip() + post
        if link:
            e = ('\x00LINK%s\x00' % link) + e + '\x00ENDLINK\x00'
        out.append(e)
    s = ''.join(out)
    for _ in range(3):
        s = s.replace('</strong><strong>', '').replace('</strong> <strong>', ' ').replace('</em><em>', '').replace('</em> <em>', ' ')
    s = re.sub(r' {2,}', ' ', s).strip()
    s = re.sub(r'([.)])(\x00LINK)', r'\1 \2', s)  # «….Enlace» → «…. Enlace»
    return s

def shape_paras(sh):
    out = []
    for p in sh.text_frame.paragraphs:
        h = para_html(p)
        if not h:
            continue
        parts = re.split(r'(?<=[a-záéíóú]\.)(?=\d\. [A-ZÁÉÍÓÚ])', h)  # «…sector.4. Recursos…» → dos párrafos
        if len(parts) > 1:
            split_log.append(h[:60])
        out += parts
    return out

def fix(h):
    for a, b in FIX:
        if a in h:
            h = h.replace(a, b); used.add(a)
    return h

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
    if not have(n):
        return (16, 43, 70)
    return hi(n).getpixel((round(x * K), round(y * K)))

def hexc(c):
    return '#%02X%02X%02X' % c[:3]

def is_dark(c):
    return sum(c[:3]) / 3 < 110

def blob_cut(sh, name, maxh=900):
    """Persona recortada desde ppt/media, sin fondo, ajustada a su contenido."""
    if os.path.exists(os.path.join(IMG, name)) and not have(1):
        im = Image.open(os.path.join(IMG, name)); return 'img/' + name, im.width, im.height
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
        m2 = re.match(r'(.*?\(\d{4}[a-z]?\)\.\s*[^,.]*)', t)
        lab = 'Enlace: %s, se abre en otra pestaña' % (m2.group(1).strip() if m2 else t[:80])
        return '<a href="%s" target="_blank" rel="noopener" aria-label="%s">%s</a>' % (html.escape(url), html.escape(lab), inner)
    return re.sub('\x00LINK(.*?)\x00(.*?)\x00ENDLINK\x00', rep, h)

IDX_BTN = ('<button type="button" class="idx-btn a" style="--d:4" data-open-menu aria-haspopup="dialog">%s'
           '<span class="sr-only"> (abre el menú con todas las diapositivas)</span></button>')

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

SUBH = re.compile(r'^\d\. [A-ZÁÉÍÓÚ][^.:]*$')

def para_tag(p, d):
    h = links(fix(p))
    if SUBH.match(plain(h)):
        return '<p class="a subh" style="--d:%d"><strong>%s</strong></p>' % (d, h)
    return '<p class="a" style="--d:%d">%s</p>' % (d, h)

def deco(shapes):
    bars = [box(sh) for sh in shapes if sh.name == 'Composición' and abs(box(sh)[1] - 524) < 2 and box(sh)[3] < 20]
    if not bars:
        return ''
    return '<span class="deco-bar%s" aria-hidden="true"></span>' % (' lf' if bars[0][0] < 100 else '')

def sentence_case(t):
    if t != t.upper():
        return t
    t = t.lower()
    t = re.sub(r'^parte ([ivx]+)\. (\w)', lambda m: 'Parte %s. %s' % (m.group(1).upper(), m.group(2).upper()), t)
    return t[0].upper() + t[1:]

def heading_text(sh):
    t = ' '.join(plain(para_html(p)) for p in sh.text_frame.paragraphs if p.runs)
    return fix(esc(re.sub(r'\s+', ' ', t).strip()))

slides = list(prs.slides)
refs = []  # (n, items) de las diapositivas de referencias
for i, s in enumerate(slides, 1):
    shapes = list(s.shapes)
    texts = sorted([sh for sh in shapes if sh.has_text_frame and sh.name == 'Texto' and sh.text_frame.text.strip()], key=lambda sh: (sh.top, sh.left))
    pics = [(sh, box(sh)) for sh in shapes if sh.shape_type == 13]
    names = [sh.name for sh in shapes]
    tema = [sh for sh in shapes if sh.name == 'Encabezado de tema']
    parte = [sh for sh in shapes if sh.name == 'Encabezado de parte']
    has_idx = 'Ir al índice' in names

    if i == 1:  # portada
        ph = [sh for sh, b in pics if b[2] > 900][0]
        im = Image.open(io.BytesIO(ph.image.blob)).convert('RGB')
        im.save(os.path.join(IMG, 'portada-foto.webp'), 'WEBP', quality=86, method=6)
        unit = [sh for sh in shapes if sh.name == 'Título de unidad'][0].text_frame.text.strip()
        tt = heading_text([sh for sh in shapes if sh.name == 'Título del tema'][0])
        unit_h = 'Unidad 3. El subsistema de salud' if unit == 'UNIDAD 3. EL SUBSISTEMA DE SALUD' else esc(unit)
        body = ('    <div class="cover-text">\n      <span class="cover-rule a l" aria-hidden="true"></span>\n'
                '      <p class="cover-unit a l" style="--d:1">%s</p>\n      %s\n    </div>\n    <figure class="cover-photo a f">%s</figure>'
                % (unit_h, h2(tt, 'cover-title', 2), img_tag('img/portada-foto.webp', im.width, im.height, '')))
        out.append(section('s-cover', tt, body, True))
        continue

    if parte:  # portada de parte (también «Referencias»)
        title = sentence_case(heading_text(parte[0]))
        card = crop(i, 668, 88, 218, 358, 'parte-%03d.webp' % i, maxw=420)
        body = ('    <span class="part-bar" aria-hidden="true"></span>\n    <div class="part-main">\n      %s\n      %s\n    </div>\n'
                '    <figure class="part-card a z" style="--d:2">%s</figure>\n    %s'
                % (h2(title, 'part-title', 0), IDX_BTN % 'Índice interactivo', img_tag(*card, ''), deco(shapes)))
        out.append(section('s-part', title, body, True))
        continue

    if 'Referencia' in names:  # referencias: subencabezados y fuentes, en orden de lectura
        items = []
        for sh in sorted([sh for sh in shapes if sh.name in ('Subencabezado', 'Referencia')], key=lambda sh: sh.top):
            h = ' '.join(shape_paras(sh))
            if sh.name == 'Subencabezado':
                t = plain(h).strip()
                if t in SUBH_FIX:
                    used.add('subh:' + t); t = SUBH_FIX[t]
                items.append('<li class="ref-h"><h3>%s</h3></li>' % esc(t))
            else:
                h = fix(h)
                items.append('<li>%s</li>' % links(h, h.split('\x00')[0]))
        bx = [box(sh) for sh in shapes if sh.name == 'Composición' and box(sh)[2] > 800 and box(sh)[3] > 300]
        body = ('    <div class="pl-main">\n      %s\n      <div class="pl-box%s">\n        <ul class="bib-list a" style="--d:2">\n          %s\n        </ul>\n      </div>\n    </div>\n    %s'
                % (h2(REF, 'tx-title', 0), '' if bx else ' nobox', '\n          '.join(items), deco(shapes)))
        out.append(section('s-plain s-ref', REF, body, False))
        continue

    if tema:  # pregunta (o cierre): panel con foto + título + recuadro con el texto inicial
        hb = box(tema[0])
        right = hb[0] < 200
        sx = 696 if right else 0
        title = heading_text(tema[0])
        side = crop(i, sx, 0, 264, 540, 'sec-%03d.webp' % i, maxw=560)
        dark = is_dark(px(i, (300 if right else 900), 15))
        lead = ''
        paras = [p for t in texts for p in shape_paras(t)]
        if paras:
            rb = [box(sh) for sh in shapes if sh.name == 'Composición' and abs(box(sh)[0] - hb[0]) < 3 and box(sh)[3] > 60]
            ib = px(i, rb[0][0] + 5, rb[0][1] + rb[0][3] / 2) if rb else ((12, 73, 120) if dark else (230, 242, 253))
            lead = ('      <div class="lead a" style="--d:2;--ib:%s">\n%s\n      </div>\n'
                    % (hexc(ib), '\n'.join('        ' + para_tag(p, 3 + k) for k, p in enumerate(paras))))
        body = ('    <figure class="sec-side side-bg a f">%s</figure>\n    <div class="sec-main">\n      %s\n%s    </div>\n    %s'
                % (img_tag(*side, ''), h2(title, 'tx-title', 0), lead, deco(shapes)))
        out.append(section('s-sec' + (' rt' if right else '') + ('' if paras else ' solo'), title, body, dark))
        continue

    # contenido: párrafos con barra naranja, en recuadro o sobre el fondo; persona recortada opcional
    dark = is_dark(px(i, 480, 20))
    bx = [box(sh) for sh in shapes if sh.name == 'Composición' and box(sh)[2] > 800 and box(sh)[3] > 300]
    per = [(sh, b) for sh, b in pics if b[3] > 250]
    blocks = []
    d = 2
    for t in texts:
        ps_ = []
        for p in shape_paras(t):
            ps_.append('          ' + para_tag(p, d)); d += 1
        blocks.append('        <div class="bar">\n%s\n        </div>' % '\n'.join(ps_))
    fig = ''
    cls = 's-plain'
    if per:
        sh, b = per[0]
        pr = b[0] + b[2] / 2 > 480
        fig = '    <figure class="pl-person a f">%s</figure>\n' % img_tag(*blob_cut(sh, 'persona-%03d.webp' % i), '')
        cls += ' person' + (' p-rt' if pr else ' p-lf')
    idx = ('\n      <div class="pl-actions">%s</div>' % (IDX_BTN % 'Ir al índice')) if has_idx else ''
    boxbg = (' style="--bx:%s"' % hexc(px(i, bx[0][0] + 6, bx[0][1] + 6))) if bx else ''
    body = ('%s    <div class="pl-main">\n      %s\n      <div class="pl-box%s"%s>\n%s\n      </div>%s\n    </div>\n    %s'
            % (fig, h2(TIT[i], 'tx-title', 0), '' if bx else ' nobox', boxbg, '\n'.join(blocks), idx, deco(shapes)))
    out.append(section(cls, TIT[i], body, dark))

html_out = ''.join(out)
assert '\x00' not in html_out, 'enlace sin procesar'
falt = [a for a, b in FIX if a not in used] + [k for k in SUBH_FIX if 'subh:' + k not in used]
if falt:
    sys.exit('Correcciones no aplicadas: %r' % falt)
open(os.path.join(F, 'diapositivas.html'), 'w', encoding='utf-8').write(html_out)
with open(os.path.join(F, 'titulos.tsv'), 'w', encoding='utf-8') as f:
    for m in re.finditer(r'id="d(\d+)" data-audio="([^"]+)".*?<h2[^>]*>(.*?)</h2>', html_out, re.S):
        f.write('%s\t%s\t%s\n' % (m.group(1), m.group(2), plain(m.group(3))))
print('diapositivas:', n_out, '· audios distintos:', len(audio_of), '· párrafos separados:', split_log)
