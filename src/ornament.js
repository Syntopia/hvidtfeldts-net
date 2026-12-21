// Pentagonal ornament plates, drawn once on canvas: strapwork stars, scrolling arabesque, turquoise inlay.
// Colour goes to one canvas; height, roughness and metalness to another.
import * as THREE from 'three';
import { Pass, rng } from './util.js';
const TAU = Math.PI * 2;

// With tiles = 12 the small plate is drawn twelve times into a 4 x 3 atlas, once per project sphere, each with its own
// enamel and its own figure, so every sphere wears a pattern of its own.
const PALS = [
  [['#2f9c9c', '#4fb3ae', '#257f84'], '#1f4d86', '#12283f', '#7c8b96', '#17406f'],
  [['#c0644a', '#e0a07c', '#9c4a38'], '#1f4d86', '#14304f', '#dfe5e6', '#17406f'],
  [['#3e9a6a', '#6cc095', '#2b7a52'], '#1d5a4a', '#0f2e26', '#d8d0bc', '#144a3c'],
  [['#c9963e', '#e3bd6a', '#a6782c'], '#7a2234', '#3a0f1a', '#dfe5e6', '#5a1626'],
  [['#2a62b8', '#dfe5e6', '#1f4d9a'], '#0f2f6e', '#0a1c40', '#c9963e', '#102a5e'],
  [['#8a5ab0', '#b48ad0', '#6a4290'], '#3a2a6e', '#1c1438', '#d8c49a', '#2a1f52'],
  [['#d0902c', '#e8b860', '#a86c1c'], '#1c4a52', '#0c2228', '#4fb3ae', '#123a40'],
  [['#b8707a', '#d8a0a8', '#985460'], '#4a5868', '#202830', '#dfe5e6', '#34404c'],
  [['#1f8a6e', '#4cb89a', '#16705a'], '#0f4a3e', '#08261f', '#c9963e', '#0d3a30'],
  [['#d8d0bc', '#f0ead8', '#b8b09c'], '#2a2a2e', '#121214', '#c0644a', '#1e1e22'],
  [['#b8643a', '#d88a5a', '#2f8c8c'], '#1f5a64', '#0e2a30', '#e3bd6a', '#174450'],
  [['#5aa8d0', '#d8c49a', '#3a86b0'], '#24507a', '#122a42', '#dfe5e6', '#1a3e60'],
];
// figure per sphere: central star points, petals, inner star, corner star, scroll curl, rosette radius, extra ring of beads
const FIELDS = ['#34485a', '#4c3c3a', '#2e4a40', '#4a2e36', '#2a3c5e', '#3c3254', '#284448', '#4a3e46', '#22463c', '#3c3b3a', '#2c4a4e', '#36506a'];
const FIGS = [[10, 10, 5, 8, -1.2, .46, 0], [12, 12, 6, 6, 1.1, .44, 1], [8, 8, 4, 5, -1.4, .48, 0], [16, 16, 8, 10, 1.3, .42, 1], [6, 12, 3, 8, -1.0, .47, 0], [10, 20, 5, 6, 1.5, .43, 1],
  [12, 10, 6, 12, -1.3, .45, 0], [8, 14, 4, 7, 1.2, .46, 1], [20, 8, 10, 8, -1.1, .41, 0], [5, 10, 5, 4, 1.4, .48, 1], [14, 12, 7, 6, -1.5, .44, 0], [9, 16, 9, 10, 1.0, .45, 1]];
