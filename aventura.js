// Lo que hace distinto cada paseo: golpes a tiempo, carácter de las criaturas, raras, alfas, monturas, encargos y la Prueba de los Ecos.
// Sin gráficos, para poder probarlo aparte.
import { SPECIES, TYPES, ITEMS } from './data.js';

// ---------- golpes a tiempo ----------
// dt: segundos entre el toque y el momento exacto. 2 perfecto, 1 bien, 0 a destiempo
export const VENTANA = { perfecto: 0.085, bien: 0.19 };
export const juzga = dt => Math.abs(dt) <= VENTANA.perfecto ? 2 : Math.abs(dt) <= VENTANA.bien ? 1 : 0;
// -1: el jugador apagó los golpes a tiempo y recibe un punto medio
export const PEGA = { '-1': 1.1, 0: 1, 1: 1.15, 2: 1.3 }, AGUANTA = { '-1': 0.88, 0: 1, 1: 0.78, 2: 0.55 }, TRAZA = { '-1': 1.12, 0: 1, 1: 1.2, 2: 1.5 };
// segundos desde que se anuncia el ataque hasta que pega, según su animación
export const alImpacto = q => 0.55 + (q.t === 'neutro' || q.t === 'umbra' ? 0.46 : q.t === 'tormenta' ? 0.6 : 0.95);

// guardianes, alfas y jefe pegan más conforme avanza la historia, porque ahora puedes bloquear
export const dureza = lv => Math.min(1.45, Math.max(1.05, 1 + (lv - 5) * 0.025));

// ---------- carácter ----------
export const GENIO = { rayumo: 'timido', plumbra: 'timido', ranueno: 'timido', polvela: 'timido', nutrisco: 'timido', lobrumo: 'bravo', escorzal: 'bravo', segalia: 'bravo', lianza: 'bravo', tempestro: 'bravo' };
// ve: coseno entre su mirada y el viajero (1 de frente, -1 de espaldas)
export const nota = (d, ve, corre) => d < (corre ? 11 : 6.5) && ve > -0.2 || d < (corre ? 6.5 : 1);

// ---------- raras ----------
export const RARA = 1 / 55, SEGURA = 110;
export const esRara = (sinRara, azar) => sinRara >= SEGURA || azar < RARA;
// giro de color en grados, siempre lejos del original
export const tono = sp => 100 + [...sp].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) % 80 + 40;

// ---------- alfas: uno por zona de pasto, en el mismo orden ----------
export const ALFAS = [
  { id: 'a0', sp: 'ranueno', lv: 9, da: { sellomayor: 1, tonico: 3 } }, { id: 'a1', sp: 'gravon', lv: 10, da: { sellomayor: 2 } }, { id: 'a2', sp: 'lianza', lv: 12, da: { sellomayor: 2, tonico: 3 } },
  { id: 'a3', sp: 'escorzal', lv: 15, da: { sellomayor: 2, esencia: 1 } }, { id: 'a4', sp: 'segalia', lv: 16, da: { tonicomayor: 2 } }, { id: 'a5', sp: 'brumedusa', lv: 18, da: { sellomayor: 3, esencia: 1 } }, { id: 'a6', sp: 'tempestro', lv: 20, da: { sellomayor: 3, tonicomayor: 2 } },
];
// vida extra: 1 alfa ya vinculado, 2 alfa salvaje
export const VIDA_ALFA = [1, 1.12, 1.6];

// ---------- monturas ----------
// v velocidad; y, z asiento respecto al hueso del cuerpo, en medidas del mundo; agua: cruza lagos; vuela: planea sin capa
export const MONTA = {
  fraguardo: { v: 10.5, y: 0.3, z: 0.1 }, selvatauro: { v: 9.5, y: 0.5, z: 0.1 }, glaciarco: { v: 10.5, y: 0.35, z: 0, agua: 1 }, tempestro: { v: 13, y: 0.15, z: 0, agua: 1, vuela: 1 },
  noctalar: { v: 11, y: 0.35, z: 0, vuela: 1 }, lobrumo: { v: 12, y: 0.2, z: 0 }, cervastro: { v: 13.5, y: 0.25, z: 0 },
};

