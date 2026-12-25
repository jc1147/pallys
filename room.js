// The room: the tiny casino called Pally's. One table, the window with its curtains and the garland, the walls, the neon sign, the plaque and the red ornament.
// makeRoom(stage) gives root, update(dt, t), sign(k, sec), cone(k, sec), snowglow(k), snow(k, sec), party(k), lamps(k, sec), plaque(text), plaqueAt(x, z, sec) and ornament.
// It starts as an ordinary evening: sign, lamps and light cone on, snow and party off. Nothing here adds a light: what glows is painted, emissive or a soft sprite.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed) => { let s = seed >>> 0; return (a = 1, b) => { s = (s * 1664525 + 1013904223) >>> 0; const v = s / 4294967296; return b === undefined ? v * a : a + v * (b - a); }; };

// The word Pally's as bent glass, drawn by hand as centre lines. x and y in 1/200 units from the middle of the base line, depth in 1/10 of a tube.
// from: which letter lights this piece, starting at which part of its length. 0 to 6 are the letters, 7 is the teal tail, 8 the small capitals.
const STROKES = [
  { name: 'Pstem', from: [[0.0, 0]], p: [-364,203,0,-376,184,0,-385,163,0,-392,142,0,-397,120,0,-402,98,0,-409,76,0,-416,55,0,-425,35,0,-437,15,0,-451,-2,0,-468,-17,0,-488,-26,0,-510,-29,0,-531,-23,0,-542,-4,0,-532,15,0,-511,16,0] },
  { name: 'Pbowl', from: [[0.0, 0]], p: [-462,123,10,-483,130,10,-501,144,10,-512,164,10,-513,186,10,-502,206,10,-484,220,10,-463,228,10,-441,235,10,-419,239,10,-396,241,10,-374,243,10,-351,242,10,-328,240,10,-306,236,10,-284,228,10,-265,217,10,-250,200,10,-243,178,10,-246,156,10,-258,137,10,-275,122,10,-295,111,10,-317,104,10,-339,99,10,-362,98,10,-384,98,10,-407,100,10,-430,103,10] },
  { name: 'abowl', from: [[0.0, 1]], p: [-116,102,0,-126,122,0,-147,129,0,-170,126,0,-190,116,0,-208,103,0,-223,85,0,-234,65,0,-240,43,0,-240,21,0,-228,2,0,-206,-3,0,-184,4,0,-165,17,0,-149,32,0,-135,51,0,-124,71,0,-114,92,0,-105,113,0,-99,134,0] },
  { name: 'all', from: [[0.0, 1], [0.184, 2], [0.597, 3]], p: [-99,134,10,-105,112,10,-116,92,10,-126,72,10,-134,51,10,-135,28,10,-127,7,10,-105,2,10,-84,11,9,-66,24,8,-48,39,6,-32,55,4,-17,72,1,-3,90,0,12,108,0,26,125,0,41,143,0,55,161,0,67,180,0,76,201,0,79,224,0,69,243,2,47,243,6,28,229,7,13,212,8,2,193,9,-8,172,10,-15,150,10,-23,128,10,-30,107,10,-36,85,10,-42,63,10,-45,40,10,-40,18,10,-25,2,10,-3,-1,10,18,8,9,36,21,8,53,36,6,69,53,4,85,70,1,100,87,0,115,104,0,130,121,0,145,139,0,159,156,0,173,174,0,185,194,0,195,214,0,194,236,2,174,245,5,154,235,7,139,218,8,127,199,9,117,178,10,108,157,10,99,136,10,92,115,10,85,93,10,80,70,10,78,48,10,79,25,10,88,5,10,109,-2,10,131,4,10,151,16,8,167,32,5,180,51,0,193,65,-7,204,77,-11] },
  { name: 'yu', from: [[0.0, 4]], p: [234,134,0,222,115,0,211,95,0,201,74,0,193,52,0,189,29,0,194,8,0,215,0,0,237,5,0,257,17,0,273,34,0,286,52,0,298,73,0,308,93,0,317,114,0,329,134,0] },
  { name: 'ystem', from: [[0.0, 4]], p: [329,134,10,322,112,10,313,91,10,303,69,10,295,48,10,289,25,10,284,3,10,278,-20,10,269,-42,10,257,-61,10,240,-78,10,220,-90,10,198,-96,8,175,-92,6,162,-74,3,170,-53,0,189,-39,0,210,-30,0,232,-23,0,255,-16,0,276,-8,0,297,3,0,316,16,0,334,32,0,351,47,0,369,62,0] },
  { name: 'apo', from: [[0.0, 5]], p: [411,242,0,418,229,0,417,214,0,411,200,0,403,188,0,395,175,0] },
  { name: 's', from: [[0.0, 6]], p: [539,102,0,537,123,0,515,131,0,492,130,0,469,123,0,450,110,0,440,90,0,452,70,0,472,58,0,493,47,0,511,33,0,514,11,0,496,-4,0,474,-11,0,450,-11,0,428,-5,0,411,11,0,417,32,0] },
  { name: 'tail', from: [[0.0, 7]], p: [562,-52,0,542,-64,0,522,-75,0,500,-83,0,479,-91,0,457,-98,0,435,-104,0,412,-109,0,390,-114,0,367,-117,0,345,-121,0,322,-124,0,299,-127,0,276,-129,0,254,-131,0,231,-132,0,208,-134,0,185,-135,0,162,-136,0,139,-136,0,116,-136,0,93,-137,0,70,-137,0,47,-136,0,25,-136,0,2,-135,0,-21,-135,0,-44,-134,0,-67,-133,0,-90,-131,0,-113,-130,0,-136,-129,0,-159,-127,0,-181,-125,0,-204,-123,0,-227,-121,0,-250,-119,0,-273,-116,0,-295,-114,0,-318,-111,0,-341,-108,0,-364,-104,0,-386,-101,0,-409,-97,0,-431,-93,0,-454,-89,0,-476,-84,0,-499,-78,0] },
];
const TUBE = 0.056;
// thin capitals for the small teal words: every letter is one or two bends, 1 high
const CAPS = {
  F: [0.52, [0, 0, 0, 1, 0.52, 1], [0, 0.52, 0.42, 0.52]], R: [0.62, [0, 0, 0, 1, 0.34, 1, 0.56, 0.92, 0.6, 0.75, 0.54, 0.58, 0.34, 0.5, 0, 0.5], [0.3, 0.5, 0.62, 0]], I: [0, [0, 0, 0, 1]],
  E: [0.52, [0.52, 1, 0, 1, 0, 0, 0.52, 0], [0, 0.52, 0.42, 0.52]], N: [0.62, [0, 0, 0, 1, 0.62, 0, 0.62, 1]], D: [0.62, [0, 0, 0, 1, 0.26, 1, 0.52, 0.86, 0.62, 0.5, 0.52, 0.14, 0.26, 0, 0, 0]],
  S: [0.57, [0.56, 0.82, 0.44, 0.97, 0.27, 1, 0.09, 0.93, 0.03, 0.75, 0.12, 0.59, 0.3, 0.5, 0.48, 0.41, 0.57, 0.25, 0.5, 0.07, 0.3, 0, 0.12, 0.03, 0, 0.18]],
  O: [0.64, [0.32, 1, 0.1, 0.86, 0, 0.5, 0.1, 0.14, 0.32, 0, 0.54, 0.14, 0.64, 0.5, 0.54, 0.86, 0.32, 1]], L: [0.5, [0, 1, 0, 0, 0.5, 0]], Y: [0.6, [0, 1, 0.3, 0.48, 0.3, 0], [0.6, 1, 0.3, 0.48]], ' ': [0.34],
};
// the sign as a drawing for the page: one path for the red word, one for the teal tail. Use it with stroke, round caps and no fill.
export function signPath(teal = false) {
  return STROKES.filter((s) => (s.name === 'tail') === teal).map((s) => {
    const q = []; for (let i = 0; i < s.p.length; i += 3) q.push([s.p[i], -s.p[i + 1]]); let d = `M${q[0]}`;
    for (let i = 0; i < q.length - 1; i++) { const a = q[i - 1] || q[i], b = q[i], c = q[i + 1], e = q[i + 2] || c; d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0]} ${c[1]}`; }
    return d;
  }).join('');
}

// ---------------------------------------------------------------------------------------------------------------- light that is painted in the shader
// The wall lamps and the mirror ball: added to every surface of the room, so the damask, the folds and the brass really take the light.
const ROOM_GLSL = `
uniform float uHouse, uParty, uSpin, uSnow;
float dice2(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
vec3 ballDots(vec3 d, float kind) {
  vec3 sum = vec3(0.); d.yz = mat2(.73, .68, -.68, .73) * d.yz;                             // the ball hangs tipped away from you, so its poles are never in view
  for (int k = 0; k < 2; k++) {
    float s = float(k) * 2. - 1., N = 17., lat = asin(clamp(d.y, -1., 1.)) + .05 * s, row = floor(lat / 3.14159 * N), mid = (row + .5) * 3.14159 / N, n = max(4., floor(abs(cos(mid)) * 2. * N));
    float c = (atan(d.x, -d.z) / 6.28318 + uSpin * (.75 + .25 * s) + row * .317) * n, col = mod(floor(c), n); vec2 id = vec2(col + 31. * s, row);
    float h = dice2(id), g = dice2(id + 7.7), b = dice2(id + 3.1);
    vec2 f = vec2((fract(c) - .5) / n * 6.28318 * abs(cos(mid)), lat - mid) - (vec2(h, g) - .5) * .07;
    float r = .030 + .012 * b, q = length(f), rim = smoothstep(.5, .28, abs(fract(c) - .5)) * smoothstep(.5, .28, abs(lat / 3.14159 * N - row - .5)), dotted = smoothstep(r, r * .45, q) + .16 * rim * smoothstep(r * 2.4, r * .6, q);   // rim: the soft halo ends before its cell does
    sum += step(.2, g) * dotted * (.45 + .75 * b) * mix(h < .5 ? vec3(1., .86, .66) : h < .76 ? vec3(1., .20, .52) : vec3(.12, .95, .80), vec3(1., .88, .80), kind);
  }
  return sum;
}
vec3 roomLight(vec3 w, vec3 n) {
  vec3 sum = uHouse * vec3(1., .60, .30) * .085;
  if (uHouse > .003) { vec3 m = vec3(abs(w.x), w.yz), k = vec3(w.x < 0. ? -n.x : n.x, n.yz);                    // four lamps, two on each side: only the near side counts
    for (int i = 0; i < 2; i++) { vec3 l = vec3(i == 0 ? 7.62 : 12.46, 4.95, -6.72) - m; float q = dot(l, l); sum += uHouse * vec3(1., .56, .24) * max(dot(k, l) / sqrt(q) * .8 + .2, 0.) * 2.5 / (q + .75); } }
  return sum;
}
vec3 ballLight(vec3 w, vec3 n) { if (uParty < .003) return vec3(0.); vec3 l = normalize(w - vec3(0., 8.6, 1.2)); return uParty * 2.6 * ballDots(l, 0.) * (.35 + .65 * max(-dot(n, l), 0.)); }`;

export async function makeRoom(stage) {
  const T = stage.THREE, root = new T.Group(); root.name = 'room';
  const V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
  try { await Promise.race([Promise.all(['80px "League Gothic"', '80px "Sansita One"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]); } catch { /* the next best font will do */ }

  const U = { on: { value: new Float32Array(13) }, sweep: { value: 1.2 }, time: { value: 0 }, house: { value: 1 }, party: { value: 0 }, spin: { value: 0 }, px: { value: 400 }, cone: { value: 1 }, snow: { value: 0 } };

  // ---------------------------------------------------------------------------------------------------------------- small workshop: geometry
  const put = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
  // collects many small pieces into one mesh
  function soup() {
    const P = [], N = [], UV = [], C = [], I = [], v = V(0, 0, 0), nm = new T.Matrix3(), tint = new T.Color();
    const self = {
      add(g, m = null, color = 0xffffff) {
        const { position: p, normal: n, uv: t, color: c } = g.attributes, base = P.length / 3, turn = m && m.determinant() < 0; if (m) nm.getNormalMatrix(m); tint.set(color);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z);
          v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
          UV.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); if (c) C.push(c.getX(i), c.getY(i), c.getZ(i)); else C.push(tint.r, tint.g, tint.b);
        }
        const k = g.index ? g.index.count : p.count, at = (i) => base + (g.index ? g.index.getX(i) : i);
        for (let i = 0; i < k; i += 3) if (turn) I.push(at(i), at(i + 2), at(i + 1)); else I.push(at(i), at(i + 1), at(i + 2));
        return self;
      },
      geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; },
      mesh(material, { cast = false, receive = false, parent = root } = {}) { const m = new T.Mesh(self.geometry(), material); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m; },
    };
    return self;
  }
  // a surface from a function of two numbers 0..1. f gives [x, y, z, u, v] and may paint with [.., r, g, b]
  function sheet(nu, nv, f, flip = false) {
    const p = [], t = [], c = [], ix = []; let paint = false;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv, i, j); p.push(q[0], q[1], q[2]); t.push(q[3] ?? i / nu, q[4] ?? j / nv); if (q.length > 5) { paint = true; c.push(q[5], q[6], q[7]); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (flip) ix.push(a, d, b, b, d, e); else ix.push(a, b, d, b, e, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); if (paint) g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  // a round tube along points, with round ends
  function tube(pts, r, sides = 8, { ends = true, uvLength = false } = {}) {
    const P = [], N = [], UV = [], ix = [], n = pts.length, t = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), last = V(0, 0, 0), q = new T.Quaternion(); let len = 0; const along = [0]; for (let i = 1; i < n; i++) along.push(len += pts[i].distanceTo(pts[i - 1]));
    const ring = (c, rad, push, s) => { for (let k = 0; k <= sides; k++) { const w = (k / sides) * TAU, x = Math.cos(w), y = Math.sin(w), nx = a.x * x + b.x * y, ny = a.y * x + b.y * y, nz = a.z * x + b.z * y, f = Math.sqrt(Math.max(0, 1 - push * push)); P.push(c.x + nx * rad * f + t.x * rad * push, c.y + ny * rad * f + t.y * rad * push, c.z + nz * rad * f + t.z * rad * push); N.push(nx * f + t.x * push, ny * f + t.y * push, nz * f + t.z * push); UV.push(k / sides, s); } };
    const R = typeof r === 'function' ? r : () => r;
    for (let i = 0; i < n; i++) {
      t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
      if (!i) { a.set(0, 0, 1).addScaledVector(t, -t.z); if (a.lengthSq() < 0.01) a.set(1, 0, 0).addScaledVector(t, -t.x); a.normalize(); } else { q.setFromUnitVectors(last, t); a.applyQuaternion(q).addScaledVector(t, -a.dot(t)).normalize(); }
      b.crossVectors(t, a); last.copy(t); const s = uvLength ? along[i] : along[i] / len, rad = R(along[i] / len);
      if (!i && ends) for (const u of [-0.98, -0.8, -0.45]) ring(pts[i], rad, u, s); ring(pts[i], rad, 0, s); if (i === n - 1 && ends) for (const u of [0.45, 0.8, 0.98]) ring(pts[i], rad, u, s);
    }
    const rings = P.length / 3 / (sides + 1); for (let j = 0; j < rings - 1; j++) for (let k = 0; k < sides; k++) { const e = j * (sides + 1) + k, f = e + sides + 1; ix.push(e, e + 1, f, e + 1, f + 1, f); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(ix); return g;
  }
  // a box whose edges are softly broken, so they catch the light
  function block(w, h, d, b = 0.03) {
    const g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, half = [w / 2, h / 2, d / 2];
    for (let i = 0; i < p.count; i++) {
      const c = [p.getX(i), p.getY(i), p.getZ(i)], face = [n.getX(i), n.getY(i), n.getZ(i)], edge = [0, 0, 0]; let k = 0;
      for (let a = 0; a < 3; a++) if (Math.abs(c[a]) > half[a] - 1e-6) { edge[a] = Math.sign(c[a]); k++; } else c[a] = Math.sign(c[a]) * Math.max(0, half[a] - b);
      if (k > 1) for (let a = 0; a < 3; a++) if (edge[a]) c[a] -= edge[a] * b * 0.3; const l = Math.hypot(...edge) || 1; p.setXYZ(i, ...c); n.setXYZ(i, edge[0] / l, edge[1] / l, edge[2] / l);
      if (Math.abs(face[0]) > 0.5) t.setXY(i, c[2], c[1]); else if (Math.abs(face[1]) > 0.5) t.setXY(i, c[0], c[2]); else t.setXY(i, c[0], c[1]);
    }
    return g;
  }
  const lathe = (pts, seg = 24, from = 0, len = TAU) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg, from, len);
  const curve = (pts, n, closed = false) => new T.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), closed, 'centripetal').getSpacedPoints(n);
  const rod = (a, b, r, sides = 8, ends = false) => tube([V(...a), V(...b)], r, sides, { ends });
  const ball = (r, w = 14, h = 10) => new T.SphereGeometry(r, w, h);

  // ---------------------------------------------------------------------------------------------------------------- small workshop: pictures
  const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: false })]; };
  const best = stage.renderer.capabilities.getMaxAnisotropy();
  const print = (c, { color = true, tile = null, sharp = 8 } = {}) => { const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; if (tile) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...tile); } t.anisotropy = Math.min(sharp, best); return t; };
  // turns a grey picture of heights (a function of x, y, wrapping) into a normal map
  function relief(size, height, strength, tile) {
    const H = new Float32Array(size * size), o = new Uint8Array(size * size * 4), m = size - 1; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = height(x, y);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (H[y * size + ((x + 1) & m)] - H[y * size + ((x - 1) & m)]) * strength, dy = (H[((y + 1) & m) * size + x] - H[((y - 1) & m) * size + x]) * strength, l = 0.5 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4; o[i] = (0.5 - dx * l) * 255; o[i + 1] = (0.5 - dy * l) * 255; o[i + 2] = (0.5 + l) * 255; o[i + 3] = 255; }
    const t = new T.DataTexture(o, size, size); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...tile); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, best); t.needsUpdate = true; return t;
  }

  // every surface of the room gets the wall lamps and the mirror ball through this
  function lit(material, { more = '', head = '', last = '', mirror = '', nap = '.06' } = {}) {   // nap: how much of the mirror ball's light comes back in its own color, so a pink dot stays pink on green wool
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uHouse: U.house, uParty: U.party, uSpin: U.spin, uTime: U.time, uSnow: U.snow });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRoom;\n${ROOM_GLSL}\n${head}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 wn = inverseTransformDirection(normal, viewMatrix); totalEmissiveRadiance += diffuseColor.rgb * roomLight(vRoom, wn) + (diffuseColor.rgb + ${nap}) * ballLight(vRoom, wn); ${more} }`).replace('#include <opaque_fragment>', `${last}\n#include <opaque_fragment>`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${mirror && `reflectedLight.directSpecular *= ${mirror};`}`);
    };
    material.customProgramCacheKey = () => 'room' + more + head + last + mirror + nap; return material;
  }

  // ---------------------------------------------------------------------------------------------------------------- materials
  const random = dice(20261225), BRASS = 0xd9a047, GOLD = 0xe9b85c, WALNUT = 0x57260f, LACQUER = 0x3b150c, OXBLOOD = 0x561120;
  const [rubC, rub] = paper(256, 256); rub.fillStyle = '#b4b4b4'; rub.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) { const x = random(256), y = random(256), r = random(16, 54), g = rub.createRadialGradient(x, y, 0, x, y, r), v = random() < 0.5 ? 255 : 90; g.addColorStop(0, `rgba(${v},${v},${v},.22)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); rub.fillStyle = g; rub.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 260; i++) { const x = random(256), y = random(256), a = random(-0.5, 0.5) + (random() < 0.2 ? 1.4 : 0), l = random(6, 46); rub.strokeStyle = random() < 0.6 ? 'rgba(255,255,255,.30)' : 'rgba(60,60,60,.30)'; rub.lineWidth = random(0.4, 1.1); rub.beginPath(); rub.moveTo(x, y); rub.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); rub.stroke(); }
  const brass = lit(new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.42, roughnessMap: print(rubC, { color: false, tile: [1, 1] }), envMapIntensity: 2.3 }));

  const [woodC, wd] = paper(256, 512); wd.fillStyle = '#d8d8d8'; wd.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) { const x = random(-10, 266), w = random(0.5, 3.2), v = random() < 0.55 ? 40 : 255, sway = random(2, 9), p = random(TAU); wd.strokeStyle = `rgba(${v},${v},${v},${random(0.04, 0.17)})`; wd.lineWidth = w; wd.beginPath(); for (let y = 0; y <= 512; y += 32) wd.lineTo(x + Math.sin((y / 512) * TAU + p) * sway, y); wd.stroke(); }
  const wood = lit(new T.MeshStandardMaterial({ vertexColors: true, map: print(woodC, { tile: [0.8, 0.4] }), roughness: 0.3, envMapIntensity: 1.5 }));

  // leather: little cells with soft creases between them
  const cells = 22, seeds = Array.from({ length: cells * cells }, () => [random(), random()]);
  const grain = relief(128, (x, y) => { const cx = (x / 128) * cells, cy = (y / 128) * cells, ix = Math.floor(cx), iy = Math.floor(cy); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const s = seeds[((iy + j + cells) % cells) * cells + ((ix + i + cells) % cells)], d = Math.hypot(ix + i + s[0] - cx, iy + j + s[1] - cy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.min(0.5, b - a); }, 0.85, [1, 1]);
  const leather = lit(new T.MeshStandardMaterial({ vertexColors: true, normalMap: grain, normalScale: new T.Vector2(0.24, 0.24), roughness: 0.36, envMapIntensity: 1.25 }), { mirror: 'mix(1., .16, smoothstep(.45, .85, inverseTransformDirection(normalize(vViewPosition), viewMatrix).y))' });
  const gloss = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.1, envMapIntensity: 1.5 }));

  await new Promise((r) => setTimeout(r));      // a breath: a tap on the guest list gets its answer
  // ---------------------------------------------------------------------------------------------------------------- the table
  const wooden = soup(), metal = soup(), hide = soup();
  const EDGE = -2.7, AX = 5.2, AZ = 6.8;                                       // half an ellipse: the straight side is the dealer's, the round side is yours
  const rim = (a) => { const s = Math.sin(a), c = Math.cos(a), nx = s / AX, nz = c / AZ, l = Math.hypot(nx, nz); return { x: AX * s, z: EDGE + AZ * c, nx: nx / l, nz: nz / l }; };
  const steps = [0]; for (let i = 1; i <= 600; i++) { const a = rim(-Math.PI / 2 + (i - 1) / 600 * Math.PI), b = rim(-Math.PI / 2 + (i / 600) * Math.PI); steps.push(steps[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)); }
  const ROUND = steps[600], angleAt = (s) => { const w = clamp(s) * ROUND; let i = 1; while (i < 600 && steps[i] < w) i++; return -Math.PI / 2 + ((i - 1 + (w - steps[i - 1]) / (steps[i] - steps[i - 1])) / 600) * Math.PI; };
  const along = (s, o, y) => { const r = rim(angleAt(s)); return V(r.x + r.nx * o, y, r.z + r.nz * o); };

  // felt: the print is one picture. red holds the gold ink, green the nap and the wear, blue the shadow near the rail
  const S = 192, FX = 5.3, FZ = 2.75, [feltC, f] = paper(Math.round(FX * 2 * S), Math.round((FZ + 4.15) * S)), px = (x) => (x + FX) * S, pz = (z) => (z + FZ) * S;
  f.fillStyle = 'rgb(0,128,255)'; f.fillRect(0, 0, feltC.width, feltC.height);
  f.globalCompositeOperation = 'lighter';
  f.lineCap = f.lineJoin = 'round';
  { const [rubbedC, w] = paper(96, 63), q = 96 / feltC.width; w.fillStyle = '#000'; w.fillRect(0, 0, 96, 63); w.globalCompositeOperation = 'lighter'; w.lineCap = 'round';      // the nap, and faint paths where the cards slide: painted tiny and blown up, so they stay soft
    for (let i = 0; i < 90; i++) { const k = (i % 3) - 1, x0 = px(random(-0.25, 0.25)) * q, y0 = pz(random(-2.2, -1.7)) * q, x1 = px(k * 1.36 + random(-0.45, 0.45)) * q, y1 = pz(random(-0.9, 1.5)) * q; w.strokeStyle = 'rgba(0,20,0,.12)'; w.lineWidth = random(3, 8); w.beginPath(); w.moveTo(x0, y0); w.quadraticCurveTo((x0 + x1) / 2 + k, (y0 + y1) / 2 - 1, x1, y1); w.stroke(); }
    f.imageSmoothingQuality = 'high'; const [halfC, hw] = paper(24, 16); hw.drawImage(rubbedC, 0, 0, 24, 16); const [backC, bw] = paper(96, 63); bw.drawImage(halfC, 0, 0, 96, 63); bw.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 240; i++) { const x = random(96), y = random(63), d = random(2.8, 12.3), g = bw.createRadialGradient(x, y, 0, x, y, d), v = Math.round(random(3, 9)); g.addColorStop(0, `rgb(0,${v},0)`); g.addColorStop(1, 'rgb(0,0,0)'); bw.fillStyle = g; bw.fillRect(x - d, y - d, d * 2, d * 2); }
    f.drawImage(backC, 0, 0, feltC.width, feltC.height); }
  f.globalCompositeOperation = 'multiply';
  for (let w = 150; w > 6; w *= 0.8) { f.strokeStyle = 'rgba(255,255,205,.30)'; f.lineWidth = w; f.beginPath(); for (let i = 0; i <= 160; i++) { const r = rim(-Math.PI / 2 + (i / 160) * Math.PI); f.lineTo(px(r.x), pz(r.z)); } f.stroke(); }
  // the print
  f.globalCompositeOperation = 'lighter'; f.strokeStyle = f.fillStyle = '#ff0000';
  const CZ = -4.75;                                                             // both arcs are drawn around a point behind the dealer
  const polar = (r, a) => [px(r * Math.sin(a)), pz(CZ + r * Math.cos(a))];
  const arc = (r, a, w, b = -a) => { f.lineWidth = w; f.beginPath(); for (let i = 0; i <= 80; i++) f.lineTo(...polar(r, mix(b, a, i / 80))); f.stroke(); };
  const arcText = (text, r, size, tall, space) => {
    f.font = `${size * S}px "League Gothic", "Arial Narrow", sans-serif`; f.textAlign = 'left'; f.textBaseline = 'alphabetic'; const w = (s) => f.measureText(s).width / S;
    const at = [0]; for (let i = 1; i < text.length; i++) at.push(at[i - 1] + w(text.slice(i - 1, i + 1)) - w(text[i]) + space); const total = at.at(-1) + w(text.at(-1));
    for (let i = 0; i < text.length; i++) { const cw = w(text[i]), a = (at[i] + cw / 2 - total / 2) / (r - size * 0.3); f.save(); f.translate(...polar(r, a)); f.rotate(-a); f.scale(1, tall); f.fillText(text[i], (-cw / 2) * S, 0); f.restore(); }
    return total / 2 / r;
  };
  const gem = (r, a, s, long = 1.7) => { const [x, y] = polar(r, a); f.save(); f.translate(x, y); f.rotate(-a); f.beginPath(); f.moveTo(0, -s * S * long); f.quadraticCurveTo(s * S * 0.16, -s * S * 0.2, s * S, 0); f.quadraticCurveTo(s * S * 0.16, s * S * 0.2, 0, s * S * long); f.quadraticCurveTo(-s * S * 0.16, s * S * 0.2, -s * S, 0); f.quadraticCurveTo(-s * S * 0.16, -s * S * 0.2, 0, -s * S * long); f.fill(); f.restore(); };
  const R1 = 4.42, half = arcText('FRIENDSHIP PAYS 3 TO 2', R1, 0.475, 1.24, 0.03), R2 = R1 + 0.415, half2 = arcText('Dealer must knock one thing off the table', R2, 0.222, 1.12, 0.018);
  { const a = Math.max(half, half2) + 0.045, top = R1 - 0.555, low = R1 + 0.14, end = R2 + 0.15;
    arc(top, a, 4); arc(top - 0.045, a - 0.02, 1.8); arc(low, a - 0.03, 1.8); arc(end, a, 4); arc(end + 0.045, a - 0.02, 1.8);
    for (const s of [-1, 1]) {                                                  // the ends of the lines curl around a little star, then run out toward the rail
      const m = (top + end) / 2, b = s * (a + 0.055); gem(m, b, 0.07, 2.1); gem(m, b + s * 0.05, 0.028, 1.5); gem(m, b + s * 0.078, 0.016, 1.3);
      f.lineWidth = 4; f.beginPath(); f.moveTo(...polar(top, s * a)); f.bezierCurveTo(...polar(top, s * (a + 0.07)), ...polar(m - 0.12, s * (a + 0.09)), ...polar(m - 0.17, s * (a + 0.04))); f.moveTo(...polar(end, s * a)); f.bezierCurveTo(...polar(end, s * (a + 0.07)), ...polar(m + 0.12, s * (a + 0.09)), ...polar(m + 0.17, s * (a + 0.04))); f.stroke();
      arc(m, s * 0.98, 2.4, b + s * 0.1); gem(m, s * 0.995, 0.045, 1.6); arc(m - 0.05, s * 0.80, 1.4, b + s * 0.13); arc(m + 0.05, s * 0.80, 1.4, b + s * 0.13);
    }
    gem(low, 0, 0.03, 1.4);
  }
  // the house mark: a paw in a rising sun, where a real table has its crest
  { const x = px(0), y = pz(-1.53), u = S; f.save(); f.translate(x, y); for (let i = 0; i <= 14; i++) { const a = Math.PI * (1 + i / 14); f.lineWidth = i % 2 ? 2 : 4; f.beginPath(); f.moveTo(Math.cos(a) * u * 0.36, Math.sin(a) * u * 0.36); f.lineTo(Math.cos(a) * u * (i % 2 ? 0.47 : 0.53), Math.sin(a) * u * (i % 2 ? 0.47 : 0.53)); f.stroke(); }
    f.lineWidth = 4; f.beginPath(); f.arc(0, 0, u * 0.32, Math.PI, 0); f.stroke(); f.lineWidth = 2; f.beginPath(); f.arc(0, 0, u * 0.285, Math.PI, 0); f.stroke(); f.lineWidth = 4; f.beginPath(); f.moveTo(-u * 0.56, 0); f.lineTo(u * 0.56, 0); f.stroke();
    const toe = (a, b, rx, ry, t) => { f.beginPath(); f.ellipse(a * u, b * u, rx * u, ry * u, t, 0, TAU); f.fill(); }; f.beginPath(); f.moveTo(0, -0.125 * u); f.bezierCurveTo(0.07 * u, -0.125 * u, 0.12 * u, -0.04 * u, 0.075 * u, -0.022 * u); f.bezierCurveTo(0.04 * u, -0.012 * u, -0.04 * u, -0.012 * u, -0.075 * u, -0.022 * u); f.bezierCurveTo(-0.12 * u, -0.04 * u, -0.07 * u, -0.125 * u, 0, -0.125 * u); f.fill();
    toe(-0.125, -0.135, 0.028, 0.04, -0.5); toe(-0.048, -0.192, 0.029, 0.043, -0.15); toe(0.048, -0.192, 0.029, 0.043, 0.15); toe(0.125, -0.135, 0.028, 0.04, 0.5); f.restore(); }
  for (const a of [-1.2, -0.76, 0.76, 1.2]) {                         // places to bet
    const x = px(4.15 * Math.sin(a)), y = pz(-2.7 + 5.55 * Math.cos(a)), u = S * 0.4, ring = (r, w) => { f.lineWidth = w; f.beginPath(); f.arc(x, y, u * r, 0, TAU); f.stroke(); }; ring(1, 4); ring(0.89, 1.8);
    f.save(); f.translate(x, y); f.rotate(-a * 0.8); f.beginPath(); f.moveTo(0, -u * 0.36); f.bezierCurveTo(u * 0.1, -u * 0.16, u * 0.36, -u * 0.08, u * 0.3, u * 0.12); f.bezierCurveTo(u * 0.25, u * 0.27, u * 0.08, u * 0.24, u * 0.03, u * 0.13); f.quadraticCurveTo(u * 0.04, u * 0.28, u * 0.12, u * 0.33); f.lineTo(-u * 0.12, u * 0.33); f.quadraticCurveTo(-u * 0.04, u * 0.28, -u * 0.03, u * 0.13); f.bezierCurveTo(-u * 0.08, u * 0.24, -u * 0.25, u * 0.27, -u * 0.3, u * 0.12); f.bezierCurveTo(-u * 0.36, -u * 0.08, -u * 0.1, -u * 0.16, 0, -u * 0.36); f.fill(); f.restore();
  }
  f.lineWidth = 3; f.beginPath(); for (let i = 0; i <= 160; i++) { const r = rim(-1.5 + (i / 160) * 3); f.lineTo(px(r.x - r.nx * 0.42), pz(r.z - r.nz * 0.42)); } f.stroke();

  // wool: a fine twill with thousands of short hairs lying over it
  const hairC = document.createElement('canvas'); hairC.width = hairC.height = 256; const hr = hairC.getContext('2d', { willReadFrequently: true }); hr.fillStyle = '#808080'; hr.fillRect(0, 0, 256, 256); hr.lineCap = 'round';
  for (let k = 0; k < 36; k++) { const v = k % 2 ? 235 : 25; hr.strokeStyle = `rgba(${v},${v},${v},.22)`; hr.lineWidth = random(0.4, 0.95); hr.beginPath();
    for (let i = 0; i < 44; i++) { const x = random(256), y = random(256), a = random(-0.7, 0.7) + (random() < 0.3 ? 1.5 : 0), l = random(3, 11), b = a + random(-0.9, 0.9); for (const ox of x > 244 ? [0, -256] : x < 12 ? [0, 256] : [0]) for (const oy of y > 244 ? [0, -256] : y < 12 ? [0, 256] : [0]) { hr.moveTo(x + ox, y + oy); hr.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(b) * l, y + oy + Math.sin(b) * l); } } hr.stroke(); }
  const hair = hr.getImageData(0, 0, 256, 256).data, W40 = (TAU * 40) / 256;
  const wool = relief(256, (x, y) => hair[(y * 256 + x) * 4] / 255 + 0.026 * Math.sin((x + y) * W40) + 0.018 * Math.sin((x - y) * W40), 1.0, [11, 7.2]);
  const felt = new T.MeshStandardMaterial({ color: 0x1b5a3f, roughness: 1, map: print(feltC, { color: false, sharp: 16 }), normalMap: wool, normalScale: new T.Vector2(0.75, 0.75), envMapIntensity: 0.3 });
  felt.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uHouse: U.house, uParty: U.party, uSpin: U.spin, uSnow: U.snow });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${ROOM_GLSL}`).replace('#include <map_fragment>', `vec3 sheetPrint = texture2D(map, vMapUv).rgb; float thread = texture2D(normalMap, vNormalMapUv).b, ink = sheetPrint.r * smoothstep(.70, .93, thread), pool = length((vMapUv - vec2(.5, .53)) * vec2(10.6, 6.9));
      float lamp = mix(.93, .33, smoothstep(.4, 5.6, pool)); diffuseColor.rgb *= (.46 + 1.08 * sheetPrint.g) * sheetPrint.b * (.76 + .26 * thread) * lamp;
      if (uParty > .003) {                                                 // under the mirror ball the wool takes the color of the dot: pink light on green cloth would only look gray
        vec3 dot3 = ballDots(normalize(vec3((vMapUv.x * 2. - 1.) * ${FX.toFixed(2)}, 0., (1. - vMapUv.y) * ${(FZ + 4.15).toFixed(2)} - ${FZ.toFixed(2)}) - vec3(0., 8.6, 1.2)), 0.); float hot = max(dot3.r, max(dot3.g, dot3.b));
        diffuseColor.rgb = mix(diffuseColor.rgb, dot3 / max(hot, .001) * vec3(.092, .104, .150) * (.70 + .32 * thread), .78 * uParty * smoothstep(0., 1.05, hot)); }   // a little blue against the warm lamp
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .245, .075) * (.35 + .75 * lamp), ink * .66);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(1., .86, ink);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float nap = 1. - saturate(dot(normal, normalize(vViewPosition))); reflectedLight.directDiffuse *= 1. + .3 * nap * nap; reflectedLight.directSpecular *= .34; }');
  };
  { const out = new T.Shape(); for (let i = 0; i <= 120; i++) { const r = rim(-Math.PI / 2 + (i / 120) * Math.PI); if (i) out.lineTo(r.x + r.nx * 0.03, -r.z - r.nz * 0.03); else out.moveTo(r.x, -r.z); }
    const g = new T.ShapeGeometry(out); g.rotateX(-Math.PI / 2); const p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, (p.getX(i) + FX) / (FX * 2), 1 - (p.getZ(i) + FZ) / (FZ + 4.15));
    const m = new T.Mesh(g, felt); m.receiveShadow = true; root.add(m); }

  // rail: a fat cushion and a slim roll below it, sewn together with piping, a seam every hand's width
  const smoothLine = (pts, n) => { const c = new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal'); return c.getPoints(n).map((p) => [p.x, p.y]); };
  const cushion = smoothLine([[-0.012, -0.03], [-0.004, 0.05], [0.028, 0.135], [0.095, 0.198], [0.19, 0.222], [0.285, 0.206], [0.362, 0.152], [0.4, 0.088], [0.404, 0.052]], 13), roll = smoothLine([[0.404, 0.052], [0.448, 0.022], [0.476, -0.05], [0.468, -0.14], [0.42, -0.2], [0.35, -0.215]], 6);
  const SEAMS = 13, stations = []; for (let i = 0; i < SEAMS; i++) for (const k of [0.0, 0.018, 0.055, 0.2, 0.4, 0.6, 0.8, 0.945, 0.982]) stations.push([(i + k) / SEAMS, i + k]); stations.push([1, SEAMS]);
  const oxblood = new T.Color(OXBLOOD), paint = (k) => [oxblood.r * k, oxblood.g * k, oxblood.b * k];
  for (const [line, lift] of [[cushion, 1], [roll, 0.4]]) hide.add(sheet(line.length - 1, stations.length - 1, (_, __, i, j) => {
    const [s, w] = stations[j], fromSeam = Math.abs(w - Math.round(w)) * 1.35, inside = w > 0.3 && w < SEAMS - 0.3 ? 1 : 0, pinch = inside * Math.exp(-((fromSeam / 0.045) ** 2)), puff = 1 + 0.035 * smooth(0, 0.6, fromSeam), k = i / (line.length - 1), dent = pinch * 0.03 * lift * Math.sin(Math.PI * clamp(k * 1.05)), [o, y] = line[i], p = along(s, o * 1, y * puff - dent);
    return [p.x, p.y, p.z, s * ROUND * 1.9, k * 1.1, ...paint(1 - 0.55 * pinch - 0.25 * Math.exp(-((1 - k) * 12)) * lift)];
  }, false));
  const around = (o, y, r, n = 96, sides = 5, from = 0, to = 1) => tube(Array.from({ length: n + 1 }, (_, i) => along(mix(from, to, i / n), o, y)), r, sides, { ends: false, uvLength: true });
  hide.add(around(0.414, 0.05, 0.02), null, 0x8a2433); hide.add(around(-0.008, 0.02, 0.016), null, 0x7a1c2b);
  for (const [o, y, tilt] of [[0.058, 0.181, 0.9], [0.336, 0.184, -0.75]]) for (let i = 0; i < 190; i++) { const s = (i + 0.5) / 190, a = along(s - 0.0013, o, y), b = along(s + 0.0013, o, y); a.y += 0.004; b.y += 0.004; hide.add(tube([a, b], 0.0075, 3, { ends: false }), null, 0xc79a68); }
  metal.add(around(-0.15, 0.002, 0.014, 110, 5), null, GOLD); metal.add(around(-0.205, 0.0, 0.007, 100, 4), null, GOLD);
  for (const s of [0, 1]) metal.add(sheet(19, 3, (_, v, i) => { const line = [...cushion, ...roll.slice(1)], [o, y] = line[Math.min(line.length - 1, i)], k = 1.05 + 0.03 * Math.sin(v * Math.PI), p = along(0, 0.2 + (o - 0.2) * k, y * k + 0.004); return [s ? -p.x : p.x, p.y, EDGE - 0.02 + v * 0.17, i / 19, v]; }, !!s), null, BRASS);

  // the dealer's edge: a rounded brass lip on dark lacquer. Then the apron with its inlay and the foot
  metal.add(sheet(7, 2, (u, v, i) => { const [z, y] = [[-2.63, -0.004], [-2.642, 0.012], [-2.665, 0.021], [-2.692, 0.02], [-2.714, 0.006], [-2.724, -0.02], [-2.724, -0.06], [-2.71, -0.085]][i]; return [mix(-5.2, 5.2, v), y, z, v * 10, u * 0.2]; }, true), null, BRASS);
  wooden.add(block(10.9, 1.15, 0.16), put(0, -0.65, -2.61), LACQUER);
  const apron = smoothLine([[0.42, -0.19], [0.42, -0.25], [0.35, -0.3], [0.33, -0.5], [0.33, -0.95], [0.36, -1.02], [0.33, -1.12], [0.05, -1.3], [-1.4, -1.45]], 16);
  wooden.add(sheet(16, 72, (u, v, i) => { const [o, y] = apron[i], p = along(v, o, y); return [p.x, p.y, p.z, v * 14, y]; }), null, LACQUER);
  metal.add(around(0.352, -0.36, 0.014, 80, 5), null, BRASS); metal.add(around(0.338, -0.92, 0.014, 80, 5), null, BRASS);
  for (let i = 0; i < 19; i++) for (const [d, h] of [[-0.0088, 0.14], [-0.0044, 0.27], [0, 0.42], [0.0044, 0.27], [0.0088, 0.14]]) { const s = (i + 0.5) / 19 + d, a = along(s, 0.338, -0.92), b = along(s, 0.342, -0.92 + h); metal.add(tube([a, b], 0.0125, 4, { ends: false }), null, BRASS); }
  wooden.add(lathe([[2.15, -4.2], [2.1, -4.0], [1.5, -3.8], [1.1, -3.2], [1.15, -2.3], [1.5, -1.7], [2.2, -1.3]], 28), put(0, 0, 0.2), LACQUER);

  // chips: vertex colour is the clay, the picture says where the pale spots and the creases are
  const [chipC, cp] = paper(256, 128); cp.fillStyle = 'rgb(0,235,0)'; cp.fillRect(0, 0, 256, 128);
  { cp.fillStyle = 'rgb(255,235,0)'; for (let i = 0; i < 6; i++) cp.fillRect(128 + ((i + 0.3) / 6) * 128, 0, 6.4, 128); const g = cp.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(0.16, 'rgba(0,0,0,0)'); g.addColorStop(0.84, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); cp.fillStyle = g; cp.fillRect(128, 0, 128, 128);
    cp.save(); cp.translate(64, 64); cp.fillStyle = 'rgb(255,235,0)'; for (let i = 0; i < 6; i++) { cp.save(); cp.rotate(((i + 0.45) / 6) * TAU); cp.fillRect(45, -7, 22, 14); cp.restore(); } cp.strokeStyle = 'rgb(255,235,0)'; cp.lineWidth = 2; cp.beginPath(); cp.arc(0, 0, 38, 0, TAU); cp.stroke(); cp.fillStyle = 'rgb(225,235,0)'; cp.beginPath(); cp.arc(0, 0, 27, 0, TAU); cp.fill(); cp.fillStyle = 'rgb(20,235,0)'; cp.beginPath(); cp.ellipse(0, 7, 11, 9, 0, 0, TAU); cp.fill(); for (const [x, y] of [[-14, -4], [-5, -11], [5, -11], [14, -4]]) { cp.beginPath(); cp.ellipse(x, y, 3.8, 5, x * 0.03, 0, TAU); cp.fill(); } cp.restore(); }
  const clay = lit(new T.MeshStandardMaterial({ vertexColors: true, map: print(chipC, { color: false }), roughness: 0.55, envMapIntensity: 0.9 }), { mirror: '.3' }), shade = clay.onBeforeCompile;
  clay.onBeforeCompile = (s) => { shade(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', 'vec3 spot = texture2D(map, vMapUv).rgb; diffuseColor.rgb = mix(vColor, vec3(.74, .63, .45), spot.r * .92) * spot.g;'); };
  clay.customProgramCacheKey = () => 'clay';
  const chips = soup(), CLAY = { red: 0xb5122c, green: 0x0c7a50, black: 0x1a1a20, blue: 0x1c3f9e, violet: 0x5a2788, gold: 0xc18a2c, rose: 0xd4577c };
  const chipSide = (r, h, seg, len = TAU, from = 0) => sheet(seg, 3, (u, _, i, j) => { const a = from + u * len, [k, y] = [[0.95, 0], [1, 0.18], [1, 0.82], [0.95, 1]][j]; return [Math.sin(a) * r * k, y * h, Math.cos(a) * r * k, 0.5 + ((a / TAU) % 1) * 0.5, [0.02, 0.2, 0.8, 0.98][j]]; });
  const chipTop = (r, h) => { const g = new T.CircleGeometry(r * 0.955, 22); g.rotateX(-Math.PI / 2); g.translate(0, h, 0); const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) * 0.5); return g; };
  const stackSide = chipSide(0.2, 0.062, 20), stackTop = chipTop(0.2, 0.062);
  for (const [x, z, n, c, mess] of [[-3.02, -1.5, 7, 'red', 0.012], [-3.5, -1.32, 5, 'green', 0.014], [-3.2, -0.98, 3, 'black', 0.02], [3.0, -1.02, 6, 'black', 0.012], [3.47, -1.2, 9, 'violet', 0.013], [3.3, -0.66, 4, 'gold', 0.02], [-3.72, -0.8, 1, 'gold', 0], [2.8, -0.5, 1, 'red', 0]]) for (let i = 0; i < n; i++) { const m = put(x + random(-mess, mess), 0.001 + i * 0.0635, z + random(-mess, mess), 0, random(TAU), 0); chips.add(stackSide, m, CLAY[c]); if (i === n - 1) chips.add(stackTop, m, CLAY[c]); }
  // the chip tray between the dealer's paws
  metal.add(block(1.2, 0.13, 0.35, 0.025), put(0, 0.012, -2.475), BRASS);
  const rowSide = chipSide(0.132, 0.041, 12, Math.PI * 1.1, Math.PI * 0.45); { const list = ['green', 'red', 'gold', 'violet', 'black', 'blue'], w = 1.12 / list.length; list.forEach((c, k) => { for (let i = 0; i < 4; i++) chips.add(rowSide, put(-0.56 + k * w + 0.012 + i * 0.0425, 0.085, -2.475, Math.PI / 2 + random(-0.25, 0.25), 0, -Math.PI / 2), CLAY[c]); if (k) metal.add(sheet(10, 1, (u, v) => { const a = Math.PI * u; return [-0.56 + k * w - 0.004 + v * 0.008, 0.08 + Math.sin(a) * 0.145, -2.475 + Math.cos(a) * 0.145]; }, true), null, GOLD); }); }
  chips.add(sheet(1, 1, (u, v) => [mix(-0.57, 0.57, u), 0.0835, mix(-2.31, -2.64, v), 0.004, 0.996]), null, 0x0b0a0c);     // dark cloth under the chips
  for (const x of [-0.585, 0.585]) metal.add(block(0.03, 0.27, 0.33, 0.012), put(x, 0.09, -2.475), BRASS);

  await new Promise((r) => setTimeout(r));
  // ---------------------------------------------------------------------------------------------------------------- the window and the walls
  const timber = soup(), trim = soup(), WALL = -7.5, HEAD = 7.62, SILL = -1.4, JAMB = 5.78;
  for (const s of [-1, 1]) {
    timber.add(block(0.4, 13, 0.5, 0.05), put(s * JAMB, 2.3, WALL + 0.02), WALNUT); timber.add(block(0.16, 13, 0.62, 0.05), put(s * (JAMB - 0.02), 2.3, WALL + 0.05), LACQUER); trim.add(rod([s * (JAMB - 0.21), SILL, WALL + 0.2], [s * (JAMB - 0.21), HEAD, WALL + 0.2], 0.022, 6), null, BRASS);
    // deco bars, only at the far side
    trim.add(block(0.05, 9.1, 0.07, 0.012), put(s * 4.62, 3.1, WALL - 0.06), BRASS); trim.add(block(0.028, 9.1, 0.05, 0.008), put(s * 4.74, 3.1, WALL - 0.06), BRASS);
    for (const y of [-0.55, -0.3, 0.2, 3.35, 3.85, 4.1]) trim.add(block(1.16, y === 0.2 || y === 3.35 ? 0.028 : 0.045, 0.06, 0.01), put(s * 5.2, y, WALL - 0.06), BRASS);
    trim.add(tube(Array.from({ length: 25 }, (_, i) => V(s * (5.57 - 0.93 * Math.sin((i / 24) * Math.PI / 2)), 1.78 + 1.55 * Math.cos((i / 24) * Math.PI / 2), WALL - 0.06)), 0.02, 5), null, BRASS);
    // panelling, damask in brass frames, a brass line along the chair rail
    timber.add(block(10.4, 4.85, 0.14), put(s * 11.15, -1.86, WALL + 0.02), WALNUT); timber.add(block(10.4, 0.17, 0.26, 0.06), put(s * 11.15, 0.62, WALL + 0.12), LACQUER); timber.add(block(10.4, 0.07, 0.18, 0.03), put(s * 11.15, 0.46, WALL + 0.1), WALNUT); trim.add(rod([s * 5.98, 0.725, WALL + 0.22], [s * 16.3, 0.725, WALL + 0.22], 0.016, 6), null, BRASS);
    for (let i = 0; i < 4; i++) { const x = s * (7.62 + i * 2.42); timber.add(block(1.86, 1.62, 0.1, 0.09), put(x, -0.62, WALL + 0.12), WALNUT); timber.add(block(1.5, 1.26, 0.1, 0.07), put(x, -0.62, WALL + 0.17), LACQUER); timber.add(block(1.86, 2.0, 0.1, 0.09), put(x, -2.75, WALL + 0.12), WALNUT);
      const a = 0.98, b = 1.02, c = 7.3, n = 0.17; trim.add(tube([[a - n, b], [a - n, b + n], [a, b + n], [a, c - n], [a - n, c - n], [a - n, c], [n - a, c], [n - a, c - n], [-a, c - n], [-a, b + n], [n - a, b + n], [n - a, b], [a - n, b]].flatMap(([u, v], k, l) => { const q = l[k + 1]; return q ? [V(x + u, v, WALL + 0.05), V(x + mix(u, q[0], 0.02), mix(v, q[1], 0.02), WALL + 0.05), V(x + mix(u, q[0], 0.98), mix(v, q[1], 0.98), WALL + 0.05)] : [V(x + u, v, WALL + 0.05)]; }), 0.021, 5, { ends: false }), null, BRASS); }
  }
  timber.add(block(12.3, 0.62, 0.66, 0.06), put(0, HEAD + 0.31, WALL + 0.06), WALNUT); timber.add(block(12.5, 0.12, 0.8, 0.05), put(0, HEAD + 0.06, WALL + 0.09), LACQUER); timber.add(block(33, 0.5, 0.7, 0.1), put(0, 8.75, WALL + 0.2), LACQUER); trim.add(rod([-6.2, HEAD + 0.13, WALL + 0.5], [6.2, HEAD + 0.13, WALL + 0.5], 0.02, 6), null, BRASS);
  timber.add(block(11.7, 0.13, 1.0, 0.045), put(0, SILL - 0.065, WALL + 0.28), 0x24100a); timber.add(block(11.7, 2.8, 0.3), put(0, SILL - 1.5, WALL + 0.1), LACQUER); trim.add(rod([-5.8, SILL - 0.03, WALL + 0.785], [5.8, SILL - 0.03, WALL + 0.785], 0.018, 6), null, BRASS);

  // damask: a pomegranate held by two curling leaves, in a pointed trellis, twice in a tile
  const [silkC, k] = paper(384, 576), PLUM = '#35101a', ROSE = '#54212c', TEA = '#71333a'; k.fillStyle = PLUM; k.fillRect(0, 0, 384, 576); k.lineCap = 'round';
  { const dots = (c, ...d) => { k.fillStyle = c; for (const [x, y, r] of d) { k.beginPath(); k.arc(x, y, r, 0, TAU); k.fill(); } };
    const bud = (c, w, t, y) => { k.fillStyle = c; k.beginPath(); k.moveTo(0, y - t); k.bezierCurveTo(w * 0.5, y - t * 0.62, w * 1.35, y + t * 0.1, 0, y + t * 0.6); k.bezierCurveTo(-w * 1.35, y + t * 0.1, -w * 0.5, y - t * 0.62, 0, y - t); k.fill(); };
    const curl = (c, w, s) => { k.strokeStyle = c; k.lineWidth = w; k.beginPath(); k.moveTo(0, 112); k.bezierCurveTo(s * 46, 108, s * 104, 74, s * 100, 8); k.bezierCurveTo(s * 96, -42, s * 46, -40, s * 50, -4); k.bezierCurveTo(s * 53, 16, s * 74, 12, s * 72, -5); k.moveTo(s * 98, 26); k.bezierCurveTo(s * 116, -34, s * 92, -92, s * 44, -104); k.bezierCurveTo(s * 20, -108, s * 16, -84, s * 32, -80); k.stroke(); };
    const flower = (x, y) => { k.save(); k.translate(x, y); for (const s of [-1, 1]) { curl(ROSE, 15, s); curl(TEA, 2.6, s); } bud(ROSE, 58, 104, 14); bud(PLUM, 46, 86, 14); bud(TEA, 32, 64, 15); bud(PLUM, 18, 40, 16); dots(TEA, [0, 14, 6], [0, -4, 4], [0, 28, 4]); dots(ROSE, [0, -112, 9], [-17, -101, 5.5], [17, -101, 5.5], [0, 128, 8], [0, 145, 5]); k.restore(); };
    const net = (x, y) => { k.save(); k.translate(x, y); for (const [w, c] of [[8, ROSE], [2.6, PLUM]]) { k.lineWidth = w; k.strokeStyle = c; for (const s of [-1, 1]) { k.beginPath(); k.moveTo(0, -282); k.bezierCurveTo(s * 30, -196, s * 180, -176, s * 184, 0); k.bezierCurveTo(s * 180, 176, s * 30, 196, 0, 282); k.stroke(); } } dots(TEA, [0, -266, 9], [0, 266, 9], [-184, 0, 7], [184, 0, 7]); k.restore(); };
    for (const [x, y] of [[192, 288], [0, 0], [384, 0], [0, 576], [384, 576]]) { net(x, y); flower(x, y); }
    for (let i = 0; i < 576; i += 3) { k.fillStyle = `rgba(0,0,0,${i % 2 ? 0.05 : 0.09})`; k.fillRect(0, i, 384, 1); } }
  const silk = soup(); for (const s of [-1, 1]) silk.add(sheet(1, 1, (u, v) => { const x = mix(5.9, 16.4, u), y = mix(0.6, 8.9, v); return [s * x, y, WALL, (x - 7.62) / 1.36 + 0.5, (y - 0.2) / 2.04]; }, s < 0));
  silk.mesh(lit(new T.MeshStandardMaterial({ map: print(silkC, { tile: [1, 1] }), roughness: 0.62, envMapIntensity: 0.7 })));

  // a carpet of deco fans, seen when you look down past the rail
  const [rugC, rg] = paper(256, 256); rg.fillStyle = '#2a0b14'; rg.fillRect(0, 0, 256, 256); const fan = (x, y) => { for (const [r, c] of [[126, '#0f3a35'], [112, '#2a0b14'], [104, '#8a5a24'], [98, '#2a0b14'], [74, '#5a1722'], [60, '#2a0b14'], [34, '#8a5a24'], [27, '#0f3a35']]) { rg.fillStyle = c; rg.beginPath(); rg.arc(x, y, r, Math.PI, 0); rg.fill(); } };
  for (let r = 0; r < 6; r++) for (let c = -1; c < 3; c++) fan(c * 256 + (r % 2 ? 128 : 0) + 0, r * 64 - 0);
  const rug = sheet(1, 1, (u, v) => [mix(-16, 16, u), -4.2, mix(14, WALL, v), u * 13, v * 9]); const rugMesh = new T.Mesh(rug, lit(new T.MeshStandardMaterial({ map: print(rugC, { tile: [1, 1] }), color: 0x7d7480, roughness: 0.95, envMapIntensity: 0.3 }))); rugMesh.receiveShadow = true; root.add(rugMesh);

  // four pictures: the founder, the house rule, and the ornaments of the last two years, may they rest in pieces
  const [artC, a2] = paper(1024, 320);
  { const g = a2; const ground = (x, c0, c1) => { const r = g.createRadialGradient(x + 128, 120, 10, x + 128, 150, 210); r.addColorStop(0, c0); r.addColorStop(1, c1); g.fillStyle = r; g.fillRect(x, 0, 256, 320); }; const oval = (x, y, rx, ry, c, t = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, t, 0, TAU); g.fill(); }; const shape = (c, ...p) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.closePath(); g.fill(); };
    ground(0, '#8a6034', '#20110b'); shape('#14120f', 18, 330, 26, 226, 128, 214, 230, 226, 238, 330); shape('#efe4cf', 96, 222, 104, 300, 128, 322, 152, 300, 160, 222); for (const s of [-1, 1]) shape('#a3202c', 128, 236, 128 + s * 26, 214, 128 + s * 38, 224, 128 + s * 40, 248, 128 + s * 24, 256, 128 + s * 10, 248, 128, 236); oval(128, 237, 8, 9, '#7c1420');
    for (const s of [-1, 1]) { shape('#14120f', 128 + s * 66, 160, 128 + s * 84, 96, 128 + s * 76, 72, 128 + s * 50, 74, 128 + s * 26, 104); shape('#8c5a4c', 128 + s * 62, 126, 128 + s * 74, 98, 128 + s * 69, 86, 128 + s * 56, 88, 128 + s * 44, 108); } oval(128, 160, 72, 62, '#17140f'); shape('#efe4cf', 128, 118, 118, 160, 92, 176, 88, 206, 128, 216, 168, 206, 164, 176, 138, 160, 128, 118);
    for (const s of [-1, 1]) { oval(128 + s * 32, 152, 16, 14, '#d79a2c'); oval(128 + s * 32, 153, 6, 11, '#0c0906'); oval(128 + s * 28, 147, 3, 3, '#fff3d8'); g.fillStyle = '#17140f'; g.fillRect(128 + s * 32 - 19, 134, 38, 9); } shape('#a65a56', 120, 176, 128, 172, 136, 176, 132, 184, 128, 186, 124, 184, 120, 176); g.strokeStyle = '#4a2f22'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(128, 186); g.quadraticCurveTo(118, 198, 106, 192); g.moveTo(128, 186); g.quadraticCurveTo(138, 198, 150, 192); g.stroke();
    shape('#f1eadc', 62, 104, 60, 50, 128, 46, 196, 50, 194, 104, 128, 84, 62, 104); shape('#16181f', 60, 104, 128, 78, 196, 104, 128, 128, 60, 104); g.strokeStyle = '#d9a441'; g.lineWidth = 5; g.beginPath(); g.moveTo(66, 98); g.quadraticCurveTo(128, 72, 190, 98); g.stroke(); oval(128, 70, 9, 10, '#d9a441');
    const relic = (dx, glint, body, deep, edge, year) => { g.save(); g.translate(dx, 0); g.beginPath(); g.rect(256, 0, 256, 320); g.clip(); ground(256, '#6d5136', '#17100c'); shape('#3b1420', 262, 330, 268, 262, 384, 258, 500, 262, 506, 330); shape('#571f2e', 276, 300, 300, 254, 384, 252, 468, 254, 492, 300, 384, 322, 276, 300); oval(384, 274, 62, 12, 'rgba(10,2,4,.65)'); { const r = g.createRadialGradient(360, 172, 6, 384, 200, 82); r.addColorStop(0, glint); r.addColorStop(0.22, body); r.addColorStop(0.75, deep); r.addColorStop(1, edge); g.fillStyle = r; g.beginPath(); g.arc(384, 200, 72, 0, TAU); g.fill(); } g.strokeStyle = '#d9a441'; g.lineWidth = 4; g.beginPath(); g.ellipse(384, 200, 71, 15, 0, 0.1, Math.PI - 0.1); g.stroke(); oval(360, 166, 12, 8, 'rgba(255,240,225,.85)', -0.6); g.fillStyle = '#d9a441'; g.fillRect(370, 116, 28, 18); g.strokeStyle = '#d9a441'; g.lineWidth = 4; g.beginPath(); g.arc(384, 107, 9, 0, TAU); g.stroke();
    g.fillStyle = '#0b0a0c'; g.save(); g.translate(512, 320); g.rotate(-Math.PI / 4); g.fillRect(-120, -74, 240, 26); g.restore(); g.fillStyle = '#c9963f'; g.fillRect(352, 292, 64, 20); g.fillStyle = '#2a1408'; g.font = '19px "League Gothic", sans-serif'; g.textAlign = 'center'; g.fillText(year, 384, 309); g.restore(); };
    relic(0, '#ff8a76', '#d3182c', '#7c0a18', '#3f050d', '2025'); relic(512, '#b8f2e6', '#138f84', '#07504a', '#032522', '2024');
    { const r = g.createLinearGradient(512, 0, 768, 320); r.addColorStop(0, '#174a38'); r.addColorStop(1, '#0a261c'); g.fillStyle = r; g.fillRect(512, 0, 256, 320); g.strokeStyle = g.fillStyle = '#dcae58'; for (const [m, w] of [[14, 4], [22, 1.6]]) { g.lineWidth = w; g.beginPath(); for (const [x, y] of [[m + 14, m], [256 - m - 14, m], [256 - m - 14, m + 14], [256 - m, m + 14], [256 - m, 306 - m], [256 - m - 14, 306 - m], [256 - m - 14, 320 - m], [m + 14, 320 - m], [m + 14, 306 - m], [m, 306 - m], [m, m + 14], [m + 14, m + 14]]) g.lineTo(512 + x, y); g.closePath(); g.stroke(); }
      g.font = '84px "League Gothic", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.fillText('THE CAT', 640, 112); g.font = '46px "League Gothic", "Arial Narrow", sans-serif'; g.fillText('ALWAYS', 640, 166); g.font = '96px "League Gothic", "Arial Narrow", sans-serif'; g.fillText('WINS', 640, 254); g.lineWidth = 2.4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(640 + s * 54, 150); g.lineTo(640 + s * 92, 150); g.stroke(); } oval(640, 279, 7, 5.5, '#dcae58'); for (const [x, y] of [[-9, -4], [-3.5, -9], [3.5, -9], [9, -4]]) oval(640 + x, 279 + y, 2.4, 3, '#dcae58'); }
    g.globalAlpha = 0.10; for (let i = 0; i < 1300; i++) { g.strokeStyle = random() < 0.5 ? '#000' : '#ffe9c4'; g.lineWidth = random(0.5, 1.4); const x = random(1024), y = random(320), t = random(TAU); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * 9, y + Math.sin(t) * 9); g.stroke(); } g.globalAlpha = 1; }
  const art = soup(), PW = 0.58, PH = 0.735, PY = 2.34; for (const [i, x] of [-7.62, 7.62, -10.04, 10.04].entries()) { art.add(sheet(1, 1, (u, v) => [x + (u * 2 - 1) * PW, PY + (v * 2 - 1) * PH, WALL + 0.1, (i + u) / 4, v]));
    const line = [[0, 0.02], [0.012, 0.045], [0.05, 0.05], [0.07, 0.085], [0.12, 0.09], [0.15, 0.06], [0.165, 0]]; for (const [ax, sx, sy] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [1, 0, -1]]) trim.add(sheet(6, 1, (u, v, i) => { const [o, h] = line[i], e = v * 2 - 1; return ax ? [x + e * (PW + o), PY + sy * (PH + o), WALL + 0.08 + h, u, v * 2] : [x + sx * (PW + o), PY + e * (PH + o), WALL + 0.08 + h, u, v * 2]; }, ax ? sy > 0 : sx < 0), null, GOLD); }
  art.mesh(lit(new T.MeshStandardMaterial({ map: print(artC), roughness: 0.55, envMapIntensity: 0.6 })));

  // brass wall lamps with a milky glass tulip
  const LAMP = V(7.62, 4.52, WALL + 0.62), milk = soup();
  for (const [x, far] of [[-LAMP.x, 0], [LAMP.x, 0], [-12.46, 1], [12.46, 1]]) { const y = LAMP.y, z = LAMP.z, n = far ? 0.5 : 1;
    trim.add(new T.CylinderGeometry(0.2, 0.22, 0.05, 24 * n).rotateX(Math.PI / 2), put(x, y - 0.3, WALL + 0.06), BRASS); trim.add(ball(0.075, 14 * n, 10 * n), put(x, y - 0.3, WALL + 0.1), GOLD); trim.add(tube(curve([[x, y - 0.3, WALL + 0.08], [x, y - 0.42, WALL + 0.32], [x, y - 0.36, z - 0.05], [x, y - 0.12, z]], 14 * n), 0.026, 7 - far * 2), null, BRASS); trim.add(lathe([[0, -0.16], [0.05, -0.15], [0.07, -0.1], [0.12, -0.06], [0.15, 0.02], [0.13, 0.05]], 20 * n), put(x, y, z), BRASS); trim.add(ball(0.04, 10 * n, 8 * n), put(x, y - 0.18, z), GOLD);
    milk.add(lathe([[0.1, 0.0], [0.17, 0.08], [0.225, 0.22], [0.235, 0.38], [0.255, 0.52], [0.32, 0.64], [0.31, 0.645], [0.24, 0.53], [0.2, 0.3]], 28 * n), put(x, y, z)); }
  const shadeGlass = new T.MeshStandardMaterial({ color: 0xd9c9ae, roughness: 0.35, emissive: 0xff9a45, emissiveIntensity: 0, side: T.DoubleSide, envMapIntensity: 0.8 });
  shadeGlass.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvUp = (position.y - ${LAMP.y.toFixed(2)}) / .64;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <emissivemap_fragment>', 'float heart = exp(-(vUp - .42) * (vUp - .42) * 4.41); float across = saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance *= .16 + .95 * heart * (.35 + .65 * across * across); totalEmissiveRadiance = mix(totalEmissiveRadiance, totalEmissiveRadiance.r * vec3(1., .72, .40), heart * .6 * across);'); };
  milk.mesh(shadeGlass);

  // ---------------------------------------------------------------------------------------------------------------- velvet
  const velvet = lit(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.9, sheen: 1, sheenRoughness: 0.38, sheenColor: new T.Color(0x63c793), side: T.DoubleSide, envMapIntensity: 0.5 }), { more: 'totalEmissiveRadiance += diffuseColor.rgb * uHouse * vec3(.27, .22, .15);', last: 'outgoingLight *= mix(.25, 1., smoothstep(.02, .16, abs(dot(normalize(normal), normalize(vViewPosition)))));' });   // the last line: a fold goes dark where it turns away, otherwise its edge sparkles
  const cloth = soup(), TIE = 1.3, TOP = 7.8, DOWN = -4.1, green = new T.Color(0x13603f), braid = new T.Color(0x54431c);
  for (const s of [-1, 1]) {
    cloth.add(sheet(62, 36, (u, v, i) => {
      const y = mix(TOP, DOWN, v), fall = clamp((TOP - y) / (TOP - TIE)), hug = Math.exp(-(((y - TIE) / 0.5) ** 2)), swell = Math.exp(-(((y - TIE - 0.8) / 0.62) ** 2)), low = smooth(0, 3.4, TIE - y);
      const a = y > TIE ? mix(3.44, 5.36, Math.pow(fall, 2.6)) : mix(5.36, 4.95, low), b = 6.42 - 0.24 * hug, mid = Math.sin(Math.PI * u), n = u * 5.6 + 0.13 * Math.sin(y * 0.5 + u * 6 + s) + 0.25 * u * u, ph = n * TAU;
      const deep = mix(0.235, 0.085, hug) * (0.72 + 0.28 * Math.sin(u * 17 + 1.1 + s)) * mix(0.55, 1, smooth(0, 0.14, v)), x = mix(a, b, u) + Math.cos(ph) * deep * 0.16, z = WALL + 0.62 + deep * Math.sin(ph) + hug * 0.15 * mid + swell * 0.2 * mid;
      const c = i < 2 ? braid : green, k = 0.42 + 0.62 * smooth(-1, 0.9, Math.sin(ph)) * (1 - 0.25 * hug);
      return [s * x, y, z, u, v, c.r * k, c.g * k, c.b * k];
    }, s > 0));
    // brass band, rosette and tassel
    trim.add(tube(curve([[s * 6.25, TIE + 0.34, WALL + 0.34], [s * 6.2, TIE + 0.18, WALL + 0.72], [s * 5.86, TIE - 0.02, WALL + 0.92], [s * 5.5, TIE - 0.08, WALL + 0.86], [s * 5.27, TIE + 0.02, WALL + 0.58], [s * 5.3, TIE + 0.12, WALL + 0.3]], 26), (t) => 0.05 + 0.012 * Math.sin(t * 95), 8), null, GOLD);
    trim.add(lathe([[0.15, 0], [0.15, 0.03], [0.11, 0.05], [0.09, 0.05], [0.06, 0.09], [0, 0.105]], 22), put(s * 6.24, TIE + 0.32, WALL + 0.62, Math.PI / 2), BRASS);
    trim.add(lathe([[0.03, -0.62], [0.098, -0.6], [0.085, -0.38], [0.055, -0.22], [0.07, -0.19], [0.05, -0.15], [0.07, -0.1], [0.045, -0.04], [0.012, 0], [0.01, 0.16]], 14), put(s * 5.62, TIE - 0.12, WALL + 0.96), GOLD);
  }
  // red velvet bows where the garland is tied up
  const claret = new T.Color(0x9c1226), bow = (x, y, z, k) => {
    const c = (d) => [claret.r * d, claret.g * d, claret.b * d];
    for (const s of [-1, 1]) {
      cloth.add(sheet(12, 6, (u, v) => { const a = u * TAU, w = (v - 0.5), r = Math.sin(a / 2), px2 = Math.sin(a) * 0.13 * r, len = (1 - Math.cos(a)) * 0.19; return [x + s * k * (len + 0.02), y + k * (px2 * 1.35 + len * 0.26 + w * 0.04), z + k * (0.05 + w * mix(0.1, 0.3, r) + 0.05 * Math.sin(a)), u, v, ...c(0.55 + 0.45 * Math.abs(Math.cos(a / 2)) + 0.2 * w)]; }));
      cloth.add(sheet(3, 9, (u, v) => { const w = (u - 0.5) * mix(0.07, 0.19, v); return [x + s * k * (0.03 + v * 0.19 + 0.03 * Math.sin(v * 5)) + w * k, y - k * (v * 0.62 + (u === 0 || u === 1 ? 0 : v > 0.99 ? -0.07 : 0)), z + k * (0.06 + 0.05 * Math.sin(v * 7 + s)), u, v, ...c(0.7 + 0.3 * Math.cos(v * 7 + s))]; }));
    }
    cloth.add(ball(0.07 * k, 10, 8), put(x, y, z + 0.09 * k, 0, 0, 0, 1, 1.15, 0.8), 0xa8152a);
  };

  // ---------------------------------------------------------------------------------------------------------------- the garland
  const needles = soup(), sugar = soup(), bulbs = [], GZ = WALL + 1.02;
  const swag = (x0, y0, x1, y1, drop, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return V(mix(x0, x1, t), mix(y0, y1, t) - drop * 4 * t * (1 - t), GZ + 0.05 * Math.sin(t * 11)); });
  const strands = [swag(-6.15, 7.42, -2.12, 7.5, 1.2), swag(-2.12, 7.5, 2.12, 7.5, 0.42), swag(2.12, 7.5, 6.15, 7.42, 1.2)];
  for (const s of [-1, 1]) strands.push(Array.from({ length: 31 }, (_, i) => { const t = i / 30; return V(s * (6.2 + 0.09 * Math.sin(t * 6)), 7.42 - t * 3.7, GZ + 0.02 + 0.05 * Math.sin(t * 9)); }));
  { const P = [], N = [], C = [], dark = new T.Color(0x0f3a23), mid = new T.Color(0x2b7a47), pale = new T.Color(0x86b886), t = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0), q = V(0, 0, 0), w = V(0, 0, 0); let next = 0;
    for (const [id, line] of strands.entries()) {
      const c = new T.CatmullRomCurve3(line), len = c.getLength(), n = Math.round(len * 330), beads = c.getSpacedPoints(160); needles.add(tube(c.getSpacedPoints(Math.round(len * 5)), 0.045, 5), null, 0x07180f);
      for (let i = 0; i < n; i++) {
        const u = Math.min(1, (i + random()) / n), at = Math.min(159, Math.floor(u * 160)); q.lerpVectors(beads[at], beads[at + 1], u * 160 - at); t.subVectors(beads[at + 1], beads[at]).normalize(); a.set(0, 0, 1).addScaledVector(t, -t.z).normalize(); b.crossVectors(t, a); const e = random(TAU), out = random(0.75, 1), way = random() < 0.5 ? -1 : 1;
        d.copy(a).multiplyScalar(Math.cos(e)).addScaledVector(b, Math.sin(e)).multiplyScalar(out).addScaledVector(t, way * random(0.35, 0.95)).normalize(); const l = random(0.15, 0.30) * (u > 0.94 && id > 2 ? 0.7 : 1); w.crossVectors(d, V(0.2, 0.3, 1)).normalize().multiplyScalar(0.0145);
        P.push(q.x - w.x, q.y - w.y, q.z - w.z, q.x + w.x, q.y + w.y, q.z + w.z, q.x + d.x * l, q.y + d.y * l, q.z + d.z * l); const m = random() < 0.16 ? pale : mid, k = random(0.7, 1.25); for (let v = 0; v < 3; v++) { N.push(d.x * 0.6, d.y * 0.6 + 0.25, d.z * 0.6 + 0.5); const h = v < 2 ? dark : m; C.push(h.r * k, h.g * k, h.b * k); }
      }
      for (let s = 0.12; s < len; s += random(0.3, 0.44)) { c.getPointAt(s / len, q); bulbs.push(q.x + random(-0.12, 0.12), q.y + random(-0.13, 0.1), q.z + random(0.13, 0.2)); }
      for (let s = random(0.4, 0.8); s < len - 0.2; s += random(0.75, 1.15)) { c.getPointAt(s / len, q); const r = random(0.085, 0.125), g = next++ % 3 === 1; (g ? trim : sugar).add(ball(r, 12, 8), put(q.x + random(-0.05, 0.05), q.y - 0.12, q.z + 0.12), g ? GOLD : 0xb00d22); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); needles.add(g);
    needles.mesh(lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide, envMapIntensity: 0.8 }))); }
  for (const s of [-1, 1]) { bow(s * 2.12, 7.52, GZ + 0.1, 1.15); bow(s * 6.17, 7.45, GZ + 0.1, 1.3); }
  cloth.mesh(velvet);

  // soft sprites: the tiny bulbs of the garland and the dust under the lamp
  const sprites = (at, more, material) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); for (const [n, [a, k]] of Object.entries(more)) g.setAttribute(n, new T.Float32BufferAttribute(a, k)); const m = new T.Points(g, material); m.frustumCulled = false; root.add(m); return m; };
  const shine = (o) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, ...o });
  sprites(bulbs, { aSeed: [bulbs.filter((_, i) => i % 3 === 0).map(() => random()), 1] }, shine({ uniforms: { uTime: U.time, uPx: U.px, uHouse: U.house },
    vertexShader: 'attribute float aSeed; uniform float uTime, uPx, uHouse; varying float vK; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float t = .74 + .26 * sin(uTime * (.9 + aSeed * 1.5) + aSeed * 40.); t *= 1. - .6 * smoothstep(.9, 1., sin(uTime * (.4 + aSeed * .3) + aSeed * 91.)); vK = t * uHouse; gl_PointSize = .74 * uPx * projectionMatrix[1][1] / gl_Position.w; }',
    fragmentShader: 'varying float vK; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1. || vK < .004) discard; float fade = 1. - r; gl_FragColor = vec4((vec3(1., .50, .16) * exp(-r * 8.) * .42 * fade + vec3(1., .84, .56) * exp(-r * 95.) * 1.5) * vK, 1.); }' }));

  await new Promise((r) => setTimeout(r));
  // ---------------------------------------------------------------------------------------------------------------- the neon sign
  const sign = new T.Group(); sign.position.set(0, 5.2, -6.4); root.add(sign);
  const glass = soup(), rack = soup(), lines = Array.from({ length: 9 }, () => []), INK = 0x08080b, IRON = 0x1d1916;
  const mark = (g, fn) => { const uv = g.attributes.uv, d = []; for (let i = 0; i < uv.count; i++) d.push(...fn(uv.getY(i))); g.setAttribute('color', new T.Float32BufferAttribute(d, 3)); return g; };   // letter (and after the point how far it is to the end of the glass), place along the tube, hue
  const endOf = {};
  for (const s of STROKES) {
    const teal = s.name === 'tail', r = teal ? 0.037 : TUBE, key = []; for (let i = 0; i < s.p.length; i += 3) key.push(V(s.p[i] / 200, s.p[i + 1] / 200, (s.p[i + 2] / 10 - 0.5) * TUBE * 2.05));
    const c = new T.CatmullRomCurve3(key, false, 'centripetal'), line = c.getSpacedPoints(Math.ceil(c.getLength() / (teal ? 0.12 : 0.05))), n = line.length, slotAt = (v) => { let l = s.from[0][1]; for (const [at, w] of s.from) if (v >= at) l = w; return l; };
    const turn = (p, q) => { const t = p.clone().sub(q).normalize(), R = 0.062; return [28, 58, 90].map((g) => { const a = (g * Math.PI) / 180; return p.clone().addScaledVector(t, Math.sin(a) * R).add(V(0, 0, (Math.cos(a) - 1) * R)); }); };   // glass bends back at both ends, where the wire goes in
    const head = turn(line[0], line[1]).reverse(), foot = turn(line[n - 1], line[n - 2]);
    const whole = [...head, ...line, ...foot], long = whole.reduce((l, p, i) => (i ? l + p.distanceTo(whole[i - 1]) : 0), 0); glass.add(mark(tube(whole, r, 8), (v) => [slotAt(v) + Math.min(0.45, Math.min(v, 1 - v) * long), v, teal ? 1 : 0])); endOf[s.name] = [head[0], foot[2]];
    for (const e of [head[0], foot[2]]) rack.add(tube([V(e.x, e.y, e.z), V(e.x, e.y, e.z - 0.13)], r * 0.96, 8), null, INK);
    let run = null, slot = -1; line.forEach((p, i) => { const l = slotAt(i / (n - 1)); if (l !== slot) { if (run) run.push(p); run = [p]; lines[l].push(run); slot = l; } else run.push(p); });
    for (let i = Math.round(n * 0.16); i < n - 4; i += Math.round((teal ? 1.3 : 0.8) / (teal ? 0.12 : 0.05))) glass.add(mark(tube([line[i].clone().add(V(0, 0, -r * 0.6)), V(line[i].x, line[i].y, -0.27)], 0.02, 6), () => [11.4, 0, 0]));                 // clear glass posts
  }
  const soften = (q, r) => { const o = [q[0]]; for (let i = 1; i < q.length - 1; i++) { const a = q[i - 1], b = q[i], c = q[i + 1], la = b.distanceTo(a), lc = b.distanceTo(c), p0 = b.clone().lerp(a, Math.min(r / la, 0.46)), p2 = b.clone().lerp(c, Math.min(r / lc, 0.46)); for (const t of [0, 0.33, 0.67, 1]) o.push(p0.clone().lerp(b, t).lerp(b.clone().lerp(p2, t), t)); } o.push(q[q.length - 1]); return o; };
  { let x = -1.965; const W2 = 0.226, H2 = 0.192, Y2 = -0.426; for (const ch of 'FRIENDS ONLY') { const [w, ...strokes] = CAPS[ch]; for (const q of strokes) { const pts = []; for (let i = 0; i < q.length; i += 2) pts.push(V(x + (q[i] + q[i + 1] * 0.22) * W2, Y2 + q[i + 1] * H2, 0)); const line = soften(pts, 0.03); glass.add(mark(tube(line, 0.0165, 5), () => [8.4, 0, 1])); lines[8].push(line); } x += (w + 0.46) * W2; } }
  // it hangs from one slim brass rail above the word: short hangers to the tall letters, two thin chains up to the lintel, a wire
  { const Y = 1.40, GILT = 0x5e4524; rack.add(rod([-2.62, Y, -0.2], [2.56, Y, -0.2], 0.02, 8), null, GILT); for (const x of [-2.62, 2.56]) rack.add(ball(0.045, 10, 8), put(x, Y, -0.2), GILT);
    for (const [x, y] of [[-1.78, 1.2], [0.46, 1.22], [1.06, 1.22], [2.05, 1.2]]) rack.add(rod([x, Y, -0.2], [x, y, -0.09], 0.0085, 5), null, GILT);
    const link = new T.TorusGeometry(0.034, 0.009, 3, 8); for (const x of [-2.2, 2.2]) for (let i = 0; i < 20; i++) rack.add(link, put(x, Y + 0.05 + i * 0.084, -0.2, 0, i % 2 ? Math.PI / 2 : 0.25, 0, 1, 1.62, 1), GILT);
    rack.add(tube(curve([[endOf.s[0].x, endOf.s[0].y, -0.16], [2.86, 0.72, -0.2], [2.78, 1.1, -0.22], [2.5, 1.38, -0.22]], 16), 0.012, 5), null, INK); }
  rack.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.9, envMapIntensity: 1.5 }), { parent: sign });

  const tubes = glass.mesh(new T.MeshStandardMaterial({ color: 0xc9c0b6, roughness: 0.14, envMapIntensity: 1.7 }), { parent: sign });
  tubes.geometry.setAttribute('aTube', tubes.geometry.attributes.color); tubes.geometry.deleteAttribute('color');
  tubes.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uOn: U.on, uSweep: U.sweep });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTube; uniform float uOn[13]; uniform float uSweep; varying float vOn, vHue, vEnd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nint slot = int(floor(aTube.x + .001)); vEnd = aTube.x - float(slot); vOn = uOn[slot]; if (slot == 7) vOn *= smoothstep(aTube.y - .02, aTube.y + .06, uSweep); vHue = aTube.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn, vHue, vEnd;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float face = saturate(dot(normal, normalize(vViewPosition))), k = saturate(vOn), hotness = smoothstep(.38, .96, face) * smoothstep(.45, 1., vOn);
        vec3 skin = mix(vec3(1., .085, .20), vec3(.02, .80, .70), vHue), heart = mix(vec3(1., .885, .84), vec3(.84, 1., .97), vHue);
        vec3 burning = mix(skin * (.62 + .38 * face), heart, hotness); float black = smoothstep(.130, .119, vEnd);                        // the last bit of every tube is painted black, as sign makers do
        gl_FragColor.rgb = mix(mix(gl_FragColor.rgb * (1. - .8 * k), burning * (.35 + .65 * k), smoothstep(0., .55, k)), gl_FragColor.rgb * .10, black); }`);
  };

  // glow: the same centre lines painted as soft light, one patch for each letter, so every letter glows on its own
  const [haloC, h] = paper(1024, 512), KH = 60, REACH = 0.66; h.fillStyle = '#000'; h.fillRect(0, 0, 1024, 512); h.globalCompositeOperation = 'lighter'; h.lineCap = h.lineJoin = 'round'; h.strokeStyle = '#fff';
  let hx = 2, hy = 2, row = 0; const cell = (w, d) => { if (hx + w > 1022) { hx = 2; hy += row + 4; row = 0; } const c = [hx, hy, w, d]; hx += w + 4; row = Math.max(row, d); return c; };
  const patchwork = () => ({ P: [], UV: [], G: [], A: [], I: [] }), patch = (q, c, x0, y0, x1, y1, z, slot, rgb, sweep = false) => { const b = q.P.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { q.P.push(mix(x0, x1, u), mix(y0, y1, v), z); q.UV.push((c[0] + u * c[2]) / 1024, 1 - (c[1] + (1 - v) * c[3]) / 512); q.G.push(...rgb, slot); q.A.push(sweep ? 1 - u : -1); } q.I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const RED = [1, 0.075, 0.155], TEAL = [0.03, 0.82, 0.70], letters = patchwork(), haze = patchwork();
  lines.forEach((runs, slot) => {
    const all = runs.flat(), thin = runs.map((q) => q.filter((_, i) => i % 3 === 0 || i === q.length - 1)), r = slot === 8 ? 0.017 : slot === 7 ? 0.037 : TUBE, reach = slot === 8 ? 0.34 : slot === 7 ? 0.5 : REACH, x0 = Math.min(...all.map((p) => p.x)) - reach - r, x1 = Math.max(...all.map((p) => p.x)) + reach + r, y0 = Math.min(...all.map((p) => p.y)) - reach - r, y1 = Math.max(...all.map((p) => p.y)) + reach + r, c = cell(Math.ceil((x1 - x0) * KH), Math.ceil((y1 - y0) * KH));
    const light = (d) => (0.52 * Math.exp(-d / (slot === 8 ? 0.028 : 0.05)) + 0.30 * Math.exp(-d / (slot === 8 ? 0.08 : 0.15)) + 0.10 * (1 - d / reach)) * smooth(reach, reach * 0.55, d), n = 24; let sum = 0;
    h.save(); h.beginPath(); h.rect(...c); h.clip(); h.beginPath(); for (const run of thin) run.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](c[0] + (p.x - x0) * KH, c[1] + (y1 - p.y) * KH));
    for (let i = 0; i <= n; i++) { const d = reach * Math.pow(1 - i / n, 1.7), v = light(d) * (slot > 6 ? 0.92 : 1); h.globalAlpha = Math.max(0, v - sum); sum = Math.max(sum, v); h.lineWidth = (r * 0.9 + d) * 2 * KH; h.stroke(); } h.restore();
    patch(letters, c, x0, y0, x1, y1, 0.122, slot, slot > 6 ? TEAL : RED, slot === 7);
  });
  const spot = cell(126, 126); { const g = h.createRadialGradient(spot[0] + 63, spot[1] + 63, 0, spot[0] + 63, spot[1] + 63, 62); for (let i = 0; i <= 16; i++) { const t = i / 16, v = Math.round(255 * (1 - t * t) ** 2.4); g.addColorStop(t, `rgb(${v},${v},${v})`); } h.globalAlpha = 1; h.fillStyle = g; h.fillRect(...spot); }
  const glowMaterial = (power, gain, hot) => shine({ uniforms: { map: { value: haloT }, uOn: U.on, uSweep: U.sweep, uShape: { value: V(power, gain, hot) } },
    vertexShader: 'attribute vec4 aGlow; attribute float aAlong; uniform float uOn[13]; varying vec2 vUv; varying vec3 vGlow; varying float vAlong; void main() { vUv = uv; vGlow = aGlow.rgb * uOn[int(aGlow.a + .5)]; vAlong = aAlong; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform float uSweep; uniform vec3 uShape; varying vec2 vUv; varying vec3 vGlow; varying float vAlong; void main() { float g = texture2D(map, vUv).r; vec3 c = vGlow * pow(g, uShape.x) * uShape.y; c += dot(vGlow, vec3(.6, .5, .4)) * vec3(.9, .55, .5) * g * g * g * uShape.z; float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) / 255.; gl_FragColor = vec4(c * smoothstep(vAlong - .12, vAlong + .04, uSweep) + grain * step(.004, c.r + c.g), 1.); }' });
  const haloT = print(haloC, { color: false, sharp: 1 });
  const patches = (q) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.UV, 2)); g.setAttribute('aGlow', new T.Float32BufferAttribute(q.G, 4)); g.setAttribute('aAlong', new T.Float32BufferAttribute(q.A, 1)); g.setIndex(q.I); return g; };
  const halo = new T.Mesh(patches(letters), glowMaterial(1, 0.74, 0.30)); halo.renderOrder = 6; sign.add(halo);
  const veil = new T.Mesh(halo.geometry, glowMaterial(1, 1, 0)); veil.position.z = -0.42; veil.renderOrder = 4; sign.add(veil);
  Object.assign(veil.material, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, fragmentShader: 'uniform sampler2D map; uniform float uSweep; varying vec2 vUv; varying vec3 vGlow; varying float vAlong; void main() { float g = texture2D(map, vUv).r, on = clamp(max(vGlow.r, vGlow.g), 0., 1.) * smoothstep(vAlong - .12, vAlong + .04, uSweep), a = 1. - exp(-g * 9.); gl_FragColor = vec4(vGlow * (.62 * g + .10 * a) * on, a * .80 * on); }' });
  const mirrored = new T.Mesh(halo.geometry, glowMaterial(2.1, 0.17, 0)); mirrored.position.set(0.03, -0.05, -2.45); mirrored.renderOrder = 2; sign.add(mirrored);          // the sign again, faint, in the window glass
  patch(haze, spot, -4.6, 3.1, 4.6, 7.9, WALL + 0.12, 9, RED.map((v) => v * 0.26)); patch(haze, spot, -3.4, 3.7, 3.4, 5.5, WALL + 0.13, 10, TEAL.map((v) => v * 0.09));
  for (const x of [-7.62, 7.62, -12.46, 12.46]) patch(haze, spot, x - 1.7, 3.3, x + 1.7, 6.7, WALL + 0.9, 12, [0.34, 0.165, 0.06]);
  const mist = new T.Mesh(patches(haze), glowMaterial(1, 1, 0)); mist.renderOrder = 3; root.add(mist);

  // ---------------------------------------------------------------------------------------------------------------- how the sign comes on and goes out
  // a cold tube: a flash, darkness, a better flash, a buzz, then it holds
  const strike = (t) => (t < 0 ? 0 : t < 0.05 ? 0.85 : t < 0.13 ? 0.03 : t < 0.18 ? 0.5 : t < 0.30 ? 0.05 : t < 0.36 ? 1.05 : t < 0.42 ? 0.2 : 1 + 0.12 * Math.exp(-(t - 0.42) * 6) * Math.sin(t * 95));
  const STUTTER = 3, shy = (t) => (t < 0.62 ? 1 : t < 0.70 ? 0.08 : t < 0.75 ? 0.9 : t < 0.98 ? 0.04 : t < 1.02 ? 0.7 : t < 1.12 ? 0.08 : 1);              // the second l needs one more try
  const START = [0, 0.15, 0.29, 0.44, 0.60, 0.80, 0.90, 1.05, 1.26], END = [0.22, 0.46, 0.55, 1, 0.74, 0.3, 0.12, 0.4, 0.05], PART = [0.26, 0.15, 0.14, 0.14, 0.2, 0.03, 0.08];
  const power = { from: 0, to: 1, t: 9, sec: 1, way: 'fade' }, level = new Float32Array(9).fill(1); let hum = 6, humT = 9;
  function setSign(k, sec = 2.2) { const was = power.t >= power.sec ? power.to : mix(power.from, power.to, power.t / power.sec); Object.assign(power, { from: was, to: k, t: 0, sec: Math.max(sec, 0.001), way: sec < 0.05 ? 'cut' : k > 0.3 && was < 0.15 ? 'strike' : k < 0.1 && was > 0.3 ? 'die' : 'fade' }); if (power.way === 'cut') { level.fill(k); U.sweep.value = 1.2; } }
  function runSign(dt) {
    power.t += dt; const { t, sec, to, from, way } = power, pace = clamp(1.95 / sec, 0.6, 3), p = t * pace; let red = 0;
    if (way !== 'die' && to > 0.9 && t > sec + 1) { hum -= dt; if (hum < 0) { hum = 7 + random(7); humT = 0; } } humT += dt;
    for (let i = 0; i < 9; i++) {
      let want = to; if (way === 'strike') { want = to * strike(p - START[i]); if (i === STUTTER) want *= shy(p - START[i]); } else if (way === 'die') { const e = END[i] * sec; want = t > e ? 0 : from * (t > e - 0.16 * sec - 0.05 && Math.sin(t * 70 + i * 2.1) > -0.1 ? 0.35 : 1 - 0.25 * (t / sec)); } else if (way === 'fade') want = mix(from, to, smooth(0, sec, t));
      if (i === STUTTER && humT < 0.24 && to > 0.9) want *= humT < 0.05 ? 0.3 : humT < 0.10 ? 1 : humT < 0.17 ? 0.45 : 0.9;
      level[i] += (want - level[i]) * (1 - Math.exp(-dt * (want > level[i] ? 70 : 26))); U.on.value[i] = level[i] < 0.004 ? 0 : level[i] * (1 + 0.012 * Math.sin(clock * 61 + i * 1.7)); if (i < 7) red += PART[i] * level[i];
    }
    U.sweep.value = way === 'strike' ? clamp((p - START[7] - 0.05) / 0.45, 0, 1) * 1.25 : 1.25; U.on.value[9] = red; U.on.value[10] = level[7]; U.on.value[11] = 0; U.on.value[12] = U.house.value;
    stage.neonLight.color.setHex(0xff3b5c).multiplyScalar(red);                                       // the room's red light follows every flicker
  }

  // ---------------------------------------------------------------------------------------------------------------- light under the lamp, with dust in it
  // it stands behind the dealer and in front of the window: the cat stays crisp, and its dark back gets something bright to stand against
  const beam = new T.Mesh(sheet(1, 1, (u, v) => [mix(-3.4, 3.4, u), v * 8.6, 0]), shine({ uniforms: { uCone: U.cone, uTime: U.time, uOn: U.on },
    vertexShader: 'varying vec2 vP; varying float vTop; void main() { vP = position.xy; vec3 w = (modelMatrix * vec4(position, 1.)).xyz; vTop = 1. - smoothstep(.45, .8, abs(normalize(cameraPosition - w).y)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `uniform float uCone, uTime, uOn[13]; varying vec2 vP; varying float vTop; float r2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r2(i), r2(i + vec2(1., 0.)), f.x), mix(r2(i + vec2(0., 1.)), r2(i + 1.), f.x), f.y); }
      void main() { float y = vP.y / 8.6, wide = mix(2.75, .42, y), q = abs(vP.x) / wide, soft = mix(.62, .40, y); if (q > 1. + soft * .5 || y < .02) discard; float shaft = smoothstep(1. + soft * .5, 1. - soft, q) * (.72 + .28 * cos(min(q, 1.) * 1.57)), smoke = .74 + .34 * ns(vec2(vP.x * .9 + uTime * .05, vP.y * .45 + uTime * .09)) + .14 * ns(vec2(vP.x * 2.6 - uTime * .07, vP.y * 1.3 + uTime * .12));
        float k = shaft * smoke * smoothstep(.02, .62, y) * (.42 + .58 * y) * vTop * uCone * (1. - .55 * min(1., uOn[9])); gl_FragColor = vec4(vec3(1., .74, .46) * k * .34 + (r2(gl_FragCoord.xy) - .5) / 255. * step(.002, k), 1.); }` }));
  beam.position.set(0, 0, -4.7); beam.renderOrder = 7; root.add(beam);
  const motes = [], mote = []; for (let i = 0; i < 80; i++) { const a = random(TAU), r = Math.sqrt(random()) * 3.4; motes.push(Math.cos(a) * r, random(6.4), Math.sin(a) * r + 0.4); mote.push(random(), random()); }
  const dust = sprites(motes, { aSeed: [mote, 2] }, shine({ uniforms: { uTime: U.time, uPx: U.px, uCone: U.cone },
    vertexShader: 'attribute vec2 aSeed; uniform float uTime, uPx, uCone; varying float vK; void main() { vec3 q = position; float t = uTime * (.05 + .06 * aSeed.x); q.y = mod(q.y - uTime * .035 * (.4 + aSeed.y), 6.4); q.x += sin(t * 3.1 + aSeed.x * 40.) * .5; q.z += cos(t * 2.3 + aSeed.y * 40.) * .5; vec4 p = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * p; float inside = 1. - smoothstep(.45, 1., length(q.xz - vec2(0., .4)) / (.4 + (8.6 - q.y) * .43)); vK = uCone * inside * smoothstep(0., .5, q.y) * smoothstep(6.4, 5.2, q.y) * smoothstep(2.5, 5., gl_Position.w) * (.25 + .75 * pow(max(.5 + .5 * sin(uTime * (.5 + aSeed.y) + aSeed.x * 60.), 0.), 3.)); gl_PointSize = max(1.5, (.035 + .035 * aSeed.x) * uPx * projectionMatrix[1][1] / gl_Position.w); }',
    fragmentShader: 'varying float vK; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1. || vK < .01) discard; gl_FragColor = vec4(vec3(1., .82, .58) * (1. - r) * (1. - r) * vK * .5, 1.); }' })); dust.renderOrder = 8;

  // ---------------------------------------------------------------------------------------------------------------- snow on the ledge outside, frost in the corners of the glass
  const drift = new T.Mesh(sheet(84, 7, (u, v) => { const x = mix(-5.6, 5.6, u), hill = 0.11 + 0.06 * Math.sin(x * 1.3 + 1) + 0.035 * Math.sin(x * 3.1) + 0.014 * Math.sin(x * 8.3 + 2) + 0.24 * smooth(3.0, 5.6, Math.abs(x)); return [x, hill * Math.sin(Math.PI * mix(0.02, 0.8, Math.pow(v, 0.8))) * 1.6, WALL - 0.25 - v * 0.75]; }), new T.ShaderMaterial({ toneMapped: false, uniforms: { uSnow: U.snow, uOn: U.on, uTime: U.time },
    vertexShader: 'varying vec3 vN, vP; void main() { vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uSnow, uTime, uOn[13]; varying vec3 vN, vP; float r2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { vec3 n = normalize(vN); float up = smoothstep(.05, .98, n.y), crest = smoothstep(.0, .5, n.y) * smoothstep(1., .6, n.y); vec2 g = vec2(vP.x, vP.z * 1.4 + vP.y) * 46., c = floor(g); float twinkle = step(.965, r2(c)) * smoothstep(.34, .0, length(fract(g) - .5)) * (.5 + .5 * sin(uTime * 1.7 + r2(c + 3.) * 50.));
        vec3 k = mix(vec3(.085, .115, .255), vec3(.47, .57, .82), up * (.72 + .28 * r2(floor(vP.xz * 90.)))) + vec3(.10, .13, .17) * crest + vec3(.34, .02, .07) * uOn[9] * max(0., n.z * .7 + .25) * smoothstep(5., .5, abs(vP.x)) + twinkle * .5; gl_FragColor = vec4(k * (.10 + .90 * uSnow) * smoothstep(-.03, .10, vP.y + .02), 1.); }` })); drift.position.y = SILL - 0.02; drift.visible = false; root.add(drift);
  // ice ferns that creep in from the lower corners of the glass, drawn once and used mirrored on the other side
  const [iceC, ic] = paper(768, 448); { const Q = 768 / 5.6, twigs = [[], [], []]; ic.fillStyle = '#000'; ic.fillRect(0, 0, 768, 448); ic.globalCompositeOperation = 'lighter'; ic.lineCap = 'round';
    const fern = (x, y, a, len, deep) => { const bend = random(-0.55, 0.55) * (deep ? 0.5 : 1), n = Math.max(3, Math.round(len / (deep ? 6 : 5.5))), line = [x, y]; for (let i = 1; i <= n; i++) { const d = a + bend * (i / n); x += (Math.cos(d) * len) / n; y -= (Math.sin(d) * len) / n; line.push(x, y); const l = len * (1.06 - i / n) * random(0.26, 0.4); if (deep < 2 && l > 3.2) for (const s of [-1, 1]) fern(x, y, d + s * random(0.8, 1.05), l, deep + 1); } twigs[deep].push(line); };
    for (let i = 0; i < 30; i++) { const x = 5.4 * Math.pow(i / 29, 1.5); fern((x + random(-0.16, 0.16)) * Q, 450, 1.57 + random(-0.5, 0.5) - 0.35 * Math.exp(-x), (1.75 * Math.exp(-x / 1.05) + 0.2) * Q * random(0.45, 1.15), 0); }
    for (let i = 1; i < 14; i++) { const y = 3.0 * Math.pow(i / 13, 1.25); fern(-2, 448 - y * Q, random(-0.3, 0.55), (1.5 * Math.exp(-y / 1.0) + 0.14) * Q * random(0.6, 1.1), 0); }
    twigs.forEach((all, k) => { ic.strokeStyle = `rgba(255,255,255,${[0.62, 0.42, 0.30][k]})`; ic.lineWidth = [2.1, 1.25, 0.8][k]; ic.beginPath(); for (const l of all) { ic.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) ic.lineTo(l[i], l[i + 1]); } ic.stroke(); });
    for (let i = 0; i < 46; i++) { const x = random(-0.2, 1) * random(0.4, 1.9) * Q, y = 448 - random() * random(0.2, 1.5) * Q, d = random(14, 70), g = ic.createRadialGradient(x, y, 0, x, y, d); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ic.fillStyle = g; ic.fillRect(x - d, y - d, d * 2, d * 2); } }
  const pane = soup(); for (const s of [-1, 1]) pane.add(sheet(1, 1, (u, v) => [s * mix(5.6, 0, u), SILL + v * 3.27, WALL - 0.12], s > 0));
  const frost = pane.mesh(shine({ side: T.DoubleSide, uniforms: { map: { value: print(iceC, { color: false }) }, uSnow: U.snow }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform float uSnow; varying vec2 vUv; void main() { float g = texture2D(map, vUv).r, grown = smoothstep(uSnow * 1.7, uSnow * 1.7 - .4, length(vUv * vec2(1., .62))); gl_FragColor = vec4(vec3(.60, .80, 1.) * g * (.20 + .22 * g) * grown, 1.); }' })); frost.renderOrder = 1;

  // ---------------------------------------------------------------------------------------------------------------- a glass of candy canes by the rail
  { const [caneC, cn] = paper(64, 128); cn.fillStyle = '#f6efe2'; cn.fillRect(0, 0, 64, 128); const stripe = (y, w, c) => { cn.fillStyle = c; for (const o of [-128, 0, 128]) { cn.beginPath(); cn.moveTo(0, y + o); cn.lineTo(64, y + 128 + o); cn.lineTo(64, y + 128 + w + o); cn.lineTo(0, y + w + o); cn.fill(); } }; stripe(10, 52, '#c30f26'); stripe(84, 9, '#c30f26'); stripe(104, 6, '#1c7a4c');
    const canes = soup(), X = 4.36, Z = -1.72; for (const [x, z, lean, turn, tall] of [[-0.09, 0.02, -0.16, 0.4, 1.12], [0.1, 0.03, 0.2, -2.6, 1.02], [0.01, -0.1, 0.05, 1.6, 1.2], [-0.02, 0.12, -0.05, -0.9, 0.94]]) { const pts = []; for (let i = 0; i <= 5; i++) pts.push(V(0, 0.04 + (tall - 0.18) * (i / 5), 0)); for (let i = 1; i <= 10; i++) { const a = Math.PI * 1.08 * (i / 10); pts.push(V(0.135 - Math.cos(a) * 0.135, tall - 0.14 + Math.sin(a) * 0.135, 0)); } canes.add(tube(curve(pts, 28), 0.043, 9, { uvLength: true }), put(X + x, 0, Z + z, 0, turn, 0).multiply(put(0, 0, 0, 0, 0, lean))); }
    const t = print(caneC, { tile: [1, 3.4] }); canes.mesh(lit(new T.MeshStandardMaterial({ map: t, roughness: 0.18, envMapIntensity: 1.4 })), { cast: true });
    const cup = new T.Mesh(lathe([[0, 0.012], [0.2, 0.012], [0.225, 0.03], [0.255, 0.7], [0.268, 0.712], [0.262, 0.72], [0.245, 0.7], [0.212, 0.07], [0, 0.06]], 36), new T.MeshStandardMaterial({ color: 0xbfd6d2, roughness: 0.05, metalness: 0.2, transparent: true, depthWrite: false, side: T.DoubleSide, envMapIntensity: 3 }));
    cup.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rimLight = pow(1. - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.5); diffuseColor.a = .05 + .5 * rimLight + saturate(dot(outgoingLight, vec3(.4))) * .5;\n#include <opaque_fragment>'); }; cup.position.set(X, 0, Z); cup.renderOrder = 5; root.add(cup);  }

  await new Promise((r) => setTimeout(r));
  // ---------------------------------------------------------------------------------------------------------------- the red ornament: mirrored glass, painted by hand in gold
  const R = 0.27, SPOTS = [[1.12, -2.3], [1.21, -2.42], [1.31, -2.53], [1.41, -2.63], [1.5, -2.73]], bauble = new T.Group(), pos = V(1.12, R, -2.3); root.add(bauble);
  const paintBall = (red, gold, dim) => { const [c, g] = paper(1024, 512); const w = g.createLinearGradient(0, 0, 0, 512); w.addColorStop(0, dim); w.addColorStop(0.3, red); w.addColorStop(0.72, red); w.addColorStop(1, dim); g.fillStyle = w; g.fillRect(0, 0, 1024, 512); g.strokeStyle = g.fillStyle = gold; g.lineCap = 'round';
    const ln = (y, t) => { g.lineWidth = t; g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }, dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }; ln(172, 5); ln(163, 2); ln(340, 5); ln(349, 2);
    for (let i = 0; i < 6; i++) { const x = (i + 0.5) * (1024 / 6), y = 256; g.save(); g.translate(x, y); for (let a = 0; a < 6; a++) { g.rotate(Math.PI / 3); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -58); g.stroke(); g.lineWidth = 4.4; g.beginPath(); for (const [p, l] of [[-24, 13], [-39, 15]]) { g.moveTo(-l, p - l * 0.8); g.lineTo(0, p); g.lineTo(l, p - l * 0.8); } g.stroke(); dot(0, -65, 4.4); } dot(0, 0, 8); g.restore(); for (const [dy, r] of [[-38, 4], [-20, 5.5], [0, 8], [20, 5.5], [38, 4]]) dot(x + 1024 / 12, y + dy, r); }
    for (let i = 0; i < 24; i++) { const x = (i + 0.5) * (1024 / 24); g.lineWidth = 3.4; g.beginPath(); g.arc(x, 163, 1024 / 48, Math.PI, 0); g.stroke(); dot(x, 130, 3.8); g.beginPath(); g.arc(x, 349, 1024 / 48, 0, Math.PI); g.stroke(); dot(x, 382, 3.8); } ln(92, 3); ln(420, 3); for (let i = 0; i < 12; i++) { const x = (i + 0.5) * (1024 / 12); g.lineWidth = 5; g.beginPath(); g.moveTo(x, 84); g.lineTo(x, 44); g.moveTo(x, 428); g.lineTo(x, 470); g.stroke(); }
    return c; };
  const ballORM = print(paintBall('rgb(0,24,232)', 'rgb(0,150,110)', 'rgb(0,24,232)'), { color: false });
  const ballSkin = new T.MeshPhysicalMaterial({ map: print(paintBall('#dc0a22', '#ffc861', '#9a0516'), { sharp: 8 }), roughnessMap: ballORM, metalnessMap: ballORM, roughness: 0.5, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7 });
  ballSkin.onBeforeCompile = (s) => { s.uniforms.uLamp = { get value() { return Math.min(1.1, stage.levels.lamp); } }; s.uniforms.uSign = { get value() { return U.on.value[9]; } }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp, uSign;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float side = 1. - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += vec3(.42, .006, .02) * (.10 + .9 * side * side) * uLamp;
        vec3 look = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);                       // two soft boxes and the red sign mirrored in the glass
        vec3 key = vec3(-.30, .86, .41), kx = normalize(cross(vec3(0., 1., 0.), key)), ky = cross(key, kx); vec2 a = vec2(dot(look, kx), dot(look, ky)) * vec2(1., .82); float box = smoothstep(.30, .24, max(abs(a.x), abs(a.y))) * step(0., dot(look, key)) * smoothstep(.012, .03, abs(a.x + .02)) * smoothstep(.012, .03, abs(a.y));
        float strip = smoothstep(.16, .06, abs(look.x - .80)) * smoothstep(.75, .3, abs(look.y - .15)) * step(0., look.z); float bow = smoothstep(.10, .02, abs(look.y - .42 - .1 * look.x)) * smoothstep(.75, .4, abs(look.x)) * step(look.z, 0.);
        totalEmissiveRadiance += (vec3(1., .84, .62) * box * 1.15 + vec3(.95, .70, .55) * strip * .10) * uLamp + vec3(1., .12, .2) * bow * .55 * uSign; }`); };
  const sphere = new T.Mesh(new T.SphereGeometry(R, 44, 30), ballSkin); sphere.castShadow = true; bauble.add(sphere);
  { const cap = soup(); cap.add(sheet(32, 5, (u, v, i, j) => { const [r, y] = [[0.074, -0.014], [0.077, 0.006], [0.064, 0.018], [0.061, 0.066], [0.05, 0.079], [0, 0.083]][j], a = u * TAU, k = j < 2 ? 1 + 0.045 * Math.cos(a * 16) : j < 4 ? 1 + 0.03 * Math.cos(a * 16) : 1; return [Math.sin(a) * r * k, R * 0.965 + y, Math.cos(a) * r * k]; }), null, GOLD); cap.add(new T.TorusGeometry(0.043, 0.0075, 6, 20), put(0, R * 0.965 + 0.118, 0, 0, 0.9, 0), GOLD); cap.mesh(brass, { cast: true, parent: bauble }); }
  const REST = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(-0.50, 0.75, 0.43).normalize()), spun = new T.Quaternion(), rock = new T.Quaternion(), track = { s: 0, v: 0, to: 0, turned: 0, rock: 0, rockV: 0, sway: 0, fall: -1, hit: -1, drop: 0 }, axis = V(0, 0, 0);
  const ember = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uLamp: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uLamp; varying vec2 vP; void main() { float r = length(vP), dark = .86 * smoothstep(.62, .12, r); vec3 red = vec3(.62, .03, .04) * exp(-r * r * 7.) * smoothstep(.10, .42, r) + vec3(.20, .01, .012) * smoothstep(1., .2, r); gl_FragColor = vec4(red * uLamp, dark * min(1., uLamp * 2.)); }' })); ember.renderOrder = 1; root.add(ember);   // the shadow where it touches the wool, and the red light that falls through the glass
  const spotAt = (s) => { const i = Math.min(3, Math.floor(clamp(s, 0, 4))), k = clamp(s, 0, 4) - i, a = SPOTS[i], b = SPOTS[i + 1]; return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; };
  // splinters that jump up over the edge when it hits the floor
  const FLOOR = -4.2, G = 26, sp = { P: [], V: [], S: [] }; for (let i = 0; i < 90; i++) { const v = [random(-1.7, 1.7), random(20.6, 25.6), random(-0.7, 1.5)], q = [random(TAU), random(5, 19), random() < 0.25 ? 1 : 0], l = 0.026 + 0.085 * random() * random(), w = l * random(0.28, 0.55); for (const c of [[-w, -l, 0], [w, -l * 0.6, 0], [0, l, 0]]) { sp.P.push(...c); sp.V.push(...v); sp.S.push(...q); } }
  const splinters = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ side: T.DoubleSide, toneMapped: false, uniforms: { uT: { value: 0 }, uAt: { value: V(2.1, FLOOR, -3.2) } },
    vertexShader: 'attribute vec3 aGo, aSpin; uniform float uT; uniform vec3 uAt; varying float vG, vS; void main() { float a = aSpin.x + aSpin.y * uT, b = aSpin.x * 2. + aSpin.y * .7 * uT; vec3 p = position; p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy; p.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.xz; vG = pow(abs(cos(b + .6)), 5.); vS = aSpin.z; p += uAt + aGo * uT - vec3(0., 26. * uT * uT, 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'varying float vG, vS; void main() { vec3 c = mix(vec3(.92, .03, .08), vec3(1., .70, .26), vS); gl_FragColor = vec4(c * (.74 + .7 * vG) + vec3(1., .78, .66) * vG * vG, 1.); }' }));
  splinters.geometry.setAttribute('position', new T.Float32BufferAttribute(sp.P, 3)); splinters.geometry.setAttribute('aGo', new T.Float32BufferAttribute(sp.V, 3)); splinters.geometry.setAttribute('aSpin', new T.Float32BufferAttribute(sp.S, 3)); splinters.frustumCulled = false; splinters.visible = false; root.add(splinters);

  const TIP = 0.5, tipEnd = 1.15;                                               // it leans over the edge for half a second, then it is gone
  const ornament = {
    pos, at(step) { const [x, z] = spotAt(step); return V(x, R, z); },
    nudge(step) { if (track.fall >= 0) return; const go = clamp(step, 0, 4) - track.to; track.to = clamp(step, 0, 4); track.rockV += 2.6 * Math.sign(go || 1) + go; },
    fall() { const k = 2.4, w = (tipEnd * k) / TIP, y1 = R * Math.cos(tipEnd), vy = -R * Math.sin(tipEnd) * w, h2 = y1 - (FLOOR + R); track.drop = (vy + Math.sqrt(vy * vy + 2 * G * h2)) / G; track.fall = 0; track.hit = -1; track.to = 4; return TIP + track.drop; },
    reset() { Object.assign(track, { s: 0, v: 0, to: 0, turned: 0, rock: 0, rockV: 0, sway: 0, fall: -1, hit: -1 }); bauble.visible = ember.visible = true; splinters.visible = false; spun.identity(); runOrnament(0); },
  };
  function runOrnament(dt) {
    if (track.hit >= 0) { track.hit += dt; splinters.material.uniforms.uT.value = track.hit; splinters.visible = track.hit < 1.0; return; }
    const w = 7.5, before = track.s; track.v += (w * w * (track.to - track.s) - 2 * w * track.v) * dt; track.s += track.v * dt;
    const [x, z] = spotAt(track.s), [x0, z0] = spotAt(before), dx = x - x0, dz = z - z0, far = Math.hypot(dx, dz);
    if (far > 1e-6) { axis.set(dz, 0, -dx).normalize(); spun.premultiply(rock.setFromAxisAngle(axis, (far / R) * 0.42)); }          // it slides more than it rolls, so the cap stays in view
    track.rockV += (-85 * track.rock - 3.4 * track.rockV) * dt; track.rock += track.rockV * dt; track.sway += dt;
    const brink = smooth(3.3, 4, track.s) * (track.fall < 0 ? 1 : 0), tremble = brink * (0.13 * Math.sin(track.sway * 4.1) + 0.05 * Math.sin(track.sway * 9.7)); pos.set(x + track.rock * 0.045, R, z + track.rock * 0.03 + tremble * 0.16);
    bauble.quaternion.copy(rock.setFromAxisAngle(axis.set(0.55, 0, -0.83), track.rock * 0.55 + tremble)).multiply(spun).multiply(REST);
    if (track.fall >= 0) { track.fall += dt; const t = track.fall, EZ = EDGE - 0.02, y1 = R * Math.cos(tipEnd), z1 = EZ - R * Math.sin(tipEnd), w1 = (tipEnd * 2.4) / TIP;
      if (t < TIP) { const a = tipEnd * Math.pow(t / TIP, 2.4); pos.set(x, R * Math.cos(a), Math.min(z, EZ - R * Math.sin(a))); } else { const s = t - TIP; pos.set(x + 0.1 * s, y1 - R * Math.sin(tipEnd) * w1 * s - (G / 2) * s * s, z1 - R * Math.cos(tipEnd) * w1 * s); }
      bauble.quaternion.premultiply(rock.setFromAxisAngle(axis.set(-1, 0, 0), t < TIP ? 1.5 * Math.pow(t / TIP, 2.4) : 1.5 + (t - TIP) * 7)); if (t >= TIP + track.drop) { track.hit = 0; bauble.visible = false; splinters.visible = true; splinters.material.uniforms.uAt.value.set(pos.x, FLOOR, pos.z - 0.25); } }
    bauble.position.copy(pos); const out = pos.y / (8.6 - pos.y); ember.visible = track.fall < 0.2; ember.position.set(pos.x + pos.x * out * 0.35, 0.006, pos.z + (pos.z - 1.2) * out * 0.35); ember.scale.set(0.78, 1, Math.min(0.78, Math.max(0.01, (pos.z - EDGE) * 2))); ember.material.uniforms.uLamp.value = Math.min(1, stage.levels.lamp) * (1 - brink * 0.75);
  }

  // ---------------------------------------------------------------------------------------------------------------- the plaque: folded brass, engraved
  const PWID = 1.72, PTALL = 0.66, tent = new T.Group(), [tagC, tg] = paper(1024, 400), tagT = print(tagC, { sharp: 16 }); root.add(tent);
  const [grimeC, gm] = paper(1024, 400), grimeT = print(grimeC, { color: false });
  { const leaf = sheet(24, 8, (u, v) => { const x = (u - 0.5) * PWID, y = v * PTALL, e = Math.min(1, Math.min(u, 1 - u) * 14), r = 0.0; return [x, y, 0.012 * Math.sqrt(1 - (1 - e) ** 2) + r, u, v]; }), slab = soup(), A = 0.42;
    slab.add(leaf, put(0, 0, Math.sin(A) * PTALL, -A)); const plain = (g) => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, 0.004 + 0.012 * t.getX(i), 0.3 + 0.3 * t.getY(i)); return g; }; slab.add(plain(leaf.clone()), put(0, 0, -Math.sin(A) * PTALL, A, 0, 0).multiply(put(0, 0, 0, 0, Math.PI, 0)));
    slab.add(plain(tube([V(-PWID / 2, Math.cos(A) * PTALL, 0), V(PWID / 2, Math.cos(A) * PTALL, 0)], 0.016, 8))); for (const s of [-1, 1]) for (const e of [-1, 1]) slab.add(plain(rod([s * PWID / 2, 0.004, e * Math.sin(A) * PTALL], [s * PWID / 2, Math.cos(A) * PTALL, 0], 0.0115, 6, true))); for (const e of [-1, 1]) slab.add(plain(rod([-PWID / 2, 0.01, e * Math.sin(A) * PTALL], [PWID / 2, 0.01, e * Math.sin(A) * PTALL], 0.0115, 6, true)));
    slab.mesh(new T.MeshStandardMaterial({ map: tagT, roughnessMap: grimeT, metalness: 0.72, roughness: 0.6, envMapIntensity: 2.6 }), { cast: true, receive: true, parent: tent }); }
  function plaque(text = "The Pally's") {
    const name = String(text).trim().slice(0, 24) || "The Pally's", W = 1024, H = 400; const base = tg.createLinearGradient(0, 0, W, H); base.addColorStop(0, '#d8a048'); base.addColorStop(0.5, '#e6b45e'); base.addColorStop(1, '#c78f3c'); tg.globalCompositeOperation = 'source-over'; tg.fillStyle = base; tg.fillRect(0, 0, W, H); gm.fillStyle = 'rgb(0,120,0)'; gm.fillRect(0, 0, W, H);
    const roller = dice(77); for (let i = 0; i < 520; i++) { const y = roller(H), x = roller(-200, W), l = roller(60, 420), v = roller() < 0.5 ? 255 : 90; tg.strokeStyle = `rgba(${v},${v * 0.8 | 0},${v * 0.45 | 0},.09)`; tg.lineWidth = roller(0.5, 1.8); tg.beginPath(); tg.moveTo(x, y); tg.lineTo(x + l, y + roller(-1, 1)); tg.stroke(); gm.strokeStyle = `rgba(0,${v},0,.10)`; gm.lineWidth = 1; gm.beginPath(); gm.moveTo(x, y); gm.lineTo(x + l, y); gm.stroke(); }
    // engraved: the cut is dark, its lower lip catches the light
    const cut = (draw) => { for (const [dx, dy, c] of [[2.4, 3, 'rgba(255,240,196,.95)'], [-1.6, -2, 'rgba(92,50,12,.65)'], [0, 0, '#3a1a08']]) { tg.save(); tg.translate(dx, dy); tg.fillStyle = tg.strokeStyle = c; draw(tg); tg.restore(); } gm.save(); gm.fillStyle = gm.strokeStyle = 'rgb(0,235,0)'; draw(gm); gm.restore(); };
    cut((g) => { const box = (m, n, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(m + n, m); g.lineTo(W - m - n, m); g.lineTo(W - m - n, m + n); g.lineTo(W - m, m + n); g.lineTo(W - m, H - m - n); g.lineTo(W - m - n, H - m - n); g.lineTo(W - m - n, H - m); g.lineTo(m + n, H - m); g.lineTo(m + n, H - m - n); g.lineTo(m, H - m - n); g.lineTo(m, m + n); g.lineTo(m + n, m + n); g.closePath(); g.stroke(); }; box(24, 26, 6); box(38, 26, 2.5); });
    cut((g) => { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '62px "League Gothic", "Arial Narrow", sans-serif'; const w = 'RESERVED', gap = 17, total = [...w].reduce((s, c) => s + g.measureText(c).width + gap, -gap); let x = (W - total) / 2; for (const c of w) { g.fillText(c, x, 116); x += g.measureText(c).width + gap; } for (const s of [-1, 1]) { const e = W / 2 + s * (total / 2 + 34); g.beginPath(); g.moveTo(e, 94 - 11); g.lineTo(e + 11, 94); g.lineTo(e, 94 + 11); g.lineTo(e - 11, 94); g.closePath(); g.fill(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(e + s * 24, 94); g.lineTo(e + s * 150, 94); g.stroke(); } });
    const FACE = '"Sansita One", "Oleo Script", Georgia, serif'; tg.font = `200px ${FACE}`; const box = tg.measureText(name), tall = (box.actualBoundingBoxAscent || 150) + (box.actualBoundingBoxDescent || 40), size = 200 * Math.min((W - 170) / Math.max(box.width, 1), 186 / tall, 1.08), scale = size / 200, mid = 252 + ((box.actualBoundingBoxAscent || 150) - (box.actualBoundingBoxDescent || 40)) * scale / 2;
    cut((g) => { g.font = `${size}px ${FACE}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(name, W / 2, mid); }); tagT.needsUpdate = grimeT.needsUpdate = true;
  }
  const spotOf = { x: 0, z: 3.55, vx: 0, vz: 0, tx: 0, tz: 3.55 }; function plaqueAt(x, z, sec = 1) { spotOf.tx = x; spotOf.tz = z; if (!sec || stage.levels.lamp < 0.03) Object.assign(spotOf, { x, z, vx: 0, vz: 0 }); }
  function runPlaque(dt) { const w = 5.2, s = spotOf; s.vx += (w * w * (s.tx - s.x) - 2 * w * s.vx) * dt; s.vz += (w * w * (s.tz - s.z) - 2 * w * s.vz) * dt; s.x += s.vx * dt; s.z += s.vz * dt; tent.position.set(s.x, 0, s.z); tent.scale.setScalar(0.82); tent.rotation.set(0, -s.x * 0.16 + s.vx * 0.05, 0); }

  // ---------------------------------------------------------------------------------------------------------------- the mirror ball
  // Its dots reach the table, the cat and the cards as a pattern in the lamp's own light. Walls, curtains and carpet get the same dots in their shader.
  const cookie = new T.WebGLRenderTarget(448, 448, { type: T.HalfFloatType, depthBuffer: false }), cookieScene = new T.Scene(), cookieCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), ahead = V(0, 0, 0).subVectors(stage.lampLight.target.position, stage.lampLight.position).normalize(), across = V(0, 0, 0).crossVectors(ahead, V(0, 1, 0)).normalize();
  const cookiePlane = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uHouse: U.house, uParty: U.party, uSpin: U.spin, uAhead: { value: ahead }, uAcross: { value: across }, uUp: { value: V(0, 0, 0).crossVectors(across, ahead) }, uTan: { value: Math.tan(stage.lampLight.angle) } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `${ROOM_GLSL}\nuniform vec3 uAhead, uAcross, uUp; uniform float uTan; varying vec2 vP; void main() { vec3 c = vec3(1.); if (uParty > .003) c = vec3(1. - .45 * uParty) + uParty * 5.5 * ballDots(normalize(uAhead + uTan * (vP.x * uAcross + vP.y * uUp)), .5); gl_FragColor = vec4(c, 1.); }` })); cookiePlane.frustumCulled = false; cookieScene.add(cookiePlane);
  const bake = () => { const r = stage.renderer, was = r.getRenderTarget(); r.setRenderTarget(cookie); r.render(cookieScene, cookieCamera); r.setRenderTarget(was); }; bake(); stage.lampLight.map = cookie.texture; let baked = 0; stage.back?.(() => { baked = 1; });

  // ---------------------------------------------------------------------------------------------------------------- everything together
  wooden.mesh(wood, { cast: false, receive: true }); { const waxed = lit(wood.clone(), { last: 'if (vRoom.y < -1.3 && vRoom.z > -8.4) { float up = smoothstep(.4, .9, inverseTransformDirection(normal, viewMatrix).y); outgoingLight *= mix(1., .13, up); outgoingLight += uSnow * up * vec3(.022, .040, .085) * smoothstep(-6.7, -7.75, vRoom.z) * (.35 + texture2D(map, vMapUv).r); }' }); waxed.roughness = 0.62; waxed.envMapIntensity = 0.9; timber.mesh(waxed); } metal.mesh(brass, { cast: true, receive: true }); trim.mesh(brass); hide.mesh(leather, { cast: true, receive: true }); chips.mesh(clay, { cast: true, receive: true }); sugar.mesh(gloss);
  const fader = (v) => ({ v, a: v, b: v, t: 1, d: 1, to(k, sec = 0.6) { this.a = this.v; this.b = k; this.t = 0; this.d = Math.max(sec, 0.0001); if (sec <= 0.02) { this.v = k; this.t = 1; } }, step(dt) { if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.d); this.v = mix(this.a, this.b, smooth(0, 1, this.t)); } return this.v; } });
  const cone = fader(1), snow = fader(0), fallen = fader(0), dance = fader(0), house = fader(1); let own = false, clock = 0, seen = 0;
  // on a wide screen the sign hangs a little lower, so its top never touches the edge of the picture
  const hang = () => { const s = stage.frame('seat'), a = Math.atan2(s.l.y - s.p.y, s.p.z - s.l.z) + Math.atan(Math.tan((s.fov * Math.PI) / 360) * (1 - 2 * s.up)); sign.position.y = clamp(s.p.y + (s.p.z + 6.4) * Math.tan(a) - 1.42, 4.95, 5.4); };

  function update(dt, t) {
    clock = t; U.time.value = t; U.px.value = stage.height * stage.dpr * 0.5; if (seen !== stage.aspect) { seen = stage.aspect; hang(); }
    U.cone.value = cone.step(dt); U.snow.value = snow.step(dt); U.party.value = dance.step(dt); U.house.value = own ? house.step(dt) : smooth(0.02, 0.3, stage.levels.lamp);
    beam.visible = dust.visible = U.cone.value > 0.004; frost.visible = U.snow.value > 0.004; fallen.step(dt); drift.visible = fallen.v > 0.01; drift.scale.y = fallen.v; shadeGlass.emissiveIntensity = 1.15 * U.house.value;
    if (U.party.value > 0.003) { U.spin.value += dt * 0.034; bake(); baked = 1; } else if (baked) { bake(); baked = 0; }
    runSign(dt); runOrnament(dt); runPlaque(dt);
  }
  plaque("The Pally's"); ornament.reset(); runSign(0); runPlaque(0);
  return { root, update, sign: setSign, cone: (k, sec) => cone.to(k, sec), snowglow: (k, sec = 1.2) => snow.to(k, sec), snow: (k, sec = 6) => fallen.to(k, sec), party: (k, sec = 0.7) => dance.to(k, sec), lamps: (k, sec) => { if (!own) house.v = U.house.value; own = k !== null; if (own) house.to(k, sec); }, plaque, plaqueAt, ornament, get glow() { return U.on.value[9]; } };
}
