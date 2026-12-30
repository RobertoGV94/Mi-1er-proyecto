from comunes import *

def pluma(p, d, n, l, w, cae=.22, punta=.5):
    p, d, n = A(*p), A(*d), A(*n); d = d / np.linalg.norm(d); n = n - d * (n @ d); n /= np.linalg.norm(n); s = np.cross(d, n)
    return lambda u, v: p + np.outer(u * l, d) + np.outer((v - .5) * 2 * w * np.sin(np.clip(u * .9 + .1, 0, 1) * pi) ** punta, s) + np.outer((.25 - (v - .5) ** 2) * w * .7 - u ** 2 * l * cae, n)
def pluma_pinta(a, b, bandas=5, punta=None):
    def g(z): v = np.abs(z.a - .5); f = fbm(z.V, 40, 3); ba = st(-.1, .35, sin((z.t + v * .25) * bandas * 2 * pi)); C = mez(col(a), col(b), ba * (.35 + v)); C = mez(C, col(b), st(.05, .02, v) * .8); C = C if punta is None else mez(C, col(punta), st(.86, .93, z.t)); return dict(h=st(.05, 0, v) * .003 + .0008 * sin((z.t * 90 - v * 60)), col=C * (.75 + .5 * f)[:, None], rug=.7, tra=.3)
    return g
def plumon(z, eje, f=30, largo=1.7):
    """Plumas chicas encimadas alrededor de un eje vertical."""
    w = z.V - A(*eje); a = np.arctan2(w[:, 0], w[:, 2]); X = -z.y * f; Y = a * f * .16 * largo; bd = np.full(z.n, 9.); k = np.zeros(z.n); ok = np.zeros(z.n, bool); e = np.zeros(z.n)
    for j in (2, 1, 0): r = np.ceil(X) - 1 - j; o = .5 * (np.abs(r) % 2); cy = np.floor(Y - o) + o + .5; dx = X - r; dy = (Y - cy) * 1.55; d = np.hypot(np.maximum(dx - .9, 0) / 1.15, dy); m = (~ok) & (d < 1.); d = np.maximum(d, .3 + .4 * (dx < .9) * 0); bd = np.where(m, d, bd); e = np.where(m, dy, e); q = np.sin(r * 12.9 + cy * 78.2) * 43758.5; k = np.where(m, q - np.floor(q), k); ok |= m
    return np.where(ok, bd, 1.05), k, e

def _buho(id, R, H, hr, celda, **o):
    c = Cuerpo(id, 'bird', k=R * .3, celda=celda, tinte=.012, barniz=0, **o); by = H + R * 1.15; D = A(0, by + R * .9 + .3 * .6, R * .18); W = A(R * .82, by + R * .55, 0)
    c.hueso('body', (0, by, 0)); c.hueso('neck', (0, by + R * .6, 0), 'body'); c.hueso('head', D - (0, hr * .5, 0), 'neck'); c.hueso('tail1', (0, by - R * .5, -R * .7), 'body'); c.pareja('ear', D + (hr * .5, hr * .7, 0), 'head'); c.pareja('wing', W, 'body'); c.pareja('wing2', W + (R * .3, -R * 1.1, -R * .25), 'wingL'); c.pareja('leg', (R * .42, by - R * .8, 0), 'root')
    c.p('body', (0, by + R * .45, .02), (0, by - R * .35, -R * .1), R * .88, R, z='pecho'); c.p('body', (0, by + R * .3, R * .3), (0, by - R * .4, R * .18), R * .72, R * .82, z='pecho'); c.p('neck', (0, by + R * .6, 0), D, R * .8, hr * .88, z='cabeza'); c.p('head', D, r=hr, e=(1.12, .94, .95), z='cabeza'); c.p('tail1', (0, by - R * .55, -R * .75), (0, by - R * .85, -R * 1.2), R * .36, R * .2, z='pecho')
    c.p('legL', (R * .42, by - R * .8, .02), (R * .45, .07, .03), R * .36, R * .15, m=True, z='calza')
    for an in (-.45, .1, .6): f = A(R * .45, .045, .03); t = f + A(sin(an) * R * .4, -.02, cos(an) * R * .42); c.p('legL', f, t, .024 * R / .23, .017 * R / .23, m=True, k=.015, z='dedo'); c.tubo('legL', [t - (0, 0, .005), t + A(sin(an), .1, cos(an)) * R * .14, t + A(sin(an) * R * .22, -.02, cos(an) * R * .22)], [.014 * R / .23, .011 * R / .23, .001], z='garra', m=True, n=(16, 10), low=(3, 5))
    return c, by, D, W
