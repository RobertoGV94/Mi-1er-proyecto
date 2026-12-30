"""Piezas del paisaje: rocas, ruinas modulares, restos del gigante, campamento, troncos y castillo. Medidas en metros / escala."""
from comunes import *

def cosa(id, celda=.01, k=.05, caras=900, lado=512, ojos=False, **o): return Cuerpo(id, 'cosa', k=k, celda=celda, tinte=.02, horno=dict(caras=caras, lado=lado, media=.35), **o)
def liquen(z, C, f=5, cant=.0):
    a = fbm(z.V, f * 2.2, 4, 31); l = st(.6, .68, a + cant * .5); m = st(.52, .64, fbm(z.V, f, 4, 21) * .8 + .26 * z.N[:, 1] + cant); C = mez(C, mez(col('#b9b68c'), col('#d8c07a'), fbm(z.V, f, 2, 3)), l * .55); return mez(C, mez(col('#232c10'), col('#6a7a34'), fbm(z.V, f * 9, 3, 8)), m), m
def piedra(c0='#5f584f', c1='#b3a795', f=2.2, ladr=None, k=1, musg=0., cur=None):
    """Roca fracturada; ladr=(ancho, alto) la talla en sillares; cur=(x, z) los reparte alrededor de un eje."""
    def g(z):
        n = fbm(z.V, f * 2, 6); d, b, i = celdas(z.V + .12 * (fbm(z.V, f * 3, 3, 9) - .5)[:, None], f * 2.4, 4); fin = fbm(z.V, f * 16, 3, 5); e = sin((z.y + .1 * n) * f * 34); h = (.05 * (n - .5) + .012 * (i - .5) - .012 * st(.07, 0, b) + .006 * (fin - .5) + .0016 * e) * k / f * 2.2; C = mez(col(c0), col(c1), np.clip(n * 1.3 - .15 + .25 * (i - .5) + .2 * (fin - .5), 0, 1)) * (1 - .35 * st(.05, 0, b))[:, None]
        if ladr:
            w, a = ladr; u = z.x if cur is None else np.arctan2(z.x - cur[0], z.z - cur[1]) * np.hypot(z.x - cur[0], z.z - cur[1]).mean(); u = np.where(np.abs(z.N[:, 0]) > .7, z.z, u) if cur is None else u; fi = np.floor(z.y / a); uu = u / w + .5 * (fi % 2) + .23 * sin(fi * 7.3); co = np.floor(uu); r = np.abs(sin(co * 91.7 + fi * 47.3) * 437.5) % 1; bu = np.minimum(np.abs(uu - co), 1 - np.abs(uu - co)) * w; bv = np.minimum(z.y / a - fi, 1 - z.y / a + fi) * a; j = np.minimum(bu, bv) + .012 * w * (n - .5); ju = st(.075 * a, .015 * a, j) * (np.abs(z.N[:, 1]) < .75)
            h = h * .4 - .11 * a * ju + (r - .5) * .1 * a; C = C * (.72 + .5 * r)[:, None] * (1 - .55 * ju)[:, None]
        C, m = liquen(z, C, f, musg); return dict(h=h + m * .012 * (fin + .3) / f * 2, col=C, rug=.88)
    return g
def bloque(c, p, m, z='piedra', giro=(0, 0, 0), n=26, red=.12):
    """Sillar con aristas gastadas. m: medidas; giro en radianes (x, y, z)."""
    m = A(*m) / 2; cy, sy, cx, sx, cz, sz = cos(giro[1]), sin(giro[1]), cos(giro[0]), sin(giro[0]), cos(giro[2]), sin(giro[2]); R = A((cy, 0, sy), (0, 1, 0), (-sy, 0, cy)) @ A((1, 0, 0), (0, cx, -sx), (0, sx, cx)) @ A((cz, -sz, 0), (sz, cz, 0), (0, 0, 1))
    def cubo(n, red):
        V, T, o = [], [], 0
        for a in range(3):
            for s in (1, -1): u, v = np.meshgrid(np.linspace(-1, 1, n + 1), np.linspace(-1, 1, n + 1), indexing='ij'); P = np.zeros((u.size, 3)); P[:, a] = s; P[:, (a + 1) % 3] = u.ravel() * s; P[:, (a + 2) % 3] = v.ravel(); i, j = np.meshgrid(np.arange(n), np.arange(n), indexing='ij'); q = (i * (n + 1) + j).ravel() + o; V.append(P); T += [np.stack([q, q + n + 1, q + 1], 1), np.stack([q + 1, q + n + 1, q + n + 2], 1)]; o += len(P)
        V = np.vstack(V) * m; r = red * m.min(); I = np.clip(V, -m + r, m - r); d = V - I; l = np.linalg.norm(d, axis=1, keepdims=True); V = np.where(l > 1e-9, I + d / np.maximum(l, 1e-9) * r, V); V_, inv = np.unique(V.round(7), axis=0, return_inverse=True); T = inv.ravel()[np.vstack(T)]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; return dict(V=V_ @ R.T + A(*p), T=T, t=V_[:, 1] / m[1] * .5 + .5, a=V_[:, 0] / m[0] * .5 + .5)
    c.partes.append(dict(b='root', z=z, hi=cubo(n, red), lo=cubo(1, 0)))
