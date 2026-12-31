// El valle: relieve, cielo, agua, pasto, árboles, ruinas y campamento.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COSAS, SUELO } from './modelos.js';

export const SIZE = 360, CELLS = 300, WATER = -1.2;
export const SUN = new THREE.Vector3(-0.66, 0.6, 0.3).normalize();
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
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- lugares ----------
export const CAMP = { x: 6, z: 78 }, RUINS = { x: 0, z: -92 }, VIEWPOINT = { x: 27, z: 101 };
export const PATH = [[2, 92], [6, 78], [-8, 60], [-22, 42], [8, 24], [44, 4], [28, -24], [-16, -44], [-6, -66], [0, -92]];
export const ZONES = [
  { x: 24, z: 54, r: 13, lv: [3, 5], sp: ['rayumo', 'plumbra', 'nutrisco', 'ranueno'] },
  { x: -36, z: 66, r: 12, lv: [3, 6], sp: ['nutrisco', 'ranueno', 'gravon', 'caracuarzo'] },
  { x: 30, z: 26, r: 11, lv: [6, 8], sp: ['plumbra', 'polvela', 'lianza', 'rayumo'] },
  { x: 66, z: -18, r: 14, lv: [8, 11], sp: ['gravon', 'escorzal', 'lobrumo', 'polvela'] },
  { x: 4, z: -22, r: 11, lv: [9, 12], sp: ['segalia', 'lianza', 'lobrumo', 'nutrisco'] },
  { x: -44, z: -46, r: 13, lv: [11, 14], sp: ['brumedusa', 'noctalar', 'escorzal', 'lobrumo'] },
  { x: 24, z: -62, r: 13, lv: [13, 16], sp: ['tempestro', 'noctalar', 'segalia', 'brumedusa'] },
];
// Lugares por descubrir. Forman una cadena: desde cada uno se alcanza a ver el siguiente.
// suelos altos a los que se llega trepando: x, z, radio y altura sobre el terreno
export const PISOS = [{ x: 51, z: 45, r: 2.1, alto: 7.5, n: 'Atalaya del Halcón' }];
export const LUGARES = [
  { id: 'mirador', n: 'Mirador Rojo', x: 27, z: 101, r: 8, t: 'Desde aquí se ve todo el valle: la torre, el arco y, al fondo, el alcázar.' },
  { id: 'atalaya', n: 'Atalaya del Halcón', x: 51, z: 45, r: 9, t: 'La almenara sigue encendida, aunque nadie recuerda quién la cuida.' },
  { id: 'circulo', n: 'Círculo de los Susurros', x: -46, z: 50, r: 8, t: 'Las espirales brillan más cuando una criatura se acerca.' },
  { id: 'puerta', n: 'Puerta del Viento', x: 26, z: 14, r: 7, t: 'El viento talló este arco. Los viajeros cruzan por debajo para tener buen camino.' },
  { id: 'gigante', n: 'Costillar del Gigante', x: 6, z: -34, r: 9, t: 'Una criatura tan grande que el camino pasa por dentro de sus costillas.' },
  { id: 'templo', n: 'Templo Hundido', x: 60, z: -48, r: 9, t: 'Las columnas miran al este, hacia el primer amanecer.' },
];
// piezas grandes: [modelo, x, z, giro, escala, choques en medidas del modelo [x, z, radio]]
const PIEZAS = [
  ['torre', 51, 45, 2.81, 12.5, [[0, 0, 0.26]]],
  ['arco', 26, 14, Math.atan2(36, -20), 5.6, [[-0.98, 0, 0.36], [1.02, 0, 0.36], [-1.33, 0.2, 0.3], [1.4, -0.2, 0.3]]],
  ['costillar', 6, -34, Math.atan2(-44, -20), 13, [...Array(7)].flatMap((_, i) => { const t = (i + 0.6) / 7.5, w = (0.24 + 0.12 * Math.sin(t * 2.83 + 0.2)) * 1.02, z = -0.55 + 1.2 * t; return i === 5 ? [[w, z, 0.035]] : [[w, z, 0.035], [-w, z, 0.035]]; })],
  ['craneo', -9, -30.5, 3.6, 5.5, [[0, -0.15, 0.3], [0, 0.35, 0.18], [0.5, -0.1, 0.12], [-0.5, -0.1, 0.12]]],
  ['risco', -7, 17, 0.4, 5.5, [[0, 0, 0.62], [0.5, 0.1, 0.3]]], ['risco', 60, 16, 2.1, 6.5, [[0, 0, 0.62], [0.5, 0.1, 0.3]]], ['risco', -38, -20, 3.3, 7.5, [[0, 0, 0.62], [0.5, 0.1, 0.3]]], ['risco', 42, -42, 1.2, 6, [[0, 0, 0.62], [0.5, 0.1, 0.3]]], ['risco', -30, -72, 5.1, 7, [[0, 0, 0.62], [0.5, 0.1, 0.3]]], ['risco', -30, 88, 0.2, 5.5, [[0, 0, 0.62], [0.5, 0.1, 0.3]]],
  ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * 6.283 + 0.3; return ['menhir', -46 + Math.sin(a) * 4.6, 50 + Math.cos(a) * 4.6, a + Math.PI, 1.5 + (i * 37 % 10) * 0.05, [[0, 0, 0.3]]]; }),
  ['menhir', 15, 88, -0.6, 1.3, [[0, 0, 0.3]]], ['menhir', -13, 53, 0.5, 1.3, [[0, 0, 0.3]]], ['menhir', 37, -14, 0.2, 1.35, [[0, 0, 0.3]]], ['menhir', -14, -55, 0.4, 1.35, [[0, 0, 0.3]]],
  ...[-1.5, -0.5, 0.5, 1.5].flatMap(i => [1, -1].map(s => [(i * 2 + s + 6) % 3 < 1 ? 'columna_rota' : 'columna', 60 + i * 3.4, -48 + s * 3.6, i * 1.7, 9, [[0, 0, 0.09]]])),
  ['muro', 53, -53, 0.5, 4.2, [[-0.45, 0, 0.3], [0, 0, 0.3], [0.45, 0, 0.3]]], ['muro', 67, -54, -0.6, 4.2, [[-0.45, 0, 0.3], [0, 0, 0.3], [0.45, 0, 0.3]]],
  ['muro', -9, -73, 0.15, 4, [[-0.45, 0, 0.3], [0, 0, 0.3], [0.45, 0, 0.3]]], ['muro', 7.5, -74, 3.3, 4, [[-0.45, 0, 0.3], [0, 0, 0.3], [0.45, 0, 0.3]]],
];
const FLATS = [[CAMP.x, CAMP.z, 15], [RUINS.x, RUINS.z, 24], [-22, 42, 10], [44, 4, 11], [-16, -44, 11], [51, 45, 7], [-46, 50, 8], [60, -48, 11]];

