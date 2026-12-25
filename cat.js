// The house cat: a flocked velvet toy in the tuxedo it was born with. It runs the table.
// Head, body and paws are one smooth skin each, found by sending rays out to a sculpted shape. The coat is a few thin layers of hair that share one cheap
// shader (lit by the stage's own lights, per corner). The eyes are clear domes over an iris that lies deeper inside, under lids that can draw any line.
// Everything moves on springs from update(dt, t). L is screen left, R is screen right. All points are world coordinates.
//   const cat = makeCat(stage); scene.add(cat.root); cat.mood('smug', 0.6); cat.paw('R', new THREE.Vector3(1.2, 0.2, -2.1), { lift: 0, curl: 0 });

// every colour of the cat, so it can be matched to a real one
export const COAT = {
  black: '#101728', lid: '#161f36', sheen: '#c9d2f6', white: '#f6f5f5', shade: '#a2adcf', skin: '#e58d95', lidLine: '#4a3d47', lidShut: '#a58b94',
  irisIn: '#ffd45a', iris: '#b4cf3a', irisOut: '#2f9a5c', irisRim: '#082019', pupil: '#010102', ball: '#f1e7d8', shine: '#c4e05a',
  nose: '#ef8794', mouth: '#2c0c12', tongue: '#e9707f', whisker: '#fffaf0', tuft: '#a99a9e',
  bow: '#ab0a26', bowSheen: '#ff8a86', thread: '#ffb9a8',
  santa: '#a40a20', santaSheen: '#ff6a5c', fluff: '#f6f9ff', fluffShade: '#c3cdec', cap: '#ffffff', capBand: '#11131c', gold: '#e2ab45', frame: '#fbf7ef',
};

const PI = Math.PI, TAU = PI * 2, RAD = PI / 180;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const dice = (s) => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const egg = (x, y, z, a, b, c) => { const p = x / a, q = y / b, r = z / c, k = Math.sqrt(p * p + q * q + r * r), u = p / a, v = q / b, w = r / c, g = Math.sqrt(u * u + v * v + w * w); return g < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / g; };

// a spring that is exact for any step: w is how quick it is, z how calm (1 never swings past, 0.3 swings a lot)
function pull(s, to, w, z, dt) {
  const d = s.x - to;
  if (z >= 1) { const c = s.v + w * d, e = Math.exp(-w * dt); s.x = to + (d + c * dt) * e; s.v = (s.v - w * c * dt) * e; return s.x; }
  const r = w * Math.sqrt(1 - z * z), b = (s.v + z * w * d) / r, e = Math.exp(-z * w * dt), c = Math.cos(r * dt), n = Math.sin(r * dt);
  s.x = to + e * (d * c + b * n); s.v = e * ((b * r - z * w * d) * c - (d * r + z * w * b) * n); return s.x;
}
const at0 = (x = 0) => ({ x, v: 0 });

// ---------- shapes ----------
const weave = (rows, cols) => { const o = [], w = cols + 1; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * w + j, b = a + w; o.push(a, b, b + 1, a, b + 1, a + 1); } return o; };
// the direction every corner of a woven skin faces, from its neighbours (the columns run around)
function relief(p, q, rows, cols) {
  const w = cols + 1;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const a = (Math.max(0, i - 1) * w + j) * 3, b = (Math.min(rows, i + 1) * w + j) * 3, l = j === 0 ? cols - 1 : j - 1, r = j === cols ? 1 : j + 1; let c = (i * w + l) * 3, d = (i * w + r) * 3;
    let vx = p[d] - p[c], vy = p[d + 1] - p[c + 1], vz = p[d + 2] - p[c + 2];
    if (vx * vx + vy * vy + vz * vz < 1e-9) { const n = i ? i - 1 : 1; c = (n * w + l) * 3; d = (n * w + r) * 3; vx = p[d] - p[c]; vy = p[d + 1] - p[c + 1]; vz = p[d + 2] - p[c + 2]; }
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, s = 1 / (len3(x, y, z) || 1), k = (i * w + j) * 3;
    q[k] = x * s; q[k + 1] = y * s; q[k + 2] = z * s;
  }
}
// sends rays out from a point until they meet the shape. The pole looks forward (+z), tilt turns it down
function sculpt(shape, { at, tilt = 0, rows, cols, far, end = PI, crowd = 0 }) {
  const P = [], N = [], A = [], ct = Math.cos(tilt), st = Math.sin(tilt), [ax, ay, az] = at, e = 0.004;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const k = i / rows, th = end * mix(k, k * k, crowd), ph = (j / cols) * TAU, s = Math.sin(th), x = s * Math.cos(ph), y0 = s * Math.sin(ph), z0 = Math.cos(th), y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;
    let d = far; for (let n = 0; n < 60; n++) { const v = shape(ax + x * d, ay + y * d, az + z * d); if (v < 3e-4) break; d = Math.max(0.01, d - v * 0.86); }
    const px = ax + x * d, py = ay + y * d, pz = az + z * d, nx = shape(px + e, py, pz) - shape(px - e, py, pz), ny = shape(px, py + e, pz) - shape(px, py - e, pz), nz = shape(px, py, pz + e) - shape(px, py, pz - e), l = 1 / (len3(nx, ny, nz) || 1);
    P.push(px, py, pz); N.push(nx * l, ny * l, nz * l); A.push(th, ph);
  }
  return { P, N, A, index: weave(rows, cols) };
}
// how much sky a point of a shape sees
const open = (shape, p, n) => { let o = 0; for (const [d, w] of [[0.05, 5], [0.12, 2.2], [0.26, 1.1]]) o += Math.max(0, d - shape(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d)) * w; return clamp(1 - o * 1.15, 0.12, 1); };

// ---------- pictures made in code ----------
const HAIRS = 0.44;   // one tile of hair covers this much
function hairTexture(THREE) {
  const S = 256, G = 40, r = dice(7), dots = [], d = new Uint8Array(S * S * 4), soft = Array.from({ length: 256 }, () => r());
  for (let i = 0; i < G * G; i++) dots.push([r() * 0.94 + 0.03, r() * 0.94 + 0.03, 0.42 + 0.58 * r(), r()]);
  const cloud = (x, y, n) => { const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y), u = ramp(0, 1, X - i), v = ramp(0, 1, Y - j), g = (a, b) => soft[((a + n) % n) * 16 + ((b + n) % n)]; return mix(mix(g(i, j), g(i + 1, j), u), mix(g(i, j + 1), g(i + 1, j + 1), u), v); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S) * G, v = (y / S) * G, cx = Math.floor(u), cy = Math.floor(v); let best = 0, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = dots[((cy + b + G) % G) * G + ((cx + a + G) % G)], dx = cx + a + q[0] - u, dy = cy + b + q[1] - v, h = q[2] * Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 1.18); if (h > best) { best = h; id = q[3]; } }
    const k = (y * S + x) * 4; d[k] = clamp(best * 1.12) * 255; d[k + 1] = id * 255; d[k + 2] = (cloud(x / S, y / S, 5) * 0.62 + cloud(x / S, y / S, 13) * 0.38) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// fine threads of an iris: across is around the pupil, up is from the pupil to the rim
