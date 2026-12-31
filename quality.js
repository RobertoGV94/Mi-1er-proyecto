// Calidad gráfica: niveles, y ajuste automático según el tiempo real de cada cuadro.
export const Q = {
  ligera: { px: 0.55, grass: 16000, shells: 6, shadow: 1024, rays: 0, aa: 2, lod: 0.6, every: 3, lejos: 0.45 },
  baja: { px: 0.66, grass: 38000, shells: 10, shadow: 1024, rays: 0, aa: 2, lod: 0.75, every: 2 },
  media: { px: 0.75, grass: 80000, shells: 16, shadow: 2048, rays: 1, aa: 2, lod: 0.9, every: 2 },
  alta: { px: 1, grass: 130000, shells: 24, shadow: 3072, rays: 1, aa: 4, lod: 1.25, every: 2 },
};
// Escalones del modo automático, del más ligero al más pesado: nivel y escala de resolución.
export const STEPS = [['ligera', 1], ['baja', 0.8], ['baja', 1], ['media', 0.8], ['media', 1], ['alta', 1]];
export const START = 4;
// en teléfono se empieza más abajo; con buena memoria, en media
export const inicioMovil = memoria => memoria >= 8 ? 3 : 1;
export const stepConfig = i => { const [q, k] = STEPS[i]; return { ...Q[q], px: Q[q].px * k }; };

const SLOW = 21, VERY_SLOW = 36, FAST = 17.6; // milisegundos por cuadro
const WINDOW = 1500, MIN_FRAMES = 8, SETTLE = 1000, GOOD_WINDOWS = 4, REGRET = 20000;

export class AutoQuality {
  constructor(i, inicio = START) { this.i = STEPS[i] ? i : inicio; this.max = STEPS.length - 1; this.hold = false; this.first = null; this.sinceUp = Infinity; this.reset(); }
  // Olvida lo medido: tras cargar, cambiar de escena o cambiar de nivel.
  reset(settle = SETTLE) { this.t = []; this.sum = 0; this.good = 0; this.settle = settle; }
  // Recibe la duración de un cuadro. Devuelve true si cambió el escalón.
  frame(ms, canRise = true) {
    if (this.hold || !(ms > 0) || ms > 1000) return false; // más de 1 s: la pestaña estuvo oculta
    this.sinceUp += ms;
    if (this.settle > 0) { this.settle -= ms; return false; }
    this.t.push(ms); this.sum += ms;
    if (this.sum < WINDOW || this.t.length < MIN_FRAMES) return false;
    // promedio sin el 10 % más lento, para no reaccionar a un tirón suelto
    const s = this.t.sort((a, b) => a - b), n = Math.max(1, Math.floor(s.length * 0.9));
    let m = 0; for (let k = 0; k < n; k++) m += s[k]; m /= n;
    this.t = []; this.sum = 0;
    if (m > SLOW) return this.down(m);
    this.first = null; this.good = m < FAST ? this.good + 1 : 0;
    if (this.good < GOOD_WINDOWS || !canRise || this.i >= this.max) return false;
    this.i++; this.sinceUp = 0; this.reset(); return true;
  }
  down(m) {
    this.good = 0;
    if (this.sinceUp < REGRET) this.max = this.i - 1; // subir no funcionó: no volver a intentarlo
    this.sinceUp = Infinity;
    this.first ??= { i: this.i, m };
    if (this.i === 0) {
      // Bajar todo no ayudó: el límite no es el dibujo (pantalla a 30 Hz, ahorro de batería). Mejor verse bien.
      if (this.first.i > 0 && m > this.first.m * 0.92 && m < VERY_SLOW) { this.i = this.first.i; this.hold = true; return true; }
      return false;
    }
    this.i = Math.max(0, this.i - (m > VERY_SLOW ? 2 : 1)); this.reset(); return true;
  }
}
