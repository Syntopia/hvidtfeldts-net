import * as THREE from 'three';
import { World, HEAD } from './base.js';
import { Pass, rt, lerp, rng, ease, clamp } from '../util.js';
import { NOISE, INSIDE } from '../glsl.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { trace } from './curves.js';
import { eisen, SCRIPTS } from './eisen.js';

class SceneWorld extends World {
  constructor(c) { super(c); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .1, 200); this.dist = 12; this.look = new THREE.Vector3();
    const sky = this.sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: `varying vec3 p;${HEAD}void main(){gl_FragColor=vec4(sky(normalize(p)),1.);}` })); sky.frustumCulled = false; this.scene.add(sky);
    this.scene.environment = c.env; this.scene.environmentIntensity = 4; const k = new THREE.DirectionalLight(0xffdca8, 9); k.position.set(-6, 8, 5); const f = new THREE.DirectionalLight(0x49b7c0, 4); f.position.set(8, 1, -5); this.scene.add(k, f); this.lights = [k, f]; }
  // seen from within its own sphere: the inside of the pattern becomes the sky, and what the surfaces reflect
  useInside(c, k = .6, keepEnv) { if (!c.inside) return; if (!keepEnv) this.scene.environment = c.inside.env; this.sky.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uIn: { value: c.inside.map }, uInD: { value: c.inside.data }, uF: { value: c.inside.F } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: `varying vec3 p;${INSIDE}void main(){gl_FragColor=vec4(inside(normalize(p),.6).rgb*${k}*(.35+.65*smoothstep(-.9,.6,normalize(p).y)),1.);}` }); }
  place(dt) { const e = 1 - this.enter, d = this.dist * this.zoom * (1 + e * e * 1.4) * Math.max(1, .95 / this.cam.aspect); this.cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(d).add(this.look); this.cam.lookAt(this.look); const a = this.cam.aspect, E = this.enter, W = 1000 * a; this.cam.setViewOffset(W, 1000, E * 120 * clamp((a - 1.25) / .4), E * 170 * (1 - clamp((a - .65) / .35)), W, 1000); }
  render(target) { if (!this.t || this.t.width !== target.width || this.t.height !== target.height) { this.t?.dispose(); this.t = rt(target.width, target.height, { samples: 4, depthBuffer: true }); this.copy ||= new Pass('varying vec2 vUv;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb*k,1.);}', { t: { value: null }, k: { value: 1 } }); this.cam.aspect = target.width / target.height; this.cam.updateProjectionMatrix(); } this.place(); this.r.setRenderTarget(this.t); this.r.clear(); this.r.render(this.scene, this.cam); this.copy.u.t.value = this.t.texture; this.copy.u.k.value = .2 + .8 * this.enter; this.copy.render(this.r, target); }
  dispose() { this.t?.dispose(); this.t = null; }
}