function pathDist(x, z) {
  let m = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return m;
}
function gap(x, z) { // hueco en las lomas hacia el norte, por donde se ve el horizonte
  const a = Math.atan2(x, -z) - 0.15;
  return 1 - 0.8 * Math.exp(-(a * a) / 0.35);
}
function base(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.02 + 5, z * 0.02 + 9) - 0.42) * 15 + (fbm(x * 0.09, z * 0.09, 3) - 0.4) * 1.6;
  const lake = Math.hypot((x + 64) * 0.95, z - 8);
  h = mix(-6, h + 1.5, smooth(16, 42, lake + fbm(x * 0.07, z * 0.07, 2) * 7));
  const m = smooth(112, 168, r + fbm(x * 0.03, z * 0.03) * 16);
  const ridge = 1 - Math.abs(fbm(x * 0.028 + 40, z * 0.028) * 2 - 1);
  const v = Math.hypot(x - VIEWPOINT.x, z - VIEWPOINT.z), crag = 15 * Math.exp(-(v * v) / 170) + 1.6 * smooth(9, 3, v) * (0.5 + noise(x * 0.7, z * 0.7));
  h += 7.5 * Math.exp(-((x - 51) ** 2 + (z - 45) ** 2) / 150) + 2 * Math.exp(-((x + 46) ** 2 + (z - 50) ** 2) / 90);
  return h + crag + m * (7 + ridge * ridge * 30) * gap(x, z);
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
  site *= smooth(5, 11, Math.hypot(x - VIEWPOINT.x, z - VIEWPOINT.z) + noise(x * 0.6, z * 0.6) * 4);
  site *= smooth(3, 6, Math.hypot(x - 51, z - 45) + noise(x, z) * 2) * mix(0.35, 1, smooth(3, 8, Math.hypot(x - 60, z + 48) + noise(x, z) * 3)) * mix(0.3, 1, smooth(2, 5, Math.hypot(x + 46, z - 50) + noise(x, z) * 2));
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
  return mix(vec3(.36,.52,.74),vec3(.92,.88,.78),.10+.42*pow(s,4.));
}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDir=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogDir;uniform float fogDensity;uniform vec3 fogColor;${HAZE}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fgl=length(vFogDir);
  float fh=exp(-max(cameraPosition.y+vFogDir.y-2.,0.)*.022);
  float ff=(1.-exp(-pow(fgl*fogDensity,1.35)))*mix(.5,1.,fh);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(vFogDir),clamp(ff,0.,1.));
#endif`;

