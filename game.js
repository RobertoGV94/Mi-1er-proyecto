// Crestabruma: exploración, combate, captura, progreso y guardado.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import * as W from './world.js';
import { Creature, prepare, cargar, retrato, escala, setShells, setAniso, warm, isReady } from './creatures.js';
import { Q, AutoQuality, STEPS, stepConfig, inicioMovil } from './quality.js';
import { TYPES, MOVES, SPECIES, DEX, ITEMS, STATUS, RIVALS, BOSS, LOOT, eff, learnset, beats } from './data.js';
import { XP, NIVEL_MAX, falta, RAMAS, HABILIDADES, ORDENES, deRama, nuevo, tiene, aguante, ganar, traba, aprender, heredar, valida } from './viajero.js';
import { juzga, PEGA, AGUANTA, TRAZA, alImpacto, dureza, GENIO, nota, esRara, tono, ALFAS, VIDA_ALFA, MONTA, textoEncargo, validoEncargo, nuevoEncargo, avanza, cumplidos, ecos, premioEco, revancha } from './aventura.js';
import { traerPaisaje, texturasChicas } from './modelos.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin guardado local */ } } };
const snd = new Sound();

// ---------- calidad ----------
// opts.auto: ajuste automático. Al elegir un nivel a mano se apaga y manda opts.q.
const opts = { q: 'media', vol: 0.6, auto: true, fps: false, ritmo: true, ...store.get('crestabruma-opciones') };
if (!Q[opts.q]) opts.q = 'media';
// teléfono o tableta: se maneja con los dedos y tiene menos memoria
const TACTIL = matchMedia('(pointer: coarse)').matches; if (TACTIL) { document.documentElement.classList.add('tactil'); if (!(navigator.deviceMemory >= 8)) texturasChicas(); }
if (!opts.v) { opts.v = 2; if (opts.step >= 0) opts.step++; } // la versión 2 agregó un escalón más ligero
const auto = new AutoQuality(opts.step, TACTIL ? inicioMovil(navigator.deviceMemory) : undefined);
let cfg = opts.auto ? stepConfig(auto.i) : Q[opts.q];
const GRASS_PATCH = 56;

const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Sombras: primero mira cuatro puntos alrededor; si coinciden, ya está. Solo en los bordes hace el suavizado completo.
{ const k = 'shadowmap_pars_fragment', c = THREE.ShaderChunk[k], i = c.indexOf('vec2 uv = shadowCoord.xy;'), a = c.indexOf('shadow = (', i), b = c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (i > 0 && a > i && b > a) THREE.ShaderChunk[k] = `${c.slice(0, a)}
      #ifdef SOMBRA_SIMPLE
      shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
      #else
      shadow = ( texture2DCompare( shadowMap, uv - texelSize, shadowCoord.z ) + texture2DCompare( shadowMap, uv + 2. * texelSize, shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( -dx, 2. * dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( 2. * dx, -dy ), shadowCoord.z ) ) * .25;
      if ( shadow > .01 && shadow < .99 ) ${c.slice(a, b)}
      #endif
    ${c.slice(b)}`; }
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, 0.00095);
const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 2600);
const sun = new THREE.DirectionalLight(0xfff0d8, 4.1); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 170 }); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004;
const fill = new THREE.DirectionalLight(0xdfe8f5, 0); const fx = new THREE.PointLight(0xffffff, 0, 18, 1.6);
scene.add(sun, sun.target, fill, fill.target, fx);

// La escena se dibuja con bordes suavizados una sola vez; los efectos posteriores usan imágenes simples.
// color con brillo: usa el formato más compacto que acepte la tarjeta gráfica
const HDR = (() => {
  const g = renderer.getContext(), sirve = (f, F, t) => { const x = g.createTexture(), b = g.createFramebuffer(), r = g.createRenderbuffer(), m = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, f, 4, 4, 0, F, t, null); g.bindFramebuffer(g.FRAMEBUFFER, b); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, x, 0); let ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, 2, f, 4, 4); g.bindFramebuffer(g.FRAMEBUFFER, m); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, r); ok = ok && g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE && g.getError() === 0; g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindRenderbuffer(g.RENDERBUFFER, null); g.deleteFramebuffer(b); g.deleteFramebuffer(m); g.deleteRenderbuffer(r); g.deleteTexture(x); renderer.resetState(); return ok; };
  g.getExtension('EXT_color_buffer_float'); g.getExtension('EXT_color_buffer_half_float');
  if (sirve(g.R11F_G11F_B10F, g.RGB, g.HALF_FLOAT)) return { format: THREE.RGBFormat, type: THREE.HalfFloatType, internalFormat: 'R11F_G11F_B10F' };
  return { type: sirve(g.RGBA16F, g.RGBA, g.HALF_FLOAT) ? THREE.HalfFloatType : THREE.UnsignedByteType };
})();
const FS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
class ScenePass extends Pass {
  constructor() {
    super(); this.needsSwap = false; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...HDR, samples: cfg.aa, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    const small = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), LZ = 'uniform vec4 uP;uniform sampler2D tDepth;varying vec2 u;float zl(vec2 p){return uP.x/(uP.y-texture2D(tDepth,p).r);}', uP = { value: new THREE.Vector4() }, tDepth = { value: this.rt.depthTexture };
    this.ao2 = small(); this.ao = small(); const pass = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uP, tDepth, ...uniforms }, vertexShader: FS, fragmentShader: LZ + fragmentShader }));
    // compara cada punto con pares opuestos de vecinos: así una pendiente lisa no se oscurece
    this.aoQ = pass({}, `void main(){float z=zl(u),o=0.;if(z<60.){vec2 g=floor(mod(gl_FragCoord.xy,4.));float a=(g.x*4.+g.y+.5)/16.*3.1416+mod(g.x*7.+g.y*3.,16.)*.7;for(int i=0;i<6;i++){float f=(float(i)+.5+mod(g.x+g.y*2.,4.)*.2)/6.5;a+=2.4;vec2 d=vec2(cos(a),sin(a))*f*min(.6*uP.z/z,.09);d.x*=uP.w;float a1=z-zl(u+d),a2=z-zl(u-d),q=(a1*(1.-smoothstep(.25,.6,a1))+a2*(1.-smoothstep(.25,.6,a2)))*.5;o+=smoothstep(.012+z*.004,.2+z*.01,q);}o=min(o/6.*1.7,.62)*(1.-smoothstep(28.,60.,z));}gl_FragColor=vec4(1.-o);}`);
    this.blQ = pass({ tA: { value: this.ao.texture }, uS: { value: new THREE.Vector2() } }, 'uniform sampler2D tA;uniform vec2 uS;void main(){float z=zl(u),s=0.,w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 p=u+(vec2(x,y)+.5)*uS;float k=1./(1.+30.*abs(zl(p)-z)/z*3.);s+=texture2D(tA,p).r*k;w+=k;}gl_FragColor=vec4(s/w);}');
    // quita píxeles inválidos antes del resplandor, para que no aparezcan destellos blancos
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tDiffuse: { value: this.rt.texture } }, vertexShader: FS, fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;void main(){vec3 c=texture2D(tDiffuse,u).rgb;bool ok=c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<200.&&c.g<200.&&c.b<200.;gl_FragColor=vec4(ok?min(c,vec3(12.)):vec3(.2),1.);}' }));
  }
  setSize(w, h) { this.rt.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.ao2.setSize(w >> 1, h >> 1); }
  setSamples(n) { this.rt.resolveDepthBuffer = cfg.rays > 0; if (this.rt.samples !== n) { this.rt.samples = n; this.rt.dispose(); } }
  render(r, write, read) {
    r.setRenderTarget(this.rt); r.render(scene, cam);
    if (cfg.rays) { // sombra de contacto a media resolución: calcular y suavizar
      const n = cam.near, f = cam.far, k = f / (f - n), u = this.aoQ.material.uniforms, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; u.uP.value.set(n * k, k, 0.5 / Math.tan(cam.fov * Math.PI / 360), 1 / cam.aspect);
      r.setRenderTarget(this.ao); this.aoQ.render(r); this.blQ.material.uniforms.uS.value.set(1 / this.ao.width, 1 / this.ao.height); r.setRenderTarget(this.ao2); this.blQ.render(r); r.shadowMap.autoUpdate = sh;
    }
    r.setRenderTarget(read); this.quad.render(r);
  }
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { ...HDR, depthBuffer: false })), scenePass = new ScenePass();
composer.addPass(scenePass);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector3() }, uRays: { value: 1 }, uT: { value: 0 }, uV: { value: 1 }, tAO: { value: null }, uAO: { value: 1 }, uPx: { value: new THREE.Vector2() }, uNit: { value: 0 } },
  vertexShader: FS,
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 uSun;uniform float uRays,uT,uV,uAO,uNit;uniform vec2 uPx;uniform sampler2D tAO;
    // agranda la imagen interna y recupera la nitidez sin pasarse de los colores vecinos
    vec3 nitida(vec2 p){vec3 c=texture2D(tDiffuse,p).rgb,a=texture2D(tDiffuse,p+vec2(uPx.x,0.)).rgb,b=texture2D(tDiffuse,p-vec2(uPx.x,0.)).rgb,d=texture2D(tDiffuse,p+vec2(0.,uPx.y)).rgb,e=texture2D(tDiffuse,p-vec2(0.,uPx.y)).rgb;return clamp(c+(c*4.-a-b-d-e)*uNit,min(c,min(min(a,b),min(d,e))),max(c,max(max(a,b),max(d,e))));}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
    void main(){vec3 c=nitida(u);if(uAO>.5)c*=texture2D(tAO,u).r;
      if(uSun.z>.01&&uRays>.5){vec2 d=(uSun.xy-u)/13.2;vec2 p=u+d*h(u+fract(uT))*1.;vec3 r=vec3(0.);float w=1.;
        for(int i=0;i<12;i++){vec3 s=texture2D(tDiffuse,p).rgb;r+=min(max(s-1.25,0.),vec3(4.))*w;w*=.942;p+=d;}
        c+=r*.0183*uSun.z;}
      float l=dot(c,vec3(.3,.55,.15));c=mix(c,c*vec3(.95,.99,1.08),smoothstep(.35,.0,l)*.6);c=mix(vec3(l),c,1.1);
      c*=1.-uV*.42*smoothstep(.35,.95,length((u-.5)*vec2(1.15,1.)));
      c+=(h(u*913.+fract(uT)*7.)-.5)*.016*(.4+l);gl_FragColor=vec4(max(c,0.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
grade.uniforms.tAO.value = scenePass.ao2.texture;
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.55, 1.35);
{ const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); } // el resplandor es borroso: basta un cuarto de los puntos
composer.addPass(bloom); composer.addPass(grade); // el último paso también ajusta tono y color
function resize() {
  const w = innerWidth, h = innerHeight, full = Math.min(devicePixelRatio || 1, 2, 2560 / Math.max(w, 1)), k = full * cfg.px;
  // la escena se dibuja en una imagen más chica (cfg.px) y el último paso la lleva al tamaño de la pantalla
  renderer.setPixelRatio(full); renderer.setSize(w, h, false); composer.setPixelRatio(k); composer.setSize(w, h);
  grade.uniforms.uPx.value.set(1 / (w * k), 1 / (h * k)); grade.uniforms.uNit.value = cfg.px < 1 ? 0.22 : 0.1;
  cam.aspect = w / h; cam.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 350));
let grass;
function applyQuality() {
  cfg = opts.auto ? stepConfig(auto.i) : Q[opts.q]; opts.step = auto.i; setShells(cfg.shells); grass?.setCount(cfg.grass); W.setLejos(cfg.lejos ?? 1);
  if (sun.shadow.mapSize.x !== cfg.shadow) { sun.shadow.mapSize.set(cfg.shadow, cfg.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  sun.shadow.autoUpdate = cfg.every === 1; sun.shadow.needsUpdate = true;
  scenePass.setSamples(cfg.aa); grade.uniforms.uRays.value = cfg.rays; grade.uniforms.uAO.value = cfg.rays; resize(); store.set('crestabruma-opciones', opts);
}

// ---------- partículas ----------
const PN = 1400, parts = [], pg = new THREE.BufferGeometry();
const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 4), pSz = new Float32Array(PN);
pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('aC', new THREE.BufferAttribute(pCol, 4)); pg.setAttribute('aS', new THREE.BufferAttribute(pSz, 1));
const pMesh = new THREE.Points(pg, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uH: { value: 800 } },
  vertexShader: 'attribute vec4 aC;attribute float aS;varying vec4 c;uniform float uH;void main(){c=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(aS*uH/-m.z,320.);gl_Position=projectionMatrix*m;}',
  // alfa negativo: humo opaco; positivo: luz aditiva
  fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),1.6);if(c.a<0.)gl_FragColor=vec4(c.rgb*a*-c.a,a*-c.a);else gl_FragColor=vec4(c.rgb*a*c.a*2.4,0.);}',
}));
pMesh.frustumCulled = false; scene.add(pMesh);
function spark(p, v, color, size, life, o = {}) { if (parts.length < PN) parts.push({ p: p.clone(), v: v.clone(), c: color.isColor ? color : new THREE.Color(color), s: size, l: life, m: life, g: o.g || 0, k: o.drag ?? 1.5, smoke: o.smoke, grow: o.grow || 0 }); }
const sph = (r = 1) => V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(r);
function burst(p, color, n, sp, size, life, o) { const c = new THREE.Color(color); for (let i = 0; i < n; i++) spark(p, sph(sp * rnd(0.3, 1)), c, size * rnd(0.5, 1.3), life * rnd(0.5, 1), o); }
function stepParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.l -= dt; if (q.l <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    q.v.multiplyScalar(Math.max(0, 1 - q.k * dt)); q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); q.s += q.grow * dt;
  }
  parts.forEach((q, i) => { const t = q.l / q.m, a = Math.min(1, t * 2) * Math.min(1, (1 - t) * 8 + 0.2); q.p.toArray(pPos, i * 3); pCol.set([q.c.r, q.c.g, q.c.b, q.smoke ? -a * q.smoke : a], i * 4); pSz[i] = q.s; });
  pg.setDrawRange(0, parts.length); for (const k in pg.attributes) pg.attributes[k].needsUpdate = true;
}

// ---------- reloj del juego y esperas ----------
let time = 0; const timers = new Set();
const wait = s => new Promise(r => timers.add({ t: time + s, r }));
const tween = (s, f, ease = t => t * t * (3 - 2 * t)) => new Promise(r => timers.add({ a: time, s, f: t => f(ease(t)), r }));
function stepTimers() { for (const t of [...timers]) { if (t.f) { const k = clamp((time - t.a) / t.s, 0, 1); t.f(k); if (k >= 1) { timers.delete(t); t.r(); } } else if (time >= t.t) { timers.delete(t); t.r(); } } }

// ---------- partida ----------
let S = null, mode = 'titulo', busy = false;
const mk = (sp, lv) => { const c = { sp, lv, xp: need(lv), hp: 0, m: [], st: null }; for (const [l, m] of learnset(sp)) if (l <= lv) { if (c.m.length > 3) c.m.shift(); c.m.push({ id: m, u: MOVES[m].u }); } c.hp = maxHp(c); return c; };
const need = l => Math.floor(l * l * l * 0.8);
const stat = (c, i) => Math.floor(SPECIES[c.sp].s[i] * 2 * c.lv / 100) + 5;
const maxHp = c => Math.floor((Math.floor(SPECIES[c.sp].s[0] * 2 * c.lv / 100) + c.lv + 10) * VIDA_ALFA[c.alfa | 0]);
const heal = c => { c.hp = maxHp(c); c.st = null; c.m.forEach(m => { m.u = MOVES[m.id].u; }); };
const alive = () => S.party.filter(c => c.hp > 0);
const newGame = () => ({ v: 1, x: 2, z: 91, yaw: Math.PI, party: [], box: [], bag: { sello: 6, tonico: 3 }, seen: {}, got: {}, flags: {}, loot: {}, lug: {}, hero: nuevo() });
function save() { if (S?.party.length) store.set('crestabruma-partida', S); }
function validSave(s) { return s && s.v === 1 && Array.isArray(s.party) && s.party.length && [...s.party, ...s.box].every(c => SPECIES[c.sp] && c.m.every(m => MOVES[m.id])) ? s : null; }
const ABRE = TACTIL ? 'Toca Menú para usarlos.' : 'Abre el menú con M.';
const sabe = id => tiene(S.hero, id);
// experiencia del viajero
function crecer(xp) {
  const n = ganar(S.hero, xp); hud(); if (!n) return n; snd.play('level');
  if (mode === 'explora') { ring(pl.p, '#ffe2a8', 1); burst(pl.p.clone().add(V3(0, 1, 0)), '#ffd08a', 90, 3, 0.16, 1.4, { g: -1.5 }); }
  cartel(`Nivel ${S.hero.lv}`, S.hero.pts === 1 ? `Tienes 1 punto de habilidad. ${ABRE}` : `Tienes ${S.hero.pts} puntos de habilidad. ${ABRE}`); return n;
}
// ---------- encargos ----------
const puedeMontar = () => S.party.concat(S.box).some(c => MONTA[c.sp]);
const circunstancias = () => ({ emblemas: badges(), lugares: W.LUGARES.filter(l => !S.lug[l.id]).length, alfas: ALFAS.filter(a => !S.alfa[a.id]).length, monta: puedeMontar(), ritmo: opts.ritmo });
function encarga() { while (S.enc.length < 3) S.enc.push(nuevoEncargo(S.enc, circunstancias())); }
function avisa(k, n = 1, d = null) { if (avanza(S.enc, k, n, d) && !B) { paga(); if (k !== 'monta') hud(); } }
// entrega los premios al volver al valle, nunca a medio combate
function paga() {
  for (const e of cumplidos(S.enc)) { S.enc.splice(S.enc.indexOf(e), 1); S.hechos = (S.hechos || 0) + 1; give(e.p, e.m); cartel('Encargo cumplido', `${textoEncargo(e)}. Recibes ${ITEMS[e.p].n} ×${e.m}.`); snd.play('win'); crecer(e.xp); }
  encarga();
}
function completa() { // partidas nuevas y de versiones anteriores
  S.alfa ||= {}; S.enc = Array.isArray(S.enc) ? S.enc.filter(validoEncargo) : []; S.eco ||= 0; S.sinRara ||= 0; encarga();
}
const sale = () => { const r = esRara(S.sinRara, Math.random()); S.sinRara = r ? 0 : S.sinRara + 1; return r ? 1 : 0; };
const give = (id, n) => { S.bag[id] = (S.bag[id] || 0) + n; };

