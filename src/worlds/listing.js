import * as THREE from 'three';
import { clamp, damp, smooth } from '../util.js';

// The script behind a structure, as large type hanging in the dark behind it. It is part of the scene: drawn after the sky and before
// everything else, so the structure stands in front. A script too long for the screen rolls slowly upwards and comes round again.
const LH = 56, FS = 38, GAP = 5, FONT = `${FS}px ui-monospace, Menlo, Consolas, monospace`; // line height and type size in the picture; blank lines between two rounds
const FRAG = `varying vec2 v;uniform sampler2D t;uniform vec2 uC,uS,uY,uX;uniform float uN,uOff,uRound,uA;
vec4 at(vec2 q){return texture2D(t,vec2(q.x,1.-q.y))*step(0.,q.y)*step(q.y,1.)*step(0.,q.x)*step(q.x,1.);}
void main(){vec2 p=vec2(v.x*uS.y,1.-v.y);float x=(p.x-uC.x)/uC.y+.5,y=(p.y-uY.x)/uS.x+uOff;
vec4 c=at(vec2(x,y/uN))+at(vec2(x,(y-uRound)/uN))*step(.01,uRound);
float m=smoothstep(uY.x-.02,uY.x+.06,p.y)*(1.-smoothstep(uY.y-.10,uY.y,p.y))*smoothstep(uX.x-.03,uX.x+.05,p.x)*(1.-smoothstep(uX.y-.09,uX.y,p.x));
gl_FragColor=c*m*uA;}`;
const KEY = /^(rule|set|#define|md|maxdepth|w|weight|maxobjects|minsize|seed|initial|colorpool)$/, PRIM = /^(box|sphere|grid|line)$/;

export class Listing {
  constructor() {
    this.u = { t: { value: null }, uC: { value: new THREE.Vector2(.5, 1) }, uS: { value: new THREE.Vector2(.034, 1) }, uY: { value: new THREE.Vector2(.06, .94) }, uX: { value: new THREE.Vector2(0, 9) }, uN: { value: 1 }, uOff: { value: 0 }, uRound: { value: 0 }, uA: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: FRAG,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); // not "transparent": it has to be drawn with the solid things, before them
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; this.a = 0; this.t = 0; this.speed = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  set(src) { if (src !== this.want) this.want = src; }
  draw(src) {
    this.src = src; const L = src.split('\n'), c = document.createElement('canvas'), g = c.getContext('2d'); g.font = FONT; const cw = g.measureText('0').width; this.cols = Math.max(...L.map(l => l.length)) + 1;
    c.width = Math.ceil(this.cols * cw); c.height = L.length * LH; g.font = FONT; g.textBaseline = 'middle';
    L.forEach((l, i) => { let x = 0; for (const w of l.split(/(\s+|[{}*>])/)) { if (!w) continue; g.fillStyle = KEY.test(w) ? '#efc67c' : PRIM.test(w) ? '#f3ead2' : /^[-+]?[\d.]/.test(w) ? '#7fd0c4' : '#b9d6cd'; g.fillText(w, x * cw, (i + .5) * LH); x += w.length; } });
    this.u.t.value?.dispose(); const t = this.u.t.value = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; this.n = this.u.uN.value = L.length; this.ratio = c.width / LH; this.t = 0; this.off = 0;
  }
  tick(dt, enter) {
    if (this.want !== this.src) { this.a = damp(this.a, 0, 7, dt); if (this.a < .02 || !this.src) { this.a = 0; this.draw(this.want); } } // the old one goes before the new one comes
    else this.a = damp(this.a, 1, 2.2, dt);
    this.u.uA.value = this.a * smooth(.75, 1, enter) * .62; this.t += dt;
    // a rest at the top, then a steady climb, quick enough to have shown everything before the next picture comes
    const over = this.n - this.rows; this.u.uRound.value = over > 0 ? this.n + GAP : 0;
    if (over > 0 && !this.calm) { this.off = (this.off + dt * Math.max(.9, over / 10) * smooth(1.2, 3, this.t)) % (this.n + GAP); this.u.uOff.value = this.off; } else if (over > 0) this.u.uOff.value = 0; else this.u.uOff.value = over / 2;
  }
  // where it hangs, in units of the picture's height: centred on the structure, clear of the menu and the text
  place(w, h) {
    const a = w / h, H = innerHeight, wide = innerWidth > 760, cx = a / 2 - .12 * clamp((a - 1.25) / .4), u = this.u; if (!this.n) return;
    const l = wide ? 190 / H : 0, r = wide ? a - (Math.min(64, Math.max(20, innerWidth * .04)) + 375) / H : a; u.uX.value.set(l, r);
    const room = wide ? Math.max(.5, 2 * Math.min(cx - l, r - cx)) : a * .94, lh = Math.min(.034, room / this.ratio); // smaller type where a long line would not fit
    u.uS.value.set(lh, a); u.uC.value.set(cx, lh * this.ratio); u.uY.value.set(wide ? .09 : .07, wide ? .97 : .46); this.rows = (u.uY.value.y - u.uY.value.x) / lh - 2;
  }
  dispose() { this.u.t.value?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
