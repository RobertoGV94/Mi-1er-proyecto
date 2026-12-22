// El valle: relieve, cielo, agua, pasto, árboles, ruinas y campamento.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SIZE = 360, CELLS = 300, WATER = -1.2;
export const SUN = new THREE.Vector3(0.22, 0.3, -1).normalize();
export const uTime = { value: 0 };
export const uPlayer = { value: new THREE.Vector3() };
// Zonas donde el pasto se aplasta (combates): x, z, radio
export const uClear = { value: new THREE.Vector4(0, 0, 0, 0) };

// ---------- ruido ----------
function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 31; a *= 0.5; }
  return s;
}
export function rng(seed) {
  let s = seed;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- lugares ----------
export const CAMP = { x: 6, z: 78 }, RUINS = { x: 0, z: -92 };
export const PATH = [[2, 92], [6, 78], [-8, 60], [-22, 42], [8, 24], [44, 4], [28, -24], [-16, -44], [-6, -66], [0, -92]];
export const ZONES = [
  { x: 24, z: 54, r: 13, lv: [3, 5], sp: ['rayumo', 'plumbra', 'nutrisco'] },
  { x: -36, z: 66, r: 12, lv: [3, 6], sp: ['nutrisco', 'rayumo', 'gravon'] },
  { x: 30, z: 26, r: 11, lv: [6, 8], sp: ['plumbra', 'gravon', 'rayumo'] },
  { x: 66, z: -18, r: 14, lv: [8, 11], sp: ['gravon', 'lobrumo', 'plumbra'] },
  { x: 4, z: -22, r: 11, lv: [9, 12], sp: ['lobrumo', 'nutrisco', 'rayumo'] },
  { x: -44, z: -46, r: 13, lv: [11, 14], sp: ['lobrumo', 'gravon', 'noctalar'] },
  { x: 24, z: -62, r: 13, lv: [13, 16], sp: ['tempestro', 'noctalar', 'lobrumo'] },
];
const FLATS = [[CAMP.x, CAMP.z, 15], [RUINS.x, RUINS.z, 24], [-22, 42, 10], [44, 4, 11], [-16, -44, 11]];

function pathDist(x, z) {
  let m = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return m;
}
const sunAngle = Math.atan2(SUN.x, -SUN.z);
function gap(x, z) { // hueco en las montañas por donde entra el sol
  const a = Math.atan2(x, -z) - sunAngle;
  return 1 - 0.86 * Math.exp(-(a * a) / 0.07);
}
function base(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.02 + 5, z * 0.02 + 9) - 0.42) * 15 + (fbm(x * 0.09, z * 0.09, 3) - 0.4) * 1.6;
  const lake = Math.hypot((x + 64) * 0.95, z - 8);
  h = mix(-6, h + 1.5, smooth(16, 42, lake + fbm(x * 0.07, z * 0.07, 2) * 7));
  const m = smooth(112, 168, r + fbm(x * 0.03, z * 0.03) * 16);
  const ridge = 1 - Math.abs(fbm(x * 0.028 + 40, z * 0.028) * 2 - 1);
  return h + m * (10 + ridge * ridge * 52) * gap(x, z);
}
const flatH = FLATS.map(([x, z]) => Math.max(1, base(x, z)));
function heightAt(x, z) {
  let h = base(x, z);
  FLATS.forEach(([fx, fz, r], i) => { h = mix(flatH[i], h, smooth(r * 0.6, r * 1.5, Math.hypot(x - fx, z - fz))); });
  return h - 0.18 * (1 - smooth(0.6, 2.4, pathDist(x, z)));
}

const N = CELLS + 1, STEP = SIZE / CELLS;
export const heights = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = heightAt(i * STEP - SIZE / 2, j * STEP - SIZE / 2);

export function groundH(x, z) {
  const fx = Math.min(CELLS - 0.001, Math.max(0, (x + SIZE / 2) / STEP)), fz = Math.min(CELLS - 0.001, Math.max(0, (z + SIZE / 2) / STEP));
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
  return mix(mix(heights[k], heights[k + 1], u), mix(heights[k + N], heights[k + N + 1], u), v);
}
export const slopeAt = (x, z) => Math.hypot(groundH(x + 1, z) - groundH(x - 1, z), groundH(x, z + 1) - groundH(x, z - 1)) / 2;
export function zoneAt(x, z) {
  return ZONES.find(o => Math.hypot(x - o.x, z - o.z) < o.r * (0.8 + 0.35 * noise(x * 0.25, z * 0.25))) || null;
}

const half = new Uint16Array(N * N), mask = new Uint8Array(N * N * 4);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const k = j * N + i, x = i * STEP - SIZE / 2, z = j * STEP - SIZE / 2, h = heights[k];
  half[k] = THREE.DataUtils.toHalfFloat(h);
  const s = slopeAt(x, z), p = 1 - smooth(1, 2.6, pathDist(x, z) + (noise(x * 0.5, z * 0.5) - 0.5) * 1.4);
  let site = 1;
  site *= smooth(4, 7.5, Math.hypot(x - CAMP.x, z - CAMP.z) + noise(x, z) * 2);
  site *= mix(0.25, 1, smooth(12, 20, Math.hypot(x - RUINS.x, z - RUINS.z) + noise(x, z) * 4));
  const dens = (1 - p) * site * (1 - smooth(0.55, 0.95, s)) * smooth(WATER + 0.25, WATER + 1.2, h) * (1 - smooth(16, 24, h));
  mask[k * 4] = zoneAt(x, z) ? 255 : 0;
  mask[k * 4 + 1] = p * 255;
  mask[k * 4 + 2] = dens * 255;
  mask[k * 4 + 3] = 255;
}
export const maskData = mask;
export const heightTex = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType);
heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter; heightTex.needsUpdate = true;
export const maskTex = new THREE.DataTexture(mask, N, N);
maskTex.magFilter = maskTex.minFilter = THREE.LinearFilter; maskTex.needsUpdate = true;

