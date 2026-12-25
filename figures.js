// The two hosts as dashboard bobbleheads. Squahhh: cap, orange mirror glasses, white puffy coat, black fur collar. Svetlana: blonde waves, red lips, rainbow fur coat.
// Everything is sculpted here in code: smooth distance fields that become meshes, surfaces swept along curves, painted canvases, fur in thin shells.
// Both look toward +z and stand on y = 0. The heads hang on real damped springs, see update().

const { abs, min, max, sin, cos, sqrt, exp, pow, PI, atan2, floor, ceil, round } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- vectors as plain arrays
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// a smooth curve through points of any size, t runs from 0 to 1
const curve = (P) => (t) => {
  const n = P.length - 1, x = clamp(t) * n, i = min(n - 1, x | 0), f = x - i, a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(n, i + 2)], o = [];
  for (let k = 0; k < b.length; k++) o.push(0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
  return o;
};

// ---------- distance fields: negative is inside
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const egg = (x, y, z, rx, ry, rz) => { const a = x / rx, b = y / ry, c = z / rz, l = sqrt(a * a + b * b + c * c), p = a / rx, q = b / ry, r = c / rz, m = sqrt(p * p + q * q + r * r); return m > 1e-9 ? (l * (l - 1)) / m : -min(rx, ry, rz); };
const bone = (x, y, z, ax, ay, az, bx, by, bz, r, s = r) => { const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)), dx = px - ux * h, dy = py - uy * h, dz = pz - uz * h; return sqrt(dx * dx + dy * dy + dz * dz) - (r + (s - r) * h); };
const front = (f, x, y) => { let z = 0.5; for (let i = 0; i < 40; i++) z -= f(x, y, z) * 0.8; return z; };          // where the face is when you come from the front

// ---------- finishes: roughness, metal (-1 is skin: light goes a little way in), lacquer, roughness of the lacquer
const SKIN = [0.52, -1, 0.42, 0.34], LACQUER = [0.4, 0, 1, 0.07], PATENT = [0.32, 0, 1, 0.08], BRASS = [0.26, 1, 0, 0.2], STEEL = [0.2, 1, 0, 0.2], CLOTH = [0.86, 0, 0, 0.5], SNOW = [0.7, 0, 0.25, 0.45], ENAMEL = [0.25, 0, 1, 0.05];

// ---------- a lump of clay: many pieces, one mesh
class Clay {
  constructor(tint) { this.tint = tint; this.at = []; this.normal = []; this.color = []; this.finish = []; this.uv = []; this.index = []; this.more = {}; this.tangent = null; this.move = null; this.blank = [0, 0]; }
  get size() { return this.at.length / 3; }
  put(p, n, c, f, u = this.blank[0], v = this.blank[1]) {
    if (this.move) { p = this.move(p, 1); n = this.move(n, 0); }
    this.at.push(p[0], p[1], p[2]); this.normal.push(n[0], n[1], n[2]); this.color.push(c[0], c[1], c[2]); this.finish.push(f[0], f[1], f[2], f[3]); this.uv.push(u, v);
  }
  across(t, n) { if (!this.tangent) return; const d = t[0] * n[0] + t[1] * n[1] + t[2] * n[2], q = unit([t[0] - n[0] * d, t[1] - n[1] * d, t[2] - n[2] * d]); this.tangent.push(q[0], q[1], q[2], 1); }      // the way across a hair, for its shine
  // a surface from a function of u (around) and v (along). look(u, v, p, n) gives { c, f, uv }. Closed and domed shapes find their own outside, flat ones need flip
  grid(nu, nv, at, look, flip = null) {
    const base = this.size, start = this.index.length, e = 2e-3, sign = flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = at(u, v), w = v < 1e-6 ? 4e-3 : v > 1 - 1e-6 ? 1 - 4e-3 : v;
      const along = sub(at(u, min(1, w + e)), at(u, max(0, w - e))), side = sub(at(u + e, w), at(u - e, w)), n = unit(cross(side, along)), m = [n[0] * sign, n[1] * sign, n[2] * sign], k = look(u, v, p, m, along);
      this.across(side, n);
      this.put(p, m, k.c, k.f || SKIN, k.uv?.[0], k.uv?.[1]); if (k.more) for (const q in k.more) (this.more[q] ??= []).push(...k.more[q]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; flip ? this.index.push(a, c, b, a, d, c) : this.index.push(a, b, c, a, c, d); }
    if (flip === null) {
      const A = this.at, I = this.index, m = [0, 0, 0], n = this.size - base; for (let i = base; i < this.size; i++) for (let k = 0; k < 3; k++) m[k] += A[i * 3 + k] / n;
      const P = (i) => [A[i * 3] - m[0], A[i * 3 + 1] - m[1], A[i * 3 + 2] - m[2]]; let volume = 0; for (let i = start; i < I.length; i += 3) { const a = P(I[i]), b = cross(P(I[i + 1]), P(I[i + 2])); volume += a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
      if (volume < 0) { for (let i = start; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; for (let i = base * 3; i < this.size * 3; i++) this.normal[i] *= -1; }
    }
    return this;
  }
  // a surface from ready points: columns[i][j] is a point. Cheap when a whole column comes from one curve
  sheet(columns, look, flip = false) {
    const base = this.size, nu = columns.length - 1, nv = columns[0].length - 1, sign = flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const side = sub(columns[min(nu, i + 1)][max(1, j)], columns[max(0, i - 1)][max(1, j)]), n = unit(cross(side, sub(columns[i][min(nv, max(j, 1) + 1)], columns[i][max(0, max(j, 1) - 1)]))), k = look(i / nu, j / nv, columns[i][j]); this.across(side, n); this.put(columns[i][j], [n[0] * sign, n[1] * sign, n[2] * sign], k.c, k.f || SKIN, k.uv?.[0], k.uv?.[1]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; flip ? this.index.push(a, c, b, a, d, c) : this.index.push(a, b, c, a, c, d); }
    return this;
  }
  // the field f as seen from a point inside it: a grid of rays that find the surface from outside. Good for heads: dense where the face is, sparse behind.
  // around(u) and rise(v) give the angles, hidden(x, y, z) marks points nobody sees (2: must never be seen)
  cast(f, c, nu, nv, around, rise, look, { hidden = null, reach = 0.5 } = {}) {
    const base = this.size, e = 1.5e-3, gone = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = around(i / nu), b = rise(j / nv), dx = sin(a) * cos(b), dy = sin(b), dz = cos(a) * cos(b); let r = reach; for (let q = 0; q < 26; q++) { const d = f(c[0] + dx * r, c[1] + dy * r, c[2] + dz * r); r -= d * 0.85; if (d < 1e-5 || r < 0.01) break; }
      const x = c[0] + dx * r, y = c[1] + dy * r, z = c[2] + dz * r, n = unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]), k = look(x, y, z, n, a, b);
      gone.push(hidden ? hidden(x, y, z) : 0); this.put([x, y, z], n, k.c, k.f || SKIN, k.uv?.[0], k.uv?.[1]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i, o = [q, q + 1, q + nu + 2, q + nu + 1]; if (o.every((t) => gone[t]) || o.some((t) => gone[t] > 1)) continue; const [a, b, d, g] = o.map((t) => t + base); this.index.push(a, b, d, a, d, g); }
    return this;
  }
  // a mesh around the field f inside a box, with cells of size s. keep(x, y, z) can throw hidden parts away
  sculpt(f, [x0, y0, z0, x1, y1, z1], s, look, keep = null) {
    const B = 4, bx = ceil((x1 - x0) / s / B), by = ceil((y1 - y0) / s / B), bz = ceil((z1 - z0) / s / B), nx = bx * B + 1, ny = by * B + 1, nz = bz * B + 1, D = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => i + nx * (j + ny * k), live = [], reach = s * B * 1.1 + s;
    for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) if (abs(f(x0 + (i + 0.5) * B * s, y0 + (j + 0.5) * B * s, z0 + (k + 0.5) * B * s)) < reach) live.push(i * B, j * B, k * B);
    for (let q = 0; q < live.length; q += 3) for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const a = live[q] + i, b = live[q + 1] + j, c = live[q + 2] + k, o = id(a, b, c); if (D[o] === 9) D[o] = f(x0 + a * s, y0 + b * s, z0 + c * s); }
    const V = new Int32Array(nx * ny * nz).fill(-1), P = [];
    for (let q = 0; q < live.length; q += 3) for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const a = live[q] + i, b = live[q + 1] + j, c = live[q + 2] + k; let sx = 0, sy = 0, sz = 0, n = 0;
      for (let e = 0; e < 12; e++) {
        const ax = e >> 2, m = e & 1, l = (e >> 1) & 1, i0 = ax === 0 ? 0 : m, j0 = ax === 1 ? 0 : ax === 0 ? m : l, k0 = ax === 2 ? 0 : l, d0 = D[id(a + i0, b + j0, c + k0)], d1 = D[id(a + i0 + (ax === 0), b + j0 + (ax === 1), c + k0 + (ax === 2))];
        if (d0 < 0 !== d1 < 0) { const t = d0 / (d0 - d1); sx += i0 + (ax === 0 ? t : 0); sy += j0 + (ax === 1 ? t : 0); sz += k0 + (ax === 2 ? t : 0); n++; }
      }
      if (n) { V[id(a, b, c)] = P.length / 3; P.push(x0 + (a + sx / n) * s, y0 + (b + sy / n) * s, z0 + (c + sz / n) * s); }
    }
    const base = this.size, e = min(0.0025, s * 0.25), used = new Int32Array(P.length / 3).fill(-1), N = new Float32Array(P.length);
    for (let q = 0; q < P.length; q += 3) {
      let x = P[q], y = P[q + 1], z = P[q + 2], gx, gy, gz, l;
      for (let r = 0; r < 4; r++) {
        gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e); gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e); gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e); l = gx * gx + gy * gy + gz * gz || 1;
        if (r === 3) break; const d = clamp(f(x, y, z), -s, s) / max(l, 0.25); x -= gx * d; y -= gy * d; z -= gz * d;
      }
      P[q] = x; P[q + 1] = y; P[q + 2] = z; l = sqrt(l); N[q] = gx / l; N[q + 1] = gy / l; N[q + 2] = gz / l;
    }
    const spare = new Uint8Array(P.length / 3); if (keep) for (let q = 0; q < spare.length; q++) spare[q] = keep(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]) ? 0 : 1;
    const corner = (q) => { if (used[q] < 0) { used[q] = this.size; const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2], n = [N[q * 3], N[q * 3 + 1], N[q * 3 + 2]], k = look(x, y, z, n); this.put([x, y, z], n, k.c, k.f || SKIN, k.uv?.[0], k.uv?.[1]); } return used[q]; };
    const far = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
    const quad = (a, b, c, d, out) => {
      if (a < 0 || b < 0 || c < 0 || d < 0 || (spare[a] && spare[b] && spare[c] && spare[d])) return; if (!out) [b, d] = [d, b];
      const T = far(a, c) <= far(b, d) ? [a, b, c, a, c, d] : [b, c, d, b, d, a]; for (const t of T) this.index.push(corner(t));
    };
    for (let q = 0; q < live.length; q += 3) for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const a = live[q] + i, b = live[q + 1] + j, c = live[q + 2] + k, d = D[id(a, b, c)] < 0; if (!a || !b || !c) continue;
      if (d !== D[id(a + 1, b, c)] < 0) quad(V[id(a, b - 1, c - 1)], V[id(a, b, c - 1)], V[id(a, b, c)], V[id(a, b - 1, c)], d);
      if (d !== D[id(a, b + 1, c)] < 0) quad(V[id(a - 1, b, c - 1)], V[id(a - 1, b, c)], V[id(a, b, c)], V[id(a, b, c - 1)], d);
      if (d !== D[id(a, b, c + 1)] < 0) quad(V[id(a - 1, b - 1, c)], V[id(a, b - 1, c)], V[id(a, b, c)], V[id(a - 1, b, c)], d);
    }
    return this;
  }
}
// a round surface along a curve. ref(p) is where angle 0 looks to, size(a, v) gives the two radii there: to the side and toward ref
const limb = (path, ref, size) => (u, v) => {
  const p = path(v), T = unit(sub(path(min(1, v + 0.012)), path(max(0, v - 0.012)))), S = unit(cross(T, ref(p, v))), F = cross(S, T), a = u * TAU, r = size(a, v), x = sin(a) * r[0], z = cos(a) * r[1];
  return [p[0] + S[0] * x + F[0] * z, p[1] + S[1] * x + F[1] * z, p[2] + S[2] * x + F[2] * z];
};
// how much sky a point of a field sees, 0..1: the soft dark in corners and under chins
const open = (f, x, y, z, n, far = 0.1) => { let o = 0, w = 1; for (let i = 1; i <= 4; i++) { const h = (far * i) / 4; o += max(0, h - f(x + n[0] * h, y + n[1] * h, z + n[2] * h)) * w; w *= 0.72; } return clamp(1 - (o / far) * 0.75, 0.12, 1); };