// ---------- mundo ----------
let hero, follower, sites, npcs = [], roam = [], lootObjs = [], boss, title3d;
const pl = { p: V3(), seco: V3(), yaw: Math.PI, v: 0, vy: 0, air: false, plan: false, brio: 1 }, view = { yaw: Math.PI, pitch: 0.12, d: 4.6, shake: 0 };
// ala de tela con la que se planea: dos paños curvos y sus varillas
const ala = (() => {
  const g = new THREE.Group(), P = [], I = [], N = 14, M = 6;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = i / N * 2 - 1, v = j / M, w = 1 - Math.abs(u) ** 1.6 * 0.72, onda = Math.abs(Math.sin(u * 7.85)) * 0.1 * v; P.push(u * 1.55, 0.34 - Math.abs(u) ** 1.7 * 0.36 + Math.sin(v * 3.14) * 0.12 * w, 0.42 - Math.abs(u) * 0.3 - v * (0.95 * w - onda)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const q = new THREE.BufferGeometry(), col = []; for (let i = 0; i < P.length; i += 3) { const u = Math.abs(P[i]) / 1.55, c = new THREE.Color(u > 0.78 ? '#e8c07a' : (Math.abs(u - 0.42) < 0.07 ? '#e8c07a' : '#8f2f22')); col.push(c.r, c.g, c.b); }
  q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(I); q.computeVertexNormals();
  const tela = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })); tela.castShadow = true; g.add(tela);
  const palo = new THREE.MeshStandardMaterial({ color: '#4a3322', roughness: 0.7 }), vara = (a, b, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), palo); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m); };
  for (const l of [-1, 1]) { vara(V3(0, 0.34, 0.42), V3(l * 0.8, 0.22, 0.28), 0.018); vara(V3(l * 0.8, 0.22, 0.28), V3(l * 1.55, -0.02, 0.12), 0.014); vara(V3(l * 0.3, 0.33, 0.35), V3(l * 0.3, -0.12, 0.12), 0.014); } vara(V3(-0.42, -0.12, 0.12), V3(0.42, -0.12, 0.12), 0.02);
  g.position.y = 2.12; g.visible = false; return g;
})();
const camPos = V3(), camLook = V3(); let camFn = null;
const typeColor = id => TYPES[SPECIES[id].t].c;
const spawn = (id, n) => { const c = new Creature(id, SPECIES[id] ? typeColor(id) : '#ff6a1a', n); scene.add(c.group); return c; };
// un alfa salvaje impone aunque su especie sea chica
const gigante = id => { const d = prepare(id).def; return clamp(2.4 / (Math.max(d.at.L, d.at.top) * escala(id)), 1.6, 3.2); };
// una criatura concreta: puede ser rara (otro color) o alfa (más grande)
const spawnDe = m => { const c = spawn(m.sp); if (m.raro) c.u.uTono.value = tono(m.sp) * Math.PI / 180; if (m.alfa) c.crece(m.alfa > 1 ? gigante(m.sp) : 1.2); c.mon = m; return c; };
const sellos = m => `${m.raro ? '<span class="tag" style="--t:#ffe27a">✦ Rara</span> ' : ''}${m.alfa ? '<span class="tag" style="--t:#ff7a6a">Alfa</span> ' : ''}`;
const cara = m => `src="${portrait(m.sp)}"${m.raro ? ` style="filter:hue-rotate(${tono(m.sp)}deg)"` : ''}`;
const ground = (o, x, z) => o.position.set(x, W.groundH(x, z), z);

// retratos para los menús, hechos en Blender
const portrait = retrato;
// espera a que lleguen los modelos; si la red falla, avisa y el juego sigue
const traer = async (...ids) => { try { await Promise.all(ids.filter(id => id && !isReady(id)).map(cargar)); } catch (e) { console.warn(e.message); toast('No se pudo cargar un modelo. Revisa tu conexión.'); } };

const mapBase = document.createElement('canvas');
function drawMapBase() {
  const n = W.CELLS + 1; mapBase.width = mapBase.height = n; const x = mapBase.getContext('2d'), im = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const h = W.heights[i], r = W.maskData[i * 4], p = W.maskData[i * 4 + 1]; const c = h < W.WATER ? [58, 92, 118] : p > 110 ? [222, 190, 142] : r ? [186, 128, 58] : h > 18 ? [126, 112, 116] : [84 + h * 3, 98 + h * 2, 52]; im.data.set([...c, 255], i * 4); }
  x.putImageData(im, 0, 0);
}
const badges = () => RIVALS.filter(r => S.flags[r.id]).length;
function goal() {
  if (S.flags.fin) return { t: 'El valle duerme', s: 'Completa tu registro de criaturas.', x: null };
  const r = RIVALS.find(q => !S.flags[q.id]); if (r) return { t: `Emblema ${badges() + 1} de 3`, s: `Busca a ${r.n}.`, x: r.x, z: r.z };
  return { t: 'El portal está abierto', s: 'Encuentra al Cervastro en las ruinas.', x: BOSS.x, z: BOSS.z };
}
function drawMap() {
  const x = $('#map').getContext('2d'), k = 2.6, s = W.SIZE / W.CELLS; x.save(); x.fillStyle = '#3a3a30'; x.fillRect(0, 0, 300, 300); x.translate(150, 150); x.rotate(view.yaw - Math.PI);
  x.save(); x.scale(s * k, s * k); x.drawImage(mapBase, -(pl.p.x + W.SIZE / 2) / s, -(pl.p.z + W.SIZE / 2) / s); x.restore();
  const dot = (X, Z, c, r, edge) => { let a = (X - pl.p.x) * k, b = (Z - pl.p.z) * k; const d = Math.hypot(a, b); if (d > 132) { if (!edge) return; a *= 132 / d; b *= 132 / d; } x.fillStyle = c; x.strokeStyle = '#1c1218'; x.lineWidth = 3; x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); x.fill(); };
  dot(W.CAMP.x, W.CAMP.z, '#ff9a4a', 7, 1); roam.forEach(q => dot(q.c.group.position.x, q.c.group.position.z, q.raro ? '#ffe27a' : typeColor(q.id), q.raro ? 8 : 5)); for (const l of W.LUGARES) if (S.lug[l.id] || sabe('vista')) dot(l.x, l.z, S.lug[l.id] ? '#f6ead6' : '#8fd3f5', 6); for (const a of alfas) if (!S.alfa[a.id]) dot(a.x, a.z, '#ff5a4a', 8); if (sabe('vista')) lootObjs.forEach(o => dot(o.x, o.z, '#9be06a', 4)); const g = goal(); if (g.x !== null) dot(g.x, g.z, '#d8452b', 10, 1); x.restore();
  x.save(); x.translate(150, 150); x.rotate(view.yaw - pl.yaw); x.fillStyle = '#f6ead6'; x.strokeStyle = '#1c1218'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill(); x.restore();
}
const hpBar = c => { const k = c.hp / maxHp(c); return `<div class="bar"><i class="${k < 0.22 ? 'low' : k < 0.5 ? 'mid' : ''}" style="width:${Math.max(0, k * 100)}%"></i></div>`; };
function hud() {
  const g = goal(), q = S.enc.slice().sort((a, b) => b.a / b.n - a.a / a.n)[0]; $('#goal').innerHTML = `<b>${g.t}</b>${g.s}${q ? `<small>Encargo: ${textoEncargo(q)} (${Math.floor(q.a)}/${q.n})</small>` : ''}`; $('#rb').hidden = !(pl.monta || MONTA[follower?.id]); $('#rb').textContent = pl.monta ? 'Bajar' : 'Montar';
  const h = S.hero; $('#lead').innerHTML = `<div class="chip panel yo"><img alt="Viajero, nivel ${h.lv}" src="${portrait('viajero')}"><b>${h.lv}</b><div class="bar xp"><i style="width:${h.lv >= NIVEL_MAX ? 100 : h.xp / falta(h.lv) * 100}%"></i></div>${h.pts ? '<span>+</span>' : ''}</div>` + S.party.map(c => `<div class="chip panel"><img alt="${SPECIES[c.sp].n}" ${cara(c)}>${hpBar(c)}</div>`).join('');
}
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { e.style.opacity = 0; }, 2600); }
let cartelT; const carteles = [];
function cartel(t, d) { if (/^Nivel/.test(t)) { const i = carteles.findIndex((c, i) => i && /^Nivel/.test(c[0])); if (i > 0) carteles.splice(i, 1); } carteles.push([t, d]); if (carteles.length === 1) sigCartel(); }
function sigCartel() { if (!$('#menu').hidden || B) { cartelT = setTimeout(sigCartel, 500); return; } const e = $('#cartel'), [t, d] = carteles[0]; e.innerHTML = `<h2>${t}</h2><p>${d}</p>`; e.classList.add('on'); clearTimeout(cartelT); cartelT = setTimeout(() => { e.classList.remove('on'); cartelT = setTimeout(() => { carteles.shift(); if (carteles.length) sigCartel(); }, 500); }, 3600); }
const show = (id, on) => { $(id).hidden = !on; };
async function fade(on) { $('#fade').style.opacity = on ? 1 : 0; await wait(0.4); }

// diálogo: avanza con clic, espacio, Enter o E
let next = null;
async function talk(who, lines) { show('#talk', true); for (const l of [].concat(lines)) { $('#dlg').innerHTML = `${who ? `<b>${who}</b>` : ''}${l}`; snd.play('ui'); await new Promise(r => { next = r; }); } next = null; show('#talk', false); }
$('#dlg').onclick = () => next?.();
// pregunta con botones fuera de combate; devuelve el número elegido
let pregR = null;
async function pregunta(who, text, ops) { show('#talk', true); $('#dlg').innerHTML = `${who ? `<b>${who}</b>` : ''}${text}<div class="two">${ops.map((o, i) => `<button class="b ${i ? '' : 'main'}" data-i="${i}">${o}</button>`).join('')}</div>`; snd.play('ui'); const bs = [...$('#dlg').querySelectorAll('button')]; bs[0].focus({ preventScroll: true }); const r = await new Promise(f => { pregR = f; bs.forEach(b => { b.onclick = e => { e.stopPropagation(); f(+b.dataset.i); }; }); }); pregR = null; snd.play('ui'); show('#talk', false); return r; }

function refreshFollower() {
  const c = S.party.find(q => q.hp > 0) || S.party[0]; if (follower && follower.mon === c && follower.id === c.sp) return; follower?.dispose(); follower = null; if (pl.monta && !MONTA[c?.sp]) desmonta(true);
  if (c) { follower = spawnDe(c); const x = pl.p.x - Math.sin(pl.yaw) * 1.8, z = pl.p.z - Math.cos(pl.yaw) * 1.8; ground(follower.group, x, z); }
}
let alfas = [];
// el alfa se planta en la orilla del pasto que da al centro de su zona
const ponAlfas = () => { alfas.forEach(a => a.c?.dispose()); alfas = ALFAS.map((a, i) => { const z = W.ZONES[i]; let x = z.x, y = z.z; for (let k = 0; k < 60; k++) { const q = k * 2.4, d = z.r * (0.55 + 0.4 * k / 60); x = z.x + Math.cos(q) * d; y = z.z + Math.sin(q) * d; if (W.groundH(x, y) > W.WATER + 0.4 && !W.colliders.some(c => Math.hypot(c.x - x, c.z - y) < c.r + 2.2) && !LOOT.some(o => Math.hypot(o[0] - x, o[1] - y) < 4)) break; } return { ...a, x, z: y, c: null }; }); };
function spawnRoam() {
  const near = W.ZONES.filter(z => { const d = Math.hypot(z.x - pl.p.x, z.z - pl.p.z); return d < 62; });
  for (const z of near) {
    // prepara las especies de la zona poco a poco antes de que aparezcan, para no congelar la imagen
    z.sp.forEach(warm); const ready = z.sp.filter(isReady); if (!ready.length) continue;
    if (roam.length >= 5 || roam.filter(r => r.zone === z).length >= 2) continue;
    const a = rnd(6.28), d = rnd(z.r * 0.8), x = z.x + Math.cos(a) * d, y = z.z + Math.sin(a) * d; if (Math.hypot(x - pl.p.x, y - pl.p.z) < 13) continue;
    const id = pick(ready), raro = sale(), c = spawnDe({ sp: id, raro }); ground(c.group, x, y); if (raro) { snd.play('seal'); toast('Algo brilla distinto entre el pasto…'); } roam.push({ id, c, raro, est: 'calma', te: 0, zone: z, lv: Math.round(rnd(z.lv[0], z.lv[1])), tx: x, tz: y, w: rnd(3) }); return;
  }
}
// signo que salta sobre una criatura cuando te nota
const signos = {}; function signo(c, t, color) {
  const k = t + color; if (!signos[k]) { const q = document.createElement('canvas'); q.width = q.height = 128; const x = q.getContext('2d'); x.font = '700 104px "Alegreya Sans",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#1c1218'; x.strokeText(t, 64, 66); x.fillStyle = color; x.fillText(t, 64, 66); const T = new THREE.CanvasTexture(q); T.colorSpace = THREE.SRGBColorSpace; signos[k] = new THREE.SpriteMaterial({ map: T, depthTest: false, fog: false, toneMapped: false }); }
  const s = new THREE.Sprite(signos[k]); c.group.add(s); tween(1.1, q => { const e = Math.min(1, q * 6) * 0.75; s.scale.set(e, e, 1); s.position.y = c.height + 0.45 + Math.min(1, q * 4) * 0.2; }, q => q).then(() => s.removeFromParent());
}
function clearRoam(r) { r.c.dispose(); roam.splice(roam.indexOf(r), 1); }