function irisTexture(THREE) {
  const W = 512, H = 64, f = new Float32Array(W * H), g = new Float32Array(W * H), r = dice(23), d = new Uint8Array(W * H * 4);
  for (let k = 0; k < 520; k++) {
    let a = r() * W; const w = 0.7 + r() * 2.4, amp = 0.3 + r() * 0.7, y0 = r() * 0.3, y1 = 0.5 + r() * 0.55, lean = (r() - 0.5) * 0.5, into = r() < 0.6 ? f : g;
    for (let y = 0; y < H; y++) { const t = y / H; if (t < y0 || t > y1) continue; const e = Math.sin((PI * (t - y0)) / (y1 - y0)); a += lean + (r() - 0.5) * 0.5; const m = Math.round(a); for (let x = -5; x <= 5; x++) into[y * W + ((((m + x) % W) + W) % W)] += amp * e * Math.exp(-(((m + x - a) / w) ** 2)); }
  }
  for (let i = 0; i < W * H; i++) { d[i * 4] = (f[i] / (f[i] + 0.9)) * 255; d[i * 4 + 1] = (g[i] / (g[i] + 0.9)) * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function paint(THREE, w, h, draw, colour = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ---------- the coat ----------
const FUR_VERTEX = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
attribute vec3 comb;   // the way the hair lies
attribute vec4 fur;    // white (+) or black (-), hair length, how much sky it sees, bare skin
#ifdef SHELL
attribute float layer;
#endif
uniform float uBend, uSmile, uJaw, uEnv, uShine, uBounce; uniform vec3 uEyeA, uEyeB; uniform vec4 uHead;
#if NUM_SPOT_LIGHT_SHADOWS > 0
uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
varying vec2 vUv; varying vec4 vFur; varying vec3 vDif, vGlo, vRim; varying float vH, vGlow;
vec3 lampOn(vec3 w) {
#if NUM_SPOT_LIGHT_SHADOWS > 0
  vec4 c = spotLightMatrix[ 0 ] * vec4(w, 1.0); vec3 p = c.xyz / c.w; if (c.w < 0.0 || p.z > 1.0) return vec3(1.0);
  float s = 0.0; for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0.0) : vec2(i < 3 ? 1.0 : -1.0, i == 1 || i == 3 ? 1.0 : -1.0) * 0.0026; s += step(p.z, unpackRGBAToDepth(texture2D(spotShadowMap[ 0 ], p.xy + o))); }
  vec3 k = vec3(s * 0.2);
  #if NUM_SPOT_LIGHT_MAPS > 0
  k *= texture2D(spotLightMap[ 0 ], p.xy).rgb;
  #endif
  return k;
#else
  return vec3(1.0);
#endif
}
void lit(vec3 c, vec3 L, vec3 N, vec3 T, vec3 V, float edge, float gloss) {
  float nl = dot(N, L), th = dot(T, normalize(L + V));
  vDif += c * clamp((nl + 0.24) / 1.24, 0.0, 1.0);
  vGlo += c * gloss * pow(max(1.0 - th * th, 0.0), 10.0) * smoothstep(-0.1, 0.7, nl);
  vRim += c * edge * (0.22 * clamp((nl + 0.3) / 1.3, 0.0, 1.0) + pow(max(dot(-L, V), 0.0), 3.0) * smoothstep(-0.25, 0.15, nl) * 1.7);
}
void main() {
  vec3 p = position, n = normal; float h = 0.0, sky = fur.z;
#ifdef SHELL
  h = layer;
#endif
#ifdef FACE
  // the cheeks go up with a smile, the chin goes down when the mouth opens
  vec3 m = p - vec3(sign(p.x) * 0.30, -0.36, 0.72); float cheek = exp(-dot(m, m) * 16.0) * uSmile; p += vec3(sign(p.x) * 0.035, 0.050, 0.018) * cheek;
  float jaw = smoothstep(-0.30, -0.44, p.y) * exp(-p.x * p.x * 9.0) * smoothstep(0.25, 0.60, p.z) * uJaw; p += vec3(0.0, -0.115, -0.03) * jaw;
#endif
  vec3 hair = normalize(n * (1.15 - 0.35 * h) + comb * uBend * (0.5 + h));
  p += (n * (1.0 - 0.26 * h) + comb * uBend * h) * fur.y * h;
  vec4 w = modelMatrix * vec4(p, 1.0), mv = viewMatrix * w; gl_Position = projectionMatrix * mv;
  vec3 N = normalize(normalMatrix * n), T = normalize(normalMatrix * hair), V = normalize(-mv.xyz), W = normalize(mat3(modelMatrix) * n);
  float shield = 1.0;
#if defined(FACE) || defined(BARE)
  shield = 0.42; sky = mix(sky, 1.0, 0.35 * step(0.0, fur.x));
#endif
#ifdef HEAD
  shield = 0.55 - 0.33 * fur.w;
#endif
#ifdef UNDER
  vec3 up = uHead.xyz - w.xyz; float far = length(up); sky *= 1.0 - 0.9 * clamp(dot(W, up / far) + 0.25, 0.0, 1.0) * min(1.0, uHead.w * uHead.w / (far * far)); shield = sky * sky;
#endif
  float edge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
  vDif = vec3(0.0); vGlo = vec3(0.0); vRim = vec3(0.0);
#if NUM_SPOT_LIGHTS > 0
  for (int i = 0; i < NUM_SPOT_LIGHTS; i++) { vec3 l = spotLights[ i ].position - mv.xyz; float d = length(l); l /= d; vec3 c = spotLights[ i ].color * getSpotAttenuation(spotLights[ i ].coneCos, spotLights[ i ].penumbraCos, dot(l, spotLights[ i ].direction)) * getDistanceAttenuation(d, spotLights[ i ].distance, spotLights[ i ].decay); if (i == 0) c *= mix(vec3(1.0), lampOn(w.xyz + W * 0.075), 0.82); lit(c, l, N, T, V, edge, 1.0); }
#endif
#if NUM_POINT_LIGHTS > 0
  for (int i = 0; i < NUM_POINT_LIGHTS; i++) { vec3 l = pointLights[ i ].position - mv.xyz; float d = length(l); lit(pointLights[ i ].color * getDistanceAttenuation(d, pointLights[ i ].distance, pointLights[ i ].decay) * shield, l / d, N, T, V, edge, 0.20); }
#endif
#if NUM_DIR_LIGHTS > 0
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) lit(directionalLights[ i ].color, directionalLights[ i ].direction, N, T, V, edge, 1.0);
#endif
  vec3 amb = vec3(0.0);
#if NUM_HEMI_LIGHTS > 0
  for (int i = 0; i < NUM_HEMI_LIGHTS; i++) amb += mix(hemisphereLights[ i ].groundColor, hemisphereLights[ i ].skyColor, 0.5 * dot(N, hemisphereLights[ i ].direction) + 0.5);
#endif
  amb += uEnv * vec3(0.40, 0.34, 0.33) * (0.55 + 0.45 * W.y) + uBounce * vec3(0.52, 0.47, 0.42) * clamp(0.45 - 0.55 * W.y, 0.0, 1.0) * smoothstep(3.4, 0.2, w.y);   // the lit table shines back up
  vDif = vDif * mix(0.35, 1.0, sky) + amb * sky; vGlo = vGlo * sky + amb * vec3(0.04, 0.06, 0.10); vRim *= mix(0.25, 1.0, sky);
  // the eyes light the fur around them when they shine
  vec3 ea = uEyeA - w.xyz, eb = uEyeB - w.xyz; float a = length(ea), b = length(eb); vGlow = uShine * sky * (exp(-a * a * 7.5) * clamp(dot(W, ea / a) + 0.15, 0.0, 1.0) + exp(-b * b * 7.5) * clamp(dot(W, eb / b) + 0.15, 0.0, 1.0));
  vUv = uv; vFur = fur; vH = h;
}`;
const FUR_FRAGMENT = /* glsl */ `
#include <common>
uniform sampler2D tHair; uniform vec3 cBlack, cWhite, cShade, cSkin, cSheen, cShine;
varying vec2 vUv; varying vec4 vFur; varying vec3 vDif, vGlo, vRim; varying float vH, vGlow;
void main() {
  vec4 s = texture2D(tHair, vUv); float h = vH, a = 1.0;
#ifdef SHELL
  float w = max(fwidth(s.r), 0.04); a = clamp((s.r - h) / w + 0.5, 0.0, 1.0); if (a < 0.12) discard;
#endif
#ifdef BARE
  h = max(h, 0.28 + 0.26 * s.r);
#endif
  float white = smoothstep(-0.014, 0.014, vFur.x + (s.g - 0.5) * 0.085 + (s.b - 0.5) * 0.06);
  float even = smoothstep(0.045, 0.012, vFur.y); h = mix(h, 0.72 + 0.2 * h, even);
  vec3 coat = mix(cBlack * mix(0.35, 1.25, h), mix(cShade * 0.66, cWhite * 1.05, h * (1.7 - 0.7 * h)), white);
  coat = mix(coat, cSkin * mix(0.7, 1.05, h), vFur.w) * (0.89 + 0.22 * s.g);
  vec3 c = coat * vDif * RECIPROCAL_PI;
  c += vGlo * mix(cSheen * 0.016, vec3(0.030), white) * (0.15 + 0.85 * h) * (0.35 + 1.3 * s.g);
  c += vRim * mix(vec3(0.105, 0.112, 0.135), vec3(0.22), white) * (0.10 + 0.90 * h);
  c += cShine * vGlow * mix(0.085, 0.27, white) * (0.10 + 0.90 * h) * (0.55 + 0.9 * s.g);
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------- the eye ----------
const LID = { wide: 1.02, roof: 0.98, sill: 0.88 };   // how far the opening can go, as angles on the ball
const arch = (l) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(l) / LID.wide, 2.0)), 0.66);
const lowEdge = (l, o, e) => smax(-LID.sill * arch(l), e.low + e.lowBow * l * l, 0.10);
const topEdge = (l, o, e) => Math.max(lowEdge(l, o, e), smin(LID.roof * arch(l), e.up + e.tilt * o * l + e.bow * l * l, 0.10));
const EYE_VERTEX = /* glsl */ `
varying vec3 vP, vV, vN, vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); mat3 m = mat3(modelMatrix); vP = position; vW = w.xyz; vV = (cameraPosition - w.xyz) * m; vN = m * position; gl_Position = projectionMatrix * viewMatrix * w; }`;
const EYE_FRAGMENT = /* glsl */ `
#include <common>
uniform mat3 uGaze; uniform vec4 uUp; uniform vec2 uLow; uniform float uPupil, uShine, uSide, uGloss, uNeon; uniform vec3 uKey, uFill;
uniform vec3 cIn, cMid, cOut, cRim, cPupil, cBall; uniform sampler2D tIris;
varying vec3 vP, vV, vN, vW;
float smn(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec3 n = normalize(vP), v = normalize(vV), e = uGaze * n, ev = uGaze * v;
  // look through the clear dome: the iris lies deeper in the ball
  vec3 r = refract(-ev, normalize(vec3(e.xy * 1.25, e.z)), 0.73); float t = max(0.0, (e.z - 0.58) / max(-r.z, 0.12));
  vec2 q = (e.xy + r.xy * t) / 0.80, q2 = (e.xy + r.xy * (t + 0.12)) / 0.80; float d = length(q), aa = fwidth(d) + 0.004;
  vec4 f = texture2D(tIris, vec2(atan(q.y, q.x) / PI2 + 0.5, d * 0.95)), f2 = texture2D(tIris, vec2(atan(q2.y, q2.x) / PI2 + 0.27, length(q2) * 0.95));
  // the pupil goes from a slit to a full moon
  float pw = mix(0.050, 0.80, uPupil), ph = mix(0.76, 0.84, uPupil); vec2 u = abs(q) / vec2(pw, ph);
  float shape = mix(u.x + u.y * u.y - 1.0, length(u) - 1.0, smoothstep(0.05, 0.55, uPupil)), pupil = smoothstep(fwidth(shape) + 0.02, -fwidth(shape), shape), ring = exp(-max(shape, 0.0) * mix(1.6, 7.0, uPupil));
  float threads = 0.42 + 0.95 * f.r + 0.40 * f2.g, deep = smoothstep(1.0, 0.72, d);
  vec3 iris = mix(cMid, cOut, smoothstep(0.45, 0.98, d + (f2.r - 0.4) * 0.16)); iris = mix(iris, cIn, clamp(ring * 0.95 + (f.r - 0.45) * 0.35, 0.0, 1.0));
  iris *= threads; iris = mix(cRim, iris, deep);
  // light falls in from the upper left and collects at the lower right, as in a glass marble
  float cup = 0.42 + 0.95 * smoothstep(-0.75, 0.95, dot(q, vec2(0.42, -0.90)));
  vec3 lightIn = uKey + uFill;
  float edge = 1.0 - smoothstep(1.0 - aa, 1.0 + aa * 2.0, d);
  vec3 ball = cBall * (0.34 + 0.30 * smoothstep(-0.8, 0.8, n.y)) * smoothstep(1.45, 1.0, d);
  vec3 body = mix(iris * cup * 1.5, cPupil, pupil);
  vec3 c = mix(ball, body, edge) * lightIn;
  // the lids lay a shadow on the ball
  float l = atan(n.x, n.z), b = asin(clamp(n.y, -1.0, 1.0)), roof = pow(max(0.0, 1.0 - pow(abs(l) / ${LID.wide.toFixed(2)}, 2.0)), 0.66);
  float top = smn(${LID.roof.toFixed(2)} * roof, uUp.x + uUp.y * uSide * l + uUp.z * l * l, 0.10), low = -smn(${LID.sill.toFixed(2)} * roof, -(uLow.x + uLow.y * l * l), 0.10);
  float shade = mix(0.16, 1.0, smoothstep(-0.02, 0.36, top - b)) * mix(0.45, 1.0, smoothstep(-0.02, 0.16, b - low)); c *= shade;
  // by itself in the dark
  vec3 glow = mix(mix(cIn, cMid, smoothstep(0.25, 0.75, d + (f2.r - 0.4) * 0.2)), cOut, smoothstep(0.55, 0.92, d)) * (0.22 + 1.25 * f.r + 0.45 * f2.g) * mix(0.75, 1.35, smoothstep(-0.7, 0.9, dot(q, vec2(0.3, -0.95)))) * mix(0.06, 1.0, deep) + cIn * ring * 0.35;
  c += glow * (1.0 - pupil) * edge * uShine * 1.35 * mix(0.35, 1.0, shade);
  // wet: a window of light, a small second one, the lamp along the top, the red sign behind, and the tear line on the lower lid
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), R = reflect(-V, N);
  vec3 k = normalize(vec3(-0.62, 0.86, 1.0)), kx = normalize(cross(vec3(0.0, 1.0, 0.0), k)), ky = cross(k, kx); vec2 s = vec2(dot(R, kx), dot(R, ky)) / max(dot(R, k), 0.05); float in1 = step(0.05, dot(R, k));
  float w1 = in1 * (1.0 - smoothstep(-0.020, 0.030, box(s, vec2(0.30, 0.34), 0.15)));
  float w2 = smoothstep(0.988, 0.996, dot(R, normalize(vec3(0.72, -0.42, 1.0)))) * 0.42;
  float fres = 0.03 + 0.97 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  c += uGloss * (vec3(1.0, 0.95, 0.88) * w1 * 1.7 + vec3(1.0, 0.86, 0.72) * w2 * 1.4);
  c += uKey * vec3(1.0, 0.85, 0.66) * (smoothstep(0.7, 1.0, R.y) * 0.015 + fres * 0.10) + vec3(1.0, 0.13, 0.22) * uNeon * (smoothstep(0.1, 0.9, -R.z) * smoothstep(-0.2, 0.6, R.y) * 0.5 + fres * 0.18);
  float wet = (b - low - 0.045) / 0.020, tear = exp(-wet * wet) * (0.35 + 0.65 * smoothstep(0.7, 0.0, abs(l + 0.25))); c += uGloss * vec3(1.0, 0.92, 0.84) * tear * 0.35;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------- the acting ----------
// head: nod (+ is chin down), roll (+ is to screen left), rise, fwd. lids in degrees up from the middle of the ball: up, tilt (+ is cross), bow (- is a happy arc), low, lowBow.
// pupil 0 slit to 1 moon. ears: earTurn (+ forward, - away), earFlat, earPerk, and earL, earR for one alone. follow: how much of a look the head takes over from the eyes. life: small idle moves.
const CALM = { nod: 1, turn: 0, roll: 0, rise: 0, fwd: 0, up: 38, tilt: -1, bow: -8, low: -46, lowBow: 0, pupil: 0.60, earTurn: 0, earFlat: 0, earPerk: 0, earL: 0, earR: 0, smile: 0.3, smirk: 0, open: 0, fang: 0, puff: 0, shrug: 0, follow: 0.6, life: 1, breath: 1, bob: 0.12, tail: 0.6 };
const MOODS = {
  calm: CALM,
  asleep: { ...CALM, nod: -7, roll: 6, rise: -1.16, fwd: 0.58, up: -20, low: -20, tilt: 0, bow: 15, lowBow: 15, earFlat: 0.35, earTurn: -0.3, smile: 0.35, shrug: 0.1, follow: 0, life: 0.25, breath: 1.9, bob: 0, tail: 0.15 },
  smug: { ...CALM, nod: -7, roll: 4, fwd: -0.05, up: 13, tilt: -5, bow: 0, low: -30, lowBow: 5, pupil: 0.42, earTurn: -0.25, earFlat: 0.1, smile: 0.9, smirk: 0.45, fang: 1, puff: 0.4, follow: 0.4, life: 0.8, bob: 0.25, tail: 0.8 },
  focus: { ...CALM, nod: 9, rise: -0.24, fwd: 0.24, up: 17, tilt: 15, bow: 0, low: -23, lowBow: 4, pupil: 0, earTurn: 0.6, earPerk: 0.45, smile: -0.05, shrug: 0.5, follow: 0.8, life: 0.45, breath: 0.6, bob: 0, tail: 1.2 },
  proud: { ...CALM, nod: -11, rise: -0.03, up: 14, bow: -17, low: 14, lowBow: -17, tilt: 0, smile: 1, earTurn: -0.2, earFlat: 0.25, puff: 1, follow: 0.15, life: 0.6, bob: 0.2, tail: 0.9 },
  flat: { ...CALM, nod: 5, up: 6, tilt: 0, bow: 0, low: -32, lowBow: 0, pupil: 0.40, earFlat: 0.42, earTurn: -0.35, smile: -0.45, follow: 0.35, life: 0, breath: 0.25, bob: 0, tail: 0 },
  sly: { ...CALM, nod: 2, roll: -4, up: 19, tilt: 3, bow: 0, low: -28, lowBow: 4, pupil: 0.40, earR: -1, smile: 0.5, smirk: 0.9, follow: 0, life: 0.5, bob: 0.1, tail: 1 },
  awe: { ...CALM, nod: -4, rise: 0.08, fwd: 0.05, up: 62, low: -56, pupil: 1, earTurn: 0.35, earPerk: 1, smile: -0.1, open: 0.66, shrug: -0.2, follow: 0.7, life: 0.35, breath: 1.7, bob: 0, tail: 0.1 },
  party: { ...CALM, nod: -5, up: 30, tilt: -4, low: -36, pupil: 0.6, earPerk: 0.3, smile: 1, smirk: 0.3, fang: 1, open: 0.42, puff: 0.6, follow: 0.3, life: 0.6, bob: 1, tail: 1.4 },
};

export function makeCat(stage) {
  const { THREE } = stage, few = stage.phone, vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tone = (c) => new THREE.Color(c), r = dice(41);
  const root = new THREE.Group(); root.name = 'cat';
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // ---- coat materials ----
  const F = { tHair: { value: hairTexture(THREE) }, cBlack: { value: tone(COAT.black) }, cWhite: { value: tone(COAT.white) }, cShade: { value: tone(COAT.shade) }, cSkin: { value: tone(COAT.skin) }, cSheen: { value: tone(COAT.sheen) }, cShine: { value: tone(COAT.shine) }, uBend: { value: 0.62 }, uSmile: { value: 0 }, uJaw: { value: 0 }, uEnv: { value: 0 }, uShine: { value: 0 }, uBounce: { value: 0 }, uEyeA: { value: vec() }, uEyeB: { value: vec() }, uHead: { value: new THREE.Vector4(0, 2.25, -3.3, 0.95) } };
  const furs = {};
  const fur = (kind, shell, own = {}, key = '') => (furs[kind + key + (shell ? '+' : '')] ??= new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...F, ...own }, vertexShader: FUR_VERTEX, fragmentShader: FUR_FRAGMENT, lights: true, defines: { [kind.split(' ')[0]]: '', ...(shell ? { SHELL: '' } : {}) },
    ...(shell ? { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : {}) }));
  // one piece of the cat: the skin, and the layers of hair over it (one draw call for all layers)
  function coat(parent, geo, kind, layers, { hairOn = geo, cast = true, own, key = '' } = {}) {
    const m = new THREE.Mesh(geo, fur(kind, false, own, key)); m.castShadow = cast; m.frustumCulled = false; parent.add(m); if (!layers) return m;
    const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(layers); g.index = hairOn.index; for (const k in hairOn.attributes) g.setAttribute(k, hairOn.attributes[k]);
    for (let i = 0; i < layers; i++) a[i] = Math.pow((i + 1) / (layers + 0.6), 0.9); g.setAttribute('layer', new THREE.InstancedBufferAttribute(a, 1)); g.instanceCount = layers;
    const s = new THREE.Mesh(g, fur(kind, true, own, key)); s.frustumCulled = false; s.renderOrder = 1; m.add(s); m.hairs = s; return m;
  }
  const geometry = (P, N, U, index, K, Fu) => { const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)); set('position', P, 3); set('normal', N, 3); set('uv', U, 2); if (K) { set('comb', K, 3); set('fur', Fu, 4); } g.setIndex(index); return g; };
  // hair for a sculpted skin: fn(p, n, th, ph) gives { flow, fur: [white, length, sky, skin], uv }
  function dress(s, fn) {
    const U = [], K = [], Fu = [];
    for (let i = 0; i < s.P.length / 3; i++) { const p = s.P.slice(i * 3, i * 3 + 3), n = s.N.slice(i * 3, i * 3 + 3), o = fn(p, n, s.A[i * 2], s.A[i * 2 + 1]); const [x, y, z] = o.flow, d = x * n[0] + y * n[1] + z * n[2], a = x - n[0] * d, b = y - n[1] * d, c = z - n[2] * d, l = Math.max(1, len3(a, b, c)); K.push(a / l, b / l, c / l); U.push(o.uv[0], o.uv[1]); Fu.push(...o.fur); }
    return geometry(s.P, s.N, U, s.index, K, Fu);
  }
  const fromPole = (th, ph, size) => [(Math.cos(ph) * th * size) / HAIRS, (Math.sin(ph) * th * size) / HAIRS];
  // a woven skin from a function of (row 0..1, angle), turned the right way out by itself
  function woven(rows, cols, fn, hairFn) {
    const n = (rows + 1) * (cols + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = [], K = [], Fu = []; let m = 0;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++, m++) { const p = fn(i / rows, (j / cols) * TAU); P[m * 3] = p[0]; P[m * 3 + 1] = p[1]; P[m * 3 + 2] = p[2]; U.push(j / cols, i / rows); }
    relief(P, N, rows, cols); const index = weave(rows, cols); let v = 0;
    for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); }
    if (v < 0) { for (let i = 0; i < N.length; i++) N[i] = -N[i]; for (let i = 0; i < index.length; i += 3) { const a = index[i]; index[i] = index[i + 1]; index[i + 1] = a; } }
    if (!hairFn) return geometry(P, N, U, index);
    const U2 = []; m = 0; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++, m++) { const o = hairFn(i / rows, (j / cols) * TAU, [P[m * 3], P[m * 3 + 1], P[m * 3 + 2]], [N[m * 3], N[m * 3 + 1], N[m * 3 + 2]]); K.push(...o.flow); Fu.push(...o.fur); U2.push(...o.uv); }
    return geometry(P, N, U2, index, K, Fu);
  }
  // several still pieces in one: each is [geometry, matrix or null, colour or null]
  function fuse(list) {
    const P = [], N = [], U = [], C = [], I = []; const p = vec(), nm = new THREE.Matrix3();
    for (const [g, m, c] of list) { const k = P.length / 3, a = g.attributes, col = c ? tone(c) : null; if (m) nm.getNormalMatrix(m); for (let i = 0; i < a.position.count; i++) { p.fromBufferAttribute(a.position, i); if (m) p.applyMatrix4(m); P.push(p.x, p.y, p.z); p.fromBufferAttribute(a.normal, i); if (m) p.applyMatrix3(nm).normalize(); N.push(p.x, p.y, p.z); U.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); if (col) C.push(col.r, col.g, col.b); else C.push(1, 1, 1); } const ix = g.index ? g.index.array : a.position.array.map((_, i) => i); for (const i of ix) I.push(i + k); }
    const g = geometry(P, N, U, I); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); return g;
  }
  const put = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(vec(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), vec(sx, sy, sz));
  // a soft tube along a path, woven again every frame
  function tube(rows, cols, look, around = 1, along = 2) {
    const n = (rows + 1) * (cols + 1), geo = new THREE.BufferGeometry(), attr = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; };
    const P = attr('position', 3), N = attr('normal', 3), U = attr('uv', 2), K = look && attr('comb', 3), Fu = look && attr('fur', 4), c = Array.from({ length: rows + 1 }, () => [0, 0, 0]); geo.setIndex(weave(rows, cols));
    for (let i = 0, m = 0; i <= rows; i++) for (let j = 0; j <= cols; j++, m++) { U.setXY(m, (j / cols) * around, (i / rows) * along); if (look) Fu.setXYZW(m, ...look(i / rows, (j / cols) * TAU)); }
    return { geo, set(path, radius, ux, uy, uz) {
      const p = P.array, k = K && K.array; for (let i = 0; i <= rows; i++) path(i / rows, c[i]);
      for (let i = 0, m = 0; i <= rows; i++) {
        const a = c[Math.max(0, i - 1)], b = c[Math.min(rows, i + 1)]; let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = 1 / (len3(x, y, z) || 1); x *= l; y *= l; z *= l;
        const d = ux * x + uy * y + uz * z; ux -= x * d; uy -= y * d; uz -= z * d; l = 1 / (len3(ux, uy, uz) || 1); ux *= l; uy *= l; uz *= l; const vx = uy * z - uz * y, vy = uz * x - ux * z, vz = ux * y - uy * x;
        for (let j = 0; j <= cols; j++, m += 3) { const q = (j / cols) * TAU, s = radius(i / rows, q), e = Math.cos(q) * s, f = Math.sin(q) * s; p[m] = c[i][0] + ux * e + vx * f; p[m + 1] = c[i][1] + uy * e + vy * f; p[m + 2] = c[i][2] + uz * e + vz * f; if (k) { k[m] = x; k[m + 1] = y; k[m + 2] = z; } }
      }
      relief(p, N.array, rows, cols); P.needsUpdate = N.needsUpdate = true; if (K) K.needsUpdate = true;
    } };
  }

  const whiskerMat = new THREE.MeshStandardMaterial({ color: COAT.whisker, roughness: 0.35, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 2.2 });
  // one long hair: a thin curved cone. ax turns it forward, ay up, droop pulls the end down, back pulls it backward
  function strand(x, y, z, ax, ay, long, droop, size, back, rows) {
    const P = [], N = [], I = [], dx = Math.cos(ay) * Math.cos(ax), dy = Math.sin(ay), dz = Math.cos(ay) * Math.sin(ax);
    for (let i = 0; i <= rows; i++) { const t = i / rows, w = size * Math.pow(1 - t, 0.7) + 0.0012, cx = x + dx * t * long, cy = y + dy * t * long - droop * t * t * long, cz = z + dz * t * long - back * t * t * long; for (let k = 0; k < 4; k++) { const a = (k / 3) * TAU, ny = Math.cos(a), nz = Math.sin(a), up = Math.abs(dy) > 0.7; P.push(cx + (up ? ny * w : 0), cy + (up ? 0 : ny * w), cz + nz * w); N.push(up ? ny : 0, up ? 0 : ny, nz); } }
    for (let i = 0; i < rows; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = a + 4; I.push(a, b + 1, b, a, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
  }

  // ---- body ----
  const BZ = -3.6, body = group(root, 0, -0.2, BZ), torso = (x, y, z) => {
    const s = Math.abs(x); let d = egg(x, y - 0.10, z, 0.70, 1.34, 0.60); d = smin(d, egg(s - 0.38, y - 1.00, z - 0.06, 0.33, 0.30, 0.32), 0.28); d = smin(d, egg(x, y - 0.80, z - 0.26, 0.40, 0.62, 0.38), 0.24); return smin(d, egg(x, y - 1.36, z - 0.16, 0.46, 0.36, 0.44), 0.20);
  };
  {
    const skin = (rows, cols) => { const s = { P: [], N: [], A: [], index: weave(rows, cols) }, e = 0.004; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const y = mix(1.56, -0.75, i / rows), a = (j / cols) * TAU - PI, x = Math.sin(a), z = Math.cos(a); let d = 1.5; for (let n = 0; n < 50; n++) { const v = torso(x * d, y, z * d); if (v < 4e-4) break; d = Math.max(0.02, d - v * 0.86); } const p = [x * d, y, z * d], g = [torso(p[0] + e, y, p[2]) - torso(p[0] - e, y, p[2]), torso(p[0], y + e, p[2]) - torso(p[0], y - e, p[2]), torso(p[0], y, p[2] + e) - torso(p[0], y, p[2] - e)], l = len3(...g) || 1; s.P.push(...p); s.N.push(g[0] / l, g[1] / l, g[2] / l); s.A.push(a, y); } return s; };
    const look = (p, n, a, y) => { const w = Math.min(mix(0.13, 0.40, ramp(-0.1, 1.2, y)) - Math.abs(p[0]) + 0.012 * Math.sin(y * 17), (p[2] - 0.12) * 1.4); return { uv: [(a * 0.62) / HAIRS, y / HAIRS], flow: [p[0] * 0.25, -1, 0.1], fur: [w, 0.052 + 0.030 * ramp(-0.05, 0.1, w), open(torso, p, n), 0] }; };
    const m = coat(body, dress(skin(20, 44), look), 'UNDER', few ? 5 : 6, { hairOn: dress(skin(13, 30), look) }); m.position.y = 0.2;
  }
  // ---- head ----
  const HEAD = [0, 2.25, -3.3], NECK = [0, 1.52, -3.46], neck = group(root, ...NECK), head = group(neck, 0, HEAD[1] - NECK[1], HEAD[2] - NECK[2]); neck.rotation.order = 'YXZ';
  const EYE = { x: 0.455, y: 0.035, z: 0.455, r: 0.385, lid: 0.408, yaw: 7 * RAD, roll: 8 * RAD }, SIGHT = [Math.sin(EYE.yaw), 0, Math.cos(EYE.yaw)];   // SIGHT: the way an open eye points
  const face = (x, y, z) => {
    const s = Math.abs(x); let d = egg(x, y - 0.12, z + 0.10, 0.93, 0.79, 0.84);
    d = smin(d, egg(s - 0.50, y + 0.25, z - 0.12, 0.59, 0.46, 0.56), 0.30); d = smin(d, egg(x, y + 0.36, z - 0.26, 0.62, 0.42, 0.55), 0.25); d = smin(d, egg(x, y - 0.04, z - 0.70, 0.17, 0.32, 0.20), 0.20);
    d = smin(d, egg(s - 0.58, y - 0.58, z + 0.08, 0.30, 0.25, 0.22), 0.18); d = smin(d, len3(s - EYE.x, y - EYE.y, z - EYE.z) - EYE.lid - 0.028, 0.17);
    d = smin(d, egg(s - 0.155, y + 0.30, z - 0.77, 0.235, 0.185, 0.24), 0.13); return smin(d, egg(x, y + 0.50, z - 0.66, 0.20, 0.15, 0.22), 0.10);
  };
  const well = (x, y, z) => { const a = Math.abs(x) - EYE.x, b = y - EYE.y, c = z - EYE.z, t = a * SIGHT[0] + c * SIGHT[2]; return [Math.sqrt(Math.max(0, a * a + b * b + c * c - t * t)), t]; };   // how far from the sight line of the eye, and how far along it
  const skull = (x, y, z) => { const [q, t] = well(x, y, z); return smax(face(x, y, z), Math.min(0.42 - q, t + 0.12), 0.04); };   // open where the eyes sit
  const whiteFace = (x, y, z) => {
    const s = Math.abs(x - 0.014 * Math.sin(y * 9 + 1)), blaze = s - (0.045 + 0.13 * Math.exp(-Math.max(0, y + 0.10) / 0.15)) * (1 - ramp(0.30, 0.66, y)), bib = (len3(x / 0.60, (y + 0.46) / 0.34, 0) - 1) * 0.40;
    return -(smin(blaze, bib, 0.14) + ramp(0.30, -0.10, z) * 0.5);
  };
  // how the hair grows: short on the nose, long on the cheeks, away from the eyes, back from the nose
  const hairOnFace = ([x, y, z]) => {
    const o = Math.sign(x) || 1, s = Math.abs(x), ex = s - EYE.x, ey = y - EYE.y, ez = z - EYE.z, [q] = well(x, y, z), near = z > 0 ? 1 - ramp(0.42, 0.72, q) : 0, nose = len3(x, y + 0.14, (z - 0.98) * 0.7), side = ramp(0.55, 1.0, s) * ramp(0.25, -0.25, y);
    const long = mix(0.012, mix(0.046, 0.100, side), ramp(0.12, 0.46, nose)) * mix(1, mix(0.30, 0.75, ramp(0.40, 0.56, q)), near);
    return { long, flow: [mix(x, o * ex * 2.4, near), mix(y + 0.12 - 0.45 * ramp(0.3, 0.9, s), ey * 2.4, near), mix(z - 1.15, -0.4, near)] };
  };
  {
    const look = (p, n, th, ph) => { const h = hairOnFace(p, n); return { uv: fromPole(th, ph, 0.95), flow: h.flow, fur: [whiteFace(...p), p[2] > 0 && well(...p)[0] < 0.43 ? 0 : h.long, open(face, p, n), 0] }; };
    const cut = { at: [0, -0.06, 0.04], tilt: 0.24, far: 1.9, crowd: 0.30 };
    coat(head, dress(sculpt(skull, { ...cut, rows: 46, cols: 76 }), look), 'FACE', few ? 7 : 8, { hairOn: dress(sculpt(skull, { ...cut, rows: 28, cols: 50, end: 2.62 }), look) });
  }
  // how far forward the face is at x, y: a small map, so the mouth and the whiskers can sit on the fur
  const MAP = { x: -0.5, y: -0.9, w: 41, h: 41, s: 0.025, z: new Float32Array(41 * 41) };
  for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const x = MAP.x + i * MAP.s, y = MAP.y + j * MAP.s; let z = 1.5; for (let n = 0; n < 50; n++) { const v = face(x, y, z); if (v < 5e-4 || z < 0.1) break; z -= v * 0.86; } MAP.z[j * MAP.w + i] = z; }
  const front = (x, y) => { const u = clamp((x - MAP.x) / MAP.s, 0, MAP.w - 1.001), v = clamp((y - MAP.y) / MAP.s, 0, MAP.h - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, z = MAP.z, w = MAP.w; return mix(mix(z[j * w + i], z[j * w + i + 1], a), mix(z[(j + 1) * w + i], z[(j + 1) * w + i + 1], a), b); };

  // ---- ears ----
  const ears = {};
  {
    const wide = (v) => (0.315 + 0.05 * Math.sin(Math.min(1, v * 2.2) * PI)) * Math.pow(Math.max(0, 1 - Math.pow(v, 1.75)), 0.66), deep = (v) => 0.205 * Math.pow(1 - v, 0.62) + 0.012;
    const shape = (v, a) => { const w = wide(v), s = Math.sin(a), c = Math.cos(a), thick = 0.070 * (1 - v) + 0.022, cup = deep(v) - thick; const z = s > 0 ? mix(-cup * s, 0.12 * s, 1 - ramp(0.02, 0.30, v)) : deep(v) * s; return [c * w + 0.05 * v * v, v * 0.76 - 0.08, z - 0.07 * v * v + 0.02]; };
    const look = (v, a, p, n) => {
      const s = Math.sin(a), c = Math.cos(a), inside = s > 0 ? ramp(0.16, 0.50, s) * ramp(0.10, 0.24, v) * (1 - ramp(0.74, 0.92, v)) : 0, deepIn = s * (1 - v);
      return { uv: [(a / TAU) * 3, (v * 0.76) / HAIRS], flow: [c * 0.35, 0.8, 0], fur: [-0.3, mix(0.034, 0.008, inside), mix(1, mix(0.72, 0.30, ramp(0.35, 0.95, deepIn)), inside), inside] };
    };
    let tuftGeo = null; const tufts = () => {
      if (!tuftGeo) { const list = []; for (let i = 0; i < 26; i++) { const k = i / 25, v = 0.06 + k * 0.40 + r() * 0.03, w = wide(v), long = 0.27 - 0.13 * k + r() * 0.06; list.push([strand(-w * (0.88 - 0.10 * r()), v * 0.76 - 0.08, 0.050 - 0.05 * k, 0.55 + r() * 0.3, 0.85 + r() * 0.45 - 0.25 * k, long, -0.10, 0.0052, 0.06, 5), null, COAT.tuft]); } tuftGeo = fuse(list); }
      const m = new THREE.Mesh(tuftGeo, whiskerMat); m.frustumCulled = false; return m;
    };
    for (const side of [-1, 1]) { const g = group(head, side * 0.555, 0.58, -0.05); g.scale.x = side; g.rotation.order = 'XZY'; coat(g, woven(16, 24, shape, look), 'HEAD', few ? 5 : 6, { hairOn: woven(12, 18, shape, look) }); g.add(tufts()); ears[side < 0 ? 'L' : 'R'] = { g, turn: at0(), flat: at0(), perk: at0(), flick: at0() }; }
  }

  // ---- eyes ----
  const E = { cIn: { value: tone(COAT.irisIn) }, cMid: { value: tone(COAT.iris) }, cOut: { value: tone(COAT.irisOut) }, cRim: { value: tone(COAT.irisRim) }, cPupil: { value: tone(COAT.pupil) }, cBall: { value: tone(COAT.ball) }, tIris: { value: irisTexture(THREE) }, uPupil: { value: 0.3 }, uShine: F.uShine, uGloss: { value: 0 }, uNeon: { value: 0 }, uKey: { value: tone(0) }, uFill: { value: tone(0) } };
  const glowMap = paint(THREE, 128, 128, (g) => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 32; i++) { const t = i / 32; a.addColorStop(t, `rgba(255,255,255,${(ramp(0.18, 0.34, t) * Math.pow(1 - t, 3.2) * 2.4).toFixed(3)})`); } g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
  const eyes = {}, LIP = [0, 0.022, 0.058, 0.12], RIM = { a: 0.33, b: 0.50, n: 12, m: 40, turn: 1.27 };
  // the skin of the face around an eye, seen along its sight line: how high it is, how white, how long the hair
  const around = (g) => {
    const q = new THREE.Quaternion().setFromEuler(g.rotation), d = vec(), o = [], { x, y, z } = g.position;
    for (let i = 0; i <= RIM.n; i++) for (let j = 0; j <= RIM.m; j++) { const R = mix(RIM.a, RIM.b, i / RIM.n), a = (j / RIM.m) * TAU, X = R * Math.cos(a), Y = R * Math.sin(a); let H = 0.75; for (let n = 0; n < 60; n++) { d.set(X, Y, H).applyQuaternion(q); const v = face(x + d.x, y + d.y, z + d.z); if (v < 4e-4 || H < -0.45) break; H -= v * 0.86; } d.set(X, Y, H).applyQuaternion(q); const p = [x + d.x, y + d.y, z + d.z]; o.push(H + 0.006, whiteFace(...p), hairOnFace(p).long); }
    return new Float32Array(o);
  };
  {
    const ballGeo = (() => { const rows = 16, cols = 36, P = [], N = [], U = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const t = (i / rows) * 1.75, a = (j / cols) * TAU, x = Math.sin(t) * Math.cos(a), y = Math.sin(t) * Math.sin(a), z = Math.cos(t); P.push(x, y, z); N.push(x, y, z); U.push(0, 0); } return geometry(P, N, U, weave(rows, cols)); })();
    for (const side of [-1, 1]) {
      const g = group(head, side * EYE.x, EYE.y, EYE.z); g.rotation.set(0, side * EYE.yaw, side * EYE.roll, 'YXZ');
      const own = { ...E, uGaze: { value: new THREE.Matrix3() }, uUp: { value: new THREE.Vector4() }, uLow: { value: new THREE.Vector2() }, uSide: { value: side } };
      const ball = new THREE.Mesh(ballGeo, new THREE.ShaderMaterial({ uniforms: own, vertexShader: EYE_VERTEX, fragmentShader: EYE_FRAGMENT })); ball.scale.setScalar(EYE.r); g.add(ball);
      const rows = 12, cols = 40, n = (rows + 1) * (cols + 1), z = (s) => new Float32Array(n * s), geo = geometry(z(3), z(3), z(2), weave(rows, cols), z(3), z(4)); for (const k in geo.attributes) geo.attributes[k].setUsage(THREE.DynamicDrawUsage);
      const lid = coat(g, geo, 'BARE lid', 3, { cast: false, own: { cSkin: { value: tone(COAT.lidLine) }, cBlack: { value: tone(COAT.lid) }, cSheen: { value: tone(COAT.sheen).multiplyScalar(1.45) } }, key: side });
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: tone(COAT.shine), blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 })); glow.position.set(side * (EYE.x + 0.03), EYE.y, EYE.z + 0.5); glow.renderOrder = 20; glow.visible = false; head.add(glow);
      eyes[side < 0 ? 'L' : 'R'] = { side, g, ball, geo, rim: lid.material.uniforms.cSkin.value, wideLip: 1, rows, cols, u: own, glow, yaw: at0(), pitch: at0(), line: { up: 0.6, tilt: 0, bow: 0, low: -0.7, lowBow: 0 }, last: { up: 9, low: 9, tilt: 0, bow: 0, lowBow: 0, wide: 0 }, skin: around(g) };
    }
  }
  // rebuilds the lids of one eye from its two edge lines: a rounded lip on the ball, a dome over it, then out onto the skin of the face
  function lids(e) {
    const { rows, cols, geo, side, line, skin, last } = e; if (Math.abs(line.up - last.up) + Math.abs(line.low - last.low) + Math.abs(line.tilt - last.tilt) + Math.abs(line.bow - last.bow) + Math.abs(line.lowBow - last.lowBow) + Math.abs(e.wideLip - last.wide) < 0.0025) return; Object.assign(last, line); last.wide = e.wideLip;
    const p = geo.attributes.position.array, u = geo.attributes.uv.array, k = geo.attributes.comb.array, f = geo.attributes.fur.array, so = Math.sin(RIM.turn), co = Math.cos(RIM.turn), dome = rows - 3, q = [0, 0, 0];
    const read = (R, a) => { const g = clamp((R - RIM.a) / (RIM.b - RIM.a)) * (RIM.n - 0.001), gi = Math.floor(g), gf = g - gi, h = ((a / TAU + 1) % 1) * RIM.m, hi = Math.floor(h) % RIM.m, hf = h - Math.floor(h), A = (gi * (RIM.m + 1) + hi) * 3, B = A + (RIM.m + 1) * 3; for (let o = 0; o < 3; o++) q[o] = mix(mix(skin[A + o], skin[A + 3 + o], hf), mix(skin[B + o], skin[B + 3 + o], hf), gf); };
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * TAU, l = LID.wide * 0.999 * Math.cos(a), high = Math.sin(a) > 0, b = high ? topEdge(l, side, line) : lowEdge(l, side, line), ix = Math.sin(l) * Math.cos(b), iy = Math.sin(b), iz = Math.cos(l) * Math.cos(b), ox = so * Math.cos(a), oy = so * Math.sin(a), oz = co;
      const w = Math.acos(clamp(ix * ox + iy * oy + iz * oz, -0.999, 0.999)), s = Math.sin(w), outer = mix(0.485, 0.455, clamp(side * Math.cos(a)));
      for (let i = 0; i <= rows; i++) {
        const m = i * (cols + 1) + j, m3 = m * 3; let x, y, z, on = 1;
        if (i <= dome) { const lip = Math.min(LIP[Math.min(i, 3)] * e.wideLip, w * (0.10 + 0.22 * Math.min(i, 3))) / w, t = i < 4 ? lip : mix(Math.min(LIP[3] * e.wideLip, w * 0.76) / w, 1, (i - 3) / (dome - 3)), c0 = Math.sin((1 - t) * w) / s, c1 = Math.sin(t * w) / s, R = i === 0 ? EYE.r * 1.003 : i === 1 ? mix(EYE.r, EYE.lid, 0.62) : i === 2 ? mix(EYE.r, EYE.lid, 0.93) : EYE.lid; x = (ix * c0 + ox * c1) * R; y = (iy * c0 + oy * c1) * R; z = (iz * c0 + oz * c1) * R; const h = Math.sqrt(x * x + y * y); read(h, Math.atan2(y, x)); on = i < 2 ? 0 : ramp(0.345, 0.412, h) * (i === 2 ? 0.7 : 1); z = mix(z, q[0], on); }
        else { const h = mix(EYE.lid * so, outer, (i - dome) / 3); x = h * Math.cos(a); y = h * Math.sin(a); read(h, a); z = q[0]; }
        p[m3] = x; p[m3 + 1] = y; p[m3 + 2] = z; const h = Math.sqrt(x * x + y * y);
        u[m * 2] = x / HAIRS + 0.3; u[m * 2 + 1] = (y - (high ? Math.sin(b) : 0) * EYE.r * (1 - on)) / HAIRS; f[m * 4] = mix(-0.25, q[1], on); f[m * 4 + 1] = i < 2 ? 0 : i === 2 ? 0.007 : mix(0.015, q[2], ramp(0.36, 0.45, h)); f[m * 4 + 2] = i < 1 ? 0.45 : i === 1 ? 0.75 : 0.95; f[m * 4 + 3] = i < 2 ? 1 : i === 2 ? 0.3 : 0;
      }
    }
    const row = (cols + 1) * 3; for (let i = 0; i <= rows; i++) for (let j = 0; j < row; j += 3) { const a = Math.min(i, rows - 1) * row + j, b = a + row, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = 1 / (len3(x, y, z) || 1), m = i * row + j; k[m] = x * l; k[m + 1] = y * l; k[m + 2] = z * l; }
    relief(p, geo.attributes.normal.array, rows, cols); for (const a in geo.attributes) geo.attributes[a].needsUpdate = true;
  }

  // ---- nose, mouth, whiskers ----
  const nose = group(head, 0, -0.125, front(0, -0.125) - 0.005);
  {
    const shape = (x, y, z) => { const s = Math.abs(x); let d = smin(egg(x, y - 0.018, z, 0.102, 0.046, 0.050), egg(x, y + 0.030, z - 0.004, 0.046, 0.052, 0.044), 0.055); d = smax(d, 0.020 - len3(s - 0.054, y + 0.012, z - 0.056), 0.020); return smax(d, 0.007 - len3(x * 1.2, Math.max(0, y + 0.01), z - 0.056), 0.012); };
    const s = sculpt(shape, { at: [0, 0, -0.01], rows: 18, cols: 32, far: 0.3 }), U = s.A.flatMap((_, i) => (i % 2 ? [] : fromPole(s.A[i], s.A[i + 1], 0.5)));
    const m = new THREE.Mesh(geometry(s.P, s.N, U, s.index), new THREE.MeshPhysicalMaterial({ color: COAT.nose, roughness: 0.46, clearcoat: 0.55, clearcoatRoughness: 0.28, bumpMap: F.tHair.value, bumpScale: 0.5, sheen: 0.4, sheenColor: tone('#ffd0d0') })); nose.add(m);
  }
  const MOUTH = { cols: 25, rows: 6 }, mouth = (() => {
    const { cols, rows } = MOUTH, n = cols * rows + 6, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = []; for (let j = 0; j < cols - 1; j++) for (let i = 0; i < rows - 1; i++) { const a = j * rows + i; I.push(a, a + 1, a + rows + 1, a, a + rows + 1, a + rows); } const b = cols * rows; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I); for (let i = 0; i < n; i++) N[i * 3 + 2] = 1;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide })); m.frustumCulled = false; head.add(m); return { m, P, C, g, last: 99 };
  })();
  const lipC = tone(COAT.mouth), tongueC = tone(COAT.tongue), deepC = tone('#1c0408'), mixC = tone(0);
  const fang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.064, 8), new THREE.MeshPhysicalMaterial({ color: '#fffdf6', roughness: 0.25, clearcoat: 1 })); fang.rotation.x = PI; head.add(fang);
  function speak(smile, smirk, op, tooth) {
    const key = smile * 1.7 + smirk * 5.1 + op * 11.3 + tooth * 23.9; if (Math.abs(key - mouth.last) < 0.004) return; mouth.last = key; const { P, C, g } = mouth, { cols, rows } = MOUTH, yc = -0.292 + 0.012 * op;
    const set = (i, x, y, c, up = 0.017) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = front(x, y) + up; C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; };
    const W = 0.200 + 0.060 * clamp(smile, -0.3, 1) - 0.115 * op * (1 - clamp(smile)), dip = (0.010 + 0.032 * clamp((smile + 0.4) / 0.6)) * (1 - 0.5 * op);
    const line = (x) => { const o = Math.sign(x) || 1, up = clamp(smile + smirk * o * 0.55, -1, 1.3), s = clamp(Math.abs(x) / W); return yc - dip * Math.sin(PI * Math.pow(s, 0.85)) + up * 0.084 * s * s * s; };
    const c1 = clamp(op * 3);
    for (let j = 0; j < cols; j++) {
      const s = (j / (cols - 1)) * 2 - 1, a = Math.abs(s), x = s * W, y = line(x), th = 0.0130 * Math.pow(1 - a, 0.35) + 0.002, drop = op * 0.225 * Math.pow(Math.max(0, 1 - a * a), 0.62), t = clamp(1.25 - a * 1.5) * c1, k = j * rows, y0 = y - th * 0.5;
      set(k, x, y + th * 0.5, lipC); set(k + 1, x, y0, mixC.copy(lipC).lerp(deepC, c1)); set(k + 2, x, y0 - drop * (0.46 + 0.10 * a), mixC.copy(lipC).lerp(deepC, c1)); set(k + 3, x, y0 - drop * (0.60 + 0.10 * a), mixC.copy(deepC).lerp(tongueC, t)); set(k + 4, x, y0 - drop * 0.90, mixC.copy(lipC).lerp(tongueC, t * 0.9)); set(k + 5, x, y0 - drop - th * 0.4 * c1, lipC);
    }
    const b = cols * rows; for (let i = 0; i < 3; i++) { const y = mix(-0.185, yc, i / 2); set(b + i * 2, -0.0058, y, lipC); set(b + i * 2 + 1, 0.0058, y, lipC); }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    const fx = 0.108, fy = line(fx); fang.visible = tooth > 0.03; fang.scale.setScalar(Math.max(0.01, tooth)); fang.position.set(fx, fy - 0.026 * tooth, front(fx, fy - 0.03) + 0.017);
  }
  const whiskers = {};
  {
    const hairOf = (x, y, z, ax, ay, long, droop, size) => strand(x, y, z, ax, ay, long, droop, size, 0.30, 9), dot = new THREE.SphereGeometry(1, 6, 4);
    const list = [], hub = [0.19, -0.34, front(0.19, -0.34)];
    [[0.150, -0.262, 0.62, 0.20, 1.04], [0.188, -0.312, 0.52, 0.10, 1.14], [0.135, -0.322, 0.60, 0.03, 1.10], [0.226, -0.362, 0.40, -0.02, 1.12], [0.165, -0.388, 0.46, -0.13, 1.02], [0.250, -0.415, 0.30, -0.17, 0.98]].forEach(([x, y, ax, ay, long]) => { const z = front(x, y) + 0.010; list.push([hairOf(x - hub[0], y - hub[1], z - hub[2], ax, ay, long, 0.13, 0.0068), null, null], [dot, put(x - hub[0], y - hub[1], z - hub[2], 0, 0, 0, 0.0125, 0.0125, 0.006), '#4a3a3a']); });
    [[0.112, -0.285], [0.186, -0.352], [0.205, -0.400]].forEach(([x, y]) => list.push([dot, put(x - hub[0], y - hub[1], front(x, y) + 0.012 - hub[2], 0, 0, 0, 0.0095, 0.0095, 0.005), '#5a4646']));
    [[0.40, 0.46, 0.9, 1.0, 0.42], [0.50, 0.46, 0.6, 0.85, 0.38]].forEach(([x, y, ax, ay, long]) => list.push([hairOf(x - hub[0], y - hub[1], 0.70 - hub[2], ax, ay, long, 0.10, 0.0048), null, null]));
    const geo = fuse(list); for (const side of [-1, 1]) { const g = group(head, side * hub[0], hub[1], hub[2]); g.scale.x = side; const m = new THREE.Mesh(geo, whiskerMat); m.frustumCulled = false; g.add(m); whiskers[side < 0 ? 'L' : 'R'] = { g, y: at0(), z: at0() }; }
  }

  // ---- arms and paws ----
  const pawShape = (x, y, z) => {
    const s = Math.abs(x); let d = egg(x, y - 0.005, z + 0.03, 0.205, 0.150, 0.250); d = smin(d, egg(x, y - 0.075, z + 0.27, 0.150, 0.140, 0.230), 0.10);
    const t = Math.min(egg(s - 0.052, y + 0.020, z - 0.205, 0.070, 0.092, 0.095), egg(s - 0.150, y + 0.024, z - 0.145, 0.066, 0.086, 0.095)); d = smin(d, t, 0.030); return smax(d, -(y + 0.122), 0.050);
  };
  const armLook = (t) => [mix(-0.35, 0.35, ramp(0.66, 0.90, t)) + 0.02, mix(0.045, 0.034, ramp(0.5, 0.9, t)), 1, 0], limbs = {};
  {
    const look = (p, n, th, ph) => ({ uv: fromPole(th, ph, 0.26), flow: [0, 0.10, -1], fur: [0.4, mix(0.020, 0.036, ramp(0.24, -0.05, p[2])), Math.pow(open(pawShape, p, n), 1.5), 0] });
    const cut = { at: [0, 0.01, -0.02], far: 0.7, crowd: 0.15 }, geo = dress(sculpt(pawShape, { ...cut, rows: 22, cols: 34 }), look), hairOn = dress(sculpt(pawShape, { ...cut, rows: 15, cols: 24, end: 2.6 }), look);
    for (const side of [-1, 1]) {
      const t = tube(14, 12, armLook, 2, 4); coat(root, t.geo, 'UNDER', few ? 3 : 4); const g = group(root); g.rotation.order = 'YXZ'; coat(g, geo, 'UNDER', few ? 5 : 6, { hairOn }); const hold = group(g, 0, -0.07, 0.24); hold.name = 'hold';
      const rest = vec(side < 0 ? -0.93 : 0.735, 0.12, -2.35); limbs[side < 0 ? 'L' : 'R'] = { side, t, g, hold, rest, want: null, lift: 0, curl: 0, w: 9, x: at0(rest.x), y: at0(rest.y), z: at0(rest.z), up: at0(), bend: at0(), yaw: at0(), squash: at0() };
    }
  }
  const joint = { s: vec(), e: vec(), w: vec(), d: vec(), p: vec() };
  function reach(a) {
    const { s, e, w, d, p } = joint; s.set(a.side * 0.47, 1.22 + 0.10 * pose.shrug.x, 0.12).applyMatrix4(body.matrixWorld);
    a.g.updateMatrix(); a.g.matrixWorld.copy(a.g.matrix); w.set(0, 0.085, -0.30).applyMatrix4(a.g.matrixWorld);
    d.subVectors(w, s); const D = d.length(); d.divideScalar(D || 1); const k = Math.max(1, D / 1.44), l1 = 0.72 * k, l2 = 0.76 * k, along = clamp((l1 * l1 - l2 * l2 + D * D) / (2 * D), -l1, l1), out = Math.sqrt(Math.max(0.0004, l1 * l1 - along * along));
    p.set(a.side * 0.95, -0.42, -0.12); p.addScaledVector(d, -p.dot(d)).normalize(); e.copy(s).addScaledVector(d, along).addScaledVector(p, out);
    const x1 = mix(s.x, e.x, 0.98), y1 = mix(s.y, e.y, 0.98), z1 = mix(s.z, e.z, 0.98), x2 = mix(w.x, e.x, 0.82), y2 = Math.max(mix(w.y, e.y, 0.82), w.y + 0.05), z2 = mix(w.z, e.z, 0.82), thin = 1 / Math.pow(k, 0.45);
    a.t.set((t, o) => { const u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t; o[0] = s.x * c0 + x1 * c1 + x2 * c2 + w.x * c3; o[1] = s.y * c0 + y1 * c1 + y2 * c2 + w.y * c3; o[2] = s.z * c0 + z1 * c1 + z2 * c2 + w.z * c3; }, (t) => (0.225 - 0.085 * ramp(0, 0.85, t) + 0.012 * Math.sin(PI * t)) * thin, 0, 0, 1);
  }

  // ---- tail ----
  const TAIL = 3.95, trail = new Float32Array(38), along = (t) => 1 - Math.pow(1 - t, 1.35), tail = tube(18, 9, (t) => { const u = along(t); return [-0.4, 0.085 * ramp(0, 0.2, u) + 0.02, mix(0.5, 1, ramp(0.1, 0.4, u)), 0]; }, 2, 8); coat(root, tail.geo, 'HEAD', few ? 4 : 5, { cast: false });

  // ---- bow tie ----
  const bow = group(body, 0, 1.47, 0.70);
  {
    const lobe = (o) => woven(16, 30, (u, a) => {
      const q = Math.pow(u, 0.75), y = Math.sin(a), f = Math.cos(a), round = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.84) / 0.16), 2))), h = 0.072 + 0.172 * ramp(0, 1, q) - 0.018 * Math.sin(q * PI);
      const puff = (0.045 + 0.095 * Math.pow(Math.sin(PI * Math.min(1, u * 0.90 + 0.07)), 0.8)) * (0.30 + 0.70 * round), side = Math.max(0, f);
      const fold = side * (0.030 * Math.cos(y * 9.5 + 0.7) * Math.pow(1 - u, 0.55) * Math.min(1, u * 6 + 0.35) + 0.020 * Math.exp(-Math.pow((y - 0.35 + u * 0.25) / 0.16, 2)) * Math.sin(PI * u) - 0.024 * Math.exp(-Math.pow((y + 0.12 + u * 0.22) / 0.13, 2)) * Math.sin(PI * Math.min(1, u * 1.15)));
      return [o * (0.040 + 0.45 * u + 0.030 * (1 - y * y) * u * u), y * h * mix(0.80, 1, round) - 0.045 * u * u + 0.012 * Math.sin(u * 3 + o), Math.sign(f) * Math.pow(Math.abs(f), 0.70) * puff + fold - 0.06 * u];
    });
    const knot = woven(12, 20, (u, a) => { const t = u * PI, s = Math.pow(Math.sin(t), 0.55), y = -Math.cos(t); return [Math.cos(a) * 0.082 * s * (1 - 0.12 * y * y), y * 0.108, Math.sin(a) * 0.080 * s + 0.010 * Math.cos(a * 9) * s * (Math.sin(a) > 0 ? 1 : 0) + 0.03]; });
    const cloth = paint(THREE, 512, 256, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(150,60,70,${0.015 + r() * 0.03})`; g.fillRect(0, r() * h, w, 1); }
      g.lineCap = 'round'; const sew = (x, y, dx, dy) => { g.strokeStyle = 'rgba(60,0,10,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 1.5, y + 2); g.lineTo(x + dx + 1.5, y + dy + 2); g.stroke(); g.strokeStyle = COAT.thread; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); };
      for (const x of [0.145, 0.855]) for (let y = 0.10; y < 0.86; y += 0.062) sew(x * w, y * h, 0, 0.034 * h);   // along both long edges
      for (let x = 0; x < 1; x += 0.034) if (x < 0.15 || x > 0.85) sew(x * w, 0.865 * h, 0.018 * w, 0);
    });
    const satin = new THREE.MeshPhysicalMaterial({ color: COAT.bow, map: cloth, bumpMap: cloth, bumpScale: 0.6, roughness: 0.30, sheen: 1, sheenRoughness: 0.28, sheenColor: tone(COAT.bowSheen), envMapIntensity: 1.7, emissive: tone(COAT.bow), emissiveIntensity: 0.05 });
    const m = new THREE.Mesh(fuse([[lobe(-1), null, null], [lobe(1), null, null], [knot, null, '#e8d8d8']]), satin); satin.vertexColors = true; m.castShadow = true; bow.add(m); bow.satin = satin; bow.rotation.x = -0.10;
  }

  // ---- hats ----
  const velvet = new THREE.MeshPhysicalMaterial({ color: COAT.santa, roughness: 0.82, sheen: 1, sheenRoughness: 0.42, sheenColor: tone(COAT.santaSheen), bumpMap: F.tHair.value, bumpScale: 0.32 });
  const santa = group(head, 0.0, 0.80, 0.04), cone = tube(30, 20, null, 3, 3), swing = { x: at0(), y: at0(), z: at0() }, pom = group(santa);
  santa.rotation.set(-0.10, 0, 0.13);
  {
    const m = new THREE.Mesh(cone.geo, velvet); m.castShadow = true; m.frustumCulled = false; santa.add(m);
    const lump = (a) => 1 + 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 9 + 2);
    const ring = (u, a) => { const q = u * TAU + PI, R = 0.112 * lump(q), k = R * Math.cos(a), h = R * 0.92 * Math.sin(a); return [Math.sin(q) * (0.435 + k), h - 0.05 * Math.pow(Math.sin(q), 2) - 0.02, Math.cos(q) * (0.40 + k)]; };
    const woolly = (u, a, p, n) => ({ uv: [u * 6, a / TAU * 2], flow: [n[0] * 0.2 + Math.sin(u * 90) * 0.4, -0.5, n[2] * 0.2 + Math.cos(u * 70) * 0.4], fur: [1, 0.088, clamp(0.84 + 0.4 * n[1]), 0] }), snow = { own: { cWhite: { value: tone(COAT.fluff).multiplyScalar(1.12) }, cShade: { value: tone(COAT.fluffShade) } }, key: 'snow' };
    coat(santa, woven(32, 9, ring, woolly), 'HEAD', few ? 6 : 7, { hairOn: woven(24, 8, ring, woolly), ...snow });
    const ball = sculpt((x, y, z) => len3(x, y, z) - 0.135, { at: [0, 0, 0], rows: 11, cols: 16, far: 0.3 }); coat(pom, dress(ball, (p, n, th, ph) => ({ uv: fromPole(th, ph, 0.2), flow: [0.3 * Math.sin(ph * 5), -0.6, 0.3 * Math.cos(ph * 4)], fur: [1, 0.095, clamp(0.84 + 0.35 * n[1]), 0] })), 'HEAD', few ? 6 : 7, snow);
  }
  const captain = group(head, 0, 0.80, 0.03); captain.rotation.set(-0.04, 0, -0.11); captain.visible = false;
  {
    const turned = (list, cols, fn = (x) => x) => woven(list.length - 1, cols, (u, a) => { const [R, y] = list[Math.round(u * (list.length - 1))]; return fn([Math.sin(a) * R, y, Math.cos(a) * R * 0.94]); });
    const peak = ([x, y, z]) => [x, y + ramp(0.12, 0.42, y) * (0.13 * (z + 0.3) - 0.02), z], P = [[0.445, 0.13], [0.47, 0.17], [0.55, 0.25], [0.635, 0.325], [0.655, 0.36], [0.64, 0.392], [0.58, 0.41], [0.45, 0.425], [0.25, 0.435], [0.001, 0.438]];
    const clothMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.78, sheen: 0.5, sheenRoughness: 0.5, sheenColor: tone('#ffffff'), envMapIntensity: 2.4, emissive: tone('#ffffff'), emissiveIntensity: 0 }); captain.cloth = clothMat;
    const welt = woven(40, 8, (u, a) => { const q = u * TAU, R = 0.650 + 0.016 * Math.cos(a); return peak([Math.sin(q) * R, 0.362 + 0.016 * Math.sin(a), Math.cos(q) * R * 0.94]); });
    captain.add(Object.assign(new THREE.Mesh(fuse([[turned(P, 44, peak), null, COAT.cap], [welt, null, '#efe9dc']]), clothMat), { castShadow: true }));
    const visor = woven(10, 40, (u, a) => { const q = Math.cos(a) * 1.20, k = u < 0.5 ? 0 : 1, t = (Math.sin(a) + 1) / 2, d = 0.27 * Math.pow(Math.max(0, Math.cos((q / 1.20) * (PI / 2))), 0.55) * t, R = 0.44 + d; return [Math.sin(q) * R, -0.045 - d * 0.42 - 0.02 * (u - 0.5) * 1.2 - 0.05 * Math.abs(Math.sin(q)) * t, Math.cos(q) * R * 0.98]; });
    captain.add(Object.assign(new THREE.Mesh(fuse([[visor, null, null], [turned([[0.43, -0.06], [0.452, -0.05], [0.456, 0.04], [0.456, 0.13], [0.44, 0.15]], 44), null, null]]), new THREE.MeshPhysicalMaterial({ color: COAT.capBand, roughness: 0.30, clearcoat: 1, clearcoatRoughness: 0.10, side: THREE.DoubleSide, envMapIntensity: 2.6 })), { castShadow: true }));
    const rope = (o) => woven(56, 8, (u, a) => { const q = mix(-1.18, 1.18, u), R = 0.478, tw = u * 46 + o, cx = Math.cos(tw) * 0.013, cy = Math.sin(tw) * 0.013; return [Math.sin(q) * (R + cx) + Math.sin(q) * 0.014 * Math.cos(a), 0.005 + cy + 0.014 * Math.sin(a) - 0.02 * Math.cos(q), Math.cos(q) * 0.95 * (R + cx + 0.014 * Math.cos(a))]; });
    const ring = new THREE.TorusGeometry(1, 0.22, 8, 20), bar = new THREE.CapsuleGeometry(1, 1, 4, 10), hook = new THREE.TorusGeometry(1, 0.17, 8, 18, PI), ay = 0.235, az = 0.565, tip = -0.42;
    const lineOnVisor = woven(40, 6, (u, a) => { const q = mix(-1.12, 1.12, u), d = 0.27 * Math.pow(Math.max(0, Math.cos((q / 1.20) * (PI / 2))), 0.55) * 0.93, R = 0.44 + d + 0.007 * Math.cos(a); return [Math.sin(q) * R, -0.045 - d * 0.42 + 0.012 + 0.007 * Math.sin(a) - 0.05 * Math.abs(Math.sin(q)) * 0.93, Math.cos(q) * R * 0.98]; });
    const gold = [[lineOnVisor, null, null], [rope(0), null, null], [rope(PI), null, null], [new THREE.SphereGeometry(0.032, 12, 8), put(-0.445, -0.005, 0.175), null], [new THREE.SphereGeometry(0.032, 12, 8), put(0.445, -0.005, 0.175), null], [ring, put(0, ay + 0.098, az + 0.035, tip, 0, 0, 0.026), null], [bar, put(0, ay, az, tip, 0, 0, 0.014, 0.075, 0.014), null], [bar, put(0, ay + 0.055, az + 0.018, tip, 0, PI / 2, 0.012, 0.045, 0.012), null], [hook, put(0, ay + 0.005, az + 0.004, tip, 0, PI, 0.082, 0.082, 0.07), null]];
    for (let i = 0; i < 10; i++) { const a = (i < 5 ? -1 : 1) * (0.55 + (i % 5) * 0.42), R = 0.128; gold.push([new THREE.SphereGeometry(1, 8, 6), put(Math.sin(a) * R, ay - Math.cos(a) * R * 0.92, az - 0.008 - Math.cos(a) * 0.05, tip, 0, a * 0.9 + 0.9 * Math.sign(a), 0.034, 0.014, 0.010), null]); }
    captain.add(Object.assign(new THREE.Mesh(fuse(gold), new THREE.MeshPhysicalMaterial({ color: COAT.gold, metalness: 1, roughness: 0.26, envMapIntensity: 1.9, emissive: tone(COAT.gold), emissiveIntensity: 0.03 })), { castShadow: false }));
  }

  // ---- mirrored glasses ----
  const shades = group(head), frameY = EYE.y - 0.035, drop = at0(0); shades.visible = false; let glassesOn = false, glassesByMood = false;
  {
    const rod = (a, b) => { const p = vec(...a), q = vec(...b), d = q.clone().sub(p).normalize(); return new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), d), vec(1, 1, 1)); };
    const ring = new THREE.TorusGeometry(0.385, 0.047, 12, 44), dish = woven(8, 36, (u, a) => { const q = u * 0.375; return [Math.cos(a) * q, Math.sin(a) * q, 0.045 * (1 - (u * u))]; }), list = [], lens = [];
    for (const s of [-1, 1]) { const m = put(s * 0.455, frameY, 0.925, 0.02, s * 0.20, 0); list.push([ring, m, null]); lens.push([dish, m, null]); list.push([new THREE.CylinderGeometry(0.034, 0.030, 0.86, 10), rod([s * 0.838, frameY + 0.05, 0.835], [s * 1.02, frameY + 0.16, 0.0]), null]); }
    list.push([new THREE.TorusGeometry(0.095, 0.036, 10, 16, PI * 0.9), put(0, frameY + 0.035, 1.0, 0, 0, PI * 0.05), null]);
    const mirror = paint(THREE, 256, 256, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); [[0, '#ffe27a'], [0.30, '#ffb02a'], [0.52, '#ff7a1c'], [0.56, '#7a1420'], [0.70, '#d23a1e'], [1, '#ff9a30']].forEach(([t, c]) => a.addColorStop(t, c)); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,10,24,.9)'; for (let i = 0; i < 26; i++) { const b = 6 + r() * 16; g.fillRect(i * 10, h * 0.55 - b, 7, b); } });
    const uvOf = (g) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const s = Math.sign(p.getX(i)) || 1; u.setXY(i, (p.getX(i) - s * 0.455) / 0.80 + 0.5, (p.getY(i) - frameY) / 0.80 + 0.5); } return g; };
    shades.add(new THREE.Mesh(fuse(list), new THREE.MeshPhysicalMaterial({ color: COAT.frame, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 })));
    const lm = new THREE.MeshPhysicalMaterial({ color: '#ffb060', map: mirror, metalness: 0.95, roughness: 0.05, envMapIntensity: 3.2, emissive: tone('#ffd9b0'), emissiveMap: mirror, emissiveIntensity: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }); shades.add(new THREE.Mesh(uvOf(fuse(lens)), lm)); shades.lens = lm;
  }

  // ---------- acting ----------
  const pose = {}; for (const k in CALM) pose[k] = at0(CALM[k]); let mood = 'calm', want = CALM, quick = 9, time = 0;
  let target = null, shine = 0, shineTo = 0, shineRate = 6, blinks = 0, blinkAt = 0, blinkT = -1, nextBlink = 2.2, nextFlick = 3.1, nextGlance = 1.2, nextSniff = 4, sniff = -1, nodT = -1, nodN = 2, shakeT = -1, shakeN = 2;
  const glance = [0, 0], band = { level: 0, phase: 0, heard: -9, count: 0, sway: at0() }, breath = { p: 0 }, lean = { x: at0(), z: at0() }, aim = { yaw: at0(), pitch: at0() }, v1 = vec(), v2 = vec(), v3 = vec(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), eu = new THREE.Euler(), lidOpen = tone(COAT.lidLine), lidShut = tone(COAT.lidShut), lastTip = vec(), ORNAMENT = vec(1.6, 0.2, -2.2), glass = { at: null, r: 0.27 };
  const shutTime = [0.07, 0.035, 0.15];
  const shut = (t) => (t < 0 ? 0 : t < shutTime[0] ? ramp(0, shutTime[0], t) : t < shutTime[0] + shutTime[1] ? 1 : 1 - ramp(0, 1, (t - shutTime[0] - shutTime[1]) / shutTime[2]));

  function update(dt) {
    dt = Math.min(dt, 0.05); time += dt; const life = pose.life.x, L = stage.levels;
    for (const k in pose) pull(pose[k], want[k], k === 'up' || k === 'low' || k === 'bow' || k === 'lowBow' || k === 'tilt' ? quick * 1.25 : k === 'pupil' ? quick * 0.7 : quick, 1, dt);
    const p = (k) => pose[k].x;

    // the small things nobody asks for
    if (blinkT < 0 && blinks > 0) { blinkT = 0; blinks--; } if (blinkT >= 0) { blinkT += dt; if (blinkT > 0.30) blinkT = -1; }
    if (mood !== 'asleep' && mood !== 'proud' && life > 0.2 && (nextBlink -= dt) < 0) { nextBlink = 2.4 + r() * 3.6; blinks += r() < 0.2 ? 2 : 1; }
    if (life > 0.3 && (nextFlick -= dt) < 0) { nextFlick = 2.6 + r() * 4.5; flick(r() < 0.5 ? 'L' : 'R', 0.6 + r() * 0.4); }
    if ((nextGlance -= dt) < 0) { nextGlance = 0.7 + r() * 1.9; glance[0] = (r() - 0.5) * 0.055 * life; glance[1] = (r() - 0.5) * 0.035 * life; }
    if (life > 0.4 && (nextSniff -= dt) < 0) { nextSniff = 4 + r() * 5; sniff = 0; } if (sniff >= 0) { sniff += dt; if (sniff > 0.7) sniff = -1; }
    breath.p += dt * (1.55 + 0.35 * (p('breath') - 1)) * (mood === 'asleep' ? 0.62 : 1); const air = Math.sin(breath.p) * p('breath');

    // music
    let lv = band.level, ph = band.phase; if (time - band.heard > 0.6) { lv = mood === 'party' ? 0.85 : 0; ph = (time * 1.95) % 1; if (ph < band.phase - 0.5) band.count++; band.phase = ph; }
    const hit = 0.5 + 0.5 * Math.cos(ph * TAU), bob = lv * p('bob'), sway = pull(band.sway, band.count % 2 ? 1 : -1, 7, 1, dt) * bob;

    // body: breath, chest, and a lean toward a far reach
    let rx = 0, rz = 0; for (const s in limbs) { const a = limbs[s]; rx += a.x.x - a.rest.x; rz += Math.max(0, a.z.x - a.rest.z); }
    pull(lean.x, clamp(rx * 0.10, -0.24, 0.24), 6, 1, dt); pull(lean.z, clamp(rz * 0.26, 0, 0.42), 6, 1, dt);
    const nap = clamp(-p('rise') / 1.16), puff = p('puff');
    body.position.set(lean.x.x * 0.8 + sway * 0.05, -0.2 + 0.008 * air - bob * hit * 0.03, BZ + lean.z.x * 0.55); body.rotation.set(lean.z.x * 0.30 - 0.07 * puff + nap * 0.22, 0, -lean.x.x * 0.45 - sway * 0.05); body.scale.set(1 + 0.008 * air + 0.045 * puff, 1 + 0.006 * air - 0.16 * nap, 1 + 0.018 * air + 0.07 * puff); body.updateMatrixWorld(true);

    // head: where the look goes, how much of it the head takes, and the pose on top
    const cam = stage.camera.position, goal = target || cam; v1.set(0, 1.72, 0.14).applyMatrix4(body.matrixWorld); const hx = v1.x, hy = v1.y + (1 - body.scale.y) * 1.6 + p('rise'), hz = v1.z + p('fwd');
    const at = mood === 'sly' ? cam : goal, dx = at.x - hx, dy = at.y - (hy + 0.73), dz = at.z - (hz + 0.16), k = p('follow'), sly = mood === 'sly' ? 0.45 : k;
    pull(aim.yaw, clamp(Math.atan2(dx, dz) * sly, -0.75, 0.75), 6.5, 1, dt); pull(aim.pitch, clamp(-Math.atan2(dy, Math.hypot(dx, dz)) * sly, -0.35, 0.62), 6.5, 1, dt);
    let nod = p('nod') * RAD + aim.pitch.x + air * 0.010 - bob * (hit - 0.35) * 0.20, turn = p('turn') * RAD + aim.yaw.x + sway * 0.10, roll = p('roll') * RAD + sway * 0.13 + Math.sin(time * 0.61) * 0.010 * life;
    if (nodT >= 0) { nodT += dt; const T = 0.34 * nodN; if (nodT > T) nodT = -1; else nod += 0.20 * Math.sin((nodT / 0.34) * TAU - 0.4) * Math.sin((PI * nodT) / T); } if (shakeT >= 0) { shakeT += dt; const T = 0.36 * shakeN; if (shakeT > T) shakeT = -1; else turn += 0.34 * Math.sin((shakeT / 0.36) * TAU) * Math.sin((PI * shakeT) / T); }
    neck.position.set(hx + sway * 0.03, hy + 0.012 * air - bob * hit * 0.075, hz); neck.rotation.set(nod, turn, roll - lean.x.x * 0.3); neck.updateMatrixWorld(true);

    // eyes
    const b = shut(blinkT); head.getWorldQuaternion(q1).invert();
    const eyeGoal = target || (mood === 'sly' ? ORNAMENT : cam), asleep = mood === 'asleep';
    for (const s in eyes) {
      const e = eyes[s]; e.ball.getWorldPosition(v1); v2.subVectors(eyeGoal, v1).applyQuaternion(q1); eu.set(0, e.side * EYE.yaw, e.side * EYE.roll, 'YXZ'); q2.setFromEuler(eu).invert(); v2.applyQuaternion(q2);
      const gy = clamp(Math.atan2(v2.x, v2.z) + glance[0], -0.66, 0.66), gp = clamp(Math.atan2(v2.y, Math.hypot(v2.x, v2.z)) + glance[1], -0.50, 0.42); if (!asleep) { pull(e.yaw, gy, 26, 1, dt); pull(e.pitch, gp, 26, 1, dt); }
      eu.set(-e.pitch.x, e.yaw.x, -e.side * EYE.roll, 'YXZ'); m1.makeRotationFromEuler(eu).transpose(); e.u.uGaze.value.setFromMatrix4(m1);
      const l = e.line, g = e.pitch.x, m = -0.24; l.up = mix(p('up') * RAD + g * 0.55, m, b); l.tilt = mix(p('tilt') * RAD, 0, b); l.bow = mix(p('bow') * RAD, 0.10, b); l.low = mix(Math.min(p('low') * RAD + g * 0.30, p('up') * RAD + g * 0.55), m, b); l.lowBow = mix(p('lowBow') * RAD, 0.10, b);
      e.u.uUp.value.set(l.up, l.tilt, l.bow, 0); e.u.uLow.value.set(l.low, l.lowBow); const o = clamp((topEdge(0, e.side, l) - lowEdge(0, e.side, l)) / 1.1); e.wideLip = 1 + 0.25 * ramp(0.22, 0, o); lids(e); e.o = o; e.rim.copy(lidOpen).lerp(lidShut, ramp(0.22, 0, o));
    }
    E.uPupil.value = clamp(p('pupil') + 0.012 * Math.sin(time * 1.7) * life);

    // light in the eyes and on the coat
    shine += (shineTo - shine) * (1 - Math.exp(-dt * shineRate)); F.uShine.value = shine; F.uEnv.value = L.env; F.uBounce.value = L.lamp; E.uKey.value.setRGB(1, 0.90, 0.76).multiplyScalar(L.lamp * 0.62 + L.front * 0.42); E.uFill.value.setRGB(0.55, 0.66, 1).multiplyScalar(L.sky * 0.14 + L.back * 0.04 + L.env * 0.06); E.uGloss.value = clamp(L.lamp * 0.62 + L.front * 0.45 + shine * 0.45, 0, 1.15); E.uNeon.value = L.neon;
    bow.satin.emissiveIntensity = 0.05 * L.lamp; bow.position.y = 1.47 + 0.075 * puff; bow.rotation.x = -0.10 - 0.16 * puff; captain.cloth.emissiveIntensity = 0.055 * L.lamp + 0.03 * L.front; shades.lens.emissiveIntensity = 0.20 * L.lamp + 0.18 * L.neon + 0.16 * L.env + 0.05 * L.back;
    for (const s in eyes) { const e = eyes[s]; e.glow.visible = shine > 0.01; e.glow.material.opacity = 0.15 * shine * Math.pow(e.o, 0.6); e.glow.scale.setScalar(2.6); (s === 'L' ? F.uEyeA : F.uEyeB).value.copy(v1.set(0, 0, 0.52).applyMatrix4(e.g.matrixWorld)); }
    head.getWorldPosition(v1); F.uHead.value.set(v1.x, v1.y, v1.z, 0.98);

    // ears
    for (const s in ears) {
      const e = ears[s], solo = p('ear' + s), tn = pull(e.turn, want.earTurn + (s === 'L' ? want.earL : want.earR) * 1, quick, 0.62, dt), fl = pull(e.flat, want.earFlat, quick, 0.7, dt), pk = pull(e.perk, want.earPerk + bob * hit * 0.35, quick * 1.2, 0.5, dt), fk = pull(e.flick, 0, 34, 0.22, dt);
      e.g.rotation.set(-0.06 - 0.32 * fl + 0.05 * pk + fk * 0.16, 0.30 - tn * 0.62 + fl * 0.55 + fk * 0.5, -0.20 - 0.62 * fl + 0.10 * pk - fk * 0.30); e.g.position.y = 0.585 + 0.035 * pk - 0.05 * fl; e.g.scale.y = 1 + 0.05 * pk;
    }
    // mouth, nose, whiskers
    const sn = sniff >= 0 ? Math.sin(sniff * 26) * Math.sin((PI * sniff) / 0.7) : 0, smile = p('smile'); F.uSmile.value = clamp(smile, 0, 1); const opened = p('open') * (mood === 'party' ? 0.75 + 0.35 * hit * lv : 1); F.uJaw.value = opened; speak(smile, p('smirk'), opened, p('fang')); nose.position.y = -0.125 + 0.006 * sn + 0.006 * smile; nose.scale.set(1 + 0.03 * sn, 1, 1);
    for (const s in whiskers) { const w = whiskers[s], fwd = want.earPerk * 0.22 + want.earTurn * 0.10 - want.earFlat * 0.22; pull(w.y, fwd + sn * 0.05, 14, 0.4, dt); pull(w.z, 0.05 * smile - neck.rotation.x * 0.10 + Math.sin(time * 0.9 + w.g.scale.x) * 0.014 * life + sn * 0.05 - 0.10 * want.earFlat, 13, 0.35, dt); w.g.rotation.set(0, -w.y.x, w.z.x); }

    // paws and arms
    for (const s in limbs) {
      const a = limbs[s], g = a.want || a.rest, w = a.want ? a.w : 8, tap = !a.want && bob > 0.3 ? Math.max(0, Math.sin((ph + (band.count + (a.side > 0 ? 1 : 0)) % 2) * PI)) * 0.13 * bob : 0; let gx = g.x, gz = g.z, gy = Math.max(g.y, 0.12);
      if (a.want && a.gap) { const ox = g.x - a.side * 0.5, oz = g.z + 3.1, l = Math.hypot(ox, oz) || 1; gx -= (ox / l) * a.gap; gz -= (oz / l) * a.gap; }
      let turnIn = 0;   // a thing on the table that the paws push instead of going through it
      if (glass.at && a.want && glass.at.y > 0.03) { const bx = glass.at.x, bz = glass.at.z, ux = a.x.x - bx, uz = a.z.x - bz, l = Math.hypot(ux, uz) || 1, hy = Math.max(0.118, a.y.x + a.up.x) - glass.at.y, D = Math.sqrt(Math.max(0, Math.pow(glass.r + 0.15, 2) - hy * hy)), gd = Math.hypot(gx - bx, gz - bz); turnIn = D > 0 ? ramp(0.95, 0.55, gd) : 0; if (D > 0 && gd < D + 0.20) { gx = bx + (ux / l) * (D + 0.20); gz = bz + (uz / l) * (D + 0.20); } }
      if (!a.want && nap > 0.01) { gx = mix(gx, a.side * 0.60, nap); gz = mix(gz, -2.02, nap); }
      pull(a.x, gx, w, 1, dt); pull(a.z, gz, w, 1, dt); pull(a.y, gy, w * 1.15, 1, dt); pull(a.up, (a.want ? a.lift : 0) + tap, 13, 0.75, dt); pull(a.bend, a.want ? a.curl : 0, 13, 0.8, dt);
      const far = Math.hypot(a.x.x - a.rest.x, a.z.x - a.rest.z), own = a.want ? clamp(Math.atan2(a.x.x - a.side * 0.55, a.z.x + 3.35) * 0.85, -1.25, 1.25) : a.side * 0.10; pull(a.yaw, turnIn ? mix(own, clamp(Math.atan2(glass.at.x - a.x.x, glass.at.z - a.z.x), -1.05, 1.05), turnIn) : own, 10, 1, dt);
      if (turnIn) { const sx = Math.sin(a.yaw.x), sz = Math.cos(a.yaw.x), bx = glass.at.x - a.x.x, bz = glass.at.z - a.z.x, k = clamp(bx * sx + bz * sz, -0.10, 0.22), ox = sx * k - bx, oz = sz * k - bz, l = Math.hypot(ox, oz) || 1, hy = Math.max(0.118, a.y.x + a.up.x) - glass.at.y, D = Math.sqrt(Math.max(0, Math.pow(glass.r + 0.15, 2) - hy * hy)); if (l < D) { a.x.x += (ox / l) * (D - l); a.z.x += (oz / l) * (D - l); } }
      a.g.position.set(a.x.x, Math.max(0.118, a.y.x + a.up.x), a.z.x); a.g.rotation.set(0.30 * clamp(a.up.x / 0.5) + a.bend.x * 0.95, a.yaw.x, -a.side * 0.05 * clamp(far)); reach(a);
    }

    // tail
    const wag = p('tail'), tt = time * (0.9 + 0.5 * wag), hook = 2.15 + 0.45 * wag * Math.sin(tt * 1.3 - 1.2); trail[0] = -0.25; trail[1] = -0.80;
    for (let i = 1; i <= 18; i++) { const a = along((i - 1) / 18), b = along(i / 18), t = (a + b) / 2, way = PI * 0.99 - mix(1.78, 0.55, nap) * ramp(0.10, 0.50, t) + hook * ramp(0.68, 1.02, t) + wag * 0.34 * Math.sin(tt - t * 2.6) * t + sway * 0.16 * t; trail[i * 2] = trail[i * 2 - 2] + Math.cos(way) * (b - a) * TAIL; trail[i * 2 + 1] = trail[i * 2 - 1] + Math.sin(way) * (b - a) * TAIL; }
    tail.set((t, o) => { const i = Math.round(t * 18) * 2; o[0] = trail[i]; o[1] = trail[i + 1]; o[2] = -4.25 + 0.22 * Math.sin(along(t) * 2.4 + tt * 0.5); }, (t) => { const u = along(t), q = Math.max(0, 1 - ((1 - u) * TAIL) / 0.15); return (0.088 + 0.044 * Math.sin(PI * Math.pow(u, 1.5))) * Math.sqrt(1 - q * q) + 0.004; }, 0, 0, 1);

    // hat: the tip hangs over to screen left and swings behind every move of the head
    if (santa.visible) {
      santa.updateMatrixWorld(true); v1.set(-0.80, 0.30, 0.20); santa.localToWorld(v2.copy(v1)); if (lastTip.lengthSq() === 0) { lastTip.copy(v2); swing.x.x = v2.x; swing.y.x = v2.y; swing.z.x = v2.z; }
      pull(swing.x, v2.x, 8.5, 0.24, dt); pull(swing.y, v2.y, 11, 0.32, dt); pull(swing.z, v2.z, 8.5, 0.24, dt); v3.set(swing.x.x, swing.y.x, swing.z.x); santa.worldToLocal(v3); v2.subVectors(v3, v1); if (v2.length() > 0.42) v2.setLength(0.42); v3.addVectors(v1, v2);
      const tx = v3.x, ty = v3.y, tz = v3.z; cone.set((t, o) => { const u = 1 - t, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t; o[0] = 0.02 * c1 + (tx * 0.52 - 0.06) * c2 + tx * c3; o[1] = -0.04 * u * u * u + 0.50 * c1 + (ty + 0.62) * c2 + ty * c3; o[2] = -0.06 * c1 + (tz * 0.45) * c2 + tz * c3; }, (t, a) => mix(0.425, 0.060, Math.pow(t, 0.80)) * (1 + 0.045 * Math.sin(t * 26 + Math.cos(a) * 1.4) * ramp(0.18, 0.45, t) * (1 - ramp(0.85, 1, t)) + 0.02 * Math.sin(a * 3 + t * 7)), 0, 0, 1);
      pom.position.set(tx, ty - 0.05, tz);
    }
    // glasses come down onto the nose with a small bounce
    if (glassesOn || drop.x > 0.01) { pull(drop, glassesOn ? 1 : 0, glassesOn ? 8.5 : 11, glassesOn ? 0.58 : 1, dt); const u = 1 - drop.x; shades.visible = drop.x > 0.02; shades.position.set(0, Math.max(-0.02, u * 1.25), 0.02 + 0.16 * Math.max(0, Math.sin(clamp(u) * PI))); shades.rotation.x = -0.35 * Math.max(0, u); shades.scale.setScalar(0.6 + 0.4 * ramp(0, 0.35, drop.x)); }
  }
  const flick = (s, k = 1) => { ears[s].flick.v += 26 * k; };
  const key = (s) => (s === 'L' || s === 'l' || s === 'left' ? 'L' : 'R');

  const cat = {
    root, update, COAT, head, body, groups: { santa, captain, shades, bow },
    // head and eyes follow a point. null looks at whoever holds the phone
    look(v = null) { target = v ? (target === null || !target.isVector3 ? vec() : target).copy(v) : null; },
    // the middle of the paw goes to v (its underside is 0.12 lower). lift raises it, curl bends the toes down, gap stops it short of the point, sec is about how long it takes
    paw(side, v = null, { lift = 0, curl = 0, gap = 0, sec = 0.5 } = {}) { const a = limbs[key(side)]; a.want = v ? (a.want || vec()).copy(v) : null; a.lift = lift; a.curl = curl; a.gap = gap; a.w = 4.6 / Math.max(0.08, sec); },
    // a ball on the table (its live position and its size): paws that are sent to it touch it and push, they never go into it
    avoid(at, size = 0.27) { glass.at = at; glass.r = size; },
    rest(side, v) { limbs[key(side)].rest.copy(v); },
    hold: (side) => limbs[key(side)].hold,
    pawAt: (side) => limbs[key(side)].g.getWorldPosition(vec()),
    mood(name, sec = 0.55) { const next = MOODS[name]; if (!next) return; mood = name; want = next; quick = 5.2 / Math.max(0.05, sec); if (name === 'flat') { blinks = 0; glance[0] = glance[1] = 0; } if (name === 'party' && !glassesOn) { glassesOn = glassesByMood = true; } else if (name !== 'party' && glassesByMood) { glassesOn = glassesByMood = false; } },
    get feeling() { return mood; },
    blink(n = 1) { blinks += n; }, twitch(side = 'R') { flick(key(side), 2.1); }, nod(n = 2) { nodT = 0; nodN = n; }, shake(n = 2) { shakeT = 0; shakeN = n; },
    eyes(k, sec = 0.4) { shineTo = clamp(k); shineRate = 3 / Math.max(0.01, sec); },
    wear(what = null) { santa.visible = what === 'santa'; captain.visible = what === 'captain'; if (what === 'santa') lastTip.set(0, 0, 0); },
    glasses(on = true) { glassesOn = !!on; glassesByMood = false; },
    beat(level, phase) { if (phase < band.phase - 0.5) band.count++; band.level = clamp(level); band.phase = phase; band.heard = time; },
  };
  cat.wear('santa');
  return cat;
}
