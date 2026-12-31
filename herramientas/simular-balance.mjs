// Simula partidas completas de Crestabruma sin gráficos y mide la dificultad.
// Uso: node herramientas/simular-balance.mjs [partidas por inicial] [carpeta del juego] [--sin-viajero]
// Con --sin-viajero quien juega nunca gasta sus puntos de habilidad.
// Ejecuta las funciones de combate, experiencia, vínculo y evolución tomadas tal cual de game.js:
// aquí solo se sustituyen los efectos visuales y las decisiones de quien juega.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const RUNS = +(process.argv[2] || 1000);
const DIR = process.argv[3] && process.argv[3] !== '--sin-viajero' ? pathToFileURL(resolve(process.argv[3]) + '/') : new URL('../', import.meta.url);
const read = f => readFileSync(fileURLToPath(new URL(f, DIR)), 'utf8');
const D = await import(new URL('data.js', DIR));
const H = await import(new URL('viajero.js', DIR)), SIN = process.argv.includes('--sin-viajero');
const A = await import(new URL('aventura.js', DIR)); // golpes a tiempo
const { SPECIES, MOVES, RIVALS, BOSS, LOOT, ITEMS, eff } = D;
const ZONES = new Function(`return ${/export const ZONES = (\[[\s\S]*?\n\]);/.exec(read('world.js'))[1]}`)();

