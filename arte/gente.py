from comunes import *

def tela(c0, c1, borde=None):
    """Lana tejida con pliegues."""
    def g(z): f = fbm(z.V, 9, 4); t = sin(z.V[:, 0] * 900) * sin(z.V[:, 1] * 900); return dict(h=.0003 * t + .003 * (f - .5), col=mez(col(c0), col(c1), f) * (1 + .1 * t)[:, None], rug=.92)
    return g
def cuero(c0, c1, f=22):
    def g(z): d, b, i = celdas(z.V, f * 6, 2); n = fbm(z.V, f, 4); r = cresta(z.V, f * .6, 3, 5); return dict(h=-.0006 * st(.12, .0, b) - .0016 * st(.7, .95, r) + .001 * n, col=mez(col(c0), col(c1), n) * (1 - .35 * st(.75, .97, r))[:, None], rug=.5 + .25 * n)
    return g
def acero(z): n = fbm(z.V, 30, 4); r = cresta(z.V * (1, .2, 1), 70, 2); return dict(h=-.0005 * st(.8, .97, r), col=mez(col('#5e6469'), col('#c6ccd0'), n), rug=.22 + .3 * n)
def madera(a, b, f=9):
    def g(z): v = sin((z.x * 2.2 + .25 * fbm(z.V * (1, .2, 1), 9, 3) + z.z * .3) * f * 26); n = fbm(z.V * (1, .25, 1), 40, 3); return dict(h=.0008 * v + .001 * n, col=mez(col(a), col(b), .5 + .3 * v + .35 * (n - .5)), rug=.65)
    return g
def pelaje(a, b):
    def g(z): f = cresta(np.stack([sin(z.a), cos(z.a), z.t * .4], 1), 6, 3); return dict(h=-.002 * f, col=mez(col(a), col(b), z.t * .5 + f * .5), rug=.75, tra=.2)
    return g

