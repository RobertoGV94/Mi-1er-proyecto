from comunes import *

def _aleta(raiz, punta, rad=12, onda=.008, jag=.16):
    """Membrana con radios entre una base y un borde."""
    def f(u, v):
        A_, B_ = bez(raiz, 60), bez(punta, 60); g = np.linspace(0, 1, 60); a = np.stack([np.interp(u, g, A_[:, i]) for i in range(3)], 1); b = np.stack([np.interp(u, g, B_[:, i]) for i in range(3)], 1); r = np.abs(sin(u * rad * pi)); s = np.cross(A(*raiz[-1]) - A(*raiz[0]), A(*punta[0]) - A(*raiz[0])); s /= np.linalg.norm(s) + 1e-9; return a + (b - a) * (v * (1 - jag * r))[:, None] + s * ((r - .5) * onda * (.3 + v) + .02 * v * sin(u * 7 + v * 3) * onda * 50 * .1)[:, None]
    return f
def aleta_pinta(c0, c1, rad=12, borde=None, luz=0, tra=.8):
    def f(z): r = np.abs(sin(z.t * rad * pi)); n = fbm(z.V, 24, 3); C = mez(col(c0), col(c1), st(.05, .95, z.a)) * (.6 + .5 * r + .25 * (n - .5))[:, None]; C = C if borde is None else mez(C, col(borde), st(.72, .95, z.a) * .9); return dict(h=.0016 * r, col=C, rug=.35, tra=tra, luz=luz * z.a)
    return f
def _pez(id, len_, deep, y, celda, ancho=.54, **o):
    c = Cuerpo(id, 'pez', k=.045, celda=celda, tinte=.012, **o); Z = lambda v: v * len_
    c.hueso('body', (0, y, Z(.05))); c.hueso('head', (0, y, Z(.2)), 'body'); c.hueso('jaw', (0, y - .03, Z(.3)), 'head'); T = [(0, y, 0), (0, y, Z(-.2)), (0, y + .005, Z(-.36)), (0, y + .01, Z(-.52))]; cadena(c, 'tail', 'body', T, [.165 * deep, .125 * deep, .075 * deep, .04 * deep], e=(ancho, 1.06, 1)); c.hueso('tail4', (0, y + .01, Z(-.51)), 'tail3'); c.pareja('fin', (.075 * deep, y - .06 * deep, Z(.13)), 'body'); c.pareja('pel', (.03, y - .14 * deep, Z(-.06)), 'body'); return c, Z
def escamas(z, f, Zc):
    """Escamas en hileras que se enciman hacia la cola."""
    X = z.z * f; Y = (z.y + 0) * f; bd = np.full(z.n, 9.); idc = np.zeros(z.n); hecho = np.zeros(z.n, bool)
    for j in range(3): r = np.floor(X) + j; o = .5 * (r % 2); cy = np.floor(Y - o) + o + .5; dx, dy = r - X, (Y - cy) * 1.55; d = np.hypot(dx, dy); m = (~hecho) & (dx >= 0) & (d < 1.4); bd = np.where(m, d / 1.4, bd); idc = np.where(m, _h_(r, cy), idc); hecho |= m
    return np.where(hecho, bd, .9), idc
def _h_(a, b): q = np.sin(a * 12.9 + b * 78.2) * 43758.5; return q - np.floor(q)

