from comunes import *

def patas(c, n, pts, r, padre='body', z='pata', esp=0, m=True):
    """Pata articulada: cadera, fémur, tibia y tarso con garfio, ensanchados en cada articulación."""
    P = [A(*p) for p in pts]
    for s in 'LR':
        for i, x in enumerate('abc'): c.hueso(n + s + x, P[i] if s == 'L' else mir(P[i]), padre if i == 0 else n + s + 'ab'[i - 1])
    R = [(1.15, 1.35, 1.0, .85), (.95, 1.05, .8, .8), (.62, .5, .34, .1)]
    for s in (1, -1):
        for i, x in enumerate('abc'):
            a, b = [q if s > 0 else mir(q) for q in (P[i], P[i + 1])]; d = b - a; c.tubo(n + 'LR'[s < 0] + x, [a - d * .04, a + d * .3, a + d * .7, b + d * .02], [r * q for q in R[i]], z=z, n=(44, 18), low=(4, 6))
            if i < 2: c.tubo(n + 'LR'[s < 0] + x, [b - d / np.linalg.norm(d) * r * .75, b, b + d / np.linalg.norm(d) * r * .7], [r * .3, r * (1.05 if i == 0 else .8), r * .2], z=z, n=(16, 16), low=(3, 6))
            if esp and i: 
                for j in range(4): q = a + d * (.25 + j * .18); o = A(s * .3, (-1) ** j * .7, -.5); c.tubo(n + 'LR'[s < 0] + x, [q, q + o * r * esp * .6, q + o * r * esp + d * .02], [r * .22, r * .13, r * .01], z=z, n=(10, 8), low=(2, 4))
def antena(c, pts, r=.008, z='antena', peine=0):
    c.tubo('head', pts, [r, r * .8, r * .5], z=z, m=True, n=(70, 12), low=(9, 4), forma=lambda t, a: 1 + .22 * sin(t * 90))
    if peine:
        Q = bez(pts, 16)
        for j in range(2, 16): 
            t = (Q[j] - Q[j - 1]); t /= np.linalg.norm(t); l = peine * np.sin(j / 16 * pi) + .012
            for s in (1, -1): o = A(.25, .2, 0) + np.cross(t, (0, 0, 1)) * s; q = Q[j]; c.tubo('head', [q, q + o * l * .55 + t * l * .2, q + o * l + t * l * .55], [.0036, .003, .001], z=z, m=True, n=(10, 6), low=(2, 3))
def quitina(c0, c1, rug=.25, f=9):
    def g(z): n = fbm(z.V, f, 4); d, b, i = celdas(z.V, 70); p = st(.3, .1, d) * (i > .5); return dict(h=-p * .0016 + (n - .5) * .002, col=mez(col(c0), col(c1), n) * (1 - .3 * p)[:, None], rug=rug + .2 * n)
    return g
def hojita(p, d, n, l, w, cae=.28):
    p, d, n = A(*p), A(*d), A(*n); d = d / np.linalg.norm(d); n = n - d * (n @ d); n /= np.linalg.norm(n); s = np.cross(d, n)
    return lambda u, v: p + np.outer(u * l, d) + np.outer((v - .5) * 2 * w * np.sin(np.clip(u * .97 + .03, 0, 1) ** .75 * pi) ** .8, s) + np.outer(np.abs(v - .5) * w * .9 - u ** 2 * l * cae, n)
def hoja_pinta(c0, c1, nervio='#d7e68a'):
    def g(z): v = np.abs(z.a - .5); ner = np.maximum(st(.03, .0, v), st(.16, 0, np.abs(((z.t * 8 - v * 5) % 1) - .5)) * .7); f = fbm(z.V, 30, 3); return dict(h=ner * .0025, col=mez(mez(col(c0), col(c1), z.t * .6 + f * .4), col(nervio), ner * .5) * (.8 + .4 * f)[:, None], rug=.45, tra=.8)
    return g
def musgo(z, f=7, bias=0): n = fbm(z.V, f, 4, 21); m = st(.5, .6, n + .22 * z.N[:, 1] + bias); return m, m * (.007 + .012 * (fbm(z.V, 80, 2, 4) - .4)), mez(col('#2f4a14'), col('#8fae38'), fbm(z.V, 65, 2, 8))

def _escarabajo(id, celda, y=.26, k=1, **o):
    c = Cuerpo(id, 'bicho', k=.03, celda=celda, tinte=.006, patas=3, barniz=.9, **o); c.hueso('body', (0, y, -.05)); c.hueso('head', (0, y - .02, .31), 'body'); c.pareja('ely', (.02, y + .12, .08), 'body')
    c.p('body', (0, y - .06, .1), (0, y - .06, -.28), .2, .14, e=(1, .5, 1), k=.02, z='panza'); c.p('elyL', (.078, y + .02, .02), (.07, y - .005, -.24), .2, .155, e=(.86, .98, 1), k=.006, m=True, z='elitro'); c.p('elyL', (.09, y + .1, .06), r=.07, e=(1, .6, 1), m=True, k=.05, z='elitro'); c.p('body', (0, y + .005, .19), (0, y - .01, .235), .19, .15, e=(1.12, .84, .74), k=.007, z='pronoto'); c.p('body', (.13, y - .02, .21), (.15, y - .04, .275), .07, .022, m=True, k=.03, z='pronoto'); c.p('head', (0, y - .045, .32), (0, y - .065, .42), .098, .062, e=(1.08, .7, 1), k=.015, z='cabeza')
    patas(c, 'p0', [(.12, y - .1, .17), (.29, y + .01, .29), (.35, .09, .4), (.39, 0, .5)], .03, esp=1.4); patas(c, 'p1', [(.14, y - .11, .02), (.36, y + .02, .03), (.45, .08, .03), (.54, 0, .03)], .03, esp=1.4); patas(c, 'p2', [(.12, y - .11, -.14), (.33, y + .03, -.26), (.41, .09, -.38), (.47, 0, -.52)], .034, esp=1.4); return c