def persona(id, P, barba=.8, arma='escudo', fem=False, pelo='largo', semilla=1, capucha=True, hombrera=False, **o):
    """P: abrigo, abrigo2, capa, capa2, pantalón, piel, cuero, piel de animal, pelo, ojos, detalle."""
    c = Cuerpo(id, 'human', k=.03, celda=.0034, tinte=.003, flex=.03, barniz=0, legH=.9, horno=dict(caras=9000, lado=2048 if id == 'viajero' else 1024), **o); rr = np.random.RandomState(semilla)
    c.hueso('body', (0, 1.0, 0)); c.hueso('head', (0, 1.52, 0), 'body'); c.hueso('cape1', (0, 1.42, -.1), 'body'); c.hueso('cape2', (0, .98, -.2), 'cape1')
    for n, p, pa in (('arm', (.2, 1.38, 0), 'body'), ('fore', (.28, 1.13, 0), 'arm'), ('leg', (.09, .92, 0), 'root'), ('shin', (.1, .5, .01), 'leg')): c.pareja(n, p, pa if pa in ('body', 'root') else pa + 'L')
    w = .9 if fem else 1
    # faldón: dos paños abiertos al frente y atrás, siguen a las piernas
    def pf(V): v = st(1.0, .72, V[:, 1]) * .85; l = st(-.05, .05, V[:, 0]); return {'body': 1 - v, 'legL': v * l, 'legR': v * (1 - l)}
    for s in (1, -1):
        def fal(u, v, s=s): a = (.045 + u * (pi - .09)); y = 1.03 - v * (.37 + .03 * sin(u * 5)); R = .147 + .085 * v ** .85 + (sin(u * 15) * .55 + sin(u * 31 + 1) * .2) * .02 * v; return np.stack([s * sin(a) * R * 1.03, y, cos(a) * R * .84 + .004], 1)
        c.hoja(pf, fal, z='faldon', n=(150, 110), low=(16, 7))
    # torso con pecho, cintura y cadera; faldón del abrigo
    c.p('body', (0, 1.36, .0), (0, 1.22, .005), .158 * w, .15 * w, e=(1.02, 1, .72), z='abrigo'); c.p('body', (0, 1.22, .005), (0, 1.06, 0), .145 * w, .138, e=(.98, 1, .76), k=.05, z='abrigo'); c.p('body', (.075, 1.33, .055), r=.085, e=(1, .95, .7), m=True, k=.05, z='abrigo'); c.p('body', (.12, 1.415, -.005), (.18, 1.395, -.005), .078, .074, m=True, k=.05, z='abrigo')
    c.p('body', (0, 1.0, .0), (0, .94, 0), .15, .165, e=(1.05, 1, .82), z='abrigo', k=.03)
    for s in (1, -1):
        L = 'LR'[s < 0]
        c.p('leg' + L, (.09 * s, .92, 0), (.098 * s, .66, .012), .092, .077, z='pantalon', k=.004); c.p('leg' + L, (.098 * s, .66, .012), (.1 * s, .5, .014), .077, .062, z='pantalon', k=.02); c.p('leg' + L, (.1 * s, .5, .03), r=.058, z='pantalon', k=.02)
        c.p('shin' + L, (.1 * s, .45, .005), (.102 * s, .3, -.015), .071, .068, z='bota', k=.006); c.p('shin' + L, (.102 * s, .3, -.015), (.105 * s, .1, -.012), .066, .046, z='bota', k=.03); c.p('shin' + L, (.105 * s, .055, -.028), (.114 * s, .045, .1), .054, .046, e=(.9, .85, 1), z='bota', k=.03); c.p('shin' + L, (.114 * s, .038, .1), r=.05, e=(.95, .7, 1.05), z='bota', k=.02); c.p('shin' + L, (.105 * s, .012, -.03), (.115 * s, .012, .115), .05, .05, e=(1, .28, 1), z='suela', k=.003)
        for y, r in ((.44, .078), (.375, .075), (.15, .058)): c.p('shin' + L, (.1 * s, y, .0 if y > .2 else -.012), r=r, e=(1.02, .14 if y < .4 else .22, 1.02), z='correa', k=.003)
        c.p('arm' + L, (.2 * s, 1.385, -.003), (.235 * s, 1.28, -.008), .073 * w, .062 * w, z='abrigo', k=.03); c.p('arm' + L, (.235 * s, 1.28, -.008), (.28 * s, 1.13, -.012), .062 * w, .054 * w, z='abrigo', k=.03); c.p('fore' + L, (.28 * s, 1.13, -.012), (.292 * s, 1.02, .015), .055 * w, .056 * w, z='abrigo', k=.03)
        c.p('fore' + L, (.288 * s, 1.06, .006), (.299 * s, .925, .042), .058, .044, z='brazal', k=.003); 
        for y in (1.045, .99, .935): t = (1.06 - y) / .135; c.p('fore' + L, (.288 * s + .011 * t * s, y, .006 + .036 * t), r=.063 - .014 * t, e=(1, .13, 1), z='correa', k=.003)
        h = A(.302 * s, .868, .06); c.p('fore' + L, (.299 * s, .92, .044), h, .03, .037, e=(.68, 1, 1.05), z='guante', k=.015)
        for i in range(4): b = h + A(0, -.022, (i - 1.45) * .0175); q = b + A(-.006 * s, -.036 + .004 * abs(i - 1.3), .006); c.p('fore' + L, b, q, .0112, .0102, k=.004, z='guante'); c.p('fore' + L, q, q + A(-.017 * s, -.026, .004), .0102, .0085, k=.004, z='guante')
        c.p('fore' + L, h + A(-.008 * s, .008, .03), h + A(-.018 * s, -.03, .052), .0128, .0105, k=.008, z='guante')
    # cinturones, peto y correas
    c.p('body', (0, 1.045, .003), r=.149, e=(1.0, .17, .8), z='cinto', k=.003); c.p('body', (.01, 1.005, .003), r=.158, e=(1.02, .1, .83), z='cinto', k=.003)
    c.p('body', (0, 1.33, .008), (0, 1.17, .008), .172 * w, .16 * w, e=(.93, 1, .77), z='peto', k=.004)
    q = [A(-.135, 1.44, .05), A(-.05, 1.3, .128), A(.06, 1.17, .125), A(.13, 1.07, .07)]; c.tubo('body', q, [.017] * 4, z='cinto', n=(70, 14), low=(9, 5), forma=lambda t, a: .35 + .75 * np.abs(cos(a)))
    c.tubo('body', [(-.026, 1.045, .128), (-.026, 1.07, .13), (.026, 1.07, .13), (.026, 1.02, .13), (-.026, 1.02, .13), (-.026, 1.046, .128)], [.006] * 6, z='metal', n=(60, 10), low=(12, 5))
    for x, y in ((-.115, 1.0), (.1, .985)): c.p('body', (x, y, .105), (x, y - .04, .11), .034, .038, e=(1, 1, .6), z='cinto', k=.004); c.tubo('body', [(x, y - .012, .128), (x, y - .012, .134), (x, y - .012, .137)], [.009, .008, .001], z='metal', n=(10, 10), low=(2, 6))
    # cuello de piel, broche y capucha caída
    c.p('body', (-.085, 1.468, -.03), (.085, 1.468, -.03), .082, .082, e=(1, .8, 1), k=.015, z='piel_animal'); c.p('body', (.1, 1.455, -.01), (.195, 1.415, -.005), .078, .064, e=(1, .8, 1), m=True, k=.03, z='piel_animal'); c.p('body', (.09, 1.45, .05), (.035, 1.38, .115), .046, .026, m=True, k=.02, z='piel_animal')
    c.tubo('body', [(-.02, 1.385, .13), (-.02, 1.385, .143), (-.02, 1.385, .149)], [.029, .026, .001], z='broche', n=(24, 30), low=(3, 10))
    if capucha: c.p('body', (-.09, 1.5, -.085), (.09, 1.5, -.085), .066, .066, e=(1, .8, .85), k=.05, z='capucha'); c.p('body', (0, 1.44, -.14), r=.075, e=(1.3, 1, .7), k=.05, z='capucha')
    if hombrera:
        for i in range(3): c.p('armL', (.2 + .014 * i, 1.415 - .042 * i, -.003), r=.088 - .005 * i, e=(1, .55, 1.05), z='hombrera', k=.004)
    # cabeza
    f = lambda **k: dict(z='cara', **k); j = .92 if fem else 1; c.p('head', (0, 1.6, -.008), (0, 1.45, -.012), .05 * j, .062 * j, k=.03, z='cara'); c.p('head', (0, 1.692, -.012), r=.098, e=(.84, 1.06, 1.02), k=.02, z='cara'); c.p('head', (0, 1.655, .028), (0, 1.6, .036), .073, .058 * j, e=(.92, 1, .98), k=.03, z='cara'); c.p('head', (.047 * j, 1.602, .012), (.018 * j, 1.562 + .006 * fem, .066), .028 * (.8 if fem else 1), .022 * (.8 if fem else 1), m=True, k=.02, z='cara'); c.p('head', (0, 1.561, .076), r=.021 * (.8 if fem else 1), e=(1.15 - .25 * fem, .8, .85), k=.015, z='cara')
    c.p('head', (.037, 1.618, .05), r=.034 if fem else .029, m=True, k=.03, z='cara'); c.p('head', (.049, 1.64, .058), r=.022, m=True, k=.02, z='cara'); c.p('head', (.05, 1.6845, .071), (.012, 1.681, .09), .0115, .0095 if fem else .012, m=True, k=.013, z='cara'); c.p('head', (0, 1.68, .09), (0, 1.638, .112), .0085 * j, .0115 * (.82 if fem else 1), k=.012, z='cara'); c.p('head', (.0115, 1.6325, .102), r=.0088, m=True, k=.007, z='cara'); c.p('head', (0, 1.606, .0905), (.02, 1.6025, .0815), .0062, .0032, m=True, k=.004, z='labio'); c.p('head', (0, 1.5955, .0905), (.017, 1.5985, .082), .0072, .0035, m=True, k=.004, z='labio'); c.p('head', (.081, 1.635, -.004), (.088, 1.672, -.013), .013, .019, e=(.45, 1, 1), m=True, k=.006, z='cara'); c.p('head', (.087, 1.655, -.004), r=.009, e=(.5, 1.5, 1), m=True, menos=True, k=.004)
    c.p('head', (.032, 1.663, .083), r=.0165, e=(1.25, .8, 1), m=True, menos=True, k=.012); c.ojo((.0315, 1.6625, .0735), (.12, 0, 1), .0142, fijo=True, hunde=.0, c=P[9], pw=.34, iris=.6, blanco='#c9beb4', mira=.9, parpado=False); c.p('head', (.019, 1.6705, .0855), (.047, 1.668, .079), .0062, .0055, m=True, k=.003, z='cara'); c.p('head', (.022, 1.654, .083), (.044, 1.655, .078), .0042, .004, m=True, k=.003, z='cara')
    # cabello en mechones
    c.p('head', (0, 1.715, -.024), (0, 1.66, -.042), .1, .095, e=(.93, 1, 1), k=.006, z='pelo'); C0 = A(0, 1.7, -.02); 
    n = 170 if pelo != 'corto' else 120
    for i in range(n):
        u = rr.rand(); a = (rr.rand() * 2 - 1) * pi; el = np.arcsin(.1 + .88 * u) if pelo != 'corto' else np.arcsin(.05 + .93 * u); d = A(sin(a) * cos(el), sin(el), -cos(a) * cos(el))
        if d[2] > (.05 if pelo == 'largo' else .35) and d[1] < .62 - .25 * abs(d[0]) or d[2] > .0 and abs(d[0]) > .7 and d[1] < .1: continue
        p = C0 + d * A(.09, .1, .1); lado = A(np.sign(d[0] + .001) * .5, -1, -.35 if d[2] < .5 else -.2); lado /= np.linalg.norm(lado); T = lado - d * (lado @ d); T /= np.linalg.norm(T) + 1e-6
        if pelo == 'largo': l = .1 + .1 * rr.rand(); q = [p - d * .012 - T * .02, p + T * l * .4 + d * .013, p + T * l * .75 + A(0, -.35, -.05) * l * .35, p + T * l * .8 + A(d[0] * .12, -.95, -.1) * l * .85]
        elif pelo == 'corto': l = .045 + .03 * rr.rand(); q = [p - d * .01, p + T * l * .5 + d * .012, p + T * l + d * .01, p + T * l * 1.5 + d * .004]
        else:
            fin = A(0, -.03, -1.) + A(rr.rand() - .5, rr.rand() - .5, 0) * .25; fin /= np.linalg.norm(fin); e_ = lambda t: (lambda v: C0 + v / np.linalg.norm(v) * A(.099, .108, .112))(d * (1 - t) + fin * t + A(0, .25, 0) * t * (1 - t)); q = [e_(0) - d * .012, e_(.35), e_(.7), e_(1) - (0, 0, .012)]
        c.tubo('head', q, [.0075, .0125, .0095, .0012], z='pelo', n=(26, 10), low=(4, 3))
    if pelo == 'coleta':
        for i in range(26): b = A(0, 1.66, -.135) + (rr.rand(3) - .5) * .03; l = .2 + .12 * rr.rand(); s_ = rr.rand() - .5; c.tubo('head', [b, b + (s_ * .04, -.01, -.045), b + (s_ * .1, -l * .55, -.06), b + (s_ * .06, -l, -.03)], [.008, .013, .011, .001], z='pelo', n=(30, 10), low=(5, 3))
    if barba:
        for i in range(int(90 * barba)): a = (rr.rand() * 2 - 1) * 1.25; h = 1.6 - .055 * rr.rand() + .055 * abs(a) ** 1.6 * .5; o_ = A(0, h, .02); d = A(sin(a), -.12, cos(a)); p = c.superficie(o_, d); l = (.022 + .02 * rr.rand()) * (.6 + .6 * barba); c.tubo('head', [p - d * .006, p + d * .005 + (0, -l * .4, 0), p + d * .003 + (0, -l, .004)], [.0045, .006, .0006], z='barba', n=(12, 8), low=(2, 3))
        for s in (1, -1):
            for i in range(9): b = A(s * (.002 + .003 * i), 1.6125 - .0003 * i, .097 - .0018 * i); c.tubo('head', [b, b + A(s * .006, -.004, .002), b + A(s * .013, -.012 - .0015 * i, -.003)], [.0028, .0036, .0005], z='barba', n=(12, 8), low=(2, 3))
    # capa con pliegues, por dentro y por fuera
    if arma != 'dagas' or True:
        largo = 1.13 if arma != 'dagas' else .95
        def capa(u, v):
            u = u * 2 - 1; hem = .05 * ruido(np.stack([u * 5 + 9, u * 0, u * 0], 1), 1) + .035 * np.abs(u); y = 1.47 - v * (largo - hem); an = 1.3 - .42 * v; w_ = .195 + .2 * v ** .8; pl = (sin(u * 11 + 1.5 * v) * .6 + sin(u * 23 + 1.3 - v) * .28 + .5 * (ruido(np.stack([u * 3.4 + 9, v * 2, v * 0], 1), 2) - .5)) * (.004 + .04 * v); a = u * an; r = .125 + .14 * v + pl; return np.stack([sin(a) * (w_ + pl * .6), y, -.02 - cos(a) * r - .06 * v], 1)
        def pc(V): v = np.clip((1.47 - V[:, 1]) / 1.13, 0, 1); k1, k2 = st(0, .25, v), st(.35, .75, v); return {'body': 1 - k1, 'cape1': k1 * (1 - k2), 'cape2': k1 * k2}
        c.hoja(pc, capa, z='capa', n=(260, 200), low=(24, 26))
    # equipo
    T = lambda b, pts, r, z, n=(60, 14), low=(8, 6), **k: c.tubo(b, pts, r, z=z, n=n, low=low, **k)
    if arma == 'escudo':
        O = A(-.02, 1.16, -.305); pr = [(.001, .075), (.03, .074), (.04, .058), (.12, .047), (.215, .02), (.255, .002), (.262, .014), (.283, .01), (.286, -.012), (.25, -.018), (.12, .015), (.001, .03)]
        def esc(u, v): R = np.interp(u, np.linspace(0, 1, 12), [q[0] for q in pr]); H = np.interp(u, np.linspace(0, 1, 12), [q[1] for q in pr]); a = v * 2 * pi; return np.stack([O[0] + cos(a) * R, O[1] + sin(a) * R + H * .1, O[2] - H], 1)
        c.hoja('cape1', esc, z='escudo', n=(150, 220), low=(11, 26))
        for i in range(16): a = i / 16 * 2 * pi; b = O + A(cos(a) * .271, sin(a) * .271, -.012); T('cape1', [b, b - (0, 0, .008), b - (0, 0, .011)], [.0095, .008, .001], 'metal', (10, 12), (2, 6))
    if arma in ('escudo', 'arco'):
        T('cape1', [(-.09, .98, -.2), (.0, 1.24, -.205), (.1, 1.5, -.2)], [.046, .054, .06], 'cinto', (70, 26), (4, 9), forma=lambda t, a: 1 + .1 * st(.03, .0, np.abs(((t * 4) % 1) - .5) - .42))
        for i in range(9): x, z_ = .1 + cos(i * 2.4) * .032, -.2 + sin(i * 2.4) * .032; h = .13 + .05 * rr.rand(); q = A(x + h * .35, 1.5 + h, z_); T('cape1', [(x, 1.46, z_), (A(x, 1.46, z_) + q) / 2, q], [.0034] * 3, 'asta', (10, 6), (2, 4)); u = q - A(x, 1.46, z_); u /= np.linalg.norm(u); [c.hoja('cape1', (lambda p_, u_, r_: lambda a, b: p_ + np.outer(a * .075, u_) + np.outer(b * .016 * np.sin(np.clip(a * .9 + .1, 0, 1) * pi) ** .5, r_))(q - u * .085, u, np.cross(u, A(cos(k * 2.1), 0, sin(k * 2.1)))), z='pluma', n=(18, 6), low=(3, 1)) for k in range(3)]
    if arma == 'arco': T('cape1', [(-.36, .7, -.22), (-.3, .8, -.275), (-.17, .98, -.305), (-.02, 1.2, -.29), (.09, 1.42, -.305), (.17, 1.6, -.275), (.19, 1.72, -.22)], [.006, .011, .014, .017, .014, .011, .006], 'madera', (120, 14), (16, 6)); T('cape1', [(-.355, .71, -.222), (-.1, 1.2, -.235), (.188, 1.712, -.222)], [.0022] * 3, 'cinto', (20, 6), (3, 3))
    if arma == 'lanza': T('foreR', [(-.312, .02, .07), (-.312, 1.0, .07), (-.312, 1.95, .07)], [.013, .015, .013], 'madera', (120, 14), (4, 7)); T('foreR', [(-.312, 1.93, .07), (-.312, 1.98, .07), (-.312, 2.06, .07), (-.312, 2.24, .07)], [.016, .03, .04, .001], 'metal', (70, 24), (6, 6), forma=lambda t, a: .3 + .7 * np.abs(cos(a))); T('foreR', [(-.312, 1.84, .07), (-.312, 1.93, .07)], [.02, .021], 'cinto', (30, 12), (2, 6), forma=lambda t, a: 1 + .14 * sin(t * 60))
    if arma == 'dagas':
        for s in (1, -1): T('cape1', [(.15 * s, 1.53, -.2), (.05 * s, 1.36, -.225)], [.016, .013], 'cinto', (40, 12), (3, 6), forma=lambda t, a: 1 + .12 * sin(t * 80)); T('cape1', [(.05 * s, 1.36, -.225), (-.05 * s, 1.18, -.24), (-.17 * s, .96, -.24)], [.027, .025, .001], 'metal', (60, 20), (6, 6), forma=lambda t, a: .25 + .75 * np.abs(cos(a))); T('cape1', [(.1 * s, 1.325, -.225), (.055 * s, 1.355, -.228), (.0 * s, 1.385, -.225)], [.009, .012, .009], 'metal', (20, 10), (3, 5))
    else: T('body', [(.19, 1.02, .04), (.222, .82, -.075), (.255, .6, -.205)], [.027, .022, .013], 'cinto', (90, 20), (6, 7), forma=lambda t, a: (.5 + .5 * np.abs(cos(a))) * (1 + .1 * (np.abs(t - .97) < .03) + .1 * (t < .05))); T('body', [(.186, 1.032, .046), (.176, 1.09, .08), (.165, 1.148, .115)], [.0125, .0135, .011], 'cinto', (40, 12), (3, 6), forma=lambda t, a: 1 + .1 * sin(t * 90)); T('body', [(.125, 1.02, .03), (.187, 1.035, .05), (.245, 1.045, .06)], [.008, .012, .008], 'metal', (30, 12), (4, 5)); T('body', [(.166, 1.145, .112), (.162, 1.16, .121), (.159, 1.174, .13)], [.008, .02, .003], 'metal', (20, 16), (3, 7))
    def piel(z):
        E = {k: z.es(k) for k in ('abrigo', 'pantalon', 'bota', 'suela', 'correa', 'brazal', 'guante', 'cinto', 'peto', 'piel_animal', 'capucha', 'hombrera', 'cara', 'labio', 'pelo')}; s = sum(E.values()) + 1e-9; E = {k: v / s for k, v in E.items()}; f = fbm(z.V, 9, 4); g = fbm(z.V, 45, 3, 5); te = sin(z.x * 700) * sin(z.y * 700) * sin(z.z * 700); pli = cresta(z.V * (1, .35, 1) + .1 * A(1, 1, 1) * (f - .5)[:, None], 9, 3, 6); cr = cresta(z.V, 16, 3, 5); d, b, i = celdas(z.V, 130, 2)
        tl = E['abrigo'] + E['pantalon'] + E['capucha']; cu = E['bota'] + E['correa'] + E['brazal'] + E['guante'] + E['cinto'] + E['peto'] + E['hombrera'] + E['suela']; pi_ = E['piel_animal']; ca = E['cara'] + E['labio']; mch = cresta(z.V * (1, .4, 1), 34, 3, 2)
        cu_c = mez(col(P[6]), col(P[7]), f * .5 + g * .4); C = E['abrigo'][:, None] * mez(col(P[0]), col(P[1]), f) + E['pantalon'][:, None] * mez(col(P[4]) * .7, col(P[4]) * 1.25, f) + E['capucha'][:, None] * mez(col(P[2]), col(P[3]), f) + (E['bota'] + E['guante'] + E['brazal'])[:, None] * cu_c + (E['correa'] + E['cinto'])[:, None] * cu_c * .62 + (E['peto'] + E['hombrera'])[:, None] * cu_c * 1.25 + E['suela'][:, None] * .012 + pi_[:, None] * mez(col(P[8]) * .55, col(P[8]) * 1.35, mch)
        a = np.abs(z.x); sk = col(P[5]); K = sk * (.86 + .28 * g)[:, None]; rub = np.exp(-(((a - .05) / .022) ** 2 + ((z.y - 1.632) / .02) ** 2)) * .4 + np.exp(-((a / .02) ** 2 + ((z.y - 1.638) / .015) ** 2)) * .4; K = mez(K, K * A(1.25, .72, .66), np.clip(rub, 0, 1)); K = mez(K, sk * A(.95, .5, .46), E['labio'] / (ca + 1e-6) * .75); cej = st(.0052, .003, np.abs(z.y - 1.6865 + .06 * np.maximum(a - .035, 0) + .02 * (.035 - np.minimum(a, .035)))) * st(.01, .015, a) * st(.057, .05, a) * (z.z > .05); K = mez(K, col(P[10]), cej * .92); 
        if barba: K = mez(K, col(P[10]), st(1.625, 1.598, z.y - .35 * np.maximum(a - .03, 0)) * (z.z > -.005) * .75 * (z.y > 1.53))
        K = mez(K, sk * .35, st(.0125, .009, np.hypot((a - .0315) / 1.35, z.y - 1.662)) * (z.z > .06) * .5); C = C + ca[:, None] * K + E['pelo'][:, None] * col(P[10]) * (.6 + .7 * mch)[:, None]
        lun = E['peto'] * 0; cos_ = (E['peto'] + E['brazal']) * st(.0022, .001, np.abs(((z.y * 26) % 1) - .5) / 26) * .0
        return dict(h=tl * (.0004 * te - .007 * st(.6, .98, pli) + .004 * (f - .5)) + cu * (-.0012 * st(.7, .95, cr) - .0004 * st(.1, 0, b) + .001 * g) + pi_ * (mch - .5) * .014 + ca * (-.00035 * st(.1, .5, d)) + E['pelo'] * .002 * mch, col=C, rug=tl * .93 + cu * (.42 + .3 * g) + pi_ * .9 + ca * (.5 - .1 * E['labio']) + E['pelo'] * .6, tra=ca * .3, pelo=pi_ * .034)
    def escudo(z):
        q = z.V - A(-.02, 1.16, 0); R = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 1], q[:, 0]); n = fbm(z.V * (1, .2, 1), 28, 4); v = sin((q[:, 0] + .02 * n) * 190); me = np.clip(st(.248, .254, R) + st(.05, .044, R), 0, 1); C = mez(col('#5c3618'), col('#b17c42'), n * .8 + .12 * v); ta = st(.0025, .001, np.abs(((q[:, 0] * 17) % 1) - .5) / 17); pic = np.abs(R - .15 - .035 * (np.abs(((a / (2 * pi) * 6) % 1) - .5) * 4 - 1)); em = st(.011, .008, pic) + st(.006, .004, np.abs(R - .232)); C = mez(C, col('#e8d9b0'), np.clip(em, 0, 1) * .85 * (1 - me)); M = mez(col('#5e6469'), col('#c6ccd0'), fbm(z.V, 40, 3)); ra = st(.9, .97, cresta(z.V, 22, 2, 3)); C = mez(C, M, me) * (1 - .4 * ra * (1 - me))[:, None]; return dict(h=-.002 * ta * (1 - me) + .0012 * np.clip(em, 0, 1) - .0012 * ra + me * .0006 * n, col=C, rug=.62 - .3 * me)
    def capa_p(z):
        u, v = z.t * 2 - 1, z.a; f = fbm(z.V, 7, 4); g = sin(z.V[:, 0] * 800) * sin(z.V[:, 1] * 800); C = mez(col(P[2]), col(P[3]), f) * (1 + .1 * g)[:, None] * (1 - .45 * st(.8, 1, v) * (.4 + fbm(z.V, 20, 3)))[:, None]; tr = np.clip(st(.013, .008, np.abs(v - .945)) + st(.006, .003, np.abs(v - .915)) + st(.012, .008, np.abs(np.abs(u) - .95)), 0, 1); mo = st(.5, .3, np.abs(((u * 13 + (v > .93)) % 1) - .5) * 2 + np.abs(v - .885) * 40) * (np.abs(v - .885) < .02)
        x, y = z.V[:, 0], z.V[:, 1] - (.86 if arma == 'escudo' else 1.12); r = np.hypot(x, y); e = st(.006, .003, np.abs(r - .1)) + st(.007, .004, np.abs(y + .03 - .07 * (1 - np.abs(((np.abs(x) * 17) % 1) * 2 - 1)))) * (r < .1); tr = np.clip(tr + mo + e, 0, 1); C = mez(C, col(P[11]), tr * .8); return dict(h=.0004 * g + .0012 * tr + .002 * (f - .5), col=C, rug=.93, tra=.2)
    def faldon_p(z): f = fbm(z.V, 9, 4); te = sin(z.x * 700) * sin(z.y * 700); C = mez(col(P[0]), col(P[1]), f) * (1 + .1 * te)[:, None] * (1 - .3 * st(.7, 1, z.a) * f)[:, None]; b = np.clip(st(.02, .014, np.abs(z.a - .95)) + st(.012, .008, np.abs(z.t - .02)) + st(.012, .008, np.abs(z.t - .98)), 0, 1); C = mez(C, col(P[6]) * 1.3, b); return dict(h=.0004 * te + .0012 * b + .002 * (f - .5), col=C, rug=.92)
    pl_ = tela('#8c2f22', '#c8553a')
    return c, piel, dict(faldon=faldon_p, capa=capa_p, escudo=escudo, metal=acero, broche=lambda z: (lambda r: dict(h=.0012 * sin(r * 900), col=mez(col('#7a5a22'), col('#e8c46a'), .5 + .5 * sin(r * 900)), rug=.3))(np.hypot(z.x + .02, z.y - 1.385)), cinto=cuero(P[6], P[7]), pelo=pelaje(P[10], P[12]), barba=pelaje(P[10], P[12]), madera=madera('#4a2e18', '#94683c'), asta=madera('#7a5c38', '#b8935c'), pluma=pl_)

