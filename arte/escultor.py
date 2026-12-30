"""Escultor de Crestabruma: volúmenes que se funden -> escultura densa con relieve -> malla ligera con texturas horneadas.
Usa Blender (módulo bpy) para reducir la malla, calcular la sombra de contacto y hacer los retratos."""
import numpy as np, json, os, time
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import bpy, xatlas
F = np.float32
A = lambda *v: np.array(v, dtype=np.float64)

# ---------- ruido y celdas ----------
def _h(ix, iy, iz, s=0):
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1274126177).astype(np.int64)
    n = (n ^ (n >> 13)) * 1274126177
    n = n ^ (n >> 16)
    return (n & 0xffffff) / 0xffffff
def ruido(P, f=1.0, s=0):
    P = np.asarray(P) * f; i = np.floor(P).astype(np.int64); t = P - i; t = t * t * t * (t * (t * 6 - 15) + 10); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
                r = r + w * _h(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c, s)
    return r
def fbm(P, f=1.0, o=4, s=0, g=0.5):
    r, a, n = 0, 1, 0
    for k in range(o): r = r + a * ruido(P, f * 2.03 ** k, s + k); n += a; a *= g
    return r / n
def cresta(P, f=1.0, o=4, s=0):
    r, a, n = 0, 1, 0
    for k in range(o): r = r + a * (1 - np.abs(2 * ruido(P, f * 2.1 ** k, s + k) - 1)); n += a; a *= .5
    return r / n