def _elitro(z, y): s = np.abs(z.x) - .004; u = np.arctan2(np.abs(z.x), z.y - y + .12); st_ = np.abs(((u * 7.5) % 1) - .5) * 2; pu = celdas(np.stack([u * 1.2, z.z, np.zeros(z.n)], 1), 34, 5)[0]; return st(.25, .0, st_), st(.3, .08, pu)

@especie
def brotejo():
    """Escarabajo semilla: tan quieto que le salió un brote en la frente. Las cejas de hoja le dan cara de preocupación."""
    y = .26; c = _escarabajo('brotejo', .0032); c.tubo('body', [(0, y + .13, .2), (.01, y + .22, .21), (0, y + .3, .19)], [.016, .011, .009], z='tallo', n=(40, 14), low=(5, 6))
    for s in (1, -1): c.hoja('body', hojita((0, y + .29, .19), (s, .55, .05), (-s * .4, 1, 0), .2, .075, .35), z='hoja', n=(60, 36), low=(8, 4)); 
    c.hoja('body', hojita((0, y + .295, .19), (.1, 1, .1), (0, .1, 1), .08, .02), z='hoja', n=(30, 14), low=(4, 2)); c.hoja('head', hojita((.03, y + .015, .375), (1, .42, -.1), (0, .3, 1), .11, .03, .1), z='hoja', m=True, n=(40, 24), low=(6, 3)); antena(c, [(.02, y - .06, .42), (.1, y - .05, .5), (.15, y - .03, .54)]); c.tubo('head', [(.15, y - .03, .54), (.165, y - .04, .56), (.178, y - .055, .572)], [.008, .02, .004], z='brote', m=True, n=(20, 14), low=(3, 6))
    c.tubo('head', [(.025, y - .1, .43), (.04, y - .115, .48), (.012, y - .12, .505)], [.014, .011, .002], z='pata', m=True, n=(20, 12), low=(4, 5)); c.ojo((0, y - .035, .36), (.78, .22, .56), .034, c='#ffd23a', pw=.5, iris=.85, hunde=.45, mira=.45)
    def piel(z):
        el, pr, ca = z.es('elitro'), z.es('pronoto'), z.es('cabeza'); f = fbm(z.V, 9, 4); r, p = _elitro(z, y); m, hm, cm = musgo(z, 8, -.09); m = m * (el + pr); hm = hm * (el + pr); C = mez(col('#3f7a22'), col('#a4c94a'), f * .6 + .6 * st(-.2, .2, z.z) * el); C = mez(C, col('#d9e58a'), st(.014, .006, np.abs(z.x)) * el * .8); C = C * (1 - .45 * r * el)[:, None]; C = mez(C, mez(col('#6b4420'), col('#b98442'), f), np.clip(pr + ca, 0, 1)); C = mez(C, col('#4a3018'), z.es('panza')); man = st(.05, .044, np.hypot(np.abs(z.x) - .12, z.z + .12)) * el; C = mez(C, col('#f1edb0'), man * .85); C = mez(C, cm, m)
        return dict(h=-(r * .005 + p * .0018) * el * (1 - m) + hm - st(.006, .001, np.abs(z.x)) * pr * .004 + (f - .5) * .002, col=C, rug=.28 + .55 * m + .15 * pr)
    return c, piel, dict(pata=quitina('#3a2412', '#8a5c2c', .35), hoja=hoja_pinta('#3c8a22', '#a9d84a'), tallo=liso('#6b8a2c', '#a9c94a'), antena=liso('#3a2412', '#7a5228'), brote=liso('#7aa02c', '#e0f08a'))