def _roca(id, piezas, s, caras=700, lado=512, celda=.012, f=2.2, c0='#5a534b', c1='#aea290', musg=.0):
    c = cosa(id, celda, .06, caras, lado); r = np.random.RandomState(s)
    for p, q, a, b, e in piezas: c.p('root', p, q, a, b, e=e, z='piedra')
    for _ in range(9): d = r.rand(3) - .5; d[1] *= .7; d /= np.linalg.norm(d); p = c.superficie((0, .25, 0), d); c.p('root', p + d * .42, r=.46, menos=True, k=.03)  # cortes planos
    return c, piedra(c0, c1, f, musg=musg), {'*': piedra(c0, c1, f)}
@especie
def roca1(): return _roca('roca1', [((-.2, .2, 0), (.25, .3, .05), .5, .42, (1, .85, .9)), ((.3, .1, .3), (.35, .15, .3), .3, .3, (1, .8, 1))], 1)
@especie
def roca2(): return _roca('roca2', [((0, .1, -.1), (.1, .75, 0), .5, .3, (1, 1, .8)), ((-.35, .1, .2), (-.3, .3, .2), .32, .26, (1, 1, 1))], 5)
@especie
def roca3(): return _roca('roca3', [((-.45, .1, 0), (.45, .15, -.1), .38, .32, (1, .62, 1)), ((.1, .2, .1), (.2, .25, .1), .36, .3, (1, .7, 1))], 9)
@especie
def risco():
    """Peñón alto en capas: tapa la vista y obliga a rodearlo."""
    return _roca('risco', [((-.35, .2, 0), (-.25, .95, 0), .42, .3, (1, 1, .8)), ((.25, .2, .1), (.3, .7, .05), .42, .3, (1, 1, .85)), ((0, .1, -.3), (0, .5, -.3), .4, .3, (1, 1, 1)), ((.55, .05, .2), (.6, .3, .2), .3, .22, (1, 1, 1))], 12, 1500, 1024, .012, 2.6)
@especie
def arco():
    """Puente natural de roca sobre el camino."""
    c = cosa('arco', .016, .12, 2200, 1024); P = [(-1.0, -.1, 0), (-.95, .5, .05), (-.55, 1.0, .03), (0, 1.13, 0), (.5, 1.02, -.03), (.92, .55, 0), (1.05, -.1, .05)]; R = [.4, .31, .27, .2, .22, .3, .42]
    for i in range(6): c.p('root', P[i], P[i + 1], R[i], R[i + 1], e=(1, 1, 1.15), z='piedra')
    c.p('root', (-1.35, 0, .2), (-1.3, .5, .15), .33, .22, z='piedra'); c.p('root', (1.4, 0, -.2), (1.4, .35, -.2), .34, .24, z='piedra'); r = np.random.RandomState(4)
    for i in range(16): t = i % 6; p = A(*P[t]) * .5 + A(*P[t + 1]) * .5; d = A(r.rand() - .5, r.rand() - .3, r.rand() - .5); d /= np.linalg.norm(d); c.p('root', p + d * (.16 + .88 * min(R[t], R[t + 1])), r=.2, menos=True, k=.06)
    return c, piedra('#5f554a', '#b8a78f', 2.6), {}
@especie
def menhir():
    """Piedra erguida con espiral que brilla: marca los lugares por descubrir."""
    c = cosa('menhir', .009, .04, 700, 512); c.p('root', (0, -.1, 0), (.05, 1.75, 0), .3, .19, e=(1, 1, .58), z='piedra'); c.p('root', (.36, 1.9, 0), r=.26, menos=True, k=.03); c.p('root', (-.42, .5, .1), r=.2, menos=True, k=.04); c.p('root', (.42, 1.0, -.15), r=.2, menos=True, k=.04)
    b = piedra('#57534e', '#a8a297', 3)
    def g(z):
        d = b(z); x, y = z.x, z.y - 1.1; r = np.hypot(x, y); a = np.arctan2(y, x); s = np.abs(((r / .05 - a / (2 * pi)) % 1) - .5) * .05; e = st(.009, .005, s) * (r < .15) + st(.008, .004, np.abs(x)) * (y < -.15) * (y > -.6) + sum(st(.007, .004, np.abs(np.abs(x) - .06 + (y + .3 + .12 * i) * 1.0)) * (np.abs(x) < .09) * (np.abs(y + .3 + .12 * i) < .06) for i in range(3)); e = np.clip(e, 0, 1) * (z.N[:, 2] > .3); d['h'] = d['h'] - e * .012; d['col'] = mez(d['col'], col('#7fe8ff'), e); d['luz'] = e; return d
    return c, g, {}