// ---------- exploración ----------
const keys = {}, stick = { x: 0, y: 0 }; let enc = 0, spawnT = 0, safe = 0, near = null;
const piso = W.PISOS[0], cima = () => W.groundH(piso.x, piso.z) + piso.alto;
// altura donde pisa el viajero: el terreno o la plataforma de la atalaya si ya está arriba
const nada = () => pl.monta && MONTA[follower?.id]?.agua;
const alto = (x, z) => Math.hypot(x - piso.x, z - piso.z) < piso.r && pl.p.y > cima() - 0.7 ? cima() : nada() ? Math.max(W.groundH(x, z), W.WATER + 0.05) : W.groundH(x, z);
function monta() {
  if (busy || mode !== 'explora') return; if (pl.monta) return desmonta(); if (!MONTA[follower?.id]) { toast('Pon al frente una criatura grande para montarla.'); return; } if (pl.air || pl.sube || !follower.lista) return;
  pl.monta = true; snd.cry(follower.id, follower.size); burst(pl.p.clone().add(V3(0, 0.5, 0)), '#d8c8a0', 26, 2, 0.2, 0.6, { smoke: 0.3 }); hud(); if (!S.flags.monta) { S.flags.monta = 1; cartel(`A lomos de ${SPECIES[follower.id].n}`, nada() ? 'También cruza el agua.' : MONTA[follower.id].vuela ? 'Salta y mantén el salto para planear.' : 'Corre mucho más rápido que tú.'); }
}
function desmonta(ya) {
  if (!pl.monta) return; if (W.groundH(pl.p.x, pl.p.z) < W.WATER - 0.3) { if (!ya) { toast('Aquí está muy hondo para bajar.'); return; } pl.p.copy(pl.seco); } pl.monta = false; hero.monta = 0; hud();
}
function solid(x, z) {
  if (Math.hypot(x, z) > 119 || W.groundH(x, z) < W.WATER - 0.35 && !nada()) return true;
  if (badges() < 3 && z < W.RUINS.z + 15.8 && Math.hypot(x - W.RUINS.x, z - W.RUINS.z) < 17) return true;
  if (pl.p.y > W.groundH(x, z) + 5) return false;
  return W.colliders.some(c => Math.abs(c.x - x) < 3 && Math.hypot(c.x - x, c.z - z) < c.r + 0.3) || npcs.some(n => Math.hypot(n.x - x, n.z - z) < 0.8);
}
const turn = (a, b, k) => { let d = (b - a) % 6.28318; if (d > 3.14159) d -= 6.28318; if (d < -3.14159) d += 6.28318; return a + d * Math.min(1, k); };
function explore(dt) {
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stick.x, my = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - stick.y;
  const L = Math.hypot(mx, my), on = !busy && L > 0.15; let sp = 0;
  const max = aguante(S.hero); let trepa = false;
  if (!busy && !pl.air && keys[' '] && !pl.salto) { pl.air = true; pl.vy = 5.4; pl.salto = true; snd.step(false, 1); } if (!keys[' ']) pl.salto = false;
  pl.plan = !busy && pl.air && pl.vy < 0.5 && keys[' '] && (pl.monta ? MONTA[follower?.id]?.vuela : sabe('capa')) && pl.brio > 0;
  if (on) {
    const dir = view.yaw + Math.atan2(-mx, my), corre = keys.shift || L > 0.9 && stick.x ** 2 + stick.y ** 2 > 0.8, top = pl.monta && MONTA[follower?.id] ? MONTA[follower.id].v * (corre || pl.plan ? 1 : 0.55) : pl.plan ? 8.6 : corre ? 7.4 * (sabe('piernas') ? 1.25 : 1) : 3.9;
    pl.yaw = turn(pl.yaw, dir, dt * (pl.plan ? 3.5 : 10)); pl.v += (top - pl.v) * Math.min(1, dt * (pl.air ? 2 : 7));
    const paso = (d, v) => {
      const x = pl.p.x + Math.sin(d) * v * dt, z = pl.p.z + Math.cos(d) * v * dt, st = alto(x, z) - pl.p.y, ok = (a, b) => !solid(a, b) || solid(pl.p.x, pl.p.z) && Math.hypot(a, b) < 119, ox = pl.p.x, oz = pl.p.z;
      if (pl.air ? st < 0.25 : st / Math.max(0.001, v * dt) < 1.25 || trepa) { if (ok(x, z)) { pl.p.x = x; pl.p.z = z; } else if (ok(x, pl.p.z)) pl.p.x = x; else if (ok(pl.p.x, z)) pl.p.z = z; }
      return Math.hypot(pl.p.x - ox, pl.p.z - oz);
    };
    const e = 0.5, cuesta = (W.groundH(pl.p.x + Math.sin(dir) * e, pl.p.z + Math.cos(dir) * e) - W.groundH(pl.p.x, pl.p.z)) / e;
    trepa = !pl.air && !pl.monta && cuesta > 1.05 && sabe('trepar') && pl.brio > 0; const moved = trepa ? paso(dir, Math.min(pl.v, 2.6 / Math.max(1, cuesta))) : paso(pl.plan ? pl.yaw : dir, pl.v); sp = moved / Math.max(dt, 1e-4); safe -= dt; if (pl.monta) avisa('monta', moved);
    const zn = !pl.air && W.zoneAt(pl.p.x, pl.p.z);
    if (zn && moved > 0) { enc += moved; snd.step(true, dt); if (enc > 7 && Math.random() < moved * (sabe('zorro') ? 0.012 : 0.035) && safe <= 0) { enc = 0; battle({ wild: Object.assign(mk(pick(zn.sp), Math.round(rnd(zn.lv[0], zn.lv[1]))), { raro: sale() }) }); return; } } else if (moved > 0 && !pl.air) snd.step(false, dt * pl.v / 4);
  } else pl.v = pl.air ? pl.v * (1 - dt) : 0;
  { // altura: caminar, saltar, planear
    const h = alto(pl.p.x, pl.p.z); if (!pl.air && h < pl.p.y - 1.5 && pl.p.y > cima() - 0.7 && Math.hypot(pl.p.x - piso.x, pl.p.z - piso.z) < 6) { pl.air = true; pl.vy = 0; } const agua = h < W.WATER - 0.35, base = agua ? W.WATER - 0.2 : h;
    if (pl.air) {
      if (pl.plan) pl.vy += (-1.25 - pl.vy) * Math.min(1, dt * 7); else pl.vy = Math.max(-22, pl.vy - 14 * dt);
      pl.p.y += pl.vy * dt;
      if (pl.p.y <= base) { pl.p.y = base; pl.air = pl.plan = false; pl.vy = 0; if (agua) { burst(pl.p, '#cfe6f0', 40, 3, 0.14, 0.7, { g: 8 }); pl.p.copy(pl.seco); toast('El agua está muy honda. Vuelves a la orilla.'); } snd.step(false, 1); }
    } else if (!pl.sube) { pl.p.y = h; if (!agua && W.groundH(pl.p.x, pl.p.z) > W.WATER - 0.2) pl.seco.copy(pl.p); }
    pl.brio = pl.plan ? Math.max(0, pl.brio - dt / 11) : trepa ? Math.max(0, pl.brio - dt / 5.5) : pl.air ? pl.brio : Math.min(max, pl.brio + dt * 0.45);
  }
  const lleno = pl.brio >= max - 0.001; $('#brio').hidden = lleno; if (!lleno) $('#brio').style.setProperty('--k', `${pl.brio / max * 360}deg`);
  hero.monta = pl.monta ? 1 : 0; hero.aire += ((pl.air && !pl.monta ? 1 : 0) - hero.aire) * Math.min(1, dt * 9); hero.planea += ((pl.plan && !pl.monta ? 1 : 0) - hero.planea) * Math.min(1, dt * 6); hero.trepa += ((trepa || pl.sube ? 1 : 0) - hero.trepa) * Math.min(1, dt * 7);
  ala.visible = hero.planea > 0.05; ala.scale.set(hero.planea, 1, 0.4 + 0.6 * hero.planea); ala.rotation.z = Math.sin(time * 2.1) * 0.05;
  hero.group.position.copy(pl.p); hero.group.rotation.y = pl.yaw; hero.update(dt, pl.air || pl.monta ? 0 : sp);
  for (const l of W.LUGARES) if (!S.lug[l.id] && !busy && Math.hypot(l.x - pl.p.x, l.z - pl.p.z) < l.r) { S.lug[l.id] = 1; snd.play('win'); cartel(l.n, l.t); crecer(XP.lugar); avisa('lugar'); save(); }
  if (follower && pl.monta) { // el viajero va sentado sobre el lomo y sigue su vaivén
    const f = follower.group, m = MONTA[follower.id]; f.position.copy(pl.p); f.rotation.y = pl.yaw; follower.lunge += ((pl.air ? 0.35 : 0) - follower.lunge) * Math.min(1, dt * 6); follower.update(dt, pl.air ? 2 : sp); follower.bones.body.updateWorldMatrix(true, false); const q = V3().setFromMatrixPosition(follower.bones.body.matrixWorld);
    hero.group.position.set(pl.p.x + Math.sin(pl.yaw) * m.z, q.y + m.y - 0.9, pl.p.z + Math.cos(pl.yaw) * m.z); if (nada() && sp > 2 && W.groundH(pl.p.x, pl.p.z) < W.WATER && Math.random() < dt * 30) spark(pl.p.clone().add(sph(0.6)).setY(W.WATER + 0.1), V3(rnd(-1, 1), rnd(1, 2.4), rnd(-1, 1)), new THREE.Color('#dff2fa'), 0.12, 0.6, { g: 7 });
  } else if (follower) {
    const f = follower.group, side = 1 + follower.length * 0.75, gx = pl.p.x + Math.cos(view.yaw) * side + Math.sin(view.yaw) * 0.9, gz = pl.p.z - Math.sin(view.yaw) * side + Math.cos(view.yaw) * 0.9, dx = gx - f.position.x, dz = gz - f.position.z, d = Math.hypot(dx, dz), stop = 0.45; let v = 0;
    if (d > 14) ground(f, pl.p.x - Math.sin(pl.yaw) * 3, pl.p.z - Math.cos(pl.yaw) * 3);
    else if (d > stop) { v = Math.min(8.5, (d - stop) * 3.2); ground(f, f.position.x + dx / d * v * dt, f.position.z + dz / d * v * dt); f.rotation.y = turn(f.rotation.y, Math.atan2(dx, dz), dt * 7); }
    follower.update(dt, v);
  }
  spawnT -= dt; if (spawnT < 0) { spawnT = 1.6; if (!busy) spawnRoam(); }
  for (const r of [...roam]) {
    const g = r.c.group, dp = Math.hypot(g.position.x - pl.p.x, g.position.z - pl.p.z); if (dp > 78) { clearRoam(r); continue; }
    r.w -= dt; let v = 0; const px = pl.p.x - g.position.x, pz = pl.p.z - g.position.z, ve = Math.cos(Math.atan2(px, pz) - g.rotation.y), genio = GENIO[r.id], corre = sp > 4.6;
    if (genio && r.est === 'calma' && r.te <= 0 && !busy && safe <= 0 && !pl.air && nota(dp, ve, corre)) { r.est = genio === 'timido' ? 'huye' : 'ataca'; r.te = genio === 'timido' ? 3.2 : 4.5; signo(r.c, '!', genio === 'timido' ? '#8fd3f5' : '#ff6a4a'); snd.play('alerta'); if (genio === 'bravo') snd.cry(r.id, r.c.size); }
    r.te -= dt; if (r.te <= 0 && r.est !== 'calma') { r.est = 'calma'; r.te = 3.5; r.w = 1; }
    if (r.est !== 'calma') { // huye hacia dentro de su pasto o se lanza contra ti
      const fuera = Math.hypot(g.position.x - r.zone.x, g.position.z - r.zone.z) / r.zone.r; let ux = px / dp, uz = pz / dp; if (r.est === 'huye') { ux = -ux; uz = -uz; const k = Math.max(0, fuera - 0.55) * 2.6; ux += (r.zone.x - g.position.x) / r.zone.r * k; uz += (r.zone.z - g.position.z) / r.zone.r * k; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; } else if (fuera > 1.45) r.te = 0;
      v = r.est === 'huye' ? 5.3 : 5.9; const x = g.position.x + ux * v * dt, z = g.position.z + uz * v * dt; if (W.groundH(x, z) > W.WATER - 0.2 || dp < 1) ground(g, x, z); g.rotation.y = turn(g.rotation.y, Math.atan2(ux, uz), dt * 9);
    } else {
      const dx = r.tx - g.position.x, dz = r.tz - g.position.z, d = Math.hypot(dx, dz);
      if (d > 0.3 && r.w < 0) { v = ({ bird: 0.7, caracol: 0.28, medusa: 0.5 })[r.c.def.kind] || (r.c.def.slow ? 0.5 : 1.15); const x = g.position.x + dx / d * v * dt, z = g.position.z + dz / d * v * dt; ground(g, x, z); g.rotation.y = turn(g.rotation.y, Math.atan2(dx, dz), dt * 3); }
      else if (r.w < -0.1) { r.w = rnd(1.5, 5); const a = rnd(6.28), q = rnd(r.zone.r * 0.85); r.tx = r.zone.x + Math.cos(a) * q; r.tz = r.zone.z + Math.sin(a) * q; }
      if (!genio && dp < 5 && r.w > 0 && ve > 0) g.rotation.y = turn(g.rotation.y, Math.atan2(px, pz), dt * 3);
    }
    if (r.raro && Math.random() < dt * 14) spark(top(r.c, rnd(0.2, 1.1)).add(sph(r.c.length * 0.4)), V3(0, rnd(0.3, 0.9), 0), new THREE.Color(Math.random() < 0.5 ? '#fff3c0' : '#ffd050'), rnd(0.07, 0.15), rnd(0.5, 1), { drag: 0.3 });
    r.c.detail(dp < 14 * cfg.lod ? 0 : dp < 30 * cfg.lod ? 1 : 2); r.c.update(dt, v);
    if (!busy && !pl.air && safe <= 0 && dp < 1.1 + r.c.length * 0.5) { const w = Object.assign(mk(r.id, r.lv), { raro: r.raro }), ventaja = r.est === 'ataca' ? -1 : ve < -0.15 && !corre && !pl.monta ? 1 : 0; clearRoam(r); battle({ wild: w, ventaja }); return; }
  }
  for (const a of alfas) {
    const d = Math.hypot(a.x - pl.p.x, a.z - pl.p.z); if (S.alfa[a.id] || d > 84) { a.c?.dispose(); a.c = null; continue; }
    if (!a.c && d < 72) { a.c = spawnDe({ sp: a.sp, alfa: 2 }); ground(a.c.group, a.x, a.z); a.c.group.rotation.y = rnd(6.28); } if (!a.c) continue; a.c.group.visible = true;
    if (d < 9) a.c.group.rotation.y = turn(a.c.group.rotation.y, Math.atan2(pl.p.x - a.x, pl.p.z - a.z), dt * 2); if (d < 12 && !a.ruge) { a.ruge = 1; snd.cry(a.sp, 2.2); signo(a.c, '!', '#ff6a4a'); view.shake = 0.12; } if (d > 24) a.ruge = 0;
    a.c.detail(d < 20 * cfg.lod ? 0 : d < 40 * cfg.lod ? 1 : 2); a.c.update(dt); if (d < 45 && Math.random() < dt * 9) spark(V3(a.x, a.c.group.position.y + 0.1, a.z).add(V3(rnd(-1, 1), rnd(0.4), rnd(-1, 1)).multiplyScalar(a.c.length * 0.55)), V3(0, rnd(0.5, 1.2), 0), new THREE.Color('#ff5a3a'), rnd(0.08, 0.2), rnd(0.7, 1.4), { drag: 0.2 });
  }
  for (const n of npcs) { const d = Math.hypot(n.x - pl.p.x, n.z - pl.p.z); n.c.group.visible = d < 90; n.c.detail(d < 16 * cfg.lod ? 0 : 1); if (d < 40) { n.c.group.rotation.y = turn(n.c.group.rotation.y, d < 6 ? Math.atan2(pl.p.x - n.x, pl.p.z - n.z) : n.r.face, dt * 3); n.c.update(dt); } }
  if (boss) { const d = Math.hypot(BOSS.x - pl.p.x, BOSS.z - pl.p.z); boss.group.visible = d < 95; if (d < 70) { boss.detail(d < 25 ? 0 : d < 45 ? 1 : 2); boss.update(dt); } }
  near = null;
  if (!busy) {
    const at = (x, z, r) => Math.hypot(x - pl.p.x, z - pl.p.z) < r;
    for (const n of npcs) if (at(n.x, n.z, 2.6)) near = { t: 'Hablar', f: () => meet(n) };
    if (at(W.CAMP.x, W.CAMP.z, 3)) near = { t: 'Descansar junto al fuego', f: rest };
    for (const o of lootObjs) if (at(o.x, o.z, 2)) near = { t: 'Recoger', f: () => { S.loot[o.i] = 1; give(o.id, o.n); burst(o.m.position, '#ffd08a', 24, 2, 0.12, 0.8); o.m.removeFromParent(); lootObjs.splice(lootObjs.indexOf(o), 1); snd.play('item'); toast(`${ITEMS[o.id].n} ×${o.n}`); crecer(XP.objeto); save(); } };
    if (at(piso.x, piso.z, 5.2) && pl.p.y < cima() - 2) near = sabe('trepar') ? { t: 'Trepar la atalaya', f: subir } : { t: 'Examinar la atalaya', f: async () => { busy = true; await talk(null, 'El muro tiene grietas donde agarrarse. Con la habilidad Manos de roca podrías trepar.'); busy = false; } };
    for (const a of alfas) if (a.c && at(a.x, a.z, 3 + a.c.length * 0.6)) near = { t: `Desafiar a ${SPECIES[a.sp].n} alfa, nivel ${a.lv}`, f: () => retaAlfa(a) };
    { const l = W.LUGARES.find(q => q.id === 'circulo'); if (at(l.x, l.z, 5)) near = { t: 'Entrar a la Prueba de los Ecos', f: prueba }; }
    if (boss && at(BOSS.x, BOSS.z, 5.5)) near = { t: 'Acercarse al Cervastro', f: finalFight };
    if (badges() < 3 && at(0, W.RUINS.z + 16.5, 4)) near = { t: 'Examinar el portal', f: async () => { busy = true; await talk('Portal sellado', `El sello pide tres emblemas. Llevas ${badges()}.`); busy = false; } };
  }
  if (pl.air) near = null; $('#hint').hidden = !near; if (near) $('#hint').innerHTML = `<kbd>E</kbd> ${near.t}`;
  // cámara
  const alza = pl.monta && follower ? hero.group.position.y - pl.p.y : 0, lejos = view.d * (pl.monta ? 1.35 : 1), h = 1.45 + alza, c = Math.cos(view.pitch), want = V3(pl.p.x - Math.sin(view.yaw) * c * lejos - Math.cos(view.yaw) * 0.55, pl.p.y + h + Math.sin(view.pitch) * lejos, pl.p.z - Math.cos(view.yaw) * c * lejos + Math.sin(view.yaw) * 0.55);
  want.y = Math.max(want.y, W.groundH(want.x, want.z) + 0.45, W.WATER + 0.4);
  const k = 1 - Math.exp(-dt * 11); camPos.lerp(want, k); camLook.lerp(V3(pl.p.x - Math.cos(view.yaw) * 0.45, pl.p.y + h, pl.p.z + Math.sin(view.yaw) * 0.45), 1 - Math.exp(-dt * 16));
}
// sube por el muro de la atalaya hasta la plataforma
async function subir() {
  desmonta();
  busy = true; const a = Math.atan2(pl.p.x - piso.x, pl.p.z - piso.z), y0 = pl.p.y, y1 = cima(), R = 3.15; pl.yaw = a + Math.PI; pl.sube = true;
  await tween(3.4, t => { const k = Math.min(1, t / 0.93), q = Math.max(0, (t - 0.93) / 0.07); pl.p.set(piso.x + Math.sin(a) * (R + (1.2 - R) * q), y0 + (y1 + 0.05 - y0) * k, piso.z + Math.cos(a) * (R + (1.2 - R) * q)); }, t => t);
  pl.sube = false; pl.p.y = y1; busy = false; if (!S.flags.cima) { S.flags.cima = 1; cartel('La cima de la atalaya', sabe('capa') ? 'Salta y mantén el botón de salto para planear.' : 'Con la Capa de halcón podrías planear desde aquí.'); crecer(XP.lugar); save(); }
}
async function rest() { busy = true; await fade(1); [...S.party, ...S.box].forEach(heal); S.x = pl.p.x; S.z = pl.p.z; save(); snd.play('heal'); refreshFollower(); hud(); await wait(0.5); await fade(0); toast('Tus criaturas descansaron. Partida guardada.'); busy = false; }
async function meet(n) {
  busy = true; const r = n.r, i = RIVALS.indexOf(r);
  if (S.flags[r.id]) {
    if (badges() < 3) { await talk(r.n, r.done); busy = false; return; }
    if (!await pregunta(r.n, 'Mis criaturas siguieron entrenando. ¿Una revancha, ahora a tu nivel?', ['Pelear', 'Otro día']) && await battle({ rival: { ...r, team: revancha(r.team, nivelMax()) }, xp: 60 })) { busy = true; give('sellomayor', 2); give('tonicomayor', 1); snd.play('item'); await talk(r.n, 'Otra vez tú. Toma: Sello mayor ×2 y Tónico dorado ×1.'); save(); }
    busy = false; return;
  }
  if (i && !S.flags[RIVALS[i - 1].id]) { await talk(r.n, `Todavía no. Primero gánate el emblema de ${RIVALS[i - 1].n.split(',')[0]}.`); busy = false; return; }
  await talk(r.n, r.hi); const won = await battle({ rival: r });
  if (won) { busy = true; S.flags[r.id] = 1; for (const k in r.give) give(k, r.give[k]); await talk(r.n, [r.win, 'Recibes: ' + Object.entries(r.give).map(([k, v]) => `${ITEMS[k].n} ×${v}`).join(', ') + '.']); snd.play('item'); hud(); save(); if (badges() === 3) { sites.seal.visible = false; toast('El sello del portal se apagó.'); } }
  busy = false;
}
async function retaAlfa(a) {
  const w = Object.assign(mk(a.sp, a.lv), { alfa: 2 }); w.hp = maxHp(w); const won = await battle({ wild: w, alfa: a.id }); busy = false; if (!won) return;
  for (const k in a.da) give(k, a.da[k]); const n = ALFAS.filter(q => S.alfa[q.id]).length; cartel(`Alfas: ${n} de ${ALFAS.length}`, 'Recibes ' + Object.entries(a.da).map(([k, v]) => `${ITEMS[k].n} ×${v}`).join(', ') + '.'); crecer(80); avisa('alfa'); save();
}
const nivelMax = () => Math.max(...S.party.map(c => c.lv)), lista = o => Object.entries(o).map(([k, v]) => `${ITEMS[k].n} ×${v}`).join(', ');
// combates seguidos: cada ronda ganada suma premio, pero si caes pierdes lo que no hayas cobrado
async function prueba() {
  busy = true; const Q2 = 'Prueba de los Ecos';
  if (!badges()) { await talk(Q2, 'Las espirales están apagadas. Vuelve cuando tengas tu primer emblema.'); busy = false; return; }
  if (await pregunta(Q2, `Las piedras repiten a las criaturas que pasaron por aquí. Cada ronda es más dura y suma un premio. Puedes cobrar y salir cuando quieras; si caes, pierdes lo que lleves.${S.eco ? ` Tu récord: ${S.eco} rondas.` : ''}`, ['Empezar', 'Ahora no'])) { busy = false; return; }
  const nivel = nivelMax(), bolsa = {}; let n = 0;
  for (;;) {
    const won = await battle({ rival: { n: `Eco ${n + 1}`, team: ecos(n, nivel) }, xp: 14 + n * 6 }); busy = true;
    if (!won) { await talk(Q2, `Caíste en la ronda ${n + 1}. ${n ? 'Lo que llevabas se quedó entre las piedras.' : 'Las piedras vuelven a callar.'}`); break; }
    const [k, m] = premioEco(n); bolsa[k] = (bolsa[k] || 0) + m; n++; if (n > S.eco) S.eco = n; avisa('eco');
    S.party.forEach(c => { if (c.hp > 0) c.hp = Math.min(maxHp(c), c.hp + Math.ceil(maxHp(c) * 0.25)); }); hud();
    if (await pregunta(Q2, `Ronda ${n} superada. Tus criaturas recuperan un poco de vida. Llevas: ${lista(bolsa)}.`, ['Seguir', 'Cobrar y salir'])) { for (const q in bolsa) give(q, bolsa[q]); snd.play('item'); cartel(`${n} ${n > 1 ? 'rondas' : 'ronda'}`, `Te llevas ${lista(bolsa)}.`); break; }
  }
  hud(); save(); busy = false;
}
async function finalFight() {
  busy = true; await talk('Cervastro', ['El aire se enfría. Sus astas alumbran las columnas.', 'Baja la cabeza y te mide con la mirada.']); boss.group.visible = false; const b = boss; b.detail(0); boss = null;
  const won = await battle({ wild: mk(BOSS.sp, BOSS.lv), boss: true });
  if (won) { b.dispose(); S.flags.fin = 1; busy = true; hud(); save(); await talk(null, [S.got.cervastro ? 'El Cervastro camina ahora a tu lado. El valle, por fin, duerme tranquilo.' : 'El Cervastro inclina las astas, satisfecho, y se pierde entre la bruma.', `Terminaste la historia de Crestabruma con ${Object.keys(S.got).length} de ${DEX.length} criaturas vinculadas. Puedes seguir explorando.`]); } else { boss = b; boss.group.visible = true; }
  busy = false;
}