// ---------- encargos ----------
const tipos = nv => nv < 1 ? ['tormenta', 'umbra', 'escarcha', 'roca'] : ['tormenta', 'umbra', 'musgo', 'roca', 'brasa'];
const CLASES = {
  tipo: { n: [3, 4], t: e => `Vence a ${e.n} criaturas de ${TYPES[e.d].n}`, dato: (c, r) => { const L = tipos(c.emblemas); return L[r() * L.length | 0]; } },
  vincula: { n: [1, 2], t: e => e.n > 1 ? `Vincula ${e.n} criaturas` : 'Vincula una criatura' },
  perfecto: { n: [5, 9], t: e => `Da ${e.n} golpes perfectos`, si: c => c.ritmo },
  para: { n: [4, 7], t: e => `Bloquea ${e.n} ataques en el momento perfecto`, si: c => c.ritmo },
  sorpresa: { n: [2, 3], t: e => `Sorprende a ${e.n} criaturas por la espalda` },
  eficaz: { n: [4, 6], t: e => `Acierta ${e.n} ataques muy eficaces` },
  lugar: { n: [1, 1], t: () => 'Descubre un lugar nuevo del valle', si: c => c.lugares > 0 },
  alfa: { n: [1, 1], t: () => 'Vence o vincula a un alfa', si: c => c.alfas > 0 && c.emblemas > 0, x: 2 },
  monta: { n: [300, 500], t: e => `Recorre ${e.n} metros sobre una criatura`, si: c => c.monta },
  eco: { n: [2, 4], t: e => `Supera ${e.n} rondas en la Prueba de los Ecos`, si: c => c.emblemas > 0, x: 1.5 },
};
const PREMIOS = [['sello', 3], ['tonico', 3], ['sellomayor', 1], ['tonicomayor', 1], ['esencia', 1]];
export const textoEncargo = e => CLASES[e.k].t(e);
export const validoEncargo = e => !!CLASES[e?.k] && Number.isFinite(e.a) && e.n > 0 && !!ITEMS[e.p] && (e.k !== 'tipo' || !!TYPES[e.d]);
// c: { emblemas, lugares, alfas, monta, ritmo }
export function nuevoEncargo(activos, c, r = Math.random) {
  const libres = Object.keys(CLASES).filter(k => !activos.some(e => e.k === k) && (!CLASES[k].si || CLASES[k].si(c))), k = libres[r() * libres.length | 0], q = CLASES[k], x = q.x || 1;
  const [p, m] = PREMIOS[r() * PREMIOS.length | 0], n = q.n[0] + Math.round(r() * (q.n[1] - q.n[0]));
  return { k, n, a: 0, d: q.dato?.(c, r) ?? null, p, m: Math.ceil(m * x), xp: Math.round((35 + c.emblemas * 10) * x) };
}
// suma avance; devuelve true si algo cambió
export function avanza(L, k, n = 1, d = null) { let v = false; for (const e of L) if (e.k === k && e.a < e.n && (e.d === null || e.d === d)) { e.a = Math.min(e.n, e.a + n); v = true; } return v; }
export const cumplidos = L => L.filter(e => e.a >= e.n);

// ---------- Prueba de los Ecos: rondas cada vez más duras; te retiras con lo ganado o lo arriesgas ----------
export function ecos(ronda, nivel, r = Math.random) {
  const L = Object.keys(SPECIES).filter(s => s !== 'cervastro' && (ronda > 2 || !SPECIES[s].from)), n = Math.min(4, 1 + (ronda >> 1)), t = [];
  while (t.length < n) { const s = L[r() * L.length | 0]; if (!t.some(q => q[0] === s)) t.push([s, Math.max(3, Math.min(50, nivel - 3 + Math.floor(ronda * 0.7) - (n - 1 - t.length)))]); }
  return t;
}
export const premioEco = ronda => ronda % 4 === 3 ? ['esencia', 1] : ronda % 4 === 2 ? ['tonicomayor', 1] : ronda % 4 === 1 ? ['sellomayor', 1 + (ronda >> 2)] : ['tonico', 2];
// revancha de un guardián: mismo equipo, ya evolucionado y al nivel de quien lo reta
export const revancha = (team, nivel) => team.map(([s, l], i) => [SPECIES[s].evo && Math.max(l, nivel) >= SPECIES[s].evo[1] ? SPECIES[s].evo[0] : s, Math.min(50, Math.max(l, nivel - (team.length - 1 - i)))]);
