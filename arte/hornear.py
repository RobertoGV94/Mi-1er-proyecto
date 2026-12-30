"""Hornea una escultura: malla ligera + texturas + huesos, lista para el juego.
Uso: hornear.py carpeta id...   ->  carpeta/id.js, id-c.webp (color), id-n.webp (relieve), id-m.webp (sombra, brillo, luz), id-r.webp (retrato)"""
import sys, importlib, base64, json
from comunes import *
import xatlas
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
for m in ('reptiles', 'acuaticos', 'bichos', 'pelo', 'gente', 'escena'):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), m + '.py')): importlib.import_module(m)

def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def ligera(o, caras):
    """Une la piel reducida y las piezas en su versión ligera; dice de qué grupo salió cada vértice."""
    Vs, Ts, G, n = [], [], [], 0
    for i, g in enumerate(o.g):
        q = g.get('pieza')
        if q is None: V, T = reduce(g['V'], g['T'], caras)
        elif q.get('lo'): V, T = q['lo']['V'], q['lo']['T']
        else: V, T = reduce(q['hi']['V'], q['hi']['T'], q.get('caras') or 300)
        V = np.asarray(V, float); T = np.asarray(T); Vs.append(V); Ts.append(T + n); G.append(np.full(len(V), i)); n += len(V)
    return np.vstack(Vs), np.vstack(Ts), np.concatenate(G)
def pesos(o, V, G, nombres):
    W = np.zeros((len(V), len(nombres))); ix = {n: i for i, n in enumerate(nombres)}
    for i, g in enumerate(o.g):
        s = G == i; q = g.get('pieza')
        if q is None:
            P, w = o.c.pesos(V[s], o.c.o.get('flex', .02)); R = np.zeros((s.sum(), len(nombres)))
            for j, z in enumerate(P): R[:, ix[z['b']]] += w[:, j]
            W[s] = R
        elif isinstance(q['b'], str): W[s, ix[q['b']]] = 1
        else:
            for b, w in q['b'](V[s]).items(): W[np.where(s)[0], ix[b]] += w
    W = np.pad(W, ((0, 0), (0, max(0, 4 - W.shape[1])))); top = np.argsort(-W, 1)[:, :4]; top[np.take_along_axis(W, top, 1) <= 0] = 0; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); return top, w
def desdobla(V, T, N, lado):
    at = xatlas.Atlas(); at.add_mesh(V.astype(np.float32), T.astype(np.uint32), N.astype(np.float32)); co = xatlas.ChartOptions(); co.max_cost = 6; co.normal_deviation_weight = 1.2; co.max_iterations = 2; po = xatlas.PackOptions(); po.resolution = lado; po.padding = 4; po.bilinear = True; po.create_image = False
    at.generate(co, po); m, t, uv = at[0]; return m.astype(int), t.astype(int), uv.astype(float) * A(at.width, at.height) / max(at.width, at.height)