// textura de ruido repetible, base de tierra, roca, nubes y agua
function tileNoise(size) {
  const d = new Uint8Array(size * size * 4);
  const per = (x, y, p, s) => {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const q = (a, b) => hash(((a % p) + p) % p + s, ((b % p) + p) % p + s * 7);
    return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 4; c++) {
    let s = 0, a = 0.5, p = [4, 8, 16, 32][c];
    for (let o = 0; o < 4; o++) { s += a * per(x / size * p, y / size * p, p, c * 50 + o * 11); a *= 0.55; p *= 2; }
    d[(y * size + x) * 4 + c] = Math.min(255, s * 245);
  }
  const t = new THREE.DataTexture(d, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
export const noiseTex = tileNoise(256);

// ---------- niebla dorada hacia el sol, azul al lado contrario ----------
export const HAZE = `
vec3 hazeColor(vec3 d){
  float s=max(dot(normalize(d),vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})),0.);
  return mix(vec3(.23,.25,.36),vec3(1.,.56,.32),.12+.5*pow(s,3.)+.34*pow(s,14.));
}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDir=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogDir;uniform float fogDensity;uniform vec3 fogColor;${HAZE}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fd=length(vFogDir);
  float fh=exp(-max(cameraPosition.y+vFogDir.y-2.,0.)*.022);
  float ff=(1.-exp(-pow(fd*fogDensity,1.35)))*mix(.5,1.,fh);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(vFogDir),clamp(ff,0.,1.));
#endif`;

const SKY = `
uniform sampler2D uNoise;uniform float uTime;
vec3 sky(vec3 d,float detail){
  vec3 sun=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)});
  float y=max(d.y,0.),s=max(dot(d,sun),0.);
  vec3 c=mix(hazeColor(d)*1.05,vec3(.2,.24,.42),smoothstep(0.,.42,y));
  c=mix(c,vec3(.055,.085,.21),smoothstep(.3,1.,y));
  c+=vec3(1.,.42,.14)*pow(s,8.)*.45;
  c+=vec3(1.,.6,.3)*(pow(s,90.)*.9);
  if(detail>.5&&d.y>.015){
    vec2 p=d.xz/(d.y+.16)*.11+uTime*.0009;
    float n=texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).g*.38;
    float n2=texture2D(uNoise,p+sun.xz*.018).r*.62+texture2D(uNoise,(p+sun.xz*.018)*2.7+.3).g*.38;
    float a=smoothstep(.44,.72,n)*smoothstep(.015,.16,d.y);
    float lit=clamp((n-n2)*5.+.45,0.,1.);
    vec3 cc=mix(vec3(.2,.17,.27),mix(vec3(.95,.5,.36),vec3(1.7,.95,.5),pow(s,3.)),lit);
    c=mix(c,cc,a*.82);
    c+=vec3(9.,5.2,2.4)*smoothstep(.99965,.99985,s)*(1.-a*.8);
  }
  return c;
}`;

export function buildSky(scene, renderer) {
  const mat = detail => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uNoise: { value: noiseTex }, uTime },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;${HAZE}${SKY}void main(){vec3 d=normalize(vD);vec3 c=sky(d,${detail});${detail === '1.' ? '' : 'if(d.y<0.)c=mix(c,vec3(.10,.085,.06),smoothstep(0.,-.25,d.y));'}gl_FragColor=vec4(c,1.);}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat('1.'));
  dome.frustumCulled = false; dome.renderOrder = 3; // al final: solo se pinta el cielo que queda a la vista
  scene.add(dome);
  const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat('0.')));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.75;
}

