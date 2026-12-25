// The show over the Sphere: 1100 drones that write and draw in the sky, and the small fireworks around them.
// A picture is a list of places. show() gives every drone the nearest free place and sends it there on its own curve.
// Every light is a quad that faces you and stretches along its flight, so a fast drone leaves a short trail like on a long exposure.
import { SHOTS, SPHERE } from './stage.js';

const COUNT = 1100, AURAS = 110, GROUND = SPHERE.y - SPHERE.r, MIDDLE = 47;   // MIDDLE: the height of the middle of every picture
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// light colors, as the eye sees them (not tone mapped)
const RED = [1, 0.07, 0.1], WARM = [1, 0.84, 0.62], GREEN = [0.03, 0.86, 0.3], GOLD = [1, 0.66, 0.18], PINK = [1, 0.36, 0.55], TEAL = [0.16, 0.9, 0.82], ORANGE = [1, 0.42, 0.08];
const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

// ---------------------------------------------------------------- the alphabet
// Capitals drawn as strokes: height 1, baseline 0, first number is the width. M and L are points, C is a curve,
// A is an arc (center, two radii, from, to in degrees), a bar starts the next stroke.
const LETTERS = {
  A: [0.54, 'M0 0L.27 1L.54 0|M.081 .3L.459 .3'],
  B: [0.44, 'M0 .53L0 1L.2 1A.2 .765 .21 .235 90 -90L0 .53L0 0L.2 0A.2 .265 .24 .265 -90 90'],
  C: [0.45, 'A.23 .76 .23 .24 32 180L0 .24A.23 .24 .23 .24 180 328'],
  D: [0.46, 'M0 .5L0 1L.2 1A.2 .74 .26 .26 90 0L.46 .26A.2 .26 .26 .26 0 -90L0 0L0 .5'],
  E: [0.4, 'M.4 1L0 1L0 0L.4 0|M0 .51L.34 .51'],
  F: [0.4, 'M.4 1L0 1L0 0|M0 .5L.34 .5'],
  G: [0.47, 'A.235 .76 .235 .24 32 180L0 .24A.235 .24 .235 .24 180 360L.47 .45L.27 .45'],
  H: [0.46, 'M0 0L0 1|M.46 0L.46 1|M0 .51L.46 .51'],
  I: [0, 'M0 0L0 1'],
  J: [0.38, 'M.38 1L.38 .21A.19 .21 .19 .21 0 -165'],
  K: [0.46, 'M0 0L0 1|M.44 1L0 .4|M.15 .605L.47 0'],
  L: [0.37, 'M0 1L0 0L.37 0'],
  M: [0.62, 'M0 0L0 1|M.62 0L.62 1|M0 1L.31 .36L.62 1'],
  N: [0.48, 'M0 0L0 1|M.48 0L.48 1|M0 1L.48 0'],
  O: [0.47, 'A.235 .76 .235 .24 0 180L0 .24A.235 .24 .235 .24 180 360L.47 .76'],
  P: [0.44, 'M0 0L0 1L.2 1A.2 .735 .24 .265 90 -90L0 .47'],
  Q: [0.47, 'A.235 .76 .235 .24 0 180L0 .24A.235 .24 .235 .24 180 360L.47 .76|M.29 .22L.5 -.05'],
  R: [0.46, 'M0 0L0 1L.2 1A.2 .735 .24 .265 90 -90L0 .47|M.2 .47L.46 0'],
  S: [0.45, 'A.225 .757 .215 .243 30 270A.225 .257 .225 .257 90 -150'],
  T: [0.48, 'M0 1L.48 1|M.24 1L.24 0'],
  U: [0.47, 'M0 1L0 .24A.235 .24 .235 .24 180 360L.47 1'],
  V: [0.52, 'M0 1L.26 0L.52 1'],
  W: [0.7, 'M0 1L.175 0L.35 .66L.525 0L.7 1'],
  X: [0.5, 'M0 0L.5 1|M0 1L.5 0'],
  Y: [0.52, 'M0 1L.26 .46L.52 1|M.26 .46L.26 0'],
  Z: [0.45, 'M0 1L.44 1L0 0L.45 0'],
  0: [0.45, 'A.225 .76 .225 .24 0 180L0 .24A.225 .24 .225 .24 180 360L.45 .76'],
  1: [0.19, 'M0 .8L.19 1L.19 0'],
  2: [0.44, 'A.215 .755 .215 .245 165 -28L0 0L.44 0'],
  3: [0.43, 'A.205 .765 .2 .235 150 -90L.12 .53|M.205 .53A.205 .265 .225 .265 90 -150'],
  4: [0.5, 'M.36 0L.36 1L0 .27L.5 .27'],
  5: [0.43, 'M.39 1L.05 1L.03 .52A.205 .31 .225 .31 140 -150'],
  6: [0.45, 'A.225 .74 .225 .26 38 180L0 .27A.225 .27 .225 .27 180 -180'],
  7: [0.44, 'M0 1L.44 1L.14 0'],
  8: [0.45, 'A.225 .765 .195 .235 -90 270|A.225 .265 .225 .265 90 450'],
  9: [0.45, 'A.225 .26 .225 .26 -142 0L.45 .73A.225 .73 .225 .27 0 360'],
  "'": [0.03, 'M.03 1L0 .77'],
  '&': [0.58, 'M.58 0L.14 .63C.02 .82 .1 1 .24 1C.38 1 .43 .82 .33 .7C.24 .59 0 .5 0 .25C0 .08 .1 0 .22 0C.38 0 .51 .18 .55 .43'],
  '!': [0, 'M0 1L0 .32|M0 0L0 .01'],
  '?': [0.42, 'A.21 .77 .21 .23 160 -58L.21 .45L.21 .32|M.21 0L.21 .01'],
  '.': [0, 'M0 0L0 .01'],
  ',': [0.03, 'M.03 .04L0 -.12'],
  '+': [0.4, 'M0 .5L.4 .5|M.2 .72L.2 .28'],
  '-': [0.28, 'M0 .5L.28 .5'],
  ':': [0, 'M0 .68L0 .69|M0 .14L0 .15'],
};

// ---------------------------------------------------------------- lines into dots
function path(d) {                                                              // the little drawing language above, as lists of points
  return d.split('|').map((part) => {
    const p = [], add = (x, y) => { const q = p[p.length - 1]; if (!q || Math.hypot(q[0] - x, q[1] - y) > 1e-4) p.push([x, y]); };
    for (const [, c, n] of part.matchAll(/([MLCA])([^MLCA]*)/g)) {
      const a = n.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number);
      if (c === 'A') { const [cx, cy, rx, ry, f, t] = a, m = Math.max(2, Math.ceil(Math.abs(t - f) / 8)); for (let i = 0; i <= m; i++) { const w = (f + ((t - f) * i) / m) * RAD; add(cx + rx * Math.cos(w), cy + ry * Math.sin(w)); } }
      else if (c === 'C') for (let j = 0; j < a.length; j += 6) { const [x, y] = p[p.length - 1]; for (let i = 1; i <= 16; i++) { const t = i / 16, s = 1 - t, k = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; add(k[0] * x + k[1] * a[j] + k[2] * a[j + 2] + k[3] * a[j + 4], k[0] * y + k[1] * a[j + 1] + k[2] * a[j + 3] + k[3] * a[j + 5]); } }
      else for (let j = 0; j < a.length; j += 2) add(a[j], a[j + 1]);
    }
    return p;
  });
}
const closed = (p) => p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-3;
const far = (p, x, y) => { let d = 1e9; for (let i = 0; i + 1 < p.length; i++) { const [ax, ay] = p[i], bx = p[i + 1][0] - ax, by = p[i + 1][1] - ay, k = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)); d = Math.min(d, Math.hypot(x - ax - bx * k, y - ay - by * k)); } return d; };

