// Criaturas: cuerpos esculpidos con volúmenes que se funden, piel en capas y huesos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, fbm, rockGeo, stoneMaterial, uTime, noiseTex } from './world.js';

const V3 = (a, b, c) => new THREE.Vector3(a, b, c);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export let SHELLS = 18;
export const setShells = n => { SHELLS = n; };

// ---------- escultura ----------
// pieza: {b hueso, c color, p,q extremos, r,s radios, fur largo, glow brillo, f aplanado en z}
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
  const E = def.eyes, eye = surface(E.o, E.d).p;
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
    if (def.paint) def.paint(tmp, x, y, z, gx, gy, gz, cols);
    tmp.multiplyScalar(0.8 + 0.4 * noise(x * 14 + 50, y * 14 + z * 9 + 50));
    col.set([tmp.r, tmp.g, tmp.b], i * 3); const ed = Math.hypot(Math.abs(x) - eye.x, y - eye.y, z - eye.z) / E.r, face = Math.min(1, Math.max(0.1, (ed - 1) / 3.4));
    ex.set([fur / tot * 0.72 * (def.kind === 'human' ? 1 : face), glow / tot], i * 2);
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let ws = 0; top.forEach(q => { ws += w[q]; });
    top.forEach((q, a) => { si[i * 4 + a] = q; sw[i * 4 + a] = w[q] / ws; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aEx', new THREE.BufferAttribute(ex, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 4);
  // busca la superficie desde un punto en una dirección, para pegar ojos, cuernos y rocas
  g.userData.surface = surface;
  return g;
}

// Misma forma con otros colores (los guardianes comparten cuerpo con el viajero).
function recolor(src, def) {
  const P = mirror(def.pieces), cols = def.colors.map(c => new THREE.Color(c)), g = new THREE.BufferGeometry(), pos = src.attributes.position.array, col = new Float32Array(pos.length), ds = new Float32Array(P.length);
  Object.assign(g.attributes, src.attributes); g.setIndex(src.index); g.boundingSphere = src.boundingSphere; g.userData = src.userData;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]; let min = 1e9, tot = 0, R = 0, G = 0, B = 0;
    P.forEach((o, q) => { ds[q] = pieceDist(o, x, y, z); if (ds[q] < min) min = ds[q]; });
    P.forEach((o, q) => { const a = Math.exp(-(ds[q] - min) / def.tau); if (a < 0.002) return; const c = cols[o.c || 0]; tot += a; R += a * c.r; G += a * c.g; B += a * c.b; });
    const n = (0.8 + 0.4 * noise(x * 14 + 50, y * 14 + z * 9 + 50)) / tot; col[i] = R * n; col[i + 1] = G * n; col[i + 2] = B * n;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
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
  const { R = 0.27, H = 0.2, hr = 0.23, colors, fur = 0.05, wing = 0.75, eye = {}, tuft = 0.14, neck = 0.3 } = o;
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
  const c = o.colors; // 0 abrigo, 1 capa, 2 pantalón, 3 piel, 4 bufanda/cuero
  const p = [
    { b: 'body', p: [0, 1.36, 0], q: [0, 1.0, 0], r: 0.165, s: 0.15 }, { b: 'body', m: 1, p: [0.12, 1.42, 0], q: [0.17, 1.4, 0], r: 0.085, s: 0.075 },
    { b: 'body', m: 1, p: [0.07, 0.98, 0], q: [0.1, 0.56, 0.0], r: 0.125, s: 0.135, k: 0.12 },
    { b: 'body', c: 4, p: [-0.055, 1.05, 0.0], q: [0.055, 1.05, 0.0], r: 0.128, s: 0.128, k: 0.006, f: 1 },
    { b: 'head', c: 3, p: [0, 1.66, 0.045], q: [0, 1.6, 0.06], r: 0.092, s: 0.075, k: 0.02 },
    { b: 'head', c: 3, p: [0, 1.645, 0.135], q: [0, 1.625, 0.15], r: 0.016, s: 0.02, k: 0.03 },
    { b: 'head', c: 1, p: [0, 1.7, -0.03], q: [0, 1.58, -0.055], r: 0.128, s: 0.12, k: 0.015 }, { b: 'head', c: 1, m: 1, p: [0.055, 1.73, 0.05], q: [0.1, 1.55, 0.045], r: 0.056, s: 0.052, k: 0.03 }, { b: 'head', c: 1, p: [-0.05, 1.765, 0.06], q: [0.05, 1.765, 0.06], r: 0.052, s: 0.052, k: 0.03 }, { b: 'head', c: 4, p: [-0.035, 1.585, 0.085], q: [0.035, 1.585, 0.085], r: 0.068, s: 0.068, k: 0.012 },
    { b: 'body', c: 4, p: [-0.07, 1.49, 0.035], q: [0.07, 1.49, 0.035], r: 0.095, s: 0.095, k: 0.03 },
    { b: 'armL', m: 1, p: [0.2, 1.38, 0], q: [0.28, 1.13, -0.01], r: 0.07, s: 0.058 }, { b: 'foreL', m: 1, p: [0.28, 1.13, -0.01], q: [0.3, 0.9, 0.05], r: 0.058, s: 0.048 },
    { b: 'foreL', m: 1, c: 4, p: [0.3, 0.92, 0.045], q: [0.305, 0.83, 0.065], r: 0.05, s: 0.038, k: 0.01 },
    { b: 'legL', m: 1, c: 2, p: [0.09, 0.92, 0], q: [0.1, 0.5, 0.01], r: 0.1, s: 0.07 }, { b: 'shinL', m: 1, c: 4, p: [0.1, 0.5, 0.01], q: [0.105, 0.1, -0.02], r: 0.078, s: 0.062, k: 0.02 },
    { b: 'shinL', m: 1, c: 4, p: [0.105, 0.055, -0.03], q: [0.115, 0.045, 0.12], r: 0.06, s: 0.05, k: 0.03 },
  ];
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.04, e = Math.abs(i) / 5, z = e * e * 0.07;
    p.push({ b: 'cape1', c: 1, p: [x * 0.8, 1.43 - e * 0.02, -0.115 + z], q: [x * 1.3, 0.98, -0.2 + z], r: 0.045, s: 0.036, k: 0.045 }, { b: 'cape2', c: 1, p: [x * 1.3, 0.98, -0.2 + z], q: [x * 1.75, 0.36 + noise(i * 1.7 + 30, 2) * 0.07, -0.28 + z * 1.2], r: 0.036, s: 0.026, k: 0.05 });
  }
  const bones = { root: { p: [0, 0, 0] }, body: { p: [0, 1.0, 0], parent: 'root' }, head: { p: [0, 1.52, 0], parent: 'body' }, cape1: { p: [0, 1.42, -0.1], parent: 'body' }, cape2: { p: [0, 0.98, -0.2], parent: 'cape1' } };
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    bones['arm' + s] = { p: [0.2 * q, 1.38, 0], parent: 'body' }; bones['fore' + s] = { p: [0.28 * q, 1.13, 0], parent: 'arm' + s };
    bones['leg' + s] = { p: [0.09 * q, 0.92, 0], parent: 'root' }; bones['shin' + s] = { p: [0.1 * q, 0.5, 0.01], parent: 'leg' + s };
  }
  return { kind: 'human', pieces: p, bones, k: 0.07, fur: 0, colors: c, res: 120, tau: 0.004, legH: 0.9, cloth: true, eyes: { o: [0, 1.655, 0.05], d: [0.36, 0.06, 0.93], r: 0.017, c: '#4b3524' } };
}

