import * as THREE from 'three';
import { NOISE, AIR, LEAK, INSIDE } from './glsl.js';
import { mergeAll } from './jungle.js';
import { ornament, graduation } from './ornament.js';
import { clamp, lerp, ease, smooth } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), Y = V(0, 1, 0);
export const SCALE = .62, R0 = 2.2, NODE_R = .6, D0 = 1.35, D1 = 3.7, LOTUS = .72;
const PHI = (1 + Math.sqrt(5)) / 2, CIRC = 37.37736814 * Math.PI / 180;

export const DIRS = []; const A0 = V(0, 0, 0); for (const a of [-1, 1]) for (const b of [-PHI, PHI]) DIRS.push(V(0, a, b), V(a, b, 0), V(b, 0, a)); DIRS.forEach(d => d.normalize());
const EDGES = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (DIRS[i].dot(DIRS[j]) > .4) EDGES.push([i, j]);
const FACES = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (DIRS[i].dot(DIRS[j]) > .4 && DIRS[j].dot(DIRS[k]) > .4 && DIRS[i].dot(DIRS[k]) > .4) FACES.push([i, j, k]);
// each plate's own frame: z outward, x towards one of its corners
const FRAMES = DIRS.map((n, i) => { const f = FACES.find(f => f.includes(i)); const c = DIRS[f[0]].clone().add(DIRS[f[1]]).add(DIRS[f[2]]).normalize(); const x = c.addScaledVector(n, -c.dot(n)).normalize(), y = n.clone().cross(x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)); });