def _plumas(c, R, by, D, W, hr, ala, cola, n1=9, z1='remera', z2='cobertera'):
    w, e = W, W + A(R * .3, -R * 1.1, -R * .25); out = A(1, .15, .1)
    for i in range(n1): t = i / (n1 - 1); c.hoja('wing2L', pluma(e + (R * .1 - t * R * .12, R * .35 - t * R * .5, R * .45 - t * R * 1.1), (-.1, -1, -.5 - t * .55), out, R * ala * (1.15 + .35 * t), R * .24), z=z1, m=True, n=(44, 20), low=(5, 2))
    for r in range(3):
        for i in range(6): t = i / 5; c.hoja('wingL', pluma(w + (R * (.1 + .1 * r) + .015, R * (.18 - r * .4), R * (.5 - t * 1.05)), (.12, -1, -.3 - t * .4), out, R * (.92 - r * .04), R * .26), z=z2, m=True, n=(36, 18), low=(4, 2))
    for i in range(-3, 4): c.hoja('tail1', pluma((i * R * .1, by - R * .55, -R * .8), (i * .1, -.8, -1), (0, 1, -.6), R * cola, R * .2), z=z1, n=(44, 18), low=(5, 2))

@especie
def plumbra():
    """Polluelo de luna: la cara es una luna creciente, un penacho parado y el otro caído. Mira fijo porque ve poco."""
    R, H, hr = .21, .11, .245; c, by, D, W = _buho('plumbra', R, H, hr, .0034, pelo=1)
    _plumas(c, R, by, D, W, hr, .9, 1.0, 6)
    c.p('head', D + (.095, .01, .185), r=.105, e=(1, 1.05, .5), m=True, k=.03, z='disco'); c.p('head', D + (0, .09, .19), (0, D[1] - .01, D[2] + .235), .03, .024, k=.03, z='disco'); c.tubo('head', [D + (0, -.005, .235), D + (0, -.02, .28), D + (0, -.075, .272)], [.03, .022, .002], z='pico', n=(40, 18), low=(5, 6))
    for s, inc in ((1, (.5, 1, -.2)), (-1, (-1, .12, -.1))):
        for j in range(4): c.hoja('ear' + 'LR'[s < 0], pluma(D + (s * (.12 + j * .02), .17 - j * .01, .06 - j * .03), A(*inc) + (0, 0, -j * .18), (0, .2, 1), .19 - .025 * j, .03), z='penacho', n=(40, 16), low=(5, 2))
    c.ojo(D + (.097, .012, .215), (.28, .04, 1), .067, c='#ffc02e', pw=.42, iris=.86, fijo=True, hunde=.25, mira=.55)
    def piel(z):
        pe, ca, di, cz, de = (z.es(q) for q in ('pecho', 'cabeza', 'disco', 'calza', 'dedo')); d, k, e = plumon(z, (0, 0, 0), 30); g = st(1.05, .3, d); f = fbm(z.V, 15, 4); C = mez(col('#4a4258'), col('#8f86a4'), f * .5 + k * .4 + .2 * g); C = mez(C, mez(col('#a79db4'), col('#ece6ee'), .4 * k + .6 * f) * (.75 + .3 * g)[:, None], pe * st(-.3, .5, z.N[:, 2])); w = z.V - D; luna = st(.0, .05, w[:, 0] * .0 + .01 + di * .6 - .3); Dc = mez(col('#f6f1e2'), col('#cfc6da'), st(.05, .14, np.hypot(np.abs(w[:, 0]) - .095, w[:, 1]))); C = mez(C, Dc, luna); m = st(.0, .035, w[:, 0] + .035 + .5 * w[:, 1] ** 2) * 0; C = mez(C, col('#2c2540'), luna * st(.02, -.015, w[:, 0] + .02 - 6 * (w[:, 1] - .0) ** 2 * .6) * .88); C = mez(C, col('#d8a24a'), de)
        an = np.arctan2(w[:, 1], np.abs(w[:, 0]) - .095); return dict(h=(g * .006 + .001 * sin(e * 26)) * (pe + ca) * (1 - luna) + luna * .0018 * sin(an * 30) + cz * (f - .5) * .008, col=C, rug=.85 - .35 * de, pelo=.012 * (pe + ca * .8 + cz) * (1 - luna))
    return c, piel, dict(garra=NEGRO, pico=liso('#3a3038', '#8a7a68', rug=.35), remera=pluma_pinta('#3a3348', '#a89fba', 4), cobertera=pluma_pinta('#5a5270', '#c9c1d6', 3), penacho=pluma_pinta('#2c2540', '#8f86a4', 3))
