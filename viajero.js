// Progreso del viajero: nivel, experiencia y árbol de habilidades. Sin gráficos, para poder probarlo aparte.
export const NIVEL_MAX = 20;
// experiencia para pasar del nivel l al siguiente
export const falta = l => l >= NIVEL_MAX ? Infinity : 40 + 20 * (l - 1);
export const XP = { lugar: 60, objeto: 8, nueva: 30, guardian: 120, jefe: 260, salvaje: lv => 10 + lv * 4 };

// cada rama es una constelación: se avanza de una estrella a la siguiente
export const RAMAS = [
  { id: 'vinculo', n: 'Vínculo', c: '#ffcf86', d: 'Cómo te acercas a las criaturas.', p: [[24, 88], [58, 70], [30, 50], [66, 32], [44, 10]] },
  { id: 'mando', n: 'Mando', c: '#ff8a62', d: 'Lo que haces tú durante el combate.', p: [[50, 88], [24, 68], [66, 54], [34, 30], [62, 10]] },
  { id: 'camino', n: 'Camino', c: '#8fd3f5', d: 'Cómo recorres el valle.', p: [[70, 88], [40, 72], [68, 50], [28, 34], [52, 10]] },
];
export const HABILIDADES = {
  serena: { r: 'vinculo', nv: 2, n: 'Mano serena', d: 'Tus sellos de vínculo aciertan 25 % más.' },
  zorro: { r: 'vinculo', nv: 3, n: 'Paso de zorro', d: 'Las criaturas ocultas en el pasto te sorprenden mucho menos.' },
  recuerdo: { r: 'vinculo', nv: 5, n: 'Sello fiel', d: 'La mitad de los sellos que se rompen vuelven a tu mochila.' },
  maestria: { r: 'vinculo', nv: 8, n: 'Buen maestro', d: 'Tus criaturas ganan 20 % más de experiencia.' },
  doble: { r: 'vinculo', nv: 11, n: 'Doble trazo', d: 'Si el primer sello del combate falla, no pierdes el turno.' },
  animo: { r: 'mando', nv: 2, n: 'Grito de ánimo', d: 'Una vez por combate: tu criatura recupera 30 % de su vida y se libra de estados.', uso: 'Cura 30 % y quita estados', c: '#a8e06a' },
  escudo: { r: 'mando', nv: 4, n: 'Escudo al frente', d: 'Una vez por combate: te interpones y el siguiente golpe hace 60 % menos daño.', uso: 'El siguiente golpe hace 60 % menos', c: '#9fc3e8' },
  flecha: { r: 'mando', nv: 6, n: 'Flecha certera', d: 'Una vez por combate: quitas parte de la vida del rival y bajas su defensa. Nunca lo derriba.', uso: 'Hiere y baja la defensa', c: '#ffd08a' },
  duo: { r: 'mando', nv: 9, n: 'Golpe a dúo', d: 'Una vez por combate: el siguiente ataque de tu criatura no falla y siempre es certero.', uso: 'El siguiente ataque es certero', c: '#ff8a62' },
  aliento2: { r: 'mando', nv: 12, n: 'Segundo aire', d: 'Puedes usar dos veces cada orden de combate.' },
  piernas: { r: 'camino', nv: 2, n: 'Piernas de monte', d: 'Corres 25 % más rápido.' },
  trepar: { r: 'camino', nv: 3, n: 'Manos de roca', d: 'Trepas laderas empinadas y el muro de la Atalaya del Halcón.' },
  capa: { r: 'camino', nv: 5, n: 'Capa de halcón', d: 'Mantén el salto en el aire para planear.' },
  vista: { r: 'camino', nv: 8, n: 'Vista de halcón', d: 'El mapa muestra lugares por descubrir y objetos.' },
  espiral: { r: 'camino', nv: 11, n: 'Senda de espirales', d: 'Desde el mapa viajas al campamento o a un lugar descubierto.' },
};
export const deRama = r => Object.keys(HABILIDADES).filter(k => HABILIDADES[k].r === r);
export const ORDENES = ['animo', 'escudo', 'flecha', 'duo'];

export const nuevo = () => ({ lv: 1, xp: 0, pts: 0, sk: {} });
export const tiene = (h, id) => !!h?.sk[id];
export const aguante = h => 1 + (h.lv - 1) * 0.05;
// suma experiencia y devuelve cuántos niveles subió
export function ganar(h, xp) {
  let n = 0; if (h.lv >= NIVEL_MAX) return 0; h.xp += Math.round(xp);
  while (h.xp >= falta(h.lv)) { h.xp -= falta(h.lv); h.lv++; h.pts++; n++; }
  if (h.lv >= NIVEL_MAX) h.xp = 0; return n;
}
export const previa = id => { const L = deRama(HABILIDADES[id].r); return L[L.indexOf(id) - 1] || null; };
// null si se puede aprender; si no, el motivo
export function traba(h, id) {
  const q = HABILIDADES[id], a = previa(id);
  if (tiene(h, id)) return 'Ya la dominas.';
  if (a && !tiene(h, a)) return `Aprende antes ${HABILIDADES[a].n}.`;
  if (h.lv < q.nv) return `Necesitas el nivel ${q.nv}.`;
  if (h.pts < 1) return 'No tienes puntos. Ganas uno por nivel.';
  return null;
}
export function aprender(h, id) { if (traba(h, id)) return false; h.pts--; h.sk[id] = 1; return true; }
// partidas guardadas antes de que existieran los niveles: se reconoce lo que ya se logró
export function heredar(s) { const h = nuevo(); ganar(h, ['g0', 'g1', 'g2'].filter(k => s.flags?.[k]).length * XP.guardian + (s.flags?.fin ? XP.jefe : 0) + Object.keys(s.got || {}).length * XP.nueva); return h; }
export const valida = h => !!h && Number.isInteger(h.lv) && h.lv >= 1 && h.lv <= NIVEL_MAX && Number.isFinite(h.xp) && h.pts >= 0 && typeof h.sk === 'object' && h.sk !== null;