// ---------- reglas reales de game.js ----------
const lines = read('game.js').split('\n');
function source(name) {
  const re = new RegExp(`^(?:const ${name} =|(?:async )?function ${name}\\()`), i = lines.findIndex(l => re.test(l));
  if (i < 0) throw new Error(`No encuentro ${name} en game.js`);
  if (!/[{(\[]$/.test(lines[i].replace(/\s*\/\/.*$/, ''))) return lines[i];
  let j = i + 1; while (!/^}/.test(lines[j])) j++;
  return lines.slice(i, j + 1).join('\n');
}
const RULES = ['rnd', 'clamp', 'mk', 'need', 'stat', 'maxHp', 'heal', 'alive', 'newGame', 'give', 'enter', 'battle', 'name', 'round', 'order', 'usableOn', 'useItem', 'swap', 'damage', 'strike', 'falls', 'reward', 'learn', 'bind', 'evolution', 'sabe', 'quedan', 'mando'];
// objeto comodín: acepta cualquier uso visual y no hace nada
const dummy = () => new Proxy(function () {}, {
  get: (t, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : k in t && k !== 'name' && k !== 'length' ? t[k] : blank,
  set: (t, k, v) => { if (k !== 'name' && k !== 'length') t[k] = v; return true; }, apply: () => blank, construct: () => blank,
});
const blank = new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : blank, set: () => true, apply: () => blank, construct: () => blank });
function engine(random, choose, pulso) {
  const M = Object.create(Math, Object.fromEntries(Object.getOwnPropertyNames(Math).map(k => [k, { value: k === 'random' ? random : Math[k] }])));
  const visual = ['traer', 'wait', 'tween', 'say', 'fade', 'animate', 'faint', 'appear'], noop = ['warm', 'show', 'cards', 'hud', 'save', 'toast', 'number', 'burst', 'ring', 'spark', 'snapCam', 'shotFace', 'toPos', 'top', 'sph', 'V3', 'typeColor', 'refreshFollower', 'explore', 'clearRoam', 'prepareSize', 'gigante', 'ground', 'arena', 'heroEnCombate', 'cartel', 'avisa', 'paga', 'ensena', 'vibra'];
  const code = `let S = null, B = null, busy, mode, camFn, follower = null, alfas = [], safe, enc, time = 0, shotWide, roam = [];
    ${visual.map(v => `const ${v} = async () => {};`).join('')} ${noop.map(v => `const ${v} = () => blank;`).join('')}
    const { XP, nuevo, tiene, ganar, HABILIDADES, ORDENES } = D.H, crecer = xp => ganar(S.hero, xp);
    const { PEGA, AGUANTA, TRAZA, alImpacto, dureza, VIDA_ALFA } = D.A, spawnDe = dummy, pulso = async () => D.pulso();
    const { TYPES, MOVES, SPECIES, DEX, ITEMS, STATUS, RIVALS, BOSS, eff, learnset } = D, spawn = dummy;
    ${RULES.map(source).join('\n')}
    return { mk, stat, maxHp, heal, alive, newGame, give, battle, usableOn, useItem, name, set S(v) { S = v; }, get S() { return S; }, get B() { return B; } };`;
  return new Function('Math', 'D', 'choose', 'dummy', 'blank', '$', 'snd', 'W', 'hero', 'pl', 'view', 'fx', 'THREE', code)(M, { ...D, H, A, pulso }, choose, dummy, blank, () => blank, blank, blank, blank, blank, blank, blank, blank);
}
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- quien juega ----------
// ritmo: parte de golpes perfectos y buenos al tocar a tiempo (supuesto)
// peleas: combates salvajes antes de cada guardián y del jefe. El camino no cruza el pasto, así que son decisión de quien juega.
export const PROFILES = {
  apurado: { n: 'Apurado (1 combate por tramo, descuidado)', fights: 1, team: 2, smart: 0, ritmo: [0.15, 0.35] },
  normal: { n: 'Normal (4 por tramo)', fights: 4, team: 4, smart: 1, ritmo: [0.3, 0.4] },
  explorador: { n: 'Explorador (8 por tramo)', fights: 8, team: 5, smart: 1, ritmo: [0.45, 0.35] },
};
// zonas de pasto y objetos que quedan de camino en cada tramo
const LEGS = [{ z: [0, 1], loot: [0, 1, 2, 3, 4, 5] }, { z: [2], loot: [6, 7] }, { z: [3, 4], loot: [8, 9, 10] }, { z: [5, 6], loot: [11, 12, 13, 14] }];
const MAX_TRIES = 12;

async function playthrough(starter, prof, seed) {
  const R = rng(seed); let queue = [], want = null;
  const power = (me, foe, m) => { const q = MOVES[m.id]; return q.p * q.a / 100 * eff(q.t, SPECIES[foe.sp].t) * (q.t === SPECIES[me.sp].t ? 1.4 : 1); };
  const best = (me, foe) => me.m.filter(m => m.u > 0 && MOVES[m.id].p).sort((a, b) => power(me, foe, b) - power(me, foe, a))[0];
  // valor aproximado de poner a c frente al rival: daño que hace por el que recibe
  const matchup = (c, foe) => { const a = best(c, foe), b = best(foe, c); return (a ? power(c, foe, a) : 35) * G.stat(c, 1) * c.lv / G.stat(foe, 2) / ((b ? power(foe, c, b) : 35) * G.stat(foe, 1) * foe.lv / G.stat(c, 2)) * c.hp; };
  const decide = () => {
    const B = G.B, me = B.a, foe = B.e, S = G.S, k = me.hp / G.maxHp(me), serious = B.rival || B.boss;
    if (want === 'huir' && !serious) return [4];
    if (want === 'vincular' && !serious && S.bag.sello + (S.bag.sellomayor || 0) > 0) {
      if (foe.hp / G.maxHp(foe) < 0.5) return [1, 0];
    }
    if (serious && prof.smart) {
      const L = G.alive().filter(c => c !== me), top = L.sort((a, b) => matchup(b, foe) - matchup(a, foe))[0];
      if (top && B.lastSwap !== foe && matchup(top, foe) > matchup(me, foe) * 2.2) { B.lastSwap = foe; return [3, L2(me).indexOf(top)]; }
    }
    if (k < (serious ? 0.4 : 0.25)) {
      const items = ['tonico', 'tonicomayor', 'esencia'].filter(i => S.bag[i]), it = serious && S.bag.tonicomayor ? 'tonicomayor' : S.bag.tonico ? 'tonico' : null;
      if (it && (prof.smart || serious && R() < 0.5) && !(B.healed >= 6)) { B.healed = (B.healed || 0) + 1; return [2, items.indexOf(it), S.party.filter(c => G.usableOn(it, c)).indexOf(me)]; }
    }
    const orden = ordenar(me, foe, k, serious); if (orden) return orden;
    let i = me.m.indexOf(best(me, foe)); if (!prof.smart && R() < 0.4) i = -1;
    if (i < 0) { const L = me.m.map((m, j) => j).filter(j => me.m[j].u > 0); if (!L.length) return [0]; i = L[R() * L.length | 0]; }
    return [0, i];
  };
  // órdenes del viajero: el escudo al empezar, el golpe a dúo con un ataque eficaz, el grito al quedar con media vida
  const ordenar = (me, foe, k, serious) => {
    const B = G.B; if (!serious || B.mandado || !prof.smart && R() < 0.5) return null; const L = H.ORDENES.filter(o => H.tiene(G.S.hero, o)), queda = o => L.includes(o) && (B.orden[o] || 0) < (H.tiene(G.S.hero, 'aliento2') ? 2 : 1);
    const o = queda('animo') && k < 0.55 ? 'animo' : queda('flecha') && foe.hp / G.maxHp(foe) > 0.4 ? 'flecha' : queda('duo') ? 'duo' : queda('escudo') ? 'escudo' : null;
    return o && [B.rival || B.boss ? 4 : 5, L.indexOf(o)];
  };
  const L2 = me => G.alive().filter(c => c !== me);
  const choose = async (list, back) => {
    if (list[0].t === 'Atacar') { queue = decide(); if (list[queue[0]]?.off) queue = [0, Math.max(0, G.B.a.m.findIndex(m => m.u > 0))]; return queue.shift(); }
    if (queue.length) return queue.shift();
    if (/^No aprender/.test(list.at(-1).t)) { // olvida lo que menos pega; conserva la variedad de elementos
      const id = Object.keys(MOVES).find(k => list.at(-1).t === `No aprender ${MOVES[k].n}`), c = G.S.party.find(c => c.m.length === 4 && !c.m.some(m => m.id === id) && c.m.every((m, i) => MOVES[m.id].n === list[i].t));
      const v = x => MOVES[x].p * (MOVES[x].t === SPECIES[c.sp].t ? 1.4 : 1), w = c.m.map((m, i) => [v(m.id), i]).sort((a, b) => a[0] - b[0])[0]; return w[0] < v(id) ? w[1] : 4;
    }
    if (!back) { const L = L2(G.B.a), s = prof.smart ? L.slice().sort((a, b) => matchup(b, G.B.e) - matchup(a, G.B.e))[0] : L[0]; return L.indexOf(s); }
    throw new Error('Decisión no prevista: ' + list.map(x => x.t));
  };
  const G = engine(R, choose, () => { const x = R(); return x < prof.ritmo[0] ? 2 : x < prof.ritmo[0] + prof.ritmo[1] ? 1 : 0; }), S = G.newGame(); G.S = S; S.party.push(G.mk(starter, 5));
  const out = { stages: [], done: false, lost: 0 }, rest = () => { crece(); [...S.party, ...S.box].forEach(G.heal); };
  // gasta los puntos del viajero alternando combate y vínculo
  const crece = () => { if (!SIN) for (let k; (k = ['animo', 'serena', 'escudo', 'flecha', 'zorro', 'duo', 'recuerdo', 'maestria', 'aliento2'].find(q => !H.traba(S.hero, q)));) H.aprender(S.hero, k); };
  const wild = async leg => {
    const z = ZONES[LEGS[leg].z[R() * LEGS[leg].z.length | 0]], w = G.mk(z.sp[R() * z.sp.length | 0], Math.round(z.lv[0] + R() * (z.lv[1] - z.lv[0])));
    if (S.party.reduce((s, c) => s + c.hp, 0) < S.party.reduce((s, c) => s + G.maxHp(c), 0) * 0.5 || S.party[0].hp < G.maxHp(S.party[0]) * 0.5) rest(); // vuelve al fuego
    want = S.party.length < prof.team && !S.party.some(c => SPECIES[c.sp].t === SPECIES[w.sp].t) ? 'vincular' : null;
    if (!await G.battle({ wild: w })) out.lost++; want = null;
  };
  for (let leg = 0; leg < 4; leg++) {
    for (const i of LEGS[leg].loot) if (prof.smart || i % 2 === 0) { S.loot[i] = 1; H.ganar(S.hero, H.XP.objeto); G.give(LOOT[i][2], LOOT[i][3]); }
    H.ganar(S.hero, H.XP.lugar * Math.min(2, prof.fights / 4 | 0)); // lugares descubiertos en el tramo
    for (let f = 0; f < prof.fights; f++) await wild(leg);
    const st = { tries: 0, won: false }; out.stages.push(st);
    while (st.tries < MAX_TRIES && !st.won) {
      rest(); S.party.sort((a, b) => b.lv - a.lv); st.tries++;
      const lv = S.party.map(c => c.lv); if (st.tries === 1) { st.lead = lv[0]; st.hero = S.hero.lv; st.avg = lv.reduce((a, b) => a + b) / lv.length; st.size = lv.length; }
      st.won = await G.battle(leg < 3 ? { rival: RIVALS[leg] } : { wild: G.mk(BOSS.sp, BOSS.lv), boss: true });
      if (st.tries === 1) { st.first = st.won; st.left = S.party.reduce((s, c) => s + c.hp / G.maxHp(c), 0) / S.party.length; }
      if (!st.won) for (let f = 0; f < 2; f++) await wild(leg); // tras perder, dos combates más y revancha
    }
    if (!st.won) return out;
    if (leg < 3) for (const k in RIVALS[leg].give) G.give(k, RIVALS[leg].give[k]);
  }
  out.done = true; return out;
}

const pct = x => `${Math.round(x * 100)} %`, mean = a => a.reduce((s, x) => s + x, 0) / a.length, q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const STAGES = [...RIVALS.map(r => r.n.split(',')[0]), 'Cervastro'];
for (const p of Object.values(PROFILES)) {
  console.log(`\n### ${p.n}\n\n| Inicial | Rival | Gana al primer intento | Nivel del líder (P10–mediana–P90) | Nivel medio del equipo | Vida restante al ganar | Intentos (media / P90) | Termina la historia | Nivel del viajero |\n|---|---|---|---|---|---|---|---|---|`);
  for (const s of ['ascuin', 'nevisco', 'brotejo']) {
    const runs = []; for (let i = 0; i < RUNS; i++) runs.push(await playthrough(s, p, i * 7919 + 17));
    STAGES.forEach((n, i) => { const a = runs.map(r => r.stages[i]).filter(Boolean), w = a.filter(x => x.first); console.log(`| ${SPECIES[s].n} | ${n} | ${pct(w.length / a.length)} | ${q(a.map(x => x.lead), 0.1)}–${q(a.map(x => x.lead), 0.5)}–${q(a.map(x => x.lead), 0.9)} | ${mean(a.map(x => x.avg)).toFixed(1)} | ${w.length ? pct(mean(w.map(x => x.left))) : '–'} | ${mean(a.map(x => x.tries)).toFixed(1)} / ${q(a.map(x => x.tries), 0.9)} | ${i === 3 ? pct(runs.filter(r => r.done).length / RUNS) : ''} | ${mean(a.map(x => x.hero)).toFixed(1)} |`); });
  }
}