const SKY = `
uniform sampler2D uNoise;uniform float uTime;
float cloudN(vec2 p){return texture2D(uNoise,p).r*.56+texture2D(uNoise,p*2.6+.3).g*.27+texture2D(uNoise,p*6.3+.7).b*.17;}
vec3 sky(vec3 d,float detail){
  vec3 sun=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)});
  float y=max(d.y,0.),s=max(dot(d,sun),0.);
  vec3 c=mix(hazeColor(d)*1.08,vec3(.17,.36,.72),smoothstep(0.,.3,y));
  c=mix(c,vec3(.055,.16,.46),smoothstep(.2,.95,y));
  c+=vec3(1.,.9,.7)*(pow(s,12.)*.1+pow(s,220.)*.6);
  if(detail>.5&&d.y>.01){
    // cúmulos: varias capas a distinta altura dan volumen, con base plana y sombreada
    vec2 q=d.xz/(d.y+.11),dr=uTime*vec2(.0011,.0004);float al=0.,lt=0.;
    for(int i=0;i<6;i++){float h=float(i)/5.;vec2 p=q*(.15+h*.012)+dr;
      float n=cloudN(p),a=smoothstep(.49+h*.075,.535+h*.085,n);float l=clamp((n-cloudN(p+sun.xz*.03))*4.5+.35+h*.75,0.,1.);
      lt=mix(lt,l,a);al=max(al,a*(.55+.45*h+.3));}
    al=min(al,1.)*smoothstep(.02,.1,d.y);
    vec3 cc=mix(vec3(.40,.47,.6),vec3(1.5,1.44,1.34),lt);cc=mix(cc,hazeColor(d)*1.1,smoothstep(.22,.02,d.y)*.6);
    float ci=smoothstep(.5,.85,texture2D(uNoise,q*vec2(.02,.07)+dr*2.).g)*.3*smoothstep(.1,.4,d.y);c=mix(c,vec3(1.05,1.08,1.12),ci);
    c=mix(c,cc,al*.94);
    c+=vec3(9.,8.2,6.6)*smoothstep(.9996,.9998,s)*(1.-al);
  }
  return c;
}`;

export function buildSky(scene, renderer) {
  const mat = detail => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uNoise: { value: noiseTex }, uTime },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;${HAZE}${SKY}void main(){vec3 d=normalize(vD);vec3 c=sky(d,${detail});${detail === '1.' ? '' : 'if(d.y<0.)c=mix(c,vec3(.13,.15,.08),smoothstep(0.,-.25,d.y));'}gl_FragColor=vec4(c,1.);}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat('1.'));
  dome.frustumCulled = false; dome.renderOrder = 3; // al final: solo se pinta el cielo que queda a la vista
  scene.add(dome);
  const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat('0.')));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.8;
}