@especie
def nevisco():
    """Pez de bruma: cuerpo de disco, velas largas como cortinas de escarcha y dos copos en las mejillas."""
    c, Z = _pez('nevisco', .72, 1.12, .42, .0027, barniz=.8); y = .42; d = 1.12
    c.p('head', (0, y - .004, Z(.43)), (0, y + .02, Z(.24)), .07, .155, e=(.66, .94, 1), k=.04); c.p('jaw', (0, y - .05, Z(.44)), (0, y - .08, Z(.25)), .04, .1, e=(.85, .8, 1), k=.006); c.p('head', (.04, y, Z(.25)), (.04, y - .01, Z(.15)), .13, .14, e=(.5, 1, .62), k=.01, m=True, z='opérculo'); c.p('body', (0, y + .015, Z(.22)), (0, y, 0), .165, .185, e=(.52, 1.1, 1), k=.05); c.p('body', (0, y - .08, Z(.2)), (0, y - .08, Z(-.08)), .115, .11, e=(.6, 1, 1)); c.p('head', (0, y - .035, Z(.5)), (0, y - .033, Z(.44)), .045, .04, e=(1, .12, 1), menos=True, k=.006)
    M = lambda b, r, p, n=(110, 60), low=(12, 5), rad=12, m=False, **k: c.hoja(b, _aleta(r, p, rad, **k), z='aleta', n=n, low=low, m=m)
    M('body', [(0, y + .15, Z(.17)), (0, y + .19, Z(.02)), (0, y + .15, Z(-.15))], [(0, y + .33, Z(.12)), (0, y + .52, Z(-.18)), (0, y + .36, Z(-.62)), (0, y + .2, Z(-.62))], rad=13); M('tail3', [(0, y + .035, Z(-.49)), (0, y + .01, Z(-.53)), (0, y - .02, Z(-.49))], [(0, y + .36, Z(-1.12)), (.02, y + .14, Z(-1.0)), (-.01, y - .05, Z(-1.02)), (0, y - .3, Z(-1.1))], rad=17, onda=.012)
    M('tail1', [(0, y - .13, Z(-.12)), (0, y - .08, Z(-.38))], [(0, y - .4, Z(-.42)), (0, y - .24, Z(-.7))], rad=9); q = A(.075 * d, y - .06 * d, Z(.13)); M('finL', [q + (0, .03, .02), q + (0, -.035, -.015)], [q + (.2, .02, -.12), q + (.21, -.1, -.17), q + (.1, -.18, -.17)], rad=9, m=True, n=(70, 40), low=(8, 4)); q = A(.03, y - .14 * d, Z(-.03)); M('pelL', [q + (0, 0, .03), q + (0, 0, -.03)], [q + (.05, -.26, -.05), q + (.04, -.22, -.14)], rad=5, m=True, n=(50, 40), low=(5, 4))
    for i in range(5): t = i / 4; p = c.superficie((0, y, Z(.3 - .14 * t)), (0, 1, .5 - .3 * t)); c.tubo('head', [p - (0, .008, 0), p + (0, .03 + .02 * t, -.012), p + (0, .06 + .045 * t, -.035)], [.011, .008, .001], z='hielo', n=(20, 6), low=(3, 5))
    c.ojo((0, y + .03, Z(.33)), (1, .06, .22), .042, c='#3fb8ff', pw=.44, iris=.84, hunde=.5, mira=.3)
    def piel(z):
        b, i = escamas(z, 34, 0); cu = st(Z(.2), Z(.12), z.z); g = st(1, .55, b); f = fbm(z.V, 12, 4); C = mez(col('#e3f3fa'), col('#2f8cc8'), st(-.14, .1, z.y - y + .05 * (f - .5))); C = mez(C, col('#123f7c'), st(.04, .2, z.y - y) * .85); C = C * (1 - .28 * cu * (1 - g) + .22 * (i - .5) * cu)[:, None]; ban = st(.35, .8, sin(z.z * 30 + 2.4 * fbm(z.V, 9, 2) + 1)) * cu; C = mez(C, col('#d8f2ff'), ban * .45)
        w = z.V - A(0, y - .055, Z(.27)); a = np.arctan2(w[:, 1], w[:, 2]); r = np.hypot(w[:, 1], w[:, 2]); copo = st(.006, .0035, r * np.abs(sin(a * 3))) * st(.042, .038, r) + st(.0035, .002, np.abs(r - .024) + .006 * np.abs(sin(a * 3))); C = mez(C, col('#1f78c8'), np.clip(copo, 0, 1) * (np.abs(z.x) > .03)); return dict(h=cu * g * .0026 + (f - .5) * .002, col=C, rug=.3 + .15 * (1 - g) * cu, tra=.35, luz=np.clip(copo, 0, 1) * .12)
    return c, piel, dict(aleta=aleta_pinta('#2f7fb8', '#d9f4ff', 13, borde='#ffffff'), hielo=lambda z: dict(col=mez(col('#5fb4dc'), col('#eefaff'), z.t), rug=.12, tra=1, luz=.12))