@especie
def selvatauro():
    """El brote se hizo bosque. Toro de cuerno doble, corteza en los hombros y un claro entero en el lomo, con hongos."""
    y = .27; c = _escarabajo('selvatauro', .0036, y); 
    c.tubo('body', [(0, y + .1, .24), (0, y + .27, .34), (0, y + .34, .52), (0, y + .25, .7)], [.07, .05, .034, .012], z='cuerno', n=(120, 26), low=(12, 8), forma=lambda t, a: 1 + .35 * np.maximum(0, sin(a)) * np.exp(-((t - .55) / .05) ** 2)); c.tubo('head', [(0, y - .04, .4), (0, y - .02, .54), (0, y + .06, .68), (0, y + .19, .74)], [.05, .042, .03, .008], z='cuerno', n=(110, 26), low=(11, 8))
    for p, q in (((0, y + .29, .4), (.06, y + .37, .42)), ((0, y + .33, .5), (.05, y + .42, .54))): c.tubo('body', [p, (A(*p) + A(*q)) / 2 + (.01, -.01, 0), q], [.022, .015, .003], z='cuerno', m=True, n=(30, 12), low=(4, 5))
    c.tubo('body', [(.15, y + .05, .22), (.25, y + .11, .3), (.27, y + .19, .4)], [.045, .03, .005], z='cuerno', m=True, n=(60, 18), low=(7, 7)); c.tubo('head', [(.03, y - .1, .43), (.055, y - .12, .5), (.015, y - .125, .55)], [.02, .016, .002], z='pata', m=True, n=(24, 12), low=(4, 5)); antena(c, [(.05, y - .04, .4), (.14, y - .02, .47), (.2, y - .06, .53)], .009)
    for i, (x, z_, h, s) in enumerate(((.05, -.02, .2, .1), (-.07, -.1, .26, .125), (.075, -.2, .16, .09), (-.05, .07, .13, .075), (.0, -.27, .12, .07))):
        p = c.superficie((x, y, z_), (x * 1.2, 1, 0)); b = 'elyL' if x > 0 else 'elyR'; t = p + (x * .35, h, 0); c.tubo(b, [p - (0, .03, 0), (p + t) / 2 + (.012, 0, .01), t], [.022, .014, .008], z='tronco', n=(40, 14), low=(4, 5)); rr = np.random.RandomState(i)
        for k in range(5): o = A(*(rr.rand(3) - .5)) * (s * 1.3, s * .7, s * 1.3); q = t + o; c.tubo(b, [q - (0, s * .42, 0), q - (0, s * .28, 0), q, q + (0, s * .3, 0), q + (0, s * .44, 0)], [.002, s * .42, s * .56, s * .4, .002], z='copa', n=(50, 44), low=(4, 7), forma=lambda t_, a_, k=k: .86 + .2 * np.abs(sin(a_ * 4 + k)) * np.abs(sin(t_ * 9 + k)))
    for x, z_, s in ((.14, .02, .03), (.17, -.04, .022), (-.15, -.0, .028), (.12, -.29, .024), (-.13, -.24, .03)): p = c.superficie((x, y, z_), (x * 1.6, .7, 0)); b = 'elyL' if x > 0 else 'elyR'; u = A(x * 1.2, 1, 0) / np.hypot(x * 1.2, 1); c.tubo(b, [p - u * .01, p + u * s * .6, p + u * s * 1.2], [s * .28, s * .22, s * .26], z='pie', n=(16, 12), low=(2, 5)); c.tubo(b, [p + u * s * 1.05, p + u * s * 1.1, p + u * s * 1.5, p + u * s * 1.8], [s * .3, s * 1.05, s * .75, .001], z='hongo', n=(30, 24), low=(4, 7))
    c.ojo((0, y - .035, .355), (.86, .16, .42), .024, c='#ffc02e', pw=.36, luz=.35, hunde=.4, mira=.35)
    def piel(z):
        el, pr, ca = z.es('elitro'), z.es('pronoto'), z.es('cabeza'); f = fbm(z.V, 8, 4); r, p = _elitro(z, y); m, hm, cm = musgo(z, 6, .03); m = m * el; hm = hm * el; co = cresta(z.V * (1, 1, .35), 13, 4, 3); C = mez(col('#141a12'), col('#33502a'), f); C = mez(C, col('#7a9a3a'), st(.016, .006, np.abs(z.x)) * el * .8) * (1 - .4 * r * el)[:, None]; B = mez(col('#3a2a1c'), col('#8a6e4c'), f) * (1.25 - .75 * st(.6, .95, co))[:, None]; C = mez(C, B, np.clip(pr + ca * .5, 0, 1)); C = mez(C, col('#231a12'), z.es('panza')); C = mez(C, cm, m); return dict(h=-(r * .006 + p * .002) * el * (1 - m) + hm * 1.4 - pr * st(.6, .95, co) * .011 + (f - .5) * .003, col=C, rug=.26 + .6 * m + .5 * pr)
    def cuer(z): f = cresta(np.stack([cos(z.a) * .5, sin(z.a) * .5, z.t * 1.2], 1), 5, 4); g = fbm(z.V, 18, 3); m = st(.6, .7, g + .2 * z.N[:, 1]) * st(.7, .3, z.t); return dict(h=-.006 * st(.6, .95, f) * (1 - z.t * .8) + m * .004, col=mez(mez(col('#1b1612'), col('#6d5a42'), g) * (1.2 - .6 * st(.6, .95, f))[:, None], col('#7f9c34'), m), rug=.45 + .4 * m)
    def hongo(z): d = celdas(z.V, 60, 3)[0]; return dict(col=mez(mez(col('#f3e4c4'), col('#d9482a'), st(.3, .45, z.t)), col('#fff2dc'), st(.32, .22, d) * (z.t > .5)), rug=.4)
    return c, piel, dict(pata=quitina('#0e0f0c', '#2f3a28', .22), cuerno=cuer, antena=liso('#141410', '#3a3a2a'), tronco=cuerno('#4a3524', '#7a5c3e', 0, .85), copa=lambda z: (lambda f, d: dict(h=(f - .5) * .02 + d * .006, col=mez(col('#24480f'), col('#8fc03a'), f * .7 + .35 * z.N[:, 1] + .1), rug=.7, tra=.4))(fbm(z.V, 45, 3), 1 - celdas(z.V, 55)[0]), hongo=hongo, pie=liso('#efe3cc', '#d8c6a4', rug=.6))