export function ornament(renderer, kind, S = 2048, tiles = 1, only = -1) { // only: draw a single sphere's tile, alone and large
  const W = tiles > 1 ? S * 4 : S, H = tiles > 1 ? S * 3 : S;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; return x; };
  const C = mk(), D = mk(), R = rng(kind === 'great' ? 4 : 8), all = (f) => { f(C); f(D); };
  const d = (h, r, m) => `rgb(${h},${r},${m})`;
  C.fillStyle = '#34485a'; C.fillRect(0, 0, W, H); D.fillStyle = d(96, 112, 215); D.fillRect(0, 0, W, H);
  for (let i = 0; i < 260 * tiles; i++) { const x = R() * W, y = R() * H, r = 60 + R() * 220, g = C.createRadialGradient(x, y, 0, x, y, r), c = R() < .5 ? '20,32,46' : '66,96,116'; g.addColorStop(0, `rgba(${c},.22)`); g.addColorStop(1, `rgba(${c},0)`); C.fillStyle = g; C.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const px = 2 / S * (S / 2048) * 1.7;
  const steel = (p, w, bright = 1) => {
    C.strokeStyle = 'rgba(2,6,16,.8)'; C.lineWidth = w + 5 * px; C.stroke(p); D.strokeStyle = d(60, 120, 40); D.lineWidth = w + 5 * px; D.stroke(p);
    C.strokeStyle = bright > .8 ? '#d3d8dc' : '#a4adb5'; C.lineWidth = w; C.stroke(p); D.strokeStyle = d(190, 100, 240); D.lineWidth = w; D.stroke(p);
    if (w > 5 * px) { D.strokeStyle = d(240, 92, 240); D.lineWidth = w * .4; D.stroke(p); }
  };
  const steelFill = (p) => { C.fillStyle = '#ccd2d7'; C.fill(p); D.fillStyle = d(205, 100, 240); D.fill(p); };
  const inlay = (p, col, h = 150) => { C.fillStyle = col; C.fill(p); D.fillStyle = d(h, 38, 0); D.fill(p); };
  let turq = ['#2f9c9c', '#4fb3ae', '#257f84'], lapis = '#1f4d86', deep = '#12283f', coral = '#7c8b96', ground = '#17406f', fig = FIGS[0];
  const P = () => new Path2D();
  const rep = (n, f, off = 0) => { for (let i = 0; i < n; i++) { all(c => { c.save(); c.rotate(off + i * TAU / n); }); f(i); all(c => c.restore()); } };
  const mirror = (f) => { f(); all(c => { c.save(); c.scale(1, -1); }); f(); all(c => c.restore()); };
  const poly = (n, r, off = 0, skip = 1) => { const p = P(); const seen = new Set(); for (let s = 0; s < n; s++) { if (seen.has(s)) continue; let i = s; p.moveTo(Math.cos(off + i * TAU / n) * r, Math.sin(off + i * TAU / n) * r); do { seen.add(i); i = (i + skip) % n; p.lineTo(Math.cos(off + i * TAU / n) * r, Math.sin(off + i * TAU / n) * r); } while (i !== s); p.closePath(); } return p; };
  const star = (n, r, r2, off = 0, cx = 0, cy = 0) => { const p = P(); for (let i = 0; i < 2 * n; i++) { const q = i % 2 ? r2 : r, a = off + i * Math.PI / n; p[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } p.closePath(); return p; };
  const circ = (x, y, r) => { const p = P(); p.arc(x, y, r, 0, TAU); return p; };
  const drop = (x, y, a, L, w) => { const p = P(), c = Math.cos(a), s = Math.sin(a), T = (u, v) => [x + c * u - s * v, y + s * u + c * v]; p.moveTo(...T(0, 0)); p.bezierCurveTo(...T(L * .25, w), ...T(L * .7, w * .9), ...T(L, 0)); p.bezierCurveTo(...T(L * .7, -w * .9), ...T(L * .25, -w), ...T(0, 0)); return p; };
  // a vine that coils in on itself, budding as it goes
  const scroll = (x, y, a, L, curl, w, depth) => {
    const p = P(); p.moveTo(x, y); const N = 46; let h = a; const pts = [];
    for (let i = 0; i < N; i++) { h += curl * (.018 + .16 * Math.pow(i / N, 2.1)); const s = L / N * (1 - .55 * i / N); x += Math.cos(h) * s; y += Math.sin(h) * s; p.lineTo(x, y); pts.push([x, y, h]); }
    steel(p, w, depth ? 1 : .7);
    for (let i = 6; i < N - 4; i += 5) { const q = pts[i], sd = (i / 5 | 0) % 2 ? 1 : -1, l = L * .10 * (1 - i / N * .5); const lf = drop(q[0], q[1], q[2] + sd * .85, l, l * .34); (i / 5 | 0) % 3 ? steelFill(lf) : inlay(lf, turq[i % 3]); }
    const e = pts[N - 1], r = L * .042; for (let k = 0; k < 6; k++) inlay(drop(e[0], e[1], k * TAU / 6, r * 1.7, r * .6), k % 2 ? '#dfe5e6' : turq[1]); steelFill(circ(e[0], e[1], r * .45));
    if (depth > 0) for (const i of [11, 22]) { const q = pts[i]; scroll(q[0], q[1], q[2] - Math.sign(curl) * .75, L * (i < 15 ? .55 : .42), -curl * 1.15, w * .75, depth - 1); }
  };
  const apo = Math.cos(Math.PI / 5); // pentagon inradius, circumradius = 1
  for (let t = 0; t < tiles; t++) {
  all(c => { c.setTransform(1, 0, 0, 1, 0, 0); c.translate((t % 4 + .5) * S, (Math.floor(t / 4) + .5) * S); c.scale(S / 2 * .985, S / 2 * .985); });
  const v = only >= 0 ? only : tiles > 1 ? t : -1;
  if (v >= 0) { [turq, lapis, deep, coral, ground] = PALS[v]; fig = FIGS[v]; C.globalAlpha = .78; C.fillStyle = FIELDS[v]; C.fill(poly(5, .93)); C.globalAlpha = 1; } // each sphere its own ground
  if (kind === 'great') {
    rep(5, () => { mirror(() => { scroll(.36, .02, .62, .62, 1, 4.2 * px, 2); scroll(.60, .02, .25, .40, -1.25, 3.4 * px, 1); scroll(.40, .16, 1.25, .42, -1.1, 3.4 * px, 1); }); });
    rep(5, () => { mirror(() => { scroll(.45, .0, 1.1, .36, 1.2, 3.2 * px, 1); }); }, Math.PI / 5);
    // central rosette
    inlay(circ(0, 0, .345), deep, 90); steel(circ(0, 0, .345), 6 * px); steel(circ(0, 0, .362), 2.5 * px);
    rep(10, i => { inlay(drop(.17, 0, 0, .155, .036), i % 2 ? turq[0] : lapis); steel(drop(.17, 0, 0, .155, .036), 2.6 * px); });
    steel(poly(10, .333, 0, 3), 4.2 * px); steel(poly(10, .333, Math.PI / 10, 4), 2.2 * px, .5);
    inlay(star(10, .155, .085), turq[1]); steel(star(10, .155, .085), 3.6 * px); inlay(star(5, .078, .04), '#dfe5e6'); steel(star(5, .078, .04), 2.6 * px); steelFill(circ(0, 0, .022));
    rep(40, () => steelFill(circ(.3535, 0, .0035)));
    // corner stars
    rep(5, () => { const x = .745; inlay(circ(x, 0, .115), deep, 90); steel(circ(x, 0, .115), 4.5 * px); const s = star(10, .104, .058, 0, x, 0); inlay(s, turq[2]); steel(s, 3 * px); const t = star(5, .05, .026, 0, x, 0); inlay(t, coral); steel(t, 2.2 * px); steelFill(circ(x, 0, .012)); });
    rep(5, () => { const x = .60; const s = star(8, .062, .036, 0, x, 0); inlay(s, lapis); steel(s, 2.6 * px); steelFill(circ(x, 0, .012)); }, Math.PI / 5);
  } else {
    // seen small: fewer, bolder figures on clear blue
    const [sn, pn, inn, cn, curl, rr, beads] = fig;
    rep(5, () => { mirror(() => { const q = drop(.52, .02, .62, .30, .085); inlay(q, turq[0]); steel(q, 7 * px); scroll(.50, .0, .25, .36, curl, 6 * px, 0); }); });
    inlay(circ(0, 0, rr), ground, 110); steel(circ(0, 0, rr), 13 * px);
    rep(pn, i => { const p = drop(.20, 0, 0, rr * .54, .7 / pn); inlay(p, i % 2 ? turq[1] : lapis); steel(p, 7 * px); });
    inlay(star(sn, .22, .12), deep); steel(star(sn, .22, .12), 8 * px); inlay(star(inn, .12, .055), coral); steel(star(inn, .12, .055), 4 * px); steelFill(circ(0, 0, .025));
    if (beads) rep(pn * 2, () => steelFill(circ(rr - .035, 0, .011)));
    rep(5, () => { const x = .74; inlay(circ(x, 0, .12), lapis); steel(circ(x, 0, .12), 10 * px); const s = star(cn, .10, .05, 0, x, 0); inlay(s, turq[2]); steel(s, 4 * px); steelFill(circ(x, 0, .02)); });
  }
  // border: the engraved band that meets its neighbour at the seam
  const band = (k, w, b = 1) => steel(poly(5, k), w * px, b);
  all(c => { c.save(); }); { const o = P(); o.addPath(poly(5, 1.2)); o.addPath(poly(5, .925)); C.fillStyle = '#0c2b4a'; C.fill(o, 'evenodd'); D.fillStyle = d(120, 80, 0); D.fill(o, 'evenodd'); } all(c => c.restore());
  const bw = kind === 'great' ? 1 : 2; band(.925, 7 * bw); band(.985, 9 * bw);
  rep(5, () => { for (let i = -15; i <= 15; i++) { const y = i / 15.5 * .55, x = .962 * apo; const q = P(); q.moveTo(x - .012, y); q.lineTo(x, y + .0125); q.lineTo(x + .012, y); q.lineTo(x, y - .0125); q.closePath(); i % 2 ? steelFill(q) : inlay(q, turq[1]); } }, Math.PI / 5);
  }
  // age: scratches, verdigris, worn steel
  all(c => c.setTransform(1, 0, 0, 1, 0, 0));
  for (let i = 0; i < 1300 * tiles; i++) { const x = R() * W, y = R() * H; C.fillStyle = R() < .6 ? `rgba(3,8,14,${R() * .4})` : `rgba(58,128,112,${R() * .28})`; const r = R() * R() * 9 + .6; C.beginPath(); C.ellipse(x, y, r, r * (.3 + R() * .7), R() * 3, 0, TAU); C.fill(); }
  D.globalAlpha = .16; for (let i = 0; i < 700 * tiles; i++) { D.strokeStyle = d(80, 170, 120); D.lineWidth = .6 + R(); const x = R() * W, y = R() * H, a = R() * 6; D.beginPath(); D.moveTo(x, y); D.lineTo(x + Math.cos(a) * 60 * R(), y + Math.sin(a) * 60 * R()); D.stroke(); }
  D.globalAlpha = 1;
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const map = tex(C, true), data = tex(D, false), normal = only >= 0 ? null : normalFrom(renderer, data, W, H, 2.4);
  return { map, data, normal };
}
export function normalFrom(renderer, data, W, H, k) {
  const t = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 12 });
  new Pass(`varying vec2 vUv;uniform sampler2D t;void main(){vec2 e=vec2(1./${W}.,0.),f=vec2(0.,1./${H}.);float x=texture2D(t,vUv+e).r-texture2D(t,vUv-e).r,y=texture2D(t,vUv+f).r-texture2D(t,vUv-f).r;gl_FragColor=vec4(normalize(vec3(-x*${k.toFixed(1)},-y*${k.toFixed(1)},1.))*.5+.5,1.);}`, { t: { value: data } }).render(renderer, t);
  renderer.setRenderTarget(null); return t.texture;
}
// graduated scale for the meridian rings
export function graduation() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#a7aeb4'; x.fillRect(0, 0, 4096, 64); x.fillStyle = '#12181d';
  for (let i = 0; i < 360; i++) { const h = i % 30 ? i % 10 ? i % 5 ? 12 : 20 : 30 : 46; x.fillRect(i * 4096 / 360, 4, i % 10 ? 1.6 : 3, h); } x.fillRect(0, 2, 4096, 2); x.fillRect(0, 58, 4096, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 12; return t;
}