// screen-space ambient occlusion: positions from the depth buffer, a normal from the neighbours, and a turned hemisphere of samples
const SSAO = `varying vec2 vUv;uniform sampler2D tD;uniform mat4 P,IP;uniform vec2 res;uniform float rad;uniform vec3 K[16];
vec3 vp(vec2 uv){float z=texture2D(tD,uv).r;vec4 c=IP*vec4(uv*2.-1.,z*2.-1.,1.);return c.xyz/c.w;}
void main(){
  if(texture2D(tD,vUv).r>=.99999){gl_FragColor=vec4(1.);return;}
  vec2 px=1./res;vec3 p=vp(vUv),r1=vp(vUv+vec2(px.x,0.)),l1=vp(vUv-vec2(px.x,0.)),u1=vp(vUv+vec2(0.,px.y)),d1=vp(vUv-vec2(0.,px.y));
  vec3 dx=abs(r1.z-p.z)<abs(p.z-l1.z)?r1-p:p-l1,dy=abs(u1.z-p.z)<abs(p.z-d1.z)?u1-p:p-d1;vec3 n=normalize(cross(dx,dy));if(dot(n,p)>0.)n=-n;
  float h=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)*6.2832;vec3 rv=vec3(cos(h),sin(h),0.);
  vec3 t=normalize(rv-n*dot(rv,n)),b=cross(n,t);float occ=0.;
  for(int i=0;i<16;i++){vec3 q=p+(t*K[i].x+b*K[i].y+n*K[i].z)*rad;vec4 c=P*vec4(q,1.);vec2 uv=c.xy/c.w*.5+.5;
    float sz=vp(uv).z;float range=smoothstep(0.,1.,rad/max(1e-4,abs(p.z-sz)));occ+=(sz>=q.z+.025*rad?1.:0.)*range;}
  gl_FragColor=vec4(vec3(clamp(1.-occ/16.*1.6,0.,1.)),1.);
}`;
// a blur that keeps to its own surface: samples far in depth from the centre count for little
const AOBLUR = `varying vec2 vUv;uniform sampler2D t,tD;uniform vec2 d;uniform mat4 IP;
float lz(vec2 uv){float z=texture2D(tD,uv).r;vec4 c=IP*vec4(0.,0.,z*2.-1.,1.);return c.z/c.w;}
void main(){float z0=lz(vUv),s=0.,w=0.;for(int i=-4;i<=4;i++){vec2 uv=vUv+d*float(i);float k=exp(-float(i*i)/10.)/(1.+abs(lz(uv)-z0)*40.);s+=texture2D(t,uv).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`;