@especie
def nutrisco():
    """Tenazul, cangrejo rompehielos: una tenaza enorme como cincel y otra chiquita que apenas le sirve. El caparazón es un lago congelado."""
    y = .21; c = Cuerpo('nutrisco', 'bicho', k=.02, celda=.0034, tinte=.007, patas=3, side=1, pinzas=1, barniz=.7); c.hueso('body', (0, y, 0)); c.hueso('head', (0, y, .15), 'body')
    c.p('body', (0, y + .02, .02), (0, y + .01, -.06), .235, .2, e=(1.22, .56, .92), k=.03, z='concha'); c.p('body', (.15, y + .02, .07), (.23, y + .03, .1), .1, .035, e=(1, .7, 1), m=True, k=.03, z='concha'); c.p('body', (0, y - .045, .0), r=.2, e=(1.1, .4, .9), z='panza', k=.015); c.p('head', (0, y - .025, .17), r=.075, e=(1.3, .6, .7), k=.02, z='panza')
    for i in range(4): a = .5 + i * .3; c.p('body', (sin(a) * .25, y + .03, cos(a) * .19), (sin(a) * .32, y + .045, cos(a) * .235), .028, .004, m=True, k=.012, z='concha')
    for i, (z0, zz) in enumerate(((.05, .12), (-.03, -.03), (-.11, -.2))): patas(c, f'p{i}', [(.2, y - .03, z0), (.37, y + .07, zz * 1.0), (.47, .11, zz * 1.4), (.54, 0, zz * 1.75)], .03 - i * .002, esp=.9)
    for s, L, g in (('L', 1, 1.55), ('R', -1, .8)):
        c.hueso('arm' + s, (.17 * L, y - .01, .14), 'body'); e = A(.31 * L, y + .03, .22); c.hueso('fore' + s, e, 'arm' + s); p = A((.29 - .03 * (g > 1)) * L, y + .05, .34); q = p + A(-.05 * L, .0, .17) * g; c.p('arm' + s, (.17 * L, y - .01, .14), e, .04, .05 * (.7 + .3 * g), k=.012, z='brazo'); c.p('fore' + s, e, p, .045 * g, .06 * g, k=.012, z='brazo'); c.p('fore' + s, p + A(0, 0, .02), p + A(-.02 * L, 0, .09) * g, .072 * g, .068 * g, e=(.78, 1.15, 1), k=.02, z='tenaza'); c.p('fore' + s, p + A(.01 * L, -.045, .09) * g, q + A(.03 * L, -.03, .03) * g, .042 * g, .01, e=(.85, 1, 1), k=.02, z='tenaza')
        h = p + A(0, .035, .1) * g; c.hueso('pinz' + s, h, 'fore' + s); c.p('pinz' + s, h, h + A(-.015 * L, .035, .08) * g, .04 * g, .034 * g, e=(.85, 1, 1), k=.004, z='tenaza'); c.p('pinz' + s, h + A(-.015 * L, .035, .08) * g, q + A(.0, .005, .05) * g, .034 * g, .007, e=(.85, 1, 1), k=.02, z='tenaza')
        for j in range(4): t = j / 3; o = p + A(-.012 * L - .02 * L * t, -.018, .115 + .07 * t) * g; c.tubo('fore' + s, [o - (0, .008 * g, 0), o + (0, .008 * g, 0), o + (0, .018 * g, .002)], [.011 * g, .009 * g, .001], z='diente', n=(12, 10), low=(2, 5))
    for i, (x, zz, h) in enumerate(((.0, -.03, .2), (.08, -.07, .14), (-.075, -.05, .15), (.03, -.13, .12), (-.12, -.0, .08), (.13, .0, .09), (-.05, .05, .08))): p = c.superficie((x, y, zz), (x * .6, 1, 0)); c.tubo('body', [p - (0, .03, 0), p + (x * .5, h * .7, -.02), p + (x * .75, h, -.03)], [.034 * (.5 + h * 3), .028 * (.5 + h * 3), .001], z='hielo', n=(30, 6), low=(3, 6))
    for s in (1, -1): b = A(.055 * s, y + .06, .185); c.tubo('head', [b, b + (.006 * s, .045, .012), b + (.012 * s, .085, .015)], [.017, .012, .016], z='brazo', n=(30, 12), low=(4, 6))
    c.tubo('head', [(.02, y + .0, .22), (.07, y + .08, .32), (.17, y + .1, .42)], [.006, .0045, .001], z='antena', m=True, n=(50, 8), low=(8, 3)); c.ojo((.068, y + .158, .2), (.3, .1, 1), .027, c='#ffd45a', pw=.42, iris=.8, fijo=True, hunde=.0, mira=.2, parpado=False)
    def piel(z):
        co, te, pa, br = z.es('concha'), z.es('tenaza'), z.es('panza'), z.es('brazo'); f = fbm(z.V, 10, 4); d, b, i = celdas(z.V, 46, 3); g = st(.35, .08, d) * (i > .35); C = mez(col('#11407e'), col('#2f86cf'), f); r = cresta(z.V * (1, .6, 1), 6.5, 4, 5); hi = co * st(.1, .5, z.N[:, 1]); raj = st(.9, .97, r) * hi; C = mez(C, mez(col('#5fb0d8'), col('#d8f3fb'), fbm(z.V, 13, 4, 3)), hi * .75); C = mez(C, col('#ffffff'), raj); C = mez(C, col('#efe6d2') * (.8 + .3 * f)[:, None], pa * .95); pt = te * st(.4, .56, z.z + .05 * f); C = mez(C, col('#ff7f3a') * (.8 + .4 * f)[:, None], pt); C = mez(C, col('#bfe6f6'), g * (1 - hi) * (1 - pa) * .5); return dict(h=g * .0045 * (1 - hi) * (1 - pa * .7) - raj * .003 + (f - .5) * .004, col=C, rug=.38 - .22 * hi, tra=hi * .3)
    return c, piel, dict(pata=lambda z: dict(col=mez(mez(col('#174a8a'), col('#3f93d2'), fbm(z.V, 14, 3)), col('#ff8a45'), st(.12, .05, z.y)), rug=.35, h=.002 * fbm(z.V, 60, 2)), hielo=lambda z: dict(col=mez(col('#4aa3d0'), col('#f4fdff'), z.t), rug=.08, tra=1, luz=.12, h=.003 * (fbm(z.V, 40, 2) - .5)), diente=MARFIL, brazo=quitina('#174a8a', '#3a8ed0', .35), antena=liso('#ff8a45', '#ffc08a'))

