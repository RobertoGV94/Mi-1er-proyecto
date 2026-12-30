// Fauna de Crestabruma: reptiles, peces, rayas, insectos, arácnidos, crustáceos, anfibios, medusa y caracol.
// Cada constructor devuelve piezas para esculpir, huesos y adornos; cada pose dice cómo se mueve ese tipo de cuerpo.
import * as THREE from 'three';
import { noise, fbm, rockGeo } from './world.js';
import { tube, both, ICE, GLOW, leafSpray } from './creatures.js';

const V3 = (a, b, c) => new THREE.Vector3(a, b, c), { sin, cos, abs, max, min, PI, hypot } = Math;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mir = p => [-p[0], p[1], p[2]];
const st = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const physical = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25, ...o });
const SIDES = [['L', 1], ['R', -1]];

// ---------- piezas comunes ----------
// cadena de huesos y piezas a lo largo de varios puntos (colas, cuellos, serpientes)
function chain(P, bones, name, parent, pts, rad, o = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    bones[name + (i + 1)] = { p: pts[i], parent: i ? name + i : parent };
    P.push({ b: name + (i + 1), p: pts[i], q: pts[i + 1], r: rad[i], s: rad[i + 1], ...o });
  }
}
// pata articulada de artrópodo: tres huesos y tres segmentos rígidos por lado
function legBones(bones, legs, name, pts, r, parent = 'body', hue = 0) {
  for (const [s, k] of SIDES) {
    const q = pts.map(p => [p[0] * k, p[1], p[2]]), n = name + s;
    ['a', 'b', 'c'].forEach((x, i) => { bones[n + x] = { p: q[i], parent: i ? n + 'ab'[i - 1] : parent }; });
    legs.push({ n, q, r, hue });
  }
}
function drawLegs(c, mats, spiny = 0) {
  for (const { n, q, r, hue } of c.def.legs) ['a', 'b', 'c'].forEach((x, i) => {
    const a = q[i], b = q[i + 1], d = V3(...b).sub(V3(...a)), L = d.length(), k = r * [1.25, 0.95, 0.6][i], e = r * [0.8, 0.55, 0.16][i];
    // cada segmento se ensancha cerca de la articulación, como en un artrópodo real
    const prof = [[0.001, -k * 0.55], [k * 0.8, -k * 0.25], [k, L * 0.1], [k * 0.86, L * 0.4], [e * 1.05, L * 0.82], [e * 1.35, L * 0.96], [0.001, L * 1.01]].map(p => new THREE.Vector2(...p));
    c.attach(n + x, new THREE.Mesh(new THREE.LatheGeometry(prof, 10), mats[i === 0 ? hue : min(mats.length - 1, hue + (i === 2 ? 1 : 0))]), a, d.toArray());
    if (spiny && i > 0) for (let j = 1; j < 5; j++) c.attach(n + x, new THREE.Mesh(new THREE.ConeGeometry(r * 0.13, r * spiny, 5), mats[mats.length - 1]), V3(...a).addScaledVector(d, j / 5.2).toArray(), [q[0][0] > 0 ? 0.6 : -0.6, j % 2 ? 0.7 : -0.5, -0.5]);
  });
}
// membrana entre una base y una punta: aletas, velas y crestas, con radios marcados
function fin(root, tip, { rays = 12, c0 = '#335', c1 = '#8cf', jag = 0.14, n = 60, m = 10, wave = 0.006, edge = 0 } = {}) {
  const A = new THREE.CatmullRomCurve3(root.map(p => V3(...p))), B = new THREE.CatmullRomCurve3(tip.map(p => V3(...p)));
  const pos = [], col = [], ix = [], a = V3(), b = V3(), k0 = new THREE.Color(c0), k1 = new THREE.Color(c1), k = new THREE.Color();
  const side = V3(...root.at(-1)).sub(V3(...root[0])).cross(V3(...tip[0]).sub(V3(...root[0]))).normalize();
  for (let i = 0; i <= n; i++) {
    const u = i / n, ray = abs(sin(u * rays * PI)), len = 1 - jag * ray; A.getPoint(u, a); B.getPoint(u, b);
    for (let j = 0; j <= m; j++) {
      const v = j / m * len, p = a.clone().lerp(b, v).addScaledVector(side, (ray - 0.5) * wave * (0.3 + v)); pos.push(p.x, p.y, p.z);
      k.copy(k0).lerp(k1, st(0.05, 0.95, v)).multiplyScalar(0.62 + 0.5 * ray); if (edge && v > 0.8) k.lerp(k0, edge * (v - 0.8) * 5); col.push(k.r, k.g, k.b);
      if (i < n && j < m) { const q = i * (m + 1) + j; ix.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const MEMBRANE = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, transparent: true, opacity: 0.9, ...o });
// ala en abanico: radio por ángulo, y color por posición
function wing(a0, a1, radius, paint, { na = 84, nr = 46, camber = 0.08 } = {}) {
  const pos = [], col = [], ix = [], k = new THREE.Color();
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nr; j++) {
    const u = i / na, v = j / nr, a = a0 + (a1 - a0) * u, r = radius(u) * v, vein = abs(sin(u * 26));
    pos.push(cos(a) * r, sin(v * PI * 0.7) * camber * (0.4 + 0.6 * sin(u * PI)) + (vein < 0.16 ? 0.004 : 0), sin(a) * r); paint(k, u, v, vein); col.push(k.r, k.g, k.b);
    if (i < na && j < nr) { const q = i * (nr + 1) + j; ix.push(q, q + 1, q + nr + 1, q + 1, q + nr + 2, q + nr + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const mirrorGeo = g => { const h = g.clone(), p = h.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); const x = [...h.index.array]; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; h.setIndex(x); h.computeVertexNormals(); return h; };
const pair = (c, bone, g, mat) => { c.attach(bone + 'L', new THREE.Mesh(g, mat), c.def.bones[bone + 'L'].p); c.attach(bone + 'R', new THREE.Mesh(mirrorGeo(g), mat), c.def.bones[bone + 'R'].p); };
const cone = (c, bone, p, d, r, h, mat, seg = 7) => c.attach(bone, new THREE.Mesh(new THREE.ConeGeometry(r, h, seg).translate(0, h * 0.4, 0), mat), p, d);

// ---------- reptiles y anfibios ----------
function lagarto(o) {
  const { L = 0.62, H = 0.17, R = 0.13, hr = 0.115, hl = 0.24, neck = 0.13, up = 0.07, tl = 0.85, tr = 0.72, ll = 0.15, lr = 0.045, toe = 0.075, colors, eye = {}, snout = 0.5, res = 132 } = o;
  const C = [0, H + 0.015, L * 0.36], B = [0, H, -L * 0.36], N = [0, H + up, L * 0.36 + neck + R * 0.4], S = [0, N[1] - 0.012, N[2] + hl], P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, H, 0], parent: 'root' }, chest: { p: [0, H, L * 0.1], parent: 'body' }, neck: { p: [0, H + 0.02, L * 0.36 + R * 0.3], parent: 'chest' }, head: { p: N, parent: 'neck' }, jaw: { p: add(N, [0, -hr * 0.2, 0.02]), parent: 'head' } };
  P.push({ b: 'chest', p: C, q: [0, H + 0.01, 0.02], r: R * 0.95, s: R, e: [1.08, 0.84, 1] }, { b: 'body', p: [0, H, 0], q: B, r: R * 1.02, s: R * 0.84, e: [1.1, 0.82, 1] }, { b: 'body', c: 1, p: [0, H - R * 0.35, L * 0.25], q: [0, H - R * 0.35, -L * 0.25], r: R * 0.8, s: R * 0.7, e: [1.1, 0.6, 1] },
    { b: 'neck', p: add(C, [0, 0.01, R * 0.3]), q: N, r: R * 0.8, s: hr * 0.84, e: [1, 0.85, 1] },
    { b: 'head', p: add(N, [0, hr * 0.12, hr * 0.25]), q: add(S, [0, hr * 0.02, -hr * snout]), r: hr, s: hr * snout, e: [1, 0.66, 1], k: 0.03 }, { b: 'head', m: 1, p: [hr * 0.52, N[1] + hr * 0.42, N[2] + hl * 0.3], q: [hr * 0.4, N[1] + hr * 0.36, N[2] + hl * 0.55], r: hr * 0.3, s: hr * 0.2, k: 0.03 },
    { b: 'jaw', c: 1, p: add(N, [0, -hr * 0.42, hr * 0.15]), q: add(S, [0, -hr * 0.36, -hr * snout * 1.1]), r: hr * 0.84, s: hr * snout * 0.88, e: [1, 0.42, 1], k: 0.008 });
  const tp = [], trd = []; for (let i = 0; i <= 6; i++) { const t = i / 6; tp.push([sin(t * 3.4) * tl * 0.16 * t, H * (1 - t * 0.78) + 0.012, B[2] - R * 0.4 - tl * t]); trd.push(max(0.009, R * tr * Math.pow(1 - t, 0.85))); }
  chain(P, bones, 'tail', 'body', tp, trd, { e: [0.9, 1, 1] });
  const claws = [];
  for (const [n, z, kz, fz] of [['arm', L * 0.34, -0.05, 0.06], ['leg', -L * 0.34, 0.08, -0.03]]) {
    const big = n === 'leg' ? 1.2 : 1, a = [R * 0.72, H, z], e = [R + ll * 0.72 * big, H + 0.028, z + kz], f = [R + ll * 0.92 * big, 0.034, z + fz], m2 = n === 'arm' ? 'fore' : 'shin';
    P.push({ b: n + 'L', m: 1, p: a, q: e, r: lr * 1.35 * big, s: lr * big }, { b: m2 + 'L', m: 1, p: e, q: f, r: lr * big, s: lr * 0.72, c: 2 }, { b: m2 + 'L', m: 1, c: 2, p: f, q: add(f, [0.01, -0.006, 0.035]), r: lr * 0.8, s: lr * 0.75, e: [1.15, 0.6, 1], k: 0.025 });
    for (let i = 0; i < 4; i++) { const an = -0.5 + i * 0.42, t = add(f, [sin(an) * toe * 1.15 + 0.012, -0.02, cos(an) * toe + 0.03]); P.push({ b: m2 + 'L', m: 1, c: 2, p: add(f, [sin(an) * 0.018 + 0.01, -0.01, 0.03]), q: t, r: lr * 0.34, s: lr * 0.24, k: 0.014 }); claws.push([m2, t, [sin(an), -0.25, cos(an)]]); }
    for (const [s, k] of SIDES) { bones[n + s] = { p: [a[0] * k, a[1], a[2]], parent: n === 'arm' ? 'chest' : 'body' }; bones[m2 + s] = { p: [e[0] * k, e[1], e[2]], parent: n + s }; }
  }
  return { kind: 'lagarto', pieces: P, bones, k: R * 0.34, fur: 0, colors, legH: 0.3, res, tau: 0.012, clawAt: claws, surf: 'escama', scl: 34, at: { D: N, S, C, B, hr, by: H, R, L: L + hl, top: H + up + hr, tp }, natural: 0.72,
    eyes: { o: add(N, [0, hr * 0.28, hl * 0.42]), d: [0.86, 0.36, 0.3], r: hr * (eye.r || 0.2), c: eye.c || '#e8a030', slit: eye.slit, glow: eye.glow, yaw: 1.15 } };
}
const clawMesh = (c, r, h, mat = physical(0x1a1512)) => { for (const [b, p, d] of c.def.clawAt) { cone(c, b + 'L', p, d, r, h, mat); cone(c, b + 'R', mir(p), mir(d), r, h, mat); } };
const teeth = (c, n, r, h) => { const { D, S, hr } = c.def.at, m = physical(0xe9dfc8, { roughness: 0.25 }); for (let i = 0; i < n; i++) for (const s of [1, -1]) { const t = i / (n - 1), z = S[2] - hr * 0.5 - t * (S[2] - D[2]) * 0.55, x = hr * (0.42 + 0.42 * t); cone(c, 'head', [x * s, D[1] - hr * 0.13, z], [0, -1, 0.1], r, h * (0.7 + 0.5 * noise(i * 5, 2)), m, 5); } };

function tortuga(o) {
  const { colors, eye = {} } = o, H = 0.2, P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, H, 0], parent: 'root' }, chest: { p: [0, H, 0.05], parent: 'body' }, neck: { p: [0, H, 0.3], parent: 'body' }, head: { p: [0, H + 0.09, 0.44], parent: 'neck' }, jaw: { p: [0, H + 0.05, 0.46], parent: 'head' }, tail1: { p: [0, H - 0.04, -0.36], parent: 'body' } };
  const D = bones.head.p, S = [0, D[1] - 0.01, 0.6];
  P.push({ b: 'body', c: 3, p: [0, H + 0.05, 0.04], q: [0, H + 0.05, -0.06], r: 0.35, s: 0.35, e: [0.92, 0.72, 1], k: 0.01 }, { b: 'body', c: 4, p: [0, H - 0.02, 0.05], q: [0, H - 0.02, -0.07], r: 0.39, s: 0.39, e: [0.93, 0.13, 1], k: 0.02 }, { b: 'body', c: 1, p: [0, H - 0.07, 0.05], q: [0, H - 0.07, -0.06], r: 0.31, s: 0.31, e: [0.9, 0.25, 1], k: 0.02 },
    { b: 'neck', p: [0, H - 0.01, 0.24], q: D, r: 0.095, s: 0.075 }, { b: 'head', p: add(D, [0, 0.015, 0.02]), q: add(S, [0, 0, -0.03]), r: 0.085, s: 0.052, e: [1, 0.85, 1], k: 0.03 }, { b: 'jaw', c: 1, p: add(D, [0, -0.04, 0.02]), q: add(S, [0, -0.035, -0.04]), r: 0.066, s: 0.04, e: [1, 0.55, 1], k: 0.008 }, { b: 'head', m: 1, p: [0.045, D[1] + 0.055, D[2] + 0.07], q: [0.04, D[1] + 0.05, D[2] + 0.1], r: 0.025, s: 0.018, k: 0.02 },
    { b: 'tail1', p: [0, H - 0.05, -0.36], q: [0, 0.07, -0.52], r: 0.045, s: 0.012 });
  // reborde del caparazón; los escudos de arriba los dibuja la piel
  for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const a = 0.45 + i * 0.45; P.push({ b: 'body', c: 4, p: [sin(a) * 0.34 * s, H + 0.005, cos(a) * 0.39 - 0.01], q: [sin(a) * 0.38 * s, H - 0.01, cos(a) * 0.43 - 0.01], r: 0.055, s: 0.035, k: 0.012 }); } }
  const claws = [];
  for (const [n, z] of [['arm', 0.25], ['leg', -0.25]]) { const a = [0.22, H - 0.03, z], f = [0.32, 0.045, z + 0.04], m2 = n === 'arm' ? 'fore' : 'shin', e = [0.3, H * 0.62, z + 0.01]; P.push({ b: n + 'L', m: 1, p: a, q: e, r: 0.08, s: 0.075 }, { b: m2 + 'L', m: 1, c: 2, p: e, q: f, r: 0.072, s: 0.062 }); for (const k of [-0.03, 0, 0.03]) claws.push([m2, [0.32 + k, 0.02, z + 0.1], [0, -0.1, 1]]); for (const [s, k] of SIDES) { bones[n + s] = { p: [a[0] * k, a[1], a[2]], parent: 'body' }; bones[m2 + s] = { p: [e[0] * k, e[1], e[2]], parent: n + s }; } }
  return { kind: 'lagarto', slow: 0.5, pieces: P, bones, k: 0.05, fur: 0, colors, legH: 0.3, res: 96, tau: 0.01, clawAt: claws, surf: 'escama', scl: 24, shell: 1, natural: 0.72, at: { D, S, hr: 0.1, by: H, R: 0.34, L: 0.85, top: 0.6 }, eyes: { o: add(D, [0, 0.02, 0.075]), d: [0.9, 0.28, 0.32], r: 0.021, c: eye.c, yaw: 1.2 } };
}