// ---------- combate ----------
let B = null, menuResolve = null, sayResolve = null;
const say = async (t, s = 1.35) => { $('#msg').textContent = t; await Promise.race([wait(s), new Promise(r => { sayResolve = r; })]); sayResolve = null; };
$('#msg').onclick = () => sayResolve?.();
function choose(list, back) {
  const o = $('#opts'); const L = back ? [...list, { t: 'Volver', back: 1 }] : list;
  o.innerHTML = L.map((x, i) => `<button class="b" ${x.off ? 'disabled' : ''} style="--t:${x.c || 'var(--line)'}" data-i="${i}"><span>${x.t}</span>${x.s ? `<small>${x.s}</small>` : ''}</button>`).join('');
  o.style.overflowY = L.length > 6 ? 'auto' : ''; const bs = [...o.querySelectorAll('button')]; bs.find(b => !b.disabled)?.focus({ preventScroll: true });
  return new Promise(r => { menuResolve = i => { if (!L[i] || L[i].off) return; menuResolve = null; snd.play('ui'); o.innerHTML = ''; r(L[i].back ? -1 : i); }; menuResolve.back = back ? L.length - 1 : -1; bs.forEach(b => { b.onclick = () => menuResolve?.(+b.dataset.i); }); });
}
function cards() {
  if (!B) return; const card = (c, me) => { const s = SPECIES[c.sp], t = TYPES[s.t], lo = need(c.lv), hi = need(c.lv + 1);
    return `<header><h2>${s.n}</h2><span>Nv. ${c.lv}</span></header>${hpBar(c)}<div class="row"><span>${sellos(c)}<span class="tag" style="--t:${t.c}">${t.n}</span> ${c.st ? `<span class="tag" style="--t:${STATUS[c.st].c}">${STATUS[c.st].n}</span>` : ''}</span><span>${me ? `${c.hp} / ${maxHp(c)}` : S.got[c.sp] ? 'Ya vinculada' : ''}</span></div>${me ? `<div class="bar xp"><i style="width:${clamp((c.xp - lo) / (hi - lo) * 100, 0, 100)}%"></i></div>` : ''}`; };
  $('#foe').innerHTML = card(B.e, false); $('#ally').innerHTML = card(B.a, true);
}
function arena() { // busca un claro parejo cerca
  let best = null;
  for (let i = 0; i < 90; i++) {
    const a = rnd(6.28), d = i < 4 ? i : rnd(16), x = pl.p.x + Math.cos(a) * d, z = pl.p.z + Math.sin(a) * d, dir = rnd(-0.9, 0.9) + Math.PI; let c = d * 0.12;
    if (Math.hypot(x, z) > 112) continue;
    const fx2 = Math.sin(dir), fz = Math.cos(dir);
    for (let t = -9; t <= 6; t += 1.5) for (const q of [-1.6, 0, 1.6]) { const X = x + fx2 * t + fz * q, Z = z + fz * t - fx2 * q; c += Math.abs(W.groundH(X, Z) - W.groundH(x, z)) * 1.2; if (W.groundH(X, Z) < W.WATER + 0.3) c += 6; if (W.colliders.some(o => Math.hypot(o.x - X, o.z - Z) < o.r + 1.1)) c += 7; }
    if (npcs.some(n => Math.hypot(n.x - x, n.z - z) < 5)) c += 2;
    if (!best || c < best.c) best = { c, x, z, dir };
  }
  return best;
}
const top = (c, k = 0.6) => c.group.position.clone().add(V3(0, c.height * k, 0));
const toPos = (g, base, d) => ground(g, base.x + Math.sin(B.dir) * d, base.z + Math.cos(B.dir) * d);
function shotWide(t) {
  const A = B.A.group.position, E = B.E.group.position, r = V3(-Math.cos(B.dir), 0, Math.sin(B.dir)), f = V3(Math.sin(B.dir), 0, Math.cos(B.dir)), s = Math.max(B.A.height, B.E.height * 0.8), sw = Math.sin(t * 0.22) * 0.35;
  const p = A.clone().addScaledVector(f, -2.3 - s * 1.05).addScaledVector(r, 1.35 + s * 0.45 + sw); p.y = Math.max(A.y + 0.75 + s * 0.72, W.groundH(p.x, p.z) + 0.4); return [p, A.clone().lerp(E, 0.62).add(V3(0, 0.25 + B.E.height * 0.42, 0)), 40];
}
function shotFace(c, side = 1, k = 1) { return () => { const g = c.group, y = g.rotation.y + 0.55 * side, d = (1.1 + Math.max(c.height, c.length * 0.85) * 1.75) * k, p = g.position.clone().add(V3(Math.sin(y) * d, c.height * 0.72, Math.cos(y) * d)); p.y = Math.max(p.y, W.groundH(p.x, p.z) + 0.3); return [p, g.position.clone().add(V3(0, c.height * 0.58, 0)), 40]; }; }
async function enter(side, mon) {
  await traer(mon.sp);
  const c = spawnDe(mon); B[side === 'a' ? 'A' : 'E'] = c; toPos(c.group, B, side === 'a' ? -B.gap : B.gap); c.group.rotation.y = B.dir + (side === 'a' ? 0 : Math.PI);
  if (side === 'a') { B.a = mon; B.used.add(mon); } else { B.e = mon; S.seen[mon.sp] = 1; }
  c.mod = { atk: 0, def: 0 }; c.group.visible = false; return c;
}
async function appear(c, color) { ring(c.group.position, color, 1.3); burst(top(c), color, 50, 3.5, 0.16, 0.9); snd.play('in'); c.group.visible = true; const s = c.scale; await tween(0.45, t => { c.inner.scale.setScalar(s * (0.2 + 0.8 * t)); c.u.uFlashA.value = 1 - t; }); snd.cry(c.id, c.size); }
function ring(p, color, r) { const c = new THREE.Color(color); for (let i = 0; i < 56; i++) { const a = i / 56 * 6.283; const q = V3(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); q.y = W.groundH(q.x, q.z) + 0.06; spark(q, V3(0, rnd(0.2, 1), 0), c, 0.11, rnd(0.5, 1)); } }

async function battle(o) {
  busy = true; mode = 'combate'; show('#hud', false); $('#cartel').classList.remove('on'); snd.music('combate'); snd.play('start');
  await fade(1); await traer(alive()[0].sp, o.wild?.sp, o.rival?.team[0][0]); o.rival?.team.forEach(([q]) => warm(q)); S.party.forEach(q => warm(q.sp)); roam.slice().forEach(clearRoam); alfas.forEach(a => { if (a.c) a.c.group.visible = false; }); hero.group.visible = false; if (follower) follower.group.visible = false;
  const foes = o.rival ? o.rival.team.map(([s, l]) => mk(s, l)) : [o.wild], a = arena() || { x: pl.p.x, z: pl.p.z, dir: Math.PI };
  B = { ...a, used: new Set(), turns: 0, rival: o.rival, boss: o.boss, gap: 0, orden: {}, escudo: false, duo: false, trazo: false, mandado: false, ventaja: o.ventaja || 0 };
  const first = alive()[0], sz = id => prepareSize(id); B.gap = 1.25 + (sz(first.sp) + sz(foes[0].sp) * (foes[0].alfa ? gigante(foes[0].sp) : 1)) * 0.42;
  await enter('e', foes.shift()); await enter('a', first);
  W.uClear.value.set(a.x, a.z, 9.5, 1);
  heroEnCombate(); camFn = shotFace(B.E, 1, 1.1); snapCam(); show('#battle', true); $('#opts').innerHTML = ''; $('#msg').textContent = ''; cards(); show('#foe', false); show('#ally', false); await fade(0);
  await appear(B.E, typeColor(B.e.sp)); show('#foe', true); await say(o.rival ? `${o.rival.n} llama a ${name(B.e)}.` : o.boss ? 'El Cervastro alza las astas.' : B.e.alfa ? `${name(B.e)} alfa ruge y te encara.` : B.e.raro ? `¡${name(B.e)} brilla con colores que nadie ha visto!` : B.ventaja > 0 ? `Un ${name(B.e)} salvaje, y no te vio llegar.` : B.ventaja < 0 ? `Un ${name(B.e)} salvaje se te echa encima.` : `Un ${name(B.e)} salvaje te cierra el paso.`, 1.7);
  if (B.ventaja > 0) { B.E.mod.def = -1; avisa('sorpresa'); await say('Lo tomaste por sorpresa: baja su defensa y pierde el primer turno.', 1.9); }
  camFn = shotWide; await wait(0.35); await appear(B.A, typeColor(B.a.sp)); show('#ally', true); await say(`Adelante, ${name(B.a)}.`, 0.9);
  let res = null;
  while (!res) { res = await round(foes); }
  // cierre
  if (res === 'gana' || res === 'vinculo') { snd.play('win'); }
  await wait(0.2); const evolve = S.party.filter(c => B.used.has(c) && c.hp > 0 && SPECIES[c.sp].evo && c.lv >= SPECIES[c.sp].evo[1]);
  if (res !== 'pierde') for (const c of evolve) await evolution(c);
  const lvE = B.e.lv; await fade(1); B.A?.dispose(); B.E?.dispose(); B = null; hero.lunge = hero.brazo = 0; camFn = null; W.uClear.value.w = 0; show('#battle', false); hero.group.visible = true; fx.intensity = 0;
  S.party.forEach(c => { if (c.hp > 0) c.st = null; });
  if (res === 'pierde') { S.party.forEach(heal); pl.monta = false; pl.p.set(W.CAMP.x, 0, W.CAMP.z + 3); toast('Despiertas junto al fuego. Tus criaturas ya descansaron.'); }
  if (o.alfa && (res === 'gana' || res === 'vinculo')) S.alfa[o.alfa] = 1;
  follower?.dispose(); follower = null; refreshFollower(); view.shake = 0; mode = 'explora'; safe = 2.2; enc = 0; snd.music('valle'); if (res === 'gana' || res === 'vinculo') crecer(o.xp ?? (o.rival ? XP.guardian : o.boss ? XP.jefe : XP.salvaje(lvE))); paga(); hud(); show('#hud', true); explore(0.001); snapCam(1); S.x = pl.p.x; S.z = pl.p.z; if (!o.boss && !o.rival && !o.alfa) busy = false; save(); await fade(0); return res === 'gana' || res === 'vinculo';
}
const name = c => SPECIES[c.sp].n;

