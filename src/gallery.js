import * as THREE from 'three';
import { clamp, lerp, damp, ease } from './util.js';

// A gallery of renders for a world: prints hang on a slow helix around the eye.
// Drag or scroll to walk along it; a click brings a print forward, large; arrows step; Esc puts it back.
const R = 4.4, H = 1.55, GAP = .32, RISE = 2.05, FOV = 50;
const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
export const NFT_ALL = 'https://objkt.com/users/tz1Y4uhY4djMNY9wjCHYzhgDTgapXMQNwT2Q/created';
// NFT prints carry a small gold "NFT" mark in their corner, painted into the picture so it bends with the print
function badge(t) {
  const im = t.image, k = Math.min(1, 4096 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h); const u = Math.min(w, h) / 400, bw = 54 * u, bh = 24 * u, x = w - bw - 14 * u, y = h - bh - 14 * u;
  g.fillStyle = 'rgba(6,14,18,.78)'; g.beginPath(); g.roundRect(x, y, bw, bh, bh / 2); g.fill(); g.strokeStyle = 'rgba(239,198,124,.9)'; g.lineWidth = 1.2 * u; g.stroke();
  g.fillStyle = '#efc67c'; g.font = `600 ${12.5 * u}px "Alegreya Sans", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NFT', x + bw / 2, y + bh / 2 + .5 * u);
  const ct = new THREE.CanvasTexture(c); t.dispose(); return ct;
}

// a mention in print, on film or in a lecture: set in type, in the colours of the clearing
async function card(it) {
  await Promise.all(['64px Forum', '400 36px "Alegreya Sans"'].map(f => document.fonts.load(f))).catch(() => {});
  const w = 1450, h = 1000, M = 110, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
  const bg = g.createLinearGradient(0, 0, w * .4, h); bg.addColorStop(0, '#0d2a30'); bg.addColorStop(1, '#061318'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(239,198,124,.35)'; g.lineWidth = 2; g.strokeRect(46, 46, w - 92, h - 92);
  const wrap = (t) => { const L = ['']; for (const x of t.split(' ')) { const n = L.at(-1) ? L.at(-1) + ' ' + x : x; if (L.at(-1) && g.measureText(n).width > w - 2 * M) L.push(x); else L[L.length - 1] = n; } return L; };
  g.textBaseline = 'alphabetic'; g.fillStyle = '#efc67c'; g.font = '62px Forum'; g.fillText(it.pub, M, 190); if (it.year) { g.textAlign = 'right'; g.fillStyle = 'rgba(226,226,208,.7)'; g.font = '400 46px "Alegreya Sans"'; g.fillText(it.year, w - M, 190); g.textAlign = 'left'; }
  g.fillStyle = 'rgba(239,198,124,.5)'; g.fillRect(M, 236, 120, 2); g.fillStyle = '#f5e9cc'; g.font = '104px Forum'; let y = 390; for (const l of wrap(it.title)) { g.fillText(l, M, y); y += 116; }
  g.fillStyle = 'rgba(226,226,208,.85)'; g.font = '400 50px "Alegreya Sans"'; const N = wrap(it.note); y = h - 120 - (N.length - 1) * 62; for (const l of N) { g.fillText(l, M, y); y += 62; }
  return new THREE.CanvasTexture(c);
}

const VERT = `uniform float uBend,uW;varying vec2 vUv;
void main(){vUv=uv;vec3 p=position;float a=p.x/${R.toFixed(2)};p.x=mix(p.x,${R.toFixed(2)}*sin(a),uBend);p.z+=uBend*${R.toFixed(2)}*(1.-cos(a));
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
// the picture, with softly rounded corners and a hairline frame; dark and shimmering until it has loaded
const FRAG = `uniform sampler2D uMap;uniform float uHas,uA,uHi,uDim,uT;uniform vec2 uSize;varying vec2 vUv;
void main(){vec2 q=(vUv-.5)*uSize;vec2 h=uSize*.5-.035;float d=length(max(abs(q)-h,0.))-.035;float m=1.-smoothstep(-.004,.004,d);
vec3 c=uHas>.5?texture2D(uMap,vUv).rgb:vec3(.06,.08,.09)+.025*sin(uT*2.+vUv.x*6.);
float fr=smoothstep(-.03,-.012,d)*(1.-smoothstep(-.012,-.002,d));c=mix(c,vec3(.95,.86,.66),fr*(.18+.6*uHi));
c*=mix(1.,.28,uDim)*(1.+.12*uHi);gl_FragColor=vec4(c*uA,uA*m);}`;

export class Gallery {
  constructor(items) {
    this.items = items; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, .05, 60);
    this.k = 0; this.open = false; this.s = 0; this.ts = 0; this.f = -1; this.fk = 0; this.hov = -1; this.t = 0; this.drag0 = false;
    // the room darkens behind the prints
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { a: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float a;varying vec2 v;void main(){float r=length(v-.5);gl_FragColor=vec4(0.,.006,.01,a*(.72+.22*r));}' }));
    this.veil.frustumCulled = false; this.veil.renderOrder = -1; this.scene.add(this.veil);
    let at = 0;
    this.p = items.map((it, i) => {
      const a = clamp(it.aspect || 1.4, .55, 2.5), w = H * a; if (i) at += (w + this.p0w) / 2 / R + GAP / R; this.p0w = w;
      const u = { uMap: { value: null }, uHas: { value: 0 }, uA: { value: 0 }, uHi: { value: 0 }, uDim: { value: 0 }, uBend: { value: 1 }, uW: { value: w }, uT: { value: 0 }, uSize: { value: new THREE.Vector2(w, H) } };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H, 24, 1), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
      m.userData.i = i; this.scene.add(m);
      return { it, m, u, w, ang: at, hi: 0, dim: 0, f: 0, tex: 0 };
    });
    this.ray = new THREE.Raycaster(); this.cap = document.createElement('div'); this.cap.className = 'gcap'; this.cap.innerHTML = '<span class="t"></span><span class="y"></span><span class="nft">NFT</span><a class="go" target="_blank" rel="noopener">Open on Flickr</a><a class="all" target="_blank" rel="noopener">All NFTs on OBJKT</a>';
    this.tip = document.createElement('div'); this.tip.className = 'ghint'; document.body.append(this.cap, this.tip);
    this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
  }
  // where the helix is at a fractional index
  angle(s) { const n = this.p.length, i = clamp(Math.floor(s), 0, n - 1), j = Math.min(n - 1, i + 1), f = clamp(s - i, 0, 1); return lerp(this.p[i].ang, this.p[j].ang, f) + (s < 0 ? s * (GAP + H) / R : s > n - 1 ? (s - n + 1) * (GAP + H) / R : 0); }
  height(a) { return -a / (2 * Math.PI) * RISE; }
  show(on) {
    if (on === this.open) return; this.open = on; document.body.classList.toggle('gallery', on);
    if (on) { this.k = Math.min(this.k, .001); this.load(); } else this.focus(-1);
  }
  shut() { document.body.classList.remove('gfocus'); this.open = false; this.k = 0; this.focus(-1); document.body.classList.remove('gallery'); this.cap.classList.remove('on'); this.tip.classList.remove('on'); }
  load() { // nearest first, so what is in view comes in first
    const order = this.p.map((p, i) => i).sort((a, b) => Math.abs(a - this.s) - Math.abs(b - this.s)); let busy = 0; const next = () => { while (busy < 6 && order.length) { const i = order.shift(), p = this.p[i]; if (p.tex) continue; busy++; p.tex = 1; this.tex(p, 'z', () => { busy--; next(); }); } }; next();
  }
  tex(p, size, done) {
    // the site's own copies (public/gallery: '-s' for the ring, '-b' for the large view); the original host only if one is missing
    if (p.it.card) { if (p.drawn) return done?.(); p.drawn = true; card(p.it).then(t => apply(t)); return; }
    const it = p.it, remote = size === 'b' ? it.large : it.thumb || it.large.replace(/_b\.jpg$/, `_${size}.jpg`);
    const local = `${import.meta.env.BASE_URL}gallery/${it.id}-${size === 'b' ? 'b' : 's'}.jpg`;
    const get = (url, ok, fail) => loader.load(url, ok, undefined, fail);
    get(local, (t) => apply(t), () => get(remote, (t) => apply(t), () => { p.tex = 0; done?.(); }));
    function apply(t) { if (p.it.nft) t = badge(t); t.colorSpace = THREE.NoColorSpace; t.anisotropy = p.it.card ? 8 : 4; const old = p.u.uMap.value; p.u.uMap.value = t; p.u.uHas.value = 1; if (old && old !== t) old.dispose(); p.tex = size === 'b' ? 2 : Math.max(p.tex, 1); done?.(); }
  }
  focus(i) {
    this.f = i; if (i >= 0) { this.ts = i; const p = this.p[i]; if (p.tex < 2) { p.tex = 2; this.tex(p, 'b'); } const c = this.cap; c.querySelector('.t').textContent = p.it.title || 'Untitled'; const it = p.it; c.querySelector('.y').textContent = it.nft ? `${it.year}${it.editions ? ` · ${it.editions === 1 ? 'one of one' : `edition of ${it.editions}`}` : ''}` : it.card ? [it.pub, it.year].filter(Boolean).join(' · ') : it.year ? `about ${it.year}` : ''; const go = c.querySelector('.go'); go.href = it.page; go.textContent = it.go || (it.nft ? 'View on OBJKT' : 'Open on Flickr'); c.querySelector('.all').href = NFT_ALL; c.classList.toggle('isnft', !!it.nft); }
    this.cap.classList.toggle('on', i >= 0); document.body.classList.toggle('gfocus', i >= 0);
  }
  step(d) { if (this.f >= 0) this.focus(clamp(this.f + d, 0, this.p.length - 1)); else this.ts = clamp(Math.round(this.ts) + d, 0, this.p.length - 1); }
  drag(dx) { if (this.f >= 0) { this.drag0 = true; this.dx = (this.dx || 0) + dx; return; } this.ts = clamp(this.ts - dx * 3.2, -.4, this.p.length - .6); this.held = .25; }
  wheel(d) { if (this.f >= 0) return; this.ts = clamp(this.ts + d * .0035, -.4, this.p.length - .6); this.held = .35; }
  release() { if (this.f >= 0 && this.drag0) { if (Math.abs(this.dx) > .06) this.step(this.dx < 0 ? 1 : -1); } this.drag0 = false; this.dx = 0; }
  pick(ndc) { this.ray.setFromCamera(ndc, this.cam); const hit = this.ray.intersectObjects(this.p.filter(p => p.u.uA.value > .05).map(p => p.m))[0]; return hit ? hit.object.userData.i : -1; }
  click(ndc) {
    const i = this.pick(ndc);
    if (this.f >= 0) { if (i !== this.f) this.focus(-1); else this.focus(-1); return; }
    if (i >= 0) this.focus(i);
  }
  hover(ndc) { this.hov = this.open && this.f < 0 ? this.pick(ndc) : -1; return this.hov; }
  escape() { if (this.f >= 0) { this.focus(-1); return true; } if (this.open) { this.show(false); return true; } return false; }

  render(renderer, dt, w, h) {
    this.t += dt; this.k = damp(this.k, this.open ? 1 : 0, this.open ? 1.6 : 3.2, dt); const k = this.k;
    this.tip.classList.toggle('on', this.open && this.f < 0); this.tip.textContent = `${Math.round(clamp(this.ts, 0, this.p.length - 1)) + 1} of ${this.p.length} · ${matchMedia('(pointer: coarse)').matches ? 'swipe' : 'drag'} to walk along · ${matchMedia('(pointer: coarse)').matches ? 'tap' : 'click'} a picture`;
    if (k < .002 && !this.open) return;
    if ((this.held = (this.held || 0) - dt) < 0 && this.f < 0) this.ts = damp(this.ts, clamp(Math.round(this.ts), 0, this.p.length - 1), 5, dt); // settle on a picture
    this.s = damp(this.s, this.ts, 4.2, dt); this.fk = damp(this.fk, this.f >= 0 ? 1 : 0, 5, dt);
    const cam = this.cam, A = this.angle(this.s), Y = this.height(A); cam.aspect = w / h; cam.fov = clamp(2 * Math.atan(Math.tan(FOV * Math.PI / 360) / Math.min(1, cam.aspect / 1.2)) * 180 / Math.PI, FOV, 78); cam.updateProjectionMatrix();
    cam.position.set(0, Y, 0); cam.lookAt(Math.sin(A), Y - .02, -Math.cos(A)); cam.updateMatrixWorld();
    this.veil.material.uniforms.a.value = ease(k) * (.86 + .1 * this.fk);
    const th = Math.tan(cam.fov * Math.PI / 360);
    this.p.forEach((p, i) => {
      const e = clamp(k * 1.7 - Math.min(.7, Math.abs(i - this.s) * .06), 0, 1), arrive = ease(e); // the near ones arrive first, from further out
      const a = p.ang, r = R * (1 + 1.6 * (1 - arrive)), y = this.height(a) - 1.4 * (1 - arrive);
      p.f = damp(p.f, i === this.f ? 1 : 0, 5, dt); const f = ease(p.f);
      p.m.position.set(Math.sin(a) * r, y, -Math.cos(a) * r); p.m.rotation.set(0, -a, 0); p.m.quaternion.setFromEuler(p.m.rotation);
      if (f > .001) { // brought forward, flat and large
        const fit = Math.min(.76 * 2 * th / H, (cam.aspect < 1 ? .94 : .8) * 2 * th * cam.aspect / p.w), d = 1 / fit;
        this.v.set(0, .035 * 2 * th * d, -d).applyQuaternion(cam.quaternion).add(cam.position); p.m.position.lerp(this.v, f); this.q.copy(cam.quaternion); p.m.quaternion.slerp(this.q, f);
      }
      p.u.uBend.value = 1 - f; p.m.renderOrder = f > .01 ? 2 : 0;
      const look = Math.cos(a - A), vis = clamp((look + .25) / .6, 0, 1); // fade those that turn away
      p.hi = damp(p.hi, i === this.hov ? 1 : 0, 8, dt); p.dim = damp(p.dim, this.f >= 0 && i !== this.f ? 1 : 0, 5, dt);
      p.u.uA.value = arrive * Math.max(vis, f) * (1 - .15 * Math.min(1, Math.abs(this.height(a) - Y) / RISE)); p.u.uHi.value = p.hi; p.u.uDim.value = p.dim; p.u.uT.value = this.t; p.m.visible = p.u.uA.value > .003;
    });
    renderer.setRenderTarget(null); renderer.render(this.scene, cam);
  }
}