export class Structure extends SceneWorld {
  constructor(c) {
    super(c); this.seed = 4; this.spin = .09; this.tpitch = this.pitch = .32; this.useInside(c, .3); this.u = { uG: { value: 0 } }; this.meshes = [];
    // a key light that casts soft shadows, onto an unseen floor that only shows the shadow; less fill from the surroundings so the shadows read
    if (!studio) { const g = new THREE.PMREMGenerator(this.r); studio = g.fromScene(new RoomEnvironment(), .04).texture; g.dispose(); } this.scene.environment = studio; this.scene.environmentIntensity = 1.1; // neutral studio light, so white stays white; the sphere's pattern stays behind
    const k = this.lights[0]; k.intensity = 7; k.position.set(-5, 10, 4); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.blurSamples = 12; k.shadow.bias = -.0005; k.shadow.normalBias = .012;
    const sc = k.shadow.camera; sc.left = sc.bottom = -6; sc.right = sc.top = 6; sc.near = 1; sc.far = 40; this.scene.add(k.target);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: 0x020608, opacity: .55, depthWrite: false })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.grow();
  }
  // the shadow pass sees the same growth as the colour pass
  depthMat() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.uG = this.u.uG; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aI;uniform float uG;').replace('#include <begin_vertex>', 'float gr=clamp((uG-aI)*9.,0.,1.);gr=1.-pow(1.-gr,3.);vec3 transformed=position*gr;'); }; m.customProgramCacheKey = () => 'ssdepth'; return m; }
  material(o) {
    const m = new THREE.MeshPhysicalMaterial(o.pal ? { roughness: .3, metalness: .5, clearcoat: .6, clearcoatRoughness: .2 } : { roughness: .42, metalness: .12, clearcoat: .35, clearcoatRoughness: .3 });
    if (o.alpha) Object.assign(m, { transparent: true, opacity: o.alpha, depthWrite: false });
    const edge = o.sphere || !o.pal ? '0.' : '1.', grid = o.grid ? 'if(md<.84)discard;' : '';
    m.onBeforeCompile = s => { s.uniforms.uG = this.u.uG; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aI;uniform float uG;varying vec3 vB;').replace('#include <begin_vertex>', 'float gr=clamp((uG-aI)*9.,0.,1.);gr=1.-pow(1.-gr,3.);vec3 transformed=position*gr;vB=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <color_fragment>', `#include <color_fragment>\nvec3 q=abs(vB)*2.;float mx=max(q.x,max(q.y,q.z)),mn=min(q.x,min(q.y,q.z)),md=q.x+q.y+q.z-mx-mn;${grid}float ed=smoothstep(.86,.90,md)*${edge};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.66,.27),ed);`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,1.,ed);'); };
    m.customProgramCacheKey = () => `ss${edge}${grid}`; return m;
  }
  grow() {
    const S = SCRIPTS[this.ch], list = eisen(S.src, this.seed, S.cap), box = new THREE.Box3(), p = new THREE.Vector3(); if (!S.pal && S.up !== 'y') { const U = new THREE.Matrix4().makeRotationX(-Math.PI / 2); list.forEach(o => { o.m = new THREE.Matrix4().multiplyMatrices(U, o.m); }); } // Structure Synth scenes stand on the xy plane
    list.forEach(o => box.expandByPoint(p.setFromMatrixPosition(o.m))); const cen = box.getCenter(new THREE.Vector3()), rad = Math.max(.1, box.getSize(p).length() / 2); this.fit = (S.fit || 3.5) / rad; this.floor.position.y = (box.min.y - cen.y) * this.fit - .18;
    for (const me of this.meshes) { this.scene.remove(me); me.geometry.dispose(); me.material.dispose(); me.dispose(); } this.meshes = [];
    const M = new THREE.Matrix4().makeScale(this.fit, this.fit, this.fit).multiply(new THREE.Matrix4().makeTranslation(-cen.x, -cen.y, -cen.z)), t = new THREE.Matrix4(), col = new THREE.Color(), n = list.length, stops = [new THREE.Color(.012, .06, .22), new THREE.Color(.02, .34, .36), new THREE.Color(.72, .42, .14), new THREE.Color(.28, .06, .03)];
    const LINE = new THREE.Matrix4().makeScale(1, .04, .04), DOT = new THREE.Matrix4().makeScale(.12, .12, .12), groups = {};
    list.forEach((o, i) => { const sph = o.prim === 'sphere' || o.prim === 'dot', key = (sph ? 's' : o.prim === 'grid' ? 'g' : 'b') + (o.c.a < .95 ? 't' : ''); (groups[key] ||= []).push(i); });
    for (const key in groups) {
      const idx = groups[key], sph = key[0] === 's', alpha = key.endsWith('t') ? Math.min(.6, Math.max(.12, idx.reduce((a, i) => a + list[i].c.a, 0) / idx.length)) : 0;
      const g = sph ? new THREE.SphereGeometry(.5, 20, 14) : new THREE.BoxGeometry(1, 1, 1), a = new Float32Array(idx.length); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 1));
      const me = new THREE.InstancedMesh(g, this.material({ pal: S.pal, alpha, sphere: sph, grid: key[0] === 'g' }), idx.length);
      idx.forEach((i, k) => { const o = list[i]; t.multiplyMatrices(M, o.m); if (o.prim === 'line') t.multiply(LINE); else if (o.prim === 'dot') t.multiply(DOT); me.setMatrixAt(k, t); a[k] = i / n;
        if (S.pal) { const h = (((o.hue / 110) % 4) + 4) % 4, f = Math.floor(h); col.copy(stops[f]).lerp(stops[(f + 1) % 4], h - f); }
        else { const c = o.c, v = Math.max(0, Math.min(1, c.v)), s = Math.max(0, Math.min(1, c.s * (S.sat ?? 1))), l = v * (1 - s / 2); col.setHSL((((c.h % 360) + 360) % 360) / 360, l <= 0 || l >= 1 ? 0 : (v - l) / Math.min(l, 1 - l), l); col.multiplyScalar(alpha ? .32 : .5); }
        me.setColorAt(k, col); });
      me.frustumCulled = false; if (alpha) me.renderOrder = 1; else { me.castShadow = true; me.customDepthMaterial = this.depthMat(); } me.receiveShadow = true; this.meshes.push(me); this.scene.add(me);
    }
    this.g = 0;
  }
  // drawn with its depth, then shaded by ambient occlusion: creases and corners where little of the sky reaches get darker
  render(target) {
    const r = this.r, sm = r.shadowMap, was = [sm.enabled, sm.type]; sm.enabled = true; sm.type = THREE.VSMShadowMap;
    const w = target.width, h = target.height;
    if (!this.t || this.t.width !== w || this.t.height !== h) {
      this.t?.dispose(); this.aoA?.dispose(); this.aoB?.dispose(); this.t = rt(w, h, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) });
      this.aoA = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.aoB = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    }
    if (!this.ao) {
      const K = []; for (let i = 0; i < 16; i++) { const a = i * 2.39996, z = .12 + .88 * ((i * .618) % 1), rr = Math.sqrt(1 - z * z), l = .18 + .82 * Math.pow((i + .5) / 16, 2); K.push(new THREE.Vector3(Math.cos(a) * rr * l, Math.sin(a) * rr * l, z * l)); }
      this.ao = new Pass(SSAO, { tD: { value: null }, P: { value: new THREE.Matrix4() }, IP: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, rad: { value: .45 }, K: { value: K } });
      this.aoBlur = new Pass(AOBLUR, { t: { value: null }, tD: { value: null }, d: { value: new THREE.Vector2() }, IP: { value: new THREE.Matrix4() } });
      this.comp = new Pass('varying vec2 vUv;uniform sampler2D t,a;uniform float k,s;void main(){float o=texture2D(a,vUv).r;gl_FragColor=vec4(texture2D(t,vUv).rgb*mix(1.,o,s)*k,1.);}', { t: { value: null }, a: { value: null }, k: { value: 1 }, s: { value: 1 } });
    }
    this.place(); r.setRenderTarget(this.t); r.clear(); r.render(this.scene, this.cam); sm.enabled = was[0]; sm.type = was[1];
    const a = this.ao.u; a.tD.value = this.t.depthTexture; a.P.value.copy(this.cam.projectionMatrix); a.IP.value.copy(this.cam.projectionMatrixInverse); a.res.value.set(w, h); this.ao.render(r, this.aoA);
    const b = this.aoBlur.u; b.tD.value = this.t.depthTexture; b.IP.value.copy(this.cam.projectionMatrixInverse); b.t.value = this.aoA.texture; b.d.value.set(2 / w, 0); this.aoBlur.render(r, this.aoB); b.t.value = this.aoB.texture; b.d.value.set(0, 2 / h); this.aoBlur.render(r, this.aoA);
    const c = this.comp.u; c.t.value = this.t.texture; c.a.value = this.aoA.texture; c.k.value = .2 + .8 * this.enter; this.comp.render(r, target);
  }
  dispose() { super.dispose(); this.aoA?.dispose(); this.aoB?.dispose(); this.aoA = this.aoB = null; }
  setChapter(i) { if (i === this.ch) return; super.setChapter(i); this.tpitch = SCRIPTS[i].pitch ?? .32; this.grow(); }
  click() { this.seed++; this.grow(); }
  get code() { return SCRIPTS[this.ch].src; }
  tick(dt, e) { super.tick(dt, e); if (e > .1) this.g = Math.min(1.15, this.g + dt * .30); this.u.uG.value = this.g; }
}

