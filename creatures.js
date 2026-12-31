// Criaturas y personas: esculturas hechas en Blender (carpeta arte/) que el juego descarga cuando hacen falta.
// El esqueleto, el tamaño y los ojos se conocen desde el inicio; la malla y las texturas llegan después.
import * as THREE from 'three';
import { uTime, noiseTex, SUN } from './world.js';
import { POSE } from './poses.js';
import { INDICE, modelo, url } from './modelos.js';
export { setAniso } from './modelos.js';

const V3 = (a, b, c) => new THREE.Vector3(a, b, c), { sin, cos, max, min, abs } = Math;
export let SHELLS = 18;
export const setShells = n => { SHELLS = n; };

// tamaño en el mundo: por cuánto se multiplica la escultura
const TAMANO = { ascuin: 0.95, fraguardo: 1.75, nevisco: 0.95, glaciarco: 2, brotejo: 0.95, selvatauro: 1.95, rayumo: 0.9, tempestro: 1.75, gravon: 1.1, nutrisco: 0.95, lianza: 1.25, ranueno: 1.15, polvela: 1.1, segalia: 1.35, escorzal: 1.35, brumedusa: 1.3, caracuarzo: 1.05, plumbra: 0.62, noctalar: 1.2, lobrumo: 1.25, cervastro: 1.3, viajero: 1, guardian0: 0.98, guardian1: 1.04, guardian2: 1.02 };
const DEF = {};
function ficha(id) {
  if (DEF[id]) return DEF[id]; const d = INDICE[id];
  return DEF[id] = { ...d, legH: d.legH ?? 0.35, at: { D: d.cabeza, top: d.alto, L: d.largo } };
}

// ---------- descarga ----------
const listo = {}, jobs = {};
export function cargar(id) {
  return jobs[id] ??= modelo(id).then(o => { if (INDICE[id].pelo > 0.004) o.fur = furGeometry(o.lo); return listo[id] = o; }).catch(e => { delete jobs[id]; throw e; });
}
export const isReady = id => !!listo[id];
export const warm = id => { if (!jobs[id]) cargar(id).catch(() => {}); };
export const prepare = id => ({ def: ficha(id) });
export const retrato = id => url(id + '-r.webp');
export const escala = id => TAMANO[id];