@especie
def escorzal():
    """Escorpión de cantera: placas de laja apiladas y, en vez de aguijón fino, un pico de cantero. Muy serio, camina de puntitas."""
    y = .18; c = Cuerpo('escorzal', 'bicho', k=.012, celda=.0036, tinte=.005, patas=4, pinzas=1, barniz=.15); c.hueso('body', (0, y, 0)); c.hueso('head', (0, y + .01, .2), 'body')
    c.p('head', (0, y + .01, .25), (0, y + .025, .1), .1, .135, e=(1.1, .58, 1), k=.02, z='laja'); c.p('head', (0, y + .065, .16), (0, y + .05, .08), .06, .06, e=(1.2, .5, 1), k=.02, z='laja'); c.p('head', (.025, y - .02, .335), r=.03, m=True, k=.01, z='carne')
    for i in range(6): w = .155 - .012 * i - .02 * (i == 0); zz = .055 - i * .072; c.p('body', (0, y + .035, zz), (0, y + .025, zz - .022), w, w * .97, e=(1.12, .5, .42), k=.005, z='laja'); c.p('body', (0, y - .01, zz - .01), r=w * .9, e=(1.02, .42, .5), k=.01, z='carne'); c.p('body', (w * 1.0, y + .03, zz - .01), (w * 1.28, y + .015, zz - .05), .03, .005, m=True, k=.012, z='laja')
    T = [A(0, y + .02, -.38), A(0, y + .1, -.52), A(0, y + .27, -.6), A(0, y + .46, -.56), A(0, y + .59, -.41), A(0, y + .62, -.24)]
    for i in range(5): c.hueso(f'tail{i+1}', T[i], f'tail{i}' if i else 'body'); a, b = T[i], T[i + 1]; d = b - a; r = .066 - .003 * i; c.p(f'tail{i+1}', a + d * .22, b - d * .2, r, r * .95, e=(1.05, 1, 1), k=.006, z='laja'); c.p(f'tail{i+1}', a, b, r * .62, k=.01, z='carne'); u = np.cross(d, (1, 0, 0)); u = u / np.linalg.norm(u) * (1 if u @ (T[2] + T[3] - 2 * A(0, y + .25, -.3)) > 0 else -1); q = a + d * .55 + u * r * .7; c.p(f'tail{i+1}', q, q + u * .05 + d * .12, .026, .004, k=.012, z='laja')
    c.hueso('tail6', T[5], 'tail5'); c.p('tail6', T[5] + (0, .01, .03), T[5] + (0, -.02, .1), .075, .05, e=(.95, 1, 1), k=.01, z='laja'); s = T[5] + A(0, -.02, .1); c.tubo('tail6', [s, s + (0, -.05, .1), s + (0, -.16, .15), s + (0, -.3, .13)], [.05, .042, .028, .002], z='pico', n=(70, 24), low=(7, 6), forma=lambda t, a: 1 / np.maximum(np.abs(cos(a)), np.abs(sin(a))) * .8); c.tubo('tail6', [s, s + (0, .06, .05), s + (0, .11, .03)], [.036, .024, .004], z='pico', n=(40, 20), low=(4, 6))
    for i, (z0, zz) in enumerate(((.2, .3), (.11, .1), (.02, -.1), (-.07, -.3))): patas(c, f'p{i}', [(.09, y - .01, z0), (.25, y + .1, z0 + (zz - z0) * .5), (.37, .12, zz * 1.05), (.44, 0, zz * 1.3)], .024, esp=1.2)
    c.pareja('arm', (.09, y, .28), 'body'); c.pareja('fore', (.29, y + .06, .36), 'armL'); c.pareja('pinz', (.29, y + .085, .62), 'foreL'); c.p('armL', (.09, y, .28), (.29, y + .06, .36), .036, .046, m=True, z='laja'); c.p('foreL', (.29, y + .06, .36), (.3, y + .065, .43), .045, .06, m=True, z='laja'); c.p('foreL', (.3, y + .07, .47), (.295, y + .07, .58), .082, .085, e=(1.0, .82, 1), m=True, k=.01, z='laja'); c.p('foreL', (.345, y + .065, .6), (.3, y + .06, .85), .046, .01, e=(1, .9, 1), m=True, k=.02, z='laja'); c.p('pinzL', (.255, y + .085, .61), (.235, y + .08, .72), .042, .036, m=True, k=.004, z='laja'); c.p('pinzL', (.235, y + .08, .72), (.275, y + .07, .85), .036, .009, m=True, k=.01, z='laja')
    c.ojo((.062, y + .072, .29), (.62, .55, .6), .023, c='#7df0c0', pw=.3, luz=.7, hunde=0, mira=.35, fijo=True); 
    def piel(z):
        ca = z.es('carne'); f = fbm(z.V, 9, 5); la = sin((z.y * 1 + .25 * z.z + .05 * fbm(z.V, 6, 3, 4)) * 190); g = fbm(z.V, 40, 3, 7); d, b, i = celdas(z.V, 17, 4); fa = st(.0, .09, b); C = mez(col('#6d5a48'), col('#c4a982'), f * .75 + .12 * la) * (.72 + .45 * i)[:, None] * (.6 + .4 * fa)[:, None]; li = st(.6, .72, fbm(z.V, 11, 4, 12) + .15 * z.N[:, 1]); C = mez(C, col('#b9c48a'), li * .7); C = mez(C, mez(col('#231a1c'), col('#5a3a34'), f), ca); ve = (1 - ca) * st(.93, .98, cresta(z.V, 5, 4, 8)); C = mez(C, col('#6fe8b4'), ve); return dict(h=(1 - ca) * ((f - .5) * .016 + .0012 * la + fa * .005 + (i - .5) * .006 + li * .002) + (g - .5) * .002, col=C, rug=.82 - .4 * ca, luz=ve * .5)
    return c, piel, dict(pata=quitina('#2e2220', '#7a5c48', .5), pico=lambda z: (lambda f: dict(h=(f - .5) * .008, col=mez(mez(col('#4a4f54'), col('#a9b2b6'), f), col('#e8f4ee'), st(.6, 1, z.t)), rug=.45 - .2 * z.t))(fbm(z.V, 22, 4)))