// ---------- terreno ----------
const GROUND = `
uniform sampler2D uNoise,uMask;
vec3 gBump;float gRough;
vec3 groundColor(vec3 w,vec3 n){
  vec4 m=texture2D(uMask,w.xz/${SIZE.toFixed(1)}+.5);
  vec4 a=texture2D(uNoise,w.xz*.021),b=texture2D(uNoise,w.xz*.16),c=texture2D(uNoise,w.xz*.7);
  vec4 rx=texture2D(uNoise,w.zy*vec2(.05,.09)),rz=texture2D(uNoise,w.xy*vec2(.05,.09));
  vec4 r=mix(rx,rz,step(abs(n.x),abs(n.z)));
  float d=b.g*.42+c.b*.36+texture2D(uNoise,w.xz*2.9).b*.24;
  vec3 grass=mix(vec3(.035,.055,.014),vec3(.11,.135,.034),a.r*.7+d*.5);
  vec3 dirt=mix(vec3(.085,.055,.035),vec3(.24,.165,.105),d*1.1);
  float strata=sin(w.y*2.2+r.r*9.)*.5+.5;
  vec3 rock=mix(vec3(.075,.068,.07),vec3(.27,.235,.21),r.g*.75+strata*.22)*(.62+r.b*.7);
  float sl=1.-n.y;
  float rk=smoothstep(.2,.36,sl+(b.r-.5)*.22);
  float sand=1.-smoothstep(${(WATER + 0.2).toFixed(2)},${(WATER + 1.3).toFixed(2)},w.y+(b.g-.5)*.6);
  vec3 col=mix(grass,dirt,clamp(m.g*1.2*step(length(w.xz),178.)-(.5-d)*.7,0.,1.));
  col=mix(col,dirt*vec3(.75,.72,.7),sand);
  col=mix(col,rock,rk);
  float sn=smoothstep(27.,40.,w.y+(a.g-.5)*22.)*(1.-smoothstep(.34,.55,sl));
  col=mix(col,vec3(.72,.74,.82),sn);
  gRough=mix(.95,.5,sand*.8);
  gBump=vec3((c.r-.5)+(r.g-.5)*rk*2.2+(b.b-.5),0.,(c.g-.5)+(r.b-.5)*rk*2.2+(b.a-.5))*mix(.55,.12,sn);
  return col;
}`;
function groundMaterial(far) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: noiseTex }; s.uniforms.uMask = { value: maskTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;' + GROUND)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=groundColor(vW,normalize(vWN));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+mat3(viewMatrix)*gBump*${far ? '.9' : '.8'});`);
  };
  m.customProgramCacheKey = () => 'ground' + far;
  return m;
}
export function buildTerrain(scene) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heights[i]);
  g.computeVertexNormals();
  // en parcelas, para no dibujar las que quedan fuera de cámara
  const C = 50, all = g.index.array, mat = groundMaterial(false), v = new THREE.Vector3();
  for (let cj = 0; cj < CELLS; cj += C) for (let ci = 0; ci < CELLS; ci += C) {
    const o = new THREE.BufferGeometry(), ix = new Uint32Array(C * C * 6), box = new THREE.Box3();
    for (let j = 0; j < C; j++) ix.set(all.subarray(((cj + j) * CELLS + ci) * 6, ((cj + j) * CELLS + ci + C) * 6), j * C * 6);
    Object.assign(o.attributes, g.attributes); o.setIndex(new THREE.BufferAttribute(ix, 1));
    for (const i of ix) box.expandByPoint(v.fromBufferAttribute(p, i));
    o.boundingBox = box; o.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const t = new THREE.Mesh(o, mat); t.receiveShadow = true; t.renderOrder = 2; scene.add(t);
  }
  // cordillera lejana
  const fg = new THREE.RingGeometry(150, 900, 200, 34).rotateX(-Math.PI / 2), q = fg.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z);
    const rd = 1 - Math.abs(fbm(x * 0.0085 + 8, z * 0.0085 + 3, 5) * 2 - 1);
    q.setY(i, -22 + smooth(155, 420, r) * (40 + Math.pow(rd, 2.6) * 230) * gap(x, z));
  }
  fg.computeVertexNormals();
  const far = new THREE.Mesh(fg, groundMaterial(true)); far.renderOrder = 2; scene.add(far);
}

// ---------- agua ----------
export function buildWater(scene) {
  const m = new THREE.ShaderMaterial({
    transparent: true, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: noiseTex }, uTime, uH: { value: heightTex } },
    vertexShader: `varying vec3 vW;${'\n'}#include <fog_pars_vertex>
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vW;uniform sampler2D uH;
      #include <fog_pars_fragment>
      ${SKY}
      void main(){
        vec2 p=vW.xz;
        vec3 a=texture2D(uNoise,p*.035+uTime*vec2(.008,.004)).rgb+texture2D(uNoise,p*.09-uTime*vec2(.006,.011)).gbr-1.;
        vec3 n=normalize(vec3(a.x*.22,1.,a.y*.22));
        vec3 v=normalize(vW-cameraPosition);
        vec3 r=reflect(v,n);r.y=abs(r.y);
        float f=.03+.97*pow(1.-clamp(dot(-v,n),0.,1.),5.);
        float depth=${WATER.toFixed(2)}-texture2D(uH,p/${SIZE.toFixed(1)}+.5).r;
        vec3 deep=mix(vec3(.05,.085,.08),vec3(.008,.026,.04),smoothstep(0.,3.,depth));
        vec3 c=mix(deep,sky(r,1.),clamp(f*1.1,0.,1.));
        float foam=smoothstep(.34,.0,depth+a.z*.22);
        c=mix(c,vec3(.75,.6,.52),foam*.55);
        gl_FragColor=vec4(c,clamp(smoothstep(-.02,.9,depth)*.55+f+.35,0.,1.)*smoothstep(-.03,.1,depth));
        #include <fog_fragment>
      }`,
  });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), m);
  w.position.set(-64, WATER, 8); scene.add(w);
}

