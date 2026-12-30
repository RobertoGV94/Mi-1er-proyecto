from comunes import *

@especie
def fraguardo():
    """Varano que creció junto a una forja: yunque en la frente, placas de basalto en el lomo y branquias que ahora soplan fuego."""
    c = Cuerpo('fraguardo', 'lagarto', k=.045, celda=.0036, tinte=.008, barniz=.12); H = .25
    c.hueso('body', (0, H, 0)); c.hueso('chest', (0, H, .08), 'body'); c.hueso('neck', (0, H + .03, .29), 'chest'); c.hueso('head', (0, H + .12, .44), 'neck'); c.hueso('jaw', (0, H + .085, .47), 'head')
    c.p('chest', (0, H + .01, .22), (0, H, .02), .135, .14, e=(1.05, .95, 1)); c.p('body', (0, H - .005, 0), (0, H + .015, -.24), .14, .115, e=(1.08, .9, 1)); c.p('chest', (0, H - .06, .18), (0, H - .055, -.14), .1, .09, e=(1.1, .7, 1), z='panza')
    c.p('chest', (0, H + .09, .2), (0, H + .1, -.05), .06, .05); c.p('body', (0, H + .1, -.05), (0, H + .075, -.25), .05, .05)
    c.p('neck', (0, H + .02, .26), (0, H + .11, .43), .115, .088, e=(.95, 1.05, 1)); c.p('neck', (.05, H + .0, .28), (.05, H + .075, .42), .055, .045, m=True, k=.03)
    y = H + .135; c.p('head', (0, y, .47), (0, y - .015, .56), .092, .078, e=(1.05, .74, 1)); c.p('head', (0, y - .005, .55), (0, y - .035, .73), .07, .046, e=(1, .74, 1), k=.03); c.p('head', (.055, y - .02, .49), (.045, y - .03, .57), .045, .035, m=True, k=.025)
    c.p('head', (.06, y + .042, .5), (.043, y + .036, .6), .027, .016, m=True, k=.016); c.p('head', (0, y + .02, .6), (0, y + .0, .735), .022, .024, k=.02)  # ceja y puente
    c.p('head', (0, y + .065, .53), (0, y + .06, .47), .05, .04, e=(1.1, .5, 1), k=.018, z='yunque'); c.p('head', (0, y + .07, .56), (0, y + .055, .635), .03, .008, e=(1, .55, 1), k=.012, z='yunque')
    c.p('head', (.024, y - .012, .758), r=.0085, m=True, menos=True, k=.006)
    c.p('jaw', (0, y - .068, .48), (0, y - .085, .7), .07, .034, e=(1.04, .5, 1), k=.006, z='panza'); c.p('jaw', (.05, y - .055, .5), (.03, y - .068, .64), .028, .018, m=True, k=.012)
    c.p('head', (0, y - .052, .62), (0, y - .058, .8), .05, .036, e=(1, .1, 1), menos=True, k=.008, z='boca')
    pata_rep(c, 'arm', 'fore', (.1, H, .2), (.2, H + .0, .16), (.215, .035, .22), .052, 'chest', dedos=5, largo=.1, gl=.05, gr=.014)
    pata_rep(c, 'leg', 'shin', (.085, H, -.24), (.215, H + .03, -.14), (.215, .035, -.23), .064, 'body', dedos=5, largo=.11, gl=.05, gr=.014)
    tp = [(sin(t * 3.3) * .15 * t, H * (1 - t) ** .75 + .02, -.27 - .92 * t) for t in np.linspace(0, 1, 7)]; cadena(c, 'tail', 'body', tp, [.105, .088, .07, .053, .037, .022, .008], e=(.88, 1.05, 1))
    for t in range(3): c.p('body', (.0, H - .0, -.02 - t * .05), r=.001)
    # placas del lomo, de la nuca a media cola
    lomo = [('neck', .36, .05), ('chest', .27, .075), ('chest', .17, .1), ('chest', .06, .12), ('body', -.05, .125), ('body', -.16, .115), ('body', -.26, .095), ('tail1', -.37, .08), ('tail2', -.5, .065), ('tail3', -.65, .05), ('tail4', -.82, .035)]
    for i, (b, z, l) in enumerate(lomo):
        for s in ((1, -1) if b[:4] != 'tail' else (0,)):
            p = c.superficie((0, H if b[:4] != 'tail' else H * (1 - (-z - .27) / .92) ** .75 + .02, z), (.42 * s, 1, 0)); p[0] += 0 if s else sin((-z - .27) / .92 * 3.3) * .15 * (-z - .27) / .92 * .0; x = p[0]
            c.tubo(b, [p - (0, .02, -.01), p + (.18 * s * l, l * .55, -l * .15), p + (.3 * s * l, l, -l * .62)], [l * .5, l * .42, l * .03], z='placa', n=(40, 28), low=(4, 6), forma=lambda t, a: .62 + .38 * np.abs(cos(a)) + .1 * np.round(sin(a * 3 + 1)))
    # cuernos-crisol y branquias que soplan
    c.tubo('head', [(.05, y + .035, .47), (.1, y + .085, .4), (.125, y + .1, .3), (.105, y + .155, .22)], [.029, .024, .016, .002], m=True, n=(90, 24), low=(9, 7))
    for i, (h, l, a) in enumerate([(-.0, .13, .25), (-.03, .155, -.05), (-.06, .12, -.4)]):
        b = A(.078, y + h - .005, .44); c.tubo('head', [b, b + (l * .6, l * a * .4 + .02, -l * .35), b + (l * .95, l * a + .04, -l * .95)], [.014, .011, .003], z='branquia', m=True, n=(40, 14), low=(5, 5))
        for j in range(5): t = .3 + j * .15; q = b + (l * .6 * t * 1.5, (l * a + .04) * t, -l * .95 * t * t); c.tubo('head', [q, q + (l * .06, l * .13, -l * .16), q + (l * .02, l * .22, -l * .36)], [.008, .006, .001], z='llama', m=True, n=(14, 8), low=(3, 4))
    dientes(c, (0, 0, .5), (0, 0, .748), .062, y - .045, 9, .0075, .024); dientes(c, (0, 0, .5), (0, 0, .715), .055, y - .062, 7, .006, .017, b='jaw', arriba=False)
    c.ojo((0, y + .012, .555), (.9, .3, .32), .021, c='#ffb02a', raja=.13, luz=.5, mira=.35)
    def piel(z):
        P = z.V * (1, 1.1, .85); d, b, i = celdas(P, 24, 3); g = st(.03, .2, b); d2, b2, _ = celdas(P, 62, 9); g2 = st(.02, .25, b2); pan = np.clip(z.es('panza') + vientre(z, .1, .2), 0, 1); pat = z.es('pata'); f = fbm(z.V, 9, 4, 5)
        ban = np.abs(((z.z * 24) % 1) - .5) * 2; esc = st(.02, .3, 1 - ban)
        h = (g * .0075 + g2 * .0012 - d * .003) * (1 - pan) + pan * esc * .004 + (fbm(z.V, 60, 3) - .5) * .0015
        lava = (1 - st(.0, .1, b)) * st(.5, .66, fbm(z.V, 5, 3, 2) + .22 * st(.3, .06, z.y)) * (1 - pan) * (z.es('boca', 'yunque') < .3); roca = mez(col('#2b2523'), col('#5a4a42'), f) * (.55 + .75 * i)[:, None]; C = mez(roca, mez(col('#8a4a2c'), col('#c58550'), f) * (.55 + .5 * esc)[:, None], pan)
        yu = z.es('yunque'); C = mez(C, mez(col('#3c4046'), col('#7f868d'), f), yu); C = mez(C, col('#d8cdb8') * (.7 + .3 * g)[:, None], st(.011, .005, np.abs(z.y - (y - .026) - (z.z - .6) * .1)) * st(.48, .53, z.z) * st(.04, .05, np.abs(z.x)) * .8)  # la raya clara que conserva de cría
        bo = st(-.045, -.055, z.y - y) * st(.6, .63, z.z) * (np.abs(z.N[:, 1]) > .7); C = mez(C, col('#ff5a18'), lava); C = mez(C, col('#5a1410'), bo * .8); return dict(h=h * (1 - .7 * yu), col=C, rug=.78 - .25 * g - .3 * yu, luz=lava)
    def placa(z):
        f = fbm(z.V, 26, 4); b = st(.55, .05, z.t); d, e, i = celdas(z.V, 38); k = st(.0, .12, e); hot = (1 - k) * b; return dict(h=(f - .5) * .006 + k * .003, col=mez(mez(col('#1d1a1b'), col('#5d5450'), f) * (.6 + .6 * i)[:, None], col('#ff6a1c'), hot), rug=.6, luz=hot * 1.1)
    return c, piel, dict(garra=NEGRO, diente=MARFIL, placa=placa, cuerno=cuerno('#1c1717', '#6d5b50', 11), branquia=liso('#5a1c12', '#ff7a24', rug=.5, luz=.25), llama=lambda z: dict(col=mez(col('#ff4a12'), col('#ffd070'), z.t), rug=.5, luz=.55 + .5 * z.t))