function serpiente(o) {
  const { colors } = o, P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, 0.07, -0.05], parent: 'root' } }, r = t => 0.075 * Math.pow(sin(min(1, t * 1.25 + 0.32) * PI * 0.5), 0.8);
  // un lazo en el suelo, la cola atrás y el cuello erguido en S
  const neck = [[0, 0.07, -0.05], [0.13, 0.075, 0.1], [0.1, 0.12, 0.27], [-0.03, 0.25, 0.32], [-0.05, 0.4, 0.22], [0, 0.53, 0.2], [0, 0.6, 0.28]], tail = [[0, 0.07, -0.05], [-0.2, 0.068, -0.06], [-0.37, 0.066, -0.2], [-0.34, 0.063, -0.42], [-0.1, 0.058, -0.46], [0.14, 0.052, -0.36], [0.35, 0.043, -0.42], [0.4, 0.032, -0.62], [0.24, 0.02, -0.76], [0.04, 0.01, -0.74]];
  chain(P, bones, 'n', 'body', neck, [0.078, 0.08, 0.078, 0.072, 0.064, 0.055, 0.05]); chain(P, bones, 'tail', 'body', tail, [0.078, 0.078, 0.076, 0.072, 0.066, 0.056, 0.044, 0.031, 0.018, 0.007]);
  const D = [0, 0.615, 0.31], S = [0, 0.585, 0.5]; bones.head = { p: D, parent: 'n6' }; bones.jaw = { p: [0, 0.59, 0.32], parent: 'head' };
  P.push({ b: 'head', p: add(D, [0, 0.005, 0.02]), q: add(S, [0, 0.005, -0.03]), r: 0.078, s: 0.036, e: [1, 0.55, 1], k: 0.03 }, { b: 'head', m: 1, p: [0.045, D[1] - 0.005, D[2] + 0.01], q: [0.04, D[1], D[2] + 0.04], r: 0.042, s: 0.03, e: [1, 0.7, 1], k: 0.03 }, { b: 'jaw', c: 1, p: [0, 0.585, 0.33], q: [0, 0.563, 0.455], r: 0.06, s: 0.028, e: [1, 0.36, 1], k: 0.006 });
  return { kind: 'serpiente', pieces: P, bones, k: 0.035, fur: 0, colors, legH: 0.3, res: 128, tau: 0.02, surf: 'escama', scl: 42, natural: 0.72, at: { D, S, hr: 0.08, by: 0.3, R: 0.08, L: 0.62, top: 0.68 }, eyes: { o: add(D, [0, 0.012, 0.075]), d: [0.86, 0.42, 0.28], r: 0.019, c: '#f2d22e', slit: 1, yaw: 1.1 } };
}

function rana(o) {
  const { colors } = o, P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, 0.2, -0.05], parent: 'root' }, head: { p: [0, 0.3, 0.12], parent: 'body' }, sac: { p: [0, 0.2, 0.22], parent: 'head' } };
  P.push({ b: 'body', p: [0, 0.29, 0.06], q: [0, 0.16, -0.24], r: 0.165, s: 0.11, e: [1.08, 0.82, 1] }, { b: 'body', c: 1, p: [0, 0.2, 0.08], q: [0, 0.13, -0.18], r: 0.15, s: 0.1, e: [1.05, 0.75, 1] }, { b: 'head', p: [0, 0.335, 0.13], q: [0, 0.315, 0.26], r: 0.15, s: 0.085, e: [1.12, 0.6, 1], k: 0.04 }, { b: 'head', c: 1, p: [0, 0.265, 0.14], q: [0, 0.27, 0.255], r: 0.14, s: 0.078, e: [1.12, 0.42, 1], k: 0.006 }, { b: 'sac', c: 1, p: [0, 0.215, 0.18], q: [0, 0.215, 0.2], r: 0.085, s: 0.08, k: 0.03 },
    { b: 'head', m: 1, p: [0.105, 0.405, 0.155], q: [0.105, 0.405, 0.165], r: 0.058, s: 0.056, k: 0.03 });
  const claws = [], limb = (n, m2, a, e, f, r, toes, len) => {
    P.push({ b: n + 'L', m: 1, p: a, q: e, r: r * 1.5, s: r, c: 0 }, { b: m2 + 'L', m: 1, p: e, q: f, r, s: r * 0.62, c: 0 }); for (const [s, k] of SIDES) { bones[n + s] = { p: [a[0] * k, a[1], a[2]], parent: 'body' }; bones[m2 + s] = { p: [e[0] * k, e[1], e[2]], parent: n + s }; }
    for (const an of toes) { const t = add(f, [sin(an) * len, 0.013 - f[1], cos(an) * len]); P.push({ b: m2 + 'L', m: 1, c: 2, p: f, q: t, r: 0.015, s: 0.012, k: 0.012 }, { b: m2 + 'L', m: 1, c: 2, p: t, q: t, r: 0.021, s: 0.021, e: [1, 0.7, 1], k: 0.01 }); }
  };
  limb('arm', 'fore', [0.13, 0.2, 0.1], [0.215, 0.13, 0.12], [0.2, 0.025, 0.18], 0.032, [-0.5, 0.1, 0.7, 1.3], 0.085);
  limb('leg', 'shin', [0.1, 0.15, -0.2], [0.28, 0.2, 0.0], [0.23, 0.03, -0.24], 0.052, [], 0); P.push({ b: 'shinL', m: 1, p: [0.23, 0.035, -0.24], q: [0.29, 0.022, -0.03], r: 0.03, s: 0.022 }); for (const an of [-0.35, 0.05, 0.45, 0.9]) { const f = [0.29, 0.022, -0.03], t = add(f, [sin(an) * 0.12, -0.008, cos(an) * 0.12]); P.push({ b: 'shinL', m: 1, c: 2, p: f, q: t, r: 0.015, s: 0.012, k: 0.012 }, { b: 'shinL', m: 1, c: 2, p: t, q: t, r: 0.021, s: 0.021, e: [1, 0.7, 1], k: 0.01 }); }
  return { kind: 'rana', pieces: P, bones, k: 0.05, fur: 0, colors, legH: 0.2, res: 94, tau: 0.012, clawAt: claws, surf: 'humeda', scl: 30, natural: 0.72, at: { D: [0, 0.33, 0.13], S: [0, 0.3, 0.33], hr: 0.14, by: 0.2, R: 0.16, L: 0.6, top: 0.47 }, eyes: { o: [0.0, 0.41, 0.15], d: [0.97, 0.08, 0.22], r: 0.05, c: '#f4a81e', yaw: 0.95, wide: 1 } };
}