// ---------- terreno ----------
const GROUND = `
uniform sampler2D uNoise,uMask;uniform float uTime;
#ifdef CERCA
uniform sampler2D uPc,uPn,uCc,uCn,uRc,uRn;
#endif
vec3 gBump;float gRough;
vec3 groundColor(vec3 w,vec3 n){
  vec4 m=texture2D(uMask,w.xz/${SIZE.toFixed(1)}+.5);
  vec4 a=texture2D(uNoise,w.xz*.021),b,c;
  float rs=length(w.xz)>240.?.16:1.;
  if(rs<1.){b=texture2D(uNoise,mat2(.8,.6,-.6,.8)*w.xz*.013+.3);c=texture2D(uNoise,mat2(.4,-.92,.92,.4)*w.xz*.019);}else{b=texture2D(uNoise,w.xz*.16);c=texture2D(uNoise,w.xz*.7);}
vec4 rx=texture2D(uNoise,w.zy*vec2(.05,.09)*rs),rz=texture2D(uNoise,w.xy*vec2(.05,.09)*rs);
  vec4 r=mix(rx,rz,step(abs(n.x),abs(n.z)));
  // de lejos: una segunda capa girada rompe la repetición de la textura
  if(rs<1.){vec2 p=(abs(n.x)>abs(n.z)?w.zy:w.xy)*.0043;r=r*.18+texture2D(uNoise,mat2(.8,.6,-.6,.8)*p+a.rg*.12)*.5+texture2D(uNoise,mat2(.53,-.85,.85,.53)*p*2.7)*.32;}
  float d=b.g*.42+c.b*.36+texture2D(uNoise,w.xz*2.9).b*.24;
  vec3 grass=mix(vec3(.034,.062,.014),vec3(.125,.155,.04),a.r*.7+d*.5);
  float nr=1.-smoothstep(8.,30.,distance(w,cameraPosition));vec4 e=texture2D(uNoise,w.xz*1.7+a.rg);grass*=mix(1.,.45+1.1*e.a,nr*.8);grass=mix(grass,grass*vec3(1.5,1.12,.7),smoothstep(.5,.75,e.r)*nr*.6);
  vec3 dirt=mix(vec3(.085,.055,.035),vec3(.24,.165,.105),d*1.1);
  float L=length(w.xz),dl=smoothstep(120.,300.,L),strata=mix(sin(w.y*2.2+r.r*9.)*.5+.5,smoothstep(.3,.65,texture2D(uNoise,vec2(w.y*.0085+r.r*.16+a.g*.12,a.r*.3)).b),dl);
  vec3 rock=mix(vec3(.085,.08,.075),vec3(.33,.3,.265),r.g*.75+strata*.22*(1.-.7*dl))*(.62+r.b*.7);
  float an=atan(w.x,-w.z)-.42,red=max(1.-smoothstep(9.,15.,distance(w.xz,vec2(${VIEWPOINT.x.toFixed(1)},${VIEWPOINT.z.toFixed(1)}))+b.g*5.),smoothstep(330.,430.,L)*(1.-smoothstep(.5,.72,abs(an)+a.g*.16)));
  float band=smoothstep(.3,.66,texture2D(uNoise,vec2(w.y*.006+a.g*.12+r.g*.06,a.b*.25+.4)).g);vec3 redr=mix(vec3(.33,.085,.04),vec3(.72,.285,.15),clamp(band*.45+r.g*.55+strata*.12,0.,1.))*(.55+r.b*.75);rock=mix(rock,redr,red);
  float sl=1.-n.y;vec2 nb=vec2(0.);float hP=.5,hC=.5;
  #ifdef CERCA
  // texturas pintadas: dos giros mezclados con ruido para que no se note la repetición
  vec2 up=w.xz*.46,uq=mat2(.6,.8,-.8,.6)*w.xz*.37,uc=w.xz*.4;float mz=smoothstep(.4,.6,a.g);
  vec3 tp=mix(texture2D(uPc,up).rgb,texture2D(uPc,uq).rgb,mz),np=mix(texture2D(uPn,up).xyz,texture2D(uPn,uq).xyz,mz),nc=texture2D(uCn,uc).xyz;
  grass=tp*mix(vec3(.62,.72,.55),vec3(1.5,1.22,.85),clamp(a.r*.75+(b.g-.45)*.8,0.,1.));hP=np.z;
  dirt=texture2D(uCc,uc).rgb*mix(.62,1.12,b.g);hC=nc.z;
  vec2 ur=(abs(n.x)>abs(n.z)?w.zy:w.xy)*.19;if(n.y>.8)ur=w.xz*.19;ur*=.62;vec2 ug=mat2(.8,.6,-.6,.8)*ur*2.9+.37;vec3 tr=mix(texture2D(uRc,ur).rgb,texture2D(uRc,ug).rgb,.5),nr3=mix(texture2D(uRn,ur).xyz,texture2D(uRn,ug).xyz,.5);
  rock=tr*(.55+.8*r.g)*mix(vec3(1.),vec3(1.5,.52,.33),red);
  #endif
  float rk=max(smoothstep(.2,.36,sl+(b.r-.5)*.22),1.-smoothstep(5.,10.,distance(w.xz,vec2(${VIEWPOINT.x.toFixed(1)},${VIEWPOINT.z.toFixed(1)}))+(b.g-.5)*7.));
  float sand=1.-smoothstep(${(WATER + 0.2).toFixed(2)},${(WATER + 1.3).toFixed(2)},w.y+(b.g-.5)*.6);
  #ifdef CERCA
  float kd=smoothstep(.36,.62,m.g*1.05+(hC-hP)*.35+(d-.5)*.25);nb=mix((np.xy-.5)*1.7,(nc.xy-.5)*2.2,kd);
  vec3 col=mix(grass,dirt,kd);
  #else
  vec3 col=mix(grass,dirt,clamp(m.g*1.2*step(length(w.xz),178.)-(.5-d)*.7,0.,1.));
  #endif
  col=mix(col,dirt*vec3(.75,.72,.7),sand);
  col=mix(col,rock,rk);
  // de lejos: bosques, claros de cultivo y sombras de nubes que cruzan el valle
  float fr=smoothstep(170.,240.,L);vec4 fa=texture2D(uNoise,w.xz*.0045),fb=mix(texture2D(uNoise,w.xz*.05),c,step(rs,.5));
  float tree=smoothstep(.42,.52,fa.g+(fb.b-.5)*.35)*(1.-smoothstep(.3,.5,sl))*(1.-smoothstep(70.,130.,w.y));
  vec3 field=mix(vec3(.17,.19,.06),vec3(.33,.27,.13),smoothstep(.35,.65,fa.b))*(.8+.4*fb.g);
  col=mix(col,mix(mix(field,rock,rk),mix(vec3(.018,.042,.014),vec3(.06,.10,.03),fb.a),tree*(1.-rk*.6)),fr);
  float sn=smoothstep(95.,150.,w.y+(a.g-.5)*70.+(b.g-.5)*20.)*(1.-smoothstep(.42,.72,sl+(b.r-.5)*.2))*(1.-red);
  col=mix(col,vec3(.8,.84,.92),sn);
  float cs=smoothstep(.46,.62,texture2D(uNoise,w.xz*.0016+uTime*vec2(.0011,.0004)).g);col*=1.-.5*cs*smoothstep(130.,260.,L);
  gRough=mix(.95,.5,sand*.8);
  #ifdef CERCA
  nb=mix(nb,(nr3.xy-.5)*1.7,rk);float ce=1.-smoothstep(18.,60.,distance(w,cameraPosition));
  gBump=vec3((c.r-.5)*.35,0.,(c.g-.5)*.35)+(abs(n.x)>abs(n.z)&&n.y<.8?vec3(0.,nb.y,nb.x):n.y<.8?vec3(nb,0.):vec3(nb.x,0.,nb.y))*1.25*ce;return col;
  #endif
  gBump=vec3((c.r-.5)+(r.g-.5)*rk*2.2+(b.b-.5),0.,(c.g-.5)+(r.b-.5)*rk*2.2+(b.a-.5))*mix(.55,.12,sn);
  return col;
}`;
function groundMaterial(far) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 }); if (!far) m.defines = { ...m.defines, CERCA: '' };
  m.onBeforeCompile = s => {
    if (!far) for (const [k, t] of [['uPc', 'pastoc'], ['uPn', 'paston'], ['uCc', 'caminoc'], ['uCn', 'caminon'], ['uRc', 'rocac'], ['uRn', 'rocan']]) s.uniforms[k] = { value: SUELO[t] };
    s.uniforms.uNoise = { value: noiseTex }; s.uniforms.uMask = { value: maskTex }; s.uniforms.uTime = uTime;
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
  // horizonte: llanura boscosa, mesetas rojas al norte, cordillera nevada y el peñón del castillo
  const nr = 104, na = 576, SEC = 8, mat2 = groundMaterial(true), fg = new THREE.RingGeometry(1, 2, na, nr).rotateX(-Math.PI / 2), q = fg.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const a = Math.atan2(q.getX(i), -q.getZ(i)), t = Math.floor(i / (na + 1)) / nr, r = 150 + 1100 * Math.pow(t, 1.4), x = Math.sin(a) * r, z = -Math.cos(a) * r; q.setXYZ(i, x, farH(x, z), z);
  }
  fg.computeVertexNormals(); const fi = fg.index.array, w = na / SEC;
  for (let k = 0; k < SEC; k++) {
    const o = new THREE.BufferGeometry(), ix = new Uint32Array(nr * w * 6), box = new THREE.Box3(); for (let j = 0; j < nr; j++) ix.set(fi.subarray((j * na + k * w) * 6, (j * na + (k + 1) * w) * 6), j * w * 6);
    Object.assign(o.attributes, fg.attributes); o.setIndex(new THREE.BufferAttribute(ix, 1)); for (const i of ix) box.expandByPoint(v.fromBufferAttribute(q, i)); o.boundingBox = box; o.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const far = new THREE.Mesh(o, mat2); far.renderOrder = 2; scene.add(far);
  }
  buildHorizon(scene);
}
export const CASTLE = { x: -118, z: -400, y: 74 }, CITY = { x: 112, z: -300, y: 24 };
export function farH(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(x, -z), plain = -16 + fbm(x * 0.006 + 4, z * 0.006 + 8, 4) * 34;
  const red = 1 - smooth(0.42, 0.72, Math.abs(a - 0.42) + (fbm(x * 0.006, z * 0.006, 2) - 0.4) * 0.3);
  // mesetas en escalones
  const n = fbm(x * 0.0062 + 71, z * 0.0062 + 12, 5) + smooth(430, 640, r) * 0.3, step = v => smooth(v, v + 0.035, n), mesa = smooth(400, 520, r) * (step(0.5) * 34 + step(0.6) * 46 + step(0.69) * 52 + step(0.77) * 30 + fbm(x * 0.03, z * 0.03, 4) * 26);
  const rd = 1 - Math.abs(fbm(x * 0.0052 + 8, z * 0.0052 + 3, 6) * 2 - 1), snow = smooth(330, 760, r) * (24 + Math.pow(rd, 1.9) * 235 + fbm(x * 0.022, z * 0.022, 4) * 34);
  let h = plain + red * mesa + (1 - red) * snow;
  const c = Math.hypot(x - CASTLE.x, z - CASTLE.z) + (fbm(x * 0.03 + 5, z * 0.03, 4) - 0.45) * 46; h = mix(h, CASTLE.y, smooth(92, 24, c)); if (c > 24 && c < 92) h += (1 - Math.abs(fbm(x * 0.05, z * 0.05, 4) * 2 - 1) - 0.6) * 24;
  const p = Math.hypot(x - CITY.x, z - CITY.z); h = mix(h, CITY.y, smooth(105, 48, p));
  return mix(base(x, z) - 1.6, h, smooth(168, 245, r));
}
// castillo, ciudad blanca y bosques que solo se ven de lejos
function buildHorizon(scene) {
  const parts = [], r = rng(31), M = new THREE.Matrix4(), box = (x, y, z, w, h, d, a = 0) => parts.push(new THREE.BoxGeometry(w, h, d).applyMatrix4(M.makeRotationY(a).setPosition(x, y + h / 2, z))), tower = (x, y, z, R, h, roof = 1.6) => { parts.push(new THREE.CylinderGeometry(R * 0.86, R, h, 12).translate(x, y + h / 2, z), new THREE.CylinderGeometry(R * 1.12, R * 0.9, R * 0.7, 12).translate(x, y + h, z)); if (roof) parts.push(new THREE.ConeGeometry(R * 1.05, R * roof * 2, 12).translate(x, y + h + R * (roof + 0.3), z)); };
  const far = (x, y, z, s, ry, tono = 1) => { const { near, mat } = COSAS.castillo, k = tono === 1 ? mat : Object.assign(mat.clone(), { onBeforeCompile: mat.onBeforeCompile, customProgramCacheKey: mat.customProgramCacheKey }); if (tono !== 1) k.color.setRGB(...tono); const m = new THREE.Mesh(near, k); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.renderOrder = 1; scene.add(m); };
  far(CASTLE.x, CASTLE.y - 3, CASTLE.z, 64, 0.25); [[0, 0, 30, 0.4], [-24, 6, 17, 1.6], [25, -4, 19, 2.8], [8, 18, 14, 4]].forEach(([x, z, s, a]) => far(CITY.x + x, CITY.y - 1, CITY.z + z, s, a, [1.2, 1.15, 1.05]));
  parts.length = 0; for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 42, h = 4 + r() * 8 + (d < 16 ? 10 : 0); box(CITY.x + Math.cos(a) * d, CITY.y - 1, CITY.z + Math.sin(a) * d * 0.6, 4 + r() * 6, h, 4 + r() * 6, r() * 3); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; tower(CITY.x + Math.cos(a) * 50, CITY.y - 3, CITY.z + Math.sin(a) * 32, 3, 15 + r() * 6, i % 3 ? 0 : 1.8); box(CITY.x + Math.cos(a + 0.196) * 49, CITY.y - 3, CITY.z + Math.sin(a + 0.196) * 31, 20, 9, 2.4, -a - 0.196 + 1.57); }
  const city = new THREE.Mesh(mergeGeometries(parts.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; })), stoneMaterial(0xe9e0cf, 0.09)); city.renderOrder = 1; scene.add(city);
  const Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), K = new THREE.Vector3(), c = new THREE.Color();
  // copas lejanas: pocas caras, agrupadas por sector para no dibujar lo que queda atrás
  const crown = mergeGeometries([[0, 3.4, 0, 2.9], [1.9, 2.5, 0.7, 2.1], [-1.7, 2.6, -0.8, 2.2]].map(([x, h, z, s], i) => { const g = rockGeo(i + 1, i ? 0 : 1), n = g.attributes.normal, q = g.attributes.position; for (let k = 0; k < n.count; k++) { P.fromBufferAttribute(q, k).normalize(); n.setXYZ(k, P.x, P.y + 0.25, P.z); } g.scale(s, s * 1.15, s); g.translate(x, h, z); g.deleteAttribute('uv'); return g; }));
  const pine = mergeGeometries([[0, 2.6, 2.5], [3, 2.0, 2.8], [6, 1.3, 3]].map(([h, R, H]) => new THREE.ConeGeometry(R, H + 1.6, 7).translate(0, h + H / 2, 0).deleteAttribute('uv'))), mat = new THREE.MeshLambertMaterial({ color: 0xffffff }), S = 14, bins = Array.from({ length: S * 2 }, () => []);
  for (let i = 0; i < 30000; i++) {
    const a = r() * 6.283, d = 178 + 430 * Math.pow(r(), 0.8), x = Math.sin(a) * d, z = -Math.cos(a) * d, h = farH(x, z); if (h > 62 || h < -13 || Math.hypot(x - CITY.x, z - CITY.z) < 62 || Math.hypot(x - CASTLE.x, z - CASTLE.z) < 34) continue;
    if (fbm(x * 0.018 + 9, z * 0.018 + 5, 3) < 0.43 || Math.abs(farH(x + 4, z) - h) + Math.abs(farH(x, z + 4) - h) > 8) continue; const k = noise(x * 0.02 + 40, z * 0.02) > 0.52 ? 1 : 0; bins[Math.floor(a / 6.2832 * S) * 2 + k].push([x, h - 0.6, z, 0.9 + r() * 0.9, r() * 6]);
  }
  bins.forEach((l, b) => { if (!l.length) return; const m = new THREE.InstancedMesh(b % 2 ? pine : crown, mat, l.length); l.forEach(([x, h, z, s, a], i) => { m.setMatrixAt(i, M.compose(P.set(x, h, z), Q.setFromAxisAngle(U, a), K.set(s, s * (0.9 + 0.3 * noise(i, 3)), s))); m.setColorAt(i, b % 2 ? c.setRGB(0.045, 0.085, 0.04).multiplyScalar(0.7 + noise(i, 7) * 0.7) : c.setRGB(0.1, 0.155, 0.045).lerp(new THREE.Color(0.24, 0.2, 0.05), noise(x * 0.03, z * 0.03) * 0.6).multiplyScalar(0.6 + noise(i, 9) * 0.8)); }); m.computeBoundingSphere(); m.renderOrder = 1; m.userData.n = l.length; lejanos.push(m); scene.add(m); });
}
const lejanos = [];
// cuántos árboles del horizonte se dibujan (0 a 1)
export const setLejos = k => lejanos.forEach(m => { m.count = Math.round(m.userData.n * k); });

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
        vec3 deep=mix(vec3(.07,.13,.12),vec3(.012,.05,.075),smoothstep(0.,3.,depth));
        vec3 c=mix(deep,sky(r,1.),clamp(f*.9,0.,1.));
        float foam=smoothstep(.34,.0,depth+a.z*.22);
        c=mix(c,vec3(.85,.9,.92),foam*.5);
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
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.defines = { SOMBRA_SIMPLE: '' };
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
      hgt*=1.-.4*step(.965,fract(aO.w*37.))*(1.-tall);
      hgt*=mix(1.,max(.2-.1*tall,smoothstep(uClear.z*.55,uClear.z,distance(q,uClear.xy))),uClear.w);
      float t=position.y,an=aO.w*6.283,wd=(.0065+.0085*aO.z)*(1.+dist*.075)*mix(1.,1.25,tall);
      float gust=texture2D(uNoise,q*.012-uTime*.03).r;
      vec2 lean=vec2(cos(an*3.),sin(an*3.))*.28+vec2(.5,.22)*(gust-.32)*1.5+sin(uTime*2.4+aO.x*40.)*.05;
      vec2 away=q-c;float pd=length(away);
      lean+=away/max(pd,.05)*1.1*(1.-smoothstep(.25,1.0,pd));
      float head=step(.978,fract(aO.w*37.))*step(.7,t)*(1.-tall);
      float seed=tall*step(.55,fract(aO.w*17.))*smoothstep(.6,.8,t);
      vec3 transformed=vec3(q.x,texture2D(uH,uvh).r-.03,q.y);
      transformed.xz+=vec2(cos(an),sin(an))*position.x*wd*(1.+head*1.5+seed*1.5)+lean*t*t*hgt*.62;
      transformed.y+=t*hgt*(1.-.12*dot(lean,lean));
      vT=t;
      vec3 lo=vec3(.024,.046,.009),hi=mix(vec3(.10,.19,.035),vec3(.29,.30,.085),clump*.9+aO.z*.25-.15);
      hi=mix(hi,vec3(.52,.36,.15),tall*(.4+seed*.5));
      vC=mix(lo,hi,t);
      vC=mix(vC,mix(vec3(.62,.61,.55),mix(vec3(.75,.55,.06),vec3(.32,.2,.62),step(.75,aO.x)),step(.45,aO.x)),head);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vT;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vC;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_FOG
      float back=pow(max(dot(normalize(vFogDir),vec3(${SUN.x.toFixed(3)},${SUN.y.toFixed(3)},${SUN.z.toFixed(3)})),0.),3.);
      totalEmissiveRadiance+=vC*vec3(1.7,1.8,.6)*back*vT*vT*.8;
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
  const r = rng(42), spots = { pino: [], otono: [], roca: [] }; colocar(scene);
  const free = (x, z, d) => pathDist(x, z) > d && !ZONES.some(o => Math.hypot(x - o.x, z - o.z) < o.r + 1) && !FLATS.some(f => Math.hypot(x - f[0], z - f[1]) < f[2] * 1.05) && groundH(x, z) > WATER + 0.9 && !LUGARES.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 1) && !PIEZAS.some(p => Math.hypot(x - p[1], z - p[2]) < p[4] * 0.6 + 1.5);
  for (let i = 0; i < 5200; i++) {
    const x = (r() - 0.5) * 300, z = (r() - 0.5) * 300, R = Math.hypot(x, z), h = groundH(x, z);
    if (!free(x, z, 4.2) || slopeAt(x, z) > 0.95 || h > 24 || Math.hypot(x - VIEWPOINT.x, z - VIEWPOINT.z + 14) < 24) continue;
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
  const leafMat = (map, color, sway) => {
    const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 }); m.defines.SOMBRA_SIMPLE = '';
    m.onBeforeCompile = s => {
      s.uniforms.uTime = uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;varying float vTint;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vTint=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5);float ph=instanceMatrix[3].x*.4+instanceMatrix[3].z*.3;transformed.x+=sin(uTime*1.3+ph+position.y)*${sway}*position.y*.012;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTint;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        diffuseColor.rgb*=mix(vec3(.62,.8,.6),vec3(1.25,1.12,.8),vTint);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.9,1.0,.45),step(.93,vTint)*${sway === '1.' ? '0.' : '1.'});`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', `
        #ifdef USE_FOG
        float back=pow(max(dot(normalize(vFogDir),vec3(${SUN.x.toFixed(3)},${SUN.y.toFixed(3)},${SUN.z.toFixed(3)})),0.),4.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.2,1.25,.4)*back*.7;
        #endif`);
    };
    m.customProgramCacheKey = () => 'leaf' + sway;
    return m;
  };
  const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const mat4 = (px, py, pz, rx, ry, rz, order = 'YXZ') => M.compose(V.set(px, py, pz), Q.setFromEuler(E.set(rx, ry, rz, order)), S.set(1, 1, 1)).clone();
  const herd = (parts, list, sphere, lodDist) => herds.push(new Herd(scene, parts, list, sphere, lodDist));
  const esfera = (g, k = 1) => [g.boundingSphere.center.y, (g.boundingSphere.radius + Math.hypot(g.boundingSphere.center.x, g.boundingSphere.center.z)) * k];
  // pino: tronco esculpido y ramas en pisos que caen hacia afuera
  {
    const cards = [], few = [], q = rng(5);
    for (let l = 0; l < 20; l++) {
      const t = l / 19, y = 1.5 + t * 7.3, len = Math.pow(1 - t, 0.8) * 2.5 + 0.5, n = 7 - (t * 3 | 0);
      for (let k = 0; k < n; k++) {
        const a = k / n * 6.283 + l * 1.7 + q() * 0.5, M4 = mat4(0, y + q() * 0.25, 0, 1.85 - t * 0.95 + q() * 0.22, a, 0), nor = v => { v.y = (v.y - y) * 0.7 + 0.75; v.normalize(); };
        cards.push(card(len * 1.05, len, M4, nor)); if ((k + l) % 2 === 0) few.push(card(len * 1.6, len * 1.04, M4, nor)); // de lejos: la mitad de ramas, más anchas
      }
    }
    herd([{ near: mergeGeometries(cards), far: mergeGeometries(few), mat: leafMat(SUELO.pino, 0xb9c8a4, '1.') }, COSAS.pino], spots.pino, [4.7, 5.8], 42);
  }
  // robles: las hojas nacen en las puntas de las ramas esculpidas
  ['roble1', 'roble2'].forEach((id, k) => {
    const cards = [], few = [], q = rng(8 + k), P = COSAS[id].puntas, cy = P.reduce((s, p) => s + p[1], 0) / P.length, mat = leafMat(SUELO.roble, 0xc4c69a, '1.6'), top = Math.max(...P.map(p => p[1]));
    P.forEach(([x, y, z, l], i) => { for (let j = 0; j < 4; j++) {
      const s = 1.05 + q() * 0.5, M4 = mat4(x + (q() - 0.5) * 0.9, y - s * 0.4 + (q() - 0.5) * 0.7, z + (q() - 0.5) * 0.9, (q() - 0.5) * 2.2, q() * 6.3, (q() - 0.5) * 2), nor = v => { v.set(v.x, (v.y - cy + 0.7) * 1.1, v.z).normalize(); };
      cards.push(card(s, s, M4, nor)); if ((i + j) % 3 === 0) few.push(card(s * 1.75, s * 1.75, M4, nor));
    } });
    herd([{ near: mergeGeometries(cards), far: mergeGeometries(few), mat }, COSAS[id]], spots.otono.filter((_, i) => i % 2 === k), [top * 0.55, top * 0.75], 40);
  });
  ['roca1', 'roca2', 'roca3'].forEach((id, k) => herd([COSAS[id]], spots.roca.filter((_, i) => i % 3 === k), esfera(COSAS[id].near), 38));
  for (const id of [...new Set(PIEZAS.map(p => p[0]))]) herd([COSAS[id]], PIEZAS.filter(p => p[0] === id).map(([, x, z, a, s]) => [x, groundH(x, z) - 0.04 * s * (id === 'risco' ? 3 : 1), z, s, a]), esfera(COSAS[id].near), id === 'columna' || id === 'menhir' ? 45 : 90);
}
// choques de las piezas grandes, antes de sembrar árboles
function colocar() {
  for (const [, x, z, a, s, c] of PIEZAS) for (const [cx, cz, cr] of c) colliders.push({ x: x + (cx * Math.cos(a) + cz * Math.sin(a)) * s, z: z + (cz * Math.cos(a) - cx * Math.sin(a)) * s, r: cr * s });
}