def _pilar(c, x, z, h, R=.055, roto=False, s=0, base=0):
    r = np.random.RandomState(s); c.tubo('root', [(x, base - .02, z), (x, base + h * .5, z), (x, base + h, z)], [R * 1.08, R, R * .92], z='pilar', n=(90, 40), low=(5, 10), forma=lambda t, a: 1 - .05 * np.abs(sin(a * 5)) - (.5 * st(.9 - .1 * sin(a * 2 + s), 1, t) if roto else 0)); bloque(c, (x, base + .02, z), (R * 3, .05, R * 3)); 
    if not roto: bloque(c, (x, base + h + .018, z), (R * 2.9, .045, R * 2.9)); bloque(c, (x, base + h + .055, z), (R * 3.5, .03, R * 3.5))
PIL = piedra('#6e665a', '#c2b6a0', 4, (.14, .1), cur=(0, 0))
@especie
def columna(): c = cosa('columna', caras=600, lado=512); _pilar(c, 0, 0, .55); return c, None, {'*': piedra('#6e665a', '#c2b6a0', 5), 'pilar': piedra('#6e665a', '#c2b6a0', 5, (.09, .1), cur=(0, 0))}
@especie
def columna_rota(): c = cosa('columna_rota', caras=600, lado=512); _pilar(c, 0, 0, .26, roto=True, s=2); c.tubo('root', [(.12, .05, .09), (.26, .05, .16), (.4, .052, .2)], [.05, .052, .05], z='caido', n=(60, 40), low=(3, 10), forma=lambda t, a: 1 - .05 * np.abs(sin(a * 5)) - .25 * st(.95, 1, t)); bloque(c, (.05, .02, -.16), (.13, .05, .1), giro=(.1, .6, .1)); return c, None, {'*': piedra('#6e665a', '#c2b6a0', 5, musg=.05), 'pilar': piedra('#6e665a', '#c2b6a0', 5, (.09, .1), cur=(0, 0))}
@especie
def muro():
    """Tramo de muralla vencida: perfil escalonado, sillares caídos al pie."""
    c = cosa('muro', caras=900, lado=1024); r = np.random.RandomState(3); al = [.62, .62, .52, .56, .4, .3, .3, .16]
    for i, h in enumerate(al): x = -.7 + i * .2; n = max(1, round(h / .1)); [bloque(c, (x + (.05 if j % 2 else -.03) + (r.rand() - .5) * .012, .05 + j * .1, (r.rand() - .5) * .012), (.198, .098, .2 + .02 * r.rand()), giro=(0, (r.rand() - .5) * .05, 0), n=12) for j in range(n)]
    for i in range(6): bloque(c, (-.1 + r.rand() * .95, .03, (r.rand() - .5) * .3 + np.sign(r.rand() - .5) * .22), (.17, .09, .13), giro=((r.rand() - .5) * .6, r.rand() * 3, (r.rand() - .5) * .6), n=12)
    return c, None, {'*': piedra('#6a6258', '#bcae98', 5, musg=.04)}
@especie
def portal():
    """Entrada de las ruinas: jambas, dintel con sol tallado y remates de astas."""
    c = cosa('portal', caras=1200, lado=1024); r = np.random.RandomState(8)
    for s in (1, -1):
        for j in range(8): bloque(c, (s * .34 + (r.rand() - .5) * .012, .05 + j * .1, 0), (.2 - .006 * j, .099, .22), giro=(0, (r.rand() - .5) * .04, 0), n=14)
        bloque(c, (s * .34, .835, 0), (.25, .06, .27), n=20); c.tubo('root', [(s * .36, .93, .0), (s * .52, 1.05, .02), (s * .54, 1.24, .05), (s * .42, 1.38, .06)], [.045, .036, .024, .003], z='asta', n=(90, 22), low=(9, 6)); c.tubo('root', [(s * .52, 1.08, .02), (s * .62, 1.14, .08), (s * .64, 1.24, .12)], [.026, .018, .002], z='asta', n=(50, 16), low=(5, 5)); bloque(c, (s * .55, .06, .02), (.2, .13, .24), n=16)
    bloque(c, (0, .905, 0), (.98, .13, .24), z='dintel', n=90); c.tubo('root', [(0, .99, .0), (0, .99, .06), (0, .99, .075)], [.15, .15, .02], z='sol', n=(24, 60), low=(3, 16))
    b = piedra('#6a6258', '#c4b69e', 5)
    def din(z): d = b(z); u = z.x * 16; e = st(.012, .006, np.abs(z.y - .905 - .028 * sin(u * 1.4))) * (z.N[:, 2] > .5) + st(.006, .003, np.abs(np.abs(z.y - .905) - .05)) * (z.N[:, 2] > .5); e = np.clip(e, 0, 1); d['h'] = d['h'] * .5 - .008 * e; d['col'] = d['col'] * (1 - .4 * e)[:, None]; return d
    def sol(z): d = b(z); r_ = np.hypot(z.x, z.y - .99); a = np.arctan2(z.y - .99, z.x); e = st(.008, .004, np.abs(r_ - .055)) + st(.12, .06, np.abs(((a / (2 * pi) * 12) % 1) - .5)) * (r_ > .07) * (r_ < .13) + (r_ < .04); e = np.clip(e, 0, 1) * (z.N[:, 2] > .3); d['h'] = d['h'] * .4 - .007 * e; d['col'] = mez(d['col'], col('#ffc860'), e * .8); d['luz'] = e * .5; return d
    return c, None, {'*': b, 'dintel': din, 'sol': sol, 'asta': cuerno('#8a7c66', '#d8c8a8', 0, .7)}