@especie
def ascuin():
    """Cría de salamandra con branquias de brasa. Cabezona y torpe: la fuerza viene después."""
    c = Cuerpo('ascuin', 'lagarto', k=.04, celda=.0026, tinte=.008, barniz=.75); H = .125
    c.hueso('body', (0, H, 0)); c.hueso('chest', (0, H, .05), 'body'); c.hueso('neck', (0, H + .015, .15), 'chest'); c.hueso('head', (0, H + .045, .2), 'neck'); c.hueso('jaw', (0, H + .01, .22), 'head')
    c.p('chest', (0, H, .1), (0, H, 0), .083, .085, e=(1.05, .92, 1)); c.p('body', (0, H, 0), (0, H - .005, -.13), .087, .07, e=(1.08, .9, 1)); c.p('chest', (0, H - .035, .08), (0, H - .035, -.08), .066, .058, e=(1.1, .75, 1), z='panza'); c.p('neck', (0, H + .01, .13), (0, H + .04, .21), .076, .08)
    y = H + .062; c.p('head', (0, y, .24), (0, y - .012, .3), .108, .082, e=(1.12, .76, 1)); c.p('head', (.055, y - .014, .27), r=.055, e=(1, .8, 1), m=True); c.p('head', (.066, y + .045, .272), r=.04, m=True, k=.03); c.p('head', (0, y - .018, .35), r=.05, e=(1.3, .72, .8), k=.035)
    c.p('jaw', (0, y - .06, .24), (0, y - .056, .33), .082, .054, e=(1.12, .42, 1), k=.006, z='panza'); c.p('head', (.02, y + .004, .392), r=.0045, m=True, menos=True, k=.004); c.p('head', (0, y + .062, .22), (0, y + .03, .1), .018, .014, k=.02, z='cresta'); c.p('chest', (0, y + .02, .1), (0, H + .07, -.12), .014, .014, k=.02, z='cresta')
    pata_rep(c, 'arm', 'fore', (.062, H - .01, .085), (.125, H - .005, .075), (.135, .022, .115), .03, 'chest', dedos=4, largo=.055, gl=0, abre=1.7, k=.02); pata_rep(c, 'leg', 'shin', (.058, H - .01, -.12), (.13, H + .005, -.07), (.135, .022, -.115), .036, 'body', dedos=5, largo=.058, gl=0, abre=1.7, k=.02)
    tp = [(sin(t * 3.3) * .07 * t, H * (1 - t) ** .8 + .022, -.15 - .33 * t) for t in np.linspace(0, 1, 7)]; cadena(c, 'tail', 'body', tp, [.066, .057, .048, .038, .028, .018, .008], e=(.72, 1.12, 1))
    for i, (h, l, a) in enumerate([(.03, .12, .75), (.0, .14, .22), (-.03, .105, -.25)]):
        b = A(.088, y + h, .2); P = [b, b + (l * .55, l * a * .55 + .01, -l * .3), b + (l * .85, l * a + .01, -l * .75)]; c.tubo('head', P, [.0135, .01, .004], z='branquia', m=True, n=(40, 14), low=(5, 5)); Q = bez(P, 9)
        for j in range(2, 9):
            for s in (1, -1): q = Q[j]; g = l * (.3 - .018 * j); c.tubo('head', [q, q + (g * .25, g * .55 * s + .004, -g * .3), q + (g * .3, g * s + .012, -g * .8)], [.0062, .005, .0008], z='llama', m=True, n=(12, 8), low=(3, 4))
    c.ojo((0, y + .038, .275), (.86, .3, .5), .032, c='#ffae24', pw=.4, iris=.8, hunde=.35, mira=.45)
    def piel(z):
        f = fbm(z.V, 14, 4, 2); m = fbm(z.V * (1, .8, .7), 9.5, 3, 11); s = st(.575, .605, m); pan = np.clip(z.es('panza') + vientre(z, .04, .1), 0, 1); pat = z.es('pata'); d, b, i = celdas(z.V, 95, 4); g = st(.4, .1, d) * (i > .35); C = mez(col('#16141a'), col('#34303c'), f); C = mez(C, col('#f06a1c') * (.75 + .5 * f)[:, None], s * (1 - pan)); C = mez(C, col('#e08040') * (.8 + .4 * f)[:, None], pan * .9); cr = z.es('cresta'); C = mez(C, col('#ff7a22'), cr * .8)
        pt = np.hypot(np.hypot(np.abs(z.x) - .085, z.y - (y - .012)), (z.z - .33) * .8); C = mez(C, col('#ffe7c4'), st(.013, .009, pt)); C = mez(C, col('#e98a3a'), pat * st(.05, .03, z.y)); return dict(h=g * .0016 + (f - .5) * .002, col=C, rug=.42 - .12 * f, luz=s * (1 - pan) * .22 * st(.5, .62, m) + cr * .35)
    return c, piel, dict(branquia=liso('#4a1a1c', '#ff6a20', rug=.4, luz=.2), llama=lambda z: dict(col=mez(col('#ff4e14'), col('#ffd27a'), z.t), rug=.45, luz=.5 + .5 * z.t))