export class Molecules extends SceneWorld {
  constructor(c) {
    super(c); const N = this.N = c.small ? 300 : 600; this.dist = 31; this.spin = .06; this.T = [2.6, .66, .12]; this.temp = 2.6; this.Rs = [10.5, 8.2, 8.2]; this.x = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.f = new Float32Array(N * 3); this.nb = new Float32Array(N); this.sn = new Float32Array(N); const R = rng(8); let i = 0; for (let a = -5; a <= 5 && i < N; a++) for (let b = -5; b <= 5 && i < N; b++) for (let d = -5; d <= 5 && i < N; d++) if (Math.hypot(a, b, d) < 5.6) { this.x.set([a * 1.75, b * 1.75, d * 1.75], i * 3); this.v.set([R() - .5, R() - .5, R() - .5], i * 3); i++; } this.N = i; this.Rmax = 10.5;
    const m = new THREE.MeshPhysicalMaterial({ roughness: .24, metalness: .35, clearcoat: 1, clearcoatRoughness: .08 }); this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, c.small ? 2 : 3), m, this.N); this.mesh.frustumCulled = false; for (let k = 0; k < this.N; k++) this.mesh.setColorAt(k, new THREE.Color(0, .1, .3)); this.scene.add(this.mesh); this.force();
  }
  force() {
    const { x, f, nb, N } = this; f.fill(0); nb.fill(0); for (let i = 0; i < N; i++) { const a = i * 3, X = x[a], Y = x[a + 1], Z = x[a + 2]; for (let j = i + 1; j < N; j++) { const b = j * 3, dx = X - x[b]; if (dx > 2.5 || dx < -2.5) continue; const dy = Y - x[b + 1]; if (dy > 2.5 || dy < -2.5) continue; const dz = Z - x[b + 2], r2 = dx * dx + dy * dy + dz * dz; if (r2 > 6.25) continue; if (r2 < 2.1) { nb[i]++; nb[j]++; } const s = 1 / Math.max(r2, .7), s3 = s * s * s, F = 24 * s * s3 * (2 * s3 - 1); f[a] += F * dx; f[a + 1] += F * dy; f[a + 2] += F * dz; f[b] -= F * dx; f[b + 1] -= F * dy; f[b + 2] -= F * dz; }
      const r = Math.hypot(X, Y, Z); if (r > this.Rmax) { const k = -18 * (r - this.Rmax) / r; f[a] += k * X; f[a + 1] += k * Y; f[a + 2] += k * Z; } }
  }
  click() { const a = (this.ptr.x * this.cam.aspect + .24) * 10 * this.zoom, y = this.ptr.y * 10 * this.zoom, r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(this.cam.quaternion), d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion), p = r.multiplyScalar(a).addScaledVector(u, y); for (let i = 0; i < this.N; i++) { const q = new THREE.Vector3().fromArray(this.x, i * 3).sub(p); q.addScaledVector(d, -q.dot(d)); const l = q.length(); if (l < 3) { const k = 5 * (1 - l / 3); q.normalize(); this.v[i * 3] += (q.x + d.x) * k; this.v[i * 3 + 1] += (q.y + d.y) * k; this.v[i * 3 + 2] += (q.z + d.z) * k; } } }
  tick(dt, e) {
    super.tick(dt, e); const h = .0045, { x, v, f, N } = this; this.Rmax = lerp(this.Rmax, this.Rs[this.ch], 1 - Math.exp(-dt * .5)); this.temp = lerp(this.temp, this.T[this.ch], 1 - Math.exp(-dt * .55));
    for (let s = 0; s < 3; s++) { for (let k = 0; k < N * 3; k++) { v[k] = clamp(v[k] + f[k] * h * .5, -12, 12); x[k] += v[k] * h; } this.force(); let K = 0; for (let k = 0; k < N * 3; k++) { v[k] += f[k] * h * .5; K += v[k] * v[k]; } const T = K / (3 * N), l = Math.sqrt(1 + .012 * (this.temp / Math.max(T, .01) - 1)); for (let k = 0; k < N * 3; k++) v[k] *= clamp(l, .9, 1.1); }
    const m = new THREE.Matrix4(), c = new THREE.Color(), A = new THREE.Color(.012, .07, .26), B = new THREE.Color(.02, .40, .40), G = new THREE.Color(1, .60, .20); for (let i = 0; i < N; i++) { this.sn[i] = lerp(this.sn[i], this.nb[i], .04); m.makeTranslation(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]); this.mesh.setMatrixAt(i, m); const n = this.sn[i]; c.copy(A).lerp(B, clamp(n / 8)).lerp(G, clamp((n - 9.6) / 1.8)); this.mesh.setColorAt(i, c); } this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

