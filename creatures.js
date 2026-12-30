// Criaturas: cuerpos esculpidos con volúmenes que se funden, piel en capas y huesos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, rockGeo, uTime, noiseTex, SUN } from './world.js';
import { FAUNA, POSE } from './fauna.js';

const V3 = (a, b, c) => new THREE.Vector3(a, b, c);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export let SHELLS = 18;
export const setShells = n => { SHELLS = n; };

// ---------- escultura ----------
// pieza: {b hueso, c color, p,q extremos, r,s radios, fur largo, glow brillo, f aplanado en z, e proporciones de la sección [x, y, z]}
function mirror(list) {
  const out = [];
  for (const o of list) {
    out.push(o);
    if (o.m) out.push({ ...o, b: o.b.replace(/L$/, 'R'), p: [-o.p[0], o.p[1], o.p[2]], q: [-o.q[0], o.q[1], o.q[2]] });
  }
  return out;
}
function pieceDist(o, x, y, z) {
  const ax = o.p[0], ay = o.p[1], az = o.p[2], dx = o.q[0] - ax, dy = o.q[1] - ay, dz = o.q[2] - az;
  const px = x - ax, py = y - ay, pz = z - az;
  const L = dx * dx + dy * dy + dz * dz;
  let t = L > 1e-9 ? (px * dx + py * dy + pz * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  if (o.e) {
    const R = o.r + (o.s - o.r) * t, a = o.e[0] * R, b = o.e[1] * R, c = o.e[2] * R, ux = (px - dx * t) / a, uy = (py - dy * t) / b, uz = (pz - dz * t) / c;
    const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz), k1 = Math.sqrt((ux / a) ** 2 + (uy / b) ** 2 + (uz / c) ** 2); return k0 < 1e-5 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
  }
  const ex = px - dx * t, ey = py - dy * t, ez = (pz - dz * t) * (o.f || 1);
  return (Math.sqrt(ex * ex + ey * ey + ez * ez) - (o.r + (o.s - o.r) * t)) / (o.f ? 1.35 : 1);
}
function sculptDist(P, k, x, y, z) {
  let d = 1e9;
  for (let i = 0; i < P.length; i++) {
    const e = pieceDist(P[i], x, y, z), kk = P[i].k ?? k;
    const h = Math.max(kk - Math.abs(d - e), 0) / kk;
    d = Math.min(d, e) - h * h * kk * 0.25;
  }
  return d;
}
// Generador: cede el turno cada tanto para poder esculpir a ratos sin congelar el juego.
// q < 1 hace la misma forma con menos triángulos.
function* sculpt(def, q = 1) {
  const P = mirror(def.pieces), k = def.k;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const o of P) for (const e of [[o.p, o.r], [o.q, o.s]]) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], e[0][a] - e[1] - k * 0.6); hi[a] = Math.max(hi[a], e[0][a] + e[1] + k * 0.6); }
  const cell0 = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / (def.res || 84), cell = cell0 / q;
  const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / cell / 4) * 4 + 1), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz), id = (i, j, l) => i + nx * (j + ny * l);
  const B = 4, reach = B * cell * 0.87 * 1.5;
  for (let l = 0; l < nz; l += B) for (let j = 0; j < ny; j += B) { yield; for (let i = 0; i < nx; i += B) {
    const c = sculptDist(P, k, lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (l + 1.5) * cell);
    for (let c2 = l; c2 < Math.min(l + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      F[id(a, b, c2)] = Math.abs(c) > reach ? c : sculptDist(P, k, lo[0] + a * cell, lo[1] + b * cell, lo[2] + c2 * cell);
  } }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, sx = 0, sy = 0, sz = 0, c = 0;
    const f = [];
    for (let v = 0; v < 8; v++) { const q = F[id(i + (v & 1), j + (v >> 1 & 1), l + (v >> 2))]; f.push(q); if (q < 0) m |= 1 << v; }
    if (m === 0 || m === 255) continue;
    for (let v = 0; v < 8; v++) for (let a = 0; a < 3; a++) {
      const w = v | 1 << a;
      if (w === v || (f[v] < 0) === (f[w] < 0)) continue;
      const t = f[v] / (f[v] - f[w]);
      sx += (v & 1) + (a === 0 ? t : 0); sy += (v >> 1 & 1) + (a === 1 ? t : 0); sz += (v >> 2) + (a === 2 ? t : 0); c++;
    }
    vid[id(i, j, l)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / c) * cell, lo[1] + (j + sy / c) * cell, lo[2] + (l + sz / c) * cell);
  }
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, l)] < 0;
    const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
    if (s !== F[id(i + 1, j, l)] < 0) quad(vid[id(i, j - 1, l - 1)], vid[id(i, j, l - 1)], vid[id(i, j, l)], vid[id(i, j - 1, l)], !s);
    if (s !== F[id(i, j + 1, l)] < 0) quad(vid[id(i - 1, j, l - 1)], vid[id(i - 1, j, l)], vid[id(i, j, l)], vid[id(i, j, l - 1)], !s);
    if (s !== F[id(i, j, l + 1)] < 0) quad(vid[id(i - 1, j - 1, l)], vid[id(i, j - 1, l)], vid[id(i, j, l)], vid[id(i - 1, j, l)], !s);
  }
  const names = Object.keys(def.bones), nv = pos.length / 3, tau = def.tau || cell0 * 1.6;
  const nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), ex = new Float32Array(nv * 2), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  const cols = def.colors.map(c => new THREE.Color(c)), e = cell0 * 0.5, w = new Float32Array(names.length), tmp = new THREE.Color();
  const surface = (o, d) => {
    const v = V3(...d).normalize(); let t = 0;
    for (let i = 0; i < 40; i++) { const q = sculptDist(P, k, o[0] + v.x * t, o[1] + v.y * t, o[2] + v.z * t); if (q > -0.001) break; t += Math.max(-q * 0.8, 0.002); }
    return { p: V3(o[0] + v.x * t, o[1] + v.y * t, o[2] + v.z * t), n: v };
  };
  const E = def.eyes, eye = E && surface(E.o, E.d).p;
  for (let i = 0; i < nv; i++) {
    if (i % 64 === 0) yield;
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      gx = sculptDist(P, k, x + e, y, z) - sculptDist(P, k, x - e, y, z);
      gy = sculptDist(P, k, x, y + e, z) - sculptDist(P, k, x, y - e, z);
      gz = sculptDist(P, k, x, y, z + e) - sculptDist(P, k, x, y, z - e);
      const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L;
      if (it === 0) { const d = Math.max(-cell, Math.min(cell, sculptDist(P, k, x, y, z))) * 0.8; x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set([gx, gy, gz], i * 3);
    let min = 1e9, tot = 0, fur = 0, glow = 0, R = 0, G = 0, BB = 0;
    const ds = P.map(o => { const d = pieceDist(o, x, y, z); if (d < min) min = d; return d; });
    w.fill(0);
    ds.forEach((d, q) => {
      const o = P[q], a = Math.exp(-(d - min) / tau); if (a < 0.002) return;
      const c = cols[o.c || 0]; tot += a; fur += a * (o.fur ?? def.fur); glow += a * (o.glow || 0);
      R += a * c.r; G += a * c.g; BB += a * c.b; w[names.indexOf(o.b)] += a;
    });
    tmp.setRGB(R / tot, G / tot, BB / tot);
    const more = def.paint?.(tmp, x, y, z, gx, gy, gz, cols); if (Array.isArray(more)) { glow += (more[0] || 0) * tot; fur += (more[1] || 0) * tot; }
    if (!def.flat) tmp.multiplyScalar(0.8 + 0.4 * noise(x * 14 + 50, y * 14 + z * 9 + 50));
    col.set([tmp.r, tmp.g, tmp.b], i * 3); const ed = E ? Math.hypot(Math.abs(x) - eye.x, y - eye.y, z - eye.z) / E.r : 9, face = Math.min(1, Math.max(0.1, (ed - 1) / 3.4));
    ex.set([fur / tot * 0.72 * (def.kind === 'human' || def.moss ? 1 : face), glow / tot], i * 2);
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let ws = 0; top.forEach(q => { ws += w[q]; });
    top.forEach((q, a) => { si[i * 4 + a] = q; sw[i * 4 + a] = w[q] / ws; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aEx', new THREE.BufferAttribute(ex, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx);
  if (def.mesh) return joinSurface(g, def.mesh(q), names, surface);
  g.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 4);
  // busca la superficie desde un punto en una dirección, para pegar ojos, cuernos y rocas
  g.userData.surface = surface;
  return g;
}

// Une a lo esculpido una superficie hecha a mano (las rayas).
function joinSurface(g, m, names, surface) {
  const h = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', m.pos, 3], ['color', m.col, 3], ['aEx', m.ex, 2], ['skinWeight', m.sw, 4]]) h.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  h.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(m.si, 4)); h.setIndex(m.ix); h.computeVertexNormals();
  const o = mergeGeometries([g, h]); o.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 4); o.userData.surface = surface; return o;
}

// Misma forma con otros colores (los guardianes comparten cuerpo con el viajero).
function recolor(src, def) {
  const P = mirror(def.pieces), cols = def.colors.map(c => new THREE.Color(c)), g = new THREE.BufferGeometry(), pos = src.attributes.position.array, col = new Float32Array(pos.length), ds = new Float32Array(P.length), ex = src.attributes.aEx.array.slice(), tmp = new THREE.Color();
  Object.assign(g.attributes, src.attributes); g.setIndex(src.index); g.boundingSphere = src.boundingSphere; g.userData = src.userData;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]; let min = 1e9, tot = 0, R = 0, G = 0, B = 0;
    P.forEach((o, q) => { ds[q] = pieceDist(o, x, y, z); if (ds[q] < min) min = ds[q]; });
    P.forEach((o, q) => { const a = Math.exp(-(ds[q] - min) / def.tau); if (a < 0.002) return; const c = cols[o.c || 0]; tot += a; R += a * c.r; G += a * c.g; B += a * c.b; });
    tmp.setRGB(R / tot, G / tot, B / tot); const more = def.paint?.(tmp, x, y, z, 0, 0, 0, cols), j = i / 3 * 2; if (def.paint && ex[j] < 0.0095) ex[j] = 0.72 * (more?.[1] || 0);
    const n = def.flat ? 1 : 0.8 + 0.4 * noise(x * 14 + 50, y * 14 + z * 9 + 50); col[i] = tmp.r * n; col[i + 1] = tmp.g * n; col[i + 2] = tmp.b * n;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aEx', new THREE.BufferAttribute(ex, 2));
  return g;
}

