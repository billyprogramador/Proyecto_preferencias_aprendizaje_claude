"""Genera las diapositivas del multimedia «El Subsistema de Riesgos Laborales»
(Derecho de la Seguridad Social, tema 5; «Unidad 3» en el Word) a partir del texto aprobado
(Unidad_3_Riesgos_Laborales.docx → texto.json).
Uso: python gen.py   (luego python build.py)
Salidas: diapositivas.html, ventanas.html, titulos.tsv"""
import html, json, os, re

F = os.path.dirname(os.path.abspath(__file__))
B = json.load(open(F + '/texto.json', encoding='utf-8'))['blocks']

# ---------------------------------------------------------------------------
# Correcciones ortográficas (se aplican sin preguntar; ver CORRECCIONES.md)
# (índice del párrafo, texto original, texto corregido)
ORTO = [
    (283, 'Lecturas Complementarias.', 'Lecturas complementarias'),
    (285, '(N.º 122).<a', '(N.º 122). <a'),
]
txt = {i: b['html'] for i, b in enumerate(B)}
plain = {i: b['plain'].strip() for i, b in enumerate(B)}
for i, a, n in ORTO:
    assert a in txt[i] or a in plain[i], (i, a)
    txt[i] = txt[i].replace(a, n)
    plain[i] = plain[i].replace(a, n)
for i in txt:
    t = re.sub(r'\s+', ' ', txt[i]).strip()
    t = re.sub(r'(?:&amp;|[?&])utm_source=chatgpt\.com', '', t)
    txt[i] = t


def P(i, cls='a', d=None):
    st = f' style="--d:{d}"' if d is not None else ''
    return f'<p class="{cls}"{st}>{txt[i]}</p>' if cls else f'<p>{txt[i]}</p>'


def titulo_pregunta(i, n):
    t = re.sub(r'^\s*\d+\.\s*', '', plain[i])
    return f'{n}. {html.escape(t, quote=False)}'


# ---------------------------------------------------------------------------
slides, ventanas, titulos = [], [], []
tema = ['dk']


def alt():
    tema[0] = 'lt' if tema[0] == 'dk' else 'dk'
    return tema[0]


def head(n, cls, hidden=True):
    return (f'<section class="slide {cls}" id="d{n}" data-audio="audio/titulo-{n:02d}.mp3" '
            f'aria-roledescription="diapositiva" aria-labelledby="t{n}"{" hidden" if hidden else ""}>')


def h2(n, t, cls='tx-title'):
    titulos.append((n, re.sub(r'<[^>]+>', '', t)))
    return f'<h2 id="t{n}" class="slide-title {cls} a l" style="--d:0" tabindex="-1">{t}</h2>'


def contenido(items, pref, nivel=3):
    """items: índices de párrafo, ('h4', texto), ('sub', i) (párrafo como subtítulo),
    ('acc', [(rótulo, items), …]) acordeón, ('split', i, n) (rótulo pegado al párrafo)."""
    out = []
    for k, it in enumerate(items):
        if isinstance(it, int):
            out.append(P(it, cls=None))
        elif it[0] == 'h4':
            out.append(f'<h4>{it[1]}</h4>')
        elif it[0] == 'sub':
            out.append(f'<h4>{txt[it[1]]}</h4>')
        elif it[0] == 'split':        # «Rótulo Texto…»: el rótulo pasa a subtítulo
            i, rot = it[1], it[2]
            assert txt[i].startswith(rot + ' '), i
            out.append(f'<h4>{rot}</h4><p>{txt[i][len(rot) + 1:]}</p>')
        elif it[0] == 'acc':
            acc = []
            for j, (rot, sub) in enumerate(it[1]):
                aid = f'{pref}-a{k}{j}'
                acc.append(f'<div class="acc-item"><h4><button type="button" class="acc-btn" aria-expanded="false" '
                           f'aria-controls="{aid}" id="{aid}b">{rot}</button></h4><div class="acc-panel" id="{aid}" '
                           f'role="region" aria-labelledby="{aid}b" hidden>{contenido(sub, aid)}</div></div>')
            out.append('<div class="acc">' + ''.join(acc) + '</div>')
        elif it[0] == 'bib':
            lis = []
            for i in it[1]:
                t = txt[i]
                ref = re.sub(r'<[^>]+>', '', t)
                ref = re.sub(r'\s*Enlace(?: oficial a las providencias)?\.?\s*$', '', ref).strip()
                t = re.sub(r'<a href="([^"]+)">(.*?)</a>',
                           lambda m: f'<a href="{m.group(1)}" target="_blank" rel="noopener" '
                                     f'aria-label="Enlace a {html.escape(ref[:140], quote=True)} (se abre en otra pestaña)">{m.group(2)}</a>', t)
                lis.append(f'<li>{t}</li>')
            out.append('<ul class="bib-list">' + ''.join(lis) + '</ul>')
    return ''.join(out)