@especie
def noctalar():
    """Búho del eclipse: un aro de plumas le rodea la cabeza como corona de sol tapado; las alas cierran como capa."""
    R, H, hr = .27, .24, .2; c, by, D, W = _buho('noctalar', R, H, hr, .004); _plumas(c, R, by, D, W, hr, 1.75, 1.9, 9)
    c.p('head', D + (.078, .01, .15), r=.09, e=(1, 1.05, .5), m=True, k=.03, z='disco'); c.p('head', D + (0, .1, .13), D + (0, .0, .19), .03, .022, k=.03, z='disco'); c.p('head', D + (.03, .075, .185), D + (.14, .13, .11), .02, .012, m=True, k=.012, z='ceja'); c.tubo('head', [D + (0, -.0, .19), D + (0, -.012, .24), D + (0, -.08, .235)], [.028, .021, .001], z='pico', n=(44, 18), low=(5, 6))
    for i in range(23):  # corona de eclipse
        a = (i / 22 - .5) * 4.7; l = .2 + .1 * (i % 2) + .05 * cos(a); d = A(sin(a), cos(a), -.18); c.hoja('head', pluma(D + d * (hr * .82) + (0, 0, -.03), d, (0, 0, 1), l, .036, -.12, .6), z='corona', n=(50, 16), low=(5, 2))
    for s in (1, -1):
        for j in range(3): c.hoja('ear' + 'LR'[s < 0], pluma(D + (s * (.075 + j * .025), .13 - j * .01, .1 - j * .03), (s * (.9 + .2 * j), 1, -.5), (0, .2, 1), .24 - .03 * j, .03), z='penacho', n=(44, 16), low=(5, 2))
    c.ojo(D + (.08, .008, .186), (.3, .03, 1), .046, c='#ffb02a', pw=.3, iris=.85, luz=.55, fijo=True, hunde=.2, mira=.5)
    def piel(z):
        pe, ca, di, cz, de, ce = (z.es(q) for q in ('pecho', 'cabeza', 'disco', 'calza', 'dedo', 'ceja')); d, k, e = plumon(z, (0, 0, 0), 24); g = st(1.05, .3, d); f = fbm(z.V, 12, 4); C = mez(col('#17121f'), col('#4a3f60'), f * .5 + k * .3 + .25 * g); fr = pe * st(0, .6, z.N[:, 2]); C = mez(C, mez(col('#2a2238'), col('#9a86b8'), st(.35, .6, d) * .8 + .2 * k), fr * .85); C = mez(C, col('#f0d8a8'), fr * st(.12, .05, np.abs(d - .72)) * .5); w = z.V - D; lu = st(.35, .6, di); r = np.hypot(np.abs(w[:, 0]) - .078, w[:, 1]); C = mez(C, mez(col('#120c18'), col('#6d5a8c'), st(.04, .1, r)), lu); C = mez(C, col('#ffb84a'), lu * st(.012, .004, np.abs(r - .092)) * .9); C = mez(C, col('#e8d8f4'), ce * .85); C = mez(C, col('#5a4a3a'), de); an = np.arctan2(w[:, 1], np.abs(w[:, 0]) - .078)
        return dict(h=(g * .0075 + .001 * sin(e * 26)) * (pe + ca) * (1 - lu) + lu * .0018 * sin(an * 30) + cz * (cresta(z.V * (1, .4, 1), 22, 3) - .5) * .012, col=C, rug=.75, luz=lu * st(.012, .004, np.abs(r - .092)) * .35, pelo=.006 * (pe + ca) * (1 - lu) + .012 * cz)
    def corona(z): v = np.abs(z.a - .5); f = fbm(z.V, 30, 3); return dict(h=.0008 * sin(z.t * 90 - v * 60) + st(.05, 0, v) * .002, col=mez(mez(col('#1a1024'), col('#c8502a'), st(.25, .6, z.t)), col('#ffd27a'), st(.62, .95, z.t)) * (.8 + .4 * f)[:, None], rug=.6, luz=st(.45, .95, z.t) * .4, tra=.5)
    return c, piel, dict(garra=NEGRO, pico=liso('#1c1620', '#6a5a4a', rug=.3), remera=pluma_pinta('#120d1a', '#54476e', 5, '#e8a04a'), cobertera=pluma_pinta('#1c1528', '#6a5a88', 3), penacho=pluma_pinta('#120d1a', '#54476e', 3), corona=corona)

