// Datos del juego: elementos, movimientos, especies, rivales y objetos.
export const TYPES = {
  brasa: { n: 'Brasa', c: '#ff6a24' }, musgo: { n: 'Musgo', c: '#8fc43a' }, roca: { n: 'Roca', c: '#c9a06a' },
  tormenta: { n: 'Tormenta', c: '#a08bff' }, umbra: { n: 'Umbra', c: '#d065c8' }, escarcha: { n: 'Escarcha', c: '#6fd0ff' }, neutro: { n: 'Neutro', c: '#d9cdbb' },
};
// cada elemento vence al siguiente; el musgo además vence a la escarcha
const BEATS = { brasa: ['musgo'], musgo: ['roca', 'escarcha'], roca: ['tormenta'], tormenta: ['umbra'], umbra: ['escarcha'], escarcha: ['brasa'], neutro: [] };
export const beats = t => BEATS[t];
export function eff(a, d) {
  if (BEATS[a].includes(d)) return 2;
  if (a !== 'neutro' && (a === d || BEATS[d].includes(a))) return 0.5;
  return 1;
}
// t elemento, p poder, a precisión, u usos, e efecto
export const MOVES = {
  topetazo: { n: 'Topetazo', t: 'neutro', p: 40, a: 100, u: 30, d: 'Golpe directo con el cuerpo.' },
  zarpazo: { n: 'Zarpazo', t: 'neutro', p: 58, a: 95, u: 20, d: 'Garras con más filo que fuerza.' },
  rugido: { n: 'Rugido', t: 'neutro', p: 0, a: 100, u: 15, e: 'atk-', d: 'Baja el ataque del rival.' },
  guardia: { n: 'Guardia', t: 'neutro', p: 0, a: 100, u: 15, e: 'def+', d: 'Sube tu defensa.' },
  aliento: { n: 'Aliento', t: 'neutro', p: 0, a: 100, u: 6, e: 'cura', d: 'Recupera casi la mitad de la vida.' },
  chispazo: { n: 'Rescoldo', t: 'brasa', p: 45, a: 100, u: 25, e: 'quema10', d: 'Brasas sueltas. A veces quema.' },
  fogata: { n: 'Lengua de fuego', t: 'brasa', p: 72, a: 95, u: 14, e: 'quema20', d: 'Llamarada que puede quemar.' },
  fragua: { n: 'Fragua viva', t: 'brasa', p: 100, a: 85, u: 6, e: 'quema30', d: 'El calor de una forja entera.' },
  espora: { n: 'Lluvia de esporas', t: 'musgo', p: 42, a: 100, u: 25, d: 'Esporas que se clavan.' },
  raiz: { n: 'Raíz voraz', t: 'musgo', p: 62, a: 100, u: 14, e: 'drena', d: 'Absorbe vida del rival.' },
  bosque: { n: 'Bosque en marcha', t: 'musgo', p: 98, a: 88, u: 6, d: 'El suelo entero embiste.' },
  granizo: { n: 'Granizo', t: 'escarcha', p: 44, a: 100, u: 25, d: 'Hielo menudo y rápido.' },
  carambano: { n: 'Carámbano', t: 'escarcha', p: 70, a: 95, u: 14, e: 'hiela15', d: 'Puede congelar al rival.' },
  glaciar: { n: 'Avance glaciar', t: 'escarcha', p: 98, a: 85, u: 6, e: 'hiela20', d: 'Un muro de hielo que cae.' },
  centella: { n: 'Centella', t: 'tormenta', p: 45, a: 100, u: 25, e: 'aturde10', d: 'Descarga corta. A veces aturde.' },
  latigo: { n: 'Látigo de rayo', t: 'tormenta', p: 74, a: 95, u: 14, e: 'aturde20', d: 'Puede aturdir.' },
  pedrada: { n: 'Pedrada', t: 'roca', p: 46, a: 95, u: 25, d: 'Piedra pesada, tiro certero.' },
  derrumbe: { n: 'Derrumbe', t: 'roca', p: 80, a: 88, u: 10, e: 'aturde10', d: 'Media ladera encima.' },
  sombra: { n: 'Zarpa umbría', t: 'umbra', p: 48, a: 100, u: 25, d: 'Ataca desde la sombra.' },
  eclipse: { n: 'Eclipse', t: 'umbra', p: 78, a: 92, u: 12, e: 'atk-', d: 'Oscurece y debilita.' },
  astas: { n: 'Astas del alba', t: 'escarcha', p: 65, a: 95, u: 8, d: 'Luz antigua, filo de hielo.' },
  forcejeo: { n: 'Forcejeo', t: 'neutro', p: 35, a: 100, u: 999, d: 'Último recurso.' },
};
// s: vida, ataque, defensa, velocidad
export const SPECIES = {
  ascuin: { n: 'Ascuín', t: 'brasa', s: [52, 60, 48, 58], evo: ['fraguardo', 12], m: [[1, 'topetazo'], [1, 'chispazo'], [7, 'rugido'], [10, 'fogata'], [13, 'zarpazo'], [17, 'fragua']], r: 0.35, d: 'Cría de salamandra con branquias de brasa. Cabezona y torpe: la fuerza le llega después.' },
  fraguardo: { n: 'Fraguardo', t: 'brasa', s: [84, 94, 78, 64], m: [], from: 'ascuin', r: 0.2, d: 'Varano que creció junto a una forja. Lleva un yunque en la frente, placas de basalto en el lomo y sus branquias ahora soplan fuego.' },
  nevisco: { n: 'Nevisco', t: 'escarcha', s: [50, 52, 56, 60], evo: ['glaciarco', 12], m: [[1, 'topetazo'], [1, 'granizo'], [7, 'guardia'], [10, 'carambano'], [13, 'aliento'], [17, 'glaciar']], r: 0.35, d: 'Pez de bruma con velas largas como cortinas de escarcha. Los copos de sus mejillas nunca se derriten.' },
  glaciarco: { n: 'Glaciarco', t: 'escarcha', s: [82, 84, 92, 66], m: [], from: 'nevisco', r: 0.2, d: 'Pez acorazado antiguo. No tiene dientes, tiene filo, y una sierra de hielo le cruza el lomo. Conserva los copos de cuando era chico.' },
  brotejo: { n: 'Brotejo', t: 'musgo', s: [60, 50, 58, 46], evo: ['selvatauro', 12], m: [[1, 'topetazo'], [1, 'espora'], [7, 'guardia'], [10, 'raiz'], [13, 'zarpazo'], [17, 'bosque']], r: 0.35, d: 'Escarabajo semilla. Estuvo tan quieto que le salió un brote en la frente. Siempre parece preocupado.' },
  selvatauro: { n: 'Selvatauro', t: 'musgo', s: [100, 88, 86, 44], m: [], from: 'brotejo', r: 0.2, d: 'El brote se hizo bosque. Carga un claro entero en el lomo, con hongos y todo; donde descansa un año, crece otro.' },
  rayumo: { n: 'Rayumo', t: 'tormenta', s: [44, 56, 42, 74], evo: ['tempestro', 14], m: [[1, 'topetazo'], [3, 'centella'], [9, 'zarpazo'], [13, 'latigo']], r: 0.55, d: 'Raya de pastizal. Vuela a un palmo del suelo y junta estática hasta que la cola le chispea.' },
  tempestro: { n: 'Tempestro', t: 'tormenta', s: [72, 90, 66, 104], m: [], from: 'rayumo', r: 0.25, d: 'Manta con un frente de nubes en el lomo. Vuela solo cuando truena, por timidez.' },
  plumbra: { n: 'Plumbra', t: 'umbra', s: [46, 50, 46, 62], evo: ['noctalar', 13], m: [[1, 'topetazo'], [3, 'sombra'], [8, 'rugido'], [13, 'eclipse']], r: 0.55, d: 'Polluelo con cara de luna creciente. Mira fijo porque ve poco, no porque esté enojado.' },
  noctalar: { n: 'Noctalar', t: 'umbra', s: [74, 82, 72, 84], m: [], from: 'plumbra', r: 0.25, d: 'Búho del eclipse. Un aro de plumas le rodea la cabeza y sus alas se cierran como una capa.' },
  gravon: { n: 'Gravón', t: 'roca', s: [66, 62, 88, 26], m: [[1, 'topetazo'], [4, 'pedrada'], [8, 'guardia'], [12, 'derrumbe']], r: 0.45, d: 'Tortuga que duerme siglos entre ruinas. Le plantaron un círculo de piedras en el lomo y no se dio cuenta.' },
  nutrisco: { n: 'Tenazul', t: 'escarcha', s: [56, 54, 50, 66], m: [[1, 'topetazo'], [3, 'granizo'], [9, 'aliento'], [12, 'carambano']], r: 0.55, d: 'Cangrejo rompehielos. Una tenaza es un cincel; la otra es tan chica que casi no le sirve, y le da pena.' },
  lobrumo: { n: 'Lobrumo', t: 'umbra', s: [70, 82, 58, 78], m: [[1, 'topetazo'], [5, 'sombra'], [9, 'zarpazo'], [14, 'eclipse']], r: 0.35, d: 'Lobo con máscara de hueso y una melena que se deshace en bruma. Solo camina junto a quien no le teme.' },
  ranueno: { n: 'Ranueno', t: 'tormenta', s: [58, 56, 50, 64], m: [[1, 'topetazo'], [3, 'centella'], [8, 'guardia'], [13, 'latigo']], r: 0.55, d: 'Rana tambor. Lleva el trueno en la garganta y cara de no haber roto nada.' },
  caracuarzo: { n: 'Caracuarzo', t: 'roca', s: [60, 52, 92, 20], m: [[1, 'topetazo'], [3, 'pedrada'], [8, 'guardia'], [13, 'derrumbe']], r: 0.55, d: 'Caracol geoda. Por fuera es una piedra cualquiera; adentro de la concha le crece amatista.' },
  polvela: { n: 'Polvela', t: 'brasa', s: [52, 60, 48, 72], m: [[1, 'topetazo'], [3, 'chispazo'], [9, 'rugido'], [13, 'fogata']], r: 0.5, d: 'Polilla candelabro. No busca la llama: la lleva puesta en las antenas, y la cera le escurre por el cuerpo.' },
  lianza: { n: 'Lianza', t: 'musgo', s: [58, 66, 50, 68], m: [[1, 'topetazo'], [3, 'espora'], [9, 'raiz'], [13, 'zarpazo']], r: 0.5, d: 'Víbora que aprendió a esperar. El capuchón son hojas, la cola es zarcillo y la flor es la trampa.' },
  escorzal: { n: 'Escorzal', t: 'roca', s: [64, 74, 74, 46], m: [[1, 'topetazo'], [4, 'pedrada'], [9, 'zarpazo'], [13, 'derrumbe']], r: 0.45, d: 'Escorpión de cantera. En vez de aguijón fino tiene un pico de cantero. Muy serio, pero camina de puntitas.' },
  segalia: { n: 'Segalia', t: 'musgo', s: [60, 82, 54, 78], m: [[1, 'topetazo'], [4, 'espora'], [9, 'zarpazo'], [13, 'raiz']], r: 0.4, d: 'Mantis de trigal. Sus brazos son hoces y sus alas, espigas maduras. Reza antes de segar.' },
  brumedusa: { n: 'Brumedusa', t: 'umbra', s: [78, 62, 62, 48], m: [[1, 'topetazo'], [5, 'sombra'], [9, 'aliento'], [14, 'eclipse']], r: 0.45, d: 'Farol de los perdidos: una linterna con llama fría y faldón de niebla. Su luz guía, aunque no siempre de vuelta.' },
  cervastro: { n: 'Cervastro', t: 'escarcha', s: [108, 100, 92, 92], m: [[1, 'astas'], [1, 'latigo'], [1, 'fogata'], [1, 'aliento']], r: 0.12, d: 'El primer amanecer del valle quedó atrapado entre sus astas, que crecieron en círculo alrededor del sol.' },
};
export const DEX = Object.keys(SPECIES);
export const learnset = id => SPECIES[id].m.length ? SPECIES[id].m : SPECIES[SPECIES[id].from].m;
export const ITEMS = {
  sello: { n: 'Sello de vínculo', d: 'Marca un círculo para vincular a una criatura salvaje.', k: 'sello', v: 1 },
  sellomayor: { n: 'Sello mayor', d: 'Un círculo más firme. Falla mucho menos.', k: 'sello', v: 2.2 },
  tonico: { n: 'Tónico de raíz', d: 'Recupera 40 de vida.', k: 'cura', v: 40 },
  tonicomayor: { n: 'Tónico dorado', d: 'Recupera toda la vida y quita estados.', k: 'cura', v: 999 },
  esencia: { n: 'Esencia de alba', d: 'Reanima a una criatura debilitada con media vida.', k: 'revive', v: 0.5 },
};
export const STATUS = { quema: { n: 'Quemado', c: '#ff7a3a' }, hiela: { n: 'Congelado', c: '#8ad8ff' }, aturde: { n: 'Aturdido', c: '#c3b2ff' } };
export const RIVALS = [
  { id: 'g0', body: 'guardian0', n: 'Ilda, guardiana del lago', x: -19.5, z: 40.5, face: 0.5, team: [['nutrisco', 6], ['brotejo', 8]],
    hi: ['El Cervastro lleva tres noches sin dormir. Algo lo inquieta.', 'Para abrir el portal de las ruinas necesitas tres emblemas. El mío se gana peleando.'], win: 'Peleas con calma. Toma el Emblema del Agua.', done: 'Sigue el camino hacia el este. Sauro te espera en la loma.', give: { sello: 5, tonico: 3 }, badge: 'Agua' },
  { id: 'g1', body: 'guardian1', n: 'Sauro, guardián de la loma', x: 46.5, z: 5.5, face: -0.9, team: [['gravon', 11], ['rayumo', 13], ['plumbra', 13]],
    hi: ['¿Ilda te dio su emblema? Entonces no vienes de paseo.', 'Mis criaturas aprendieron a pelear con el viento en contra.'], win: 'Bien. Muy bien. El Emblema del Viento es tuyo.', done: 'Nerea acampa más allá del bosque. No le hables por la espalda.', give: { sellomayor: 3, tonico: 3, esencia: 1 }, badge: 'Viento' },
  { id: 'g2', body: 'guardian2', n: 'Nerea, guardiana de la sombra', x: -14, z: -41.5, face: -0.4, team: [['lobrumo', 14], ['noctalar', 14], ['tempestro', 15]],
    hi: ['Escuché tus pasos desde la loma.', 'Si no puedes conmigo, el Cervastro ni siquiera te va a mirar.'], win: 'Ve. El Emblema de la Sombra abre lo que falta.', done: 'El portal está al norte, donde se pone el sol.', give: { sellomayor: 5, tonicomayor: 4, esencia: 2 }, badge: 'Sombra' },
];
export const BOSS = { sp: 'cervastro', lv: 19, x: 0, z: -92 };
// objetos en el mundo: x, z, objeto, cantidad
export const LOOT = [[15, 70, 'sello', 3], [-14, 70, 'tonico', 2], [30, 62, 'sello', 2], [-41, 76, 'tonico', 2], [-30, 50, 'sello', 3], [4, 34, 'tonico', 2], [36, 36, 'sellomayor', 1], [58, 10, 'esencia', 1], [74, -26, 'sellomayor', 2], [40, -34, 'tonico', 3], [10, -34, 'sello', 4], [-52, -40, 'tonicomayor', 1], [-30, -58, 'esencia', 1], [30, -72, 'sellomayor', 2], [-18, -78, 'tonicomayor', 2]];
