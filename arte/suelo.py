"""Texturas del suelo que se repiten sin costura: pasto corto, camino de tierra con guijarros y roca fracturada.
Uso: suelo.py carpeta   ->  s-pasto-c.webp (color) y s-pasto-n.webp (relieve en RG, altura en B); igual para camino y roca."""
import sys, os
from comunes import *
from PIL import Image
from scipy.ndimage import gaussian_filter
N = 1024; yy, xx = np.mgrid[0:N, 0:N] / N
def rn(p, s):  # ruido repetible con periodo p
    r = np.random.RandomState(s).rand(p, p); X, Y = xx * p, yy * p; i, j = X.astype(int), Y.astype(int); u, v = X - i, Y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); i1, j1 = (i + 1) % p, (j + 1) % p
    return (r[j, i] * (1 - u) + r[j, i1] * u) * (1 - v) + (r[j1, i] * (1 - u) + r[j1, i1] * u) * v
def fb(p, s, o=5): return sum(rn(p * 2 ** k, s + k) * .5 ** k for k in range(o)) / sum(.5 ** k for k in range(o))
def cel(p, s, warp=0):
    r = np.random.RandomState(s); P = r.rand(p, p, 2); I = r.rand(p, p); X, Y = xx * p + warp * (fb(4, s + 9) - .5) * p, yy * p + warp * (fb(4, s + 19) - .5) * p; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); d1 = np.full((N, N), 9.); d2 = d1.copy(); id = np.zeros((N, N))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): q = P[(j + b) % p, (i + a) % p]; d = np.hypot(i + a + q[..., 0] - X, j + b + q[..., 1] - Y); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); id = np.where(m, I[(j + b) % p, (i + a) % p], id); d1 = np.minimum(d1, d)
    return d1, d2 - d1, id
S = lambda c: np.where(np.clip(c, 0, 1) <= .0031308, np.clip(c, 0, 1) * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
def guarda(dst, n, C, H, k):
    H = (H - np.percentile(H, .5)) / (np.percentile(H, 99.5) - np.percentile(H, .5)); H = np.clip(H, 0, 1); gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * k; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); hueco = np.clip((H - gaussian_filter(H, 14, mode='wrap')) * 1.6 + 1, .45, 1.25); C = C * hueco[..., None]
    Image.fromarray((S(C) * 255).astype(np.uint8)).save(f'{dst}/s-{n}-c.webp', quality=84, method=6); Image.fromarray((np.clip(np.dstack([-gx / l * .5 + .5, gy / l * .5 + .5, H]), 0, 1) * 255).astype(np.uint8)).save(f'{dst}/s-{n}-n.webp', quality=84, method=6)
def hierba(C, H, n, largo, ancho, c0, c1, s):
    r = np.random.RandomState(s)
    for _ in range(n):  # cada brizna se pinta encima, con su propia altura
        x, y, a, L, W = r.rand() * N, r.rand() * N, r.rand() * 6.28, largo * (.5 + r.rand()), ancho * (.6 + .8 * r.rand()); cu = (r.rand() - .5) * 1.2; m = int(L * 1.3); t = np.linspace(0, 1, m); px = x + np.cos(a + cu * t) * L * t; py = y + np.sin(a + cu * t) * L * t; w = W * np.sin(np.clip(t * .9 + .1, 0, 1) * pi) ** .6; k = max(2, int(W * 2.2)); v = np.linspace(-1, 1, k * 2 + 1); nx, ny = -np.sin(a + cu * t), np.cos(a + cu * t)
        X = (px[:, None] + nx[:, None] * w[:, None] * v).astype(int) % N; Y = (py[:, None] + ny[:, None] * w[:, None] * v).astype(int) % N; h0 = H[int(y) % N, int(x) % N]; h = h0 + .05 + .16 * t[:, None] * (1 - .55 * t[:, None]) + .03 * (1 - np.abs(v)); q = h > H[Y, X]; col_ = mez(c0, c1, np.clip(r.rand() * .6 + .5 * t[:, None] * np.ones_like(h), 0, 1)) * (.8 + .35 * (np.abs(v) < .25))[None, :, None]; H[Y[q], X[q]] = np.broadcast_to(h, X.shape)[q]; C[Y[q], X[q]] = col_[q]
