// Pruebas del ajuste automático. Correr con: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoQuality, STEPS, START, stepConfig, inicioMovil, Q } from './quality.js';

// simula `s` segundos en una máquina que tarda cost(escalón) ms por cuadro
const run = (a, s, cost, rise = true) => { let n = 0; for (let t = 0; t < s * 1000;) { const ms = cost(a.i); t += ms; if (a.frame(ms, rise)) n++; } return n; };

test('una máquina rápida sube hasta alta y se queda', () => { const a = new AutoQuality(); run(a, 60, () => 16.7); assert.equal(a.i, STEPS.length - 1); assert.equal(run(a, 60, () => 16.7), 0); });
test('una máquina lenta baja hasta que va fluida', () => { const a = new AutoQuality(); run(a, 30, i => [10, 14, 18, 28, 45, 90][i]); assert.ok(a.i <= 2); });
test('si subir la hace lenta, regresa y no vuelve a intentarlo', () => { const a = new AutoQuality(); const c = i => i >= 5 ? 34 : 16.7; run(a, 60, c); assert.equal(a.i, 4); assert.equal(run(a, 300, c), 0); });
test('un tirón suelto no cambia nada', () => { const a = new AutoQuality(); let k = 0; run(a, 20, () => ++k % 80 === 0 ? 300 : 19); assert.equal(a.i, START); });
test('en combate no sube, pero sí baja', () => { const a = new AutoQuality(); run(a, 60, () => 16.7, false); assert.equal(a.i, START); run(a, 10, i => [10, 12, 15, 18, 30, 50][i], false); assert.equal(a.i, 3); });
test('pantalla limitada a 30 Hz: recupera la calidad porque bajar no ayuda', () => { const a = new AutoQuality(); run(a, 60, () => 33.3); assert.equal(a.i, START); assert.ok(a.hold); });
test('un escalón guardado inválido vuelve al inicial', () => { for (const x of [undefined, null, 99, 'x', -1]) assert.equal(new AutoQuality(x).i, START); });
test('la escala de resolución se aplica sin tocar los niveles', () => { assert.equal(stepConfig(1).px, Q.baja.px * 0.8); assert.equal(Q.baja.px, 0.66); });
test('un buen teléfono empieza en media y puede llegar a alta', () => { const a = new AutoQuality(undefined, inicioMovil(8)); assert.equal(STEPS[a.i][0], 'media'); run(a, 120, () => 8.3); assert.equal(STEPS[a.i][0], 'alta'); });
test('un teléfono modesto empieza abajo y llega a la calidad ligera', () => { const a = new AutoQuality(undefined, inicioMovil(4)); assert.equal(STEPS[a.i][0], 'baja'); run(a, 30, i => 22 + i * 12); assert.equal(STEPS[a.i][0], 'ligera'); });