@especie
def glaciarco():
    """Pez acorazado antiguo: yelmo de placas, mandíbula sin dientes sino con filo, y una sierra de hielo que cruza el lomo. Conserva los copos."""
    c, Z = _pez('glaciarco', 1.35, 1.1, .56, .0042, ancho=.66, barniz=.35); y = .56
    c.p('head', (0, y + .01, Z(.42)), (0, y + .035, Z(.2)), .105, .185, e=(.84, .92, 1), k=.05); c.p('head', (0, y - .02, Z(.46)), (0, y - .005, Z(.4)), .075, .09, e=(.9, .8, 1)); c.p('body', (0, y + .02, Z(.2)), (0, y, 0), .185, .185, e=(.7, 1.02, 1), k=.05); c.p('body', (0, y - .09, Z(.18)), (0, y - .08, Z(-.1)), .13, .12, e=(.8, .9, 1), z='panza')
    c.p('jaw', (0, y - .1, Z(.45)), (0, y - .1, Z(.2)), .055, .12, e=(1.05, .62, 1), k=.006, z='placa'); c.p('head', (.055, y - .01, Z(.26)), (.05, y - .02, Z(.12)), .15, .165, e=(.52, 1, .55), m=True, k=.008, z='placa'); c.p('head', (0, y + .1, Z(.33)), (0, y + .14, Z(.12)), .07, .09, e=(1.1, .55, 1), k=.008, z='placa'); c.p('head', (.075, y + .07, Z(.36)), (.09, y + .06, Z(.25)), .04, .045, m=True, k=.012, z='placa'); c.p('head', (0, y - .055, Z(.53)), (0, y - .06, Z(.36)), .085, .08, e=(1.15, .16, 1), menos=True, k=.01, z='boca')
    for s, b, y0, y1, dz in ((1, 'head', y - .035, y - .09, 0), (-1, 'jaw', y - .085, y - .035, .015)):  # filos de hueso
        c.tubo(b, [(.035, y0 + .02 * s, Z(.47) - dz), (.038, (y0 + y1) / 2, Z(.485) - dz), (.03, y1, Z(.48) - dz)], [.026, .02, .002], z='hueso', m=True, n=(24, 14), low=(4, 6), forma=lambda t, a: .6 + .4 * np.abs(sin(a)))
    M = lambda b, r, p, n=(120, 60), low=(10, 4), rad=12, m=False: c.hoja(b, _aleta(r, p, rad), z='aleta', n=n, low=low, m=m)
    M('tail3', [(0, y + .05, Z(-.49)), (0, y + .01, Z(-.53)), (0, y - .03, Z(-.49))], [(0, y + .46, Z(-.88)), (0, y + .05, Z(-.68)), (0, y - .36, Z(-.82))], rad=18, low=(12, 4)); M('tail1', [(0, y - .14, Z(-.14)), (0, y - .07, Z(-.38))], [(0, y - .3, Z(-.34)), (0, y - .16, Z(-.5))], rad=8); q = A(.13, y - .1, Z(.1)); M('finL', [q + (0, .05, .05), q + (0, -.05, -.03)], [q + (.4, -.02, -.12), q + (.36, -.13, -.24), q + (.14, -.2, -.22)], rad=11, m=True, n=(90, 46), low=(8, 4)); q = A(.05, y - .17, Z(-.08)); M('pelL', [q + (0, 0, .05), q + (0, 0, -.05)], [q + (.16, -.16, -.1), q + (.1, -.14, -.2)], rad=6, m=True, n=(50, 30), low=(5, 3))
    for i in range(13):  # sierra de hielo en arco, de la nuca a la cola
        t = i / 12; z0 = Z(.2 - .62 * t); b = 'head' if t < .1 else 'body' if t < .36 else 'tail1' if t < .62 else 'tail2'; H = .3 * np.sin(np.clip(t * .9 + .14, 0, 1) * pi) ** 1.2 + .03; p = c.superficie((0, y, z0), (0, 1, 0)); 
        for k, (dx, e) in enumerate(((0, 1), (.03, .55), (-.032, .5))): j = p + (dx, -.02 - .012 * k, .02 * k); c.tubo(b, [j, j + (dx * .6, H * e * .6, -H * e * .16), j + (dx * 1.3, H * e, -H * e * .4)], [.034 * (1 - .25 * k), .03 * (1 - .25 * k), .001], z='hielo', n=(24, 6), low=(3, 5))
    c.ojo((.02, y + .035, Z(.375)), (.92, .1, .3), .026, c='#8fe0ff', pw=.28, luz=.7, hunde=.4, mira=.3)
    def piel(z):
        pl, pan, bo = z.es('placa'), z.es('panza'), z.es('boca'); cab = st(Z(.16), Z(.2), z.z); pl = np.clip(pl + cab, 0, 1) * (1 - z.es('boca')); b, i = escamas(z, 23, 0); g = st(1, .5, b); f = fbm(z.V, 8, 5); r = cresta(z.V, 7, 4, 3); raj = st(.88, .97, r); d, e, ic = celdas(z.V, 11, 6); sut = st(.05, .0, e) * pl
        C = mez(col('#c9dfe8'), col('#245c8c'), st(-.16, .12, z.y - y + .1 * (f - .5))); C = mez(C, col('#0f2f56'), st(.08, .22, z.y - y) * .8); C = C * (.7 + .35 * g + .3 * (i - .5))[:, None]; P = mez(col('#53718a'), col('#a9c2cf'), f) * (.75 + .45 * ic)[:, None]; P = mez(P, col('#dff4fb'), st(.5, .68, fbm(z.V, 15, 4, 9) + .2 * z.N[:, 1]) * .85); P = mez(P, col('#1a3148'), np.maximum(raj * .7, sut * .8)); C = mez(C, P, pl)
        w = z.V - A(0, y - .03, Z(.2)); a = np.arctan2(w[:, 1], w[:, 2]); q = np.hypot(w[:, 1], w[:, 2]); copo = np.clip(st(.008, .005, q * np.abs(sin(a * 3))) * st(.07, .064, q) + st(.005, .003, np.abs(q - .038) + .01 * np.abs(sin(a * 3))), 0, 1) * (np.abs(z.x) > .06); C = mez(C, col('#8fe6ff'), copo); return dict(h=(1 - pl) * g * .006 + pl * ((f - .5) * .014 - raj * .005 - sut * .007) - copo * .003, col=C, rug=mez(A(.35), A(.62), pl).ravel() if 0 else .35 + .27 * pl, luz=copo * .55, tra=.2)
    return c, piel, dict(aleta=aleta_pinta('#123a66', '#7fd0f0', 14, borde='#e8faff'), hielo=lambda z: dict(h=.004 * (fbm(z.V, 40, 2) - .5), col=mez(col('#3f8fc0'), col('#f2fcff'), st(0, .9, z.t)), rug=.1, tra=1, luz=.1 + .12 * z.t), hueso=lambda z: dict(col=mez(col('#8f9aa0'), col('#f3f4ee'), z.t), rug=.3))

