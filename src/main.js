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
import nfts from './nfts.json';
import { Artifact, DIRS, SCALE, R0, NODE_R, D1, CORE_R, SHELL_R } from './artifact.js';
import { Life } from './fx.js';
import { Sound } from './audio.js';
import { UI, WaterText } from './ui.js';
import { PROJECTS } from './projects.js';
import { WORLDS } from './worlds/index.js';
import { rt, clamp, lerp, damp, ease, smooth } from './util.js';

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
  const shared = { uTime: v(0), uSunDir: v(V(.48, .95, -.877).normalize()), uSunCol: v(V(9.2, 9.0, 7.6)), uCookie: v(cookieTexture()), uShadow: v(null), uShadowM: v(new THREE.Matrix4()), uCore: v(new THREE.Vector4(0, 3.1, 0, 0)), uLeak: v(new THREE.Vector4(.001, 1, 2, 0)), uLeakR: v(new THREE.Matrix3()) };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .03, 160); await breathe();
  const maxT = renderer.capabilities.maxTextureSize, img = await plates(Math.min(maxT, small ? 4096 : 8192), renderer.capabilities.getMaxAnisotropy());
  const jungle = new Jungle(shared, small ? .5 : 1, img); scene.add(jungle.group); await breathe(); jungle.bakeShadow(renderer, shared);
  const art = new Artifact(renderer, shared, small), ROT0 = art.rot.clone(), Q1 = new THREE.Quaternion(); await breathe();
  { // one photograph of the clearing, for metal and enamel to reflect
    const floor = new THREE.Mesh(new THREE.CircleGeometry(13, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.006, .03, .035) })); scene.add(floor);
    const crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 160, crt); cc.position.set(0, 3.1, 0); cc.update(renderer, scene); const pm = new THREE.PMREMGenerator(renderer); art.env = pm.fromCubemap(crt.texture).texture; art.setEnv(art.env); art.envCube = crt.texture; scene.remove(floor); } // the raw cube is kept: the marched worlds reflect the clearing in it
  scene.add(art.group); const sun = new THREE.DirectionalLight(0xfff4e6, 9); sun.position.copy(shared.uSunDir.value).multiplyScalar(20); const fill = new THREE.DirectionalLight(0xbfe2e6, 1.5); scene.add(sun, fill);
  const pipe = new Pipeline(renderer, shared), life = new Life(shared, pipe, scene, small), sound = new Sound(), text = new WaterText(); pipe.water.u.tText.value = text.t; pipe.final.u.uExp.value = 1.28; art.group.rotation.set(.16, .5, .1);
  life.onDrop = (p, r) => sound.drop(p, r); life.onBirds = (a) => sound.on && sound.bird(a);
  await Promise.race([document.fonts.load('200px Forum'), new Promise(r => setTimeout(r, 2500))]);

  // ---- size and quality
  const steps = small ? [1.8, 1.5, 1.2, .95, .75] : [1.5, 1.25, 1.05, .9, .75, .6]; let qi = small ? 1 : 1, worldRT = rt(4, 4);
  function resize() {
    const w = innerWidth, h = innerHeight, k = Math.min(steps[qi], devicePixelRatio * 1.25), a = w / h; renderer.setPixelRatio(1); renderer.setSize(w * k | 0, h * k | 0, false); pipe.resize(w * k | 0, h * k | 0, (small ? qi > 1 : qi > 3) ? 2 : 4); // never below 2 samples: the thin wires rely on them
    cam.aspect = a; cam.fov = clamp(2 * Math.atan(Math.tan(.5 * 46 * Math.PI / 180) / a) * 180 / Math.PI, 42, 74); cam.updateProjectionMatrix(); art.u.uPxK.value = 2 * Math.tan(cam.fov * Math.PI / 360) / pipe.h; art.portalU.r.value.set(pipe.w, pipe.h); if (S.world) sizeWorld();
  }
  function sizeWorld() { const s = S.world.scale; worldRT.setSize(Math.max(2, pipe.w * s | 0), Math.max(2, pipe.h * s | 0)); S.world.resize(worldRT.width, worldRT.height); }

  // ---- state
  const S = { mode: 'intro', T: 0, speed: 1, u: 0, p: 0, sel: -1, next: -1, hover: -1, uiHover: -1, world: null, az: .35, taz: .35, vaz: 0, el: .10, tel: .10, vel: 0, R: 10.6, tR: 10.6, drip: 0, inT: 0, spin: 1 };
  const C = V(0, 3.15, 0), ptr = { x: 0, y: 0, sx: 0, sy: 0, inside: false, down: false, moved: 0, id: null, px: 0, py: 0 };
  const from = new THREE.Quaternion(), to = new THREE.Quaternion(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), look0 = V(), ray = new THREE.Raycaster(), a = V(), b = V(), c = V(), look = V(0, 1, 0), worlds = {};
  // a world is built ahead of need: its shaders compile on the driver's own threads, so the frame loop never waits on them
  const pend = {}, prepare = (i) => { const id = PROJECTS[i].world; if (worlds[id]) return Promise.resolve(worlds[id]); return pend[id] ||= (async () => {
    const w = WORLDS[id]({ renderer, env: art.env, cube: art.envCube, inside: art.inside(slot(i)), small }); pend[id + '.w'] = w; const sc = [];
    for (const v of Object.values(w)) { if (v?.isScene) sc.push(v); else if (v?.scene?.isScene && v.mesh) sc.push(v.scene); }
    try { await Promise.all(sc.map(x => renderer.compileAsync(x, w.cam || cam))); } catch (e) { /* compiled on first use instead */ }
    if (!worlds[id]) { w.tick(0, 0); const t = rt(16, 10); w.resize(16 * 8, 10 * 8); w.render(t); t.dispose(); renderer.setRenderTarget(null); worlds[id] = w; } return worlds[id]; })(); };
  const getWorld = (i) => { const id = PROJECTS[i].world; if (!worlds[id]) { const w = worlds[id] = pend[id + '.w'] || WORLDS[id]({ renderer, env: art.env, cube: art.envCube, inside: art.inside(slot(i)), small }); w.tick(0, 0); const t = rt(16, 10); w.resize(16 * 8, 10 * 8); w.render(t); t.dispose(); renderer.setRenderTarget(null); } return worlds[id]; };

  const slot = (i) => i < 0 ? i : (PROJECTS[i].sphere ?? i); // a work beyond the twelfth borrows a sphere for its flight
  function select(i) {
    if (i === S.sel && S.mode !== 'back') return;
    if (S.mode === 'intro') { S.next = i; S.speed = 7; return; }
    if (S.mode !== 'clearing') { S.next = i; prepare(i); if (S.mode !== 'back') home(true); S.turn = null; return; }
    document.body.classList.toggle('pale', !!PROJECTS[i].pale); S.sel = i; S.next = -1; S.mode = 'to'; S.p = 0; ui.current(i); ui.mark(-1); const w = getWorld(i); S.world = w; w.ch = w.prev = 0; w.mix = 1; if (w.cp) { w.cp = [...w.P[0]]; w.cq = [...w.Q[0]]; w.fp = w.fq = null; } w.tzoom = w.zoom = w.home?.zoom ?? 1; if (w.home) { w.yaw = w.tyaw = w.home.yaw; w.pitch = w.tpitch = w.home.pitch; } if (w.grow) w.grow(); sizeWorld();
    from.copy(art.rot); const d = S.dir = V(Math.sin(S.az), .10, Math.cos(S.az)).normalize(); to.setFromUnitVectors(art.worldDir(slot(i), a), d).multiply(from); art.hideHeart = slot(i); art.portal.visible = true; text.want = ''; sound.rush(4.6, true); S.clk = 0;
    history.replaceState(null, '', '#/' + PROJECTS[i].id); document.title = PROJECTS[i].title + ' · Hvidtfeldts.net';
  }
  function home(chain) { if (!chain) S.next = -1; if (S.mode !== 'world' && S.mode !== 'to') return; Object.values(gals).forEach(g => g.shut()); S.mode = 'back'; document.body.classList.remove('pale'); ui.close(); ui.current(-1); sound.world(-1); sound.rush(3.2, false); S.clk = 1; history.replaceState(null, '', location.pathname + location.search); document.title = 'Hvidtfeldts.net'; }
  // the opening once more, in place: fade to dark, set everything back, and let it rise again
  function restart() { if (S.out == null) S.out = 1; }
  function reset() {
    if (S.sel >= 0) { art.open[slot(S.sel)] = 0; art.hideHeart = -1; art.portal.visible = false; ui.close(); ui.current(-1); sound.world(-1); }
    document.body.classList.remove('pale', 'ready'); history.replaceState(null, '', location.pathname); document.title = 'Hvidtfeldts.net';
    Object.assign(S, { mode: 'intro', T: calm ? 22.4 : 0, speed: 1, u: calm ? 1 : 0, p: 0, sel: -1, next: -1, world: null, az: .35, taz: .35, vaz: 0, el: .10, tel: .10, vel: 0, R: 10.6, tR: 10.6, drip: 0, inT: 0, spin: 1, turn: null, hold: 0 });
    si = calm ? stops.length : 0; art.rot.copy(ROT0); art.u.uWet.value = calm ? .3 : 1; text.want = ''; fade = 0;
  }
  // a world's renders, hung on a helix around the eye; the live view waits behind them
  const nft = (w) => nfts.tokens.filter(t => t.world === w), GAL = { fragmentarium: [...nft('fragmentarium'), ...featured.fragmentarium], 'structure-synth': [...nft('structure-synth'), ...featured.structureSynth] }, gals = {};
  const G = () => S.mode === 'world' && S.sel >= 0 && GAL[PROJECTS[S.sel].id]?.length ? (gals[S.sel] ||= new Gallery(GAL[PROJECTS[S.sel].id])) : null;
  const GO = () => { const g = G(); return g && g.open ? g : null; };
  function gallery(on) { const g = G(); if (!g) return; g.show(on); if (on) ui.list(false); }
  function chapter(k) { if (S.mode !== 'world') return; const nc = PROJECTS[S.sel].chapters.length; k = (k + nc) % nc; S.world.setChapter(k); ui.chapter(S.sel, k, S.world.code); }
  const ui = new UI({ select, home: () => home(), chapter, gallery, picture: (id) => { const g = G(); if (!g) return; const k = g.p.findIndex(p => p.it.id === id); g.show(true); ui.list(false); if (k >= 0) { g.s = g.ts = k; g.load(); g.focus(k); } }, hover: (i) => { S.uiHover = i; S.uiAt = performance.now(); if (i >= 0) { clearTimeout(S.warm2); S.warm2 = setTimeout(() => S.uiHover === i && prepare(i), 260); } }, restart, sound: () => sound.toggle() });

  // ---- input
  const setPtr = (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; ptr.inside = e.pointerType === 'mouse' || ptr.down; };
  const zoom = (d) => { if (GO()) GO().wheel(d); else if (S.mode === 'world') S.world.wheel(d); else S.tR = clamp(S.tR * Math.exp(d * .0008), 6.2, 11.2); };
  const touches = new Map(); let gap = 0; const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { gap = spread(); ptr.moved = 1; } if (touches.size > 1) return; ptr.down = true; ptr.moved = 0; ptr.id = e.pointerId; ptr.px = e.clientX; ptr.py = e.clientY; setPtr(e); canvas.setPointerCapture(e.pointerId); ui.list(false); if (S.mode === 'intro') S.speed = Math.max(S.speed, 3); if (S.world) S.world.ptr.set(ptr.x, ptr.y); });
  canvas.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size > 1) { if (touches.size === 2) { const g = spread(); zoom(Math.log(gap / g) * 900); gap = g; } return; }
    setPtr(e); if (GO()) canvas.style.cursor = GO().hover(ptr) >= 0 ? 'pointer' : ''; else if (S.mode === 'world') { const w = S.world; w.ptr.set(ptr.x, ptr.y); w.moved = w.hasPtr = true; }
    if (!ptr.down || e.pointerId !== ptr.id) return; const dx = (e.clientX - ptr.px) / innerHeight, dy = (e.clientY - ptr.py) / innerHeight; ptr.moved += Math.abs(dx) + Math.abs(dy); ptr.px = e.clientX; ptr.py = e.clientY;
    if (GO()) GO().drag(dx); else if (S.mode === 'world') S.world.drag(dx, dy); else if (S.mode === 'clearing' || S.mode === 'intro') { S.taz -= dx * 2.4; S.tel = clamp(S.tel + dy * 1.1, -.16, .62); }
  });
  const up = (e) => { touches.delete(e.pointerId); if (!ptr.down || touches.size) return; ptr.down = false; setPtr(e); if (GO() && !(e.type === 'pointerup' && ptr.moved < .012)) GO().release(); if (e.type === 'pointerup' && ptr.moved < .012) { if (S.mode === 'clearing') { const i = pick(); if (i >= 0) select(i); else splash(); } else if (GO()) GO().click(ptr); else if (S.mode === 'world') S.world.click(); } if (e.pointerType !== 'mouse') { ptr.inside = false; if (S.world) S.world.hasPtr = false; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { ptr.inside = false; if (S.world) S.world.hasPtr = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY); }, { passive: false });
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Escape') { ui.list(false); if (!GO()?.escape()) home(); } else if (GO() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) GO().step(e.key === 'ArrowRight' ? 1 : -1); else if (GO() && e.key === 'Enter' && GO().f < 0) GO().focus(Math.round(GO().ts)); else if ((e.key === 'f' || e.key === 'F') && S.mode === 'clearing') S.showFont = text.cycle(); else if (S.mode === 'world' && e.key === 'ArrowRight') chapter(S.world.ch + 1); else if (S.mode === 'world' && e.key === 'ArrowLeft') chapter(S.world.ch - 1); else if (S.mode === 'clearing' && e.key === 'ArrowLeft') S.taz -= .35; else if (S.mode === 'clearing' && e.key === 'ArrowRight') S.taz += .35; });
  addEventListener('resize', resize); addEventListener('hashchange', () => { const i = PROJECTS.findIndex(p => '#/' + p.id === location.hash); i >= 0 ? select(i) : home(); });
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
  const fps = document.createElement('div'); fps.className = 'fps'; document.body.append(fps);
  let due = 0, last = performance.now(), avg = 16, frames = 0, hidden = false, fade = 0; const idle = { x: 0, y: 0 };
  document.addEventListener('visibilitychange', () => { hidden = true; });
  function frame(now) {
    if (now < due - 1) return; due = Math.max(due + 1000 / 60, now - 8); // at most 60 frames a second, also on 120 and 144 Hz displays
    let raw = (now - last) / 1000; last = now; if (hidden) { hidden = false; raw = 1 / 60; avg = 16; frames = 0; } const dt = Math.min(raw, .05), t = shared.uTime.value += dt; S.frames = frames++;
    if ((S.fpsT = (S.fpsT || 0) + raw) > .5) { fps.textContent = `${Math.round(1000 / avg)} fps · ${avg.toFixed(1)} ms · q${qi}`; S.fpsT = 0; } // debug
    if (raw < .25) avg = lerp(avg, raw * 1000, .03); if (((frames > 110 && avg > 20) || (frames > 45 && avg > 42)) && qi < steps.length - 1) { qi++; frames = 0; avg = 16; resize(); }
    fade = Math.min(1, fade + dt / (calm ? .6 : 2.6)); if (S.out != null && (S.out -= dt / .7) <= 0) { S.out = null; reset(); } pipe.final.u.uFade.value = ease(fade) * (S.out != null ? ease(S.out) : 1);

    if (S.mode === 'intro') { S.T += dt * S.speed; S.u = clamp((S.T - 10.5) / 12); if (S.T > 22.5) { S.mode = 'clearing'; S.speed = 1; document.body.classList.add('ready'); if (S.next >= 0) select(S.next); } if (S.T > 9) document.body.classList.add('ready'); }
    while (si < stops.length && S.u > stops[si]) { a.copy(DIRS[si % 12]).multiplyScalar(2).add(C); sound.clank(a, .8 + (si * 7 % 5) * .17, si > 8 ? .6 : 1); si++; }
    const rise = ease((S.T - 2) / 7.5), cy = lerp(-1.95, C.y, rise) + Math.sin(t * .55) * .05 * rise; art.group.position.y = cy; art.u.uCentre.value.set(0, cy, 0);
    art.u.uWet.value = S.T < 9 ? 1 : damp(art.u.uWet.value, .22, .09 * S.speed, dt); art.u.uSeam.value = smooth(.0, .05, S.u) * (1 - smooth(.2, .5, S.u)) * .10; shed(dt, cy);

    // flight
    const inside = S.mode === 'world';
    if (S.mode === 'to') { S.p = Math.min(1, S.p + dt / (calm ? .9 : 5)); if (S.clk === 0 && S.p > .40) { S.clk = 1; art.worldPos(slot(S.sel), a); for (let k = 0; k < 5; k++) setTimeout(() => sound.clank(a, 1.5 + k * .14, .5), k * 110); } if (S.p >= 1) { S.mode = 'world'; S.inT = 0; ui.open(S.sel, S.world.code); ui.gallery(GAL[PROJECTS[S.sel].id]?.length || 0); sound.world(slot(S.sel)); } }
    else if (S.mode === 'back') { S.p = Math.max(0, S.p - dt / (calm ? .8 : S.next >= 0 ? 2.2 : 3.6)); if (S.next >= 0 && S.p < .42) { /* on the way out, the clearing already turns the next sphere towards the eye */ if (!S.turn) { S.turnFrom = art.rot.clone(); S.turn = new THREE.Quaternion().setFromUnitVectors(art.worldDir(slot(S.next), a), S.dir).multiply(art.rot); } art.rot.slerpQuaternions(S.turnFrom, S.turn, ease((.42 - S.p) / .42)); }
      if (S.p <= 0 && (S.next < 0 || worlds[PROJECTS[S.next].world] || (S.hold = (S.hold || 0) + dt) > 4)) { S.hold = 0; S.turn = null; S.mode = 'clearing'; art.open[slot(S.sel)] = 0; art.hideHeart = -1; art.portal.visible = false; S.sel = -1; S.world = null; S.spin = 0; if (S.next >= 0) select(S.next); } }
    if (S.mode === 'to') art.rot.slerpQuaternions(from, to, ease(S.p / .52));
    const hov = S.mode === 'clearing' ? (S.uiHover >= 0 ? S.uiHover : ptr.inside && !ptr.down ? pick() : -1) : -1;
    if (hov !== S.hover) { S.hover = hov; canvas.style.cursor = hov >= 0 ? 'pointer' : ''; ui.mark(hov); if (hov >= 0) { sound.chime(slot(hov), art.worldPos(slot(hov), a)); clearTimeout(S.warm); S.warm = setTimeout(() => S.hover === hov && prepare(hov), 260); } S.hovAt = t; S.nameAt = t + 1.1; }
    if (S.showFont) { text.want = S.showFont; S.nameAt = t + 2.8; S.showFont = null; } // F: show the new typeface by its own name
    if (S.mode === 'clearing') text.want = hov >= 0 ? (t - S.hovAt > .3 ? PROJECTS[hov].title : text.want) : t > (S.nameAt || 0) ? '' : text.want; // a name waits for the pointer to settle, so a sweep across the spheres writes nothing else if (S.mode === 'intro') text.want = '';
    text.update(dt);
    if (S.mode === 'clearing' || S.mode === 'intro') { S.spin = damp(S.spin, hov >= 0 ? .12 : 1, 1.6, dt); tmpQ.setFromAxisAngle(a.set(Math.sin(t * .05) * .12, 1, Math.cos(t * .05) * .12).normalize(), dt * .075 * S.spin * (calm ? .4 : 1)); art.rot.premultiply(tmpQ); }
    if (S.mode === 'clearing' && S.uiHover >= 0 && performance.now() - S.uiAt > 220) { // a work named in the list turns to face the eye: the eye orbits, and the clearing tips what the orbit cannot reach
      const d = art.worldDir(slot(S.uiHover), c), e = Math.asin(clamp(d.y, -1, 1)), ce = clamp(e, -.08, .48), h = Math.atan2(d.x, d.z);
      let dz = h - S.taz; dz -= Math.round(dz / 6.2832) * 6.2832; S.taz += dz; S.tel = ce;
      if (Math.abs(e - ce) > .01) { tmpQ.setFromUnitVectors(d, b.set(Math.sin(h) * Math.cos(ce), Math.sin(ce), Math.cos(h) * Math.cos(ce))); const ramp = smooth(0, 1.4, (performance.now() - S.uiAt - 220) / 1000); art.rot.premultiply(tmpQ.slerp(Q1, 1 - Math.min(1, dt * 2.2 * ramp) /* a damped share of the remaining tilt, eased in */)); } }
    for (let i = 0; i < 12; i++) { const g = i === slot(hov) ? 1 : i === slot(S.sel) ? .5 * (1 - smooth(.35, .6, S.p)) : 0; art.glow[i] = damp(art.glow[i], g, g > art.glow[i] ? 5 : 2.2, dt); }
    if (S.sel >= 0) art.open[slot(S.sel)] = ease((S.p - .36) / .32);

    // the eye
    const ib = ease((S.T - 1) / 13); { // the orbit is a critically damped spring: it gathers speed gently, then settles; slower when a name in the list turns the work to face us
      const w = S.uiHover >= 0 ? 2.3 : 4.6, h = dt / 2; for (let k = 0; k < 2; k++) { S.vaz += (w * w * (S.taz - S.az) - 2 * w * S.vaz) * h; S.az += S.vaz * h; S.vel += (w * w * (S.tel - S.el) - 2 * w * S.vel) * h; S.el += S.vel * h; } } S.R = damp(S.R, S.tR, 2.6, dt); idle.x = damp(idle.x, ptr.inside ? ptr.x : 0, 1.6, dt); idle.y = damp(idle.y, ptr.inside ? ptr.y : 0, 1.6, dt);
    const sway = calm ? 0 : 1, az = S.az + (Math.sin(t * .07) * .05 + idle.x * .035) * sway, el = S.el + Math.sin(t * .09) * .010 * sway + idle.y * .015, R = S.R * lerp(.74, 1, ib) * Math.max(1, Math.min(1.06, .8 / cam.aspect));
    const P0 = a.set(Math.sin(az) * Math.cos(el) * R, Math.max(.32, lerp(.75, 2.0, ib) + Math.sin(el) * R), Math.cos(az) * Math.cos(el) * R); look.set(0, lerp(.75, 2.45, ib), 0);
    const portal = S.sel >= 0 && S.p > 0;
    if (portal) { const n = S.dir, cen = b.copy(n).multiplyScalar(art.pos[slot(S.sel)].length() * SCALE).add(art.group.position); const e1 = ease(S.p / .62), e2 = ease((S.p - .50) / .50) ; const P1 = c.copy(cen).addScaledVector(n, 1.25); cam.position.copy(P0).lerp(P1, e1).lerp(cen, e2); look.lerp(cen, ease(S.p / .45)); if (e2 > .3) look.copy(cen).addScaledVector(n, -2 * smooth(.3, .7, e2)); }
    else cam.position.copy(P0);
    cam.lookAt(look); cam.updateMatrixWorld(); fill.position.copy(cam.position).add(V(0, 9, 0)).applyAxisAngle(Y, .5); sound.update(cam, S.u);

    // a world seen through the opened shell, then entered
    if (S.world && (inside || S.p > .34)) { const w = S.world; S.inT = inside ? Math.min(1, S.inT + dt / 1.4) : S.mode === 'back' ? Math.min(S.inT, S.p) : 0; const en = inside ? lerp(.62, 1, ease(S.inT)) : .62 * smooth(.36, 1, S.p); S.en = S.mode === 'back' ? Math.min(S.en ?? 1, lerp(.3, 1, S.p)) : en; w.tick(dt, S.en); w.render(worldRT); art.portalU.t.value = worldRT.texture; art.portalU.k.value = smooth(.36, .6, S.p); }
    const fu = pipe.final.u;
    if (inside) { fu.uDof.value = 0; fu.uGrade.value = .35; fu.uExp.value = 1; fu.uBloom.value = .07; pipe.present(worldRT.texture); for (const g of Object.values(gals)) if (g.open || g.k > .002) g.render(renderer, dt, pipe.w, pipe.h); return; }
    const q = smooth(.86, 1, S.p); fu.uGrade.value = lerp(1, .35, q); fu.uExp.value = lerp(1.28, 1, q); fu.uBloom.value = lerp(.10, .07, q);
    art.pose(S.u, t); const uc = smooth(.04, .32, S.u); art.coreU.uI.value = .12 + .88 * uc; const lk = smooth(.04, .22, S.u), beat = .93 + .05 * Math.sin(t * 1.1) + .02 * Math.sin(t * 2.7); art.light.intensity = 10 * uc * beat; const near = smooth(SHELL_R + .5, SHELL_R + .04, art.shellR); art.hot.emissiveIntensity = 1.5 * lk * beat * near; /* the plates glow only by the core's light: faint while far out, as now once closed round it */ shared.uCore.value.set(0, cy, 0, uc * 3.4 * beat); art.group.updateMatrixWorld();
    { const open = smooth(SHELL_R + .25, SHELL_R + 1.1, art.shellR); /* while the shell stands wide, the light starts at the core itself */ shared.uLeak.value.set(art.gap * .357, lerp(art.shellR, CORE_R * 1.05, open) * SCALE, art.pos[0].length() * SCALE, lk); } shared.uLeakR.value.setFromMatrix4(tmpM.makeRotationFromQuaternion(tmpQ.copy(art.rot).invert()));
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
    const w = pipe.water.u, off = .55; w.uText.value.set(Math.sin(az) * off, Math.cos(az) * off, 0, 0); // the water lettering is retired w.uTextR.value.set(Math.cos(az), -Math.sin(az)); const tD = Math.hypot(cam.position.x - Math.sin(az) * off, cam.position.y, cam.position.z - Math.cos(az) * off), tw = Math.min(24, 2 * tD * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .52); /* the name spans the water in view */ w.uTextS.value.set(tw, tw * .25 * 3.0); w.uVol.value = 1 - q;
    fu.uDof.value = smooth(.15, .55, S.p) * (1 - smooth(.72, .92, S.p)) * .42; // a hint of depth on the way in, never a smear fu.uFocus.value = Math.max(.3, cam.position.distanceTo(S.sel >= 0 ? b : C));
    if (ptr.inside && S.mode === 'clearing' && !ptr.down) { const m = Math.hypot(ptr.x - ptr.sx, ptr.y - ptr.sy); if (m > .012 && hov < 0) { const p = onWater(); if (p) pipe.ripples.drop(p.x, p.z, .16, -Math.min(.045, m * .7)); ptr.sx = ptr.x; ptr.sy = ptr.y; } }
    life.update(dt, t, cam, { px: idle.x, py: idle.y, push: Math.max(S.p * 1.4, (10.6 - S.R) / 9) });
    pipe.renderClearing(scene, cam, dt);
  }
  resize();
  const deep = PROJECTS.findIndex(p => '#/' + p.id === location.hash);
  if (calm || deep >= 0 || new URLSearchParams(location.search).has('still')) { S.T = 22.4; S.u = 1; si = stops.length; art.u.uWet.value = .3; if (deep >= 0) S.next = deep; }
  document.body.classList.add('lit'); if (import.meta.env.DEV) window.H = { getWorld: (i) => getWorld(i), prepare, jump: (i) => { if (S.mode !== 'clearing') { S.mode = 'clearing'; S.sel = -1; ui.close(); } select(i); S.p = .995; }, S, pipe, art, shared, cam, select, home, chapter, sound, text, renderer, info: () => ({ avg, qi, mode: S.mode, p: S.p }) };
  renderer.setAnimationLoop(frame);
}
start().catch((e) => { console.error(e); document.body.classList.add('plain'); const l = document.getElementById('plain'); l.hidden = false; for (const p of PROJECTS) { const s = document.createElement('section'), h = document.createElement('h2'), q = document.createElement('p'); h.textContent = p.title; q.textContent = p.intro; s.append(h, q); for (const [, label, sub, url] of p.links || []) { const a = document.createElement('a'); a.href = url; a.textContent = `${label}: ${sub}`; s.append(a, ' '); } l.append(s); } });