// ---------- pasto (sigue al jugador) ----------
const TILES = 7;
export function buildGrass(scene, count, patch) {
  const blade = (verts, index) => {
    const g = new THREE.InstancedBufferGeometry(), n = verts.length;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    g.setIndex(index); return g;
  };
  const near = () => blade([-1, 0, 0, 1, 0, 0, -0.8, 0.4, 0, 0.8, 0.4, 0, -0.5, 0.75, 0, 0.5, 0.75, 0, 0, 1, 0], [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
  const far = () => blade([-1, 0, 0, 1, 0, 0, -0.5, 0.75, 0, 0.5, 0.75, 0, 0, 1, 0], [0, 1, 2, 2, 1, 3, 2, 3, 4]);
  // las hojas se reparten en parcelas para dibujar solo las que ve la cámara
  const tiles = Array.from({ length: TILES * TILES }, (_, i) => ({ cx: (i % TILES + 0.5) / TILES * patch, cz: ((i / TILES | 0) + 0.5) / TILES * patch, o: [], ids: [] })), r = rng(7);
  for (let i = 0; i < count; i++) { const a = r(), b = r(), t = tiles[Math.floor(b * TILES) * TILES + Math.floor(a * TILES)]; t.o.push(a, b, r(), r()); t.ids.push(i); }
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uH: { value: heightTex }, uMask: { value: maskTex }, uNoise: { value: noiseTex }, uTime, uPlayer, uClear });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aO;uniform sampler2D uH,uMask,uNoise;uniform float uTime;uniform vec3 uPlayer;uniform vec4 uClear;
      varying vec3 vC;varying float vT;`)
      .replace('#include <begin_vertex>', `
      vec2 c=uPlayer.xz,q=mod(aO.xy*${patch.toFixed(1)}-c+${(patch / 2).toFixed(1)},${patch.toFixed(1)})-${(patch / 2).toFixed(1)}+c;
      vec2 uvh=(q/${SIZE.toFixed(1)}+.5)*${(CELLS / N).toFixed(6)}+${(0.5 / N).toFixed(6)};
      vec4 mk=texture2D(uMask,uvh);
      float tall=smoothstep(.35,.6,mk.r),dist=length(q-c);
      float clump=texture2D(uNoise,q*.03).g;
      float hgt=mix(.24+.42*aO.z*(.5+clump),.78+.66*aO.z,tall)*smoothstep(.08,.5,mk.b-aO.w*.35);
      hgt*=1.-smoothstep(${(patch * 0.36).toFixed(1)},${(patch * 0.5).toFixed(1)},dist);
      hgt*=mix(1.,smoothstep(uClear.z*.55,uClear.z,distance(q,uClear.xy)),uClear.w);
      float t=position.y,an=aO.w*6.283,wd=(.010+.011*aO.z)*(1.+dist*.055)*mix(1.,1.25,tall);
      float gust=texture2D(uNoise,q*.012-uTime*.03).r;
      vec2 lean=vec2(cos(an*3.),sin(an*3.))*.28+vec2(.5,.22)*(gust-.32)*1.5+sin(uTime*2.4+aO.x*40.)*.05;
      vec2 away=q-c;float pd=length(away);
      lean+=away/max(pd,.05)*1.1*(1.-smoothstep(.25,1.0,pd));
      float head=step(.965,fract(aO.w*37.))*step(.7,t)*(1.-tall);
      float seed=tall*step(.55,fract(aO.w*17.))*smoothstep(.6,.8,t);
      vec3 transformed=vec3(q.x,texture2D(uH,uvh).r-.03,q.y);
      transformed.xz+=vec2(cos(an),sin(an))*position.x*wd*(1.+head*2.5+seed*1.3)+lean*t*t*hgt*.62;
      transformed.y+=t*hgt*(1.-.12*dot(lean,lean));
      vT=t;
      vec3 lo=vec3(.018,.034,.007),hi=mix(vec3(.1,.185,.035),vec3(.27,.27,.07),clump*.9+aO.z*.25-.15);
      hi=mix(hi,vec3(.44,.25,.13),tall*(.35+seed*.5));
      vC=mix(lo,hi,t);
      vC=mix(vC,mix(vec3(.75,.68,.8),vec3(.6,.12,.2),step(.5,aO.x)),head);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vT;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vC;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_FOG
      float back=pow(max(dot(normalize(vFogDir),vec3(${SUN.x.toFixed(3)},${SUN.y.toFixed(3)},${SUN.z.toFixed(3)})),0.),3.);
      totalEmissiveRadiance+=vC*vec3(2.6,1.5,.6)*back*vT*vT*.8;
      #endif`);
  };
  for (const t of tiles) {
    const aO = new THREE.InstancedBufferAttribute(new Float32Array(t.o), 4); t.o = null; t.near = near(); t.far = far(); t.near.setAttribute('aO', aO); t.far.setAttribute('aO', aO);
    t.mesh = new THREE.Mesh(t.near, m); t.mesh.frustumCulled = false; t.mesh.receiveShadow = true; scene.add(t.mesh);
  }
  const s = new THREE.Sphere(new THREE.Vector3(), 0), half = patch / 2, e = half / TILES, wrap = (a, c) => ((a - c + half) % patch + patch) % patch - half;
  return {
    setCount(n) { for (const t of tiles) { let k = t.ids.findIndex(i => i >= n); if (k < 0) k = t.ids.length; t.near.instanceCount = t.far.instanceCount = k; } },
    // mismo reacomodo que hace el sombreador: cada parcela da la vuelta alrededor del jugador
    cull(frustum, eye, lod) {
      const c = uPlayer.value;
      for (const t of tiles) {
        const dx = wrap(t.cx, c.x), dz = wrap(t.cz, c.z); let near = 1e9;
        for (const x of Math.abs(dx) + e > half ? [dx, dx - Math.sign(dx) * patch] : [dx]) for (const z of Math.abs(dz) + e > half ? [dz, dz - Math.sign(dz) * patch] : [dz]) {
          if (Math.hypot(Math.max(0, Math.abs(x) - e), Math.max(0, Math.abs(z) - e)) >= half) continue;
          s.center.set(c.x + x, groundH(c.x + x, c.z + z) + 0.6, c.z + z); s.radius = e * 1.4143 + 3;
          if (frustum.intersectsSphere(s)) near = Math.min(near, Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - e * 1.4143);
        }
        t.mesh.visible = near < 1e9; t.mesh.geometry = near < 13 * lod ? t.near : t.far; t.mesh.renderOrder = 0.1 + Math.max(0, near) * 0.001;
      }
    },
  };
}