// ---------- peces, rayas y medusa: nadan en la bruma ----------
function pez(o) {
  const { colors, len = 1, deep = 1, y = 0.5, eye = {}, jaw = 1, natural = 0.72, scl = 21 } = o, z = v => v * len, P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, z(0.05)], parent: 'root' }, head: { p: [0, y, z(0.2)], parent: 'body' }, jaw: { p: [0, y - 0.03, z(0.3)], parent: 'head' } };
  const e = [0.54, 1.06, 1], R = v => v * deep;
  P.push({ b: 'head', p: [0, y - 0.004, z(0.425)], q: [0, y + 0.02, z(0.25)], r: R(0.066), s: R(0.142), e: [0.66, 0.92, 1], k: 0.04 }, { b: 'jaw', p: [0, y - 0.05 * deep, z(0.432) + 0.008 * jaw], q: [0, y - 0.07 * deep, z(0.25)], r: R(0.036), s: R(0.09), e: [0.85, 0.8, 1], k: 0.006 },
    { b: 'head', c: 2, m: 1, p: [0.035 * deep, y, z(0.24)], q: [0.035 * deep, y - 0.01, z(0.17)], r: R(0.115), s: R(0.125), e: [0.5, 1, 0.6], k: 0.012 },
    { b: 'body', p: [0, y + 0.015, z(0.22)], q: [0, y, z(0.0)], r: R(0.145), s: R(0.165), e, k: 0.05 }, { b: 'body', c: 1, p: [0, y - 0.07 * deep, z(0.2)], q: [0, y - 0.07 * deep, z(-0.08)], r: R(0.1), s: R(0.1), e: [0.62, 1, 1] });
  chain(P, bones, 'tail', 'body', [[0, y, z(0.0)], [0, y, z(-0.2)], [0, y + 0.005, z(-0.36)], [0, y + 0.01, z(-0.52)]], [R(0.165), R(0.125), R(0.075), R(0.038)], { e }); bones.tail4 = { p: [0, y + 0.01, z(-0.51)], parent: 'tail3' };
  for (const [s, k] of SIDES) { bones['fin' + s] = { p: [0.06 * deep * k, y - 0.07 * deep, z(0.15)], parent: 'body' }; bones['pel' + s] = { p: [0.03 * k, y - 0.13 * deep, z(-0.06)], parent: 'body' }; }
  return { kind: 'pez', pieces: P, bones, k: 0.05, fur: 0, colors, legH: 0.3, res: 124, tau: 0.02, surf: 'pez', scl, natural, at: { D: [0, y, z(0.27)], S: [0, y, z(0.48)], hr: 0.13 * deep, by: y, R: 0.16 * deep, L: 0.95 * len, top: y + 0.2 * deep, y, deep, z }, eyes: { o: [0, y + 0.032 * deep, z(0.325)], d: [1, 0.05, 0.12], r: (eye.r || 0.034) * deep, c: eye.c || '#e9d9a0', glow: eye.glow, yaw: 1.45 } };
}
function fishFins(c, p, mat) {
  const { y, deep: d, z } = c.def.at, k = p.big || 1, opt = q => ({ c0: p.c0, c1: p.c1, ...q }), M = (b, g) => c.attach(b, new THREE.Mesh(g, mat));
  M('body', fin([[0, y + 0.13 * d, z(0.17)], [0, y + 0.16 * d, z(0.02)], [0, y + 0.13 * d, z(-0.13)]], [[0, y + 0.25 * d * k, z(0.08)], [0, y + 0.36 * d * k, z(-0.12)], [0, y + 0.23 * d * k, z(-0.27)]], opt({ rays: 11 })));
  M('tail3', fin([[0, y + 0.03, z(-0.49)], [0, y + 0.01, z(-0.53)], [0, y - 0.015, z(-0.49)]], [[0, y + 0.3 * d * k, z(-0.86)], [0, y + 0.02, z(-0.7)], [0, y - 0.25 * d * k, z(-0.82)]], opt({ rays: 20, n: 90 })));
  M('tail2', fin([[0, y - 0.09 * d, z(-0.2)], [0, y - 0.05 * d, z(-0.38)]], [[0, y - 0.23 * d * k, z(-0.33)], [0, y - 0.12 * d * k, z(-0.5)]], opt({ rays: 8, n: 40 })));
  const pec = fin([[0.0, 0.02, 0.025], [0, -0.025, -0.02]], [[0.2 * d * k, -0.02, -0.12], [0.1 * d * k, -0.13 * d * k, -0.2]], opt({ rays: 9, n: 44 })), pel = fin([[0, 0, 0.03], [0, 0, -0.03]], [[0.06 * k, -0.12 * d * k, -0.05], [0.03, -0.09 * d * k, -0.14]], opt({ rays: 6, n: 30 }));
  pair(c, 'fin', pec, mat); pair(c, 'pel', pel, mat);
}
// raya: un ala continua que se pliega; se construye como superficie, no se esculpe
function raya(o) {
  const { colors, span = 0.72, paint, y = 0.62, horns = 0.13, tail = 0.8 } = o, P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, 0], parent: 'root' }, head: { p: [0, y, 0.26], parent: 'body' } };
  for (const [s, k] of SIDES) { bones['w1' + s] = { p: [0.14 * k, y, 0], parent: 'body' }; bones['w2' + s] = { p: [span * 0.48 * k, y, -0.02], parent: 'w1' + s }; bones['w3' + s] = { p: [span * 0.76 * k, y, -0.08], parent: 'w2' + s }; }
  const tp = [], tr = []; for (let i = 0; i <= 5; i++) { const t = i / 5; tp.push([0, y + 0.01 + 0.03 * t, -0.3 - tail * t]); tr.push(0.026 * (1 - t) + 0.004); } chain(P, bones, 'tail', 'body', tp, tr, { c: 2 });
  const names = Object.keys(bones), ck = colors.map(c => new THREE.Color(c));
  const mesh = q => {
    const nu = Math.round(96 * q), nv = Math.round(56 * q), pos = [], col = [], ex = [], si = [], sw = [], ix = [], k = new THREE.Color();
    for (const face of [1, -1]) { const base = pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const s = i / nu * 2 - 1, a = abs(s), v = j / nv, le = 0.34 - 0.36 * Math.pow(a, 1.7) - 0.035 * Math.exp(-((a - 0.17) ** 2) / 0.004), te = -0.32 + 0.21 * Math.pow(a, 0.55) - 0.12 * a * a + 0.02 * sin(a * 9), z = le + (te - le) * v;
      const body = Math.exp(-(a * a) / 0.045), prof = Math.pow(max(0, sin(PI * Math.pow(v, 0.62))), 0.72), th = (0.085 * body + 0.026 * (1 - a) + 0.003) * prof;
      const x = s * span, Y = y + face * th * (face > 0 ? 1.15 : 0.7) - a * a * 0.02; pos.push(x, Y, z);
      const g = paint(k, s, v, z, face, ck, a) || 0; k.multiplyScalar(0.85 + 0.3 * noise(x * 30 + 40, z * 30 + 40)); col.push(k.r, k.g, k.b); ex.push(0, g);
      const ax = abs(x), sd = x > 0 ? 'L' : 'R', w1 = st(0.06, 0.3, ax) , w2 = st(span * 0.38, span * 0.64, ax), w3 = st(span * 0.68, span * 0.92, ax); si.push(names.indexOf('body'), names.indexOf('w1' + sd), names.indexOf('w2' + sd), names.indexOf('w3' + sd)); sw.push(1 - w1, w1 * (1 - w2), w1 * w2 * (1 - w3), w1 * w2 * w3);
      if (i < nu && j < nv) { const n = base + i * (nv + 1) + j; face > 0 ? ix.push(n, n + nv + 1, n + 1, n + 1, n + nv + 1, n + nv + 2) : ix.push(n, n + 1, n + nv + 1, n + 1, n + nv + 2, n + nv + 1); }
    } }
    return { pos, col, ex, si, sw, ix };
  };
  return { kind: 'raya', mesh, pieces: P, bones, k: 0.02, fur: 0, colors, legH: 0.3, res: 90, tau: 0.03, surf: 'humeda', scl: 40, natural: 0.72, horns, at: { D: [0, y, 0.24], S: [0, y, 0.36], hr: 0.1, by: y, R: 0.1, L: 0.9, top: y + 0.12, y, span, tp }, eyes: { o: [0.17, y + 0.012, 0.25], d: [0.8, 0.5, 0.4], r: 0.026, c: '#d8c8ff', glow: o.glow, yaw: 1.05, wide: 1 } };
}
function medusa(o) {
  const y = 0.72, P = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, 0], parent: 'root' }, head: { p: [0, y + 0.05, 0.05], parent: 'body' } };
  // núcleo que brilla dentro de la campana
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; P.push({ b: 'body', p: [cos(a) * 0.075, y + 0.06, sin(a) * 0.075], q: [cos(a + 0.5) * 0.1, y + 0.05, sin(a + 0.5) * 0.1], r: 0.045, s: 0.032, glow: 1, k: 0.012 }); } P.push({ b: 'body', c: 1, p: [0, y + 0.04, 0], q: [0, y - 0.12, 0], r: 0.05, s: 0.025 });
  const arms = []; for (let i = 0; i < 9; i++) { const oral = i < 4, a = oral ? i * PI / 2 + 0.3 : (i - 4) * PI * 0.4, r = oral ? 0.05 : 0.235, L = oral ? 0.5 : 0.58 + 0.08 * (i % 2), n = 'q' + i, pts = [0, 1, 2, 3].map(k => [cos(a) * r * (1 - k * 0.04), y - 0.02 - L * k / 3, sin(a) * r * (1 - k * 0.04)]); [0, 1, 2].forEach(k => { bones[n + k] = { p: pts[k], parent: k ? n + (k - 1) : 'body' }; }); arms.push({ n, pts, oral, a }); }
  return { kind: 'medusa', pieces: P, bones, k: 0.03, fur: 0, colors: o.colors, legH: 0.3, res: 60, tau: 0.02, surf: 'humeda', scl: 30, natural: 0.72, arms, at: { D: [0, y + 0.05, 0.1], S: [0, y, 0.3], hr: 0.2, by: y, R: 0.28, L: 0.7, top: y + 0.27, y } };
}
function drawMedusa(c) {
  const { y } = c.def.at, prof = []; for (let i = 0; i <= 26; i++) { const t = i / 26; prof.push(t < 0.72 ? [sin(t / 0.72 * 1.62) * 0.29, y + cos(t / 0.72 * 1.62) * 0.25] : [0.29 - (t - 0.72) * 0.35, y - 0.012 - (t - 0.72) * 0.12 + (t - 0.72) ** 2 * 1.1]); }
  const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(max(0.001, p[0]), p[1])), 72), p = g.attributes.position, col = [], a = new THREE.Color('#2f6f9c'), b = new THREE.Color('#e6d6ff'), m = new THREE.Color('#a35bd0'), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i), z = p.getZ(i), an = Math.atan2(z, x), h = (Y - y) / 0.25, s = 1 + 0.045 * cos(an * 16) * st(0.5, -0.1, h); p.setXYZ(i, x * s, Y - 0.02 * abs(cos(an * 8)) * st(0.2, -0.1, h), z * s); k.copy(b).lerp(a, st(0.95, 0.25, h)).lerp(m, st(0.16, -0.02, h) * 0.85); if (abs(sin(an * 8)) < 0.13) k.lerp(m, 0.6 * st(0.98, 0.5, h)); if (noise(an * 7 + 20, h * 9 + 4) > 0.7) k.lerp(b, 0.7); col.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.deleteAttribute('uv');
  c.attach('body', new THREE.Mesh(g, MEMBRANE({ opacity: 0.62, roughness: 0.1, clearcoat: 1, emissive: 0x3a4aa0, emissiveIntensity: 0.28, depthWrite: false })));
  const thin = MEMBRANE({ vertexColors: false, color: 0xb9a6ee, opacity: 0.75, emissive: 0x5a4ab8, emissiveIntensity: 0.4 }), frill = MEMBRANE({ opacity: 0.8, emissive: 0x6a4aa0, emissiveIntensity: 0.25 });
  for (const { n, pts, oral, a: an } of c.def.arms) for (let i = 0; i < 3; i++) {
    const A = pts[i], B = pts[i + 1]; if (!oral) { const r = 0.012 * (1 - i * 0.3); c.attach(n + i, new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.68, A[1] - B[1], 7, 1, true).translate(0, (B[1] - A[1]) / 2, 0), thin), A); continue; }
    const w = 0.06 * (1 - i * 0.24), t = [cos(an + 1.2), sin(an + 1.2)], F = [0, 1, 2, 3, 4].map(j => { const f = j / 4, r = w * (1 + 0.5 * sin(j * 2.6 + i)); return [A[0] + (B[0] - A[0]) * f + t[0] * r, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f + t[1] * r]; });
    c.attach(n + i, new THREE.Mesh(fin([A, B], F, { rays: 7, c0: '#8a5ad0', c1: '#f3e2ff', wave: 0.05, n: 36, m: 5 }), frill));
  }
}