def hornea(o, dst, caras=6500, lado=1024, media=.38):
    c, id = o.c, o.c.id; t0 = time.time(); V, T, G = ligera(o, caras); N = normales(V, T); m, T, uv = desdobla(V, T, N, lado); V, N, G = V[m], N[m], G[m]; nombres = list(c.huesos); L = lado
    # trama: qué triángulo cae en cada punto de la textura
    ti = np.full((L, L), -1); bc = np.zeros((L, L, 3)); P = uv * L - .5
    for k, (a, b, d) in enumerate(P[T]):
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), d)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), d)).astype(int) + 2, L); den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1])
        if abs(den) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); l0 = ((b[1] - d[1]) * (X - d[0]) + (d[0] - b[0]) * (Y - d[1])) / den; l1 = ((d[1] - a[1]) * (X - d[0]) + (a[0] - d[0]) * (Y - d[1])) / den; l = np.stack([l0, l1, 1 - l0 - l1], -1); s = (l > -.03).all(-1) & (ti[y0:y1, x0:x1] < 0); ti[y0:y1, x0:x1][s] = k; bc[y0:y1, x0:x1][s] = l[s]
    yy, xx = np.where(ti >= 0); k = ti[yy, xx]; l = np.clip(bc[yy, xx], 0, 1); l /= l.sum(1, keepdims=True); tr = T[k]; p = (V[tr] * l[..., None]).sum(1); n = (N[tr] * l[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; gr = G[tr[:, 0]]
    C, Q, H = np.zeros((len(k), 3)), np.zeros((len(k), 3)), np.zeros((len(k), 3))
    for i, g in enumerate(o.g):
        s = np.where(gr == i)[0]
        if not len(s): continue
        hn = normales(g['V'], g['T']); nn = min(4, len(g['V'])); d, j = cKDTree(g['V']).query(p[s], k=nn, workers=2); w = 1 / (d + 1e-5) ** 2
        if g.get('pieza') is None: w = w * np.clip((hn[j] * n[s][:, None]).sum(-1) + .15, .001, None)
        w /= w.sum(1, keepdims=True); mx = lambda a: (a[j] * (w[..., None] if a.ndim > 1 else w)).sum(1); C[s] = mx(o.color(g)); Q[s] = np.stack([mx(np.clip(g['ao'], 0, 1)), mx(g['rug']), mx(g['luz'])], 1); hh = mx(hn)
        if (g.get('pieza') or {}).get('doble'): hh = hh * np.where((hh * n[s]).sum(1) < 0, -1, 1)[:, None]
        H[s] = hh / (np.linalg.norm(hh, axis=1, keepdims=True) + 1e-12)
    # relieve en el mismo marco que calcula three.js a partir de las derivadas
    e1, e2 = V[tr[:, 1]] - V[tr[:, 0]], V[tr[:, 2]] - V[tr[:, 0]]; U = np.stack([uv[:, 0], 1 - uv[:, 1]], 1); d1, d2 = U[tr[:, 1]] - U[tr[:, 0]], U[tr[:, 2]] - U[tr[:, 0]]; q1, q0 = np.cross(e2, n), np.cross(n, e1); Tn, B = q1 * d1[:, :1] + q0 * d2[:, :1], q1 * d1[:, 1:] + q0 * d2[:, 1:]; esc = 1 / np.sqrt(np.maximum((Tn ** 2).sum(1), (B ** 2).sum(1)) + 1e-30); M = np.stack([Tn * esc[:, None], B * esc[:, None], n], -1); det = np.abs(np.linalg.det(M)); ok = det > .05; R = np.tile(A(0., 0, 1), (len(k), 1)); R[ok] = np.linalg.solve(M[ok], H[ok][..., None])[..., 0]; R[:, 2] = np.maximum(R[:, 2], .12); R /= np.linalg.norm(R, axis=1, keepdims=True)
    ij = distance_transform_edt(ti < 0, return_distances=False, return_indices=True)
    def guarda(suf, dat, q):
        I = np.zeros((L, L, 3)); I[yy, xx] = dat; I = I[ij[0], ij[1]]; Image.fromarray((np.clip(I, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{dst}/{id}-{suf}.webp', quality=q, method=6, use_sharp_yuv=True)
    guarda('c', srgb(C), 86); guarda('n', R * .5 + .5, 88); guarda('m', Q, 80)
    # malla: el pelo y lo traslúcido van por vértice
    ex = np.zeros((len(V), 2))
    for i, g in enumerate(o.g): s = G == i; j = cKDTree(g['V']).query(V[s])[1]; ex[s] = np.stack([g['pelo'][j], g['tra'][j]], 1) if s.any() else ex[s]
    si, sw = pesos(o, V, G, nombres)
    def paquete(V, N, uv, si, sw, ex, T):
        lo, hi = V.min(0), V.max(0); w = np.round(sw * 255).astype(int); w[:, 0] += 255 - w.sum(1); b = [((V - lo) / (hi - lo) * 65535 + .5).astype('<u2').tobytes(), np.round(uv * 65535).astype('<u2').tobytes(), T.astype('<u2').tobytes(), np.round(N * 127).astype('i1').tobytes(), si.astype('u1').tobytes(), w.astype('u1').tobytes(), np.clip(np.round(ex / A(.08, 1) * 255), 0, 255).astype('u1').tobytes()]
        assert len(V) < 65536; return dict(v=len(V), t=len(T), lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi], d=base64.b64encode(b''.join(b)).decode())
    N2 = N; uv2 = np.stack([uv[:, 0], 1 - uv[:, 1]], 1); cerca = paquete(V, N2, uv2, si, sw, ex, T)
    Vb, Tb, Ub = reduce_uv(V, T, uv2, int(len(T) * media)); j = cKDTree(np.hstack([V, uv2 * .3])).query(np.hstack([Vb, Ub * .3]))[1]; lejos = paquete(Vb, N[j], np.clip(Ub, 0, 1), si[j], sw[j], ex[j], Tb)
    # ojos: posición, mirada y color de la piel que hace de párpado
    piel = o.g[0]; K = cKDTree(piel['V']); ojos = []
    for e in c.ojos: q = dict(e); a = K.query(A(*e['p']) + A(*e['n']) * e['r'] * .6 + (0, e['r'] * 1.15, 0), k=60)[1]; q['par'] = ['%.3f' % x for x in srgb(o.color(piel)[a].mean(0))]; q['par'] = [float(x) for x in q['par']]; ojos.append({k_: ([round(x, 4) for x in v] if isinstance(v, list) and not isinstance(v[0], str) else v) for k_, v in q.items()})
    al = V[:, 1].max(); hd = c.huesos.get('head', c.huesos['root'])['p']; d = dict(id=id, kind=c.clase, bones={n: dict(p=[round(x, 4) for x in h['p']], **({'parent': h['parent']} if h['parent'] else {})) for n, h in c.huesos.items()}, ojos=ojos, alto=round(float(al), 3), largo=round(float(V[:, 2].max()), 3), ancho=round(float(np.abs(V[:, 0]).max()), 3), cola=round(float(-V[:, 2].min()), 3), cuerpo=round(float(np.percentile(piel['V'][:, 1], 97)), 3), cabeza=[round(x, 3) for x in hd], pelo=float(round(ex[:, 0].max(), 4)), barniz=c.o.get('barniz', .3), **{k_: v for k_, v in c.o.items() if k_ in ('patas', 'side', 'pinzas', 'mantis', 'slow', 'legH', 'puntas')})
    json.dump(d, open(f'{dst}/{id}.json', 'w')); open(f'{dst}/{id}.js', 'w').write('export default ' + json.dumps(dict(cerca=cerca, lejos=lejos), separators=(',', ':')) + ';\n')
    kb = sum(os.path.getsize(f'{dst}/{id}{s}') for s in ('.js', '-c.webp', '-n.webp', '-m.webp')) / 1024; print(f'{id}: {len(T)} caras, {len(Tb)} lejos, {len(V)} vértices, uso {(ti >= 0).mean():.2f}, {kb:.0f} KB, {time.time() - t0:.0f}s', flush=True)
def reduce_uv(V, T, U, caras):
    V_, inv = np.unique(V.round(6), axis=0, return_inverse=True); inv = inv.ravel(); Tq = inv[T]; ok = (Tq[:, 0] != Tq[:, 1]) & (Tq[:, 1] != Tq[:, 2]) & (Tq[:, 0] != Tq[:, 2]); T, Tq = T[ok], Tq[ok]
    m = bpy.data.meshes.new('l'); m.vertices.add(len(V_)); m.vertices.foreach_set('co', V_.astype(np.float32).ravel()); m.loops.add(len(Tq) * 3); m.loops.foreach_set('vertex_index', Tq.astype(np.int32).ravel()); m.polygons.add(len(Tq)); m.polygons.foreach_set('loop_start', np.arange(0, len(Tq) * 3, 3, dtype=np.int32)); m.update(calc_edges=True); m.uv_layers.new(name='u').data.foreach_set('uv', U[T].astype(np.float32).ravel())
    ob = bpy.data.objects.new('l', m); bpy.context.scene.collection.objects.link(ob); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = caras / len(Tq); d.use_collapse_triangulate = True; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = bpy.data.meshes.new_from_object(e); r.calc_loop_triangles(); nl = len(r.loops); vi = np.empty(nl, np.int32); r.loops.foreach_get('vertex_index', vi); co = np.empty(len(r.vertices) * 3, np.float32); r.vertices.foreach_get('co', co); co = co.reshape(-1, 3); u = np.empty(nl * 2, np.float32); r.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); tl = np.empty(len(r.loop_triangles) * 3, np.int32); r.loop_triangles.foreach_get('loops', tl)
    key = np.hstack([co[vi], u.round(4)]); _, pri, inv = np.unique(key.round(5), axis=0, return_index=True, return_inverse=True); bpy.data.objects.remove(ob); return co[vi][pri].astype(float), inv.ravel()[tl].reshape(-1, 3), u[pri].astype(float)
if __name__ == '__main__':
    dst = sys.argv[1]; os.makedirs(dst, exist_ok=True)
    for id in sys.argv[2:]:
        c, piel, duras = SEC[id](); o = Obra(c, piel, duras, 16); hornea(o, dst, **c.o.get('horno', {}))
        if c.clase not in ('human', 'cosa'): y = c.huesos['head']['p']; f = f'/tmp/r{id}.png'; o.foto(f, 512, 512, yaw=.6, pitch=.12, zoom=1.0, spp=24, retrato=True); q = Image.open(f); b = q.getbbox(); m = max(b[2] - b[0], b[3] - b[1]) * 1.04; x, y_ = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; q.crop((int(x - m / 2), int(y_ - m / 2), int(x + m / 2), int(y_ + m / 2))).resize((256, 256), Image.LANCZOS).save(f'{dst}/{id}-r.webp', quality=88)
        if id == 'viajero': y = c.huesos['head']['p']; f = '/tmp/rviajero.png'; o.foto(f, 512, 512, yaw=.45, pitch=.05, zoom=3.1, centro=(0, y[1] + .02, 0), spp=32, retrato=True); Image.open(f).resize((256, 256), Image.LANCZOS).save(f'{dst}/viajero-r.webp', quality=88)
