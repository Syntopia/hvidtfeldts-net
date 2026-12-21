import * as THREE from 'three';
import { rng } from '../util.js';

// A small interpreter for EisenScript, the language of Structure Synth.
// Covers what the examples need: rules with weights, max depths and retirement rules (md 90 > r),
// loops, #define, the transforms x y z rx ry rz s fx fy fz, colour (h sat b a color blend, colour pools),
// set seed initial, min/max size, and the primitives box, grid, sphere and line.
// Rotations and scales act about the centre of the unit primitive, so primitives are centred at the origin.

const PRIMS = new Set(['box', 'grid', 'sphere', 'line', 'dot', 'cylinder']);
const isNum = (t) => t !== undefined && /^[-+]?(\d|\.\d)/.test(t);
const hsv = (c) => { const r = c.r, g = c.g, b = c.b, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx }; };
// muted pool for scripts that took their colours from an image on the author's disk
const IMAGE_POOL = ['#d9d2c5', '#c9b48f', '#8fa9a3', '#b07d54', '#e8e4da', '#5f7f86', '#c99a5b'];

export function eisen(src, seed = 1, cap = 36000) {
  src = src.replace(/\/\/[^\n]*/g, '');
  const defs = []; src = src.replace(/^[ \t]*#define[ \t]+(\S+)[ \t]+([^\n]*)$/gm, (_, k, v) => { defs.push([k, v.trim()]); return ''; });
  for (const [k, v] of defs) src = src.replace(new RegExp(`\\b${k}\\b`, 'g'), v);
  const tok = src.replace(/([{}*>])/g, ' $1 ').split(/\s+/).filter(Boolean); let i = 0;
  const num = () => { const t = tok[i++]; const [a, b] = t.split('/'); return b === undefined ? parseFloat(a) : parseFloat(a) / parseFloat(b); };
  const opt = { maxdepth: 1000, maxobjects: cap, minsize: .0002, maxsize: 1e9, pool: 'randomhue' };
  const R0 = rng(seed);
  const colour = (name) => { if (name === 'random') { const p = opt.pool; if (p.startsWith('list:')) { const l = p.slice(5).split(','); name = l[Math.floor(R0() * l.length)]; } else if (p.startsWith('image:')) name = IMAGE_POOL[Math.floor(R0() * IMAGE_POOL.length)]; else if (p === 'greyscale') { const g = R0(); return { h: 0, s: 0, v: g }; } else return { h: R0() * 360, s: 1, v: 1 }; } try { return hsv(new THREE.Color().setStyle(name, THREE.LinearSRGBColorSpace)); } catch { return { h: 0, s: 0, v: 1 }; } };
  const set = (inRule) => { i++; const k = tok[i++].toLowerCase(); let v = tok[i++]; if (v && v.startsWith('[')) while (!v.endsWith(']') && i < tok.length) v += tok[i++]; if (inRule) return k === 'seed' && v === 'initial' ? { seedInit: true } : null; if (k in opt && isNum(v)) opt[k] = k === "maxobjects" ? Math.min(cap, parseFloat(v)) : parseFloat(v); else if (k === 'colorpool') opt.pool = v; return null; };
  // a transform: the matrix part, plus colour operations applied in order
  const trans = () => {
    const m = new THREE.Matrix4(), t = new THREE.Matrix4(), ops = []; let hue = 0; i++;
    while (tok[i] !== '}' && i < tok.length) {
      const k = tok[i++].toLowerCase();
      if (k === 'x') m.multiply(t.makeTranslation(num(), 0, 0)); else if (k === 'y') m.multiply(t.makeTranslation(0, num(), 0)); else if (k === 'z') m.multiply(t.makeTranslation(0, 0, num()));
      else if (k === 'rx') m.multiply(t.makeRotationX(num() * Math.PI / 180)); else if (k === 'ry') m.multiply(t.makeRotationY(num() * Math.PI / 180)); else if (k === 'rz') m.multiply(t.makeRotationZ(num() * Math.PI / 180));
      else if (k === 's') { const a = num(); if (isNum(tok[i]) && isNum(tok[i + 1])) m.multiply(t.makeScale(a, num(), num())); else m.multiply(t.makeScale(a, a, a)); }
      else if (k === 'fx') m.multiply(t.makeScale(-1, 1, 1)); else if (k === 'fy') m.multiply(t.makeScale(1, -1, 1)); else if (k === 'fz') m.multiply(t.makeScale(1, 1, -1));
      else if (k === 'm') { const e = []; for (let n = 0; n < 9; n++) e.push(num()); m.multiply(t.set(e[0], e[1], e[2], 0, e[3], e[4], e[5], 0, e[6], e[7], e[8], 0, 0, 0, 0, 1)); }
      else if (k === 'h' || k === 'hue') { const v = num(); hue += v; ops.push(['h', v]); }
      else if (k === 'sat' || k === 'saturation') ops.push(['s', num()]); else if (k === 'b' || k === 'brightness') ops.push(['v', num()]); else if (k === 'a' || k === 'alpha') ops.push(['a', num()]);
      else if (k === 'color') ops.push(['c', tok[i++]]); else if (k === 'blend') ops.push(['bl', tok[i++], num()]);
    }
    i++; return { m, ops, hue };
  };
  const action = () => { const loops = []; while (tok[i] === '{' || tok[i + 1] === '*') { let n = 1; if (tok[i + 1] === '*') { n = num(); i++; } loops.push({ n, ...trans() }); } return { loops, call: tok[i++] }; };
  const rules = {}, top = []; let vid = 0;
  while (i < tok.length) {
    const w = tok[i].toLowerCase();
    if (w === 'set') set(false);
    else if (w === 'rule') {
      i++; const r = { id: vid++, name: tok[i++], w: 1, md: 0, ret: null, acts: [] };
      while (tok[i] !== '{' && i < tok.length) { const k = tok[i++].toLowerCase(); if (k === 'w' || k === 'weight') r.w = num(); else if (k === 'md' || k === 'maxdepth') r.md = num(); else if (k === '>') r.ret = tok[i++]; }
      i++; while (tok[i] !== '}' && i < tok.length) { if (tok[i].toLowerCase() === 'set') { const s = set(true); if (s) r.acts.push(s); } else r.acts.push(action()); } i++; (rules[r.name] ||= []).push(r);
    } else top.push(action());
  }
  const paint = (c, ops) => { c = { ...c }; for (const o of ops) { if (o[0] === 'h') c.h += o[1]; else if (o[0] === 's') c.s = Math.min(1, c.s * o[1]); else if (o[0] === 'v') c.v = Math.min(1, c.v * o[1]); else if (o[0] === 'a') c.a = Math.min(1, c.a * o[1]); else if (o[0] === 'c') Object.assign(c, colour(o[1])); else { const t = colour(o[1]), k = o[2], dh = ((t.h - c.h + 540) % 360) - 180; c.h += dh * k; c.s += (t.s - c.s) * k; c.v += (t.v - c.v) * k; } } return c; };
  const size = (m) => { const e = m.elements; return Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); };
  const out = []; let q = []; const ini = seed * 7919 + 17;
  const run = (acts, s) => {
    let R = rng(s.seed);
    for (const a of acts) {
      if (a.seedInit) { R = rng(ini); continue; }
      let st = [s]; for (const l of a.loops) { const nx = []; for (const b of st) { let m = b.m, c = b.c, h = b.hue; for (let k = 0; k < l.n; k++) { m = m.clone().multiply(l.m); c = paint(c, l.ops); h += l.hue; nx.push({ m, c, hue: h }); } } st = nx; }
      for (const b of st) {
        const sz = size(b.m); if (sz < opt.minsize || sz > opt.maxsize) continue;
        if (PRIMS.has(a.call)) { if (out.length < opt.maxobjects) out.push({ m: b.m, c: b.c, hue: b.hue, prim: a.call }); }
        else q.push({ m: b.m, c: b.c, hue: b.hue, rule: a.call, d: s.d, seed: Math.floor(R() * 4294967296) });
      }
    }
  };
  run(top, { m: new THREE.Matrix4(), c: { h: 0, s: 1, v: 1, a: 1 }, hue: 0, d: {}, seed: ini });
  let gen = 0, prevQ = 0;
  while (q.length && out.length < opt.maxobjects && gen++ < opt.maxdepth) {
    const cur = q; q = [];
    for (const s of cur) {
      const set = rules[s.rule]; if (!set) continue;
      const R = rng(s.seed); let x = R() * set.reduce((a, r) => a + r.w, 0), r = set[0]; for (const c of set) { x -= c.w; if (x <= 0) { r = c; break; } }
      let d = s.d;
      if (r.md) { const left = d[r.id] === undefined ? r.md : d[r.id]; d = { ...d }; if (left <= 0) { delete d[r.id]; if (r.ret) q.push({ ...s, rule: r.ret, d }); continue; } d[r.id] = left - 1; }
      run(r.acts, { ...s, d, seed: Math.floor(R() * 4294967296) });
      if (q.length > 90000) break;
    }
    // runaway growth: thin the branches evenly rather than cutting the structure off at its core.
    // Keyed on each state's seed, so branches that share a seed (set seed initial) survive together.
    const left = opt.maxdepth - gen, B = Math.max(3000, (opt.maxobjects - out.length) / Math.max(1, left) * 1.2);
    if (q.length > B && q.length > prevQ * 1.05 && left > 1) { const p = B / q.length; q = q.filter(s => (Math.imul(s.seed ^ 0x9e3779b9, 2654435761) >>> 0) / 4294967296 < p); }
    if (q.length > 90000) q.length = 90000;
    prevQ = cur.length;
  }
  return out;
}

