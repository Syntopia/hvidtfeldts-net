// The music. Nothing is recorded and nothing repeats exactly, but it is composed: every place has a theme of its own (a scale, an
// instrument, a melody, a rhythm), and each theme moves through an arc of a few minutes: still, gathering, in bloom, letting go.
//  - Chords: a chain that prefers strong root movement, bent at every step towards the tension the arc asks for (after Prechtl and others 2014).
//    How tense a chord is follows from its tuning: the simpler the ratios between its notes, the calmer it is.
//  - Between chords the voices move as little as they can, and a note two chords share is simply held.
//  - Loops: single notes that come round at lengths that do not fit each other, as on Eno's Music for Airports, so they keep meeting anew.
//  - Movement: one slow curve for each theme (`move`: a Lorenz orbit, a folding, steps…) leans on all its filters
//    and effects at once, so that they shift together, as one thing. Everything runs through a tape that is never quite steady.
//  - Melody: each theme's own phrase, first in part, then whole, then answered, then slowed; how it is varied comes from the mathematics on show.
const R = Math.random, pick = (a) => a[R() * a.length | 0], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const S = { // seven just intervals each
  shur: [[1, 1], [13, 12], [6, 5], [4, 3], [3, 2], [13, 8], [9, 5]], ionian: [[1, 1], [9, 8], [5, 4], [4, 3], [3, 2], [5, 3], [15, 8]], lydian: [[1, 1], [9, 8], [5, 4], [45, 32], [3, 2], [5, 3], [15, 8]],
  dorian: [[1, 1], [9, 8], [6, 5], [4, 3], [3, 2], [5, 3], [9, 5]], aeolian: [[1, 1], [9, 8], [6, 5], [4, 3], [3, 2], [8, 5], [9, 5]], phrygian: [[1, 1], [16, 15], [6, 5], [4, 3], [3, 2], [8, 5], [9, 5]],
  overtone: [[1, 1], [9, 8], [5, 4], [11, 8], [3, 2], [13, 8], [7, 4]], seven: [[1, 1], [9, 8], [7, 6], [4, 3], [3, 2], [14, 9], [7, 4]], mixo: [[1, 1], [9, 8], [5, 4], [4, 3], [3, 2], [5, 3], [7, 4]],
};
// struck and plucked: [times the pitch, loudness, seconds to die away]
const HIT = { // whole or nearly whole overtones throughout: what rings between them is what makes a sound of tin
  felt: [[.9993, .6, 2.6], [1.0007, .6, 2.2], [2.003, .30, 1.2], [3.008, .12, .7], [4.02, .05, .4], [.5, .25, .16]], // a piano with cloth between hammer and string
  glass: [[1, 1, 3.6], [2.001, .16, 2.4], [3.002, .05, 1.4]], bell: [[.5, .45, 5], [1, 1, 4], [2.002, .22, 2], [3.004, .06, 1]], wood: [[1, 1, .9], [3.0, .12, .2], [.5, .3, .25]],
  pluck: [[1, 1, 2], [2, .45, 1.2], [3, .22, .7], [4, .10, .45], [5, .05, .3]], harp: [[1, 1, 2.8], [2, .30, 1.6], [3, .14, .9], [4, .05, .5]], gong: [[.5, .5, 7], [1, 1, 6], [1.498, .35, 4.5], [2.01, .22, 3]],
};
const RISE = { felt: .012, glass: .24, bell: .05, wood: .006, pluck: .006, harp: .010, gong: .09 }; // seconds to full; the glass is stroked, not struck
const PHI = 1.618034, fib = (n) => { let s = 'L'; while (s.length < n) s = [...s].map(c => c === 'L' ? 'LS' : 'L').join(''); return [...s.slice(0, n)].map(c => c === 'L' ? PHI : 1); };
const lorenz = (() => { let x = 1, y = 1, z = 20; return () => { for (let i = 0; i < 22; i++) { const h = .008, a = 10 * (y - x), b = x * (28 - z) - y, c = x * y - 8 / 3 * z; x += a * h; y += b * h; z += c * h; } return Math.round(x / 3); }; })();
const rot = (m, k) => m.map((n, i) => [m[(i + k) % m.length][0], n[1]]);
// m: the melody as [step of the scale, length in beats]; beat in seconds; loops: their lengths in seconds; vary(m, k): its k-th telling
export const THEMES = {
  clearing: { fx: 'drift', move: 'breath', tape: 1, scale: 'shur', hit: 'felt', pad: 'choir', beat: 1.05, m: [[4, 2], [5, 1], [4, 1], [2, 2], [1, 1], [0, 4]], loops: [19.7, 23.6, 31.8, 27.1], oct: 1, space: 1.5, pads: .8 },
  'structure-synth': { gain: 0.63, fx: 'pan', move: 'nested', tape: .6, scale: 'mixo', hit: 'wood', pad: 'air', beat: .42, m: [[0, 1], [2, 1], [4, 1], [2, 1]], loops: [11.3, 13.9, 17.2, 21.1], oct: 2, vary: (m, k) => { const a = m.map(([d]) => d); let s = [0]; for (let i = 0; i < 1 + k % 2; i++) s = s.flatMap(r => a.map(d => r + d)); return s.slice(0, 16).map((d, i) => [d, i % 4 === 3 ? 2 : 1]); } }, // a rule applied to its own result
  fragmentarium: { gain: 1.4, fx: 'comb', move: 'fold', tape: 1.2, scale: 'phrygian', hit: 'gong', pad: 'bow', beat: .95, m: [[0, 2], [1, 1], [4, 2], [3, 1], [2, 3]], loops: [23.3, 29.9, 37.1], oct: 1, vary: (m) => [...m, ...[...m].reverse().slice(1)], space: 1.2 }, // folded about its middle
  mandelbulb: { fx: 'phase', move: 'breath', tape: .8, scale: 'aeolian', hit: 'bell', pad: 'choir', beat: .55, m: [[0, 1], [4, 1], [7, 1], [9, 1], [8, 1], [7, 1], [4, 1], [2, 3]], loops: [16.1, 21.7, 25.8, 33.4], oct: 1 }, // eight notes for the eighth power
  'quaternion-julia': { gain: 0.9, fx: 'phase', move: 'turn', tape: 1, swell: 1, scale: 'lydian', hit: 'glass', pad: 'air', beat: .8, m: [[0, 2], [3, 1], [4, 1], [6, 2]], loops: [17.9, 22.3, 28.7, 35.2], oct: 2, vary: rot }, // four notes, turned round
  polytopes: { gain: 0.8, fx: 'pan', move: 'turn', tape: .7, scale: 'dorian', hit: 'harp', pad: 'bow', beat: .5, m: [[0, 1], [4, 1], [8, 1], [9, 1], [6, 1], [2, 1], [4, 3]], loops: [14.2, 19.1, 26.3, 31.7], oct: 1, vary: (m, k) => m.map(([d, l]) => [k % 3 === 1 ? 8 - d : d, l]) }, // seen from the other side
  knots: { gain: 2, fx: 'vowel', move: 'turn', tape: .9, scale: 'dorian', hit: 'harp', pad: 'reed', beat: .6, m: [[0, 2], [2, 1], [1, 1], [4, 2], [3, 1], [2, 1], [0, 2]], loops: [20.9, 26.2, 32.5], oct: 1, canon: 3 }, // one strand crossing itself three times
  'reaction-diffusion': { gain: 0.9, fx: 'comb', move: 'nested', tape: 1, grains: 1, scale: 'seven', hit: 'pluck', pad: 'choir', beat: .36, m: [[0, 1], [0, 1], [2, 1], [0, 2], [3, 1], [2, 1]], loops: [9.7, 12.4, 15.8, 19.9], oct: 2, vary: (m, k) => m.flatMap(([d, l]) => R() < .12 + .1 * (k % 4) ? [[d, l / 2], [d + 1, l / 2]] : [[d, l]]), air: 'bubble' }, // spots that divide
  attractors: { gain: 1.2, fx: 'sweep', move: 'lorenz', tape: 1.3, scale: 'aeolian', hit: 'pluck', pad: 'bow', beat: .33, m: [[0, 1]], loops: [16.6, 20.3, 27.7], oct: 2, vary: () => Array.from({ length: 11 }, (_, i) => [lorenz(), i === 10 ? 4 : i % 4 === 3 ? 2 : 1]) }, // the melody is the orbit itself
  physarum: { gain: 1.8, fx: 'pulse', move: 'breath', tape: 1, scale: 'mixo', hit: 'wood', pad: 'reed', beat: .48, m: [[0, 1], [0, 1], [4, 1], [0, 1], [3, 1], [2, 2]], loops: [7.3, 9.1, 11.9, 15.7], oct: 1, vary: (m, k) => m.slice(0, 3 + k % 4), air: 'bubble' }, // feeling its way, a step further each time
  'platonic-solids': { gain: 0.85, fx: 'drift', move: 'breath', tape: .6, swell: 1, scale: 'ionian', hit: 'bell', pad: 'choir', beat: .75, m: [[0, 1], [2, 1], [4, 1], [7, 1], [4, 1], [9, 3]], loops: [12, 16, 20], oct: 1 }, // three, four and five: they meet once a round
  kifs: { gain: 1.4, fx: 'comb', move: 'fold', tape: 1.1, grains: 1, scale: 'dorian', hit: 'felt', pad: 'reed', beat: .7, m: [[0, 1], [2, 1], [3, 1], [6, 2]], loops: [17.3, 22.9, 29.4], oct: 1, vary: (m, k) => { const f = [...m, ...[...m].reverse()]; return k % 2 ? f.map(([d, l]) => [d + (R() < .3 ? (R() < .5 ? -1 : 1) : 0), l * (R() < .25 ? 1.5 : 1)]) : f; } }, // folded about its middle; every other time a little noise gets in
  'pseudo-kleinian': { gain: 1.2, fx: 'phase', move: 'nested', tape: 1.2, swell: 1, scale: 'aeolian', hit: 'felt', pad: 'choir', beat: .9, m: [[0, 2], [4, 1], [3, 1], [7, 3]], loops: [19.4, 25.1, 33.7], oct: 1, space: 1.5, vary: (m, k) => k % 3 === 2 ? m.map(([d, l]) => [7 - d, l]) : m }, // turned inside out now and then, as by the sphere
};
const ARC = [['still', .22], ['gather', .30], ['bloom', .28], ['fade', .20]];