// ---------- golpes a tiempo ----------
// un aro se cierra sobre el blanco; tocar cuando llega al borde mejora el golpe, el bloqueo o el sello
let P = null; const vibra = ms => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };
const LEMA = { a: ['', '¡Bien!', '¡Perfecto!'], e: ['', 'Bloqueas', '¡Bloqueo perfecto!'], s: ['', 'Buen trazo', '¡Trazo perfecto!'] };
function pulso(c, dur, w) {
  if (!opts.ritmo) return Promise.resolve(-1);
  return new Promise(r => { P = { c, w, t0: time, t1: time + dur, r }; const e = $('#ritmo'); e.className = w; e.hidden = false; e.lastElementChild.textContent = ''; stepPulso(); });
}
function finPulso(g, tarde) { const q = P; P = null; const e = $('#ritmo'), n = e.lastElementChild; n.textContent = LEMA[q.w][g] || (tarde ? '' : 'Muy pronto'); e.classList.add(['mal', 'bien', 'perf'][g]); if (g) { snd.play(g > 1 ? 'perfecto' : 'bien'); vibra(g > 1 ? 45 : 18); } wait(0.55).then(() => { if (!P) e.hidden = true; }); q.r(g); }
function toca() { if (!P) return false; if (time > P.t0 + 0.3) finPulso(juzga(time - P.t1)); return true; }
function stepPulso() {
  if (!P) return; if (time > P.t1 + 0.19) return finPulso(0, true); const e = $('#ritmo'), k = clamp((P.t1 - time) / (P.t1 - P.t0), 0, 1); let x = 0.5, y = 0.42;
  if (P.c) { const p = top(P.c, 0.55).project(cam); x = clamp((p.x + 1) / 2, 0.16, 0.84); y = clamp((1 - p.y) / 2, 0.2, 0.6); }
  e.style.left = `${x * 100}%`; e.style.top = `${y * 100}%`; e.firstElementChild.style.transform = `scale(${1 + k * 2.4})`; e.firstElementChild.style.opacity = 0.35 + 0.65 * (1 - k);
}
async function ensena(k) { if (!opts.ritmo || S.flags['r' + k]) return; S.flags['r' + k] = 1; await say({ a: `Un aro se cerrará sobre el rival. ${TACTIL ? 'Toca la pantalla' : 'Pulsa Espacio o haz clic'} justo cuando llegue al círculo y pegarás más fuerte.`, e: `Ahora te atacan. ${TACTIL ? 'Toca' : 'Pulsa'} cuando el aro se cierre y recibirás menos daño.`, s: 'También puedes acertar el momento al trazar: el sello será más firme.' }[k], 6); }
const prepareSize = id => prepare(id).def.at.L * escala(id);

// el viajero acompaña el combate a un lado de su criatura
function heroEnCombate() { const g = hero.group, r = 1.5 + B.A.length * 0.35, d = -B.gap + 0.9; g.position.set(B.x + Math.sin(B.dir) * d + Math.cos(B.dir) * r, 0, B.z + Math.cos(B.dir) * d - Math.sin(B.dir) * r); g.position.y = W.groundH(g.position.x, g.position.z); g.rotation.y = B.dir - 0.25; hero.aire = hero.planea = hero.trepa = hero.monta = 0; ala.visible = false; g.visible = true; }
const quedan = id => sabe(id) ? (sabe('aliento2') ? 2 : 1) - (B.orden[id] || 0) : 0;
// órdenes del viajero: una por turno, sin gastar el turno de la criatura
async function mando() {
  const L = ORDENES.filter(sabe), i = await choose(L.map(k => ({ t: HABILIDADES[k].n, s: `${HABILIDADES[k].uso} · ${quedan(k)}`, c: HABILIDADES[k].c, off: quedan(k) < 1 || k === 'animo' && B.a.hp >= maxHp(B.a) && !B.a.st })), true); if (i < 0) return;
  const k = L[i], q = HABILIDADES[k], me = B.a, foe = B.e; B.orden[k] = (B.orden[k] || 0) + 1; B.mandado = true; $('#msg').textContent = `${q.n}.`;
  if (k === 'escudo') { B.escudo = true; tween(0.35, t => { hero.brazo = t; }); ring(B.A.group.position, q.c, 1.4); burst(top(B.A), q.c, 40, 2, 0.14, 0.9); snd.play('guard'); await say(`Te plantas con el escudo junto a ${name(me)}.`, 1.3); return; }
  await tween(0.3, t => { hero.lunge = t; });
  if (k === 'animo') { me.hp = Math.min(maxHp(me), me.hp + Math.ceil(maxHp(me) * 0.3)); me.st = null; snd.play('heal'); burst(top(B.A), q.c, 60, 1.8, 0.15, 1.1, { g: -1.5 }); cards(); await say(`${name(me)} te escucha y recobra fuerzas.`, 1.3); }
  if (k === 'flecha') { const a = top(hero, 0.8), b = top(B.E, 0.55); snd.play('arrow'); await tween(0.28, t => { const p = a.clone().lerp(b, t); p.y += Math.sin(t * 3.14) * 0.5; for (let j = 0; j < 4; j++) spark(p.clone().add(sph(0.03)), sph(0.1), new THREE.Color(q.c), 0.1, 0.3); }, t => t); const d = Math.min(foe.hp - 1, Math.max(1, Math.floor(maxHp(foe) * (B.boss ? 0.1 : 0.18)))); burst(b, q.c, 40, 4, 0.1, 0.5); B.E.u.uFlashA.value = 0.8; view.shake = 0.15; snd.play('hit'); damage('e', d, q.c); if (B.E.mod.def > -3) B.E.mod.def--; await say(`La flecha abre la guardia de ${name(foe)}.`, 1.3); }
  if (k === 'duo') { B.duo = true; ring(B.A.group.position, q.c, 1.2); burst(top(B.A), q.c, 70, 2.4, 0.15, 1.1, { g: -1 }); snd.play('level'); await say(`${name(me)} y tú atacarán a la vez.`, 1.3); }
  tween(0.35, t => { hero.lunge = 1 - t; });
}
async function round(foes) {
  B.mandado = false; const act = await order(); if (!act) return null; if (act.k === 'huye') return 'huye'; if (act.k === 'vinculo') return 'vinculo';
  const usable = B.e.m.filter(m => m.u > 0 && !(m.id === 'aliento' && B.e.hp > maxHp(B.e) * 0.55));
  const score = m => { const q = MOVES[m.id]; return (q.p ? q.p * eff(q.t, SPECIES[B.a.sp].t) * (q.t === SPECIES[B.e.sp].t ? 1.4 : 1) : B.turns < 2 ? 45 : 14) * rnd(0.6, 1.1); };
  const em = usable.length ? (B.rival || B.boss ? usable.map(m => [score(m), m]).sort((x, y) => y[0] - x[0])[0][1] : pick(usable)) : { id: 'forcejeo', u: 9 };
  const first = act.k !== 'mov' || stat(B.a, 3) * (B.a.st === 'aturde' ? 0.5 : 1) >= stat(B.e, 3) * (B.e.st === 'aturde' ? 0.5 : 1) * rnd(0.96, 1.04);
  B.turns++; const seq = B.turns === 1 && B.ventaja ? (B.ventaja > 0 ? ['a'] : ['e', 'a']) : first ? ['a', 'e'] : ['e', 'a'];
  for (const w of seq) { if (w === 'a' && act.k !== 'mov') continue; await strike(w, w === 'a' ? act.m : em); const r = await falls(foes); if (r) return r === 'sigue' ? null : r; }
  for (const w of ['a', 'e']) { const c = B[w]; if (c.st === 'quema' && c.hp > 0) { const d = Math.max(1, Math.floor(maxHp(c) / 14)); burst(top(w === 'a' ? B.A : B.E), '#ff6a24', 22, 1.4, 0.16, 0.7, { g: -2 }); damage(w, d, '#ff9a5a'); await say(`${name(c)} se resiente de la quemadura.`, 1); const r = await falls(foes); if (r) return r === 'sigue' ? null : r; } }
  return null;
}
async function order() {
  for (;;) {
    $('#msg').textContent = `¿Qué hará ${name(B.a)}?`; camFn = shotWide; const seals = (S.bag.sello || 0) + (S.bag.sellomayor || 0);
    const k = await choose([{ t: 'Atacar', s: 'Elegir movimiento', c: '#d8452b' }, { t: 'Vincular', s: B.rival ? 'Solo con salvajes' : `${seals} sellos`, c: '#ffd08a', off: B.rival || !seals }, { t: 'Mochila', s: 'Tónicos y esencias', c: '#8fc43a' }, { t: 'Cambiar', s: `${alive().length} en pie`, c: '#6fd0ff', off: alive().length < 2 }, ...(B.rival || B.boss ? [] : [{ t: 'Huir', s: 'Volver al valle' }]), ...(ORDENES.some(sabe) ? [{ t: 'Viajero', s: B.mandado ? 'Ya diste una orden' : 'No gasta el turno', c: '#f6ead6', off: B.mandado || !ORDENES.some(k => quedan(k) > 0) }] : [])]);
    if (k === 0) {
      if (B.a.m.every(m => m.u <= 0)) return { k: 'mov', m: { id: 'forcejeo', u: 9 } };
      const i = await choose(B.a.m.map(m => { const q = MOVES[m.id], e = q.p ? eff(q.t, SPECIES[B.e.sp].t) : 1; return { t: q.n, s: `${TYPES[q.t].n} · ${m.u}/${q.u}${e > 1 ? ' · muy eficaz' : e < 1 ? ' · poco eficaz' : ''}`, c: TYPES[q.t].c, off: m.u <= 0 }; }), true); if (i >= 0) return { k: 'mov', m: B.a.m[i] };
    } else if (k === 1) {
      const L = ['sello', 'sellomayor'].filter(i => S.bag[i]), i = await choose(L.map(q => ({ t: ITEMS[q].n, s: `×${S.bag[q]}`, c: '#ffd08a' })), true); if (i >= 0) { if (await bind(L[i])) return { k: 'vinculo' }; if (sabe('doble') && !B.trazo) { B.trazo = true; await say('Trazas de nuevo antes de que reaccione.', 1); continue; } return { k: 'nada' }; }
    } else if (k === 2) {
      const L = ['tonico', 'tonicomayor', 'esencia'].filter(i => S.bag[i]); if (!L.length) { await say('No llevas tónicos.', 1); continue; }
      const i = await choose(L.map(q => ({ t: ITEMS[q].n, s: `×${S.bag[q]} · ${ITEMS[q].d}`, c: '#8fc43a' })), true); if (i < 0) continue;
      const T = S.party.filter(c => usableOn(L[i], c)); if (!T.length) { await say('Ahora no serviría de nada.', 1); continue; }
      const j = await choose(T.map(c => ({ t: name(c), s: `${c.hp} / ${maxHp(c)}` })), true); if (j < 0) continue; useItem(L[i], T[j]); snd.play('heal'); if (T[j] === B.a) burst(top(B.A), '#a8e06a', 40, 1.6, 0.14, 1, { g: -1.5 }); cards(); await say(`${name(T[j])} recibe ${ITEMS[L[i]].n}.`); return { k: 'nada' };
    } else if (k === 3) { if (await swap(true)) return { k: 'nada' }; } else if (k === 5 || k === 4 && (B.rival || B.boss)) await mando(); else if (k === 4) {
      if (Math.random() < clamp(0.55 + (stat(B.a, 3) - stat(B.e, 3)) / 60, 0.35, 1)) { await say('Te alejas entre el pasto.', 1); return { k: 'huye' }; } await say('No encuentras por dónde salir.', 1.1); return { k: 'nada' };
    }
  }
}
const usableOn = (id, c) => ITEMS[id].k === 'revive' ? c.hp <= 0 : c.hp > 0 && (c.hp < maxHp(c) || c.st && id === 'tonicomayor');
function useItem(id, c) { const it = ITEMS[id]; S.bag[id]--; if (it.k === 'revive') { c.hp = Math.ceil(maxHp(c) * it.v); c.st = null; } else { c.hp = Math.min(maxHp(c), c.hp + it.v); if (id === 'tonicomayor') c.st = null; } }
async function swap(back) {
  const L = alive().filter(c => c !== B.a); $('#msg').textContent = '¿Quién entra?'; const i = await choose(L.map(c => ({ t: name(c), s: `Nv. ${c.lv} · ${c.hp}/${maxHp(c)}`, c: typeColor(c.sp) })), back); if (i < 0) return false;
  if (back) await say(`${name(B.a)}, regresa.`, 0.8); burst(top(B.A), typeColor(B.a.sp), 40, 2.5, 0.14, 0.7); B.A.dispose(); const c = await enter('a', L[i]); cards(); await appear(c, typeColor(L[i].sp)); await say(`Adelante, ${name(L[i])}.`, 0.8); return true;
}
function number(c, t, color) { const p = top(c, 0.95).project(cam); const e = document.createElement('div'); e.className = 'num'; e.textContent = t; e.style.cssText = `left:${(p.x + 1) * 50}%;top:${(1 - p.y) * 50}%;color:${color}`; $('#nums').append(e); setTimeout(() => e.remove(), 1200); }
function damage(w, d, color = '#fff') { const c = B[w]; c.hp = Math.max(0, c.hp - d); number(w === 'a' ? B.A : B.E, d, color); cards(); }

