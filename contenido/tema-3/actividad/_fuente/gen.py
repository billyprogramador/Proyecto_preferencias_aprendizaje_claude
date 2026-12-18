"""Genera las diapositivas del multimedia «Funcionamiento y prestaciones del Subsistema de Pensiones»
(Derecho de la Seguridad Social, tema 3; «Unidad 2» en el Word) a partir del texto aprobado
(Unidad_2_El_Subsistema_de_Pensiones.docx → texto.json).
Uso: python gen.py   (luego python build.py)
Salidas: diapositivas.html, ventanas.html, titulos.tsv"""
import html, json, os, re

F = os.path.dirname(os.path.abspath(__file__))
B = json.load(open(F + '/texto.json', encoding='utf-8'))['blocks']

# ---------------------------------------------------------------------------
# Correcciones ortográficas (se aplican sin preguntar; ver CORRECCIONES.md)
# (índice del párrafo, texto original, texto corregido)
ORTO = [
    (7, 'derivados de la misma causa', 'derivadas de la misma causa'),
    (7, 'proteger sólo un ingreso', 'proteger solo un ingreso'),
    (20, 'la  Prosperidad', 'la Prosperidad'),
    (21, 'jurídicamente dispersos', 'jurídicamente dispersos.'),
    (25, '110%', '110 %'),
    (67, 'esos factores', 'esos factores.'),
    (88, 'Cobertura.Este', 'Cobertura. Este'),
    (90, 'mediante ley 2381', 'mediante Ley 2381'),
    (94, 'quien es el responsable', 'quién es el responsable'),
    (126, 'Ahorro individual', 'Ahorro Individual'),
    (126, 'aún si se trata', 'aun si se trata'),
    (134, '¿Qué es el IBL (¿Ingreso Base de Liquidación?', '¿Qué es el IBL (Ingreso Base de Liquidación)?'),
    (138, '1250 semanas', '1.250 semanas'),
    (202, '50%', '50 %'),
    (209, '¿Pensión Familiar?', '¿Pensión familiar?'),
    (260, 'de la ley 100 de 1993', 'de la Ley 100 de 1993'),
    (267, '90%', '90 %'),
    (267, '75%', '75 %'),
    (267, 'la ley 71 de 1988', 'la Ley 71 de 1988'),
    (270, 'Compatibilidad y Compartibilidad pensional.', 'Compatibilidad y compartibilidad pensional'),
    (308, 'la Invalidez de origen común', 'la invalidez de origen común'),
    (317, 'Por su parte, Las ARL', 'Por su parte, las ARL'),
    (318, 'Esto último, ocurre', 'Esto último ocurre'),
    (318, 'Ahorro individual Con solidaridad', 'Ahorro Individual con Solidaridad'),
    (328, 'capacidad laboral: expresa', 'capacidad laboral expresa'),
    (328, '100%', '100 %'),
    (386, '50%', '50 %'),
    (400, 'ello Significa', 'ello significa'),
    (482, 'SU-068 de 2022  ', 'SU-068 de 2022. '),
]
txt = {i: b['html'] for i, b in enumerate(B)}
plain = {i: b['plain'].strip() for i, b in enumerate(B)}
for i, a, n in ORTO:
    assert a in txt[i] or a in plain[i], (i, a)
    txt[i] = txt[i].replace(a, n)
    plain[i] = plain[i].replace(a, n)
for i in txt:
    t = re.sub(r'\s+', ' ', txt[i]).strip()
    t = re.sub(r'[?&]utm_source=chatgpt\.com', '', t)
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
    if b['style'] == 'Heading 2' and i < 427:
        q += 1
        Q[q] = i
assert q == 49
T = lambda k: titulo_pregunta(Q[k], k)
HT = 'Haz clic en los botones para conocer cada caso'

n = 0
def nx():
    global n
    n += 1
    return n

cover(nx(), 'Unidad 2. El Subsistema de Pensiones', html.escape(plain[1]), 'portada')
sec(nx(), html.escape(plain[2]), [3], 'metodologia',
    botones=[('Normas, vigencia y transición', 'Normas, vigencia y transición', [4])])