if __name__ == '__main__':
    dst = sys.argv[1]; os.makedirs(dst, exist_ok=True)
    H = fb(8, 1) * .3; C = mez(col('#2a2012'), col('#4c3c22'), fb(16, 5)); d, b, i = cel(40, 3, .3); g = st(.32, .1, d) * (i > .8); H += g * .08; C = mez(C, col('#7c766a'), g * .8)
    hierba(C, H, 1500, 40, 2.4, col('#5c4c22'), col('#9c8648'), 2); hierba(C, H, 6500, 46, 2.6, col('#1c330a'), col('#54731c'), 3); hierba(C, H, 4200, 40, 2.2, col('#2c4a10'), col('#7d9a30'), 4); r = np.random.RandomState(6)
    for _ in range(170):  # tréboles
        x, y, R, h0 = r.rand() * N, r.rand() * N, 7 + 5 * r.rand(), .5 + .14 * r.rand()
        for k in range(3): a = k * 2.094 + r.rand() * .3; cx, cy = x + np.cos(a) * R * .8, y + np.sin(a) * R * .8; X, Y = np.meshgrid(np.arange(int(cx - R), int(cx + R)), np.arange(int(cy - R), int(cy + R))); q = np.hypot(X - cx, Y - cy) / (R * .82); m = q < 1; X, Y, q = X[m] % N, Y[m] % N, q[m]; H[Y, X] = np.maximum(H[Y, X], h0 + .05 * (1 - q)); C[Y, X] = mez(col('#3d6a1c'), col('#83a848'), .3 + .7 * st(.35, .5, q) * st(.75, .6, q))
    guarda(dst, 'pasto', C, H, 5.5)
    f = fb(6, 21, 7); f2 = fb(24, 25, 5); H = f * .5 + f2 * .16; C = mez(col('#6a4a2e'), col('#b08a5c'), f2 * .7 + (f - .3) * .5)
    for p, s, pr, al in ((60, 31, .66, .1), (26, 32, .78, .2), (13, 33, .9, .3)):  # guijarros de tres tamaños, medio enterrados
        d, b, i = cel(p, s, .15); R = .26 + .16 * ((i * 7) % 1); m = st(R, R * .7, d) * (i > pr); dom = np.sqrt(np.clip(1 - (d / R) ** 2, 0, 1)) * (i > pr); H = np.maximum(H, m * (.38 + al * dom + .04 * f2)); cp = mez(col('#7d7468'), col('#c4b8a2'), ((i * 13) % 1)[..., None] * 1.) if False else mez(col('#6e6457'), col('#a89a82'), (i * 13) % 1); C = mez(C, cp * (.8 + .4 * f2)[..., None], m)
    d, b, i = cel(9, 40, .5); gr = st(.03, .0, b) * st(.45, .3, f2) * .7; H -= gr * .1; C = C * (1 - .5 * gr)[..., None]; guarda(dst, 'camino', C, H, 7)
    w = .10; d, b, i = cel(5, 51, .9); d2, b2, i2 = cel(13, 52, .6); f = fb(5, 53, 7); f2 = fb(32, 57, 4); e = np.sin(yy * 2 * pi * 9 + (fb(3, 60) - .5) * 9); H = i * .4 + i2 * .16 + f * .7 + .045 * e + .12 * f2 - .24 * st(.05, 0, b) - .09 * st(.05, 0, b2); C = mez(col('#6c655c'), col('#b4aa9a'), f * .7 + .3 * i2 + .06 * e); C = mez(C, col('#8f7a5e'), st(.55, .75, fb(7, 71)) * .5); C = C * (1 - .5 * st(.03, 0, b) - .3 * st(.04, 0, b2))[..., None]; li = st(.62, .7, fb(20, 80, 4)); C = mez(C, col('#b8b894'), li * .5); guarda(dst, 'roca', C, H, 9)