// ---------- ruinas, campamento ----------
export function buildSites(scene) {
  const stone = stoneMaterial(0xa39684, 0.4), r = rng(11), fixed = [];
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
  const cosa = (id, x, y, z, ry, s) => { const { near, mat } = COSAS[id], m = new THREE.Mesh(near, mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283 + 0.26, R = 12.2, x = RUINS.x + Math.sin(a) * R, z = RUINS.z + Math.cos(a) * R; if (Math.abs(x) < 3.4) continue;
    cosa(i % 3 === 0 ? 'columna_rota' : 'columna', x, groundH(x, z) - 0.1, z, a + r(), 10.5); colliders.push({ x, z, r: 0.95 });
    const a2 = a + 0.26, X = RUINS.x + Math.sin(a2) * R, Z = RUINS.z + Math.cos(a2) * R; if (i % 3 && (i + 1) % 3) add(rough(new THREE.BoxGeometry(6.4, 0.75, 1.1, 14, 3, 3), 0.18), stone, X, groundH(X, Z) + 6.95, Z, a2);
  }
  // portal de entrada con sello luminoso
  const gz = RUINS.z + 15.5, gy = groundH(0, gz); cosa('portal', 0, gy - 0.1, gz, 0, 9.5); [-3.3, 3.3].forEach(x => colliders.push({ x, z: gz, r: 1.2 }));
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 7.6), new THREE.ShaderMaterial({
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
  cosa('fogata', CAMP.x, cy - 0.02, CAMP.z, 0.4, 1.35); [[-2.4, 0.4, 1.35], [0.6, -2.5, 0.1]].forEach(([x, z, a]) => { cosa('tronco_caido', CAMP.x + x, groundH(CAMP.x + x, CAMP.z + z) - 0.04, CAMP.z + z, a, 1.9); colliders.push({ x: CAMP.x + x, z: CAMP.z + z, r: 0.6 }); });
  cosa('tienda', CAMP.x + 5.2, groundH(CAMP.x + 5.2, CAMP.z + 1) - 0.03, CAMP.z + 1, -0.75, 1.85);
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
  const tw = LUGARES.find(l => l.id === 'atalaya'); return { seal, fire, fireY: cy, almenara: new THREE.Vector3(tw.x, groundH(tw.x, tw.z) + 12.3, tw.z) };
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
    fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.1,1.05,.85,smoothstep(.5,.0,d)*a*.3);}',
  }));
  p.frustumCulled = false; scene.add(p);
}
