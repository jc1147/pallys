// The stage: one renderer, one scene, one camera and every light. The room, the cat, the two figures, the city and the cards hang in here.
// Units: a card is 1 wide and 1.6 long. y = 0 is the top of the felt. You sit at +z and look toward -z; the cat sits at -z and the window is behind it.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// what each shot has to hold: the point it looks at, the side it looks from, and the width and height that must fit on any screen.
// up moves the picture up on a tall screen, to leave room for the words underneath. stout: the same for a phone whose browser bars take a part of the height.
export const SPHERE = { x: 0, y: -21, z: -170, r: 24 };          // where the big round neighbour stands, outside. The ground is y = -45
export const SHOTS = {
  door: { at: [0, 2.1, -3.2], from: [0, 0.10, 1], w: 4.7, h: 7.4, up: 0.27, wide: 0.245 },   // the guest list: two eyes up high
  dark: { at: [0, 2.1, -3.2], from: [0, 0.10, 1], w: 3.7, h: 5.4, up: 0.10 },      // two eyes in the dark
  seat: { at: [0, 2.35, -3.2], from: [0, 0.17, 1], w: 5.3, h: 9.2, up: 0.07, stout: 0.125, land: { h: 9.7, wide: 0.02 } },     // you sit down: sign, cat, table
  deck: { at: [0, 1.62, 0.9], from: [0, 0.25, 1], w: 2.02, h: 3.7, up: 0.085, stout: 0.105, land: { h: 3.95, wide: 0.075 } },      // the ring of cards, the cat looks over the one in front
  choose: { at: [0, 0, 0.45], from: [0, 1, 0.34], w: 4.2, h: 6.6, up: 0.05, stout: 0.07, land: { at: [0, 0, -0.2], h: 6.6, wide: 0.05 } },     // over the cards
  face: { at: [0, 2.2, -3.2], from: [0.05, 0.08, 1], w: 4.1, h: 4.4, up: 0.08, land: { h: 4.9 } },   // the cat, close
  proud: { at: [0, 1.85, -2.6], from: [0, 0.05, 1], w: 3.55, h: 5.6, up: 0.09, stout: 0.225, land: { h: 6.3, wide: 0.15 } },  // the cat with a card in both paws
  edge: { at: [0.62, 1.2, -2.5], from: [-0.4, 0.27, 1], w: 4.25, h: 4.7, up: 0.06, land: { at: [0.5, 1.45, -2.5], h: 6.8, wide: 0.125 } },  // the cat and the ornament, seen from the left
  window: { at: [0, 1.6, -3.2], from: [0, 0.02, 1], w: 4.6, h: 6.6, up: 0.02 },    // over the cat's head, out at the night
  eye: { at: [SPHERE.x, SPHERE.y, SPHERE.z], p: [0, 3.4, -5.1], w: 63, h: 92, up: 0.03 },             // past the cat, at the glass: the whole Sphere
  city: { at: [SPHERE.x, SPHERE.y + 12, SPHERE.z], from: [0.10, 0.13, 1], w: 56, h: 84, up: 0, stout: 0.115, land: { h: 94, wide: 0.06 } },     // the Sphere fills the picture
  sky: { at: [SPHERE.x, SPHERE.y + 38, SPHERE.z], from: [-0.06, 0.04, 1], w: 108, h: 160, up: 0.03 },  // all of it, with room above for the drones
};