// ---------- plantas y rocas repetidas: solo se mandan las que se ven o dan sombra a la vista ----------
const herds = [];
class Herd {
  // parts: [{ near, far, mat, shadow }], list: [x, y, z, escala, giro], sphere: [altura, radio] sin escala
  constructor(scene, parts, list, [sy, sr], lodDist) {
    this.n = list.length; this.lodDist = lodDist; this.src = new Float32Array(this.n * 16); this.c = new Float32Array(this.n * 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    list.forEach(([x, y, z, s, a], i) => { m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s, s)).toArray(this.src, i * 16); this.c.set([x, y + sy * s, z, sr * s], i * 4); });
    const mesh = (geo, mat) => { const o = new THREE.InstancedMesh(geo, mat, this.n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.count = 0; o.renderOrder = 0.5; scene.add(o); return { o, ids: [] }; };
    this.near = []; this.far = []; this.shade = [];
    for (const p of parts) {
      const a = mesh(p.near, p.mat); a.o.receiveShadow = true; this.near.push(a);
      const b = mesh(p.far || p.near, p.mat); b.o.receiveShadow = true; this.far.push(b);
      // malla que solo existe para la sombra: en la imagen dibuja cero copias
      const s = mesh(p.near, p.mat); s.o.castShadow = true; s.o.onBeforeShadow = () => { s.o.count = s.ids.length; }; s.o.onBeforeRender = () => { s.o.count = 0; }; this.shade.push(s);
    }
  }
  fill(list, ids, shade) {
    for (const p of list) {
      if (!shade) p.o.count = ids.length;
      if (ids.length === p.ids.length && ids.every((v, k) => v === p.ids[k])) continue;
      p.ids = ids; const d = p.o.instanceMatrix; ids.forEach((v, k) => { for (let a = 0; a < 16; a++) d.array[k * 16 + a] = this.src[v * 16 + a]; });
      d.clearUpdateRanges(); d.addUpdateRange(0, ids.length * 16); d.needsUpdate = true;
    }
  }
  cull(frustum, eye, light, lod) {
    const near = [], far = [], shade = [], c = this.c, s = Herd.s, L = this.lodDist * lod;
    for (let i = 0; i < this.n; i++) {
      s.center.fromArray(c, i * 4); s.radius = c[i * 4 + 3];
      if (light(s)) shade.push(i);
      if (frustum.intersectsSphere(s)) { const d = s.center.distanceTo(eye); (d < L ? near : far).push([d, i]); }
    }
    const order = l => l.sort((a, b) => a[0] - b[0]).map(q => q[1]); // de cerca a lejos: lo tapado no se pinta
    this.fill(this.near, order(near)); this.fill(this.far, order(far)); this.fill(this.shade, shade, true);
  }
}
Herd.s = new THREE.Sphere();

// Elige qué dibujar en este cuadro. half: medio lado de la zona con sombra.
const F = new THREE.Frustum(), PV = new THREE.Matrix4(), LX = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), LY = SUN.clone().cross(LX), LD = new THREE.Vector3();
export function cull(cam, grass, target, half, lod) {
  F.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const light = s => { LD.copy(s.center).sub(target); const z = LD.dot(SUN); return Math.abs(LD.dot(LX)) < half + s.radius && Math.abs(LD.dot(LY)) < half + s.radius && z < 89 + s.radius && z > -80 - s.radius; };
  grass.cull(F, cam.position, lod); for (const h of herds) h.cull(F, cam.position, light, lod);
}