// ---------- cuerpos ----------
function quad(o) {
  const { L = 1, H = 0.5, R = 0.26, rump = 0.92, nl = 0.3, na = 0.8, nr = 0.6, hr = 0.2, sl = 0.16, sr = 0.09, ear = 'redonda', el = 0.13, tail = 'peluda', tl = 0.5, tr = 0.09, lr = 0.075, paw = 0.085, fur = 0.05, mane = 0, maneGlow = 0, colors, eye = {}, chest = 1, brow = 0.22, hump = 0 } = o;
  const by = H + R * 0.55, C = [0, by, L * 0.28], B = [0, by - R * 0.05, -L * 0.3];
  const N = [0, by + R * 0.35, L * 0.28 + R * 0.45], D = [0, N[1] + Math.sin(na) * nl, N[2] + Math.cos(na) * nl];
  const S = [0, D[1] - hr * 0.32, D[2] + hr * 0.6 + sl], lx = R * 0.62;
  const p = [
    { b: 'body', p: C, q: B, r: R * chest, s: R * rump },
    { b: 'body', c: 1, p: [0, by - R * 0.3, L * 0.2], q: [0, by - R * 0.3, -L * 0.2], r: R * 0.82, s: R * 0.74 },
    { b: 'neck', p: N, q: D, r: R * nr * 1.15, s: hr * 0.78 },
    { b: 'head', p: D, q: [0, D[1] + hr * 0.05, D[2] + hr * 0.2], r: hr, s: hr * 0.94 },
    { b: 'head', c: 1, p: [0, D[1] - hr * 0.2, D[2] + hr * 0.6], q: S, r: sr * 1.35, s: sr, fur: fur * 0.25 },
    { b: 'head', c: 1, p: [0, D[1] - hr * 0.5, D[2] + hr * 0.35], q: [0, S[1] - sr * 0.75, S[2] - sr * 0.5], r: sr * 1.05, s: sr * 0.6, fur: fur * 0.25 },
    { b: 'head', c: 1, m: 1, p: [hr * 0.5, D[1] - hr * 0.3, D[2] + hr * 0.2], q: [hr * 0.42, D[1] - hr * 0.35, D[2] + hr * 0.45], r: hr * 0.5, s: hr * 0.36 },
    { b: 'head', m: 1, p: [hr * 0.36, D[1] + hr * 0.52, D[2] + hr * 0.62], q: [hr * 0.62, D[1] + hr * 0.42, D[2] + hr * 0.42], r: hr * brow, s: hr * brow * 0.8, fur: fur * 0.4 },
    // patas delanteras
    { b: 'armL', m: 1, p: [lx, by - R * 0.1, L * 0.3], q: [lx * 1.08, H * 0.52, L * 0.26], r: lr * 1.8, s: lr * 1.05, fur: fur * 0.6 },
    { b: 'foreL', m: 1, p: [lx * 1.08, H * 0.52, L * 0.26], q: [lx * 1.05, paw * 0.9, L * 0.3], r: lr * 1.12, s: lr * 0.88, c: 2, fur: fur * 0.25 },
    { b: 'foreL', m: 1, p: [lx * 1.05, paw * 0.75, L * 0.3], q: [lx * 1.08, paw * 0.62, L * 0.3 + paw * 1.05], r: paw, s: paw * 0.8, c: 2, fur: fur * 0.3 },
    // patas traseras
    { b: 'legL', m: 1, p: [lx * 0.95, by - R * 0.15, -L * 0.3], q: [lx * 1.12, H * 0.62, -L * 0.2], r: lr * 2.4, s: lr * 1.3, fur: fur * 0.65 },
    { b: 'shinL', m: 1, p: [lx * 1.12, H * 0.62, -L * 0.2], q: [lx * 1.08, H * 0.3, -L * 0.42], r: lr * 1.3, s: lr * 0.8, c: 0, fur: fur * 0.35 },
    { b: 'shinL', m: 1, p: [lx * 1.08, H * 0.3, -L * 0.42], q: [lx * 1.05, paw * 0.8, -L * 0.36], r: lr * 0.85, s: lr * 0.8, c: 2, fur: fur * 0.35 },
    { b: 'shinL', m: 1, p: [lx * 1.05, paw * 0.72, -L * 0.36], q: [lx * 1.08, paw * 0.62, -L * 0.36 + paw * 1.1], r: paw, s: paw * 0.8, c: 2, fur: fur * 0.3 },
  ];
  if (hump) p.push({ b: 'body', p: [0, by + R * 0.4, L * 0.22], q: [0, by + R * 0.2, -L * 0.05], r: R * hump, s: R * hump * 0.6, c: 3 });
  if (mane) {
    p.push({ b: 'neck', c: 3, p: add(N, [0, R * 0.3, -R * 0.3]), q: add(D, [0, hr * 0.45, -hr * 0.55]), r: R * 0.62, s: hr * 0.6, fur: mane, glow: maneGlow });
    p.push({ b: 'neck', c: 3, m: 1, p: add(N, [R * 0.4, 0, R * 0.05]), q: add(D, [hr * 0.6, -hr * 0.3, -hr * 0.45]), r: R * 0.45, s: hr * 0.42, fur: mane * 0.9, glow: maneGlow * 0.7 });
    p.push({ b: 'body', c: 3, p: [0, by + R * 0.55, L * 0.25], q: [0, by + R * 0.55, -L * 0.25], r: R * 0.42, s: R * 0.25, fur: mane * 0.8, glow: maneGlow });
  }
  const E = [hr * 0.6, D[1] + hr * 0.72, D[2] - hr * 0.12];
  if (ear === 'redonda') p.push({ b: 'earL', m: 1, p: E, q: add(E, [el * 0.45, el * 0.5, 0]), r: el * 0.5, s: el * 0.55, f: 2.2, k: 0.02 });
  if (ear === 'punta') p.push({ b: 'earL', m: 1, p: E, q: add(E, [el * 0.35, el, -el * 0.12]), r: el * 0.42, s: el * 0.08, f: 1.9, k: 0.02 }, { b: 'earL', m: 1, c: 2, p: add(E, [el * 0.33, el * 0.95, -el * 0.12]), q: add(E, [el * 0.42, el * 1.35, -el * 0.2]), r: el * 0.09, s: el * 0.03, k: 0.02, fur: fur * 0.8 });
  if (ear === 'larga') p.push({ b: 'earL', m: 1, p: add(E, [hr * 0.1, -hr * 0.2, 0]), q: add(E, [el * 0.95, -el * 0.3, -el * 0.1]), r: el * 0.2, s: el * 0.28, f: 1.7, k: 0.02 });
  const T = [0, by + R * 0.15, -L * 0.3 - R * rump * 0.75], T2 = add(T, [0, tail === 'arriba' ? tl * 0.35 : -tl * 0.08, -tl * 0.45]), T3 = add(T2, [0, tail === 'arriba' ? tl * 0.5 : -tl * 0.12, -tl * 0.4]);
  if (tail === 'peluda' || tail === 'arriba') p.push({ b: 'tail1', p: T, q: T2, r: tr * 0.7, s: tr, fur: fur * 1.5 }, { b: 'tail2', c: 3, p: T2, q: T3, r: tr, s: tr * 0.45, fur: fur * 1.9, glow: maneGlow });
  if (tail === 'gruesa') p.push({ b: 'tail1', p: T, q: T2, r: tr * 1.5, s: tr }, { b: 'tail2', p: T2, q: T3, r: tr, s: tr * 0.45 });
  if (tail === 'corta') p.push({ b: 'tail1', p: T, q: add(T, [0, tl * 0.15, -tl * 0.2]), r: tr, s: tr * 0.7, c: 1, fur: fur * 1.3 });
  const root = 'root', bones = {
    root: { p: [0, 0, 0] }, body: { p: [0, by, 0], parent: root }, neck: { p: N, parent: 'body' }, head: { p: add(D, [0, -hr * 0.3, -hr * 0.3]), parent: 'neck' },
    tail1: { p: T, parent: 'body' }, tail2: { p: T2, parent: 'tail1' },
  };
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    bones['ear' + s] = { p: [E[0] * q, E[1], E[2]], parent: 'head' };
    bones['arm' + s] = { p: [lx * q, by - R * 0.1, L * 0.3], parent: 'body' }; bones['fore' + s] = { p: [lx * 1.08 * q, H * 0.52, L * 0.26], parent: 'arm' + s };
    bones['leg' + s] = { p: [lx * q, by - R * 0.15, -L * 0.3], parent: 'body' }; bones['shin' + s] = { p: [lx * 1.12 * q, H * 0.62, -L * 0.2], parent: 'leg' + s };
  }
  return {
    kind: 'quad', pieces: p, bones, k: R * 0.42, fur, colors, legH: H,
    eyes: { o: D, d: [0.52, 0.16, 0.86], r: hr * (eye.r || 0.24) * 1.18, c: eye.c || '#e08a2a', slit: eye.slit, glow: eye.glow },
    nose: { p: add(S, [0, sr * 0.45, sr * 0.72]), r: sr * 0.42 }, at: { D, N, C, B, S, by, R, hr, L, H, lx, T3 },
    claws: o.claws === false ? null : { z: L, lx, paw, hoof: o.hoof },
  };
}
function bird(o) {
  const { R = 0.27, H = 0.2, hr = 0.23, colors, fur = 0.024, wing = 0.75, eye = {}, tuft = 0.14, neck = 0.3 } = o;
  const by = H + R * 1.15, D = [0, by + R * 0.9 + neck * 0.6, R * 0.18], W = [R * 0.82, by + R * 0.55, 0];
  const p = [
    { b: 'body', p: [0, by + R * 0.4, 0.02], q: [0, by - R * 0.35, -R * 0.1], r: R * 0.85, s: R },
    { b: 'body', c: 1, p: [0, by + R * 0.35, R * 0.3], q: [0, by - R * 0.4, R * 0.18], r: R * 0.7, s: R * 0.82 },
    { b: 'neck', p: [0, by + R * 0.6, 0], q: D, r: R * 0.8, s: hr * 0.85, c: 3, fur: fur * 1.5 },
    { b: 'head', p: D, q: D, r: hr, s: hr },
    { b: 'head', c: 1, m: 1, p: add(D, [hr * 0.4, hr * 0.02, hr * 0.52]), q: add(D, [hr * 0.4, hr * 0.02, hr * 0.52]), r: hr * 0.52, s: hr * 0.52, fur: fur * 0.45 },
    { b: 'earL', m: 1, c: 2, p: add(D, [hr * 0.5, hr * 0.7, hr * 0.2]), q: add(D, [hr * 0.95, hr * 0.8 + tuft, -hr * 0.1]), r: hr * 0.22, s: 0.012, k: 0.05 },
    { b: 'wingL', m: 1, c: 2, p: W, q: add(W, [R * 0.35, -wing * 0.35, -R * 0.25]), r: R * 0.42, s: R * 0.4, f: 1 },
    { b: 'wing2L', m: 1, c: 3, p: add(W, [R * 0.35, -wing * 0.35, -R * 0.25]), q: add(W, [R * 0.05, -wing * 0.9, -R * 0.95]), r: R * 0.36, s: R * 0.1, fur: fur * 1.4 },
    { b: 'tail1', c: 2, p: [0, by - R * 0.55, -R * 0.75], q: [0, by - R * 0.95, -R * 1.65], r: R * 0.36, s: R * 0.2, fur: fur * 1.3 },
    { b: 'legL', m: 1, p: [R * 0.42, by - R * 0.8, 0.02], q: [R * 0.45, 0.06, 0.03], r: R * 0.34, s: R * 0.13, fur: fur * 0.6 },
    { b: 'legL', m: 1, c: 4, p: [R * 0.45, 0.035, 0], q: [R * 0.6, 0.025, R * 0.5], r: 0.035, s: 0.02, fur: 0, k: 0.03 },
    { b: 'legL', m: 1, c: 4, p: [R * 0.45, 0.035, 0], q: [R * 0.32, 0.025, R * 0.52], r: 0.035, s: 0.02, fur: 0, k: 0.03 },
  ];
  const bones = { root: { p: [0, 0, 0] }, body: { p: [0, by, 0], parent: 'root' }, neck: { p: [0, by + R * 0.6, 0], parent: 'body' }, head: { p: add(D, [0, -hr * 0.5, 0]), parent: 'neck' }, tail1: { p: [0, by - R * 0.5, -R * 0.7], parent: 'body' } };
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    bones['ear' + s] = { p: [D[0] + hr * 0.5 * q, D[1] + hr * 0.7, D[2]], parent: 'head' };
    bones['wing' + s] = { p: [W[0] * q, W[1], W[2]], parent: 'body' }; bones['wing2' + s] = { p: [(W[0] + R * 0.35) * q, W[1] - wing * 0.35, -R * 0.25], parent: 'wing' + s };
    bones['leg' + s] = { p: [R * 0.42 * q, by - R * 0.8, 0], parent: 'root' };
  }
  return {
    kind: 'bird', pieces: p, bones, k: R * 0.3, fur, colors, legH: H, at: { D, hr, by, R, S: add(D, [0, 0, hr]), N: D, L: R * 2 },
    eyes: { o: D, d: [0.44, 0.1, 0.9], r: hr * (eye.r || 0.3), c: eye.c || '#e8b030', glow: eye.glow }, beak: { p: add(D, [0, -hr * 0.12, hr * 0.92]), r: hr * 0.2 },
  };
}
function human(o) {
  const c = o.colors; // 0 abrigo, 1 capa, 2 pantalón, 3 piel, 4 cuero, 5 piel del cuello, 6 pelo
  const p = [
    { b: 'body', p: [0, 1.36, 0], q: [0, 1.0, 0], r: 0.165, s: 0.145, e: [1, 1, 0.82] }, { b: 'body', m: 1, p: [0.12, 1.42, 0], q: [0.18, 1.4, 0], r: 0.085, s: 0.078 },
    { b: 'body', m: 1, p: [0.07, 0.98, 0], q: [0.1, 0.66, 0.0], r: 0.12, s: 0.128, k: 0.12 },
    { b: 'body', c: 4, p: [0, 1.33, 0.02], q: [0, 1.16, 0.015], r: 0.166, s: 0.153, e: [0.98, 1, 0.84], k: 0.004 }, { b: 'body', c: 4, p: [-0.15, 1.44, 0.1], q: [0.13, 1.09, 0.135], r: 0.022, s: 0.022, k: 0.006 },
    { b: 'body', c: 4, m: 1, p: [0.12, 1.0, 0.085], q: [0.125, 0.96, 0.085], r: 0.034, s: 0.038, k: 0.006 },
    // cuello de piel sobre los hombros
    { b: 'body', c: 5, p: [-0.09, 1.475, -0.035], q: [0.09, 1.475, -0.035], r: 0.088, s: 0.088, fur: 0.075, k: 0.02 }, { b: 'body', c: 5, m: 1, p: [0.1, 1.465, -0.01], q: [0.19, 1.42, 0.0], r: 0.078, s: 0.07, fur: 0.075, k: 0.03 }, { b: 'body', c: 5, m: 1, p: [0.1, 1.455, 0.05], q: [0.05, 1.38, 0.115], r: 0.052, s: 0.034, fur: 0.055, k: 0.03 },
    { b: 'armL', m: 1, p: [0.2, 1.38, 0], q: [0.28, 1.13, -0.01], r: 0.072, s: 0.056 }, { b: 'armL', m: 1, c: 4, p: [0.215, 1.385, 0], q: [0.25, 1.28, 0], r: 0.082, s: 0.074, k: 0.008 }, { b: 'foreL', m: 1, p: [0.28, 1.13, -0.01], q: [0.3, 0.9, 0.05], r: 0.056, s: 0.044 },
    { b: 'foreL', m: 1, c: 4, p: [0.283, 1.08, 0.004], q: [0.297, 0.93, 0.042], r: 0.06, s: 0.05, k: 0.006 }, { b: 'foreL', m: 1, c: 4, p: [0.3, 0.9, 0.05], q: [0.305, 0.83, 0.065], r: 0.042, s: 0.036, k: 0.01 },
    { b: 'legL', m: 1, c: 2, p: [0.09, 0.92, 0], q: [0.1, 0.5, 0.01], r: 0.1, s: 0.07 }, { b: 'shinL', m: 1, c: 4, p: [0.1, 0.5, 0.01], q: [0.105, 0.1, -0.02], r: 0.08, s: 0.06, k: 0.01 }, { b: 'shinL', m: 1, c: 5, p: [0.1, 0.46, 0.005], q: [0.1, 0.44, 0.003], r: 0.082, s: 0.08, k: 0.008, fur: 0.035 },
    { b: 'shinL', m: 1, c: 4, p: [0.105, 0.055, -0.03], q: [0.115, 0.045, 0.12], r: 0.06, s: 0.05, k: 0.03 },
  ];
  p.forEach(q => { q.fur ??= 0; });
  // la cabeza se esculpe aparte, con más detalle
  const F = { fur: 0, c: 0 }, H = { fur: 0.045, c: 1 }, h = [
    { ...F, p: [0, 1.69, -0.005], q: [0, 1.68, 0], r: 0.09, s: 0.09, e: [0.86, 1.05, 1.02] }, { ...F, p: [0, 1.655, 0.03], q: [0, 1.595, 0.04], r: 0.072, s: 0.056, e: [0.9, 1, 1] }, { ...F, m: 1, p: [0.048, 1.603, 0.015], q: [0.018, 1.565, 0.07], r: 0.029, s: 0.024 }, { ...F, p: [-0.008, 1.562, 0.08], q: [0.008, 1.562, 0.08], r: 0.02, s: 0.02 },
    { ...F, m: 1, p: [0.047, 1.64, 0.06], q: [0.052, 1.645, 0.045], r: 0.021, s: 0.02 }, { ...F, m: 1, p: [0.047, 1.683, 0.073], q: [0.014, 1.679, 0.09], r: 0.013, s: 0.0115, k: 0.012 }, { ...F, p: [0, 1.674, 0.092], q: [0, 1.638, 0.114], r: 0.009, s: 0.0115, k: 0.012 }, { ...F, m: 1, p: [0.01, 1.633, 0.104], q: [0.011, 1.633, 0.1], r: 0.0085, s: 0.008, k: 0.006 },
    { ...F, c: 2, m: 1, p: [0.002, 1.6055, 0.091], q: [0.021, 1.603, 0.081], r: 0.0055, s: 0.0035, k: 0.005 }, { ...F, c: 2, m: 1, p: [0.002, 1.597, 0.0905], q: [0.018, 1.599, 0.081], r: 0.006, s: 0.0035, k: 0.005 }, { ...F, m: 1, p: [0.045, 1.62, 0.045], q: [0.036, 1.595, 0.058], r: 0.026, s: 0.022, k: 0.03 }, { ...F, m: 1, p: [0.079, 1.635, 0.0], q: [0.085, 1.665, -0.008], r: 0.012, s: 0.016, e: [0.5, 1, 1], k: 0.008 }, { ...F, p: [0, 1.6, -0.005], q: [0, 1.46, -0.005], r: 0.052, s: 0.062 },
    { ...H, p: [0, 1.722, -0.022], q: [0, 1.65, -0.045], r: 0.093, s: 0.09, k: 0.008 }, { ...H, m: 1, p: [0.068, 1.72, 0.03], q: [0.086, 1.6, -0.005], r: 0.03, s: 0.024, k: 0.012 }, { ...H, p: [0, 1.63, -0.07], q: [0, 1.53, -0.085], r: 0.074, s: 0.06, k: 0.02 }, { ...H, m: 1, p: [0.02, 1.768, 0.062], q: [0.066, 1.742, 0.055], r: 0.024, s: 0.022, k: 0.012 },
  ].map(q => ({ b: 'head', ...q }));
  const bones = { root: { p: [0, 0, 0] }, body: { p: [0, 1.0, 0], parent: 'root' }, head: { p: [0, 1.52, 0], parent: 'body' }, cape1: { p: [0, 1.42, -0.1], parent: 'body' }, cape2: { p: [0, 0.98, -0.2], parent: 'cape1' } };
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    bones['arm' + s] = { p: [0.2 * q, 1.38, 0], parent: 'body' }; bones['fore' + s] = { p: [0.28 * q, 1.13, 0], parent: 'arm' + s };
    bones['leg' + s] = { p: [0.09 * q, 0.92, 0], parent: 'root' }; bones['shin' + s] = { p: [0.1 * q, 0.5, 0.01], parent: 'leg' + s };
  }
  const eyes = { o: [0.031, 1.661, 0.05], d: [0, 0, 1], r: 0.0135, c: o.eye || '#4b3524', yaw: 0.08 }, base = { kind: 'human', bones, fur: 0.06, cloth: true };
  const beard = o.beard ?? 0.7, face = (q, x, y, z, nx, ny, nz, P) => { // barba, cejas y rubor
    if (z < 0.0 || y > 1.74) return; const a = Math.abs(x), b = beard * Math.min(1, Math.max(0, (1.618 - y + a * 0.55) * 34)) * (z > 0.0 ? 1 : 0) * (Math.hypot(x * 0.8, y - 1.6) < 0.017 ? 0.25 : 1); q.lerp(P[1], b * 0.85);
    if (Math.abs(y - 1.6835 + a * 0.05) < 0.0062 && a > 0.013 && a < 0.056 && z > 0.06) q.lerp(P[1], 0.9); if (Math.hypot(a - 0.05, y - 1.635) < 0.02) q.lerp(P[2], 0.16); return [0, b > 0.3 && y < 1.6 ? 0.012 * beard : 0];
  };
  return { ...base, pieces: p, k: 0.07, colors: c, res: 128, tau: 0.004, legH: 0.9, eyes, head: { ...base, pieces: h, k: 0.022, colors: [c[3], c[6], o.lip || '#96604a'], res: 78, tau: 0.004, eyes, paint: face, flat: 1 } };
}
// escudo, carcaj y armas de quien viaja
function gear(c, kind) {
  const skin = (color, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m }), wood = skin(0x5a3d26), steel = skin(0xaab0b6, 0.32, 0.9), hide = skin(0x5b3a22), T = (bone, pts, a, b, m, n = 14) => c.attach(bone, new THREE.Mesh(tube(pts, a, b, n, 8), m));
  if (kind === 'escudo') {
    const g = new THREE.LatheGeometry([[0.001, 0.075], [0.035, 0.074], [0.04, 0.058], [0.13, 0.045], [0.22, 0.018], [0.262, 0.0], [0.268, 0.012], [0.285, 0.008], [0.287, -0.01], [0.26, -0.014], [0.001, 0.02]].map(q => new THREE.Vector2(...q)), 56), p = g.attributes.position, col = [], A = new THREE.Color('#a57a46'), B = new THREE.Color('#5c3a1e'), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), R = Math.hypot(x, z), a = Math.atan2(z, x); k.copy(A).lerp(B, 0.75 * Math.min(1, noise(x * 26 + 9, z * 26 + 9) * 1.1)); if (R > 0.255 || R < 0.045 || Math.abs(R - 0.16 - 0.018 * Math.sin(a * 8)) < 0.009) k.copy(B).multiplyScalar(0.6); col.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); c.attach('cape1', new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide })), [-0.03, 1.17, -0.29], [0.05, 0.1, -1]);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; c.attach('cape1', new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), steel), [-0.03 + Math.cos(a) * 0.274, 1.17 + Math.sin(a) * 0.274, -0.297 + Math.sin(a) * 0.026]); }
  }
  if (kind === 'escudo' || kind === 'arco') {
    T('cape1', [[-0.09, 0.98, -0.2], [0.1, 1.5, -0.2]], 0.05, 0.062, hide); T('cape1', [[0.085, 1.45, -0.2], [0.1, 1.5, -0.2]], 0.066, 0.066, wood, 4);
    for (let i = 0; i < 8; i++) { const x = 0.1 + Math.cos(i * 2.4) * 0.034, z = -0.2 + Math.sin(i * 2.4) * 0.034, h = 0.13 + 0.05 * noise(i * 3, 1), q = [x + h * 0.35, 1.5 + h, z]; T('cape1', [[x, 1.46, z], q], 0.0035, 0.0035, wood, 3); for (const a of [0, 1.05, 2.1]) { const f = new THREE.PlaneGeometry(0.026, 0.075), m = c.attach('cape1', new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: i % 3 ? 0xd9d2c0 : 0x9b2f26, side: THREE.DoubleSide, roughness: 0.8 })), [q[0] - 0.014, q[1] - 0.04, q[2]], [0.35, 1, 0]); m.rotateY(a); } }
  }
  if (kind === 'arco') T('cape1', [[-0.34, 0.72, -0.24], [-0.24, 0.86, -0.27], [-0.02, 1.2, -0.29], [0.16, 1.55, -0.27], [0.18, 1.68, -0.24]], 0.012, 0.012, wood, 30);
  if (kind === 'lanza') { T('foreR', [[-0.31, 0.02, 0.09], [-0.31, 1.95, 0.09]], 0.014, 0.014, wood, 6); c.attach('foreR', new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 4).scale(1, 1, 0.35), steel), [-0.31, 2.06, 0.09]); T('foreR', [[-0.31, 1.86, 0.09], [-0.31, 1.93, 0.09]], 0.024, 0.02, hide, 3); }
  if (kind === 'dagas') for (const s of [1, -1]) { T('cape1', [[0.14 * s, 1.52, -0.21], [0.05 * s, 1.36, -0.22]], 0.015, 0.013, hide, 6); T('cape1', [[0.05 * s, 1.36, -0.22], [-0.16 * s, 0.98, -0.245]], 0.022, 0.008, steel, 8); T('cape1', [[0.085 * s, 1.33, -0.22], [0.015 * s, 1.375, -0.22]], 0.011, 0.011, steel, 4); }
  // espada al cinto
  if (kind !== 'dagas') { T('body', [[0.19, 1.02, 0.04], [0.25, 0.62, -0.2]], 0.024, 0.014, hide, 8); T('body', [[0.185, 1.035, 0.05], [0.165, 1.15, 0.115]], 0.013, 0.012, wood, 6); T('body', [[0.13, 1.03, 0.05], [0.24, 1.05, 0.05]], 0.01, 0.01, steel, 4); c.attach('body', new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), steel), [0.163, 1.16, 0.12]); }
  c.attach('body', new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.052, 40, 1, true).scale(0.158, 1, 0.133), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.6, side: THREE.DoubleSide })), [0, 1.06, 0]); c.attach('body', new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 18), steel), [0, 1.06, 0.136]); c.attach('body', new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8).scale(1, 1, 0.5), steel), [-0.075, 1.42, 0.135]);
}