@especie
def torre():
    """Atalaya vencida: se ve desde medio valle y arriba arde una almenara."""
    c = cosa('torre', caras=2200, lado=1024); alt = lambda a: 1.0 - .38 * st(.2, 1.0, sin(a + .6)) - .1 * st(.1, .8, sin(a * 3 + 1)); esc = lambda h: np.floor(h * 22) / 22
    def pared(R0, R1, s): return lambda u, v: (lambda a: (lambda h: np.stack([sin(a) * (R0 + (R1 - R0) * u * h) * 1., u * h - .02, cos(a) * (R0 + (R1 - R0) * u * h)], 1))(esc(alt(a))))(v * 2 * pi * s)
    c.hoja('root', pared(.235, .19, 1), z='muro', n=(330, 420), low=(12, 28)); c.hoja('root', pared(.185, .15, -1), z='muro', n=(200, 260), low=(8, 28)); c.hoja('root', lambda u, v: (lambda a: np.stack([sin(a) * (.15 + .042 * u), esc(alt(a)) - .02 + .004 * sin(u * pi), cos(a) * (.15 + .042 * u)], 1))(v * 2 * pi), z='muro', n=(12, 420), low=(2, 28)); c.hoja('root', lambda u, v: np.stack([sin(v * 2 * pi) * .165 * u, .6 + 0 * u, cos(v * 2 * pi) * .165 * u], 1), z='madera', n=(30, 60), low=(3, 16))
    for i in range(16): a = i / 16 * 2 * pi; bloque(c, (sin(a) * .228, .33, cos(a) * .228), (.05, .035, .05), giro=(0, a, 0), n=8)
    for s in (1, -1): [bloque(c, (s * .062, .025 + j * .05, .243 - j * .002), (.034, .048, .05), n=8) for j in range(4)]
    bloque(c, (0, .215, .24), (.17, .035, .06), n=12); c.hoja('root', lambda u, v: np.stack([(v - .5) * .1, u * .2, .2415 + 0 * u], 1), z='negro', n=(10, 10), low=(1, 1)); 
    for a, h in ((1.5, .45), (3.6, .52), (-1.4, .6)): c.hoja('root', (lambda a, h: lambda u, v: (lambda b: np.stack([sin(b) * .2235, h + u * .085, cos(b) * .2235], 1))(a + (v - .5) * .1))(a, h), z='negro', n=(10, 8), low=(1, 1))
    r = np.random.RandomState(2)
    for i in range(12): a = r.rand() * 6.3; d = .27 + .12 * r.rand(); bloque(c, (sin(a) * d, .014, cos(a) * d), (.05 + .03 * r.rand(), .035, .04), giro=(r.rand() * .5, r.rand() * 3, r.rand() * .5), n=8)
    c.tubo('root', [(-.02, .98, -.17), (-.06, 1.12, -.2), (-.05, 1.2, -.24)], [.008, .007, .006], z='madera', n=(30, 12), low=(3, 5)); c.hoja('root', lambda u, v: np.stack([-.05 - .02 * sin(u * 5), 1.19 - .2 * u, -.23 - (.1 + .012 * sin(v * 9 + u * 6)) * v * (1 - .15 * u)], 1), z='bandera', n=(70, 50), low=(6, 4))
    mu = piedra('#655d52', '#bdae96', 7, (.075, .045), cur=(0, 0)); return c, None, {'*': piedra('#655d52', '#bdae96', 7), 'muro': mu, 'negro': lambda z: dict(col=col('#0b0a0a') * np.ones((z.n, 1)), rug=1), 'madera': lambda z: dict(col=mez(col('#3c2816'), col('#80613c'), fbm(z.V * (1, .2, 6), 20, 4)), rug=.8), 'bandera': lambda z: dict(col=mez(mez(col('#7a1f18'), col('#b03c2a'), fbm(z.V, 12, 3)), col('#e0b45e'), st(.09, .07, np.abs(np.hypot(z.t - .45, z.a - .5) - .2))), rug=.95, tra=.5)}