def _raya(id, span, y, celda_, tail, cuernos, piel, **o):
    """Raya: ala continua de dos caras con grosor real en el centro."""
    c = Cuerpo(id, 'raya', k=.03, celda=celda_, tinte=.02, **o); c.hueso('body', (0, y, 0)); c.hueso('head', (0, y, .26), 'body'); c.pareja('w1', (.14, y, 0), 'body'); c.pareja('w2', (span * .48, y, -.02), 'w1L'); c.pareja('w3', (span * .76, y, -.08), 'w2L')
    tp = [(0, y + .01 + .03 * t, -.28 - tail * t) for t in np.linspace(0, 1, 6)]; hueso_tubo(c, 'tail', tp, 'body')
    def pesos(V): ax = np.abs(V[:, 0]); L = V[:, 0] > 0; w1, w2, w3 = st(.06, .3, ax), st(span * .38, span * .64, ax), st(span * .68, span * .92, ax); r = {'body': 1 - w1}; [r.update({f'w{i}{s}': q * m}) for s, m in (('L', L), ('R', ~L)) for i, q in ((1, w1 * (1 - w2)), (2, w1 * w2 * (1 - w3)), (3, w1 * w2 * w3))]; return r
    def cara(f):
        def g(u, v):
            s = u * 2 - 1; s = np.sign(s) * np.abs(s) ** 1.15; a = np.abs(s); le = .34 - .36 * a ** 1.7 - .04 * np.exp(-(a - .17) ** 2 / .004); te = -.32 + .21 * a ** .55 - .13 * a * a + .02 * sin(a * 9); zz = le + (te - le) * v; b = np.exp(-a * a / .045); pr = np.maximum(0, sin(pi * v ** .62)) ** .72; th = (.072 * b + .028 * (1 - a) + .003) * pr; return np.stack([s * span, y + f * th * (1.15 if f > 0 else .7) - a * a * .03 + .05 * a ** 3, zz], 1)
        return g
    c.partes.append(dict(b=pesos, z='lomo', hi=_hoja_(cara(1), 520, 260, 1), lo=_hoja_(cara(1), 34, 14, 1), doble=False)); c.partes.append(dict(b=pesos, z='vientre', hi=_hoja_(cara(-1), 360, 180, -1), lo=_hoja_(cara(-1), 34, 14, -1), doble=False))
    for i in range(5): c.tubo(f'tail{i+1}', [A(*tp[i]), (A(*tp[i]) + A(*tp[i + 1])) / 2, A(*tp[i + 1])], [.024 * (1 - i / 5) + .004, .024 * (1 - (i + .5) / 5) + .004, .024 * (1 - (i + 1) / 5) + .004], z='cola', n=(40, 16), low=(3, 6))
    for q in cuernos: c.hoja('head', q, z='cefalica', m=True, n=(60, 40), low=(7, 4))
    return c, tp