// ---------- adornos ----------
export function tube(points, r0, r1, seg = 28, rad = 9, ring = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V3(...p))), g = new THREE.TubeGeometry(curve, seg, 1, rad), p = g.attributes.position, c = V3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, c); const r = (r0 + (r1 - r0) * t) * (1 + ring * Math.sin(t * 75));
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  g.computeVertexNormals(); return g;
}
const flip = pts => pts.map(([x, y, z]) => [-x, y, z]);
export const both = (pts, fn) => [fn(pts), fn(flip(pts))];
const HORN = () => new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.5 });
export const ICE = () => new THREE.MeshPhysicalMaterial({ color: 0x9fd8f2, roughness: 0.12, metalness: 0, clearcoat: 1, emissive: 0x2a7fae, emissiveIntensity: 0.55, transparent: true, opacity: 0.88, flatShading: true });
export const GLOW = (c, i = 3) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: i });

// ---------- aves, mamíferos y personas (el resto de la fauna está en fauna.js) ----------
const belly = (dark, amt = 0.55) => (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * amt); if (dark) c.lerp(P[2], Math.max(0, ny) * dark); };
const spots = (f, a) => (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * 0.6); const s = noise(x * f + 20, z * f + y * f * 0.8 + 20); if (s > 0.62) c.lerp(P[2], a * Math.min(1, (s - 0.62) * 9)); };