async function strike(w, m) {
  const me = B[w], ot = w === 'a' ? 'e' : 'a', foe = B[ot], M = w === 'a' ? B.A : B.E, F = w === 'a' ? B.E : B.A, q = MOVES[m.id], col = TYPES[q.t].c;
  if (me.hp <= 0 || foe.hp <= 0) return; if (MOVES[m.id].p) await ensena(w);
  if (me.st === 'hiela') { if (Math.random() < 0.4) { me.st = null; cards(); await say(`${name(me)} rompe el hielo.`, 1); } else { burst(top(M), '#8ad8ff', 20, 1, 0.12, 0.7); await say(`${name(me)} está congelado.`, 1.1); return; } }
  if (me.st === 'aturde' && Math.random() < 0.25) { burst(top(M), '#c3b2ff', 24, 2, 0.1, 0.5); await say(`${name(me)} está aturdido y no reacciona.`, 1.1); return; }
  m.u--; camFn = w === 'a' ? shotWide : shotFace(M, -1, 1.25); $('#msg').textContent = `${name(me)} usa ${q.n}.`; const duo = w === 'a' && B.duo && q.p > 0, golpe = q.p && !duo ? pulso(w === 'a' ? F : null, alImpacto(q), w) : null; await wait(0.55);
  if (duo) { B.duo = false; tween(0.4, t => { hero.lunge = Math.sin(t * 3.14); }); }
  let hit = duo || Math.random() * 100 < q.a;
  if (q.p) await animate(M, F, q, hit); else { await tween(0.35, t => { M.lunge = Math.sin(t * 3.14) * 0.7; }); burst(top(M), col, 40, 2, 0.14, 0.9); snd.cry(M.id, M.size); }
  const g = duo ? 2 : golpe ? await golpe : 0; if (w === 'a' && g === 2) hit = true; // un golpe perfecto nunca falla
  if (!hit) { camFn = shotWide; await say('El ataque falla.', 1); return; }
  if (q.p) {
    const e = eff(q.t, SPECIES[foe.sp].t), crit = duo || Math.random() < 0.07, st = i => i >= 0 ? 1 + i * 0.4 : 1 / (1 - i * 0.4);
    const d = Math.max(1, Math.floor(((2 * me.lv / 5 + 2) * q.p * (stat(me, 1) * st(M.mod.atk) * (me.st === 'quema' ? 0.75 : 1)) / (stat(foe, 2) * st(F.mod.def)) / 50 + 2) * (q.t === SPECIES[me.sp].t ? 1.4 : 1) * e * (crit ? 1.5 : 1) * (w === 'e' && B.escudo ? 0.4 : 1) * (w === 'a' ? PEGA[g] : AGUANTA[g] * (B.rival || B.boss || me.alfa ? dureza(me.lv) : 1)) * rnd(0.86, 1))); if (w === 'e' && B.escudo) { B.escudo = false; ring(F.group.position, '#9fc3e8', 1.3); tween(0.5, t => { hero.brazo = 1 - t; }); }
    F.u.uFlashA.value = 0.8; view.shake = e > 1 || crit ? 0.32 : 0.16; damage(ot, d, e > 1 ? '#ffb07a' : e < 1 ? '#c9b7a6' : '#fff'); snd.play(e > 1 ? 'big' : 'hit'); if (golpe && g === 2) { avisa(w === 'a' ? 'perfecto' : 'para'); burst(top(F), w === 'a' ? '#ffe27a' : '#8fd3f5', 70, 6, 0.13, 0.6); ring(F.group.position, w === 'a' ? '#ffe27a' : '#8fd3f5', 1.2); } if (w === 'a' && e > 1) avisa('eficaz');
    const back = F.group.position.clone(), dx = Math.sin(M.group.rotation.y), dz = Math.cos(M.group.rotation.y); await tween(0.3, t => { const k = Math.sin(t * 3.14) * 0.35; ground(F.group, back.x + dx * k, back.z + dz * k); }); camFn = shotWide;
    if (crit) await say('¡Golpe certero!', 0.9); if (e > 1) await say('Es muy eficaz.', 0.9); if (e < 1) await say('Es poco eficaz.', 0.9);
    if (q.e === 'drena') { const g = Math.min(maxHp(me) - me.hp, Math.ceil(d / 2)); if (g > 0) { me.hp += g; for (let i = 0; i < 24; i++) spark(top(F), top(M).sub(top(F)).multiplyScalar(rnd(0.9, 1.4)).add(sph(0.8)), new THREE.Color('#8fc43a'), 0.13, 0.9, { drag: 0.3 }); cards(); await say(`${name(me)} recupera vida.`, 0.9); } }
    const s = /^(quema|hiela|aturde)(\d+)/.exec(q.e || ''); if (s && foe.hp > 0 && !foe.st && Math.random() * 100 < +s[2]) { foe.st = s[1]; cards(); await say(`${name(foe)} queda ${STATUS[s[1]].n.toLowerCase()}.`, 1.1); }
  }
  if (q.e === 'atk-' && foe.hp > 0) { if (F.mod.atk > -3) { F.mod.atk--; await say(`Baja el ataque de ${name(foe)}.`, 1); } else await say(`El ataque de ${name(foe)} no puede bajar más.`, 1); }
  if (q.e === 'def+') { if (M.mod.def < 3) { M.mod.def++; await say(`Sube la defensa de ${name(me)}.`, 1); } else await say('Su defensa no puede subir más.', 1); }
  if (q.e === 'cura') { me.hp = Math.min(maxHp(me), me.hp + Math.ceil(maxHp(me) * 0.45)); burst(top(M), '#a8e06a', 40, 1.5, 0.14, 1, { g: -1.5 }); snd.play('heal'); cards(); await say(`${name(me)} recupera el aliento.`, 1); }
}
async function animate(M, F, q, hit) {
  const a = M.group.position.clone(), b = F.group.position.clone(), dir = b.clone().sub(a).setY(0).normalize(), end = hit ? top(F, 0.55) : top(F, 0.55).add(V3(dir.z * 2.2, 1, -dir.x * 2.2)), C = new THREE.Color(TYPES[q.t].c); fx.color.copy(C);
  const lunge = async (dist, s) => { await tween(0.22, t => { M.lunge = t * 0.5; ground(M.group, a.x - dir.x * 0.35 * t, a.z - dir.z * 0.35 * t); }); camFn = shotWide; await tween(s, t => { M.lunge = 0.5 + t * 0.5; ground(M.group, a.x + dir.x * (dist * t - 0.35 * (1 - t)), a.z + dir.z * (dist * t - 0.35 * (1 - t))); }, t => t * t); };
  const home = () => { const c = M.group.position.clone(); tween(0.4, t => { if (!M.group.parent) return; M.lunge = 1 - t; ground(M.group, c.x + (a.x - c.x) * t, c.z + (a.z - c.z) * t); }); };
  snd.elem(q.t);
  if (q.t === 'neutro' || q.t === 'umbra') { const d = a.distanceTo(b) - (M.length + F.length) * 0.5; await lunge(Math.max(0.6, d), 0.24); if (q.t === 'umbra') for (let i = 0; i < 70; i++) spark(end.clone().add(sph(rnd(0.6))), sph(1.6), i % 3 ? new THREE.Color('#120a18') : C, rnd(0.25, 0.7), rnd(0.5, 1.1), i % 3 ? { smoke: 0.7, grow: 0.5 } : {}); burst(end, q.t === 'umbra' ? '#d065c8' : '#ffe2b8', 46, 5, 0.12, 0.45); fx.position.copy(end); fx.intensity = 40; tween(0.4, t => { fx.intensity = 40 * (1 - t); }); home(); return; }
  await tween(0.45, t => { M.lunge = t * 0.8; const p = mouth(M); for (let i = 0; i < 3; i++) { const o = sph(rnd(0.4, 1)); spark(p.clone().add(o), o.multiplyScalar(-2), C, 0.09, 0.35, { drag: 0 }); } fx.position.copy(p); fx.intensity = 30 * t; }); camFn = shotWide;
  const start = mouth(M), big = q.p / 70;
  if (q.t === 'tormenta') {
    for (let k = 0; k < 4; k++) { const n = 34; let o = V3(); for (let i = 0; i <= n; i++) { const t = i / n; o.add(sph(0.13)); const p = start.clone().lerp(end, t).add(o.clone().multiplyScalar(Math.sin(t * 3.14) * 2)); spark(p, sph(0.15), i % 4 ? C : new THREE.Color('#fff'), 0.22 * big, 0.16); } const sky = end.clone(); for (let i = 0; i < 40; i++) { sky.add(V3(rnd(-0.16, 0.16), 0.22, rnd(-0.16, 0.16))); if (k % 2) spark(sky, V3(), C, 0.3 * big, 0.15); } fx.position.copy(end); fx.intensity = 160; await wait(0.09); fx.intensity = 20; await wait(0.05); }
    burst(end, '#d8ccff', 60, 6, 0.1, 0.5); tween(0.3, t => { fx.intensity = 20 * (1 - t); });
  } else if (q.t === 'roca' || q.id === 'bosque' || q.t === 'musgo' && q.p > 60) {
    await tween(0.5, t => { const p = a.clone().lerp(hit ? b : end, t); p.y = W.groundH(p.x, p.z); view.shake = 0.07; for (let i = 0; i < 5; i++) { spark(p.clone().add(V3(rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4))), V3(rnd(-0.6, 0.6), rnd(2, 4.5), rnd(-0.6, 0.6)), new THREE.Color(q.t === 'roca' ? '#5b4836' : '#4d6b1e'), rnd(0.1, 0.32), 0.8, { g: 9, smoke: 1 }); spark(p, V3(rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1)), new THREE.Color('#9a8064'), rnd(0.4, 0.9), 0.9, { smoke: 0.28, grow: 0.7 }); } if (q.t === 'musgo') spark(p, V3(0, 2, 0), C, 0.14, 0.7); });
    for (let i = 0; i < 60; i++) spark(end.clone().add(sph(0.4)), sph(4).add(V3(0, 2.5, 0)), new THREE.Color(q.t === 'roca' ? '#6e5a46' : '#5f8a24'), rnd(0.08, 0.34), 1, { g: 9, smoke: 1 }); tween(0.3, t => { fx.intensity = 0; });
  } else {
    const fire = q.t === 'brasa', ice = q.t === 'escarcha', arc = fire ? 0.25 : 0.7;
    await tween(0.5, t => { const p = start.clone().lerp(end, t); p.y += Math.sin(t * 3.14) * arc; fx.position.copy(p); fx.intensity = 90 * big; for (let i = 0; i < 12; i++) spark(p.clone().add(sph(rnd(0.26 * big))), sph(rnd(0.7)).add(V3(0, fire ? 0.8 : 0, 0)), fire ? new THREE.Color().setHSL(rnd(0.01, 0.09), 1, 0.5) : i % 4 ? C : new THREE.Color('#fff'), rnd(0.12, fire ? 0.5 : 0.24) * big, rnd(0.2, 0.6)); if (fire && Math.random() < 0.6) spark(p, V3(0, 1, 0), new THREE.Color('#241a18'), 0.4, 1, { smoke: 0.3, grow: 0.8 }); }, t => t);
    burst(end, fire ? '#ff7a24' : TYPES[q.t].c, 90 * big, 5, fire ? 0.36 : 0.18, 0.7, { g: fire ? -3 : 5 }); if (ice) burst(end, '#ffffff', 40, 3, 0.1, 0.9, { g: 4 }); fx.position.copy(end); tween(0.5, t => { fx.intensity = 130 * big * (1 - t); });
  }
  M.lunge = 0;
}
const mouth = c => { const v = V3(); (c.bones.head).getWorldPosition(v); return v.add(V3(Math.sin(c.group.rotation.y), 0, Math.cos(c.group.rotation.y)).multiplyScalar(c.scale * 0.32)); };

async function falls(foes) {
  if (B.boss && !B.furia && B.e.hp > 0 && B.e.hp < maxHp(B.e) * 0.5) { // segunda mitad de la pelea final
    B.furia = true; B.e.st = null; B.e.hp = Math.min(maxHp(B.e), B.e.hp + Math.ceil(maxHp(B.e) * 0.12)); B.E.mod.atk++; camFn = shotFace(B.E, 1, 1.2); snd.play('evolve'); burst(top(B.E), '#9fe4ff', 160, 6, 0.2, 1.4); ring(B.E.group.position, '#ffd08a', 2); view.shake = 0.3; cards(); await say('El amanecer despierta en las astas del Cervastro. Ahora pelea en serio.', 2); camFn = shotWide;
  }
  if (B.e.hp <= 0) {
    camFn = shotFace(B.E, 1, 1.35); await faint(B.E); show('#foe', false); await say(`${name(B.e)} ya no puede pelear.`, 1.2); camFn = shotFace(B.A, -1, 1.2); if (!B.rival) avisa('tipo', 1, SPECIES[B.e.sp].t); await reward(B.e, B.rival ? 1.45 : B.boss ? 2 : B.e.alfa ? 1.7 : 1);
    if (B.a.hp <= 0 && alive().length) await swap(false); if (!alive().length) { await say('Te quedaste sin criaturas en pie.', 1.6); return 'pierde'; }
    if (foes.length) { const n = foes.shift(); B.E.dispose(); const c = await enter('e', n); cards(); camFn = shotFace(c, 1, 1.2); show('#foe', true); await say(`${B.rival.n.split(',')[0]} llama a ${name(n)}.`, 1); await appear(c, typeColor(n.sp)); camFn = shotWide; return 'sigue'; }
    return 'gana';
  }
  if (B.a.hp <= 0) { await faint(B.A); await say(`${name(B.a)} se desploma.`, 1.2); if (!alive().length) { await say('Te quedaste sin criaturas en pie.', 1.6); return 'pierde'; } await swap(false); return 'sigue'; }
  return null;
}
async function faint(c) { snd.cry(c.id, c.size, 0.6); await tween(0.5, t => { c.inner.rotation.z = t * 1.35; c.inner.position.y = -t * 0.04; }, t => t * t); c.u.uGlow.value.set('#ffb070'); for (let i = 0; i < 40; i++) spark(top(c, 0.25).add(sph(c.length * 0.4)), V3(rnd(-0.2, 0.2), rnd(0.5, 1.6), rnd(-0.2, 0.2)), new THREE.Color('#ffb070'), 0.1, rnd(0.8, 1.6), { drag: 0.3 }); await tween(0.9, t => c.dissolve(t)); c.group.visible = false; }
async function reward(e, k) {
  const total = Math.floor(115 * e.lv / 6 * k * (sabe('maestria') ? 1.2 : 1));
  for (const c of S.party) {
    if (c.hp <= 0) continue; const g = Math.floor(total * (B.used.has(c) ? 1 : 0.6)); c.xp += g; if (B.used.has(c)) { cards(); await say(`${name(c)} gana ${g} de experiencia.`, 1); }
    while (c.xp >= need(c.lv + 1) && c.lv < 50) { const h = maxHp(c); c.lv++; c.hp += maxHp(c) - h; cards(); snd.play('level'); if (c === B.a) burst(top(B.A), '#ffd08a', 60, 2.5, 0.14, 1, { g: -1 }); await say(`${name(c)} sube al nivel ${c.lv}.`, 1.1); for (const [l, m] of learnset(c.sp)) if (l === c.lv) await learn(c, m); }
  }
}
async function learn(c, id) {
  if (c.m.some(m => m.id === id)) return; const q = MOVES[id];
  if (c.m.length < 4) { c.m.push({ id, u: q.u }); await say(`${name(c)} aprende ${q.n}.`, 1.4); return; }
  $('#msg').textContent = `${name(c)} puede aprender ${q.n} (${TYPES[q.t].n}${q.p ? `, poder ${q.p}` : ''}). ¿Cuál olvida?`; const i = await choose([...c.m.map(m => ({ t: MOVES[m.id].n, s: `${TYPES[MOVES[m.id].t].n}${MOVES[m.id].p ? ` · poder ${MOVES[m.id].p}` : ''}`, c: TYPES[MOVES[m.id].t].c })), { t: `No aprender ${q.n}` }]);
  if (i < 4) { const o = MOVES[c.m[i].id].n; c.m[i] = { id, u: q.u }; await say(`Olvida ${o} y aprende ${q.n}.`, 1.4); }
}
async function bind(item) {
  await ensena('s');
  S.bag[item]--; const E = B.E, p = E.group.position, c = new THREE.Color(item === 'sello' ? '#ffcf86' : '#9fe4ff'); camFn = shotFace(E, 1, 1.4); $('#msg').textContent = `Trazas un ${ITEMS[item].n.toLowerCase()} bajo ${name(B.e)}.`; snd.play('seal');
  const R = 0.7 + E.length * 0.6, mx = maxHp(B.e); let chance = clamp(SPECIES[B.e.sp].r * (B.e.alfa ? 0.6 : 1) * ITEMS[item].v * (sabe('serena') ? 1.25 : 1) * (1.55 - 1.3 * B.e.hp / mx) * (B.e.st ? 1.45 : 1), 0.03, 1); fx.color.copy(c);
  const circle = (r, k) => { for (let i = 0; i < 9; i++) { const a = time * 3 + i * 0.7 + rnd(0.2); const q = V3(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); q.y = W.groundH(q.x, q.z) + 0.07; spark(q, V3(0, k, 0), c, 0.13, 0.5, { drag: 0 }); } };
  const trazo = pulso(E, 1.15, 's'); await tween(1.15, () => circle(R, 0.4)); chance = clamp(chance * TRAZA[await trazo], 0.03, 1); let ok = true;
  for (let i = 0; i < 3 && ok; i++) { ok = Math.random() < Math.cbrt(chance); await tween(0.75, t => { circle(R * (1 - 0.18 * i), 1.6 + i); fx.position.copy(p).y += 0.6; fx.intensity = 45 * Math.sin(t * 3.14); E.u.uFlash.value.copy(c); E.u.uFlashA.value = Math.sin(t * 3.14) * 0.45; }); snd.play('pulse'); await wait(0.15); }
  if (!ok) { fx.intensity = 0; E.u.uFlash.value.set('#fff'); burst(top(E), c, 80, 5, 0.12, 0.6); snd.play('break'); camFn = shotWide; cards(); await say(pick(['El círculo se rompe.', 'Casi. El sello se deshace.', `${name(B.e)} se sacude la marca.`]), 1.3); if (sabe('recuerdo') && Math.random() < 0.5) { give(item, 1); await say('El sello vuelve a tu mano.', 0.9); } return false; }
  E.u.uFlash.value.copy(c); await tween(0.7, t => { E.u.uFlashA.value = t; fx.intensity = 90 * t; }); burst(top(E), c, 140, 4, 0.16, 1.4, { g: -1 }); snd.play('win'); E.u.uFlash.value.set('#fff'); fx.intensity = 0;
  const m = B.e, isNew = !S.got[m.sp]; S.got[m.sp] = 1; if (m.alfa) { m.alfa = 1; m.hp = Math.min(m.hp, maxHp(m)); } if (m.raro) S.raras = (S.raras || 0) + 1; avisa('vincula'); if (S.party.length < 6) S.party.push(m); else { heal(m); S.box.push(m); }
  await say(`${name(m)} acepta el vínculo.${S.party.includes(m) ? '' : ' Te esperará en el campamento.'}`, 1.8); if (isNew) crecer(XP.nueva); if (isNew) await say(`Registro: ${Object.keys(S.got).length} de ${DEX.length} criaturas.`, 1.3); camFn = shotFace(B.A, -1, 1.2); await reward(m, 0.7); return true;
}
async function evolution(c) {
  const [to] = SPECIES[c.sp].evo, col = typeColor(c.sp); if (B.a !== c) { B.A.dispose(); const n = await enter('a', c); n.group.visible = true; cards(); }
  if (B.E) B.E.group.visible = false; show('#foe', false); show('#ally', false); const A = B.A; camFn = shotFace(A, 1, 1.5); snd.play('evolve'); await say(`Algo cambia en ${name(c)}…`, 1.6);
  fx.color.set(col); const glow = t => { fx.position.copy(top(B.A, 1.2)); fx.intensity = 160 * t; for (let i = 0; i < 6; i++) { const a = rnd(6.28), r = rnd(0.8, 2); spark(B.A.group.position.clone().add(V3(Math.cos(a) * r, 0.05, Math.sin(a) * r)), V3(-Math.cos(a) * 0.6, rnd(1.5, 4), -Math.sin(a) * 0.6), new THREE.Color(col), 0.15, 0.9, { drag: 0.2 }); } };
  await tween(2, t => { A.u.uFlashA.value = t; A.inner.scale.setScalar(A.scale * (1 + 0.25 * t + Math.sin(t * 40) * 0.02 * t)); view.shake = t * 0.06; glow(t); });
  const old = name(c), h = maxHp(c); A.dispose(); c.sp = to; c.hp += maxHp(c) - h; const N = await enter('a', c); N.group.visible = true; S.seen[to] = S.got[to] = 1; camFn = shotFace(N, 1, 1.15); burst(top(N), col, 200, 7, 0.2, 1.3);
  await tween(1, t => { N.u.uFlashA.value = 1 - t; N.inner.scale.setScalar(N.scale * (0.75 + 0.25 * t)); glow(1 - t); }); fx.intensity = 0; snd.cry(to, N.size); snd.play('win'); await say(`${old} es ahora ${name(c)}.`, 2.4);
}