// ---------- insectos, arácnidos y crustáceos ----------
function escarabajo(o) {
  const { colors, natural = 0.72, moss = 0 } = o, y = 0.26, P = [], legs = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, -0.05], parent: 'root' }, head: { p: [0, y - 0.02, 0.31], parent: 'body' } };
  for (const [s, k] of SIDES) bones['ely' + s] = { p: [0.02 * k, y + 0.12, 0.08], parent: 'body' };
  P.push({ b: 'body', c: 2, p: [0, y - 0.05, 0.1], q: [0, y - 0.05, -0.28], r: 0.2, s: 0.14, e: [1, 0.55, 1], k: 0.02 },
    { b: 'elyL', m: 1, p: [0.075, y + 0.02, 0.02], q: [0.07, y + 0.0, -0.22], r: 0.19, s: 0.15, e: [0.86, 0.98, 1], k: 0.007 }, // élitros con costura central
    { b: 'body', c: 1, p: [0, y + 0.0, 0.18], q: [0, y - 0.01, 0.22], r: 0.185, s: 0.15, e: [1.1, 0.85, 0.75], k: 0.008 }, { b: 'body', c: 1, m: 1, p: [0.12, y - 0.02, 0.21], q: [0.13, y - 0.03, 0.26], r: 0.07, s: 0.03, k: 0.03 },
    { b: 'head', c: 2, p: [0, y - 0.04, 0.32], q: [0, y - 0.06, 0.41], r: 0.095, s: 0.06, e: [1.05, 0.72, 1], k: 0.02 });
  legBones(bones, legs, 'p0', [[0.12, y - 0.1, 0.17], [0.28, y - 0.0, 0.29], [0.34, 0.09, 0.4], [0.38, 0.0, 0.5]], 0.034);
  legBones(bones, legs, 'p1', [[0.14, y - 0.11, 0.02], [0.35, y + 0.01, 0.03], [0.44, 0.08, 0.03], [0.53, 0.0, 0.03]], 0.034);
  legBones(bones, legs, 'p2', [[0.12, y - 0.11, -0.14], [0.32, y + 0.02, -0.26], [0.4, 0.09, -0.38], [0.46, 0.0, -0.52]], 0.038);
  P.forEach(q => { q.fur = 0; }); // el musgo solo crece donde lo dice la pintura
  return { kind: 'bicho', pieces: P, bones, legs, moss, k: 0.03, fur: moss ? 0.05 : 0, colors, legH: 0.35, res: 116, tau: 0.007, surf: 'quitina', scl: 60, natural, at: { D: [0, y, 0.32], S: [0, y - 0.05, 0.45], hr: 0.1, by: y, R: 0.2, L: 0.8, top: y + 0.22, y }, eyes: { o: [0, y - 0.03, 0.345], d: [0.9, 0.12, 0.25], r: 0.03, comp: 1, c: o.eye || '#10161a', glow: o.glow } };
}
const antennae = (c, D, len, mat, comb = 0) => both([[0.035, D[1] + 0.03, D[2] + 0.08], [0.11, D[1] + 0.09, D[2] + 0.08 + len * 0.4], [0.2, D[1] + 0.06 + len * 0.2, D[2] + 0.08 + len * 0.8]], p => { c.attach('head', new THREE.Mesh(tube(p, 0.008, 0.004, 18, 6), mat)); if (comb) for (let i = 0; i < 3; i++) c.attach('head', new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6).scale(0.5, 0.35, 1.3), mat), [p[2][0], p[2][1] + i * 0.012 - 0.01, p[2][2]]); });