from escultor import _hoja
def _hoja_(f, n, m, L):
    d = _hoja(f, n, m, 1); 
    if L > 0: d['T'] = d['T'][:, ::-1]
    N = normales(d['V'], d['T']); d['T'] = d['T'] if (N[:, 1].mean() * L) > 0 else d['T'][:, ::-1]; return d
@especie
def rayumo():
    """Raya de pastizal: vuela a un palmo del suelo y junta estática. Antifaz claro y cola que termina en rayo."""
    y = .5; sp = .62; c, tp = _raya('rayumo', sp, y, .004, .62, [lambda u, v: np.stack([.07 + .05 * u + .03 * v, y + .0 - .04 * u + .05 * (v - .5) * (1 - u), .31 + .12 * u * (1 - .3 * v)], 1)], None, barniz=.8)
    c.p('body', (0, y + .03, .1), r=.02); P = A(*tp[-1]); Q = [(0, 0), (.0, -.09), (.045, -.075), (.02, -.17), (.075, -.15), (.03, -.27)]; Q = [P + (0, b * .9 * 0 + a * 1.2, b) for a, b in Q]
    for i in range(len(Q) - 1): c.tubo('tail5', [Q[i], (Q[i] + Q[i + 1]) / 2, Q[i + 1]], [.012, .013, .012 if i < 4 else .001], z='rayo', n=(14, 10), low=(2, 5))
    c.ojo((.15, y + .05, .235), (.75, .55, .45), .036, fijo=True, c='#ffe14a', pw=.42, iris=.8, hunde=.35, mira=.45, parpado=False)
    def lomo(z):
        a = np.abs(z.x) / sp; f = fbm(z.V, 12, 4); C = mez(col('#1f2f74'), col('#4b6fd6'), st(.1, .9, a + .3 * (f - .5))); d, e, i = celdas(z.V * (1, 0, 1), 13, 3); s = st(.33, .27, d) * (i > .35) * st(.12, .3, a); C = mez(C, col('#ffd84a'), s); C = mez(C, col('#f4f0ff'), st(.09, .02, np.abs(z.z - .29 + a * .16)) * st(.36, .2, a) * .75); v = st(.97, 1, np.abs(sin(a * 24 + z.z * 6))) * (a > .3); C = mez(C, col('#a9c6ff'), v * .35 * (1 - s)); C = mez(C, col('#ffe88a'), st(.93, .98, a)); col_ = st(.012, .004, np.abs(z.x)) * (z.z < .12); return dict(h=(f - .5) * .003 + s * .0025 + col_ * .006, col=C, rug=.35, luz=s * .16 + st(.93, .98, a) * .3, tra=.4 * a)
    def vie(z): f = fbm(z.V, 12, 3); a = np.abs(z.x) / sp; C = mez(col('#f3f1ff'), col('#8fa6e8'), st(.3, 1, a + .2 * (f - .5))); br = st(.006, .003, np.abs(((z.z * 26) % 1) - .5) / 26 * 2 - .0) * (np.abs(z.x) > .06) * (np.abs(z.x) < .12) * (z.z > .03) * (z.z < .2); so = st(.007, .003, np.abs(z.z - .235 + 3 * z.x ** 2)) * (np.abs(z.x) < .06); return dict(h=-br * .004 - so * .006, col=mez(C, col('#5a4a78'), np.maximum(br, so) * .7), rug=.4, tra=.4 * a)
    return c, lambda z: dict(col=col('#26367c'), rug=.4), dict(lomo=lomo, vientre=vie, cola=liso('#2a3c86', '#31489c', rug=.4), rayo=lambda z: dict(col=col('#ffe45a'), rug=.4, luz=.8), cefalica=liso('#31489c', '#e6e4ff', rug=.4, tra=.4))