// ---------- piel ----------
const MAX_SHELLS = 28, FUR = 0.08;
// Pelaje: la malla ligera, sin las zonas lampiñas, repetida una vez por capa.
function furGeometry(lo) {
  const ix = lo.index.array, ex = lo.attributes.aEx.array, keep = [], g = new THREE.InstancedBufferGeometry(), k = 0.003 / FUR * 255;
  for (let i = 0; i < ix.length; i += 3) if (ex[ix[i] * 2] >= k || ex[ix[i + 1] * 2] >= k || ex[ix[i + 2] * 2] >= k) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  Object.assign(g.attributes, lo.attributes); g.setIndex(keep);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHELLS).map((_, i) => i), 1));
  return g;
}
function piel(u, o, def, shell) {
  const base = { map: o.map, side: shell ? THREE.FrontSide : THREE.DoubleSide, roughnessMap: o.orm, roughness: 1 };
  const m = !shell && def.barniz > 0.15 ? new THREE.MeshPhysicalMaterial({ ...base, normalMap: o.nor, aoMap: o.orm, clearcoat: def.barniz * 0.6, clearcoatRoughness: 0.28 }) : new THREE.MeshStandardMaterial({ ...base, ...(shell ? {} : { normalMap: o.nor, aoMap: o.orm }) });
  if (!shell) { m.normalScale.set(1.15, 1.15); m.shadowSide = THREE.FrontSide; }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uTime, uNoise: { value: noiseTex }, uSunV: { value: SUN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aEx;varying vec3 vP;varying vec2 vEx;varying float vS;uniform float uTime,uLen;${shell ? 'attribute float aS;uniform float uN;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vP=position;vEx=aEx;vS=${shell ? '(uN-aS)/uN' : '0.'}; // la capa de afuera va primero: tapa a las demás y ahorra pintarlas
      ${shell ? `vec3 comb=vec3(0.,-.55,-.75);comb-=normal*dot(comb,normal);float fL=aEx.x*${FUR}*uLen;
      transformed+=(normal*vS+comb*vS*vS*.75)*fL+fL*vS*vS*vec3(sin(uTime*2.1+position.z*7.),0.,cos(uTime*1.7+position.y*7.))*.14;` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP;varying vec2 vEx;varying float vS;uniform vec3 uGlow,uFlash,uSunV;uniform float uTime,uDen,uDis,uFlashA,uTono;uniform sampler2D uNoise;
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float dn=texture2D(uNoise,vP.xy*1.3+vP.z*.7).g;
      if(uDis>0.&&dn<uDis*.95)discard;
      if(uTono>0.){vec3 e=vec3(.57735);float cT=cos(uTono),sT=sin(uTono);diffuseColor.rgb=max(vec3(0.),diffuseColor.rgb*cT+cross(e,diffuseColor.rgb)*sT+e*dot(e,diffuseColor.rgb)*(1.-cT))*1.15;}
      ${shell ? `
      if(vEx.x<.035)discard;
      vec3 q=vP*uDen,ce=floor(q);float hh=h3(ce);
      vec3 of=vec3(hh,fract(hh*17.3),fract(hh*91.7))-.5;
      float dd=length(fract(q)-.5-of*.45);
      if(hh<vS*.92||dd>.78*(1.-vS*.75))discard;
      diffuseColor.rgb*=mix(.45,1.35,vS)*(.78+.45*hh);` : ''}`)
      .replace('#include <emissivemap_fragment>', `
      ${shell ? '' : `float lz=texture2D(roughnessMap,vRoughnessMapUv).b;lz=max(0.,lz-.03);
      float fl=.75+.5*texture2D(uNoise,vP.zy*.8+vec2(uTime*.12,-uTime*.45)).g;
      totalEmissiveRadiance+=diffuseColor.rgb*lz*fl*fl*3.2;
      vec3 sv=normalize((viewMatrix*vec4(uSunV,0.)).xyz);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.62)*vEx.y*(.1+.75*pow(clamp(dot(normalize(vViewPosition),-sv)*.5+.5,0.,1.),3.));`}
      float rim=pow(1.-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.95,.92,.85)*rim*${shell ? '(.25+.75*vS)*.45' : '.2'};
      totalEmissiveRadiance=mix(totalEmissiveRadiance,uFlash,uFlashA);
      if(uDis>0.)totalEmissiveRadiance+=uGlow*3.*smoothstep(.09,0.,dn-uDis*.95);`);
  };
  m.customProgramCacheKey = () => 'piel' + shell; return m;
}

// ---------- ojos ----------
const ojoTex = {}, S = new THREE.Color();
const css = (c, k = 1) => { S.set(c); return `rgb(${[S.r, S.g, S.b].map(v => Math.round(255 * Math.pow(min(1, v * k), 1 / 2.2))).join()})`; };
function texturaOjo(e) {
  const key = [e.c, e.pw, e.iris, e.raja, e.blanco].join(); if (ojoTex[key]) return ojoTex[key];
  const n = 256, h = n / 2, k = document.createElement('canvas'); k.width = k.height = n; const x = k.getContext('2d'), R = (e.iris ?? 0.72) * h, pw = e.pw ?? 0.36;
  x.fillStyle = e.blanco || '#140d0a'; x.fillRect(0, 0, n, n); const g = x.createRadialGradient(h, h, 2, h, h, R); g.addColorStop(0, css(e.c, 1.9)); g.addColorStop(0.35, css(e.c, 1.5)); g.addColorStop(0.8, css(e.c, 0.8)); g.addColorStop(1, css(e.c, 0.1));
  x.fillStyle = g; x.beginPath(); x.arc(h, h, R, 0, 7); x.fill(); x.lineWidth = 1.4;
  for (let i = 0; i < 80; i++) { const a = i / 80 * 6.283 + (i * 37 % 11) * 0.01, r0 = R * (0.3 + (i * 53 % 17) / 60); x.globalAlpha = 0.1 + (i * 29 % 13) / 60; x.strokeStyle = i % 2 ? '#000' : '#fff'; x.beginPath(); x.moveTo(h + cos(a) * r0, h + sin(a) * r0); x.lineTo(h + cos(a) * R * 0.94, h + sin(a) * R * 0.94); x.stroke(); }
  x.globalAlpha = 1; if (pw > 0.02) { x.fillStyle = '#030203'; x.beginPath(); x.ellipse(h, h, (e.raja ?? pw) * h, (e.raja ? 0.62 : pw) * h, 0, 0, 7); x.fill(); }
  // brillos pintados: los ojos nunca se ven apagados, ni en la sombra
  x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.ellipse(h - R * 0.3, h - R * 0.36, R * 0.17, R * 0.13, -0.6, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(h + R * 0.34, h + R * 0.36, R * 0.09, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return ojoTex[key] = t;
}
const bola = (() => { const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const f = p.getZ(i) > -0.05; u.setXY(i, f ? 0.5 + 0.5 * p.getX(i) : 0.01, f ? 0.5 + 0.5 * p.getY(i) : 0.01); } return g; })();
const parpado = new THREE.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.75), mats = {};

const SPHERE = new THREE.Sphere(V3(0, 0.85, 0), 2.6);
export class Creature {
  constructor(id, glow = '#ff6a1a', shells = 0) { // shells: capas fijas; 0 = las que mande la calidad
    const def = ficha(id); this.id = id; this.def = def; this.size = this.scale = TAMANO[id];
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner); this.inner.scale.setScalar(this.scale);
    this.height = (def.kind === 'human' ? 1.8 : min(def.alto, def.cuerpo * 1.35)) * this.scale; this.length = def.largo * this.scale;
    this.u = { uGlow: { value: new THREE.Color(glow) }, uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashA: { value: 0 }, uDis: { value: 0 }, uTono: { value: 0 }, uLen: { value: 1 }, uDen: { value: def.kind === 'human' ? 230 : 96 }, uN: { value: 1 } };
    this.shells = shells; this.lod = 0; this.bones = {}; const list = [];
    for (const [n, b] of Object.entries(def.bones)) {
      const o = new THREE.Bone(); o.name = n; const q = b.parent ? def.bones[b.parent].p : [0, 0, 0];
      o.position.set(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]); o.userData.p = b.p; o.userData.r = o.position.clone();
      this.bones[n] = o; list.push(o); if (b.parent) this.bones[b.parent].add(o);
    }
    this.inner.add(this.bones.root); this.bones.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list, list.map(b => new THREE.Matrix4().makeTranslation(-b.userData.p[0], -b.userData.p[1], -b.userData.p[2])));
    this.extras = []; this.lids = []; this.t = Math.random() * 10; this.walk = 0; this.speed = 0; this.act = null; this.lunge = 0; this.sueno = 0; this.aire = this.planea = this.trepa = this.brazo = this.monta = 0;
    if (listo[id]) this.vestir(listo[id]); else cargar(id).then(o => { if (!this.fin) this.vestir(o); }, () => {});
  }
  // pone la malla, el pelo y los ojos sobre el esqueleto
  vestir(o) {
    this.base = o; this.skin = new THREE.SkinnedMesh(this.lod ? o.lo : o.geo, piel(this.u, o, this.def, false)); this.skin.castShadow = this.skin.receiveShadow = true; const meshes = [this.skin];
    if (o.fur) {
      const g = o.fur, f = this.fur = new THREE.SkinnedMesh(g, piel(this.u, o, this.def, true)); f.receiveShadow = true; meshes.push(f);
      f.onBeforeRender = () => { const n = this.shells || SHELLS; g.instanceCount = this.u.uN.value = min(MAX_SHELLS, this.lod === 0 ? n : this.lod === 1 ? Math.ceil(n * 0.5) : 5); };
    }
    for (const m of meshes) { m.boundingSphere = SPHERE; m.bind(this.skeleton, new THREE.Matrix4()); this.inner.add(m); }
    for (const e of this.def.ojos) for (const s of e.uno ? [1] : [1, -1]) {
      const b = this.bones[e.hueso || 'head'], q = b.userData.p, k = [e.c, e.pw, e.luz, e.comp].join();
      const m = mats[k] ??= Object.assign(new THREE.MeshPhysicalMaterial({ map: e.comp ? null : texturaOjo(e), color: e.comp ? e.c : 0xffffff, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04 }), e.luz && !e.comp ? { emissive: new THREE.Color(0xffffff), emissiveMap: texturaOjo(e), emissiveIntensity: e.luz * 1.5 } : { emissive: new THREE.Color(e.comp ? e.c : 0xffffff), emissiveMap: e.comp ? null : texturaOjo(e), emissiveIntensity: 0.12 });
      const o2 = new THREE.Mesh(bola, m), mira = e.mira ?? 0.35, f = V3(e.n[0] * s, e.n[1], e.n[2]).multiplyScalar(1 - mira).add(V3(0, 0, mira)).normalize(), giro = new THREE.Group();
      giro.position.set(e.p[0] * s - q[0], e.p[1] - q[1], e.p[2] - q[2]); giro.scale.setScalar(e.r); giro.lookAt(giro.position.clone().add(f)); giro.add(o2); b.add(giro); this.extras.push(giro);
      if (!e.comp && this.def.kind !== 'human') { const l = new THREE.Mesh(parpado, mats['p' + e.par] ??= new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...e.par, THREE.SRGBColorSpace), roughness: 0.55, side: THREE.DoubleSide })); l.scale.setScalar(1.05); l.visible = false; giro.add(l); this.lids.push(l); }
    }
  }
  // agranda a los alfas
  crece(k) { this.scale *= k; this.height *= k; this.length *= k; this.inner.scale.setScalar(this.scale); return this; }
  get lista() { return !!this.base; }
  // Detalle según la distancia: 0 cerca, 1 media, 2 lejos
  detail(l) { if (l === this.lod) return; this.lod = l; if (this.skin) this.skin.geometry = l ? this.base.lo : this.base.geo; }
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
      const A = this.aire, P = this.planea, T = this.trepa, E = this.brazo;
      if (A > 0.01) { b.legL.rotation.x -= 0.55 * A * (1 - P); b.shinL.rotation.x += 0.9 * A * (1 - P * 0.6); b.legR.rotation.x += (0.25 + P * 0.15) * A; b.shinR.rotation.x += 0.5 * A; b.armL.rotation.z += 0.35 * A * (1 - P); b.armR.rotation.z -= 0.35 * A * (1 - P); }
      if (P > 0.01) { b.armL.rotation.x = b.armR.rotation.x = -2.9 * P; b.armL.rotation.z = -0.22 * P; b.armR.rotation.z = 0.22 * P; b.foreL.rotation.x = b.foreR.rotation.x = -0.12; b.body.rotation.x += 0.22 * P; }
      if (T > 0.01) { const m = Math.sin(this.t * 6); b.armL.rotation.x = (-2.3 - 0.5 * m) * T; b.armR.rotation.x = (-2.3 + 0.5 * m) * T; b.legL.rotation.x = (-0.7 + 0.45 * m) * T; b.legR.rotation.x = (-0.7 - 0.45 * m) * T; b.shinL.rotation.x = b.shinR.rotation.x = 0.8 * T; b.body.rotation.x += 0.2 * T; }
      if (E > 0.01) { b.armL.rotation.x -= 1.0 * E; b.foreL.rotation.x -= 0.7 * E; b.armL.rotation.y = -0.5 * E; b.body.rotation.x += 0.12 * E; }
      const J = this.monta; if (J > 0.01) { for (const [s, q] of [['L', 1], ['R', -1]]) { b['leg' + s].rotation.set(-1.15 * J, 0, q * 0.62 * J); b['shin' + s].rotation.x = 1.25 * J; b['arm' + s].rotation.x = -0.75 * J; b['arm' + s].rotation.z = q * 0.1; b['fore' + s].rotation.x = -0.55 * J; } b.body.rotation.x = (0.08 + run * 0.2) * J; }
      rot('cape1', 0.05 + w * 0.22 + run * 0.4 * w + Math.sin(t * 1.7) * 0.025); rot('cape2', 0.03 + w * 0.2 + run * 0.35 * w + Math.sin(t * 2.3 + 1) * 0.05 + Math.sin(p * 2) * 0.05 * w);
      b.cape1.rotation.x += this.planea * 0.35 + this.aire * 0.25; return;
    }
    const pose = POSE[this.def.kind], down = min(1, abs(this.inner.rotation.z) / 1.35), bk = t % 4.3, cierre = max(down, bk > 4.08 ? 1 - abs(bk - 4.19) / 0.11 : 0); for (const e of this.lids) { e.visible = cierre > 0.05; e.rotation.x = -1.2 + cierre * 1.75; }
    this.u.uFlashA.value = Math.max(0, this.u.uFlashA.value - dt * 3.2);
    if (pose) return pose(this, { t, p, w, sw, run, lift, rot, down, pos: (n, x, y, z) => { const o = b[n]; o.position.copy(o.userData.r); o.position.x += x; o.position.y += y; o.position.z += z; } });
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
    this.fin = true; this.group.removeFromParent(); this.skin?.material.dispose(); this.fur?.material.dispose();
    this.skeleton.dispose();
  }
}