@especie
def segalia():
    """Mantis de trigal: los brazos son hoces, las alas espigas maduras. Reza antes de segar; nadie sabe si por ti."""
    c = Cuerpo('segalia', 'bicho', k=.02, celda=.003, tinte=.008, patas=2, pinzas=1, mantis=1, barniz=.35); y = .42; c.hueso('body', (0, y, -.1)); c.hueso('chest', (0, y + .02, .06), 'body'); N = A(0, y + .36, .2); c.hueso('head', N, 'chest')
    c.p('body', (0, y + .02, .04), (0, y - .05, -.42), .062, .075, e=(1, .9, 1), k=.02, z='panza'); c.p('body', (0, y - .05, -.3), (0, y - .07, -.55), .078, .02, e=(1.05, .85, 1), k=.03, z='panza'); c.p('chest', (0, y + .02, .05), (0, y + .18, .14), .052, .036, z='torax'); c.p('chest', (0, y + .18, .14), (0, y + .32, .19), .04, .034, z='torax'); c.p('chest', (0, y + .27, .17), (0, y + .33, .2), .055, .045, e=(1.15, 1, .8), z='torax')
    c.p('head', N + (0, .02, .02), N + (0, -.045, .075), .055, .02, e=(1.2, 1, .8), k=.03, z='cabeza'); c.p('head', N + (.06, .045, .02), r=.036, m=True, k=.03, z='cabeza'); c.p('head', N + (0, .055, .015), (0, N[1] + .1, N[2] + .0), .02, .006, k=.02, z='cabeza')
    antena(c, [N + (.02, .07, .03), N + (.09, .19, .1), N + (.17, .22, .22)], .0055)
    patas(c, 'p0', [(.04, y + .03, .03), (.3, y + .1, .15), (.41, .2, .26), (.47, 0, .33)], .017); patas(c, 'p1', [(.045, y - .0, -.08), (.31, y + .12, -.22), (.43, .2, -.38), (.5, 0, -.5)], .018)
    S = A(.045, y + .27, .19); E_ = A(.12, y + .07, .33); H = A(.11, y + .32, .49); c.pareja('arm', S, 'chest'); c.pareja('fore', E_, 'armL'); c.pareja('pinz', H, 'foreL'); c.p('armL', S, E_, .026, .022, m=True, z='torax'); c.p('foreL', E_, (E_ + H) / 2, .026, .036, e=(.7, 1, 1), m=True, z='torax'); c.p('foreL', (E_ + H) / 2, H, .036, .022, e=(.7, 1, 1), m=True, z='torax')
    for j in range(7): q = E_ * (1 - (.2 + j * .11)) + H * (.2 + j * .11); c.tubo('foreL', [q, q + (0, -.018, .03), q + (0, -.026, .055)], [.008, .006, .0006], z='espina', m=True, n=(10, 8), low=(2, 4))
    # la hoz: filo curvo que nace en la muñeca
    hoz = [H + (0, 0, -.01), H + (0, -.02, .13), H + (0, -.15, .22), H + (0, -.31, .2), H + (0, -.42, .1)]; c.tubo('pinzL', hoz, [.018, .036, .038, .027, .001], z='hoz', m=True, n=(120, 28), low=(12, 6), forma=lambda t, a: .25 + .75 * np.abs(sin(a)) ** 1.5)
    c.pareja('ala', (.03, y + .07, -.02), 'body')
    for i, (l, w, a, h) in enumerate(((.62, .1, .16, .0), (.52, .085, .3, -.02))): c.hoja('alaL', hojita((.02, y + .09 + h, -.02), (a, .05 - .12 * i, -1), (.5, 1, 0), l, w, .12), z='ala', m=True, n=(110, 50), low=(11, 4))
    for i in range(3):  # espiga en la cabeza
        for j in range(5): b = N + A((i - 1) * .025, .085, -.01); d = A((i - 1) * .5, 1, -.55); d /= np.linalg.norm(d); p = b + d * j * .026; o = A(.012 * (-1) ** j, 0, .003); c.tubo('head', [p, p + o + d * .016, p + o * .6 + d * .042], [.004, .0095, .001], z='grano', n=(14, 10), low=(3, 4))
        c.tubo('head', [b, b + d * .1, b + d * .22], [.003, .002, .0005], z='grano', n=(16, 6), low=(3, 3))
    c.ojo(N + (.055, .045, .03), (.75, .3, .6), .034, c='#c8f05a', pw=.13, iris=.92, blanco='#5a8a1e', hunde=.45, mira=.4)
    def piel(z):
        pa = z.es('panza'); f = fbm(z.V, 13, 4); seg = np.abs(((z.z * 15) % 1) - .5) * 2; g = st(.85, 1, seg) * pa; C = mez(col('#4f7a1e'), col('#a8c640'), f); C = mez(C, col('#e2c25a'), pa * st(-.1, -.5, z.z) * .8); C = mez(C, col('#d8e08a'), g * .6); T_ = z.es('torax'); C = mez(C, col('#6d8a24'), T_ * st(.55, .7, fbm(z.V, 26, 3, 5)) * .6); ma = st(.012, .008, np.hypot(z.x, z.y - N[1] - .012)) * (z.z > N[2] + .03); C = mez(C, col('#c8402a'), ma); return dict(h=-g * .005 + (f - .5) * .003, col=C, rug=.45, tra=.25)
    def hoz_(z): f = fbm(z.V, 20, 4); e = st(.75, .98, np.abs(sin(z.a))) * st(.1, .25, z.t); rr = sin(z.t * 60 + 8 * f); return dict(h=(f - .5) * .003 + .0006 * rr, col=mez(mez(col('#6a7a28'), col('#c8a43a'), st(.05, .4, z.t)) * (.7 + .5 * f)[:, None], col('#fbf3d2'), e), rug=.4 - .25 * e)
    return c, piel, dict(pata=quitina('#5a7a22', '#a9b848', .4), antena=liso('#5a7a22', '#c8a43a'), hoz=hoz_, espina=liso('#8a7a2a', '#f4e6b0', rug=.3), ala=hoja_pinta('#6f8f2a', '#e6c452', '#fff0b0'), grano=lambda z: dict(col=mez(col('#b98a2a'), col('#f6dc8a'), z.t), rug=.5))