@especie
def tempestro():
    """Manta de tormenta: el lomo es un frente de nubes con relámpagos dentro. Vuela solo cuando truena, por timidez."""
    y = .62; sp = 1.02; c, tp = _raya('tempestro', sp, y, .006, 1.05, [lambda u, v: np.stack([.09 + .07 * sin(u * 2.6) + .02 * v, y + .02 - .16 * u ** 1.3 + .07 * (v - .5) * (1 - .6 * u), .31 + .2 * u - .05 * u * u], 1)], None, barniz=.7)
    c.p('body', (0, y + .03, .1), r=.02); P = A(*tp[-1]); 
    for s in (1, -1):
        Q = [(0, 0), (.05, -.12), (.02, -.17), (.1, -.33), (.06, -.38), (.12, -.56)]; Q = [P + (s * a, a * .5, b) for a, b in Q]
        for i in range(5): c.tubo('tail5', [Q[i], (Q[i] + Q[i + 1]) / 2, Q[i + 1]], [.013 - .002 * i, .014 - .002 * i, .011 - .0022 * i], z='rayo', n=(14, 10), low=(2, 5))
    for i in range(7): t = i / 6; p = A(0, y + .09 - .07 * t, .16 - .4 * t); c.tubo('body', [p - (0, .02, 0), p + (0, .03 * (1 - .4 * t), -.02), p + (0, .07 * (1 - .5 * t), -.07)], [.017, .012, .001], z='pua', n=(18, 10), low=(3, 5))
    c.ojo((.185, y + .045, .235), (.8, .4, .45), .03, fijo=True, c='#e8d6ff', pw=.3, luz=.6, hunde=.35, mira=.35, parpado=False)
    def lomo(z):
        a = np.abs(z.x) / sp; w = np.stack([fbm(z.V, 3, 3, 1), fbm(z.V, 3, 3, 2), fbm(z.V, 3, 3, 3)], 1); n = fbm(z.V * (1, 0, 1.5) + w * .5, 5.5, 5, 7); nu = st(.42, .66, n); C = mez(col('#0c0f22'), col('#5d6488'), nu); C = mez(C, col('#c3c2da'), st(.62, .8, n) * .8); r = cresta(z.V * (1, 0, 1) + w * .35, 3.6, 4, 9); ra = st(.955, .985, r) * st(.08, .2, a) * st(1, .7, a); C = mez(C, col('#d9b8ff'), ra); C = mez(C, col('#eceaf8'), st(.05, .02, np.abs(z.z - .3 + a * .3)) * st(.34, .2, a) * .75); C = mez(C, col('#b48cff'), st(.96, .995, a)); return dict(h=nu * .006 - ra * .003 + (n - .5) * .006, col=C, rug=.42, luz=ra * .9 + st(.96, .995, a) * .3, tra=.3 * a)
    def vie(z): f = fbm(z.V, 6, 4); a = np.abs(z.x) / sp; C = mez(col('#eceaf4'), col('#2a2f52'), st(.35, .8, a + .35 * (f - .5))); br = (np.abs(((z.z * 24) % 1) - .5) < .12) * (np.abs(z.x) > .07) * (np.abs(z.x) < .15) * (z.z > .0) * (z.z < .2); return dict(h=-.006 * br, col=mez(C, col('#3a3358'), .8 * br), rug=.42, tra=.3 * a)
    return c, lambda z: dict(col=col('#1a1f3c'), rug=.4), dict(lomo=lomo, vientre=vie, cola=liso('#1a1f3c', '#2a2f58', rug=.4), rayo=lambda z: dict(col=col('#cda6ff'), rug=.4, luz=.9), pua=liso('#3a3f68', '#d8d2f0'), cefalica=liso('#1a1f3c', '#8a86c8', rug=.4, tra=.3))