@especie
def costillar():
    """Restos del Gigante: se camina por dentro de sus costillas. x 14 metros."""
    c = cosa('costillar', .012, .03, 700, 1024); hues = lambda z: (lambda n, r: dict(h=(n - .5) * .012 - .006 * st(.75, .97, r), col=liquen(z, mez(col('#a08c68'), col('#eee2c4'), n) * (1 - .45 * st(.75, .97, r))[:, None], 7, -.02)[0], rug=.75))(fbm(z.V, 9, 5), cresta(z.V * (1, .4, 1), 12, 4, 5))
    for i in range(12): t = i / 11; zz = -.62 + 1.24 * t; y = .56 + .06 * sin(t * pi) - .1 * t ** 2; c.p('root', (0, y, zz), r=.042, e=(1.05, 1, 1.05), k=.02); c.p('root', (0, y + .03, zz), (0, y + .115 - .03 * abs(t - .5), zz - .03), .018, .009, k=.02); c.p('root', (.03, y, zz), (.085, y + .015, zz), .016, .01, m=True, k=.015); c.p('root', (0, y, zz), (0, y - .008, zz + .1), .022, .022, k=.02)
    for i in range(7):
        t = (i + .6) / 7.5; zz = -.6 + 1.2 * t; y = .56 + .06 * sin(t * pi) - .1 * t ** 2; w = .24 + .12 * sin(t * pi * .9 + .2)
        for s in (1, -1):
            if i == 5 and s < 0: c.tubo('root', [(-.03, y, zz), (-w * .5, y + .05, zz), (-w * .82, y - .03, zz + .01), (-w * .93, y - .1, zz + .02)], [.024, .025, .022, .008], z='hueso', n=(80, 22), low=(6, 7)); continue
            c.tubo('root', [(s * .03, y, zz), (s * w * .55, y + .055, zz - .01), (s * w, y - .12, zz + .0), (s * w * 1.12, .22, zz + .03), (s * w * .95, -.04, zz + .06)], [.024, .027, .026, .024, .02], z='hueso', n=(170, 24), low=(11, 7), forma=lambda t, a: .75 + .25 * np.abs(cos(a)))
    return c, hues, {'*': hues}
@especie
def craneo():
    """Cráneo del Gigante, medio enterrado."""
    c = cosa('craneo', .009, .05, 1600, 1024); c.p('root', (0, .28, -.2), (0, .24, .1), .27, .22, e=(1, .85, 1)); c.p('root', (0, .2, .1), (0, .1, .62), .2, .1, e=(1, .8, 1), k=.09); c.p('root', (.17, .22, .1), (.12, .08, .5), .07, .04, m=True); c.p('root', (.15, .33, .08), (.22, .3, -.08), .06, .06, m=True, k=.04); c.p('root', (.2, .23, .1), r=.1, menos=True, m=True, k=.03); c.p('root', (.05, .17, .62), (.05, .22, .5), .035, .02, menos=True, m=True, k=.02); c.p('root', (.27, .16, -.14), r=.1, e=(.6, 1, 1.2), menos=True, m=True, k=.04); c.p('root', (.12, -.02, -.1), (.07, -.02, .45), .05, .035, m=True)
    for i in range(7): t = i / 6; c.tubo('root', [(.14 - .06 * t, .1 - .03 * t, .2 + .42 * t), (.145 - .06 * t, .03 - .02 * t, .21 + .43 * t), (.135 - .06 * t, -.05, .2 + .42 * t)], [.022, .02, .003], z='hueso', m=False, n=(20, 14), low=(3, 5)); c.tubo('root', [(-.14 + .06 * t, .1 - .03 * t, .2 + .42 * t), (-.145 + .06 * t, .03 - .02 * t, .21 + .43 * t), (-.135 + .06 * t, -.05, .2 + .42 * t)], [.022, .02, .003], z='hueso', n=(20, 14), low=(3, 5))
    for s in (1, -1): c.tubo('root', [(s * .16, .42, -.2), (s * .36, .55, -.3), (s * .56, .5, -.2), (s * .62, .34, .02), (s * .55, .24, .16)], [.075, .07, .055, .034, .003], z='cuerno', n=(150, 26), low=(12, 8))
    c.tubo('root', [(0, .36, .3), (0, .47, .34), (0, .56, .3)], [.05, .036, .003], z='cuerno', n=(60, 22), low=(6, 7)); h = SEC['costillar']()[1]; return c, h, {'*': h, 'cuerno': cuerno('#4a3c2e', '#a8926e', 14, .6)}