def cover(n, unidad, titulo, img):
    slides.append(f'''{head(n, 's-cover dk', hidden=False)}
    <div class="cover-text">
      <span class="cover-rule a l" aria-hidden="true"></span>
      <p class="cover-unit a l" style="--d:1">{unidad}</p>
      {h2(n, titulo, 'cover-title').replace('style="--d:0"', 'style="--d:2"')}
    </div>
    <figure class="cover-photo a f"><img src="img/{img}.webp" width="480" height="597" alt=""></figure>
  </section>''')


def part(n, titulo, img):
    slides.append(f'''{head(n, 's-part dk')}
    <span class="part-bar" aria-hidden="true"></span>
    <div class="part-main">
      {h2(n, titulo, 'part-title')}
      <button type="button" class="idx-btn a" style="--d:4" data-open-menu aria-haspopup="dialog">Índice interactivo<span class="sr-only"> (abre el menú con todas las diapositivas)</span></button>
    </div>
    <figure class="part-card a z" style="--d:2"><img src="img/{img}.webp" width="450" height="597" alt=""></figure>
  </section>''')


def boton_ventana(n, k, rotulo, titulo_v, cuerpo, d=4):
    pid = f'pop-d{n}-{k}'
    ventanas.append(f'''<div class="pop-backdrop" id="{pid}" hidden>
  <span class="trap trap-start" tabindex="0"></span>
  <div class="pop" role="dialog" aria-modal="true" aria-labelledby="{pid}-t">
    <div class="pop-head"><h2 id="{pid}-t">{titulo_v}</h2><button type="button" class="pop-close" aria-label="Cerrar «{titulo_v}»"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="pop-body" tabindex="0" aria-label="Contenido de «{titulo_v}»">
      {cuerpo}
    </div>
  </div>
  <span class="trap trap-end" tabindex="0"></span>
</div>''')
    return (f'<button type="button" id="btn-d{n}-{k}" class="pop-btn a" style="--d:{d}" data-pop="{pid}" '
            f'aria-haspopup="dialog">{rotulo}<img class="cue" src="img/cursor.svg" width="96" height="96" alt=""></button>')


def sec(n, titulo, parrafos, img, lado='lf', botones=()):
    th = alt()
    cls = f's-sec{" rt" if lado == "rt" else ""} {th}'
    ib = '#0E558A' if th == 'dk' else '#FFFFFF'
    ps = ''.join(P(i, d=3 + k) for k, i in enumerate(parrafos))
    bts = ''
    if botones:
        bts = '<div class="pl-actions">' + ''.join(
            boton_ventana(n, k + 1, r, tv, contenido(c, f'pop-d{n}-{k + 1}'), d=5) for k, (r, tv, c) in enumerate(botones)) + '</div>'
    slides.append(f'''{head(n, cls)}
    <figure class="sec-side side-bg a f"><img src="img/{img}.webp" width="336" height="594" alt=""></figure>
    <div class="sec-main">
      {h2(n, titulo)}
      <div class="lead a" style="--d:2;--ib:{ib}">{ps}</div>
      {bts}
    </div>
    <span class="deco-bar{" lf" if lado == "rt" else ""}" aria-hidden="true"></span>
  </section>''')


def plain_(n, titulo, parrafos):
    th = alt()
    box = '<div class="pl-box nobox">' if th == 'dk' else '<div class="pl-box" style="--bx:#FFFFFF">'
    bars = ''.join(f'<div class="bar">{P(i, d=2 + k)}</div>' for k, i in enumerate(parrafos))
    slides.append(f'''{head(n, f"s-plain {th}")}
    <div class="pl-main">
      {h2(n, titulo)}
      {box}{bars}</div>
    </div>
    <span class="deco-bar" aria-hidden="true"></span>
  </section>''')


def casos(n, titulo, intro, items, hint):
    th = alt()
    box = '<div class="pl-box nobox">' if th == 'dk' else '<div class="pl-box" style="--bx:#FFFFFF">'
    bars = ''.join(f'<div class="bar">{P(i, d=2 + k)}</div>' for k, i in enumerate(intro))
    bts = ''.join(boton_ventana(n, k + 1, txt[b], txt[b], P(c, cls=None), d=4 + k) for k, (b, c) in enumerate(items))
    slides.append(f'''{head(n, f"s-plain s-casos {th}")}
    <div class="pl-main">
      {h2(n, titulo)}
      {box + bars + "</div>" if intro else ""}
      <div class="pop-grid">{bts}</div>
      <p class="hint a f" style="--d:9">{hint}</p>
    </div>
    <span class="deco-bar" aria-hidden="true"></span>
  </section>''')