// ---------- árboles y rocas ----------
function branchTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), r = rng(kind === 'pino' ? 3 : 9);
  if (kind === 'pino') {
    x.lineCap = 'round';
    x.strokeStyle = '#3a2a1c'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 20); x.stroke();
    for (let i = 0; i < 1500; i++) {
      const t = r(), y = 250 - t * 235, w = (1 - t) * 108 + 14, side = r() < 0.5 ? -1 : 1, l = w * (0.35 + r() * 0.65), g = 70 + r() * 70;
      x.strokeStyle = `rgb(${g * 0.55 | 0},${g * 0.82 | 0},${g * 0.42 | 0})`; x.lineWidth = 1.6 + r();
      const x0 = 128 + side * r() * l * 0.55, y0 = y + r() * 8;
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + side * (12 + r() * 22), y0 - 12 - r() * 20); x.stroke();
    }
  } else for (let i = 0; i < 300; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 104, g = 0.55 + r() * 0.45;
    x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * 6.28);
    x.fillStyle = `rgb(${255 * g | 0},${(150 + r() * 50) * g | 0},${70 * g | 0})`;
    x.beginPath(); x.ellipse(0, 0, 13, 6.5, 0, 0, 6.28); x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function card(w, h, m, normal) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed(); g.translate(0, h / 2, 0); g.applyMatrix4(m);
  const n = g.attributes.normal, p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) { normal(v.fromBufferAttribute(p, i)); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
export function stoneMaterial(color = 0x8a8078, scale = 0.45) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 ww=vec4(transformed,1.);vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
      ww=instanceMatrix*ww;nn=mat3(instanceMatrix)*nn;
      #endif
      vW=(modelMatrix*ww).xyz;vWN=mat3(modelMatrix)*nn;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;uniform sampler2D uNoise;vec3 sB;')
      .replace('#include <color_fragment>', `
      vec3 an=pow(abs(normalize(vWN)),vec3(4.));an/=an.x+an.y+an.z;
      vec4 q=texture2D(uNoise,vW.zy*${scale.toFixed(3)})*an.x+texture2D(uNoise,vW.xz*${scale.toFixed(3)})*an.y+texture2D(uNoise,vW.xy*${scale.toFixed(3)})*an.z;
      vec4 q2=texture2D(uNoise,vW.zy*${(scale * 4).toFixed(3)})*an.x+texture2D(uNoise,vW.xz*${(scale * 4).toFixed(3)})*an.y+texture2D(uNoise,vW.xy*${(scale * 4).toFixed(3)})*an.z;
      diffuseColor.rgb*=.35+.75*q.g+.35*(q2.b-.4);
      float moss=smoothstep(.45,.75,normalize(vWN).y*.6+q.r*.6);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.085,.025)*(.6+q2.g),moss*.8);
      sB=vec3(q.r-.5+q2.r-.5,q.g-.5,q.b-.5+q2.b-.5);`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+mat3(viewMatrix)*sB*1.1);');
  };
  m.customProgramCacheKey = () => 'stone' + scale;
  return m;
}
export function rockGeo(seed, detail = 3) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 0.72 + 0.5 * fbm(v.x * 1.4 + seed * 9 + v.z, v.y * 1.4 + seed * 3 - v.z * 0.6, 3);
    const c = Math.round(v.x * 1.7 + seed) * 0.05; k += c * 0.6;
    p.setXYZ(i, v.x * k, v.y * k * 0.78, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

export const colliders = []; // {x,z,r}
export function buildNature(scene) {
  const r = rng(42), spots = { pino: [], otono: [], roca: [] };
  const free = (x, z, d) => pathDist(x, z) > d && !ZONES.some(o => Math.hypot(x - o.x, z - o.z) < o.r + 1) && !FLATS.some(f => Math.hypot(x - f[0], z - f[1]) < f[2] * 1.05) && groundH(x, z) > WATER + 0.9;
  for (let i = 0; i < 5200; i++) {
    const x = (r() - 0.5) * 300, z = (r() - 0.5) * 300, R = Math.hypot(x, z), h = groundH(x, z);
    if (!free(x, z, 4.2) || slopeAt(x, z) > 0.95 || h > 24) continue;
    const forest = fbm(x * 0.022 + 60, z * 0.022 + 60, 3) + smooth(75, 115, R) * 0.22;
    if (forest < 0.5 || r() > 0.55) continue;
    const kind = fbm(x * 0.03 + 9, z * 0.03, 2) > 0.44 || h > 12 ? 'pino' : 'otono';
    if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < 3)) continue;
    colliders.push({ x, z, r: 0.45 });
    spots[kind].push([x, h, z, 0.75 + r() * 0.75, r() * 6.28]);
  }
  for (let i = 0; i < 700; i++) {
    const x = (r() - 0.5) * 270, z = (r() - 0.5) * 270;
    if (!free(x, z, 3)) continue;
    if (pathDist(x, z) < 2.6 || zoneAt(x, z)) continue;
    const s = 0.25 + Math.pow(r(), 4) * 2.4;
    if (s > 0.7) colliders.push({ x, z, r: s * 0.85 });
    spots.roca.push([x, groundH(x, z) - s * 0.15, z, s, r() * 6.28]);
  }
  const bark = stoneMaterial(0x5a4030, 0.9);
  const leafMat = (map, color, sway) => {
    const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*.4+instanceMatrix[3].z*.3;transformed.x+=sin(uTime*1.3+ph+position.y)*${sway}*position.y*.012;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', `
        #ifdef USE_FOG
        float back=pow(max(dot(normalize(vFogDir),vec3(${SUN.x.toFixed(3)},${SUN.y.toFixed(3)},${SUN.z.toFixed(3)})),0.),4.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.5,.8,.35)*back*.7;
        #endif`);
    };
    m.customProgramCacheKey = () => 'leaf' + sway;
    return m;
  };
  const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const mat4 = (px, py, pz, rx, ry, rz, order = 'YXZ') => M.compose(V.set(px, py, pz), Q.setFromEuler(E.set(rx, ry, rz, order)), S.set(1, 1, 1)).clone();
  const herd = (parts, list, sphere, lodDist) => herds.push(new Herd(scene, parts, list, sphere, lodDist));
  // pino
  {
    const cards = [], few = [], q = rng(5);
    for (let l = 0; l < 23; l++) {
      const t = l / 22, y = 1.3 + t * 7.6, len = (1 - t) * 2.35 + 0.45, n = 7 - (t * 3 | 0);
      for (let k = 0; k < n; k++) {
        const a = k / n * 6.283 + l * 1.7 + q() * 0.5;
        const M4 = mat4(0, y + q() * 0.2, 0, 1.75 - t * 0.75 + q() * 0.2, a, 0), nor = v => { v.y = (v.y - y) * 0.7 + 0.75; v.normalize(); };
        cards.push(card(len * 1.05, len, M4, nor)); if ((k + l) % 2 === 0) few.push(card(len * 1.6, len * 1.04, M4, nor)); // de lejos: la mitad de ramas, más anchas
      }
    }
    herd([{ near: mergeGeometries(cards), far: mergeGeometries(few), mat: leafMat(branchTexture('pino'), 0x8fa07a, '1.') },
      { near: new THREE.CylinderGeometry(0.05, 0.24, 8.4, 8).translate(0, 4.1, 0), far: new THREE.CylinderGeometry(0.05, 0.24, 8.4, 5, 1, true).translate(0, 4.1, 0), mat: bark }], spots.pino, [4.7, 5.6], 42);
  }
  // árbol de otoño
  {
    const cards = [], few = [], q = rng(8), trunk = [new THREE.CylinderGeometry(0.13, 0.27, 3, 9).translate(0, 1.4, 0)];
    const blobs = [[0, 5, 0, 1.7], [1.3, 4.2, 0.4, 1.25], [-1.2, 4.3, -0.5, 1.3], [0.2, 4, -1.3, 1.2], [-0.2, 4.1, 1.3, 1.2]];
    blobs.forEach(([x, y, z, R]) => {
      const dir = new THREE.Vector3(x, y - 2.5, z), L = dir.length();
      trunk.push(new THREE.CylinderGeometry(0.03, 0.11, L, 6).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate(0, 2.4, 0));
      for (let i = 0; i < 30; i++) {
        const u = q() * 2 - 1, a = q() * 6.283, s = Math.sqrt(1 - u * u), rr = R * (0.55 + q() * 0.45);
        const M4 = mat4(x + s * Math.cos(a) * rr, y - 0.6 + u * rr * 0.8, z + s * Math.sin(a) * rr, q() * 3, q() * 6, q() * 3), nor = v => { v.set(v.x, v.y - 3.6, v.z).normalize(); };
        cards.push(card(1.35, 1.35, M4, nor)); if (i % 2 === 0) few.push(card(1.85, 1.85, M4, nor));
      }
    });
    herd([{ near: mergeGeometries(cards), far: mergeGeometries(few), mat: leafMat(branchTexture('hoja'), 0xb0714a, '1.6') }, { near: mergeGeometries(trunk), mat: bark }], spots.otono, [3.6, 4.6], 42);
  }
  const rock = stoneMaterial(0x8d857e, 0.5);
  [0, 1, 2].forEach(k => herd([{ near: rockGeo(k + 1), far: rockGeo(k + 1, 1), mat: rock }], spots.roca.filter((_, i) => i % 3 === k), [0, 1.4], 38));
}