ROJO = '#6e2018', '#a3392a'
@especie
def viajero(): return persona('viajero', ['#4a4335', '#7a6c52', '#5a1a16', '#9c3226', '#3f362b', '#c08e6c', '#3a2415', '#7d5532', '#8a7458', '#5a3a1e', '#24170f', '#e0b45e', '#5e3f26'], barba=.75, arma='escudo', pelo='largo', hombrera=True)
@especie
def guardian0(): return persona('guardian0', ['#3f5432', '#6f8650', '#253a1c', '#47663a', '#40382c', '#ad7a55', '#4a341c', '#8a6636', '#a08f6e', '#3f6a4a', '#5a2c14', '#c9d08a', '#a35a2c'], barba=0, arma='arco', fem=True, pelo='coleta', semilla=4)
@especie
def guardian1(): return persona('guardian1', ['#3d4a6c', '#6d80aa', '#1c2850', '#3a4c86', '#2d2a35', '#caa080', '#54442c', '#94764a', '#d6d0c6', '#6a8fae', '#8f8a84', '#dfe6f0', '#d8d3cb'], barba=1.2, arma='lanza', pelo='corto', semilla=7, hombrera=True)
@especie
def guardian2(): return persona('guardian2', ['#2f2f36', '#55545e', '#141318', '#33303c', '#26242a', '#94684a', '#33201c', '#6a4438', '#3c3840', '#8a5f2a', '#0e0c0f', '#b04a3a', '#2c262e'], barba=0, arma='dagas', fem=True, pelo='coleta', semilla=12)