def tabs(n, titulo, pestanas, img):
    tl, tp = [], []
    for k, (rot, items) in enumerate(pestanas, 1):
        sel = k == 1
        tl.append(f'<button class="tab" role="tab" type="button" id="d{n}-t{k}" aria-controls="d{n}-p{k}" '
                  f'aria-selected="{"true" if sel else "false"}"{"" if sel else " tabindex=\"-1\""}>{rot}</button>')
        tp.append(f'<div class="tabpanel" role="tabpanel" id="d{n}-p{k}" aria-labelledby="d{n}-t{k}" tabindex="0"'
                  f'{"" if sel else " hidden"}><h3>{rot}</h3>{contenido(items, f"d{n}-p{k}")}</div>')
    slides.append(f'''{head(n, "s-tabs")}
    <div class="bgphoto"><img src="img/{img}.webp" width="336" height="594" alt=""></div>
    <div class="top">
      {h2(n, titulo, '')}
    </div>
    <div class="tabwrap">
      <img class="cursor" src="img/cursor.svg" width="96" height="96" alt="">
      <div class="tablist a" style="--d:2" role="tablist" aria-labelledby="t{n}">{"".join(tl)}</div>
      <div class="tabpanels a" style="--d:3">{"".join(tp)}</div>
    </div>
    <p class="hint a f" style="--d:6">Haz clic en las pestañas para conocer su contenido</p>
  </section>''')


Q = {}   # número de pregunta → índice del título en el Word
q = 0
for i, b in enumerate(B):
    if b['style'] == 'Heading 3' and i < 245:
        q += 1
        Q[q] = i
assert q == 24, q
T = lambda k: titulo_pregunta(Q[k], k)
acc = lambda *xs: ('acc', list(xs))

n = 0
def nx():
    global n
    n += 1
    return n

SI, AF, AC, EN, PR = 'sistema', 'afiliacion', 'accidente', 'enfermedad', 'prestaciones'
cover(nx(), 'Unidad 3. Subsistema de Riesgos Laborales', 'El Subsistema de Riesgos Laborales', 'portada')
tabs(nx(), T(1), [('Concepto', [2, 3]), ('Fundamento constitucional', [4]), ('Regulación', [5]),
                  ('Funcionamiento institucional', [6])], SI)
tabs(nx(), T(2), [('Finalidad', [8, 9]), ('Promoción y prevención', [10]), ('Atención de las contingencias', [11]),
                  ('Prestaciones económicas', [12]), ('Prevención y control', [13]), ('Más allá de la indemnización', [14])], SI)
tabs(nx(), T(3) + ' (1 de 2)', [('Modelo de aseguramiento', [16, 17]), ('El Estado', [18, 19]),
                                ('Ministerios', [acc(('Ministerio del Trabajo', [20]), ('Ministerio de Salud y Protección Social', [21]))]),
                                ('Superintendencia Financiera', [22]), ('Consejo Nacional de Riesgos Laborales', [23])], SI)
tabs(nx(), T(3) + ' (2 de 2)', [('Fondo de Riesgos Laborales', [24, 25]), ('Administradoras de Riesgos Laborales', [26]),
                                ('Empleadores', [27, 28, 29]), ('Trabajadores', [30]), ('Atención médica', [31])], SI)
tabs(nx(), T(4), [('Obligatoria o voluntaria', [33]), ('Afiliados obligatorios', [34, 35, 36]), ('Estudiantes', [37]),
                  ('Afiliación voluntaria', [38, 39])], AF)
tabs(nx(), T(5), [('Inscripción ante la ARL', [41]), ('Trabajadores dependientes', [42]),
                  ('Contratistas', [43, 44]), ('Independientes voluntarios', [45])], AF)
tabs(nx(), T(6), [('Quién cotiza', [47]), ('Trabajadores dependientes', [48]), ('Contratistas', [49]),
                  ('Pago mes vencido', [50, 51])], AF)
plain_(nx(), T(7), [53, 54, 55])
tabs(nx(), T(8), [('Obligaciones compartidas', [57]),
                  ('Empleador', [acc(('Afiliación', [58]), ('Prevención y SG-SST', [59]),
                                     ('Acoso, violencia y discriminación', [60, 61]), ('Ante un accidente o enfermedad', [62]))]),
                  ('Trabajador', [63, 64]), ('Administradora de Riesgos Laborales', [65, 66, 67])], AF)
