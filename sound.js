// Sonido generado en vivo: viento, efectos, voces de criaturas y música propia.
export class Sound {
  init(v) {
    if (this.c) return;
    try { this.c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.c; this.out = c.createGain(); const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination); this.volume(v);
    this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const w = c.createBufferSource(); w.buffer = this.nb; w.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.6; const g = c.createGain(); g.gain.value = 0.035; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.11; lg.gain.value = 190; l.connect(lg).connect(f.frequency); l.start(); w.connect(f).connect(g).connect(this.out); w.start();
    this.st = 0; this.beat = 0; this.at = c.currentTime + 0.2; setInterval(() => this.seq(), 120);
  }
  volume(v) { this.v = v; if (this.out) this.out.gain.value = v; }
  tone(f, t, d, g = 0.1, type = 'sine', to = f, a = 0.01) { const c = this.c, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(e).connect(this.out); o.start(t); o.stop(t + d + 0.02); }
  noise(t, d, g, f, to = f, q = 1) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(e).connect(this.out); s.start(t, Math.random()); s.stop(t + d); }
  play(k) {
    if (!this.c) return; const t = this.c.currentTime, T = (...a) => this.tone(...a), N = (...a) => this.noise(...a), arp = (n, s, g = 0.08) => n.forEach((f, i) => T(f, t + i * s, 0.5, g, 'triangle'));
    ({ ui: () => T(520, t, 0.07, 0.04, 'triangle', 640), hit: () => { N(t, 0.18, 0.5, 900, 200); T(150, t, 0.2, 0.35, 'sine', 50); }, big: () => { N(t, 0.35, 0.7, 1500, 150); T(120, t, 0.45, 0.5, 'sine', 35); }, in: () => N(t, 0.5, 0.2, 400, 2600, 2), item: () => arp([587, 784, 988], 0.07), heal: () => arp([440, 554, 659, 880], 0.09, 0.06), level: () => arp([392, 523, 659, 784], 0.08), win: () => arp([392, 494, 587, 784, 988], 0.11), start: () => { N(t, 0.7, 0.3, 200, 3000); T(98, t, 0.8, 0.3, 'sawtooth', 65); }, seal: () => arp([330, 494, 740], 0.13, 0.06), guard: () => { T(210, t, 0.5, 0.16, 'triangle', 190); T(633, t, 0.35, 0.06); N(t, 0.12, 0.3, 1400, 600, 2); }, arrow: () => { T(180, t, 0.12, 0.14, 'triangle', 90); N(t, 0.26, 0.22, 3200, 1100, 3); }, pulse: () => { T(247, t, 0.3, 0.16); T(370, t, 0.25, 0.07); }, perfecto: () => { T(1175, t, 0.3, 0.12, 'triangle'); T(1760, t + 0.05, 0.4, 0.09, 'triangle'); N(t, 0.1, 0.35, 5200, 2600, 2); }, bien: () => T(880, t, 0.18, 0.09, 'triangle'), alerta: () => { T(700, t, 0.1, 0.1, 'square', 900); T(1050, t + 0.09, 0.14, 0.08, 'square'); }, break: () => N(t, 0.3, 0.4, 3000, 700, 2), evolve: () => { for (let i = 0; i < 12; i++) T(196 * Math.pow(2, i / 6), t + i * 0.16, 0.6, 0.06, 'triangle'); } })[k]?.();
  }
  elem(e) { if (!this.c) return; const t = this.c.currentTime + 0.35; ({ brasa: () => this.noise(t, 0.8, 0.5, 300, 900, 0.7), escarcha: () => { for (let i = 0; i < 7; i++) this.tone(1500 + Math.random() * 1800, t + i * 0.06, 0.2, 0.04); this.noise(t, 0.5, 0.2, 4000, 6000); }, musgo: () => this.noise(t, 0.6, 0.4, 700, 250, 1.5), roca: () => { for (let i = 0; i < 5; i++) this.noise(t + i * 0.1, 0.25, 0.6, 180, 90); }, tormenta: () => { for (let i = 0; i < 4; i++) this.noise(t + 0.1 + i * 0.13, 0.12, 0.6, 5000, 900, 0.5); this.tone(60, t + 0.4, 0.8, 0.4, 'sine', 30); }, umbra: () => this.tone(90, t - 0.3, 0.7, 0.3, 'sawtooth', 40) })[e]?.(); }
  cry(id, size, p = 1) { if (!this.c) return; const t = this.c.currentTime, h = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0, f = 520 / Math.pow(size, 1.35) * (0.85 + h % 30 / 100) * p; for (let i = 0; i < 2 + h % 2; i++) { const a = t + i * 0.13; this.tone(f * (1 + i * 0.12), a, 0.24 + size * 0.09, 0.11, 'sawtooth', f * (0.6 + (h >> i & 3) * 0.12), 0.03); this.noise(a, 0.2 + size * 0.08, 0.12, f * 3, f * 1.6, 1.4); } }
  step(tall, dt) { if (!this.c) return; this.st -= dt; if (this.st > 0) return; this.st = tall ? 0.24 : 0.36; this.noise(this.c.currentTime, tall ? 0.16 : 0.08, tall ? 0.09 : 0.06, tall ? 2600 : 420, tall ? 1500 : 200, 0.8); }
  music(m) { this.m = m; if (this.c) { this.beat = 0; this.at = this.c.currentTime + 0.3; } }
  seq() { // piezas originales en re dórico, generadas por reglas simples
    if (!this.m || this.c.state !== 'running') return; const fight = this.m === 'combate', len = fight ? 0.19 : 0.42, sc = [0, 2, 3, 5, 7, 9, 10], n = i => 146.83 * Math.pow(2, (sc[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7)) / 12);
    if (this.at < this.c.currentTime) this.at = this.c.currentTime + 0.05;
    while (this.at < this.c.currentTime + 0.4) {
      const b = this.beat++, ch = (fight ? [0, 0, 5, 3, 0, 2, 6, 4] : [0, 3, 6, 4, 0, 5, 3, 4])[(b >> 4) % 8], t = this.at; this.at += len;
      if (fight) { if (b % 4 === 0 || b % 16 === 14) { this.tone(95, t, 0.2, 0.26, 'sine', 42); this.noise(t, 0.07, 0.08, 300, 120); } if (b % 8 === 4) this.noise(t, 0.12, 0.1, 1800, 900); this.tone(n(ch - 7), t, 0.17, 0.055, 'sawtooth'); if (b % 2 === 0) this.tone(n(ch + [0, 2, 4, 7, 4, 2, 5, 4][(b >> 1) % 8]), t, 0.28, 0.035, 'triangle'); }
      else { if (b % 16 === 0) [0, 2, 4].forEach(k => this.tone(n(ch + k - 7), t, len * 17, 0.03, 'triangle', n(ch + k - 7), 1.6)); if ([0, 3, 6, 10, 12].includes(b % 16)) { const k = [0, 4, 2, 7, 5][(b * 7 + (b >> 4) * 3) % 5]; this.tone(n(ch + k), t, 1.8, 0.05, 'sine'); this.tone(n(ch + k) * 2, t, 0.8, 0.012, 'sine'); } }
    }
  }
}