def _patas4(c, L, H, lx, by, R, lr, pz, zf, zt, pez=None):
    """Patas de mamífero con codo, corvejón y dedos (o pezuña)."""
    a, e, m, f = A(lx, by - R * .1, zf), A(lx * 1.06, H * .56, zf - .05), A(lx * 1.02, H * .22, zf + .005), A(lx * 1.02, pz, zf + .015); c.pareja('arm', a, 'body'); c.pareja('fore', e, 'armL')
    c.p('armL', a, e, lr * 1.9, lr * 1.15, m=True, z='pata'); c.p('armL', a + (.01, .02, -.02), (a + e) / 2, lr * 1.7, lr * 1.3, m=True, z='pata'); c.p('foreL', e, m, lr * 1.15, lr * .74, m=True, z='pata'); c.p('foreL', m, f, lr * .8, lr * .7, m=True, z='caña'); c.p('foreL', m, r=lr * .86, m=True, k=.02, z='caña')
    a2, r2, j2, f2 = A(lx * .95, by - R * .1, zt), A(lx * 1.12, H * .62, zt + .09), A(lx * 1.05, H * .33, zt - .09), A(lx * 1.03, pz, zt - .03); c.pareja('leg', a2, 'body'); c.pareja('shin', r2, 'legL'); c.p('legL', a2, r2, lr * 2.5, lr * 1.45, m=True, z='pata'); c.p('legL', a2 + (0, 0, -.03), a2 * .4 + r2 * .6 + (0, 0, -.035), lr * 2.1, lr * 1.5, m=True, z='pata'); c.p('shinL', r2, j2, lr * 1.4, lr * .76, m=True, z='pata'); c.p('shinL', j2, f2, lr * .8, lr * .68, m=True, z='caña'); c.p('shinL', j2 + (0, .01, -.012), r=lr * .72, m=True, k=.015, z='caña')
    for b, q in (('foreL', f), ('shinL', f2)):
        if pez:
            for s in (-1, 1): c.tubo(b, [q + (s * pz * .32, .012, .0), q + (s * pz * .36, -pz * .5, pz * .35), q + (s * pz * .4, -pz + .004, pz * .75)], [pz * .42, pz * .5, pz * .52], z='pezuña', m=True, n=(24, 18), low=(3, 7))
            c.p(b, q + (0, .02, -.01), r=lr * .85, m=True, k=.015, z='caña')
        else:
            c.p(b, q - (0, pz * .3, 0), q + (0, -pz * .4, pz * .7), pz * .82, pz * .72, m=True, k=.02, z='garra_')
            for i in range(4): x = (i - 1.5) * pz * .42; t = q + A(x, -pz * .55, pz * (1.15 if i in (1, 2) else .9)); c.p(b, t, r=pz * .33, e=(.9, .95, 1.25), m=True, k=.008, z='garra_'); c.tubo(b, [t + (0, .0, pz * .25), t + (0, .004, pz * .5), t + (0, -pz * .18, pz * .72)], [pz * .14, pz * .12, .001], z='garra', m=True, n=(14, 8), low=(3, 4))