function tube(lines) {                                                          // distance to a set of strokes. Free ends and right angles are square, everything else is round
  const segs = [];
  lines.forEach((p, n) => {
    const m = p.length - 1, loop = closed(p), way = (i) => { const x = p[i + 1][0] - p[i][0], y = p[i + 1][1] - p[i][1], l = Math.hypot(x, y); return [x / l, y / l, l]; };
    const square = (i) => { if (!loop && (i === 0 || i === m)) return !lines.some((q, k) => k !== n && far(q, ...p[i]) < 0.12); const a = way((i - 1 + m) % m), b = way(i % m); return Math.abs(a[0] * b[0] + a[1] * b[1]) < 0.3; };
    for (let i = 0; i < m; i++) segs.push(p[i][0], p[i][1], ...way(i), +square(i), +square(i + 1));
  });
  const q = Float64Array.from(segs), n = q.length;
  return (x, y) => {
    let best = 1e9;
    for (let i = 0; i < n; i += 7) { const px = x - q[i], py = y - q[i + 1], a = px * q[i + 2] + py * q[i + 3], b = Math.abs(px * q[i + 3] - py * q[i + 2]), l = q[i + 4], d = a < 0 ? (q[i + 5] ? Math.max(-a, b) : Math.sqrt(a * a + b * b)) : a > l ? (q[i + 6] ? Math.max(a - l, b) : Math.sqrt((a - l) * (a - l) + b * b)) : b; if (d < best) best = d; }
    return best;
  };
}
function inside(p) {                                                            // distance to the edge of a closed shape, negative outside
  const q = Float64Array.from(p.slice(0, -1).flatMap(([x, y], i) => { const bx = p[i + 1][0] - x, by = p[i + 1][1] - y; return [x, y, bx, by, 1 / (bx * bx + by * by)]; })), n = q.length;
  return (x, y) => {
    let best = 1e9, odd = false;
    for (let i = 0; i < n; i += 5) { const px = x - q[i], py = y - q[i + 1], bx = q[i + 2], by = q[i + 3]; let k = (px * bx + py * by) * q[i + 4]; k = k < 0 ? 0 : k > 1 ? 1 : k; const ex = px - bx * k, ey = py - by * k, d = ex * ex + ey * ey; if (d < best) best = d; if (py < 0 !== py < by && px < (py / by) * bx) odd = !odd; }
    return odd ? Math.sqrt(best) : -Math.sqrt(best);
  };
}

function grid(f, [x0, y0, x1, y1], cell) { const nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell), v = new Float32Array((nx + 1) * (ny + 1)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f(x0 + i * cell, y0 + j * cell); return { v, nx, ny, x0, y0, cell }; }
const WALL = { 1: ['bl'], 2: ['rb'], 3: ['rl'], 4: ['tr'], 5: ['bl', 'tr'], 6: ['tb'], 7: ['tl'], 8: ['lt'], 9: ['bt'], 10: ['rb', 'lt'], 11: ['rt'], 12: ['lr'], 13: ['br'], 14: ['lb'] };
function level({ v, nx, ny, x0, y0, cell }, at) {                               // marching squares: every closed line on which the grid has this value
  const w = nx + 1, next = new Map(), spot = new Map(), out = [], low = (a) => v[a] < at;
  const edge = (i, j, up) => { const a = j * w + i, id = a * 2 + up; if (!spot.has(id)) { const k = (at - v[a]) / (v[up ? a + w : a + 1] - v[a]); spot.set(id, [x0 + (i + (up ? 0 : k)) * cell, y0 + (j + (up ? k : 0)) * cell]); } return id; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * w + i, c = low(a) + low(a + 1) * 2 + low(a + w + 1) * 4 + low(a + w) * 8; if (c && c < 15) { const s = { b: [i, j, 0], r: [i + 1, j, 1], t: [i, j + 1, 0], l: [i, j, 1] }; for (const q of WALL[c]) next.set(edge(...s[q[0]]), edge(...s[q[1]])); } }
  while (next.size) { const start = next.keys().next().value, loop = []; let e = start; while (next.has(e)) { loop.push(spot.get(e)); const n = next.get(e); next.delete(e); e = n; } if (loop.length > 3) out.push(loop); }
  return out;
}