// ---------- adornos ----------
function tube(points, r0, r1, seg = 28, rad = 9, ring = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V3(...p))), g = new THREE.TubeGeometry(curve, seg, 1, rad), p = g.attributes.position, c = V3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, c); const r = (r0 + (r1 - r0) * t) * (1 + ring * Math.sin(t * 75));
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  g.computeVertexNormals(); return g;
}
const flip = pts => pts.map(([x, y, z]) => [-x, y, z]);
const both = (pts, fn) => [fn(pts), fn(flip(pts))];
const HORN = () => new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.5 });
const ICE = () => new THREE.MeshPhysicalMaterial({ color: 0x9fd8f2, roughness: 0.12, metalness: 0, clearcoat: 1, emissive: 0x2a7fae, emissiveIntensity: 0.55, transparent: true, opacity: 0.88, flatShading: true });
const GLOW = (c, i = 3) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: i });

function crystals(c, bone, spots, mat = ICE()) {
  for (const [p, d, h, r] of spots) c.attach(bone, new THREE.Mesh(new THREE.ConeGeometry(r, h, 6).translate(0, h * 0.38, 0), mat), p, d);
}
function plates(c, n, s, mat) {
  const a = c.def.at;
  for (let i = 0; i < n; i++) for (const side of [-1, 0, 1]) {
    const t = i / (n - 1), z = a.L * (0.34 - t * 0.74), q = c.geo.userData.surface([0, a.by, z], [side * 0.85, 1, 0]);
    const m = new THREE.Mesh(rockGeo(i * 3 + side + 4, 2), mat), k = s * (1.15 - Math.abs(t - 0.45) * 0.8) * (side ? 0.85 : 1);
    m.scale.set(k, k * 0.6, k); c.attach('body', m, q.p.toArray(), q.n.toArray());
  }
}