@especie
def brumedusa():
    """Farol de los perdidos: una linterna de campana con llama fría adentro y un faldón de niebla."""
    y = .74; c = Cuerpo('brumedusa', 'medusa', k=.02, celda=.004, tinte=.01, barniz=.8, cristal=True); c.hueso('body', (0, y, 0)); c.hueso('head', (0, y + .05, .05), 'body')
    c.p('body', (0, y + .13, 0), (0, y + .02, 0), .012, .07, e=(1, 1, 1), z='llama'); c.p('body', (0, y + .02, 0), (0, y - .06, 0), .075, .03, z='llama')
    for i in range(4): a = i * pi / 2 + pi / 4; c.p('body', (cos(a) * .085, y + .06, sin(a) * .085), (cos(a + .6) * .11, y + .045, sin(a + .6) * .11), .034, .024, z='gonada')
    def campana(f):
        def g(u, v):
            a = u * 2 * pi; t = v; R = np.where(t < .72, sin(t / .72 * 1.62) * .3, .3 - (t - .72) * .32); Y = np.where(t < .72, cos(t / .72 * 1.62) * .27, -.013 - (t - .72) * .22); s = 1 + .05 * cos(a * 12) * st(.45, .85, t); return np.stack([cos(a) * R * s * f, y + Y * f - .025 * np.abs(cos(a * 6)) * st(.6, 1, t), sin(a) * R * s * f], 1)
        return g
    c.hoja('body', campana(1), z='campana', n=(300, 90), low=(36, 9)); c.tubo('body', [(0, y + .262, 0), (0, y + .3, 0), (0, y + .33, 0), (.0, y + .37, 0)], [.045, .03, .02, .004], z='remate', n=(40, 24), low=(6, 8)); 
    for i in range(9):
        oral = i < 4; a = i * pi / 2 + .3 if oral else (i - 4) * pi * .4; r = .055 if oral else .25; L = .5 if oral else .6 + .1 * (i % 2); P = [A(cos(a) * r * (1 - k * .04), y - .02 - L * k / 3, sin(a) * r * (1 - k * .04)) for k in range(4)]; [c.hueso(f'q{i}{k}', P[k], f'q{i}{k-1}' if k else 'body') for k in range(3)]
        def pes(V, i=i, y0=P[0][1], L=L): t = np.clip((y0 - V[:, 1]) / L * 3, 0, 3); w = [np.clip(1 - np.abs(t - k - .5) / 1., 0, 1) for k in range(3)]; w[0] = np.where(t < .5, 1, w[0]); w[2] = np.where(t > 2.5, 1, w[2]); s = sum(w) + 1e-9; return {f'q{i}{k}': w[k] / s for k in range(3)}
        if oral: c.hoja(pes, lambda u, v, a=a, P=P: (lambda w: np.stack([P[0][0] + cos(a + 1.2 + .8 * sin(u * 9)) * w, P[0][1] - .5 * u, P[0][2] + sin(a + 1.2 + .8 * sin(u * 9)) * w], 1))((v - .5) * .17 * (1 - u * .65) * (1 + .35 * sin(u * 42))), z='velo', n=(120, 24), low=(20, 3))
        else: c.tubo(pes, P, [.013, .009, .006, .002], z='hilo', n=(70, 10), low=(9, 5)); q = P[3]; c.tubo(f'q{i}2', [q + (0, .012, 0), q, q - (0, .03, 0)], [.004, .013, .001], z='gota', n=(16, 12), low=(4, 6))
    c.ojos = []
    def piel(z): g, l = z.es('gonada'), z.es('llama'); t = st(y - .1, y + .14, z.y); return dict(col=mez(mez(col('#ff8ad8'), col('#fff0c0'), t), col('#b04ad0'), g), luz=.9 * l + .35 * g, rug=.4)
    def camp(z):
        a = z.t * 2 * pi; ner = st(.12, .04, np.abs(sin(a * 6))) * st(.12, .3, z.a); f = fbm(z.V, 14, 3); C = mez(col('#d8ccff'), col('#5a49b0'), st(.1, .8, z.a)); C = mez(C, col('#e86ad0'), st(.86, .98, z.a)); C = mez(C, col('#f4e6ff'), ner * .6); w = np.hypot(((a / (2 * pi) * 12) % 1) - .5, (z.a - .5) * 7); C = mez(C, col('#ffe9b0'), st(.2, .12, w)); return dict(h=ner * .004, col=C * (.8 + .4 * f)[:, None], rug=.15, tra=1, luz=st(.2, .12, w) * .6 + st(.9, 1, z.a) * .2)
    return c, piel, dict(campana=camp, remate=liso('#8a78d8', '#ffe0f4', rug=.2, luz=.2), velo=lambda z: dict(col=mez(col('#ff9ae0'), col('#e9dcff'), z.t) * (.7 + .5 * np.abs(z.a - .5) * 2)[:, None], rug=.4, tra=1, luz=.15), hilo=liso('#a58af0', '#e9d8ff', rug=.3, luz=.12, tra=.8), gota=lambda z: dict(col=col('#ffe2a0'), rug=.3, luz=.8))