tabs(nx(), T(9), [('Clasificación', [69]), ('Cinco clases de riesgo', [70]), ('Consecuencia en la cotización', [71]),
                  ('Variación de la tarifa', [72, 73])], AF)
tabs(nx(), T(10), [('Obligaciones esenciales', [75]), ('Falta de afiliación', [76]), ('Afiliación tardía', [77]),
                   ('Mora en el pago', [acc(('Qué es la mora', [78]), ('Sentencia C-250 de 2004', [79]),
                                            ('Consecuencias para el empleador', [80]))]),
                   ('Sanciones administrativas', [81])], AF)
tabs(nx(), T(11), [('Definición', [83]), ('Suceso repentino', [84]), ('Daño a la salud', [85]),
                   ('Relación con el trabajo', [acc(('El tercer elemento', [86]), ('Sentencia SL3385-2022', [87]),
                                                    ('No se presume', [88]))]),
                   ('Supuestos especiales', [89])], AC)
sec(nx(), T(12), [91], AC, lado='rt',
    botones=[('El caso del terremoto', 'El caso del terremoto', [92, 93]), ('Los límites', 'Los límites', [94])])
sec(nx(), T(13), [96], AC,
    botones=[('Sentencia SL13074-2014', 'Sentencia SL13074-2014', [97]),
             ('Consecuencias posteriores', 'Consecuencias posteriores', [98]),
             ('Ejemplo', 'Ejemplo', [99]), ('Los límites', 'Los límites', [100])])
tabs(nx(), T(14), [('Concepto', [102, 103]),
                   ('Los cuatro criterios', [acc(('Diagnóstico', [104]), ('Exposición al riesgo', [105]),
                                                 ('Relación causal', [106]), ('Tabla de Enfermedades Laborales', [107]))]),
                   ('Después de la exposición', [108, 109]), ('Origen y pérdida de capacidad', [110])], EN)
tabs(nx(), T(15) + ' (1 de 2)', [('Qué es', [112]), ('Quién es competente', [113, 114]), ('Aspectos técnicos', [115]),
                                 ('El procedimiento', [acc(('Inicio', [116]), ('Información en los accidentes', [117]),
                                                           ('Información en las enfermedades', [118]),
                                                           ('Participación del empleador', [119, 120]))])], EN)
tabs(nx(), T(15) + ' (2 de 2)', [('Pronunciamiento', [121]), ('Comunicación e inconformidad', [122, 123]),
                                 ('Remisión a la junta', [acc(('Requisitos del expediente', [124]),
                                                              ('Expedientes incompletos', [125]),
                                                              ('Junta Regional de Calificación', [126]))]),
                                 ('Origen y pérdida de capacidad', [127]), ('Continuidad de la protección', [128])], EN)
tabs(nx(), T(16) + ' (1 de 2)', [('Dos obligaciones', [130]), ('Reporte', [131, 132]),
                                 ('No es calificación definitiva', [133]), ('Accidentes graves y mortales', [134]),
                                 ('Investigación', [135, 136, 137]), ('Equipo investigador', [138]),
                                 ('Investigación de graves y mortales', [139])], EN)
tabs(nx(), T(16) + ' (2 de 2)', [('Enfermedades laborales', [140, 141]), ('Accidentes mayores', [142, 143]),
                                 ('Investigación y calificación', [144]),
                                 ('Incumplimiento', [acc(('Consecuencias', [145]), ('Omisión del reporte', [146]),
                                                         ('Fallas en la investigación', [147]),
                                                         ('Consecuencias probatorias', [148]))]),
                                 ('Responsabilidades distintas', [149])], EN)
tabs(nx(), T(17), [('Prestaciones', [151]), ('Asistenciales', [152]), ('Requisito general', [153])], PR)
tabs(nx(), T(18), [('La ARL responsable', [155]), ('Enfermedades laborales', [156]),
                   ('Pago y prestación del servicio', [157]), ('Terminación del contrato', [158]),
                   ('Controversia sobre el origen', [acc(('La controversia', [159]), ('Incapacidad temporal', [160]),
                                                         ('Valor durante la controversia', [161]))]),
                   ('Reembolsos', [162])], PR)
tabs(nx(), T(19) + ' (1 de 2)', [('Qué comprende', [164]), ('Atención médica y quirúrgica', [165]),
                                 ('Prótesis, órtesis y rehabilitación', [166]),
                                 ('Sin el límite del PBS', [acc(('Característica', [167]), ('Alcance', [168]),
                                                                ('Lo que no cubre', [169]))])], PR)
