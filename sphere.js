// The Sphere: the giant LED ball that stands over the town and shows whatever we want.
// One round disc, one shader per program. The shader finds the exact point on the ball for every pixel, so the ball is perfectly round at any size.
// Two discs exist: during a change the old program and the new one share the ball and a wipe decides who owns which pixel.
// Around it: a halo in the haze, a slim building at the foot, and for some programs real things that leave the ball (beams, glints, letters, hearts).
import { SPHERE } from './stage.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const spring = (x = 0, w = 10, z = 1) => ({ x, v: 0, to: x, w, z, step(dt) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (this.to - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } });
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ---------------------------------------------------------------- shaders: what every program shares
const DISC = `
in vec3 position; out vec3 vWorld;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uCenter; uniform float uRadius;
void main() {
  vec3 to = cameraPosition - uCenter; float far = length(to), s = uRadius / far; vec3 f = to / far, x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x);
  vWorld = uCenter + uRadius * (f * s + sqrt(1. - s * s) * (x * position.x + y * position.y));
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;

const TOOLS = `
precision highp float; precision highp int; precision highp sampler2D;
const float PI = 3.14159265, TAU = 6.2831853;
uniform float uTime, uPulse, uLevel; uniform sampler2D uNoise;
float sat(float x) { return clamp(x, 0., 1.); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
uint stir(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec3 rnd3(vec2 p) { ivec2 i = ivec2(floor(p)); uint a = stir(uint(i.x) * 73856093u + stir(uint(i.y) * 19349663u + 77u)), b = stir(a + 1013u), c = stir(b + 377u); return vec3(uvec3(a, b, c) >> 8) / 16777215.; }
float rnd(vec2 p) { return rnd3(p).x; }
vec4 cloud(vec2 x) { vec2 i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return textureLod(uNoise, (i + f + .5) / 256., 0.); }
float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float sq(vec2 v) { return dot(v, v); }
float heart(vec2 p) { p.x = abs(p.x); return p.y + p.x > 1. ? sqrt(sq(p - vec2(.25, .75))) - .35355 : sqrt(min(sq(p - vec2(0., 1.)), sq(p - .5 * max(p.x + p.y, 0.)))) * sign(p.x - p.y); }
// rows of nearly square cells on the ball: row, column, and where we are inside the cell (-.5 to .5)
vec4 cells(vec3 d, float size) { float lat = asin(clamp(d.y, -1., 1.)), row = floor(lat / size), count = max(3., floor(TAU * cos((row + .5) * size) / size)), u = (atan(d.x, d.z) / TAU + .5) * count; return vec4(row, floor(u), fract(u) - .5, lat / size - row - .5); }
`;

const BALL = TOOLS + `
in vec3 vWorld; out vec4 outColor;
uniform vec3 cameraPosition, uCenter, uX, uY, uFront, uSeam; uniform float uRadius, uPixel, uAge, uWipe, uLid, uGain; uniform int uKind; uniform bool uOld;

// a picture lies on the ball like a sticker: k = 0 looks flat, k = 1 bulges like a fish eye
vec2 flatten(vec3 q, float k) { float s = length(q.xy); return q.xy / max(s, 1e-4) * mix(s, atan(s, q.z) * .63662, k); }
vec3 turn(vec3 q, vec2 a) { q.xz = rot(-a.x) * q.xz; q.yz = rot(-a.y) * q.yz; return q; }

// the lids of a cat. up and low are how far a point is inside the opening
float lids(vec3 q, float open, out float up, out float low, out vec2 p) {
  p = rot(-.075) * flatten(q, .35) + vec2(0., .01); float x = clamp(p.x / .97, -.9999, .9999), s = 1. - x * x, mid = -.12 * s;
  float top = .800 * pow(s, .80), bot = -.735 * pow(s, .92), dt = -2. * x * .640 * pow(s, -.20), db = 2. * x * .676 * pow(s, -.08);
  up = (mix(mid, top, open) - p.y) / sqrt(1. + dt * dt * open * open); low = (p.y - mix(mid, bot, open)) / sqrt(1. + db * db * open * open); return min(up, low);
}
vec3 fur(vec2 p, float d, float side, vec3 glow) {     // black fur around the opening, combed away from it and lit by what is inside. d is negative out here
  d = -d; float a = atan(p.x, side * p.y + .85), bend = clamp(p.x * 3., -1., 1.), hair = cloud(vec2(a * 64. + d * 8. * bend, d * 6. + side * 20.)).x * .5 + cloud(vec2(a * 150. - d * 12. * bend, d * 11. + 9.)).y * .65;
  return vec3(.008, .009, .014) + vec3(.030, .034, .055) * hair * smoothstep(0., .5, d) + glow * (exp(-d * 34.) * (.10 + .75 * hair * hair) + exp(-d * 7.) * .13 * hair * hair);
}
vec3 lidded(vec3 c, vec3 q, float open, vec3 glow) {
  float up, low; vec2 p; float d = lids(q, open, up, low, p), w = fwidth(d) + .002, wet = cloud(vec2(p.x * 38., uTime * .6)).x, born = smoothstep(.0, .026, open), crack = born * (1. - smoothstep(.07, .42, open)); glow *= born;
  c *= mix(.22, 1., smoothstep(0., .34, up)) * mix(.6, 1., smoothstep(0., .10, low));
  float rim = .030 * smoothstep(.08, .40, open); vec3 skin = vec3(.055, .022, .030) + glow * .07; c = mix(c, skin, smoothstep(rim + w, rim - w, d) * step(.0001, rim));
  c += (vec3(.75, .85, .85) + glow) * .55 * smoothstep(.1, .4, open) * smoothstep(.012, .0, abs(low - .034)) * (.25 + wet * wet * 1.3) * step(low, up);
  // the first crack is pure light: it starts in the middle, runs to the corners, and then draws back deep into the pupil, the way the eyes of a cat shine at night
  float gone = smoothstep(.07, .52, open), run = exp(-p.x * p.x * mix(mix(18., 1.1, smoothstep(.0, .030, open)), 30., gone)), deep = exp(-(p.y + .12 * (1. - gone)) * (p.y + .12 * (1. - gone)) * mix(2., 30., gone));
  vec3 hot = mix(glow * mix(1.25, .9, gone), vec3(1., 1., .84), run * .92 * born * born * (1. - smoothstep(.06, .26, open)));
  c = 1. - (1. - min(c, 1.)) * (1. - min(hot * run * deep * born * (1. - gone * gone), 1.));
  vec3 f = fur(p, d, low < up ? -1. : 1., glow) + (glow * .85 + .10) * run * crack * (exp(d * 26.) * .85 + exp(d * 6.) * .22);
  return mix(c, f, smoothstep(w, -w, d));
}

// who owns this pixel while the picture changes: above zero is the new one. cell is how big the pattern of the wipe is
float wipe(vec3 q, vec3 n) {
  float a = acos(clamp(q.z, -1., 1.)) / PI, e = uWipe;
  if (uKind == 1) return e * .72 - .02 - a;                                                                                        // iris
  if (uKind == 2) { float s = abs(fract(atan(q.y, q.x) / TAU * 13. + e * .4) * 2. - 1.); return e * .80 - .02 - a * (1. + .55 * s * smoothstep(0., .2, a)); }   // comic burst
  if (uKind == 3) { float s = .02 + e * e * 3.4; return -heart(flatten(q, .3) / s + vec2(0., .56)) * s * .5; }                              // heart
  if (uKind == 4) { float b = floor(asin(clamp(q.y, -1., 1.)) / .185); return e * 1.75 - .30 - (atan(q.x, q.z) / PI * .5 + .5) - rnd(vec2(b, 3.)) * .42; }           // blinds that roll round
  if (uKind == 5) { vec4 c = cells(n, PI / 30.); return ((e * 1.75 - a * 1.5 - rnd(c.xy) * .35) * 1.5 - length(c.zw)) * .10; }               // a flash of dots
  if (uKind == 6) { vec4 c = cells(n, PI / 58.); return e * 1.62 - .02 - (.5 - .5 * q.y) - rnd(c.xy + 5.) * .5; }                            // tile by tile
  if (uKind == 8) { vec4 c = cells(n, PI / 46.); return e * 1.5 - .02 - (.5 - .5 * q.y) * .8 - rnd(vec2(floor(c.x / 2.), 8.)) * .4 - rnd(c.xy) * .2; }   // rows that go out
  return e >= 1. ? 1. : -1.;
}

vec3 picture(vec3 q, vec3 n, vec3 ray, float facing);

void main() {
  vec3 ray = normalize(vWorld - cameraPosition), o = (cameraPosition - uCenter) / uRadius; float b = dot(o, ray), h = b * b - dot(o, o) + 1.;
  vec3 n = normalize(o + ray * (-b - sqrt(max(h, 0.)))), q = vec3(dot(n, uX), dot(n, uY), dot(n, uFront)); float facing = max(dot(n, -ray), 0.);
  vec3 c = picture(q, n, ray, facing);
#ifdef LEDS
  float pitch = PI / 200., near = 1. - smoothstep(.18, .39, uPixel / pitch / max(facing, .25));      // the dots: there when you are close, gone when you are far
  if (near > 0.) { vec4 l = cells(n, pitch); float w = uPixel / pitch; c *= mix(1., mix(.46, 1.38, smoothstep(.47 + w, .37 - w, length(l.zw))), near * LEDS); }
  c *= mix(.56, 1.04, smoothstep(0., .60, facing)); c += vec3(.05, .07, .13) * pow(max(1. - facing, 0.), 4.);        // round, and a little glass on top
#endif
  c *= uGain;
  if (uKind == 7) { if (uLid < .999) c = lidded(c, q, uLid, uSeam); }
  else if (uKind > 0) { float v = wipe(q, n); if ((v > 0.) == uOld) discard; float s = exp(-abs(v) * (uKind == 6 ? 9. : 34.)) * smoothstep(0., .06, uWipe) * smoothstep(1., .8, uWipe); c = mix(c, uSeam, sat(s * (uOld ? .7 : 1.))); }
  outColor = vec4(c + (rnd(gl_FragCoord.xy) - .5) / 200., 1.);
}
`;

// ---------------------------------------------------------------- the programs
const OFF = `
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {      // black glass: the night slides over it, faint lines show how it is built
  vec3 r = reflect(ray, n); float sky = smoothstep(-.25, .9, r.y); vec4 c = cells(n, PI / 22.); float w = uPixel / facing * 7., line = smoothstep(.5 - w - .015, .5 - w * .3, max(abs(c.z), abs(c.w)));
  vec3 g = vec3(.006, .008, .016) + vec3(.018, .026, .060) * sky + vec3(.030, .042, .090) * pow(max(1. - facing, 0.), 3.) + vec3(.022, .030, .055) * line * (.4 + .6 * facing);
  return g + vec3(.10, .13, .20) * pow(sat(dot(r, normalize(vec3(-.45, .75, .5)))), 60.);
}`;

const IDLE = `
uniform sampler2D uFlakes;
float flakes(vec2 p, float size, float speed, float seed, float many, float blur) {
  p.y += uTime * speed; p.x += sin(uTime * .35 + p.y * 2.1 + seed) * .05 + uTime * speed * .25; vec2 g = p / size, id = floor(g), f = g - id - .5; vec3 r = rnd3(id + seed * 13.);
  float s = .40 + .40 * r.x; f = rot(uTime * (r.y - .5) * .9 + r.z * TAU) * ((f - (r.yz - .5) * (1. - s)) / s); vec2 cell = vec2(floor(r.z * 1.999), floor(fract(r.x * 7.) * 1.999));
  float m = textureGrad(uFlakes, (clamp(f, -.5, .5) + .5 + cell) * .5, dFdx(p) / size / s * .5 * blur, dFdy(p) / size / s * .5 * blur).r, halo = exp(-dot(f, f) * 14.) * .16; return (m + halo) * step(r.y, many) * step(max(abs(f.x), abs(f.y)), .5) * (.45 + .55 * r.z);
}
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  float lon = atan(q.x, q.z), lat = asin(clamp(q.y, -1., 1.)); vec2 p = flatten(q, .6);
  vec3 c = mix(vec3(.016, .048, .175), vec3(.062, .020, .205), sat(.5 + p.y * .7 + p.x * .3)) + vec3(.01, .10, .20) * exp(-sq(p - vec2(-.2, -.7)) * 2.2);
  for (int i = 0; i < 4; i++) {       // four curtains of light, one behind the other
    float k = float(i), wave = cloud(vec2(lon * (.85 + .22 * k) + uTime * (.050 - .018 * k) + k * 17.3, k * 5.1 + uTime * .040)).x, fold = cloud(vec2(lon * 3.0 - uTime * .07 + k * 7., uTime * .06 + k * 9.)).y;
    float d = lat - (-1.0 + .42 * k + (wave - .5) * 1.15 + (fold - .5) * .20), fine = cloud(vec2(lon * 19. + wave * 9. + k * 31., uTime * .30 + k)).z * .62 + cloud(vec2(lon * 43. - fold * 6., uTime * .22)).w * .38;
    float bright = .35 + .85 * smoothstep(.25, .75, cloud(vec2(lon * 1.7 + uTime * .09 + k * 3., 40. + k)).x), light = smoothstep(-.20, .07, d) * smoothstep(-.22, .0, d) * exp(-max(d, 0.) * mix(4.6, 1.5, fine)) * (.34 + .80 * fine) * bright;
    c += light * mix(vec3(.06, .56, .78), mix(vec3(.14, .24, .98), vec3(.56, .13, .88), sat(d * 1.25)), sat(d * 2.4 + .22)) * (.66 + .08 * k);
  }
  c += vec3(.66, .80, 1.) * (flakes(p, .47, .040, 1., .50, 1.) * .80 + flakes(p + .37, .27, .060, 2., .52, 1.3) * .50 + flakes(p + .71, .155, .085, 3., .6, 1.8) * .34);
  return c * (1.16 + uPulse * .10);
}`;

const EYE = `
uniform float uOpen, uPupil; uniform vec2 uLook; uniform sampler2D uIris;
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  const float RIM = .80; vec3 glow = vec3(.60, .82, .18);
  vec2 p = flatten(turn(q, -uLook * vec2(.52, .42)), .35); float r = length(p);
  // the pupil is an ellipse, the fibres are the curves that leave it at a right angle. That is why they move by themselves when it opens
  float a = mix(.018, .46, uPupil), b = mix(.655, .57, uPupil), f2 = b * b - a * a, A = dot(p, p) + f2, B = sqrt(max(A * A - 4. * f2 * p.y * p.y, 1e-9)), ch = max((A + B) / (2. * f2), 1.000001);
  float along = clamp(p.y / sqrt(f2 * ch), -1., 1.), mu = acosh(sqrt(ch)), v = atan(p.x / sqrt(f2 * (ch - 1.)), along), start = atanh(a / b), end = asinh(sqrt(max(RIM * RIM / f2 - along * along, .0004))), t = (mu - start) / (end - start);
  vec2 uv = vec2(v / TAU, max(t, .012)), gx = dFdx(uv), gy = dFdy(uv); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5);
  vec3 iris = textureGrad(uIris, uv, gx, gy).rgb; float left = textureGrad(uIris, uv - vec2(.0018, 0.), gx, gy).g, right = textureGrad(uIris, uv + vec2(.0018, 0.), gx, gy).g;
  vec2 away = p / max(r, 1e-3), key = normalize(vec2(-.55, .80));
  iris *= 1. + clamp((right - left) * dot(vec2(away.y, -away.x), key) * 1.7, -.35, .55);                          // the fibres stand up a little
  float across = dot(p, -key) / RIM; iris *= .50 + 1.30 * smoothstep(-.45, .95, across);                          // light falls in up left and gathers down right
  iris = mix(vec3(dot(iris, vec3(.3, .6, .1))), iris, 1.18); iris += vec3(.34, .30, .03) * pow(sat(across), 1.8) * smoothstep(1., .2, t) + vec3(.02, .10, .07) * smoothstep(.5, 1., t) * smoothstep(1.1, .8, t) * smoothstep(-.2, .8, across);
  vec3 white = mix(vec3(.070, .062, .036), vec3(.010, .009, .008), smoothstep(RIM, RIM + .20, r)); float w = fwidth(r) + .004;
  vec3 c = mix(max(iris, 0.) * smoothstep(1.02, .76, t), white, smoothstep(RIM - w, RIM + w + .012, r));
  float room = 1. - p.y * p.y / (b * b), slit = a * pow(max(room, 0.), mix(1.15, .5, smoothstep(0., .5, uPupil))), px = fwidth(p.x), hole = smoothstep(px + .010, -px - .004, abs(p.x) - slit) * step(0., room);
  c *= mix(.62, 1., smoothstep(.0, .10, abs(p.x) - slit)); c = mix(c, vec3(.002, .007, .008) + vec3(.0, .028, .032) * smoothstep(.09, .0, slit - abs(p.x)) * smoothstep(.02, .14, slit), hole);
  // wet: our own small window mirrored in the eye, with somebody in it, a soft sky under the lid and a second small light
  vec2 g = flatten(q, .35) - uLook * .10, h = rot(.12) * (g - vec2(-.315, .335)); h.y += h.x * h.x * .9; h.x *= 1. + h.y * .5; w = fwidth(h.x) * 1.3 + .002;
  float pane = smoothstep(w, -w, box(h, vec2(.112, .140), .035)) * (1. - .85 * smoothstep(.0055 + w, .003, min(abs(h.x), abs(h.y - .042))));
  vec2 k = h - vec2(.0, -.070); float ears = max((abs(abs(k.x) - .030) * 1.9 + k.y) - .072, .018 - k.y), who = min(min(length(k * vec2(.92, 1.1)) - .047, ears), length((k + vec2(0., .100)) * vec2(.80, 1.)) - .066); pane *= mix(.06, 1., smoothstep(-w * .7, w * .7, who)) * mix(.74, 1., smoothstep(-.12, .10, h.y));
  c = mix(c, vec3(.90, 1., .97), pane * .92); c += vec3(.45, .75, .60) * exp(-sq(h * vec2(1.1, .9)) * 38.) * .16;
  c += vec3(.70, 1., .85) * smoothstep(.040, .010, length((g - vec2(.30, -.40)) * vec2(1., 1.3))) * .60;
  c += vec3(.16, .40, .46) * smoothstep(.36, .80, g.y + .22 * g.x * g.x) * .60 * (.70 + .5 * cloud(vec2(g.x * 9., 3.)).x);
  return lidded(c * (1. + .05 * sin(uTime * 1.3)), q, uOpen, glow);
}`;

const CARD = `
uniform sampler2D uCard; uniform vec3 uColor; uniform vec4 uPose; uniform vec2 uLand; uniform float uTilt;     // uPose: side, height, size, turn. uLand: ring, strength
vec4 confetti(vec2 p, float size, float seed, float many) {
  p /= size; float col = floor(p.x), v = rnd(vec2(col, seed)); p.y += uTime * (1.5 + v * 1.6) / size * .30 + v * 40.; vec2 id = vec2(col, floor(p.y)), f = vec2(fract(p.x), fract(p.y)) - .5; vec3 r = rnd3(id + seed * 31.);
  f -= (r.xy - .5) * .52; float spin = uTime * (1.6 + 3. * r.z) + r.x * TAU; f = rot(spin * .55 + r.y * TAU) * f; float flip = cos(spin * 1.7), w = fwidth(p.x) * .8;
  float d = box(f, vec2(.045 + .125 * abs(flip), .10), .015); vec3 gold = mix(vec3(.80, .46, .08), vec3(1., .80, .30), abs(flip)); gold = mix(gold, vec3(1., .97, .78), smoothstep(.80, 1., abs(flip)));
  return vec4(gold, smoothstep(w, -w, d) * step(r.z, many));
}
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  vec2 p = flatten(q, .35); float r = length(p), a = atan(p.y, p.x), w = fwidth(a * 8. / PI) , wave = sin(a * 16. + uTime * .55);
  vec3 deep = mix(uColor * uColor, uColor, .34) * .80, lit = mix(uColor, vec3(1., .97, .90), .20); float rays = smoothstep(-.12, .12, sin(a * 11. - uTime * .42));
  vec3 c = mix(mix(uColor * .78, deep, r * .7), lit, rays * (.85 - .25 * r)); c = mix(c, mix(uColor, vec3(1., .97, .88), .72), exp(-r * r * 5.) * (.75 + uPulse * .25));
  float ring = abs(r - uLand.x * 1.7); c = mix(c, vec3(1., .96, .82), smoothstep(.09, .0, ring) * uLand.y);
  vec2 fall = vec2(atan(q.x, q.z), asin(clamp(q.y, -1., 1.)));
  vec4 g = confetti(fall, .17, 1., .55); c = mix(c, g.rgb * .92, g.a * .9); g = confetti(fall + .4, .26, 2., .5); c = mix(c, g.rgb, g.a);
  // the card: a flat thing that turns round its upright middle, seen from close
  const vec2 HALF = vec2(.345, .552); vec2 m = rot(uTilt) * (p - uPose.xy) / uPose.z; float co = cos(uPose.w), si = sin(uPose.w) * .55, den = co - m.x * si, x = den * co > .0004 ? m.x / den : 9., y = m.y * (1. + x * si);
  vec2 sh = m - vec2(.035, -.055); float shade = smoothstep(.16, -.10, box(vec2(sh.x / max(abs(co), .08), sh.y), HALF, .04)); c = mix(c, deep * .25, shade * .62 * step(abs(m.x), 1.2));
  vec2 k = vec2(co < 0. ? -x : x, y); float d = box(k, HALF, .040), e = min(fwidth(d) * .8 + .0005, .025); vec2 uv = k / HALF * .5 + .5;
  vec2 dx = dFdx(p) / uPose.z / HALF * .5, dy = dFdy(p) / uPose.z / HALF * .5; vec3 face = textureGrad(uCard, clamp(uv, 0., 1.), dx, dy).rgb;
  if (co < 0.) { vec2 b = abs(k); float in2 = box(k, HALF - .035, .02), dia = abs(fract((k.x + k.y) * 11.) - .5) + abs(fract((k.x - k.y) * 11.) - .5); face = mix(vec3(.97, .92, .82), mix(vec3(.42, .05, .11), vec3(.85, .62, .25), smoothstep(.12, .06, abs(dia - .5))), smoothstep(e, -e, in2)); }
  float shine = smoothstep(.10, .0, abs(k.x * .8 + k.y * .35 - fract(uAge * .23) * 5. + 1.6)); face = mix(face * (.80 + .20 * abs(co)), vec3(1.), shine * .30);
  c = mix(c, face, smoothstep(e, -e, d)); c = mix(c, vec3(.35, .20, .08), smoothstep(e * 2.2, 0., abs(d)) * .35);
  g = confetti(fall * vec2(1., 1.) + 1.7, .42, 3., .30); c = mix(c, g.rgb * 1.05, g.a * smoothstep(.62, .80, r));
  return c * (1. + .10 * uPulse);
}`;

// the mirror ball. MIRROR is also used by the glints, so a star flashes exactly where a tile flashes
const MIRROR = `
uniform float uSpin;
const float TILE = 3.14159265 / 58.;
vec3 lamp(float x) { return x < .30 ? vec3(1., .10, .42) : x < .55 ? vec3(.06, .92, .80) : x < .78 ? vec3(1., .66, .16) : vec3(1., .97, .92); }
vec3 party(vec3 r) {       // the night a tile looks into: a dark town, five big washes of colour that wander, and a hundred small lamps
  vec3 c = mix(vec3(.012, .012, .035), vec3(.045, .030, .12), smoothstep(-.7, .8, r.y)) + vec3(.40, .16, .20) * exp(-abs(r.y + .10) * 6.); float t = uTime * .35;
  c += vec3(1., .10, .42) * 2.3 * pow(sat(dot(r, normalize(vec3(sin(t) * .7 - .55, .45, .55)))), 9.);
  c += vec3(.05, .85, .80) * 2.2 * pow(sat(dot(r, normalize(vec3(cos(t * .8) * .5 + .75, .15, .50)))), 9.);
  c += vec3(1., .62, .15) * 2.4 * pow(sat(dot(r, normalize(vec3(.15 + .4 * sin(t * .6), -.65, .65)))), 10.);
  c += vec3(.75, .85, 1.) * 2.8 * pow(sat(dot(r, normalize(vec3(-.35, .85, .15)))), 14.);
  c += vec3(.45, .12, 1.) * 1.8 * pow(sat(dot(r, normalize(vec3(.3, .55, -.8)))), 6.);
  vec4 k = cells(r, 3.14159265 / 15.); vec3 h = rnd3(k.xy + 40.); float s = smoothstep(.36, .12, length(k.zw - (h.yz - .5) * .3)) * step(.36, h.x); return c * (.85 + .3 * uPulse) + lamp(h.y) * s * (3. + 34. * h.z * h.z * h.z) * (1. + uPulse * .7);
}
vec3 tile(vec2 id) {       // where the mirror with this row and column looks right now
  float lat = (id.x + .5) * TILE, count = max(3., floor(TAU * cos(lat) / TILE)), lon = ((id.y + .5) / count - .5) * TAU - uSpin; vec3 j = rnd3(id + 900.) - .5;
  return normalize(vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)) + j * .085);
}
`;
const DISCO = MIRROR + `
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  vec3 d = n; d.xz = rot(-uSpin) * d.xz; vec4 c = cells(d, TILE); vec3 m = tile(c.xy); float w = uPixel / TILE / max(facing, .18), e = max(abs(c.z), abs(c.w));
  vec3 r = reflect(ray, normalize(mix(m, n, .30))), h = rnd3(c.xy + 77.); vec3 col = party(r) * (h.y < .10 ? .22 : .55 + .75 * h.x) + .010;
  col *= .75 + .5 * smoothstep(-.5, .5, c.w * .7 - c.z * .4);                                                   // every tile catches a bit more at its upper corner
  float gap = smoothstep(.445 - w * .5, .50, e) * mix(1., .55, smoothstep(.12, .6, w)); col = mix(col, vec3(.006, .005, .010), gap); col += vec3(.10, .11, .15) * smoothstep(.06, .0, abs(e - .41)) * (1. - smoothstep(.05, .22, w));
  col *= mix(.55, 1., smoothstep(0., .45, facing)); col = 1. - exp(-col * 1.25); return pow(col, vec3(.4545));
}`;

const HEART = `
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  vec2 p = flatten(q, .35); float big = .92 + .13 * uPulse, d = heart(p / big + vec2(0., .56)) * big, w = fwidth(d);
  vec3 c = mix(vec3(.20, .0, .085), vec3(.045, .0, .06), sat(length(p)));
  for (int i = 0; i < 4; i++) { float k = (float(i) + fract(uTime * .55)) * .20; float l = abs(d - k); c += vec3(1., .10, .36) * (smoothstep(.016 + w, .010 - w, l) * .55 + exp(-l * 22.) * .22) * smoothstep(.80, .1, k); }
  float in2 = smoothstep(w, -w, d); c = mix(c, mix(vec3(.80, .02, .20), vec3(1., .20, .42), sat(.6 + p.y * .9 - p.x * .3)), in2 * (.55 + .4 * uPulse));
  c += vec3(1., .16, .40) * exp(-abs(d) * 9.) * (.55 + .5 * uPulse); float tube = abs(d + .055);
  c += vec3(1., .22, .45) * exp(-tube * 26.) * .8; c = mix(c, vec3(1., .90, .93), smoothstep(.024 + w, .012, tube));
  c = mix(c, vec3(1.), .55 * smoothstep(.03, -.01, abs(length((p - vec2(-.20, .20)) * vec2(1., 1.1)) - .17) - .012) * smoothstep(.02, .10, -(p.x + .22) + (p.y - .20)));
  return c;
}`;

const TEXT = `
uniform sampler2D uWords; uniform float uLong; uniform vec3 uColor;     // uLong: how many radians the words are long
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  float lon = atan(q.x, q.z), lat = asin(clamp(q.y, -1., 1.)); const float TALL = .50; float run = lon + uTime * .62;
  float stripe = smoothstep(-.10, .10, sin((lon * 1.0 + lat * .9 - uTime * .25) * 9.)); vec3 c = mix(uColor * .62, uColor, stripe) * (.72 + .4 * smoothstep(1.2, 0., abs(lat)));
  float bandEdge = smoothstep(.02, .0, abs(abs(lat) - TALL - .07) - .010); c = mix(c, vec3(1., .82, .38), bandEdge);
  vec2 b = vec2(run * 11., (abs(lat) - TALL - .175) * 11.); float bulb = length(vec2(fract(b.x) - .5, b.y)), on = step(.5, fract((floor(b.x) + floor(uTime * 7.)) / 3. + .1)); vec3 lampc = mix(vec3(.55, .28, .08), vec3(1., .93, .70), on);
  c = mix(c, lampc, smoothstep(.34, .28, bulb)); c += vec3(1., .72, .35) * exp(-bulb * 3.2) * .55 * on;
  vec2 uv = vec2(run / uLong, lat / TALL * .5 + .5), gx = dFdx(uv), gy = dFdy(uv); vec4 s = textureGrad(uWords, uv, gx, gy) * step(abs(lat), TALL); vec4 dark = textureLod(uWords, uv + vec2(-.03 / uLong, .035), 2.5) * step(abs(lat + .03), TALL);
  c *= 1. - .55 * dark.a; c = c * (1. - s.a) + s.rgb; return c * (1. + .12 * uPulse);
}`;

// the host. The whole ball is his head. The skin, the beard and the cap are a drawing; glasses and mouth live
const HOST = `
uniform sampler2D uHead, uLens; uniform vec4 uMove; uniform vec2 uShake;     // uMove: mouth, glasses up, glasses turn, light on the lenses
const vec3 INK = vec3(.112, .047, .062);
float egg(vec2 e, vec2 ab, float n) { vec2 v = abs(e) / ab; float k = pow(pow(v.x, n) + pow(v.y, n) + 1e-6, 1. / n); vec2 g = pow(k, 1. - n) * pow(v + 1e-4, vec2(n - 1.)) / ab; return (k - 1.) / max(length(g), .5); }
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  vec2 p = flatten(q, .35) - uShake; float o = uMove.x, pix = fwidth(p.x) + fwidth(p.y) * .5 + .0008; 
  vec3 c = texture(uHead, (p + vec2(0., o * .17 * smoothstep(-.10, -.50, p.y))) * .5 + .5).rgb;
  // the mouth: closed it is a smile, open it is a cave with teeth, a tongue and a small bell at the back
  float w = mix(.235, .405, sat(o * 1.2)), top = mix(-.262, -.145, sqrt(o)), bot = mix(-.278, -.715, o), mid = mix(bot, top, .60); vec2 m = p; m.y -= .085 * (1. - o) * (1. - o) * m.x * m.x / (w * w);
  vec2 e = vec2(m.x, m.y - mid); float d = egg(e, vec2(w, e.y > 0. ? top - mid : mid - bot), e.y > 0. ? mix(2., 3.2, o) : 2.3);
  c = mix(c, vec3(.78, .39, .31), smoothstep(pix, -pix, d - mix(.012, .044, o)) * smoothstep(top - .02, mid - .1, m.y)); c = mix(c, INK, smoothstep(pix, -pix, abs(d - mix(.010, .044, o) * smoothstep(top, mid - .12, m.y)) - .011));
  vec3 cave = mix(vec3(.42, .05, .10), vec3(.11, .015, .035), smoothstep(.30, .02, length(e * vec2(.8, 1.) - vec2(0., .06)))); float wag = sin(uTime * 34.) * .012 * o;
  vec2 u = p - vec2(wag * 1.6, top - .150 * o - .02); float bell = min(length(u * vec2(1., .62)) - .026, box(u - vec2(0., .055), vec2(.012, .05), .01)); cave = mix(cave, INK, smoothstep(pix, -pix, bell - .010)); cave = mix(cave, vec3(.95, .36, .42), smoothstep(pix, -pix, bell));
  vec2 g = p - vec2(wag, bot + .115 * o); float tongue = egg(g, vec2(.235 * sat(o * 1.4) + .02, .165 * o + .004), 2.2); cave = mix(cave, INK, smoothstep(pix, -pix, tongue - .012)); vec3 pink = mix(vec3(.93, .29, .36), vec3(1., .52, .52), smoothstep(.02, .10, g.y - abs(g.x) * .25)); pink = mix(pink, vec3(.74, .15, .24), smoothstep(.010 + pix, .006, abs(g.x + g.y * .06)) * smoothstep(.10, .02, g.y)); cave = mix(cave, pink, smoothstep(pix, -pix, tongue)); cave += .55 * smoothstep(.022, .010, length((g - vec2(-.10, .075 * o)) * vec2(.7, 1.6))) * o;
  float bite = top - .105 * sqrt(o) + .055 * m.x * m.x / (w * w); vec3 tooth = mix(vec3(1., .99, .95), vec3(.83, .82, .84), smoothstep(.035, .0, m.y - bite)); float gap = abs(fract(m.x / .088) - .5) * .088; tooth *= 1. - .22 * smoothstep(.006 + pix, .002, .044 - gap); cave = mix(cave, INK, smoothstep(-pix, pix, m.y - bite + .013)); cave = mix(cave, tooth, smoothstep(-pix, pix, m.y - bite) * step(.02, o));
  c = mix(c, cave, smoothstep(pix, -pix, d)); c = mix(c, INK, smoothstep(pix, -pix, abs(d) - mix(.010, .015, o)));
  // the glasses
  vec2 s = rot(uMove.z) * (p - vec2(0., .200 + uMove.y)), l = vec2(abs(s.x) - .292, s.y); float ring = length(l), arm = box(vec2(abs(s.x) - .68, s.y - .055), vec2(.175, .026), .02), nose = box(vec2(s.x, s.y - .060 + s.x * s.x * 2.2), vec2(.085, .026), .02), frame = min(min(ring - .252, arm), nose);
  c = mix(c, c * vec3(.62, .42, .38), smoothstep(.02, -.02, min(length(l + vec2(0., .035)) - .262, nose)) * .75);
  c = mix(c, INK, smoothstep(pix, -pix, frame - .017)); vec3 white = mix(vec3(1., .985, .955), vec3(.80, .76, .78), smoothstep(.02, .16, dot(l, vec2(sign(s.x) * .4, -.8)) - .06) * step(ring, .26)); c = mix(c, white, smoothstep(pix, -pix, frame)); c = mix(c, vec3(1.), smoothstep(.007 + pix, .003, abs(ring - .232)) * smoothstep(.10, .20, l.y - s.x * .4));
  vec2 z = l / .196; z *= .84 + .30 * dot(z, z); vec3 sun = texture(uLens, vec2(s.x * .60 + uMove.w * .10 + uTime * .010, .50 + z.y * .46)).rgb; sun = mix(sun, sun * vec3(.62, .30, .40), smoothstep(.55, 1.1, length(z + vec2(-.12, .16)))); float slide = l.x + l.y * .75 - mix(-.22, .30, fract(uMove.w));
  sun = mix(sun, vec3(1., .97, .88), (smoothstep(pix, -pix, abs(slide) - .030) + smoothstep(pix, -pix, abs(slide - .062) - .010)) * .62); sun += .5 * smoothstep(.014, .0, abs(length(l) - .160)) * smoothstep(.06, .14, l.y - l.x * .8);
  c = mix(c, INK, smoothstep(pix, -pix, ring - .204)); c = mix(c, sun, smoothstep(pix, -pix, ring - .190));
  float under = dot(q, vec3(.10, .92, .34)) + .235; c *= 1. - .42 * smoothstep(.30, .06, abs(under + .11)) * step(p.y, .0);            // the word throws a shadow on him
  return c * (1. + .05 * uPulse);
}`;

// the hostess: a drawing with living eyes and lips, over turning Christmas candy
const HOSTESS = `
uniform sampler2D uArt, uParts; uniform vec4 uFace, uLean;       // uFace: wink, lips, blink, seconds since the kiss. uLean: turn, size, side, height
vec4 part(vec2 p, vec2 at, float size, float flip, float col, float row) { vec2 k = vec2(flip, 1.) / (size * vec2(.44, .34)), u = (p - at) * k + .5, dx = dFdx(p) * k / vec2(4., 2.), dy = dFdy(p) * k / vec2(4., 2.); vec4 s = textureGrad(uParts, (vec2(floor(col + .5), 1. - row) + clamp(u, 0., 1.)) / vec2(4., 2.), dx, dy); return s * step(max(abs(u.x - .5), abs(u.y - .5)), .499); }
vec3 over(vec3 c, vec4 s) { return c * (1. - s.a) + s.rgb; }
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  vec2 p = flatten(q, .35), b = p - vec2(0., .10); float r = length(b), a = atan(b.y, b.x), s = sin(a * 7. + r * 4.6 - uTime * .55), pix = fwidth(p.x) + .001, w = fwidth(a * 7.) + .03;
  vec3 c = mix(vec3(1., .20, .55), vec3(1., .47, .73), smoothstep(-w, w, s)); c = mix(c, vec3(1., .93, .96), smoothstep(.13 + w, .13 - w, abs(s - .15))); c = mix(c, vec3(.80, .06, .40), smoothstep(.45, 1.1, r) * .55); c += vec3(1., .75, .85) * exp(-r * r * 5.) * .35;
  vec2 f = p * 4.4 + vec2(sin(uTime * .8 + p.y * 3.) * .2, -uTime * .75), id = floor(f); vec3 h = rnd3(id + 3.); vec2 z = rot((h.x - .5) * .9) * (f - id - .5 - (h.xy - .5) * .4) / (.24 + .22 * h.y); float hd = heart(z + vec2(0., .55)) * .2; c = mix(c, vec3(1., .96, .97), smoothstep(pix * 3., -pix * 3., hd) * step(h.z, .42) * .92);
  // she leans, her hair and her coat stay soft
  vec2 m = (p - vec2(uLean.z, uLean.w)) / uLean.y; m = rot(uLean.x * smoothstep(-.80, -.20, m.y)) * (m + vec2(0., .55)) - vec2(0., .55); vec2 hair = m; hair.x += sin(m.y * 5.5 + uTime * 1.7) * .013 * smoothstep(.30, .62, abs(m.x)) * smoothstep(.45, -.5, m.y); hair.y += sin(m.x * 6. + uTime * 1.3) * .006 * smoothstep(-.35, -.7, m.y);
  vec4 art = texture(uArt, hair * .5 + .5); float shade = texture(uArt, (hair + vec2(-.030, .045)) * .5 + .5, 3.).a; c = mix(c, c * vec3(.62, .22, .42), shade * .55 * (1. - art.a)); c = over(c, art);
  c = over(c, part(m, vec2(.166, .096), .92, 1., uFace.z, 0.)); c = over(c, part(m, vec2(-.166, .096), .92, -1., max(uFace.x, uFace.z), 0.)); c = over(c, part(m, vec2(0., -.254 + .006 * uFace.y), .82 + .05 * uFace.y, 1., uFace.y, 1.));
  float t = uFace.w; if (t > 0. && t < .7) { vec2 k = m - vec2(0., -.25); float d = length(k), x = t / .7, ring = smoothstep(.030 * (1. - x), .0, abs(d - .12 - .50 * x)) * (1. - x); c = mix(c, vec3(1., .95, .97), ring * step(.25, fract(atan(k.y, k.x) / TAU * 14.))); }
  return c * (1. + .05 * uPulse);
}`;

// one name, huge, once per beat
const NAME = `
uniform sampler2D uWords; uniform vec3 uColor; uniform vec4 uSize, uPop;   // uSize: half width, half height, used part of the drawing. uPop: size, turn, number, last
vec3 picture(vec3 q, vec3 n, vec3 ray, float facing) {
  vec2 p = flatten(q, .45); float r = length(p), a = atan(p.y, p.x), last = uPop.w; vec3 deep = uColor * uColor * .72, lit = mix(uColor, vec3(1.), .20);
  float rays = smoothstep(-.06, .06, sin(a * 9. + uPop.z * 1.7 + uTime * .5)); vec3 c = mix(uColor * .80, lit, rays); c = mix(c, vec3(1., .96, .88), exp(-r * r * 6.) * .42);
  vec2 g = rot(.6) * p * 15., k = fract(g) - .5; c = mix(c, deep, smoothstep(.08, -.08, length(k) - .62 * smoothstep(.45, 1.15, r)));                                    // comic dots toward the edge
  if (last > .5) { c = mix(c, vec3(1., .80, .28), rays * .75 * smoothstep(1.1, .2, r)); vec2 f = vec2(atan(q.x, q.z), asin(clamp(q.y, -1., 1.))) * 6.; f.y += uTime * 2.2 + rnd(vec2(floor(f.x), 2.)) * 9.; vec3 h = rnd3(floor(f)); vec2 e = rot(uTime * 3. + h.x * TAU) * (fract(f) - .5 - (h.xy - .5) * .4); c = mix(c, mix(vec3(1., .85, .35), vec3(1.), h.y), smoothstep(.02, -.02, box(e, vec2(.13 * abs(cos(uTime * 5. + h.z * 9.)) + .01, .08), .01)) * step(h.z, .5)); }
  vec2 m = rot(uPop.y) * p / uPop.x, uv = m / uSize.xy, soft = (m + vec2(-.030, .045)) / uSize.xy; vec2 gx = dFdx(uv) * .5 * uSize.zw, gy = dFdy(uv) * .5 * uSize.zw;
  float shade = textureLod(uWords, vec2(soft.x * .5 * uSize.z + uSize.z * .5, 1. - uSize.w * (.5 - soft.y * .5)), 2.5).a * step(max(abs(soft.x), abs(soft.y)), 1.); c = mix(c, deep * .4, shade * .6);
  vec4 s = textureGrad(uWords, vec2((uv.x * .5 + .5) * uSize.z, 1. - uSize.w * (.5 - uv.y * .5)), gx, gy) * step(max(abs(uv.x), abs(uv.y)), 1.); c = c * (1. - s.a) + s.rgb; return c;
}`;

// ---------------------------------------------------------------- drawings, painted once
function paintNoise() { const r = dice(7), d = new Uint8Array(256 * 256 * 4); for (let i = 0; i < d.length; i++) d[i] = r() * 256; return d; }

function paintFlakes() {      // four crystals, white on black
  const [c, g] = sheet(512, 512), r = dice(21); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(128 + (i % 2) * 256, 128 + (i >> 1) * 256); const twigs = [[0.35, 26, 1], [0.55, 34, 1], [0.76, 20, 1]].map(([at, len]) => [at, len * (0.7 + r() * 0.7)]), core = 14 + r() * 20;
    for (let arm = 0; arm < 6; arm++) {
      g.rotate(Math.PI / 3); g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -108); g.stroke();
      for (const [at, len] of twigs) for (const s of [-1, 1]) { g.lineWidth = 5; g.beginPath(); g.moveTo(0, -108 * at); g.lineTo(s * len * 0.86, -108 * at - len * 0.6); g.stroke(); }
      g.lineWidth = 4; g.beginPath(); g.moveTo(0, -core); g.lineTo(core * 0.866, -core / 2); g.stroke(); if (i % 2) { g.beginPath(); g.arc(0, -112, 7, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
    }
    g.restore();
  }
  return c;
}

function paintIris(fine) {      // the iris of a cat, unrolled: from the pupil at the top to the dark rim at the bottom, and once round from left to right
  const W = 2048, H = 512, [c, g] = sheet(W, H), r = dice(5), sky = g.createLinearGradient(0, 0, 0, H);
  for (const [at, col] of [[0, '#3a2205'], [0.03, '#9a600e'], [0.085, '#f2a922'], [0.17, '#ffd84a'], [0.30, '#e6e24e'], [0.46, '#a4d63f'], [0.62, '#52b44a'], [0.78, '#1c8a50'], [0.91, '#0a5139'], [1, '#021a14']]) sky.addColorStop(at, col);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const fibre = (x, y0, y1, bend, w, col, a) => { g.fillStyle = col; g.globalAlpha = a; const h = y1 - y0, e = bend * 0.4; for (const o of x < 60 ? [0, W] : x > W - 60 ? [0, -W] : [0]) { const X = x + o; g.beginPath(); g.moveTo(X, y0); g.bezierCurveTo(X + bend + w, y0 + h * 0.35, X - bend + w, y0 + h * 0.65, X + e, y1); g.bezierCurveTo(X - bend - w, y0 + h * 0.65, X + bend - w, y0 + h * 0.35, X, y0); g.fill(); } }, n = fine ? 1 : 0.6;
  for (let i = 0; i < 520 * n; i++) { const y = r() * 0.45 * H; fibre(r() * W, y - 20, y + (0.25 + r() * 0.5) * H, (r() - 0.5) * 24, 4 + r() * 9, r() < 0.55 ? '#0b3a22' : '#5c4406', 0.10 + r() * 0.16); }       // soft dark valleys
  for (let i = 0; i < 1900 * n; i++) { const y = (r() * 0.42 - 0.04) * H, l = r(); fibre(r() * W, y, y + (0.22 + r() * 0.62) * H, (r() - 0.5) * 20, 0.8 + r() * 2.2, l < 0.35 ? '#fff6b0' : l < 0.7 ? '#f0f78e' : '#bdf585', 0.14 + r() * 0.36); }  // bright fibres
  for (let i = 0; i < 1500 * n; i++) { const y = r() * 0.78 * H; fibre(r() * W, y, y + (0.10 + r() * 0.36) * H, (r() - 0.5) * 14, 0.6 + r() * 1.8, r() < 0.65 ? '#082a1a' : '#3f3205', 0.20 + r() * 0.40); }              // dark fibres
  for (let i = 0; i < 120; i++) { const y = (0.22 + r() * 0.42) * H; fibre(r() * W, y, y + 70 + r() * 90, (r() - 0.5) * 8, 1.6 + r() * 2.4, '#052417', 0.25 + r() * 0.3); }                                              // deep holes
  for (let i = 0; i < 240; i++) { const y = (0.05 + r() * r() * 0.55) * H; fibre(r() * W, y, y + 26 + r() * 46, (r() - 0.5) * 5, 0.5 + r() * 0.9, r() < 0.6 ? '#ffc93c' : '#fff6bd', 0.35 + r() * 0.45); }         // glints of gold
  g.globalAlpha = 1; return c;
}

function paintWords(text) {       // one long strip of letters for the ball, premultiplied, once round
  const H = 256, [c, g] = sheet(8, 8), font = '400 262px "League Gothic", Impact, sans-serif'; g.font = font; const words = `${text}   \u2605   `, wide = g.measureText(words).width, k = Math.min(1, 4096 / wide); c.width = Math.ceil(wide * k); c.height = H; g.scale(k, 1);
  g.font = font; g.textBaseline = 'alphabetic'; const y = 232; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#4a0612'; g.strokeText(words, 0, y); const f = g.createLinearGradient(0, 20, 0, y); f.addColorStop(0, '#ffffff'); f.addColorStop(0.55, '#fff6df'); f.addColorStop(1, '#ffcf6a'); g.fillStyle = f; g.fillText(words, 0, y);
  return [c, (wide / H) * 1.0];
}

// ---------------------------------------------------------------- the two portraits. 100 units are the radius of the ball, y goes up
const INK = '#1d0c10';
const easel = (size) => { const [c, g] = sheet(size, size), k = size / 200; g.setTransform(k, 0, 0, -k, size / 2, size / 2); g.lineJoin = g.lineCap = 'round'; return [c, g]; };
const shape = (g, d, fill, line = 0, ink = INK) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = ink; g.lineWidth = line; g.stroke(p); } return p; };
const oval = (g, x, y, a, b, fill, line = 0, ink = INK, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = ink; g.lineWidth = line; g.stroke(); } };
const both = (g, draw) => { draw(1); g.save(); g.scale(-1, 1); draw(-1); g.restore(); };
const hair = (g, x, y, a, len, w, bend, fill) => { const c = Math.cos(a), s = Math.sin(a), X = (u, v) => x + c * u - s * v, Y = (u, v) => y + s * u + c * v; g.fillStyle = fill; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(X(len * 0.5, w + bend), Y(len * 0.5, w + bend), X(len, bend * 0.4), Y(len, bend * 0.4)); g.quadraticCurveTo(X(len * 0.5, bend - w), Y(len * 0.5, bend - w), x, y); g.fill(); };

function paintHost(size) {
  const [c, g] = easel(size), r = dice(11);
  g.fillStyle = '#eca97a'; g.fillRect(-110, -110, 220, 220);
  shape(g, 'M58 60C74 30 70 0 54 -30L110 -60L110 60Z', '#d58d60');
  g.save(); g.clip(new Path2D('M50 60C66 30 62 0 46 -30L110 -60L110 60Z')); g.fillStyle = '#d58d60'; for (let y = -40; y < 60; y += 4.4) for (let x = 40 + ((y / 4.4) % 2) * 2.2; x < 70; x += 4.4) { const k = clamp((x - 44) / 22); g.beginPath(); g.arc(x, y, 0.5 + 2.1 * k, 0, TAU); g.fill(); } g.restore();
  shape(g, 'M-100 60L100 60L100 34C60 24 -60 24 -100 34Z', '#c4794e');                                        // the brim throws a shadow
  both(g, () => { oval(g, 45, 2, 15, 10, 'rgba(240,96,66,.42)'); shape(g, 'M38 5L41 -2M45 6L48 -1M52 5L55 -2', null, 1.7, 'rgba(176,60,40,.75)'); });
  // beard: tufts all along the edge, one dark line around everything
  const rim = [[-68, 44], [-66, 26], [-65, 10], [-61, -5], [-51, -13], [-40, -11], [-29, -4], [-15, 1], [0, -5], [15, 1], [29, -4], [40, -11], [51, -13], [61, -5], [65, 10], [66, 26], [68, 44]], body = new Path2D(`M-81 44L${rim.map((p) => p.join(' ')).join('L')}L81 44C84 14 104 -16 116 -40L116 -116L-116 -116L-116 -40C-104 -16 -84 14 -81 44Z`), tufts = [];
  for (let i = 0; i < rim.length - 1; i++) { const [x0, y0] = rim[i], [x1, y1] = rim[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4.6)); for (let k = 0; k < n; k++) { const t = (k + 0.3 + r() * 0.4) / n, x = mix(x0, x1, t), y = mix(y0, y1, t), side = Math.abs(x) > 58; const a = side ? (x < 0 ? 0.75 : Math.PI - 0.75) : Math.PI / 2 - Math.sign(x) * 0.75 + (r() - 0.5) * 0.5; tufts.push([x - Math.cos(a) * 8, y - Math.sin(a) * 8, a, 12.5 + r() * 5, 2.9 + r() * 1.2, (x < 0 ? 1 : -1) * 1.6]); } }
  g.strokeStyle = INK; g.lineWidth = 5; g.stroke(body); for (const [x, y, a, l, w, k] of tufts) hair(g, x, y, a, l + 3.6, w + 2.1, k, INK);
  g.fillStyle = '#7b4627'; g.fill(body); for (const t of tufts) hair(g, ...t, '#7b4627');
  g.save(); g.clip(body); const deep = g.createRadialGradient(0, -34, 14, 0, -44, 104); deep.addColorStop(0, 'rgba(52,24,12,.80)'); deep.addColorStop(0.42, 'rgba(60,29,14,.35)'); deep.addColorStop(0.75, 'rgba(60,29,14,.10)'); deep.addColorStop(1, 'rgba(40,17,8,.70)'); g.fillStyle = deep; g.fillRect(-116, -116, 232, 164);
  for (let y = 40; y > -112; y -= 6.4) for (let x = -112; x < 112; x += 7.6) { const X = x + (r() - 0.5) * 7, Y = y + (r() - 0.5) * 6, a = Math.atan2(-1, X * 0.013) + (r() - 0.5) * 0.22, l = 9 + r() * 10; if (Math.abs(X) < 36 && Y < -14 && Y > -66) continue; hair(g, X, Y, a, l, 0.36 + r() * 0.42, (X < 0 ? 1 : -1) * (0.8 + r() * 1.6), r() < 0.55 ? (r() < 0.4 ? '#c07f48' : '#9d6235') : '#3f1e0e'); }
  g.restore();
  both(g, (s) => { shape(g, 'M77 26C76 36 92 37 96 25C99 12 95 -5 88 -9C81 -12 78 -4 79 4C79 12 78 18 77 26Z', s > 0 ? '#d58d60' : '#f0b083', 3); shape(g, 'M82 24C87 28 92 23 90 13C89 6 86 3 85 -2M84 17C87 16 88 11 85.5 8', null, 1.7, '#9c5636'); });
  both(g, () => { for (let i = 0; i < 7; i++) hair(g, 3 + i * 4.6, -1.5 - Math.abs(i - 2) * 0.9, -0.95 + i * 0.10, 10 + r() * 3, 1.5, 1, i % 2 ? '#9a6238' : '#4a2511'); });                                  // the moustache is combed outward
  // nose
  shape(g, 'M-12 26C-13 14 -23 8 -21 -2C-19 -10 -9 -7 0 -10C9 -7 19 -10 21 -2C23 8 13 14 12 26Z', '#f3b688'); shape(g, 'M3 26C5 14 9 4 6 -8C12 -7 19 -9 21 -2C23 8 13 14 12 26Z', '#dd9566');
  shape(g, 'M-13 17C-15 10 -22 7 -21 -2C-19 -10 -9 -7 0 -10C9 -7 19 -10 21 -2C22 7 15 10 13 17', null, 2.8); shape(g, 'M-14 -3.5C-11 -1 -8 -2 -7 -5M14 -3.5C11 -1 8 -2 7 -5', null, 2.2); oval(g, -6, 5, 4.2, 5.4, 'rgba(255,240,220,.85)', 0, INK, 0.4);
  // cap: crown, seams, stitches, a gold pin, and the big brim
  shape(g, 'M-112 46C-60 58 60 58 112 46L112 112L-112 112Z', '#33363f', 3); g.save(); g.clip(new Path2D('M-112 46C-60 58 60 58 112 46L112 112L-112 112Z'));
  shape(g, 'M-112 40C-84 60 -62 92 -40 112L-6 112C-34 92 -52 70 -58 50Z', '#474b57'); shape(g, 'M50 50C60 70 56 92 44 112L112 112L112 40Z', '#23252c');
  shape(g, 'M-44 50C-40 72 -24 92 0 104C24 92 40 72 44 50', null, 2.6); g.setLineDash([3.4, 3]); shape(g, 'M-40.5 50C-36 71 -22 88 0 99.5C22 88 36 71 40.5 50', null, 1.3, '#7d8293'); shape(g, 'M-48 50C-44 75 -30 95 -6 110M48 50C44 75 30 95 6 110', null, 1.3, '#676c7c'); g.setLineDash([]); both(g, () => { oval(g, 62, 74, 2.6, 3.2, '#14151a', 1, '#676c7c'); }); g.restore();
  g.save(); g.translate(-27, 73); g.rotate(0.25); shape(g, 'M0 -7C-9 1 -8 8 -3.6 8C-1.4 8 0 6 0 5C0 6 1.4 8 3.6 8C8 8 9 1 0 -7Z', '#ffc53d', 2.4); shape(g, 'M-4.2 5.4C-5.6 4.4 -5.4 2.6 -4.6 1.2', null, 1.4, '#fff3c4'); g.restore();
  shape(g, 'M-78 44C-66 60 -34 66 0 66C34 66 66 60 78 44C85 34 82 27 73 30C44 41 -44 41 -73 30C-82 27 -85 34 -78 44Z', '#2a2c34', 5); shape(g, 'M-74 46C-62 58 -34 63.5 0 63.5C34 63.5 62 58 74 46C44 57 -44 57 -74 46Z', '#565b6a');
  shape(g, 'M-73 30C-44 41 44 41 73 30C60 27 40 32 0 33C-40 32 -60 27 -73 30Z', '#121317'); g.setLineDash([3.4, 3]); shape(g, 'M-75 38C-50 50 50 50 75 38M-71 42C-48 54 48 54 71 42', null, 1.1, '#7d8293'); g.setLineDash([]);
  shape(g, 'M-78 44C-66 60 -34 66 0 66C34 66 66 60 78 44C85 34 82 27 73 30C44 41 -44 41 -73 30C-82 27 -85 34 -78 44Z', null, 3.2);
  return c;
}

function paintLens() {        // what his glasses see: a sunset, palms and the town
  const [c, g] = sheet(1024, 256), r = dice(4), s = g.createLinearGradient(0, 0, 0, 256); for (const [a, k] of [[0, '#fff07a'], [0.25, '#ffc02e'], [0.52, '#ff7a1c'], [0.74, '#f2333a'], [1, '#8e0f3e']]) s.addColorStop(a, k); g.fillStyle = s; g.fillRect(0, 0, 1024, 256);
  for (const [col, base, tall] of [['rgba(214,44,48,.75)', 176, 70], ['#6d0f27', 196, 100]]) { let x = 0; g.fillStyle = col; while (x < 1024) { const w = 18 + r() * 34, h = 20 + r() * tall, k = r(); g.fillRect(x, base - h, w, 256); if (k < 0.2) { g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + w / 2, base - h - 26); g.lineTo(x + w, base - h); g.fill(); } else if (k < 0.32) { g.fillRect(x + w / 2 - 2, base - h - 34, 4, 40); g.beginPath(); g.ellipse(x + w / 2, base - h - 30, 9, 5, 0, 0, TAU); g.fill(); } if (col[0] === '#') { g.fillStyle = '#ffd35a'; for (let i = 0; i < 9; i++) if (r() < 0.6) g.fillRect(x + 4 + r() * (w - 9), base - h + 6 + r() * h * 0.8, 3, 4); g.fillStyle = col; } x += w + r() * 6; } }
  g.fillStyle = '#6d0f27'; for (const x of [150, 640]) { g.beginPath(); g.arc(x, 150, 34, 0, TAU); g.lineWidth = 5; g.strokeStyle = '#6d0f27'; g.stroke(); for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(x, 150); g.lineTo(x + 34 * Math.cos(i * TAU / 8), 150 + 34 * Math.sin(i * TAU / 8)); g.lineWidth = 2; g.stroke(); } }
  for (const [x, h] of [[330, 120], [368, 92], [850, 126], [905, 96]]) { g.strokeStyle = g.fillStyle = '#3d0718'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 230); g.quadraticCurveTo(x + 8, 230 - h * 0.6, x + 2, 230 - h); g.stroke(); for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.02 + i * 0.16); g.lineWidth = 6; g.beginPath(); g.moveTo(x + 2, 230 - h); g.quadraticCurveTo(x + 2 + Math.cos(a) * 26, 230 - h + Math.sin(a) * 26 - 6, x + 2 + Math.cos(a) * 40, 230 - h + Math.sin(a) * 18 + 16); g.stroke(); } }
  return c;
}

// one long lock of hair. side: -1 left, 1 right. u: 0 next to the face, 1 far outside. end: how low it reaches
const PART = 6, curl = (side, u, k, end = -92) => { const X = 36.5 + 24 * u, top = 55 + 25 * u, round = 0.80 + 0.24 * u, pts = [], N = 44; for (let i = 0; i <= N; i++) { const t = i / N; if (t < 0.32) { const a = (t / 0.32) * Math.PI / 2, x = Math.pow(Math.sin(a), 0.86 + 0.16 * u); pts.push([mix(PART, side * X, x), 20 + (top - 20) * Math.pow(Math.max(0, Math.cos(a)), round)]); } else { const v = (t - 0.32) / 0.68, y = 20 + (end - 20) * v, w = (20 - y) / 112; pts.push([side * (X + (4 + 10 * u) * w + (1.5 + 9 * w) * Math.sin(w * 9.4 + 0.2 + u * 1.1 + k) * Math.min(1, w * 5)), y]); } } return pts; };
const ribbon = (pts, w, off = 0, a = 0, b = 1) => { const L = [], R = [], n = pts.length - 1; for (let i = Math.floor(a * n); i <= Math.ceil(b * n); i++) { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, t = clamp((i / n - a) / (b - a)), h = w * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.10 + 0.90 * Math.pow(t, 0.85))), 0.75); L.push([pts[i][0] + nx * (h + off), pts[i][1] + ny * (h + off)]); R.push([pts[i][0] - nx * (h - off), pts[i][1] - ny * (h - off)]); } const s = new Path2D(); [...L, ...R.reverse()].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

function paintHostess(size, fine = 1) {
  const [c, g] = easel(size), r = dice(8), LINE = '#5c3011', blonde = (dark = 0) => { const f = g.createLinearGradient(0, 76, 0, -80), m = (a, b) => (dark ? b : a); for (const [a, k] of [[0, m('#8f592a', '#643919')], [0.15, m('#b37231', '#7d491d')], [0.36, m('#e3a243', '#b0702d')], [0.62, m('#fbcf68', '#d6963d')], [1, m('#ffeaa6', '#edb857')]]) f.addColorStop(a, k); return f; };
  const strand = (pts, w, s) => { const rib = ribbon(pts, w); g.strokeStyle = LINE; g.lineWidth = 1.5; g.stroke(rib); g.fillStyle = blonde(); g.fill(rib); g.save(); g.clip(rib); g.fillStyle = blonde(1); g.fill(ribbon(pts, w * 0.55, -s * w * 0.75)); for (let i = 0; i < 7; i++) { g.fillStyle = i % 3 ? 'rgba(255,244,196,.80)' : 'rgba(122,68,22,.60)'; g.fill(ribbon(pts, 0.35 + r() * 0.6, (r() - 0.40) * w * s * 1.5, r() * 0.35, 0.55 + r() * 0.44)); } g.restore(); };
  // the hair behind
  const back = new Path2D('M4 80C-34 84 -60 58 -63 22C-65 -2 -78 -20 -80 -44C-82 -64 -70 -78 -54 -84L56 -84C76 -76 88 -62 85 -42C82 -20 66 -2 63 22C60 60 38 84 4 80Z'); g.fillStyle = blonde(1); g.strokeStyle = INK; g.lineWidth = 5.6; g.stroke(back); g.fill(back);
  const right = Array.from({ length: 7 }, (_, i) => [curl(1, 1 - i / 6.3, i % 2 ? 0.45 : 0, -84), 7 + r() * 2]), left = Array.from({ length: 8 }, (_, i) => [curl(-1, 1 - i / 7.3, i % 2 ? 0.45 : 0, -64 - (i % 3) * 9 - i * 2), 7 + r() * 2]);
  for (const [p, w] of [...right, ...left]) { g.strokeStyle = INK; g.lineWidth = 5.6; g.stroke(ribbon(p, w)); }
  for (const [p, w] of right.slice(0, 5)) strand(p, w, 1);
  // neck
  shape(g, 'M-14 -30C-13 -48 -18 -56 -32 -60L0 -104L32 -60C18 -56 13 -48 14 -30Z', '#f2b68f', 2.6); shape(g, 'M-14 -34C-6 -46 8 -46 14 -34L14 -44C10 -59 -8 -61 -14 -48Z', '#d98d67');
  // the coat: a rainbow of fur that lies around the neck
  const bands = [['#ee2a96', '#ff74c0', '#b0116a'], ['#ff7d1c', '#ffaa58', '#cf5406'], ['#ffd01f', '#ffe978', '#dd9d00'], ['#a0da30', '#cff172', '#639f14'], ['#3bbcec', '#90e2ff', '#1885b4'], ['#ee2a96', '#ff74c0', '#b0116a']], tops = (x) => { const a = Math.abs(x); return a < 34 ? mix(-54, -34, clamp((a - 10) / 24)) : -34 - Math.pow((a - 34) / 66, 1.4) * 32; }, open = (y) => 11 * clamp((y + 84) / 34);
  const coat = new Path2D(); coat.moveTo(0, -84); for (let x = -11; x >= -114; x -= 3) coat.lineTo(x, tops(x)); coat.lineTo(-114, -114); coat.lineTo(114, -114); for (let x = 114; x >= 11; x -= 3) coat.lineTo(x, tops(x)); coat.closePath(); const out2 = (x, y) => Math.atan2((y + 30) * 1.2 - 6, x), hairs = [], edge = [], bandOf = (d) => bands[clamp(Math.floor((d - 12) / 11.5), 0, 9) % 5];
  for (let i = 0; i < 4200 * fine; i++) { const x = (r() * 2 - 1) * 112, y = -112 + r() * 82, a = Math.abs(x); if (y > tops(x) || a < open(y) + 1) continue; hairs.push([Math.hypot(x, (y + 34) * 1.1), x, y]); } hairs.sort((a, b) => b[0] - a[0]);
  for (let x = -112; x <= 112; x += 1.9) if (Math.abs(x) > 11) edge.push([x, tops(x) - 2.5, Math.atan2(1, x * 0.016) + (r() - 0.5) * 0.8, 7 + r() * 3.4, 1.3 + r() * 0.7, (r() - 0.5) * 3, r()]);
  g.strokeStyle = INK; g.lineWidth = 5; g.stroke(coat); for (const [x, y, a, l, w, k] of edge) hair(g, x, y, a, l + 1.3, w + 1.2, k, INK); g.save(); g.clip(coat); for (let i = 9; i >= 0; i--) { g.fillStyle = bands[i % 5][2]; g.beginPath(); g.ellipse(0, -34, 12 + 11.5 * (i + 1), (12 + 11.5 * (i + 1)) / 1.1, 0, 0, TAU); g.fill(); } g.restore();
  const trim = () => { for (const [x, y, a, l, w, k, q] of edge) hair(g, x, y, a, l, w, k, bandOf(Math.hypot(x, (y + 34) * 1.1))[q < 0.5 ? 0 : q < 0.8 ? 1 : 2]); }; trim();
  for (const [d, x, y] of hairs) { const q = r(); hair(g, x, y, out2(x, y) + (r() - 0.5) * 0.6, 6 + r() * 5, 0.9 + r() * 0.8, (r() - 0.5) * 3, bandOf(d + (r() - 0.5) * 1.5)[q < 0.5 ? 0 : q < 0.8 ? 1 : 2]); }
  // the face
  const face = new Path2D('M0 58C-22 58 -37 45 -39 22C-40 4 -38 -8 -31 -20C-24 -32 -10 -43 0 -43C10 -43 24 -32 31 -20C38 -8 40 4 38 22C36 45 22 58 0 58Z'); g.strokeStyle = INK; g.lineWidth = 4.4; g.stroke(face); g.fillStyle = '#fdd3b0'; g.fill(face); g.save(); g.clip(face);
  shape(g, 'M44 40C31 20 39 -6 25 -23C17 -33 9 -39 -5 -44L46 -48Z', '#f1b38d'); both(g, () => { const b = g.createRadialGradient(24, -9, 1, 24, -9, 14); b.addColorStop(0, 'rgba(255,84,92,.62)'); b.addColorStop(1, 'rgba(255,84,92,0)'); g.fillStyle = b; g.fillRect(8, -26, 32, 34); }); oval(g, -23, -3, 4.4, 2.2, 'rgba(255,255,255,.6)', 0, INK, 0.5);
  for (const [p, w] of [left[7], right[6]]) { g.save(); g.translate(p[20][0] < 0 ? 3 : -3, -4.5); g.fillStyle = 'rgba(200,110,76,.55)'; g.fill(ribbon(p, w + 1.5)); g.restore(); }
  shape(g, 'M2.4 6C4.4 0 5 -5 4 -9L7.6 -9.6C9 -4 6 2 5 6.5Z', 'rgba(226,150,112,.75)'); shape(g, 'M-5.8 -9.4C-7 -12.8 -2.8 -13.4 0 -12.8C2.8 -13.4 7 -12.8 5.8 -9.4', null, 1.3, '#a5563a'); shape(g, 'M-3.6 -11C-2.8 -10.2 -1.9 -10.4 -1.5 -11.4M3.6 -11C2.8 -10.2 1.9 -10.4 1.5 -11.4', null, 1.3, '#8a3f2a'); oval(g, -0.8, -6.3, 1.4, 2.4, 'rgba(255,255,255,.95)'); oval(g, 0, -35.8, 6.4, 1.2, 'rgba(204,116,84,.5)'); g.restore();
  // ear rings: small red Christmas balls
  both(g, () => { shape(g, 'M33.5 -20L33.5 -26', null, 1.6, '#d9a441'); oval(g, 33.5, -32, 6, 6, '#e8202f', 2.4); oval(g, 31.4, -30, 1.8, 2.3, '#ffdcd8', 0, INK, 0.5); shape(g, 'M31.5 -25.4L35.5 -25.4L35.5 -27L31.5 -27Z', '#f2b63c', 1.4); });
  // the hair in front. On the right it falls behind the shoulder, on the left it lies on the fur
  const above = new Path2D(); above.moveTo(-120, 120); above.lineTo(120, 120); for (let x = 120; x >= -120; x -= 4) above.lineTo(x, tops(x) + 1); above.closePath(); g.save(); g.clip(above); for (const [p, w] of right.slice(3)) strand(p, w, 1); g.restore();
  for (const [x, y, a, l, w, k, q] of edge) if (x > 24 && x < 84) hair(g, x, y - 1, a, l * 0.9, w, k, bandOf(Math.hypot(x, (y + 34) * 1.1))[q < 0.5 ? 0 : q < 0.8 ? 1 : 2]);
  for (const [p, w] of left) strand(p, w, -1);
  shape(g, 'M5.4 53C4 61 5 71 8 79', null, 1.8, '#4a2812');
  for (const [x, y, k] of [[-46, 44, 6.5], [44, 56, 4.6], [-68, -26, 5]]) { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? k * 0.22 : k; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  return c;
}

function paintParts() {        // eyes and lips in four stages each: 4 wide, 2 high. A cell is 44 by 34 units
  const W = 384, H = 296, [c, g] = sheet(W * 4, H * 2), k = W / 44; g.lineJoin = g.lineCap = 'round'; const cell = (i, j) => { g.setTransform(k, 0, 0, -k, (i + 0.5) * W, (j + 0.5) * H); };
  for (let i = 0; i < 4; i++) {
    cell(i, 0); g.translate(0, -6); const o = 1 - i / 3, up = (a, b) => mix(a, b, o), top = `C-7 ${up(-7.5, 8.6)} 4 ${up(-8, 12.2)} 13 ${up(0.5, 3)}`, white = new Path2D(`M-12 -2${top}C9 -6 -4 -9 -12 -2Z`), drop = (1 - o) * -1.2;
    const sh = g.createLinearGradient(0, -4, 0, 15); sh.addColorStop(0, 'rgba(206,64,128,.75)'); sh.addColorStop(1, 'rgba(255,170,150,0)'); g.fillStyle = sh; g.fill(new Path2D('M-13 -2C-9 13 6 18 18 6C12 -7 -6 -8 -13 -2Z'));
    if (o > 0) { g.fillStyle = '#fffaf6'; g.fill(white); g.save(); g.clip(white); oval(g, 0.4, 1.2, 8.3, 8.6, '#0a4159'); oval(g, 0.4, 1.2, 7.2, 7.5, '#1793ad'); oval(g, 0.4, -1.8, 5.6, 4.5, '#74ecd9'); oval(g, 0.4, 1.4, 4.1, 4.5, '#0b0a12'); shape(g, `M-12 -2${top}L13 9L-12 9Z`, null); g.fillStyle = 'rgba(70,30,70,.32)'; g.fill(new Path2D(`M-12 -2${top}L13 ${up(-2, -0.4)}C5 ${up(-9, 9.6)} -6 ${up(-9, 6)} -12 -4Z`)); g.restore(); if (o > 0.4) { oval(g, -2.2, 4.4 * o + 0.4, 2.3, 2.5, '#fff'); oval(g, 3.2, -2.2, 1.1, 1.2, '#fff'); } }
    else shape(g, 'M-12 -2C-7 -7.5 4 -8 13 .5C6 6 -6 5 -12 -2Z', 'rgba(222,104,140,.55)');
    const pt = (t) => { const a = 1 - t, y1 = up(-7.5, 8.6), y2 = up(-8, 12.2), y3 = up(0.5, 3); return [a * a * a * -12 + 3 * a * a * t * -7 + 3 * a * t * t * 4 + t * t * t * 13, a * a * a * -2 + 3 * a * a * t * y1 + 3 * a * t * t * y2 + t * t * t * y3]; };
    for (let n = 0; n < 7; n++) { const t = 0.34 + n * 0.108, [x, y] = pt(t), a = mix(mix(1.75, 0.42, n / 6), mix(-1.75, -0.35, n / 6), 1 - Math.min(1, o * 1.6)), l = 5.2 + n * 0.62; hair(g, x - Math.cos(a), y - Math.sin(a) * 1.0, a, l + 1.2, 0.95, o > 0.3 ? -1.7 : 1.7, INK); }
    const line = new Path2D(); line.moveTo(-12.6, -2.4); for (let n = 0; n <= 20; n++) { const [x, y] = pt(n / 20); line.lineTo(x, y - 0.3); } line.lineTo(18.6, up(3.6, 7.4)); for (let n = 20; n >= 0; n--) { const [x, y] = pt(n / 20); line.lineTo(x + 0.3, y + 0.9 + 2.0 * (n / 20)); } line.closePath(); g.fillStyle = INK; g.fill(line);
    if (o > 0.2) { shape(g, 'M12 1C9 -5 2 -7.4 -5 -6.4', null, 1, '#6b2a2a'); for (const [x, y, a] of [[9.6, -3, -0.7], [6.4, -5.2, -0.95], [2.8, -6.6, -1.2]]) hair(g, x, y, a, 3.2, 0.5, -0.5, INK); }
    if (o > 0.5) shape(g, 'M-9 6C-3 14.5 8 15.5 14.5 8', null, 0.9, '#b5674a');
    g.save(); g.translate(0, drop * 2.0); shape(g, 'M-12.4 16.4C-6 19.6 3 21.8 10 19.6C14 18.2 17 15.6 18.8 12.4C14 15.8 9 17 3.6 16.8C-2.6 16.6 -7.6 15.2 -11.6 13.6C-13.8 13 -14 15.4 -12.4 16.4Z', '#96602c'); for (let n = 0; n < 9; n++) hair(g, -11.4 + n * 2.8, 14.2 + Math.sin(n / 8 * 2.6) * 2.6, 0.5 - n * 0.10, 5, 0.42, 0.3, n % 2 ? '#74451b' : '#c08444'); g.restore();
    cell(i, 1); const q = i / 3, m = (a, b) => mix(a, b, q), w = m(13.4, 6.2), cy = m(2.6, 0.2), up1 = m(5.6, 6.4), dip = m(3.9, 4.6), px = m(3.8, 2.6), low = m(-8.2, -7.2), mid = m(-1.0, -0.2);
    const e1 = m(-w * 0.72, -7.4), e2 = m(4.2, 3.6), f1 = m(-0.9, 0.3), upper = `M${-w} ${cy}C${e1} ${e2} ${-px * 1.8} ${up1 + 0.4} ${-px} ${up1}C${-px * 0.5} ${up1 - 0.3} ${-px * 0.25} ${dip} 0 ${dip}C${px * 0.25} ${dip} ${px * 0.5} ${up1 - 0.3} ${px} ${up1}C${px * 1.8} ${up1 + 0.4} ${-e1} ${e2} ${w} ${cy}C${w * 0.6} ${f1} ${w * 0.25} ${mid + m(0.8, 0.2)} 0 ${mid}C${-w * 0.25} ${mid + m(0.8, 0.2)} ${-w * 0.6} ${f1} ${-w} ${cy}Z`, lw = m(0.82, 1.18), lower = `M${-w} ${cy}C${-w * 0.6} ${f1} ${-w * 0.25} ${mid + m(0.8, 0.2)} 0 ${mid}C${w * 0.25} ${mid + m(0.8, 0.2)} ${w * 0.6} ${f1} ${w} ${cy}C${w * lw} ${low * 0.62} ${w * m(0.42, 0.62)} ${low} 0 ${low}C${-w * m(0.42, 0.62)} ${low} ${-w * lw} ${low * 0.62} ${-w} ${cy}Z`;
    g.strokeStyle = '#6b0717'; g.lineWidth = 2; g.stroke(new Path2D(upper)); g.stroke(new Path2D(lower)); shape(g, lower, '#f0263f'); shape(g, upper, '#cc0f2b'); shape(g, `M${-w * 0.86} ${cy - 0.6}C${-w * 0.5} ${mid - 1.4} ${w * 0.5} ${mid - 1.4} ${w * 0.86} ${cy - 0.6}`, null, m(1.5, 1), '#5a0514');
    oval(g, -w * 0.24, low * 0.55, w * 0.30, 1.35, 'rgba(255,236,236,.95)', 0, INK, 0.08); oval(g, w * 0.24, low * 0.56, w * 0.10, 0.9, 'rgba(255,220,220,.8)'); oval(g, -px, up1 - 1.7, 1.5, 0.6, 'rgba(255,170,170,.9)', 0, INK, 0.3);
    if (q > 0.6) { oval(g, 0, mid, 1.7, 1.1, '#3a0210'); for (const s of [-1, 1]) for (const a of [0.5, 1.0, -0.6, -1.1]) shape(g, `M${s * 2.4 * Math.cos(a)} ${mid + 2.2 * Math.sin(a)}L${s * 4.6 * Math.cos(a)} ${mid + 4.4 * Math.sin(a)}`, null, 0.6, 'rgba(110,4,24,.7)'); } else both(g, () => shape(g, `M${w + 0.8} ${cy + 1.8}C${w + 2} ${cy + 0.4} ${w + 1.8} ${cy - 1.2} ${w + 0.8} ${cy - 2}`, null, 1, '#a5563a'));
  }
  return c;
}


function paintLetters() {          // S Q U A H ! as fat pieces of candy for the ring around the host
  const [c, g] = sheet(1536, 320), f = g.createLinearGradient(0, -205, 0, 12); f.addColorStop(0, '#fff78a'); f.addColorStop(0.35, '#ffe11f'); f.addColorStop(0.68, '#ffab0f'); f.addColorStop(1, '#ff6a0f'); g.font = '400 290px "Sansita One", Impact, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
  [...'SQUAH!'].forEach((t, i) => { const x = i * 256 + 122, y = 250, k = Math.min(1, 208 / g.measureText(t).width); g.save(); g.translate(x, y); g.scale(k, 1); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 30; for (let d = 16; d >= 0; d -= 4) g.strokeText(t, d / k, d); g.fillStyle = '#c2151f'; for (let d = 16; d > 0; d -= 1) g.fillText(t, d / k, d); g.fillStyle = f; g.fillText(t, 0, 0); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.75)'; g.save(); g.beginPath(); g.rect(-160, -230, 320, 100); g.clip(); g.strokeText(t, 0, 0); g.restore(); g.fillText(t, 1, 4); g.restore(); });
  return c;
}
function paintName(c, text, last) {        // returns how big the drawing is
  const g = c.getContext('2d'), W = c.width, H = c.height; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.font = '400 250px "Sansita One", Impact, sans-serif'; g.lineJoin = 'round'; const wide = g.measureText(text).width, k = Math.min(1, (W - 110) / wide), w = wide * k + 100, x = 42, y = 258; g.translate(x, y); g.scale(k, 1);
  g.strokeStyle = INK; g.lineWidth = 34; for (let d = 20; d >= 0; d -= 5) g.strokeText(text, d, d); g.fillStyle = last ? '#c2151f' : INK; for (let d = 20; d > 0; d -= 1) g.fillText(text, d, d); const f = g.createLinearGradient(0, -190, 0, 40); for (const [a, col] of last ? [[0, '#fff9c8'], [0.45, '#ffd83e'], [1, '#ff9a14']] : [[0, '#ffffff'], [0.6, '#fff8ea'], [1, '#ffe0a8']]) f.addColorStop(a, col); g.fillStyle = f; g.fillText(text, 0, 0); return [w, 340];
}

// ---------------------------------------------------------------- the ball
export function makeSphere(stage) {
  const { THREE, renderer } = stage, R = SPHERE.r, center = new THREE.Vector3(SPHERE.x, SPHERE.y, SPHERE.z), root = new THREE.Group(); root.name = 'sphere';
  const texture = (canvas, o = {}) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; Object.assign(t, o); return t; }, SOFT = { premultiplyAlpha: true };
  const noise = new THREE.DataTexture(paintNoise(), 256, 256); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true;
  const fine = !stage.phone, big = fine ? 1536 : 1024, flakes = texture(paintFlakes()), iris = texture(paintIris(fine), { wrapS: THREE.RepeatWrapping, flipY: false }), blank = texture(sheet(4, 4)[0]);
  const head = texture(paintHost(big)), lens = texture(paintLens(), { wrapS: THREE.MirroredRepeatWrapping }), art = texture(paintHostess(big, fine ? 1 : 0.7), SOFT), parts = texture(paintParts(), SOFT), alphabet = texture(paintLetters(), SOFT);
  document.fonts?.load('80px "Sansita One"').then(() => { alphabet.image = paintLetters(); alphabet.needsUpdate = true; }, () => {});

  const U = { uCenter: { value: center }, uRadius: { value: R }, uTime: { value: 0 }, uPulse: { value: 0 }, uLevel: { value: 0 }, uNoise: { value: noise }, uX: { value: new THREE.Vector3(1, 0, 0) }, uY: { value: new THREE.Vector3(0, 1, 0) }, uFront: { value: new THREE.Vector3(0, 0, 1) }, uPixel: { value: 0.003 }, uWipe: { value: 1 }, uKind: { value: 0 }, uLid: { value: 1 }, uSeam: { value: new THREE.Color(1, 1, 1) } };
  const raw = (vertexShader, fragmentShader, uniforms, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, ...o }), GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, v2 = (x = 0, y = 0) => new THREE.Vector2(x, y), v4 = (...a) => new THREE.Vector4(...a);
  const disc = new THREE.CircleGeometry(1, 176), balls = [0, 1].map(() => { const m = new THREE.Mesh(disc); m.frustumCulled = false; root.add(m); return m; });
  const beat = { level: 0, phase: 0, pulse: 0, silent: 9, own: 0, count: 0 }, paint = (s, hex) => { s.tint = new THREE.Color(hex); s.u.uColor.value.copy(s.tint).convertLinearToSRGB(); };      // the shaders draw in screen colours, the room is lit in linear ones

  // every program: its shader, its own numbers, how it comes in (kind of wipe, seconds, colour of the seam), what it does while it runs, and the light it gives
  const PROGRAMS = {
    off: { frag: OFF, leds: 0, wipe: 8, sec: 1.1, seam: '#5a78d8', own: () => ({}), light: () => 0, tint: '#0a1024' },
    idle: { frag: IDLE, leds: 0.75, wipe: 5, sec: 1.5, seam: '#a9c4ff', own: () => ({ uFlakes: { value: flakes } }), light: () => 0.42, tint: '#3f56ff' },
    eye: {
      frag: EYE, leds: 0.5, wipe: 0, sec: 0.01, tint: '#a9c93a', own: () => ({ uIris: { value: iris }, uOpen: { value: 0 }, uPupil: { value: 0.2 }, uLook: { value: v2() } }),
      start(s, o) { s.want = { open: 1, pupil: 0.12, look: null, ...o }; s.open = spring(0, 7); s.pupil = spring(1, 5, 0.75); s.x = spring(0, 14, 0.85); s.y = spring(0, 14, 0.85); s.dart = 0; s.jump = [0, 0]; s.rnd = dice(3); s.crack = 0; s.up = 0; },
      tick(s, dt) {      // the first time it opens there is only a crack of light, then the lids go up and the pupil finds you
        const w = s.want, o = s.open; if (w.open > 0.1) s.crack += dt; else if (s.up > 0) s.up = 9; if (s.crack > 0.42) s.up += dt; o.to = s.crack < 0.42 && s.up < 9 ? Math.min(w.open, 0.055) : w.open; o.w = o.to < o.x ? 17 : s.up < 9 ? 4.6 : 11;
        s.pupil.to = s.up < 0.75 ? Math.max(1, w.pupil) : w.pupil + 0.016 * Math.sin(s.age * 1.7); if ((s.dart -= dt) < 0) { s.dart = 0.45 + s.rnd() * 1.2; s.jump = [(s.rnd() - 0.5) * 0.055, (s.rnd() - 0.5) * 0.04]; }
        const look = w.look || [0, 0]; s.x.to = look[0] + s.jump[0]; s.y.to = look[1] + s.jump[1]; s.u.uOpen.value = clamp(o.step(dt)); s.u.uPupil.value = clamp(s.pupil.step(dt)); s.u.uLook.value.set(s.x.step(dt), s.y.step(dt));
      },
      light: (s) => 0.75 * Math.pow(clamp(s.open.x), 0.7),
    },
    card: {
      frag: CARD, leds: 0.4, wipe: 1, sec: 0.7, seam: '#fff1c4', own: () => ({ uCard: { value: blank }, uColor: { value: new THREE.Color() }, uPose: { value: v4(0, -2, 1, 0) }, uLand: { value: v2() }, uTilt: { value: 0 } }),
      start(s, o) { s.y = spring(-1.75, 7.2, 0.70); s.y.to = 0; s.size = spring(0.55, 8, 0.5); s.size.to = 1; s.tilt = spring(-0.5, 6, 0.42); s.tilt.to = 0; s.land = -1; this.change(s, { color: '#ff3b5c', ...o }); },
      change(s, o) { if (o.color) paint(s, o.color); if (o.image) { const old = s.u.uCard.value; if (old !== blank) old.dispose(); const t = texture(o.image); t.anisotropy = 16; s.u.uCard.value = t; renderer.initTexture(t); } },
      tick(s, dt) {
        const k = clamp((s.age - 0.05) / 1.0), spin = (1 - Math.pow(1 - k, 2.6)) * TAU; if (s.age > 0.05) { s.y.step(dt); s.size.step(dt); s.tilt.step(dt); } if (s.land < 0 && s.y.x > -0.02) { s.land = 0; s.size.v += 1.6; } if (s.land >= 0) s.land += dt;
        s.u.uPose.value.set(Math.sin(s.age * 0.7) * 0.012, s.y.x + Math.sin(s.age * 1.1) * 0.010, s.size.x * (1 + beat.pulse * 0.045), spin + Math.sin(s.age * 0.9) * 0.10 * k); s.u.uTilt.value = s.tilt.x + Math.sin(s.age * 0.8) * 0.018; s.u.uLand.value.set(s.land < 0 ? 0 : s.land * 1.1, s.land < 0 ? 0 : Math.exp(-s.land * 3.2));
      },
      light: () => 0.85 + 0.15 * beat.pulse,
    },
    disco: { frag: DISCO, wipe: 6, sec: 1.0, seam: '#ffffff', own: () => ({ uSpin: { value: 0 } }), start(s) { s.spin = 0; s.speed = spring(2.6, 2.2); s.speed.to = 0.30; s.tint = new THREE.Color(); }, tick(s, dt) { s.spin += s.speed.step(dt) * dt * (1 + 0.8 * beat.pulse); s.u.uSpin.value = s.spin; const t = s.age * 1.1; s.tint.setRGB(0.62 + 0.38 * Math.sin(t), 0.45 + 0.25 * Math.sin(t + 2.1), 0.70 + 0.30 * Math.sin(t + 4.2)); }, light: () => 0.85 + 0.15 * beat.pulse },
    squahhh: {
      frag: HOST, leds: 0.36, wipe: 2, sec: 0.45, seam: '#fff04a', tint: '#ff8a2a', own: () => ({ uHead: { value: head }, uLens: { value: lens }, uMove: { value: v4() }, uShake: { value: v2() } }),
      start(s, o) { s.want = { open: null, ...o }; s.mouth = spring(0.04, 21, 0.50); s.hop = spring(0, 17, 0.32); s.turn = spring(0, 13, 0.3); s.yell = 0; s.count = beat.count; s.rnd = dice(9); s.side = 1; s.glare = 0.2; },
      tick(s, dt) {      // he holds the first yell, then he yells on every beat
        const o = s.want.open, loud = o === null || o === undefined ? 1 : o, before = s.mouth.to; if (loud > 0.1) s.yell += dt; else s.yell = 0; const beatOpen = 0.30 + 0.75 * Math.exp(-beat.phase * 2.6); s.mouth.to = loud * (s.yell > 0 && s.yell < 1.25 ? 1 : beatOpen); if (loud <= 0.1) s.mouth.to = Math.max(0.03, loud);
        if (s.mouth.to > before + 0.3 || s.count !== beat.count) { s.count = beat.count; s.side = -s.side; s.hop.v += 1.5 * loud; s.turn.v += s.side * 1.3 * loud; } const m = Math.max(0, s.mouth.step(dt)), noisy = clamp(m) * loud; s.hop.step(dt); s.turn.step(dt); s.glare += dt * (0.08 + 0.5 * noisy);
        s.u.uMove.value.set(clamp(m + 0.035 * noisy * Math.sin(s.age * 47), 0.02, 1.1), 0.012 * noisy + s.hop.x * 0.55, s.turn.x * 0.6 + 0.012 * noisy * Math.sin(s.age * 41), s.glare); s.u.uShake.value.set((s.rnd() - 0.5) * 0.030 * noisy, (s.rnd() - 0.5) * 0.026 * noisy + 0.012 * noisy); s.noisy = noisy;
      },
      light: (s) => 0.65 + 0.3 * clamp(s.mouth.x),
    },
    candy: {
      frag: HOSTESS, leds: 0.24, wipe: 3, sec: 0.75, seam: '#ffffff', tint: '#ff4f9f', own: () => ({ uArt: { value: art }, uParts: { value: parts }, uFace: { value: v4(0, 0, 0, -1) }, uLean: { value: v4(0, 1, 0, 0) } }),
      start(s, o) { s.lean = spring(0.10, 5, 0.6); s.size = spring(0.76, 6, 0.6); s.size.to = 0.90; s.y = spring(-0.24, 6, 0.6); s.y.to = 0.015; s.next = 2.4; s.kiss = -1; this.change(s, o); },
      change(s, o) { if (o.kiss) s.next = Math.max(s.age, 0.6) + 0.45; },
      tick(s, dt) {      // a wink, a small breath, the kiss exactly 2.4 seconds after she appears, and again every 3.6 seconds
        const to = s.next - s.age; if (to <= 0) { s.kiss = s.age; s.next = s.age + 3.6; s.size.v += 0.55; } const since = s.kiss < 0 ? -1 : s.age - s.kiss, stage3 = (x, a, b, c, d) => 3 * smooth(a, b, x) * (1 - smooth(c, d, x)), wink = stage3(-to, -1.45, -1.33, -0.78, -0.62), lips = Math.max(stage3(-to, -0.42, -0.16, 9, 10), since >= 0 ? stage3(since, -1, -0.5, 0.42, 0.72) : 0), blink = stage3(s.age % 3.6, 0.55, 0.63, 0.66, 0.78);
        s.lean.to = wink > 1 ? 0.13 : lips > 1 ? -0.05 : 0.03 * Math.sin(s.age * 1.3); s.u.uFace.value.set(wink, lips, blink, since); s.u.uLean.value.set(s.lean.step(dt), s.size.step(dt) * (1 + 0.012 * Math.sin(s.age * 1.6) + 0.018 * beat.pulse + 0.05 * (lips / 3)), 0.01 * Math.sin(s.age * 0.9), s.y.step(dt) + 0.008 * Math.sin(s.age * 1.6)); s.since = since;
      },
      light: () => 0.8,
    },
    heart: { frag: HEART, leds: 0.65, wipe: 3, sec: 0.8, seam: '#ffd0e0', tint: '#ff1f5a', own: () => ({}), light: () => 0.55 + 0.45 * beat.pulse },
    text: {
      frag: TEXT, leds: 0.6, wipe: 4, sec: 0.9, seam: '#ffe08a', own: () => ({ uWords: { value: blank }, uLong: { value: 6 }, uColor: { value: new THREE.Color() } }), start(s, o) { this.change(s, { text: 'MERRY CHRISTMAS', color: '#d8142f', ...o }); },
      change(s, o) { if (o.color) paint(s, o.color); if (o.text) { const draw = () => { const [c, long] = paintWords(o.text), old = s.u.uWords.value; if (old !== blank) old.dispose(); s.u.uWords.value = texture(c, { wrapS: THREE.RepeatWrapping, ...SOFT }); s.u.uLong.value = long; }; draw(); if (!document.fonts.check('80px "League Gothic"')) document.fonts.load('80px "League Gothic"').then(draw, () => {}); } }, light: () => 0.8 + 0.2 * beat.pulse,
    },
    name: {
      frag: NAME, leds: 0.5, wipe: (o) => [1, 4, 2, 5][(o.i || 0) % 4], sec: 0.16, seam: '#ffffff', own: () => { const map = texture(sheet(1400, 360)[0], SOFT); return { uWords: { value: map }, uColor: { value: new THREE.Color() }, uSize: { value: v4(1, 0.3, 1, 1) }, uPop: { value: v4(1, 0, 0, 0) } }; },
      start(s, o) { s.size = spring(o.last ? 0.3 : 1.45, o.last ? 9 : 16, o.last ? 0.42 : 0.55); s.size.to = 1; s.lean = ((o.i || 0) % 2 ? -1 : 1) * 0.085; s.turn = spring(s.lean * -3, 12, 0.5); s.turn.to = s.lean; this.change(s, { text: '', color: '#ff2f5e', ...o }); },
      change(s, o) { if (o.color) paint(s, o.color); if (o.text !== undefined) { const map = s.u.uWords.value, c = map.image, [w, h] = paintName(c, String(o.text), o.last), k = Math.min((o.last ? 0.75 : 0.80) / (w / 2), 0.40 / (h / 2)); map.needsUpdate = true; s.u.uSize.value.set((w / 2) * k, (h / 2) * k, w / c.width, h / c.height); } },
      tick(s, dt) { const last = s.opts.last ? 1 : 0; s.u.uPop.value.set(s.size.step(dt) * (1 + 0.05 * beat.pulse) * (last ? 1.06 : 1), s.turn.step(dt) + (last ? 0.03 * Math.sin(s.age * 1.4) : 0), s.opts.i || 0, last); }, light: () => 0.9,
    },
  };
  const skins = [0, 1].map(() => Object.fromEntries(Object.entries(PROGRAMS).map(([name, P]) => [name, raw(DISC, (P.leds === undefined ? '' : `#define LEDS ${P.leds.toFixed(2)}\n`) + BALL + P.frag, { ...U, ...P.own(), uAge: { value: 0 }, uGain: { value: 1 }, uOld: { value: false } })])));

  // ---------------------------------------------------------------- around the ball
  const add = (geometry, material, order, visible = true) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; m.visible = visible; root.add(m); return m; };
  const halo = add(new THREE.PlaneGeometry(2, 2), raw(`
in vec3 position; out vec2 vP; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uCenter; uniform float uRadius;
void main() { vec3 to = cameraPosition - uCenter; float far = length(to), s = uRadius / far, near = far - uRadius * 1.03, size = near * s / sqrt(1. - s * s); vec3 f = to / far, x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x); vP = position.xy * 3.6; gl_Position = projectionMatrix * viewMatrix * vec4(uCenter + f * uRadius * 1.03 + size * (x * vP.x + y * vP.y), 1.); }`, TOOLS + `
in vec2 vP; out vec4 outColor; uniform vec3 uGlow; uniform vec4 uRays; uniform vec2 uRing;     // uRays: how many, turn, strength, sharpness. uRing: a ring that runs outward
void main() {
  float d = length(vP), x = max(d - 1., 0.), a = atan(vP.y, vP.x), edge = smoothstep(3.55, 1.5, d), w = fwidth(d) + .001;
  float mist = cloud(vP * 1.6 + vec2(uTime * .035, 0.)).x * .6 + cloud(vP * 3.7 - vec2(uTime * .05, 3.)).y * .4, glow = .62 * exp(-x * 11.) + .30 * exp(-x * 3.4) + .15 * exp(-x * 1.25);
  float rays = .5 + .5 * sin(a * uRays.x - uRays.y), thin = .5 + .5 * sin(a * uRays.x * 2.7 + uRays.y * 1.6 + 1.); rays = mix(smoothstep(.30, .70, rays), rays * rays * (.4 + .9 * thin * thin), uRays.w);
  glow *= mix(.74 + .52 * mist, .88 + .24 * mist, uRays.z); glow *= 1. + uRays.z * (rays - .40) * smoothstep(0., .22, x) * 1.5; glow += uRing.y * exp(-abs(d - uRing.x) * 9.) * .5;
  glow *= mix(.18 * exp((d - 1.) * 9.), 1., smoothstep(-w, w, d - 1.)); glow += .20 * exp(-sq(vec2(vP.x * .62, (vP.y + 1.02) * 5.5))) * (.5 + mist) * smoothstep(-w, w, d - 1.);
  outColor = vec4(uGlow * glow * edge + (rnd(gl_FragCoord.xy) - .5) / 220. * edge, 1.);
}`, { ...U, uGlow: { value: new THREE.Color() }, uRays: { value: v4(11, 0, 0, 0) }, uRing: { value: v2() } }, GLOW), 2);

  // the building at the foot: a slim round thing the ball sits in, with a band of warm glass and an edge that takes the colour of the picture
  const foot = add(new THREE.LatheGeometry([[18.6, -24], [18.6, -21.7], [18.4, -21.4], [17.6, -21.3], [17.3, -20.5], [16.8, -20.2], [13.0, -20.0]].map((p) => v2(...p)), 112), raw(`
in vec3 position, normal; out vec3 vL, vN; uniform vec3 uCenter; uniform mat4 viewMatrix, projectionMatrix; void main() { vL = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position + uCenter, 1.); }`, TOOLS + `
in vec3 vL, vN; out vec4 outColor; uniform vec3 uGlow; uniform float uPower;
void main() {
  float y = vL.y + 24., a = atan(vL.x, vL.z), up = sat(vN.y), near = smoothstep(19.5, 13.4, length(vL.xz)); vec3 c = vec3(.010, .012, .022) + vec3(.018, .022, .045) * sat(vN.z * .5 + .3) + uGlow * (.05 + up * (.13 + .85 * near * near));
  float col = a / TAU * 280., w = fwidth(col), id = floor(col), f = floor((y - .30) / .62), v = (y - .30) / .62 - f; vec3 h = rnd3(vec2(id, f)); float crowd = cloud(vec2(a * 7., 3. + f * 5.)).x, lit = (h.x < .16 ? .10 : .30 + .70 * h.y) * smoothstep(.12, .60, crowd);
  float pane = smoothstep(.40, .40 - w - .04, abs(col - id - .5)) * smoothstep(.12, .20, v) * smoothstep(.90, .82, v) * step(0., f) * step(f, 1.), far = smoothstep(.35, .9, w); vec3 warm = mix(vec3(1., .62, .28), vec3(1., .83, .55), h.z); c = mix(c, warm * mix(lit, .42, far), mix(pane, .55 * step(0., f) * step(f, 1.), far) * uPower);
  float edge = smoothstep(.13, .04, abs(y - 2.35)); c = mix(c, uGlow * 1.15 + vec3(.08), edge * uPower); outColor = vec4(c, 1.);
}`, { ...U, uGlow: halo.material.uniforms.uGlow, uPower: { value: 0 } }, { transparent: true }), 3);

  // a star of light on every tile that flashes
  const glints = (() => {
    const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 2); g.index = base.index; g.setAttribute('position', base.attributes.position); const r = dice(12), id = [], n = fine ? 1000 : 640;
    while (id.length < n * 2) { const y = r() * 1.7 - 0.8, row = Math.floor(Math.asin(clamp(y, -1, 1)) / (Math.PI / 58)), count = Math.max(3, Math.floor((TAU * Math.cos(((row + 0.5) * Math.PI) / 58)) / (Math.PI / 58))); id.push(row, Math.floor(r() * count)); }
    g.setAttribute('id', new THREE.InstancedBufferAttribute(new Float32Array(id), 2)); g.instanceCount = n;
    return add(g, raw(TOOLS + MIRROR + `
in vec3 position; in vec2 id; out vec2 vP; out vec3 vC; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uCenter; uniform float uRadius, uShow;
void main() {
  float lat = (id.x + .5) * TILE, count = max(3., floor(TAU * cos(lat) / TILE)), lon = ((id.y + .5) / count - .5) * TAU - uSpin; vec3 n = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)), at = uCenter + n * uRadius * 1.01, ray = normalize(at - cameraPosition);
  float facing = dot(n, -ray); vec3 c = party(reflect(ray, tile(id))); float l = max(c.r, max(c.g, c.b)), s = smoothstep(4., 24., l) * smoothstep(.12, .45, facing) * uShow; vP = position.xy; vC = mix(c / max(l, .01), vec3(1.), .40) * s;
  vec3 x = normalize(cross(vec3(0., 1., 0.), -ray)), y = cross(-ray, x); gl_Position = s <= .001 ? vec4(9., 9., 9., 1.) : projectionMatrix * viewMatrix * vec4(at - ray * .8 + (x * position.x + y * position.y) * (1.4 + 6.6 * s), 1.);
}`, TOOLS + `
in vec2 vP; in vec3 vC; out vec4 outColor;
void main() { vec2 a = abs(vP); float d = length(vP), s = exp(-a.x * 28.) * exp(-a.y * 3.4) + exp(-a.y * 28.) * exp(-a.x * 3.4) + .70 * exp(-d * 10.); outColor = vec4(vC * s * 1.7 * smoothstep(1., .55, d), 1.); }`, { ...U, uSpin: { value: 0 }, uShow: { value: 0 } }, GLOW), 6, false);
  })();

  // long beams that leave the mirror ball and sweep over the town
  const beams = (() => {
    const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); const n = 30, dir = []; for (let i = 0; i < n; i++) { const y = 0.92 - (1.20 * (i + 0.5)) / n, a = i * 2.39996, s = Math.sqrt(1 - y * y); dir.push(Math.sin(a) * s, y, Math.cos(a) * s, i); }
    g.setAttribute('dir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 4)); g.instanceCount = n;
    return add(g, raw(TOOLS + `
in vec3 position; in vec4 dir; out vec2 vP; out vec3 vC; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uCenter; uniform float uRadius, uSpin, uShow;
void main() {
  vec3 d = dir.xyz; d.xz = rot(uSpin) * d.xz; vec3 at = uCenter + d * uRadius * (.99 + position.y * 5.), eye = normalize(cameraPosition - at), side = normalize(cross(d, eye)); float wide = mix(.9, 13., position.y), k = mod(dir.w, 4.);
  vP = position.xy; vC = (k < 1. ? vec3(1., .22, .55) : k < 2. ? vec3(.15, .90, .85) : k < 3. ? vec3(1., .74, .30) : vec3(.80, .84, 1.)) * uShow * (.55 + .45 * sin(uTime * 1.7 + dir.w * 2.3)) * (1. - smoothstep(.45, .92, abs(dot(d, eye))) * .92);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * wide, 1.);
}`, TOOLS + `
in vec2 vP; in vec3 vC; out vec4 outColor; void main() { float a = 1. - abs(vP.x), l = vP.y; a = a * a * (3. - 2. * a); outColor = vec4(vC * (a * .55 + pow(a, 6.) * .6) * exp(-l * 3.0) * smoothstep(1., .6, l) * .34, 1.); }`, { ...U, uSpin: { value: 0 }, uShow: { value: 0 } }, { ...GLOW, side: THREE.DoubleSide }), 4, false);
  })();

  // SQUAHHH! three times round the ball, real letters that hang in the air, hop on the beat and shake when he yells
  const letters = (() => {
    const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1, 4, 1), slot = []; g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); for (let w = 0; w < 3; w++) [...'SQUAHHH!'].forEach((c, i) => slot.push(w * 9 + i, 'SQUAH!'.indexOf(c)));
    g.setAttribute('slot', new THREE.InstancedBufferAttribute(new Float32Array(slot), 2)); g.instanceCount = 24;
    return add(g, raw(TOOLS + `
in vec3 position; in vec2 uv, slot; out vec2 vUv; out float vIn; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uCenter, uX, uY, uFront; uniform float uRadius, uSpin, uShow, uLoud;
void main() {
  float i = slot.x, grow = sat(uShow * 2.2 - mod(i, 9.) * .13); grow = grow * (1. + 1.6 * sin(grow * PI) * (1. - grow)); vec2 p = position.xy * grow * (1. + .16 * uPulse * (.5 + .5 * sin(i * 1.9))); p = rot((sin(uTime * 37. + i * 2.7) * .09 + sin(uTime * 6. + i) * .05) * uLoud) * p;
  float a = (i + p.x * 1.22) * TAU / 27. - uSpin, r = 1.13 + .03 * sin(uTime * 41. + i * 4.1) * uLoud, h = p.y * .40 + .030 * sin(uTime * 7.5 - i * .9) + .045 * uPulse * sin(i * 2.4) + .012 * sin(uTime * 43. + i * 5.) * uLoud - .325, z = cos(a) * r;
  vec3 l = vec3(sin(a) * r, h * cos(.36) - z * sin(.36), z * cos(.36) + h * sin(.36)); l.xy = rot(.09) * l.xy; vUv = vec2((slot.y + uv.x) / 6., uv.y); vIn = l.z; gl_Position = projectionMatrix * viewMatrix * vec4(uCenter + uRadius * (uX * l.x + uY * l.y + uFront * l.z), 1.);
}`, TOOLS + `
uniform sampler2D uType; in vec2 vUv; in float vIn; out vec4 outColor; void main() { vec4 c = texture(uType, vUv); if (c.a < .02) discard; outColor = vec4(gl_FrontFacing ? c.rgb * mix(.45, 1., smoothstep(-.3, .5, vIn)) : c.rgb * vec3(.35, .12, .12), c.a); }`, { ...U, uType: { value: alphabet }, uSpin: { value: 0 }, uShow: { value: 0 }, uLoud: { value: 0 } }, { transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide }), 5, false);
  })();

  // the kiss: one big shiny heart and a few small ones that leave her lips and fly right at you
  const hearts = (() => {
    const g = new THREE.InstancedBufferGeometry(), pos = [], index = [], A = 72, B = 16; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = (i / A) * TAU, f = (j / B) * Math.PI, s = Math.pow(Math.sin(f), 0.8); pos.push(((16 * Math.sin(t) ** 3) / 17) * s, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.12) * s, 0.46 * Math.cos(f)); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; index.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j <= B; j++) { const a = j * (A + 1), b = a + A; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    const r = dice(31), seed = [0, 0, 0, 0]; for (let i = 1; i < 7; i++) seed.push(i, 0.08 + i * 0.09, ((i % 2) * 2 - 1) * (0.62 + 0.38 * r()), r()); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4)); g.instanceCount = 7;
    return add(g, raw(TOOLS + `
in vec3 position, normal; in vec4 seed; out vec3 vN, vV; out float vA; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uLips; uniform float uKiss;
void main() {
  float main1 = step(seed.x, .5), t = (uKiss - seed.y) / mix(1.7 + seed.w * .6, 1.85, main1), go = sat(t), e = pow(go, 1.8); vec3 rgt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), upp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 goal = cameraPosition + mix(rgt * seed.z * 9. + upp * (seed.w * 9. - 2.), rgt * .3 + upp * .2, main1), at = mix(uLips, goal, e); float out1 = smoothstep(.06, .36, go) * (1. - .85 * smoothstep(.50, .92, go)) * (1. - e), side = mix(sin(sqrt(go) * PI) * 15. * seed.z, out1 * 10.5, main1); at += rgt * (side + sin(go * 7. + seed.x * 2.) * 4. * go * (1. - go)) + upp * mix(sin(sqrt(go) * PI) * (3. + 11. * seed.w), out1 * -2.4, main1);
  float size = mix(.9 + .8 * seed.w, 2.7, main1) * smoothstep(0., mix(.20, .12, main1), go) * (1. + .40 * sin(sat(go * 6.) * PI)) * (1. + .06 * sin(uTime * 14.)); vec3 to = normalize(cameraPosition - at), x = normalize(cross(vec3(0., 1., 0.), to)), y = cross(to, x);
  float a = sin(go * 9. + seed.x) * .55; vec3 p = position, n = normal; p.xz = rot(a) * p.xz; n.xz = rot(a) * n.xz; p.xy = rot(.22 * sin(go * 6. + seed.x * 3.)) * p.xy; n.xy = rot(.22 * sin(go * 6. + seed.x * 3.)) * n.xy;
  vec3 w = at + (x * p.x + y * p.y + to * p.z) * size; vN = n; vV = vec3(0., 0., 1.); vA = smoothstep(2.5, 11., distance(cameraPosition, at)) * step(.0001, go) * step(go, .999); gl_Position = vA <= 0. ? vec4(9., 9., 9., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.);
}`, TOOLS + `
in vec3 vN, vV; in float vA; out vec4 outColor;
void main() { vec3 n = normalize(vN), r = reflect(-vV, n); float f = pow(1. - sat(n.z), 2.2); vec3 c = mix(vec3(.62, .0, .09), vec3(1., .10, .20), sat(.55 + n.y * .55 - n.x * .25)); c += vec3(1., .42, .60) * f * .55 + vec3(1., .20, .45) * sat(-n.y) * .22; float l = dot(r, normalize(vec3(-.45, .70, .55))); c += vec3(1., .72, .74) * pow(sat(l), 6.) * .45; c = mix(c, vec3(1., .98, .97), smoothstep(.84, .90, l)); c += vec3(.9, .30, .40) * pow(sat(dot(r, normalize(vec3(.70, -.55, .45)))), 10.) * .40; outColor = vec4(c, vA); }`, { ...U, uLips: { value: new THREE.Vector3() }, uKiss: { value: -1 } }, { transparent: true }), 40, false);
  })();

  // ---------------------------------------------------------------- time
  const start = (name, opts, slot) => { const s = { name, P: PROGRAMS[name], slot, age: 0, u: skins[slot][name].uniforms, opts: { ...opts }, tint: new THREE.Color(PROGRAMS[name].tint || '#ffffff') }; s.u.uOld.value = false; s.P.start?.(s, opts); s.P.tick?.(s, 0.0001); return s; };
  let slot = 0, now = start('off', {}, 0), old = null, change = { t: 1, sec: 1, kind: 0 }, nextCut = null;
  const color = new THREE.Color(0), a3 = new THREE.Color(), toCam = new THREE.Vector3(), power = spring(0, 5), pull = { host: 0, spin: 0 };
  const dress = () => { balls[0].material = skins[now.slot][now.name]; balls[0].visible = true; if (old) balls[1].material = skins[old.slot][old.name]; balls[1].visible = !!old; };

  const api = {
    root, color, level: 0,
    show(name, opts = {}) {
      if (!PROGRAMS[name]) name = 'off'; const P = PROGRAMS[name]; old = now; slot ^= 1; now = start(name, opts, slot); let kind = typeof P.wipe === 'function' ? P.wipe(opts) : P.wipe, sec = P.sec, shut = false;
      if (name !== 'off' && (old.name === 'eye' || (name === 'eye' && old.name !== 'off'))) { kind = 7; shut = old.name === 'eye' && old.open.x < 0.05; sec = shut ? 0.55 : 0.8; }       // an eye is left through its own lids
      if (old.name === 'off' && name === 'off') { kind = 0; sec = 0.01; } if (nextCut !== null) sec = Math.max(0.01, nextCut); nextCut = null; change = { t: 0, sec, kind, shut };
      if (kind === 7) { a3.copy(now.tint).convertLinearToSRGB(); U.uSeam.value.copy(a3); } else U.uSeam.value.set(P.seam || '#ffffff').convertLinearToSRGB(); now.hold = kind === 7; dress(); api.update(0, U.uTime.value); return api;
    },
    set(opts) { Object.assign(now.opts, opts); if (now.want) Object.assign(now.want, opts); now.P.change?.(now, opts); return api; },
    cut(sec) { nextCut = sec; return api; },
    beat(level, phase) { const p = phase - Math.floor(phase); if (p < beat.phase - 0.4) beat.count++; beat.level = clamp(level); beat.phase = p; beat.silent = 0; },
    get program() { return now.name; },
    update(dt, t) {
      dt = Math.min(dt, 0.1); U.uTime.value = t; beat.silent += dt; beat.own += dt; if (beat.silent > 0.4) { const p = (beat.own * 2.066) % 1; if (p < beat.phase - 0.4) beat.count++; beat.phase = p; beat.level = 0.65; } beat.pulse = beat.level * Math.pow(1 - beat.phase, 1.2); U.uPulse.value = beat.pulse; U.uLevel.value = beat.level;
      // the picture looks at whoever looks at it, but not completely: that keeps the ball round
      const cam = stage.camera; toCam.copy(cam.position).sub(center); const far = Math.max(toCam.length(), R * 1.2); toCam.divideScalar(far); U.uFront.value.set(0.02, 0.165, 1).normalize().lerp(toCam, 0.6).normalize(); U.uX.value.set(0, 1, 0).cross(U.uFront.value).normalize(); U.uY.value.crossVectors(U.uFront.value, U.uX.value);
      U.uPixel.value = ((far - R) / R) * 2 * Math.tan((cam.fov * Math.PI) / 360) / Math.max(1, stage.height * stage.dpr);
      if (change.t < 1) {      // from the old picture to the new one
        const e = change.t = Math.min(1, change.t + dt / change.sec); U.uKind.value = change.kind;
        if (change.kind === 7) { const closing = change.shut ? 0 : 0.36, dark = e < closing; if (dark) { U.uLid.value = 1 - smooth(0, 1, e / closing); if (old?.want) { old.want.open = 0; old.open.x = Math.min(old.open.x, U.uLid.value); } } else U.uLid.value = now.name === 'eye' ? 1 : Math.max(0.0001, 1 - Math.pow(1 - (e - closing) / (1 - closing), 2.2)); balls[0].visible = !dark; balls[1].visible = dark; now.hold = dark; }
        else { now.hold = false; U.uWipe.value = e; if (old) old.u.uOld.value = true; }
        if (e >= 1) { old = null; U.uKind.value = 0; U.uWipe.value = 1; U.uLid.value = 1; now.hold = false; dress(); }
      }
      for (const s of [now, old]) if (s && !s.hold) { s.age += dt; s.u.uAge.value = s.age; s.P.tick?.(s, dt); }
      // the light it gives right now
      const lid = change.kind === 7 && change.t < 1 ? U.uLid.value : 1, k = !old ? 1 : change.kind === 7 ? (now.hold ? 0 : 1) : smooth(0.1, 0.9, change.t), a = now.P.light(now) * lid * k, b = old ? old.P.light(old) * lid * (1 - k) : 0; api.level = a + b; color.copy(now.tint).multiplyScalar(a); if (b > 0) color.add(a3.copy(old.tint).multiplyScalar(b));
      const part = (name) => (now.name === name ? k : 0) + (old?.name === name ? 1 - k : 0), who = (name) => (now.name === name ? now : old), h = halo.material.uniforms, disco = part('disco'), sun = Math.max(part('card'), now.name === 'name' && now.opts.last ? k : 0), host = part('squahhh'), candy = part('candy');
      a3.copy(color).convertLinearToSRGB(); h.uGlow.value.copy(a3).multiplyScalar(0.66 + 0.26 * beat.pulse * api.level); h.uRays.value.set(disco > sun ? 17 : 11, disco > sun ? t * 0.55 : t * 0.42, Math.max(disco * 0.75, sun * 0.9), disco > sun ? 1 : 0); const yell = host > 0 ? who('squahhh') : null; h.uRing.value.set(1 + beat.phase * 1.5, host * (yell?.noisy || 0) * Math.pow(1 - beat.phase, 1.5)); power.to = now.name === 'off' ? 0 : 1; foot.material.uniforms.uPower.value = clamp(power.step(dt));
      glints.visible = beams.visible = disco > 0.01; if (disco > 0.01) for (const m of [glints, beams]) { m.material.uniforms.uSpin.value = who('disco').spin; m.material.uniforms.uShow.value = disco * (m === beams ? 0.6 + 0.6 * beat.pulse : 1); }
      letters.visible = host > 0.01; if (letters.visible) { const l = letters.material.uniforms; pull.spin += dt * (0.85 + 0.5 * beat.pulse); l.uSpin.value = pull.spin; l.uShow.value = now.name === 'squahhh' ? clamp((now.age - 0.12) / 0.7) : clamp(1 - change.t * 1.6); l.uLoud.value = 0.35 + 0.65 * (yell?.noisy || 0); } else pull.spin = 0.55;
      const kiss = candy > 0.01 ? who('candy').since : -1, since = kiss >= 0 ? kiss : -1; if (since >= 0) pull.kiss = since; else if (pull.kiss >= 0) pull.kiss = pull.kiss > 2.8 ? -1 : pull.kiss + dt; hearts.visible = pull.kiss >= 0; if (hearts.visible) { const l = hearts.material.uniforms; l.uKiss.value = pull.kiss; l.uLips.value.copy(center).addScaledVector(U.uY.value, -0.29 * R).addScaledVector(U.uFront.value, 0.99 * R); }
    },
  };
  pull.kiss = -1; dress();
  { // everything is built before the first picture, so nothing stutters when the show starts
    const all = new THREE.Group(); for (const m of skins.flatMap((s) => Object.values(s))) all.add(new THREE.Mesh(disc, m)); for (const m of [halo, foot, glints, beams, letters, hearts]) all.add(new THREE.Mesh(m.geometry, m.material)); renderer.compile(all, stage.camera); for (const t of [noise, flakes, iris, head, lens, art, parts, alphabet]) renderer.initTexture(t);
  }
  return api;
}