def celdas(P, f, s=0, j=.75):
    """Celdas de Voronoi: distancia al centro, al borde vecino y número de celda."""
    Q = np.asarray(P) * (f[:, None] if np.ndim(f) else f); i = np.floor(Q).astype(np.int64); d1 = np.full(len(Q), 9.); d2 = d1.copy(); idc = np.zeros(len(Q))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                k = i + (a, b, c); o = np.stack([_h(k[:, 0], k[:, 1], k[:, 2], s + q) for q in (1, 2, 3)], 1)
                d = np.sqrt((((k + .5 + (o - .5) * j) - Q) ** 2).sum(1)); m = d < d1
                d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1); idc = np.where(m, o[:, 0], idc)
    return d1, d2 - d1, idc
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def col(h): h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mez(a, b, t): t = np.asarray(t)[..., None] if np.ndim(t) else t; return a * (1 - t) + b * t
def bez(pts, n):
    """Curva suave (Catmull-Rom) por los puntos dados."""
    p = np.array(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); u = np.linspace(0, len(pts) - 1 - 1e-9, n); i = u.astype(int); t = (u - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
mir = lambda p: A(-p[0], p[1], p[2])

# ---------- cuerpo ----------
class Cuerpo:
    def __init__(s, id, clase, k=.04, celda=.006, **o):
        s.id, s.clase, s.k, s.celda, s.o = id, clase, k, celda, o
        s.huesos, s.pz, s.partes, s.ojos = {}, [], [], []
        s.hueso('root', (0, 0, 0), None)
    def hueso(s, n, p, padre='root'): s.huesos[n] = dict(p=[float(x) for x in p], parent=padre)
    def pareja(s, n, p, padre):  # huesos izquierdo y derecho; el padre termina en L si también es par
        s.hueso(n + 'L', p, padre); s.hueso(n + 'R', mir(p), padre[:-1] + 'R' if padre.endswith('L') and padre[:-1] + 'R' in s.huesos else padre)
    def p(s, b, p, q=None, r=.1, r2=None, e=(1, 1, 1), k=None, z='piel', m=False, menos=False):
        """Volumen: de p a q con radios r y r2; e achata; z nombra la zona; m lo refleja; menos lo talla."""
        q = p if q is None else q; r2 = r if r2 is None else r2
        for L in ((1, -1) if m else (1,)):
            s.pz.append(dict(b=b if L > 0 or not b.endswith('L') else b[:-1] + 'R', p=A(p[0] * L, p[1], p[2]), q=A(q[0] * L, q[1], q[2]), r=r, s=r2, e=A(*e), k=k or s.k, z=z, menos=menos))
    @staticmethod
    def dist(o, X):
        d = o['q'] - o['p']; L = d @ d; Y = X - o['p']
        t = np.clip(Y @ d / L, 0, 1) if L > 1e-12 else np.zeros(len(X)); R = o['r'] + (o['s'] - o['r']) * t; Y = Y - t[:, None] * d
        if (o['e'] == 1).all(): return np.sqrt((Y ** 2).sum(1)) - R
        a = o['e'][None] * R[:, None]; u = Y / a; k0 = np.sqrt((u ** 2).sum(1)); k1 = np.sqrt(((u / a) ** 2).sum(1)) + 1e-9
        return k0 * (k0 - 1) / k1
    def campo(s, X):
        D = np.full(len(X), 9.)
        for o in s.pz:
            e = s.dist(o, X); k = o['k']
            if o['menos']: h = np.maximum(k - np.abs(D + e), 0) / k; D = np.maximum(D, -e) + h * h * k / 4
            else: h = np.maximum(k - np.abs(D - e), 0) / k; D = np.minimum(D, e) - h * h * k / 4
        return D
    def esculpir(s):
        P = [o for o in s.pz if not o['menos']]; lo = np.min([np.minimum(o['p'], o['q']) - max(o['r'], o['s']) * o['e'].max() for o in P], 0) - .05; hi = np.max([np.maximum(o['p'], o['q']) + max(o['r'], o['s']) * o['e'].max() for o in P], 0) + .05
        c = s.celda; n = np.ceil((hi - lo) / c).astype(int) + 1; D = np.full(n, 9., F); ax = [lo[i] + np.arange(n[i]) * c for i in range(3)]
        for o in s.pz:
            k = o['k']; R = max(o['r'], o['s']) * o['e'].max() + k + 3 * c; a = np.maximum(((np.minimum(o['p'], o['q']) - R - lo) / c).astype(int), 0); b = np.minimum(((np.maximum(o['p'], o['q']) + R - lo) / c).astype(int) + 2, n)
            if (b <= a).any(): continue
            S = tuple(slice(a[i], b[i]) for i in range(3)); G = np.stack(np.meshgrid(*[ax[i][S[i]] for i in range(3)], indexing='ij'), -1).reshape(-1, 3); e = s.dist(o, G).reshape(b - a).astype(F); V = D[S]
            if o['menos']: h = np.maximum(k - np.abs(V + e), 0) / k; D[S] = np.maximum(V, -e) + h * h * k / 4
            else: h = np.maximum(k - np.abs(V - e), 0) / k; D[S] = np.minimum(V, e) - h * h * k / 4
        V, T, _, _ = marching_cubes(D, 0., spacing=(c,) * 3); V = V + lo; T = T[:, ::-1] if _signo(V, T) < 0 else T
        return _suelda(V, T, c * .33)
    def pesos(s, V, tau):
        P = [o for o in s.pz if not o['menos']]; D = np.stack([s.dist(o, V) for o in P], 1); m = D.min(1, keepdims=True); W = np.exp(-(D - m) / tau); W /= W.sum(1, keepdims=True); return P, W
    def superficie(s, o, d):
        """Punto de la piel saliendo desde o en dirección d (para pegar ojos, cuernos y placas)."""
        o, d = A(*o), A(*d) / np.linalg.norm(d); t = np.arange(0, .9, .002); D = s.campo(o + t[:, None] * d); i = np.argmax(D > 0); return o + d * t[i]
    def normal(s, p, h=.004): return (lambda g: g / np.linalg.norm(g))(A(*[(s.campo((p + v)[None]) - s.campo((p - v)[None]))[0] for v in np.eye(3) * h]))

    # ---------- piezas duras y membranas (malla propia, una versión densa y otra ligera) ----------
    def tubo(s, b, pts, r, z='cuerno', n=(60, 16), low=(9, 6), forma=None, m=False, cierra=True):
        """Barrido por una curva. r: radios a lo largo; forma(t, ang) multiplica el radio (anillos, filos)."""
        for L in ((1, -1) if m else (1,)):
            pp = [mir(q) if L < 0 else q for q in pts]; bb = b if L > 0 else (b[:-1] + 'R' if b.endswith('L') else b)
            s.partes.append(dict(b=bb, z=z, hi=_tubo(pp, r, *n, forma, L, cierra), lo=_tubo(pp, r, *low, None, L, cierra)))
    def hoja(s, b, f, z='aleta', n=(70, 40), low=(10, 5), m=False):
        """Lámina de dos caras: f(u, v) -> punto."""
        for L in ((1, -1) if m else (1,)):
            bb = b if L > 0 else (b[:-1] + 'R' if isinstance(b, str) and b.endswith('L') else b); s.partes.append(dict(b=bb, z=z, hi=_hoja(f, *n, L), lo=_hoja(f, *low, L), doble=True))
    def malla(s, b, V, T, z, m=False, low=None, uv=None):
        for L in ((1, -1) if m else (1,)):
            X = np.array(V, float) * (L, 1, 1); Y = np.array(T)[:, ::L]; bb = b if L > 0 else (b[:-1] + 'R' if b.endswith('L') else b); d = dict(V=X, T=Y, t=np.zeros(len(X)), a=np.zeros(len(X)) if uv is None else uv)
            s.partes.append(dict(b=bb, z=z, hi=d, lo=None, caras=low))
    def ojo(s, o, d, r, hunde=.42, **k):
        """Ojo a cada lado; sale de o hacia d hasta tocar la piel. Talla la cuenca."""
        p = A(*o) if k.pop('fijo', False) else s.superficie(o, d); n = A(*d) / np.linalg.norm(d); c = p - n * r * hunde; L = not k.get('uno'); b = k.pop('hueso', 'head')
        if k.pop('parpado', True):  # borde grueso, más pesado arriba
            s.p(b, c, r=r * 1.17, k=r * .7, z='parpado', m=L); s.p(b, c + n * r * .2 - (0, r * .06, 0), r=r * .99, k=r * .1, m=L, menos=True)
        s.ojos.append(dict(p=[float(x) for x in c], n=[float(x) for x in n], r=r, **k)); return c

def _suelda(V, T, r):
    """Junta puntos casi pegados: sin triángulos astilla no hay motas en la sombra."""
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components; e = np.vstack([T[:, :2], T[:, 1:], T[:, ::2]]); e = e[np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) < r]
    n, l = connected_components(sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V),) * 2), False); k = np.bincount(l, minlength=n); V = np.stack([np.bincount(l, V[:, i], n) / k for i in range(3)], 1); T = l[T]; return V, T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