// Strange attractors as single tubes in a pale studio, after the look of Syntopia's 2018 WebGL tool:
// white lacquer, soft daylight, a long shadow on the floor, the path drawing itself in.
const SYS = ['tsucs1', 'aizawa', 'halvorsen'];
let studio = null; // one neutral room for reflections, shared by every visit
export class Attractor extends SceneWorld {
  constructor(c) {
    super(c); this.dist = 10.6; this.spin = .06; this.tpitch = this.pitch = .38; this.small = c.small;
    this.lights.forEach(l => this.scene.remove(l));
    if (!studio) { const g = new THREE.PMREMGenerator(this.r); studio = g.fromScene(new RoomEnvironment(), .04).texture; g.dispose(); }
    this.scene.environment = studio; this.scene.environmentIntensity = .85;
    this.sky.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
      fragmentShader: 'varying vec3 p;void main(){vec3 d=normalize(p);float g=smoothstep(-.35,.7,d.y);gl_FragColor=vec4(mix(vec3(.30,.31,.36),vec3(.15,.155,.19),g),1.);}' });
    const key = this.key = new THREE.DirectionalLight(0xfff6ec, 4.2); key.position.set(-5, 9, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.blurSamples = 16; key.shadow.bias = -.0004; key.shadow.normalBias = .02;
    const sc = key.shadow.camera; sc.left = sc.bottom = -6.5; sc.right = sc.top = 6.5; sc.near = 1; sc.far = 30; this.scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xdfe6ff, .6); fill.position.set(6, 2, -5); this.scene.add(fill);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x0b0c18, opacity: .42 })); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -4.1; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.useInside(c, .42, true); // the sphere's rosettes behind, the studio's soft light on the tube
    this.mat = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, metalness: .25, roughness: .42, clearcoat: .6, clearcoatRoughness: .2 });
    this.grow();
  }
  grow() {
    const n = (this.small ? .5 : 1) * [52000, 36000, 64000][this.ch], F = this.small ? 6 : 8, R = [3.5, 2.9, 3.5][this.ch], rad = [.026, .021, .022][this.ch], { P, N } = trace(SYS[this.ch], n, R);
    const pos = new Float32Array(n * F * 3), nor = new Float32Array(n * F * 3), idx = new Uint32Array((n - 1) * F * 6);
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = Math.min(i + 1, n - 1) * 3, z = Math.max(i - 1, 0) * 3; let tx = P[b] - P[z], ty = P[b + 1] - P[z + 1], tz = P[b + 2] - P[z + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const nx = N[a], ny = N[a + 1], nz = N[a + 2], bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, end = i === 0 || i === n - 1 ? 0 : 1;
      for (let k = 0; k < F; k++) { const w = k / F * 6.2831853, c = Math.cos(w), s = Math.sin(w), ox = nx * c + bx * s, oy = ny * c + by * s, oz = nz * c + bz * s, v = (i * F + k) * 3; pos[v] = P[a] + ox * rad * end; pos[v + 1] = P[a + 1] + oy * rad * end; pos[v + 2] = P[a + 2] + oz * rad * end; nor[v] = ox; nor[v + 1] = oy; nor[v + 2] = oz; }
    }
    let q = 0; for (let i = 0; i < n - 1; i++) for (let k = 0; k < F; k++) { const a = i * F + k, b = i * F + (k + 1) % F, c = a + F, d = b + F; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    let lo = 1e9; for (let i = 1; i < n * 3; i += 3) lo = Math.min(lo, P[i]); this.floor.position.y = lo - .9;
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.total = idx.length; this.g = 0; g.setDrawRange(0, 0);
  }
  setChapter(i) { if (i === this.ch) return; super.setChapter(i); this.grow(); }
  tick(dt, e) { super.tick(dt, e); if (e > .1) this.g = Math.min(1, this.g + dt / 7); const s = 1 - Math.pow(1 - this.g, 2.2); this.mesh.geometry.setDrawRange(0, Math.floor(this.total * s / 6) * 6); }
  // rendered with its depth, then through a lens: sharp where the camera is looking, softening in front and behind
  render(target) {
    const sm = this.r.shadowMap, was = [sm.enabled, sm.type]; sm.enabled = true; sm.type = THREE.VSMShadowMap;
    const w = target.width, h = target.height;
    if (!this.t || this.t.width !== w || this.t.height !== h) { this.t?.dispose(); this.t = rt(w, h, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) }); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    this.dof ||= new Pass(DOF, { t: { value: null }, d: { value: null }, nf: { value: new THREE.Vector2() }, foc: { value: 9 }, ap: { value: 0 }, res: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.place(); this.r.setRenderTarget(this.t); this.r.clear(); this.r.render(this.scene, this.cam); sm.enabled = was[0]; sm.type = was[1];
    const u = this.dof.u; u.t.value = this.t.texture; u.d.value = this.t.depthTexture; u.nf.value.set(this.cam.near, this.cam.far); u.foc.value = this.cam.position.distanceTo(this.look); u.ap.value = this.small ? .9 : 1.15; u.res.value.set(w, h); u.k.value = .2 + .8 * this.enter; this.dof.render(this.r, target);
  }
}
const DOF = `varying vec2 vUv;uniform sampler2D t,d;uniform vec2 nf,res;uniform float foc,ap,k;
float lin(vec2 uv){float z=texture2D(d,uv).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
// circle of confusion in pixels: grows with distance from the focal plane, capped at R
const float R=13.;float coc(float z){return min(R,abs(z-foc)/z*ap*res.y*.016);}
void main(){float z0=lin(vUv),c0=coc(z0);vec3 acc=texture2D(t,vUv).rgb;float W=1.;
  for(int i=1;i<72;i++){float fi=float(i),r=sqrt(fi/72.)*R,a=fi*2.39996;vec2 uv=vUv+vec2(cos(a),sin(a))*r/res;
    float zs=lin(uv),cs=coc(zs);if(zs>z0+.05)cs=min(cs,c0); // what is behind may not spill over what is in front of it
    float w=clamp(cs-r+1.,0.,1.);acc+=texture2D(t,uv).rgb*w;W+=w;}
  gl_FragColor=vec4(acc/W*k,1.);}`;

// The Hopf fibration: the 3-sphere filled by great circles, one over every point of the ordinary sphere, with no two meeting
// and every pair linked once. Stereographic projection brings them into space as round rings. The rings are rebuilt every frame
// from their base points, so as the base points drift the whole structure flows through itself.
const HOPF = [
  // nested tori: fibres over five circles of latitude
  { n: 120, rad: .034, base: (j, t) => { const ring = j % 5, k = Math.floor(j / 5), c = -.9 + ring * .2 + .05 * Math.sin(t * .31 + ring * 1.3), f = k / 24 * 6.2832 + t * .07 * (ring % 2 ? 1 : -1) + ring * .4; return [c, f, .5 + .5 * Math.sin(k / 24 * 6.2832 * 2 + ring * .9)]; } },
  // a handful of fibres, each linked once through every other
  { n: 9, rad: .085, base: (j, t) => { const c = -.8 + j / 8 * .75 + .12 * Math.sin(t * .23 + j * 2.1), f = j * 2.39996 + t * .09 + .4 * Math.sin(t * .17 + j); return [c, f, j / 8]; } },
  // a spiral wound around the sphere: the rings sweep out one continuous twisted surface
  { n: 150, rad: .028, base: (j, t) => { const u = j / 149, c = -.94 + u * .9, f = u * 6.2832 * 3.5 + t * .12; return [c, f, u]; } },
];
const PAL = [[.02, .07, .42], [.02, .38, .42], [.80, .74, .60], [1, .48, .10]];
const pal = (u, o) => { const x = Math.min(2.999, Math.max(0, u * 3)), i = Math.floor(x), f = x - i; for (let k = 0; k < 3; k++) o[k] = PAL[i][k] + (PAL[i + 1][k] - PAL[i][k]) * f; return o; };
export class Hopf extends SceneWorld {
  constructor(c) {
    super(c); this.dist = 11.5; this.spin = .05; this.lights[0].intensity = 5; this.lights[1].intensity = 1.2; this.tpitch = this.pitch = .42; this.S = c.small ? 64 : 96; this.F = c.small ? 6 : 8; this.scene.environmentIntensity = 1.1; this.useInside(c, .25);
    this.mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .1, roughness: .32, clearcoat: .8, clearcoatRoughness: .06 });
    this.build();
  }
  build() {
    const H = HOPF[this.ch], n = H.n, S = this.S, F = this.F, g = new THREE.BufferGeometry(), idx = new Uint32Array(n * S * F * 6);
    let q = 0; for (let j = 0; j < n; j++) for (let i = 0; i < S; i++) for (let k = 0; k < F; k++) { const o = j * S * F, a = o + i * F + k, b = o + i * F + (k + 1) % F, c = o + ((i + 1) % S) * F + k, d = o + ((i + 1) % S) * F + (k + 1) % F; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    for (const [name, sz] of [['position', 3], ['normal', 3], ['color', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * S * F * sz), sz).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.g = 0; this.ring = new Float32Array(S * 3);
  }
  setChapter(i) { if (i === this.ch) return; super.setChapter(i); this.build(); }
  tick(dt, e) {
    super.tick(dt, e); if (e > .1) this.g = Math.min(1, this.g + dt / 6);
    const H = HOPF[this.ch], { S, F, ring: P } = this, g = this.mesh.geometry, pos = g.attributes.position.array, nor = g.attributes.normal.array, col = g.attributes.color.array, t = this.time, C = [0, 0, 0];
    for (let j = 0; j < H.n; j++) {
      const [c, f, u] = H.base(j, t), s = Math.sqrt(Math.max(0, 1 - c * c)), a = s * Math.cos(f), b = s * Math.sin(f), w = 1 / Math.sqrt(2 * (1 + c));
      // each fibre grows in turn, then all of them breathe very slightly
      const show = Math.min(1, Math.max(0, this.g * 1.6 * H.n - j * .6 * (H.n > 20 ? 1 : 3)) / (H.n > 20 ? 6 : 1.5)), rad = H.rad * show * show * (3 - 2 * show);
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < S; i++) { const th = i / S * 6.2832, ct = Math.cos(th), st = Math.sin(th), x0 = w * (1 + c) * ct, x1 = w * (a * st - b * ct), x2 = w * (a * ct + b * st), x3 = w * (1 + c) * st, k = 1.7 / (1 - x3);
        P[i * 3] = x1 * k; P[i * 3 + 1] = x0 * k; P[i * 3 + 2] = x2 * k; cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; }
      cx /= S; cy /= S; cz /= S; pal(u, C); const lift = 1;
      for (let i = 0; i < S; i++) { const p = i * 3, nx_ = ((i + 1) % S) * 3, pv = ((i + S - 1) % S) * 3; let tx = P[nx_] - P[pv], ty = P[nx_ + 1] - P[pv + 1], tz = P[nx_ + 2] - P[pv + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let rx = P[p] - cx, ry = P[p + 1] - cy, rz = P[p + 2] - cz; const rd = rx * tx + ry * ty + rz * tz; rx -= rd * tx; ry -= rd * ty; rz -= rd * tz; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
        const bx = ty * rz - tz * ry, by = tz * rx - tx * rz, bz = tx * ry - ty * rx, r = rad * Math.max(.6, Math.min(2.2, Math.sqrt(rl) * .7));
        for (let k = 0; k < F; k++) { const an = k / F * 6.2832, cs = Math.cos(an), sn = Math.sin(an), ox = rx * cs + bx * sn, oy = ry * cs + by * sn, oz = rz * cs + bz * sn, v = ((j * S + i) * F + k) * 3;
          pos[v] = P[p] + ox * r; pos[v + 1] = P[p + 1] + oy * r; pos[v + 2] = P[p + 2] + oz * r; nor[v] = ox; nor[v + 1] = oy; nor[v + 2] = oz; col[v] = C[0] * lift; col[v + 1] = C[1] * lift; col[v + 2] = C[2] * lift; } }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true;
  }
}