// ---------- menú ----------
let tab = 'equipo', sel = null; const MAPA = 0.62; let mapaUrl;
function mapaImg() { if (mapaUrl) return mapaUrl; const c = document.createElement('canvas'), n = mapBase.width; c.width = c.height = 700; const x = c.getContext('2d'), k = n * MAPA, o = (n - k) / 2; x.filter = 'sepia(.35) contrast(1.1)'; x.imageSmoothingQuality = 'high'; x.drawImage(mapBase, o, o, k, k, 0, 0, 700, 700); return mapaUrl = c.toDataURL('image/jpeg', 0.85); }
async function viaja(k) { const l = W.LUGARES.find(q => q.id === k), x = l ? l.x : W.CAMP.x, z = l ? l.z : W.CAMP.z + 3; closeMenu(); busy = true; await fade(1); let d = 0, a = 0; while (solid(x + Math.cos(a) * d, z + Math.sin(a) * d) && d < 12) { a += 0.7; d += 0.25; } pl.p.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); pl.air = false; roam.slice().forEach(clearRoam); desmonta(true); pl.p.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); follower?.dispose(); follower = null; explore(0.001); refreshFollower(); snapCam(1); snd.play('seal'); await fade(0); ring(pl.p, '#7fe8ff', 1.2); busy = false; }
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
function openMenu(t) { if (busy && $('#menu').hidden || mode !== 'explora') return; tab = t || tab; busy = true; $('#cartel').classList.remove('on'); show('#menu', true); drawMenu(); snd.play('ui'); }
function closeMenu() { show('#menu', false); busy = false; refreshFollower(); hud(); save(); $('#c').focus(); }
function drawMenu() {
  const atCamp = Math.hypot(pl.p.x - W.CAMP.x, pl.p.z - W.CAMP.z) < 14, mon = (c, i, box) => { const s = SPECIES[c.sp]; return `<article class="mon panel"><img alt="" ${cara(c)}><div><h3>${s.n}</h3>${sellos(c)}<span class="tag" style="--t:${TYPES[s.t].c}">${TYPES[s.t].n}</span> Nv. ${c.lv} · ${c.hp}/${maxHp(c)}${hpBar(c)}<p>Ataque ${stat(c, 1)} · Defensa ${stat(c, 2)} · Velocidad ${stat(c, 3)}<br>${c.m.map(m => MOVES[m.id].n).join(', ')}${s.evo ? `<br>Evoluciona al nivel ${s.evo[1]}` : ''}${MONTA[c.sp] ? '<br>Puedes montarla si va al frente' : ''}</p><div class="acts">${box ? `<button class="b" data-a="saca" data-i="${i}" ${S.party.length > 5 ? 'disabled' : ''}>Llevar</button>` : `${i ? `<button class="b" data-a="frente" data-i="${i}">Al frente</button>` : ''}${atCamp && S.party.length > 1 ? `<button class="b" data-a="deja" data-i="${i}">Dejar en campamento</button>` : ''}`}</div></div></article>`; };
  const h = S.hero, estrella = id => { const q = HABILIDADES[id], m = traba(h, id), on = tiene(h, id); return `<button class="hab ${on ? 'on' : m ? 'no' : 'si'} ${sel === id ? 'sel' : ''}" data-a="hab" data-k="${id}" aria-label="${q.n}. ${on ? 'Aprendida' : m || 'Disponible'}">${on ? '★' : '☆'}</button>`; };
  const cielo = r => { const L = deRama(r.id); return `<section class="rama panel" style="--t:${r.c}"><h3>${r.n}</h3><p>${r.d}</p><div class="cielo"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${r.p.slice(1).map((p, i) => `<line x1="${r.p[i][0]}" y1="${r.p[i][1]}" x2="${p[0]}" y2="${p[1]}" class="${tiene(h, L[i + 1]) ? 'on' : ''}"/>`).join('')}</svg>${L.map((id, i) => `<div class="nodo ${r.p[i][0] > 50 ? 'izq' : ''}" style="left:${r.p[i][0]}%;top:${r.p[i][1]}%">${estrella(id)}<span>${HABILIDADES[id].n}</span></div>`).join('')}</div></section>`; };
  const ficha = () => { const q = HABILIDADES[sel]; if (!q) return '<p>Elige una estrella para ver qué enseña.</p>'; const m = traba(h, sel); return `<h3>${q.n}</h3><p>${q.d}</p><p class="dim">${RAMAS.find(r => r.id === q.r).n}, desde el nivel ${q.nv}</p>${m ? `<p class="dim">${m}</p>` : `<button class="b main" data-a="aprende" data-k="${sel}">Aprender por 1 punto</button>`}`; };
  const V = {
    viajero: () => `<div class="yo2 panel"><img alt="" src="${portrait('viajero')}"><div><h3>Nivel ${h.lv}</h3><div class="bar xp"><i style="width:${h.lv >= NIVEL_MAX ? 100 : h.xp / falta(h.lv) * 100}%"></i></div><p>${h.lv >= NIVEL_MAX ? 'Llegaste al nivel más alto.' : `${h.xp} de ${falta(h.lv)} de experiencia`} · Aguante ${Math.round(aguante(h) * 100)}</p><p class="dim">Ganas experiencia al pelear, vincular especies nuevas, descubrir lugares y recoger objetos.</p></div><b class="pts">${h.pts}<small>${h.pts === 1 ? 'punto' : 'puntos'}</small></b><div class="det">${ficha()}</div></div><div class="ramas">${RAMAS.map(cielo).join('')}</div>`,
    encargos: () => `<div class="grid">${S.enc.map(e => `<article class="panel enc"><h3>${textoEncargo(e)}</h3><div class="bar"><i style="width:${e.a / e.n * 100}%"></i></div><p>${Math.floor(e.a)} de ${e.n}. Premio: ${ITEMS[e.p].n} ×${e.m} y ${e.xp} de experiencia.</p></article>`).join('')}</div><div class="grid" style="margin-top:12px">${[['Encargos cumplidos', S.hechos || 0, 'Al cumplir uno llega otro.'], ['Alfas vencidos', `${ALFAS.filter(a => S.alfa[a.id]).length} de ${ALFAS.length}`, 'Hay uno enorme en cada pasto dorado.'], ['Raras vinculadas', S.raras || 0, 'Brillan y tienen otros colores.'], ['Prueba de los Ecos', S.eco ? `${S.eco} ${S.eco > 1 ? 'rondas' : 'ronda'}` : 'Sin intentar', 'En el Círculo de los Susurros, al sur del lago.']].map(([t, v, d]) => `<article class="panel enc"><p>${t}</p><h3>${v}</h3><p class="dim">${d}</p></article>`).join('')}</div>`,
    mapa: () => { const P = (x, z) => `left:${(x / W.SIZE + 0.5 - (0.5 - MAPA / 2)) / MAPA * 100}%;top:${(z / W.SIZE + 0.5 - (0.5 - MAPA / 2)) / MAPA * 100}%`, v = sabe('espiral'), g = goal(), pin = (x, z, c, t, k) => `<${k ? 'button' : 'div'} class="pin ${x > 55 ? 'izq' : ''}" ${k ? `data-a="viaja" data-k="${k}"` : ''} style="${P(x, z)};--t:${c}"><i></i><span>${t}</span></${k ? 'button' : 'div'}>`; return `<p style="margin-bottom:12px">${Object.keys(S.lug).length} de ${W.LUGARES.length} lugares descubiertos.${v ? ' Toca un lugar para viajar.' : ''}</p><div class="mapa"><img alt="Mapa del valle" src="${mapaImg()}">${pin(W.CAMP.x, W.CAMP.z, '#ff9a4a', 'Campamento', v && 'camp')}${W.LUGARES.map(l => S.lug[l.id] ? pin(l.x, l.z, '#f6ead6', l.n, v && l.id) : sabe('vista') ? pin(l.x, l.z, '#8fd3f5', 'Por descubrir') : '').join('')}${alfas.map(a => S.alfa[a.id] ? '' : pin(a.x, a.z, '#ff5a4a', `Alfa ${a.lv}`)).join('')}${g.x !== null ? pin(g.x, g.z, '#d8452b', g.t) : ''}${pin(pl.p.x, pl.p.z, '#fff', '')}</div>`; },
    equipo: () => `<div class="grid">${S.party.map((c, i) => mon(c, i)).join('')}</div>${S.box.length ? `<h3 style="font-size:30px;margin:26px 0 12px">En el campamento</h3>${atCamp ? '' : '<p style="margin-bottom:12px">Vuelve al fuego para cambiar de compañeros.</p>'}<div class="grid">${S.box.map((c, i) => atCamp ? mon(c, i, 1) : '').join('')}</div>` : ''}`,
    mochila: () => `<div class="grid">${Object.entries(S.bag).filter(e => e[1] > 0).map(([k, n]) => `<article class="panel" style="padding:14px"><h3 style="font-size:27px">${ITEMS[k].n} ×${n}</h3><p style="color:var(--dim)">${ITEMS[k].d}</p><div class="mon" style="display:block;padding:0"><div class="acts">${ITEMS[k].k === 'sello' ? '' : S.party.map((c, i) => usableOn(k, c) ? `<button class="b" data-a="usa" data-k="${k}" data-i="${i}">${name(c)} ${c.hp}/${maxHp(c)}</button>` : '').join('')}</div></div></article>`).join('') || 'La mochila está vacía.'}</div>`,
    registro: () => `<p style="margin-bottom:14px">${Object.keys(S.got).length} vinculadas, ${Object.keys(S.seen).length} vistas, ${DEX.length} en total.</p><div class="grid">${DEX.map((id, i) => { const s = SPECIES[id]; return S.seen[id] || S.got[id] ? `<article class="mon panel"><img alt="" src="${portrait(id)}"><div><h3>${s.n}</h3><span class="tag" style="--t:${TYPES[s.t].c}">${TYPES[s.t].n}</span> ${S.got[id] ? 'Vinculada' : 'Vista'}<p>${S.got[id] ? s.d : 'Vincúlala para saber más.'}</p></div></article>` : `<article class="mon panel"><div class="no">${i + 1}</div><div><h3>Desconocida</h3><p>Aún no la encuentras.</p></div></article>`; }).join('')}</div><h3 style="font-size:34px;margin:28px 0 12px">Elementos</h3><div class="grid">${Object.keys(TYPES).filter(t => t !== 'neutro').map(t => `<article class="panel" style="padding:16px;border-left:6px solid ${TYPES[t].c}"><h3 style="font-size:29px">${TYPES[t].n}</h3><p>Vence a ${beats(t).map(x => TYPES[x].n).join(' y ')}</p></article>`).join('')}</div><p style="margin-top:16px">Un ataque muy eficaz hace el doble de daño. Un movimiento del mismo elemento que su criatura pega 40 % más.</p>`,
    opciones: () => `<div class="set"><span>Gráficos</span><button class="b ${opts.auto ? 'main' : ''}" data-a="auto">Automática${opts.auto ? ` (ahora ${STEPS[auto.i][0]})` : ''}</button>${Object.keys(Q).map(q => `<button class="b ${!opts.auto && opts.q === q ? 'main' : ''}" data-a="q" data-k="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div><div class="set"><span>Mostrar FPS</span><button class="b ${opts.fps ? 'main' : ''}" data-a="fps">${opts.fps ? 'Sí' : 'No'}</button></div><div class="set"><span>Golpes a tiempo</span><button class="b ${opts.ritmo ? 'main' : ''}" data-a="ritmo">${opts.ritmo ? 'Sí' : 'No'}</button></div><div class="set"><span>Volumen</span>${[0, 0.3, 0.6, 1].map(v => `<button class="b ${opts.vol === v ? 'main' : ''}" data-a="v" data-k="${v}">${v * 100} %</button>`).join('')}</div>${document.fullscreenEnabled ? '<div class="set"><span>Pantalla</span><button class="b" data-a="full">Pantalla completa</button></div>' : ''}<p>La partida se guarda sola en este navegador después de cada combate y al descansar.</p>`,
  };
  $('#menu').innerHTML = `<div><header><h2>${tab[0].toUpperCase() + tab.slice(1)}</h2>${Object.keys(V).map(k => `<button class="b ${k === tab ? 'main' : ''}" data-a="tab" data-k="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}<button class="b" data-a="x">Cerrar</button></header>${V[tab]()}</div>`;
}
$('#menu').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const { a, k } = b.dataset, i = +b.dataset.i; snd.play('ui');
  if (a === 'x') return closeMenu(); if (a === 'viaja') { viaja(k); return; } if (a === 'hab') sel = k; if (a === 'aprende' && aprender(S.hero, k)) { snd.play('level'); save(); } if (a === 'tab') tab = k;
  if (a === 'frente') S.party.unshift(...S.party.splice(i, 1)); if (a === 'deja' && S.party.length > 1 && S.party.some((c, j) => j !== i && c.hp > 0)) S.box.push(...S.party.splice(i, 1)); if (a === 'saca' && S.party.length < 6) S.party.push(...S.box.splice(i, 1));
  if (a === 'usa') { useItem(k, S.party[i]); snd.play('heal'); } if (a === 'q') { opts.q = k; opts.auto = false; applyQuality(); } if (a === 'auto') { opts.auto = true; auto.hold = false; auto.max = STEPS.length - 1; auto.reset(); applyQuality(); }
  if (a === 'ritmo') { opts.ritmo = !opts.ritmo; if (!opts.ritmo) { S.enc = S.enc.filter(q => q.k !== 'perfecto' && q.k !== 'para'); encarga(); } store.set('crestabruma-opciones', opts); }
  if (a === 'fps') { opts.fps = !opts.fps; showFps(); store.set('crestabruma-opciones', opts); } if (a === 'v') { opts.vol = +k; snd.volume(opts.vol); store.set('crestabruma-opciones', opts); }
  if (a === 'full') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => toast('Tu navegador no permitió pantalla completa.')); drawMenu();
};

// ---------- entrada ----------
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault(); if (e.repeat && !/^arrow|^[wasd]$/.test(k)) return; keys[k] = true;
  if (!$('#menu').hidden) { if (k === 'escape' || k === 'm') closeMenu(); return; }
  if (P && [' ', 'enter'].includes(k)) { e.preventDefault(); toca(); return; }
  if (pregR) { const bs = [...$('#dlg').querySelectorAll('button')], i = bs.indexOf(document.activeElement); if (/^[1-9]$/.test(k)) bs[+k - 1]?.click(); else if (/^arrow/.test(k)) bs[(i + (/right|down/.test(k) ? 1 : -1) + bs.length) % bs.length].focus(); else if (k === ' ') document.activeElement.click?.(); return; }
  if (next && [' ', 'enter', 'e'].includes(k)) { e.preventDefault(); return next(); }
  if (menuResolve) { const bs = [...$('#opts').querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement); if (/^[1-9]$/.test(k)) menuResolve(+k - 1); else if (k === 'escape' && menuResolve.back >= 0) menuResolve(menuResolve.back); else if (/^arrow/.test(k) && bs.length) bs[(i + ({ arrowright: 1, arrowleft: -1, arrowdown: 2, arrowup: -2 })[k] + bs.length * 2) % bs.length].focus(); else if (k === ' ') document.activeElement.click?.(); return; }
  if (sayResolve && [' ', 'enter'].includes(k)) return sayResolve();
  if (mode === 'elige') { if (k === 'arrowleft' || k === 'a') pickMove(-1); if (k === 'arrowright' || k === 'd') pickMove(1); return; }
  if (mode === 'explora') { if ((k === 'e' || k === 'enter') && near && !busy && !pl.air) near.f(); if (k === 'r') monta(); if (k === 'm' || k === 'tab' || k === 'escape') openMenu(); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'explora' && !busy) { S.x = pl.p.x; S.z = pl.p.z; if (!pl.air) save(); } });
