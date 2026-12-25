// The deck in 3D: twenty four cards in one draw call, the five photo cards, and every move they make.
// A card lies flat with its face up (+y) and its top away from you (-z). Moves are springy tweens that run in update().
import { DECK, WRONG, ATLAS } from './deck.js';
const clamp = (v) => Math.min(1, Math.max(0, v)), out3 = (t) => 1 - Math.pow(1 - t, 3), inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), back = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const EASE = { out3, inOut, back, line: (t) => t };
export const PHOTOS = [{ w: 2.04, h: 1.4 }, { w: 2.04, h: 1.4 }, { w: 2.04, h: 1.4 }, { w: 2.04, h: 1.4 }, { w: 1.4, h: 2.04 }];
export const WRONG_ID = DECK.length;

// the pictures of the deck are on their way before the room is built
const get = async (f, n = 3) => { for (;;) try { const r = await Promise.race([fetch(new URL('./art/' + f, import.meta.url)).then((x) => { if (!x.ok) throw new Error(f + ' ' + x.status); return x.blob(); }), new Promise((_, no) => setTimeout(no, 40000, new Error(f + ' takes too long')))]); return r; } catch (e) { if (!--n) throw e; await new Promise((ok) => setTimeout(ok, 800)); } };
const early = { 'cards.webp': get('cards.webp'), 'foil.webp': get('foil.webp') }; for (const f in early) early[f].catch(() => {});
export const photosSoon = () => { for (let i = 1; i <= PHOTOS.length; i++) (early[`p${i}.webp`] ??= get(`p${i}.webp`)).catch(() => {}); };      // and the photos long before the last hand
export const inkIn = Promise.allSettled(Object.values(early));      // the music waits for this, so the room opens first on a slow phone