part(nx(), 'Parte I. Funcionamiento del Subsistema de Pensiones', 'parte-1')
casos(nx(), T(1), [7], [(8, 9), (10, 11), (12, 13), (14, 15), (16, 17)], HT)
I1 = 'parte-1'
tabs(nx(), T(2), [('Regímenes y Fondo de Solidaridad', [19]), ('Mecanismos complementarios', [20]),
                  ('Con la reforma (Ley 2381 de 2024)', [21])], I1)
tabs(nx(), T(3), [('La diferencia fundamental', [23]), ('RPM: fondo común', [24]), ('RAIS: cuenta individual', [25]),
                  ('Si el afiliado fallece', [26]), ('Cotizaciones voluntarias', [27]), ('Si no alcanza a pensionarse', [28]),
                  ('Con la reforma', [('acc', [('Pilar Contributivo', [29]), ('Umbral de 2,3 SMLMV', [30]),
                                               ('Pilar de Ahorro Voluntario', [31]), ('Pilar Semicontributivo', [32])])])], I1)
tabs(nx(), T(4), [('Afiliación', [34]), ('Afiliados obligatorios', [35]),
                  ('Subsidio al aporte (PSAP)', [('acc', [('Parcial', [36]), ('Temporal', [37, 38]),
                                                          ('Continuidad del subsidio', [39]), ('PSAP y Colombia Mayor', [40])])]),
                  ('Afiliados voluntarios', [41, 42]), ('Con la reforma', [43, 44])], I1)
tabs(nx(), T(5), [('Libre elección y traslado', [46, 47]), ('Excepciones al límite de diez años', [48, 49]),
                  ('Cambio de administradora', [50]),
                  ('Deber de información', [('acc', [('Elección informada', [51]), ('Estándar según la época', [52]),
                                                     ('Ineficacia del traslado', [53, 54])])]),
                  ('Si la persona ya está pensionada', [('sub', 55), 56, 57, 58])], I1)
tabs(nx(), T(6), [('Concepto y trabajadores dependientes', [60, 61, 62]), ('Salario integral', [63]),
                  ('Trabajo por períodos inferiores a un mes', [64, 65, 66]),
                  ('Servidores públicos e independientes', [67, 68]), ('Límite y varios ingresos', [69])], I1)
casos(nx(), '6. Ejemplos del ingreso base de cotización', [], [(70, 71), (72, 73), (74, 75), (76, 77), (78, 79)],
      'Haz clic en los botones para conocer cada ejemplo')
tabs(nx(), T(7), [('La cotización del 16 %', [81, 82]), ('Aportes al Fondo de Solidaridad', [83, 84]),
                  ('Subsidio al aporte (PSAP)', [('acc', [('Funcionamiento', [85, 86]), ('Proporción subsidiada', [87]),
                                                          ('Porcentajes según el CONPES 4175', [88])])]),
                  ('Actividades de alto riesgo', [89]), ('Con la reforma', [90, 91, 92, 93])], I1)
tabs(nx(), T(8), [('Distribución del aporte', [95, 96, 97]), ('Trabajadores independientes', [98]),
                  ('Mora y omisión de afiliación', [99, 100, 101]), ('Con la reforma', [102, 103])], I1)
tabs(nx(), T(9), [('Cuándo cesa la obligación', [105]), ('Reporte en la PILA', [106, 107, 108]),
                  ('Pensionado que trabaja', [109, 110, 111, 112, 113])], I1)

part(nx(), 'Parte II. Prestaciones del Subsistema de Pensiones', 'parte-2')
I2 = 'parte-2'
tabs(nx(), T(10), [('Requisitos y edad', [116, 117, 118, 119]), ('Semanas de cotización', [120, 121, 122, 123, 124, 125]),
                   ('Tiempos que se pueden sumar', [126, 127, 128, 129]), ('Con la reforma', [130, 131, 132, 133])], I2)
tabs(nx(), T(11), [('Concepto', [135]), ('IBC e IBL', [136]), ('Regla general', [137]), ('Con la reforma', [138])], I2)
tabs(nx(), T(12), [('Tasa de reemplazo', [140, 141]), ('Evolución de la fórmula', [142, 143, 144, 145]),
                   ('Límites de la pensión', [146, 147, 148, 149, 150]), ('Con la reforma', [151, 152, 153, 154])], I2)
