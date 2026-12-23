import '@fontsource/forum/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/cormorant-garamond/latin-300-italic.css';
import '@fontsource/cinzel/latin-400.css';
import '@fontsource/italiana/latin-400.css';
import '@fontsource/marcellus/latin-400.css';
import '@fontsource/bodoni-moda/latin-400-italic.css';
import '@fontsource/playfair-display/latin-400-italic.css';
import './style.css';
import * as THREE from 'three';
import { Jungle, cookieTexture } from './jungle.js';
import { Pipeline } from './render.js';
import { Gallery } from './gallery.js';
import featured from '../tools/flickr-picker/featured.json';
import { PRESS } from './press.js';
import nfts from './nfts.json';
import { Artifact, DIRS, SCALE, R0, NODE_R, D1, CORE_R, SHELL_R } from './artifact.js';
import { Life } from './fx.js';
import { Sound } from './audio.js';
import { UI, WaterText } from './ui.js';
import { WaterPage } from './waterpage.js';
import { Pacing } from './pacing.js';
import { PROJECTS } from './projects.js';
import { WORLDS } from './worlds/index.js';
import { AA } from './worlds/base.js';
import { rt, clamp, lerp, damp, ease, smooth, prose } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = (x) => ({ value: x }), Y = V(0, 1, 0);
const canvas = document.getElementById('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(screen.width, screen.height) < 700 || /Mobi|Android/i.test(navigator.userAgent);
const breathe = () => new Promise(r => setTimeout(r, 0));

// the photographed forest (see tools/plate), shrunk where the hardware needs it
async function plates(max, aniso) {
  const load = async (n, srgb) => { const b = await createImageBitmap(await (await fetch(`${import.meta.env.BASE_URL}forest/${n}.webp`)).blob(), { premultiplyAlpha: 'none', imageOrientation: 'flipY' }); let im = b;
    if (b.width > max) { im = await createImageBitmap(b, { resizeWidth: max, resizeHeight: Math.round(b.height * max / b.width), premultiplyAlpha: 'none' }); }
    const t = new THREE.Texture(im); t.flipY = false; t.wrapS = n === 'far' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, aniso); t.needsUpdate = true; return t; };
  const [far, left, right] = await Promise.all(['far', 'near-left', 'near-right'].map(n => load(n))); return { far, left, right };
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.autoClear = false; renderer.setClearColor(0, 1);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  // the light of each world, seen from outside through its opened sphere: hues measured from what each world renders, made richer
  const HUE = { structure: '#c4f2dc', mandelbox: '#9dffb8', bulb: '#38e0c8', julia: '#ffc68c', polytopes: '#8ff0d0', knots: '#4a7dff', reaction: '#5a98ff', attractor: '#ffa466', physarum: '#4cc8ff', platonic: '#8fbcff', kifs: '#ffb48c', kleinian: '#b8e0a0' };
  const tmpC = new THREE.Color(1, 1, 1);
  const shared = { uGate: v(new THREE.Vector4()), uGateC: v(new THREE.Color()), uTime: v(0), uSunDir: v(V(.48, .95, -.877).normalize()), uSunCol: v(V(9.2, 9.0, 7.6)), uCookie: v(cookieTexture()), uShadow: v(null), uShadowM: v(new THREE.Matrix4()), uCore: v(new THREE.Vector4(0, 3.1, 0, 0)), uLeak: v(new THREE.Vector4(.001, 1, 2, 0)), uLeakR: v(new THREE.Matrix3()) };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .03, 160); await breathe();
  const maxT = renderer.capabilities.maxTextureSize, img = await plates(Math.min(maxT, small ? 4096 : 8192), renderer.capabilities.getMaxAnisotropy());
  const jungle = new Jungle(shared, small ? .5 : 1, img); scene.add(jungle.group); await breathe(); jungle.bakeShadow(renderer, shared);
  const art = new Artifact(renderer, shared, small), ROT0 = art.rot.clone(), Q1 = new THREE.Quaternion(); await breathe();
  { // one photograph of the clearing, for metal and enamel to reflect
    const floor = new THREE.Mesh(new THREE.CircleGeometry(13, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.006, .03, .035) })); scene.add(floor);
    const crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 160, crt); cc.position.set(0, 3.1, 0); cc.update(renderer, scene); const pm = new THREE.PMREMGenerator(renderer); art.env = pm.fromCubemap(crt.texture).texture; art.setEnv(art.env); art.envCube = crt.texture; scene.remove(floor); } // the raw cube is kept: the marched worlds reflect the clearing in it
  scene.add(art.group); const sun = new THREE.DirectionalLight(0xfff4e6, 9); sun.position.copy(shared.uSunDir.value).multiplyScalar(20); const fill = new THREE.DirectionalLight(0xbfe2e6, 1.5); scene.add(sun, fill);
  const pipe = new Pipeline(renderer, shared), life = new Life(shared, pipe, scene, small), sound = new Sound(), text = new WaterText(); pipe.final.u.uExp.value = 1.28; art.group.rotation.set(.16, .5, .1);
  life.onDrop = (p, r) => sound.drop(p, r); life.onBirds = (a) => sound.on && sound.bird(a);
  await Promise.race([document.fonts.load('200px Forum'), new Promise(r => setTimeout(r, 2500))]);

  // ---- size and quality
  const steps = small ? [1.8, 1.5, 1.2, .95, .75] : [1.5, 1.25, 1.15, 1.05, .9, .75, .6]; let qi = small ? 1 : 1, worldRT = rt(4, 4); const q0 = qi; // q0: the starting level, also the highest a step up returns to
  // the quality menu's choices, kept between visits: a locked level (null = automatic) and whether the fractal worlds use TAA
  const keep = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } }, kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  let qLock = kept('quality'); qLock = qLock != null && +qLock >= 0 && +qLock < steps.length ? +qLock : null; if (qLock != null) qi = qLock; AA.taa = kept('taa') !== '0'; let cap60 = kept('fps') !== 'free'; // cap60: at most 60 frames a second (off: as fast as the display refreshes)
  function resize() {
    const w = innerWidth, h = innerHeight, k = Math.min(steps[qi], devicePixelRatio * 1.25), a = w / h; renderer.setPixelRatio(1); renderer.setSize(w * k | 0, h * k | 0, false); pipe.resize(w * k | 0, h * k | 0, (small ? qi > 1 : qi > 4) ? 2 : 4); // never below 2 samples: the thin wires rely on them
    cam.aspect = a; cam.fov = clamp(2 * Math.atan(Math.tan(.5 * 46 * Math.PI / 180) / a) * 180 / Math.PI, 42, 74); cam.updateProjectionMatrix(); fitPipe(); if (S.world) sizeWorld();
  }
  function fitPipe() { art.u.uPxK.value = 2 * Math.tan(cam.fov * Math.PI / 360) / pipe.h; art.portalU.r.value.set(pipe.w, pipe.h); }
  // a ray-marched world has its own sharpness, so that a heavy one never softens the clearing or the text; in flight it is lighter still
  const WK = [1, .85, .72, .6, .5];
  function sizeWorld() { const s = S.world.scale * (S.world.P ? WK[S.world.soft || 0] * (S.mode === 'world' ? 1 : .74) : 1); worldRT.setSize(Math.max(2, pipe.W * s | 0), Math.max(2, pipe.H * s | 0)); S.world.resize(worldRT.width, worldRT.height); }

  // ---- state
  const S = { mode: 'intro', T: 0, speed: 1, u: 0, p: 0, sel: -1, next: -1, hover: -1, uiHover: -1, world: null, az: .35, taz: .35, faz: .35, fel: .10, vaz: 0, el: .10, tel: .10, vel: 0, R: 10.6, tR: 10.6, drip: 0, inT: 0, spin: 1, vp: 0, ap: 0, en: 0, ven: 0, ex: 0, enB: 1, turn: null, turnFor: -1, turnT: 0, link: false, turnD: 1, poly: null, about: false, wantAbout: false, queue: -1, ab: 0, abv: 0, abt: 0, abAz: 0, abZ: 1, abTZ: 1, wr: 0, quiet: 1, w: V(), al: V(), wm: V(), om: V(), vt: 0, orb: 4.6, px: 0, py: 0 };
  const C = V(0, 3.15, 0), ptr = { x: 0, y: 0, sx: 0, sy: 0, inside: false, down: false, moved: 0, id: null, px: 0, py: 0 };
  const rot0 = new THREE.Quaternion(), tmpV = V(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), look0 = V(), ray = new THREE.Raycaster(), a = V(), b = V(), c = V(), look = V(0, 1, 0), worlds = {};
  // a world is built ahead of need: its shaders compile on the driver's own threads, so the frame loop never waits on them
  const pend = {}, prepare = (i) => { const id = PROJECTS[i].world; if (worlds[id]) return Promise.resolve(worlds[id]); return pend[id] ||= (async () => {
    const w = WORLDS[id]({ renderer, env: art.env, cube: art.envCube, inside: art.inside(slot(i)), small }); pend[id + '.w'] = w; const sc = [];
    for (const v of Object.values(w)) { if (v?.isScene) sc.push(v); else if (v?.scene?.isScene && v.mesh) sc.push(v.scene); }
    try { await Promise.all(sc.map(x => renderer.compileAsync(x, w.cam || cam))); } catch (e) { /* compiled on first use instead */ }
    if (!worlds[id]) { w.tick(0, 0); const t = rt(16, 10); w.resize(16 * 8, 10 * 8); w.render(t); t.dispose(); renderer.setRenderTarget(null); worlds[id] = w; } return worlds[id]; })(); };
  const getWorld = (i) => { const id = PROJECTS[i].world; if (!worlds[id]) { const w = worlds[id] = pend[id + '.w'] || WORLDS[id]({ renderer, env: art.env, cube: art.envCube, inside: art.inside(slot(i)), small }); w.tick(0, 0); const t = rt(16, 10); w.resize(16 * 8, 10 * 8); w.render(t); t.dispose(); renderer.setRenderTarget(null); } return worlds[id]; };

  const slot = (i) => i < 0 ? i : (PROJECTS[i].sphere ?? i); // a work beyond the twelfth borrows a sphere for its flight
  // Everything that moves on a flight carries momentum: p, the way along the path, has a velocity that is steered rather than set,
  // and the structure turns on a curve without jolts. So a change of mind bends the motion instead of breaking it.
  // The turn is a minimum-jerk curve: it takes over the speed and the acceleration the structure has at this moment and brings both
  // to rest on the target. e is what remains of the rotation, as a vector; its fifth-degree polynomial is fitted once, here.
  const face = (i) => { S.turn = new THREE.Quaternion().setFromUnitVectors(art.worldDir(slot(i), a), S.dir).multiply(art.rot).normalize(); S.turnFor = i; S.turnT = 0;
    const T = S.turnD = calm ? .5 : 2.6, e0 = rotvec(tmpQ.copy(art.rot).multiply(rot0.copy(S.turn).invert()), V()), v0 = tangent(e0, S.w), D = 1e-3, a0 = tangent(e0.clone().addScaledVector(v0, D), S.w.clone().addScaledVector(S.al, D)).sub(v0).divideScalar(D); /* the full derivative: the frame of e turns too */
    const c1 = v0.multiplyScalar(T), c2 = a0.multiplyScalar(T * T / 2), mix = (x, y, z) => V().addScaledVector(e0, x).addScaledVector(c1, y).addScaledVector(c2, z);
    S.poly = [e0, c1, c2, mix(-10, -6, -3), mix(15, 8, 3), mix(-6, -3, -1)]; }; // coefficients of (t/T)^k
  // an angular velocity seen as the rate of change of the rotation vector e
  const tangent = (e, w) => { const th = e.length(), x = V().crossVectors(e, w), k = th < 1e-3 ? 1 / 12 : 1 / (th * th) - 1 / (2 * th * Math.tan(th / 2)); return w.clone().addScaledVector(x, -.5).addScaledVector(V().crossVectors(e, x), k); };
  const rotvec = (q, out) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); return out.set(q.x, q.y, q.z).multiplyScalar(l < 1e-9 ? 0 : s * 2 * Math.atan2(l, Math.abs(q.w)) / l); };
  const spinBy = (w, dt) => { const l = w.length(); if (l > 1e-7) art.rot.premultiply(tmpQ.setFromAxisAngle(tmpV.copy(w).divideScalar(l), l * dt)).normalize(); };
  function turning(dt) {
    S.turnT += dt; const x = Math.min(1, S.turnT / S.turnD), e = tmpV.set(0, 0, 0); for (let k = 5; k >= 0; k--) e.multiplyScalar(x).add(S.poly[k]);
    const l = e.length(); rot0.copy(art.rot); art.rot.copy(S.turn); if (l > 1e-7) art.rot.premultiply(tmpQ.setFromAxisAngle(e.divideScalar(l), l)); art.rot.normalize();
    if (dt > 0) { rotvec(rot0.invert().premultiply(art.rot), S.w).divideScalar(dt); S.al.copy(S.w).sub(S.wm).divideScalar(dt); S.wm.copy(S.w); S.w.addScaledVector(S.al, dt / 2); } // kept, so that the next turn can take over from here; the difference is the speed half a frame ago, hence the last term
  }
  const arm = (w) => { S.world = w; w.ch = w.prev = 0; w.mix = 1; if (w.cp) { w.cp = [...w.P[0]]; w.cq = [...w.Q[0]]; w.fp = w.fq = null; } w.tzoom = w.zoom = w.home?.zoom ?? 1; if (w.home) { w.yaw = w.tyaw = w.home.yaw; w.pitch = w.tpitch = w.home.pitch; } if (w.grow) w.grow(); sizeWorld(); };
  const LINK = .20; // how far out a switch swings before it flies on to the next sphere
  function select(i) {
    if (i === S.sel && S.mode !== 'back') return;
    S.wantAbout = false; if (S.mode === 'intro') { S.next = i; S.speed = 7; return; }
    S.queue = -1; if (S.about) closeAbout(); if (S.mode === 'clearing' && S.ab > .16) { S.queue = i; prepare(i); ui.current(i); return; } // the structure rises first; the flight sets off from there, see the frame
    if (i === S.sel && (S.mode === 'world' || S.mode === 'to')) return; // already there or on the way
    if (S.mode !== 'clearing') { S.next = i; prepare(i); history.replaceState(null, '', '#/' + PROJECTS[i].id); if (S.mode !== 'back') home(true); return; }
    document.body.classList.toggle('pale', !!PROJECTS[i].pale); const linked = S.link; S.link = false; S.sel = i; S.next = -1; S.mode = 'to'; if (!linked) { S.p = S.vp = S.ap = S.vt = 0; } S.en = S.ven = S.ex = 0; ui.current(i); ui.mark(-1); if (worlds[PROJECTS[i].world]) arm(worlds[PROJECTS[i].world]); else { S.world = null; const go = (w) => { if (S.sel === i && S.mode === 'to' && !S.world) arm(w); }; prepare(i).then(go, () => go(getWorld(i))); } // not built yet: set off at once, and hold short of the opening until it is
   
    if (!linked) { S.dir = V(Math.sin(S.az), .10, Math.cos(S.az)).normalize(); S.wm.copy(S.w); face(i); } art.hideHeart = slot(i); art.portal.visible = true; text.want = ''; sound.rush(4.6, true); S.clk = 0;
    history.replaceState(null, '', '#/' + PROJECTS[i].id); document.title = PROJECTS[i].title + ' · Hvidtfeldts.net';
  }
  // the About page: the structure goes back down into the pool, the eye rises over the water, and the text comes up in it
  const page = new WaterPage(renderer.capabilities.getMaxAnisotropy()), wu = pipe.water.u, pageC = V(), FAR = 7.4; let PITCH = 1.16;
  function about() {
    if (S.about) return; S.queue = -1; const named = () => { history.replaceState(null, '', '#/about'); document.title = 'About · Hvidtfeldts.net'; }; named(); ui.current(-1); ui.about(true);
    if (S.mode === 'intro') { S.next = -1; S.wantAbout = true; S.speed = 7; return; }
    if (S.mode !== 'clearing') { S.next = -1; home(true); S.wantAbout = true; named(); return; }
    S.wantAbout = false; S.about = true; S.uiHover = -1; if (S.ab < .02) { S.abAz = S.az; S.abZ = S.abTZ = 1; layPage(); } sound.rush(2.6, false); document.body.classList.add('about'); ui.back.hidden = false;
  }
  function layPage() { // as large as the view allows, clear of the menu; upright screens look down more steeply, so that the lines keep an even size
    PITCH = cam.aspect < 1 ? 1.40 : 1.16;
    page.set(cam.aspect < 1 ? 'tall' : 'wide'); wu.tText.value = page.t; const h = 2 * FAR * Math.tan(cam.fov * Math.PI / 360), w = h * cam.aspect, W = Math.min(w * (cam.aspect < 1 ? .94 : .56), h / Math.sin(PITCH) * (cam.aspect < 1 ? .74 : .84) * page.aspect), az = S.abAz;
    wu.uTextS.value.set(W, W / page.aspect); wu.uPageR.value.set(Math.cos(az), -Math.sin(az)); const o = cam.aspect > 1.2 ? w * .035 : 0; const up = cam.aspect < 1 ? h * .035 : 0; pageC.set(Math.cos(az) * o - Math.sin(az) * up, 0, -Math.sin(az) * o - Math.cos(az) * up); wu.uText.value.set(pageC.x, pageC.z, 0, 1);
  }
  function linkAt() { // the link under the pointer, allowing for the bend of the light at the surface
    const p = S.about && S.wr > .8 ? onWater() : null; if (!p) return -1; const d = ray.ray.direction, k = .16 * .752 / Math.sqrt(Math.max(.05, 1 - .5655 * (1 - d.y * d.y))), R = wu.uPageR.value, z = wu.uTextS.value, x = p.x + d.x * k - pageC.x, y = p.z + d.z * k - pageC.z; return page.at((x * R.x + y * R.y) / z.x + .5, (x * R.y - y * R.x) / z.y + .5);
  }
  function hotLink(i) { if (i !== page.hot) { page.hot = i; wu.uHot.value.set(...(i < 0 ? [2, 2, 2, 2] : page.links[i].r)); } canvas.style.cursor = i >= 0 ? 'pointer' : ''; }
  function closeAbout() { S.wantAbout = false; ui.about(false); if (!S.about) return; S.about = false; hotLink(-1); art.u.uWet.value = Math.max(art.u.uWet.value, .95 * S.ab); sound.rush(2.2, true); document.body.classList.remove('about'); ui.back.hidden = true; if (location.hash === '#/about') { history.replaceState(null, '', location.pathname + location.search); document.title = 'Hvidtfeldts.net'; } }
  function home(chain) { if (S.queue >= 0) { S.queue = -1; ui.current(-1); } if (S.about) return closeAbout(); if (!chain) { S.next = -1; if (S.wantAbout) closeAbout(); } if (S.mode !== 'world' && S.mode !== 'to') return; Object.values(gals).forEach(g => g.shut()); S.mode = 'back'; if (S.world?.P) sizeWorld(); S.enB = S.en / lerp(.3, 1, S.p); document.body.classList.remove('pale'); ui.close(); ui.current(-1); sound.world(-1); sound.rush(3.2, false); S.clk = 1; if (!chain || S.next < 0) { history.replaceState(null, '', location.pathname + location.search); document.title = 'Hvidtfeldts.net'; } } // on the way to another project the address already names it
  // the opening once more, in place: fade to dark, set everything back, and let it rise again
  function restart() { if (S.out == null) S.out = 1; }
  function reset() {
    if (S.sel >= 0) { art.open[slot(S.sel)] = 0; art.hideHeart = -1; art.portal.visible = false; ui.close(); ui.current(-1); sound.world(-1); }
    S.wantAbout = false; if (S.about) closeAbout(); S.queue = -1; S.ab = S.abv = S.abt = S.wr = 0;
    document.body.classList.remove('pale', 'ready'); history.replaceState(null, '', location.pathname); document.title = 'Hvidtfeldts.net';
    Object.assign(S, { mode: 'intro', T: calm ? 22.4 : 0, speed: 1, u: calm ? 1 : 0, p: 0, sel: -1, next: -1, world: null, az: .35, taz: .35, faz: .35, fel: .10, vaz: 0, el: .10, tel: .10, vel: 0, R: 10.6, tR: 10.6, drip: 0, inT: 0, spin: 1, turn: null, turnFor: -1, link: false, vp: 0, ap: 0, en: 0, ven: 0, ex: 0, hold: 0 });
    S.w.set(0, 0, 0); S.al.set(0, 0, 0); si = calm ? stops.length : 0; art.rot.copy(ROT0); art.u.uWet.value = calm ? .3 : 1; text.want = ''; fade = 0;
  }
  // a world's renders, hung on a helix around the eye; the live view waits behind them
  const nft = (w) => nfts.tokens.filter(t => t.world === w), GAL = { fragmentarium: [...nft('fragmentarium'), ...featured.fragmentarium], 'structure-synth': [...nft('structure-synth'), ...featured.structureSynth.flatMap(p => p.id === '3393495068' ? [p, ...PRESS] : [p])] }, gals = {};
  const G = () => S.mode === 'world' && S.sel >= 0 && GAL[PROJECTS[S.sel].id]?.length ? (gals[S.sel] ||= new Gallery(GAL[PROJECTS[S.sel].id])) : null;
  const GO = () => { const g = G(); return g && g.open ? g : null; };
  function gallery(on) { const g = G(); if (!g) return; g.show(on); if (on) ui.list(false); }
  function chapter(k) { if (S.mode !== 'world') return; const nc = PROJECTS[S.sel].chapters.length; k = (k + nc) % nc; S.world.setChapter(k); ui.chapter(S.sel, k); }
  const ui = new UI({ about, select, home: () => home(), chapter, gallery, picture: (id) => { const g = G(); if (!g) return; const k = g.p.findIndex(p => p.it.id === id); g.show(true); ui.list(false); if (k >= 0) { g.s = g.ts = k; g.load(); g.focus(k); } }, hover: (i) => { S.uiHover = i; S.uiAt = performance.now(); if (i >= 0) { clearTimeout(S.warm2); S.warm2 = setTimeout(() => S.uiHover === i && prepare(i), 260); } }, restart, sound: () => sound.toggle() });

  // ---- input
  const setPtr = (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; ptr.inside = e.pointerType === 'mouse' || ptr.down; };
  const zoom = (d) => { if (S.about) S.abTZ = clamp(S.abTZ * Math.exp(d * .0006), .55, 1.12); else if (GO()) GO().wheel(d); else if (S.mode === 'world') S.world.wheel(d); else S.tR = clamp(S.tR * Math.exp(d * .0008), 6.2, 11.2); };
  const touches = new Map(); let gap = 0; const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { gap = spread(); ptr.moved = 1; } if (touches.size > 1) return; ptr.down = true; ptr.moved = 0; ptr.id = e.pointerId; ptr.px = e.clientX; ptr.py = e.clientY; setPtr(e); canvas.setPointerCapture(e.pointerId); ui.list(false); if (S.mode === 'intro') S.speed = Math.max(S.speed, 3); if (S.world) S.world.ptr.set(ptr.x, ptr.y); });
  canvas.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size > 1) { if (touches.size === 2) { const g = spread(); zoom(Math.log(gap / g) * 900); gap = g; } return; }
    setPtr(e); if (S.about) hotLink(ptr.down ? -1 : linkAt()); else if (GO()) canvas.style.cursor = GO().hover(ptr) >= 0 ? 'pointer' : ''; else if (S.mode === 'world') { const w = S.world; w.ptr.set(ptr.x, ptr.y); w.moved = w.hasPtr = true; }
    if (!ptr.down || e.pointerId !== ptr.id) return; const dx = (e.clientX - ptr.px) / innerHeight, dy = (e.clientY - ptr.py) / innerHeight; ptr.moved += Math.abs(dx) + Math.abs(dy); ptr.px = e.clientX; ptr.py = e.clientY;
    if (S.about) { const p = onWater(); if (p) pipe.ripples.drop(p.x, p.z, .2, -.05); } else if (GO()) GO().drag(dx); else if (S.mode === 'world') S.world.drag(dx, dy); else if (S.mode === 'clearing' || S.mode === 'intro') { S.taz -= dx * 2.4; S.tel = clamp(S.tel + dy * 1.1, -.16, .62); }
  });
  const up = (e) => { touches.delete(e.pointerId); if (!ptr.down || touches.size) return; ptr.down = false; setPtr(e); if (S.about) { const i = e.type === 'pointerup' && ptr.moved < .012 ? linkAt() : -1; if (i >= 0) window.open(page.links[i].url, '_blank', 'noopener'); else if (ptr.moved < .012) splash(); if (e.pointerType !== 'mouse') { ptr.inside = false; hotLink(-1); } return; } if (GO() && !(e.type === 'pointerup' && ptr.moved < .012)) GO().release(); if (e.type === 'pointerup' && ptr.moved < .012) { if (S.mode === 'clearing') { const i = pick(); if (i >= 0) select(i); else splash(); } else if (GO()) GO().click(ptr); else if (S.mode === 'world') S.world.click(); } if (e.pointerType !== 'mouse') { ptr.inside = false; if (S.world) S.world.hasPtr = false; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { ptr.inside = false; if (S.world) S.world.hasPtr = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY); }, { passive: false });
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Escape') { ui.list(false); if (!GO()?.escape()) home(); } else if (GO() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) GO().step(e.key === 'ArrowRight' ? 1 : -1); else if (GO() && e.key === 'Enter' && GO().f < 0) GO().focus(Math.round(GO().ts)); else if ((e.key === 'f' || e.key === 'F') && S.mode === 'clearing') S.showFont = text.cycle(); else if (S.mode === 'world' && e.key === 'ArrowRight') chapter(S.world.ch + 1); else if (S.mode === 'world' && e.key === 'ArrowLeft') chapter(S.world.ch - 1); else if (S.mode === 'clearing' && e.key === 'ArrowLeft') S.taz -= .35; else if (S.mode === 'clearing' && e.key === 'ArrowRight') S.taz += .35; });
  addEventListener('resize', () => { resize(); if (S.ab > 0) layPage(); }); addEventListener('hashchange', () => { const i = PROJECTS.findIndex(p => '#/' + p.id === location.hash); i >= 0 ? select(i) : location.hash === '#/about' ? about() : home(); });
  function pick() { ray.setFromCamera(ptr, cam); let best = -1, bd = 1e9; for (let i = 0; i < 12; i++) { art.worldPos(i, a); const t = b.copy(a).sub(ray.ray.origin).dot(ray.ray.direction); if (t > 0 && t < bd && ray.ray.distanceToPoint(a) < NODE_R * SCALE * 1.45) { best = i; bd = t; } } return best; }
  function onWater() { ray.setFromCamera(ptr, cam); const d = ray.ray.direction; if (d.y > -.02) return null; const t = -cam.position.y / d.y; return t < 20 ? ray.ray.at(t, c) : null; }
  function splash() { const p = onWater(); if (p) { pipe.ripples.drop(p.x, p.z, .22, -.16); sound.drop({ x: p.x, y: 0, z: p.z }, 1.3); } }

  // ---- water shed by the metal
  function shed(dt, cy) {
    const wet = art.u.uWet.value, r = R0 * SCALE, u = S.u;
    if (cy < r && cy > -r) { const rr = Math.sqrt(r * r - cy * cy); for (let i = 0; i < 2; i++) { const k = Math.random() * 6.283; pipe.ripples.drop(Math.cos(k) * rr, Math.sin(k) * rr, .22, (Math.random() - .42) * .05); } }
    S.drip += dt * (u < .05 ? (cy > -.6 ? 190 * smooth(0, 1, wet) * smooth(-.6, 1, cy) : 0) : 5 + 60 * Math.max(0, wet - .3));
    while (S.drip > 1) { S.drip--; if (u < .05) { const ph = Math.random() * 6.283, th = Math.PI * (.62 + .38 * Math.sqrt(Math.random())); a.set(Math.sin(th) * Math.cos(ph) * r, cy + Math.cos(th) * r, Math.sin(th) * Math.sin(ph) * r); } else { const i = Math.random() * 12 | 0; art.worldPos(i, a); a.x += (Math.random() - .5) * .25; a.z += (Math.random() - .5) * .25; a.y -= NODE_R * SCALE * (.9 + Math.random() * .2); } if (a.y > .02) life.drip(a); }
  }
  // ---- sounds of the mechanism, struck as each joint passes its stop
  const stops = [.015, .05, .10, .16, .22, .30, .38, .46, .52, .58, .63, .68, .74, .79, .84, .89, .94, .985]; let si = 0;

  const cap = document.createElement('div'); cap.className = 'caption'; cap.setAttribute('aria-hidden', 'true'); cap.append(document.createElement('span'), document.createElement('span')); cap.lastChild.className = 'year'; document.body.append(cap); S.capI = -1;
  const fps = document.createElement('div'); fps.className = 'fps'; const fpsT = document.createElement('button'), pace = new Pacing(), qb = document.createElement('button'); qb.className = 'qb'; qb.title = 'Quality and anti-aliasing'; qb.setAttribute('aria-expanded', 'false'); fps.append(fpsT, ' · ', qb);
  fpsT.className = 'qb'; fpsT.textContent = '– fps'; fpsT.title = 'Frame pacing monitor'; const paceOpen = (on) => { pace.show(on); fpsT.setAttribute('aria-expanded', on); }; paceOpen(false); fpsT.onclick = () => paceOpen(!pace.on); pace.close.onclick = () => { paceOpen(false); fpsT.focus({ preventScroll: true }); };
  const qp = document.createElement('div'); qp.className = 'qpanel'; qp.hidden = true; document.body.append(fps, qp);
  const own = () => S.mode === 'world' && S.world?.P; // is it the world's sharpness that counts here, or the clearing's
  const qLabel = () => `q${qi}${qLock == null ? ' auto' : ' locked'}${own() && S.world.soft ? ` · world ${WK[S.world.soft] * 100 | 0}%` : ''}${AA.taa ? '' : ' · TAA off'}${cap60 ? '' : ' · uncapped'}`;
  function qMenu() {
    qp.replaceChildren(); const head = (t) => { const h = document.createElement('p'); h.textContent = t; qp.append(h); };
    const opt = (t, on, f) => { const b = document.createElement('button'); b.textContent = t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { f(); qMenu(); qb.textContent = qLabel(); }; qp.append(b); };
    head('Resolution'); opt('Auto', qLock == null, () => { qLock = null; keep('quality', null); frames = 0; avg = 16; });
    steps.forEach((k, i) => opt(`q${i} · ${k}×`, qLock === i, () => { qLock = i; keep('quality', i); if (qi !== i) { qi = i; resize(); } }));
    head('Anti-aliasing'); opt(AA.taa ? 'TAA on' : 'TAA off', AA.taa, () => { AA.taa = !AA.taa; keep('taa', AA.taa ? null : '0'); });
    head('Frame rate'); opt('Max 60 fps', cap60, () => { cap60 = true; keep('fps', null); }); opt('Uncapped', !cap60, () => { cap60 = false; keep('fps', 'free'); frames = 0; avg = 16; });
  }
  const qOpen = (on) => { qp.hidden = !on; qb.setAttribute('aria-expanded', on); if (on) qMenu(); };
  qb.onclick = () => qOpen(qp.hidden); addEventListener('pointerdown', (e) => { if (!qp.hidden && !qp.contains(e.target) && e.target !== qb) qOpen(false); }); qb.textContent = qLabel();
  // Even steps matter more to the eye than many: every frame is held for the same whole number of screen refreshes. When the work
  // no longer fits, all frames get one refresh more, down to 30 a second, rather than some being late; now and then a quicker beat is tried.
  const beat = { ticks: [], R: 1000 / 60, prev: 0, shown: 0, n: 1, late: 0, seen: 0, bad: 0, since: 0, wait: 5, tried: false };
  const canSoften = () => own() ? (S.world.soft || 0) < WK.length - 1 : qi < SOFT;
  function soften(d) { frames = 0; avg = 16; if (own()) { S.world.soft = (S.world.soft || 0) + d; sizeWorld(); } else { qi += d; resize(); } }
  function onBeat(now) {
    const d = now - beat.prev; beat.prev = now; if (d > 2 && d < 60) { beat.ticks.push(d); if (beat.ticks.length > 90) beat.ticks.shift(); }
    if (beat.ticks.length >= 30 && beat.ticks.length % 10 === 0) { const s = [...beat.ticks].sort((x, y) => x - y); const m = s[s.length * .15 | 0], near = s.filter(d => Math.abs(d / m - 1) < .25), R = clamp(near.reduce((x, y) => x + y, 0) / near.length, 4, 34); if (Math.abs(R / beat.R - 1) > .2) beat.n = Math.max(1, Math.round(beat.n * beat.R / R)); /* another screen: same pace, other count */ beat.R = R; }
    const z = S.mode === 'world'; if (z !== beat.z) { if (z) beat.home = beat.n; else if (beat.home) beat.n = beat.home; beat.z = z; beat.seen = beat.late = beat.bad = 0; } // a world may run faster; on leaving it, take up the clearing's pace at once
    const R = beat.R, lo = cap60 ? Math.max(1, Math.round(1000 / 60 / R)) : 1, hi = Math.max(lo, Math.floor(33.9 / R)); beat.n = clamp(beat.n, lo, hi);
    const gap = now - beat.shown; if (gap < (beat.n - .4) * R) return false;
    if (fade < 1) beat.seen = beat.late = 0; // the first seconds stutter while things load: no judgement yet
    else if (gap < 250) { beat.seen++; beat.since += gap / 1000; if (gap > (beat.n + .5) * R) beat.late++; }
    beat.shown = now;
    if (beat.seen >= 40) { const bad = beat.late / beat.seen, fly = S.mode === 'to' || S.mode === 'back', n60 = Math.max(lo, Math.round(1000 / 60 / R)); beat.seen = beat.late = 0;
      // automatic quality goes for 60 frames a second: a softer picture first, and a slower pace only when nearly half the frames would be late anyway
      const soft = qLock == null && canSoften() && beat.n >= n60; beat.bad = bad > (soft ? .3 : .45) ? beat.bad + 1 : 0;
      if (soft && !fly && (beat.bad > 1 || beat.n > n60)) { if (now - upAt < 6000) upWait = Math.min(upWait * 2, 256); soften(1); beat.n = n60; beat.bad = 0; beat.since = 0; }
      else if (beat.bad > 1 && beat.n < hi && !(soft && !fly)) { if (beat.tried && beat.since < 4) beat.wait = Math.min(beat.wait * 2, 60); beat.n++; beat.bad = 0; beat.since = 0; beat.tried = false; }
      else if (bad < .25 && beat.n > lo && beat.since > beat.wait && !fly) { beat.n--; beat.since = 0; beat.tried = true; } }
    return true;
  }
  let last = performance.now(), avg = 16, frames = 0, hidden = false, fade = 0, upAt = -1e9, upWait = 20; const SOFT = small ? 3 : 4; const idle = { x: 0, y: 0 };
  document.addEventListener('visibilitychange', () => { hidden = true; });
  function tick(now) { // a frame, and its entry in the pacing monitor
    const was = beat.shown, c = performance.now(); frame(now); if (beat.shown === was) return;
    pace.add(now - was, performance.now() - c, beat.R, beat.n, qLabel().replace(/ (auto|locked).*?(?= · world|$)/, '')); pace.update(now, `${pipe.W} × ${pipe.H}`);
  }
  function frame(now) {
    if (!onBeat(now)) return; // at most 60 frames a second, also on faster displays, unless uncapped in the menu
    let raw = Math.max(0, now - last) / 1000; last = now; if (hidden) { hidden = false; raw = 1 / 60; avg = 16; frames = 0; } const dt = Math.min(raw, .05), t = shared.uTime.value += dt; S.frames = frames++;
    if ((S.fpsT = (S.fpsT || 0) + raw) > .5) { fpsT.textContent = `${Math.round(1000 / avg)} fps · ${avg.toFixed(1)} ms`; qb.textContent = qLabel(); S.fpsT = 0; } // debug
    if (raw < .25) avg = lerp(avg, raw * 1000, .03);
    // quality: onBeat() softens the picture to hold 60 frames a second; here, further down if even 30 cannot be held, and back up after a long steady stretch.
    // A step up that has to be taken back within six seconds doubles the wait before the next try, so it does not see-saw.
    if (qLock != null || S.mode === 'to' || S.mode === 'back') { } // locked from the menu: no automatic changes; nor in the middle of a flight, where it would show as a hitch
    else if (((frames > 110 && avg > 1000 / 29) || (frames > 45 && avg > 42 && fade >= 1)) && (own() ? canSoften() : qi < steps.length - 1)) { /* gradual: below 30 fps; fast: below about 24 */ if (now - upAt < 6000) upWait = Math.min(upWait * 2, 256); soften(1); }
    else if ((own() ? S.world.soft > 0 : qi > q0) && frames > upWait * 60 && avg < 17.6 && beat.n <= Math.max(1, Math.round(1000 / 60 / beat.R))) { /* up again after holding 60 */ soften(-1); upAt = now; }
    fade = Math.min(1, fade + dt / (calm ? .6 : 2.6)); if (S.out != null && (S.out -= dt / .7) <= 0) { S.out = null; reset(); } pipe.final.u.uFade.value = ease(fade) * (S.out != null ? ease(S.out) : 1);

    if (S.mode === 'intro') { S.T += dt * S.speed; S.u = clamp((S.T - 10.5) / 12); if (S.T > 22.5) { S.mode = 'clearing'; S.speed = 1; document.body.classList.add('ready'); if (S.next >= 0) select(S.next); else if (S.wantAbout) about(); } if (S.T > 9) document.body.classList.add('ready'); }
    while (si < stops.length && S.u > stops[si]) { a.copy(DIRS[si % 12]).multiplyScalar(2).add(C); sound.clank(a, .8 + (si * 7 % 5) * .17, si > 8 ? .6 : 1); si++; }
    { // how far the clearing has given way to the About page: a critically damped spring with an eased aim, so it can be turned round at any moment
      const k = calm ? 9 : S.about ? 1.55 : 1.9, h = dt / 2; S.abt = damp(S.abt, S.about ? 1 : 0, k * 1.6, dt); for (let j = 0; j < 2; j++) { S.abv += (k * k * (S.abt - S.ab) - 2 * k * S.abv) * h; S.ab += S.abv * h; } if (!S.about && S.ab < 5e-4) S.ab = S.abv = S.abt = 0;
      S.wr = clamp(S.wr + (S.about ? (S.ab > .80 ? dt / (calm ? .4 : 2.8) : 0) : -dt / .8)); S.abZ = damp(S.abZ, S.abTZ, 4, dt); wu.uText.value.z = S.wr; wu.uStill.value = lerp(1, .45, smooth(.5, 1, S.ab)); if (S.queue >= 0 && S.ab <= .16 && S.mode === 'clearing') { const i = S.queue; S.queue = -1; select(i); } }
    const rise = ease((S.T - 2) / 7.5), sunk = lerp(clamp(S.ab), smooth(0, 1, clamp(S.ab)), .35), veil = smooth(.50, .96, S.ab), cy = lerp(lerp(-1.95, C.y, rise) + Math.sin(t * .55) * .05 * rise, -5.6, sunk); /* it never stops on the way down: the dark water has closed over it before it is left out */ art.group.visible = veil < .9995; wu.uVeil.value.set(0, cy, 0, veil); jungle.lid.visible = S.ab > 0; art.group.position.y = cy; art.u.uCentre.value.set(0, cy, 0);
    art.u.uWet.value = S.T < 9 ? 1 : damp(art.u.uWet.value, .22, .09 * S.speed, dt); art.u.uSeam.value = smooth(.0, .05, S.u) * (1 - smooth(.2, .5, S.u)) * .10; shed(dt, cy);

    // flight
    const inside = S.mode === 'world';
    const vt = S.mode === 'to' && !S.world && S.p > .2 ? 0 : S.mode === 'to' ? 1 / (calm ? .9 : 4.8) : S.mode === 'back' ? -1 / (calm ? .8 : S.next >= 0 ? 2.5 : 3.4) : 0; if ((S.mode === 'to' || vt) && !(S.p <= 0 && vt < 0)) { S.vt = damp(S.vt, vt, calm ? 30 : 7, dt); const k = calm ? 24 : 6, h = dt / 2; for (let j = 0; j < 2; j++) { S.ap = (S.ap + k * k * (S.vt - S.vp) * h) / (1 + 2 * k * h); S.vp += S.ap * h; } } else S.vp = S.ap = S.vt = 0; // even the push is eased in
    if (S.mode === 'to') { S.p = clamp(S.p + S.vp * dt); if (S.clk === 0 && S.p > .40) { S.clk = 1; } if (S.p >= 1) { S.mode = 'world'; if (S.world.P) sizeWorld(); frames = 0; avg = 16; /* judge the speed afresh, not by the flight */ S.inT = 0; ui.open(S.sel); ui.gallery(GAL[PROJECTS[S.sel].id]?.filter(p => !p.card).length || 0); sound.world(slot(S.sel), PROJECTS[S.sel].id); } }
    else if (S.mode === 'back') { S.p = clamp(S.p + S.vp * dt); if (S.next >= 0 && S.p < .42 && S.turnFor !== S.next) face(S.next); /* on the way out, the clearing already turns the next sphere towards the eye */
      if (S.p <= (S.next < 0 ? 0 : LINK)) { S.mode = 'clearing'; art.open[slot(S.sel)] = 0; art.hideHeart = -1; art.portal.visible = false; S.sel = -1; S.world = null; S.spin = 0; if (S.next >= 0) { S.link = true; select(S.next); } else { S.turn = null; if (S.wantAbout) about(); } if (S.mode === 'clearing') S.turnFor = -1; } }
    if (S.turn && S.mode !== 'clearing' && S.mode !== 'intro') turning(dt);
    const hov = S.mode === 'clearing' && !S.about ? (S.uiHover >= 0 ? S.uiHover : ptr.inside && !ptr.down ? pick() : -1) : -1;
    if (hov !== S.hover) { S.hover = hov; if (!S.about) canvas.style.cursor = hov >= 0 ? 'pointer' : ''; ui.mark(hov); if (hov >= 0) { sound.chime(slot(hov), art.worldPos(slot(hov), a)); clearTimeout(S.warm); S.warm = setTimeout(() => S.hover === hov && prepare(hov), 260); } S.hovAt = t; S.nameAt = t + 1.1; }
    if (S.showFont) { text.want = S.showFont; S.nameAt = t + 2.8; S.showFont = null; } // F: show the new typeface by its own name
    if (S.mode === 'clearing') text.want = hov >= 0 ? (t - S.hovAt > .3 ? PROJECTS[hov].title : text.want) : t > (S.nameAt || 0) ? '' : text.want; // a name waits for the pointer to settle, so a sweep across the spheres writes nothing else if (S.mode === 'intro') text.want = '';
    text.update(dt);
    S.om.set(0, 0, 0); // the turning wished for in the clearing: the idle drift, and the tilt a hovered name asks for
    if (S.mode === 'clearing' || S.mode === 'intro') { S.spin = damp(S.spin, hov >= 0 ? .12 : 1, 1.6, dt); S.om.copy(a.set(Math.sin(t * .05) * .12, 1, Math.cos(t * .05) * .12).normalize()).multiplyScalar(.075 * S.spin * (calm ? .4 : 1)); }
    if (S.mode === 'clearing' && !S.about && S.uiHover >= 0 && performance.now() - S.uiAt > 220) { // a work named in the list turns to face the eye: the eye orbits, and the clearing tips what the orbit cannot reach
      const d = art.worldDir(slot(S.uiHover), c), e = Math.asin(clamp(d.y, -1, 1)), ce = clamp(e, -.08, .48), h = Math.atan2(d.x, d.z);
      let dz = h - S.taz; dz -= Math.round(dz / 6.2832) * 6.2832; S.taz += dz; S.tel = ce;
      if (Math.abs(e - ce) > .01) { tmpQ.setFromUnitVectors(d, b.set(Math.sin(h) * Math.cos(ce), Math.sin(ce), Math.cos(h) * Math.cos(ce))); S.om.addScaledVector(rotvec(tmpQ, tmpV), 1.7); } }
    if (S.mode === 'clearing' || S.mode === 'intro') { // speed and acceleration both change gradually, whatever is asked
      const k = 6, h = dt / 2; for (let n = 0; n < 2; n++) { S.al.addScaledVector(tmpV.copy(S.om).sub(S.w), k * k * h).multiplyScalar(1 / (1 + 2 * k * h)); S.w.addScaledVector(S.al, h); spinBy(S.w, h); } }
    for (let i = 0; i < 12; i++) { const g = i === slot(hov) ? 1 : i === slot(S.sel) ? .5 * (1 - smooth(.35, .6, S.p)) : 0; art.glow[i] = damp(art.glow[i], g, g > art.glow[i] ? 5 : 2.2, dt); }
    if (S.sel >= 0) art.open[slot(S.sel)] = ease((S.p - .36) / .32);

    // the eye
    const ib = ease((S.T - 1) / 13); { // the orbit is a critically damped spring: it gathers speed gently, then settles; slower when a name in the list turns the work to face us
      S.orb = damp(S.orb, S.uiHover >= 0 ? 2.2 : 5.5, S.uiHover >= 0 ? 20 : 2, dt); const w = S.orb, h = dt / 2; S.faz = damp(S.faz, S.taz, w * 1.6, dt); S.fel = damp(S.fel, S.tel, w * 1.6, dt); for (let k = 0; k < 2; k++) { S.vaz += (w * w * (S.faz - S.az) - 2 * w * S.vaz) * h; S.az += S.vaz * h; S.vel += (w * w * (S.fel - S.el) - 2 * w * S.vel) * h; S.el += S.vel * h; } } S.R = damp(S.R, S.tR, 2.6, dt); S.px = damp(S.px, ptr.inside ? ptr.x : 0, 3, dt); S.py = damp(S.py, ptr.inside ? ptr.y : 0, 3, dt); idle.x = damp(idle.x, S.px, 2.4, dt); idle.y = damp(idle.y, S.py, 2.4, dt);
    S.quiet = damp(S.quiet ?? 1, S.about ? .12 : 1, 1.4, dt); const sway = calm ? 0 : S.quiet /* the eye keeps nearly still while there is something to read */, az = S.az + (Math.sin(t * .07) * .05 + idle.x * .035) * sway, el = S.el + Math.sin(t * .09) * .010 * sway + idle.y * .015, R = S.R * lerp(.74, 1, ib) * Math.max(1, Math.min(1.06, .8 / cam.aspect));
    const P0 = a.set(Math.sin(az) * Math.cos(el) * R, Math.max(.32, lerp(.75, 2.0, ib) + Math.sin(el) * R), Math.cos(az) * Math.cos(el) * R); look.set(0, lerp(.75, 2.45, ib), 0);
    const portal = S.sel >= 0 && S.p > 0;
    if (portal) { const n = S.dir, cen = b.copy(n).multiplyScalar(D1 * SCALE).add(art.group.position); const e1 = ease(S.p / .62), e2 = ease((S.p - .50) / .50) ; const P1 = c.copy(cen).addScaledVector(n, 1.25); cam.position.copy(P0).lerp(P1, e1).lerp(cen, e2); look.lerp(cen, ease(S.p / .45)); if (e2 > .3) look.copy(cen).addScaledVector(n, -2 * ease((e2 - .3) / .4)); }
    else cam.position.copy(P0);
    if (S.ab > 0) { const k = smooth(0, 1, clamp(S.ab)), D = FAR * S.abZ; cam.position.lerp(tmpV.set(Math.sin(S.abAz) * Math.cos(PITCH) * D + idle.x * .10 * Math.cos(S.abAz), Math.sin(PITCH) * D, Math.cos(S.abAz) * Math.cos(PITCH) * D - idle.x * .10 * Math.sin(S.abAz)), k); look.lerp(tmpV.set(0, 0, 0), k); }
    cam.lookAt(look); cam.updateMatrixWorld(); fill.position.copy(cam.position).add(V(0, 9, 0)).applyAxisAngle(Y, .5); sound.stir(12, (i) => art.worldPos(i, tmpV), cam.matrixWorldInverse, dt, art.group.visible); sound.update(cam, S.u, S.ab, S.mode === 'to' || S.mode === 'back' ? Math.sin(Math.PI * clamp(S.p)) : 0);

    if (pipe.use((S.mode === 'to' || S.mode === 'back') && S.p > .10 ? 1 : 0)) fitPipe(); // in full motion a lighter picture will do
    if (!(S.world && S.p > .7)) S.through = false;
    // a world seen through the opened shell, then entered
    if (S.world && (inside || S.p > .34)) { const w = S.world; S.inT = inside ? Math.min(1, S.inT + dt / 1.4) : S.mode === 'back' ? Math.min(S.inT, S.p) : 0; if (S.mode !== 'back') S.ex += dt * (inside ? 1 : S.vp * (calm ? .9 : 4.8)); /* seconds since the plates opened: one clock runs straight through the crossing, so the approach is a single move */ const en = S.mode === 'back' ? S.enB * lerp(.3, 1, S.p) : ease(S.ex / (calm ? 1.2 : 5.2)), k = calm ? 14 : 8, h = dt / 2; for (let j = 0; j < 2; j++) { S.ven = (S.ven + k * k * (en - S.en) * h) / (1 + 2 * k * h); S.en += S.ven * h; } if (inside && Math.abs(1 - S.en) < 4e-4 && Math.abs(S.ven) < 2e-3) { S.en = 1; S.ven = 0; } w.tick(dt, clamp(S.en));
      { const cen = art.worldPos(slot(S.sel), a), R = .88 * NODE_R * SCALE, d = cam.position.distanceTo(cen); w.clip = null;
        if (!inside && d > R * 1.15) { const r = R / Math.sqrt(d * d - R * R) / Math.tan(cam.fov * Math.PI / 360) * .5 * 1.12 + .01, q = cen.project(cam), x = q.x * .5 + .5, y = q.y * .5 + .5, rx = r / cam.aspect, box = [clamp(x - rx), clamp(y - r), clamp(x + rx), clamp(y + r)]; if (box[2] - box[0] < .97 || box[3] - box[1] < .97) w.clip = box; }
        S.through = !inside && d < .27; } // past the rim: nothing of the clearing is in sight any more
      w.render(worldRT); art.portalU.t.value = worldRT.texture; art.portalU.k.value = smooth(.36, .6, S.p) / lerp(1.28, 1, smooth(.86, 1, S.p)); /* undo the clearing's exposure: the world keeps one brightness all the way in */ }
    const fu = pipe.final.u;
    { // the opened sphere floods the clearing with its world's light
      const p = S.sel >= 0 ? S.p : 0, g = smooth(.38, .64, p) * (1 - smooth(.90, 1, p)); S.gate = inside ? 0 : g;
      if (S.sel >= 0) { shared.uGateC.value.set(HUE[PROJECTS[S.sel].world] || '#ffd0a0'); const G = shared.uGateC.value, m = Math.max(G.r, G.g, G.b); G.multiplyScalar(1 / m).lerp(tmpC, .22); art.worldPos(slot(S.sel), a).addScaledVector(S.dir, .3); shared.uGate.value.set(a.x, a.y, a.z, S.gate); art.gate.position.copy(art.group.worldToLocal(a)); art.gate.color.copy(G); art.gate.intensity = 6.5 * S.gate; }
      else { shared.uGate.value.w = 0; art.gate.intensity = 0; }
    }
    if (inside) { if (pipe.use(0)) fitPipe(); S.through = false; fu.uPop.value = 0; fu.uDof.value = 0; fu.uGrade.value = .35; fu.uExp.value = 1; fu.uBloom.value = .07; pipe.present(worldRT.texture); for (const g of Object.values(gals)) if (g.open || g.k > .002) g.render(renderer, dt, pipe.w, pipe.h); return; }
    const q = smooth(.86, 1, S.p); fu.uGrade.value = lerp(1, .35, q); fu.uPop.value = 1 - q; fu.uExp.value = lerp(1.28, 1, q); fu.uBloom.value = lerp(.10, .07, q);
    art.pose(S.u, t); const uc = smooth(.04, .32, S.u);  const lk = smooth(.04, .22, S.u), pulse = 1 + .16 * Math.sin(t * .8) + .03 * Math.sin(t * 2.3) * (1 - .6 * S.gate) /* slow breathing, giving way to an opened sphere */; art.coreU.uI.value = (.12 + 1.15 * uc) * pulse; art.light.intensity = 17 * uc * pulse; const near = smooth(SHELL_R + .5, SHELL_R + .04, art.shellR); art.hot.emissiveIntensity = 2.1 * lk * pulse * near; /* the plates glow only by the core's light: faint while far out, as now once closed round it */ shared.uCore.value.set(0, cy, 0, uc * 5.5 * pulse * (1 - .55 * sunk)); art.group.updateMatrixWorld();
    { const open = smooth(SHELL_R + .25, SHELL_R + 1.1, art.shellR); /* while the shell stands wide, the light starts at the core itself */ shared.uLeak.value.set(art.gap * .357, lerp(art.shellR, CORE_R * 1.05, open) * SCALE, art.pos[0].length() * SCALE, lk * (1 - smooth(.35, .9, S.ab))); } shared.uLeakR.value.setFromMatrix4(tmpM.makeRotationFromQuaternion(tmpQ.copy(art.rot).invert()));
    { const s = look0.set(0, cy, 0).project(cam); pipe.vol.u.uCoreS.value.set(s.x * .5 + .5, s.y * .5 + .5, s.z < 1 ? 1 : 0, cam.aspect); }
    // the name of the sphere under the eye, as a small caption that hangs just below it and follows it
    { const k = S.mode === 'clearing' && hov >= 0 && t - S.hovAt > .3 ? hov : -1;
      if (k >= 0 && k !== S.capI) { S.capI = k; const P = PROJECTS[k]; cap.firstChild.textContent = P.title; cap.lastChild.textContent = P.year || ''; cap.lastChild.hidden = !P.year; }
      cap.classList.toggle('on', k >= 0);
      if (S.capI >= 0) { // it hangs below the whole object, over the dark water, on a thread from the sphere
        const r = canvas.getBoundingClientRect(), sx = (v) => (v.x * .5 + .5) * r.width, sy = (v) => (.5 - v.y * .5) * r.height;
        art.worldPos(slot(S.capI), a); a.y -= NODE_R * SCALE; a.project(cam); const x = sx(a), y0 = sy(a);
        b.set(0, cy - (D1 + NODE_R) * SCALE * 1.02, 0).project(cam); const y1 = Math.max(y0 + 28, sy(b) + 10);
        cap.style.transform = `translate(${x.toFixed(1)}px, ${y1.toFixed(1)}px) translate(-50%, 0)`; cap.style.setProperty('--thread', `${Math.max(0, y1 - y0 - 8).toFixed(0)}px`); } }
    pipe.water.u.uVol.value = (1 - smooth(.66, .81, S.p)) * (1 - .6 * S.ab); // the clearing's mist thins out before the crossing
    fu.uFocus.value = S.sel >= 0 ? Math.max(.3, cam.position.distanceTo(art.worldPos(slot(S.sel), a)) + .3 * smooth(.42, .6, S.p)) : cam.position.distanceTo(C); // on the chosen sphere, then on the world inside it
    fu.uDof.value = smooth(.15, .5, S.p) * (1 - smooth(.62, .81, S.p)) * .20; // a hint of depth on the way in, never a smear
    if (ptr.inside && S.mode === 'clearing' && !ptr.down) { const m = Math.hypot(ptr.x - ptr.sx, ptr.y - ptr.sy); if (m > .012 && hov < 0) { const p = onWater(); if (p) pipe.ripples.drop(p.x, p.z, .16, -Math.min(.045, m * .7)); ptr.sx = ptr.x; ptr.sy = ptr.y; } }
    life.update(dt, t, cam, { px: idle.x, py: idle.y, push: Math.max(S.p * 1.4, S.ab * 1.4, (10.6 - S.R) / 9) });
    if (S.through && S.world) { fu.uDof.value = 0; fu.uExp.value = 1; pipe.present(worldRT.texture); } else pipe.renderClearing(scene, cam, dt);
  }
  resize();
  const deep = PROJECTS.findIndex(p => '#/' + p.id === location.hash);
  if (location.hash === '#/about') { S.wantAbout = true; ui.about(true); }
  if (calm || deep >= 0 || S.wantAbout || new URLSearchParams(location.search).has('still')) { S.T = 22.4; S.u = 1; si = stops.length; art.u.uWet.value = .3; if (deep >= 0) S.next = deep; }
  document.body.classList.add('lit'); if (import.meta.env.DEV) window.H = { about, page, pace, frame: tick, beat, jungle, getWorld: (i) => getWorld(i), prepare, jump: (i) => { getWorld(i); if (S.mode !== 'clearing') { S.mode = 'clearing'; S.sel = -1; ui.close(); } select(i); S.p = .995; }, S, pipe, art, shared, cam, select, home, chapter, sound, text, renderer, info: () => ({ avg, qi, mode: S.mode, p: S.p }) };
  renderer.setAnimationLoop(tick);
}
start().catch((e) => { console.error(e); document.body.classList.add('plain'); const l = document.getElementById('plain'); l.hidden = false; for (const p of PROJECTS) { const s = document.createElement('section'), h = document.createElement('h2'), q = document.createElement('p'); h.textContent = p.title; prose(q, p.intro); s.append(h, q); for (const [, label, sub, url] of p.links || []) { const a = document.createElement('a'); a.href = url; a.textContent = `${label}: ${sub}`; s.append(a, ' '); } l.append(s); } });
