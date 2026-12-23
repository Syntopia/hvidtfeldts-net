// The About page, set in light a hand's breadth under the surface of the pool. Red holds the plain text, green what shines gold.
import * as THREE from 'three';
import { ABOUT } from './about.js';

export class WaterPage {
  constructor(aniso) { this.aniso = aniso; this.links = []; this.hot = -1; this.aspect = 1; this.kind = null; }
  // one setting for wide screens and a narrower column for upright ones
  set(kind) {
    if (kind === this.kind) return; this.kind = kind;
    const tall = kind === 'tall', TW = tall ? 1000 : 1560, B = tall ? 50 : 47, LEAD = Math.round(B * 1.42), M = 70, c = document.createElement('canvas'), x = c.getContext('2d'), links = [];
    const body = (s = B) => { x.font = `400 ${s}px 'Alegreya Sans', sans-serif`; }, head = (s) => { x.font = `400 ${s}px Forum, serif`; }, PLAIN = 'rgb(255,0,0)', SOFT = 'rgb(165,0,0)', GOLD = 'rgb(0,255,0)', right = TW - M; let y = 0;
    const flow = (runs, size = B, lead = LEAD, col = PLAIN, set = body) => { let px = M; y += lead; set(size); const sp = x.measureText(' ').width;
      for (const [t, url] of runs) { const words = t.split(' '); let box = null; const shut = () => { if (box) links.push({ url, r: box }); box = null; };
        words.forEach((w, i) => { if (!w) { if (!i) px += sp; return; } const m = x.measureText(w).width; if (px + m > right) { shut(); y += lead; px = M; } x.fillStyle = url ? GOLD : col; x.fillText(w, px, y); if (url) { box ||= [px, y - size, px, y + size * .4]; box[2] = px + m; } px += m; if (i < words.length - 1) px += sp; }); shut(); } };
    const all = () => { links.length = 0; y = M * .4; x.textBaseline = 'alphabetic';
      flow([[ABOUT.title]], tall ? 124 : 128, tall ? 128 : 130, PLAIN, head); flow([[ABOUT.motto]], tall ? 45 : 58, tall ? 72 : 88, SOFT, head); y += LEAD * .6;
      for (const p of ABOUT.text) { flow(p); y += LEAD * .45; }
      y += LEAD * .4; flow([[ABOUT.contact]], B, LEAD, SOFT); y += M; };
    c.width = TW; c.height = 16; all(); c.height = Math.ceil(y); x.fillStyle = '#000'; x.fillRect(0, 0, TW, c.height); all(); // once to measure, once to write
    this.t?.dispose(); const t = this.t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, this.aniso);
    this.aspect = TW / c.height; this.links = links.map(l => ({ url: l.url, r: [l.r[0] / TW, 1 - l.r[3] / c.height, l.r[2] / TW, 1 - l.r[1] / c.height] }));
  }
  at(u, v) { return this.links.findIndex(({ r }) => u > r[0] - .008 && u < r[2] + .008 && v > r[1] && v < r[3]); }
}