function petalGeometry(N, thick) {
  const c = V(0, 0, 1), v = [0, 1].map(k => V(Math.sin(CIRC) * Math.cos(k * 1.2566371), Math.sin(CIRC) * Math.sin(k * 1.2566371), Math.cos(CIRC)));
  const cen = c.clone().add(v[0]).add(v[1]).multiplyScalar(1 / 3), tri = [c, ...v].map(p => p.clone().lerp(cen, .012));
  const at = (i, j) => { const a = i / N, b = j / N; return tri[0].clone().multiplyScalar(1 - a - b).addScaledVector(tri[1], a).addScaledVector(tri[2], b).normalize(); };
  const p = [], n = [], u = [], ix = [], idx = {}; const T = Math.tan(CIRC);
  const layer = (r, s) => { for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const q = at(i, j); idx[`${s},${i},${j}`] = p.length / 3; p.push(q.x * r, q.y * r, q.z * r); n.push(q.x * s, q.y * s, q.z * s); u.push(.5 + .5 * q.x / q.z / T * .985, .5 + .5 * q.y / q.z / T * .985); } };
  layer(1, 1); layer(1 - thick, -1);
  const g = (s, i, j) => idx[`${s},${i},${j}`];
  const cap = (s) => { for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const t = [g(s, i, j), g(s, i + 1, j), g(s, i, j + 1)]; s > 0 ? ix.push(...t) : ix.push(t[0], t[2], t[1]); if (j < N - i - 1) { const w = [g(s, i + 1, j), g(s, i + 1, j + 1), g(s, i, j + 1)]; s > 0 ? ix.push(...w) : ix.push(w[0], w[2], w[1]); } } };
  cap(1); const outer = ix.length; cap(-1);
  const rim = []; for (let i = 0; i < N; i++) rim.push(at(i, 0)); for (let i = 0; i < N; i++) rim.push(at(N - i, i)); for (let i = 0; i < N; i++) rim.push(at(0, N - i));
  for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length], m = b.clone().sub(a).normalize().cross(a).normalize(), o = p.length / 3; for (const [q, r] of [[a, 1], [b, 1], [a, 1 - thick], [b, 1 - thick]]) { p.push(q.x * r, q.y * r, q.z * r); n.push(m.x, m.y, m.z); u.push(.03, .03); } ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix);
  geo.addGroup(0, outer, 0); geo.addGroup(outer, ix.length - outer, 1); return { geo, hinge: v[0].clone().add(v[1]).multiplyScalar(.5), axis: v[1].clone().sub(v[0]).normalize() };
}
// One of twenty shell plates: a curved triangle over an icosahedron face, local +z through its centre, +y through a corner.
// Each third borrows the ornament of the pentagon around its corner, so the closed shell still reads as twelve rosettes.
function plateGeometry(N, thick) {
  const z = Math.sqrt((5 + 2 * Math.sqrt(5)) / 15), rr = Math.sqrt(1 - z * z), T = Math.tan(CIRC);
  const K = [0, 1, 2].map(i => V(-rr * Math.sin(i * 2 * Math.PI / 3), rr * Math.cos(i * 2 * Math.PI / 3), z));
  const base = [], u = [], side = [], ix = [], outer = [], inner = [], rim = [];
  K.forEach((c, i) => {
    const m1 = c.clone().add(K[(i + 1) % 3]).normalize(), m2 = c.clone().add(K[(i + 2) % 3]).normalize(), x = Z.clone().addScaledVector(c, -c.z).normalize(), y = c.clone().cross(x);
    const at = (a, b) => c.clone().multiplyScalar((1 - a) * (1 - b)).addScaledVector(m1, a * (1 - b)).addScaledVector(Z, a * b).addScaledVector(m2, (1 - a) * b).normalize();
    for (const s of [1, -1]) { const o = base.length; for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) { const q = at(a / N, b / N), w = q.dot(c); base.push(q); side.push(s); u.push(.5 + .5 * q.dot(x) / w / T * .985, .5 + .5 * q.dot(y) / w / T * .985); }
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const k = o + a * (N + 1) + b, f = [k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2]; s > 0 ? outer.push(...f) : inner.push(f[0], f[2], f[1], f[3], f[5], f[4]); } }
    for (const [e, flip] of [[(k) => at(k / N, 0), false], [(k) => at(0, k / N), true]]) { // the two outer edges of this third
      for (let k = 0; k < N; k++) { const o = base.length; for (const [q, s] of [[e(k), 1], [e(k + 1), 1], [e(k), -1], [e(k + 1), -1]]) { base.push(q); side.push(s * 2); u.push(.03, .03); } flip ? rim.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) : rim.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
  });
  ix.push(...outer, ...inner, ...rim);
  const geo = new THREE.BufferGeometry(), P = new Float32Array(base.length * 3), n = new Float32Array(base.length * 3);
  base.forEach((q, i) => { const s = Math.sign(side[i]); if (Math.abs(side[i]) < 2) n.set([q.x * s, q.y * s, q.z * s], i * 3); else { const o = V(q.x, q.y, 0).normalize(); n.set([o.x, o.y, 0], i * 3); } });
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix);
  geo.addGroup(0, outer.length, 0); geo.addGroup(outer.length, ix.length - outer.length, 1);
  // every edge lies in a plane through the centre: move all three planes inward and keep the plate on its sphere
  const inset = (A, gap) => { base.forEach((q, i) => { const s = Math.sqrt(1 - gap * gap * (1 - q.z * q.z)) - gap * q.z, r = side[i] > 0 ? 1 : 1 - thick; A.setXYZ(i, s * q.x * r, s * q.y * r, (s * q.z + gap) * r); }); A.needsUpdate = true; };
  inset(geo.attributes.position, 0); return { geo, inset };
}
const FACE_Q = FACES.map(f => { const n = DIRS[f[0]].clone().add(DIRS[f[1]]).add(DIRS[f[2]]).normalize(), y = DIRS[f[0]].clone().addScaledVector(n, -DIRS[f[0]].dot(n)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(n), y, n)); });
export const CORE_R = .80, SHELL_R = .90;
// thin parts carry their tube radius (aRad), so the metal shader can keep them at least a pixel wide (see patch)
const thin = (g, r) => { const n = g.attributes.position.count, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = typeof r === 'function' ? r(i) : r; g.setAttribute('aRad', new THREE.Float32BufferAttribute(a, 1)); return g; };
const tube = (R, t, rs, ts) => thin(new THREE.TorusGeometry(R, t, rs, ts), t);
const bar = (a, b, r, seg = 6, r2 = r) => { const L = a.distanceTo(b), g = new THREE.CylinderGeometry(r2, r, L, seg, 1, true); thin(g, (i) => g.attributes.position.getY(i) > 0 ? r2 : r); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); return g; };
const bead = (p, r, d = 2) => { const g = new THREE.SphereGeometry(r, 6 + d * 4, 4 + d * 3); g.translate(p.x, p.y, p.z); return g; };
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
// an icosahedral frame that carries smaller copies of itself on its corners
function recursive(level, r, d) {
  const L = [bead(V(0, 0, 0), r * .10, d)];
  DIRS.forEach(n => { L.push(bar(n.clone().multiplyScalar(r * .1), n.clone().multiplyScalar(r), r * .012, 4)); });
  EDGES.forEach(([i, j]) => L.push(bar(DIRS[i].clone().multiplyScalar(r), DIRS[j].clone().multiplyScalar(r), r * .017, 4)));
  if (level > 0 && d > 0) FACES.forEach(f => { const c = DIRS[f[0]].clone().add(DIRS[f[1]]).add(DIRS[f[2]]).multiplyScalar(r / 3); f.forEach(i => L.push(bar(c, DIRS[i].clone().multiplyScalar(r), r * .006, 3))); L.push(bead(c, r * .022, 0)); });
  let g = mergeAll(L);
  if (level > 0) { const c = recursive(level - 1, r * .21, 0); const parts = [g]; DIRS.forEach((n, i) => { const k = c.clone(); k.applyQuaternion(FRAMES[i]); k.translate(n.x * r, n.y * r, n.z * r); parts.push(k); }); g = mergeAll(parts); }
  else DIRS.forEach(n => L.push(bead(n.clone().multiplyScalar(r), r * .07, d)));
  return level > 0 ? g : mergeAll(L);
}