@especie
def tienda():
    """Tienda del viajero: lona parchada con costuras, cuerdas, postes cruzados y un tapete."""
    c = cosa('tienda', caras=1500, lado=1024); rr = np.random.RandomState(4)
    for s in (1, -1):
        def lona(u, v, s=s): t = u; w = v - .5; ca = sin(v * pi) * .11 * (1 - t) + sin(t * pi) * .07; ar = .012 * sin(v * 21 + t * 7) * sin(t * pi) + .01 * sin(t * 26 + v * 4) * sin(v * pi); return np.stack([s * (t * .84 - ca * .15 + ar), 1.18 * (1 - t) - ca + ar, w * (1.9 + .1 * t)], 1)
        c.hoja('root', lona, z='lona', n=(150, 190), low=(8, 10))
        c.hoja('root', lambda u, v, s=s: np.stack([s * (.06 + .7 * u * v + .02 * sin(u * 20)), 1.1 * (1 - u) + .01, .95 + .1 * v * u + .016 * sin(v * 14 + u * 5)], 1), z='lona', n=(90, 40), low=(6, 3))
        for z_ in (-.95, .97): c.tubo('root', [(s * .62, 0, z_), (0, 1.2, z_), (-s * .12, 1.42, z_)], [.022, .02, .016], z='palo', n=(90, 14), low=(4, 5))
        for z_ in (-.8, 0, .8): c.tubo('root', [(s * .55, .42, z_), (s * .95, .2, z_), (s * 1.25, 0, z_)], [.007, .006, .007], z='soga', n=(60, 8), low=(3, 3)); c.tubo('root', [(s * 1.28, -.04, z_), (s * 1.23, .09, z_)], [.014, .018], z='palo', n=(16, 10), low=(1, 4))
    c.tubo('root', [(0, 1.2, -1.15), (0, 1.17, 0), (0, 1.2, 1.15)], [.024, .022, .024], z='palo', n=(100, 14), low=(5, 6)); c.hoja('root', lambda u, v: np.stack([(u - .5) * .95, .02 + .012 * sin(u * 30) * sin(v * 9), (v - .45) * 1.6], 1), z='tapete', n=(90, 120), low=(3, 3)); c.tubo('root', [(-.3, .11, -.5), (0, .12, -.52), (.3, .11, -.5)], [.1, .115, .1], z='rollo', n=(60, 40), low=(3, 9))
    def lo(z): te = sin(z.V[:, 1] * 420) * sin(z.V[:, 2] * 420); f = fbm(z.V, 3.2, 5); q, p = z.a * 5, z.t * 3; pa = (np.abs(sin(np.floor(q) * 31 + np.floor(p) * 17) * 91) % 1); co = st(.05, .02, np.minimum(np.abs(q - np.round(q)), np.abs(p - np.round(p)) * .7)); pu = co * (sin(z.V[:, 2] * 260) * sin(z.V[:, 1] * 260) > 0); C = mez(col('#8a3b26'), col('#c8683e'), f * .8 + .3 * (pa - .5)); C = mez(C, col('#c9a772'), st(.86, .87, pa)); C = C * (1 - .45 * st(.72, 1, z.t) * fbm(z.V, 7, 3, 4))[:, None]; C = mez(C, col('#e6d2a4'), pu * .8); bo = st(.03, .02, np.abs(z.t - .93)); C = mez(C, col('#e0b45e'), bo * .8); return dict(h=.0012 * te - .004 * co + .006 * (f - .5), col=C, rug=.95, tra=.5)
    return c, None, {'lona': lo, 'palo': lambda z: dict(h=.004 * (cresta(z.V * (1, .3, 1), 9, 3) - .5), col=mez(col('#4c3420'), col('#94703f'), fbm(z.V * (1, .2, 1), 20, 3)), rug=.85), 'soga': liso('#a08a5a', '#d6c491', rug=.95), 'tapete': lambda z: dict(col=mez(mez(col('#3a4a5c'), col('#7f92a0'), st(-.2, .2, sin(z.a * 40))), col('#d8c08a'), st(.3, .2, np.abs(((z.t * 8 + z.a * 8) % 1) - .5) + np.abs(((z.t * 8 - z.a * 8) % 1) - .5))), rug=1, h=.003 * sin(z.t * 400)), 'rollo': lambda z: dict(col=mez(col('#5b4630'), col('#a88a5e'), st(-.3, .3, sin(z.t * 24))), rug=1, h=.006 * sin(z.a * 5 + z.t * 30))}
@especie
def fogata():
    c = cosa('fogata', .012, .03, 700, 512); r = np.random.RandomState(6)
    for i in range(10): a = i / 10 * 2 * pi; s = .11 + .05 * r.rand(); c.p('root', (cos(a) * .55, s * .35, sin(a) * .55), (cos(a + .1) * .55, s * .45, sin(a + .1) * .55), s, s * .9, e=(1, .75, 1), k=.012, z='piedra')
    c.p('root', (0, -.07, 0), r=.46, e=(1, .28, 1), z='ceniza', k=.02)
    for i in range(6): a = i * 1.05 + .3; c.tubo('root', [(cos(a) * .42, .02, sin(a) * .42), (cos(a) * .16, .28, sin(a) * .16), (-cos(a) * .1, .52, -sin(a) * .1)], [.05, .045, .034], z='leno', n=(60, 20), low=(3, 7))
    def le(z): r_ = cresta(np.stack([cos(z.a), sin(z.a), z.t * 1.5], 1), 3, 3); q = st(.35, .8, z.t + .2 * fbm(z.V, 12, 3)); b = q * st(.7, .9, cresta(z.V, 14, 3, 7)); return dict(h=-.01 * r_, col=mez(mez(mez(col('#4a3220'), col('#8a6844'), r_), col('#0d0b0a'), q), col('#ff6a1a'), b), rug=.9, luz=b)
    p = piedra('#4c463f', '#988d7e', 4)
    def pi_(z): d = p(z); ce = z.es('ceniza'); f = fbm(z.V, 14, 4); b = ce * st(.62, .72, f) * st(.35, .1, np.hypot(z.x, z.z)); d['col'] = mez(mez(d['col'] * (1 - .6 * st(.6, .45, np.hypot(z.x, z.z)))[:, None], mez(col('#1c1a19'), col('#7a746c'), f), ce), col('#ff5a14'), b); d['luz'] = b; return d
    return c, pi_, {'leno': le}
