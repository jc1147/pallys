// Everything you hear: three pieces of music and the small sounds. All of it was made by tools/music.py out of nothing, no recordings.
//   const sound = makeSound(); sound.fetchAll();              at once, before anybody taps
//   sound.wake();                                             inside the first tap, nothing can sound before that
//   sound.sfx('up'); sound.music('drop', { delay: 1.6 });     the sweep ends exactly on the hit
//   const b = sound.beat();                                   every frame: { name, time, bpm, bar, phase, level, bands, section }
// When there is no sound (muted phone, old browser, a file that never arrived) beat() keeps dancing to a clock, so the picture never stands still.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), RATE = 48000, BEAT = 60 / 124;

// loop: [where it starts in the file, how long it is]. The file goes on a little past both ends, so the seam falls between two equal moments.
const SONGS = {
  lounge: { bpm: 120, loop: [0.25, 64], gain: 0.62 },
  drop: { bpm: 124, long: 82, gain: 1 },
  home: { bpm: 72, loop: [0.25, 60], gain: 0.72 },
  roll: { bpm: 120, long: 4, gain: 1 },                                   // the drum roll takes the place of the music while everybody holds their breath
};
// vary: how much the pitch may wander each time. duck: [how far the music steps back, for how long]. late: not needed before the party
const SOUNDS = {
  lamp: { vary: 0.01 }, neon: { vary: 0.008 }, deal: { files: ['deal1', 'deal2', 'deal3', 'deal4'], vary: 0.07, wide: 0.12 }, flip: { vary: 0.05, wide: 0.08 }, shuffle: { vary: 0.03 }, gather: { vary: 0.05 }, slide: { vary: 0.04 }, smash: { vary: 0.015 },
  scratch: { vary: 0.03 }, down: { vary: 0.012 }, hum: { loop: [0.25, 6], late: true }, up: { late: true }, boom: { vary: 0.02, late: true }, squahhh: { vary: 0.012, duck: [0.42, 1.5], late: true }, kiss: { vary: 0.02, duck: [0.7, 0.7], late: true },
  purr: { loop: [0.25, 3] }, mrrp: { vary: 0.06 }, meow: { vary: 0.04 }, ding: { vary: 0.004 }, tap: { vary: 0.08, wide: 0.08 }, pop: { vary: 0.09, wide: 0.08 }, whoosh: { vary: 0.06 }, crowd: { vary: 0.03, duck: [0.7, 1.4], late: true }, roll: {},
};
const B4 = 4 * BEAT;
// the drop, in seconds from its first hit
export const SECTIONS = { full: 0, bigger: 8 * B4, quiet: 16 * B4, second: 20 * B4, wind: 36 * B4, chord: 37.5 * B4, end: 40 * B4, length: 82 };
// moments inside the sounds, in seconds from their start: when the shout opens up, when the roll is choked, when the sweep lands, when the neon is lit (start, length)
export const CUES = { squahhh: 0.267, roll: 3.4, up: 1.6, lamp: 0.052, flip: 0.094, kiss: 0.08, neon: [[0, 0.045], [0.19, 0.07], [0.47, 0.05], [0.6, 0.11], [0.93, 9]] };
const POWER = { full: 0.82, bigger: 0.92, quiet: 0.42, second: 1, wind: 0.45, chord: 0.3, end: 0.12 }, EDGES = [30, 95, 190, 380, 760, 1500, 3000, 6000, 13000];
const hash = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

// An iPhone treats what a page plays like a ringtone: with the ring switch on silent you hear nothing. Two things move the sound to the channel that
// videos use: a silent clip on repeat beside it (works everywhere), and asking for a "playback" session (Safari ignores that inside a frame).
const PHONE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function silence(rate) {
  const n = 2 * Math.round(rate / 2), b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), put = (at, w) => [...w].forEach((c, i) => (b[at + i] = c.charCodeAt(0)));
  put(0, 'RIFF'); v.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); put(36, 'data'); v.setUint32(40, n, true);
  let t = ''; for (let i = 0; i < b.length; i += 4096) t += String.fromCharCode(...b.subarray(i, i + 4096)); return 'data:audio/wav;base64,' + btoa(t);
}