tabs(nx(), T(19) + ' (2 de 2)', [('Sin plazo máximo', [170, 171]),
                                 ('Ejemplos', [acc(('Recaída después del alta', [172]),
                                                   ('Nuevas tecnologías', [173, 174, 175]))]),
                                 ('Después de la calificación', [176]), ('Terminación del contrato', [177]),
                                 ('Prestación de los servicios', [178])], PR)
tabs(nx(), T(20), [('Concepto', [180, 181]), ('Certificado médico', [182]), ('Duración', [183, 184]),
                   ('Cuantía', [185, 186]), ('Quién paga', [187])], PR)
tabs(nx(), T(21), [('Concepto', [189, 190]), ('Determinación', [191, 192]), ('Indemnización', [193, 194, 195]),
                   ('Puede seguir trabajando', [196, 197]), ('Agravación de las secuelas', [198]),
                   ('Indemnización plena de perjuicios', [199])], PR)
tabs(nx(), T(22) + ' (1 de 2)', [('Concepto', [201, 202]),
                                 ('Requisitos', [acc(('Origen laboral', [203]), ('Calificación técnica', [204]),
                                                     ('Fecha de estructuración', [205]))]),
                                 ('Sin semanas mínimas', [206]), ('Quién paga', [207])], PR)
tabs(nx(), T(22) + ' (2 de 2)', [('Cuantía', [208, 209, 210]), ('Incompatibilidades', [211, 212]), ('Revisión', [213]),
                                 ('Prestaciones asistenciales', [214]), ('Indemnización previa', [215])], PR)
tabs(nx(), T(23), [('Concepto', [217]), ('Cuándo procede', [218]), ('Relación causal', [219, 220]),
                   ('Sin semanas mínimas', [221]), ('Beneficiarios', [222, 223]), ('Cuantía', [224, 225]),
                   ('Auxilio funerario', [226])], PR)
tabs(nx(), T(24) + ' (1 de 2)', [('Sí es posible', [228]), ('Contingencias distintas', [229]), ('Financiación', [230]),
                                 ('Fundamento normativo', [231, 232]),
                                 ('Invalidez laboral y vejez', [acc(('Compatibilidad', [233]), ('Ejemplo', [234]),
                                                                    ('Sentencia SL3869-2021', [235]))])], PR)
tabs(nx(), T(24) + ' (2 de 2)', [('Invalidez común y laboral', [acc(('Compatibilidad', [236]), ('Ejemplo', [237]),
                                                                    ('Jurisprudencia', [238]))]),
                                 ('Sobrevivientes', [239, 240, 241]), ('Momento del reconocimiento', [242]),
                                 ('Entidades distintas', [243]), ('En la práctica', [244])], PR)
tabs(nx(), 'Referencias', [('Leyes y Constitución', [('bib', list(range(248, 253)))]),
                           ('Decretos', [('bib', list(range(254, 263)))]),
                           ('Resoluciones', [('bib', list(range(264, 268)))]),
                           ('Corte Suprema de Justicia', [('bib', list(range(270, 277)))]),
                           ('Corte Constitucional', [('bib', list(range(278, 283)))]),
                           ('Lecturas complementarias', [('bib', [284, 285])])], SI)

# Todos los párrafos del Word deben quedar en alguna diapositiva o ventana
todo = '\n'.join(slides + ventanas)
plano = re.sub(r'\s+', '', html.unescape(re.sub(r'<[^>]+>', '', todo)))
faltan = []
for i in range(1, len(B)):
    if i in Q.values() or i in (245, 246, 247, 253, 263, 268, 269, 277, 283):
        continue
    t = re.sub(r'\s+', '', html.unescape(re.sub(r'<[^>]+>', '', txt[i])))
    if t not in plano:
        faltan.append(i)
assert not faltan, faltan
usados = re.findall(r'<(?:p|h4)[^>]*>', todo)

open(F + '/diapositivas.html', 'w', encoding='utf-8').write('\n  '.join(slides) + '\n')
open(F + '/ventanas.html', 'w', encoding='utf-8').write('\n'.join(ventanas) + '\n')
with open(F + '/titulos.tsv', 'w', encoding='utf-8') as f:
    for k, t in titulos:
        f.write(f'{k}\t{t}\n')
print('diapositivas:', len(slides), 'ventanas:', len(ventanas),
      'pestañas:', todo.count('role="tab"'), 'botones con ventana:', todo.count('data-pop='))
