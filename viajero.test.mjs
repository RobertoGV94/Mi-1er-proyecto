import test from 'node:test';
import assert from 'node:assert/strict';
import { NIVEL_MAX, falta, RAMAS, HABILIDADES, deRama, nuevo, ganar, aprender, traba, tiene, heredar, valida, aguante } from './viajero.js';

test('sube de nivel, da un punto por nivel y guarda lo que sobra', () => {
  const h = nuevo(); assert.equal(ganar(h, falta(1) - 1), 0); assert.equal(ganar(h, 6), 1);
  assert.deepEqual([h.lv, h.xp, h.pts], [2, 5, 1]);
  assert.equal(ganar(h, falta(2) + falta(3)), 2); assert.deepEqual([h.lv, h.xp, h.pts], [4, 5, 3]);
});
test('se detiene en el nivel más alto y alcanza para todo el árbol', () => {
  const h = nuevo(); ganar(h, 1e6); assert.equal(h.lv, NIVEL_MAX); assert.equal(h.xp, 0); assert.equal(ganar(h, 500), 0);
  for (const r of RAMAS) for (const id of deRama(r.id)) assert.ok(aprender(h, id), id);
  assert.equal(Object.keys(h.sk).length, Object.keys(HABILIDADES).length); assert.ok(h.pts >= 0);
});
test('respeta el orden de la rama, el nivel y los puntos', () => {
  const h = nuevo(); assert.ok(traba(h, 'serena')); ganar(h, falta(1)); assert.equal(aprender(h, 'zorro'), false);
  assert.ok(aprender(h, 'serena')); assert.equal(aprender(h, 'serena'), false); assert.match(traba(h, 'zorro'), /nivel 3/);
  ganar(h, falta(2)); assert.ok(aprender(h, 'zorro')); assert.match(traba(h, 'animo'), /puntos/); assert.equal(tiene(h, 'animo'), false);
});
test('cada rama tiene una estrella por habilidad', () => { for (const r of RAMAS) assert.equal(r.p.length, deRama(r.id).length); });
test('una partida vieja recibe lo que ya logró', () => {
  assert.deepEqual(heredar({ flags: {}, got: {} }), nuevo());
  const h = heredar({ flags: { g0: 1, g1: 1 }, got: { ascuin: 1, gravon: 1 } }); assert.ok(h.lv > 3); assert.equal(h.pts, h.lv - 1); assert.ok(valida(h));
});
test('detecta datos dañados', () => { for (const m of [null, {}, { lv: 0 }, { lv: 3, xp: NaN, pts: 1, sk: {} }, { lv: 2, xp: 0, pts: 0, sk: null }]) assert.equal(valida(m), false); assert.ok(valida(nuevo())); });
test('el aguante crece con el nivel', () => { assert.ok(aguante({ lv: 10 }) > aguante({ lv: 1 })); });