@especie
def tronco_caido():
    c = cosa('tronco_caido', caras=500, lado=512); c.tubo('root', [(-.55, .14, 0), (0, .155, .02), (.55, .14, 0)], [.15, .145, .13], z='corteza', n=(130, 60), low=(4, 9)); c.tubo('root', [(.1, .22, .05), (.16, .36, .12), (.2, .42, .16)], [.05, .035, .028], z='corteza', n=(30, 20), low=(3, 6))
    for s, R in ((-1, .147), (1, .128)): c.hoja('root', lambda u, v, s=s, R=R: np.stack([s * .552 + 0 * u, .14 + sin(v * 2 * pi) * u * R, cos(v * 2 * pi * s) * u * R], 1), z='corte', n=(40, 60), low=(1, 9))
    return c, None, {'corteza': corteza(3), 'corte': lambda z: (lambda r: dict(col=mez(col('#8a6338'), col('#d9b67e'), .5 + .5 * sin(r * 260 + 3 * fbm(z.V, 9, 3))), rug=.8, h=.002 * sin(r * 260)))(np.hypot(z.y - .14, z.z))}
def corteza(f=2, c0='#30241a', c1='#8a745a', musg=0):
    def g(z): q = z.V * (1, .28, 1); r = cresta(q, f * 3.4, 4); d, b, i = celdas(q + .05 * (fbm(z.V, f * 3, 3) - .5)[:, None], f * 5, 2); n = fbm(z.V, f * 12, 3); s = st(0, .16, b); C = mez(col(c0), col(c1), s * .7 + .35 * (n - .5) + .1 * i) ; m = st(.52, .66, fbm(z.V, f * 1.4, 3, 6) + .12 * z.N[:, 2] + musg); C = mez(C, mez(col('#34471a'), col('#7f9440'), n), m * .8); return dict(h=(.02 * s + .012 * (r - .5) + .006 * n + .006 * m) / f * 1.5, col=C, rug=.92)
    return g
def _ramas(c, p, d, l, r, n, rr, P, ap=.62, sube=.25):
    """Rama que se divide; al final deja un ramillete de hojas."""
    d = A(*d) / np.linalg.norm(d); w = (rr.rand(3) - .5) * .5; m = p + d * l * .5 + w * l * .22; q = p + d * l + A(0, sube * l * .3, 0); c.tubo('root', [p - d * r * .5, m, q], [r, r * .82, r * .62 if n else r * .25], z='corteza', n=(max(12, int(l * 40)), 24 if r > .06 else 10), low=(3 if r > .06 else 2, 7 if r > .1 else 5 if r > .05 else 3))
    if n <= 1: P.append([*q, l]); 
    if n == 0: return
    k = 3 if n > 1 else 2; a0 = rr.rand() * 6.3; u = np.cross(d, (0, 1, .1)); u /= np.linalg.norm(u); v = np.cross(d, u)
    for i in range(k): a = a0 + i * 2 * pi / k + (rr.rand() - .5) * .7; e = d * .75 + (u * cos(a) + v * sin(a)) * ap * (1 + .3 * rr.rand()) + A(0, sube, 0); _ramas(c, q, e, l * (.72 + .15 * rr.rand()), r * .62, n - 1, rr, P, ap, sube)
def _roble(id, s, alto, **o):
    c = cosa(id, .02, .1, 700, 512); rr = np.random.RandomState(s); P = []; c.p('root', (0, .9, 0), (.03, alto * .6, .02), .2, .17, z='corteza'); c.p('root', (.03, alto * .6, .02), (0, alto, 0), .17, .15, z='corteza'); c.p('root', (0, .9, 0), (0, .1, 0), .2, .27, z='corteza')
    for i in range(6): a = i * 1.05 + rr.rand() * .5; c.p('root', (cos(a) * .16, .3, sin(a) * .16), (cos(a) * .55, -.06, sin(a) * .55), .12, .05, k=.12, z='corteza')
    for i in range(4): a = i * 1.57 + rr.rand(); _ramas(c, A(0, alto - .15 + .1 * i, 0), (cos(a), .75 + .2 * rr.rand(), sin(a)), 1.1, .105, 2, rr, P)
    _ramas(c, A(0, alto, 0), (.1, 1, 0), 1.0, .12, 2, rr, P); c.o['puntas'] = [[round(float(x), 2) for x in p] for p in P]; return c, corteza(1.4), {'*': corteza(3)}
