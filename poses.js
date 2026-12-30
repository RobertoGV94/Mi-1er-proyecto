// Movimiento de cada tipo de cuerpo. Los nombres de los huesos los comparte con las esculturas de arte/.
const { sin, cos, max, min, abs, PI } = Math, SIDES = [['L', 1], ['R', -1]];

// ---------- movimiento ----------
// f: { t tiempo, p paso, w cuánto camina, sw amplitud, run carrera, lift embestida, rot(hueso, x, y, z), pos(hueso, dx, dy, dz), down caída }
const legsGait = (c, f, n, k = 1) => { for (let i = 0; i < n; i++) for (const [s, q] of SIDES) { const a = f.p * 1.6 + (i % 2 ? PI : 0) + (q > 0 ? 0 : PI), up = max(0, cos(a)) * f.w; f.rot(`p${i}${s}a`, 0, -q * sin(a) * 0.32 * f.w * k + q * 0.02 * sin(f.t * 1.3 + i * 2), q * (up * 0.32 + f.lift * 0.05)); f.rot(`p${i}${s}b`, 0, 0, -q * up * 0.22); } };
export const POSE = {
  lagarto(c, f) {
    const { t, w, lift, rot } = f, k = c.def.slow || 1, p = f.p * k, S = sin(p) * w;
    rot('body', -lift * 0.1, S * 0.13 * k, 0); rot('chest', -lift * 0.16, -S * 0.24 * k, 0); rot('neck', -lift * 0.25 + sin(t * 1.1) * 0.03, S * 0.14 + sin(t * 0.45) * 0.16 * (1 - w)); rot('head', lift * 0.25 + sin(t * 0.8) * 0.03, sin(t * 0.6 + 1) * 0.16 * (1 - w), 0); rot('jaw', 0.03 + lift * 0.55 + max(0, sin(t * 0.7) - 0.9) * 1.6);
    const leg = (a, b, q, ph) => { const u = max(0, cos(ph)) * w; rot(a, 0, -q * sin(ph) * 0.55 * w * k, q * u * 0.35); rot(b, 0, 0, -q * u * 0.3); }; leg('armL', 'foreL', 1, p); leg('armR', 'foreR', -1, p + PI); leg('legL', 'shinL', 1, p + PI); leg('legR', 'shinR', -1, p);
    for (let i = 1; i < 7; i++) rot('tail' + i, i === 1 ? lift * 0.12 : 0, sin(p - i * 0.7) * 0.2 * w + sin(t * 1.3 - i * 0.6) * 0.075);
  },
  serpiente(c, f) {
    const { t, p, w, lift, rot } = f; for (let i = 1; i < 10; i++) rot('tail' + i, 0, sin(p * 1.5 - i * 0.9) * 0.2 * w + sin(t * 0.9 - i * 0.7) * 0.04);
    rot('n1', 0, sin(p * 1.5) * 0.12 * w); for (let i = 3; i < 7; i++) rot('n' + i, (i < 5 ? lift * 0.32 : -lift * 0.2) + sin(t * 1.4 + i) * 0.02, sin(t * 0.8 + i * 0.4) * 0.06, 0); rot('head', -lift * 0.2 + sin(t * 1.1) * 0.05, sin(t * 0.8 + 2.6) * -0.2); rot('jaw', 0.02 + lift * 0.95);
  },
  rana(c, f) {
    const { t, p, w, lift, rot, pos } = f, h = max(0, sin(p * 0.75)) * w, H = max(h, lift * 0.7); pos('body', 0, H * 0.22, 0); rot('body', -H * 0.28); rot('head', H * 0.15, sin(t * 0.5) * 0.1 * (1 - w)); for (const [s, q] of SIDES) { rot('arm' + s, H * 0.8, 0, 0); rot('fore' + s, -H * 0.4); rot('leg' + s, H * 1.1, -q * H * 0.4, 0); rot('shin' + s, -H * 0.4, q * H * 1.1, 0); }
    const b = c.bones.sac, k = 1 + 0.22 * max(0, sin(t * 2.6)) * (1 - w) + lift * 0.6; b.scale.set(k, k, k);
  },
  pez(c, f) { const { t, w, lift, rot, pos, down } = f, v = 1.9 + w * 3.4, a = 0.1 + w * 0.12 + lift * 0.1; pos('body', 0, (sin(t * 1.3) * 0.035 + lift * 0.05) * (1 - down) - down * 0.3, 0); rot('body', -lift * 0.12 + sin(t * 1.3 + 1) * 0.03, sin(t * v) * a * 0.5); rot('head', 0, -sin(t * v) * a * 0.6); rot('jaw', 0.04 + abs(sin(t * 1.6)) * 0.07 + lift * 0.5); for (let i = 1; i < 5; i++) rot('tail' + i, 0, sin(t * v - i * 0.85) * a * (0.6 + i * 0.42)); for (const [s, q] of SIDES) { rot('fin' + s, 0, 0, q * (sin(t * 2.3) * 0.3 - 0.12)); rot('pel' + s, 0, 0, q * sin(t * 2 + 1) * 0.16); } },
  raya(c, f) { const { t, w, lift, rot, pos, down } = f, v = 1.7 + w * 1.8, k = 0.24 + w * 0.1 + lift * 0.22; pos('body', 0, (sin(t * v) * 0.04 + lift * 0.06) * (1 - down) - down * 0.4, 0); rot('body', 0.1 - lift * 0.2 + sin(t * v + 1) * 0.05, 0, 0.1 + sin(t * 0.7) * 0.14); for (const [s, q] of SIDES) for (let i = 1; i < 4; i++) rot('w' + i + s, 0, 0, q * sin(t * v - i * 0.75) * k * (0.6 + i * 0.25)); for (let i = 1; i < 6; i++) rot('tail' + i, sin(t * v - 1 - i * 0.5) * 0.06, sin(t * 1.1 - i * 0.6) * 0.1); },
  medusa(c, f) { const { t, w, lift, rot, pos, down } = f, q = sin(t * 1.9), s = c.bones.body; pos('body', 0, (sin(t * 1.9 - 0.9) * 0.045 + lift * 0.1) * (1 - down) - down * 0.3, 0); s.scale.set(1 + q * 0.06, 1 - q * 0.07, 1 + q * 0.06); rot('body', w * 0.22 + lift * 0.35, t * 0.15, sin(t * 0.6) * 0.06); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) rot(`q${i}${j}`, sin(t * 1.5 - j * 0.9 + i) * 0.14 + w * 0.12, 0, cos(t * 1.2 - j * 0.8 + i * 1.7) * 0.14); },
  bicho(c, f) {
    const { t, p, w, lift, rot, pos } = f, m = c.def.mantis; legsGait(c, f, m ? 2 : c.def.pinzas && !c.def.side ? 4 : 3); pos('body', 0, abs(sin(p * 1.6)) * 0.012 * w + sin(t * 1.7) * 0.004, 0); rot('body', -lift * 0.1 + (m ? sin(t * 0.9) * 0.03 : 0), 0, sin(p * 1.6) * 0.02 * w + (m ? sin(t * 1.2) * 0.04 : 0)); rot('chest', lift * 0.45, sin(t * 0.5) * 0.12); rot('head', sin(t * 0.9) * 0.05 - lift * (m ? 0.4 : 0.35), sin(t * 0.55) * (m ? 0.45 : 0.1), m ? sin(t * 0.37) * 0.16 : 0);
    if (c.def.pinzas) for (const [s, q] of SIDES) { rot('arm' + s, -lift * 0.35 + sin(t * 1.1 + q) * 0.05, q * (0.12 * (1 - lift) + lift * -0.2)); rot('fore' + s, m ? lift * 1.1 : -lift * 0.2, 0, 0); rot('pinz' + s, m ? -lift * 1.7 + sin(t * 0.8 + q) * 0.05 : 0, m ? 0 : q * (0.1 + 0.16 * max(0, sin(t * 1.6 + q)) + lift * 0.3), 0); }
    for (let i = 1; i < 7; i++) rot('tail' + i, sin(t * 1.2 - i * 0.4) * 0.035 + lift * 0.26, sin(t * 0.9 - i * 0.3) * 0.05); for (const [s, q] of SIDES) { rot('ely' + s, 0, -q * lift * 0.12, q * lift * 0.3); rot('ala' + s, -lift * 0.2, q * -0.05, q * (0.12 + lift * 0.7)); }
  },
  polilla(c, f) { const { t, w, lift, rot, pos, down } = f, v = 7 + w * 5 + lift * 6, a = sin(t * v) * (1 - down); pos('body', 0, (sin(t * 1.4) * 0.05 - a * 0.022) * (1 - down) - down * 0.45, 0); rot('body', -0.3 + w * 0.2 - lift * 0.2, sin(t * 0.7) * 0.08, sin(t * 0.9) * 0.05); for (const [s, q] of SIDES) { rot('ala' + s, 0, 0, q * (0.2 + a * 0.5)); rot('alb' + s, 0, 0, q * (0.2 + sin(t * v - 0.5) * 0.5 * (1 - down))); } rot('tail1', 0.15 + sin(t * v - 1) * 0.05); rot('head', 0.2); },
  caracol(c, f) { const { t, p, w, lift, rot } = f; c.bones.body.scale.z = 1 + sin(p * 2) * 0.035 * w; rot('neck', -0.03 - lift * 0.3 + sin(t * 0.8) * 0.05, sin(t * 0.5) * 0.2); rot('head', lift * 0.2 + sin(t * 0.7) * 0.05, sin(t * 0.5 - 0.5) * 0.15); rot('shell', -lift * 0.12 + sin(p) * 0.03 * w, 0, sin(p) * 0.05 * w + sin(t * 0.8) * 0.012); rot('tail1', 0, sin(t * 0.6) * 0.06); },
};