export async function makeFigures(stage) {
  const { THREE, renderer } = stage;
  await Promise.race([document.fonts.load('80px "League Gothic"', 'SVETLANA'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const root = new THREE.Group();
  const tone = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k], blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  // ---------- pictures painted here
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const texture = (c, srgb = true, repeat = false) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const plain = (hex) => canvas(4, 4, (g) => { g.fillStyle = hex; g.fillRect(0, 0, 4, 4); }), WHITE = texture(plain('#fff')), FLAT = texture(plain('#808080'), false);
  const spot = (g, x, y, rx, ry, rgb, a, turn = 0) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(rx, ry); const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, `rgba(${rgb},${a})`); s.addColorStop(0.35, `rgba(${rgb},${a * 0.74})`); s.addColorStop(0.7, `rgba(${rgb},${a * 0.22})`); s.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); };

  // ---------- materials. One lacquered toy material for nearly everything: every point carries its own finish
  const flesh = { value: 0.1 };
  const withFinish = (s) => {
    s.uniforms.flesh = flesh;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 finish; varying vec4 vFinish;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFinish; uniform float flesh;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vFinish.y, 0.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.68, 0.56) * max(-vFinish.y, 0.0) * flesh;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat = vFinish.z; material.clearcoatRoughness = clamp(vFinish.w + geometryRoughness, 0.0525, 1.0);');
  };
  const toy = ({ map = WHITE, bump = FLAT, bumpScale = 1, env = 1 } = {}) => { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, map, bumpMap: bump, bumpScale, clearcoat: 1, clearcoatRoughness: 0.2, envMapIntensity: env }); m.onBeforeCompile = withFinish; return m; };

  const geometry = (clay) => {
    const g = new THREE.BufferGeometry(), set = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    set('position', clay.at, 3); set('normal', clay.normal, 3); set('color', clay.color, 3); set('finish', clay.finish, 4); set('uv', clay.uv, 2); if (clay.tangent) set('tangent', clay.tangent, 4); g.setIndex(clay.index); return g;
  };
  const mesh = (clay, material, { cast = true, receive = false } = {}) => { const m = new THREE.Mesh(geometry(clay), material); m.castShadow = cast; m.receiveShadow = receive; return m; };

  // ---------- fur: thin shells around a surface, drawn in one go. In the picture: r = how tall each hair is, g and b = the way to the middle of its tuft, a = how tall the tuft is
  const TUFTS = 8, fuzz = (() => {
    const W = 256, d = new Uint8Array(W * W * 4), tall = new Float32Array(W * W), r = dice(21), cell = W / 46, C = [];
    for (let j = 0; j < 46; j++) for (let i = 0; i < 46; i++) { const x = (i + r()) * cell, y = (j + r()) * cell, h = mix(0.5, 1, r()), R = cell * 1.02; for (let b = floor(y - R); b <= y + R; b++) for (let a = floor(x - R); a <= x + R; a++) { const q = sqrt((a - x) ** 2 + (b - y) ** 2) / R, o = ((b + W) % W) * W + ((a + W) % W); if (q < 1) tall[o] = max(tall[o], h * pow(1 - q, 0.75)); } }
    for (let i = 0; i < TUFTS * TUFTS; i++) C.push([(i % TUFTS) + mix(0.12, 0.88, r()), floor(i / TUFTS) + mix(0.12, 0.88, r()), mix(0.72, 1, r())]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = (x / W) * TUFTS, v = (y / W) * TUFTS, i = floor(u), j = floor(v); let best = 9, bx = 0, by = 0, bh = 1;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = C[((j + b + TUFTS) % TUFTS) * TUFTS + ((i + a + TUFTS) % TUFTS)], dx = c[0] + (i + a < 0 ? -TUFTS : i + a >= TUFTS ? TUFTS : 0) - u, dy = c[1] + (j + b < 0 ? -TUFTS : j + b >= TUFTS ? TUFTS : 0) - v, q = dx * dx + dy * dy; if (q < best) { best = q; bx = dx; by = dy; bh = c[2]; } }
      const o = (y * W + x) * 4; d[o] = tall[y * W + x] * 255; d[o + 1] = clamp(bx * 0.5 + 0.5) * 255; d[o + 2] = clamp(by * 0.5 + 0.5) * 255; d[o + 3] = clamp(bh * (1 - 0.62 * sqrt(best))) * 255;
    }
    const t = new THREE.DataTexture(d, W, W); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
  const smooth = renderer.getContext().getContextAttributes()?.antialias ?? false, rimLight = { value: 0 };
  // clay needs band (which dye), long (length of the hair) and lay (the way it is combed) in clay.more
  const fur = (clay, dyes, shells, { tip = 0.16, root: deep = 0.2 } = {}) => {
    const b = geometry(clay), g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, b.attributes[n]);
    g.setAttribute('band', new THREE.Float32BufferAttribute(clay.more.band, 1)); g.setAttribute('hairLong', new THREE.Float32BufferAttribute(clay.more.long, 1)); g.setAttribute('lay', new THREE.Float32BufferAttribute(clay.more.lay, 3));
    g.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(shells).map((_, i) => i / (shells - 1)), 1)); g.instanceCount = shells;
    const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, envMapIntensity: 0.9, alphaToCoverage: smooth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { fuzz: { value: fuzz }, rimLight, dyes: { value: dyes.map((c) => new THREE.Color(c)) }, tipLight: { value: tip }, deep: { value: deep } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float band, hairLong, shell; attribute vec3 lay; varying vec2 vHair; varying float vBand, vShell;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + (normal * shell * (1.0 - 0.22 * shell) + lay * shell * shell * 0.75) * hairLong; vHair = uv; vBand = band; vShell = shell;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D fuzz; uniform vec3 dyes[8]; uniform float tipLight, deep, rimLight; varying vec2 vHair; varying float vBand, vShell; float hairCover; vec3 hairDye;')
        .replace('#include <map_fragment>', `vec4 tuft = texture2D(fuzz, vHair); vec2 lean = (tuft.gb - 0.5) * 2.0; float tall = textureGrad(fuzz, vHair - lean * ${(1 / TUFTS).toFixed(4)} * vShell * vShell * 0.85, dFdx(vHair), dFdy(vHair)).r * mix(0.45, 1.12, tuft.a);
          float over = tall - vShell * 0.92; hairCover = vShell < 0.01 ? 1.0 : clamp(over / max(fwidth(over), 0.035) + 0.5, 0.0, 1.0); if (hairCover < ${smooth ? '0.06' : '0.5'}) discard;
          float b = vBand + (tuft.r - 0.4) * 0.16 + lean.y * 0.07, bf = fract(b), bw = max(fwidth(vBand), 0.02); int bi = int(clamp(b, 0.0, 7.0)); hairDye = mix(dyes[bi], dyes[min(bi + 1, 7)], smoothstep(1.0 - bw, 1.0, bf));
          diffuseColor.rgb = mix(hairDye * deep, mix(hairDye, vec3(1.0), tipLight * vShell), pow(vShell, 0.8)) * mix(0.72, 1.12, tuft.a);`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (normalize(dFdx(-vViewPosition)) * lean.x + normalize(dFdy(-vViewPosition)) * lean.y) * 0.38 * vShell);')
        .replace('#include <opaque_fragment>', 'float edgeOn = 1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))); outgoingLight += hairDye * edgeOn * edgeOn * edgeOn * vShell * rimLight; gl_FragColor = vec4(outgoingLight, hairCover);');
    };
    const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; o.onBeforeShadow = () => { g.instanceCount = 1; }; o.onAfterShadow = () => { g.instanceCount = shells; }; return o;      // one layer is enough for the shadow
  };
  const combed = (along, k) => { const t = unit(along); return [t[0] * k, t[1] * k, t[2] * k]; };

  // ====================================================================================== SQUAHHH, the head. 0 is the top of the neck
  const squahhh = new THREE.Group(), man = { head: new THREE.Group(), neck: 0.63 };
  const manCore = (x, y, z) => {
    const X = abs(x);
    let d = egg(x, y - 0.31, z + 0.012, 0.228, 0.25, 0.236);
    d = smin(d, egg(x, y - 0.155, z - 0.04, 0.184, 0.15, 0.165), 0.1);
    d = smin(d, egg(x, y - 0.045, z - 0.12, 0.085, 0.056, 0.07), 0.07);
    d = smin(d, egg(X - 0.12, y - 0.212, z - 0.158, 0.058, 0.046, 0.055), 0.05);
    d = smin(d, bone(X, y, z, 0.03, 0.352, 0.2, 0.14, 0.358, 0.158, 0.018, 0.014), 0.05);
    d = smin(d, bone(x, y, z, 0, 0.31, 0.212, 0, 0.23, 0.262, 0.013, 0.022), 0.03);
    d = smin(d, egg(x, y - 0.219, z - 0.272, 0.028, 0.025, 0.03), 0.02);
    d = smin(d, egg(X - 0.024, y - 0.212, z - 0.247, 0.018, 0.0155, 0.022), 0.012);
    return d;
  };
  const manSkull = manCore;
  // the big hello, seen from the front: negative inside the open mouth
  const lipUp = (x) => 0.146 + 1.9 * x * x, lipLow = (x) => 0.17 - 0.112 * pow(clamp(1 - (x / 0.112) ** 2), 0.55);
  const smile = (x, y) => { const X = abs(x), q = clamp(1 - (X / 0.112) ** 2); return max((y - lipUp(x)) * 0.92, (lipLow(x) - y) * (0.55 + 0.4 * q), X - 0.112); };

  const manFace = canvas(1024, 1024, (g, W) => {
    const k = W / 0.52; g.setTransform(k, 0, 0, -k, W / 2, 0.5 * k); g.fillStyle = '#ecb48c'; g.fillRect(-0.3, -0.1, 0.6, 0.7);
    spot(g, 0, 0.27, 0.2, 0.16, '255,206,168', 0.6);
    for (const s of [-1, 1]) { spot(g, s * 0.13, 0.214, 0.07, 0.055, '232,88,66', 0.55); spot(g, s * 0.118, 0.232, 0.035, 0.02, '255,222,198', 0.4); }
    spot(g, 0, 0.214, 0.038, 0.03, '226,92,68', 0.42); spot(g, 0, 0.231, 0.014, 0.011, '255,230,208', 0.6);
    for (const s of [-1, 1]) spot(g, s * 0.0165, 0.2, 0.0095, 0.0055, '92,30,22', 0.9, s * 0.4);
    const under = g.createLinearGradient(0, 0.3, 0, 0.42); under.addColorStop(0, 'rgba(84,30,22,0)'); under.addColorStop(1, 'rgba(84,30,22,.62)'); g.fillStyle = under; g.fillRect(-0.3, 0.3, 0.6, 0.12); g.fillStyle = 'rgba(84,30,22,.62)'; g.fillRect(-0.3, 0.42, 0.6, 0.2);
    // stubble under and around the beard, so its edge stays soft
    for (const s of [-1, 1]) { spot(g, s * 0.185, 0.11, 0.075, 0.1, '58,32,24', 0.75); spot(g, s * 0.125, 0.13, 0.045, 0.075, '58,32,24', 0.5); } spot(g, 0, 0.03, 0.18, 0.085, '50,27,20', 0.95); spot(g, 0, 0.174, 0.1, 0.024, '58,32,24', 0.7);
    // the dark inside of the mouth
    const mouth = (grow) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const x = mix(-0.112, 0.112, i / 40); g.lineTo(x * (1 + grow * 8), lipUp(x) + grow); } for (let i = 40; i >= 0; i--) { const x = mix(-0.112, 0.112, i / 40); g.lineTo(x * (1 + grow * 8), lipLow(x) - grow * 0.8); } g.closePath(); };
    g.save(); g.beginPath(); g.rect(-0.3, -0.1, 0.6, 0.252); g.clip(); mouth(0.02); g.fillStyle = '#3b2215'; g.fill(); g.restore();      // under the beard, right up to the lip
    mouth(0.008); g.fillStyle = '#9c4436'; g.fill(); mouth(-0.002); const dark = g.createLinearGradient(0, 0.17, 0, 0.06); dark.addColorStop(0, '#23030a'); dark.addColorStop(1, '#5e0d18'); g.fillStyle = dark; g.fill();
    // brows, up and happy
    for (const s of [-1, 1]) { const r = dice(5 + s); g.lineCap = 'round'; for (let i = 0; i < 620; i++) { const t = r(), x = mix(0.026, 0.158, t), y = 0.366 + 0.012 * sin(t * PI * 0.8) - 0.012 * t * t + (r() - 0.5) * 0.02 * (1 - t * 0.65); g.strokeStyle = r() < 0.4 ? '#22120c' : '#38200f'; g.lineWidth = 0.0013; g.beginPath(); g.moveTo(s * x, y); g.lineTo(s * (x + mix(0.007, 0.014, t)), y + mix(0.012, -0.007, t) + (r() - 0.5) * 0.004); g.stroke(); } }
  });

  // angles for the head grids: most columns and rows go where the face is
  const spread = (wide, k) => (u) => { const t = u * 2 - 1; return Math.sign(t) * (wide * k * abs(t) + (PI - wide * k) * pow(abs(t), 3)); };
  const rows = (P) => { const c = curve(P.map((d) => [(d * PI) / 180])); return (v) => c(v)[0]; };
  const shade = (k) => [k, k, k], warm = (k) => [mix(0.72, 1, k), mix(0.56, 1, k), mix(0.5, 1, k)], planar = (x, y, z, x0, y0, s) => { let u = (x - x0) / s; if (z < -0.02) u = clamp(0.5 + (u - 0.5) * (0.5 / max(abs(u - 0.5), 0.05))); return [clamp(u, 0.004, 0.996), clamp((y - y0) / s, 0.004, 0.996)]; };
  const headPart = new Clay(), hairDark = [0.035, 0.02, 0.014], heart = [0, 0.2, 0.02];
  headPart.cast(manSkull, heart, 52, 42, spread(PI, 0.42), rows([-88, -64, -47, -38, -30, -23, -16, -8, 0, 10, 24, 40, 58]), (x, y, z, n) => {
    const a = open(manSkull, x, y, z, n, 0.06), h = z < 0 && y > 0.06 ? ramp(-0.05, -0.075, z) * ramp(0.09, 0.125, y) : 0;      // h: short hair behind the ears
    return { c: blend(warm(a), hairDark, h), f: h > 0.5 ? [0.8, 0, 0, 0.5] : SKIN, uv: planar(x, y, z, -0.26, -0.02, 0.52) };
  }, { hidden: (x, y, z) => (z > 0.06 && smile(x, y) < -0.0065 ? 2 : 0) });

  // lips, teeth, tongue and the glasses, all in one mesh
  const extras = new Clay(), white = tone('#fbf6ee'), gum = tone('#cf4a50'), lip = tone('#c06a56');
  for (const s of [-1, 1]) { const ear = curve([[0.02, -0.004], [0.5, -0.006], [0.72, 0.004], [0.88, 0.0125], [1, 0.004], [0.93, -0.012], [0.6, -0.03]]); headPart.grid(16, 9, (u, v) => { const [r, d] = ear(v), a = u * TAU, h = cos(a) * r * (0.052 + 0.006 * cos(a)), w = sin(a) * r * 0.034; return [s * (0.226 + d + 0.012 * r * cos(a) - w * 0.45), 0.226 + h, -0.022 - w]; }, (u, v) => ({ c: v < 0.42 ? [0.62, 0.36, 0.3] : [1, 0.82, 0.76], uv: [0.16, 0.5] })); }
  man.head.add(mesh(headPart, toy({ map: texture(manFace), env: 1.1 })));
  const rim = (a) => { const q = cos(a), p = sin(a), x = 0.1125 * Math.sign(q) * pow(abs(q), 0.8), y = p >= 0 ? lipUp(x) + 0.002 : lipLow(x) - 0.002; return [x, mix(0.1705, y, clamp(abs(p) * 5))]; };
  extras.grid(44, 6, (u, v) => { const [x, y] = rim(u * TAU), k = v < 0.17 ? 1.12 : 1 - pow((v - 0.17) / 0.83, 1.6), cy = 0.125, z = front(manCore, x, y); return [x * k, cy + (y - cy) * k, v < 0.17 ? z - 0.006 : z - 0.09 * pow((v - 0.17) / 0.83, 0.5) - 0.012]; }, (u, v) => ({ c: v < 0.17 ? tone('#6b3424') : dim(tone('#6d1220'), mix(0.6, 0.1, ramp(0.1, 0.8, v))), f: [0.9, 0, 0, 0.5] }), false);
  extras.grid(48, 7, (u, v) => { const a = u * TAU, b = v * TAU, [x, y] = rim(a), m = sin(a) >= 0 ? 0.0074 : 0.0118, q = m * (0.55 + 0.45 * pow(abs(sin(a)), 0.5)), z = front(manCore, x, y); return [x + cos(a) * cos(b) * q * 0.7, y + sin(a) * cos(b) * q, z + 0.002 + sin(b) * q]; }, () => ({ c: lip, f: [0.45, -1, 0.6, 0.25] }));
  extras.grid(8, 40, (u, v) => { const x = mix(-0.094, 0.094, v), a = u * TAU, side = pow(clamp(1 - (x / 0.0945) ** 2), 0.22), gap = pow(abs(cos(x * 170)), 24), hy = 0.0185 * side + 1e-4, hz = 0.0095 * side + 1e-4; return [x, 0.1385 + 1.75 * x * x + Math.sign(sin(a)) * pow(abs(sin(a)), 0.6) * hy + (sin(a) < 0 ? 0.0022 * gap : 0), 0.196 - 3.1 * x * x + Math.sign(cos(a)) * pow(abs(cos(a)), 0.6) * hz * (1 - 0.13 * gap)]; }, (u, v, p) => ({ c: dim(white, mix(0.4, 1, ramp(0.14, 0.188, p[2]))), f: ENAMEL }));
  extras.grid(22, 9, (u, v) => { const a = u * TAU, b = v * PI, r = sin(b), x = cos(a) * r; return [x * 0.066, 0.074 + sin(a) * r * 0.021 + x * x * 0.012 - 0.0045 * r * exp(-x * x * 40) * max(0, sin(a)) ** 2, 0.15 - cos(b) * 0.052]; }, (u, v, p) => ({ c: dim(gum, mix(0.35, 1.1, ramp(0.12, 0.19, p[2]))), f: ENAMEL }));
  const glass = [], frame = tone('#f4f3f0');
  for (const s of [-1, 1]) {
    const c = [s * 0.0915, 0.27, 0.238], yaw = s * 0.17, tilt = -0.07;
    const set = (x, y, z) => { const y1 = y * cos(tilt) - z * sin(tilt), z1 = y * sin(tilt) + z * cos(tilt); return [c[0] + x * cos(yaw) + z1 * sin(yaw), c[1] + y1, c[2] - x * sin(yaw) + z1 * cos(yaw)]; };
    const edge = (a) => { const q = cos(a), p = sin(a); return [q * 0.0755 * (1 + 0.05 * max(0, p)), p * (p > 0 ? 0.068 : 0.073) * (1 + 0.09 * q * q * max(0, p))]; };
    extras.grid(38, 7, (u, v) => { const a = u * TAU, b = v * TAU, e = edge(a), l = sqrt(e[0] ** 2 + e[1] ** 2), k = 1 + (0.0098 * Math.sign(cos(b)) * pow(abs(cos(b)), 0.7)) / l; return set(e[0] * k, e[1] * k, 0.0105 * Math.sign(sin(b)) * pow(abs(sin(b)), 0.7) + 0.003); }, () => ({ c: frame, f: ENAMEL }));
    const arm = curve([[s * 0.17, 0.294, 0.219], [s * 0.192, 0.294, 0.198], [s * 0.224, 0.29, 0.12], [s * 0.241, 0.284, 0.0], [s * 0.243, 0.262, -0.05]]);
    extras.grid(8, 10, (u, v) => { const p = arm(v), a = u * TAU, w = mix(0.0125, 0.007, v); return [p[0] + cos(a) * 0.0055 * s, p[1] + sin(a) * w, p[2] + cos(a) * 0.004 * (1 - v)]; }, () => ({ c: frame, f: ENAMEL }));
    glass.push({ set, edge });
  }
  const bridge = curve([[-0.026, 0.284, 0.244], [-0.013, 0.298, 0.252], [0, 0.302, 0.255], [0.013, 0.298, 0.252], [0.026, 0.284, 0.244]]);
  extras.grid(8, 10, (u, v) => { const p = bridge(v), a = u * TAU; return [p[0], p[1] + sin(a) * 0.0085, p[2] + cos(a) * 0.0075]; }, () => ({ c: frame, f: ENAMEL }));
  man.head.add(mesh(extras, toy({ env: 1.3 })));

  // the lenses: a sunset in a mirror. What you see in them moves when the head moves
  const sunset = canvas(512, 512, (g, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); for (const [t, c] of [[0, '#8a1440'], [0.16, '#d92a22'], [0.34, '#ff5510'], [0.52, '#ff8a14'], [0.655, '#ffd95e'], [0.665, '#ffc04a'], [0.67, '#c8400f'], [0.76, '#ff6a14'], [0.88, '#c2300f'], [1, '#5a0f1c']]) s.addColorStop(t, c); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const r = dice(11); for (let i = 0; i < 26; i++) spot(g, r() * W, mix(0.1, 0.6, r()) * H, mix(40, 130, r()), mix(4, 12, r()), r() < 0.5 ? '255,214,120' : '190,24,50', 0.5);
    g.fillStyle = '#4a1016'; for (let x = 0; x < W;) { const w = mix(8, 26, r()), h = pow(r(), 2.2) * 74 + 8; g.fillRect(x, 0.67 * H - h, w, h); x += w + r() * 6; }
  });
  const lensClay = new Clay(); for (const { set, edge } of glass) lensClay.grid(30, 5, (u, v) => { const e = edge(u * TAU), q = v * 1.02; return set(e[0] * q, e[1] * q, 0.0035 + 0.015 * (1 - q * q)); }, () => ({ c: [1, 1, 1], f: [0.09, 1, 1, 0.03] }));
  const sun = { value: 1 }, lens = new THREE.MeshPhysicalMaterial({ color: 0xff6a1a, roughness: 0.07, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
  lens.onBeforeCompile = (s) => { s.uniforms.sunset = { value: texture(sunset) }; s.uniforms.sun = sun; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D sunset; uniform float sun;').replace('#include <emissivemap_fragment>', 'vec3 bounce = reflect(-normalize(vViewPosition), normal); totalEmissiveRadiance += texture2D(sunset, vec2(0.5 + bounce.x * 0.42, 0.52 + bounce.y * 0.44)).rgb * sun;'); };
  man.head.add(mesh(lensClay, lens, { cast: false }));

  // the beard: a raised, combed band along the jaw, a full goatee, and two swept halves of a moustache
  const beardTop = curve([[0.04], [0.045], [0.085], [0.165], [0.142], [0.118], [0.12], [0.16], [0.4], [0.4]]);       // how high it grows, from the chin (0 degrees) round to the ear (108)
  const beardTall = (x, y, z) => {
    const a = atan2(abs(x), z) * 57.3, edge = min((beardTop(a / 108)[0] - y) * 0.8, (99 - a) * 0.0038), full = mix(0.026, 0.012, ramp(35, 85, a)) + 0.016 * exp(-((x / 0.06) ** 2) - ((y - 0.02) / 0.04) ** 2);
    return full * pow(clamp(min(edge, z > 0.06 ? (smile(x, y) - 0.0015) * 1.1 : 1) / 0.036), 0.55) - 0.004;
  };
  const beard = new Clay(), bearded = (x, y, z) => manCore(x, y, z) - beardTall(x, y, z), brown = tone('#4a2b1a'), brownTip = tone('#7a4a2a');
  beard.cast(bearded, heart, 64, 34, (u) => mix(-1.86, 1.86, u), rows([-80, -60, -46, -36, -28, -20, -12, -4, 8, 24, 40]), (x, y, z, n, a, b) => ({ c: dim(blend(brown, brownTip, ramp(0.2, 0.95, n[1] * 0.4 + n[2] * 0.6) * 0.5), mix(0.5, 1, open(manCore, x, y, z, n, 0.05))), f: [0.5, 0, 0.12, 0.4], uv: [a * 2.6 + 0.09 * sin(y * 60), y * 3.4] }), { hidden: (x, y, z) => (z > 0.06 && smile(x, y) < -0.0075 ? 2 : beardTall(x, y, z) < -0.003 ? 1 : 0) });
  for (const s of [-1, 1]) {
    const way = curve([[s * -0.004, 0.186], [s * 0.03, 0.19], [s * 0.066, 0.184], [s * 0.1, 0.176], [s * 0.128, 0.157], [s * 0.138, 0.128], [s * 0.13, 0.1]]);
    beard.grid(9, 18, (u, v) => { const [x, y] = way(v), q = way(min(1, v + 0.02)), p = way(max(0, v - 0.02)), t = unit([q[0] - p[0], q[1] - p[1], 0]), a = u * TAU, w = 0.0185 * pow(sin(PI * clamp(0.16 + v * 0.8)), 0.6), z = front(manCore, x, y); return [x - t[1] * cos(a) * w, y + t[0] * cos(a) * w, z + 0.001 + sin(a) * w * 0.95]; }, (u, v, p, n) => ({ c: blend(brown, brownTip, 0.35 * ramp(0, 1, n[1] + n[2] * 0.5)), f: [0.5, 0, 0.12, 0.4], uv: [u * 2.2, v * 1.2] }));
  }
  const strands = canvas(256, 256, (g, W, H) => { const r = dice(3); g.fillStyle = '#777'; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, l = mix(50, 150, r()), w = mix(0.8, 3.2, r()), v = r() < 0.5 ? mix(0, 90, r()) : mix(150, 255, r()), b = mix(-8, 8, r()); g.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},.5)`; g.lineWidth = w; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + b, y + oy + l / 2, x + ox, y + oy + l); g.stroke(); } } });
  const strandBump = texture(strands, false, true), strandTone = texture(canvas(256, 256, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 0.5; g.globalCompositeOperation = 'multiply'; g.drawImage(strands, 0, 0); }), true, true);
  man.head.add(mesh(beard, toy({ map: strandTone, bump: strandBump, bumpScale: 3, env: 1 })));

  // the cap: six panels, seams with double stitches, a curved visor
  const capCloth = (map) => canvas(1024, 1024, (g, W, H) => {
    const r = dice(8), weave = canvas(128, 128, (p) => { p.fillStyle = map ? '#c4c4c4' : '#808080'; p.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? 0 : 4; x < 128; x += 8) { const v = r() < 0.5 ? 40 : 235; p.fillStyle = `rgba(${v},${v},${v},${map ? 0.2 * r() : 0.22})`; p.fillRect(x, y, 5, 3); } });
    g.fillStyle = g.createPattern(weave, 'repeat'); g.fillRect(0, 0, W, H);
    const stitch = (path, off) => { g.setLineDash([11, 6]); g.lineWidth = 3.4; g.strokeStyle = map ? '#fff' : '#e8e8e8'; g.beginPath(); path(off); g.stroke(); g.setLineDash([]); };
    for (let i = 0; i <= 6; i++) {
      const x = (i / 6) * W; g.fillStyle = map ? 'rgba(0,0,0,.7)' : '#000'; g.fillRect(x - 2.5, 0, 5, H * 0.62); for (const o of [-13, 13]) stitch((q) => { g.moveTo(x + q, 0); g.lineTo(x + q, H * 0.62); }, o);
      if (i < 6) { const cx = ((i + 0.5) / 6) * W, cy = H * 0.34; for (const [a, b, w, c] of [[12, 13, 6, map ? '#fff' : '#eee'], [5, 6, 0, '#000']]) { g.beginPath(); g.ellipse(cx, cy, a, b, 0, 0, TAU); if (w) { g.lineWidth = w; g.strokeStyle = c; g.stroke(); } else { g.fillStyle = c; g.fill(); } } }
    }
    stitch(() => { g.moveTo(0, 0.575 * H); g.lineTo(W, 0.575 * H); }); for (let i = 0; i < 6; i++) stitch(() => { const y = H * (0.68 + i * 0.045); g.moveTo(0, y); g.lineTo(W, y); });
  });
  const cap = new Clay(), felt = tone('#272f42'), under = tone('#161a24'), capAt = [0, 0.385, -0.014];
  const capRim = (a) => -0.004 + 0.034 * cos(a) + 0.004 * cos(2 * a);
  const capSkin = (a, e) => { const f = exp(-((atan2(sin(a), cos(a)) / 0.8) ** 2)), seam = 1 - pow(abs(sin(a * 3)), 0.22), c = cos(e), r = pow(c, 0.62 - 0.1 * f) * (1 - 0.014 * seam * (1 - e / 1.7)), h = sin(e); return [sin(a) * r * 0.247, capAt[1] + capRim(a) * (1 - h) + (0.205 + 0.012 * f * c) * pow(h, 0.94), capAt[2] + cos(a) * r * (0.258 + 0.01 * f)]; };
  cap.grid(60, 14, (u, v) => { const p = capSkin(u * TAU, pow(v, 1.12) * PI * 0.5); if (v < 0.03) p[1] -= 0.004; return p; }, (u, v, p) => ({ c: dim(felt, mix(0.7, 1, ramp(0, 0.16, v))), f: [0.88, 0, 0, 0.5], uv: [u, 1 - (1 - v) * 0.6] }));
  cap.grid(12, 4, (u, v) => { const a = u * TAU, e = v * PI * 0.5; return [sin(a) * cos(e) * 0.019, 0.585 + sin(e) * 0.014, capAt[2] + cos(a) * cos(e) * 0.019]; }, () => ({ c: felt, f: [0.88, 0, 0, 0.5], uv: [0.04, 0.2] }));
  const visor = (x, q) => { const a = x * 1.14, r = capSkin(a, 0.02), out = 0.158 * pow(max(0, 1 - x * x), 0.42), w = max(0, q); return [r[0] * (1 + 0.1 * w * (1 - x * x * 0.6)), r[1] - 0.003 - (0.065 + 0.1 * w + 0.3 * x * x) * w * out, r[2] + q * out]; };
  cap.grid(30, 16, (u, v) => { const x = (u * 2 - 1) * 0.999, t = v * 2 - 1, s = visor(x, v < 1e-6 || v > 1 - 1e-6 ? -0.12 : 1.1 - 1.22 * pow(abs(t), 1.6) > 1 ? 1 : 1.1 - 1.22 * pow(abs(t), 1.6)); s[1] -= Math.sign(t) * 0.0062 * min(1, pow(abs(t) * 6, 0.6)); return s; }, (u, v) => ({ c: v < 0.5 ? felt : under, f: [0.88, 0, 0, 0.5], uv: [mix(0.08, 0.92, u), v < 0.5 ? mix(0.34, 0.06, pow(v * 2, 0.8)) : 0.03] }));
  man.head.add(mesh(cap, toy({ map: texture(capCloth(true)), bump: texture(capCloth(false), false), bumpScale: 2, env: 0.8 })));

  // ---------- things both of them stand on: a turned base with a snow top and an engraved brass plate. The small picture holds the plate, a shirt and a zip
  const sheet = (name, bump) => canvas(1024, 1024, (g, W) => {
    g.fillStyle = bump ? '#808080' : '#fff'; g.fillRect(0, 0, W, W); const r = dice(name.length * 7 + 1);
    const box = (x, y, w, h, q) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, q) : g.rect(x, y, w, h); };
    if (!bump) { const b = g.createLinearGradient(0, 0, 0, 210); b.addColorStop(0, '#ffe09a'); b.addColorStop(0.5, '#f0bd5c'); b.addColorStop(1, '#d29a3c'); g.fillStyle = b; } else g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, W, 210);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,240,200' : '90,55,10'},${r() * 0.12})`; g.fillRect(r() * W - 200, r() * 210, 100 + r() * 500, 1); }
    g.lineWidth = 4; g.strokeStyle = bump ? '#303030' : '#6b4514'; box(12, 11, W - 24, 188, 14); g.stroke();
    for (const x of [46, W - 46]) { g.fillStyle = bump ? '#d8d8d8' : '#f6dca0'; g.beginPath(); g.arc(x, 105, 13, 0, TAU); g.fill(); g.strokeStyle = bump ? '#202020' : '#4a2d0a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 8, 110); g.lineTo(x + 8, 100); g.stroke(); }
    g.font = '212px "League Gothic", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const L = [...name], wide = L.map((c) => g.measureText(c).width), gap = min(34, (W - 160 - wide.reduce((a, b) => a + b, 0)) / (L.length - 1)); let x = W / 2 - (wide.reduce((a, b) => a + b, 0) + gap * (L.length - 1)) / 2;
    L.forEach((c, i) => { const cx = x + wide[i] / 2; if (!bump) { g.fillStyle = '#fff0c4'; g.fillText(c, cx + 2, 185); g.fillStyle = '#1a0a05'; g.fillText(c, cx, 181); } else { g.fillStyle = '#181818'; g.fillText(c, cx, 182); } x += wide[i] + gap; });
    // a shirt with a baroque print, and a zip
    if (!bump) { g.save(); g.beginPath(); g.rect(560, 256, 464, 464); g.clip(); g.fillStyle = '#f2ebdc'; g.fillRect(560, 256, 464, 464); const q = dice(4); for (let i = 0; i < 120; i++) { const cx = 560 + q() * 464, cy = 256 + q() * 464, R = mix(12, 34, q()), a0 = q() * TAU; g.strokeStyle = q() < 0.6 ? '#7a1622' : q() < 0.5 ? '#2a1a18' : '#c08a2e'; g.lineWidth = mix(4, 9, q()); g.beginPath(); for (let k = 0; k <= 26; k++) { const f = k / 26, aa = a0 + f * 8, rr = R * (1 - f * 0.85); g.lineTo(cx + cos(aa) * rr, cy + sin(aa) * rr); } g.stroke(); } g.restore(); }
    g.fillStyle = bump ? '#707070' : '#23242b'; g.fillRect(16, 256, 96, 512); for (let i = 0; i < 32; i++) { g.fillStyle = bump ? '#f0f0f0' : '#d9dde6'; box(i % 2 ? 34 : 58, 258 + i * 16, 36, 11, 4); g.fill(); }
  });
  const BLANK = [0.33, 0.25], pedestal = (clay, lacquer) => {
    const ring = (R, y, r, f, c, n = 40) => clay.grid(n, 5, (u, v) => { const a = u * TAU, b = v * TAU; return [sin(a) * (R + sin(b) * r), y + cos(b) * r, cos(a) * (R + sin(b) * r)]; }, () => ({ c, f })), brass = tone('#d9a550');
    ring(0.318, 0.0125, 0.0115, BRASS, brass); ring(0.2795, 0.1115, 0.006, BRASS, brass);
    const cone = (y) => 0.3165 - (y - 0.02) * 0.4, side = curve([[0.318, 0.012], [cone(0.022), 0.022], [cone(0.05), 0.05], [cone(0.08), 0.08], [cone(0.1), 0.1], [0.279, 0.112]]);
    clay.grid(40, 7, (u, v) => { const [r, y] = side(v), a = u * TAU; return [sin(a) * r, y, cos(a) * r]; }, (u, v) => ({ c: dim(lacquer, mix(0.6, 1, ramp(0, 0.25, v))), f: LACQUER }));
    clay.grid(40, 6, (u, v) => { const a = u * TAU, n = sin(a * 3 + 1) * 0.5 + sin(a * 5 + 2.2) * 0.35 + sin(a * 11) * 0.12, q = 1 - v, r = q * (0.272 + 0.006 * n); return [sin(a) * r, 0.112 + 0.016 * pow(1 - q * q, 0.5) + 0.006 * n * q * (1 - q) + 0.004 * sin(r * 40 + a * 2) * (1 - q) * q * 4, cos(a) * r]; }, (u, v) => ({ c: dim(tone('#aebcd8'), mix(0.6, 0.95, ramp(0, 0.3, v))), f: SNOW }));
    clay.grid(26, 6, (u, v) => { const s = u * 2 - 1, t = v * 2 - 1, e = 1 - max(pow(abs(s), 14), pow(abs(t), 5)), a = s * 0.94, y = 0.0615 + t * 0.0415, r = cone(y) + 0.0085 * pow(clamp(e), 0.4) - 0.001; return [sin(a) * r, y, cos(a) * r]; }, (u, v) => ({ c: [1, 1, 1], f: [0.34, 0.62, 0.35, 0.2], uv: [u, 1 - (1 - v) * 0.205] }));
  };

  await new Promise((r) => setTimeout(r));      // a breath: a tap on the guest list gets its answer
  // ====================================================================================== SQUAHHH, the body
  const manStill = new Clay(), jeans = tone('#22242e'), wheat = tone('#a97e52'), sole = tone('#5b3a22'), skin = tone('#e6ab83'); manStill.blank = BLANK;
  pedestal(manStill, tone('#6a1626'));
  // jeans and winter boots
  const legs = (x, y, z) => { const X = abs(x), f = 0.0035 * sin(y * 150 + X * 40) * ramp(0.14, 0.2, y) * ramp(0.27, 0.2, y); return smin(bone(X, y, z, 0.07, 0.31, 0, 0.088, 0.17, 0.004, 0.07, 0.056) - f, bone(X, y, z, 0, 0.32, 0, 0.05, 0.3, 0, 0.08, 0.08), 0.03); };
  const boots = (x, y, z) => { const X = abs(x) - 0.092 - max(0, z) * 0.25; let d = smin(bone(X, y, z, 0, 0.165, -0.005, 0, 0.15, 0, 0.05), egg(X, y - 0.143, z - 0.052, 0.049, 0.036, 0.075), 0.035); d = smax(d, 0.122 - y, 0.006); return min(d, smax(smax(egg(X, y - 0.125, z - 0.03, 0.057, 0.04, 0.106), abs(y - 0.125) - 0.009, 0.006), -9, 0.001)); };
  manStill.sculpt(legs, [-0.18, 0.13, -0.12, 0.18, 0.3, 0.12], 0.024, (x, y, z, n) => ({ c: dim(jeans, mix(0.5, 1, open(legs, x, y, z, n, 0.06)) * mix(1, 0.55, ramp(0.2, 0.28, y))), f: CLOTH }), (x, y) => y < 0.285);
  manStill.sculpt(boots, [-0.2, 0.1, -0.12, 0.2, 0.23, 0.16], 0.0162, (x, y, z, n) => { const lace = z > 0.03 && y > 0.155 && abs(abs(x) - 0.105) < 0.024 && sin(y * 330) > 0.1; return { c: y < 0.134 ? sole : lace ? tone('#ff7a1f') : dim(wheat, mix(0.45, 1, open(boots, x, y, z, n, 0.05))), f: y < 0.134 ? CLOTH : [0.62, 0, 0.15, 0.4] }; }, (x, y) => y < 0.21);

  // the hand: rock and roll. Built around the middle of the palm, fingers up, thumb toward +x, palm toward you
  const horns = (x, y, z) => {
    let d = egg(x, y, z, 0.043, 0.047, 0.025); d = smin(d, bone(x, y, z, 0, -0.03, -0.003, 0, -0.1, -0.006, 0.026, 0.027), 0.03);
    d = smin(d, bone(x, y, z, 0.03, 0.03, -0.002, 0.041, 0.112, 0.006, 0.0145, 0.0125), 0.012); d = smin(d, bone(x, y, z, -0.032, 0.026, -0.002, -0.052, 0.098, 0.006, 0.0135, 0.0115), 0.012);
    for (const [q, h] of [[0.0105, 0.05], [-0.0125, 0.046]]) d = smin(d, min(bone(x, y, z, q, 0.036, 0.0, q, h + 0.009, 0.017, 0.0135), bone(x, y, z, q, h + 0.009, 0.017, q, 0.016, 0.031, 0.0128)), 0.006);
    return smin(d, min(bone(x, y, z, 0.037, -0.012, 0.006, 0.03, 0.013, 0.036, 0.0155), bone(x, y, z, 0.03, 0.013, 0.036, -0.008, 0.022, 0.046, 0.0145, 0.0125)), 0.008);
  };
  const turnZ = (a, S, at, tip = 0) => { const c = cos(a), s = sin(a), ct = cos(tip), st = sin(tip); return ([x, y, z], w) => { const y1 = y * ct - z * st, z1 = y * st + z * ct, k = w ? S : 1; return [(x * c - y1 * s) * k + at[0] * w, (x * s + y1 * c) * k + at[1] * w, z1 * k + at[2] * w]; }; };
  manStill.move = turnZ(0.13, 1.12, [-0.352, 0.822, 0.062], 0.06);
  manStill.sculpt(horns, [-0.085, -0.075, -0.05, 0.075, 0.14, 0.075], 0.009, (x, y, z, n) => ({ c: dim(skin, mix(0.5, 1.05, open(horns, x, y, z, n, 0.035))), f: SKIN }), (x, y) => y > -0.07);
  manStill.move = null;
  // shirt, zip, a compass on a chain
  const trunk = curve([[0.29, 0.11, 0.09], [0.246, 0.168, 0.14], [0.252, 0.202, 0.17], [0.33, 0.216, 0.185], [0.42, 0.213, 0.183], [0.5, 0.203, 0.168], [0.565, 0.183, 0.145], [0.612, 0.14, 0.115], [0.645, 0.085, 0.075]]);
  const pillow = (q) => pow(abs(sin(PI * q)), 0.5), baffle = (y) => (y - 0.252) / 0.0715;
  const coat = (u, v) => { const [y, rx, rz] = trunk(v), a = u * TAU, near = atan2(sin(a), cos(a)), q = baffle(y), p = v < 0.12 ? 0.6 : pillow(q), fold = 0.0022 * sin(a * 11 + floor(q) * 2.4) * (1 - p) + 0.0016 * sin(a * 5 + q * 3), k = 0.02 * p - 0.008 + fold - 0.013 * exp(-((near / 0.1) ** 2)); return [sin(a) * (rx + k), y, cos(a) * (rz + k)]; };
  const chestZ = (x, y) => { let v = 0.5; for (let i = 0; i < 14; i++) v += (y - trunk(v)[0]) * 1.6; const [, rx, rz] = trunk(clamp(v)); return rz * sqrt(max(0.05, 1 - (x / rx) ** 2)); };
  manStill.grid(10, 10, (u, v) => { const y = mix(0.41, 0.635, v), x = (u * 2 - 1) * mix(0.03, 0.095, ramp(0, 0.45, v)); return [x, y, chestZ(x, y) + 0.014]; }, (u, v, p) => ({ c: shade(mix(1, 0.35, ramp(0.55, 0.64, p[1]))), f: [0.75, 0, 0, 0.5], uv: [mix(0.56, 0.99, u), mix(0.31, 0.74, v)] }), false);
  manStill.grid(2, 18, (u, v) => { const x = mix(-0.0125, 0.0125, u), y = mix(0.258, 0.43, v); return [x, y, chestZ(0, y) + 0.004 + 0.012 * pillow(baffle(y))]; }, (u, v) => ({ c: [1, 1, 1], f: [0.35, 0.55, 0.2, 0.2], uv: [mix(0.017, 0.108, u), mix(0.26, 0.74, v)] }), false);
  const steel = tone('#cfd4de'), gold = tone('#e0b45a');
  manStill.grid(12, 6, (u, v) => { const a = u * TAU, b = v * PI; return [sin(a) * sin(b) * 0.007, 0.4 + cos(b) * 0.016, 0.207 + cos(a) * sin(b) * 0.005]; }, () => ({ c: steel, f: STEEL }));
  const chain = curve([[-0.075, 0.61, 0.135], [-0.05, 0.545, 0.172], [0, 0.488, 0.188], [0.05, 0.545, 0.172], [0.075, 0.61, 0.135]]);
  manStill.grid(5, 40, (u, v) => { const p = chain(v), a = u * TAU, r = 0.0032 * (0.75 + 0.45 * abs(sin(v * PI * 26))); return [p[0], p[1] + sin(a) * r, p[2] + cos(a) * r]; }, () => ({ c: tone('#8f949e'), f: STEEL }));
  const compass = (x, y, z) => { const r = sqrt(x * x + y * y), a = atan2(y, x), star = r - 0.0125 - 0.0055 * pow(abs(cos(a * 2)), 8); return max(min(max(star, abs(z) - 0.0035), sqrt((r - 0.0175) ** 2 + z * z) - 0.0028), -9); };
  manStill.move = ([x, y, z], w) => [x, y + 0.468 * w, z + 0.193 * w]; manStill.sculpt(compass, [-0.024, -0.024, -0.01, 0.024, 0.024, 0.01], 0.0042, () => ({ c: gold, f: BRASS })); manStill.move = null;
  // the neck is a spring, as it should be
  const coil = (clay, y0, y1, r, z0, wire = 0.0062, turns = 3, c = steel, f = STEEL) => clay.grid(5, turns * 10, (u, v) => { const a = v * turns * TAU, b = u * TAU, R = r + cos(b) * wire; return [cos(a) * R, mix(y0, y1, v) + sin(b) * wire, sin(a) * R + z0]; }, () => ({ c, f }));
  coil(manStill, 0.6, 0.69, 0.05, -0.01);
  squahhh.add(mesh(manStill, toy({ map: texture(sheet('SQUAHHH', false)), bump: texture(sheet('SQUAHHH', true), false), bumpScale: 2.4, env: 1.2 }), { receive: true }));

  // the puffy coat
  const quilt = texture(canvas(512, 256, (g, W, H) => { const r = dice(15); g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); for (let i = 0; i < 420; i++) { const x = r() * W, top = r() < 0.5, l = mix(20, 120, r() * r()), v = r() < 0.55 ? 40 : 225, y0 = top ? 0 : H, y1 = top ? l : H - l, b = mix(-26, 26, r()), s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, `rgba(${v},${v},${v},.34)`); s.addColorStop(1, `rgba(${v},${v},${v},0)`); g.strokeStyle = s; g.lineWidth = mix(2, 8, r()); for (const o of [-W, 0, W]) { g.beginPath(); g.moveTo(x + o, y0); g.quadraticCurveTo(x + o + b * 0.3, (y0 + y1) / 2, x + o + b, y1); g.stroke(); } } g.setLineDash([9, 7]); g.lineWidth = 5; g.strokeStyle = '#d8d8d8'; for (const y of [9, H - 9]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }), false, true);
  const jacket = new Clay(), down = tone('#eef2f8'), NYLON = [0.48, 0, 0.32, 0.34], seam = (p) => mix(0.66, 1, ramp(0.0, 0.75, p));
  jacket.grid(36, 36, coat, (u, v, p) => { const q = baffle(p[1]), a = abs(atan2(sin(u * TAU), cos(u * TAU))); return { c: dim(down, seam(v < 0.12 ? 0.5 : pillow(q)) * mix(1, 0.5, ramp(0.56, 0.65, p[1])) * mix(0.45, 1, ramp(0.235, 0.275, p[1])) * (1 - 0.25 * exp(-(((a - 1.57) / 0.45) ** 2)) * ramp(0.3, 0.5, p[1]))), f: NYLON, uv: [u * 5, q] }; });
  const zRef = () => [0, 0, 1], sleeve = (P, R, n) => { const path = curve(P), size = curve(R.map((r) => [r])); jacket.grid(16, 28, limb(path, zRef, (a, v) => { const r = size(v)[0] * (1 - pow(v, 26) * 0.55) + 0.017 * pillow(v * n) - 0.006 + 0.0018 * sin(a * 7 + floor(v * n) * 2) * (1 - pillow(v * n)); return [r, r]; }), (u, v, p) => ({ c: dim(down, seam(pillow(v * n)) * mix(0.55, 1, ramp(0, 0.3, v))), f: NYLON, uv: [u * 2, v * n] })); };
  sleeve([[-0.115, 0.56, 0], [-0.2, 0.527, 0.008], [-0.288, 0.51, 0.026], [-0.338, 0.565, 0.042], [-0.348, 0.65, 0.05], [-0.35, 0.722, 0.056]], [0.066, 0.07, 0.068, 0.064, 0.06, 0.052], 5);
  sleeve([[0.115, 0.56, 0], [0.205, 0.512, 0.006], [0.262, 0.432, 0.026], [0.268, 0.365, 0.066], [0.232, 0.33, 0.12], [0.13, 0.31, 0.105]], [0.066, 0.07, 0.068, 0.064, 0.058, 0.05], 5);
  squahhh.add(mesh(jacket, toy({ bump: quilt, bumpScale: 2, env: 0.9 }), { receive: true }));

  // the black fur: a shawl collar and a cuff. On a phone they are small, so fewer layers do
  const SHELLS = stage.phone ? 7 : 10, black = new Clay(), out = (p) => unit([p[0], 0.12, p[2] + 0.03]);
  const shawl = curve([[0.036, 0.405, 0.186], [0.07, 0.475, 0.184], [0.108, 0.55, 0.148], [0.136, 0.61, 0.066], [0.118, 0.645, -0.038], [0, 0.66, -0.092], [-0.118, 0.645, -0.038], [-0.136, 0.61, 0.066], [-0.108, 0.55, 0.148], [-0.07, 0.475, 0.184], [-0.036, 0.405, 0.186]]);
  const hairy = (nu, nv, at, { band, long, tu, tv, comb }) => (clay) => clay.grid(nu, nv, at, (u, v, p, n, along) => ({ c: [1, 1, 1], uv: [u * tu, v * tv], more: { band: [band(u, v, p)], long: [long(u, v, p)], lay: combed(along, comb(u, v, p)) } }));
  hairy(8, 26, limb(shawl, out, (a, v) => { const k = pow(sin(PI * clamp(v * 0.94 + 0.03)), 0.45); return [0.047 * k, 0.03 * k]; }), { band: () => 1.4, long: (u, v) => 0.036 * pow(sin(PI * clamp(v * 0.9 + 0.05)), 0.3), tu: 1, tv: 5, comb: (u, v) => (v < 0.5 ? -1 : 1) * 0.5 })(black);
  hairy(10, 3, limb(curve([[-0.35, 0.706, 0.055], [-0.351, 0.728, 0.056], [-0.353, 0.75, 0.058]]), zRef, (a, v) => { const r = 0.046 + 0.013 * sin(PI * v); return [r, r]; }), { band: () => 1.4, long: () => 0.026, tu: 2, tv: 0.5, comb: () => 0.3 })(black);
  squahhh.add(fur(black, Array(8).fill('#10162a'), SHELLS, { tip: 0.032, root: 0.25 }));


  await new Promise((r) => setTimeout(r));
  // ====================================================================================== SVETLANA, the head. 0 is the top of the neck
  const svetlana = new THREE.Group(), lady = { head: new THREE.Group(), neck: 0.7, size: 0.95 };
  const ladySkull = (x, y, z) => {
    const X = abs(x);
    let d = egg(x, y - 0.315, z + 0.01, 0.219, 0.245, 0.23);
    d = smin(d, egg(x, y - 0.184, z - 0.045, 0.126, 0.138, 0.157), 0.11);
    d = smin(d, egg(x, y - 0.071, z - 0.134, 0.036, 0.032, 0.04), 0.075);
    d = smin(d, egg(X - 0.112, y - 0.208, z - 0.132, 0.055, 0.045, 0.055), 0.06);
    d = smin(d, bone(x, y, z, 0, 0.285, 0.21, 0, 0.21, 0.236, 0.008, 0.0145), 0.032);
    d = smin(d, egg(x, y - 0.2025, z - 0.2425, 0.0165, 0.0145, 0.0165), 0.016);
    d = smin(d, egg(X - 0.0135, y - 0.197, z - 0.231, 0.0095, 0.0085, 0.012), 0.01);
    d = smin(d, egg(X - 0.012, y - 0.1385, z - 0.196, 0.03, 0.0125, 0.019), 0.014); d = smin(d, egg(x, y - 0.1145, z - 0.194, 0.032, 0.0155, 0.022), 0.014);
    return d;
  };
  // the face is painted like a doll's: seen from the front, in the same units as the head
  const hairline = (a) => [sin(a) * 0.163, 0.245 + cos(a) * (cos(a) > 0 ? 0.212 : 0.24) - 0.012 * exp(-((sin(a) / 0.16) ** 2)) * (cos(a) > 0 ? 1 : 0)];
  const ladyFace = canvas(1536, 1536, (g, W) => {
    const k = W / 0.5, r = dice(9); g.setTransform(k, 0, 0, -k, W / 2, 0.53 * k); g.fillStyle = '#f7d0b6'; g.fillRect(-0.3, 0, 0.6, 0.6);
    spot(g, 0, 0.38, 0.16, 0.09, '255,234,216', 0.7); spot(g, 0, 0.12, 0.13, 0.1, '255,228,210', 0.75); spot(g, 0, 0.084, 0.03, 0.018, '255,240,228', 0.6); spot(g, 0, 0.26, 0.011, 0.07, '255,242,230', 0.55); spot(g, 0, 0.206, 0.009, 0.008, '255,250,244', 0.8);
    for (const s of [-1, 1]) {
      spot(g, s * 0.19, 0.15, 0.06, 0.12, '214,126,96', 0.5); spot(g, s * 0.122, 0.194, 0.075, 0.05, '242,96,112', 0.42, s * 0.5); spot(g, s * 0.13, 0.222, 0.038, 0.014, '255,246,236', 0.75, s * 0.6);
      spot(g, s * 0.0115, 0.1905, 0.0062, 0.0036, '150,60,52', 0.85, s * 0.5); spot(g, s * 0.021, 0.2, 0.006, 0.01, '214,130,108', 0.4); spot(g, s * 0.02, 0.255, 0.014, 0.05, '214,140,114', 0.35);
    }
    spot(g, 0, 0.181, 0.02, 0.008, '206,116,96', 0.35); spot(g, 0, 0.0935, 0.032, 0.007, '200,108,90', 0.45);

    // eyes, in units of half an eye: x runs from the inner corner (-1) to the outer (1)
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * 0.0835, 0.2515); g.scale(s * 0.0595, 0.0595); g.rotate(0.07);
      spot(g, 0.1, 0.55, 1.35, 0.75, '188,104,86', 0.55); spot(g, 0.95, 0.45, 0.7, 0.45, '120,44,56', 0.55, 0.5); spot(g, 0.1, -0.6, 1.1, 0.3, '214,130,112', 0.3);
      const upper = () => { g.moveTo(-1, -0.18); g.bezierCurveTo(-0.78, 0.22, -0.4, 0.51, 0.08, 0.515); g.bezierCurveTo(0.54, 0.52, 0.86, 0.42, 1.03, 0.25); };
      // the lid with a little rose gold
      g.beginPath(); upper(); g.bezierCurveTo(0.98, 0.7, 0.56, 0.97, 0.08, 0.96); g.bezierCurveTo(-0.46, 0.95, -0.84, 0.46, -1, -0.18); const lid = g.createLinearGradient(-1, 0, 1, 0); lid.addColorStop(0, '#f3c0a8'); lid.addColorStop(0.45, '#dd947b'); lid.addColorStop(1, '#94424a'); g.fillStyle = lid; g.fill(); spot(g, 0.02, 0.78, 0.4, 0.12, '255,236,216', 0.95);
      g.lineCap = 'round'; g.strokeStyle = 'rgba(122,56,48,.75)'; g.lineWidth = 0.036; g.beginPath(); g.moveTo(-0.84, 0.36); g.bezierCurveTo(-0.5, 0.86, -0.2, 1.0, 0.1, 1.0); g.bezierCurveTo(0.55, 1.0, 0.92, 0.8, 1.16, 0.52); g.stroke();
      // the eye itself
      g.save(); g.beginPath(); upper(); g.bezierCurveTo(0.84, -0.18, 0.48, -0.5, 0.04, -0.5); g.bezierCurveTo(-0.4, -0.5, -0.76, -0.34, -1, -0.18); g.closePath(); g.fillStyle = '#fdfaf6'; g.fill(); g.clip();
      spot(g, -0.95, -0.14, 0.3, 0.2, '236,130,124', 0.8); spot(g, 1.0, 0.12, 0.3, 0.3, '220,160,150', 0.6);
      const ix = 0.02, iy = 0.055, R = 0.545, iris = g.createRadialGradient(ix, iy, 0.05, ix, iy, R); for (const [t, c] of [[0, '#d8e6c8'], [0.36, '#bfdcc8'], [0.62, '#82b8b8'], [0.84, '#4a8592'], [0.93, '#1f3f4c'], [1, '#13242c']]) iris.addColorStop(t, c); g.fillStyle = iris; g.beginPath(); g.arc(ix, iy, R, 0, TAU); g.fill();
      for (let i = 0; i < 110; i++) { const a = r() * TAU, q = mix(0.36, 0.48, r()); g.strokeStyle = r() < 0.5 ? 'rgba(240,250,230,.4)' : 'rgba(24,58,70,.4)'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(ix + cos(a) * 0.22, iy + sin(a) * 0.22); g.lineTo(ix + cos(a) * q, iy + sin(a) * q); g.stroke(); }
      spot(g, ix, iy, 0.32, 0.32, '226,186,96', 0.5); spot(g, ix, iy - 0.33, 0.36, 0.18, '226,250,240', 0.7); g.fillStyle = '#07090c'; g.beginPath(); g.arc(ix, iy, 0.265, 0, TAU); g.fill();
      const lash = g.createLinearGradient(0, 0.58, 0, 0.0); lash.addColorStop(0, 'rgba(30,14,26,.9)'); lash.addColorStop(1, 'rgba(30,14,26,0)'); g.fillStyle = lash; g.fillRect(-1.2, 0, 2.4, 0.8); g.restore();
      // the lash line with a wing, then the lashes
      g.fillStyle = '#140b0d'; g.beginPath(); g.moveTo(-1.05, -0.21); g.bezierCurveTo(-0.78, 0.2, -0.4, 0.47, 0.08, 0.475); g.bezierCurveTo(0.54, 0.48, 0.86, 0.38, 1.0, 0.19); g.bezierCurveTo(1.16, 0.26, 1.28, 0.38, 1.42, 0.6); g.bezierCurveTo(1.12, 0.62, 0.8, 0.7, 0.16, 0.7); g.bezierCurveTo(-0.42, 0.7, -0.86, 0.36, -1.05, -0.21); g.fill();
      const top = curve([[-0.84, 0.16], [-0.5, 0.49], [-0.08, 0.66], [0.36, 0.68], [0.76, 0.62], [1.08, 0.54], [1.34, 0.56]]); for (let i = 0; i <= 17; i++) { const t = i / 17, [x, y] = top(t), a = mix(2.15, 0.5, pow(t, 0.85)), l = mix(0.16, 0.56, pow(t, 1.05)) * (i % 2 ? 0.8 : 1), w = 0.034, ex = x + cos(a) * l + 0.08 * l, ey = y + sin(a) * l, mx = x + cos(a - 0.55) * l * 0.5, my = y + sin(a - 0.55) * l * 0.5; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(mx - w * 0.6, my, ex, ey); g.quadraticCurveTo(mx + w * 0.8, my - w, x + w, y - w); g.fill(); }
      g.strokeStyle = 'rgba(120,54,50,.7)'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(1.02, 0.18); g.bezierCurveTo(0.84, -0.2, 0.48, -0.52, 0.04, -0.52); g.bezierCurveTo(-0.34, -0.52, -0.6, -0.42, -0.8, -0.3); g.stroke(); g.strokeStyle = '#1a0e10'; g.lineWidth = 0.042; g.beginPath(); g.moveTo(1.03, 0.2); g.bezierCurveTo(0.92, -0.03, 0.78, -0.24, 0.58, -0.37); g.stroke();
      for (let i = 0; i < 9; i++) { const t = i / 8, x = mix(0.1, 0.94, t), y = mix(-0.52, 0.0, pow(t, 2.4)), l = mix(0.07, 0.15, t); g.lineWidth = 0.018; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.5, y - l); g.stroke(); }
      // brow: soft at the inner end, a high arch, a thin tail
      for (let i = 0; i < 900; i++) { const t = pow(r(), 0.85), x = mix(-0.86, 1.42, t), mid = 1.21 + 0.3 * sin(clamp(t / 0.68) * PI * 0.5) - (t > 0.62 ? pow((t - 0.62) / 0.38, 1.6) * 0.36 : 0), half = mix(0.145, 0.03, pow(t, 1.4)), y = mid + (r() * 2 - 1) * half, a = mix(1.05, -0.62, ramp(0.05, 0.95, t)), l = mix(0.17, 0.12, t); g.strokeStyle = `rgba(${r() < 0.65 ? '104,70,44' : '156,114,76'},${0.7 * ramp(-0.04, 0.22, t)})`; g.lineWidth = 0.018; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l * 0.7); g.stroke(); }
      g.restore();
      const hx = s * 0.0835; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(hx - 0.009, 0.2665, 0.0086, 0.0076, 0.4, 0, TAU); g.fill(); g.globalAlpha = 0.85; g.beginPath(); g.ellipse(hx + 0.0115, 0.2435, 0.0036, 0.0036, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    }

    // red lips with the start of a smile
    const line = (x) => 0.1295 + 2.1 * x * x + 0.0022 * exp(-((x / 0.012) ** 2));
    g.beginPath(); g.moveTo(-0.055, 0.1365); g.bezierCurveTo(-0.037, 0.144, -0.022, 0.1535, -0.0115, 0.1535); g.bezierCurveTo(-0.0065, 0.1535, -0.004, 0.149, 0, 0.149); g.bezierCurveTo(0.004, 0.149, 0.0065, 0.1535, 0.0115, 0.1535); g.bezierCurveTo(0.022, 0.1535, 0.037, 0.144, 0.055, 0.1365); g.bezierCurveTo(0.042, 0.1125, 0.022, 0.097, 0, 0.097); g.bezierCurveTo(-0.022, 0.097, -0.042, 0.1125, -0.055, 0.1365);
    const red = g.createLinearGradient(0, 0.1535, 0, 0.097); red.addColorStop(0, '#d8152e'); red.addColorStop(0.4, '#a80b20'); red.addColorStop(0.48, '#e42038'); red.addColorStop(1, '#b81026'); g.fillStyle = red; g.fill();
    g.strokeStyle = '#4c0510'; g.lineWidth = 0.002; g.beginPath(); for (let i = 0; i <= 30; i++) { const x = mix(-0.0545, 0.0545, i / 30); g.lineTo(x, line(x)); } g.stroke(); for (const s of [-1, 1]) spot(g, s * 0.0555, 0.1375, 0.006, 0.005, '140,44,44', 0.6);
    spot(g, 0.002, 0.1135, 0.021, 0.0052, '255,204,204', 0.9); spot(g, -0.011, 0.1475, 0.008, 0.003, '255,184,188', 0.7); spot(g, 0.011, 0.1475, 0.008, 0.003, '255,184,188', 0.5);

    // the hairline: fine strokes combed away from the face
    for (let i = 0; i < 1900; i++) { const a = mix(-1.15, 1.15, r()), [x, y] = hairline(a), q = 1 + r() * r() * 0.5 - 0.02 + r() * 0.03, cx = x * q, cy = 0.245 + (y - 0.245) * q, d = atan2(y - 0.4, x) + mix(-0.2, 0.2, r()), l = mix(0.02, 0.05, r()); g.strokeStyle = `rgba(${r() < 0.5 ? '142,96,50' : r() < 0.6 ? '188,136,76' : '104,66,34'},${mix(0.25, 0.85, clamp((q - 1) * 9))})`; g.lineWidth = mix(0.0007, 0.0022, r()); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + cos(d) * l * 0.6 + sin(a) * 0.004, cy + sin(d) * l * 0.6, cx + cos(d) * l, cy + sin(d) * l - 0.006); g.stroke(); }
  });
  const ladyPart = new Clay();
  ladyPart.cast(ladySkull, heart, 46, 36, spread(PI, 0.42), rows([-88, -62, -46, -36, -28, -21, -14, -6, 4, 16, 32, 55, 90]), (x, y, z, n) => ({ c: blend(warm(open(ladySkull, x, y, z, n, 0.05)), [0.2, 0.12, 0.07], ramp(0.51, 0.55, y)), f: [0.52, -1 - 0.7 * ramp(0.24, 0.1, y), 0.42, 0.34], uv: planar(x, y, z, -0.25, 0.03, 0.5) }), { hidden: (x, y, z) => (z < -0.1 && y < 0.45 ? 1 : 0) });
  lady.head.add(mesh(ladyPart, toy({ map: texture(ladyFace), env: 1.1 })));

  // the hair: on each side one combed sheet from the parting to the cheek, and out of it long locks that fall in waves over the shoulders
  const parting = 0.012, honey = tone('#806a54'), gild = tone('#cfb68e'), light = tone('#fbeed6'), silk = [0.36, 0, 0.12, 0.34], mane = new Clay(); mane.tangent = [];
  const mantle = curve([[-0.38, 0.226, 0.19, 0.2], [-0.28, 0.238, 0.2, 0.2], [-0.18, 0.256, 0.214, 0.215], [-0.08, 0.262, 0.206, 0.225], [0.02, 0.246, 0.186, 0.228], [0.12, 0.234, 0.194, 0.234], [0.22, 0.236, 0.228, 0.242], [0.32, 0.238, 0.234, 0.246], [0.42, 0.219, 0.21, 0.234], [0.5, 0.168, 0.164, 0.19], [0.56, 0.08, 0.08, 0.1], [0.59, 0.0, 0.0, 0.0]]);
  const fall = (deg, y, lift) => { let t = clamp((y + 0.38) / 0.97); for (let i = 0; i < 4; i++) t = clamp(t + (y - mantle(t)[0]) * 1.1); const m = mantle(t), a = deg / 57.3, x = sin(a), z = cos(a); return [x * (m[1] + lift), y, z * ((z > 0 ? m[2] : m[3]) + lift)]; };
  const above = (z) => { let y = 0.7; for (let i = 0; i < 24; i++) y -= ladySkull(parting, y, z) * 0.9; return y; };
  // u runs along the parting, from the hairline (0) over the crown to the back of the head (1). near is the angle at the temple, far the angle at the shoulder
  const topAt = (u) => mix(0.2, -0.115, pow(u, 0.9)), nearAt = (u) => mix(50, 180, pow(u, 0.92)), farAt = (u) => mix(35, 180, pow(u, 0.85));
  const comb = (s, u, end, n) => {
    const z = topAt(u), y0 = above(z), from = mix(7, 172, ramp(0.55, 0.95, u)), near = nearAt(u), P = [[parting + s * 0.002, y0 + 0.004, z]];
    for (const [f, t, up] of [[0.07, 0.2, 0.6], [0.24, 0.48, 0.95], [0.5, 0.78, 1], [0.78, 0.94, 1]]) P.push(fall(s * mix(from, near, t), mix(y0, 0.25, f) + 0.012 * up * (1 - f), 0.012 * up));
    for (let i = 0; i < n; i++) { const y = mix(0.2, end, i / (n - 1)), f = (0.2 - y) / 0.42, q = f * 10 + near * 0.012, amp = mix(0.5, 11, ramp(0, 0.7, f)); P.push(fall(s * (mix(near, farAt(u), ramp(0, 0.65, f)) + sin(q) * amp), y, 0.012 + 0.022 * cos(q) * ramp(0, 0.35, f))); }      // the waves depend on the height, so neighbours fall together
    return P;
  };
  let seed = 40; const RIDGES = 7;
  for (const s of [-1, 1]) {
    const nu = 38, nv = 23, cols = []; for (let i = 0; i <= nu; i++) { const u = i / nu, way = curve(comb(s, u, mix(0.1, -0.1, ramp(0, 0.24, u)), 5)), c = [], edge = sqrt(max(0, 1 - (1 - clamp(u / 0.07)) ** 2)); for (let j = 0; j <= nv; j++) { const v = pow(j / nv, 1.2), p = way(v), ridge = pow(abs(cos(PI * u * RIDGES)), 0.8), o = unit([p[0], max(0, p[1] - 0.2) * 1.2, p[2]]), up = -0.016 + 0.034 * edge * pow(clamp(v / 0.12 + 0.12), 0.5) - (1 - ridge) * mix(0.004, 0.02, ramp(0.1, 0.9, v)) - mix(0.03, 0.045, ramp(0.08, 0.3, u)) * ramp(0.78, 1, v); c.push(add(p, o, up)); } cols.push(c); }
    mane.sheet(cols, (u, t) => { const v = pow(t, 1.2), ridge = pow(abs(cos(PI * u * RIDGES)), 0.8); return { c: dim(blend(blend(honey, gild, ramp(0.05, 0.55, v)), light, 0.35 * ramp(0.5, 1, v)), mix(0.5, 1.04, ridge * 0.7 + 0.3 * ramp(0, 0.05, u)) * mix(0.5, 1, ramp(0, 0.12, v))), f: silk, uv: [u * 12, v * 0.9] }; }, s > 0);
    const lock = (u, { end, wide, thick, pale = 1, high = 0.0, nu = 7, nv = 26, start = 0.3, wave = 1, tilt = 0, from = 0 }) => {
      const r = dice(seed++), way0 = curve(comb(s, u, end, 8)), way1 = from ? curve(comb(s, from, end, 8)) : null, way = (v) => { const t = mix(start, 1, v), q = way0(t), b = ramp(0.08, 0.5, v), o = way1 ? way1(t) : q, p = [mix(o[0], q[0], b), q[1], mix(o[2], q[2], b)], k = mix(-0.024, high, ramp(0, 0.3, v)) + 0.01 * wave * sin(v * 9 + u * 20) * v; return add(p, unit([p[0], 0.03, p[2]]), k); }, size = curve([[0.1], [0.6], [0.92], [1.02], [0.98], [0.95], [0.98], [0.94], [0.8], [0.52], [0.03]]), hue = mix(0.93, 1.07, r()) * pale, off = r();
      mane.grid(nu, nv, limb(way, (p) => unit([p[0], 0.03, p[2] + tilt]), (a, v) => { const q = size(v)[0]; return [wide * q, thick * pow(q, 0.8) * (cos(a) > 0 ? 1 : 0.6)]; }), (a, v) => { const c = blend(blend(honey, gild, ramp(-0.4, 0.1, v)), light, ramp(0.0, 0.85, v) * 0.9), crown = 0.5 + 0.5 * cos(a * TAU); return { c: dim(c, hue * mix(0.64, 1, ramp(0, 0.34, v)) * mix(0.45, 1.05, pow(crown, 0.6))), f: silk, uv: [off + a * round(wide * 64), off * 3 + v * 1.1] }; });
    };
    for (const [u, end] of [[0.12, -0.16], [0.32, -0.18], [0.58, -0.2], [0.85, -0.2]]) lock(u, { end, wide: 0.064, thick: 0.02, pale: 0.5, high: -0.02, nu: 6, nv: 12, start: 0.45 });
    for (let i = 0; i < RIDGES; i++) lock(i ? i / RIDGES + 0.012 : 0.028, { end: [-0.18, -0.28, -0.24, -0.3, -0.25, -0.3, -0.26][i], start: i ? 0.24 + (i % 3) * 0.055 : 0.34, from: i ? 0 : 0.07, wide: i ? 0.05 : 0.042, thick: 0.026, high: 0.006, tilt: i ? 0 : 0.06 });
    for (const [u, end] of [[0.09, -0.25], [0.21, -0.21], [0.36, -0.29], [0.5, -0.24]]) lock(u, { end, wide: 0.0165, thick: 0.014, high: 0.03, pale: 1.1, nu: 5, nv: 24, wave: 1.6 });
  }
  const fine = (light, dark, k) => canvas(256, 256, (g, W, H) => { const r = dice(17); g.fillStyle = light; g.fillRect(0, 0, W, H); for (let i = 0; i < 620; i++) { const x = r() * W, y = r() * H, l = mix(90, 256, r()), b = mix(-5, 5, r()); g.strokeStyle = `rgba(${r() < 0.55 ? dark : '255,255,255'},${mix(0.1, k, r())})`; g.lineWidth = mix(0.7, 2.2, r()); for (const ox of [-W, 0, W]) for (const oy of [-H, 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + b, y + oy + l / 2, x + ox, y + oy + l); g.stroke(); } } });
  const drift = { value: new THREE.Vector3() }, hairStuff = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: texture(fine('#f6f1e8', '96,74,52', 0.2), true, true), bumpMap: texture(fine('#808080', '0,0,0', 0.42), false, true), bumpScale: 1, clearcoat: 1, anisotropy: 0.85, sheen: 0.5, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ffe8c8'), envMapIntensity: 1.3 });
  hairStuff.onBeforeCompile = (s) => { withFinish(s); s.uniforms.drift = drift; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 drift;').replace('#include <project_vertex>', 'float hang = clamp((0.24 - position.y) / 0.45, 0.0, 1.0); transformed += drift * hang * hang;\n#include <project_vertex>'); };
  lady.head.add(mesh(mane, hairStuff));

  // earrings: a gold hoop with a drop
  const jewels = new Clay(); for (const s of [-1, 1]) {
    const c = [s * 0.141, 0.112, 0.15]; jewels.grid(18, 6, (u, v) => { const a = u * TAU, b = v * TAU, R = 0.02 + cos(b) * 0.0032; return [c[0] + sin(a) * R * 0.8, c[1] + cos(a) * R, c[2] + sin(b) * 0.0032 - s * sin(a) * R * 0.6 * s]; }, () => ({ c: gold, f: BRASS }));
    jewels.grid(8, 5, (u, v) => { const a = u * TAU, b = v * PI, r = sin(b) * 0.0085 * (0.5 + 0.5 * v); return [c[0] + sin(a) * r, c[1] - 0.021 - v * 0.026, c[2] + cos(a) * r]; }, () => ({ c: tone('#ff3355'), f: ENAMEL }));
  }
  lady.head.add(mesh(jewels, toy({ env: 1.6 })));

  await new Promise((r) => setTimeout(r));
  // ====================================================================================== SVETLANA, the body
  const ladyStill = new Clay(), glove = tone('#f3c7aa'), nail = tone('#d8102c'), noir = tone('#121218'); ladyStill.blank = BLANK;
  pedestal(ladyStill, tone('#0d4a38'));
  // long legs in black patent boots, the weight on one of them. Everything above the snow is a little taller than it was drawn
  const tall = 1.09, taller = ([x, y, z], w) => (w ? [x, 0.115 + (y - 0.115) * tall, z] : [x, y, z]), lift = (f) => ([x, y, z], w) => f([x, y, z], w).map((q, i) => (i === 1 && w ? q + 0.024 : q));
  const ladyLegs = (x, y, z) => {
    let a = min(bone(x, y, z, -0.066, 0.4, 0, -0.06, 0.258, 0.014, 0.05, 0.0335), bone(x, y, z, -0.06, 0.258, 0.014, -0.05, 0.156, -0.012, 0.0335, 0.0185)); a = smin(a, egg(x + 0.056, y - 0.222, z + 0.006, 0.029, 0.048, 0.03), 0.02);
    a = smin(a, bone(x, y, z, -0.05, 0.156, -0.012, -0.055, 0.1335, 0.054, 0.019, 0.0125), 0.018); a = smin(a, bone(x, y, z, -0.0495, 0.15, -0.032, -0.049, 0.118, -0.036, 0.0095, 0.0045), 0.01);
    let b = min(bone(x, y, z, 0.018, 0.4, 0.008, 0.052, 0.268, 0.062, 0.05, 0.0335), bone(x, y, z, 0.052, 0.268, 0.062, 0.078, 0.162, 0.012, 0.0335, 0.0185)); b = smin(b, egg(x - 0.064, y - 0.228, z - 0.032, 0.029, 0.048, 0.03), 0.02);
    b = smin(b, bone(x, y, z, 0.078, 0.162, 0.012, 0.112, 0.1335, 0.066, 0.019, 0.0125), 0.018); b = smin(b, bone(x, y, z, 0.071, 0.152, -0.006, 0.068, 0.118, -0.01, 0.0095, 0.0045), 0.01);
    return min(a, b);
  };
  ladyStill.move = taller; ladyStill.sculpt(ladyLegs, [-0.13, 0.105, -0.07, 0.14, 0.4, 0.12], 0.0135, (x, y, z, n) => { const bare = y > 0.322; return { c: bare ? dim(glove, mix(1, 0.4, ramp(0.33, 0.39, y))) : dim(noir, mix(0.6, 1, open(ladyLegs, x, y, z, n, 0.05))), f: bare ? SKIN : PATENT }; }, (x, y) => y < 0.385);
  // hands with red nails. Both are built around the palm, fingers up
  const tips = [[-0.031, 0.079, 0.006], [-0.0115, 0.091, 0.007], [0.0095, 0.0885, 0.007], [0.029, 0.074, 0.005], [0.049, 0.034, 0.008]];
  const rest = (x, y, z) => { let d = egg(x, y, z, 0.0265, 0.031, 0.0135); d = smin(d, bone(x, y, z, 0, -0.02, -0.002, 0.0, -0.075, -0.004, 0.0165, 0.0175), 0.02); [[-0.019, 0.02], [-0.0068, 0.025], [0.006, 0.025], [0.018, 0.02]].forEach(([a, b], i) => { const t = tips[i]; d = smin(d, bone(x, y, z, a, b, 0, t[0], t[1], t[2] - 0.004, 0.0088, 0.0066), 0.007); }); return smin(d, bone(x, y, z, 0.02, -0.008, 0, 0.049, 0.032, 0.004, 0.0095, 0.0072), 0.01); };
  const grip = (x, y, z) => { let d = egg(x - 0.004, y, z + 0.002, 0.023, 0.03, 0.0155); d = smin(d, bone(x, y, z, 0.004, -0.02, -0.006, 0.01, -0.075, -0.02, 0.0165, 0.0175), 0.02); for (let i = 0; i < 3; i++) { const q = 0.021 - i * 0.0172; d = smin(d, min(bone(x, y, z, -0.019, q, 0.006, -0.01, q + 0.001, 0.036, 0.0088, 0.0082), bone(x, y, z, -0.01, q + 0.001, 0.036, 0.012, q, 0.037, 0.0082, 0.0066)), 0.004); } d = smin(d, min(bone(x, y, z, -0.017, -0.028, 0.004, -0.036, -0.03, 0.026, 0.0078, 0.0072), bone(x, y, z, -0.036, -0.03, 0.026, -0.052, -0.021, 0.044, 0.0072, 0.0056)), 0.006); return smin(d, bone(x, y, z, 0.021, -0.004, 0.006, 0.016, 0.041, 0.027, 0.0095, 0.0072), 0.008); };
  const gripTips = [[0.0165, 0.021, 0.042], [0.0165, 0.004, 0.042], [0.0165, -0.0135, 0.042], [-0.055, -0.018, 0.048], [0.0155, 0.046, 0.032]];
  const manicured = (f, T) => (x, y, z, n) => { let d = 9; for (const t of T) d = min(d, sqrt((x - t[0]) ** 2 + (y - t[1]) ** 2 + (z - t[2]) ** 2)); const red = d < 0.0112; return { c: red ? nail : dim(glove, mix(0.45, 1.03, open(f, x, y, z, n, 0.025))), f: red ? PATENT : SKIN }; };
  ladyStill.move = lift(turnZ(-1.92, 1.15, [-0.15, 0.462, 0.172], 0.3)); ladyStill.sculpt(rest, [-0.05, -0.1, -0.03, 0.065, 0.105, 0.03], 0.0078, manicured(rest, tips.map((t) => [t[0], t[1] + 0.002, t[2] + 0.004])));
  ladyStill.move = lift(turnZ(-0.16, 1.12, [0.336, 0.655, 0.146], 0.05)); ladyStill.sculpt(grip, [-0.07, -0.105, -0.045, 0.05, 0.06, 0.06], 0.0078, manicured(grip, gripTips));
  // the candy cane: one strip per stripe, so the edges stay sharp
  const caneLong = 0.16, caneR = 0.031, caneAll = caneLong + PI * caneR + 0.018, cane = (s) => (s < caneLong ? [0.001, s - 0.05, 0.019] : s < caneLong + PI * caneR ? [0.001 + caneR - caneR * cos((s - caneLong) / caneR), caneLong - 0.05 + caneR * sin((s - caneLong) / caneR), 0.019] : [0.001 + 2 * caneR, caneLong - 0.05 - (s - caneLong - PI * caneR), 0.019]);
  const bands = 24, stripe = caneAll / (bands - 2); for (let i = 0; i < bands; i++) ladyStill.grid(9, 1, (u, v) => { const s = clamp((i - 1.5 + v + u * 2) * stripe, 0.0004, caneAll - 0.0004), p = cane(s), q = cane(min(caneAll, s + 0.002)), o = cane(max(0, s - 0.002)), t = unit(sub(q, o)), a = u * TAU, r = 0.0122 * pow(clamp(min(s, caneAll - s) / 0.011), 0.5); return [p[0] - t[1] * cos(a) * r, p[1] + t[0] * cos(a) * r, p[2] + sin(a) * r]; }, () => ({ c: i % 2 ? tone('#e01226') : tone('#fff8f2'), f: ENAMEL }));
  ladyStill.move = null;
  // the neck is a golden spring
  coil(ladyStill, 0.66, 0.76, 0.036, 0.0, 0.006, 3, gold, BRASS);
  svetlana.add(mesh(ladyStill, toy({ map: texture(sheet('SVETLANA', false)), bump: texture(sheet('SVETLANA', true), false), bumpScale: 2.4, env: 1.2 }), { receive: true }));

  // the coat
  const plush = new Clay(); plush.move = ([x, y, z], w) => [x, y + 0.024 * w, z]; const torso = curve([[0.425, 0.09, 0.08, -0.03], [0.384, 0.135, 0.118, -0.042], [0.386, 0.17, 0.146, -0.045], [0.425, 0.181, 0.154, -0.04], [0.475, 0.165, 0.138, -0.02], [0.527, 0.146, 0.124, -0.002], [0.578, 0.15, 0.124, 0.008], [0.624, 0.13, 0.108, 0.01], [0.662, 0.085, 0.075, 0.006]]);
  const swell = (b) => 0.0075 * pow(abs(sin(PI * b)), 0.6), bandAt = (y) => 1 + (0.603 - y) / 0.0405;
  hairy(26, 15, (u, v) => { const [y, rx, rz, cx] = torso(v), a = u * TAU, k = swell(bandAt(y)) - 0.012 * exp(-((atan2(sin(a), cos(a)) / 0.1) ** 2)); return [cx + sin(a) * (rx + k), y - 0.022 * sin(a) * ramp(0.52, 0.4, y), cos(a) * (rz + k)]; }, { band: (u, v, p) => clamp(bandAt(p[1]), 0, 6.98), long: (u, v) => 0.039 * (v < 0.12 ? 0.6 : 1) * (v > 0.9 ? 0.6 : 1), tu: 6, tv: 2, comb: () => -1 })(plush);
  const arm = (P, R) => { const size = curve(R.map((r) => [r])); hairy(12, 13, limb(curve(P), zRef, (a, v) => { const r = size(v)[0] + swell(v * 7); return [r, r]; }), { band: (u, v) => clamp(v * 7, 0, 6.98), long: (u, v) => 0.04 * mix(1, 0.55, ramp(0.9, 1, v)), tu: 2, tv: 2, comb: () => 0.8 })(plush); };
  arm([[-0.09, 0.602, 0], [-0.18, 0.578, -0.012], [-0.268, 0.522, -0.012], [-0.268, 0.474, 0.036], [-0.218, 0.462, 0.092]], [0.05, 0.06, 0.062, 0.06, 0.055, 0.034]);
  arm([[0.095, 0.6, 0], [0.185, 0.553, 0.012], [0.268, 0.487, 0.042], [0.312, 0.53, 0.095], [0.325, 0.603, 0.128]], [0.05, 0.06, 0.062, 0.062, 0.058, 0.034]);
  const wrap = curve([[0.024, 0.562, 0.136], [0.062, 0.6, 0.134], [0.112, 0.626, 0.104], [0.118, 0.662, 0.004], [0, 0.676, -0.08], [-0.118, 0.662, 0.004], [-0.112, 0.626, 0.104], [-0.062, 0.6, 0.134], [-0.024, 0.562, 0.136]]);
  hairy(7, 18, limb(wrap, out, (a, v) => { const k = pow(sin(PI * clamp(v * 0.94 + 0.03)), 0.45); return [0.045 * k, 0.032 * k]; }), { band: () => 7.5, long: (u, v) => 0.044 * pow(sin(PI * clamp(v * 0.9 + 0.05)), 0.3), tu: 1, tv: 4, comb: (u, v) => (v < 0.5 ? -1 : 1) * 0.5 })(plush);
  svetlana.add(fur(plush, ['#ff1f2e', '#ff6a0a', '#ffc80f', '#4fc12a', '#1c9be8', '#7a35e2', '#ff2f9a', '#ff2f9a'], SHELLS, { tip: 0.14, root: 0.22 }));

  // ====================================================================================== motion
  man.head.position.y = man.neck; lady.head.position.y = lady.neck; lady.head.scale.setScalar(lady.size);
  // every figure stands in a body group that can rock on its base; the group outside only holds place and turn
  for (const [who, g] of [[man, squahhh], [lady, svetlana]]) { who.body = new THREE.Group(); while (g.children.length) who.body.add(g.children[0]); who.body.add(who.head); g.add(who.body); }
  // the soft dark where a base meets the felt
  const dusk = canvas(128, 128, (g) => { const s = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of [[0, 0.8], [0.66, 0.8], [0.72, 0.62], [0.79, 0.3], [0.88, 0.1], [1, 0]]) s.addColorStop(t, `rgba(0,0,0,${a})`); g.fillStyle = s; g.fillRect(0, 0, 128, 128); });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: texture(dusk), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); pool.position.y = 0.003;
  squahhh.add(pool); svetlana.add(pool.clone()); root.add(squahhh, svetlana);

  // a spring for one number: hz how fast it swings, calm how soon it rests
  const spring = (hz, calm) => ({ x: 0, v: 0, k: (hz * TAU) ** 2, c: 2 * calm * hz * TAU });
  // each head: nod, turn and tilt on loose springs that a jolt sets going, plus tight ones that follow the music
  const rig = (who, o) => Object.assign(who, o, {
    nod: spring(o.hz, 0.088), turn: spring(o.hz * 0.62, 0.11), tilt: spring(o.hz * 0.8, 0.09), hop: spring(o.hz * 1.7, 0.16), rock: spring(3.6, 0.17), lean: spring(3.1, 0.17), jump: spring(3.9, 0.24),
    dip: spring(4.2, 0.52), groove: spring(2.6, 0.6), beats: 0, last: 0,
  });
  rig(man, { hz: 2.15, big: 0.255, late: 0.0, side: 0.055, rest: [-0.02, 0.05, -0.045], hang: null });
  rig(lady, { hz: 1.85, big: 0.135, late: 0.13, side: 0.075, rest: [0.0, -0.04, 0.06], hang: { x: spring(1.7, 0.16), z: spring(1.6, 0.16) } });
  const pull = (s, dt, to = 0) => { s.v += ((to - s.x) * s.k - s.v * s.c) * dt; s.x += s.v * dt; return s.x; };
  const luck = dice(77), music = { level: 0, loud: 0, phase: 0, heard: 9, bob: 0.35 };

  function place(to) { for (const [g, k] of [[squahhh, 'squahhh'], [svetlana, 'svetlana']]) if (to[k]) { const [x, y, z, turn = 0] = to[k]; g.position.set(x, y, z); g.rotation.y = turn; } }
  place({ squahhh: [-1.95, 0, -2.2, 0.3], svetlana: [1.95, 0, -2.2, -0.3] });
  // how much the heads nod, 0 is still, 1 is a good party
  function bob(amount) { music.bob = max(0, amount); }
  // level 0..1 how loud, phase 0..1 where we are between two beats (0 is on the beat)
  function beat(level, phase) { music.level = clamp(level); music.phase = phase - floor(phase); music.heard = 0; }
  // a big jolt, as if somebody hit the table: the heads swing out over two seconds, the toys rock on their bases
  function kick(power = 1) {
    for (const [who, s] of [[man, 1], [lady, -1]]) {
      const w = who.hz * TAU, p = power * (who === man ? 1 : 0.8), r = () => mix(0.8, 1.2, luck());
      who.nod.v += 0.44 * w * p * r(); who.tilt.v += s * 0.4 * w * 0.8 * p * r(); who.turn.v += s * 0.42 * w * 0.62 * p * r(); who.hop.v += 0.042 * w * 1.7 * p;
      who.jump.v += 1.5 * p; who.rock.v += -1.25 * p * r(); who.lean.v += s * 1.05 * p * r();
    }
  }
  function swing(who, dt, t) {
    const m = music, loud = sqrt(m.loud) * m.bob * 1.15, ph = m.phase - who.late - floor(m.phase - who.late), on = m.heard < 0.4;
    if (on && ph < who.last - 0.5) { who.beats++; who.tilt.v += (who.beats % 2 ? 1 : -1) * 0.18 * loud * who.big * 5; who.nod.v += 0.5 * loud * who.big; }
    who.last = ph;
    // down on the beat, up in between; in silence only a breath of movement
    const down = on ? pow(0.5 + 0.5 * cos(ph * TAU), 1.4) - 0.36 : 0, sway = on ? sin((who.beats + ph) * PI) : 0, idle = m.bob * (on ? 0.25 : 1);
    pull(who.dip, dt, down * loud * who.big * 1.7); pull(who.groove, dt, sway * loud * who.side * 1.5);
    pull(who.nod, dt, idle * 0.03 * sin(t * 2.1 + who.late * 9)); pull(who.tilt, dt, idle * 0.028 * sin(t * 1.3 + who.late * 20)); pull(who.turn, dt, idle * 0.05 * sin(t * 0.7 + who.late * 14)); pull(who.hop, dt); pull(who.rock, dt); pull(who.lean, dt); pull(who.jump, dt);
    if (who.hang) { pull(who.hang.x, dt, clamp(-who.head.rotation.z * 0.16 - who.tilt.v * 0.012, -0.05, 0.05)); pull(who.hang.z, dt, clamp(-who.head.rotation.x * 0.1 - who.nod.v * 0.01, -0.03, 0.045)); }
  }
  function update(dt, t) {
    dt = clamp(dt, 0, 0.1); music.heard += dt; music.loud += (music.level - music.loud) * (1 - exp(-dt * (music.level > music.loud ? 12 : 2.5))); const steps = max(1, ceil(dt / 0.006));
    for (const who of [man, lady]) {
      for (let i = 0; i < steps; i++) swing(who, dt / steps, t);
      const x = clamp(who.nod.x + who.dip.x, -0.42, 0.42) + who.rest[0], z = clamp(who.tilt.x + who.groove.x, -0.36, 0.36) + who.rest[2], y = clamp(who.turn.x, -0.45, 0.45) + who.rest[1] + who.groove.x * 0.5;
      who.head.rotation.set(x, y, z, 'YXZ'); who.head.position.set(-z * 0.05, who.neck + max(-0.012, who.hop.x) - abs(who.dip.x) * 0.02, x * 0.06);
      who.body.rotation.set(who.rock.x, 0, who.lean.x); who.body.position.y = max(0, who.jump.x);
    }
    drift.value.set(lady.hang.x.x, 0, lady.hang.z.x);
    const l = stage.levels; sun.value = 0.02 + 0.68 * l.lamp + 0.1 * l.neon; flesh.value = 0.004 + 0.3 * l.lamp + 0.02 * l.neon; rimLight.value = 0.02 + 0.3 * l.back + 0.2 * l.neon;
  }
  return { root, update, place, bob, beat, kick, squahhh, svetlana };
}