function escorpion(o) {
  const { colors } = o, y = 0.16, P = [], legs = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, 0], parent: 'root' }, head: { p: [0, y + 0.01, 0.2], parent: 'body' } };
  P.push({ b: 'head', p: [0, y + 0.01, 0.24], q: [0, y + 0.02, 0.1], r: 0.095, s: 0.125, e: [1.05, 0.55, 1], k: 0.02 }); for (let i = 0; i < 5; i++) P.push({ b: 'body', c: i % 2 ? 0 : 1, p: [0, y + 0.02, 0.05 - i * 0.075], q: [0, y + 0.02, 0.02 - i * 0.075], r: 0.135 - i * 0.012, s: 0.132 - i * 0.012, e: [1.08, 0.56, 0.45], k: 0.006 });
  const T = [[0, y + 0.02, -0.33], [0, y + 0.1, -0.47], [0, y + 0.26, -0.55], [0, y + 0.43, -0.52], [0, y + 0.55, -0.39], [0, y + 0.58, -0.24]]; T.slice(0, -1).forEach((p, i) => { bones['tail' + (i + 1)] = { p, parent: i ? 'tail' + i : 'body' }; const q = T[i + 1], d = [0, (q[1] - p[1]) * 0.18, (q[2] - p[2]) * 0.18]; P.push({ b: 'tail' + (i + 1), c: i % 2, p: add(p, d), q: [q[0], q[1] - d[1], q[2] - d[2]], r: 0.058 - i * 0.002, s: 0.05 - i * 0.002, k: 0.008 }); });
  bones.tail6 = { p: T[5], parent: 'tail5' }; P.push({ b: 'tail6', c: 2, p: [0, y + 0.59, -0.19], q: [0, y + 0.565, -0.14], r: 0.06, s: 0.035, k: 0.01, glow: 0.5 });
  for (const [s, k] of SIDES) { bones['arm' + s] = { p: [0.08 * k, y, 0.26], parent: 'body' }; bones['fore' + s] = { p: [0.27 * k, y + 0.05, 0.36], parent: 'arm' + s }; bones['pinz' + s] = { p: [0.28 * k, y + 0.06, 0.6], parent: 'fore' + s }; }
  P.push({ b: 'armL', m: 1, p: [0.08, y, 0.26], q: [0.27, y + 0.05, 0.36], r: 0.034, s: 0.042 }, { b: 'foreL', m: 1, c: 1, p: [0.275, y + 0.055, 0.4], q: [0.28, y + 0.06, 0.52], r: 0.055, s: 0.085, e: [1, 0.72, 1], k: 0.01 }, { b: 'foreL', m: 1, c: 1, p: [0.32, y + 0.06, 0.56], q: [0.27, y + 0.055, 0.78], r: 0.045, s: 0.012, k: 0.02 }, { b: 'pinzL', m: 1, c: 2, p: [0.24, y + 0.06, 0.58], q: [0.235, y + 0.055, 0.76], r: 0.034, s: 0.01, k: 0.006 });
  [[0.16, 0.14, 0.22], [0.08, 0.05, 0.08], [0, -0.05, -0.1], [-0.08, -0.17, -0.3]].forEach(([z, z1, z2], i) => legBones(bones, legs, 'p' + i, [[0.1, y - 0.01, z], [0.25 + i * 0.01, y + 0.1, z1 + 0.02], [0.38 + i * 0.015, y - 0.02, (z1 + z2) / 2], [0.46 + i * 0.02, 0, z2]], 0.024));
  return { kind: 'bicho', pieces: P, bones, legs, k: 0.025, fur: 0, colors, legH: 0.3, res: 138, tau: 0.006, surf: 'quitina', scl: 46, natural: 0.72, pinzas: 1, at: { D: [0, y + 0.03, 0.22], S: [0, y, 0.35], hr: 0.08, by: y, R: 0.13, L: 0.95, top: 0.78, y }, eyes: { o: [0, y + 0.03, 0.225], d: [0.42, 0.85, 0.4], r: 0.02, comp: 1, c: '#0c0a08' } };
}
function cangrejo(o) {
  const { colors } = o, y = 0.27, P = [], legs = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, 0], parent: 'root' }, head: { p: [0, y + 0.06, 0.18], parent: 'body' } };
  P.push({ b: 'body', p: [-0.1, y + 0.03, -0.02], q: [0.1, y + 0.03, -0.02], r: 0.215, s: 0.215, e: [1, 0.55, 0.95], k: 0.03 }, { b: 'body', c: 1, p: [-0.08, y - 0.05, 0], q: [0.08, y - 0.05, 0], r: 0.19, s: 0.19, e: [1, 0.42, 0.95], k: 0.012 }); for (let i = 0; i < 5; i++) P.push({ b: 'body', m: 1, c: 2, p: [0.13 + i * 0.045, y + 0.02, 0.17 - i * i * 0.012], q: [0.15 + i * 0.05, y + 0.03, 0.225 - i * i * 0.013], r: 0.028, s: 0.008, k: 0.015 }); for (const [x, z] of [[0.08, 0.05], [0.17, -0.02], [0.07, -0.1]]) P.push({ b: 'body', m: 1, p: [x, y + 0.12, z], q: [x, y + 0.135, z], r: 0.045, s: 0.03, k: 0.04 });
  for (const [s, k] of SIDES) { bones['arm' + s] = { p: [0.2 * k, y - 0.02, 0.12], parent: 'body' }; bones['fore' + s] = { p: [0.4 * k, y + 0.0, 0.24], parent: 'arm' + s }; bones['pinz' + s] = { p: [0.31 * k, y + 0.09, 0.46], parent: 'fore' + s }; }
  P.push({ b: 'armL', m: 1, p: [0.2, y - 0.02, 0.12], q: [0.4, y, 0.24], r: 0.05, s: 0.062 }, { b: 'foreL', m: 1, p: [0.4, y + 0.0, 0.28], q: [0.33, y + 0.02, 0.42], r: 0.07, s: 0.115, e: [0.8, 1, 1], k: 0.015 }, { b: 'foreL', m: 1, c: 1, p: [0.3, y - 0.02, 0.47], q: [0.15, y + 0.0, 0.62], r: 0.06, s: 0.014, k: 0.03 }, { b: 'pinzL', m: 1, c: 2, p: [0.31, y + 0.09, 0.47], q: [0.15, y + 0.06, 0.63], r: 0.045, s: 0.012, k: 0.006 });
  [[0.06, 0.1, 0.16], [-0.03, -0.02, -0.03], [-0.11, -0.16, -0.24]].forEach(([z, z1, z2], i) => legBones(bones, legs, 'p' + i, [[0.22, y - 0.05, z], [0.42, y + 0.1, z1], [0.55, y - 0.07, (z1 + z2) / 2], [0.62, 0, z2]], 0.038));
  return { kind: 'bicho', side: 1, pieces: P, bones, legs, k: 0.03, fur: 0, colors, legH: 0.3, res: 124, tau: 0.008, surf: 'quitina', scl: 24, bumpy: 1, natural: 0.72, pinzas: 1, at: { D: [0, y + 0.08, 0.16], S: [0, y, 0.25], hr: 0.09, by: y, R: 0.2, L: 0.8, top: y + 0.27, y }, eyes: { o: [0.075, y + 0.215, 0.225], d: [0.35, 0.2, 0.9], r: 0.032, comp: 1, c: '#0a0f16', stalk: [0.065, y + 0.08, 0.17] } };
}
function mantis(o) {
  const { colors } = o, P = [], legs = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, 0.36, -0.05], parent: 'root' }, chest: { p: [0, 0.4, 0.06], parent: 'body' }, head: { p: [0, 0.79, 0.25], parent: 'chest' } };
  P.push({ b: 'body', p: [0, 0.37, -0.05], q: [0, 0.27, -0.52], r: 0.065, s: 0.035, e: [1, 1.05, 1] }, { b: 'body', c: 1, p: [0, 0.33, -0.12], q: [0, 0.255, -0.45], r: 0.075, s: 0.045, e: [1.1, 0.8, 1] }, { b: 'chest', p: [0, 0.4, 0.04], q: [0, 0.72, 0.21], r: 0.052, s: 0.034, k: 0.03 }, { b: 'chest', p: [0, 0.63, 0.17], q: [0, 0.71, 0.21], r: 0.05, s: 0.038, e: [1.35, 1, 0.8], k: 0.03 },
    { b: 'head', p: [-0.06, 0.835, 0.27], q: [0.06, 0.835, 0.27], r: 0.05, s: 0.05, e: [1, 0.8, 0.8], k: 0.02 }, { b: 'head', c: 1, p: [0, 0.82, 0.28], q: [0, 0.735, 0.325], r: 0.046, s: 0.018, k: 0.03 });
  for (const [s, k] of SIDES) { bones['arm' + s] = { p: [0.045 * k, 0.66, 0.2], parent: 'chest' }; bones['fore' + s] = { p: [0.13 * k, 0.5, 0.38], parent: 'arm' + s }; bones['pinz' + s] = { p: [0.12 * k, 0.72, 0.53], parent: 'fore' + s }; }
  // brazos de guadaña plegados
  P.push({ b: 'armL', m: 1, p: [0.045, 0.66, 0.2], q: [0.13, 0.5, 0.38], r: 0.025, s: 0.028 }, { b: 'foreL', m: 1, p: [0.13, 0.5, 0.38], q: [0.12, 0.72, 0.53], r: 0.048, s: 0.03, e: [0.62, 1, 1], k: 0.012 }, { b: 'pinzL', m: 1, c: 2, p: [0.12, 0.715, 0.545], q: [0.115, 0.52, 0.56], r: 0.026, s: 0.007, k: 0.006 });
  legBones(bones, legs, 'p0', [[0.05, 0.37, 0.05], [0.26, 0.52, 0.12], [0.37, 0.2, 0.22], [0.43, 0, 0.29]], 0.019); legBones(bones, legs, 'p1', [[0.05, 0.36, -0.03], [0.27, 0.52, -0.16], [0.4, 0.2, -0.31], [0.47, 0, -0.43]], 0.021);
  for (const [s, k] of SIDES) bones['ala' + s] = { p: [0.025 * k, 0.425, -0.02], parent: 'body' };
  return { kind: 'bicho', pieces: P, bones, legs, k: 0.03, fur: 0, colors, legH: 0.5, res: 128, tau: 0.008, surf: 'quitina', scl: 60, natural: 0.72, pinzas: 1, mantis: 1, at: { D: [0, 0.82, 0.27], S: [0, 0.74, 0.35], hr: 0.07, by: 0.4, R: 0.08, L: 0.85, top: 0.92 }, eyes: { o: [0.075, 0.85, 0.275], d: [0.85, 0.35, 0.35], r: 0.043, comp: 1, c: '#c9e06a', out: 1 } };
}
function polilla(o) {
  const y = 0.62, P = [], legs = [], bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, 0], parent: 'root' }, head: { p: [0, y + 0.02, 0.15], parent: 'body' }, tail1: { p: [0, y - 0.01, -0.08], parent: 'body' } };
  for (const [s, k] of SIDES) { bones['ala' + s] = { p: [0.06 * k, y + 0.06, 0.06], parent: 'body' }; bones['alb' + s] = { p: [0.06 * k, y + 0.05, -0.03], parent: 'body' }; }
  P.push({ b: 'body', p: [0, y + 0.01, 0.08], q: [0, y, -0.04], r: 0.105, s: 0.095, fur: 0.075, c: 3 }, { b: 'head', p: [0, y + 0.01, 0.2], q: [0, y + 0.01, 0.22], r: 0.066, s: 0.06, fur: 0.035 }); for (let i = 0; i < 4; i++) P.push({ b: 'tail1', c: i % 2 ? 2 : 0, p: [0, y - 0.01 - i * 0.012, -0.1 - i * 0.07], q: [0, y - 0.015 - i * 0.012, -0.14 - i * 0.07], r: 0.085 - i * 0.012, s: 0.078 - i * 0.012, fur: 0.03, k: 0.02 });
  for (const [i, z] of [[0, 0.1], [1, 0.04], [2, -0.02]]) legBones(bones, legs, 'p' + i, [[0.05, y - 0.07, z], [0.12, y - 0.12, z + 0.05], [0.11, y - 0.22, z + 0.0], [0.13, y - 0.29, z + 0.04]], 0.014);
  return { kind: 'polilla', pieces: P, bones, legs, k: 0.03, fur: 0.05, colors: o.colors, legH: 0.3, res: 84, tau: 0.012, natural: 0.72, at: { D: [0, y + 0.02, 0.18], S: [0, y, 0.28], hr: 0.07, by: y, R: 0.1, L: 0.7, top: y + 0.24, y }, eyes: { o: [0, y + 0.02, 0.215], d: [0.85, 0.15, 0.45], r: 0.036, comp: 1, c: '#2a0f08', out: 1 } };
}
function caracol(o) {
  const P = [], y = 0.08, bones = { root: { p: [0, 0, 0] }, body: { p: [0, y, 0], parent: 'root' }, shell: { p: [0, 0.16, -0.06], parent: 'body' }, neck: { p: [0, y, 0.2], parent: 'body' }, head: { p: [0, 0.19, 0.42], parent: 'neck' }, tail1: { p: [0, 0.05, -0.2], parent: 'body' } };
  P.push({ b: 'body', p: [0, 0.075, 0.25], q: [0, 0.065, -0.2], r: 0.12, s: 0.11, e: [1.05, 0.62, 1] }, { b: 'body', c: 1, p: [0, 0.03, 0.34], q: [0, 0.025, -0.3], r: 0.125, s: 0.09, e: [1.2, 0.26, 1], k: 0.02 }, { b: 'tail1', p: [0, 0.06, -0.2], q: [0, 0.02, -0.56], r: 0.1, s: 0.012, e: [1.1, 0.55, 1] }, { b: 'neck', p: [0, 0.09, 0.22], q: [0, 0.2, 0.42], r: 0.1, s: 0.078 }, { b: 'head', p: [0, 0.2, 0.42], q: [0, 0.18, 0.49], r: 0.078, s: 0.066, k: 0.03 }, { b: 'head', m: 1, p: [0.035, 0.15, 0.53], q: [0.07, 0.12, 0.6], r: 0.018, s: 0.012, k: 0.02 },
    { b: 'body', c: 2, p: [0, 0.13, 0.12], q: [0, 0.14, -0.1], r: 0.12, s: 0.1, k: 0.03 });
  return { kind: 'caracol', pieces: P, bones, k: 0.05, fur: 0, colors: o.colors, legH: 0.2, res: 104, tau: 0.015, surf: 'humeda', bumpy: 1, scl: 34, natural: 0.72, at: { D: [0, 0.2, 0.43], S: [0, 0.17, 0.55], hr: 0.08, by: 0.2, R: 0.2, L: 0.85, top: 0.62 }, eyes: { o: [0.085, 0.395, 0.52], d: [0.3, 0.1, 0.9], r: 0.026, c: '#6a4a8a', yaw: 0.3, stalk: [0.035, 0.22, 0.47] } };
}
function spiralShell(c) {
  // tubo que crece en espiral, con vetas; encima brotan cuarzos
  const n = 220, m = 18, pos = [], col = [], ix = [], k = new THREE.Color(), A = new THREE.Color('#6b4a3a'), B = new THREE.Color('#d9b98c'), D = new THREE.Color('#2f2024'), T = 2.75, C = [0, 0.37, -0.09];
  const at = t => { const g = Math.pow(1.0 - t, 1) * T * 2 * PI, s = 0.36 * Math.exp(-g * 0.155); return { s, x: 0.0 + 0.15 * (1 - s / 0.36), y: C[1] + cos(g + 2.35) * s * 0.56, z: C[2] + sin(g + 2.35) * s * 0.56 }; };
  for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), q = at(min(1, t + 0.004)), p0 = at(max(0, t - 0.004)), dir = V3(0, q.y - p0.y, q.z - p0.z).normalize(), out = V3(1, 0, 0), up = out.clone().cross(dir).normalize(), r = p.s * 0.5 * (1 + 0.025 * sin(t * 420)); for (let j = 0; j <= m; j++) { const a = j / m * 2 * PI; pos.push(p.x + cos(a) * r * 0.95, p.y + up.y * sin(a) * r, p.z + up.z * sin(a) * r); const b = noise(t * 90, 3) * 0.5 + 0.5 * sin(a * 3 + 1); k.copy(A).lerp(B, st(-0.2, 0.7, b)).lerp(D, 0.75 * st(0.62, 0.8, noise(t * 40 + 9, a * 1.5 + 7))); k.multiplyScalar(0.8 + 0.25 * sin(t * 420)); col.push(k.r, k.g, k.b); if (i < n && j < m) { const h = i * (m + 1) + j; ix.push(h, h + 1, h + m + 1, h + 1, h + m + 2, h + m + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  c.attach('shell', new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 })));
  const Q = new THREE.MeshPhysicalMaterial({ color: 0xe6c7e8, roughness: 0.08, clearcoat: 1, flatShading: true, emissive: 0x8a4a86, emissiveIntensity: 0.3, transparent: true, opacity: 0.93 });
  [[0.69, 0.17, 0.034], [0.73, 0.24, 0.042], [0.77, 0.19, 0.036], [0.81, 0.21, 0.036], [0.85, 0.13, 0.03], [0.75, 0.13, 0.026], [0.79, 0.11, 0.022]].forEach(([t, h, r], i) => { const p = at(t), y = p.y - C[1], z = p.z - C[2], L = hypot(y, z), k = (i > 4 ? 0.7 : 0.05) * (i % 2 ? 1 : -1), R = p.s * 0.46; quartz(c, 'shell', [p.x + k * R, p.y + y / L * R * (1 - abs(k) * 0.35), p.z + z / L * R * (1 - abs(k) * 0.35)], [k + 0.12 * (i % 2 ? 1 : -1), y / L, z / L], r, h, Q); });
}
function quartz(c, bone, p, d, r, h, mat) { c.attach(bone, new THREE.Mesh(new THREE.LatheGeometry([[r * 0.85, -h * 0.1], [r, h * 0.62], [0.0005, h]].map(q => new THREE.Vector2(...q)), 6), mat), p, d); }