export const BODIES = {
  ...FAUNA,
  plumbra: { size: 0.75, make: () => ({ ...bird({ R: 0.23, H: 0.12, hr: 0.22, neck: 0.1, colors: ['#5a4c5c', '#d6c3b4', '#2a2230', '#775f72', '#b08a4c'], eye: { r: 0.36, c: '#f0b83c' } }), paint: spots(16, 0.5) }), deco: c => plumage(c, 0.62) },
  noctalar: { size: 1.6, make: () => ({ ...bird({ R: 0.28, H: 0.2, hr: 0.205, neck: 0.32, wing: 1.0, tuft: 0.2, fur: 0.028, colors: ['#26202f', '#6d5a6b', '#0d0a13', '#43305c', '#3a3038'], eye: { r: 0.3, c: '#ffb52a', glow: 0.8 } }), paint: spots(14, 0.6) }), deco: c => plumage(c, 1) },
  lobrumo: { size: 1.45, make: () => ({ ...quad({ L: 0.92, H: 0.56, R: 0.185, chest: 1.12, rump: 0.76, nl: 0.27, na: 0.62, nr: 0.72, hr: 0.128, sl: 0.17, sr: 0.046, ear: 'punta', el: 0.17, tail: 'peluda', tl: 0.8, tr: 0.075, lr: 0.042, paw: 0.052, fur: 0.036, mane: 0.08, brow: 0.24, colors: ['#4b4a52', '#b3aca4', '#24222a', '#2b2932'], eye: { r: 0.2, c: '#ffb03a', glow: 0.5 } }), paint: (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * 0.7); c.lerp(P[2], Math.max(0, ny) * 0.45); } }) },
  cervastro: { size: 2.6, make: () => ({ ...quad({ L: 0.85, H: 0.66, R: 0.24, rump: 0.85, nl: 0.42, na: 1.1, hr: 0.135, sl: 0.19, sr: 0.06, ear: 'larga', el: 0.17, tail: 'corta', tl: 0.3, tr: 0.055, lr: 0.052, paw: 0.052, fur: 0.055, mane: 0.15, maneGlow: 0.12, hoof: true, colors: ['#cfc3b0', '#f3ece0', '#5d4c42', '#e9e2ea'], eye: { r: 0.22, c: '#8fe8ff', glow: 1.4 } }), paint: belly(0, 0.4) }),
    deco: c => {
      const { D, hr } = c.def.at, y = D[1] + hr * 0.75, z = D[2] - 0.02, m = GLOW(0x5fd0ff, 2.2);
      const main = [[hr * 0.45, y, z], [0.24, y + 0.2, z - 0.12], [0.42, y + 0.46, z - 0.12], [0.36, y + 0.78, z + 0.04]];
      both(main, p => c.attach('head', new THREE.Mesh(tube(p, 0.032, 0.006, 30, 8), m)));
      [[[0.2, y + 0.15, z - 0.09], [0.26, y + 0.25, z + 0.09], [0.24, y + 0.38, z + 0.2]], [[0.37, y + 0.36, z - 0.13], [0.52, y + 0.46, z - 0.22], [0.6, y + 0.64, z - 0.24]], [[0.42, y + 0.48, z - 0.11], [0.55, y + 0.62, z + 0.03], [0.58, y + 0.8, z + 0.1]], [[0.32, y + 0.28, z - 0.13], [0.36, y + 0.34, z - 0.28], [0.34, y + 0.5, z - 0.38]]]
        .forEach(t => both(t, p => c.attach('head', new THREE.Mesh(tube(p, 0.019, 0.003, 16, 7), m))));
    } },
  viajero: { size: 1, make: () => human({ colors: ['#4a4438', '#5e2f22', '#3b342b', '#b98662', '#4a2f1d', '#8a7a66', '#1c1512'] }), deco: c => gear(c, 'escudo') },
  guardian0: { size: 1, make: () => human({ colors: ['#46583a', '#2f4322', '#40382c', '#a8744f', '#5c4426', '#a39274', '#6b3a1c'], beard: 0, lip: '#a3614f', eye: '#3f6a4a' }), deco: c => gear(c, 'arco') },
  guardian1: { size: 1.04, make: () => human({ colors: ['#4c5878', '#25305a', '#2d2a35', '#c79a78', '#6e5a3a', '#c9c4bc', '#a9a39a'], beard: 1 }), deco: c => gear(c, 'lanza') },
  guardian2: { size: 1.08, make: () => human({ colors: ['#3c3c42', '#17161b', '#26242a', '#8f6244', '#3f2622', '#38343a', '#0e0c0f'], beard: 0, lip: '#7d4338', eye: '#7a5a2a' }), deco: c => gear(c, 'dagas') },
};
// plumas de vuelo en capas sobre alas, cola, pecho y cejas
function plumage(c, k) {
  const { R, by, D, hr } = c.def.at, B = c.def.bones, P = c.def.colors.map(q => new THREE.Color(q)), mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 });
  const feather = (dark, light) => {
    const n = 14, m = 6, pos = [], col = [], ix = [], q = new THREE.Color(); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, s = j / m * 2 - 1, w = 0.15 * Math.pow(Math.sin(Math.min(1, t * 0.93 + 0.07) * Math.PI), 0.45); pos.push(s * w, t - Math.abs(s) * 0.05 * t, 0.05 * (1 - s * s) - 0.16 * t * t); q.copy(dark).lerp(light, (Math.sin(t * 24) > 0.45 ? 0.75 : 0) * (0.4 + 0.6 * Math.abs(s))); if (Math.abs(s) < 0.1) q.lerp(light, 0.6); q.multiplyScalar(0.75 + 0.4 * noise(t * 30, s * 9 + 20)); col.push(q.r, q.g, q.b); if (i < n && j < m) { const h = i * (m + 1) + j; ix.push(h, h + 1, h + m + 1, h + 1, h + m + 2, h + m + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const F = [feather(P[2], P[1]), feather(P[0], P[1]), feather(P[3], P[1])], X = V3(), Y = V3(), Z = V3(), M = new THREE.Matrix4();
  const put = (bone, g, p, dir, out, len, w = 1) => { const f = c.attach(bone, new THREE.Mesh(g, mat), p); Y.set(...dir).normalize(); Z.set(...out).addScaledVector(Y, -Y.dot(Z.set(...out))).normalize(); X.crossVectors(Y, Z); f.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); f.scale.set(len * w, len, len); };
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R', w = B['wing' + L].p, e = B['wing2' + L].p, out = [s, 0.15, 0.1];
    for (let i = 0; i < 9; i++) { const t = i / 8; put('wing2' + L, F[0], [e[0] + s * (R * 0.34 - t * R * 0.1), e[1] + R * 0.25 - t * R * 0.55, e[2] + R * 0.35 - t * R * 0.95], [-s * 0.12, -1, -0.55 - t * 0.5], out, R * (1.75 + 0.5 * t), 0.9); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const t = i / 6; put('wing' + L, F[1 + (r + i) % 2], [w[0] + s * R * (0.3 + 0.12 * r), w[1] + R * (0.12 - r * 0.42), w[2] + R * (0.42 - t * 0.95)], [s * 0.05, -1, -0.35 - t * 0.35], out, R * (0.95 - r * 0.05), 1.25); }
    for (let i = 0; i < 4; i++) put('head', F[0], [s * hr * (0.42 + i * 0.1), D[1] + hr * (0.62 - i * 0.03), D[2] + hr * (0.5 - i * 0.14)], [s * 0.75, 1, -0.35 - i * 0.12], [0, 0.2, 1], hr * (1.15 - i * 0.14) * (k > 0.8 ? 1.25 : 0.8), 0.8);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const a = (i + (r % 2) * 0.5) * 0.24 * s, q = c.geo.userData.surface([0, by + R * (0.62 - r * 0.42), 0], [Math.sin(a), 0, Math.cos(a)]); put('body', F[1], q.p.toArray(), [0, -1, 0.12], [Math.sin(a), 0.1, Math.cos(a)], R * 0.62, 1.3); }
  }
  for (let i = -4; i <= 4; i++) put('tail1', F[0], [i * R * 0.09, by - R * 0.6, -R * 0.85], [i * 0.11, -0.75, -1], [0, 1, -0.6], R * 1.75, 0.95);
}
// hojas pegadas a un hueso: spots = [x, y, z, dirección]
export function leafSpray(c, bone, spots, s) {
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(0.42, 0.45, 0, 1); shape.quadraticCurveTo(-0.42, 0.45, 0, 0);
  const g = new THREE.ShapeGeometry(shape, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 - p.getY(i) ** 2 * 0.3);
  g.computeVertexNormals();
  const mats = ['#5c8a22', '#86a02c', '#3f6a1c'].map(k => new THREE.MeshStandardMaterial({ color: k, side: THREE.DoubleSide, roughness: 0.55 }));
  spots.forEach(([x, y, z, a, b, d], i) => { const m = new THREE.Mesh(g, mats[i % 3]); m.scale.setScalar(s * (0.75 + 0.5 * noise(i * 3.3, 2))); c.attach(bone, m, [x, y, z], [a, b, d]); });
}