// ---------- las 14 especies ----------
const belly = (dark, amt = 0.55) => (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * amt); if (dark) c.lerp(P[2], Math.max(0, ny) * dark); };
const stripes = (f, a) => (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * 0.5); const s = Math.sin(z * f + noise(x * 5 + 9, y * 5 + 9) * 4 + Math.abs(x) * 6); if (s > 0.25) c.lerp(P[2], a * Math.min(1, (s - 0.25) * 2.4) * Math.max(0, ny * 0.6 + 0.5)); };
const spots = (f, a) => (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * 0.6); const s = noise(x * f + 20, z * f + y * f * 0.8 + 20); if (s > 0.62) c.lerp(P[2], a * Math.min(1, (s - 0.62) * 9)); };

export const BODIES = {
  ascuin: { size: 0.85, make: () => ({ ...quad({ L: 0.62, H: 0.24, R: 0.2, nl: 0.13, na: 0.75, hr: 0.19, sl: 0.1, sr: 0.07, ear: 'redonda', el: 0.13, tail: 'arriba', tl: 0.42, tr: 0.07, lr: 0.055, paw: 0.062, fur: 0.045, mane: 0.1, maneGlow: 0.55, colors: ['#5a3427', '#d9b48f', '#1f1513', '#c23a10'], eye: { r: 0.29, c: '#f0902c' } }),
    paint: (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[1], Math.max(0, -ny) * 0.5); if (z > 0.33 && Math.abs(x) < 0.035 && ny > 0) c.lerp(P[1], 0.9); } }) },
  fraguardo: { size: 1.7, make: () => ({ ...quad({ L: 0.95, H: 0.38, R: 0.33, nl: 0.2, na: 0.45, hr: 0.21, sl: 0.17, sr: 0.1, ear: 'redonda', el: 0.1, tail: 'peluda', tl: 0.45, tr: 0.09, lr: 0.1, paw: 0.11, fur: 0.07, mane: 0.17, maneGlow: 0.85, hump: 0.62, brow: 0.3, colors: ['#2b1b18', '#6b4636', '#0f0b0b', '#d13a08'], eye: { r: 0.19, c: '#ff9a2a', glow: 1 } }), paint: belly(0.4, 0.4) }),
    deco: c => { const a = c.def.at; both([[0.06, a.S[1] - 0.05, a.S[2] - 0.03], [0.085, a.S[1] - 0.02, a.S[2] + 0.05], [0.08, a.S[1] + 0.07, a.S[2] + 0.07]], p => c.attach('head', new THREE.Mesh(tube(p, 0.02, 0.003, 12), new THREE.MeshStandardMaterial({ color: 0xd8c8a8, roughness: 0.35 })))); } },
  nevisco: { size: 0.9, make: () => ({ ...quad({ L: 0.55, H: 0.36, R: 0.18, nl: 0.2, na: 1.05, hr: 0.16, sl: 0.11, sr: 0.068, ear: 'larga', el: 0.16, tail: 'corta', tl: 0.25, tr: 0.055, lr: 0.045, paw: 0.048, fur: 0.06, mane: 0.075, hoof: true, colors: ['#b9c4cf', '#f1eee6', '#4d5a68', '#dfe9f0'], eye: { r: 0.3, c: '#58b4e0' } }), paint: belly(0, 0.6) }),
    deco: c => { const { D, hr } = c.def.at; both([[hr * 0.38, D[1] + hr * 0.8, D[2]], [hr * 0.5, D[1] + hr * 1.4, D[2] - 0.03], [hr * 0.65, D[1] + hr * 1.8, D[2] - 0.11]], p => c.attach('head', new THREE.Mesh(tube(p, 0.028, 0.004, 14, 6), ICE()))); } },
  glaciarco: { size: 1.9, make: () => ({ ...quad({ L: 0.85, H: 0.6, R: 0.27, nl: 0.34, na: 1.0, hr: 0.165, sl: 0.17, sr: 0.075, ear: 'larga', el: 0.15, tail: 'corta', tl: 0.3, tr: 0.06, lr: 0.066, paw: 0.066, fur: 0.075, mane: 0.17, hoof: true, brow: 0.28, colors: ['#71818f', '#d8e0e6', '#27313d', '#c5d8e6'], eye: { r: 0.2, c: '#7fe0ff', glow: 1 } }), paint: belly(0.35, 0.5) }),
    deco: c => { const { D, hr, by, R } = c.def.at, y = D[1], z = D[2]; both([[hr * 0.4, y + hr * 0.8, z], [hr * 0.9, y + 0.36, z - 0.06], [hr * 1.7, y + 0.42, z - 0.32], [hr * 2.1, y + 0.18, z - 0.5], [hr * 2.2, y - 0.04, z - 0.4]], p => c.attach('head', new THREE.Mesh(tube(p, 0.062, 0.01, 40, 9, 0.1), ICE())));
      crystals(c, 'body', [[[0, by + R * 0.8, 0.12], [0, 1, -0.3], 0.3, 0.05], [[0.1, by + R * 0.75, 0], [0.5, 1, -0.3], 0.24, 0.045], [[-0.1, by + R * 0.75, -0.03], [-0.5, 1, -0.4], 0.26, 0.045], [[0, by + R * 0.75, -0.16], [0, 1, -0.6], 0.24, 0.045]]); } },
  brotejo: { size: 0.85, make: () => ({ ...quad({ L: 0.6, H: 0.2, R: 0.235, nl: 0.1, na: 0.7, hr: 0.18, sl: 0.13, sr: 0.1, ear: 'redonda', el: 0.085, tail: 'corta', tl: 0.2, tr: 0.05, lr: 0.06, paw: 0.062, fur: 0.045, mane: 0.075, colors: ['#7a5a38', '#c6a677', '#3d2c1d', '#5f7a26'], eye: { r: 0.25, c: '#4a2f18' } }), paint: belly(0, 0.4) }),
    deco: c => leaves(c, 9, 0.12) },
  selvatauro: { size: 2.0, make: () => ({ ...quad({ L: 0.95, H: 0.42, R: 0.36, rump: 0.76, nl: 0.16, na: 0.15, hr: 0.21, sl: 0.17, sr: 0.115, ear: 'larga', el: 0.15, tail: 'peluda', tl: 0.5, tr: 0.045, lr: 0.085, paw: 0.085, fur: 0.085, mane: 0.16, hoof: true, hump: 0.7, brow: 0.3, colors: ['#3a2a1c', '#6d5334', '#17110c', '#4a631c'], eye: { r: 0.17, c: '#b8e04a', glow: 0.8 } }), paint: belly(0.3, 0.3) }),
    deco: c => { const { D, hr } = c.def.at; both([[hr * 0.7, D[1] + hr * 0.55, D[2]], [hr * 1.9, D[1] + hr * 0.5, D[2] + 0.04], [hr * 2.3, D[1] + hr * 1.4, D[2] + 0.13], [hr * 1.9, D[1] + hr * 2.2, D[2] + 0.16]], p => c.attach('head', new THREE.Mesh(tube(p, 0.066, 0.007, 30, 9, 0.03), HORN()))); leaves(c, 22, 0.17); } },
  rayumo: { size: 0.8, make: () => ({ ...quad({ L: 0.6, H: 0.33, R: 0.165, nl: 0.15, na: 0.95, hr: 0.165, sl: 0.055, sr: 0.062, ear: 'punta', el: 0.2, tail: 'corta', tl: 0.4, tr: 0.05, lr: 0.05, paw: 0.062, fur: 0.042, colors: ['#8d8798', '#e4dfe0', '#2c2838', '#5b4fa0'], eye: { r: 0.31, c: '#c9b4ff', slit: 1 } }), paint: spots(13, 0.85) }) },
  tempestro: { size: 1.6, make: () => ({ ...quad({ L: 0.95, H: 0.48, R: 0.24, nl: 0.24, na: 0.7, hr: 0.175, sl: 0.09, sr: 0.08, ear: 'punta', el: 0.21, tail: 'peluda', tl: 0.75, tr: 0.055, lr: 0.07, paw: 0.085, fur: 0.055, mane: 0.13, maneGlow: 0.35, brow: 0.28, colors: ['#4a4760', '#a49fb4', '#14121f', '#7a62ff'], eye: { r: 0.21, c: '#d8c8ff', slit: 1, glow: 1 } }), paint: stripes(24, 0.9) }) },
  plumbra: { size: 0.75, make: () => ({ ...bird({ R: 0.23, H: 0.12, hr: 0.22, neck: 0.1, colors: ['#5a4c5c', '#d6c3b4', '#2a2230', '#775f72', '#b08a4c'], eye: { r: 0.36, c: '#f0b83c' } }), paint: spots(16, 0.5) }) },
  noctalar: { size: 1.6, make: () => ({ ...bird({ R: 0.28, H: 0.2, hr: 0.205, neck: 0.32, wing: 1.0, tuft: 0.26, fur: 0.07, colors: ['#26202f', '#6d5a6b', '#0d0a13', '#43305c', '#3a3038'], eye: { r: 0.28, c: '#c56bff', glow: 1 } }), paint: spots(14, 0.6) }) },
  gravon: { size: 1.0, make: () => ({ ...quad({ L: 0.72, H: 0.19, R: 0.26, nl: 0.13, na: 0.35, hr: 0.15, sl: 0.14, sr: 0.072, ear: 'redonda', el: 0.085, tail: 'gruesa', tl: 0.5, tr: 0.07, lr: 0.075, paw: 0.075, fur: 0.012, colors: ['#8a6f58', '#b99a7c', '#54443a', '#8a6f58'], eye: { r: 0.24, c: '#d89a3a' } }), paint: belly(0, 0.3), leather: true }),
    deco: c => plates(c, 7, 0.15, stoneMaterial(0x94887a, 1.6)) },
  nutrisco: { size: 0.85, make: () => ({ ...quad({ L: 0.82, H: 0.17, R: 0.165, nl: 0.2, na: 0.9, hr: 0.155, sl: 0.075, sr: 0.08, ear: 'redonda', el: 0.065, tail: 'gruesa', tl: 0.7, tr: 0.065, lr: 0.05, paw: 0.058, fur: 0.026, colors: ['#4f5d70', '#dbe5ea', '#2a3442', '#8fb8cf'], eye: { r: 0.27, c: '#28435a' } }), paint: belly(0.25, 0.75) }),
    deco: c => { const { by, R } = c.def.at; crystals(c, 'body', [[[0, by + R * 0.92, 0.16], [0, 1, -0.7], 0.13, 0.03], [[0, by + R * 0.95, 0.02], [0, 1, -0.7], 0.17, 0.034], [[0, by + R * 0.92, -0.14], [0, 1, -0.7], 0.13, 0.03]]); } },
  lobrumo: { size: 1.35, make: () => ({ ...quad({ L: 0.9, H: 0.47, R: 0.215, rump: 0.78, nl: 0.25, na: 0.6, hr: 0.16, sl: 0.17, sr: 0.066, ear: 'punta', el: 0.17, tail: 'peluda', tl: 0.65, tr: 0.085, lr: 0.058, paw: 0.066, fur: 0.075, mane: 0.13, brow: 0.27, colors: ['#3b3640', '#8c8186', '#151218', '#2a2432'], eye: { r: 0.2, c: '#ff5a4a', glow: 0.8 } }), paint: belly(0.5, 0.6) }) },
  cervastro: { size: 2.6, make: () => ({ ...quad({ L: 0.85, H: 0.66, R: 0.24, rump: 0.85, nl: 0.42, na: 1.1, hr: 0.135, sl: 0.19, sr: 0.06, ear: 'larga', el: 0.17, tail: 'corta', tl: 0.3, tr: 0.055, lr: 0.052, paw: 0.052, fur: 0.055, mane: 0.15, maneGlow: 0.12, hoof: true, colors: ['#cfc3b0', '#f3ece0', '#5d4c42', '#e9e2ea'], eye: { r: 0.22, c: '#8fe8ff', glow: 1.4 } }), paint: belly(0, 0.4) }),
    deco: c => {
      const { D, hr } = c.def.at, y = D[1] + hr * 0.75, z = D[2] - 0.02, m = GLOW(0x5fd0ff, 2.2);
      const main = [[hr * 0.45, y, z], [0.24, y + 0.2, z - 0.12], [0.42, y + 0.46, z - 0.12], [0.36, y + 0.78, z + 0.04]];
      both(main, p => c.attach('head', new THREE.Mesh(tube(p, 0.032, 0.006, 30, 8), m)));
      [[[0.2, y + 0.15, z - 0.09], [0.26, y + 0.25, z + 0.09], [0.24, y + 0.38, z + 0.2]], [[0.37, y + 0.36, z - 0.13], [0.52, y + 0.46, z - 0.22], [0.6, y + 0.64, z - 0.24]], [[0.42, y + 0.48, z - 0.11], [0.55, y + 0.62, z + 0.03], [0.58, y + 0.8, z + 0.1]], [[0.32, y + 0.28, z - 0.13], [0.36, y + 0.34, z - 0.28], [0.34, y + 0.5, z - 0.38]]]
        .forEach(t => both(t, p => c.attach('head', new THREE.Mesh(tube(p, 0.019, 0.003, 16, 7), m))));
    } },
  viajero: { size: 1, make: () => human({ colors: ['#3e4a4a', '#7a2f22', '#3a332c', '#a8714e', '#4a3022'] }) },
  guardian0: { size: 1, make: () => human({ colors: ['#4d5b34', '#33431f', '#40382c', '#8d5a3c', '#5c4426'] }) },
  guardian1: { size: 1.04, make: () => human({ colors: ['#51486e', '#2c2745', '#2d2a35', '#c08c68', '#8a7a4a'] }) },
  guardian2: { size: 1.08, make: () => human({ colors: ['#4a4a50', '#1c1b20', '#26242a', '#9c6b4c', '#7c2f2a'] }) },
};
function leaves(c, n, s) {
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(0.42, 0.45, 0, 1); shape.quadraticCurveTo(-0.42, 0.45, 0, 0);
  const g = new THREE.ShapeGeometry(shape, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 - p.getY(i) ** 2 * 0.3);
  g.computeVertexNormals();
  const mats = ['#5c7a22', '#7d8f2c', '#3f5c1c'].map(k => new THREE.MeshStandardMaterial({ color: k, side: THREE.DoubleSide, roughness: 0.6 })), a = c.def.at;
  for (let i = 0; i < n; i++) {
    const t = i / n, z = a.L * (0.36 - t * 0.66), q = c.geo.userData.surface([0, a.by, z], [Math.sin(i * 2.4) * 0.8, 1, 0]), m = new THREE.Mesh(g, mats[i % 3]);
    m.scale.setScalar(s * (0.75 + 0.5 * noise(i * 3.3, 2))); c.attach('body', m, q.p.toArray(), [q.n.x * 0.8 + Math.sin(i * 7) * 0.4, 0.75, -0.6 + Math.cos(i * 5) * 0.4]);
  }
}