export class Artifact {
  constructor(renderer, shared, small) {
    this.shared = shared; this.group = new THREE.Group(); this.group.scale.setScalar(SCALE); this.rot = this.group.quaternion;
    this.u = { uWet: { value: 1 }, uCentre: { value: V(0, 3.1, 0) }, uSeam: { value: 0 }, uPxK: { value: 0 } }; // uPxK: one pixel's size at view depth 1
    this.mats = []; const S = small ? 1024 : 2048;
    const A = ornament(renderer, 'great', S), B = this.atlas = ornament(renderer, 'small', small ? 320 : 640, 12); this.r = renderer; this.small = small; this.insides = [];
    const orn = (t, o = {}, atlas) => this.patch(new THREE.MeshPhysicalMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: t.data, metalnessMap: t.data, roughness: 1, metalness: 1, clearcoat: .22, clearcoatRoughness: .25, envMapIntensity: 2.6, ...o }), false, atlas);
    const metal = (c, r = .3, o = {}) => this.patch(new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r, envMapIntensity: 2.6, alphaToCoverage: true, ...o }), true);
    const enamelA = orn(A), enamelB = orn(B, {}, true), steel = metal(0x989ea3, .38, { envMapIntensity: 1.7 }), plate = metal(0x7b8288, .42, { envMapIntensity: 1.7 }), dark = metal(0x434a50, .44, { envMapIntensity: 1.9 });
    const inst = (geo, mat, n, glow) => { const g = geo.clone(); const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aGlow', a); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.glow = a; this.group.add(m); return m; };
    const big = plateGeometry(small ? 10 : 14, .07), sm = petalGeometry(8, .06);
    this.hinge = sm.hinge; this.axis = sm.axis; this.hot = plate; plate.emissive.setRGB(1, .50, .16);
    this.plates = inst(big.geo, [enamelA, plate], 20); this.inset = (g) => big.inset(this.plates.geometry.attributes.position, g);
    this.front = inst(sm.geo, [enamelB, steel], 60); const tile = (m, k) => m.geometry.setAttribute('aTile', new THREE.InstancedBufferAttribute(Float32Array.from({ length: m.count }, (_, i) => Math.floor(i / k)), 1)); tile(this.front, 5);
    { // eleven fixed plates of a project sphere, seen from its own frame
      const parts = [], inv = FRAMES[0].clone().invert(), outer = new THREE.BufferGeometry(); const src = petalGeometry(8, .06).geo; void outer; src.clearGroups();
      for (let i = 1; i < 12; i++) for (let k = 0; k < 5; k++) { const g = src.clone(); g.rotateZ(k * 1.2566371); g.applyQuaternion(FRAMES[i]).applyQuaternion(inv); parts.push(g); }
      this.shell = inst(mergeAll(parts), enamelB, 12); tile(this.shell, 1);
    }
    this.heart = inst(new THREE.SphereGeometry(.925, 24, 16), metal(0x2f363c, .5), 12);
    { const r = Math.sin(CIRC), z = Math.cos(CIRC), L = []; for (let k = 0; k < 5; k++) { const p = (j) => V(r * Math.cos(j * 1.2566371), r * Math.sin(j * 1.2566371), z); const a = p(k), b = p(k + 1); L.push(bar(a, b, .017, 6)); L.push(bar(a.clone().multiplyScalar(.955), b.clone().multiplyScalar(.955), .011, 5)); L.push(bead(a, .036, 1)); L.push(bead(a.clone().add(b).multiplyScalar(.5), .024, 1)); L.push(bar(a, V(0, 0, z - .30), .011, 5)); } const t = tube(.2, .022, 6, 30); t.translate(0, 0, z - .28); L.push(t); this.ring = inst(mergeAll(L), steel, 12); }
    const rod = (r, knob) => { const g = [thin(lathe([[r * .9, 0], [r, .02], [r, .98], [r * .9, 1]], 12), r)]; for (const y of knob) { const k = lathe([[r, -.03], [r * 1.7, -.015], [r * 1.9, 0], [r * 1.7, .015], [r, .03]], 14); k.translate(0, y, 0); g.push(k); } return mergeAll(g); };
    this.rodA = inst(rod(.085, [.1, .5, .97]), dark, 12); this.rodB = inst(rod(.060, [.3, .97]), steel, 12); this.rodC = inst(rod(.040, [.5]), steel, 12);
    this.calyx = inst(lathe([[.04, -.42], [.09, -.4], [.07, -.3], [.13, -.22], [.11, -.12], [.26, .02], [.43, .18], [.46, .24], [.42, .22], [.2, .04], [.04, 0]], 30), dark, 12);
    this.edgeA = inst(rod(.030, [.04, .33, .98]), steel, 60); this.edgeB = inst(rod(.017, [.98]), dark, 60);
    { const b = [bead(V(0, 0, 0), .085, 2)]; const t = tube(.15, .012, 6, 30); b.push(t, t.clone().rotateX(Math.PI / 2), t.clone().rotateY(Math.PI / 2)); DIRS.forEach(d => b.push(bar(d.clone().multiplyScalar(.07), d.clone().multiplyScalar(.19), .009, 4, .001))); this.joint = inst(mergeAll(b), steel, 30); }
    this.sat = inst(recursive(small ? 0 : 1, 1, 0), steel, 20); this.strut = inst(rod(.012, [.5]), steel, 60);
    const grad = this.patch(new THREE.MeshPhysicalMaterial({ map: graduation(), metalness: 1, roughness: .42, envMapIntensity: 1.5, side: THREE.DoubleSide }), true);
    this.rings = [0, 1, 2].map(i => { const w = .075, r = 2.42; const g = mergeAll([band(r, w, r * 0 + .03)]); const m = new THREE.Mesh(g, grad); if (i === 0) m.rotation.set(0, 0, 0); if (i === 1) m.rotation.set(Math.PI / 2, 0, 0); if (i === 2) m.rotation.set(0, 0, Math.PI / 2); this.group.add(m); return m; });
    this.rider = inst(recursive(0, .13, 0), steel, 3);
    // the core
    this.coreU = { uTime: shared.uTime, uI: { value: 0 } };
    this.core = new THREE.Mesh(new THREE.SphereGeometry(CORE_R, 48, 32), new THREE.ShaderMaterial({ uniforms: this.coreU, vertexShader: 'varying vec3 vP,vN,vV;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: `varying vec3 vP,vN,vV;uniform float uTime,uI;${NOISE}void main(){vec3 p=normalize(vP);float n=fbm3(p*5.+vec3(0.,uTime*.16,0.)+fbm3(p*9.-uTime*.1));float f=max(dot(normalize(vN),normalize(vV)),0.);float v=pow(1.-abs(n-.47)*2.,9.);vec3 c=mix(vec3(2.4,1.35,.50),vec3(3.6,2.75,1.60),smoothstep(.3,.62,n))*(.55+f*1.1)+vec3(2.4,2.0,1.2)*v;gl_FragColor=vec4(c*uI*.95,1.);}` })); this.group.add(this.core);
    this.light = new THREE.PointLight(0xffe3c4, 0, 14, 1.6); this.group.add(this.light);
    this.gate = new THREE.PointLight(0xffffff, 0, 16, 1.4); this.group.add(this.gate); // must follow the core's light: the shader masks only the first by the shell's slits
    // portal: the inside of a project sphere is a window onto its world
    this.portalU = { t: { value: null }, r: { value: new THREE.Vector2() }, k: { value: 0 } };
    this.portal = new THREE.Mesh(new THREE.SphereGeometry(.88, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: this.portalU, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform vec2 r;uniform float k;void main(){gl_FragColor=vec4(texture2D(t,gl_FragCoord.xy/r).rgb*k,1.);}' })); this.portal.visible = false; this.group.add(this.portal);
    this.glow = new Float32Array(12); this.pos = DIRS.map(() => V(0, 0, 0)); this.open = new Float32Array(12); this.hideHeart = -1;
    this.pose(0);
  }
  patch(m, plain, atlas) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vLp;varying float vGl,vThin;uniform float uPxK;attribute float aRad;\n#ifdef USE_INSTANCING\nattribute float aGlow;\n#endif'+(atlas ? '\nattribute float aTile;' : ''))
        // thin wire: a tube narrower than ~1.2 pixels is drawn that wide, and covers only its true share of each pixel (alpha to coverage), so it stays whole instead of breaking into dots
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin=1.;if(aRad>0.&&uPxK>0.){vec3 c=transformed-objectNormal*aRad;vec4 cw=vec4(c,1.),pw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ncw=instanceMatrix*cw;pw=instanceMatrix*pw;\n#endif\nvec4 cv=modelViewMatrix*cw;float r=length((modelViewMatrix*pw).xyz-cv.xyz),px=max(-cv.z,0.)*uPxK*.6;if(r>0.&&r<px){transformed=c+(transformed-c)*(px/r);vThin=r/px;}}')
        .replace('#include <uv_vertex>', '#include <uv_vertex>'+(atlas ? '\n{vec2 to=vec2(mod(aTile,4.),2.-floor(aTile/4.)),sc=vec2(4.,3.);vMapUv=(vMapUv+to)/sc;vNormalMapUv=(vNormalMapUv+to)/sc;vRoughnessMapUv=(vRoughnessMapUv+to)/sc;vMetalnessMapUv=(vMetalnessMapUv+to)/sc;} // each sphere reads its own tile of the atlas' : ''))
        .replace('#include <project_vertex>', '#include <project_vertex>\nvLp=transformed;vec4 wq=vec4(transformed,1.);vGl=0.;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;vGl=aGlow;\n#endif\nvWp=(modelMatrix*wq).xyz;');
      const lights = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );if(UNROLLED_LOOP_INDEX==0)directLight.color*=cookie(vWp)*1.15+.03;').replace('getPointLightInfo( pointLight, geometryPosition, directLight );','getPointLightInfo( pointLight, geometryPosition, directLight );if(UNROLLED_LOOP_INDEX==0)directLight.color*=length(vWp-uCentre)<uLeak.y*1.06?.35:.03+1.7*leak(vWp-uCentre);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp,vLp;varying float vGl,vThin;uniform float uWet,uSeam;uniform vec3 uCentre;${NOISE}${AIR}${LEAK}
        // water running down: meandering lanes, each with its own bead and its own hurry
        // brushed finish: hair-fine grain along one axis, fading out before it is too small to draw
        float grain(vec3 p){float w=fwidth(p.y);float a=vn3(p*vec3(3.,210.,3.))-.5,b=vn3(p*vec3(5.,520.,5.)+7.)-.5;return a*(1.-smoothstep(.0015,.0055,w))+b*(1.-smoothstep(.0006,.0021,w));}
        float rill(vec3 p){vec3 q=p-uCentre;float a=atan(q.z,q.x);float s=0.;for(float k=0.;k<2.;k++){float n=19.+k*14.;float x=a*n/6.2832*2.+vn(vec2(q.y*2.6+k*9.,floor(a*n/6.2832)))*1.1;float c=floor(x),f=fract(x)-.5;float h=h11(c+k*57.);float y=fract(q.y*(.5+.3*h)+uTime*(.16+.22*h)+h*9.);float tr=smoothstep(0.,.05,y)*pow(1.-y,1.6);s+=step(.35,h)*exp(-f*f*(60.-30.*(1.-y)))*(tr*.7+.8*exp(-pow((y-.055)*26.,2.)));}return s;}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat gr=grain(vLp)*${plain ? '1.' : 'texture2D(metalnessMap,vMetalnessMapUv).b'};roughnessFactor=clamp(roughnessFactor+gr*.55,.05,1.);diffuseColor.rgb*=1.+gr*.85;float rl=rill(vWp)*uWet;float bd=smoothstep(.78,.86,vn3(vWp*34.))*uWet*.5*(1.-smoothstep(5.,9.,length(vWp-cameraPosition)));rl*=1.-.7*smoothstep(5.,11.,length(vWp-cameraPosition));roughnessFactor=mix(roughnessFactor,.07,clamp(rl*1.4+bd+uWet*.15,0.,.95));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{float hh=(rl*.55+bd*.35)*.02+gr*.0008;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2));}`)
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,.5));\n#endif')
        .replace('#include <lights_fragment_begin>', lights)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${plain ? 'totalEmissiveRadiance+=vec3(1.,.58,.22)*vGl*.22;' : 'totalEmissiveRadiance+=(vec3(1.,.56,.20)*metalnessFactor*.2+diffuseColor.rgb*vec3(1.1,1.,.8)*(1.-metalnessFactor)*.75)*vGl;'}`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=haze(gl_FragColor.rgb,vWp,cameraPosition);'+(plain ? 'gl_FragColor.a=vThin;' : ''));
    };
    m.customProgramCacheKey = () => plain ? 'plain' : atlas ? 'orn-atlas' : 'orn'; this.mats.push(m); return m;
  }
  // The inside of sphere i as a 360 degree surround: its rosette on all twelve faces of a dodecahedron, seen from within
  // and lit by the core. Baked once into a cube (for backdrops) and a prefiltered map (for reflections).
  inside(i) {
    if (i < 0 || i > 11) return null; if (this.insides[i]) return this.insides[i];
    const t = ornament(this.r, 'small', this.small ? 768 : 1536, 1, i), F = FRAMES.map(q => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)));
    // a small cube only to prefilter blurred reflections for the geometry worlds; backdrops read the tile itself
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uIn: { value: t.map }, uInD: { value: t.data }, uF: { value: F } },
      vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD;${INSIDE}void main(){gl_FragColor=vec4(inside(normalize(vD),1.5),1.);}` });
    const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 64, 32), mat));
    const crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    new THREE.CubeCamera(.1, 20, crt).update(this.r, scene);
    const pm = new THREE.PMREMGenerator(this.r), env = pm.fromCubemap(crt.texture).texture; pm.dispose(); mat.dispose(); crt.dispose();
    return this.insides[i] = { map: t.map, data: t.data, F, env };
  }
  setEnv(t) { this.mats.forEach(m => { m.envMap = t; m.needsUpdate = true; }); }
  // u: 0 closed sphere, 1 fully deployed
  pose(u, time = 0) {
    this.unfolded = u;
    const m = new THREE.Matrix4(), mp = new THREE.Matrix4(), q = new THREE.Quaternion(), tmp = new THREE.Quaternion(), p = V(0, 0, 0), s = V(1, 1, 1), st = (a, b, x) => ease((x - a) / (b - a));
    const zy = new THREE.Quaternion().setFromUnitVectors(Y, Z); const put = (mesh, i, pos, quat, sx, sy = sx, sz = sx) => mesh.setMatrixAt(i, m.compose(pos, quat, s.set(sx, sy, sz)));
    const T = new Float32Array(12), hid = 1e-5;
    DIRS.forEach((n, i) => {
      const lag = (1 - n.y) * .5 * .11, x = clamp((u - lag) / (1 - .11));
      const crack = st(0, .10, x), go = st(.10, .56, x), turn = st(.06, .40, x), sc = lerp(1, LOTUS, go); T[i] = go;
      const d = lerp(D0, D1, go) + Math.sin(time * .6 + i * 2.1) * .012 * go; this.pos[i].copy(n).multiplyScalar(d);
      const ringAt = lerp(Math.cos(CIRC) * R0, d - .2, go), off = ringAt - Math.cos(CIRC) * R0 * sc + crack * .07 * (1 - go);
      q.copy(FRAMES[i]).multiply(tmp.setFromAxisAngle(Z, turn * 1.2566371));
      p.copy(n).multiplyScalar(off); put(this.ring, i, p, q, R0 * sc); mp.compose(p, q, s.set(R0 * sc, R0 * sc, R0 * sc));
      p.copy(this.pos[i]); q.copy(FRAMES[i]).multiply(tmp.setFromAxisAngle(Z, -turn * 1.2566371 * .5)); put(this.shell, i, p, q, NODE_R); put(this.heart, i, p, q, this.hideHeart === i ? hid : NODE_R);
      mp.compose(p, q, s.set(NODE_R, NODE_R, NODE_R)); for (let k = 0; k < 5; k++) this.front.setMatrixAt(i * 5 + k, this.hingeMat(m, k, ease((this.open[i] * 1.6 - k * .15)) * 2.15, this.open[i]).premultiply(mp));
      if (this.hideHeart === i) { this.portal.position.copy(p); this.portal.scale.setScalar(NODE_R); this.portal.quaternion.copy(q); }
      q.copy(FRAMES[i]).multiply(zy); put(this.calyx, i, p.copy(n).multiplyScalar(d - NODE_R * 1.02), q, lerp(.5, 1, go));
      // three nested tubes share whatever length the node asks for
      const L = d - NODE_R - .25 - 1.04, seg = Math.min(1.05, L); const a = 1.04, put3 = (mesh, start) => put(mesh, i, p.copy(n).multiplyScalar(start), q, 1, Math.max(.02, seg), 1);
      put3(this.rodA, a); put3(this.rodB, a + (L - seg) * .5); put3(this.rodC, a + (L - seg));
      for (const [mesh, w] of [[this.shell, 1], [this.ring, .6], [this.heart, 1]]) mesh.glow.array[i] = this.glow[i] * w; for (let k = 0; k < 5; k++) { this.front.glow.array[i * 5 + k] = this.glow[i]; }
    });
    // the great shell parts along its edges, then shrinks until it all but covers the core
    // The nodes push the parted shell outward ahead of them; once they stop, the plates part a little wider and fall back
    // through the gaps between them onto the core. Checked numerically: no plate passes through a node on the way.
    const lead = lerp(D0, D1, st(.10, .56, clamp(u / .89))) + NODE_R + .14, part = st(.02, .20, u), fold = st(.60, .90, u);
    this.gap = .004 + part * .2 + .12 * Math.sin(Math.PI * clamp((u - .56) / .24)) + .022 * Math.sin(time * .55) * fold; this.shellR = lerp(Math.max(R0, lead), SHELL_R, fold);
    // far out, each plate draws in towards its own centre, so the glowing core stands clear between them
    this.gap += .24 * st(R0 + .1, R0 + 1.3, this.shellR);
    this.inset(this.gap); FACE_Q.forEach((f, i) => { put(this.plates, i, A0, f, this.shellR); this.plates.glow.array[i] = this.u.uSeam.value * (1 - fold); });
    const e = st(.60, .90, u), A = V(0, 0, 0), B = V(0, 0, 0), dir = V(0, 0, 0);
    EDGES.forEach(([i, j], k) => {
      A.copy(this.pos[i]); B.copy(this.pos[j]); dir.copy(B).sub(A); const L = dir.length(); dir.normalize(); const st0 = LOTUS * R0 * Math.sin(CIRC) * .93, half = L / 2 - st0;
      A.addScaledVector(dir, st0); B.addScaledVector(dir, -st0); const g = (this.glow[i] + this.glow[j]) * .5;
      q.setFromUnitVectors(Y, dir); put(this.edgeA, k * 2, A, q, e > 0 ? 1 : hid, Math.max(hid, half * .56 * Math.min(1, e * 2)), e > 0 ? 1 : hid); put(this.edgeB, k * 2, A, q, e > .4 ? 1 : hid, Math.max(hid, half * e), e > .4 ? 1 : hid);
      dir.negate(); q.setFromUnitVectors(Y, dir); put(this.edgeA, k * 2 + 1, B, q, e > 0 ? 1 : hid, Math.max(hid, half * .56 * Math.min(1, e * 2)), e > 0 ? 1 : hid); put(this.edgeB, k * 2 + 1, B, q, e > .4 ? 1 : hid, Math.max(hid, half * e), e > .4 ? 1 : hid);
      this.edgeA.glow.array[k * 2] = this.glow[i]; this.edgeA.glow.array[k * 2 + 1] = this.glow[j];
      const je = st(.80, .96, u); A.lerp(B, .5); q.multiply(tmp.setFromAxisAngle(Y, time * .25 + je * 5)); put(this.joint, k, A, q, Math.max(hid, je)); this.joint.glow.array[k] = g;
    });
    const f = st(.66, 1, u);
    FACES.forEach((F, k) => {
      const c = A.copy(this.pos[F[0]]).add(this.pos[F[1]]).add(this.pos[F[2]]).multiplyScalar(1 / 3), n = B.copy(c).normalize(); c.multiplyScalar(lerp(.55, .985, f));
      q.setFromUnitVectors(DIRS[0], n).premultiply(tmp.setFromAxisAngle(n, time * .18 * (k % 2 ? 1 : -1) + f * 3)); put(this.sat, k, c, q, Math.max(hid, f * .30));
      F.forEach((i, w) => { dir.copy(this.pos[i]).addScaledVector(DIRS[i], -.70).sub(c); const L = dir.length(); dir.normalize(); q.setFromUnitVectors(Y, dir); put(this.strut, k * 3 + w, p.copy(c).addScaledVector(dir, .3 * f), q, f > .02 ? 1 : hid, Math.max(hid, (L - .3) * st(.8, 1, u)), f > .02 ? 1 : hid); });
    });
    const rg = st(.5, .82, u); this.rings.forEach((r, i) => { r.visible = rg > .001; r.scale.setScalar(Math.max(hid, lerp(.5, 1, rg))); });
    for (let i = 0; i < 3; i++) { const a = time * (.11 + i * .03) + i * 2 + .4, r = 2.42 * lerp(.5, 1, rg); A.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(this.rings[i].quaternion); q.setFromAxisAngle(Y, time); put(this.rider, i, A, q, Math.max(hid, rg)); }
    for (const c of this.group.children) if (c.isInstancedMesh) { c.instanceMatrix.needsUpdate = true; c.glow.needsUpdate = true; }
  }
  // an iris: the petals let go one after another, and the whole flower turns by one petal while they do, so it starts and ends in register
  hingeMat(m, k, th, turn = 0) {
    const a = Artifact._a ||= [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]; const h = this.hinge;
    m.makeRotationZ((k + turn) * 1.2566371); a[0].makeTranslation(h.x, h.y, h.z); a[1].makeRotationAxis(this.axis, -th); a[2].makeTranslation(-h.x, -h.y, -h.z);
    return m.multiply(a[0]).multiply(a[1]).multiply(a[2]);
  }
  worldPos(i, out) { return out.copy(this.pos[i]).applyMatrix4(this.group.matrixWorld); }
  worldDir(i, out) { return out.copy(DIRS[i]).applyQuaternion(this.rot); }
}
function band(r, w, t) { // rectangular ring lying in the xz plane
  const g = lathe([[r - t / 2, -w], [r + t / 2, -w], [r + t / 2, w], [r - t / 2, w], [r - t / 2, -w]], 160).toNonIndexed(); g.computeVertexNormals();
  const P = g.attributes.position, u = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i += 3) { const a = [0, 1, 2].map(k => Math.atan2(P.getZ(i + k), P.getX(i + k)) / 6.283185 + .5); if (Math.max(...a) - Math.min(...a) > .5) a.forEach((x, k) => { if (x < .5) a[k] = x + 1; }); for (let k = 0; k < 3; k++) { u[(i + k) * 2] = a[k]; u[(i + k) * 2 + 1] = P.getY(i + k) / w * .5 + .5; } }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
