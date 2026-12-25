// The evening at Pally's, from the first tap to the note. Everything that happens, happens here; the parts only know how to do it.
import { DECK } from './deck.js';
import { mix, deal, gather, answer } from './trick.js';
import { PHOTOS } from './cards.js';
import { SPHERE } from './stage.js';
import { GUESTS, HOSTS } from './guests.js';
import { makeRing } from './ring.js';

const PICTURE = { at: [SPHERE.x, SPHERE.y + 6, SPHERE.z], from: [0.10, 0.13, 1], w: 60, h: 80, up: 0, shift: 0.02 };      // how the picture for the chat looks at the Sphere
const BAR = (60 / 124) * 4;                 // one bar of the party music, in seconds
class Cut extends Error {}                  // thrown to jump to the next chapter when somebody taps Skip

export function makeStory({ stage, room, cat, figures, city, sphere, drones, names, cards, sound, ui, who, calm, songTime }) {
  const V = cards.V, Q = cards.Q, HAND = cards.HAND; let waits = [], cutting = false, order = mix(21), mine = 0, playing = '';
  const until = (test) => new Promise((ok, no) => { if (cutting) return no(new Cut()); waits.push({ test, ok, no }); });
  const wait = (s) => { const end = stage.time + s; return until(() => stage.time >= end); };
  const tick = () => { waits = waits.filter((w) => { if (cutting) { w.no(new Cut()); return false; } if (w.test()) { w.ok(); return false; } return true; }); };
  const sfx = (n, o) => sound.sfx(n, o), song = (n, o) => { playing = n || ''; songTime.start(n); songTime.t0 += o?.delay || 0; return sound.music(n, o); }, go = (n, s, o) => stage.go(n, calm ? 0 : s, o);
  const everybody = () => [...new Set([...GUESTS, ...HOSTS, ...(who.name ? [who.name] : [])])], painted = {}, imageOf = (id) => (painted[id] ??= ui.cardImage(DECK[id].key));
  const state = { outside: false, fate: false, hand: false, big: -1, show: false, deck: false };

  cat.avoid?.(room.ornament.pos);           // paws push the ornament, they never go into it

  // the name plate stands as near to you as it can without disappearing behind the words
  function plateZ() {
    const f = stage.frame('seat'), T = Math.tan((f.fov * Math.PI) / 360), H = stage.height, words = H <= 480 ? H - 66 : stage.width >= 900 && H <= 740 ? H - 106 : H - 112 - (stage.width < 900 ? 2.28 : 1.14) * Math.min(40, Math.max(25, stage.width * 0.071)), d = f.l.clone().sub(f.p).normalize(), u = d.clone().cross(V(0, 1, 0)).normalize().cross(d);
    const down = (z) => { const v = V(0, 0.02, z + 0.12).sub(f.p); return H * (0.5 - v.dot(u) / (2 * v.dot(d) * T) - f.up); }; let z = stage.tall ? 1.5 : 0.2; while (z > -1.1 && down(z) > words) z -= 0.05; return z;
  }
  // the two toys can turn on their stands, slowly, as if nobody had touched them
  const stands = { squahhh: [-2.05, 0, -2.3, 0.3], svetlana: [2.06, 0, -2.3, -0.3] }, turning = {};
  const turn = (w, to, sec) => { if (!sec) { delete turning[w]; stands[w][3] = to; figures.place({ [w]: stands[w] }); } else turning[w] = { from: stands[w][3], to, sec, t: 0 }; };
  stage.add((dt) => { for (const w in turning) { const m = turning[w]; m.t = Math.min(m.sec, m.t + dt); const k = m.t / m.sec, e = k * k * (3 - 2 * k); stands[w][3] = m.from + (m.to - m.from) * e; figures.place({ [w]: stands[w] }); if (k >= 1) delete turning[w]; } });

  cat.avoid?.(room.ornament.pos);      // the paw touches the ornament and never goes into it

  // ---- 1. you sit down
  function dark() {
    stage.light({ lamp: 0, neon: 0, back: 0, front: 0, sky: 0.02, env: 0.02 }, 0.01); room.sign(0, 0); room.cone(0, 0); room.party(0); room.snowglow(0); room.snow?.(0, 0); room.ornament.reset(); city.power(0, 0); city.party(0); city.snow(0); city.beams(0); city.home?.(0, 0); sphere.cut(0.01); sphere.show('off'); drones.off(); names.off(0.01);
    turn('squahhh', 0.3, 0); turn('svetlana', -0.3, 0); cat.wear('santa'); cat.glasses(false); cat.mood('calm', 0); cat.eyes(1); cat.look(null); cat.paw('L', null); cat.paw('R', null); figures.bob(0); cards.hide(); cards.hide(cards.photos); room.plaque('The Pally\u2019s'); room.plaqueAt?.(0, plateZ());
    Object.assign(state, { outside: false, fate: false, hand: false, big: -1, show: false }); stage.go('door', 0);
  }
  function door() { dark(); sphere.cut(0.01); sphere.show('disco'); city.power(0.5, 0); stage.light({ back: 0.35 }, 0.01); }
  // the room on a normal evening, for a second hand
  function lit() { cat.eyes(0); room.sign(1, 0.01); room.cone(1, 0.01); room.snowglow(1); stage.light({ lamp: 1, neon: 1, front: 0.75, sky: 0.7, env: 1, back: 1 }, 0.01); city.power(1, 0); sphere.cut(0.01); sphere.show('idle'); figures.bob(1); cat.mood('smug', 0.01); stage.go('seat', 0); }
  async function arrive() {
    ui.hush(); room.plaque(who.name || 'The Pally\u2019s'); go('dark', 1.1); await wait(0.95); sfx('lamp'); room.cone(1, 0.2); stage.light({ lamp: 1, front: 0.75, sky: 0.7, env: 1 }, 0.16); cat.eyes(0); cat.mood('flat', 0.1); cat.blink(1); await wait(0.55); go('seat', 2.8);
    await wait(0.55); sfx('neon'); room.sign(1, 1.5); stage.light({ neon: 1 }, 1.3); await wait(1.0); song('lounge', { fade: 0.05 }); figures.bob(1); city.power(1, 1.8); room.snowglow(1); sphere.cut(1.4); sphere.show('idle'); stage.light({ back: 1 }, 2); cat.mood('calm', 0.6);
    ui.say('Welcome to Pally\u2019s.'); await wait(2.1); ui.say(who.name ? `Reserved for ${who.name}.` : 'One table. Friends only.'); await wait(2.2); cat.mood('smug', 0.5); ui.say('Your dealer tonight is the house cat.'); cat.nod(); sfx('mrrp'); await wait(2.3); await meet();
  }
  // the deck introduces itself: a ring of cards round the cat, to turn and to play with, for as long as you like
  const ring = makeRing({ stage, room, cat, figures, city, sphere, cards, sound, ui, who, calm }); stage.add((dt) => ring.update(dt));
  async function meet() {
    ui.hush(); order = mix(21); room.plaqueAt?.(0, 7); stage.light({ front: 1.25 }, 1); go('deck', 1.7); cards.pack(order); sfx('shuffle'); await wait(0.5); state.deck = true; ring.open(order); sfx('whoosh'); await wait(0.9); ui.say('Meet the deck. Give it a spin.');
    try { const asked = ui.ask(['Deal me in'], { until }); wait(2.4).then(() => ring.speak(), () => {}); await asked; } finally { state.deck = false; }
    ui.hush(); sfx('gather'); stage.light({ front: 0.75 }, 0.8); await wait(ring.close(order) - 0.35);
  }

  // ---- 2. the trick
  const dealt = (n, k) => { sfx('deal', { rate: 0.94 + (n % 5) * 0.03, pan: (k - 1) * 0.35 }); const side = k === 0 ? 'L' : k === 2 ? 'R' : n % 2 ? 'L' : 'R'; cat.paw(side, V((k - 1) * 0.95 + (k === 1 ? (side === 'L' ? -0.25 : 0.25) : 0), 0.2, -1.95), { lift: 0.12 }); };
  async function hand(gap) { cat.look(V(0, 0, 0.4)); const t = cards.deal(order, { gap, each: dealt }); await wait(t + 0.12); cat.paw('L', null); cat.paw('R', null); }
  const which = async (text) => { ui.say(text); const k = await ui.pile(deal(order).map((p) => p.map((id) => DECK[id].title)), { until, hover: (i) => cards.hover(i) }); sfx('tap'); cards.hover(-1); return k; };
  async function collect(k) { order = gather(deal(order), k); ui.hush(); await wait(0.1); sfx('gather'); const t = cards.gather(order, k); cat.paw('L', V(-0.5, 0.2, -2.0), { lift: 0.1 }); cat.paw('R', V(0.5, 0.2, -2.0), { lift: 0.1 }); await wait(t); cat.paw('L', null); cat.paw('R', null); }
  async function nudge(step, text) {
    order.forEach((id, n) => cards.fly(cards.cards[id], { p: V(-1.12, 0.02 + (20 - n) * 0.0125, -1.2), q: Q(0, 0.22, Math.PI), dur: 0.5, arc: 0.1, ease: 'inOut' }));      // the pack goes aside, or it would hide the paw
    go('edge', 0.85); cat.mood('sly', 0.3); cat.look(null); await wait(0.75); const o = room.ornament.pos; cat.paw('R', V(o.x - 0.34, o.y + 0.06, o.z + 0.02), { lift: 0.1 }); await wait(0.5); sfx('slide'); room.ornament.nudge(step); cat.paw('R', V(o.x - 0.2, o.y + 0.02, o.z + 0.03), { lift: 0.02 }); ui.say(text); await wait(0.95); cat.paw('R', null); cat.mood('calm', 0.3); cat.blink(1); await wait(0.6); if (step < 3) order.forEach((id, n) => cards.fly(cards.cards[id], { p: V(0, 0.32 + (21 - n) * 0.0125, -2.2), q: cards.DOWN, dur: 0.4, arc: 0.1, ease: 'inOut' })); await wait(0.4);
  }
  async function trick() {
    ui.hush(); order = mix(21); room.plaqueAt?.(0, 7); go('choose', 1.35); await wait(0.5); cards.pack(order); cards.shadow(true); sfx('shuffle'); cards.riffle(); await wait(1.0);
    ui.say('Pick a card. In your head.'); await hand(0.125); ui.say('Got one? Don\u2019t tell the cat.'); await ui.ask(['Got one'], { until });
    await collect(await which('Tap the pile it\u2019s in.')); await nudge(1, 'The cat saw nothing.');
    go('choose', 0.85); await wait(0.45); ui.hush(); await hand(0.085); await collect(await which('And where is it now?')); await nudge(2, 'Still nothing.');
    go('choose', 0.85); await wait(0.45); ui.hush(); await hand(0.075); await collect(await which('Last time. Which pile?')); mine = answer(order);
    await nudge(3, 'The cat knows.');
  }

  // ---- 3. the cat is wrong. on purpose, says the cat
  const tray = new stage.THREE.Object3D(); stage.scene.add(tray); stage.add((dt, t) => { tray.position.set(0, 0.9 + Math.sin(t * 1.7) * 0.012, -2.02); tray.rotation.z = Math.sin(t * 1.1) * 0.012; });
  const stand = (turn) => Q(Math.PI / 2 - 0.1, 0, turn, 'XYZ');
  async function wrong() {
    go('proud', 1.1); cat.mood('focus', 0.4); ui.say('Quiet, please.'); song(null, { fade: 0.3 }); sfx('roll'); figures.bob(0); const c = cards.WRONG; c.tintTo = 1.5; cards.put(c, V(0, 0.32, -2.3), cards.DOWN);
    if (cards.cards[order[0]].p.y > -5) order.forEach((id, n) => cards.fly(cards.cards[id], { p: V(-1.12, 0.02 + (20 - n) * 0.0125, -1.2), q: Q(0, 0.22, Math.PI), dur: 0.55, arc: 0.1, ease: 'inOut' }));      // the pack steps aside, or it hides the joke on the card
    cards.fly(c, { p: () => ({ p: tray.position, q: stand(Math.PI) }), s: 1.14, dur: 0.9, ease: 'inOut', done: () => cards.hold(c, tray, V(0, 0, 0), stand(Math.PI), 1.14) });
    for (const x of ['L', 'R']) cat.paw(x, V(x === 'L' ? -0.64 : 0.64, 0.6, -1.96), { lift: 0, curl: 0.45, sec: 0.8 }); await wait(1.5); ui.hush(); await wait(1.85); sfx('flip'); const t0 = stage.time;
    await until(() => { const k = Math.min(1, (stage.time - t0) / 0.32); cards.hold(c, tray, V(0, 0, 0.1 * Math.sin(Math.PI * k)), stand(Math.PI * (1 - k)), 1.14); return k >= 1; });
    sfx('ding'); song('lounge', { fade: 0.02, at: 0, gain: 0.8 }); figures.bob(1); cat.mood('proud', 0.25); ui.tell('The cat holds up a card. Employee of the Month, a portrait of the cat.'); ui.say('Is this your card?'); sound.loop('purr', true, 0.6); await ui.ask(['No', 'That\u2019s you'], { until });
    sound.loop('purr', false); sound.scratch(); playing = ''; ui.hush(); figures.bob(0); cat.mood('flat', 0.12); go('face', 2.6); await wait(1.5); cat.twitch(); await wait(0.75);
    cat.paw('L', null); cat.paw('R', null); cards.fly(c, { p: V(0.15, 0.03, -1.35), q: Q(0, 0.35, 0), dur: 0.5, arc: 0.05, ease: 'inOut' }); go('edge', 1.0); await wait(1.0); const o = room.ornament.pos;
    for (const d of [0.34, 0.16, 0.02]) { cat.paw('R', V(o.x - d, o.y + 0.05, o.z + 0.05), { lift: d > 0.3 ? 0.12 : 0 }); await wait(d > 0.3 ? 0.55 : 0.32); if (d === 0.16) turn('svetlana', -1.3, 1.1); if (d < 0.3) { sfx('slide', { gain: 0.8 }); room.ornament.nudge(d > 0.1 ? 3.5 : 4); } await wait(0.5); }
    await wait(0.45); const at = V(o.x + 0.02, o.y + 0.02, o.z - 0.05), drop = room.ornament.fall() || 0.7; await wait(0.3); cat.paw('R', at, { lift: 0.03 }); await wait(Math.max(0, drop - 0.3)); sfx('smash'); stage.cam.shake = 0.05; figures.kick(); cat.paw('R', null); await wait(0.5); turn('svetlana', -0.3, 0.9); await wait(1.15);
  }
  async function blackout() {
    sfx('down'); room.sign(0, 0.35); room.cone(0, 0.3); room.party(0); stage.light({ lamp: 0, front: 0, neon: 0, sky: 0.05, env: 0.04 }, 0.35); city.power(0, 2.3); sphere.show('off'); stage.light({ back: 0.12 }, 2.2); room.snowglow(0); go('dark', 2.6); await wait(0.5); cat.eyes(1); await wait(2.4);
    ui.say('Now look what you did.', { small: true }); await wait(1.9); ui.hush(); cat.blink(2); await wait(1.1); cat.eyes(0); cards.hide(); await wait(0.25);
    // nobody sees anything now: the moment to paint the big pictures of the party, so a slow phone does not stop at the drop or at the wall of names
    imageOf(mine).getContext('2d').getImageData(0, 0, 1, 1); names.set(everybody()); await wait(0.65);
    // the other eye
    sound.loop('hum', true, 1); sphere.show('eye', { open: 0, look: [0, 0], pupil: 0.15 }); stage.cam.mx = stage.cam.my = 0; go('eye', 2.6, { arc: 3.1 }); await wait(1.0); stage.light({ back: 1.15 }, 0.6); sphere.set({ open: 1 }); await wait(1.9); sphere.set({ look: [-0.55, 0.1] }); await wait(0.75); sphere.set({ look: [0.5, -0.05] }); await wait(0.75); sphere.set({ look: [0, 0], pupil: 0.9 }); await wait(0.95);
  }

  // ---- 4. the Sphere knows
  const bar = (n) => until(() => songTime.now() >= (n - 1) * BAR - 0.03);
  async function party() {
    drones.root.visible = true; state.show = true; ui.skip(true); sound.loop('hum', false); sfx('up'); song('drop', { delay: 1.6 }); sfx('boom', { delay: 1.6 }); sphere.set({ open: 0 }); go('city', 2.5, { arc: 1.5 }); await wait(1.58);
    sphere.show('card', { image: imageOf(mine), color: DECK[mine].led, title: DECK[mine].title }); city.power(1, 0.9); city.party(1); city.beams(1); city.snow(0.7); await wait(1.1);
    ui.tell(`The Sphere shows a card. ${DECK[mine].title.toLowerCase()}.`); ui.say('Is THIS your card?', { big: true }); const a = await Promise.race([ui.ask(['Yes!', 'No'], { until }), bar(6).then(() => -1)]); ui.done(); ui.say(a === 1 ? 'The cat thinks you blinked.' : 'The cat always knows.'); drones.fire(6);
    const next = Math.max(3, Math.ceil(songTime.now() / BAR + 0.8) + 1); await bar(next);      // the shout lands on a bar, and the cat's answer stays readable before it
    sphere.show('squahhh', { open: 0 }); sfx('squahhh', { gain: 1 }); sphere.set({ open: 1 }); stage.cam.shake = 0.5; ui.hush(); const off = Math.max(next + 2, Math.min(8, next + 2.5)); await bar(off); sphere.show('disco'); go('sky', 3.4); await wait(0.9); ui.say('Tap the sky.', { small: true }); await bar(off + 1.75);
    const see = async (v, text, end) => { ui.hush(); go(city.views?.[v] || 'city', 2.4, { arc: 6 }); await wait(1.7); ui.say(text); await bar(end); };      // the word comes when the place does
    const from = off + 1.75, leg = 17 - from; await see('downtown', 'Downtown.', from + leg * 0.38); await see('huntridge', 'Huntridge.', from + leg * 0.7); await see('highrise', 'The high rises.', 17); ui.hush(); city.home?.(1, 1.6); sphere.show('candy'); go('city', 2.2); await wait(2.4); sfx('kiss'); await bar(19.5); sphere.show('heart'); await bar(20.5);
    // everybody's name in lights, one on every beat, yours last
    const all = everybody(), me = all.indexOf(who.name), order2 = all.map((_, i) => i).filter((i) => i !== me), beatAt = (n) => until(() => songTime.now() >= 20 * BAR + n * (BAR / 4) - 0.03); if (!names.count()) names.set(all); if (me >= 0) order2.push(me); city.beams(0.3);
    for (let n = 0; n < order2.length; n++) { await beatAt(n); const last = n === order2.length - 1 && me >= 0; sphere.show('name', { text: all[order2[n]], color: ['#ff2f5e', '#0fa3a0', '#ff8a1f', '#6a3dff', '#2f7bff', '#d81e8c'][n % 6], i: n, last }); names.pop(order2[n]); if (n === order2.length - 1) go('sky', 2.6); if (last) drones.fire(10); }
    await beatAt(order2.length + 4); ui.say(who.name ? 'Your name in lights.' : 'Everybody in lights.'); city.snow(1); await beatAt(order2.length + 14); ui.hush(); names.off(0.9); city.beams(0); sphere.show('disco'); const up = songTime.now() / BAR + 1; drones.show(['MERRY', 'CHRISTMAS', 'PALLY\u0027S'], { sec: 4.6 });
    await bar(up + 1.75); drones.fire(8); await bar(up + 3.75); drones.fire(7); await bar(up + 5.75); city.beams(0.8); drones.show('cat'); sphere.show('heart'); drones.fire(7); await bar(up + 8.5);
  }

  // the picture for the chat: your card on the Sphere over the town. Taken while the screen is black, so nobody sees it being made
  function snapshot(owner = who.name) {
    const away = [names.root, drones.root], was = away.map((r) => r.visible); away.forEach((r) => { r.visible = false; }); sphere.cut(0.01); sphere.show('card', { image: imageOf(mine), color: DECK[mine].led, title: DECK[mine].title }); city.power(1, 0); for (let i = 0; i < 28; i++) sphere.update(0.1, stage.time); for (let i = 0; i < 12; i++) city.update(0.07, stage.time);
    try { ui.picture(stage.photo(1080, 1350, PICTURE), DECK[mine], owner); } catch (e) { console.warn(e); } away.forEach((r, i) => { r.visible = was[i]; });
  }

  // ---- 5. back at the table
  async function fate() {
    ui.skip(false); ui.hush(); state.show = false; await ui.fade(1, 0.7); snapshot(); await Promise.race([cards.photosReady(), wait(1.2)]); names.off(0.01); drones.off(); city.party(0); city.beams(0.35); city.snow(1); room.snow?.(1, 0); city.power(1, 0); sphere.cut?.(0.01); sphere.show('idle'); drones.root.visible = false; state.outside = false; song('home', { fade: 1.6 }); room.sign(1, 0.01); room.cone(1, 0.01); room.snowglow(1); room.party(0.55); stage.light({ lamp: 0.85, neon: 1, front: 1.3, sky: 0.8, env: 1, back: 1 }, 0.01);
    cat.eyes(0); cat.wear('captain'); cat.glasses(true); cat.mood('proud', 0.01); cat.look(null); figures.bob(0.6); cards.hide(); const c = cards.cards[mine]; c.tint = c.tintTo = 1.55; cards.put(c, V(0, 0.9, -2.02), stand(0), 1.14); cards.hold(c, tray, V(0, 0, 0), stand(0), 1.14); for (const x of ['L', 'R']) cat.paw(x, V(x === 'L' ? -0.64 : 0.64, 0.6, -1.96), { lift: 0, curl: 0.45, sec: 0.1 });
    stage.go('proud', 0); await ui.fade(0, 0.9); ui.say('Told you.'); await wait(2.1); ui.hush(); cat.mood('smug', 0.5); go('seat', 1.6); state.fate = true; cat.paw('L', null); cat.paw('R', null); sfx('whoosh'); stage.light({ front: 1.5 }, 1.2); c.tintTo = 2.1;
    cards.fly(c, { p: () => cards.near(1, 1.6, { fw: 0.6, fh: stage.tall ? 0.46 : 0.56, y: stage.tall ? 0.14 : 0.13, sway: 0.07 }), dur: 1.3, spin: 1, ease: 'inOut' }); await wait(1.35); ui.tell(`${DECK[mine].title.toLowerCase()}. ${DECK[mine].fortune}`); ui.fate(DECK[mine].fortune); await ui.ask(['One last hand'], { until });
    state.fate = false; ui.fate(''); stage.light({ front: 0.8 }, 0.8); c.tintTo = 1; cards.fly(c, { p: V(0, 0.3, -2.3), q: cards.DOWN, dur: 0.7, ease: 'inOut', done: () => cards.hide([c]) });
  }
  const LAY = () => (stage.tall ? [[-1.03, -1.36, 0.05], [1.03, -1.47, -0.04], [-1.04, 0.17, -0.05], [1.02, 0.09, 0.06], [0, stage.aspect > 0.6 ? 1.38 : 1.68, 0.03]] : [[-1.74, -1.0, 0.05], [1.74, -1.05, -0.05], [-1.95, 0.55, -0.06], [1.98, 0.52, 0.06], [0, -0.25, 0.02]]);
  const lines = ['Dressed like this. On purpose.', 'One room. One very big spider.', 'Somebody always finds the good light.', 'Never leave a disco ball alone.', 'And the two who dealt you in.'];
  const spot = (i, up = true) => { const [x, z, r] = LAY()[i]; return { p: V(x, 0.03 + i * 0.016, z), q: up ? Q(0, r, 0) : Q(0, r, Math.PI) }; };
  const close = (i) => () => cards.near(PHOTOS[i].w, PHOTOS[i].h, { fw: 0.94, fh: 0.6, y: stage.tall ? 0.07 : 0.1, sway: 0.025 });
  async function lastHand() {
    ui.hush(); room.plaqueAt?.(0, 7); await cards.photosReady(); go('choose', 1.3); cat.look(V(0, 0, 0)); ui.say('One last hand.'); await wait(0.9); const P = cards.photos;
    P.forEach((c, i) => { cards.put(c, V(0, 0.35, -2.3), cards.DOWN); cards.fly(c, { ...spot(i, false), dur: 0.6, delay: i * 0.24, arc: 0.4, spin: 0, bend: 0.1, start: () => { sfx('deal'); cat.paw(i % 2 ? 'R' : 'L', V((i % 2 ? 1 : -1) * 0.9, 0.2, -1.95), { lift: 0.12 }); } }); }); await wait(2.1); cat.paw('L', null); cat.paw('R', null); ui.hush();
    for (let i = 0; i < 5; i++) { sfx('flip'); cards.fly(P[i], { p: close(i), dur: 0.85, ease: 'inOut' }); await wait(0.55); ui.say(lines[i], { small: true }); await wait(i === 1 ? 3.2 : 2.6); cards.fly(P[i], { ...spot(i), dur: 0.6, ease: 'inOut' }); await wait(0.28); }
    ui.hush(); await wait(0.45); cat.mood('party', 0.4); sfx('crowd'); sfx('ding'); figures.kick(); room.party(1); state.hand = true; ui.say('Full house.', { big: true }); await wait(0.9); await ui.ask(['Read the note'], { until });
  }
  function enlarge(i) { if (state.big >= 0) { const b = state.big; state.big = -1; sfx('tap'); cards.fly(cards.photos[b], { ...spot(b), dur: 0.5, ease: 'inOut' }); ui.dim(false); return; } if (i < 0) return; state.big = i; sfx('flip'); ui.dim(true); cards.fly(cards.photos[i], { p: () => cards.near(PHOTOS[i].w, PHOTOS[i].h, { fw: 0.97, fh: 0.86, y: 0, sway: 0.015 }), dur: 0.6, ease: 'inOut' }); }
  const photoAt = (x, z) => { let hit = -1; LAY().forEach(([px, pz, r], i) => { const dx = x - px, dz = z - pz, a = dx * Math.cos(r) - dz * Math.sin(r), b = dx * Math.sin(r) + dz * Math.cos(r); if (Math.abs(a) < PHOTOS[i].w / 2 && Math.abs(b) < PHOTOS[i].h / 2) hit = i; }); return hit; };

  // ---- the evening
  const chapter = async (fn) => { cutting = false; try { await fn(); } catch (e) { if (!(e instanceof Cut)) throw e; } finally { cutting = false; ui.done(); } };
  async function run(from = 0) { const all = [arrive, trick, wrong, blackout, party, fate, lastHand]; for (let i = from; i < all.length; i++) await chapter(all[i]); ui.note(DECK[mine]); }
  // another hand: the lights are already on, the ornament is back
  async function replay() { await ui.fade(1, 0.5); dark(); lit(); song('lounge', { fade: 0.4 }); await ui.fade(0, 0.6); return run(1); }
  // the phone was turned while the photos lie on the table: they move to their places for the new shape, so every one can be tapped
  const relay = () => { if (state.hand) cards.photos.forEach((c, i) => { if (i !== state.big) cards.fly(c, { ...spot(i), dur: 0.5, ease: 'inOut' }); }); };
  return { ring, snapshot, door, lit, run, replay, tick, state, enlarge, relay, photoAt, skip() { cutting = true; }, get mine() { return mine; }, set mine(v) { mine = v; }, get playing() { return playing; }, };
}