def _signo(V, T): return np.einsum('ij,ij->', V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]]))
def _tubo(pts, r, n, k, forma, L=1, cierra=True):
    C = bez(pts, n + 1); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12; t = np.linspace(0, 1, n + 1); R = np.interp(t, np.linspace(0, 1, len(r)), r)
    u = np.cross(T[0], [0, 1, 0]); u = u if np.linalg.norm(u) > .2 else np.cross(T[0], [1, 0, 0]); V, N = [], []
    for i in range(n + 1): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); N.append((u, np.cross(T[i], u)))
    a = np.linspace(0, 2 * np.pi, k + 1); a = a if L > 0 else -a; tt, aa = np.meshgrid(t, a, indexing='ij'); f = forma(tt, aa) if forma else np.ones_like(tt); N = np.array(N)
    P = C[:, None] + (N[:, 0][:, None] * np.cos(a)[None, :, None] + N[:, 1][:, None] * np.sin(a)[None, :, None]) * (R[:, None] * f)[..., None]
    i, j = np.meshgrid(np.arange(n), np.arange(k), indexing='ij'); q = (i * (k + 1) + j).ravel(); F1 = np.stack([q, q + 1, q + k + 1], 1); F2 = np.stack([q + 1, q + k + 2, q + k + 1], 1); T = np.vstack([F1, F2])
    if L < 0: T = T[:, ::-1]
    P = P.reshape(-1, 3); d = dict(V=P, T=T, t=tt.ravel(), a=aa.ravel())
    return d