sec(nx(), T(13), [156, 157, 158], 'rais', lado='rt')
tabs(nx(), T(14), [('Las modalidades', [160, 161]), ('Renta vitalicia inmediata', [162]),
                   ('Retiro programado', [163, 164, 165, 166, 167]),
                   ('Retiro programado con renta vitalicia diferida', [168, 169])], 'rais')
tabs(nx(), T(15), [('Concepto', [171, 172]), ('En el RPM', [173, 174]), ('En el RAIS', [175, 176, 177, 178, 179, 180]),
                   ('Con la reforma', [181, 182, 183, 184, 185, 186, 187])], I2)
tabs(nx(), T(16), [('En el RPM', [189, 190, 191, 192, 193]), ('En el RAIS', [194, 195, 196, 197])], I2)
tabs(nx(), T(17), [('Concepto', [199, 200]),
                   ('Por discapacidad', [('split', 201, 'La pensión especial anticipada de vejez por discapacidad'), 202]),
                   ('Madres o padres de hijos con discapacidad', [203, 204, 205, 206, 207]),
                   ('Con la reforma', [208])], I2)
tabs(nx(), T(18) + ' (1 de 2)', [('Concepto', [210, 211, 212, 213]), ('Requisitos generales', [214, 215, 216, 217, 218]),
                                 ('En el RPM', [219, 220, 221, 222, 223, 224, 225, 226])], 'familiar')
tabs(nx(), T(18) + ' (2 de 2)', [('En el RAIS', [227, 228, 229, 230, 231]),
                                 ('Traslado entre regímenes', [232, 233, 234, 235, 236]),
                                 ('Fallecimiento, separación y reforma', [237, 238, 239, 240, 241])], 'familiar')
tabs(nx(), T(19), [('Concepto y fundamento', [243, 244, 245, 246]), ('Cómo se ahorra', [247, 248, 249]),
                   ('Diferencias con la pensión', [250, 251, 252, 253, 254]), ('BEPS para completar la pensión', [255]),
                   ('Indemnización y devolución de saldos', [256, 257, 258, 259])], I2)
tabs(nx(), T(20), [('Finalidad', [261, 262, 263]), ('Beneficiarios', [264, 265]),
                   ('Condiciones que se conservaban', [266, 267]), ('Traslado y fin de la transición', [268, 269])], I2)
tabs(nx(), T(21), [('Pensión convencional', [271, 272, 273, 274, 275]),
                   ('Compatibilidad y compartibilidad', [276, 277, 278, 279]),
                   ('Acuerdo 029 de 1985', [280, 281, 282]), ('Límites constitucionales', [283, 284, 285, 286])], I2)
sec(nx(), T(22), [288, 289, 290, 291], 'reforma', lado='rt')
tabs(nx(), T(23), [('Los cuatro pilares', [293, 294]), ('Pilar Solidario', [295, 296, 297, 298, 299]),
                   ('Pilar Semicontributivo', [300, 301, 302, 303, 304, 305, 306, 307])], 'reforma')
IV = 'invalidez'
sec(nx(), T(24), [309], IV)
plain_(nx(), T(25), [311])
plain_(nx(), T(26), [313])
tabs(nx(), T(27), [('Quién califica', [315, 316, 317, 318, 319]), ('Oportunidad de la calificación', [320]),
                   ('Juntas de calificación', [321, 322, 323]), ('Acción de tutela', [324])], IV)
tabs(nx(), T(28), [('Los cuatro elementos', [326]), ('Diagnósticos', [327]), ('Pérdida de capacidad laboral', [328]),
                   ('Fecha de estructuración', [329]), ('Origen', [330]), ('¿Pueden controvertirse?', [331])], IV)
plain_(nx(), T(29), [333, 334, 335])
plain_(nx(), T(30), [337, 338, 339])
tabs(nx(), T(31), [('La revisión', [341, 342]), ('Si no se presenta a la revisión', [343]),
                   ('Revisión y recalificación', [344])], IV)