@especie
def roble1(): return _roble('roble1', 3, 1.9)
@especie
def roble2(): return _roble('roble2', 11, 2.5)
@especie
def pino():
    c = cosa('pino', .02, .1, 260, 512); c.tubo('root', [(0, -.1, 0), (.03, 3, 0), (-.02, 6, .02), (0, 9, 0)], [.27, .2, .12, .02], z='corteza', n=(500, 48), low=(8, 8)); 
    for i in range(5): a = i * 1.26; c.tubo('root', [(cos(a) * .1, .35, sin(a) * .1), (cos(a) * .3, .06, sin(a) * .3), (cos(a) * .5, -.08, sin(a) * .5)], [.13, .09, .03], z='corteza', n=(40, 20), low=(3, 5))
    return c, None, {'corteza': corteza(1.6, '#33241a', '#8a6248')}
@especie
def castillo():
    """Alcázar sobre el peñón: aguja en espiral, contrafuertes y tejados de pizarra. x 60 metros."""
    c = cosa('castillo', caras=3000, lado=2048); 
    def torre_(x, y, z_, R, h, tej=2.2, z='muro'): c.tubo('root', [(x, y, z_), (x, y + h * .5, z_), (x, y + h, z_)], [R * 1.08, R, R * .96], z=z, n=(160, 60), low=(2, 10)); c.tubo('root', [(x, y + h, z_), (x, y + h + R * .35, z_), (x, y + h + R * .9, z_)], [R * .98, R * 1.25, R * 1.25], z='almena', n=(40, 90), low=(2, 10)); c.tubo('root', [(x, y + h + R * .8, z_), (x, y + h + R * (tej * .5 + .8), z_), (x, y + h + R * (tej * 1.6 + .8), z_)], [R * 1.32, R * .62, .001], z='teja', n=(80, 60), low=(3, 10))
    bloque(c, (0, .06, 0), (.8, .26, .5), z='muro', n=120); bloque(c, (-.06, .3, -.03), (.44, .34, .32), z='muro', n=110); bloque(c, (.06, .5, 0), (.24, .3, .22), z='muro', n=90)
    for x, z_, R, h in ((-.4, .26, .06, .42), (.4, .26, .066, .4), (-.4, -.24, .055, .38), (.4, -.24, .06, .5), (-.17, .28, .042, .58), (.2, .28, .04, .52), (-.25, -.08, .05, .82), (.24, .02, .045, .74)): torre_(x, -.05, z_, R, h)
    for i in range(8): t = i / 8; R = .1 * (1 - t) ** 1.1 + .014; c.tubo('root', [(.07 + t * t * .05, .6 + t * 1.25, 0), (.07 + (t + .07) ** 2 * .05, .6 + (t + .13) * 1.25, 0)], [R * 1.12, R * .93], z='muro', n=(60, 60), low=(1, 9)); a = i * 1.1; c.tubo('root', [(.07 + sin(a) * R, .6 + t * 1.25, cos(a) * R), (.07 + sin(a) * R * 2.0, .66 + t * 1.25, cos(a) * R * 2.0), (.07 + sin(a) * R * 1.9, .8 + t * 1.25, cos(a) * R * 1.9)], [R * .3, R * .24, .001], z='muro', n=(30, 14), low=(3, 4))
    for i in range(7): bloque(c, (-.42 + i * .14, .0, .36), (.142, .24 + .02 * (i % 2), .05), z='muro', n=50)
    def mu(z):
        u = np.where(np.abs(z.N[:, 0]) > .7, z.z, z.x); n = fbm(z.V, 9, 5); fi = np.floor(z.y / .02); q = u / .034 + .5 * (fi % 2); r = np.abs(sin(np.floor(q) * 91.7 + fi * 47.3) * 437.5) % 1; ju = st(.12, .03, np.minimum(z.y / .02 - fi, 1 - z.y / .02 + fi)) * .6; a = np.arctan2(z.N[:, 0], z.N[:, 2]) if z.a is None else z.a; esv = ((np.where(np.abs(z.N[:, 1]) < .5, u, 9) / .06) % 1); hy = (z.y / .085) % 1; ve = st(.13, .09, np.abs(esv - .5)) * st(.3, .26, np.abs(hy - .45)) * (np.abs(sin(np.floor(u / .06) * 37 + np.floor(z.y / .085) * 91) * 57) % 1 > .45) * (z.y > .1); C = mez(col('#8f8370'), col('#e2d6bd'), n) * (.8 + .35 * r)[:, None] * (1 - .3 * ju)[:, None]; ch = st(.5, .75, fbm(z.V * (1, .2, 1), 14, 3, 5)); C = C * (1 - .35 * ch)[:, None]; C = mez(C, col('#1a1512'), ve); return dict(h=(n - .5) * .006 - ve * .005 - ju * .001, col=C, rug=.9)
    def al(z): d = mu(z); g = (np.abs(((z.a / (2 * pi) * 9) % 1) - .5) < .22) * (z.t > .6); d['col'] = d['col'] * (1 - .8 * g)[:, None]; return d
    return c, None, {'muro': mu, 'almena': al, 'teja': lambda z: (lambda f, r: dict(h=.002 * sin(z.t * 90), col=mez(col('#26384c'), col('#5f7f98'), f * .7 + .3 * r) * (.75 + .25 * sin(z.t * 90))[:, None], rug=.6))(fbm(z.V, 30, 3), .5 + .5 * sin(z.a * 14))}