// ---------- pinturas ----------
const blot = (x, y, z, f) => 0.5 * noise(x * f + 20, z * f + 20) + 0.5 * noise(y * f + z * f * 0.7 + 50, x * f + 70);
const bellied = (c, ny, P, a) => c.lerp(P[1], max(0, -ny) * a);

// ---------- especies ----------
export const FAUNA = {
  // salamandra de brasa
  ascuin: { size: 0.95, make: () => ({ ...lagarto({ L: 0.42, R: 0.115, hr: 0.125, hl: 0.17, neck: 0.05, up: 0.05, tl: 0.62, ll: 0.12, lr: 0.044, toe: 0.06, res: 112, snout: 0.72, colors: ['#17131a', '#3a2620', '#1c1518', '#ff7a18'], eye: { r: 0.29, c: '#ffb52e' } }), surf: 'humeda', scl: 30,
    paint: (c, x, y, z, nx, ny, nz, P) => { bellied(c, ny, P, 0.6); const s = blot(abs(x) * 1.2, y, z, 13), a = st(0.56, 0.62, s) * st(-0.55, 0.1, ny); c.lerp(P[3], a); return [a * 0.5]; } }) },
  // varano de lava
  fraguardo: { size: 1.75, make: () => ({ ...lagarto({ L: 0.62, R: 0.145, H: 0.21, hr: 0.105, hl: 0.27, neck: 0.17, up: 0.14, tl: 0.9, tr: 0.85, ll: 0.17, lr: 0.056, toe: 0.08, snout: 0.52, colors: ['#2b2524', '#6a4734', '#161213', '#ff5a10'], eye: { r: 0.19, c: '#ffc23a', slit: 1, glow: 0.7 } }), scl: 24,
    paint: (c, x, y, z, nx, ny, nz, P) => { bellied(c, ny, P, 0.8); const a = st(0.42, 0.66, fbm(x * 6 + 9, z * 6 + y * 4 + 9, 3)) * st(-0.5, 0.3, ny) * st(0.62, 0.35, z); c.multiplyScalar(1 - 0.35 * a); return [a * 1.5]; } }),
    deco: c => {
      const { at } = c.def, horn = physical(0x2a201c, { roughness: 0.4 }), hot = new THREE.MeshStandardMaterial({ color: 0x2a1510, emissive: 0xff4a08, emissiveIntensity: 0.55, roughness: 0.6 });
      for (let i = 0; i < 15; i++) { const t = i / 14, z = at.C[2] + 0.12 - t * 0.72, q = c.geo.userData.surface([0, at.by, z], [0, 1, 0]), h = 0.05 + 0.1 * sin(t * PI) ** 0.7; for (const s of [-1, 1]) cone(c, z > 0.05 ? 'chest' : 'body', [s * 0.026, q.p.y - 0.012, z], [s * 0.32, 1, -0.55], h * 0.2, h, i % 3 ? horn : hot, 5); }
      at.tp.slice(0, 5).forEach((p, i) => { const n = at.tp[i + 1], r = c.def.pieces.find(q => q.b === 'tail' + (i + 1)); for (let j = 0; j < 3; j++) { const f = j / 3, y = p[1] + (n[1] - p[1]) * f + (r.r + (r.s - r.r) * f) * 0.94; cone(c, 'tail' + (i + 1), [p[0] + (n[0] - p[0]) * f, y, p[2] + (n[2] - p[2]) * f], [0, 1, -0.7], 0.013 * (1 - i * 0.13), 0.075 * (1 - i * 0.15), horn, 5); } });
      both([[0.07, at.D[1] + 0.055, at.D[2] + 0.02], [0.11, at.D[1] + 0.1, at.D[2] - 0.06], [0.125, at.D[1] + 0.12, at.D[2] - 0.17]], p => c.attach('head', new THREE.Mesh(tube(p, 0.024, 0.003, 14, 8, 0.05), horn))); both([[0.09, at.D[1] + 0.0, at.D[2] + 0.01], [0.14, at.D[1] + 0.01, at.D[2] - 0.05], [0.17, at.D[1] + 0.02, at.D[2] - 0.12]], p => c.attach('head', new THREE.Mesh(tube(p, 0.016, 0.002, 10, 7), horn)));
      clawMesh(c, 0.012, 0.055); teeth(c, 9, 0.007, 0.032);
    } },
  // pez de aletas de hielo
  nevisco: { size: 0.95, make: () => ({ ...pez({ colors: ['#5d8fb0', '#e8f1f4', '#a9cbd8', '#24455f'], deep: 1.05, len: 0.86, y: 0.42, eye: { r: 0.05, c: '#ffd77a' } }), paint: (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[3], max(0, ny) * 0.75); bellied(c, ny, P, 0.8); if (noise(z * 26 + 9, 3) > 0.62 && y > 0.4) c.lerp(P[3], 0.5); } }),
    deco: c => fishFins(c, { c0: '#3f86ad', c1: '#dff6ff', big: 1.25 }, MEMBRANE({ opacity: 0.82, emissive: 0x3a86ad, emissiveIntensity: 0.16 })) },
  // gran pez acorazado de las cumbres
  glaciarco: { size: 2.0, make: () => ({ ...pez({ colors: ['#4f7690', '#d3dfe0', '#8fb0be', '#1d3a50'], deep: 1.0, len: 1.16, y: 0.5, jaw: 3, scl: 17, eye: { r: 0.027, c: '#8fe6ff', glow: 0.8 } }), paint: (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[3], max(0, ny) * 0.8); bellied(c, ny, P, 0.85); const b = noise(z * 11 + 4, y * 5) - abs(y - 0.5) * 0.8; c.lerp(P[3], st(0.45, 0.6, b) * 0.6); } }),
    deco: c => {
      fishFins(c, { c0: '#16324a', c1: '#7fb4cc', big: 1.05 }, MEMBRANE({ opacity: 0.95 })); const ice = ICE(), { y, z } = c.def.at;
      for (let i = 0; i < 11; i++) { const t = i / 10, Z = z(0.33 - t * 0.6), q = c.geo.userData.surface([0, y, Z], [0, 1, 0]), h = (0.07 + 0.17 * sin(t * PI)) * (i % 2 ? 0.75 : 1); quartz(c, i < 2 ? 'head' : i < 7 ? 'body' : 'tail1', [0, q.p.y - 0.02, Z], [(i % 2 - 0.5) * 0.35, 1, -0.75], 0.024, h, ice); }
      for (let i = 0; i < 5; i++) for (const s of [1, -1]) { const Z = z(0.2 - i * 0.075), q = c.geo.userData.surface([0, y, Z], [s, 0.75, 0]); quartz(c, 'body', q.p.toArray(), [s * 0.8, 0.8, -0.8], 0.015, 0.07 + 0.03 * (i % 2), ice); }
      both([[0.022, y - 0.055, z(0.5)], [0.05, y - 0.13, z(0.5)], [0.07, y - 0.21, z(0.45)]], p => c.attach('jaw', new THREE.Mesh(tube(p, 0.006, 0.002, 12, 6), physical(0x5d7988))));
      const m = physical(0xe8f4f6); for (let i = 0; i < 7; i++) for (const s of [1, -1]) cone(c, 'jaw', [s * (0.014 + i * 0.006), y - 0.03, z(0.462) - i * 0.022], [0, 1, 0.1], 0.005, 0.026, m, 5);
    } },
  // escarabajo joven cubierto de brotes
  brotejo: { size: 0.95, make: () => ({ ...escarabajo({ colors: ['#3f7d2a', '#2c5a22', '#1d2414', '#c9d64a'], moss: 0.3 }), paint: (c, x, y, z, nx, ny, nz, P) => { if (z < 0.1 && y > 0.24) { const s = blot(abs(x), y, z, 15); c.lerp(P[3], st(0.6, 0.66, s) * 0.85); const m = st(0.5, 0.68, fbm(x * 8 + 3, z * 8 + 12, 3) + ny * 0.14) * st(0.3, 0.8, ny); if (m) c.lerp(new THREE.Color('#5d8a1e'), m); return [0, m * 0.03]; } } }),
    deco: c => { const m = [physical(0x2a3318), physical(0x1a1f10)]; drawLegs(c, m, 1.1); antennae(c, c.def.at.D, 0.12, m[1], 1); leafSpray(c, 'body', [[0, 0.45, -0.02, 0, 1, 0.1], [0.05, 0.45, -0.06, 0.6, 0.9, -0.2], [-0.05, 0.45, -0.05, -0.6, 0.9, -0.1], [0.01, 0.44, -0.1, 0.1, 0.8, -0.7]], 0.2); } },
  // escarabajo toro que carga un bosque
  selvatauro: { size: 1.95, make: () => { const d = escarabajo({ colors: ['#2a2618', '#1f1a12', '#120f0b', '#50701c'], moss: 1 }); d.pieces.push({ b: 'body', c: 1, p: [0, 0.38, 0.2], q: [0, 0.47, 0.27], r: 0.07, s: 0.04, k: 0.05, fur: 0 });
    return { ...d, scl: 36, paint: (c, x, y, z, nx, ny, nz, P) => { const a = z < 0.15 ? st(0.42, 0.62, fbm(x * 7 + 3, z * 7 + 30, 3) + ny * 0.22 - 0.06) * st(0.1, 0.55, ny) : 0; c.lerp(P[3], a); return [0, a * 0.055]; } }; },
    deco: c => {
      const m = [physical(0x2a2015), physical(0x15100b)]; drawLegs(c, m, 1.5); antennae(c, c.def.at.D, 0.14, m[1], 1); const h = physical(0x1a120c, { roughness: 0.28 }), T = (p, a, b, bone) => c.attach(bone, new THREE.Mesh(tube(p, a, b, 26, 10, 0.02), h));
      T([[0, 0.24, 0.42], [0, 0.34, 0.6], [0, 0.52, 0.7], [0, 0.72, 0.66]], 0.05, 0.014, 'head'); both([[0, 0.68, 0.67], [0.05, 0.75, 0.65], [0.1, 0.8, 0.6]], p => T(p, 0.022, 0.005, 'head')); T([[0, 0.46, 0.26], [0, 0.57, 0.36], [0, 0.6, 0.52]], 0.042, 0.01, 'body'); both([[0.13, 0.32, 0.26], [0.2, 0.38, 0.37], [0.21, 0.41, 0.5]], p => T(p, 0.032, 0.005, 'body'));
      const L = []; for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.03 + 0.032 * Math.sqrt(i * 1.6), x = cos(a) * r, z = -0.12 + sin(a) * r * 1.4, q = c.geo.userData.surface([x * 0.6, 0.26, z * 0.7], [x * 1.3, 1, (z + 0.12) * 1.2]); L.push([q.p.x, q.p.y - 0.01, q.p.z, q.n.x + sin(i * 5) * 0.5, 0.9, q.n.z + cos(i * 3) * 0.5]); } leafSpray(c, 'body', L, 0.17);
      // arbolitos sobre el lomo
      const bark = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 }), green = new THREE.MeshStandardMaterial({ color: 0x3f6a22, roughness: 0.8, flatShading: true }); [[0.06, 0.43, -0.08, 0.15], [-0.07, 0.42, -0.17, 0.19], [0.05, 0.38, -0.27, 0.12]].forEach(([x, y, z, k], i) => { c.attach('body', new THREE.Mesh(new THREE.CylinderGeometry(k * 0.04, k * 0.08, k, 6).translate(0, k * 0.45, 0), bark), [x, y, z], [x * 2, 1, -0.2]); for (let j = 0; j < 4; j++) { const g = rockGeo(i * 5 + j + 2, 1); g.scale(k * 0.3, k * 0.26, k * 0.3); c.attach('body', new THREE.Mesh(g, green), [x + x * 2 * k + cos(j * 2) * k * 0.2, y + k * (0.85 + j * 0.12), z - 0.2 * k + sin(j * 2) * k * 0.2]); } });
    } },
  // raya de tormenta
  rayumo: { size: 0.9, make: () => raya({ span: 0.5, y: 0.5, horns: 0, tail: 0.55, colors: ['#3b4a78', '#e9e6f2', '#1a2038', '#ffe45a'], paint: (k, s, v, z, f, P, a) => { if (f < 0) { k.copy(P[1]); return 0; } k.copy(P[0]).lerp(P[2], 0.55 * st(0.2, 0.9, a)); const n = noise(s * 11 + 30, z * 22 + 30), d = st(0.66, 0.74, n); k.lerp(P[3], d); return d * 0.7; } }), deco: c => rayaDeco(c) },
  tempestro: { size: 1.75, make: () => raya({ span: 0.88, y: 0.62, tail: 0.7, glow: 0.9, colors: ['#181a30', '#cfcfe0', '#07080f', '#8f7bff'], paint: (k, s, v, z, f, P, a) => { if (f < 0) { k.copy(P[1]).lerp(P[2], st(0.55, 1, a) * 0.7); return 0; } k.copy(P[0]).lerp(P[2], 0.7 * st(0.0, 0.5, a)); const w = abs(sin((z * 7 - a * 5) + noise(s * 9 + 9, z * 9) * 2.6)), d = st(0.1, 0.02, w) * st(0.08, 0.2, a) * st(1, 0.8, a); k.lerp(P[1], 0.8 * st(0.075, 0.0, abs(a - 0.21 - z * 0.25)) * st(-0.05, 0.15, z)); k.lerp(P[3], d); return d * 1.6; } }), deco: c => rayaDeco(c) },
  // tortuga de roca
  gravon: { size: 1.1, make: () => ({ ...tortuga({ colors: ['#5f6a3e', '#b3a572', '#3d4428', '#8b7a62', '#54452f'], eye: { c: '#e0a040' } }), paint: (c, x, y, z, nx, ny, nz, P) => { if (y > 0.27 && z < 0.4) { const f = fbm(x * 9 + 4, z * 9 + y * 6, 3); c.multiplyScalar(0.62 + 0.85 * f); if (ny > 0.45 && f > 0.47) c.lerp(new THREE.Color('#5d6b2a'), 0.55); } }, rough: 0.9 }),
    deco: c => { clawMesh(c, 0.015, 0.04); } },
  // cangrejo de hielo
  nutrisco: { size: 0.95, make: () => ({ ...cangrejo({ colors: ['#2f6f9e', '#d9e6e4', '#e07a3a', '#143a5a'] }), paint: (c, x, y, z, nx, ny, nz, P) => { if (y > 0.28) c.lerp(P[3], 0.6 * st(0.45, 0.65, blot(abs(x), y, z, 11))); bellied(c, ny, P, 0.5); } }),
    deco: c => { drawLegs(c, [physical(0x2f6f9e), physical(0xd98a52)]); const ice = ICE(), { y } = c.def.at; [[0, y + 0.14, -0.02, 0, 1, -0.2, 0.2, 0.03], [0.07, y + 0.135, -0.05, 0.45, 1, -0.3, 0.15, 0.025], [-0.07, y + 0.135, -0.04, -0.45, 1, -0.2, 0.16, 0.026], [0.03, y + 0.12, -0.12, 0.2, 0.9, -0.8, 0.13, 0.022], [-0.14, y + 0.11, -0.03, -0.8, 0.9, 0, 0.1, 0.02], [0.14, y + 0.11, 0, 0.8, 0.9, 0.1, 0.11, 0.02]].forEach(q => quartz(c, 'body', q.slice(0, 3), q.slice(3, 6), q[7], q[6], ice)); } },
  // víbora de enredadera
  lianza: { size: 1.25, make: () => ({ ...serpiente({ colors: ['#4f8f2a', '#dbe08a', '#1f4a1c'] }), paint: (c, x, y, z, nx, ny, nz, P) => { const s = abs(sin((x * 1.1 + z * 1.3 + y * 1.6) * 21)); c.lerp(P[2], st(0.55, 0.85, s) * st(-0.4, 0.2, ny + 0.35) * 0.85); if (y > 0.2) bellied(c, -nz, P, 0.9); else bellied(c, ny, P, 0.9); } }),
    deco: c => { const { D } = c.def.at; leafSpray(c, 'head', [[0.03, D[1] + 0.035, D[2] - 0.01, 0.5, 0.7, -0.7], [-0.03, D[1] + 0.035, D[2] - 0.01, -0.5, 0.7, -0.7], [0, D[1] + 0.04, D[2] - 0.02, 0, 0.8, -0.8]], 0.13); leafSpray(c, 'n4', [[0.03, 0.42, 0.16, 0.6, 0.6, -0.8], [-0.07, 0.36, 0.19, -0.7, 0.6, -0.6]], 0.11); leafSpray(c, 'tail2', [[-0.26, 0.13, -0.09, -0.3, 1, 0.2], [-0.24, 0.13, -0.08, 0.5, 1, 0]], 0.1); const m = physical(0xb02a3a); both([[0, D[1] - 0.045, 0.48], [0.001, D[1] - 0.05, 0.56], [0.018, D[1] - 0.05, 0.61]], p => c.attach('jaw', new THREE.Mesh(tube(p, 0.004, 0.0015, 10, 5), m))); const f = physical(0xf2ead8); for (const s of [1, -1]) cone(c, 'head', [0.02 * s, D[1] - 0.035, 0.465], [0, -1, -0.15], 0.0045, 0.034, f, 5); } },
  // rana de tormenta
  ranueno: { size: 1.15, make: () => ({ ...rana({ colors: ['#1f5fc4', '#f2dc4a', '#e8622a', '#0b1020'] }), paint: (c, x, y, z, nx, ny, nz, P) => { const s = blot(abs(x) * 1.1, y, z, 12); c.lerp(P[3], st(0.54, 0.59, s) * st(-0.35, 0.05, ny)); const l = st(0.03, 0.012, abs(abs(x) - 0.1 - (0.2 - z) * 0.05)) * st(0.2, 0.5, ny) * st(0.24, 0.3, y); c.lerp(P[1], l); return [l * 0.8]; } }) },
  // polilla de brasa
  polvela: { size: 1.1, make: () => polilla({ colors: ['#8a5230', '#e8c08a', '#3a1f14', '#e9b36a'] }), deco: c => {
    drawLegs(c, [physical(0x3a2418), physical(0x24150e)]); const A = ['#3a1c12', '#c4571c', '#f3b24a', '#160a08', '#ffe7a8'].map(k => new THREE.Color(k));
    const eyeSpot = (k, d, r) => { if (d < r) { k.copy(d < r * 0.3 ? A[3] : d < r * 0.42 ? A[4] : d < r * 0.68 ? A[1] : d < r * 0.82 ? A[2] : A[3]); return true; } };
    const paint = (cu, cv, r) => (k, u, v, vein) => { k.copy(A[1]).lerp(A[2], st(0.25, 0.75, v) * 0.8).lerp(A[0], st(0.3, 0.02, v)); const w = v + 0.04 * sin(u * 34) + 0.05 * noise(u * 9, v * 9); if (abs(w - 0.42) < 0.018 || abs(w - 0.83) < 0.022) k.copy(A[3]); if (w > 0.9) k.copy(A[0]).lerp(A[2], 0.35 * noise(u * 60, v * 40)); eyeSpot(k, hypot((u - cu) * 1.5 * max(0.25, v), v - cv), r); if (vein < 0.12) k.multiplyScalar(0.6); k.multiplyScalar(0.8 + 0.35 * noise(u * 90, v * 90)); };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, emissive: 0x5a2008, emissiveIntensity: 0.35 });
    pair(c, 'ala', wing(1.15, -0.42, u => 0.5 * (0.5 + 0.62 * Math.pow(sin((u * 0.72 + 0.3) * PI * 0.8), 1.4)) * (1 + 0.02 * sin(u * 40)), paint(0.52, 0.62, 0.11)), mat); pair(c, 'alb', wing(-0.1, -1.5, u => 0.36 * (0.78 + 0.4 * sin(u * PI)) * (1 + 0.035 * sin(u * 34)), paint(0.5, 0.58, 0.15)), mat);
    const g = new THREE.MeshStandardMaterial({ color: 0xc99a5a, roughness: 0.8, side: THREE.DoubleSide }), { D } = c.def.at; for (const s of [1, -1]) { const pts = [0, 1, 2, 3].map(i => V3(s * (0.03 + i * 0.045), D[1] + 0.05 + i * 0.045 - i * i * 0.004, D[2] + 0.04 + i * 0.035)), cu = new THREE.CatmullRomCurve3(pts); c.attach('head', new THREE.Mesh(new THREE.TubeGeometry(cu, 16, 0.004, 5), g)); for (let i = 2; i < 17; i++) for (const k of [1, -1]) { const p = cu.getPoint(i / 17), l = 0.045 * sin(i / 18 * PI) + 0.008; c.attach('head', new THREE.Mesh(new THREE.ConeGeometry(0.0035, l, 4).translate(0, l / 2, 0), g), p.toArray(), [s * 0.4 * k, 0.55, -0.7 * k + 0.2]); } }
  } },
  // mantis hoja
  segalia: { size: 1.35, make: () => ({ ...mantis({ colors: ['#6f9a34', '#c9d07a', '#8a4a24'] }), paint: (c, x, y, z, nx, ny, nz, P) => { c.lerp(P[2], 0.5 * st(0.6, 0.7, blot(abs(x), y, z, 16))); } }), deco: c => {
    drawLegs(c, [physical(0x6f9a34), physical(0x5a6a24)]); antennae(c, [0, 0.84, 0.23], 0.2, physical(0x5a6a24)); const A = ['#7fae3a', '#4c7a22', '#c8b04a', '#8a4a24'].map(k => new THREE.Color(k)), mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, clearcoat: 0.3 });
    pair(c, 'ala', wing(-1.28, -1.68, u => 0.6 * (0.9 + 0.12 * sin(u * PI)), (k, u, v, vein) => { k.copy(A[0]).lerp(A[1], v * 0.7); if (vein < 0.2) k.lerp(A[2], 0.5); if (noise(u * 7, v * 9 + 4) > 0.74) k.lerp(A[3], 0.7); if (v > 0.94) k.copy(A[3]); }, { camber: 0.05 }), mat);
    const sp = physical(0x5a2a14); for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const t = 0.15 + i * 0.13; cone(c, s > 0 ? 'foreL' : 'foreR', [0.125 * s, 0.5 + 0.22 * t + 0.02, 0.38 + 0.15 * t + 0.035], [0, 0.35, 1], 0.006, 0.042, sp, 5); }
  } },
  // escorpión de piedra
  escorzal: { size: 1.35, make: () => ({ ...escorpion({ colors: ['#8a6a3e', '#5e4528', '#2e1f14', '#d9a04a'] }), paint: (c, x, y, z) => { c.multiplyScalar(0.7 + 0.6 * fbm(x * 12 + 7, z * 12 + y * 9, 3)); } }), deco: c => { drawLegs(c, [physical(0x7a5c34), physical(0x3a2818)], 0.7); const m = physical(0x120c08), { y } = c.def.at; c.attach('tail6', new THREE.Mesh(tube([[0, y + 0.565, -0.15], [0, y + 0.53, -0.08], [0, y + 0.44, -0.055]], 0.026, 0.002, 16, 8), m)); for (let i = 0; i < 4; i++) { const g = rockGeo(i + 1, 1); const k = 0.075 - i * 0.006; g.scale(k * 1.5, k * 0.7, k); c.attach('body', new THREE.Mesh(g, physical(0x8f7a58, { roughness: 0.9, clearcoat: 0, flatShading: true })), [0, y + 0.09 - i * 0.004, 0.02 - i * 0.075]); } } },
  // medusa de bruma
  brumedusa: { size: 1.3, make: () => medusa({ colors: ['#d9a0ff', '#f0dcff'] }), deco: drawMedusa },
  // caracol de cuarzo
  caracuarzo: { size: 1.05, make: () => ({ ...caracol({ colors: ['#8f7f6a', '#cdbd9e', '#5a4c42'] }), paint: (c, x, y, z, nx, ny, nz, P) => { bellied(c, ny, P, 0.5); c.multiplyScalar(0.75 + 0.5 * noise(x * 40 + 9, z * 40 + y * 30)); } }), deco: spiralShell },
};
function rayaDeco(c) {
  const { y } = c.def.at, h = c.def.horns, col = new THREE.Color(c.def.colors[0]); if (h) both([[0.13, y, 0.3], [0.155, y - 0.01, 0.3 + h * 0.7], [0.12, y - 0.035, 0.3 + h * 1.35]], p => c.attach('head', new THREE.Mesh(tube(p, 0.038, 0.012, 14, 8), physical(col))));
  const s = c.def.at.tp, m = GLOW(TYPE_GLOW, 1.6); [2, 3, 4].forEach(i => c.attach('tail' + i, new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), m), s[i])); c.attach('tail5', new THREE.Mesh(new THREE.OctahedronGeometry(0.04).scale(0.5, 1, 1.5), m), s[5]);
}
const TYPE_GLOW = 0xa08bff;