export const three = import(THREE_URL); three.catch(() => {});
export async function makeStage(canvas, { dpr = 0, still = false } = {}) {
  const THREE = await three;
  const phone = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x04050b);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1200);

  // a small glowing room that brass, glass, eyes and satin can reflect
  const reflect = () => {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x05060b);
    const slab = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
    slab(0xffd7a0, 9, 0, 7, 1, 5, 0.3, 3); slab(0xffe6c4, 2.2, -8, 4, 6, 0.3, 5, 4); slab(0xffe6c4, 1.6, 8, 3, 6, 0.3, 4, 3);
    slab(0xff3b5c, 5, 0, 5, -9, 6, 0.5, 0.3); slab(0x3c62c8, 1.1, 0, 1, -10, 16, 6, 0.3); slab(0x1f6a4d, 0.5, 0, -4, 0, 14, 0.3, 12); slab(0x3a130c, 0.6, 0, 3, 11, 18, 10, 0.3);
    const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
  };
  const env = scene.environment = reflect(), again = [];
  // an iPhone can take the picture's memory away while somebody answers a call. three.js brings most of it back; what is painted only once has to be painted again
  canvas.addEventListener('webglcontextrestored', () => { scene.environment = reflect(); for (const f of again) f(); });

  const lamp = new THREE.SpotLight(0xffd3a0, 0, 30, 0.62, 0.8, 1.5); lamp.position.set(0, 8.6, 1.2); lamp.target.position.set(0, 0, 0); lamp.castShadow = true;
  lamp.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 14; lamp.shadow.bias = -0.0005; lamp.shadow.normalBias = 0.025; lamp.shadow.radius = 4;
  const neon = new THREE.PointLight(0xff3b5c, 0, 26, 1.6); neon.position.set(0, 5.4, -5.0);
  const back = new THREE.DirectionalLight(0x8fb4ff, 0); back.position.set(0, 3.4, -20); back.target.position.set(0, 1.2, 0);
  const front = new THREE.DirectionalLight(0xffdcb8, 0); front.position.set(-4, 5, 11); front.target.position.set(0, 1, -2);
  const sky = new THREE.HemisphereLight(0x5b6fb0, 0x2b120c, 0);
  scene.add(lamp, lamp.target, neon, back, back.target, front, front.target, sky);

  // light levels are plain numbers, 1 is the normal evening. stage.light({ lamp: 0.2 }, 0.6) fades there in 0.6 seconds.
  const BASE = { lamp: 150, neon: 52, back: 2.6, front: 0.62, sky: 0.62, env: 0.55 };
  const now = { lamp: 0, neon: 0, back: 0, front: 0, sky: 0.02, env: 0.02 }, want = { ...now }, rate = {};
  const backWant = new THREE.Color(0x8fb4ff);
  let mats = null; const refresh = () => { mats = new Set(); scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if ('envMapIntensity' in m) { m.userData.env ??= m.envMapIntensity; mats.add(m); } }); };
  const light = (to, sec = 0.5) => { for (const k in to) { if (k === 'backColor') backWant.set(to[k]); else { want[k] = to[k]; rate[k] = 3 / Math.max(sec, 0.001); } } };
  function lights(dt) {
    for (const k in now) { const r = rate[k] ?? 6; now[k] += (want[k] - now[k]) * (1 - Math.exp(-dt * r)); }
    lamp.intensity = BASE.lamp * now.lamp; neon.intensity = BASE.neon * now.neon; back.intensity = BASE.back * now.back; front.intensity = BASE.front * now.front; sky.intensity = BASE.sky * now.sky;
    back.color.lerp(backWant, 1 - Math.exp(-dt * 9));
    if (!mats) refresh(); for (const m of mats) m.envMapIntensity = m.userData.env * BASE.env * now.env;
  }

  // the camera
  let W = 1, H = 1, A = 1; const V = (a) => new THREE.Vector3(...a);
  function frame(name) {
    const s0 = typeof name === 'string' ? SHOTS[name] : name, s = A >= 1.05 && s0.land ? { ...s0, ...s0.land } : s0;      // land: other numbers for a lying screen
    // a shot with a fixed place (p) opens the lens until everything fits; all others step back until it does
    if (s.p) { const p = V(s.p), l = V(s.at), d = p.distanceTo(l); return { p, l, fov: (Math.atan(Math.max(s.h / 2 / d, s.w / 2 / d / A)) * 360) / Math.PI, up: s.up * clamp((1.05 - A) / 0.5) }; }
    const fov = A < 0.8 ? 44 : A < 1.3 ? mix(44, 32, (A - 0.8) / 0.5) : 32, T = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(s.h / 2 / T, s.w / 2 / (T * A)), dir = V(s.from).normalize(), at = V(s.at), tall = clamp((1.05 - A) / 0.5);
    const up = mix(s.up, s.stout ?? s.up, clamp((A - 0.5) / 0.1)); return { p: at.clone().addScaledVector(dir, d), l: at, fov, up: up * tall + (s.wide || 0) * (1 - tall) };
  }
  const cam = { a: null, b: null, t: 1, d: 1, name: '', p: new THREE.Vector3(), l: new THREE.Vector3(), fov: 40, up: 0, arc: 0, sway: 1, mx: 0, my: 0, sx: 0, sy: 0, shake: 0 };
  function go(name, sec = 1.2, { arc = 0 } = {}) { cam.a = { p: cam.p.clone(), l: cam.l.clone(), fov: cam.fov, up: cam.up }; cam.b = name; cam.t = sec <= 0 ? 1 : 0; cam.d = Math.max(sec, 0.001); cam.name = typeof name === 'string' ? name : 'custom'; cam.arc = arc; }
  let clock = 0;
  function moveCamera(dt) {
    if (!cam.b) return; cam.t = Math.min(1, cam.t + dt / cam.d); const to = frame(cam.b), k = ease(cam.t), a = cam.a;
    cam.p.lerpVectors(a.p, to.p, k); cam.l.lerpVectors(a.l, to.l, k); cam.fov = mix(a.fov, to.fov, k); cam.up = mix(a.up, to.up, k); cam.p.y += cam.arc * Math.sin(Math.PI * k);
    cam.sx += (cam.mx - cam.sx) * (1 - Math.exp(-dt * 3)); cam.sy += (cam.my - cam.sy) * (1 - Math.exp(-dt * 3)); cam.shake *= Math.exp(-dt * 5);
    const far = cam.arc && cam.t < 1 ? mix(a.p.distanceTo(a.l), to.p.distanceTo(to.l), clamp((k - 0.9) * 10)) : cam.p.distanceTo(cam.l), g = cam.sway * far * 0.012;      // over the cat's hat, never through it
    camera.position.set(cam.p.x + (Math.sin(clock * 0.43) * 0.5 + cam.sx * 2.4) * g + (Math.random() - 0.5) * cam.shake, cam.p.y + (Math.sin(clock * 0.31 + 1) * 0.35 - cam.sy * 1.5) * g + (Math.random() - 0.5) * cam.shake, cam.p.z);
    camera.up.set(0, 1, 0); camera.lookAt(cam.l); camera.fov = cam.fov; camera.setViewOffset(W, H, 0, cam.up * H, W, H); camera.updateProjectionMatrix();
  }

  const jobs = []; let ratio = dpr || Math.min(devicePixelRatio || 1, phone ? 2 : 1.75);
  const stage = {
    THREE, renderer, scene, camera, env, phone, lampLight: lamp, neonLight: neon, light, cam, go, frame, refresh, levels: now,
    get aspect() { return A; }, get tall() { return A < 1; }, get width() { return W; }, get height() { return H; }, get time() { return clock; },
    add(fn) { jobs.push(fn); return fn; }, back(fn) { again.push(fn); },      // back: paint this again after a lost picture
    size(w, h) { W = w; H = h; A = w / h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = A; },
    ratio(v) { ratio = v; stage.size(W, H); }, get dpr() { return ratio; },
    step(dt) { clock += dt; for (const j of jobs) j(dt, clock); lights(dt); moveCamera(dt); },
    draw() { renderer.render(scene, camera); },
    // one picture in any size, painted behind the black: returns it as a canvas and leaves the stage as it was
    photo(w, h, shot) {
      const keep = [W, H, ratio]; ratio = 1; stage.size(w, h); const f = frame(shot); camera.position.copy(f.p); camera.up.set(0, 1, 0); camera.lookAt(f.l); camera.fov = f.fov; camera.setViewOffset(w, h, 0, (shot.shift || 0) * h, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); renderer.render(scene, camera);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); ratio = keep[2]; stage.size(keep[0], keep[1]); return c;
    },
  };
  return stage;
}
