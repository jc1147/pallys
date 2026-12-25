// Meet the deck: before anybody plays, the twenty one cards go round the cat like a merry-go-round.
// Swipe it, flick it like the wheel in a casino, tap the card in front and it does something. The ring only knows where it stands (pos: the card in front, with everything in between).
import { DECK } from './deck.js';
const N = DECK.length, HALF = N / 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t);
const wrap = (u) => ((((u + HALF) % N) + N) % N) - HALF, first = (v) => ((Math.round(v) % N) + N) % N;

export function makeRing({ stage, room, cat, figures, city, sphere, cards, sound, ui, who, calm }) {
  const { V, Q } = cards, sfx = (n, o) => { if (!mum) sound.sfx(n, o); }, canvas = stage.renderer.domElement;
  let on = false, pos = 0, speed = 0, glide = null, hand = null, still = 0, touched = false, front = -1, told = -1, ticked = 0, trick = null, soonest = [], big = 0, mum = false, shade = 0, aside = 0, view = 0;
  const P = DECK.map(() => ({ p: V(0, 0, 0), q: Q(), s: 1 })), clock = () => stage.time;

  // ---- where card i stands. The front one comes toward you, the far ones go behind the cat, and all of them ride up and down
  const angle = (a) => Math.PI * (0.55 * (a / HALF) + 0.45 * (1 - Math.pow(Math.max(0, 1 - a / HALF), 2.7)));
  function place(i) {
    const o = P[i], u = wrap(i - pos), a = Math.abs(u), th = Math.sign(u) * angle(a), near = soft(clamp(1 - a)), tall = stage.tall, X = tall ? 2.55 : 3.7, back = (1 - Math.cos(th)) / 2;
    let x = X * Math.sin(th), y = 1.42 + 1.3 * back + (1 - near) * 0.13 * Math.sin(clock() * 1.25 + i * 1.9), z = -1.75 + 2.62 * Math.cos(th) + near * 0.3, s = 0.66 + 0.22 * soft(clamp(2 - a)) + 0.3 * near, yaw = th, tip = mix(0.02, 0.17, near), roll = near * 0.012 * Math.sin(clock() * 1.1);
    if (trick && trick.i === i) { const t = clamp(trick.t / trick.d), e = soft(t), arch = Math.sin(Math.PI * t); switch (trick.kind) {
      case 'spin': yaw += e * Math.PI * 2; y += arch * 0.16; break;
      case 'twice': yaw += e * Math.PI * 4; y += arch * 0.2; break;
      case 'record': roll += e * Math.PI * 4; s *= 1 - arch * 0.12; break;
      case 'gone': { const k = t < 0.16 ? 1 - t / 0.16 : t < 0.78 ? 0 : soft((t - 0.78) / 0.22); s *= Math.max(0.0001, k); y -= (1 - k) * 0.5; yaw += (1 - k) * 2.2; break; }
      case 'up': { const up = 0.8 / trick.d, k = t < up ? soft(t / up) : t < 1 - up ? 1 : 1 - soft((t - 1 + up) / up); y += k * 4.6; break; }
      case 'shake': x += Math.sin(t * 46) * 0.07 * (1 - t); roll += Math.sin(t * 46 + 1) * 0.05 * (1 - t); break;
      case 'wings': y += Math.sin(t * Math.PI * 6) * 0.13 * (1 - t) + arch * 0.3; roll += Math.sin(t * Math.PI * 6 + 1) * 0.1 * (1 - t); break;
      case 'grow': s *= 1 + 0.16 * arch; break;
      case 'you': z += arch * 0.5; y += arch * 0.16; tip += arch * 0.08; break;
    } }
    if (view) y += 1.25 * view * soft(clamp((a - 4) / 3));      // the far cards make room for the window
    o.p.set(x, y, z); o.q.copy(Q(Math.PI / 2 - tip, yaw, roll)); o.s = s; return o;
  }

  // ---- a tap on the card in front. back: what has to be put right again, and when
  const later = (sec, fn) => soonest.push({ at: clock() + sec, fn }), calmCat = () => { cat.mood('smug', 0.5); }, santa = () => { cat.wear('santa'); cat.glasses(false); }, quiet = () => { sphere.show('idle'); city.party(0); city.beams(0); room.party(0); stage.light({ lamp: 1, front: 1.25 }, 0.6); };
  // the card goes up, the cat slides aside, and out of the window the Sphere shows something
  const outside = (name, mood, opts) => { aside = 1; cat.mood(mood, 0.4); sphere.show(name, opts); later(3, () => { aside = 0; calmCat(); }); later(3.7, quiet); };
  const PLAY = {
    sphere: ['up', 3.8, () => { sfx('ding'); outside('name', 'awe', { text: `HI ${who.name || 'NEIGHBOR'}`.toUpperCase(), color: '#ff8a1f', last: false }); }],
    cat: ['spin', 0.9, () => { sfx('meow'); cat.mood('proud', 0.25); later(2.2, calmCat); }],
    squahhh: ['you', 1.3, () => { sfx('squahhh', { gain: 0.85 }); figures.kick(); stage.cam.shake = 0.12; cat.mood('awe', 0.15); later(1.9, () => cat.mood('flat', 0.3)); later(3.6, calmCat); }],
    candy: ['up', 3.8, () => { sfx('kiss'); figures.kick(0.5); outside('heart', 'proud'); }],
    tee: ['spin', 0.9, () => { sfx('pop'); cat.mood('asleep', 0.7); later(2.6, () => { sfx('mrrp'); cat.mood('awe', 0.2); }); later(3.5, calmCat); }],
    artcar: ['you', 1.1, () => { sfx('boom', { gain: 0.8 }); room.party(1); city.party(1); figures.kick(0.8); cat.mood('party', 0.3); later(2.8, () => { quiet(); calmCat(); }); }],
    dust: ['wings', 1.3, () => { sfx('whoosh'); cat.blink(4); }],
    naughty: ['spin', 0.9, () => { sfx('scratch', { gain: 0.7 }); cat.mood('sly', 0.3); cat.shake(2); later(2.2, calmCat); }],
    costume: ['twice', 1.2, () => { sfx('whoosh'); later(0.35, () => { cat.wear('captain'); cat.glasses(true); cat.mood('proud', 0.25); }); later(3.2, () => { sfx('flip'); santa(); calmCat(); }); }],
    heat: ['grow', 1.2, () => { sfx('lamp'); stage.light({ lamp: 2.1, front: 2.1 }, 0.15); cat.mood('flat', 0.2); later(1.7, () => { quiet(); calmCat(); }); }],
    huntridge: ['spin', 0.9, () => { sfx('neon'); room.sign(0, 0.04); later(0.14, () => room.sign(1, 1.2)); city.party(1); later(2.6, quiet); }],
    cone: ['shake', 0.8, () => { sfx('slide'); cat.mood('sly', 0.3); later(1.8, calmCat); }],
    funcity: ['twice', 1.2, () => { sfx('ding'); city.party(1); city.beams(1); later(3, quiet); }],
    disco: ['up', 3.8, () => { sfx('whoosh'); room.party(1); stage.light({ lamp: 0.55 }, 0.4); outside('disco', 'party'); }],
    tacos: ['wings', 1.4, () => { sfx('pop'); cat.mood('awe', 0.2); later(1.9, calmCat); }],
    five: ['shake', 0.8, () => { sfx('pop', { rate: 0.7 }); sfx('pop', { rate: 0.7, delay: 0.17 }); cat.mood('flat', 0.2); later(2, calmCat); }],
    chat: ['shake', 1.0, () => { [0, 0.15, 0.27, 0.36, 0.43, 0.49, 0.54].forEach((d, n) => sfx('pop', { delay: d, rate: 0.9 + n * 0.09, gain: 0.8 })); cat.blink(3); }],
    ghost: ['gone', 2.4, () => { sfx('whoosh'); cat.mood('awe', 0.2); later(2.1, () => sfx('mrrp')); later(2.8, calmCat); }],
    highrise: ['up', 2.2, () => { sfx('whoosh'); later(0.8, () => sfx('ding')); later(1.6, () => sfx('whoosh', { rate: 0.85 })); }],
    song: ['record', 1.2, () => { sfx('scratch', { gain: 0.8 }); figures.kick(0.4); }],
    captain: ['you', 1.2, () => { sfx('mrrp'); cat.wear('captain'); cat.mood('proud', 0.25); later(2.8, () => { santa(); calmCat(); }); }],
  };
  const settle = () => { aside = 0; const l = soonest; soonest = []; mum = true; l.sort((a, b) => a.at - b.at).forEach((x) => x.fn()); mum = false; trick = null; santa(); };
  function play() { if (!on || trick || Math.abs(speed) > 2) return; touched = true; still = 0; const i = first(pos), p = PLAY[DECK[i].key]; if (soonest.length) settle(); trick = { i, t: 0, kind: calm && p[0] !== 'gone' ? 'grow' : p[0], d: p[1] }; p[2](); }

  // ---- turning. A throw always ends exactly on a card: the way there is known from the start. It leaves the finger with the finger's own speed and slows down like a real wheel
  function to(goal, sec = 0.6, soon = true) { const d = goal - pos; if (Math.abs(d) < 0.001) { pos = goal; glide = null; return; } glide = { from: pos, to: goal, t: 0, T: calm ? Math.min(sec, 0.3) : sec, soon }; if (Math.abs(d) >= 6) big = 1; }
  const step = (n) => { touched = true; still = 0; to(Math.round(glide ? glide.to : pos) + n); };
  // so many points on the screen are one card: the ring stays under the finger
  const reach = () => { const X = stage.tall ? 2.55 : 3.7, at = (u) => { const th = angle(u); return project(V(X * Math.sin(th), 1.42, -1.75 + 2.62 * Math.cos(th) + (u ? 0 : 0.3)))[0]; }; return Math.max(90, at(1) - at(0)); };
  const project = (v) => { const p = v.clone().project(stage.camera); return [(p.x * 0.5 + 0.5) * innerWidth, (0.5 - p.y * 0.5) * innerHeight]; };
  const box = (i) => { const o = P[i], w = 0.5 * o.s, h = 0.8 * o.s, c = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, z]) => project(V(x, 0, z).applyQuaternion(o.q).add(o.p))), X = c.map((q) => q[0]), Y = c.map((q) => q[1]); return { l: Math.min(...X), r: Math.max(...X), t: Math.min(...Y), b: Math.max(...Y) }; };
  function tap(x, y) {
    const me = first(pos), b = box(me); if (x > b.l && x < b.r && y > b.t && y < b.b) return play();
    let hit = 0, best = 1e9; for (let n = -4; n <= 4; n++) if (n) { const q = box(first(me + n)); if (y > q.t && y < q.b && x > q.l && x < q.r && Math.abs(n) < best) { best = Math.abs(n); hit = n; } }
    if (hit) return step(hit); if (y < b.t) { sfx('mrrp'); cat.blink(1); cat.twitch(); return; } step(x < b.l ? -1 : 1);
  }
  const grab = (e) => { if (hand || (e.pointerType === 'mouse' && e.button)) return; const fast = Math.abs(speed) > 1.5 ? Math.sign(speed) : 0; if (fast) glide = null; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, pos, far: 0, fast, reach: reach(), at: performance.now(), way: [[performance.now(), e.clientX]] }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ } };
  const edge = (e) => { const x = e.touches[0].clientX; if (e.touches.length === 1 && (x < 26 || x > innerWidth - 26)) e.preventDefault(); };      // a swipe that starts at the very edge turns the ring, not the page back
  const drag = (e) => { if (!hand || e.pointerId !== hand.id) return; const dx = e.clientX - hand.x, now = performance.now(); hand.far = Math.max(hand.far, Math.abs(dx), Math.abs(e.clientY - hand.y)); hand.way.push([now, e.clientX]); while (hand.way.length > 2 && now - hand.way[0][0] > 110) hand.way.shift(); if (hand.far > 7) { if (glide) { glide = null; hand.pos = pos + dx / hand.reach; } touched = true; still = 0; pos = hand.pos - dx / hand.reach; } };
  const drop = (e) => { if (!hand || e.pointerId !== hand.id) return; const h = hand; hand = null; if (h.far <= 7) { if (h.fast) to(Math.round(pos + h.fast * 0.35), 0.35); else if (e.type === 'pointerup') tap(e.clientX, e.clientY); return; }      // a finger on a turning wheel stops it
    const [t0, x0] = h.way[0], now = performance.now(), v = now - h.way[h.way.length - 1][0] > 90 ? 0 : -(e.clientX - x0) / Math.max(12, now - t0) * 1000 / h.reach; let goal = Math.round(pos + clamp(v * (0.26 + Math.min(0.8, Math.abs(v) * 0.045)), -34, 34)); if (Math.abs(v) > 0.9 && goal === Math.round(h.pos)) goal += Math.sign(v); const d = goal - pos; to(goal, Math.abs(v) > 0.9 && d * v > 0 ? clamp((3 * d) / v, 0.35, 3.6) : 0.4); };
  // one notch of a mouse wheel is one card, two fingers on a trackpad push the ring itself
  let rolled = 0, notch = 0; const roll = (e) => { if (e.ctrlKey) return; e.preventDefault(); touched = true; still = 0; const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 40 : 1), now = performance.now(); if (Math.abs(d) >= 80) { if (now - notch > 50) { notch = now; step(Math.sign(d)); } return; } glide = null; pos += d / 240; rolled = clock(); };
  const key = (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };

  // ---- every frame
  function update(dt) {
    if (on || view) { view += clamp(aside - view, -dt * 1.5, dt * 1.5); cat.root.position.x = -(stage.tall ? 1.98 : 2.5) * soft(view); }
    if (!on) return; const was = pos; if (glide) { glide.t += dt; const t = clamp(glide.t / glide.T), e = glide.soon ? Math.pow(1 - t, 3) : 1 - soft(t); pos = glide.to + (glide.from - glide.to) * e; if (t >= 1) { pos = glide.to; glide = null; if (big) { big = 0; sfx('ding', { gain: 0.5 }); cat.blink(1); } } } else if (rolled && clock() - rolled > 0.14) { rolled = 0; to(Math.round(pos), 0.35); }
    speed = mix(speed, (pos - was) / Math.max(dt, 0.001), 1 - Math.exp(-dt * 24)); if (trick && (trick.t += dt) >= trick.d) trick = null;
    for (const x of soonest.filter((x) => clock() >= x.at)) { soonest.splice(soonest.indexOf(x), 1); x.fn(); }
    const now = first(pos); if (now !== front) { front = now; if (clock() - ticked > 0.045) { ticked = clock(); sfx('deal', { gain: 0.34, rate: 1.12 + Math.min(0.5, Math.abs(speed) * 0.02), pan: clamp(speed * 0.04, -0.3, 0.3) }); } }
    for (let i = 0; i < N; i++) { const a = Math.abs(wrap(i - pos)); cards.cards[i].tintTo = mix(0.55, 1.75, soft(clamp(1.25 - a))) * (a > 6 ? 0.8 : 1); }
    if (on && cards.shadow() !== (shade > 0)) cards.shadow(shade > 0); shade -= dt;
    const slow = Math.abs(speed) < 1.6 && !(glide && Math.abs(glide.to - pos) > 0.5); if (slow && told !== now && told !== -2) { told = now; ui.tell(`${DECK[now].title.toLowerCase()}.`); ui.say(DECK[now].line, { small: true }); } else if (!slow && Math.abs(speed) > 5 && told >= 0) { told = -1; ui.hush(); }
    cat.look(view > 0.02 ? V(1.4, 2.1, 5) : Math.abs(speed) > 0.3 ? V(clamp(speed * 0.5, -2.4, 2.4), 1.7, 1.2) : V(0, 1.75, 1.4)); if (Math.abs(speed) > 0.05 || hand || trick) still = 0; else still += dt;
    if (!touched && !calm && !glide && still > 3.1) { still = 0; to(Math.round(pos) + 1, 1.15, false); }      // nobody touches it: it goes on by itself, card by card
  }

  const api = {
    get on() { return on; }, get pos() { return pos; }, get card() { return first(pos); }, box, step, play, update,
    // the pack leaves the cat's paws and becomes a ring
    open(order) { on = true; shade = 0.45; touched = false; trick = null; glide = null; hand = null; speed = 0; still = 0; front = -1; told = -2; soonest = []; const go = calm ? 0 : 17; pos = 1 - go; to(1, 2.3); big = 0; order.forEach((id, n) => cards.fly(cards.cards[id], { p: () => place(id), dur: calm ? 0.3 : 0.8, delay: calm ? 0 : n * 0.034, arc: 0.5, ease: 'inOut' }));
      canvas.addEventListener('pointerdown', grab); canvas.addEventListener('pointermove', drag); canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('wheel', roll, { passive: false }); canvas.addEventListener('touchstart', edge, { passive: false }); addEventListener('keydown', key); ui.turn({ prev: () => step(-1), next: () => step(1), play }); },
    speak() { if (told === -2) told = -1; },      // from now on the words belong to the card in front
    // and back into the pack, face down, in the order of the trick
    close(order) { settle(); on = false; canvas.removeEventListener('pointerdown', grab); canvas.removeEventListener('pointermove', drag); canvas.removeEventListener('pointerup', drop); canvas.removeEventListener('pointercancel', drop); canvas.removeEventListener('wheel', roll); canvas.removeEventListener('touchstart', edge); removeEventListener('keydown', key); ui.turn(null); hand = null; cat.look(null);
      order.forEach((id, n) => { const c = cards.cards[id], a = Math.abs(wrap(id - pos)); c.tintTo = 0.6; cards.fly(c, { p: V(0, 0.32 + (21 - n) * 0.0125, -2.2), q: cards.DOWN, dur: 0.5, delay: (HALF - a) * 0.026, arc: 0.35, ease: 'inOut', done: a < 1 ? () => cards.shadow(true) : undefined }); }); return 0.5 + HALF * 0.026; },
  };
  return api;
}