plain_(nx(), T(32), [346, 347])
plain_(nx(), T(33), [349, 350])
tabs(nx(), T(34), [('Capacidad laboral residual', [352]), ('Contabilización de semanas', [353, 354]),
                   ('Capacidad real, no simulada', [355]), ('Con la reforma', [356])], IV)
tabs(nx(), T(35), [('Sin régimen de transición', [358]), ('El principio', [359]), ('Sala Laboral', [360]),
                   ('Corte Constitucional', [361]), ('Ejemplo', [362])], IV)
SV = 'sobrevivientes'
sec(nx(), T(36), [364, 365], SV, lado='rt')
plain_(nx(), T(37), [367, 368])
plain_(nx(), T(38), [370])
tabs(nx(), T(39), [('Regla general', [372]), ('Regla especial', [373]), ('Con la reforma', [374])], SV)
tabs(nx(), T(40), [('Sin régimen de transición', [376]), ('Normas sucesivas', [377]), ('Sala Laboral', [378]),
                   ('Corte Constitucional', [379])], SV)
tabs(nx(), T(41), [('Los tres renglones', [381]), ('¿Pueden concurrir?', [382]), ('Acrecimiento', [383]),
                   ('Se causa una sola vez', [384])], SV)
tabs(nx(), T(42), [('Cónyuge, compañero e hijos', [386]), ('Hijos', [387, 388]), ('Convivencia', [389]),
                   ('Vitalicia o temporal', [390]), ('Separación o divorcio', [391])], SV)
tabs(nx(), T(43), [('Dos situaciones', [393]), ('Convivencia simultánea', [394, 395]),
                   ('Convivencia no simultánea', [396, 397])], SV)
tabs(nx(), T(44), [('Derecho subsidiario', [399]), ('Dependencia económica', [400, 401]), ('Convivencia', [402]),
                   ('Valoración de las pruebas', [403])], SV)
tabs(nx(), T(45), [('Quiénes lo integran', [405]), ('Requisitos', [406]), ('Hermanos menores de edad', [407])], SV)
plain_(nx(), T(46), [409, 410])
tabs(nx(), T(47), [('Qué es', [412]), ('Quién puede reclamarlo', [413]), ('Cuánto se reconoce', [414]),
                   ('Independiente de la pensión', [415])], SV)
tabs(nx(), T(48), [('Derecho de petición', [417, 418, 419]), ('Vejez e invalidez', [420]), ('Sobrevivientes', [421]),
                   ('Si se incumplen los plazos', [422])], I2)
plain_(nx(), T(49), [424, 425])
tabs(nx(), 'Referencias', [('Normativas', [('bib', list(range(428, 449)))]),
                           ('Corte Suprema de Justicia', [('bib', list(range(451, 466)))]),
                           ('Corte Constitucional', [('bib', list(range(467, 497)))])], 'metodologia')

# Todos los párrafos del Word deben quedar en alguna diapositiva o ventana
todo = '\n'.join(slides + ventanas)
plano = re.sub(r'\s+', '', html.unescape(re.sub(r'<[^>]+>', '', todo)))
faltan = []
for i in range(2, len(B)):
    if B[i]['style'] in ('Heading 1',) and i in (5, 114, 426):
        continue
    if i in (449, 450, 466):          # rótulos de las referencias (ahora son pestañas)
        continue
    t = re.sub(r'\s+', '', html.unescape(re.sub(r'<[^>]+>', '', txt[i])))
    t = re.sub(r'^\d+\.', '', t)
    t = re.sub(r'Enlace(oficialalasprovidencias)?\.?$', '', t)
    if t not in plano:
        faltan.append(i)
assert not faltan, faltan

open(F + '/diapositivas.html', 'w', encoding='utf-8').write('\n  '.join(slides) + '\n')
open(F + '/ventanas.html', 'w', encoding='utf-8').write('\n'.join(ventanas) + '\n')
with open(F + '/titulos.tsv', 'w', encoding='utf-8') as f:
    for k, t in titulos:
        f.write(f'{k}\t{t}\n')
print('diapositivas:', len(slides), 'ventanas:', len(ventanas),
      'pestañas:', todo.count('role="tab"'), 'botones con ventana:', todo.count('data-pop='))