@especie
def polvela():
    """Polilla candelabro: cuerpo de cera que escurre, antenas de pabilo encendido y ojos falsos en las alas para verse grande."""
    y = .6; c = Cuerpo('polvela', 'polilla', k=.03, celda=.003, tinte=.01, barniz=.2, pelo=1); c.hueso('body', (0, y, 0)); c.hueso('head', (0, y + .06, .13), 'body'); c.hueso('tail1', (0, y - .03, -.08), 'body')
    c.p('body', (0, y + .02, .06), (0, y, -.05), .095, .085, z='felpa'); c.p('body', (0, y + .06, .1), r=.075, e=(1.25, .8, .8), z='cuello'); c.p('head', (0, y + .06, .16), r=.062, e=(1.08, .95, 1), k=.015, z='cara')
    for i in range(6): t = i / 5; c.p('tail1', (0, y - .03 - .1 * t, -.09 - .22 * t), (0, y - .045 - .1 * t, -.12 - .22 * t), .078 - .045 * t, .07 - .045 * t, k=.006, z='cera'); 
    for i in range(9): a = i * 2.4; t = (i % 5) / 5; p = A(cos(a) * (.07 - .035 * t), y - .06 - .1 * t, -.1 - .2 * t); c.p('tail1', p, p - (0, .03 + .035 * ((i * 7) % 3) / 2, 0), .011, .014, k=.012, z='cera')
    antena(c, [(.022, y + .11, .19), (.06, y + .22, .23), (.13, y + .31, .22)], .006, peine=.05); 
    c.tubo('head', [(.13, y + .3, .22), (.135, y + .33, .218), (.132, y + .375, .215), (.145, y + .43, .21)], [.006, .019, .014, .0006], z='flama', m=True, n=(36, 18), low=(6, 6))
    for i, zz in enumerate((.09, .04, -.01)): c.tubo('body', [(.045, y - .05, zz), (.1, y - .12, zz + .03), (.08, y - .2, zz + .05), (.095, y - .235, zz + .075)], [.011, .009, .006, .003], z='pata', m=True, n=(40, 10), low=(6, 4))
    c.pareja('ala', (.06, y + .06, .04), 'body'); c.pareja('alb', (.055, y + .03, -.03), 'body')
    def ala(a0, a1, R, p): 
        def g(u, v): a = a0 + (a1 - a0) * u; r = R(u) * v; return np.stack([p[0] + cos(a) * r, p[1] + sin(v * pi * .7) * .05 * (.4 + .6 * sin(u * pi)) + .006 * np.abs(sin(u * 26)) * v, p[2] + sin(a) * r], 1)
        return g
    fe = lambda u, n: .014 * np.abs(sin(u * pi * n)); c.hoja('alaL', ala(1.0, -.42, lambda u: .62 * (.72 + .5 * sin(np.clip(u * 1.1, 0, 1) * pi) ** .9 - .28 * u) + fe(u, 9), (.06, y + .06, .04)), z='ala', m=True, n=(150, 110), low=(12, 5)); c.hoja('albL', ala(.1, -1.45, lambda u: .4 * (.7 + .42 * sin(u * pi)) + .13 * np.exp(-((u - .8) / .07) ** 2) + fe(u, 7), (.055, y + .03, -.03)), z='alb', m=True, n=(130, 90), low=(11, 5))
    c.ojo((0, y + .065, .175), (.8, .2, .55), .032, c='#40140a', pw=.3, iris=.95, blanco='#1a0a08', hunde=.4, mira=.4, parpado=False)
    def piel(z):
        fe_, ce, cu, ca = z.es('felpa'), z.es('cera'), z.es('cuello'), z.es('cara'); f = fbm(z.V, 16, 4); cl = cresta(z.V * (1, .4, .5), 26, 3); C = mez(col('#7a4420'), col('#e0a45a'), f * .7 + .3 * cl); C = mez(C, col('#fff0cf') * (.8 + .3 * f)[:, None], cu); C = mez(C, mez(col('#e8c98a'), col('#fff6dc'), f), ce); C = mez(C, col('#c9703a'), ce * st(.8, .98, np.abs(((z.z * 23) % 1) - .5) * 2) * .5); C = mez(C, col('#5a2c18'), ca * .8); return dict(h=(1 - ce) * (cl - .5) * .012 + ce * (f - .5) * .004, col=C, rug=.85 - .5 * ce, tra=ce, pelo=(fe_ * .55 + cu * 1.1 + ca * .12) * .034)
    def al(cx, cy, R, base, rad):
        def g(z):
            u, v = z.t, z.a; f = fbm(np.stack([u * 6, v * 4, u * 0], 1), 2, 4, 3); ner = st(.14, .04, np.abs(sin(u * 26))) ; q = np.hypot((u - cx) * 1.5, v - cy) / R; w = v + .06 * sin(u * 30) * v; C = mez(col('#5a2a14'), col(base), st(.1, .7, w) * (.6 + .6 * f)); C = mez(C, col('#2a120c'), st(.05, .02, np.abs(w - .48)) * .8); C = mez(C, col('#ffe0a0'), st(.03, .015, np.abs(w - .54)) * .8); C = mez(C, col('#2a120c'), st(.86, .95, w)); C = mez(C, col('#ff9a3a'), st(.03, .02, np.abs(w - .9)) * st(.4, .2, np.abs(sin(u * 34)))); C = mez(C, col('#2a120c'), ner * .35)
            for r0, h in ((1, '#1a0c0a'), (.82, '#ffb03a'), (.58, '#1a0c0a'), (.34, '#ff5a1e'), (.16, '#fff0c0')): C = mez(C, col(h), st(r0, r0 - .06, q))
            return dict(h=ner * .002, col=C, rug=.75, tra=.7, luz=st(.36, .28, q) * .45)
        return g
    return c, piel, dict(ala=al(.45, .68, .15, '#e08a34', 1), alb=al(.42, .62, .13, '#d8702a', 1), antena=liso('#4a2412', '#8a5228'), pata=liso('#3a1c10', '#6a3a1c'), flama=lambda z: dict(col=mez(mez(col('#4a7aff'), col('#ffb02a'), st(.05, .3, z.t)), col('#fff2b0'), st(.3, .7, z.t)), luz=1., rug=.5))