// ---------- ruinas, campamento ----------
export function buildSites(scene) {
  const stone = stoneMaterial(0xa39684, 0.4), wood = stoneMaterial(0x6b4a30, 1.1), r = rng(11), fixed = [];
  const add = (geo, mat, x, y, z, ry = 0, rx = 0, rz = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.castShadow = m.receiveShadow = true; parent.add(m); fixed.push(m); return m;
  };
  const rough = (g, k = 0.05) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (noise(x * 3 + z * 5 + 9, y * 3 + 4) - 0.5) * k; p.setXYZ(i, x + n, y + n, z + n * 1.3); }
    g.computeVertexNormals(); return g;
  };
  const y0 = groundH(RUINS.x, RUINS.z);
  add(rough(new THREE.CylinderGeometry(9.5, 10.2, 0.5, 48, 2), 0.12), stone, RUINS.x, y0 - 0.02, RUINS.z);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283 + 0.26, R = 12.2, x = RUINS.x + Math.sin(a) * R, z = RUINS.z + Math.cos(a) * R;
    if (Math.abs(x) < 3.4) continue;
    const h = i % 3 === 0 ? 2.2 + r() * 1.5 : 5.6, gy = groundH(x, z);
    add(rough(new THREE.CylinderGeometry(0.52, 0.62, h, 18, 14), 0.12), stone, x, gy + h / 2, z, r() * 6);
    add(rough(new THREE.BoxGeometry(1.7, 0.45, 1.7, 4, 2, 4), 0.1), stone, x, gy + 0.2, z, a);
    if (h > 5) {
      add(rough(new THREE.BoxGeometry(1.5, 0.4, 1.5, 4, 2, 4), 0.1), stone, x, gy + h + 0.15, z, a);
      const a2 = a + 0.26, X = RUINS.x + Math.sin(a2) * R, Z = RUINS.z + Math.cos(a2) * R;
      if ((i + 1) % 3) add(rough(new THREE.BoxGeometry(6.4, 0.75, 1.1, 14, 3, 3), 0.18), stone, X, gy + h + 0.72, Z, a2);
    } else add(rough(new THREE.CylinderGeometry(0.5, 0.52, 2.6, 16, 6), 0.14), stone, x + 1.8, gy + 0.45, z + 0.8, r() * 6, 0, 1.57);
    colliders.push({ x, z, r: 0.85 });
  }
  // portal de entrada con sello luminoso
  const gz = RUINS.z + 15.5, gy = groundH(0, gz);
  [-2.6, 2.6].forEach(x => { add(rough(new THREE.BoxGeometry(1.3, 6, 1.5, 5, 16, 5), 0.16), stone, x, gy + 2.9, gz); colliders.push({ x, z: gz, r: 1 }); });
  const arch = new THREE.TorusGeometry(2.6, 0.68, 10, 26, Math.PI); add(rough(arch, 0.16), stone, 0, gy + 5.7, gz);
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.6), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime, uNoise: { value: noiseTex }, uA: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float uTime,uA;uniform sampler2D uNoise;void main(){vec2 p=(u-.5)*vec2(4.4,7.6);
      float n=texture2D(uNoise,p*.09+vec2(0,-uTime*.03)).g,r=length(p-vec2(0,.2));
      float g=smoothstep(.09,.0,abs(r-1.5))+smoothstep(.05,.0,abs(r-1.15))+smoothstep(.05,0.,abs(sin(atan(p.y-.2,p.x)*4.+uTime*.3))*r)*step(r,1.5)*step(.4,r);
      float e=smoothstep(.5,.35,abs(u.x-.5))*smoothstep(0.,.1,u.y);
      gl_FragColor=vec4(vec3(.35,.85,1.)*(g*1.6+pow(n,2.)*.9),(g+n*.7)*e*uA);}`,
  }));
  seal.position.set(0, gy + 3.6, gz); scene.add(seal);

  // campamento
  const cy = groundH(CAMP.x, CAMP.z);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; const s = add(rockGeo(i + 20, 2), stone, CAMP.x + Math.cos(a) * 0.75, cy + 0.05, CAMP.z + Math.sin(a) * 0.75, a); s.scale.setScalar(0.2); }
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.05, 0.07, 0.95, 7).translate(0, 0.42, 0), wood, CAMP.x, cy, CAMP.z, i * 1.256, 0.75);
  [[-2.3, 0.4, 0.3], [0.6, -2.4, 1.7]].forEach(([x, z, a]) => add(rough(new THREE.CylinderGeometry(0.25, 0.28, 2.1, 10, 6), 0.08), wood, CAMP.x + x, cy + 0.2, CAMP.z + z, a, 1.57));
  const cloth = new THREE.MeshStandardMaterial({ color: 0x6d3a2b, roughness: 1, side: THREE.DoubleSide });
  const tent = new THREE.BufferGeometry(), T = [];
  const rows = 14, cols = 16;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const v = (a, b) => { const t = a / rows, w = b / cols; return [side * t * 1.65, 2.35 * (1 - t) - Math.sin(t * 3.14) * 0.18 - Math.sin(w * 3.14) * 0.14 * (1 - t), (w - 0.5) * 3.8]; };
    T.push(...v(i, j), ...v(i + 1, j), ...v(i, j + 1), ...v(i, j + 1), ...v(i + 1, j), ...v(i + 1, j + 1));
  }
  tent.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); tent.computeVertexNormals();
  add(tent, cloth, CAMP.x + 5.2, groundH(CAMP.x + 5.2, CAMP.z + 1) - 0.05, CAMP.z + 1, 0.45);
  [-1.85, 1.85].forEach(k => add(new THREE.CylinderGeometry(0.04, 0.05, 2.5, 7), wood, CAMP.x + 5.2 + Math.sin(0.45) * k, groundH(CAMP.x + 5.2, CAMP.z + 1) + 1.2, CAMP.z + 1 + Math.cos(0.45) * k));
  colliders.push({ x: CAMP.x, z: CAMP.z, r: 0.95 }, { x: CAMP.x + 5.2, z: CAMP.z + 1, r: 1.9 });
  const fire = new THREE.PointLight(0xff7a2a, 30, 16, 1.8); fire.position.set(CAMP.x, cy + 1, CAMP.z); scene.add(fire);
  // todo lo fijo del mismo material y lugar se junta en una sola malla
  const groups = new Map();
  for (const m of fixed) {
    const key = m.material.uuid + (m.position.z < 0), g = new THREE.BufferGeometry(), a = m.geometry.attributes;
    g.setAttribute('position', a.position.clone()); g.setAttribute('normal', a.normal.clone()); g.setIndex(m.geometry.index ? [...m.geometry.index.array] : Array.from({ length: a.position.count }, (_, i) => i));
    m.updateMatrix(); g.applyMatrix4(m.matrix); m.removeFromParent();
    if (!groups.has(key)) groups.set(key, { mat: m.material, list: [] }); groups.get(key).list.push(g);
  }
  for (const { mat, list } of groups.values()) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; scene.add(m); }
  return { seal, fire, fireY: cy };
}

// motas doradas en el aire
export function buildMotes(scene, n = 260) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), r = rng(77);
  for (let i = 0; i < n * 3; i++) a[i] = r();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uPlayer },
    vertexShader: `uniform float uTime;uniform vec3 uPlayer;varying float a;void main(){vec3 q=position*vec3(36.,7.,36.)+vec3(sin(uTime*.3+position.y*20.)*1.5+uTime*.25,sin(uTime*.4+position.x*30.),cos(uTime*.25+position.z*20.));
      q=mod(q-uPlayer+vec3(18.,1.,18.),vec3(36.,7.,36.))-vec3(18.,1.,18.)+uPlayer;vec4 m=viewMatrix*vec4(q,1.);a=.5+.5*sin(uTime*1.5+position.x*60.);
      gl_PointSize=clamp(46./-m.z,1.,7.);gl_Position=projectionMatrix*m;}`,
    fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.6,.95,.45,smoothstep(.5,.0,d)*a*.55);}',
  }));
  p.frustumCulled = false; scene.add(p);
}