// the curves, from 0 to 1; t in seconds
const TAU = Math.PI * 2, wave = (x) => .5 + .5 * Math.sin(TAU * x), FIB = fib(89);
const MOVES = {
  breath: () => (t) => .62 * wave(t / 23) + .38 * wave(t / 14.3 + .3), turn: () => (t) => wave(t / 17), steps: () => (t) => FIB[Math.floor(t / .75) % 89] > 1 ? .78 : .2,
  fold: () => (t) => { let x = (t / 31) % 1 * 4 - 2; for (let i = 0; i < 3; i++) { if (x > 1) x = 2 - x; if (x < -1) x = -2 - x; x = x * 1.7 - .3; } return clamp(.5 + x * .25); }, // the box fold, three times over
  nested: () => (t) => clamp(.5 + .27 * Math.sin(t / 5) + .14 * Math.sin(t / 5 * 2.7) + .08 * Math.sin(t / 5 * 7.3)), // ripples on ripples
  shrink: () => (t) => { const q = (t / 26) % 1; return wave(-Math.log2(1 - q * .985) * .9 - .25); }, // each swing shorter than the last
  lorenz: () => { let x = 1, y = 1, z = 20; return () => { for (let i = 0; i < 6; i++) { const h = .008, a = 10 * (y - x), b = x * (28 - z) - y, e = x * y - 8 / 3 * z; x += a * h; y += b * h; z += e * h; } return clamp(.5 + x / 40); }; },
};