// ---------- materiales ----------
// Pieles sin pelo: `relief` da la altura en un punto (y en aux lo que usa el color); `code` pinta y ajusta brillo (rgh)
// y por dónde sale la luz interior (hot). El relieve se mide en tres puntos vecinos para sombrear sin escalones.
const VORONOI = `
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 vor(vec3 p){p-=.5;vec3 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 g=vec3(x,y,z),o=h33(i+g),r=g+(o-.5)*.62-f;float d=dot(r,r);if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
vec3 bumpN(vec3 n,float hx,float hy){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);return normalize(abs(d)*n-sign(d)*(hx*r1+hy*r2)+n*1e-9);}
vec4 aux;`;
const n1 = x => (+x).toFixed(3);
const SKINS = {
  escama: { mat: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45 },
    relief: d => `${d.shell ? `vec3 c=(p-vec3(0.,.25,-.01))/vec3(.32,.25,.4);if(p.y>.225&&dot(c,c)>.8&&p.z<.42){ // escudos grandes con anillos de crecimiento
        vec3 s=vor(vec3(abs(p.x)<.1?0.:p.x,p.y*.6,p.z)*6.2+vec3(.5,.3,.2));float g=smoothstep(.0,.13,s.y-s.x),n=sin((s.y-s.x)*46.);aux=vec4(g,.55+.45*n,.35+s.z*.5,0.);return g*.02+n*.0012*g;}` : ''}
      vec3 a=vor(p*${n1(d.scl)}*vec3(1.,1.15,.8)),b=vor(p*${n1(d.scl * 2.7)});aux=vec4(smoothstep(.02,.24,a.y-a.x),smoothstep(0.,.3,b.y-b.x),a.z,a.x);return aux.x*.008+aux.y*.0016-a.x*.004;`,
    code: `diffuseColor.rgb*=mix(1.,(.42+.72*aux.x)*(.78+.5*aux.z)*(.86+.16*aux.y),fd);float rgh=mix(0.,.3*(1.-aux.x)-.08,fd),hot=mix(.35,(1.-aux.x)*2.6+.04,fd);` },
  humeda: { mat: { roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.16 },
    relief: d => `vec3 a=vor(p*${n1(d.scl)});vec4 w=texture2D(uNoise,p.xz*2.6+p.y*1.9);aux=vec4(smoothstep(.42,.12,a.x)*step(.45,a.z),w.a,w.b,0.);return aux.x*${d.bumpy ? '.008' : '.0035'}+w.a*.003;`,
    code: `diffuseColor.rgb*=mix(1.,(.72+.5*aux.y)*(1.+.16*aux.x),fd);float rgh=(aux.z-.5)*.25,hot=.9;` },
  quitina: { mat: { roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, iridescence: 0.55, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 420] },
    relief: d => `vec3 a=vor(p*${n1(d.scl)});vec4 w=texture2D(uNoise,p.xz*1.7+p.y*1.1);aux=vec4(smoothstep(.34,.1,a.x),w.a,w.b,w.g);return aux.x*${d.bumpy ? '.007' : '-.0022'}+w.a*.002;`,
    code: `diffuseColor.rgb*=mix(1.,(.7+.55*aux.z)*(1.-.35*aux.x),fd);float rgh=aux.x*.2+(aux.w-.5)*.2+vEx.x*8.,hot=.8;` },
  // escamas en hileras que se enciman hacia la cola
  pez: { mat: { roughness: 0.3, metalness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.14, iridescence: 0.7, iridescenceIOR: 1.45, iridescenceThicknessRange: [200, 460] },
    relief: d => `vec2 f=vec2(p.z,p.y)*${n1(d.scl)};float bd=1.,id=.5,lift=0.;for(int j=0;j<3;j++){float r=floor(f.x)+float(j),o=.5*mod(r,2.),cy=floor(f.y-o)+o+.5;vec2 q=vec2(r-f.x+.0,(f.y-cy)*1.7);float dd=length(q);if(q.x>=0.&&dd<1.5&&dd<bd*1.5){bd=dd/1.5;id=h3(vec3(r,cy,1.));lift=1.-bd;break;}}
      float body=smoothstep(.24,.17,p.z/${n1(d.at.z(1))});aux=vec4(smoothstep(.62,1.,bd)*body,id,body,0.);return (-aux.x*.006+lift*.002)*body+texture2D(uNoise,p.zy*3.).a*.002;`,
    code: `diffuseColor.rgb*=mix(1.,mix(1.,(1.15-.62*aux.x)*(.8+.4*aux.y),aux.z),fd);float rgh=aux.x*.25,hot=.5;` },
};
const FUR_V = `attribute vec2 aEx;uniform float uTime,uLen;varying vec3 vP;varying vec2 vEx;varying float vS;`;
function furMaterial(u, shell, def) {
  const sf = !shell && def.surf, bugs = sf === 'quitina', wet = sf === 'humeda', M = SKINS[sf];
  const m = sf ? new THREE.MeshPhysicalMaterial({ vertexColors: true, ...M.mat, ...(def.rough ? { roughness: def.rough, clearcoat: 0 } : {}) }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: def.cloth ? 0.95 : 0.82 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uTime, uNoise: { value: noiseTex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (shell ? 'attribute float aS;uniform float uN;' : '') + FUR_V)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vP=position;vEx=aEx;vS=${shell ? '(uN-aS)/uN' : '0.'}; // la capa de afuera va primero: tapa a las demás y ahorra pintarlas
      vec3 comb=vec3(0.,-.55,-.75);comb-=normal*dot(comb,normal);
      transformed+=(normal*vS+comb*vS*vS*.75)*aEx.x*uLen+aEx.x*vS*vS*vec3(sin(uTime*2.1+position.z*7.),0.,cos(uTime*1.7+position.y*7.))*(.12+aEx.y*.4);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP;varying vec2 vEx;varying float vS;uniform vec3 uGlow,uFlash;uniform float uTime,uDen,uDis,uFlashA;uniform sampler2D uNoise;
      ${sf ? VORONOI : ''}
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      ${sf ? `float relief(vec3 p){${M.relief(def)}}` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float dn=texture2D(uNoise,vP.xy*1.3+vP.z*.7).g;
      if(uDis>0.&&dn<uDis*.95)discard;
      ${shell ? `
      if(vEx.x<.004)discard;
      vec3 q=vP*uDen,ce=floor(q);float hh=h3(ce);
      vec3 of=vec3(hh,fract(hh*17.3),fract(hh*91.7))-.5;
      float dd=length(fract(q)-.5-of*.45);
      if(hh<vS*.92||dd>.78*(1.-vS*.75))discard;
      diffuseColor.rgb*=mix(.32,1.28,vS)*(.75+.5*hh);` : def.cloth ? `
      vec4 w=texture2D(uNoise,vP.xy*vec2(9.,4.)+vP.z*5.);float face=smoothstep(1.5,1.55,vP.y);diffuseColor.rgb*=mix((.62+.7*w.a)*(.9+.1*sin(vP.y*900.)*sin(vP.x*900.)),1.,face);` : def.leather ? `
      vec4 w=texture2D(uNoise,vP.xz*2.+vP.y*1.6);diffuseColor.rgb*=.5+.95*w.b;` : sf ? `
      vec3 dx=dFdx(vP),dy=dFdy(vP);float fd=1.-smoothstep(.3,.9,length(abs(dx)+abs(dy))*${n1(def.scl)}),bx=0.,by=0.;
      bx=relief(vP+dx);by=relief(vP+dy);float bh=relief(vP);bx=(bx-bh)*fd;by=(by-bh)*fd;
      ${M.code}` : `diffuseColor.rgb*=.42;`}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (sf ? '\nroughnessFactor=clamp(roughnessFactor+rgh,.05,1.);' : ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (sf ? '\nnormal=bumpN(normal,bx,by);' : ''))
      .replace('#include <clearcoat_normal_fragment_begin>', sf ? 'vec3 clearcoatNormal=mix(nonPerturbedNormal,normal,.6);' : '#include <clearcoat_normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', `
      float fl=.7+.5*texture2D(uNoise,vP.zy*.8+vec2(uTime*.12,-uTime*.45)).g;
      totalEmissiveRadiance+=${sf ? 'uGlow*vEx.y*hot' : `uGlow*vEx.y*${shell ? 'vS*vS*3.4' : '.35'}`}*fl*fl;
      float rim=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.95,.92,.85)*rim*${shell ? '(.25+.75*vS)' : '.5'}*.45;
      totalEmissiveRadiance=mix(totalEmissiveRadiance,uFlash,uFlashA);
      if(uDis>0.)totalEmissiveRadiance+=uGlow*3.*smoothstep(.09,0.,dn-uDis*.95);`);
  };
  m.customProgramCacheKey = () => 'fur' + shell + (def.cloth ? 'c' : def.leather ? 'l' : 'f') + (sf || '') + (sf ? [def.scl, def.bumpy, def.rough, def.shell].join() : '');
  return m;
}
const eyeTex = {};
function eyeTexture(c, slit, white) {
  const key = c + slit + white; if (eyeTex[key]) return eyeTex[key];
  const k = document.createElement('canvas'); k.width = 512; k.height = 256; const x = k.getContext('2d');
  x.fillStyle = white ? '#d8cfc6' : '#1a100c'; x.fillRect(0, 0, 512, 256);
  const g = x.createRadialGradient(128, 128, 12, 128, 128, 72); g.addColorStop(0, '#fff6d8'); g.addColorStop(0.25, c); g.addColorStop(0.78, c); g.addColorStop(1, '#120a08');
  if (white) { x.translate(128, 128); x.scale(0.62, 0.62); x.translate(-128, -128); }
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 72, 0, 7); x.fill();
  x.globalAlpha = 0.28; for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283 + noise(i, 3) * 0.1; x.strokeStyle = i % 2 ? '#000' : '#fff'; x.beginPath(); x.moveTo(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26); x.lineTo(128 + Math.cos(a) * 68, 128 + Math.sin(a) * 68); x.stroke(); }
  x.globalAlpha = 1; x.fillStyle = '#050304'; x.beginPath(); x.ellipse(128, 128, slit ? 13 : 33, slit ? 50 : 33, 0, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return eyeTex[key] = t;
}