def _hoja(f, n, m, L):
    u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1), indexing='ij'); P = f(u.ravel(), v.ravel()) * (L, 1, 1); i, j = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); q = (i * (m + 1) + j).ravel()
    T = np.vstack([np.stack([q, q + 1, q + m + 1], 1), np.stack([q + 1, q + m + 2, q + m + 1], 1)]); return dict(V=P, T=T if L > 0 else T[:, ::-1], t=u.ravel(), a=v.ravel())
def normales(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, T[:, i], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-15)
def suaviza(T, x, n, veces=1):
    import scipy.sparse as sp
    i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]]); j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]]); M = sp.coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr(); M = M + M.T; M = sp.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    for _ in range(veces): x = M @ x
    return x

def motas(T, x, n, tol=.1):
    """Quita puntos sueltos que no se parecen a sus vecinos (motas negras)."""
    for _ in range(3): m = suaviza(T, x, n, 3); x = np.where(np.abs(x - m) > tol, m, x)
    return x

# ---------- Blender ----------
def _limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def a_blender(n, V, T, cols=None):
    m = bpy.data.meshes.new(n); m.vertices.add(len(V)); m.vertices.foreach_set('co', np.asarray(V, F).ravel()); m.loops.add(len(T) * 3); m.loops.foreach_set('vertex_index', np.asarray(T, np.int32).ravel()); m.polygons.add(len(T)); m.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, dtype=np.int32)); m.update(calc_edges=True); m.validate()
    o = bpy.data.objects.new(n, m); bpy.context.scene.collection.objects.link(o)
    for k, C in (cols or {}).items(): a = m.color_attributes.new(k, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([C, np.ones((len(C), 1))]).astype(F).ravel())
    return o
def de_blender(o):
    m = o.data; V = np.empty(len(m.vertices) * 3, F); m.vertices.foreach_get('co', V); m.calc_loop_triangles(); T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T); return V.reshape(-1, 3).astype(float), T.reshape(-1, 3)
def reduce(V, T, caras):
    if len(T) <= caras: return V, T
    o = a_blender('r', V, T); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = caras / len(T); g = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(g); m = bpy.data.meshes.new_from_object(e); q = bpy.data.objects.new('q', m); r = de_blender(q); bpy.data.objects.remove(o); bpy.data.objects.remove(q); return r
