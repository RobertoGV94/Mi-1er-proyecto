"""Ramas con hojas renderizadas en Blender, con transparencia: hojas.py carpeta -> h-roble.webp, h-pino.webp"""
import sys; from escena import *; from PIL import Image; from scipy.ndimage import distance_transform_edt
def junta(L): n = np.cumsum([0] + [len(d['V']) for d in L]); return dict(V=np.vstack([d['V'] for d in L]), T=np.vstack([d['T'] + n[i] for i, d in enumerate(L)]), t=np.concatenate([d['t'] for d in L]), a=np.concatenate([d['a'] for d in L]))
from escultor import _tubo, _hoja
def rama_roble():
    c = cosa('hr'); r = np.random.RandomState(5); T, H, K = [], [], []
    for i in range(11): a = i * 2.4; l = .32 + .3 * r.rand(); p = A(cos(a) * l, sin(a) * l, .06 * r.rand()); T.append(_tubo([(0, 0, 0), p * .5 + A(.02, .03, .02), p], [.012, .008, .003], 14, 6, None)); K.append(p)
    for i in range(210):
        k = K[i % 11]; t = .3 + .75 * r.rand(); p = k * t + A(*(r.rand(3) - .5)) * (.2, .2, .14); d = A(k[0], k[1], 0) / np.linalg.norm(k[:2]) + A(*(r.rand(3) - .5)) * 1.5; n = A((r.rand() - .5) * 1.1, (r.rand() - .5) * 1.1 + .25, 1); d /= np.linalg.norm(d); n = n - d * (n @ d); n /= np.linalg.norm(n); s = np.cross(d, n); l, w = .135 + .06 * r.rand(), .042 + .014 * r.rand(); tono = r.rand()
        f = lambda u, v: p + np.outer(u * l, d) + np.outer((v - .5) * 2 * w * np.sin(np.clip(u * .96 + .04, 0, 1) ** .8 * pi) ** .7 * (1 + .22 * sin(u * 22)), s) + np.outer(np.abs(v - .5) * w * .8 - u ** 2 * .03, n); h = _hoja(f, 12, 6, 1); h['t'] = h['t'] * .98 + np.floor(tono * 9); H.append(h)
    for z, L in (('t', T), ('h', H)): c.partes.append(dict(b='root', z=z, hi=junta(L), lo=None))
    def ho(z): u, t = z.t % 1, np.floor(z.t) / 9; v = np.abs(z.a - .5); C = mez(mez(col('#2f5a14'), col('#86a834'), t), col('#b5b84a'), st(.8, .95, t) * .6); C = mez(C, col('#cfe08a'), st(.05, .01, v) * .5); return dict(col=C * (.85 + .3 * u)[:, None], rug=.6, tra=.6)
    return c, {'t': corteza(9), 'h': ho}
def rama_pino():
    c = cosa('hp'); r = np.random.RandomState(6); T, H = [_tubo([(0, -.62, 0), (0, 0, .02), (0, .58, 0)], [.018, .013, .004], 20, 6, None)], []
    ej = [((0, -.6 + .05 * i, .01), (0, 1, 0), .03) for i in range(23)]
    for i in range(17):
        for s in (1, -1): y = -.52 + i * .062; l = (.5 * (1 - (i / 17) ** 1.4) + .1) * (.8 + .3 * r.rand()); a = A(0, y, 0); b = A(s * l * .92, y + l * .5, (r.rand() - .5) * .1); T.append(_tubo([a, (a + b) / 2 - (0, .015, 0), b], [.007, .005, .002], 10, 5, None)); n = int(l * 46); ej += [(a + (b - a) * (j + 1) / n, (b - a) / np.linalg.norm(b - a), .05) for j in range(n)]
    for p, d, _ in ej:
        for k in range(9): e = A(*d) * (.7 + .5 * r.rand()) + A(*(r.rand(3) - .5)) * (2.3, 2.3, 1.6); e /= np.linalg.norm(e); l = .05 + .03 * r.rand(); h = _tubo([p, A(*p) + e * l * .5, A(*p) + e * l], [.0032, .0034, .0008], 2, 3, None); h['t'] = h['t'] * .98 + np.floor(r.rand() * 9); H.append(h)
    for z, L in (('t', T), ('h', H)): c.partes.append(dict(b='root', z=z, hi=junta(L), lo=None))
    return c, {'t': corteza(9), 'h': lambda z: dict(col=mez(mez(col('#16321a'), col('#4c7038'), np.floor(z.t) / 9), col('#86a058'), (z.t % 1) * .4), rug=.6, tra=.3)}
if __name__ == '__main__':
    dst = sys.argv[1]
    for n, f in (('roble', rama_roble), ('pino', rama_pino)):
        c, d = f(); o = Obra(c, None, d, 10); o.foto('/tmp/h.png', 768, 768, yaw=0, pitch=0, zoom=1.12, spp=32, centro=(0, 0, 0), retrato=True); q = np.asarray(Image.open('/tmp/h.png').convert('RGBA')).astype(float); al = q[..., 3]; ij = distance_transform_edt(al < 200, return_distances=False, return_indices=True); q[..., :3] = q[ij[0], ij[1], :3]; Image.fromarray(q.astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{dst}/h-{n}.webp', quality=88, exact=True); s = Image.new('RGB', (768, 768), (120, 140, 170)); im = Image.open('/tmp/h.png'); s.paste(im, (0, 0), im); s.save(f'/tmp/h-{n}.jpg')