class Player {
  constructor(m, id, root, t) {
    const T = this.T = THEMES[id] || THEMES.clearing, c = m.c; this.m = m; this.id = id; this.root = root; this.home = id === 'clearing'; this.scale = S[T.scale]; this.told = 0; this.round = -1; this.voices = [];
    this.bus = c.createGain(); this.bus.gain.setValueAtTime(0, t); this.bus.gain.linearRampToValueAtTime(T.gain || 1, t + 1.5); this.bus.connect(m.in); this.always = [];
    // the tape: a short delay whose length wanders, which bends the pitch by a hair: slow wow, quick flutter
    const tape = this.tape = c.createDelay(1); tape.delayTime.value = .03; tape.connect(this.bus); for (const [f, a] of [[.31, .0016], [.83, .0005], [6.1, .00004]]) this.lfo(f, a * (T.tape || 1), tape.delayTime, t);
    this.mix = c.createGain(); this.lean = c.createConstantSource(); this.lean.offset.setValueAtTime(.5, t); this.lean.start(t); this.always.push(this.lean); this.curve = MOVES[T.move](); this.effect(T.fx, t);
    this.warm = c.createBiquadFilter(); this.warm.type = 'lowpass'; this.warm.Q.value = .4; this.warm.frequency.setValueAtTime(500, t); this.warm.Q.value = 2.2; this.to(this.warm.detune, 1500, -750); this.warm.connect(this.mix);
    for (const [d, f, pan] of [[.011, .37, -.8], [.017, .29, .8], [.023, .43, 0]]) { const l = c.createDelay(.1), g = c.createGain(), p = c.createStereoPanner(); l.delayTime.value = d; this.lfo(f, .0022, l.delayTime, t); g.gain.value = .45; p.pan.value = pan; this.warm.connect(l).connect(g).connect(p).connect(this.mix); } // the pad as an ensemble
    this.chords = []; for (let r = 0; r < 7; r++) for (const s of [[0, 2, 4], [0, 1, 4], [0, 3, 4]]) { const d = s.map(k => (r + k) % 7); this.chords.push({ r, d, x: this.strain(d) }); }
    const by = [...this.chords].sort((a, b) => a.x - b.x); by.forEach((h, i) => h.x = i / (by.length - 1)); this.now = by[0]; // from the calmest, 0, to the tensest, 1
    this.begin(t, this.home ? 0 : .20); this.at = { chord: t + .3, tell: t + (this.home ? 7 : 2.2), move: t, loop: T.loops.map((L, i) => t + 4 + L * (.15 + .7 * ((i * PHI) % 1))), air: t + 5 };
  }
  lfo(f, a, to, t) { const c = this.m.c, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(to); o.start(t); this.always.push(o); return o; }
  to(param, by, base = 0) { const g = this.m.c.createGain(); g.gain.value = by; this.lean.connect(g).connect(param); param.value += base; } // let the theme's curve lean on something
  // each theme's own effect, between the instruments and the tape
  effect(kind, t) {
    const c = this.m.c, A = this.mix, Z = this.tape, gain = (v) => { const g = c.createGain(); g.gain.value = v; return g; }, filt = (type, f, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    if (kind === 'phase') { let x = A, first; const fb = gain(.35); for (const f of [260, 480, 900, 1700]) { const a = filt('allpass', f, .6); this.to(a.detune, 3000, -1500); x.connect(a); first ||= a; x = a; } const w = c.createDelay(.1); w.delayTime.value = .004; x.connect(w).connect(fb).connect(first); A.connect(gain(.72)).connect(Z); const g = gain(.62); x.connect(g).connect(Z); }
    else if (kind === 'comb') { const d = c.createDelay(.1), fb = gain(.62), damp = filt('lowpass', 2600, .3), g = gain(.42); d.delayTime.value = .0045; this.to(d.delayTime, .009); A.connect(d); d.connect(damp).connect(fb).connect(d); d.connect(g).connect(Z); A.connect(gain(.8)).connect(Z); } // a metal box
    else if (kind === 'vowel') { A.connect(gain(.55)).connect(Z); for (const [f, by, q, v] of [[380, 1100, 5, 1.0], [980, 1300, 7, .7], [2500, -500, 8, .35]]) { const b = filt('bandpass', f, q), g = gain(v); this.to(b.detune, by); A.connect(b).connect(g).connect(Z); } } // "oo" to "ah"
    else if (kind === 'ring') { const r = gain(0), g = gain(0); this.lfo(this.root * 3, 1, r.gain, t); this.to(g.gain, .34); A.connect(r).connect(g).connect(Z); A.connect(gain(.9)).connect(Z); }
    else if (kind === 'sweep') { const b = filt('lowpass', 750, 5); this.to(b.detune, 3600, -1500); A.connect(b).connect(gain(.8)).connect(Z); A.connect(gain(.35)).connect(Z); } // the orbit plays the filter
    else if (kind === 'pulse') { const g = gain(.68), k = 1 / (this.T.beat * 4); this.lfo(k, .30, g.gain, t); A.connect(g).connect(Z); } // sap going to and fro
    else if (kind === 'pan') { const p = c.createStereoPanner(), b = filt('peaking', 700, 1.2); b.gain.value = 7; this.to(b.detune, 2600, -1300); this.lfo(1 / (this.T.beat * 12), .55, p.pan, t); A.connect(b).connect(p).connect(Z); }
    else { const b = filt('peaking', 520, 1.4); b.gain.value = 6; this.to(b.detune, 2400, -1000); A.connect(b).connect(Z); }
  }
  // time run backwards: a note that grows out of nothing and is cut off where the next thing begins
  swell(f, t, d, g) { const c = this.m.c, o = c.createOscillator(), o2 = c.createOscillator(), b = c.createBiquadFilter(), h = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 2.003; b.type = 'lowpass'; b.Q.value = 3; b.frequency.setValueAtTime(180, t); b.frequency.exponentialRampToValueAtTime(2400, t + d); h.gain.setValueAtTime(.0004, t); h.gain.exponentialRampToValueAtTime(.030 * g, t + d); h.gain.linearRampToValueAtTime(0, t + d + .06); o.connect(b); o2.connect(b); b.connect(h).connect(this.mix); for (const q of [o, o2]) { q.start(t); q.stop(t + d + .1); } o.onended = () => h.disconnect(); }
  // time taken apart: a note scattered into grains that hurry together or fall asunder
  grains(f, t, g) { const n = 14 + R() * 12 | 0, out = R() < .5, d = 2.5 + R() * 2.5; for (let i = 0; i < n; i++) { const q = i / (n - 1), u = t + d * (out ? q ** 2.2 : 1 - (1 - q) ** 2.2), c = this.m.c, o = c.createOscillator(), h = c.createGain(), p = c.createStereoPanner(), l = .05 + .10 * R(); o.frequency.value = f * pick([1, 1, 2, 1.5]) * (1 + (R() - .5) * .006); p.pan.value = (R() * 2 - 1) * .9; h.gain.setValueAtTime(0, u); h.gain.linearRampToValueAtTime(.016 * g * Math.sin(Math.PI * (.12 + q * .76)), u + l * .4); h.gain.linearRampToValueAtTime(0, u + l); o.connect(h).connect(p); p.connect(this.mix); p.connect(this.m.echo); o.start(u); o.stop(u + l + .02); o.onended = () => p.disconnect(); } }
  // the complexity of all the intervals in a chord, the held root included
  strain(d) { const h = [[1, 1], ...d.map(k => this.scale[k])]; let s = 0; const g = (a, b) => b ? g(b, a % b) : a; for (let i = 0; i < h.length; i++) for (let j = 0; j < i; j++) { let n = h[i][0] * h[j][1], q = h[i][1] * h[j][0]; const k = g(n, q); n /= k; q /= k; while (q % 2 === 0) q /= 2; while (n % 2 === 0) n /= 2; s += Math.log2(n * q); } return s; }
  begin(t, from = 0) { this.round++; this.len = 165 + R() * 60; this.t0 = t - from * this.len; this.rest = pick(['loops', 'pads', '', '']); // now and then a layer sits a round out
    this.lift = this.round % 4 === 1 ? 4 / 3 : 1; } // a journey to the fourth and home again: A B A C
  arc(t) { // where in the arc, how much is going on, and how much tension is wanted
    let p = (t - this.t0) / this.len; if (p >= 1) { this.begin(t); p = 0; } let a = 0, name, q; for (const [n, w] of ARC) { name = n; q = (p - a) / w; if (p < a + w) break; a += w; }
    const s = q * q * (3 - 2 * q); return { name, q, full: name === 'still' ? .12 : name === 'gather' ? mix(.15, .8, s) : name === 'bloom' ? mix(.8, 1, Math.sin(q * Math.PI)) : mix(.8, .05, s), pull: name === 'still' ? .05 : name === 'gather' ? mix(.15, .6, s) : name === 'bloom' ? mix(.6, .9, Math.sin(Math.min(1, q * 1.3) * Math.PI)) : mix(.4, 0, s) };
  }
  hz(d, oct = 0) { const k = Math.floor(d / 7), [n, q] = this.scale[((d % 7) + 7) % 7]; return this.root * this.lift * n / q * 2 ** (k + oct); }
  chord(t, A) {
    const o = this.now; let sum = 0; const w = this.chords.map(h => { const up = (h.r - o.r + 7) % 7, step = up === 3 || up === 4 || up === 5 ? (up === 4 ? 1.1 : 1) : up === 0 ? .3 : up === 2 ? .9 : .6, common = h.d.filter(d => o.d.includes(d)).length; const v = h === o ? 0 : step * Math.exp(-(((h.x - A.pull) / .16) ** 2)) * (.5 + common * .5); sum += v; return v; });
    if (A.name === 'fade' && A.q > .7) this.now = this.chords.find(h => h.x === 0); else if (sum > 1e-6) { let r = R() * sum; this.now = this.chords[w.findIndex(v => (r -= v) <= 0)] || o; }
    const sit = this.T.pad === 'bow' ? 1.9 : 2.2, want = this.now.d.map(d => this.hz(d)), old = this.voices.map(v => v.f), start = [sit, sit * 1.4, sit * 1.95].map(k => 110 * k), from = old.length ? old : start; let best = null;
    for (const [a, b, e] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) { const f = [want[a], want[b], want[e]].map((x, i) => { let y = x; const goal = Math.sqrt(from[i] * start[i]); while (y < goal / Math.SQRT2) y *= 2; while (y > goal * Math.SQRT2) y /= 2; return y; }), cost = f.reduce((s, y, i) => s + Math.abs(Math.log2(y / from[i])) + (i && y < f[i - 1] * 1.08 ? 2 : 0), 0); if (!best || cost < best.cost) best = { f, cost }; }
    const loud = this.rest === 'pads' && A.name !== 'bloom' ? .35 : 1, g = loud * mix(.35, 1, A.full) * (this.T.pads || 1), quiet = A.name === 'fade' && A.q > .75; // before a new round, a real silence
    this.voices = best.f.map((f, i) => { const v = this.voices[i]; if (v && !quiet && Math.abs(v.f / f - 1) < 1e-4) { v.level(t, g); return v; } v?.end(t); return quiet ? null : this.hold(f, t + i * .35, g, (i - 1) * .55); }).filter(Boolean); if (this.voices.length < 3) { this.voices.forEach(v => v.end(t)); this.voices = []; }
    this.warm.frequency.setTargetAtTime(mix(480, 2300, A.full ** 1.3), t, 5);
  }
  // a long note of the pad
  hold(f, t, g, pan) {
    const c = this.m.c, out = c.createGain(), p = c.createStereoPanner(), kind = this.T.pad, os = []; p.pan.value = pan; out.gain.setValueAtTime(0, t); out.gain.setTargetAtTime(g, t, 1.9); out.connect(p).connect(this.warm);
    const osc = (type, k, a, det = 0, to = out) => { const o = c.createOscillator(), h = c.createGain(); o.type = type; o.frequency.value = f * k; o.detune.value = det; h.gain.value = a; o.connect(h).connect(to); o.start(t); os.push(o); };
    if (kind === 'bow') { osc('sawtooth', 1, .020, -5); osc('sawtooth', 1, .020, 6); osc('sine', 1, .030); } else if (kind === 'reed') { osc('square', 1, .013, 3); osc('triangle', 1, .040, -3); osc('sine', 2, .010); } else if (kind === 'choir') { for (const [q, a] of [[620, 1.2], [1150, .5]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = q; b.Q.value = 3; b.connect(out); osc('sawtooth', 1, .050 * a, -6, b); osc('sawtooth', 1, .050 * a, 7, b); } osc('sine', 1, .040); } else { osc('sine', 1, .055, -4); osc('sine', 1, .040, 5); osc('triangle', 2, .010, 2); osc('sine', 3, .006); }
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .07 + R() * .09; lg.gain.value = .22 * g; l.connect(lg).connect(out.gain); l.start(t + 3); os.push(l); // it breathes
    os[0].onended = () => p.disconnect(); return { f, level: (t, g) => out.gain.setTargetAtTime(g, t, 2.5), end: (t) => { out.gain.setTargetAtTime(0, t, 1.5); lg.gain.setTargetAtTime(0, t, 1); os.forEach(o => o.stop(t + 9)); } };
  }
  hit(kind, f, t, g, pan = 0, far = .5) {
    const c = this.m.c, p = c.createStereoPanner(), n = c.createGain(), e = c.createGain(); while (f > 1900) f /= 2; g *= .10 * Math.min(1, (420 / f) ** .5); p.pan.value = clamp(pan, -.9, .9); n.connect(p); p.connect(this.mix); e.gain.value = far; p.connect(e).connect(this.m.echo); let last, long = 0;
    for (const [k, a, d] of HIT[kind]) { const F = f * k; if (F > 9000) continue; const o = c.createOscillator(), h = c.createGain(), D = d * Math.min(1.4, (330 / f) ** .3); o.frequency.value = F; h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(a * g, t + RISE[kind]); h.gain.setTargetAtTime(0, t + RISE[kind] + .004, D / 4.5); o.connect(h).connect(n); o.start(t); o.stop(t + RISE[kind] + D * 1.6); if (D > long) { long = D; last = o; } }
    last.onended = () => { p.disconnect(); e.disconnect(); };
  }
  tell(t, A) { // the melody, as much of it as the moment asks for; returns when it is over
    const T = this.T, k = this.told++; let m = T.vary ? T.vary(T.m, k) : T.m, slow = 1; if (!k && !this.home) { /* a world introduces itself with the whole of its theme */ } else if (A.name === 'still') m = m.slice(0, 2); else if (A.name === 'gather' && A.q < .5) m = m.slice(0, Math.ceil(m.length / 2)); if (A.name === 'still' || A.name === 'fade') slow = 1.6;
    const near = (d) => { let b = d, c = 9; for (const h of this.now.d) for (const o of [-7, 0, 7, 14]) if (Math.abs(h + o - d) < c) { c = Math.abs(h + o - d); b = h + o; } return b; }; // phrases come to rest on the chord
    const say = (at, shift, oct, g, pan) => { let u = at; m.forEach(([d, l], i) => { const end = i === m.length - 1; this.hit(T.hit, this.hz(end ? near(d + shift) : d + shift, oct), u + (R() - .5) * .035, g * (i % 4 ? .75 : 1) * (.85 + R() * .3), pan + (i / m.length - .5) * .3); u += l * T.beat * slow; }); return u; };
    const g = mix(.55, 1, A.full), side = k % 2 ? .3 : -.3; let end = say(t, 0, T.oct, g, side);
    if (T.canon && A.full > .4) for (let v = 1; v < T.canon; v++) end = Math.max(end, say(t + v * T.beat * 4 * slow, 0, T.oct + (v % 2 ? 1 : 0), g * .55, side + v * .55)); else if (A.name === 'bloom' && R() < .7) end = say(end + T.beat, pick([0, 2, 4]), T.oct + (T.oct < 2 ? 1 : 0), g * .55, -side); // an answer from the other side
    return end;
  }
  // everything that begins before `to` is given its exact time now
  run(to) {
    const T = this.T, a = this.at, now = this.m.c.currentTime;
    for (let guard = 0; guard < 400; guard++) {
      const t = Math.min(a.chord, a.tell, a.air, a.move, ...a.loop); if (t >= to) return; const A = this.arc(t), u = Math.max(t, now + .02); this.full = A.full;
      if (t === a.move) { this.lean.offset.linearRampToValueAtTime(this.curve(t), u + .25); a.move = t + .25; if (A.name === 'fade' && A.q > .72 && this.slack !== this.round) { this.slack = this.round; this.tape.delayTime.setValueAtTime(.03, u); this.tape.delayTime.linearRampToValueAtTime(.33, u + 9); this.tape.delayTime.linearRampToValueAtTime(.03, u + 34); } } // at the end of a round the tape slows a little, and picks up again in the silence
      else if (t === a.chord) { this.chord(u, A); const gap = mix(19, 11, A.full) * (.85 + R() * .3); a.chord = t + gap; if (A.full > .4 && R() < (this.T.swell ? .7 : .25)) { const d = 3 + R() * 2; this.swell(this.hz(this.now.d[0], 1), u + gap - d, d, A.full); } }
      else if (t === a.tell) { const e = this.tell(u, A); if (A.full > .5) this.m.throw(e); a.tell = e + mix(12, 3.5, A.full) * (T.space || 1) * (.7 + R() * .6); }
      else if (t === a.air) { if (T.air === 'bubble') { const n = 1 + R() * 4 | 0; for (let i = 0; i < n; i++) this.m.bubble(u + i * (.05 + R() * .12), .8 + R() * 2.4, .5, R() * 1.6 - .8, this.bus); a.air = t + 1 + R() * 5; } else { if (T.grains && R() < .3 + .3 * A.full) { this.grains(this.hz(pick(this.now.d), 2), u, .5 + .5 * A.full); a.air = t + 7 + R() * 8; continue; } if (A.full > .55) this.hit('glass', this.hz(pick(this.now.d), 3), u, .10 + R() * .10, R() * 1.8 - .9, 1); a.air = t + 1.5 + R() * 6; } }
      else { const i = a.loop.indexOf(t); a.loop[i] = t + T.loops[i]; if (R() < (this.rest === 'loops' ? .25 : .45 + .5 * A.full)) this.hit(i % 2 ? 'harp' : T.hit === 'wood' || T.hit === 'pluck' ? 'felt' : T.hit, this.hz(this.now.d[i % 3], i < 2 ? 1 : 2), u, .42, (i / (T.loops.length - 1) - .5) * 1.4, .9); }
    }
  }
  end(t, s = 1.0) { this.bus.gain.cancelScheduledValues(t); this.bus.gain.setTargetAtTime(0, t, s); this.gone = t + s * 7; this.always.forEach(o => o.stop(this.gone)); this.voices.forEach(v => v.end(t + s * 5)); this.voices = []; }
}

export class Music {
  constructor(c, out) {
    this.c = c; this.in = c.createGain(); this.in.gain.value = 1.35; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 18000; this.tone.Q.value = 1.2; this.in.connect(this.tone).connect(out); this.old = []; this.p = null;
    // a long dark hall, and an echo that crosses from side to side
    const n = c.sampleRate * 7 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; l += (R() * 2 - 1 - l) * (.42 * Math.exp(-t * .9) + .035); d[i] = l * Math.exp(-t * .85) * Math.min(1, t / .03) * Math.min(1, (7 - t) / .5); } }
    const hall = c.createConvolver(), wet = c.createGain(); hall.buffer = ir; wet.gain.value = .55; this.tone.connect(hall).connect(wet).connect(out);
    this.echo = c.createGain(); this.echo.gain.value = .5; const L = c.createDelay(3), Q = c.createDelay(3), f = c.createBiquadFilter(), fb = c.createGain(), mg = c.createChannelMerger(2); L.delayTime.value = .83; Q.delayTime.value = 1.19; f.type = 'lowpass'; f.frequency.value = 1500; fb.gain.value = .42; this.echo.connect(L); L.connect(Q); Q.connect(f).connect(fb).connect(L); L.connect(mg, 0, 0); Q.connect(mg, 0, 1); mg.connect(this.in); this.fb = fb; this.L = L; this.Q = Q; const lfo = (f, a, to) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(to); o.start(); }; lfo(.13, .0035, L.delayTime); lfo(.17, .004, Q.delayTime); lfo(.047, 1100, f.detune); f.Q.value = 2; // echoes that sway in pitch and colour
    this.shimmer(hall);
  }
  // Shimmer: the music an octave up, sent only into the hall. Two delays that keep shrinking play it at double speed, one fading in as the other runs out.
  shimmer(hall) {
    const c = this.c, D = .24, n = c.sampleRate * D | 0, ramp = c.createBuffer(1, n, c.sampleRate), win = c.createBuffer(1, n, c.sampleRate), r = ramp.getChannelData(0), w = win.getChannelData(0); for (let i = 0; i < n; i++) { r[i] = D * (1 - i / n); w[i] = Math.sin(Math.PI * i / n) ** 2; }
    const hp = c.createBiquadFilter(), g = this.sh = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 260; g.gain.value = 0; this.tone.connect(hp); for (const at of [0, D / 2]) { const d = c.createDelay(.5), v = c.createGain(); d.delayTime.value = 0; v.gain.value = 0; for (const [b, to] of [[ramp, d.delayTime], [win, v.gain]]) { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(0, at); } hp.connect(d).connect(v).connect(g); } g.connect(hall);
  }
  // at the end of a phrase the echo is let run on for a while
  throw(t) { const g = this.fb.gain; g.setTargetAtTime(.70, t, .15); g.setTargetAtTime(.42, t + 3.5, .8); }
  // a bubble closing under water: the smaller it is, the higher it rings (Minnaert); a: its radius in millimetres
  bubble(t, a, g, pan, to) { const c = this.c, o = c.createOscillator(), h = c.createGain(), p = c.createStereoPanner(), f = 3260 / (a + 1.6), d = .05 + a * .03; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + d); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(.05 * g, t + .004); h.gain.exponentialRampToValueAtTime(.0002, t + d * 1.6); p.pan.value = pan; o.connect(h).connect(p).connect(to); o.start(t); o.stop(t + d * 1.7); o.onended = () => p.disconnect(); }
  play(id, root) { const t = this.c.currentTime + .05; this.stop(); while (root > 78) root /= 2; this.p = new Player(this, id, root, t); this.p.run(t + 1); const b = this.p.T.beat, fit = (x, lo) => { while (x < lo) x *= 2; while (x > lo * 2) x /= 2; return x; }; this.L.delayTime.setTargetAtTime(fit(b * 1.5, .55), t, .5); this.Q.delayTime.setTargetAtTime(fit(b * 2, .8), t, .6); } // the echo takes up the new beat, and its tail bends as it does
  stop(s) { if (this.p) { this.p.end(this.c.currentTime, s); this.old.push(this.p); this.p = null; } }
  run(ahead = 2.5) { const t = this.c.currentTime; this.p?.run(t + ahead); this.sh.gain.setTargetAtTime(.03 + .17 * this.full ** 2, t, 3); this.old = this.old.filter(p => t < p.gone || (p.bus.disconnect(), false)); }
  get full() { return this.p?.full ?? 0; } // how busy the music is, so that the animals can keep out of its way
}
