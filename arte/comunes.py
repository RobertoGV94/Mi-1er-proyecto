from escultor import *
sin, cos, pi = np.sin, np.cos, np.pi
SEC = {}  # id -> función que devuelve (Cuerpo, piel, duras)
def especie(f): SEC[f.__name__] = f; return f
def cadena(c, n, padre, pts, r, **k):
    for i in range(len(pts) - 1): c.hueso(f'{n}{i+1}', pts[i], padre if i == 0 else f'{n}{i}'); c.p(f'{n}{i+1}', pts[i], pts[i + 1], r[i], r[i + 1], **k)
def hueso_tubo(c, n, pts, padre):
    for i, p in enumerate(pts[:-1]): c.hueso(f'{n}{i+1}', p, padre if i == 0 else f'{n}{i}')
liso = lambda *q, rug=.4, luz=0, tra=0, h=0: (lambda z: dict(col=mez(col(q[0]), col(q[-1]), st(0, 1, z.t)) if len(q) < 3 else np.where((z.t < .5)[:, None], mez(col(q[0]), col(q[1]), z.t * 2), mez(col(q[1]), col(q[2]), z.t * 2 - 1)), rug=rug, luz=luz, tra=tra, h=h))
def cuerno(q0, q1, anillos=0, rug=.45, luz=0):
    def f(z): 
        a = sin(z.t * anillos * 2 * pi) if anillos else 0; v = fbm(np.stack([cos(z.a) * 3, sin(z.a) * 3, z.t * 4], 1), 2, 3); return dict(h=.0016 * a * (1 - z.t) + .001 * (v - .5), col=mez(col(q0), col(q1), st(.05, .95, z.t)) * (.65 + .7 * v + .1 * a)[:, None] if anillos else mez(col(q0), col(q1), st(.05, .95, z.t)) * (.65 + .7 * v)[:, None], rug=rug, luz=luz * z.t)
    return f
def garra(c, b, p, d, r, l, m=True, z='garra', gancho=.35, n=(16, 10), low=(4, 5)):
    d = A(*d) / np.linalg.norm(d); p = A(*p); c.tubo(b, [p - d * r, p + d * l * .5 + (0, r * .3, 0), p + d * l - (0, l * gancho, 0)], [r, r * .72, r * .06], z=z, m=m, n=n, low=low)
def pata_rep(c, n1, n2, a, e, f, r, padre, dedos=4, abre=1.5, largo=.085, gira=.1, gr=.012, gl=.045, z2='pata', k=.03):
    """Pata de reptil: hombro o muslo con músculo, antebrazo, muñeca y dedos con nudillos y garra."""
    a, e, f = A(*a), A(*e), A(*f); c.pareja(n1, a, padre); c.pareja(n2, e, n1 + 'L'); m = (a + e) / 2
    c.p(n1 + 'L', a, e, r * 1.35, r * .85, m=True, k=k); c.p(n1 + 'L', a * .55 + e * .45 + (0, r * .45, 0), a * .3 + e * .7 + (0, r * .25, 0), r * .95, r * .7, m=True, k=k); c.p(n2 + 'L', e, f, r * .92, r * .58, m=True, z=z2, k=k); c.p(n2 + 'L', e * .75 + f * .25 + (r * .2, 0, -r * .2), e * .4 + f * .6, r * .72, r * .5, m=True, z=z2, k=k)
    c.p(n2 + 'L', f, f + (sin(gira) * .02, -.012, cos(gira) * .025), r * .72, r * .66, e=(1.15, .62, 1), m=True, z=z2, k=.02)
    for i in range(dedos):
        g = gira + (i / (dedos - 1) - .5) * abre; L = largo * (1 - .3 * abs(i / (dedos - 1) - .55)); d = A(sin(g), 0, cos(g)); p0 = f + d * r * .4 - (0, .01, 0); p1 = f + d * L * .62 + (0, -.004, 0); p2 = A(*(f + d * L)[[0]], .012, (f + d * L)[2])
        c.p(n2 + 'L', p0, p1, r * .3, r * .27, m=True, z=z2, k=.012); c.p(n2 + 'L', p1, p2, r * .29, r * .2, m=True, z=z2, k=.01); c.p(n2 + 'L', p1 + (0, .003, 0), r=r * .31, m=True, z=z2, k=.008)
        if gl: garra(c, n2 + 'L', p2 + (0, .002, 0), d + (0, .12, 0), gr, gl)
def dientes(c, D, S, w, y, n, r, l, b='head', arriba=True, z='diente', prof=.7):
    for i in range(n):
        t = i / (n - 1); a = t * 1.45; p = A(w * sin(a) ** .8 * 1., y, S[2] - (1 - cos(a)) * (S[2] - D[2]) * prof); q = 1.35 if i in (1, 2) else .75 + .3 * ((i * 7) % 3) / 2; d = A(.12 * sin(a), -1 if arriba else 1, .1); c.tubo(b, [p - d * r, p + d * l * .5 * q, p + d * l * q + (0, 0, -r * .6)], [r, r * .75, r * .05], z=z, m=True, n=(10, 8), low=(2, 4))
MARFIL = lambda z: dict(col=mez(col('#8a7350'), col('#f0e6cc'), st(0, .5, z.t)), rug=.28)
NEGRO = lambda z: dict(col=mez(col('#2a221d'), col('#0e0b0a'), z.t), rug=.25)
def vientre(z, y0, y1): return st(y1, y0, z.y) * st(.25, -.35, z.N[:, 1])