export function makeSound({ base = './snd/' } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let ctx = null, out = null, band = null, duck = null, fx = null, ear = null, clip = null, quiet = false, woke = -99, gone = 0, left = document.hidden ? performance.now() : 0;
  let song = null, live = null;                                           // song: what should be playing, by the clock. live: what really is
  const bytes = {}, ready_ = {}, buffers = {}, loops = {}, last = {}, on = () => !!ctx && ctx.state === 'running';
  // seconds that somebody was looking at the page: time stands still while it is hidden, like the picture does
  const clock = () => ((left || performance.now()) - gone) / 1000;

  // ---- loading. Files come in the order the story needs them and are unpacked before the first tap, without an audio device
  const files = (name) => SOUNDS[name]?.files ?? [name], early = ['lounge', ...Object.keys(SOUNDS).filter((k) => !SOUNDS[k].late).flatMap(files)], late = ['drop', ...Object.keys(SOUNDS).filter((k) => SOUNDS[k].late).flatMap(files), 'home'];
  const get = (f) => (bytes[f] ??= fetch(`${base}${f}.mp3`).then((r) => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }));
  const bench = () => { if (ctx && (ctx.sampleRate === RATE || !OAC)) return ctx; try { return new OAC(2, 1, RATE); } catch { return new OAC(2, 1, 44100); } };          // a place to unpack without a loudspeaker
  const unpack = (data) => new Promise((ok, no) => { const c = bench(), p = c.decodeAudioData(data, ok, no); p?.then?.(ok, no); });
  function melt(b, loop) {                                                 // MP3 changes every moment a little, so the end of a loop slides into its beginning over a quarter of a second
    if (!loop) return b; const r = b.sampleRate, a = Math.round((loop[0] + b.skew) * r), n = Math.round(loop[1] * r), x = Math.min(Math.round(0.25 * r), b.length - a - n - 1); if (x < 2) return b;
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < x; i++) { const w = i / x; d[a + i] = d[a + n + i] * (1 - w) + d[a + i] * w; } } return b;
  }
  function measure(b, s) { const long = s?.loop ? s.loop[0] + s.loop[1] + 0.35 : s?.long; b.skew = long && b.duration > long + 0.012 ? 0.02506 : 0; return melt(b, s?.loop); }       // some phones leave the encoder's 25 milliseconds of nothing at the front: step over them
  function load(f) {                                                       // the packed file stays, the unpacked one may be thrown away and made again
    return (ready_[f] ??= get(f).then((d) => unpack(d.slice(0))).then((b) => { buffers[f] = measure(b, SONGS[f] ?? SOUNDS[f]); begin(); keepLoops(); return b; }).catch(() => { delete ready_[f]; delete bytes[f]; return null; }));
  }
  const drop_ = (f) => { if (buffers[f] && live?.name !== f && song?.name !== f) { delete buffers[f]; delete ready_[f]; } };
  let opened = null, allIn = null, tell; const ready = new Promise((ok) => (tell = ok));
  function fetchAll() {
    if (opened) return ready; if (!OAC) { tell(false); return (opened = ready); }
    // what is heard first comes first, by itself: on a slow line the lounge would otherwise share the way with a song nobody needs for a minute
    const first = ['lamp', 'neon', 'lounge'], next = early.filter((f) => !first.includes(f));
    opened = Promise.all(first.map(load)).then((a) => Promise.all(next.map(load)).then((b) => [...a, ...b])); opened.then((l) => tell(l.every(Boolean))); setTimeout(() => tell(false), 9000);       // a slow network must not lock the door
    allIn = opened.then(() => Promise.all(late.map((f) => (f === 'home' ? get(f).catch(() => null) : load(f))))); return ready;
  }

  // ---- waking up: only ever from a tap
  function carry() {
    if (!PHONE || quiet || !ctx) return;
    if (!clip) { clip = document.createElement('audio'); clip.loop = true; clip.preload = 'auto'; clip.disableRemotePlayback = true; clip.setAttribute('playsinline', ''); clip.setAttribute('x-webkit-airplay', 'deny'); clip.src = silence(ctx.sampleRate); }
    if (clip.paused) clip.play()?.catch(() => {});
  }
  const rouse = () => { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) ctx.resume()?.then?.(settle, () => {}); };
  function wake() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* an older browser */ }
    if (!ctx) {
      if (!AC) return false;
      try { ctx = PHONE ? new AC() : new AC({ sampleRate: RATE, latencyHint: 'interactive' }); } catch { try { ctx = new AC(); } catch { return false; } }
      const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
      // the very end: untouched below 0.85, round above it, so ten things at once never crackle
      const soft = ctx.createWaveShaper(), c = new Float32Array(4097); for (let i = 0; i < c.length; i++) { const x = (i / 2048 - 1) * 2.5, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.85 ? a : 0.85 + 0.13 * Math.tanh((a - 0.85) / 0.13)); }
      soft.curve = c; soft.connect(ctx.destination); out = g(quiet ? 0 : 1, soft); const half = g(1 / 2.5, out);
      ear = ctx.createAnalyser(); ear.fftSize = 1024; ear.smoothingTimeConstant = 0.35; ear.minDecibels = -92; ear.maxDecibels = -14; duck = g(1, half); band = g(1, duck); band.connect(ear); fx = g(1, half);
      ctx.addEventListener?.('statechange', () => { if (ctx.state === 'running') settle(); });
    }
    woke = clock(); carry(); rouse(); begin(); keepLoops(); setTimeout(rouse, 300); setTimeout(rouse, 1200); return true;
  }
  // a call, a locked screen or another app can stop the sound: rest while the page is hidden, start again on return or on the next touch
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { left ||= performance.now(); clip?.pause(); if (ctx) ctx.suspend()?.catch?.(() => {}); }
    else { if (left) { gone += performance.now() - left; left = 0; } if (ctx) { carry(); rouse(); } }
  });
  for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => { if (ctx) { carry(); rouse(); } }, { capture: true, passive: true });

  // ---- music
  const place = (s) => { const m = SONGS[s.name], p = clock() - s.began; return m.loop && p > 0 ? p % m.loop[1] : p; };      // where the piece is by the clock
  function stop(v, fade = 0.05, t = ctx.currentTime) { try { const g = v.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); v.src.stop(t + fade + 0.02); } catch { /* it had already ended */ } }
  function begin() {                                                        // start what should be playing, at the moment it should be at
    if (!song || !ctx || live?.song === song || !buffers[song.name]) return;
    const m = SONGS[song.name], b = buffers[song.name], late = clock() - song.began, t = ctx.currentTime + Math.max(0, -late), full = m.gain * song.gain; let at = Math.max(0, late); if (!m.loop && at > b.duration - 0.1) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain(), soft = at > 0.03 ? Math.max(0.03, song.fade) : song.fade; src.buffer = b;
    if (m.loop) { src.loop = true; src.loopStart = m.loop[0] + b.skew; src.loopEnd = src.loopStart + m.loop[1]; at %= m.loop[1]; }
    if (soft > 0) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(full, t + soft); } else gain.gain.value = full;
    src.connect(gain); gain.connect(band); src.start(t, at + (m.loop ? m.loop[0] : 0) + b.skew); if (live) stop(live, Math.max(0.03, song.out), t); live = { song, name: song.name, src, gain, t0: t - at };
  }
  function settle() {                                                       // after a pause: if the sound has fallen behind the picture, pick it up again at the right place
    keepLoops(); if (!song) return; if (!live || live.song !== song) return begin(); const m = SONGS[song.name], a = ctx.currentTime - live.t0, d = Math.abs((m.loop && a > 0 ? a % m.loop[1] : a) - place(song));
    if (d > 0.12 && (!m.loop || d < m.loop[1] - 0.12)) { stop(live, 0.02); live = null; song.fade = Math.max(song.fade, 0.05); begin(); }
  }
  /** name or null. at: second of the piece to start from, delay: seconds from now, fade: seconds in (and out for the old piece), gain: 1 is the normal level */
  function music(name, { fade = name === 'drop' ? 0 : 0.4, at = 0, gain = 1, delay = 0 } = {}) {
    if (!name || !SONGS[name]) { song = null; if (live) { stop(live, fade || 0.05); live = null; } return; }
    song = { name, began: clock() - at + delay, fade, out: fade || 0.06, gain }; load(name).then(() => begin()); begin();
    // a phone has little memory: only the next long piece waits, unpacked, for its turn. The drop must be ready long before it hits, also on the second evening
    const now = song; setTimeout(() => { if (song !== now) return; if (name === 'drop') { drop_('lounge'); load('home'); } if (name === 'home') drop_('drop'); if (name === 'lounge') { drop_('home'); load('drop'); } }, 6000);
  }
  /** a hand on the record: the music slows down, wobbles and is gone */
  function scratch({ sound = true, sec = 0.55 } = {}) {
    if (sound) sfx('scratch'); const v = live; song = null; live = null; if (!v || !ctx) return sec; const t = ctx.currentTime, n = 64, r = new Float32Array(n), g = new Float32Array(n), top = v.gain.gain.value;
    for (let i = 0; i < n; i++) { const u = i / (n - 1); r[i] = Math.max(0.02, (1 - u) ** 1.6 * (0.72 + 0.28 * Math.cos(u * 17))); g[i] = top * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3); }
    try { v.src.playbackRate.setValueCurveAtTime(r, t, sec); v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueCurveAtTime(g, t, sec); v.src.stop(t + sec + 0.02); } catch { stop(v, 0.2); } return sec;
  }

  // ---- small sounds
  const chance = (k) => (Math.random() * 2 - 1) * k;
  function voice(name, { gain = 1, rate = 1, pan = 0, delay = 0 } = {}, loop = false) {
    const s = SOUNDS[name] ?? (SONGS[name] && {}); if (!s || !ctx || (!on() && clock() - woke > 1.5)) return null; const l = files(name); let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last[name]) i = (i + 1) % l.length; last[name] = i;
    const b = buffers[l[i]]; if (!b) { load(l[i]); return null; } const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + Math.max(0, delay); src.buffer = b; src.playbackRate.value = rate * (loop ? 1 : 1 + chance(s.vary ?? 0)); g.gain.value = gain * (loop || !s.vary ? 1 : 1 + chance(0.09));
    const p = clamp(pan + chance(s.wide ?? 0), -1, 1); src.connect(g); if (p && ctx.createStereoPanner) { const w = ctx.createStereoPanner(); w.pan.value = p; g.connect(w); w.connect(fx); } else g.connect(fx);
    if (loop && s.loop) { src.loop = true; [src.loopStart] = s.loop; src.loopEnd = s.loop[0] + s.loop[1]; src.start(t, s.loop[0]); } else src.start(t);
    if (s.loop && !loop) { const e = b.duration / src.playbackRate.value, v = g.gain.value; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.gain.setValueAtTime(v, t + e - 1.2); g.gain.linearRampToValueAtTime(0, t + e); }       // a piece of an endless sound needs a beginning and an end
    if (s.duck && !loop) { const d = duck.gain; d.setTargetAtTime(1 - (1 - s.duck[0]) * clamp(gain), t, 0.03); d.setTargetAtTime(1, t + s.duck[1], 0.22); } return { src, g, t };
  }
  /** plays once. Returns { stop(fade) } */
  function sfx(name, o) { const v = voice(name, o); return { stop(fade = 0.05) { if (!v) return; const t = ctx.currentTime; v.g.gain.setTargetAtTime(0, t, fade / 3); try { v.src.stop(t + fade * 2); } catch { /* over */ } } }; }
  function keepLoops() {
    for (const k in loops) {
      const l = loops[k]; if (l.on && !l.v) { l.v = voice(k, { gain: 0 }, true); if (l.v) l.v.g.gain.setTargetAtTime(l.gain, ctx.currentTime, 0.25); } else if (l.on && l.v) l.v.g.gain.setTargetAtTime(l.gain, ctx.currentTime, 0.12);
      else if (!l.on && l.v) { l.v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.16); try { l.v.src.stop(ctx.currentTime + 1); } catch { /* over */ } l.v = null; }
    }
  }
  /** purr and hum: loop('purr', true, 0.6) starts it or changes its level, loop('purr', false) lets it fade */
  function loop(name, yes, gain = 1) { loops[name] = { v: loops[name]?.v ?? null, on: !!yes, gain }; keepLoops(); }

  // ---- the beat, for the picture
  const bins = new Uint8Array(512), hi = new Float32Array(8).fill(0.5), lo = new Float32Array(8).fill(0.2), bands = new Float32Array(8), out_ = { name: null, time: 0, bpm: 120, bar: 0, phase: 0, level: 0, bands, section: null, live: false }; let seen = -1, heard = null, loudest = 0.35, slow = 0, level = 0;
  function beat() {
    const now = performance.now() / 1000, dt = clamp(now - seen, 0.001, 0.1), b = out_; if (now - seen < 0.004 && heard === song) return b; seen = now; heard = song;      // asked twice in one frame: the same answer
    const playing = song && live?.song === song && on(); b.live = !!playing; b.name = song?.name ?? null;
    if (!song) { level *= Math.exp(-dt * 7); b.level = level; for (let i = 0; i < 8; i++) bands[i] *= Math.exp(-dt * 7); slow = level; b.section = null; return b; }      // the heads stop where they are
    const m = SONGS[song.name]; let t = place(song);
    if (playing) { t = ctx.currentTime - live.t0 - clamp(ctx.outputLatency || ctx.baseLatency || 0, 0, 0.3); if (m.loop && t > 0) t %= m.loop[1]; }           // what the ear hears now, not what the machine is preparing
    const beats = (t * m.bpm) / 60, n = Math.floor(beats), ph = beats - n; b.time = t; b.bpm = m.bpm; b.bar = t < 0 ? 0 : Math.floor(beats / 4) + 1; b.phase = ph; b.section = null; let power = song.name === 'home' ? 0.3 : 0.5;
    if (song.name === 'drop') { b.section = t < 0 ? 'before' : 'full'; for (const k in POWER) if (t >= SECTIONS[k]) b.section = k; power = t < 0 || t > 82 ? 0 : POWER[b.section]; }
    const roll = song.name === 'roll'; if (roll) { b.phase = 0.5; power = t < 3.4 ? 0.12 + 0.6 * (t / 3.4) ** 2 : 0; }                    // nobody nods to a drum roll, everything only gets tighter
    let want = 0;
    if (playing && t >= 0) {
      ear.getByteFrequencyData(bins); const hz = ctx.sampleRate / 1024;
      for (let i = 0; i < 8; i++) {
        const a = Math.max(1, Math.round(EDGES[i] / hz)), z = Math.max(a + 1, Math.round(EDGES[i + 1] / hz)); let s = 0, top = 0; for (let k = a; k < z; k++) { s += bins[k]; if (bins[k] > top) top = bins[k]; } const v = (s / (z - a) * 0.6 + top * 0.4) / 255;
        hi[i] = Math.max(v, hi[i] - dt * 0.05, 0.12); lo[i] = Math.min(v, lo[i] + dt * 0.07); const x = clamp((v - lo[i]) / Math.max(0.07, hi[i] - lo[i])) ** 1.25 * clamp(hi[i] / 0.45, 0.25, 1); bands[i] = x > bands[i] ? bands[i] + (x - bands[i]) * (1 - Math.exp(-dt * 60)) : Math.max(x, bands[i] - dt * 3.4);
      }
      let e = 0; for (let i = 0; i < 6; i++) e += [0.44, 0.22, 0.1, 0.09, 0.08, 0.07][i] * bands[i]; loudest = Math.max(e, loudest - dt * 0.04, 0.2); e = clamp(e / loudest); slow += (e - slow) * (1 - Math.exp(-dt * (e > slow ? 9 : 1.6))); want = roll ? power : (0.55 * slow + 0.45 * e) * (0.45 + 0.55 * power);
    } else if (t >= 0) {                                                    // no sound: a drummer made of arithmetic
      const four = song.name === 'drop' && ['full', 'bigger', 'second'].includes(b.section), kick = Math.exp(-ph * (four ? 5.5 : 3)) * (four ? 1 : n % 2 ? 0.45 : 0.6), off = Math.exp(-(((ph + 0.5) % 1)) * 5), six = Math.floor(beats * 4), s16 = Math.exp(-(beats * 4 - six) * 1.6);
      for (let i = 0; i < 8; i++) { const r = hash(six * 8 + i), x = power * (i < 2 ? kick * (1 - i * 0.15) + 0.12 * r : i < 3 ? 0.25 + 0.6 * off * (0.6 + 0.4 * r) : i < 6 ? 0.18 + 0.75 * r * s16 : (0.55 * off + 0.45 * r * s16) * (four ? 1 : 0.6)); bands[i] = x > bands[i] ? bands[i] + (x - bands[i]) * (1 - Math.exp(-dt * 60)) : Math.max(x, bands[i] - dt * 3.4); }
      want = roll ? power : power * (0.55 + 0.45 * kick);
    }
    level = want > level ? level + (want - level) * (1 - Math.exp(-dt * 50)) : Math.max(want, level - dt * 3.8); b.level = clamp(level); return b;
  }

  function mute(v = true) { quiet = !!v; if (out) out.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, 0.04); if (quiet) clip?.pause(); else if (ctx) { carry(); rouse(); } return quiet; }
  return { fetchAll, wake, ready, get all() { return allIn; }, music, scratch, sfx, loop, beat, mute, get muted() { return quiet; }, get running() { return on(); }, get playing() { return song?.name ?? null; }, sections: SECTIONS, cues: CUES, get context() { return ctx; } };
}
