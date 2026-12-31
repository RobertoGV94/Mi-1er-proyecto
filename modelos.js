// Descarga de lo que se esculpió en Blender (carpeta arte/): mallas, texturas y materiales de las piezas del paisaje.
import * as THREE from 'three';
import INDICE from './modelos/indice.js';

export { INDICE };
export const url = f => new URL('./modelos/' + f, import.meta.url).href;
const tl = new THREE.TextureLoader(); let anis = 4, media = false;
// en teléfono las texturas se guardan a la mitad: ocupan la cuarta parte de la memoria de video
export const texturasChicas = () => { media = true; };
function achica(t) { const i = t.image, c = document.createElement('canvas'); c.width = Math.max(4, i.width >> 1); c.height = Math.max(4, i.height >> 1); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); t.image = c; }
export const setAniso = n => { anis = n; };
export const textura = (f, srgb, rep) => new Promise((ok, no) => tl.load(url(f), t => { if (media && !f.startsWith('h-')) achica(t); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = anis; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }, undefined, () => no(new Error('No se pudo cargar ' + f))));
function malla(p) {
  const s = atob(p.d), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
  const n = p.v, g = new THREE.BufferGeometry(), e = [0, 1, 2].map(i => (p.hi[i] - p.lo[i]) / 65535); let o = 0; const q = new Uint16Array(b.buffer, o, n * 3), pos = new Float32Array(n * 3); o += n * 6;
  for (let i = 0; i < n * 3; i++) pos[i] = p.lo[i % 3] + q[i] * e[i % 3];
  const A = (k, a, z, nz) => g.setAttribute(k, new THREE.BufferAttribute(a, z, nz));
  A('position', pos, 3); A('uv', new Uint16Array(b.buffer, o, n * 2).slice(), 2, true); o += n * 4; const ix = new Uint16Array(b.buffer, o, p.t * 3).slice(); o += p.t * 6;
  A('normal', new Int8Array(b.buffer, o, n * 3).slice(), 3, true); o += n * 3; A('skinIndex', new Uint8Array(b.buffer, o, n * 4).slice(), 4); o += n * 4; A('skinWeight', new Uint8Array(b.buffer, o, n * 4).slice(), 4, true); o += n * 4; A('aEx', new Uint8Array(b.buffer, o, n * 2).slice(), 2, true);
  g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
// Trae un modelo completo: malla de cerca, malla de lejos y tres texturas.
export async function modelo(id) {
  const [m, map, nor, orm] = await Promise.all([import(`./modelos/${id}.js`), textura(id + '-c.webp', true), textura(id + '-n.webp'), textura(id + '-m.webp')]);
  return { map, nor, orm, geo: malla(m.default.cerca), lo: malla(m.default.lejos) };
}

// ---------- piezas del paisaje ----------
export const COSAS = {}, SUELO = {};
// det: grano fino que se suma de cerca, para que las piezas grandes no se vean borrosas
function material(o, noiseTex, det = 1, color = 0xffffff) {
  const m = new THREE.MeshStandardMaterial({ color, map: o.map, normalMap: o.nor, aoMap: o.orm, roughnessMap: o.orm, side: THREE.DoubleSide }); m.shadowSide = THREE.FrontSide;
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vQ=position;
      #ifdef USE_INSTANCING
      vQ*=length(instanceMatrix[0].xyz);
      #else
      vQ*=length(modelMatrix[0].xyz);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      float gr=texture2D(uNoise,vQ.xy*.9+vQ.z*.7).b*.5+texture2D(uNoise,vQ.zy*3.1+vQ.x).a*.5;diffuseColor.rgb*=1.+(gr-.46)*${(1.5 * det).toFixed(2)};`)
      .replace('#include <emissivemap_fragment>', 'float lz=max(0.,texture2D(roughnessMap,vRoughnessMapUv).b-.04);totalEmissiveRadiance+=diffuseColor.rgb*lz*3.;');
  };
  m.customProgramCacheKey = () => 'cosa' + det; return m;
}
export async function traerPaisaje(noiseTex) {
  const lista = ['roca1', 'roca2', 'roca3', 'risco', 'arco', 'menhir', 'columna', 'columna_rota', 'muro', 'portal', 'torre', 'costillar', 'craneo', 'tienda', 'fogata', 'tronco_caido', 'roble1', 'roble2', 'pino', 'castillo'];
  await Promise.all([
    ...lista.map(async id => { const o = await modelo(id); for (const g of [o.geo, o.lo]) { g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.deleteAttribute('aEx'); g.computeBoundingSphere(); } COSAS[id] = { near: o.geo, far: o.lo, mat: material(o, noiseTex, id === 'castillo' ? 0 : id === 'tienda' ? 0.3 : 1), puntas: INDICE[id]?.puntas }; }),
    ...['pasto', 'camino', 'roca'].flatMap(k => ['c', 'n'].map(async t => { SUELO[k + t] = await textura(`s-${k}-${t}.webp`, t === 'c', true); })),
    ...['roble', 'pino'].map(async k => { SUELO[k] = await textura(`h-${k}.webp`, true); }),
  ]);
}