// ---------- materiales ----------
const FUR_V = `attribute vec2 aEx;uniform float uTime,uLen;varying vec3 vP;varying vec2 vEx;varying float vS;`;
function furMaterial(u, shell, def) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: def.cloth ? 0.95 : 0.82 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uTime, uNoise: { value: noiseTex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (shell ? 'attribute float aS;uniform float uN;' : '') + FUR_V)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vP=position;vEx=aEx;vS=${shell ? '(uN-aS)/uN' : '0.'}; // la capa de afuera va primero: tapa a las demás y ahorra pintarlas
      vec3 comb=vec3(0.,-.55,-.75);comb-=normal*dot(comb,normal);
      transformed+=(normal*vS+comb*vS*vS*.75)*aEx.x*uLen+aEx.x*vS*vS*vec3(sin(uTime*2.1+position.z*7.),0.,cos(uTime*1.7+position.y*7.))*(.12+aEx.y*.4);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP;varying vec2 vEx;varying float vS;uniform vec3 uGlow,uFlash;uniform float uTime,uDen,uDis,uFlashA;uniform sampler2D uNoise;
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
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
      vec4 w=texture2D(uNoise,vP.xy*vec2(9.,4.)+vP.z*5.);diffuseColor.rgb*=.62+.7*w.a;` : def.leather ? `
      vec4 w=texture2D(uNoise,vP.xz*2.+vP.y*1.6);diffuseColor.rgb*=.5+.95*w.b;` : `diffuseColor.rgb*=.42;`}`)
      .replace('#include <emissivemap_fragment>', `
      float fl=.7+.5*texture2D(uNoise,vP.zy*.8+vec2(uTime*.12,-uTime*.45)).g;
      totalEmissiveRadiance+=uGlow*vEx.y*${shell ? 'vS*vS*3.4' : '.35'}*fl*fl;
      float rim=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,.62,.36)*rim*${shell ? '(.25+.75*vS)' : '.5'}*.8;
      totalEmissiveRadiance=mix(totalEmissiveRadiance,uFlash,uFlashA);
      if(uDis>0.)totalEmissiveRadiance+=uGlow*3.*smoothstep(.09,0.,dn-uDis*.95);`);
  };
  m.customProgramCacheKey = () => 'fur' + shell + (def.cloth ? 'c' : def.leather ? 'l' : 'f');
  return m;
}
const eyeTex = {};
function eyeTexture(c, slit) {
  const key = c + slit; if (eyeTex[key]) return eyeTex[key];
  const k = document.createElement('canvas'); k.width = 512; k.height = 256; const x = k.getContext('2d');
  x.fillStyle = '#1a100c'; x.fillRect(0, 0, 512, 256);
  const g = x.createRadialGradient(128, 128, 12, 128, 128, 72); g.addColorStop(0, '#fff6d8'); g.addColorStop(0.25, c); g.addColorStop(0.78, c); g.addColorStop(1, '#120a08');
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
let human0 = null;
function* preparing(id) {
  const def = BODIES[id].make(), human = def.kind === 'human';
  if (human && human0) return { def, geo: recolor(human0.geo, def), lo: recolor(human0.lo, def) };
  const o = { def, geo: yield* sculpt(def), lo: yield* sculpt(def, LOW) };
  if (human) human0 = o; else if (def.fur > 0.015) o.fur = furGeometry(o.lo);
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
    const t = m.material, key = [t.type, t.side, t.flatShading, t.transparent, t.opacity, t.roughness, t.metalness, t.clearcoat, t.color.getHex(), t.emissive.getHex(), t.emissiveIntensity, t.customProgramCacheKey()].join();
    const src = m.geometry, g = new THREE.BufferGeometry(), n = src.attributes.position.count, bone = names.indexOf(m.parent.name);
    g.setAttribute('position', src.attributes.position.clone()); g.setAttribute('normal', src.attributes.normal.clone());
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
    const natural = def.kind === 'human' ? 1 : def.at.D[1] + def.at.hr;
    this.scale = this.size * (def.kind === 'human' ? 1 : 0.72 / natural); this.inner.scale.setScalar(this.scale);
    this.height = natural * this.scale; this.length = (def.at?.L || 0.4) * this.scale;
    this.u = { uGlow: { value: new THREE.Color(glow) }, uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashA: { value: 0 }, uDis: { value: 0 }, uLen: { value: 1 }, uDen: { value: 92 }, uN: { value: 1 } };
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
    for (const s of [1, -1]) {
      const h = this.geo.userData.surface(e.o, [e.d[0] * s, e.d[1], e.d[2]]);
      const m = new THREE.MeshPhysicalMaterial({ map: eyeTexture(e.c, e.slit), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
      if (e.glow) { m.emissive.set(e.c); m.emissiveMap = m.map; m.emissiveIntensity = e.glow * 1.6; }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(e.r, 24, 18), m), c = h.p.clone().addScaledVector(h.n, -e.r * 0.42);
      this.attach('head', ball, c.toArray()); ball.rotation.y = s * 0.3; this.lids.push(ball);
      if (d.kind !== 'human') {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(e.r * 0.93, e.r * 0.17, 8, 24), new THREE.MeshStandardMaterial({ color: 0x120c0b, roughness: 0.45 }));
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
    const blink = (t % 4.3) > 4.18 ? 0.12 : 1; for (const e of this.lids) e.scale.y = blink;
    this.u.uFlashA.value = Math.max(0, this.u.uFlashA.value - dt * 3.2);
  }
  dissolve(v) { this.u.uDis.value = v; for (const e of this.extras) e.visible = v < 0.35; }
  dispose() {
    this.group.removeFromParent(); this.skin.material.dispose(); this.fur?.material.dispose();
    this.skeleton.dispose();
  }
}