// ---------- movimiento ----------
// f: { t tiempo, p paso, w cuánto camina, sw amplitud, run carrera, lift embestida, rot(hueso, x, y, z), pos(hueso, dx, dy, dz), down caída }
const legsGait = (c, f, n, k = 1) => { for (let i = 0; i < n; i++) for (const [s, q] of SIDES) { const a = f.p * 1.6 + (i % 2 ? PI : 0) + (q > 0 ? 0 : PI), up = max(0, cos(a)) * f.w; f.rot(`p${i}${s}a`, 0, -q * sin(a) * 0.32 * f.w * k + q * 0.02 * sin(f.t * 1.3 + i * 2), q * (up * 0.32 + f.lift * 0.05)); f.rot(`p${i}${s}b`, 0, 0, -q * up * 0.22); } };
export const POSE = {
  lagarto(c, f) {
    const { t, w, lift, rot } = f, k = c.def.slow || 1, p = f.p * k, S = sin(p) * w;
    rot('body', -lift * 0.1, S * 0.13 * k, 0); rot('chest', -lift * 0.16, -S * 0.24 * k, 0); rot('neck', -lift * 0.25 + sin(t * 1.1) * 0.03, S * 0.14 + sin(t * 0.45) * 0.16 * (1 - w)); rot('head', lift * 0.25 + sin(t * 0.8) * 0.03, sin(t * 0.6 + 1) * 0.16 * (1 - w), 0); rot('jaw', 0.03 + lift * 0.55 + max(0, sin(t * 0.7) - 0.9) * 1.6);
    const leg = (a, b, q, ph) => { const u = max(0, cos(ph)) * w; rot(a, 0, -q * sin(ph) * 0.55 * w * k, q * u * 0.35); rot(b, 0, 0, -q * u * 0.3); }; leg('armL', 'foreL', 1, p); leg('armR', 'foreR', -1, p + PI); leg('legL', 'shinL', 1, p + PI); leg('legR', 'shinR', -1, p);
    for (let i = 1; i < 7; i++) rot('tail' + i, i === 1 ? lift * 0.12 : 0, sin(p - i * 0.7) * 0.2 * w + sin(t * 1.3 - i * 0.6) * 0.075);
  },
  serpiente(c, f) {
    const { t, p, w, lift, rot } = f; for (let i = 1; i < 10; i++) rot('tail' + i, 0, sin(p * 1.5 - i * 0.9) * 0.2 * w + sin(t * 0.9 - i * 0.7) * 0.04);
    rot('n1', 0, sin(p * 1.5) * 0.12 * w); for (let i = 3; i < 7; i++) rot('n' + i, (i < 5 ? lift * 0.32 : -lift * 0.2) + sin(t * 1.4 + i) * 0.02, sin(t * 0.8 + i * 0.4) * 0.06, 0); rot('head', -lift * 0.2 + sin(t * 1.1) * 0.05, sin(t * 0.8 + 2.6) * -0.2); rot('jaw', 0.02 + lift * 0.95);
  },
  rana(c, f) {
    const { t, p, w, lift, rot, pos } = f, h = max(0, sin(p * 0.75)) * w, H = max(h, lift * 0.7); pos('body', 0, H * 0.22, 0); rot('body', -H * 0.28); rot('head', H * 0.15, sin(t * 0.5) * 0.1 * (1 - w)); for (const [s, q] of SIDES) { rot('arm' + s, H * 0.8, 0, 0); rot('fore' + s, -H * 0.4); rot('leg' + s, H * 1.1, -q * H * 0.4, 0); rot('shin' + s, -H * 0.4, q * H * 1.1, 0); }
    const b = c.bones.sac, k = 1 + 0.22 * max(0, sin(t * 2.6)) * (1 - w) + lift * 0.6; b.scale.set(k, k, k);
  },
  pez(c, f) { const { t, w, lift, rot, pos, down } = f, v = 1.9 + w * 3.4, a = 0.1 + w * 0.12 + lift * 0.1; pos('body', 0, (sin(t * 1.3) * 0.035 + lift * 0.05) * (1 - down) - down * 0.3, 0); rot('body', -lift * 0.12 + sin(t * 1.3 + 1) * 0.03, sin(t * v) * a * 0.5); rot('head', 0, -sin(t * v) * a * 0.6); rot('jaw', 0.04 + abs(sin(t * 1.6)) * 0.07 + lift * 0.5); for (let i = 1; i < 5; i++) rot('tail' + i, 0, sin(t * v - i * 0.85) * a * (0.6 + i * 0.42)); for (const [s, q] of SIDES) { rot('fin' + s, 0, 0, q * (sin(t * 2.3) * 0.3 - 0.12)); rot('pel' + s, 0, 0, q * sin(t * 2 + 1) * 0.16); } },
  raya(c, f) { const { t, w, lift, rot, pos, down } = f, v = 1.7 + w * 1.8, k = 0.24 + w * 0.1 + lift * 0.22; pos('body', 0, (sin(t * v) * 0.04 + lift * 0.06) * (1 - down) - down * 0.4, 0); rot('body', 0.1 - lift * 0.2 + sin(t * v + 1) * 0.05, 0, 0.1 + sin(t * 0.7) * 0.14); for (const [s, q] of SIDES) for (let i = 1; i < 4; i++) rot('w' + i + s, 0, 0, q * sin(t * v - i * 0.75) * k * (0.6 + i * 0.25)); for (let i = 1; i < 6; i++) rot('tail' + i, sin(t * v - 1 - i * 0.5) * 0.06, sin(t * 1.1 - i * 0.6) * 0.1); },
  medusa(c, f) { const { t, w, lift, rot, pos, down } = f, q = sin(t * 1.9), s = c.bones.body; pos('body', 0, (sin(t * 1.9 - 0.9) * 0.045 + lift * 0.1) * (1 - down) - down * 0.3, 0); s.scale.set(1 + q * 0.06, 1 - q * 0.07, 1 + q * 0.06); rot('body', w * 0.22 + lift * 0.35, t * 0.15, sin(t * 0.6) * 0.06); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) rot(`q${i}${j}`, sin(t * 1.5 - j * 0.9 + i) * 0.14 + w * 0.12, 0, cos(t * 1.2 - j * 0.8 + i * 1.7) * 0.14); },
  bicho(c, f) {
    const { t, p, w, lift, rot, pos } = f, m = c.def.mantis; legsGait(c, f, m ? 2 : c.def.pinzas && !c.def.side ? 4 : 3); pos('body', 0, abs(sin(p * 1.6)) * 0.012 * w + sin(t * 1.7) * 0.004, 0); rot('body', -lift * 0.1 + (m ? sin(t * 0.9) * 0.03 : 0), 0, sin(p * 1.6) * 0.02 * w + (m ? sin(t * 1.2) * 0.04 : 0)); rot('chest', lift * 0.45, sin(t * 0.5) * 0.12); rot('head', sin(t * 0.9) * 0.05 - lift * (m ? 0.4 : 0.35), sin(t * 0.55) * (m ? 0.45 : 0.1), m ? sin(t * 0.37) * 0.16 : 0);
    if (c.def.pinzas) for (const [s, q] of SIDES) { rot('arm' + s, -lift * 0.35 + sin(t * 1.1 + q) * 0.05, q * (0.12 * (1 - lift) + lift * -0.2)); rot('fore' + s, m ? lift * 1.1 : -lift * 0.2, 0, 0); rot('pinz' + s, m ? -lift * 1.7 + sin(t * 0.8 + q) * 0.05 : 0, m ? 0 : q * (0.1 + 0.16 * max(0, sin(t * 1.6 + q)) + lift * 0.3), 0); }
    for (let i = 1; i < 7; i++) rot('tail' + i, sin(t * 1.2 - i * 0.4) * 0.035 + lift * 0.26, sin(t * 0.9 - i * 0.3) * 0.05); for (const [s, q] of SIDES) { rot('ely' + s, 0, -q * lift * 0.12, q * lift * 0.3); rot('ala' + s, -lift * 0.2, q * -0.05, q * (0.12 + lift * 0.7)); }
  },
  polilla(c, f) { const { t, w, lift, rot, pos, down } = f, v = 7 + w * 5 + lift * 6, a = sin(t * v) * (1 - down); pos('body', 0, (sin(t * 1.4) * 0.05 - a * 0.022) * (1 - down) - down * 0.45, 0); rot('body', -0.3 + w * 0.2 - lift * 0.2, sin(t * 0.7) * 0.08, sin(t * 0.9) * 0.05); for (const [s, q] of SIDES) { rot('ala' + s, 0, 0, q * (0.2 + a * 0.5)); rot('alb' + s, 0, 0, q * (0.2 + sin(t * v - 0.5) * 0.5 * (1 - down))); } rot('tail1', 0.15 + sin(t * v - 1) * 0.05); rot('head', 0.2); },
  caracol(c, f) { const { t, p, w, lift, rot } = f; c.bones.body.scale.z = 1 + sin(p * 2) * 0.035 * w; rot('neck', -0.03 - lift * 0.3 + sin(t * 0.8) * 0.05, sin(t * 0.5) * 0.2); rot('head', lift * 0.2 + sin(t * 0.7) * 0.05, sin(t * 0.5 - 0.5) * 0.15); rot('shell', -lift * 0.12 + sin(p) * 0.03 * w, 0, sin(p) * 0.05 * w + sin(t * 0.8) * 0.012); rot('tail1', 0, sin(t * 0.6) * 0.06); },
};