addEventListener('pointerdown', e => { if (P && toca()) e.stopPropagation(); }, true);
const cv = $('#c'), dedos = new Map(); let pellizco = 0;
// un dedo o el ratón giran la vista; dos dedos acercan o alejan
cv.addEventListener('pointerdown', e => { dedos.set(e.pointerId, [e.clientX, e.clientY]); pellizco = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* el puntero ya se soltó */ } cv.focus({ preventScroll: true }); });
cv.addEventListener('pointermove', e => {
  const d = dedos.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; d[0] = e.clientX; d[1] = e.clientY;
  if (dedos.size > 1) { const [a, b] = [...dedos.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pellizco) view.d = clamp(view.d * pellizco / Math.max(l, 1), 2.4, 8); pellizco = l; return; }
  const k = e.pointerType === 'touch' ? 1.35 : 1; view.yaw -= dx * 0.0052 * k; view.pitch = clamp(view.pitch + dy * 0.004 * k, -0.3, 1.1);
});
{ const f = e => { dedos.delete(e.pointerId); pellizco = 0; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, f); }
cv.addEventListener('wheel', e => { view.d = clamp(view.d + e.deltaY * 0.004, 2.4, 8); }, { passive: true });
new ResizeObserver(() => document.documentElement.style.setProperty('--orden', $('#log').offsetHeight + 'px')).observe($('#log')); // la ficha de tu criatura va justo encima de las órdenes
if (TACTIL) for (const n of ['contextmenu', 'gesturestart']) document.addEventListener(n, e => e.preventDefault());
// el teléfono puede quitarle la tarjeta gráfica al juego si se queda en segundo plano
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); save(); const d = document.createElement('div'); d.className = 'ui aviso'; d.innerHTML = '<div class="panel"><p>El teléfono pausó el juego para ahorrar memoria. Tu partida está guardada.</p><button class="b main">Volver al juego</button></div>'; d.querySelector('button').onclick = () => location.reload(); document.body.append(d); });
$('#hint').onclick = () => { if (near && !busy) near.f(); }; $('#mb').onclick = () => openMenu(); $('#rb').onclick = monta; { const b = $('#sb'), f = v => e => { e.preventDefault(); keys[' '] = v; }; b.onpointerdown = f(true); b.onpointerup = b.onpointercancel = b.onpointerleave = f(false); }
{ const s = $('#stick'), k = s.firstElementChild, mv = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - 60) / 48, y = (e.clientY - r.top - 60) / 48; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; k.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`; }, up = () => { stick.x = stick.y = 0; k.style.transform = ''; };
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); mv(e); }; s.onpointermove = e => { if (s.hasPointerCapture(e.pointerId)) mv(e); }; s.onpointerup = s.onpointercancel = up; }

// ---------- elección inicial ----------
let picks = [], pi = 0;
function pickMove(d) { pi = (pi + d + 3) % 3; snd.cry(picks[pi].id, picks[pi].size); drawPick(); camFn = shotFace(picks[pi], -1, 1.35); }
function drawPick() { const id = picks[pi].id, s = SPECIES[id], t = TYPES[s.t]; $('#pick').innerHTML = `<p>Elige a tu primera criatura</p><h2>${s.n}</h2><span class="tag" style="--t:${t.c}">${t.n}</span><p style="margin-top:12px">${s.d}</p><p style="margin-top:10px;color:var(--dim)">Vence a ${beats(s.t).map(x => TYPES[x].n).join(' y ')}. Evoluciona al nivel ${s.evo[1]}.</p><div class="two"><button class="b" id="pp" aria-label="Anterior">◀</button><button class="b" id="pn" aria-label="Siguiente">▶</button><button class="b main" id="po" style="flex:1;text-align:center">Elegir</button></div>`; $('#pp').onclick = () => pickMove(-1); $('#pn').onclick = () => pickMove(1); $('#po').onclick = chosen; $('#po').focus({ preventScroll: true }); }
let chosenR; const chosen = () => chosenR?.();
async function start(saved) {
  snd.init(opts.vol); await fade(1); show('#title', false); title3d?.dispose(); title3d = null; S = saved || newGame(); S.lug ||= {}; if (!valida(S.hero)) S.hero = heredar(S); completa(); place();
  if (!saved) {
    mode = 'elige'; hero.group.visible = false; picks = ['ascuin', 'nevisco', 'brotejo'].map((id, i) => { const c = spawn(id); ground(c.group, W.CAMP.x - 5.5 + i * 1.9, W.CAMP.z + 5 + (i === 1 ? -0.5 : 0)); c.group.rotation.y = -0.1; return c; }); W.uClear.value.set(W.CAMP.x - 3.6, W.CAMP.z + 5.5, 6, 1);
    pi = 0; drawPick(); camFn = shotFace(picks[0], -1, 1.35); snapCam(); show('#choose', true); snd.music('valle'); await fade(0); await new Promise(r => { chosenR = r; }); chosenR = null;
    const id = picks[pi].id; S.party.push(mk(id, 5)); S.seen[id] = S.got[id] = 1; snd.play('win'); burst(top(picks[pi]), typeColor(id), 120, 4, 0.16, 1.2); show('#choose', false); await wait(1.1); await fade(1); picks.forEach(c => c.dispose()); picks = []; W.uClear.value.w = 0; hero.group.visible = true; camFn = null;
  }
  mode = 'explora'; busy = !saved; hero.group.visible = true; refreshFollower(); hud(); show('#hud', true); explore(0.001); snapCam(1); snd.music('valle'); $('#c').focus(); await fade(0);
  if (!saved) { busy = true; await talk('Diario de viaje', ['Llegaste a Crestabruma con el día despejado. El Cervastro, guardián del valle, lleva noches sin dormir.', 'Tres guardianes custodian los emblemas que abren las ruinas. Sigue el camino y busca a Ilda junto al lago.', 'En el pasto alto y dorado viven criaturas salvajes: reptiles, insectos y hasta peces que nadan en la bruma. Debilítalas y usa un sello para vincularlas.']); busy = false; save(); }
}
function place() {
  if (W.groundH(S.x, S.z) < W.WATER - 0.35) { S.x = W.CAMP.x; S.z = W.CAMP.z + 3; } pl.monta = false;
  pl.p.set(S.x, 0, S.z); pl.seco.copy(pl.p); pl.air = pl.plan = false; pl.vy = 0; pl.brio = aguante(S.hero); mapT = 0; pl.yaw = S.yaw || Math.PI; view.yaw = Math.PI; view.pitch = 0.12; npcs.forEach(n => n.c.dispose()); npcs = RIVALS.map(r => { const c = spawn(r.body); ground(c.group, r.x, r.z); c.group.rotation.y = r.face; return { r, c, x: r.x, z: r.z }; });
  lootObjs.forEach(o => o.m.removeFromParent()); lootObjs = LOOT.map(([x, z, id, n], i) => ({ x, z, id, n, i })).filter(o => !S.loot[o.i]); for (const o of lootObjs) { const m = o.m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshStandardMaterial({ color: 0x221510, emissive: ITEMS[o.id].k === 'sello' ? 0xffb860 : 0x9be06a, emissiveIntensity: 2.2, roughness: 0.2 })); m.scale.y = 1.5; ground(m, o.x, o.z); m.position.y += 0.75; scene.add(m); }
  ponAlfas(); sites.seal.visible = badges() < 3; if (boss) boss.dispose(); boss = null; if (!S.flags.fin) { boss = spawn('cervastro'); ground(boss.group, BOSS.x, BOSS.z); boss.group.position.y += 0.2; }
}

// ---------- bucle ----------
function snapCam(ex) { if (ex) { for (let i = 0; i < 40; i++) explore(0.05); } else if (camFn) { const [p, l] = camFn(time); camPos.copy(p); camLook.copy(l); } }
let fireT = 0, humoT = 0, mapT = 0, frame = 0, fov = 52, offX = 0, offY = 0;
function update(dt) {
  time += dt; W.uTime.value = time; stepTimers(); stepPulso();
  if (mode === 'explora') explore(dt);
  if (B) { B.A?.update(dt); B.E?.update(dt); hero.update(dt, 0); } picks.forEach(c => c.update(dt));
  if (mode === 'titulo') { const a = Math.sin(time * 0.12) * 0.35, v = W.VIEWPOINT, y = W.groundH(v.x, v.z - 0.9); camPos.set(v.x - 0.7 + a, y + 2.0, v.z + 3.6); camLook.set(v.x - 1.5 + a * 0.5, y + 1.42, v.z - 5); title3d?.update(dt); hero?.update(dt); }
  let f = 52; if (camFn) { const [p, l, v] = camFn(time), k = 1 - Math.exp(-dt * 5.5); camPos.lerp(p, k); camLook.lerp(l, k); f = v; }
  if (cam.aspect < 0.9) f *= 1.35; fov += (f - fov) * Math.min(1, dt * 6); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  view.shake = Math.max(0, view.shake - dt * 0.7); { // corre el encuadre para que los paneles no tapen a las criaturas
    const w = innerWidth, h = innerHeight, tall = w < 760, oy = B ? (tall ? 0.2 : 0.13) : mode === 'elige' && tall ? 0.22 : 0, ox = mode === 'elige' && !tall ? 0.17 : 0;
    offX += (ox - offX) * Math.min(1, dt * 6); offY += (oy - offY) * Math.min(1, dt * 6); cam.setViewOffset(w, h, w * offX, h * offY, w, h);
  }
  cam.position.copy(camPos).add(sph(view.shake * 0.4)); cam.lookAt(camLook); cam.updateMatrixWorld();
  const F = B ? V3(B.x, W.groundH(B.x, B.z), B.z) : mode === 'explora' ? pl.p : mode === 'titulo' ? V3(W.VIEWPOINT.x, W.groundH(W.VIEWPOINT.x, W.VIEWPOINT.z), W.VIEWPOINT.z) : V3(W.CAMP.x, sites.fireY, W.CAMP.z + 5); W.uPlayer.value.copy(B || mode !== 'explora' ? V3(F.x, -50, F.z) : F);
  const tx = 68 / sun.shadow.mapSize.x * 4; sun.target.position.set(Math.round(F.x / tx) * tx, F.y, Math.round(F.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(W.SUN, 90);
  const near3 = B || mode === 'elige'; fill.intensity += ((near3 ? 1.35 : 0.45) - fill.intensity) * Math.min(1, dt * 3); fill.position.copy(camPos).add(V3(0, 3, 0)); fill.target.position.copy(camLook);
  sites.fire.intensity = 26 + Math.sin(time * 13) * 4 + Math.sin(time * 7.3) * 5; fireT -= dt;
  if (fireT < 0 && camPos.distanceTo(sites.fire.position) < 60) { fireT = 0.035; const c = V3(W.CAMP.x + rnd(-0.25, 0.25), sites.fireY + 0.15, W.CAMP.z + rnd(-0.25, 0.25)); spark(c, V3(rnd(-0.12, 0.12), rnd(0.9, 1.7), rnd(-0.12, 0.12)), new THREE.Color().setHSL(rnd(0.02, 0.08), 1, 0.45), rnd(0.25, 0.6), rnd(0.4, 0.85), { drag: 0.2 }); if (Math.random() < 0.25) spark(c, V3(rnd(-0.4, 0.4), rnd(1.5, 3), rnd(-0.4, 0.4)), new THREE.Color('#ffb050'), 0.05, 1.8, { drag: 0.3 }); }
  humoT -= dt; if (humoT < 0 && !B) { humoT = 0.07; const c = sites.almenara; if (camPos.distanceTo(c) < 190) { spark(c.clone().add(sph(0.35)), V3(rnd(-0.2, 0.3), rnd(1.6, 3), rnd(-0.2, 0.2)), new THREE.Color().setHSL(rnd(0.03, 0.09), 1, 0.5), rnd(0.9, 1.7), rnd(0.5, 1.1), { drag: 0.2 }); if (Math.random() < 0.3) spark(c.clone().add(V3(0, 1, 0)), V3(0.7, rnd(1.2, 1.9), 0.2), new THREE.Color('#5a5450'), 1.2, 4.5, { smoke: 0.22, grow: 1.1, drag: 0.05 }); } }
  lootObjs.forEach(o => { o.m.rotation.y = time * 1.2; }); stepParts(dt);
  const s = W.SUN.clone().multiplyScalar(500).add(cam.position).project(cam); grade.uniforms.uSun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, s.z < 1 ? clamp(1.7 - Math.max(Math.abs(s.x), Math.abs(s.y)), 0, 1) : 0); grade.uniforms.uT.value = time;
  mapT -= dt; if (mode === 'explora' && mapT < 0) { mapT = 0.07; drawMap(); }
}
function draw() { pMesh.material.uniforms.uH.value = scenePass.rt.height / (2 * Math.tan(cam.fov * Math.PI / 360)); if (cfg.every > 1 && ++frame % cfg.every === 0) sun.shadow.needsUpdate = true; W.cull(cam, grass, sun.target.position, 34, cfg.lod); composer.render(); }
let last = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw <= 0) return; update(Math.min(raw, 0.05)); draw();
  // ajuste automático: baja en cualquier momento del juego; sube solo al explorar, para no interrumpir un combate
  if (scenario !== mode) { scenario = mode; auto.reset(); }
  if (opts.auto && (mode === 'explora' || mode === 'combate') && $('#menu').hidden && !document.hidden && auto.frame(raw * 1000, mode === 'explora' && !busy)) applyQuality();
  if (opts.fps && raw < 1) { fpsN++; fpsT += raw; if (fpsT >= 0.5) { $('#fps').textContent = `${Math.round(fpsN / fpsT)} FPS · ${(fpsT / fpsN * 1000).toFixed(1)} ms · ${opts.auto ? `automática, ${STEPS[auto.i][0]}` : opts.q}`; fpsN = fpsT = 0; } }
}
let scenario = '', fpsN = 0, fpsT = 0;
function showFps() { fpsN = fpsT = 0; $('#fps').textContent = 'Midiendo…'; show('#fps', opts.fps); }
showFps();

// ---------- arranque ----------
async function boot(hot) {
  const bar = $('#load i'), pause = () => new Promise(r => setTimeout(r, 20)); let n = 0; const step = async f => { await f(); bar.style.width = `${Math.min(1, ++n / 14) * 100}%`; await pause(); };
  if (hot?.save && validSave(hot.save)) store.set('crestabruma-partida', hot.save);
  await step(() => W.buildSky(scene, renderer)); setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy())); await step(() => traerPaisaje(W.noiseTex)); await step(() => W.buildTerrain(scene)); await step(() => W.buildWater(scene)); await step(() => { grass = W.buildGrass(scene, Q.alta.grass, GRASS_PATCH); }); await step(() => W.buildNature(scene)); await step(() => { sites = W.buildSites(scene); W.buildMotes(scene); drawMapBase(); });
  applyQuality(); ['guardian0', 'guardian1', 'guardian2', 'cervastro'].forEach(id => setTimeout(() => warm(id), 6000)); await step(() => { hero = spawn('viajero'); hero.group.add(ala); hero.group.visible = false; });
  for (const id of ['viajero', 'fraguardo', 'ascuin', 'nevisco', 'brotejo']) await step(() => traer(id));
  await step(() => { title3d = spawn('fraguardo'); ground(title3d.group, W.VIEWPOINT.x + 1.45, W.VIEWPOINT.z - 1.3); title3d.group.rotation.y = Math.PI - 0.55; ground(hero.group, W.VIEWPOINT.x, W.VIEWPOINT.z - 0.9); hero.group.rotation.y = Math.PI + 0.1; hero.group.visible = true; });
  const sv = validSave(store.get('crestabruma-partida')), nav = $('#tnav'); $('#load').hidden = true; nav.hidden = false; nav.innerHTML = `${sv ? '<button class="b main" id="go">Continuar</button><button class="b" id="new">Nueva partida</button>' : '<button class="b main" id="new">Empezar</button>'}`;
  if (sv) $('#go').onclick = () => start(sv); let sure = !sv; $('#new').onclick = e => { if (!sure) { sure = true; e.target.textContent = 'Se borrará tu partida. ¿Empezar de cero?'; return; } nav.querySelectorAll('button').forEach(b => { b.disabled = true; }); start(null); }; (sv ? $('#go') : $('#new')).focus();
  window.__listo = true; if (!window.__manual) requestAnimationFrame(t => { last = t; loop(t); });
}
window.claude?.hot?.snapshot?.(() => S?.party.length ? { save: { ...S, x: pl.p.x, z: pl.p.z } } : {});
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
// ganchos para pruebas
window.__juego = { prueba, retaAlfa, monta, avisa, toca, spawnDe, get P() { return P; }, get time() { return time; }, get alfas() { return alfas; }, get follower() { return follower; }, get preg() { return pregR; }, gfx: { renderer, scene, sun, composer, bloom, scenePass, grade, Q }, applyQuality, hero: () => hero, crecer, viaja, HABILIDADES, keys, explore, auto, opts, get cfg() { return cfg; }, update, draw, pl, view, battle, mk, openMenu, closeMenu, start, meet, snapCam, get S() { return S; }, get B() { return B; }, get mode() { return mode; }, get npcs() { return npcs; }, get near() { return near; }, spawnRoam, get roam() { return roam; }, get busy() { return busy; }, get next() { return next; }, get choice() { return menuResolve; }, get say() { return sayResolve; }, get boss() { return boss; } };
