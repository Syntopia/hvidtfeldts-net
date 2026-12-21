// Draws the leaf atlas: 4x2 cells. R = luminance, G/B = surface tilt, A = cut-out mask.
import * as THREE from 'three';
import { rng } from './util.js';
const S = 1024;
export function leafAtlas() {
  const mk = () => { const c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; return c.getContext('2d', { willReadFrequently: true }); };
  const A = mk(), M = mk(); const R = rng(11);
  A.fillStyle = 'rgb(110,128,128)'; A.fillRect(0, 0, S * 4, S * 2);
  M.fillStyle = '#000'; M.fillRect(0, 0, S * 4, S * 2);
  const both = (f) => { f(A); f(M); };
  function blade(L, w, tipPow = .5) {
    const p = new Path2D(); p.moveTo(0, 0);
    p.bezierCurveTo(w * .9, -L * .18, w * 1.05, -L * (.35 + tipPow * .2), 0, -L);
    p.bezierCurveTo(-w * 1.05, -L * (.35 + tipPow * .2), -w * .9, -L * .18, 0, 0); return p;
  }
  function leaf(x, y, ang, L, w, o = {}) {
    const lum = (o.lum ?? 120) + (R() - .5) * (o.var ?? 50);
    const tx = 128 + Math.sin(ang) * 40 + (R() - .5) * 60, ty = 128 + Math.cos(ang) * 40 + (R() - .5) * 60;
    const p = blade(L, w, o.tip ?? .5);
    both(c => { c.save(); c.translate(x, y); c.rotate(ang); });
    M.fillStyle = '#fff'; M.fill(p);
    A.save();
    A.lineWidth = 5; A.strokeStyle = `rgb(${lum},${tx},${ty})`; A.stroke(p);
    A.clip(p);
    const ca = Math.cos(ang) * 26, sa = Math.sin(ang) * 26;
    A.fillStyle = `rgb(${lum + 8},${tx + ca},${ty - sa})`; A.fillRect(-w * 1.2, -L, w * 1.2, L);
    A.fillStyle = `rgb(${lum - 8},${tx - ca},${ty + sa})`; A.fillRect(0, -L, w * 1.2, L);
    if (w > 9) {
      A.lineWidth = Math.max(1, w * .035); A.strokeStyle = `rgba(${lum + 50},${tx},${ty},.7)`;
      for (let i = 1; i < 9; i++) { const yy = -L * i / 9.5; A.beginPath(); A.moveTo(-w, yy - w * .75); A.quadraticCurveTo(-w * .3, yy - w * .1, 0, yy); A.quadraticCurveTo(w * .3, yy - w * .1, w, yy - w * .75); A.stroke(); }
      if (R() < .35) { A.fillStyle = `rgba(${lum * .5},${tx},${ty},.6)`; for (let i = 0; i < 5; i++) { A.beginPath(); A.arc((R() - .5) * w * 1.4, -L * R(), w * .08 * R(), 0, 7); A.fill(); } }
    }
    A.lineWidth = Math.max(1, w * .07); A.strokeStyle = `rgb(${lum + 62},${tx},${ty})`; A.beginPath(); A.moveTo(0, 0); A.lineTo(0, -L); A.stroke();
    A.restore();
    both(c => c.restore());
  }
  function stem(pts, w) { both(c => { c.strokeStyle = c === M ? '#fff' : 'rgb(80,128,128)'; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }); }
  function cell(i, f) { const ox = (i % 4) * S, oy = (i >> 2) * S; both(c => { c.save(); c.beginPath(); c.rect(ox + 6, oy + 6, S - 12, S - 12); c.clip(); c.translate(ox, oy); }); f(); both(c => c.restore()); }

  cell(0, () => { // broadleaf branch
    const pts = []; for (let i = 0; i <= 20; i++) pts.push([512 + Math.sin(i * .16) * 50, 1010 - i * 42]);
    stem(pts, 9);
    for (let i = 2; i <= 20; i++) { const p = pts[i], s = i % 2 ? 1 : -1; const L = 330 * (1 - i / 34) * (.8 + R() * .35); leaf(p[0], p[1], s * (1.15 - i * .028 + R() * .25), L, L * .19); }
    leaf(pts[20][0], pts[20][1], .1, 160, 34);
  });
  cell(1, () => { // dense clump
    for (let i = 0; i < 24; i++) { const a = R() * 6.28, r = 330 * R(); stem([[512, 560], [512 + Math.cos(a) * r, 520 + Math.sin(a) * r]], 5); }
    for (let i = 0; i < 135; i++) { const a = R() * 6.28, r = 330 * Math.sqrt(R()); const L = 95 + R() * 85; leaf(512 + Math.cos(a) * r, 520 + Math.sin(a) * r, a + 1.57 + (R() - .5) * 1.6, L, L * .2, { lum: 70 + i * .55, var: 45 }); }
  });
  cell(2, () => { // bipinnate fern frond
    stem([[512, 1020], [512, 30]], 9);
    for (let i = 0; i < 40; i++) {
      const t = i / 40, y = 985 - t * 950, L = 480 * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + t * .84)), .75) * (1 - t * .35) + 10;
      for (const s of [-1, 1]) {
        const a = s * (1.28 - t * .45), n = Math.max(3, L / 17 | 0), sag = s * .0006;
        for (let k = 1; k <= n; k++) { const d = L * k / n, b = a + sag * d * .4, px = 512 + Math.sin(b) * d, py = y - Math.cos(b) * d; const l2 = (1 - k / n * .82) * Math.min(30, L * .11) + 4; leaf(px, py, a - 1.35, l2, l2 * .34, { lum: 125, var: 30 }); leaf(px, py, a + 1.35, l2, l2 * .34, { lum: 115, var: 30 }); }
        stem([[512, y], [512 + Math.sin(a) * L, y - Math.cos(a) * L]], 4);
      }
    }
  });
  cell(3, () => { // pinnate palm frond
    for (let i = 0; i < 52; i++) { const t = i / 52, y = 1000 - t * 900, L = 560 * Math.pow(Math.sin(Math.PI * Math.min(1, .2 + t * .8)), .6) * (1 - t * .2) + 40; for (const s of [-1, 1]) leaf(512, y, s * (1.12 - t * .75 + (R() - .5) * .12), L * (.9 + R() * .15), 12.5, { var: 60, tip: .2 }); }
    stem([[512, 1020], [512, 90]], 12);
  });
  cell(4, () => { // hanging creeper
    const pts = []; for (let i = 0; i <= 30; i++) pts.push([512 + Math.sin(i * .5) * 40, i * 34]);
    stem(pts, 6);
    for (let i = 0; i < 58; i++) { const p = pts[i >> 1]; const L = 110 + R() * 110; leaf(p[0], p[1], Math.PI + (i % 2 ? 1 : -1) * (.5 + R() * .9), L, L * .36, { tip: .1 }); }
  });
  cell(5, () => { // fine canopy foliage
    for (let k = 0; k < 11; k++) { const a = k / 11 * 6.28 + R() * .4, len = 330 + R() * 130; let x = 512, y = 512, b = a; const pts = [[x, y]]; for (let i = 0; i < 22; i++) { b += (R() - .5) * .22; x += Math.sin(b) * len / 22; y -= Math.cos(b) * len / 22; pts.push([x, y]); } stem(pts, 4); pts.forEach((p, i) => { if (i > 1) for (const s of [-1, 1]) { leaf(p[0], p[1], b + s * (.9 + R() * .4), 48 + R() * 30, 12, { var: 70 }); } }); }
  });
  cell(6, () => { for (let i = 0; i < 46; i++) { const x = 512 + (R() - .5) * 300, L = 500 + R() * 480; leaf(x, 1015, (x - 512) / 430 + (R() - .5) * .28, L, 12 + R() * 9, { tip: .1, var: 70 }); } });
  cell(7, () => { // split philodendron leaf
    const L = 900; const p = new Path2D(); p.moveTo(512, 1000); p.bezierCurveTo(1010, 1040, 1060, 480, 512, 60); p.bezierCurveTo(-36, 480, 14, 1040, 512, 1000);
    M.fillStyle = '#fff'; M.fill(p); A.fillStyle = 'rgb(118,150,128)'; A.fillRect(0, 0, 512, S); A.fillStyle = 'rgb(106,106,128)'; A.fillRect(512, 0, 512, S);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
      const y = 930 - i * 105; A.strokeStyle = 'rgba(180,128,128,.8)'; A.lineWidth = 6; A.beginPath(); A.moveTo(512, y); A.quadraticCurveTo(512 + s * 200, y - 40, 512 + s * 470, y - 170); A.stroke();
      M.fillStyle = '#000'; const q = new Path2D(); q.moveTo(512 + s * 130, y - 72); q.quadraticCurveTo(512 + s * 300, y - 80, 512 + s * 560, y - 265); q.lineTo(512 + s * 560, y - 195); q.quadraticCurveTo(512 + s * 300, y - 60, 512 + s * 130, y - 72); M.fill(q);
    }
    stem([[512, 1020], [512, 80]], 11);
  });
  const a = A.getImageData(0, 0, S * 4, S * 2), m = M.getImageData(0, 0, S * 4, S * 2).data;
  for (let i = 0; i < m.length; i += 4) a.data[i + 3] = m[i];
  const t = new THREE.DataTexture(a.data, S * 4, S * 2, THREE.RGBAFormat);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
// cell rectangle in uv space (data rows run top-down, so v is flipped to point stem -> tip)
export const cellUV = (i) => { const x = (i % 4) / 4, y = (i >> 2) / 2; return (u, v) => [x + (.006 + u * .988) / 4, y + (.006 + (1 - v) * .988) / 2]; };