// The scripts published with pictures on Flickr.
export const SCRIPTS = [
  // Viola Nouveau, 2009
  { photo: '3571168238', fit: 5, src: `#define shrink s 0.996

set maxdepth 1000

16 * { y 0.2 color white } hbox

rule hbox { r }
rule r { forward }
rule r { turn }
rule r { turn2 }
rule r { turn3 }

rule forward md 90 > r {
  dbox
  { rz 2 x 0.1 shrink } forward
}
rule turn md 90 > r {
  dbox
  { rz 2 x 0.1 shrink } turn
}
rule turn2 md 90 > r {
  dbox
  { rz -2 x 0.1 shrink } turn2
}
rule turn3 md 90 > r {
  dbox
  { ry -2 x 0.1 shrink } turn3
}
rule dbox {
  { s 0.2 1 1 } box
}` },
  // The Nine Worthies, 2009 (the floor is left out)
  { photo: '3335648185', cap: 52200, src: `set maxobjects 52200
set maxdepth 3000
9 * { x 5 } 1 * { b 0.4 color #0a0 color white } r1

rule r1 w 10 {
  { rz 15 h 1 y 1 h 4 z 0.01 s 0.999 } r1
  r2
}
rule r1 w 0.1 {
  { rx 10 z 1 s 0.99 } r1
  r2
}
rule r2 {
  box
  { s 1.1 0.2 0.2 color orange } box
  grid
}` },
  // Moduli Creatures, 2010
  { photo: '4477719118', src: `set seed 28
50 * { x 1 rz 5 s 0.99 color red }
  20 * { y 1 rz 3 hue 1 } d

rule d md 30 {
  { z 1 rx 5 } d
  { s 0.01 1 1.2 sat 0.4 } box
}
rule d w 0.1 {
  e
}
rule e md 5 {
  { z 1 rx 5 } e
  { s 0.01 1 1.2 sat 0.4 } box
}` },
  // Pure Structure, 2009 (a smaller field than the picture's 5 by 25; one colour per ribbon instead of per plate)
  { photo: '3622560307', src: `#define shrink s 0.996

set maxdepth 1000
set colorpool list:#f4f1ea,#f4f1ea,#e8e1d3,#d4c7b2,#c4643c
set minsize 0.5

5 * { x 2 } 1 * { s 0.2 0.2 1 } s2

rule s2 md 4 {
  { z 1 } s2
  start
}
rule start { 6 * { rz 60 } hbox }
rule hbox md 10 { { color random } r }
rule r {
  set seed initial
  forward
}
rule r { turn }
rule r { turn2 }

rule forward md 90 > r {
  dbox
  { rz 2 x 0.1 shrink } forward
}
rule turn md 90 > r {
  dbox
  { rz 2 x 0.1 shrink } turn
}
rule turn2 md 90 > r {
  dbox
  { rz -2 x 0.1 shrink } turn2
}
rule dbox {
  { s 0.2 1 1 } box
}` },
  // Derived Octopus, 2009
  { photo: '3910636568', src: `set maxdepth 400
3 * { rz 120 color white } R1
3 * { rz 120 color white } R2

rule R1 {
  { x 1.3 rx 1.57 rz 6 ry 3 s 0.99 hue 1
    sat 0.99 blend red 0.02 } R1
  { s 4 a 1 } sphere
  { s 5 hue 120 a 0.3 } sphere
}
rule R2 {
  { x -1.3 rz 6 ry 3 s 0.99 hue 1
    sat 0.99 blend red 0.02 } R2
  { s 4 a 1 } sphere
  { s 5 hue 120 a 0.1 } sphere
}` },
  // Modulo Shrimp, 2010
  { photo: '4445800633', src: `50 * { x 1 rz 5 s 0.99 color white }
  20 * { y 1 rz 3 } d

rule d md 20 {
  { z 1 rx 5 } d
  { s 0.1 1 1 } box
}` },
];
