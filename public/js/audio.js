// Every sound is synthesised at runtime: no samples, nothing to download.
import { clamp, pick, mr } from './util.js';
let C, out, sfx, mus, verb, noiseB, pan = () => 0, vol = () => 1;
const LOUD = 1.25; let hush; // hush: a silent media element, see session()
const F = m => 440 * 2 ** ((m - 69) / 12);
/** The collection. t: seconds, f: pitch, to: pitch multiplier at the end, flap: seconds per flap at the start and the end, wet: bubbles, air: hiss, runs: [start, length] bursts */
export const FARTS = {
  pop: { t: 0.13, f: 135, to: 0.7, flap: [0.014, 0.02] },
  toot: { t: 0.32, f: 165, to: 1.5, flap: [0.012, 0.014] },
  parp: { t: 0.42, f: 105, to: 0.75, flap: [0.018, 0.026] },
  classic: { t: 0.75, f: 88, to: 0.6, flap: [0.018, 0.045], air: 0.4 },
  squeaker: { t: 0.7, f: 270, to: 1.9, flap: [0.011, 0.016], air: 0.15 },
  ripper: { t: 1.0, f: 72, to: 0.85, flap: [0.013, 0.02], air: 0.9 },
  stutter: { t: 1.0, f: 110, to: 0.7, flap: [0.015, 0.02], runs: [[0, 0.09], [0.15, 0.07], [0.28, 0.08], [0.42, 0.06], [0.54, 0.46]] },
  afterthought: { t: 1.35, f: 92, to: 0.7, flap: [0.018, 0.03], runs: [[0, 0.6], [1.15, 0.2]], last: 2.2 },
  motorboat: { t: 1.7, f: 64, to: 0.9, flap: [0.034, 0.05], air: 0.3 },
  juicy: { t: 1.8, f: 78, to: 0.6, flap: [0.022, 0.06], wet: 16, air: 0.5 },
  swamp: { t: 2.5, f: 56, to: 0.75, flap: [0.04, 0.085], wet: 30, air: 0.6 },
  deflate: { t: 2.0, f: 300, to: 0.28, flap: [0.011, 0.05], air: 0.7 },
  saga: { t: 2.9, f: 84, to: 0.5, flap: [0.016, 0.075], wet: 12, air: 0.5, runs: [[0, 0.9], [1.0, 0.35], [1.42, 1.48]] },
};
/** A flapping sawtooth: each flap jumps in pitch and loudness, and flapping slows as the pressure drops. Takes its context so it can also be rendered offline */
export function gasp(X, d, p, nb) {
  const T = X.currentTime + 0.01, L = p.t, runs = p.runs || [[0, L]], o = X.createOscillator(), o2 = X.createOscillator(), a = X.createGain(), lp = X.createBiquadFilter(), bp = X.createBiquadFilter(), g2 = X.createGain(); o.type = 'sawtooth'; o2.type = 'square'; g2.gain.value = 0.35; a.gain.setValueAtTime(0, T);
  runs.forEach(([s, len], n) => { let x = s, open = true; const up = p.last && n === runs.length - 1 && n ? p.last : 1; a.gain.setValueAtTime(0, T + s); while (x < s + len) { const q = x / L, w = p.f * up * (1 + (p.to - 1) * q) * mr(0.88, 1.13); o.frequency.setValueAtTime(w, T + x); o2.frequency.setValueAtTime(w / 2, T + x); a.gain.linearRampToValueAtTime(open ? mr(0.7, 1) : mr(0.04, 0.3), T + x + 0.006); open = !open; x += (p.flap[0] + (p.flap[1] - p.flap[0]) * q) * mr(0.75, 1.3); } a.gain.linearRampToValueAtTime(0, T + Math.max(x, s + len) + 0.012); });
  lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(900 + p.f * 5, T); lp.frequency.linearRampToValueAtTime(420 + p.f * 1.6, T + L); bp.type = 'peaking'; bp.frequency.value = 400 + p.f; bp.gain.value = 9; const e = X.createGain(); e.gain.value = 1.7; const sat = X.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 2.6); sat.curve = cv; sat.oversample = '2x'; /* never too loud: saturate, do not crackle */ o.connect(a); o2.connect(g2).connect(a); a.connect(lp).connect(bp).connect(e).connect(sat).connect(d); for (const n of [o, o2]) { n.start(T); n.stop(T + L + 0.15); }
  if (p.air) { const s = X.createBufferSource(), b = X.createBiquadFilter(), v = X.createGain(), m = X.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = 850; b.Q.value = 0.9; v.gain.value = 0; a.connect(v.gain); m.gain.value = p.air * 0.7; s.connect(b).connect(v).connect(m).connect(d); s.start(T, Math.random()); s.stop(T + L + 0.1); }
  for (let i = 0; i < (p.wet || 0); i++) { const at = T + L * (0.12 + 0.86 * (i + Math.random()) / p.wet), z = X.createOscillator(), v = X.createGain(), f = mr(130, 340), l = mr(0.03, 0.075); z.frequency.setValueAtTime(f, at); z.frequency.exponentialRampToValueAtTime(f * mr(2.2, 4), at + l); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(mr(0.3, 0.7), at + l * 0.3); v.gain.linearRampToValueAtTime(0, at + l); z.connect(v).connect(d); z.start(at); z.stop(at + l + 0.01); }
}
let deck = [], lastFart; const LONG = ['ripper', 'motorboat', 'juicy', 'swamp', 'deflate', 'saga'];
/** Deal from a shuffled deck, so every noise comes round before any repeats; big ones only draw the long, juicy cards */
export function drawFart(big, k) {
  let n; if (big) { do n = pick(LONG); while (n === lastFart); } else { if (!deck.length) { deck = Object.keys(FARTS).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); if (deck[0] === lastFart) deck.push(deck.shift()); } n = deck.shift(); }
  lastFart = n; const p = FARTS[n], st = big ? 1.15 : mr(0.9, 1.12); return { ...p, name: n, t: p.t * st, runs: p.runs?.map(([a, b]) => [a * st, b * st]), f: p.f * mr(0.88, 1.14) / Math.sqrt(k) };
}
export const audio = {
  ready: false, muted: false, musicOn: true, mode: 'park',
  init() {
    this.session(); if (C) { this.wake(); return; }
    C = new (window.AudioContext || window.webkitAudioContext)(); out = C.createGain(); const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; out.connect(comp).connect(C.destination); out.gain.value = this.muted ? 0 : LOUD;
    sfx = C.createGain(); mus = C.createGain(); mus.gain.value = this.musicOn ? 0.75 : 0; sfx.connect(out); mus.connect(out);
    noiseB = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = C.createBuffer(2, C.sampleRate * 1.8, C.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3.2; } verb = C.createConvolver(); verb.buffer = ir; const vg = C.createGain(); vg.gain.value = 0.32; verb.connect(vg).connect(out);
    this.wind = this.loop(420, 0.6, 0.0); this.rush = this.loop(900, 0.4, 0); this.crackle = this.loop(2200, 1.2, 0); this.next = C.currentTime + 0.2; this.step = 0; this.ready = true; this.wake();
    // browsers may start the context suspended, and phones suspend it after calls, locks and app switches: any touch or key brings it back
    for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, () => { if (!this.running && !document.hidden) { this.session(); this.wake(); } }, { capture: true, passive: true });
  },
  get running() { return !!C && C.state === 'running'; },
  wake() { if (C && C.state !== 'running') C.resume().catch(() => { }); },
  /** iPhones treat Web Audio as a ringtone, so the silent switch mutes it. Ask to be treated as media, like a video. */
  session() {
    try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; } } catch { }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform))) return;
    if (!hush) { const n = 4000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); }; w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); hush = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); hush.loop = true; }
    hush.play().catch(() => { });
  },
  sleep(on) { if (on) hush?.pause(); else if (C) { this.session(); this.wake(); } },
  setMuted(m) { this.muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : LOUD, C.currentTime, 0.05); },
  setMusic(m) { this.musicOn = m; if (mus) mus.gain.setTargetAtTime(m ? 0.75 : 0, C.currentTime, 0.1); },
  loop(f, q, g) { const s = C.createBufferSource(); s.buffer = noiseB; s.loop = true; const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const a = C.createGain(); a.gain.value = g; s.connect(b).connect(a).connect(sfx); s.start(); return { a, b }; },
  /** listener helpers supplied by the game: world position -> pan / volume */
  space(p, v) { pan = p; vol = v; },
  dest(pos, g = 1, wet = 0.25) { const v = pos ? vol(pos) : 1; if (v < 0.015) return null; const a = C.createGain(); a.gain.value = g * v; const p = C.createStereoPanner(); p.pan.value = pos ? clamp(pan(pos), -0.85, 0.85) : 0; a.connect(p).connect(sfx); if (wet) { const w = C.createGain(); w.gain.value = wet; p.connect(w).connect(verb); } return a; },
  noise(d, { f = 800, f2, q = 0.8, type = 'lowpass', t = 0.2, g = 0.5, at = 0, a = 0.003 }) { const T = C.currentTime + at, s = C.createBufferSource(); s.buffer = noiseB; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, T); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + t); const e = C.createGain(); e.gain.setValueAtTime(0, T); e.gain.linearRampToValueAtTime(g, T + a); e.gain.exponentialRampToValueAtTime(0.001, T + t); s.connect(b).connect(e).connect(d); s.start(T, Math.random()); s.stop(T + t + 0.02); },
  tone(d, { f = 200, f2, type = 'sine', t = 0.2, g = 0.4, at = 0, a = 0.004, vib = 0, vf = 6, lp }) { const T = C.currentTime + at, o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + t); if (vib) { const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = vf; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(T); l.stop(T + t); } const e = C.createGain(); e.gain.setValueAtTime(0, T); e.gain.linearRampToValueAtTime(g, T + a); e.gain.exponentialRampToValueAtTime(0.001, T + t); let n = o; if (lp) { const b = C.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; o.connect(b); n = b; } n.connect(e).connect(d); o.start(T); o.stop(T + t + 0.02); },
  voice(d, { f, f2 = f, fm, t, g = 0.3, vib = 6, at = 0, type = 'sawtooth' }) { const T = C.currentTime + at, o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); o.frequency.linearRampToValueAtTime(f2, T + t); const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = mr(5, 9); lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(T); l.stop(T + t); const e = C.createGain(); e.gain.setValueAtTime(0, T); e.gain.linearRampToValueAtTime(g, T + Math.min(0.03, t * 0.3)); e.gain.setValueAtTime(g, T + t * 0.6); e.gain.linearRampToValueAtTime(0, T + t); fm.forEach(([a, q, k]) => { const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = a; b.Q.value = q; const h = C.createGain(); h.gain.value = k; o.connect(b).connect(h).connect(e); }); e.connect(d); o.start(T); o.stop(T + t + 0.02); },
  play(n, pos, k = 1) {
    if (!this.ready || this.muted) return; const D = (g = 1, w) => this.dest(pos, g * Math.min(1.4, k), w); let d;
    switch (n) {
      case 'roar': { if (!(d = D(1, 0.7))) return; const T = C.currentTime, len = 1.7, ws = C.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh((i / 256 - 1) * 5); ws.curve = cv; const pre = C.createGain(); pre.gain.setValueAtTime(0, T); pre.gain.linearRampToValueAtTime(0.9, T + 0.12); pre.gain.setValueAtTime(0.9, T + 0.9); pre.gain.linearRampToValueAtTime(0, T + len); for (const [f, dt] of [[62, 0], [93, 7], [125, -9]]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.detune.value = dt; o.frequency.setValueAtTime(f * 0.8, T); o.frequency.linearRampToValueAtTime(f * 1.45, T + 0.3); o.frequency.linearRampToValueAtTime(f * 0.62, T + len); const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = 23; lg.gain.value = f * 0.16; l.connect(lg).connect(o.frequency); l.start(T); l.stop(T + len); o.connect(pre); o.start(T); o.stop(T + len); } const nn = C.createBufferSource(); nn.buffer = noiseB; const ng = C.createGain(); ng.gain.value = 0.5; nn.connect(ng).connect(pre); nn.start(T); nn.stop(T + len); for (const [f, q, g] of [[380, 2, 0.8], [850, 3, 0.55], [2300, 4, 0.16]]) { const b = C.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * 0.7, T); b.frequency.linearRampToValueAtTime(f * 1.25, T + 0.35); b.frequency.linearRampToValueAtTime(f * 0.55, T + len); const g2 = C.createGain(); g2.gain.value = g * 0.8; pre.connect(ws); ws.connect(b).connect(g2).connect(d); } this.tone(d, { f: 48, f2: 30, t: 1.4, g: 0.7 }); break; }
      case 'fart': if (d = D(1.1, 0.18)) { const p = this.gas || FARTS.classic; gasp(C, d, p, noiseB); if (this.musicOn) { const m = mus.gain, T = C.currentTime; m.cancelScheduledValues(T); m.setTargetAtTime(0.12, T, 0.03); m.setTargetAtTime(0.75, T + p.t, 0.25); } } break; // the banjo steps aside
      case 'grunt': if (d = D(0.6, 0.15)) this.voice(d, { f: mr(80, 105), f2: 62, t: 0.24, g: 1.3, vib: 5, fm: [[420, 3, 1], [900, 4, 0.5]] }); break;
      case 'happy': if (d = D(0.6, 0.2)) [0, 0.15, 0.3].forEach((a, i) => this.voice(d, { f: 95 + i * 22, f2: 120 + i * 25, t: 0.15, g: 1.3, vib: 3, at: a, fm: [[500, 3, 1], [1000, 4, 0.5]] })); break;
      case 'scream': if (d = D(0.5, 0.35)) { const f = mr(260, 620); this.voice(d, { f: f, f2: f * mr(1.1, 1.7), t: mr(0.6, 1.2), g: 1, vib: 26, fm: [[900, 4, 1], [1400, 5, 0.8], [2800, 6, 0.4]] }); } break;
      case 'talk': if (d = D(0.35, 0.05)) { const base = k * 0 + (this.pitch || 200); for (let i = 0; i < 6; i++) this.voice(d, { f: base * mr(0.85, 1.25), t: 0.075, g: 1, vib: 2, at: i * 0.085, fm: [[mr(350, 900), 4, 1], [mr(1000, 2200), 6, 0.6]] }); } break;
      case 'step': if (d = D(0.35, 0)) { this.noise(d, { f: 500, f2: 120, t: 0.12, g: 0.7 }); this.tone(d, { f: 75, f2: 38, t: 0.13, g: 0.8 }); } break;
      case 'jump': if (d = D(0.45)) { this.noise(d, { f: 300, f2: 1600, type: 'bandpass', t: 0.28, g: 0.6 }); this.tone(d, { f: 90, f2: 240, t: 0.2, g: 0.35 }); } break;
      case 'mega': if (d = D(0.9, 0.5)) { this.noise(d, { f: 200, f2: 4200, type: 'bandpass', t: 0.75, g: 0.9 }); this.tone(d, { f: 60, f2: 420, t: 0.6, g: 0.4, type: 'triangle' }); this.tone(d, { f: 55, f2: 28, t: 0.5, g: 0.9 }); } break;
      case 'whoosh': if (d = D(0.4)) this.noise(d, { f: 500, f2: 1900, type: 'bandpass', q: 1.5, t: 0.25, g: 0.9 }); break;
      case 'thud': if (d = D(0.7)) { this.tone(d, { f: 95, f2: 32, t: 0.28, g: 0.9 }); this.noise(d, { f: 900, f2: 120, t: 0.2, g: 0.6 }); } break;
      case 'slam': if (d = D(1, 0.7)) { this.tone(d, { f: 85, f2: 22, t: 0.8, g: 1.3 }); this.noise(d, { f: 2200, f2: 70, t: 0.7, g: 1 }); } break;
      case 'metal': if (d = D(0.35, 0.4)) { for (const r of [1, 1.51, 2.27, 3.13]) this.tone(d, { f: mr(210, 240) * r, t: 0.5 / r + 0.1, g: 0.35, type: 'square', lp: 2600 }); this.noise(d, { f: 4000, f2: 700, t: 0.15, g: 0.7 }); } break;
      case 'wood': if (d = D(0.6, 0.2)) { this.tone(d, { f: mr(170, 260), f2: 110, t: 0.11, g: 0.8, type: 'triangle' }); this.noise(d, { f: 1500, type: 'bandpass', q: 2, t: 0.08, g: 0.9 }); } break;
      case 'crack': if (d = D(0.8, 0.4)) { for (let i = 0; i < 7; i++) this.noise(d, { f: mr(700, 2600), type: 'bandpass', q: 1.6, t: 0.07, g: 1, at: i * mr(0.02, 0.06) }); this.noise(d, { f: 900, f2: 200, t: 0.8, g: 0.35, at: 0.25, a: 0.2 }); } break;
      case 'boom': if (d = D(1.3, 0.9)) { this.tone(d, { f: 110, f2: 18, t: 1.4, g: 1.6 }); this.noise(d, { f: 5200, f2: 60, t: 1.5, g: 1.4 }); this.noise(d, { f: 300, f2: 60, t: 2.2, g: 0.6, at: 0.1 }); } break;
      case 'splash': if (d = D(0.7, 0.35)) { this.noise(d, { f: 700, f2: 3200, type: 'bandpass', q: 0.6, t: 0.55, g: 1, a: 0.03 }); this.noise(d, { f: 400, t: 0.35, g: 0.7 }); for (let i = 0; i < 5; i++) this.tone(d, { f: mr(500, 900), f2: mr(1000, 1700), t: 0.07, g: 0.14, at: 0.25 + i * 0.09 }); } break;
      case 'boing': if (d = D(0.7, 0.2)) this.tone(d, { f: 130, f2: 520, t: 0.55, g: 0.7, vib: 50, vf: 17, type: 'triangle' }); break;
      case 'eat': if (d = D(0.6, 0)) { for (let i = 0; i < 3; i++) this.noise(d, { f: mr(1100, 1900), type: 'bandpass', q: 2.5, t: 0.08, g: 1, at: i * 0.11 }); this.voice(d, { f: 110, f2: 70, t: 0.3, g: 0.8, at: 0.38, fm: [[300, 3, 1]] }); } break;
      case 'coin': if (d = D(0.35, 0.3)) [0, 1, 2].forEach(i => this.tone(d, { f: F([76, 83, 88][i]), t: 0.3, g: 0.4, at: i * 0.07, type: 'triangle' })); break;
      case 'tick': if (d = D(0.25, 0)) this.tone(d, { f: 1250, t: 0.05, g: 0.5, type: 'square', lp: 3000 }); break;
      case 'ui': if (d = D(0.25, 0)) this.tone(d, { f: 520, f2: 780, t: 0.08, g: 0.5, type: 'triangle' }); break;
      case 'good': if (d = D(0.4, 0.1)) this.tone(d, { f: F(72 + (this.gn = ((this.gn || 0) + 2) % 13)), t: 0.18, g: 0.5, type: 'square', lp: 2400 }); break;
      case 'bad': if (d = D(0.4, 0)) this.tone(d, { f: 160, f2: 95, t: 0.25, g: 0.6, type: 'sawtooth', lp: 900 }); break;
      case 'win': if (d = D(0.5, 0.5)) [[60, 0], [64, 0.12], [67, 0.24], [72, 0.36], [67, 0.5], [72, 0.62], [76, 0.62], [79, 0.62]].forEach(([m, a]) => { this.tone(d, { f: F(m), t: 0.5, g: 0.32, at: a, type: 'sawtooth', lp: 2200 }); this.tone(d, { f: F(m + 12), t: 0.4, g: 0.12, at: a, type: 'square', lp: 3000 }); }); break;
      case 'lose': if (d = D(0.5, 0.3)) [[58, 0], [57, 0.32], [56, 0.64], [55, 0.96]].forEach(([m, a], i) => this.tone(d, { f: F(m), t: i === 3 ? 1.2 : 0.3, g: 0.4, at: a, type: 'sawtooth', lp: 900, vib: i === 3 ? 7 : 0 })); break;
      case 'shutter': if (d = D(0.5, 0.05)) { this.noise(d, { f: 3500, type: 'highpass', t: 0.035, g: 0.9 }); this.noise(d, { f: 2500, type: 'highpass', t: 0.05, g: 0.8, at: 0.075 }); } break;
      case 'quack': if (d = D(0.5, 0.15)) [0, 0.17].forEach(a => this.voice(d, { f: 330, f2: 230, t: 0.13, g: 1.2, at: a, vib: 12, fm: [[1100, 6, 1], [1900, 6, 0.7]] })); break;
      case 'baa': if (d = D(0.6, 0.2)) this.voice(d, { f: 300, f2: 250, t: 0.8, g: 1.1, vib: 40, fm: [[750, 4, 1], [1700, 5, 0.6]] }); break;
      case 'growl': if (d = D(0.6, 0.2)) this.voice(d, { f: 75, f2: 60, t: 0.7, g: 1.4, vib: 18, fm: [[300, 2, 1], [700, 3, 0.5]] }); break;
      case 'squeak': if (d = D(0.35, 0.1)) [0, 0.1].forEach(a => this.tone(d, { f: 1300, f2: 2100, t: 0.08, g: 0.4, at: a, type: 'triangle' })); break;
      case 'chirp': if (d = D(0.12, 0.6)) { const f = mr(2300, 4200), n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) this.tone(d, { f: f * mr(0.9, 1.1), f2: f * mr(1.1, 1.5), t: 0.07, g: 0.5, at: i * 0.1 }); } break;
      case 'cricket': if (d = D(0.05, 0.2)) for (let i = 0; i < 4; i++) this.tone(d, { f: 4300, t: 0.035, g: 0.7, at: i * 0.05, type: 'triangle' }); break;
      case 'swish': if (d = D(0.6, 0.2)) this.noise(d, { f: 5000, f2: 1800, type: 'bandpass', t: 0.28, g: 1 }); break;
      case 'cheer': if (d = D(0.5, 0.5)) { this.noise(d, { f: 1500, type: 'bandpass', q: 0.7, t: 1.5, g: 0.6, a: 0.25 }); for (let i = 0; i < 5; i++) this.voice(d, { f: mr(250, 480), f2: mr(350, 600), t: mr(0.5, 1), g: 0.3, at: mr(0, 0.35), vib: 14, fm: [[900, 4, 1], [1500, 5, 0.6]] }); } break;
      case 'ufo': if (d = D(0.4, 0.6)) this.tone(d, { f: 340, f2: 620, t: 2.4, g: 0.45, vib: 60, vf: 6 }); break;
      case 'heart': if (d = D(0.45, 0.4)) [[72, 0], [76, 0.1], [79, 0.2], [84, 0.32]].forEach(([m, a]) => this.tone(d, { f: F(m), t: 0.5, g: 0.35, at: a })); break;
      case 'power': if (d = D(0.6, 0.4)) for (let i = 0; i < 8; i++) this.tone(d, { f: F(48 + i * 3), t: 0.14, g: 0.35, at: i * 0.06, type: 'square', lp: 1800 }); break;
    }
  },
  // Karplus-Strong plucked string, cached per note
  pluck(m, at, g, bright = 0.5, decay = 0.994) { const k = m + '|' + bright; this.pc ??= {}; if (!this.pc[k]) { const sr = C.sampleRate, n = Math.round(sr / F(m)), L = sr * 1.3 | 0, b = C.createBuffer(1, L, sr), d = b.getChannelData(0), r = new Float32Array(n); let pv = 0; for (let i = 0; i < n; i++) { pv = pv * (1 - bright) + (Math.random() * 2 - 1) * bright; r[i] = pv; } for (let i = 0; i < L; i++) { const j = i % n, v = r[j]; d[i] = v; r[j] = (v + r[(j + 1) % n]) * 0.5 * decay; } this.pc[k] = b; } const s = C.createBufferSource(); s.buffer = this.pc[k]; const a = C.createGain(); a.gain.value = g; s.connect(a).connect(mus); s.start(at); },
  kick(at, g = 0.9) { const o = C.createOscillator(), e = C.createGain(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12); e.gain.setValueAtTime(g, at); e.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(e).connect(mus); o.start(at); o.stop(at + 0.25); },
  hat(at, g, t = 0.04, f = 7000) { const s = C.createBufferSource(); s.buffer = noiseB; const b = C.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = f; const e = C.createGain(); e.gain.setValueAtTime(g, at); e.gain.exponentialRampToValueAtTime(0.001, at + t); s.connect(b).connect(e).connect(mus); s.start(at, Math.random()); s.stop(at + t + 0.01); },
  syn(m, at, t, g, type, lp) { const o = C.createOscillator(), b = C.createBiquadFilter(), e = C.createGain(); o.type = type; o.frequency.value = F(m); b.type = 'lowpass'; b.Q.value = 5; b.frequency.setValueAtTime(lp, at); b.frequency.exponentialRampToValueAtTime(lp * 0.3, at + t); e.gain.setValueAtTime(g, at); e.gain.setValueAtTime(g, at + t * 0.6); e.gain.linearRampToValueAtTime(0, at + t); o.connect(b).connect(e).connect(mus); o.start(at); o.stop(at + t); },
  get bpm() { return this.mode === 'disco' ? 116 : this.mode === 'mission' ? 138 : 104; },
  setMode(m) { if (m !== this.mode) { this.mode = m; if (C) { this.step = 0; this.next = C.currentTime + 0.05; this.t0 = this.next; } } },
  beat() { return C && this.t0 ? (C.currentTime - this.t0) * this.bpm / 60 : 0; },
  update(dt, S) {
    if (!this.ready) return; const n = C.currentTime; this.wind.a.gain.setTargetAtTime(0.012 + S.alt * 0.06, n, 0.3); this.rush.a.gain.setTargetAtTime(clamp((S.speed - 12) / 45) * 0.32, n, 0.08); this.rush.b.frequency.setTargetAtTime(500 + S.speed * 26, n, 0.1); this.crackle.a.gain.setTargetAtTime(S.fire * (Math.random() < 0.3 ? 0.13 : 0.015), n, 0.012);
    if (Math.random() < dt * (S.night > 0.5 ? 2 : 0.45)) this.play(S.night > 0.5 ? 'cricket' : 'chirp');
    const six = 60 / this.bpm / 4; if (this.next < n - 0.5) this.next = n + 0.05; while (this.next < n + 0.14) { this.seq(this.step++, this.next, six); this.next += six; }
  },
  seq(s, t, x) {
    if (!this.musicOn || this.muted) return; const i = s % 16, bar = (s / 16 | 0);
    if (this.mode === 'disco') {
      const R = [45, 45, 41, 43][bar % 4], ch = [[0, 3, 7, 10], [0, 3, 7, 10], [0, 4, 7, 11], [0, 4, 7, 10]][bar % 4]; if (i % 4 === 0) this.kick(t); if (i % 8 === 4) { this.hat(t, 0.55, 0.16, 1800); } if (i % 4 === 2) this.hat(t, 0.3, 0.12); else this.hat(t, 0.1); const bl = [0, -1, 12, -1, 0, 12, -1, 10, 0, -1, 12, 7, -1, 12, 10, 12][i]; if (bl >= 0) this.syn(R - 12 + bl, t, x * 0.95, 0.5, 'sawtooth', 1100); if ([2, 3, 6, 10, 11, 14].includes(i)) ch.forEach(c => this.syn(R + 24 + c, t, x * 0.55, 0.055, 'square', 3000)); if (bar % 8 > 3) { const l = [12, -1, 15, -1, 17, 15, -1, 12, -1, 10, 12, -1, 15, -1, 19, 17][i]; if (l > 0) this.syn(57 + l, t, x * 1.2, 0.12, 'sawtooth', 2600); } return;
    }
    // banjo rolls over a loping bass: G C G D / G Em C D
    const prog = [43, 48, 43, 50, 43, 40, 48, 50], root = prog[bar % 8], min = root === 40, hot = this.mode === 'mission', tri = min ? [0, 3, 7, 12, 15] : [0, 4, 7, 12, 16], roll = [[0, 2, 3, 1, 4, 2, 3, 1], [3, 1, 4, 2, 3, 0, 4, 2]][(bar >> 1) % 2], up = root < 45 ? 24 : 12;
    if (i % 2 === 0 || hot) { const k = tri[roll[(hot ? i : i / 2) % 8]]; if (Math.random() > (hot ? 0.06 : 0.12)) this.pluck(root + up + k, t + mr(0, 0.006), (i % 4 === 0 ? 0.42 : 0.28) * (hot ? 0.9 : 0.8), 0.72); }
    if (i % 8 === 0) this.pluck(root - (i ? 5 : 0), t, 0.75, 0.22, 0.997); if (i % 8 === 4) { tri.slice(0, 3).forEach(c => this.pluck(root + 12 + c, t, 0.13, 0.5, 0.96)); this.hat(t, hot ? 0.22 : 0.09, 0.07, 3000); } if (hot) { if (i % 4 === 0) this.kick(t, 0.5); this.hat(t, i % 2 ? 0.07 : 0.03); }
    if (bar % 16 > 7 && !hot) { const sc = [0, 2, 4, 7, 9, 12, 14, 16], mel = [7, -1, -1, 5, -1, 4, -1, -1, 2, -1, 4, -1, 5, -1, -1, -1][(i + bar * 5) % 16]; if (mel >= 0) this.syn(67 + sc[(mel + bar) % 8], t, x * 1.8, 0.055, 'triangle', 2600); }
  },
};