@especie
def gravon():
    """Tortuga que duerme siglos entre ruinas: le quedó un círculo de piedras plantado en el lomo, y no se dio cuenta."""
    c = Cuerpo('gravon', 'lagarto', k=.04, celda=.0036, tinte=.008, barniz=.1, lento=.5); H = .24
    c.hueso('body', (0, H, 0)); c.hueso('chest', (0, H, .05), 'body'); c.hueso('neck', (0, H, .3), 'body'); c.hueso('head', (0, H + .08, .46), 'neck'); c.hueso('jaw', (0, H + .05, .48), 'head'); c.hueso('tail1', (0, H - .04, -.38), 'body')
    c.p('body', (0, H + .06, .03), (0, H + .06, -.05), .37, .37, e=(.92, .66, 1), k=.01, z='concha'); c.p('body', (0, H - .005, .03), (0, H - .005, -.06), .42, .42, e=(.93, .12, 1), k=.02, z='borde'); c.p('body', (0, H - .06, .03), (0, H - .06, -.06), .33, .33, e=(.9, .25, 1), k=.02, z='panza')
    for i in range(12): a = (i + .5) / 12 * 2 * pi; c.p('body', (sin(a) * .36, H + .0, cos(a) * .4 - .01), (sin(a) * .43, H - .022, cos(a) * .47 - .01), .062, .035, k=.012, z='borde')
    c.p('neck', (0, H - .01, .24), (0, H + .075, .46), .1, .082, k=.03); y = H + .09
    c.p('head', (0, y, .47), (0, y - .015, .6), .092, .058, e=(1, .84, 1)); c.p('head', (.045, y + .03, .5), (.035, y + .025, .56), .034, .026, m=True, k=.02); c.p('head', (.05, y - .03, .49), r=.04, m=True, k=.03); c.p('head', (0, y - .02, .63), (0, y - .05, .665), .036, .014, e=(.8, 1, 1), k=.02, z='pico'); c.p('jaw', (0, y - .055, .48), (0, y - .058, .6), .07, .036, e=(1, .5, 1), k=.006, z='panza')
    for n1, n2, z0 in (('arm', 'fore', .26), ('leg', 'shin', -.27)):
        c.pareja(n1, (.22, H - .03, z0), 'body'); c.pareja(n2, (.33, H * .6, z0 + .01), n1 + 'L'); c.p(n1 + 'L', (.2, H - .03, z0), (.33, H * .6, z0 + .01), .092, .082, m=True); c.p(n2 + 'L', (.33, H * .6, z0 + .01), (.345, .05, z0 + .035), .08, .07, m=True, z='pata'); c.p(n2 + 'L', (.345, .034, z0 + .04), (.35, .03, z0 + .07), .074, .066, e=(1, .5, 1), m=True, z='pata', k=.02)
        for q in (-.045, -.015, .015, .045): c.tubo(n2 + 'L', [(.348 + q, .028, z0 + .1), (.348 + q * 1.1, .026, z0 + .145), (.348 + q * 1.15, .008, z0 + .165)], [.017, .014, .003], z='garra', m=True, n=(14, 10), low=(3, 5))
    c.p('tail1', (0, H - .05, -.36), (0, .06, -.56), .055, .014)
    # el círculo de piedras: dos en pie con dintel, otras rotas
    def piedra(p, h, w, g, d=.55, incl=(0, 0), b='body'):
        p = A(*p); q = p + (incl[0], h, incl[1]); c.tubo(b, [p - (0, .06, 0), p * .5 + q * .5, q], [w, w * .92, w * .8, w * .62], z='piedra', n=(60, 48), low=(5, 6), forma=lambda t, a: (1 / np.maximum(np.abs(cos(a + g)), np.abs(sin(a + g)) * (1 + d)) * .72) ** .8 * (1 - .9 * st(.97, 1, t)))
    R = .215
    for a, h, w, i in ((.45, .23, .052, .0), (-.45, .22, .05, .01), (1.35, .15, .045, .03), (-1.5, .19, .05, -.03), (2.35, .2, .05, .01), (-2.4, .1, .05, .02), (3.14, .16, .045, 0)): x, zz = sin(a) * R, cos(a) * R * 1.1 - .02; piedra((x, c.superficie((x, H, zz), (0, 1, 0))[1], zz), h, w, a, incl=(i, i * .5))
    yt = c.superficie((.093, H, .19), (0, 1, 0))[1] + .235; c.tubo('body', [(-.165, yt - .005, .19), (0, yt + .004, .19), (.165, yt + .003, .19)], [.034, .036, .033], z='piedra', n=(50, 40), low=(4, 6), forma=lambda t, a: (1 / np.maximum(np.abs(cos(a)), np.abs(sin(a))) * .85) * (1 - .95 * st(.96, 1, np.abs(t * 2 - 1))))
    c.ojo((0, y + .012, .555), (.92, .22, .3), .02, c='#d8a24a', pw=.3, mira=.35)
    def piel(z):
        con, bor, pan, pico = z.es('concha'), z.es('borde'), np.clip(z.es('panza'), 0, 1), z.es('pico'); f = fbm(z.V, 12, 4); Q = np.stack([np.where(np.abs(z.x) < .115, 0, z.x), z.y * .5, z.z + .02], 1); d, b, i = celdas(Q, 6.1, 14, .35); g = st(0, .07, b); an = sin(b * 75); d2, b2, i2 = celdas(z.V, 34, 5); g2 = st(.02, .22, b2)
        mus = st(.5, .62, fbm(z.V, 7, 4, 8) + .22 * z.N[:, 1] - .1) * np.clip(con + bor, 0, 1); C = mez(col('#5b6238'), col('#8d8a55'), f) * (.55 + .7 * i2)[:, None]; C = mez(C, col('#c9b57e'), np.maximum(pan * .8, st(.03, .06, z.V[:, 1] * 0 + vientre(z, .1, .2)) * .6)); S = mez(col('#6e604c'), col('#a8977a'), .5 * f + .3 * (an * .5 + .5) + .2 * i) * (.45 + .6 * g)[:, None]; C = mez(C, S, np.clip(con + bor, 0, 1)); C = mez(C, mez(col('#33461a'), col('#7f9a34'), fbm(z.V, 60, 2)), mus * .9)
        raya = st(.012, .006, np.abs(np.abs(z.x) - .052 - .25 * (y - z.y))) * st(.52, .5, z.z) * 0; C = mez(C, col('#e4cd8c'), st(.011, .007, np.hypot(z.y - (y - .032), (z.z - .545) * .7)) * (np.abs(z.x) > .04)); C = mez(C, col('#4b4434') * (.7 + .5 * f)[:, None], pico)
        h = con * (g * .013 + an * .0013 * g) + bor * (f - .5) * .008 + (1 - np.clip(con + bor + pico, 0, 1)) * (g2 * .005 - d2 * .002) + mus * (.006 + .008 * (fbm(z.V, 70, 2, 3) - .4)) + (fbm(z.V, 45, 3) - .5) * .002; return dict(h=h, col=C, rug=.85 - .2 * g2 * (1 - con) - .15 * pico)
    def piedra_(z): f = fbm(z.V, 17, 5); mus = st(.52, .64, fbm(z.V, 13, 3, 4) + .25 * z.N[:, 1] - .05); r = cresta(z.V, 11, 4, 2); return dict(h=(f - .5) * .012 - .006 * st(.8, .95, r) + mus * .004, col=mez(mez(col('#6c6a66'), col('#b9b4a8'), f) * (1 - .5 * st(.8, .95, r))[:, None], col('#6b8a2e') * (.5 + fbm(z.V, 70, 2))[:, None], mus), rug=.9)
    return c, piel, dict(garra=liso('#4a4234', '#a89a78', rug=.5), piedra=piedra_)