@especie
def lobrumo():
    """Lobo de bruma: máscara de hueso pintada en la cara y una melena que no termina, se deshace en humo. Ojos sin pupila."""
    L, H, R = .74, .5, .2; by = H + R * .5; c = Cuerpo('lobrumo', 'quad', k=.06, celda=.0044, tinte=.012, barniz=0, pelo=1); N = A(0, by + .1, .32); D = A(0, by + .29, .5)
    c.hueso('body', (0, by, 0)); c.hueso('neck', N, 'body'); c.hueso('head', D - (0, .04, .04), 'neck'); T = [A(0, by + .04, -.36), A(0, by - .02, -.58), A(0, by - .16, -.8)]; c.hueso('tail1', T[0], 'body'); c.hueso('tail2', T[1], 'tail1')
    c.p('body', (0, by - .01, .22), (0, by + .0, .02), .2, .175, e=(.86, 1.12, 1)); c.p('body', (0, by, .02), (0, by + .03, -.28), .17, .15, e=(.86, 1, 1)); c.p('body', (0, by + .13, .2), (0, by + .1, -.25), .07, .07); c.p('body', (0, by - .13, .24), r=.1, e=(.9, 1, 1)); c.p('neck', N - (0, .03, .06), D, .16, .11, e=(.9, 1.1, 1), z='melena'); c.p('neck', N + (0, .1, -.12), D + (0, .06, -.08), .11, .08, z='melena')
    c.p('head', D, D + (0, .005, .05), .108, .098, e=(1.02, .95, 1), z='cara'); c.p('head', D + (0, -.012, .1), D + (0, -.04, .26), .062, .04, e=(.95, .9, 1), k=.035, z='cara'); c.p('head', D + (0, .014, .09), D + (0, -.016, .25), .034, .022, k=.03, z='cara'); c.p('head', D + (0, -.065, .06), D + (0, -.075, .225), .045, .026, e=(1, .7, 1), k=.008, z='cara'); c.p('head', D + (.06, -.03, .06), r=.05, m=True, z='cara'); c.p('head', D + (.045, .042, .085), D + (.075, .055, .055), .02, .018, m=True, k=.02, z='cara'); c.p('head', D + (0, -.024, .283), r=.021, e=(1.2, .85, .8), k=.012, z='nariz')
    c.pareja('ear', D + (.055, .085, -.02), 'head'); c.p('earL', D + (.055, .08, -.02), D + (.085, .225, -.045), .045, .006, e=(1, 1, .5), m=True, k=.025, z='oreja'); c.p('earL', D + (.062, .1, .01), D + (.083, .185, -.018), .024, .003, e=(1, 1, .8), m=True, menos=True, k=.01)
    c.p('tail1', T[0], T[1], .06, .085, z='melena'); c.p('tail2', T[1], T[2], .085, .02, z='melena'); _patas4(c, L, H, .115, by, R, .047, .05, .24, -.25)
    rr = np.random.RandomState(9)
    for i in range(54):  # jirones de humo de la melena, cada uno a su aire
        t = rr.rand(); s_ = rr.rand() * 2 - 1; an = s_ * 2.1; ra = .13 - .035 * t; p = N * (1 - t) + D * t + A(sin(an) * ra, cos(an) * ra * .95, -.07 - .03 * t); l = (.13 + .2 * rr.rand()) * (1.1 - .35 * abs(s_)); w = (rr.rand(3) - .5) * .5; o = A(sin(an) * .55, cos(an) * .45 + .1, -.95) + w * .5; o2 = o * (.5, .3, 1.2) + A(w[1] * .5, .28, -.1); r_ = .02 + .016 * rr.rand(); c.tubo('neck', [p - o * .03, p + o * l * .4, p + o * l * .75 + o2 * l * .2, p + o * l + o2 * l * .75], [r_, r_ * .95, r_ * .55, .001], z='humo', n=(34, 12), low=(4, 4))
    for i in range(9): p = T[1] + A(sin(i * 2.4) * .05, .03 * cos(i * 2.4), -.03 * i * .6); c.tubo('tail2', [p, p + (sin(i) * .06, .05, -.12), p + (sin(i) * .03, .14, -.24), p + (sin(i) * -.03, .17, -.36)], [.035, .034, .02, .001], z='humo', n=(34, 12), low=(5, 4))
    dientes(c, D + (0, 0, .1), D + (0, 0, .27), .034, D[1] - .052, 5, .0055, .02, prof=.6); c.ojo(D + (0, .02, .06), (.62, .14, .78), .021, c='#c79aff', pw=.01, iris=.95, luz=1.1, hunde=.4, mira=.3)
    def piel(z):
        ca, me, ore, na, cn, ga = (z.es(q) for q in ('cara', 'melena', 'oreja', 'nariz', 'caña', 'garra_')); f = fbm(z.V, 9, 4); cl = cresta(z.V * (1, .45, .4), 24, 3, 2); C = mez(col('#1f1c2b'), col('#5b566e'), f * .55 + cl * .35); C = mez(C, col('#8c86a4'), st(-.2, -.8, z.N[:, 1]) * .5); C = mez(C, col('#0f0d16'), np.clip(me * .7 + cn * .75 + ga * .8, 0, 1)); w = z.V - D; x, yy, zz = np.abs(w[:, 0]), w[:, 1], w[:, 2]
        ma = ca * st(-.005, .03, zz + yy * .3); ho = st(.03, .022, np.hypot((x - .062) * .9, (yy - .024) * 1.25)); fr = st(.006, .002, np.abs(x - .012 - .25 * (yy - .03))) * st(.035, .05, yy) + st(.0045, .002, np.abs(((zz * 42) % 1) - .5) / 42) * st(-.03, -.04, yy) * st(.12, .14, zz) * (yy > -.07); M = mez(col('#d9d2c4'), col('#fbf7ea'), f); M = mez(M, col('#17121f'), np.clip(ho + fr, 0, 1)); C = mez(C, M, ma); C = mez(C, col('#08070a'), na)
        ln = .05 * (1 - np.clip(ca + ore + cn + ga + na, 0, 1)) + me * .05; return dict(h=(cl - .5) * .013 * (1 - ca) * (1 - .6 * cn), col=C, rug=.85 - .6 * na, pelo=ln * (1 - ca) + .012 * ore + .008 * ca * (1 - ma))
    return c, piel, dict(garra=NEGRO, diente=MARFIL, humo=lambda z: dict(col=mez(mez(col('#0f0d16'), col('#4a3f70'), st(.1, .6, z.t)), col('#b69cf0'), st(.6, 1, z.t)), rug=.9, luz=st(.45, 1, z.t) * .22, tra=.8))