def sombra(V, T, muestras=24, dist=.35):
    """Sombra de contacto por vértice, calculada con Cycles."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = muestras; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = dist
    o = a_blender('ao', V, T, {'ao': np.ones((len(V), 3))}); o.data.color_attributes.active_color = o.data.color_attributes['ao']; o.data.materials.append(bpy.data.materials.new('m')); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    p = a_blender('suelo', A((-4, -.002, -4), (4, -.002, -4), (4, -.002, 4), (-4, -.002, 4)), np.array([[0, 2, 1], [0, 3, 2]])) if False else None
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO'); c = np.empty(len(V) * 4, F); o.data.color_attributes['ao'].data.foreach_get('color', c); bpy.data.objects.remove(o); return c.reshape(-1, 4)[:, 0].astype(float)

# ---------- acabado ----------
class Zona:
    """Lo que ve la función que pinta: puntos, normales y a qué zona pertenece cada punto."""
    def __init__(s, V, N, Z, t=None, a=None): s.V, s.N, s.Z, s.t, s.a = V, N, Z, t, a; s.x, s.y, s.z = V.T; s.n = len(V)
    def es(s, *q): return sum((s.Z.get(k, np.zeros(s.n)) for k in q), np.zeros(s.n))
def _acaba(d, z, fn, W=None):
    V, T = d['V'], d['T']; N = normales(V, T); c = Zona(V, N, W if W else {z: np.ones(len(V))}, d.get('t'), d.get('a')); r = fn(c)
    h = np.asarray(r.get('h', 0)) * np.ones(len(V)); d['V'] = V + N * h[:, None]; d['N'] = normales(d['V'], T); L = suaviza(T, d['V'], len(V), 3) - d['V']; e = np.linalg.norm(V[T[:, 0]] - V[T[:, 1]], axis=1).mean()
    d['cav'] = np.clip(-np.einsum('ij,ij->i', L, d['N']) / e, -1, 1)  # + arista, - surco
    for k, q in (('col', .5), ('rug', .6), ('luz', 0), ('pelo', 0), ('tra', 0)): x = np.asarray(r.get(k, q), float); d[k] = np.broadcast_to(x, (len(V), 3) if k == 'col' else (len(V),)).copy()
    return d
class Obra:
    """Escultura densa terminada. fn(zona) pinta la piel; duras = {zona: fn} pinta cada pieza."""
    def __init__(s, c, fn, duras, ao=20):
        t = time.time(); _limpia(); s.c = c; V, T = c.esculpir() if c.pz else (np.zeros((0, 3)), None); P, W = c.pesos(V, c.o.get('tinte', .006)) if c.pz else ([], None); Z = {}
        for i, o in enumerate(P): Z[o['z']] = Z.get(o['z'], 0) + W[:, i]
        s.g = [_acaba(dict(V=V, T=T), 'piel', fn, Z)] if len(P) else []; s.ini = 0
        for q in c.partes: s.g.append(_acaba(dict(q['hi']), q['z'], duras[q['z']] if q['z'] in duras else duras['*'])); s.g[-1]['pieza'] = q
        n = np.cumsum([0] + [len(g['V']) for g in s.g]); VV = np.vstack([g['V'] for g in s.g]); TT = np.vstack([g['T'] + n[i] for i, g in enumerate(s.g)]); ocl = sombra(VV, TT, ao) if ao else np.ones(len(VV))
        for i, g in enumerate(s.g): g['ao'] = suaviza(g['T'], motas(g['T'], ocl[n[i]:n[i + 1]], len(g['V'])), len(g['V']), 2); g['cav'] = motas(g['T'], g['cav'], len(g['V']), .12)
        s.V, s.T, s.n = VV, TT, n; print(f"{c.id}: {len(VV)} puntos, {time.time() - t:.1f}s", flush=True)
    def color(s, g):  # el surco se oscurece y la arista se desgasta
        k = np.clip(.5 + .5 * g['ao'] ** 1.3, 0, 1) * np.clip(1 + .75 * g['cav'], .45, 1.5); return np.clip(g['col'] * k[:, None], 0, 1)
    # ---------- foto con Cycles ----------
    def foto(s, ruta, w=640, h=520, yaw=.6, pitch=.14, zoom=1., spp=24, fondo=None, centro=None, retrato=False):
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.view_transform = 'AgX' if not retrato else 'Standard'; sc.view_settings.exposure = .25
        R = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)  # y arriba -> z arriba
        if not getattr(s, 'obs', None):
            s.obs = []
            C = np.vstack([s.color(g) for g in s.g]); X = np.stack([np.concatenate([g['rug'] for g in s.g]), np.concatenate([g['luz'] for g in s.g]), np.concatenate([g['tra'] for g in s.g])], 1); o = a_blender(s.c.id, R(s.V), s.T, {'c': C, 'x': X}); o.data.shade_smooth(); s.obs.append(o)
            m = bpy.data.materials.new('p'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'c'; ax = nt.nodes.new('ShaderNodeVertexColor'); ax.layer_name = 'x'; sp = nt.nodes.new('ShaderNodeSeparateColor'); L = nt.links; L.new(at.outputs[0], b.inputs['Base Color']); L.new(ax.outputs[0], sp.inputs[0]); L.new(sp.outputs[0], b.inputs['Roughness'])
            L.new(at.outputs[0], b.inputs['Emission Color']); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 5; L.new(sp.outputs[1], mu.inputs[0]); L.new(mu.outputs[0], b.inputs['Emission Strength']); b.inputs['Coat Weight'].default_value = s.c.o.get('barniz', .3); b.inputs['Coat Roughness'].default_value = .2; b.inputs['Subsurface Weight'].default_value = .12; b.inputs['Subsurface Radius'].default_value = (.03, .012, .008); b.inputs['Subsurface Scale'].default_value = .5; o.data.materials.append(m)
            for e in s.c.ojos:
                for L_ in (1, -1):
                    if e.get('uno') and L_ < 0: continue
                    s.obs += _ojo3d(R(A(e['p'][0] * L_, *e['p'][1:])), R(A(e['n'][0] * L_, *e['n'][1:])), e)
            bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); fl = bpy.context.object; fm = bpy.data.materials.new('s'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF' if 'Principled BSDF' in fm.node_tree.nodes else fm.node_tree.nodes[0].name].inputs['Base Color'].default_value = (.16, .17, .13, 1); fl.data.materials.append(fm); s.suelo = fl
            w_ = sc.world; w_.use_nodes = True; bg = next(n for n in w_.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.42, .55, .75, 1); bg.inputs[1].default_value = .75
            for rot, en, cc in (((.75, .15, .7), 4.2, (1, .93, .82)), ((1.2, 0, 3.6), 1.6, (.7, .85, 1))): l = bpy.data.lights.new('l', 'SUN'); l.energy = en; l.color = cc; l.angle = .06; lo = bpy.data.objects.new('l', l); lo.rotation_euler = rot; sc.collection.objects.link(lo)
            s.cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.cam.data.lens = 60; sc.collection.objects.link(s.cam); sc.camera = s.cam
        s.suelo.hide_render = retrato; sc.render.film_transparent = retrato
        import mathutils as mu_
        lo, hi = R(s.V).min(0), R(s.V).max(0); c = (lo + hi) / 2 if centro is None else R(A(*centro)); d = np.linalg.norm(hi - lo) * 1.55 / zoom * max(1, h / w); v = A(np.sin(yaw) * np.cos(pitch), -np.cos(yaw) * np.cos(pitch), np.sin(pitch)); s.cam.location = c + v * d; s.cam.rotation_euler = mu_.Vector(v).to_track_quat('Z', 'Y').to_euler()
        sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = ruta; bpy.ops.render.render(write_still=True); return ruta
def _iris(e, n=256):
    """Dibuja el ojo mirando al frente: iris con fibras, borde oscuro y pupila."""
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]; r = np.hypot(x, y); a = np.arctan2(y, x); R = e.get('iris', .72); c = col(e.get('c', '#e8a030')); k = st(0, R, r); fib = .8 + .35 * np.interp((a * 9 + r * 5) % 6.283, np.linspace(0, 6.283, 40), np.random.RandomState(4).rand(40))
    I = mez(np.clip(c * 1.7 + .12, 0, 1), c * .75, k) * fib[..., None]; I = mez(I, c * .12, st(R * .86, R, r)); pw = e.get('pw', .36); px = np.hypot(x / (e.get('raja', pw)), y / (pw if 'raja' not in e else .62)); I = mez(np.zeros(3) + .004, I, st(.92, 1.06, px)); return mez(I, col(e.get('blanco', '#140d0a')), st(R * .98, R * 1.03, r))
def _ojo3d(p, n, e):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=e['r'], location=p); o = bpy.context.object; o.data.shade_smooth(); m = bpy.data.materials.new('o'); m.use_nodes = True; nt = m.node_tree; b = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .06; b.inputs['Coat Weight'].default_value = 1
    I = _iris(e, 128) if not e.get('comp') else np.ones((8, 8, 3)) * col(e['c']); im = bpy.data.images.new('i', I.shape[1], I.shape[0], float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709' if 'Linear Rec.709' in [q.identifier for q in type(im.colorspace_settings).bl_rna.properties['name'].enum_items] else 'Non-Color'; im.pixels.foreach_set(np.dstack([I[::1], np.ones(I.shape[:2])]).astype(F).ravel())
    f = n / np.linalg.norm(n); f = f * 1.; mira = e.get('mira', .35); f = f * (1 - mira) + A(0, -1, 0) * mira; f /= np.linalg.norm(f); r = np.cross(A(0, 0, 1), f) * -1; r /= np.linalg.norm(r); u = np.cross(r, f) * -1; u = u if u[2] > 0 else -u; uv = o.data.uv_layers.active.data; co = [v.co for v in o.data.vertices]
    for l in o.data.loops: v = np.array(co[l.vertex_index]) / e['r']; k = .5 if v @ f > 0 else 9; uv[l.index].uv = (.5 + k * (v @ r) if k < 1 else 0, .5 + k * (v @ u) if k < 1 else 0)
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.extension = 'EXTEND'; nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if e.get('luz'): nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = e['luz'] * 3
    o.data.materials.append(m); return [o]