@especie
def lianza():
    """Víbora que aprendió a esperar: el capuchón son hojas, la cola es zarcillo y la flor es la trampa."""
    c = Cuerpo('lianza', 'serpiente', k=.03, celda=.0028, tinte=.012, barniz=.35)
    c.hueso('body', (0, .07, -.05)); ne = [(0, .07, -.05), (.13, .075, .1), (.1, .12, .27), (-.03, .26, .32), (-.05, .42, .22), (0, .57, .2), (0, .66, .28)]; ta = [(0, .07, -.05), (-.2, .068, -.06), (-.37, .066, -.2), (-.34, .063, -.42), (-.1, .058, -.46), (.14, .052, -.36), (.35, .043, -.42), (.42, .032, -.64), (.25, .022, -.8), (.03, .012, -.76)]
    def curva(n, pts, rr, padre):
        hueso_tubo(c, n, pts, padre); C = bez(pts, (len(pts) - 1) * 5 + 1); R = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(rr)), rr)
        for i in range(len(C) - 1): c.p(f'{n}{i // 5 + 1}', C[i], C[i + 1], R[i], R[i + 1], k=.012)
    curva('n', ne, [.075, .08, .078, .072, .062, .052, .046], 'body'); curva('tail', ta, [.075, .078, .076, .072, .066, .056, .044, .031, .017, .007], 'body')
    D = A(0, .675, .31); c.hueso('head', D, 'n6'); c.hueso('jaw', (0, .652, .32), 'head')
    c.p('head', D + (0, .004, .015), D + (0, -.022, .17), .078, .037, e=(1.02, .58, 1)); c.p('head', D + (.05, -.008, .01), D + (.04, -.008, .06), .044, .032, e=(1, .75, 1), m=True); c.p('head', D + (.043, .026, .07), D + (.026, .012, .15), .017, .01, m=True, k=.014); c.p('jaw', D + (0, -.032, .02), D + (0, -.052, .15), .062, .03, e=(1, .34, 1), k=.006, z='panza'); c.p('head', D + (.014, -.008, .203), r=.005, m=True, menos=True, k=.004)
    # capuchón de hojas, zarcillo con flor
    def hoja(p, d, n, l, w): 
        p, d, n = A(*p), A(*d), A(*n); d = d / np.linalg.norm(d); n = n - d * (n @ d); n /= np.linalg.norm(n); s = np.cross(d, n)
        return lambda u, v: p + np.outer(u * l, d) + np.outer((v - .5) * 2 * w * np.sin(np.clip(u * .97 + .03, 0, 1) ** .75 * pi) ** .8, s) + np.outer(np.abs(v - .5) * w * .9 - u ** 2 * l * .28 + .006 * sin(u * 40) * np.abs(v - .5), n)
    for i, (h, l, w, a) in enumerate(((.02, .26, .075, .55), (-.055, .3, .085, .1), (-.14, .25, .075, -.35))): c.hoja('n6' if i == 0 else 'n5', hoja((.035, .62 + h, .19), (1, a, -.12), (.1, .1, 1), l, w), z='hoja', m=True, n=(60, 36), low=(8, 4))
    for i in range(3): c.hoja('head', hoja(D + ((i - 1) * .02, .035, -.02), ((i - 1) * .5, 1, -.75), (0, .5, 1), .15 - .03 * abs(i - 1), .036), z='hoja', n=(50, 26), low=(7, 4))
    fp = A(.02, .03, -.755); c.tubo('tail9', [ta[-1], (-.03, .03, -.76), fp + (-.09, .06, -.01), fp + (-.09, .12, 0)], [.008, .007, .006, .007], z='tallo', n=(40, 12), low=(8, 5)); fp = fp + (-.09, .13, 0)
    for i in range(6): a = i / 6 * 2 * pi; c.hoja('tail9', hoja(fp, (cos(a), .75, sin(a)), (-cos(a) * .7, 1, -sin(a) * .7), .095, .034), z='flor', n=(36, 22), low=(6, 4))
    c.tubo('tail9', [fp, fp + (0, .03, 0), fp + (0, .05, 0)], [.012, .016, .004], z='polen', n=(24, 16), low=(4, 6)); c.tubo('jaw', [D + (0, -.034, .16), D + (0, -.036, .24), D + (.0, -.03, .3)], [.005, .004, .002], z='lengua', n=(20, 8), low=(4, 4))
    for i in range(7): C = bez(ne, 31)[4 + i * 4]; b = f'n{min(6, (4 + i * 4) // 5 + 1)}'; q = c.superficie(C, (.2, .8 if i < 3 else .2, -.7)); c.tubo(b, [q - (0, .004, 0), q + (0, .012, -.018), q + (0, .035, -.022)], [.009, .006, .0008], z='espina', n=(16, 10), low=(3, 5))
    c.ojo(D + (0, .012, .07), (.86, .4, .34), .0185, c='#f4d22c', raja=.12, mira=.35, hunde=.35)
    def piel(z):
        P = z.V * (1, 1, 1); d, b, i = celdas(P, 46, 3); g = st(.02, .25, b); f = fbm(z.V, 10, 4); pan = np.clip(z.es('panza') + st(-.35, -.75, z.N[:, 1]) + st(.35, .75, z.N[:, 2]) * st(.2, .3, z.y) * st(.64, .6, z.y), 0, 1); m = st(.5, .56, fbm(z.V, 13, 2, 7)); C = mez(col('#2f5a1a'), col('#6f9c30'), f) * (.5 + .75 * i)[:, None]; C = mez(C, col('#173a14') * (.6 + .6 * i)[:, None], m * .85); C = mez(C, col('#d9d98a') * (.7 + .35 * g)[:, None], pan)
        C = mez(C, col('#c8304a'), st(.007, .004, np.abs(z.y - (D[1] - .006 - (z.z - D[2] - .05) * .12))) * (z.z > D[2] + .03) * st(.03, .045, np.abs(z.x)) * .9); ti = st(.05, .02, np.hypot(z.x + .0, z.z + .76)); return dict(h=(g * .0048 - d * .0022) * (1 - .5 * pan) + (fbm(z.V, 80, 2) - .5) * .001, col=C, rug=.5 - .12 * g)
    def hoja_(z): v = np.abs(z.a - .5); ner = np.maximum(st(.03, .0, v), st(.16, .0, np.abs(((z.t * 9 - v * 5) % 1) - .5)) * .7); f = fbm(z.V, 30, 3); return dict(h=ner * .003, col=mez(mez(col('#2f6a1c'), col('#8fbf38'), z.t * .6 + f * .4), col('#c9dd7a'), ner * .55) * (.8 + .4 * f)[:, None], rug=.42, tra=.8)
    def flor(z): v = np.abs(z.a - .5); f = fbm(z.V, 50, 2); return dict(h=.001 * sin(v * 60), col=mez(col('#ffd9ec'), col('#d42a63'), np.clip(z.t * 1.1 - v * .4, 0, 1)) * (.85 + .3 * f)[:, None], rug=.5, tra=.8, luz=.08)
    return c, piel, dict(hoja=hoja_, flor=flor, tallo=liso('#3f6a1f', '#7da03a'), polen=liso('#e8a01e', '#ffe28a', rug=.7, luz=.3), lengua=liso('#a02038', '#d8405a'), espina=liso('#6a7a2a', '#d8c88a'))