@especie
def cervastro():
    """El primer amanecer quedó atrapado entre sus astas: crecen en círculo alrededor de un sol. Barba de viejo, patas de invierno."""
    L, H, R = .82, .82, .23; by = H + R * .5; c = Cuerpo('cervastro', 'quad', k=.07, celda=.0056, tinte=.014, barniz=0, pelo=1); N = A(0, by + .13, .37); D = A(0, by + .56, .6)
    c.hueso('body', (0, by, 0)); c.hueso('neck', N, 'body'); c.hueso('head', D - (0, .04, .05), 'neck'); T = [A(0, by + .1, -.45), A(0, by + .08, -.53), A(0, by - .0, -.6)]; c.hueso('tail1', T[0], 'body'); c.hueso('tail2', T[1], 'tail1')
    c.p('body', (0, by - .01, .27), (0, by, .02), .235, .205, e=(.84, 1.1, 1)); c.p('body', (0, by, .02), (0, by + .035, -.33), .2, .185, e=(.86, 1, 1)); c.p('body', (0, by + .15, .22), (0, by + .13, -.28), .08, .09); c.p('neck', N - (0, .05, .08), D - (0, .03, .04), .2, .105, e=(.84, 1.1, 1), z='melena'); c.p('neck', N + (0, -.1, .05), D + (0, -.2, -.02), .12, .08, z='melena')
    c.p('head', D, D + (0, -.005, .07), .1, .088, e=(.98, .98, 1), z='cara'); c.p('head', D + (0, -.02, .1), D + (0, -.085, .32), .068, .046, e=(.9, .95, 1), k=.05, z='cara'); c.p('head', D + (0, -.075, .08), D + (0, -.115, .28), .045, .032, e=(.9, .8, 1), k=.012, z='cara'); c.p('head', D + (.05, .035, .085), D + (.07, .03, .05), .024, .022, m=True, k=.02, z='cara'); c.p('head', D + (0, -.072, .345), r=.034, e=(1.15, .85, .7), k=.015, z='nariz'); c.p('head', D + (.019, -.07, .374), r=.009, m=True, menos=True, k=.006)
    c.pareja('ear', D + (.075, .04, -.03), 'head'); c.p('earL', D + (.07, .04, -.03), D + (.17, .055, -.06), .025, .036, e=(1, 1, .6), m=True, k=.02, z='oreja'); c.p('earL', D + (.17, .055, -.06), D + (.245, .05, -.08), .036, .004, e=(1, 1, .6), m=True, k=.02, z='oreja'); c.p('tail1', T[0], T[1], .06, .055); c.p('tail2', T[1], T[2], .055, .02)
    _patas4(c, L, H, .125, by, R, .05, .055, .29, -.31, pez=1)
    # astas en círculo alrededor del sol
    B = D + A(.04, .09, .0); arco = [B, B + (.07, .1, -.05), B + (.27, .27, -.09), B + (.36, .5, -.06), B + (.28, .73, .0), B + (.1, .86, .05)]; c.tubo('head', arco, [.036, .033, .028, .023, .016, .002], z='asta', m=True, n=(200, 26), low=(18, 7)); Q = bez(arco, 40)
    for i, (l, dx, dy, dz) in enumerate(((.24, .25, .6, 1), (.2, 1, .35, .25), (.24, 1, .7, -.1), (.2, .9, 1, .2), (.17, .55, 1.2, .1), (.12, .1, 1, .2))): q = Q[5 + i * 6]; d = A(dx, dy, dz); d /= np.linalg.norm(d); c.tubo('head', [q, q + d * l * .5 + (.01, -.01, 0), q + d * l * .8 + (0, l * .08, 0), q + d * l + (0, l * .25, 0)], [.022, .017, .01, .001], z='asta', m=True, n=(60, 16), low=(6, 5))
    S = D + A(0, .55, -.03); c.tubo('head', [S - (0, 0, .016), S - (0, 0, .015), S + (0, 0, .015), S + (0, 0, .016)], [.001, .105, .105, .001], z='sol', n=(24, 80), low=(3, 18))
    for i in range(16): a = i / 16 * 2 * pi; l = .07 if i % 2 else .11; d = A(sin(a), cos(a), 0); c.tubo('head', [S + d * .122, S + d * (.122 + l * .5), S + d * (.122 + l)], [.011, .009, .001], z='sol', n=(14, 8), low=(2, 4))
    rr = np.random.RandomState(5)
    for i in range(34):  # barba y melena de escarcha
        t = rr.rand(); s = rr.rand() * 2 - 1; p = (N + A(0, -.12, .1)) * (1 - t) + (D + A(0, -.13, .1)) * t + A(s * .1, 0, -.05 * abs(s)); l = .16 + .2 * (1 - abs(s)) * rr.rand() + .08; c.tubo('neck' if t < .75 else 'head', [p + (0, .03, -.02), p + (s * .04, -l * .4, .03), p + (s * .05, -l * .8, .02), p + (s * .03, -l * 1.1, -.03)], [.022, .023, .014, .001], z='barba', n=(40, 10), low=(5, 4))
    c.ojo(D + (0, .012, .07), (.86, .08, .5), .024, c='#ffc860', pw=.26, iris=.95, luz=.45, hunde=.4, mira=.2)
    def piel(z):
        ca, me, ore, na, cn = (z.es(q) for q in ('cara', 'melena', 'oreja', 'nariz', 'caña')); f = fbm(z.V, 7, 4); cl = cresta(z.V * (1, .45, .4), 20, 3, 2); C = mez(col('#7f8ea6'), col('#dfe6ee'), f * .6 + cl * .3); C = mez(C, col('#f7f7f2'), np.clip(me + st(-.1, -.7, z.N[:, 1]) * .8, 0, 1) * .85); C = mez(C, col('#3b4660'), np.clip(cn, 0, 1) * .85); es = celdas(z.V, 17, 4); est = st(.12, .05, es[0]) * (es[2] > .5) * st(.1, .5, z.N[:, 1] + .3) * (1 - ca - me); C = mez(C, col('#ffe9b0'), np.clip(est, 0, 1)); w = z.V - D; ll = st(.016, .008, np.abs(w[:, 0])) * ca * st(.02, .06, w[:, 2]) * st(-.09, -.06, w[:, 1]); C = mez(C, col('#54607c'), ca * st(.02, .0, np.abs(w[:, 0]) * .0 + w[:, 1] + .03) * .5); C = mez(C, col('#ffd27a'), ll); C = mez(C, col('#1a1c26'), na)
        return dict(h=(cl - .5) * .014 * (1 - ca * .8) * (1 - .5 * cn), col=C, rug=.85 - .5 * na, luz=np.clip(est, 0, 1) * .4 + ll * .25, pelo=(.04 * (1 - np.clip(ca + cn + na, 0, 1)) + me * .045 + .01 * ca + .012 * cn) * (1 - na))
    def asta(z): f = cresta(np.stack([cos(z.a), sin(z.a), z.t * 3], 1), 4, 4); g = fbm(z.V, 14, 3); k = st(.35, 1, z.t); return dict(h=-.0045 * st(.6, .95, f) * (1 - z.t * .7), col=mez(mez(col('#5a4a3c'), col('#b8a68c'), g) * (1.15 - .5 * st(.6, .95, f))[:, None], col('#ffdf9a'), k * .8), rug=.5, luz=k * .35)
    return c, piel, dict(pezuña=liso('#2a2c36', '#565c70', rug=.35), asta=asta, sol=lambda z: dict(col=mez(col('#ff9a3a'), col('#fff3c4'), fbm(z.V, 16, 3)), luz=1.1, rug=.5), barba=liso('#cfd8e4', '#ffffff', rug=.8, tra=.5))