@especie
def caracuarzo():
    """Caracol geoda: por fuera es una piedra cualquiera; la boca de la concha está abierta y adentro crece la amatista."""
    c = Cuerpo('caracuarzo', 'caracol', k=.03, celda=.0032, tinte=.01, barniz=.6); c.hueso('body', (0, .08, 0)); c.hueso('neck', (0, .12, .2), 'body'); c.hueso('head', (0, .22, .36), 'neck'); c.hueso('shell', (0, .18, -.05), 'body'); c.hueso('tail1', (0, .06, -.3), 'body')
    c.p('body', (0, .065, .18), (0, .06, -.28), .11, .09, e=(1.05, .72, 1), z='pie'); c.p('tail1', (0, .05, -.28), (0, .018, -.62), .085, .012, e=(1.1, .7, 1), z='pie'); c.p('body', (0, .02, .2), (0, .018, -.4), .135, .07, e=(1.1, .16, 1), z='suela', k=.02); c.p('neck', (0, .09, .17), (0, .21, .35), .098, .076, z='pie'); c.p('head', (0, .225, .36), (0, .205, .45), .08, .06, e=(1, .92, 1), z='pie'); c.p('head', (.028, .17, .48), (.04, .125, .535), .02, .013, m=True, k=.02, z='pie'); c.p('head', (0, .185, .5), r=.03, e=(1.4, .3, .8), menos=True, k=.01)
    # concha en espiral, abierta por delante
    for i in range(46): t = i / 45; a = 1.0 + t * 3.1 * pi; R = .215 * (1 - t) ** .95 + .008; r = .165 * (1 - t) ** .85 + .012; p = A((.0 + .05 * t), .32 + sin(a - pi * .5) * R, -.075 + cos(a - pi * .5) * R); c.p('shell', p, r=r, e=(1.02, 1, 1), k=.006, z='concha')
    G = A(-.0, .4, -.0); c.p('shell', (.15, .345, -.07), r=.135, e=(.62, 1, 1.05), menos=True, k=.012, z='geoda')
    rr = np.random.RandomState(3)
    for i in range(40): 
        th = i * 2.4; rad = .112 * np.sqrt((i + .5) / 40); p = A(.066 + rad * .1, .345 + sin(th) * rad, -.07 + cos(th) * rad * 1.05); d = A(1, -(sin(th)) * rad * 4, -(cos(th)) * rad * 4); d /= np.linalg.norm(d); l = (.05 + .075 * rr.rand()) * (1.2 - rad * 4); c.tubo('shell', [p - d * .02, p + d * l * .72, p + d * l], [.0165, .0145, .001], z='amatista', n=(20, 6), low=(3, 5))
    for i, (x, yy, zz, l, dx) in enumerate(((-.03, .59, -.09, .15, -.1), (.03, .585, -.13, .11, .25), (-.08, .56, -.16, .12, -.5), (-.02, .56, .03, .09, 0), (-.1, .5, -.0, .08, -.8))): p = c.superficie((x, .4, zz), (x * 2, 1, 0)); d = A(dx, 1, -.25); d /= np.linalg.norm(d); c.tubo('shell', [p - d * .03, p + d * l * .75, p + d * l], [.03, .026, .001], z='amatista', n=(24, 6), low=(3, 6))
    for s in (1, -1): c.tubo('head', [(.03 * s, .27, .4), (.052 * s, .36, .43), (.07 * s, .425, .45)], [.018, .012, .015], z='tentaculo', n=(40, 14), low=(6, 6))
    c.ojo((.071, .438, .455), (.2, .1, 1), .025, c='#b98aff', pw=.45, iris=.85, fijo=True, hunde=0, mira=.2, parpado=False)
    def piel(z):
        co = z.es('concha'); f = fbm(z.V, 10, 5); d, b, i = celdas(z.V * (1, 1.3, .7), 44, 3); g = st(.45, .12, d); pf = 1 - co; w = z.V - A(0, .32, -.075); an = np.arctan2(w[:, 1], w[:, 2]); rd = np.hypot(w[:, 1], w[:, 2]); an_ = sin(an * 34 + rd * 60); d2, b2, i2 = celdas(z.V, 13, 8); de = st(.13, .1, np.sqrt(((z.x - .15) / .62) ** 2 + (z.y - .345) ** 2 + ((z.z + .07) / 1.05) ** 2) - .012 + 0 * z.x); bo = st(.02, .004, np.abs(np.sqrt(((z.x - .15) / .62) ** 2 + (z.y - .345) ** 2 + ((z.z + .07) / 1.05) ** 2) - .15)) * co * (z.x > .06)
        C = mez(col('#6a5f66'), col('#cbbfb4'), g * .5 + f * .5); C = mez(C, col('#efe4d6'), z.es('suela') * .7); mo = st(.55, .62, fbm(z.V, 15, 3, 9)); C = mez(C, col('#7a5a8a'), mo * .35); S = mez(col('#4d4a48'), col('#a39a8c'), f * .8 + .12 * an_) * (.75 + .4 * i2)[:, None]; mu, hm, cm = musgo(z, 8, -.06); S = mez(S, cm, mu * .8); S = mez(S, col('#4a2a7a'), de); S = mez(S, col('#efe6f6'), bo * .9); C = mez(C, S, co); ra = st(.006, .003, np.abs(z.x)) * pf * (z.z > .3) * 0
        return dict(h=pf * g * .0055 + co * ((1 - de) * ((f - .5) * .018 + .0022 * an_ + st(0, .08, b2) * .004) + hm * .6 * (1 - de)), col=C, rug=.35 * pf + co * (.85 - .5 * de), tra=.4 * pf, luz=de * .12)
    return c, piel, dict(amatista=lambda z: dict(h=.002 * (fbm(z.V, 50, 2) - .5), col=mez(mez(col('#3d1a78'), col('#a266e8'), z.t), col('#f2dcff'), st(.7, 1, z.t)), rug=.08, tra=1, luz=.1 + .22 * z.t), tentaculo=liso('#8a7d82', '#cdbfc0', rug=.35, tra=.4))