@especie
def ranueno():
    """Rana tambor: lleva el trueno en la garganta. Cejas en punta de rayo, dedos con ventosa y cara de no haber roto nada."""
    c = Cuerpo('ranueno', 'rana', k=.045, celda=.0027, tinte=.01, barniz=.85); c.hueso('body', (0, .2, -.05)); c.hueso('head', (0, .3, .12), 'body'); c.hueso('sac', (0, .2, .22), 'head')
    c.p('body', (0, .29, .06), (0, .16, -.24), .165, .105, e=(1.05, .84, 1)); c.p('body', (.06, .33, .02), (.05, .22, -.2), .06, .045, m=True, k=.04); c.p('body', (0, .2, .08), (0, .13, -.18), .15, .1, e=(1.05, .75, 1), z='panza'); c.p('head', (0, .335, .12), (0, .312, .27), .155, .092, e=(1.15, .58, 1)); c.p('head', (0, .268, .13), (0, .272, .265), .146, .084, e=(1.14, .4, 1), k=.005, z='panza'); c.p('sac', (0, .205, .17), (0, .21, .2), .1, .095, e=(1.15, .92, 1), k=.03, z='saco')
    c.p('head', (.1, .4, .145), r=.062, m=True, k=.035); c.p('head', (.03, .345, .345), r=.0055, m=True, menos=True, k=.004); c.p('head', (.115, .435, .12), (.15, .5, .05), .03, .006, m=True, k=.02, z='rayo'); c.p('head', (.15, .5, .05), (.128, .515, .055), .008, .006, m=True, k=.006, z='rayo'); c.p('head', (.128, .515, .055), (.165, .58, -.01), .013, .002, m=True, k=.004, z='rayo')
    def dedos(b, f, angs, l, r=.0135):
        for an in angs: d = A(sin(an), 0, cos(an)); p1 = f + d * l * .55 + (0, .008, 0); t = A(*(f + d * l)); t[1] = .012; c.p(b, f, p1, r * 1.1, r * .8, m=True, k=.012, z='pata'); c.p(b, p1, t, r * .8, r * .62, m=True, k=.008, z='pata'); c.p(b, t, r=r * 1.55, e=(1, .6, 1), m=True, k=.007, z='yema')
    a, e, f = A(.13, .2, .1), A(.22, .13, .115), A(.205, .028, .185); c.pareja('arm', a, 'body'); c.pareja('fore', e, 'armL'); c.p('armL', a, e, .05, .034, m=True); c.p('foreL', e, f, .036, .021, m=True); c.p('foreL', e * .7 + f * .3, r=.035, m=True); dedos('foreL', f, (-.55, .05, .65, 1.3), .088)
    a, e, f = A(.1, .15, -.2), A(.29, .215, .0), A(.235, .035, -.25); g = A(.3, .024, -.03); c.pareja('leg', a, 'body'); c.pareja('shin', e, 'legL'); c.p('legL', a, e, .082, .05, m=True); c.p('legL', a * .5 + e * .5 + (0, .02, -.02), r=.068, m=True); c.p('shinL', e, f, .048, .026, m=True); c.p('shinL', e * .65 + f * .35, r=.045, m=True); c.p('shinL', f, g, .03, .02, m=True, k=.02); dedos('shinL', g, (-.4, .02, .42, .9), .125, .0145)
    c.ojo((.03, .412, .155), (.93, .16, .4), .046, c='#ffb31c', pw=.5, iris=.82, hunde=.55, mira=.5)
    def piel(z):
        f = fbm(z.V, 11, 4); pan, sac, ray, yem = np.clip(z.es('panza') + vientre(z, .1, .26), 0, 1), z.es('saco'), z.es('rayo'), z.es('yema'); d, b, i = celdas(z.V, 60, 2); g = st(.42, .1, d) * (i > .7); C = mez(col("#0f2a86"), col('#2f78e0'), f * .8 + .35 * z.N[:, 1])
        q = np.abs(z.x) - .075 - .028 * (np.abs(((z.z * 9.5) % 1) - .5) * 4 - 1); zig = st(.013, .008, np.abs(q)) * st(.05, .3, z.N[:, 1]) * (z.z < .27) * (z.y > .17); C = mez(C, col('#ffe04a'), np.maximum(zig, ray)); C = mez(C, col('#f3e2a8') * (.8 + .3 * f)[:, None], pan); C = mez(C, mez(col('#ff9d2e'), col('#ffd76a'), .5 + .5 * sin(z.y * 160)), sac * .9); C = mez(C, col('#ff7a3c'), np.maximum(yem, z.es('pata') * .8)); C = mez(C, col('#0a1238'), st(.004, .002, np.abs(z.y - .3 + .02 * (z.z - .2))) * (z.z > .1) * (z.es('panza') < .7) * .0)
        ti = np.hypot(np.hypot(np.abs(z.x) - .16, z.y - .335), z.z - .09); C = mez(C, col('#101c4a'), st(.03, .026, ti)); C = mez(C, col('#6fa2f0'), st(.018, .015, ti)); return dict(h=g * .003 * (1 - sac) + sac * .0025 * sin(z.y * 160) + (f - .5) * .002, col=C, rug=.32 + .2 * g, luz=np.maximum(zig * .12, ray * .35), tra=yem * .5)
    return c, piel, {}