// ---------- criatura lista para usarse ----------
const cache = {}, MAX_SHELLS = 28, LOW = 0.62;
// Pelaje: el cuerpo con menos triángulos, sin las zonas lampiñas, repetido una vez por capa.
function furGeometry(lo) {
  const ix = lo.index.array, ex = lo.attributes.aEx.array, keep = [], g = new THREE.InstancedBufferGeometry();
  for (let i = 0; i < ix.length; i += 3) if (ex[ix[i] * 2] >= 0.004 || ex[ix[i + 1] * 2] >= 0.004 || ex[ix[i + 2] * 2] >= 0.004) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  Object.assign(g.attributes, lo.attributes); g.setIndex(keep); g.boundingSphere = lo.boundingSphere;
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHELLS).map((_, i) => i), 1));
  return g;
}
// Capa: una tela continua con pliegues, por dentro y por fuera.
function capeGeometry(def, q) {
  const nu = Math.round(64 * q), nv = Math.round(48 * q), pos = [], col = [], ex = [], si = [], sw = [], ix = [], names = Object.keys(def.bones), B = ['body', 'cape1', 'cape2'].map(n => names.indexOf(n)), c0 = new THREE.Color(def.colors[1]), c = new THREE.Color();
  const S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const f of [1, -1]) { const base = pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu * 2 - 1, v = j / nv, hem = 0.045 * noise(u * 9 + 20, 3) + 0.03 * Math.abs(u), y = 1.47 - v * (1.13 - hem), w = 0.2 + 0.2 * Math.pow(v, 0.8), wrap = 1.25 - 0.45 * v;
    const fold = (Math.sin(u * 11 + noise(v * 2, 5) * 2) * 0.6 + Math.sin(u * 23 + 1.3) * 0.25 + noise(u * 5 + 9, v * 4) * 0.5) * (0.004 + 0.034 * v), a = u * wrap, d = 0.12 + 0.13 * v + fold;
    pos.push(Math.sin(a) * (w + fold * 0.6), y, -0.02 - Math.cos(a) * d - 0.05 * v + (f > 0 ? 0 : 0.012)); const n = noise(u * 30, v * 40);
    c.copy(c0).multiplyScalar((f > 0 ? 1 : 0.6) * (0.82 + 0.3 * n) * (1 - 0.35 * S(0.8, 1, v) * n) * (1 + fold * 7)); if (f > 0 && (Math.abs(v - 0.955) < 0.012 || Math.abs(Math.abs(u) - 0.95) < 0.012)) c.lerp(new THREE.Color(def.colors[5]), 0.45); col.push(c.r, c.g, c.b); ex.push(0, 0);
    const k1 = S(0, 0.25, v), k2 = S(0.35, 0.75, v); si.push(B[0], B[1], B[2], 0); sw.push(1 - k1, k1 * (1 - k2), k1 * k2, 0);
    if (i < nu && j < nv) { const h = base + i * (nv + 1) + j; f > 0 ? ix.push(h, h + nv + 1, h + 1, h + 1, h + nv + 1, h + nv + 2) : ix.push(h, h + 1, h + nv + 1, h + 1, h + nv + 2, h + nv + 1); }
  } }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['color', col, 3], ['aEx', ex, 2], ['skinWeight', sw, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
let human0 = null;
function* sculptHuman(def, q) {
  const a = yield* sculpt(def, q), b = yield* sculpt(def.head, q), g = mergeGeometries([a, b, capeGeometry(def, q)]); g.boundingSphere = a.boundingSphere; g.userData.q = q; g.userData.surface = b.userData.surface; g.userData.parts = [a, b]; return g;
}
const recolorHuman = (src, def) => { const [a, b] = src.userData.parts, g = mergeGeometries([recolor(a, def), recolor(b, def.head), capeGeometry(def, src.userData.q)]); g.boundingSphere = src.boundingSphere; g.userData = src.userData; return g; };
function* preparing(id) {
  const def = BODIES[id].make(), human = def.kind === 'human'; let o;
  if (human && human0) o = { def, geo: recolorHuman(human0.geo, def), lo: recolorHuman(human0.lo, def) };
  else if (human) o = human0 = { def, geo: yield* sculptHuman(def, 1), lo: yield* sculptHuman(def, LOW) };
  else o = { def, geo: yield* sculpt(def), lo: yield* sculpt(def, LOW) };
  if (def.fur > 0.015) o.fur = furGeometry(o.lo);
  return o;
}
const jobs = new Map();
export const isReady = id => !!cache[id];
export function prepare(id) {
  if (!cache[id]) { const g = jobs.get(id) || preparing(id); let s; do s = g.next(); while (!s.done); jobs.delete(id); cache[id] = s.value; }
  return cache[id];
}
// Prepara especies por adelantado, unos milisegundos por cuadro.
export const warm = id => { if (!cache[id] && !jobs.has(id)) jobs.set(id, preparing(id)); };
export function stepWarm(ms) {
  const end = performance.now() + ms;
  for (const [id, g] of jobs) while (true) { const s = g.next(); if (s.done) { jobs.delete(id); cache[id] = s.value; break; } if (performance.now() > end) return; }
}
// Junta ojos, garras, hojas, placas y cuernos en una sola malla por material, pegada a los huesos.
function bakeExtras(c, names) {
  const groups = new Map(), p = V3(), skip = new Set(c.lids);
  for (const m of c.extras) {
    if (skip.has(m)) continue;
    const t = m.material, key = [t.type, t.side, t.flatShading, t.transparent, t.opacity, t.roughness, t.metalness, t.clearcoat, t.color.getHex(), t.emissive.getHex(), t.emissiveIntensity, t.vertexColors, t.depthWrite, t.iridescence, t.customProgramCacheKey()].join();
    const src = m.geometry, g = new THREE.BufferGeometry(), n = src.attributes.position.count, bone = names.indexOf(m.parent.name);
    g.setAttribute('position', src.attributes.position.clone()); g.setAttribute('normal', src.attributes.normal.clone());
    if (t.vertexColors) g.setAttribute('color', src.attributes.color.clone());
    g.setIndex(src.index ? [...src.index.array] : Array.from({ length: n }, (_, i) => i));
    m.updateMatrix(); g.applyMatrix4(m.matrix); g.translate(...p.fromArray(m.parent.userData.p));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (!groups.has(key)) groups.set(key, { mat: t, list: [] }); groups.get(key).list.push(g);
  }
  return { merged: [...groups.values()].map(o => ({ mat: o.mat, geo: mergeGeometries(o.list) })), eyes: c.lids.map(m => ({ geo: m.geometry, mat: m.material, p: m.position.clone(), ry: m.rotation.y })) };
}
const SPHERE = new THREE.Sphere(V3(0, 0.85, 0), 2.4);
const UP = V3(0, 1, 0);
export class Creature {
  constructor(id, glow = '#ff6a1a', shells = 0) { // shells: capas fijas; 0 = las que mande la calidad
    const base = prepare(id), { def, geo } = base;
    this.id = id; this.def = def; this.geo = geo; this.size = BODIES[id].size;
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner);
    const natural = def.kind === 'human' ? 1 : def.natural || def.at.D[1] + def.at.hr;
    this.scale = this.size * (def.kind === 'human' ? 1 : 0.72 / natural); this.inner.scale.setScalar(this.scale);
    this.height = (def.at?.top || natural) * this.scale; this.length = (def.at?.L || 0.4) * this.scale;
    this.u = { uGlow: { value: new THREE.Color(glow) }, uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashA: { value: 0 }, uDis: { value: 0 }, uLen: { value: 1 }, uDen: { value: def.kind === 'human' ? 230 : 92 }, uN: { value: 1 } };
    this.shells = shells; this.lod = 0; this.base = base;
    this.bones = {}; const list = [];
    for (const [n, b] of Object.entries(def.bones)) {
      const o = new THREE.Bone(); o.name = n; const q = b.parent ? def.bones[b.parent].p : [0, 0, 0];
      o.position.set(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]); o.userData.p = b.p; o.userData.r = o.position.clone();
      this.bones[n] = o; list.push(o); if (b.parent) this.bones[b.parent].add(o);
    }
    this.inner.add(this.bones.root); this.bones.root.updateMatrixWorld(true);
    const inv = list.map(b => new THREE.Matrix4().makeTranslation(-b.userData.p[0], -b.userData.p[1], -b.userData.p[2]));
    this.skeleton = new THREE.Skeleton(list, inv);
    this.skin = new THREE.SkinnedMesh(geo, furMaterial(this.u, false, def)); this.skin.castShadow = this.skin.receiveShadow = true;
    this.extras = []; const names = list.map(o => o.name);
    if (!base.parts) { this.face(); BODIES[id].deco?.(this); base.parts = bakeExtras(this, names); this.extras.forEach(m => m.removeFromParent()); this.extras = []; }
    const meshes = [this.skin];
    if (base.fur) {
      const g = base.fur, f = this.fur = new THREE.SkinnedMesh(g, furMaterial(this.u, true, def)); f.receiveShadow = true; meshes.push(f);
      f.onBeforeRender = () => { const n = this.shells || SHELLS; g.instanceCount = this.u.uN.value = Math.min(MAX_SHELLS, this.lod === 0 ? n : this.lod === 1 ? Math.ceil(n * 0.5) : 5); };
    }
    for (const o of base.parts.merged) { const m = new THREE.SkinnedMesh(o.geo, o.mat); m.castShadow = true; this.extras.push(m); meshes.push(m); }
    for (const m of meshes) { m.boundingSphere = SPHERE; m.bind(this.skeleton, new THREE.Matrix4()); this.inner.add(m); }
    this.lids = base.parts.eyes.map(o => { const m = new THREE.Mesh(o.geo, o.mat); m.position.copy(o.p); m.rotation.y = o.ry; this.bones.head.add(m); this.extras.push(m); return m; });
    this.t = Math.random() * 10; this.walk = 0; this.speed = 0; this.act = null; this.lunge = 0;
  }
  attach(bone, mesh, p, dir) {
    const b = this.bones[bone], q = b.userData.p;
    if (p) mesh.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); else mesh.position.set(-q[0], -q[1], -q[2]);
    if (dir) mesh.quaternion.setFromUnitVectors(UP, V3(...dir).normalize());
    mesh.castShadow = true; b.add(mesh); this.extras.push(mesh); return mesh;
  }
  face() {
    const e = this.def.eyes, d = this.def;
    this.lids = [];
    if (e) for (const s of [1, -1]) {
      const h = this.geo.userData.surface([e.o[0] * s, e.o[1], e.o[2]], [e.d[0] * s, e.d[1], e.d[2]]); if (d.kind === 'human') h.p.z -= e.r * 0.28;
      if (e.stalk || e.out) h.p.set(e.o[0] * s, e.o[1], e.o[2]).addScaledVector(h.n, e.out ? e.r * 0.45 : 0);
      if (e.stalk) { const b = V3(e.stalk[0] * s, e.stalk[1], e.stalk[2]); this.attach('head', new THREE.Mesh(tube([b.toArray(), b.clone().lerp(h.p, 0.5).add(V3(0.006 * s, 0, 0)).toArray(), h.p.toArray()], e.r * 0.85, e.r * 0.6, 12, 9), new THREE.MeshPhysicalMaterial({ color: d.colors[0], roughness: 0.4, clearcoat: 0.6 }))); }
      if (e.comp) { // ojo compuesto: brillante, con facetas y sin párpado
        const m = new THREE.MeshPhysicalMaterial({ color: e.c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 1, iridescenceIOR: 1.8 }); if (e.glow) { m.emissive.set(e.c); m.emissiveIntensity = e.glow; }
        const o = this.attach('head', new THREE.Mesh(new THREE.IcosahedronGeometry(e.r, 4), m), h.p.clone().addScaledVector(h.n, -e.r * 0.35).toArray()); o.scale.set(0.85, 1.15, 1); continue;
      }
      const m = new THREE.MeshPhysicalMaterial({ map: eyeTexture(e.c, e.slit, d.kind === 'human'), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
      if (e.glow) { m.emissive.set(e.c); m.emissiveMap = m.map; m.emissiveIntensity = e.glow * 1.6; }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(e.r, 24, 18), m), c = h.p.clone().addScaledVector(h.n, -e.r * 0.42);
      this.attach('head', ball, c.toArray()); ball.rotation.y = s * (e.yaw ?? 0.3); this.lids.push(ball);
      if (d.kind !== 'human' && !e.stalk) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(e.r * 0.93, e.r * (e.yaw ? 0.1 : 0.17), 8, 24), new THREE.MeshStandardMaterial({ color: 0x120c0b, roughness: 0.45 }));
        this.attach('head', rim, h.p.clone().addScaledVector(h.n, -e.r * 0.22).toArray()); rim.quaternion.setFromUnitVectors(V3(0, 0, 1), h.n);
      }
    }
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x17100f, roughness: 0.3, clearcoat: 0.6 });
    if (d.nose) { const n = new THREE.Mesh(new THREE.SphereGeometry(d.nose.r, 16, 12), dark); n.scale.set(1.25, 0.85, 0.8); this.attach('head', n, d.nose.p); }
    if (d.beak) {
      const b = this.attach('head', new THREE.Mesh(tube([[0, 0, -d.beak.r * 0.5], [0, 0.01, d.beak.r * 0.9], [0, -d.beak.r * 0.7, d.beak.r * 1.7]], d.beak.r * 0.72, d.beak.r * 0.08, 14), new THREE.MeshStandardMaterial({ color: 0x4c3c30, roughness: 0.35 })), d.beak.p);
      b.scale.x = 0.75;
    }
    if (d.claws) {
      const { lx, paw, hoof } = d.claws, L = d.claws.z, g = new THREE.ConeGeometry(paw * 0.17, paw * 0.75, 7);
      for (const s of [1, -1]) for (const [bone, z] of [['fore', L * 0.3], ['shin', -L * 0.36]]) {
        const B = bone + (s > 0 ? 'L' : 'R');
        if (hoof) { const h = new THREE.Mesh(new THREE.CylinderGeometry(paw * 0.95, paw * 1.25, paw * 1.05, 14), dark); this.attach(B, h, [lx * 1.06 * s, paw * 0.45, z + paw * 0.55]); }
        else for (const k of [-0.5, 0, 0.5]) this.attach(B, new THREE.Mesh(g, dark), [lx * 1.08 * s + k * paw, paw * 0.32, z + paw * 1.75], [0, -0.45, 1]);
      }
    }
  }
  // Detalle según la distancia: 0 cerca, 1 media, 2 lejos
  detail(l) { if (l === this.lod) return; this.lod = l; this.skin.geometry = l ? this.base.lo : this.geo; }
  // animación por fórmulas: respira, camina, parpadea, embiste
  update(dt, speed = 0) {
    this.t += dt; this.speed += (speed - this.speed) * Math.min(1, dt * 8);
    const t = this.t, b = this.bones, w = Math.min(1, this.speed / 1.2), run = Math.min(1, this.speed / 6);
    this.walk += dt * this.speed * (this.def.kind === 'human' ? 2.1 : 2.2 / Math.max(0.35, this.def.legH * this.scale + 0.15));
    const p = this.walk, sw = (0.38 + run * 0.35) * w, lift = this.lunge;
    const rot = (n, x, y = 0, z = 0) => { if (b[n]) b[n].rotation.set(x, y, z); };
    const br = Math.sin(t * 2.1) * 0.012;
    if (this.def.kind === 'human') {
      rot('legL', Math.sin(p) * -sw * 1.1); rot('legR', Math.sin(p) * sw * 1.1);
      rot('shinL', Math.max(0, Math.cos(p)) * sw * 1.7); rot('shinR', Math.max(0, -Math.cos(p)) * sw * 1.7);
      rot('armL', Math.sin(p) * sw, 0, 0.06); rot('armR', -Math.sin(p) * sw - lift * 1.9, 0, -0.06);
      rot('foreL', -0.2 - run * 0.9 * w); rot('foreR', -0.2 - run * 0.9 * w);
      rot('body', 0.03 + run * 0.16 * w, Math.sin(p) * 0.06 * w); b.body.position.y = b.body.userData.r.y + br * 0.5 + Math.abs(Math.sin(p)) * 0.035 * w;
      rot('head', -run * 0.1 * w, Math.sin(t * 0.4) * 0.14 * (1 - w));
      rot('cape1', 0.05 + w * 0.22 + run * 0.4 * w + Math.sin(t * 1.7) * 0.025); rot('cape2', 0.03 + w * 0.2 + run * 0.35 * w + Math.sin(t * 2.3 + 1) * 0.05 + Math.sin(p * 2) * 0.05 * w);
      return;
    }
    const pose = POSE[this.def.kind], blink = (t % 4.3) > 4.18 ? 0.12 : 1; for (const e of this.lids) e.scale.y = blink;
    this.u.uFlashA.value = Math.max(0, this.u.uFlashA.value - dt * 3.2);
    if (pose) return pose(this, { t, p, w, sw, run, lift, rot, down: Math.min(1, Math.abs(this.inner.rotation.z) / 1.35), pos: (n, x, y, z) => { const o = b[n]; o.position.copy(o.userData.r); o.position.x += x; o.position.y += y; o.position.z += z; } });
    const body = b.body; body.scale.set(1 + br, 1 + br * 1.4, 1);
    if (this.def.kind === 'bird') {
      const f = Math.sin(t * 11) * lift, hop = Math.abs(Math.sin(p)) * w;
      body.position.y = body.userData.r.y + hop * 0.09; b.legL.position.y = b.legL.userData.r.y + hop * 0.09; b.legR.position.y = b.legR.userData.r.y + hop * 0.09;
      rot('body', 0.05 + lift * 0.25); rot('wingL', 0, 0, lift * 1.6 + f * 0.7 + Math.sin(t * 1.4) * 0.03); rot('wingR', 0, 0, -lift * 1.6 - f * 0.7 - Math.sin(t * 1.4) * 0.03);
      rot('wing2L', 0, 0, lift * 0.5 + f * 0.4); rot('wing2R', 0, 0, -lift * 0.5 - f * 0.4);
      rot('head', Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.55) * 0.38 * (1 - w), Math.sin(t * 0.37) * 0.16 * (1 - w)); rot('tail1', Math.sin(t * 1.3) * 0.08);
    } else {
      const A = run > 0.55 ? 0.6 : 3.14; // trote o galope
      rot('armL', Math.sin(p) * sw - lift * 0.7); rot('armR', Math.sin(p + A) * sw - lift * 0.5); rot('legL', Math.sin(p + 3.4) * sw + lift * 0.35); rot('legR', Math.sin(p + 3.4 + A) * sw + lift * 0.35);
      rot('foreL', Math.max(0, Math.cos(p)) * sw * 1.5); rot('foreR', Math.max(0, Math.cos(p + A)) * sw * 1.5); rot('shinL', Math.max(0, Math.cos(p + 3.4)) * sw * 1.2); rot('shinR', Math.max(0, Math.cos(p + 3.4 + A)) * sw * 1.2);
      body.position.y = body.userData.r.y + Math.abs(Math.sin(p)) * 0.03 * w; rot('body', Math.sin(p * (run > 0.55 ? 1 : 2)) * 0.05 * w - lift * 0.12, 0, Math.sin(p) * 0.025 * w);
      rot('neck', Math.sin(t * 1.05) * 0.035 + lift * 0.2 + w * 0.1, Math.sin(t * 0.43) * 0.12 * (1 - w)); rot('head', Math.sin(t * 0.8 + 1) * 0.05 - lift * 0.25 - w * 0.08, Math.sin(t * 0.61) * 0.2 * (1 - w), Math.sin(t * 0.33) * 0.09);
      rot('tail1', Math.sin(t * 1.6) * 0.09, Math.sin(t * 2) * 0.22); rot('tail2', Math.sin(t * 1.6 - 0.8) * 0.12, Math.sin(t * 2 - 0.9) * 0.3);
      const tw = Math.max(0, Math.sin(t * 1.1) - 0.93) * 6; rot('earL', 0, 0, -tw * 0.5); rot('earR', 0, 0, tw * 0.35);
    }
  }
  dissolve(v) { this.u.uDis.value = v; for (const e of this.extras) e.visible = v < 0.35; }
  dispose() {
    this.group.removeFromParent(); this.skin.material.dispose(); this.fur?.material.dispose();
    this.skeleton.dispose();
  }
}