function cord(loop, arm = 0.46) {                                               // a closed line that knows its length and its corners
  const m = loop.length, run = [0]; for (let i = 0; i < m; i++) { const a = loop[i], b = loop[(i + 1) % m]; run.push(run[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const all = run[m], at = (s) => { s = ((s % all) + all) % all; let lo = 0, hi = m; while (hi - lo > 1) { const q = (lo + hi) >> 1; if (run[q] <= s) lo = q; else hi = q; } const a = loop[lo], b = loop[(lo + 1) % m], k = (s - run[lo]) / (run[lo + 1] - run[lo] || 1); return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; };
  const n = Math.max(8, Math.round(all / (arm * 0.3))), dots = Array.from({ length: n }, (_, i) => at((i / n) * all)), h = Math.max(1, Math.round((arm / all) * n)), hard = 40 * RAD, corner = [];
  const turn = dots.map((b, i) => { const a = dots[(i - h + n) % n], c = dots[(i + h) % n], ux = b[0] - a[0], uy = b[1] - a[1], wx = c[0] - b[0], wy = c[1] - b[1]; return Math.abs(Math.atan2(ux * wy - uy * wx, ux * wx + uy * wy)); }), calm = turn.findIndex((q) => q < hard);
  if (calm >= 0) for (let i = 0; i < n; i++) { let w = 0, sum = 0, j = i; while (j < n && turn[(calm + j) % n] >= hard) { const k = turn[(calm + j) % n] - hard + 0.01; w += k; sum += k * j; j++; } if (w) { corner.push((((calm + sum / w) % n) / n) * all); i = j; } }
  if (!corner.length) corner.push((dots.reduce((best, d, i) => (d[1] > dots[best][1] + 1e-3 ? i : best), 0) / n) * all);
  return { all, at, corner: corner.sort((a, b) => a - b) };
}
function beads({ all, at, corner }, step) {                                     // dots along it: one on every corner, evenly spaced between them
  if (all < step * 1.2) return []; const out = [];
  corner.forEach((s, i) => { const e = i + 1 < corner.length ? corner[i + 1] : corner[0] + all, k = Math.max(1, Math.round((e - s) / step)); for (let j = 0; j < k; j++) out.push([...at(s + ((e - s) * j) / k), j ? 0 : 1]); });
  return out;
}
function thin(dots, gap) { const keep = []; for (const p of dots.filter((d) => d[2]).concat(dots.filter((d) => !d[2]))) if (!keep.some((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < gap * gap)) keep.push(p); return keep; }
const bounds = (p, m) => [Math.min(...p.map((q) => q[0])) - m, Math.min(...p.map((q) => q[1])) - m, Math.max(...p.map((q) => q[0])) + m, Math.max(...p.map((q) => q[1])) + m];
const line = (p, step) => { const run = [0]; for (let i = 1; i < p.length; i++) run.push(run[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const all = run[run.length - 1], n = Math.max(1, Math.round(all / step)); let i = 1; return Array.from({ length: n + 1 }, (_, j) => { const s = (j / n) * all; while (i < p.length - 1 && run[i] < s) i++; const k = (s - run[i - 1]) / (run[i] - run[i - 1] || 1); return [mix(p[i - 1][0], p[i][0], k), mix(p[i - 1][1], p[i][1], k), 0, j / n]; }); };

const ROW = 1.3, AIR = 3.5, WIDE = 92, HIGH = 66, LEAD = 5, SLIM = 0.93;         // from one row of dots to the next, the air between two letters, the size of the whole picture, the air between two lines
const strokes = (ch, cap) => path(LETTERS[ch][1]).map((p) => p.map(([x, y]) => [x * cap * SLIM, y * cap]));
function reach(ch, cap, half) {                                                 // how far a letter reaches to the left and to the right, at fourteen heights
  const left = Array(14).fill(1e3), right = Array(14).fill(-1e3); for (const p of strokes(ch, cap)) for (const [x, y] of line(p, 0.5)) for (const e of [-half, 0, half]) { const b = clamp(Math.floor(((y + e) / cap) * 12) + 1, 0, 13); left[b] = Math.min(left[b], x - half); right[b] = Math.max(right[b], x + half); }
  return { left, right };
}
function kern(a, b) {                                                           // the same amount of air between any two letters, as the eye measures it
  const gaps = a.right.map((r, i) => Math.min(...[i - 1, i, i + 1].map((j) => b.left[j] ?? 1e3)) - r);
  let lo = -20, hi = 60; for (let n = 0; n < 24; n++) { const x = (lo + hi) / 2, air = gaps.reduce((s, g) => s + clamp(g + x, -9, AIR * 2.2), 0) / gaps.length; if (air < AIR * 1.12 || Math.min(...gaps) + x < AIR * 0.86) lo = x; else hi = x; }
  return hi;
}
function write(text) {                                                          // up to four lines, centered, the longest one as wide as the picture. Big letters get three rows of dots
  const lines = text.map((l) => [...String(l).normalize('NFD').toUpperCase().replace(/[\u2018\u2019]/g, "'")].filter((c) => c === ' ' || LETTERS[c])).filter((l) => l.some((c) => c !== ' ')), last = lines.length - 1, tone = [RED, WARM, GREEN, GOLD];
  if (!lines.length) return { dots: [], sway: 0, play() {} };
  const make = (half) => {
    const set = (chars, cap) => { let x = 0, a = null; const row = []; for (const c of chars) { if (c === ' ') { x += cap * 0.34; continue; } const r = reach(c, cap, half); if (a) x += kern(a, r); row.push([c, x]); a = r; } const x0 = Math.min(...reach(row[0][0], cap, half).left), x1 = x + Math.max(...a.right); return { row, w: x1 - x0, shift: -(x0 + x1) / 2 }; };
    const fit = lines.map((c) => { const a = set(c, 12).w, b = set(c, 24).w; return Math.min(36, 12 + (12 * (WIDE - a)) / (b - a)); }), base = Math.min(...fit), sum = (c) => c.reduce((s, v) => s + v + 2 * half, last * LEAD);
    let caps = fit.map((f, i) => Math.min(f, base * (i === last ? 1.26 : 1.12))); if (sum(caps) > HIGH) { const k = (HIGH - last * LEAD - (last + 1) * 2 * half) / caps.reduce((s, c) => s + c, 0); caps = caps.map((c) => c * k); }
    return { half, caps, tall: sum(caps), sets: caps.map((c, i) => set(lines[i], c)) };
  };
  let plan = make(ROW / 2); if (Math.min(...plan.caps) > 23) plan = make(ROW); const { half, caps, tall, sets } = plan, shapes = new Map();
  const shape = (c, cap) => { const key = c + cap; if (!shapes.has(key)) { const p = strokes(c, cap); shapes.set(key, { cords: level(grid(tube(p), bounds(p.flat(), half * 2.6), half / 2.6), half).map((l) => cord(l)), p }); } return shapes.get(key); };
  const letters = []; let y = tall / 2; sets.forEach((r, i) => { y -= caps[i] + half; for (const [c, x] of r.row) letters.push({ ...shape(c, caps[i]), x: x + r.shift, y, cap: caps[i], c: tone[(last ? i : 3) % 4] }); y -= half + LEAD; });
  const rows = half > ROW * 0.9 ? 1.5 : 1, length = letters.reduce((s, l) => s + l.cords.reduce((q, c) => q + c.all, 0), 0) * rows; let step = Math.max(1.22, (length / COUNT) * 0.97), dots;
  for (; ; step *= 1.012) { dots = letters.flatMap((l) => thin([...l.cords.flatMap((c) => beads(c, step)), ...(rows > 1 ? l.p.flatMap((p) => line(p, step)) : [])], step * 0.68).map(([a, b]) => ({ x: a + l.x, y: b + l.y, z: 0, c: blend(l.c, [1, 1, 1], (0.1 * b) / l.cap) }))); if (dots.length <= COUNT) break; }
  return { dots, step, sway: 0.08, play(d, t, o) { const s = ((((t - 0.1) * 62) % 270) + 270) % 270 - 78, k = glint(d.x + d.y * 0.35 - s, 6); o.b = 1 + 0.75 * k; o.hot = 0.6 * k; o.z = Math.sin(d.x * 0.07 + t * 1.1) * 1.2; } };
}

// ---------------------------------------------------------------- pictures
const rows = (d, step, insets, make) => {                                       // rows of dots inside each other. The inner ones then push each other apart until no seam is left in the middle
  const p = path(d)[0], g = grid(inside(p), bounds(p, step), step / 2.4), all = insets.flatMap((k, n) => thin(level(g, k + 1e-4).flatMap((l) => beads(cord(l, step * 0.36), step)), step * 0.7).map(([x, y]) => [x, y, n, k]));
  if (insets.length > 4) { const near = all.map((a, i) => (a[2] < 2 ? null : all.filter((c, j) => j !== i && Math.hypot(a[0] - c[0], a[1] - c[1]) < step * 2.3))), r = step * 1.22; for (let n = 0; n < 40; n++) all.forEach((a, i) => { if (near[i]) { let x = 0, y = 0; for (const c of near[i]) { const e = a[0] - c[0], h = a[1] - c[1], l = Math.hypot(e, h) || 1; if (l < r) { x += (e / l) * (r - l); y += (h / l) * (r - l); } } a[0] += x * 0.16; a[1] += y * 0.16; } }); }
  return all.map((q) => make(...q));
};
const along = (d, step, make) => path(d).flatMap((p) => line(p, step).map(([x, y, , k]) => make(x, y, k)));
const ellipse = (x, y, rx, ry = rx) => `A${x} ${y} ${rx} ${ry} 90 450`;
const dim = (c, k) => c.map((v) => v * k), glint = (v, wide) => Math.exp(-((v / wide) ** 2));

// play(dot, t, out, hop) moves a picture: t is the time since it stands, out holds place, brightness b and heat, hop is the beat
const PICTURES = {
  cat() {                                                                       // the house cat, off duty: Santa hat, bow tie, and it winks
    const S = 0.86, step = 1.72, dots = [], put = (x, y, c, more) => dots.push({ x: x * S, y: (y - 7.5) * S, z: 0, c, ...more });
    const brim = (x, y) => Math.abs(y - 19.4 - x * 0.12) < 5 && Math.abs(x) < 16.5;
    rows('M0 -25C13 -25 23 -21.5 27.5 -13C31 -6.5 31 1.5 28.8 8C30.4 15 30.4 23 28.6 31C22 29 16.5 24.6 12.6 18.6C8 20 -8 20 -12.6 18.6C-16.5 24.6 -22 29 -28.6 31C-30.4 23 -30.4 15 -28.8 8C-31 1.5 -31 -6.5 -27.5 -13C-23 -21.5 -13 -25 0 -25', step, [0, 1.6], (x, y) => { if (!brim(x, y)) put(x, y, WARM); });
    for (const m of [-1, 1]) {
      const X = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${m * x} ${y}`);
      rows(X('M18.9 21.6C21.5 24.4 24 26 26.2 27C26.8 22 26.7 17.4 25.8 13.4C23.2 17.4 21 19.8 18.9 21.6'), step, [0.3], (x, y) => put(x, y, PINK));
      for (let n = 0; n < 3; n++) rows(ellipse(12.2 * m, -1.4, 7.7 - n * 1.95, 8.7 - n * 0.75), step * (n ? 1.06 : 0.96), [0], (x, y) => { const e = x - 12.2 * m, h = y + 1.4; const w = Math.atan2(h / 8.7, e / 7.7) / Math.PI; put(x, y, Math.hypot(e + 2.9, h - 4.4) < 2.1 ? [1, 1, 1] : n === 2 ? TEAL : GREEN, { eye: m, u: 1 - 2 * Math.abs(w), lid: n === 0 ? (w > 0 ? 0 : 1) : n === 1 && w > 0 ? 2 : -1 }); });
      along(X('M19 -9.6C26 -8.2 33 -7.4 41 -8|M19.5 -13C27 -13.5 34 -15 41 -17.6|M18 -16.4C24 -19 30 -22 35.5 -26'), step * 1.1, (x, y, k) => put(x, y, dim(WARM, 0.8), { hair: k * m }));
      rows(X('M2.6 -28.6C6 -25 10 -23 14 -22.8C15.4 -26.6 15.4 -30.8 14 -34.4C10 -34.2 6 -32.2 2.6 -28.6'), step, [0, 1.8, 3.6], (x, y) => put(x, y, RED));
    }
    rows(ellipse(0, -28.6, 2.7), step, [0], (x, y) => put(x, y, GOLD));
    rows('M-3.7 -9.4C-3.7 -7.6 3.7 -7.6 3.7 -9.4C3.7 -11.4 1.2 -13.4 0 -13.4C-1.2 -13.4 -3.7 -11.4 -3.7 -9.4', step, [0, 1.8], (x, y) => put(x, y, PINK));
    along('A-4 -14.6 4 3.7 0 -160|A4 -14.6 4 3.7 180 340', step, (x, y) => put(x, y, WARM));
    rows('M-12.5 22.6C-10 33 -4 43.5 5 46C11 47.4 17 45.6 20 41.6C16 42 12.8 40 12 35.6C11.6 32 11.8 29 12.4 25.6L-12.5 22.6', step, [0, 1.8, 3.6, 5.4, 7.2, 9], (x, y) => put(x, y, RED));
    rows('M-13.6 15.4L13.6 18.6C17.4 19.2 17 24.8 13 24.4L-14.4 21C-18 20.4 -17.4 15 -13.6 15.4', step, [0, 1.75], (x, y) => put(x, y, WARM));
    rows(ellipse(22.4, 39.2, 4), step, [0, 1.8, 3.3], (x, y) => put(x, y, WARM, { pom: 1 }));
    return { dots, sway: 0.13, play(d, t, o, hop) {
      const w = ((t % 4.2) + 4.2) % 4.2, shut = t > 0 ? smooth(0.9, 1.06, w) * (1 - smooth(1.75, 1.95, w)) : 0, tilt = -0.05 * Math.sin(t * 0.8) - 0.07 * shut;
      if (d.eye === 1) { const u = d.u, r = 1.65 * (1 - Math.max(0, d.lid)), a = u * 1.02, x = 12.2 + Math.sin(a) * (10 + r), y = -7.6 + Math.cos(a) * (9.4 + r); o.x = mix(d.x, x * S, shut); o.y = mix(d.y, (y - 7.5) * S, shut); }
      if (d.eye) { o.b = 1.05 + 0.12 * Math.sin(t * 1.3); o.hot = 0.15; if (d.eye === 1 && d.lid < 0) o.b *= 1 - shut; }
      if (d.hair) o.y += Math.sin(t * 2.6 + Math.abs(d.hair) * 2) * 0.9 * Math.abs(d.hair);
      if (d.pom) { o.x += Math.sin(t * 1.9) * 0.7; o.y -= Math.abs(Math.cos(t * 1.9)) * 0.4 - hop * 0.8; }
      const c = Math.cos(tilt), s = Math.sin(tilt), x = o.x, y = o.y + 24; o.x = x * c - y * s; o.y = x * s + y * c - 24;
    } };
  },
  heart() {                                                                     // rows inside each other, higher toward the middle, with a heartbeat running outward
    const insets = Array.from({ length: 13 }, (_, i) => i * 1.8), dots = rows('M0 -31C-6 -22 -35 -8 -35 12.5C-35 24 -26.5 31.5 -17 31.5C-9 31.5 -2.7 27 0 19.5C2.7 27 9 31.5 17 31.5C26.5 31.5 35 24 35 12.5C35 -8 6 -22 0 -31', 1.84, insets, (x, y, n, k) => ({ x, y, z: 11 * Math.sqrt(1 - (1 - Math.min(k, 18) / 18) ** 2), n, c: blend(RED, [1, 0.3, 0.42], clamp((n - 1) / 8)) }));
    return { dots, sway: 0.42, play(d, t, o, hop) { const w = ((t % 1.7) + 1.7) % 1.7, lub = glint(w - 0.12, 0.1) + 0.6 * glint(w - 0.42, 0.11), s = 1 + 0.045 * lub + 0.05 * hop, k = glint(((t * 11) % 18.7) - 4 - (9 - d.n), 1.5); o.x = d.x * s; o.y = d.y * s; o.b = 0.72 + 0.3 * lub * (d.n / 9) + 0.75 * k; o.hot = 0.45 * k; } };
  },
  tree() {                                                                      // a real one, all the way around, with snow on its branches, and it turns
    const dots = [], put = (r, w, y, c, more) => dots.push({ x: Math.cos(w) * r, y, z: Math.sin(w) * r, r, w, c, ...more }), rnd = dice(7);
    [[24, 12, 0.6, 9], [14.5, 1, 4, 14], [4, -11, 7.5, 18.6], [-7.5, -24, 11.5, 23.5]].forEach(([y0, y1, r0, r1], n) => { const m = 5 + n; for (let i = 0; i <= m; i++) { const k = i / m, r = mix(r0, r1, k ** 1.12), c = Math.max(3, Math.round((TAU * r) / (i === m ? 1.8 : 2.95))); if (i === 0 && n) continue; for (let j = 0; j < c; j++) put(r, ((j + (i % 2) / 2) / c) * TAU, mix(y0, y1, k) + (i === m ? 0.5 * Math.cos((j / c) * TAU * (6 + n * 2)) : 0), i === m ? blend(WARM, [0.8, 0.95, 1], 0.35) : blend([0.02, 0.62, 0.24], [0.12, 0.95, 0.36], rnd() * 0.6 + 0.4 * k), { snow: i === m }); } });
    for (let i = 0; i < 140; i++) { const k = Math.sqrt((i + 6) / 146), w = k * TAU * 4.2, y = mix(21, -21, k); put(mix(1.6, 24, k), w, y, GOLD, { chain: i }); }
    for (let i = 0; i < 13; i++) { const k = Math.sqrt((i + 1.5) / 14), w = i * 2.4, y = mix(18, -21.5, k), r = mix(3.4, 23.6, k), c = [RED, PINK, TEAL, ORANGE][i % 4]; for (let j = 0; j < 6; j++) { const a = (j / 5) * TAU, e = j < 5 ? 1.15 : 0; put(r, w + (Math.cos(a) * e) / r, y + Math.sin(a) * e, c, { ball: i }); } }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) put(3.4, ((j + (i % 2) / 2) / 9) * TAU, -26.2 - i * 1.7, [0.62, 0.3, 0.1]);
    const star = 'M' + Array.from({ length: 11 }, (_, i) => { const a = (90 + i * 36) * RAD, r = i % 2 ? 3 : 7; return `${(Math.cos(a) * r).toFixed(3)} ${(28.6 + Math.sin(a) * r).toFixed(3)}`; }).join('L');
    rows(star, 1.5, [0, 1.5, 2.8], (x, y, n) => dots.push({ x, y, z: 0, c: n ? [1, 0.9, 0.6] : GOLD, star: 1 }));
    return { dots, sway: 0, play(d, t, o, hop) {
      if (d.star) { const a = 0.6 * Math.sin(t * 0.9); o.x = d.x * Math.cos(a); o.z = d.x * Math.sin(a); o.b = 1.05 + 0.25 * Math.sin(t * 5) + 0.3 * hop; o.hot = 0.45; return; }
      const w = d.w + t * 0.62, z = Math.sin(w), r = d.r * (1 + 0.02 * hop); o.x = Math.cos(w) * r; o.z = z * r; o.b = mix(0.1, 1, smooth(-0.25, 0.55, z));
      if (d.chain !== undefined) { const k = glint(((d.chain - t * 26) % 30 + 30) % 30 - 6, 4); o.b *= 0.75 + 0.8 * k; o.hot = 0.6 * k * z; } else if (d.ball !== undefined) o.b *= 1.1 + 0.25 * Math.sin(t * 3 + d.ball * 2); else if (!d.snow) o.b *= 0.72 + 0.18 * Math.sin(t * 2.4 + d.w * 9 + d.y);
    } };
  },
  glasses() {                                                                   // round, gold, orange mirrored, and very pleased with themselves
    const dots = [], put = (x, y, z, c, more) => dots.push({ x, y, z, c, ...more });
    for (const m of [-1, 1]) {
      const cx = 22.6 * m; rows(ellipse(cx, 0, 19.4), 1.62, [0, 1.5], (x, y) => put(x, y, 0, GOLD, { rim: 1 }));
      const s = 1.98; for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) { const x = (i + (j & 1) / 2) * s, y = j * s * 0.866; if (Math.hypot(x, y) > 15.6) continue; const k = (y + 15.6) / 31.2; put(cx + x, y, 0.6 * Math.sqrt(1 - (Math.hypot(x, y) / 16) ** 2) * 4, k < 0.5 ? blend([1, 0.72, 0.1], ORANGE, k * 2) : blend(ORANGE, [0.95, 0.1, 0.5], (k - 0.5) * 2), { lens: 1 }); }
      along(`M${41.6 * m} 5L${44.6 * m} 6.4`, 1.6, (x, y) => put(x, y, -0.5, GOLD, { rim: 1 })); for (let i = 0; i < 12; i++) for (const h of [0, 1.6]) put(44.8 * m, 5.6 + h - i * 0.12, -1.6 - i * 2.4, GOLD, { arm: i });
    }
    along('A0 1.6 3.9 4.6 170 10|A0 0.2 3.6 4.2 165 15', 1.5, (x, y) => put(x, y, 0.8, GOLD, { rim: 1 }));
    return { dots, sway: 0.36, play(d, t, o, hop) { const k = glint(((d.x + d.y * 0.7 + 60 - t * 58) % 200 + 200) % 200 - 60, 5) + 0.5 * glint(((d.x + d.y * 0.7 + 60 - t * 58) % 200 + 200) % 200 - 72, 2.4); o.b = (d.lens ? 0.62 : d.arm === undefined ? 0.95 : 0.34 - d.arm * 0.02) + (d.lens ? 0.95 : 0.4) * k; o.hot = 0.8 * k * (d.lens ? 1 : 0.5); const a = 0.05 * Math.sin(t * 1.1) + 0.05 * hop, x = o.x, y = o.y; o.x = x * Math.cos(a) - y * Math.sin(a); o.y = x * Math.sin(a) + y * Math.cos(a); } };
  },
  swarm() {                                                                     // no picture yet: a slow wheel of lights that waits for its cue
    const dots = Array.from({ length: COUNT }, (_, i) => { const k = Math.sqrt((i + 0.5) / COUNT); return { x: 0, y: 0, z: 0, r: 8 + k * 36, w: i * 2.39996, h: Math.sin(i * 12.9898) * (1 - k * k), c: [GOLD, WARM, RED][i % 3] }; });
    return { dots, sway: 0, play(d, t, o, hop) { const w = d.w + t * (0.3 + 9 / d.r), r = d.r * (1 + 0.07 * Math.sin(t * 0.9 + d.w * 3) + 0.05 * hop); o.x = Math.cos(w) * r; o.z = Math.sin(w) * r; o.y = d.h * 13 + 5 * Math.sin(w * 2 + t * 1.2) * (d.r / 44); o.b = 0.62 + 0.3 * Math.sin(w * 3 - t); } };
  },
};

export function makeDrones(stage) {
  const { THREE } = stage, root = new THREE.Group(), rnd = dice(2612), V = (a) => new THREE.Vector3(...a);
  // the pictures stand in a plane that faces the camera of the sky shot
  const F = V(SHOTS.sky.from).normalize(), R = new THREE.Vector3(0, 1, 0).cross(F).normalize(), U = F.clone().cross(R), C = new THREE.Vector3(SPHERE.x, MIDDLE, SPHERE.z);
  let now = 0, pic = null, stands = 0, pace = 1, hop = 0, hopNow = 0;

  // ---- light. A quad per light: a hot core, a halo, and a tail as long as the light flew while the shutter was open
  const LIGHT = `
    uniform vec2 screen; uniform float dpr, now, coreSize, haloSize, coreMin; varying vec2 q, cut; varying float len, core, halo, white, last; varying vec3 tint;
    vec4 streak(vec3 head, vec3 tail, float size, float most) {
      vec4 h = projectionMatrix * viewMatrix * vec4(head, 1.), t = projectionMatrix * viewMatrix * vec4(tail, 1.);
      if (h.w < 1. || dot(tint, tint) < .00002) return vec4(2., 2., 2., 1.);
      vec2 a = h.xy / h.w * screen * .5, b = t.w < 1. ? a : t.xy / t.w * screen * .5, d = b - a; len = min(length(d), most); vec2 u = len > .01 ? normalize(d) : vec2(1., 0.);
      float k = screen.y * .5 * projectionMatrix[1][1] / h.w; core = max(coreSize * size * k, coreMin * dpr); halo = max(haloSize * size * k, core * 4.);
      q = vec2(position.x < 0. ? -halo : len + halo, position.y * halo); return vec4((a + u * q.x + vec2(-u.y, u.x) * q.y) / (screen * .5) * h.w, h.z, h.w);
    }`;
  const GLOW = `
    varying vec2 q, cut; varying float len, core, halo, white, last; varying vec3 tint;                                  // last: how bright the end of the tail still is. cut: another piece goes on in front, behind
    void main() {
      float on = (q.x < 0. && cut.x > .5) || (q.x > len && cut.y > .5) ? 0. : 1., first = step(cut.x, .5) * step(.5, cut.y), s = clamp(q.x, 0., len), d = length(vec2(q.x - s, q.y)), r = d / core, k = 1. - s / (len + core * 2. * step(cut.y, .5));
      float far = mix(1., mix(last, 1., k * k), step(.5, len)), c = exp(-r * r * r * .8) * step(.01, white) * on * far, h = exp(-r * r * 1.9) * (white - .01) * on * far, g = max(0., 1. - mix(d, length(q), first) / halo);
      g *= g * g * GLOWS * mix(on * far, 1., first);
      gl_FragColor = vec4(tint * (c + g) + (tint * .5 + max(max(tint.r, tint.g), tint.b) * vec3(.85, .8, .72)) * h, 1.);
    }`;
  const uniforms = { screen: { value: new THREE.Vector2(1, 1) }, dpr: { value: 1 }, now: { value: 0 } };
  const material = (vertexShader, glows, more) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...more }, vertexShader: LIGHT + vertexShader, fragmentShader: GLOW.replace('GLOWS', glows.toFixed(3)), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  const quads = (count, attributes, mat) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = count;
    for (const k in attributes) { g.setAttribute(k, new THREE.InstancedBufferAttribute(attributes[k][0], attributes[k][1])); g.attributes[k].setUsage(THREE.DynamicDrawUsage); }
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; root.add(m); return m;
  };

  const ALL = COUNT + AURAS, at = new Float32Array(ALL * 3), vel = new Float32Array(ALL * 3), glow = new Float32Array(ALL * 4), size = new Float32Array(ALL).fill(1, 0, COUNT).fill(5.4, COUNT);
  const lights = quads(ALL, { at: [at, 3], vel: [vel, 3], glow: [glow, 4], size: [size, 1] }, material('attribute vec3 at, vel; attribute vec4 glow; attribute float size; void main() { tint = glow.rgb; cut = vec2(0.); last = 0.; white = size > 2. ? 0. : glow.a + .01; gl_Position = streak(at, at - vel * .05 * smoothstep(12., 26., length(vel)), size, 70. * dpr); }', 0.56, { coreSize: { value: 0.33 }, haloSize: { value: 2.5 }, coreMin: { value: 0.72 } }));

  // ---- the drones
  const PAD = 0, RISE = 1, FLY = 2, SINK = 3, mode = new Uint8Array(COUNT), slot = new Int16Array(COUNT).fill(-1);
  const x = new Float32Array(COUNT * 3), v = new Float32Array(COUNT * 3), from = new Float32Array(COUNT * 3), bend = new Float32Array(COUNT * 3), rgb = new Float32Array(COUNT * 3), old = new Float32Array(COUNT * 3), spot = new Float32Array(COUNT * 3);
  const shy = new Uint8Array(COUNT), t0 = new Float32Array(COUNT), dur = new Float32Array(COUNT).fill(1), lit = new Float32Array(COUNT), heat = new Float32Array(COUNT), pop = new Float32Array(COUNT), seed = Float32Array.from({ length: COUNT }, () => rnd());
  const ARMS = 4, pad = Array.from({ length: COUNT }, (_, i) => { const n = Math.floor(i / ARMS), lane = n % 4, along = Math.floor(n / 4) / (COUNT / ARMS / 4); return { arm: i % ARMS, along, lane, turn: ((i % ARMS) / ARMS) * TAU + along * 2.5, r: 28.5 + lane * 1.5 + along * 5, high: mix(20, 72, (n * 0.618) % 1), wide: mix(12, 42, Math.sqrt((n * 0.381) % 1)) }; });
  function swirl(i, s, out) {                                                   // up from the plaza in four ribbons around the Sphere, then wide above it
    const p = pad[i], k = Math.max(0, s), c = clamp(k / 2.3), up = c * c * (2.2 - 1.2 * c), open = smooth(1.55, 3.1, k), w = p.turn - 1.3 * (k - 0.7 * (1 - Math.exp(-k / 0.7)));
    const y = GROUND + 0.6 + 53 * up + p.lane * 1.65 * smooth(0, 0.5, k) + (p.high - 9) * open, r = mix(p.r - (5 * p.along + p.lane * 1.1) * smooth(0, 1.3, k), p.wide, open);
    out[0] = SPHERE.x + Math.cos(w) * r; out[1] = y; out[2] = SPHERE.z + Math.sin(w) * r;
  }
  const o = { x: 0, y: 0, z: 0, b: 1, hot: 0 }, g = [0, 0, 0]; let swayS = 0, swayC = 1;
  function sway() { const a = pic.sway * Math.sin((now - stands) * 0.55 + 0.4); swayS = Math.sin(a); swayC = Math.cos(a); }
  function place(n, out) {                                                      // where a place of the picture is right now, in the world
    const d = pic.dots[n]; o.x = d.x; o.y = d.y; o.z = d.z; o.b = 1; o.hot = 0; pic.play(d, now - stands, o, hopNow);
    const px = o.x * swayC + o.z * swayS, pz = o.z * swayC - o.x * swayS, py = o.y + hopNow * 0.9;
    out[0] = C.x + R.x * px + U.x * py + F.x * pz; out[1] = C.y + R.y * px + U.y * py + F.y * pz; out[2] = C.z + R.z * px + U.z * py + F.z * pz;
  }
  function assign(start) {                                                      // the nearest free drone for every place, then two drones trade places wherever that is shorter
    const n = Math.min(COUNT, pic.dots.length), to = new Float32Array(n * 3), who = new Int16Array(n), free = Int16Array.from({ length: COUNT }, (_, i) => i), order = Int16Array.from({ length: n }, (_, i) => i); slot.fill(-1); let left = COUNT;
    for (let i = 0; i < n; i++) { place(i, g); to[i * 3] = g[0]; to[i * 3 + 1] = g[1]; to[i * 3 + 2] = g[2]; } for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), k = order[i]; order[i] = order[j]; order[j] = k; }
    for (let m = 0; m < n; m++) { const p = order[m] * 3, X = to[p], Y = to[p + 1], Z = to[p + 2]; let best = 0, c = 1e12; for (let i = 0; i < left; i++) { const d = free[i] * 3, a = start[d] - X, b = start[d + 1] - Y, e = start[d + 2] - Z, k = a * a + b * b + 0.3 * e * e; if (k < c) { c = k; best = i; } } who[order[m]] = free[best]; free[best] = free[--left]; }
    const cost = (d, p) => { const a = start[d] - to[p], b = start[d + 1] - to[p + 1], e = start[d + 2] - to[p + 2]; return a * a + b * b + 0.3 * e * e; };
    for (let k = n > 1 ? 70000 : 0; k > 0; k--) { const a = (rnd() * n) | 0, b = (rnd() * n) | 0, p = who[a], q = who[b]; if (cost(p * 3, a * 3) + cost(q * 3, b * 3) > cost(q * 3, a * 3) + cost(p * 3, b * 3)) { who[a] = q; who[b] = p; } }
    for (let i = 0; i < n; i++) slot[who[i]] = i;
  }
  const bench = (i, out) => { const w = i * 2.4; out[0] = SPHERE.x + Math.cos(w) * 34 * seed[i]; out[1] = SPHERE.y + 27 + 7 * seed[(i * 3) % COUNT]; out[2] = SPHERE.z + Math.sin(w) * 20 * seed[i]; };   // where a drone waits in the dark when a picture has no place for it
  const book = new Map(), picture = (what) => { const key = [].concat(what).join('\n'); if (!book.has(key)) book.set(key, !Array.isArray(what) && PICTURES[what] ? PICTURES[what]() : write([].concat(what))); return book.get(key); };

  // show(['MERRY', 'CHRISTMAS', "PALLY'S"]) or 'cat', 'heart', 'tree', 'glasses', 'swarm'. sec stretches the take off, cut puts it there at once. Returns the seconds until it stands
  function show(what, { cut = false, sec: want = 5.1 } = {}) {
    const ground = !cut && !mode.some((m) => m !== PAD), sec = cut ? 0 : ground ? Math.max(3.6, want) : 2.3; pace = ground ? 5.1 / sec : 1; pic = picture(what); stands = now + sec; sway();
    if (ground) for (let i = 0; i < COUNT; i++) { swirl(i, 3.4, g); spot.set(g, i * 3); } else for (let i = 0; i < COUNT; i++) if (mode[i] === PAD) { bench(i, g); x.set(g, i * 3); v.fill(0, i * 3, i * 3 + 3); lit[i] = 0; }
    assign(ground ? spot : x);
    for (let i = 0; i < COUNT; i++) {
      const p = pad[i], j = i * 3; old.set(rgb.subarray(j, j + 3), j); pop[i] = 0;
      if (ground) { mode[i] = RISE; t0[i] = now + (0.42 + p.along * 1.2 + seed[i] * 0.06) / pace; swirl(i, 3.4, g); dur[i] = 0.003 * clamp(g[0] + 50, 0, 100) + 0.15 * seed[i]; swirl(i, 0, g); x.set(g, j); v.fill(0, j, j + 3); old.set(p.arm % 2 ? WARM : RED, j); lit[i] = 0; continue; }
      shy[i] = lit[i] < 0.05; mode[i] = FLY; from.set(x.subarray(j, j + 3), j); if (slot[i] >= 0) place(slot[i], g); else bench(i, g);
      const dx = g[0] - x[j], dy = g[1] - x[j + 1], dz = g[2] - x[j + 2], l = Math.hypot(dx, dy, dz), a = 0.2 + 0.2 * seed[i], z = (seed[i] - 0.5) * l * 0.8;
      bend[j] = -dy * a + F.x * z; bend[j + 1] = dx * a + F.y * z; bend[j + 2] = F.z * z; t0[i] = now + 0.35 * seed[(i * 7) % COUNT] + 0.004 * clamp(g[0] + 48, 0, 96); dur[i] = 1.05 + 0.4 * clamp(l / 60) + 0.2 * seed[i];
      if (cut) { const c = slot[i] >= 0 ? pic.dots[slot[i]].c : WARM; t0[i] = now - 9; pop[i] = -1; x.set(g, j); v.fill(0, j, j + 3); lit[i] = slot[i] >= 0 ? 1 : 0; rgb.set(c, j); old.set(c, j); }
    }
    return sec;
  }
  function off() { let any = false; for (let i = 0; i < COUNT; i++) if (mode[i] === RISE || mode[i] === FLY) { if (lit[i] < 0.03) { mode[i] = PAD; lit[i] = 0; } else { any = true; t0[i] = now + (mode[i] === RISE || now < stands - 0.4 ? 0 : seed[(i * 13) % COUNT] * 2.8); mode[i] = SINK; } } return any ? 4.2 : 0; }

  const W = 11, Z = 0.58, land = (u) => u * u * (2.65 - 1.65 * u);              // land: leaves gently, arrives with a little speed left, the spring does the rest
  function fly(dt) {
    sway(); const soft = 1 - Math.exp(-dt * 10), calm = Math.exp(-dt * 5), pull = W * W * dt, drag = 1 - 2 * Z * W * dt;
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3, m = mode[i], s = now - t0[i]; if (m === PAD) continue; let want = 0, k = 1, b = 1, hot = 0;
      if (slot[i] >= 0) { place(slot[i], g); b = o.b; hot = o.hot; } else { if (m === FLY && lit[i] < 0.004 && s > 3) { lit[i] = 0; continue; } bench(i, g); b = 0; }
      if (m === RISE) {
        const px = g[0], py = g[1], pz = g[2]; k = clamp((now - stands + (1.85 - dur[i]) / pace) / (1.4 / pace)); const e = land(k); swirl(i, s * pace, g); g[0] = mix(g[0], px, e); g[1] = mix(g[1], py, e); g[2] = mix(g[2], pz, e);
        want = s < -0.45 ? 0 : s < 0 ? 0.55 : mix(0.72, b, smooth(0.7, 1, k)); if (k >= 1) { mode[i] = FLY; t0[i] = now - 9; }
      } else if (m === FLY) {
        want = b; if (s < dur[i]) {
          k = clamp(s / dur[i]); const e = land(k), a = 4 * e * (1 - e); g[0] = mix(from[j], g[0], e) + bend[j] * a; g[1] = mix(from[j + 1], g[1], e) + bend[j + 1] * a; g[2] = mix(from[j + 2], g[2], e) + bend[j + 2] * a;
          want *= shy[i] ? 0.8 * smooth(0.25, 0.8, k) + 0.2 * smooth(0.8, 1, k) : mix(1, 0.55, smooth(0, 0.2, k) * (1 - smooth(0.75, 1, k)));
        }
      } else if (s > 0) {                                                       // sinking: it falls like an ember, flickers and goes out
        v[j + 1] += (-13 - v[j + 1]) * (1 - Math.exp(-dt * 1.6)); v[j] += Math.sin(seed[i] * 40 + s * 3) * 9 * dt; for (let q = 0; q < 3; q++) x[j + q] += v[j + q] * dt;
        lit[i] += ((s > 1.3 ? 0 : (1 - s / 1.3) * (0.62 + 0.38 * Math.sin(s * 34 + seed[i] * 9))) - lit[i]) * (1 - Math.exp(-dt * 16)); if (s > 1.9) { mode[i] = PAD; lit[i] = 0; } continue;
      } else want = b;
      for (let q = 0; q < 3; q++) { v[j + q] = v[j + q] * drag + pull * (g[q] - x[j + q]); x[j + q] += v[j + q] * dt; }
      if (m !== SINK) { const c = slot[i] >= 0 ? pic.dots[slot[i]].c : WARM; if (k < 1) { const turn = smooth(0.4, 0.95, k); for (let q = 0; q < 3; q++) rgb[j + q] = mix(old[j + q], c[q], turn); } else { rgb[j] = c[0]; rgb[j + 1] = c[1]; rgb[j + 2] = c[2]; } }
      if (k > 0.97 && !pop[i] && slot[i] >= 0) pop[i] = 1; if (pop[i] > 0) pop[i] = Math.max(1e-3, pop[i] * calm);   // a short flash when it arrives
      lit[i] += (want - lit[i]) * soft; heat[i] = hot + (pop[i] > 0 ? pop[i] * 0.8 : 0);
    }
  }

  // ---- the fireworks: one draw call, everything after the launch happens in the shader. The tail of a spark is the same flight a moment earlier
  const PIECES = 250, SHELLS = 24, SPARKS = PIECES * SHELLS, start = new Float32Array(SPARKS * 3), push = new Float32Array(SPARKS * 3), when = new Float32Array(SPARKS * 4).fill(-99), how = new Float32Array(SPARKS * 4).fill(1), paint = new Float32Array(SPARKS * 4);
  const sparks = quads(SPARKS, { start: [start, 3], push: [push, 3], when: [when, 4], how: [how, 4], paint: [paint, 4] }, material(`
    attribute vec3 start, push; attribute vec4 when, how, paint;
    vec3 flight(float a) { a = max(a, 0.); float e = (1. - exp(-how.x * a)) / how.x; return start + push * e - vec3(0., how.y * (a - e) / how.x, 0.); }
    void main() {
      float lag = when.y, piece = when.z, life = abs(when.w), a = now - when.x - lag, u = a / life, young = exp(-max(a, 0.) * 5.), old = smoothstep(.5, 1., u), fade = paint.a;
      float b = step(0., a + piece) * step(u, 1.) * (1. - smoothstep(.3, 1., u)) * mix(1., .45 + .55 * sin(now * (26. + how.w * 24.) + how.w * 40.), old * .8) * exp(-lag * fade) * mix(.3, 1., smoothstep(0., .32, a));
      cut = vec2(step(.001, lag), step(0., when.w)); last = cut.y * exp(-piece * fade); tint = mix(paint.rgb, vec3(1., .8, .5), young * .6) * b; white = lag > 0. ? .01 : .45 + young * .3;
      gl_Position = streak(flight(a), flight(a - piece), how.z * mix(.6, 1., smoothstep(0., .4, a)), 400. * dpr);
    }`, 0.5, { coreSize: { value: 0.3 }, haloSize: { value: 2.4 }, coreMin: { value: 0.6 } }));
  sparks.visible = false; let shell = 0, busy = 0, kind = 0; const last = [], ray = new THREE.Vector3(), axis = new THREE.Vector3(), soon = new THREE.PerspectiveCamera();
  function eye(live) {                                                          // the camera of this moment for a tap, the camera of the shot it is flying to for a planned shell
    if (live || !stage.cam.b) { stage.camera.updateMatrixWorld(); return stage.camera; }
    const f = stage.frame(stage.cam.b), W = stage.width, H = stage.height; soon.position.copy(f.p); soon.lookAt(f.l); soon.fov = f.fov; soon.setViewOffset(W, H, 0, f.up * H, W, H); soon.updateProjectionMatrix(); soon.updateMatrixWorld(); return soon;
  }
  const onScreen = (cam, px, py, z) => { ray.set(px, py, z).project(cam); return [ray.x, ray.y]; };
  function inSky(cam, sx, sy, plane) {                                          // a point of the screen (-1 to 1), out in the world, and how tall the view is there
    const c = cam.position; ray.set(sx, sy, 0.5).unproject(cam).sub(c).normalize(); const k = ray.z < -0.25 ? clamp((plane - c.z) / ray.z, 60, 340) : 130; return [c.x + ray.x * k, c.y + ray.y * k, c.z + ray.z * k, 2 * Math.tan((cam.fov * RAD) / 2) * k * ray.dot(cam.getWorldDirection(axis))];
  }
  function free(cam, r, ry) {                                                   // a place that leaves the picture and the Sphere alone and keeps away from the last few
    const [cx, cy] = onScreen(cam, SPHERE.x, SPHERE.y, SPHERE.z), top = onScreen(cam, SPHERE.x, SPHERE.y + SPHERE.r, SPHERE.z)[1] - cy, wide = top / stage.aspect, a = onScreen(cam, C.x - 47, MIDDLE - 33, SPHERE.z), b = onScreen(cam, C.x + 47, MIDDLE + 34, SPHERE.z), show = mode.some((m) => m === RISE || m === FLY); let best, low = 1e9;
    for (let n = 0; n < 60; n++) {
      const u = mix(-1 + r * 1.15, 1 - r * 1.15, rnd()), w = mix(clamp(cy, -0.55, 0.2), 1 - ry * 1.25, rnd()); let bad = rnd() * 0.15;
      if (show) bad += 3 * clamp(Math.min(u + r - a[0], b[0] - u + r) / r) * clamp(Math.min(w + ry * 0.8 - a[1], b[1] - w + ry * 0.8) / ry); bad += 2.2 * clamp(1.15 - Math.hypot((u - cx) / (wide + r), (w - cy) / (top + ry)), 0, 0.5);
      for (const q of last) bad += 0.9 * Math.exp(-(((u - q[0]) / r) ** 2 + ((w - q[1]) / ry) ** 2) / 5); if (bad < low) { low = bad; best = [u, w]; }
    }
    last.push(best); if (last.length > 6) last.shift(); return best;
  }
  function burst(tb, up, px, py, z, size, type, tone) {
    const base = (shell++ % SHELLS) * PIECES, grain = size / 12.5; let n = 0;
    const spark = (o, d, t, life, drag, fall, big, c, tail, piece, fade) => { const luck = rnd(); for (let i = 0; i < tail && n < PIECES; i++, n++) { const k = base + n; start.set(o, k * 3); push.set(d, k * 3); when.set([t, i * piece, piece, i === tail - 1 ? -life : life], k * 4); how.set([drag, fall * grain, big * grain * (i ? 0.62 - (0.25 * i) / tail : 1), luck], k * 4); paint.set([...c, fade], k * 4); } };
    const tip = rnd() * TAU, lean = 0.5 + rnd() * 2, ball = (i, m) => { const h = 1 - (2 * (i + 0.5)) / m, r = Math.sqrt(1 - h * h), w = i * 2.39996, a = Math.cos(w) * r, b = Math.sin(w) * r, y = h * Math.cos(lean) - b * Math.sin(lean); return [a * Math.cos(tip) - y * Math.sin(tip), a * Math.sin(tip) + y * Math.cos(tip), h * Math.sin(lean) + b * Math.cos(lean)]; }, low = Math.max(GROUND + 12, py - 27 * grain * up), drag = 1.7, e = (1 - Math.exp(-drag * up)) / drag;
    spark([px * 0.97, low, z], [(px * 0.03) / e, (py - low + (9 * grain * (up - e)) / drag) / e, 0], tb - up, up, drag, 9, 0.8, dim(GOLD, 0.6), 5, 0.07, 4.5);
    const throwOut = (d, r, k, wild = 0.06) => d.map((q) => q * r * k * (1 - wild + rnd() * wild * 2)), at = [px, py, z];
    if (type === 'willow') for (let i = 0; i < 30; i++) { const d = ball(i, 30); d[1] = d[1] * 0.75 + 0.3; spark(at, throwOut(d, size * 1.05, 1.9), tb, 2.6 + rnd() * 0.7, 1.9, 11, 0.9, tone, 8, 0.13, 1.9); }
    else if (type === 'ring') { const a = rnd() * 3, b = 0.35 + rnd() * 0.6; for (let i = 0; i < 34; i++) { const w = (i / 34) * TAU, q = [Math.cos(w), Math.sin(w) * Math.cos(b), Math.sin(w) * Math.sin(b)]; spark(at, throwOut([q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a), q[2]], size, 2.7, 0.01), tb, 1.75, 2.7, 8, 1.05, tone, 4, 0.05, 7); } for (let i = 0; i < 18; i++) spark(at, throwOut(ball(i, 18), size * 0.36, 2.7), tb, 1.35, 2.7, 8, 0.9, tone === WARM ? GOLD : WARM, 3, 0.05, 7); }
    else { for (let i = 0; i < 66; i++) spark(at, throwOut(ball(i, 66), size, 2.5), tb, 1.75 + rnd() * 0.5, 2.5, 8.5, 1, tone, 3, 0.07, 6); for (let i = 0; i < 20; i++) spark(at, throwOut(ball(i, 20), size * 0.42, 2.5), tb, 1.5, 2.5, 8.5, 0.9, tone === GOLD ? RED : GOLD, 2, 0.06, 6); }
    for (; n < PIECES; n++) when[(base + n) * 4] = -99; busy = Math.max(busy, tb + 4);
  }
  // fire(3): three small shells, one after the other, wherever there is room. fire(1, { x, y }) opens one there on the screen (0 to 1, y down). Returns the seconds until the last one opens
  function fire(n = 1, { x: sx, y: sy } = {}) {
    const tap = sx !== undefined, up = tap ? 0.42 : 0.95, cam = eye(tap), tones = [GOLD, RED, GREEN, WARM, GOLD, RED], kinds = ['peony', 'willow', 'peony', 'ring', 'peony', 'willow']; let t = now + up;
    for (let i = 0; i < n; i++) {
      const ry = 2 * Math.min(0.108 * stage.aspect, 0.096) * mix(0.85, 1.15, rnd()), spot = tap ? [sx * 2 - 1, 1 - sy * 2] : free(cam, ry / stage.aspect, ry), [px, py, pz, high] = inSky(cam, ...spot, tap ? SPHERE.z + SPHERE.r + 12 : SPHERE.z - 14), type = kinds[kind % kinds.length];
      burst(t, up, px, py, pz, (ry * high) / 2, type, type === 'willow' ? GOLD : tones[(kind * 5 + 1) % tones.length]); kind++; if (i < n - 1) t += 0.2 + rnd() * 0.32;
    }
    for (const k of ['start', 'push', 'when', 'how', 'paint']) sparks.geometry.attributes[k].needsUpdate = true; return t - now;
  }

  function update(dt) {
    now += dt; hopNow += (hop - hopNow) * (1 - Math.exp(-dt * 14)); const n = Math.max(1, Math.ceil(dt * 60 - 0.01)); lights.visible = mode.some((m) => m !== PAD); sparks.visible = now < busy;
    if (lights.visible) {
      for (let i = 0; i < n; i++) fly(dt / n);
      for (let i = 0; i < COUNT; i++) {
        const j = i * 3, q = i * 4, a = seed[i] * 40, w = Math.sin(now * (0.5 + seed[i]) + a), star = w > 0.985 ? (w - 0.985) * 66 : 0, b = lit[i] * (1 + 0.3 * hopNow + 0.7 * Math.max(0, pop[i]) + 0.5 * star) * (0.9 + 0.1 * Math.sin(now * 3.1 + a));
        at[j] = x[j] + 0.13 * Math.sin(now * 1.9 + a); at[j + 1] = x[j + 1] + 0.13 * Math.sin(now * 2.3 + a * 1.7); at[j + 2] = x[j + 2]; vel[j] = v[j]; vel[j + 1] = v[j + 1]; vel[j + 2] = v[j + 2];
        glow[q] = rgb[j] * b; glow[q + 1] = rgb[j + 1] * b; glow[q + 2] = rgb[j + 2] * b; glow[q + 3] = 0.5 + heat[i] + 0.7 * star;
      }
      for (let i = 0; i < AURAS; i++) { const a = COUNT + i, d = i * 10; at.copyWithin(a * 3, d * 3, d * 3 + 3); for (let k = 0; k < 3; k++) glow[a * 4 + k] = glow[d * 4 + k] * 0.12; }
      for (const k of ['at', 'vel', 'glow']) lights.geometry.attributes[k].needsUpdate = true;
    }
    stage.renderer.getDrawingBufferSize(uniforms.screen.value); uniforms.dpr.value = stage.dpr; uniforms.now.value = now;
  }
  picture(['MERRY', 'CHRISTMAS', "PALLY'S"]); picture('cat');                       // worked out while the card loads, not in the middle of the show
  return { root, update, show, off, fire, beat(l = 0, p = 0) { hop = l * Math.exp(-p * 4); } };
}