export async function makeCards(stage) {
  const T = stage.THREE, root = new T.Group(), V = (x, y, z) => new T.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0, o = 'YXZ') => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, o));
  const load = async (f, srgb) => { const im = new Image(), u = URL.createObjectURL(await (early[f] || get(f))); im.src = u; await im.decode(); URL.revokeObjectURL(u); const t = new T.Texture(im); t.needsUpdate = true; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy()); return t; };
  // a photo that never arrives is a dark card with a gold line, and the evening goes on
  const empty = ({ w, h }) => { const c = document.createElement('canvas'); c.width = w * 200; c.height = h * 200; const g = c.getContext('2d'); g.fillStyle = '#2a1016'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#d9b25f'; g.lineWidth = 4; g.strokeRect(18, 18, c.width - 36, c.height - 36); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const [ink, foil] = await Promise.all([load('cards.webp', true), load('foil.webp')]);

  // one card: rows across the length so it can bend, round corners in the shape itself, a thin edge. face: 0 front, 1 back, 2 edge
  function shape(w, h, r, thick, rows) {
    const P = [], N = [], U = [], F = [], I = [], zs = []; for (let i = 0; i <= 7; i++) zs.push(-h / 2 + r * (1 - Math.cos((i / 7) * Math.PI / 2))); for (let i = 1; i < rows; i++) zs.push(-h / 2 + r + ((h - 2 * r) * i) / rows); for (let i = 7; i >= 0; i--) zs.push(h / 2 - r * (1 - Math.cos((i / 7) * Math.PI / 2)));
    const half = (z) => { const d = Math.max(0, Math.abs(z) - (h / 2 - r)); return w / 2 - r + Math.sqrt(Math.max(0, r * r - d * d)); }, side = [];
    for (const f of [0, 1]) { const s = P.length / 3, y = f ? -thick / 2 : thick / 2; zs.forEach((z) => { for (const x of [-half(z), half(z)]) { P.push(x, y, z); N.push(0, f ? -1 : 1, 0); U.push(f ? 0.5 - x / w : 0.5 + x / w, 0.5 - z / h); F.push(f); } }); for (let i = 0; i < zs.length - 1; i++) { const a = s + i * 2; f ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    zs.forEach((z) => side.push([half(z), z])); [...zs].reverse().forEach((z) => side.push([-half(z), z])); const e = P.length / 3;
    side.forEach(([x, z], i) => { const a = side[(i + side.length - 1) % side.length], b = side[(i + 1) % side.length], n = V(-(b[1] - a[1]), 0, b[0] - a[0]).normalize().negate(); for (const y of [thick / 2, -thick / 2]) { P.push(x, y, z); N.push(n.x, 0, n.z); U.push(0.5, 0.5); F.push(2); } }); for (let i = 0; i < side.length; i++) { const a = e + i * 2, b = e + ((i + 1) % side.length) * 2; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('aFace', new T.Float32BufferAttribute(F, 1)); g.setIndex(I); g.userData.front = (zs.length - 1) * 6; g.userData.all = I.length; return g;
  }
  const cell = (key) => { const i = ATLAS.order.indexOf(key); return [(i % ATLAS.cols) / ATLAS.cols, 1 - (Math.floor(i / ATLAS.cols) + 1) / ATLAS.rows]; }, keys = [...DECK.map((d) => d.key), WRONG.key], COUNT = keys.length;
  const paper = (o = {}) => { const m = new T.MeshStandardMaterial({ map: ink, roughnessMap: foil, metalnessMap: foil, roughness: 1, metalness: 1, envMapIntensity: 1.5, ...o }); return m; };
  const bendy = (m, instanced) => { m.onBeforeCompile = (s) => {
    if (m.roughnessMap === foil) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.38));').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.25,1.,metalnessFactor);material.specularF90=mix(.25,1.,metalnessFactor);');      // the dark inks stay dark under the lamp, the cream paper does not change
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aFace;${instanced ? 'attribute vec2 aCell;attribute float aBend;' : 'uniform float aBend;const vec2 aCell=vec2(0.);'}`)
      .replace('#include <uv_vertex>', `vec2 cc=aFace<.5?aCell:aFace<1.5?vec2(${cell('back').join(',')}):vec2(${cell('blank').join(',')});vec2 cu=cc+uv*vec2(${1 / ATLAS.cols},${1 / ATLAS.rows});\n#ifdef USE_MAP\nvMapUv=cu;\n#endif\n#ifdef USE_ROUGHNESSMAP\nvRoughnessMapUv=cu;\n#endif\n#ifdef USE_METALNESSMAP\nvMetalnessMapUv=cu;\n#endif`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(objectNormal+vec3(0.,0.,-2.*aBend*position.z)*sign(objectNormal.y));').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=aBend*(position.z*position.z-.18);');
    if (!instanced) s.uniforms.aBend = m.userData.bend; }; return m; };
  const geo = shape(1, 1.6, 0.06, 0.011, 9), mesh = new T.InstancedMesh(geo, bendy(paper(), true), COUNT);
  geo.setAttribute('aCell', new T.InstancedBufferAttribute(new Float32Array(keys.flatMap(cell)), 2)); const bends = new T.InstancedBufferAttribute(new Float32Array(COUNT), 1); bends.setUsage(T.DynamicDrawUsage); geo.setAttribute('aBend', bends);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, new T.Color(1, 1, 1)); root.add(mesh);

  // every card is a small body: place, turn, size, bend, tint. moves hold what it is doing now, follow is a paw that holds it
  const DOWN = Q(0, 0, Math.PI), UP = Q(), hidden = V(0, -30, 0);
  const body = (i) => ({ i, p: hidden.clone(), q: DOWN.clone(), s: 0.0001, bend: 0, tint: 1, tintTo: 1, lift: 0, liftTo: 0, move: null, follow: null });
  const cards = Array.from({ length: COUNT }, (_, i) => body(i)), photos = PHOTOS.map((_, i) => body(100 + i)), M = new T.Matrix4(), S = new T.Vector3(), tmp = new T.Vector3(), tq = new T.Quaternion(), tq2 = new T.Quaternion(), col = new T.Color();
  let photoMeshes = [], photosMade = null;
  // fly somewhere: { p, q, s, dur, delay, arc, spin (extra turns around its length), bend, ease, done }
  function fly(c, o) { const m = { t: -(o.delay || 0), d: o.dur ?? 0.5, p0: null, q0: null, s0: 1, p: o.p, q: o.q, s: o.s ?? 1, arc: o.arc || 0, spin: o.spin || 0, bend: o.bend || 0, ease: EASE[o.ease || 'out3'], start: o.start, done: o.done }; c.follow = null; c.move = m; return m.d + (o.delay || 0); }
  const put = (c, p, q = UP, s = 1) => { c.move = c.follow = null; c.p.copy(p); c.q.copy(q); c.s = s; c.bend = 0; c.lift = c.liftTo = 0; };
  function live(c, dt) {
    if (c.follow) { c.follow.o.updateWorldMatrix(true, false); c.follow.o.matrixWorld.decompose(tmp, tq, S); c.p.copy(c.follow.p).applyQuaternion(tq).add(tmp); c.q.copy(tq).multiply(c.follow.q); c.s = c.follow.s; }
    const m = c.move; if (m) { m.t += dt; if (m.t >= 0) { if (!m.p0) { m.p0 = c.p.clone(); m.q0 = c.q.clone(); m.s0 = c.s; m.start?.(c); } const t = clamp(m.t / m.d), k = m.ease(t), to = typeof m.p === 'function' ? m.p() : m, a = Math.sin(Math.PI * t);
      c.p.lerpVectors(m.p0, to.p || m.p, k); c.p.y += m.arc * a; c.q.slerpQuaternions(m.q0, to.q || m.q || m.q0, k); if (m.spin) c.q.multiply(tq2.setFromAxisAngle(tmp.set(0, 0, 1), m.spin * Math.PI * 2 * (1 - k))); c.s = m.s0 + ((to.s ?? m.s) - m.s0) * k; c.bend = m.bend * a; if (t >= 1 && typeof m.p !== 'function') { c.move = null; c.bend = 0; } if (t >= 1 && m.done) { const f = m.done; m.done = null; f(c); } } }
    c.tint += (c.tintTo - c.tint) * (1 - Math.exp(-dt * 9)); c.lift += (c.liftTo - c.lift) * (1 - Math.exp(-dt * 12));
  }

  // the five photos, unpacked and with their material ready. Called behind a black screen, so the last hand starts without a stop
  async function makePhotos() {
    const tex = await Promise.all(PHOTOS.map((ph, i) => Promise.race([load(`p${i + 1}.webp`, true).catch(() => { delete early[`p${i + 1}.webp`]; return load(`p${i + 1}.webp`, true); }).catch(() => empty(ph)), new Promise((ok) => setTimeout(() => ok(empty(ph)), 20000))]))), wide = shape(2.04, 1.4, 0.075, 0.012, 8), up = shape(1.4, 2.04, 0.075, 0.012, 8);
    for (const g of [wide, up]) { g.addGroup(0, g.userData.front, 0); g.addGroup(g.userData.front, g.userData.all - g.userData.front, 1); }
    const bw = { value: 0 }, rear = bendy(paper(), false); rear.userData.bend = bw;
    photoMeshes = tex.map((t, i) => { const front = new T.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.95, color: 0x141414, toneMapped: false }), m = new T.Mesh(PHOTOS[i].w > PHOTOS[i].h ? wide : up, [front, rear]); m.castShadow = m.receiveShadow = true; m.visible = false; root.add(m); return m; }); stage.refresh();
    for (const t of tex) stage.renderer.initTexture(t); await stage.renderer.compileAsync(root, stage.camera, stage.scene).catch(() => {}); return photoMeshes;
  }

  // ---- the table
  const R = (s) => { const x = Math.sin(s * 91.7) * 43758.5; return x - Math.floor(x); }, FIRST = -1.2, step = () => (stage.tall ? 0.48 : 0.385), gap = () => (stage.tall ? 1.33 : 1.36);      // on a lying screen the piles are a little tighter
  const slot = (k, j, seed = 0) => ({ p: V((k - 1) * gap() + (R(seed + j * 7 + k) - 0.5) * 0.035, 0.012 + j * 0.0135, FIRST + j * step()), q: Q(0, (R(seed + j * 3 + k * 11) - 0.5) * 0.045, 0) });
  const LIT = 0.6, HAND = V(0, 0.3, -2.2), stack = (n, at = HAND) => V(at.x + (R(n) - 0.5) * 0.02, at.y + 0.02 + (21 - n) * 0.0125, at.z + (R(n + 9) - 0.5) * 0.02);
  let piles = [[], [], []], seed = 1;
  const api = {
    gap, root, cards, photos, fly, put, slot, V, Q, UP, DOWN, HAND, WRONG: cards[WRONG_ID], sheet: ink.image,
    // the deck as a face down stack, first card of the order on top
    shadow(on) { if (on !== undefined) mesh.castShadow = on; return mesh.castShadow; },      // cards that hang in the air in front of the words throw none
    pack(order, at = HAND) { order.forEach((id, n) => { put(cards[id], stack(n, at), DOWN); cards[id].tint = cards[id].tintTo = LIT; }); },
    // deal face up in three piles. each(n, k) is called when a card leaves, so paws and sounds can follow. Returns the seconds it takes
    deal(order, { gap = 0.125, dur = 0.46, each } = {}) { seed += 13; piles = [[], [], []]; order.forEach((id, n) => { const k = n % 3, j = Math.floor(n / 3), s = slot(k, j, seed); piles[k].push(cards[id]); cards[id].tintTo = LIT; cards[id].liftTo = 0; fly(cards[id], { ...s, dur, delay: n * gap, arc: 0.42, bend: 0.16, start: () => each?.(n, k) }); }); return order.length * gap + dur; },
    hover(k) { piles.forEach((p, i) => p.forEach((c) => { c.liftTo = i === k ? 0.09 : 0; })); },
    // the piles close, then go back to the paw in the new order, face down
    gather(order, pick) { piles.forEach((p, k) => p.forEach((c, j) => { c.liftTo = 0; c.tintTo = pick === k || pick == null ? LIT : LIT * 0.6; fly(c, { p: V((k - 1) * 1.36, 0.02 + j * 0.0125, -1.05), q: Q(0, (R(j + k) - 0.5) * 0.05, 0), dur: 0.3, delay: j * 0.018, ease: 'inOut' }); })); const rank = new Map(order.map((id, n) => [id, n])), late = (c) => { const n = rank.get(c.i); return 0.46 + (n < 7 ? 0 : n < 14 ? 0.2 : 0.4); }; piles.flat().forEach((c) => { const n = rank.get(c.i), first = c.move; first.done = () => { c.tintTo = LIT; fly(c, { p: stack(n), q: DOWN, dur: 0.42, delay: Math.max(0, late(c) - 0.4), arc: 0.35, ease: 'inOut' }); }; }); return 1.35; },
    // a quick riffle: two halves up on their corners, falling into each other
    riffle() { cards.slice(0, DECK.length).forEach((c, n) => { const h = n % 2 ? 1 : -1, home = c.p.clone(); fly(c, { p: V(h * 0.62, 0.05 + (n >> 1) * 0.02, HAND.z + 0.25), q: Q(0, h * 0.12, Math.PI), dur: 0.24, ease: 'inOut', done: () => fly(c, { p: home, q: DOWN, dur: 0.3, delay: 0.1 + n * 0.017, arc: 0.12, bend: -0.25, ease: 'inOut' }) }); }); return 0.95; },
    hold(c, object, p = V(0, 0, 0), q = UP, s = 1) { c.move = null; c.follow = { o: object, p, q, s }; },
    hide(list = cards) { list.forEach((c) => put(c, hidden, DOWN, 0.0001)); },
    // a place in front of the camera where a card of w by h fills the given part of the screen. x and y move it, in parts of the screen
    near(w, h, { fw = 0.9, fh = 0.6, x = 0, y = 0, tilt = 0, sway = 0 } = {}) { const c = stage.camera, tan = Math.tan((c.fov * Math.PI) / 360), d = Math.max(w / fw / (2 * tan * stage.aspect), h / fh / (2 * tan)), t = stage.time; return { p: V(x * 2 * d * tan * stage.aspect, (y - (c.view?.offsetY || 0) / stage.height) * 2 * d * tan, -d).applyQuaternion(c.quaternion).add(c.position), q: c.quaternion.clone().multiply(Q(Math.PI / 2 + Math.sin(t * 0.9) * sway, 0, 0, 'XYZ')).multiply(Q(0, tilt + Math.sin(t * 0.6) * sway * 0.4, Math.sin(t * 0.75 + 1) * sway, 'XYZ')) }; },
    photosReady: () => (photosMade ??= makePhotos()),
    piles: () => piles, span: () => [FIRST - 0.8, FIRST + 6 * step() + 0.8],
    update(dt) {
      for (const c of cards) { live(c, dt); tmp.copy(c.p); tmp.y += c.lift; M.compose(tmp, c.q, S.setScalar(c.s)); mesh.setMatrixAt(c.i, M); bends.array[c.i] = c.bend; mesh.setColorAt(c.i, col.setScalar(c.tint)); }
      mesh.instanceMatrix.needsUpdate = true; bends.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      photos.forEach((c, i) => { live(c, dt); const m = photoMeshes[i]; if (!m) return; m.visible = c.p.y > -20; m.castShadow = c.p.y < 0.9; m.position.copy(c.p); m.quaternion.copy(c.q); m.scale.setScalar(c.s); });
    },
  };
  return api;
}
