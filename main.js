// The house: loads every part, hangs them on the stage, runs the clock, and draws the words and buttons over the picture.
import { DECK, ATLAS } from './deck.js';
// the card also opens when the sound cannot be loaded: then everything it is asked to do is nothing
const quiet = () => ({ muted: false, fetchAll() {}, wake() {}, sfx() {}, music() {}, loop() {}, scratch() {}, mute(v) { this.muted = v; }, beat: () => ({ name: '', time: 0, level: 0, phase: 0, bands: Array(8).fill(0) }) });
const later = (ms, v) => new Promise((r) => setTimeout(r, ms, v)), { makeSound } = await Promise.race([import('./sound.js').catch(() => ({ makeSound: quiet })), later(8000, { makeSound: quiet })]);
import { GUESTS, HOSTS } from './guests.js';
// iPhones before iOS 16 cannot draw a rectangle with round corners by themselves
for (const P of [CanvasRenderingContext2D.prototype, Path2D.prototype]) if (!P.roundRect) P.roundRect = function (x, y, w, h, r = 0) { r = Math.min(Math.abs(Array.isArray(r) ? r[0] : r), Math.abs(w) / 2, Math.abs(h) / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
const $ = (s) => document.getElementById(s), q = new URLSearchParams(location.search), STEP = q.has('step'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the lettering comes from outside. The door shows itself with it, or without it after a moment: a slow font never keeps anybody waiting
const type = $('type'), typed = new Promise((ok) => { type.onload = () => Promise.all(['40px "Sansita One"', '80px "League Gothic"', '600 20px Barlow'].map((f) => document.fonts.load(f))).then(ok, ok); type.onerror = ok; type.rel = 'stylesheet'; });
Promise.race([typed, later(1600)]).then(() => document.documentElement.classList.add('typed'));

// who is sitting down: tapped on the guest list, or already in the link (…#Harrison)
const who = { name: '' };
const inLink = (() => { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* not a name */ } h = h.replace(/[^\p{L}\p{N}\- ]/gu, '').replace(/[- ]+/g, ' ').trim().slice(0, 24); if (!h || /^(settings|sidebar|customize|upgrade|downloads|comment|pally)/i.test(h)) return ''; return h.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ And /g, ' and '); })();
const seat = (n) => { who.name = n; $('dear').replaceChildren(...['Merry Christmas,', ' ', `${n || 'Pally\u2019s'}.`].map((t) => { if (t === ' ') return t; const s = document.createElement('span'); s.textContent = t; return s; })); $('everybody').textContent = [...new Set([...GUESTS, ...(n ? n.split(' and ') : []), ...HOSTS])].join(', ').toUpperCase(); };      // a guest from a link is on the list in the note, too
seat('');
if (inLink) { seat(GUESTS.find((g) => g.toLowerCase() === inLink.toLowerCase()) || inLink); $('hello').textContent = `${who.name}, your table is ready.`; $('sit').hidden = false; $('hint').textContent = 'Sound on. It\u2019s that kind of place.'; }
else $('list').replaceChildren(...GUESTS.map((n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { b.className = 'me'; seat(n); $('hello').textContent = 'Right this way.'; come(); }; return b; }), (() => { const b = document.createElement('button'); b.type = 'button'; b.className = 'in'; b.textContent = 'Not on the list? Come in anyway'; b.onclick = () => { b.className = 'in me'; seat(''); $('hello').textContent = 'You are now.'; come(); }; return b; })());

const sound = makeSound({ base: new URL('./snd/', import.meta.url).href });
// the room first, the songs right behind it (a slow phone network would otherwise share itself between both)
Promise.race([Promise.all([import('./cards.js').then((m) => m.inkIn), import('./stage.js').then((m) => m.three)]), new Promise((r) => setTimeout(r, 7000))]).catch(() => {}).then(() => sound.fetchAll()).then(() => Promise.race([sound.all, later(30000)])).then(() => import('./cards.js')).then((m) => m.photosSoon()).catch(() => {});      // the photos are for the last hand, so they come last
let stage, story, parts = {}, cards, fadeNow = 0, fadeTo = 0, fadeRate = 1, pilesOn = null, looking = true, ready = false, began = false, petted = 0;

// ---- words and buttons
const button = (text, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.addEventListener('click', fn, { once: true }); return b; };
const ui = {
  say(text, { big = false, small = false } = {}) { const s = $('say'); if (s.dataset.t === text) return; s.dataset.t = text; s.className = big ? 'big' : small ? 'small' : ''; const i = document.createElement('span'); i.textContent = text; s.replaceChildren(...(text ? [i] : [])); $('low').classList.toggle('clear', !text && !$('acts').childElementCount && $('fate').hidden); },
  tell(text) { $('tell').textContent = text; },      // for a guest who listens to the page instead of looking at it
  hush() { ui.say(''); }, done() { $('acts').replaceChildren(); $('piles').replaceChildren(); pilesOn = null; $('low').classList.toggle('clear', !$('say').dataset.t && $('fate').hidden); },
  async ask(labels, { until }) { let hit = -1; $('acts').replaceChildren(...labels.map((t, i) => button(t, i ? 'alt' : 'go', () => { hit = i; sound.sfx('tap'); }))); $('low').classList.remove('clear'); await until(() => hit >= 0); ui.done(); return hit; },
  async pile(titles, { until, hover }) { let hit = -1; const side = ['Left', 'Middle', 'Right']; $('piles').replaceChildren(...titles.map((t, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${side[k]} pile: ${t.join(', ').toLowerCase()}`); b.onclick = () => { hit = k; }; b.onpointerenter = b.onfocus = () => hover(k); b.onpointerleave = b.onblur = () => hover(-1); return b; })); pilesOn = true; placePiles(); await until(() => hit >= 0); ui.done(); return hit; },
  fate(text) { $('fate').hidden = !text; $('fate').textContent = text; $('low').classList.toggle('clear', !text); },
  turn(to) { $('turn').hidden = !to; if (to) ['prev', 'play', 'next'].forEach((k, i) => { $('turn').children[i].onclick = to[k]; }); },      // the arrows beside the ring, and for a keyboard the card itself
  skip(on) { $('skip').hidden = !on; }, dim(on) { $('low').style.visibility = on ? 'hidden' : ''; },
  async fade(to, sec) { fadeTo = to; fadeRate = 1 / sec; const end = stage.time + sec; while (stage.time < end) await new Promise((r) => soon.push(r)); },
  cardImage(key) { const i = ATLAS.order.indexOf(key), im = cards.sheet, w = im.width / ATLAS.cols, h = im.height / ATLAS.rows, c = document.createElement('canvas'); c.width = 400; c.height = 640; c.getContext('2d').drawImage(im, (i % ATLAS.cols) * w, Math.floor(i / ATLAS.cols) * h, w, h, 0, 0, 400, 640); return c; },
  // the picture for the chat gets its words: whose card it is, what the cat says about 2027
  picture(c, card, name) {
    const g = c.getContext('2d'), w = c.width, h = c.height, shade = (y0, y1, a, b) => { const s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, `rgba(4,5,11,${a})`); s.addColorStop(1, `rgba(4,5,11,${b})`); g.fillStyle = s; g.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); }; shade(0, 190, 0.78, 0); shade(h, h - 470, 0.94, 0);
    const line = (t, y, font, color, gap = 0) => { g.font = font; g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const all = [...t].reduce((s, x) => s + g.measureText(x).width + gap, -gap); if (!gap) { g.textAlign = 'center'; g.fillText(t, w / 2, y); return; } let x = (w - all) / 2; for (const l of t) { g.fillText(l, x, y); x += g.measureText(l).width + gap; } };
    g.shadowColor = 'rgba(4,5,11,.95)'; g.shadowBlur = 18; const owner = name ? `${name}\u2019s card for 2027` : 'My card for 2027'; let size = 74; do { size -= 2; g.font = `${size}px "League Gothic", Impact, sans-serif`; } while ([...owner.toUpperCase()].reduce((s, x) => s + g.measureText(x).width + 4, 0) > w - 110); line(owner.toUpperCase(), 104, g.font, '#f0c878', 4);
    const font = '50px "Sansita One", Georgia, serif', words = card.fortune.split(' '); g.font = font; let best = [card.fortune]; for (let n = 1; n < 6; n++) { const wide = (l) => Math.max(...l.map((t) => g.measureText(t).width)); let lo = 200, hi = w - 130, ok = null; const wrap = (max) => { const out = ['']; for (const x of words) { const t = out[out.length - 1] ? out[out.length - 1] + ' ' + x : x; if (g.measureText(t).width > max && out[out.length - 1]) out.push(x); else out[out.length - 1] = t; } return out; }; if (wrap(hi).length > n) continue; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, l = wrap(m); if (l.length <= n && wide(l) <= hi) { ok = l; hi = m; } else lo = m; } best = ok || wrap(w - 130); break; }
    best.forEach((t, i) => line(t, h - 112 - (best.length - 1 - i) * 60, font, '#f7ead0')); line('Found by the house cat. Merry Christmas from Pally\u2019s.', h - 48, '600 29px Barlow, sans-serif', '#d9b25f'); g.shadowBlur = 0;
    pic = null; c.toBlob((b) => { if (!b) return; pic = b; const i = $('mine'); if (i.src) URL.revokeObjectURL(i.src); i.src = URL.createObjectURL(b); i.alt = `Your card on the Sphere over Las Vegas: ${card.title.toLowerCase()}. ${card.fortune}`; i.hidden = false; }, 'image/png');
  },
  note(card) { ui.hush(); ui.done(); picked = card; $('note').hidden = false; $('note').scrollTop = 0; $('note').focus({ preventScroll: true }); },
};
let picked = DECK[0], pic = null; const soon = [];
// three invisible buttons lie exactly over the piles, so a tap, a mouse and a keyboard all work
function placePiles() { if (!pilesOn) return; const T = stage.THREE, P = (x, z) => { const v = new T.Vector3(x, 0.05, z).project(stage.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; }; [...$('piles').children].forEach((b, k) => { const x = (k - 1) * cards.gap(), [a, z] = cards.span(), [l, t] = P(x - 0.66, a - 0.1), [r] = P(x + 0.66, z), [, e] = P(x, z + 0.1), [l2] = P(x - 0.66, z), [r2] = P(x + 0.66, a - 0.1); const L = Math.max(0, Math.min(l, l2)), R = Math.min(innerWidth, Math.max(r, r2)); b.style.cssText = `left:${L}px;top:${Math.max(0, t)}px;width:${R - L}px;height:${e - Math.max(0, t)}px`; }); }

// ---- the clock
const songTime = { t0: 0, name: '', start(n) { songTime.t0 = stage.time; songTime.name = n || ''; }, now() { const b = STEP ? null : sound.beat(); return b && b.name === songTime.name && b.time > 0 ? b.time : stage.time - songTime.t0; } };
const beatNow = () => { if (!STEP) return sound.beat(); const bpm = songTime.name === 'drop' ? 124 : songTime.name === 'home' ? 72 : 120, t = (stage.time - songTime.t0) * bpm / 60, on = songTime.name ? 1 : 0, ph = t % 1; return { level: on * Math.exp(-ph * 3.2) * 0.9, phase: ph, bands: Array.from({ length: 8 }, (_, i) => on * (0.35 + 0.45 * Math.abs(Math.sin(t * (0.5 + i * 0.21) + i * 1.7)) * Math.exp(-ph))) }; };
function step(dt) {
  soon.splice(0).forEach((f) => f()); story.tick(); const b = beatNow(), { room, cat, figures, city, sphere, drones } = parts, st = story.state, cam = stage.camera.position;
  cat.beat(b.level, b.phase); figures.beat(b.level, b.phase); city.beat(b.level, b.phase, b.bands); sphere.beat(b.level, b.phase); drones.beat(b.level, b.phase); parts.names.beat(b.level);
  stage.light({ backColor: sphere.color }); city.glow(sphere.color, sphere.level); if (st.show && cam.z < -5) st.outside = true; const inside = !st.outside; if (room.root.visible !== inside) { for (const p of [room, cat, figures, cards]) p.root.visible = inside; stage.renderer.shadowMap.autoUpdate = inside; }
  if (looking && !began) { cat.look(new stage.THREE.Vector3(stage.cam.mx * 5, 2.4 - stage.cam.my * 3, 6)); }
  stage.step(dt); if (fadeNow !== fadeTo) { fadeNow += Math.sign(fadeTo - fadeNow) * Math.min(Math.abs(fadeTo - fadeNow), dt * fadeRate); $('fade').style.opacity = fadeNow; } placePiles();
}
// A slow phone gets a slightly softer picture. A phone in low power mode only shows 30 pictures a second whatever we do, so there the sharp one comes back.
let last = 0, n = 0, sum = 0, before = 0, sharp = 0, capped = false, slow = 0, good = 0, raised = 0;
function tune(ms) {
  if (ms <= 25) { before = slow = 0; if (ms < 19 && sharp && stage.dpr < sharp - 0.01 && raised < 2 && ++good >= 6) { good = 0; raised++; stage.ratio(Math.min(sharp, stage.dpr + 0.3)); } return; }
  good = 0; if (!began || (capped && ms < 37) || stage.dpr < 1.01 || ++slow < 2) return; sharp ||= stage.dpr; slow = 1;
  if (before && ms > before * 0.93 && ms < 37) { capped = true; stage.ratio(Math.min(sharp, stage.dpr + 0.3)); } else { before = ms; stage.ratio(Math.max(1, stage.dpr - 0.3)); }
}
function loop(t) { requestAnimationFrame(loop); const letter = stage.phone && !$('note').hidden; if (t - last < (letter ? 30 : stage.phone ? 10 : 0)) return; const raw = (t - last) / 1000; last = t; if (raw > 0.4) return; if (letter) n = sum = 0; n++; sum += raw; if (n >= 48) { tune((sum / n) * 1000); n = sum = 0; } step(Math.min(raw, 0.05)); stage.draw(); }      // a change of sharpness empties the picture, so it comes before the drawing. A fast phone screen gets 60 pictures a second instead of 120, and half of that behind the letter: that saves its battery

// ---- open the house
async function open() {
  const load = (f) => import(`./${f}.js`), [{ makeStage }, { makeStory }] = await Promise.all([load('stage'), load('story')]);
  stage = await makeStage($('stage'), { dpr: +q.get('dpr') || 0, still: STEP }); stage.size(innerWidth, innerHeight);
  await Promise.race([typed, later(4000)]);
  const names = ['room', 'cat', 'figures', 'city', 'sphere', 'drones', 'names', 'cards'], mods = await Promise.all(names.map(load));
  const mark = (n) => performance.mark('card ' + n), mixing = []; mark('loaded'); stage.renderer.debug.checkShaderErrors = STEP;      // mixing: the materials of every part are prepared side by side, while the next part is being built
  for (const [i, k] of names.entries()) { const p = await mods[i]['make' + k[0].toUpperCase() + k.slice(1)](stage); parts[k] = p; stage.scene.add(p.root); stage.add((dt, t) => p.update(dt, t)); mark(k); mixing.push(stage.renderer.compileAsync(p.root, stage.camera, stage.scene).catch(() => {})); await new Promise((r) => setTimeout(r)); }
  cards = parts.cards; stage.refresh(); story = makeStory({ stage, ...parts, sound, ui, who, calm, songTime });
  addEventListener('resize', () => { const was = stage.tall; stage.size(innerWidth, innerHeight); if (stage.tall !== was) story.relay(); });
  addEventListener('pointermove', (e) => { if (story.state.deck && e.pointerType !== 'mouse') return; stage.cam.mx = (e.clientX / innerWidth) * 2 - 1; stage.cam.my = (e.clientY / innerHeight) * 2 - 1; });
  $('stage').addEventListener('click', (e) => { const s = story.state; if (s.show) { parts.drones.fire(1, { x: e.clientX / innerWidth, y: e.clientY / innerHeight }); sound.sfx('pop'); return; } if (s.deck) return; if (!s.hand) { if (began && !s.outside && performance.now() - petted > 900) { petted = performance.now(); sound.sfx(Math.random() < 0.6 ? 'mrrp' : 'meow'); parts.cat.blink(1); parts.cat.twitch?.(); } return; } const T = stage.THREE, r = new T.Raycaster(); r.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), stage.camera); const k = -r.ray.origin.y / r.ray.direction.y, hit = r.ray.at(k, new T.Vector3()); story.enlarge(story.photoAt(hit.x, hit.z)); });
  await Promise.race([Promise.all(mixing), new Promise((r) => setTimeout(r, 20000))]); mark('mixed');
  // show everything once while it is still dark, so nothing stutters later
  story.door(); parts.city.power(1, 0); for (const s of ['seat', 'deck', 'choose', 'city', 'sky', 'door']) { stage.go(s, 0); step(0.016); stage.draw(); mark('drawn ' + s); await new Promise((r) => setTimeout(r)); }
  story.door(); step(0.016); stage.draw(); ready = true; mark('open'); $('stage').classList.add('on'); $('eyes').classList.add('off');
  window.CARD = { stage, story, parts, sound, step(sec, fps = 60) { const c = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < c; i++) step(1 / fps); stage.draw(); } }; if (!STEP) requestAnimationFrame((t) => { last = t; loop(t); });
}
if (self === top) addEventListener('hashchange', () => location.reload());      // on a page of its own: another name behind the # deals again
const opening = Promise.race([open().catch((e) => { console.error(e); return 'plain'; }), later(90000, 'plain')]);      // whatever goes wrong or never arrives: the note still comes

// ---- the taps
const EXCUSES = ['The cat is straightening its tie.', 'The cat is counting the chips.', 'The cat lost count.', 'The cat says that was you.', 'The cat is shuffling. Slowly.'];
function waiting(i) { if (ready || $('cover').classList.contains('off')) return; $('hint').textContent = EXCUSES[Math.min(i, EXCUSES.length - 1)]; setTimeout(waiting, 3600, i + 1); }
// the party runs a minute without a tap, and many phones go dark after thirty seconds: ask for the light to stay on. Where that is not allowed nothing happens
const awake = () => { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch { /* not on this phone */ } };
document.addEventListener('visibilitychange', () => { if (began && !document.hidden) awake(); });
async function come() { if (began) return; began = true; sound.wake(); awake(); $('cover').classList.add('picked'); $('sit').disabled = true; waiting(0); const how = await opening; $('hint').textContent = ''; $('cover').classList.add('off'); setTimeout(() => { $('cover').hidden = true; }, 900); $('mute').hidden = false; if (how === 'plain') return plain(); looking = false; const from = +q.get('from') || 0; if (from) story.lit(); story.run(from); }
$('sit').addEventListener('click', come);
$('skip').addEventListener('click', () => { $('skip').hidden = true; story.skip(); });
$('mute').addEventListener('click', () => { const off = !sound.muted; sound.mute(off); $('mute').setAttribute('aria-pressed', off); $('mute').querySelector('.w').toggleAttribute('hidden', off); $('mute').querySelector('.x').toggleAttribute('hidden', !off); });
// what goes into the chat is the picture. A phone that cannot copy pictures gets its own share sheet, and the last way out is the text
async function copyPicture() {
  if (!pic) return false; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pic })]); return 'Copied. Now paste it.'; } catch { /* not here */ }
  try { const f = new File([pic], 'my-card.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return 'Sent.'; } } catch (e) { if (e.name === 'AbortError') return 'Copy my card for the chat'; } return false;
}
$('copy').addEventListener('click', async () => { const done = await copyPicture(); if (done) { $('copy').textContent = done; setTimeout(() => { $('copy').textContent = 'Copy my card for the chat'; }, 2600); return; } const t = story ? `I picked ${picked.title} and the cat found it. On the Sphere.\nThe cat says: ${picked.fortune}` : `My card for 2027 is ${picked.title}.\n${picked.fortune}`; let ok = true; try { await navigator.clipboard.writeText(t); } catch { ok = false; } $('copy').textContent = ok ? 'Copied. Now paste it.' : 'Hold the text to copy'; if (!ok) { const p = document.createElement('p'); p.textContent = t; $('copy').parentElement.before(p); } setTimeout(() => { $('copy').textContent = 'Copy my card for the chat'; }, 2600); });
$('photos').addEventListener('click', () => { if (!stage || !story) { $('allfive').hidden = false; return; } $('note').hidden = true; ui.say('Tap a photo.', { small: true }); const back = button('Back to the note', 'go', () => { if (story.state.big >= 0) story.enlarge(-1); ui.note(picked); $('note').scrollTop = $('note').scrollHeight; }); $('acts').replaceChildren(back); $('low').classList.remove('clear'); });
$('again').addEventListener('click', () => { if (!story) return location.reload(); $('note').hidden = true; story.replay(); });
// no 3D on this device: the note, the photos and a card with its fortune still arrive
function plain() { picked = DECK[Math.floor(Math.random() * DECK.length)]; const h = $('allfive'); h.hidden = false; h.replaceChildren(...[1, 2, 3, 4].map((i) => { const m = new Image(); m.src = `art/p${i}.webp`; m.className = 'photo'; m.alt = ['Friends in costume at a night festival', 'A Halloween party, everybody in costume under a big green spider', 'Friends close together in pink party light', 'Seven friends with two disco balls in a photo booth'][i - 1]; return m; })); $('photos').hidden = $('again').hidden = true; const p = document.createElement('p'); p.textContent = `Your card for 2027 is ${picked.title}. ${picked.fortune}`; h.before(p); ui.note(picked); sound.music('home', { fade: 1 }); }
