import * as THREE from 'three';
import { NOISE, AIR, LIT } from './glsl.js';
import { leafAtlas, cellUV } from './atlas.js';
import { rng, lerp, clamp, smooth } from './util.js';

export const FACE = -1.92; // the direction the visitor first looks
export const opening = (a) => smooth(.02, .72, Math.cos(3 * (a - FACE))); // 1 in a clearing, 0 in the forest
export const poolR = (a) => 24 * Math.pow(opening(a), 1.6) + 12.6 + 1.5 * Math.sin(a * 2 + .6) + .9 * Math.sin(a * 3 + 2.1) + .35 * Math.sin(a * 7) + .2 * Math.sin(a * 13 + 1);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g); };
const fbm = (x, y) => vn(x, y) * .5 + vn(x * 2.1 + 5, y * 2.1) * .25 + vn(x * 4.3, y * 4.3 + 9) * .125 + vn(x * 9, y * 9) * .06;
export function ground(x, z) {
  const r = Math.hypot(x, z), d = r - poolR(Math.atan2(z, x));
  if (d < 0) return Math.max(-2.6, d * .55) + (fbm(x * .5, z * .5) - .47) * .5 * clamp(-d);
  return smooth(0, 1.4, d) * .42 + Math.pow(d, .82) * .13 + (fbm(x * .35, z * .35) - .47) * 1.7 * smooth(0, 5, d) + (fbm(x * 1.6, z * 1.6) - .47) * .35 * smooth(0, .6, d);
}

class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.d = []; this.i = []; }
  // ribbon along a path: path(t) -> {p, side, nrm}
  strip(path, width, uv, segs, cross, o = {}) {
    const base = this.p.length / 3, fold = o.fold || 0;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, f = path(t), w = width(t);
      for (let j = 0; j <= cross; j++) {
        const u = j / cross * 2 - 1, q = f.p.clone().addScaledVector(f.side, u * w).addScaledVector(f.nrm, Math.abs(u) * fold * w + (o.ripple ? Math.sin(t * 40 + u * 3) * o.ripple * w * Math.abs(u) : 0));
        this.p.push(q.x, q.y, q.z);
        const n = f.nrm.clone().addScaledVector(f.side, -u * fold * .8).normalize();
        if (o.puff) n.lerp(q.clone().sub(o.puff).normalize(), .65).normalize();
        this.n.push(n.x, n.y, n.z); const c = uv(u * .5 + .5, t); this.u.push(c[0], c[1]);
        this.d.push((o.flex ? o.flex(t) : t), (o.ao ? o.ao(t, q) : 1), o.rnd || 0);
      }
    }
    const k = cross + 1;
    for (let i = 0; i < segs; i++) for (let j = 0; j < cross; j++) { const a = base + i * k + j; this.i.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aData', new THREE.Float32BufferAttribute(this.d, 3)); g.setIndex(this.i); return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
// an arching path that leaves at elevation e and droops under its own weight
function arch(o, az, e, len, droop, twist = 0) {
  const pts = [o.clone()], N = 24; let el = e; const h = V(Math.cos(az), 0, Math.sin(az)), tan = [];
  for (let i = 0; i < N; i++) { const t = h.clone().multiplyScalar(Math.cos(el)).addScaledVector(UP, Math.sin(el)); tan.push(t); pts.push(pts[i].clone().addScaledVector(t, len / N)); el -= droop / N * (.4 + 1.2 * i / N); }
  tan.push(tan[N - 1]);
  const side0 = V(-Math.sin(az), 0, Math.cos(az));
  return (t) => { const i = Math.min(N, t * N), a = Math.floor(i), b = Math.min(N, a + 1); const T = tan[a].clone().lerp(tan[b], i - a).normalize(); const side = side0.clone().applyAxisAngle(T, twist); return { p: pts[a].clone().lerp(pts[b], i - a), side, nrm: side.clone().cross(T).normalize() }; };
}

const FOL_VERT = /* glsl */`
attribute vec3 aData; attribute vec3 aInst;
varying vec3 vW,vN;varying vec2 vUv;varying vec3 vD;varying vec3 vI;
#ifdef DEPTH
uniform float uTime;
#else
varying vec4 vH;varying float vB;${NOISE}${AIR}
#endif
void main(){
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
  vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  #ifndef DEPTH
  float gust=.55+.45*sin(uTime*.23+o.x*.11+o.z*.07)+.3*sin(uTime*.61+o.x*.2);
  float f=aData.x*aData.x*FLEX;
  w.xyz+=f*gust*vec3(sin(uTime*1.1+o.x*1.7+w.y*.4),-.35*sin(uTime*1.4+o.z*2.+aData.z*6.),cos(uTime*.93+o.z*1.3))*.055;
  w.xyz+=f*vec3(sin(uTime*3.1+w.x*5.+aData.z*17.),sin(uTime*2.7+w.z*6.+aData.z*11.),0.)*.011;
  #endif
  vW=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vUv=uv;vD=aData;vI=aInst;
  #ifndef DEPTH
  // air and broad colour change slowly: worked out per corner, not per pixel
  {vec3 v=w.xyz-cameraPosition;float d=length(v);vH=vec4(hazeColor(v/d),1.-exp(-pow(max(d-10.,0.)*.033,1.9)*mix(1.2,.9,smoothstep(0.,14.,w.y))));}
  vB=fbm(w.xz*.22);
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FOL_FRAG = /* glsl */`
varying vec3 vW,vN;varying vec2 vUv;varying vec3 vD;varying vec3 vI;
uniform sampler2D uAtlas;uniform vec3 uTint;
#ifndef DEPTH
varying vec4 vH;varying float vB;
#endif
${NOISE}${AIR}${LIT}
void main(){
  vec3 N=normalize(vN);float lum,al=1.;vec3 V=normalize(cameraPosition-vW);
  #ifdef ATLAS
    vec4 t=texture2D(uAtlas,vUv);
    vec2 sz=vec2(4096.,2048.);vec2 dx=dFdx(vUv)*sz,dy=dFdy(vUv)*sz;
    float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
    float a=t.a*(1.+lod*.28);
    #ifdef DEPTH
      if(a<.5)discard;gl_FragColor=vec4(1.);return;
    #endif
    a=clamp((a-.42)/max(fwidth(a),.0001)+.5,0.,1.);if(a<.03)discard;al=a;
    lum=t.r*1.5+.22;
    vec3 px=dFdx(vW),py=dFdy(vW);vec2 ux=dFdx(vUv),uy=dFdy(vUv);
    vec3 r1=cross(py,N),r2=cross(N,px);vec3 T=r1*ux.x+r2*uy.x,B=r1*ux.y+r2*uy.y;
    float im=1./sqrt(max(max(dot(T,T),dot(B,B)),1e-12));
    if(!gl_FrontFacing)N=-N;
    N=normalize(N+(T*(t.g-.5)+B*(t.b-.5))*im*1.5);
  #else
    #ifdef DEPTH
      gl_FragColor=vec4(1.);return;
    #endif
    if(!gl_FrontFacing)N=-N;
    float u=vUv.x*2.-1.,v=vUv.y;
    float vein=abs(fract(v*13.-abs(u)*1.6)-.5)*2.;
    float fw=fwidth(v*13.-abs(u)*1.6)*2.;
    float vl=1.-smoothstep(0.,.10+fw,1.-vein);vl*=1.-smoothstep(.3,1.2,fw);
    float mid=1.-smoothstep(.02,.05+fwidth(u),abs(u));
    lum=.62+.35*vl+.8*mid+.25*(fbm(vUv*vec2(6.,14.)+vI.x*40.)-.5);
    float sp=smoothstep(.70,.78,fbm(vUv*vec2(9.,18.)+vI.x*90.+vD.z*31.));lum*=1.-.5*sp;
    N=normalize(N+normalize(cross(N,vec3(.2,1.,.1)))*(vein-.5)*.16*sign(u)*(1.-smoothstep(.2,1.,fw)));
  #endif
  #ifndef DEPTH
  float nd=length(vW-cameraPosition);if(nd<4.2&&smoothstep(1.6,4.2,nd)<h21(gl_FragCoord.xy)*.98+.01)discard;
  #endif
  #ifdef DEPTH
  float vB=0.;vec4 vH=vec4(0.);
  #endif
  if(vH.a>.985){gl_FragColor=vec4(vH.rgb,al);return;}
  float big=vB;
  vec3 dark=vec3(.013,.050,.034),warm=vec3(.036,.094,.040),blue=vec3(.010,.060,.062);
  vec3 alb=mix(dark,warm,clamp(vI.x*.75+vD.z*.25+(big-.45)*.8,0.,1.));
  alb=mix(alb,blue,clamp(vI.y*1.2-.35,0.,.8));
  alb*=lum*1.45*uTint;
  alb=mix(alb,vec3(.16,.105,.035)*lum,step(.955,fract(vI.x*7.3+vD.z*3.7))*.75);
  vec3 trans=alb*vec3(.95,1.75,1.15);
  float ao=vD.y*vI.z;
  vec3 c=lit(alb,trans,N,V,vW,.44,ao);
  gl_FragColor=vec4(mix(c,vH.rgb,vH.a),al);
}`;
const SOLID_VERT = /* glsl */`
varying vec3 vW,vN;varying vec2 vUv;varying vec3 vO;varying float vR;
#ifdef USE_INSTANCING
attribute vec3 aInst;
#endif
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vR=0.;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vR=aInst.x;
 #endif
 vec4 w=modelMatrix*p;vW=w.xyz;vO=position;vN=normalize(mat3(modelMatrix)*n);vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const SOLID_FRAG = /* glsl */`
varying vec3 vW,vN;varying vec2 vUv;varying vec3 vO;varying float vR;
${NOISE}${AIR}${LIT}
vec3 bump(vec3 N,float h,float k){vec3 px=dFdx(vW),py=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(py,N),r2=cross(N,px);float d=dot(px,r1);
  return normalize(abs(d)*N-k*sign(d)*(hx*r1+hy*r2));}
void main(){
 #ifdef DEPTH
  gl_FragColor=vec4(1.);return;
 #endif
 float nd=length(vW-cameraPosition);if(nd<4.2&&smoothstep(1.6,4.2,nd)<h21(gl_FragCoord.xy)*.98+.01)discard;
 vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);float lodk=1./(1.+dist*dist*.004);
 vec3 alb;float rough,h,ao=1.;
 #ifdef BARK
  float s=vn(vec2(vUv.x*34.+fbm(vO.xy*1.5)*5.,vO.y*1.3+vR*9.)),s2=vn3(vO*vec3(14.,3.,14.)+vR*20.),s3=fbm3(vO*7.+vR*9.);
  h=s*.5+s2*.35+s3*.5;
  alb=mix(vec3(.018,.015,.012),vec3(.095,.080,.060),h);
  float li=smoothstep(.56,.66,fbm3(vO*2.6+vR*31.));alb=mix(alb,vec3(.15,.175,.145)*(.6+s3*.8),li*.55);
  float ms=smoothstep(.44,.62,fbm3(vW*1.1)+.28*N.y+.20*(1.-smoothstep(.2,4.5,vW.y)));
  alb=mix(alb,mix(vec3(.018,.042,.010),vec3(.060,.095,.018),vn3(vW*26.)),ms*.92);h+=ms*(.25+.5*vn3(vW*30.));
  rough=mix(.62,.9,ms);ao=mix(.45,1.,smoothstep(0.,1.2,vW.y))*smoothstep(15.,5.,vW.y)*.8+.2;N=bump(N,h*lodk,.055);
 #else
  float n1=fbm3(vW*1.4),n2=vn3(vW*9.),n3=vn3(vW*31.);
  h=n1*.6+n2*.22+n3*.1;
  float up=N.y;
  vec3 stone=mix(vec3(.028,.031,.031),vec3(.105,.105,.095),n1*.8+n3*.25);
  vec3 moss=mix(vec3(.014,.036,.010),vec3(.070,.105,.020),n3*.7+n1*.4);
  vec3 mud=mix(vec3(.016,.013,.009),vec3(.060,.044,.026),n2*.5+n3*.5);
  float ms=smoothstep(.36,.60,n1*.75+up*.32+n2*.12-.12);
  #ifdef ROCK
   alb=mix(stone,moss,ms*smoothstep(.08,.45,vW.y));h+=ms*n3*.35;rough=mix(.5,.92,ms);
  #else
   float lf=smoothstep(.60,.64,vn(vW.xz*7.)*.7+n3*.45);
   alb=mix(mud,moss,ms);alb=mix(alb,vec3(.115,.065,.025)*(.4+n2),lf*.6*smoothstep(.1,.4,vW.y));rough=.8;ao=.62;
  #endif
  float wet=1.-smoothstep(.02,.30,vW.y+n2*.08);alb*=mix(1.,.38,wet);rough=mix(rough,.22,wet);
  if(vW.y<0.){alb*=.8;rough=.9;}
  N=bump(N,h*lodk,.09);
 #endif
 vec3 c=lit(alb,vec3(0.),N,V,vW,rough,ao);
 gl_FragColor=vec4(haze(c,vW,cameraPosition),1.);
}`;

export class Jungle {
  constructor(shared, quality, img) {
    this.img = img;
    this.shared = shared; this.group = new THREE.Group(); this.q = quality; this.casters = [];
    this.R = rng(2024); this.atlas = leafAtlas();
    this.terrain(); this.trees(); this.heroes(); this.plants(); this.canopy(); this.dome();
  }
  mat(kind, o = {}) {
    const mk = (depth) => new THREE.ShaderMaterial({
      vertexShader: kind === 'solid' ? SOLID_VERT : FOL_VERT, fragmentShader: kind === 'solid' ? SOLID_FRAG : FOL_FRAG,
      uniforms: { ...this.shared, uAtlas: { value: this.atlas }, uTint: { value: new THREE.Color(...(o.tint || [1, 1, 1])) } },
      defines: { ...(o.defines || {}), FLEX: (o.flex ?? 1).toFixed(2), ...(depth ? { DEPTH: 1 } : {}) },
      side: kind === 'solid' ? THREE.FrontSide : THREE.DoubleSide, alphaToCoverage: kind !== 'solid' && !!o.defines?.ATLAS && !depth });
    const m = mk(false); if (o.cast) m.userData.depth = mk(true); return m;
  }
  add(geo, mat, list, sectors = 6) {
    // split into angular sectors so the frustum can cull what is behind the visitor
    const buckets = Array.from({ length: sectors }, () => []);
    for (const it of list) buckets[Math.floor((Math.atan2(it.p.z, it.p.x) / 6.28319 + 1) * sectors) % sectors].push(it);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    for (const b of buckets) {
      if (!b.length) continue;
      const g = geo.clone(), mesh = new THREE.InstancedMesh(g, mat, b.length), a = new Float32Array(b.length * 3);
      b.forEach((it, i) => { e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ'); q.setFromEuler(e); typeof it.s === 'number' ? s.setScalar(it.s) : s.copy(it.s); mesh.setMatrixAt(i, m.compose(it.p, q, s)); a[i * 3] = it.c ?? this.R(); a[i * 3 + 1] = it.b ?? this.R(); a[i * 3 + 2] = it.ao ?? 1; });
      g.setAttribute('aInst', new THREE.InstancedBufferAttribute(a, 3));
      mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1; mesh.matrixAutoUpdate = false;
      mesh.userData.half = !!mat.defines.ATLAS; this.group.add(mesh); if (mat.userData.depth) this.casters.push(mesh);
    }
  }
  scatter(n, r0, r1, f, clump = 0) {
    const out = [], R = this.R; let guard = 0;
    while (out.length < n && guard++ < n * 30) {
      const a = R() * 6.28319, d = r0 + (r1 - r0) * Math.pow(R(), 1.35), r = poolR(a) + d, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (opening(a) * .93 > R()) continue;
      if (clump && vn(x * .28 + clump * 13, z * .28 + clump * 7) < .5) continue;
      out.push(f(V(x, ground(x, z), z), a, d));
    }
    return out;
  }
  terrain() {
    const A = 360, B = 110, p = [], ix = [];
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const a = i / A * 6.283185, t = j / B, pr = poolR(a), r = t < .25 ? pr * t / .25 * .92 : t < .7 ? pr * .92 + (t - .25) / .45 * 8 : pr * .92 + 8 + Math.pow((t - .7) / .3, 1.6) * 30;
      const x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, ground(x, z), z);
    }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; ix.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = this.mat('solid', { cast: true }); m.side = THREE.DoubleSide; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh);
    // boulders along the waterline
    const rock = (seed) => {
      const g = new THREE.IcosahedronGeometry(1, 9), P = g.attributes.position, v = V(0, 0, 0), R = rng(seed); const planes = Array.from({ length: 9 }, () => V(R() - .5, R() - .4, R() - .5).normalize());
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let r = 1; for (const q of planes) { const d = v.dot(q); if (d > .62) r = Math.min(r, .62 / d * 1.12); } r *= .92 + .22 * fbm(v.x * 2.2 + seed + v.z, v.y * 2.2 + v.z * 1.7) + .05 * vn(v.x * 9 + seed, v.y * 9 + v.z * 7); P.setXYZ(i, v.x * r, v.y * r * .72, v.z * r); }
      g.deleteAttribute('normal'); g.deleteAttribute('uv'); const mg = mergeVerts(g); mg.computeVertexNormals(); mg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(mg.attributes.position.count * 2), 2)); return mg;
    };
    const rm = this.mat('solid', { defines: { ROCK: 1 }, cast: true }), R = this.R;
    for (let k = 0; k < 4; k++) {
      const l = []; for (let i = 0; i < 46; i++) { const a = R() * 6.283, big = R() < .16, s = big ? .7 + R() * .9 : .12 + Math.pow(R(), 2) * .5, r = poolR(a) + (R() - .55) * 1.7, x = Math.cos(a) * r, z = Math.sin(a) * r; l.push({ p: V(x, ground(x, z) + s * .08, z), ry: R() * 6.28, rx: R() * .5, s }); }
      this.add(rock(k * 17 + 3), rm, l, 4);
    }
  }
  trunk(seed, H, r0, butt, lean) {
    const R = rng(seed), A = r0 > .4 ? 30 : r0 > .2 ? 16 : 10, B = r0 > .4 ? 30 : 18, p = [], u = [], ix = [], k = 5 + (R() * 3 | 0), ph = R() * 6, b1 = R() * 6, b2 = R() * 6;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const t = Math.pow(j / B, 1.5), y = t * H - .7, a = i / A * 6.283185, fin = Math.pow(Math.abs(Math.cos(a * k / 2 + ph + .4 * Math.sin(a * 2 + b1))), 7);
      let r = r0 * (1 - .45 * t) + r0 * butt * fin * Math.exp(-Math.max(y + .3, 0) * .95) + r0 * .25 * Math.exp(-Math.max(y, 0) * 1.6);
      const sy = Math.sin(a), cx = Math.cos(a); r *= 1 + .16 * (fbm(cx * 2 + y * .7 + seed, sy * 2 + seed) - .47) + .05 * Math.sin(a * 9 + y * .6);
      const ox = lean * Math.sin(t * 2.2 + b1) * H * .06, oz = lean * Math.sin(t * 2.9 + b2) * H * .05;
      p.push(cx * r + ox, y, sy * r + oz); u.push(i / A, t);
    }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; ix.push(a, a + A + 1, a + 1, a + 1, a + A + 1, a + A + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  trees() {
    const R = this.R, bark = this.mat('solid', { defines: { BARK: 1 }, cast: true }); this.trunks = [];
    const taken = []; const free = (p, d) => { for (const t of taken) if (t.distanceTo(p) < d) return false; taken.push(p); return true; };
    const kinds = [[5, 24, .62, 1.9, 1], [9, 22, .42, 1.2, 1.6], [13, 20, .26, .7, 2.4], [21, 18, .15, .4, 3], [33, 26, .95, 2.1, .7]], counts = [10, 17, 28, 34, 6];
    kinds.forEach((k, i) => {
      const l = this.scatter(counts[i] * 3, i === 4 ? 4.5 : 1.8, 19, (p) => ({ p, ry: R() * 6.28, s: .85 + R() * .4 })).filter(o => free(o.p, [2.6, 2, 1.3, .8, 5][i])).slice(0, counts[i]);
      this.trunks.push(...l.map(o => ({ ...o, r: k[2], H: k[1] }))); this.add(this.trunk(...k), bark, l, 6);
    });
    // lianas
    const tube = []; const curveGeo = (a, b, sag, rad, n = 26) => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return a.clone().lerp(b, t).add(V((R() - .5) * .22, -sag * 4 * t * (1 - t) + (R() - .5) * .12, (R() - .5) * .22)); })); return new THREE.TubeGeometry(c, n, rad, 5); };
    this.lianaPts = [];
    for (let i = 0; i < 70; i++) {
      const a = R() * 6.283; if (opening(a) > .3) continue; const r = poolR(a) + R() * 11 - 1.0, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (i % 3) { const y0 = 13, y1 = i % 2 ? 1.6 + R() * 5 : ground(x, z); tube.push(curveGeo(V(x, y0, z), V(x + (R() - .5) * 2, y1, z + (R() - .5) * 2), 0, .012 + R() * .022)); this.lianaPts.push(V(x, y1 + 1, z)); }
      else { const a2 = a + (R() - .5) * .5, r2 = poolR(a2) + R() * 8, A = V(x, 6 + R() * 6, z), B = V(Math.cos(a2) * r2, 6 + R() * 6, Math.sin(a2) * r2); tube.push(curveGeo(A, B, 1 + R() * 2.6, .018 + R() * .03, 40)); this.lianaPts.push(A.clone().lerp(B, .5).add(V(0, -1.5, 0))); }
    }
    const g = mergeAll(tube); const me = new THREE.Mesh(g, bark); this.group.add(me); this.casters.push(me);
  }
  // old trees at the mouths of the clearings: stilted roots in the water, a bough reaching over it
  heroes() {
    const bark = this.mat('solid', { defines: { BARK: 1 }, cast: true }), geos = [], sprays = [], vines = [], moss = [];
    const limb = (pts, r0, r1, seed, seg = 40, flare = 0) => {
      const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .5), A = 16, p = [], u = [], ix = [], T = V(0, 0, 0), N = V(0, 0, 1), B = V(0, 0, 0), o = V(0, 0, 0);
      for (let j = 0; j <= seg; j++) {
        const t = j / seg; c.getPointAt(t, o); c.getTangentAt(t, T); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
        const r = lerp(r0, r1, Math.pow(t, .8)) * (1 + flare * Math.exp(-t * 9)) * (1 + .22 * (vn(t * 17 + seed, seed * 3) - .5));
        for (let i = 0; i <= A; i++) { const a = i / A * 6.28319, k = r * (1 + .30 * (fbm(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6 + t * 9) - .47) + .10 * Math.sin(a * 5 + t * 12 + seed)); p.push(o.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * k, o.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * k, o.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * k); u.push(i / A, t); }
      }
      for (let j = 0; j < seg; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; ix.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return [g, c];
    };
    const tree = (a0, side, S, seed) => {
      const R = rng(seed), r = poolR(a0) + .5, at = V(Math.cos(a0) * r, 0, Math.sin(a0) * r), inw = V(-Math.cos(a0), 0, -Math.sin(a0)), al = V(-Math.sin(a0), 0, Math.cos(a0)).multiplyScalar(side);
      const P = (x, y, z) => at.clone().addScaledVector(al, x * S).addScaledVector(inw, z * S).add(V(0, y * S, 0)); // x: towards the clearing, z: over the pool
      const trunk = [P(-.5, .9, -.3), P(-.15, 2.2, -.05), P(.45, 3.6, .25), P(1.5, 4.7, .6), P(2.5, 5.0, .9), P(3.5, 5.7, .9), P(4.0, 7.3, .5), P(4.1, 9.6, .1), P(3.7, 12.5, -.4), P(3.9, 17, -.8)];
      geos.push(limb(trunk, .62 * S, .13 * S, seed, 90, .35)[0]);
      for (let i = 0; i < 11; i++) { const b = i / 11 * 6.283 + R() * .4, L = (1.5 + R() * 1.5), cx = Math.cos(b), cz = Math.sin(b); geos.push(limb([P(-.35 + cx * .12, 1.9 - R() * .5, -.2 + cz * .12), P(-.45 + cx * .55, 1.25, -.25 + cz * .55), P(-.45 + cx * L * .62 + R() * .2, .55 + R() * .2, -.25 + cz * L * .62), P(-.45 + cx * L, .02, -.25 + cz * L), P(-.45 + cx * L * 1.3, -.7, -.25 + cz * L * 1.3)], (.25 + R() * .12) * S, .07 * S, seed + i * 3, 26)[0]); }
      const boughs = [
        [[P(2.3, 4.95, .85), P(3.6, 4.6, 1.6), P(4.9, 4.2, 2.0), P(6.1, 4.35, 2.3), P(7.3, 4.0, 2.5)], .21],
        [[P(4.6, 4.25, 1.9), P(5.5, 5.1, 2.2), P(6.3, 6.1, 2.1), P(7.4, 6.6, 2.4)], .12],
        [[P(3.2, 5.35, .9), P(4.6, 6.0, 1.4), P(5.6, 7.2, 1.6), P(7.0, 7.8, 1.5)], .16],
        [[P(3.95, 6.9, .7), P(3.0, 8.0, 1.2), P(2.4, 9.4, 1.4)], .13],
        [[P(.3, 3.3, .2), P(-1.2, 4.6, .4), P(-2.2, 6.6, .0), P(-2.5, 9.2, -.5), P(-2.2, 12.5, -.9), P(-2.6, 17, -1.2)], .30],
        [[P(1.2, 4.5, .5), P(1.8, 5.3, 1.9), P(2.3, 5.5, 2.4), P(3.0, 5.2, 2.9)], .13]];
      boughs.forEach(([pts, w], bi) => {
        const [g, c] = limb(pts, w * S, w * S * .25, seed + 40 + bi, 34); geos.push(g);
        const n = 7; for (let i = 1; i <= n; i++) { const t = .35 + .65 * i / n, q = c.getPointAt(t), tg = c.getTangentAt(t);
          if (R() < .85) { const d = tg.clone().add(V((R() - .5) * 1.8, R() * .7 - .1, (R() - .5) * 1.8)).normalize(), L = (.5 + R() * .9) * S, e = q.clone().addScaledVector(d, L), m = q.clone().lerp(e, .5).add(V(0, .12 * S, 0)); geos.push(limb([q, m, e], w * S * .22, .014 * S, seed + i + bi * 9, 10)[0]); for (let k = 0; k < 3; k++) sprays.push({ p: q.clone().lerp(e, .55 + k * .22), ry: R() * 6.28, rx: (R() - .5) * .7, s: (.55 + R() * .35) * S * .72, ao: .95, c: .2 + R() * .5 }); }
          if (bi < 3 || R() < .5) { const y = q.y, len = Math.min(y - .25, (1.2 + R() * 3.4) * S); const b = q.clone().add(V((R() - .5) * .5, -len, (R() - .5) * .5)); const mid = q.clone().lerp(b, .5).add(V((R() - .5) * .25, 0, (R() - .5) * .25)); vines.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([q, mid, b]), 16, .011 + R() * .012, 5)); for (let k = 0, n = R() * 7 | 0; k < n; k++) moss.push({ p: q.clone().lerp(b, Math.pow(R(), 1.5) * .9), ry: R() * 6.28, rx: R() * 3.1, s: .07 + R() * R() * .2, ao: .9 }); }
        }
      });
      const lc = new THREE.CatmullRomCurve3(trunk); for (let i = 0; i < 46; i++) { const t = .08 + R() * .8, q = lc.getPointAt(t); moss.push({ p: q.add(V((R() - .5) * .3 * S, lerp(.5, .22, t) * S, (R() - .5) * .3 * S)), ry: R() * 6.28, rx: (R() - .5) * .8, s: .22 + R() * .4, ao: .9 }); }
    };
    for (let i = 0; i < 3; i++) { const f = FACE + i * 2.0944; tree(f - .62, 1, [1.12, .95, 1.05][i], 101 + i * 31); if (i !== 0) tree(f + .66, -1, .92, 207 + i * 17); }
    for (const l of [geos, vines]) { const me = new THREE.Mesh(mergeAll(l.map(g => { g.deleteAttribute('tangent'); return g; })), bark); this.group.add(me); this.casters.push(me); }
    // a whorl of long drooping leaves, as on the tips of the boughs; and small ferns rooted in the moss
    const r = rng(71), g = new Geo(); for (let i = 0; i < 13; i++) { const L = .62 + r() * .4, w = L * .135; g.strip(arch(V(0, 0, 0), i * 2.4 + r() * .4, .75 - i * .075, L, 1.6 + r() * .6, (r() - .5) * .8), t => w * Math.pow(Math.sin(Math.PI * Math.min(.999, .05 + t * .95)), .75) * (1.25 - .55 * t) + .001, (u, v) => [u, v], 10, 2, { fold: .28, rnd: r(), flex: t => .2 + t * .8, ao: t => .55 + .45 * t }); }
    this.add(g.build(), this.mat('leaf', { cast: true, flex: 1.5 }), sprays, 6);
    const q = new Geo(); for (let i = 0; i < 9; i++) { const L = .8 + r() * .4; q.strip(arch(V(0, 0, 0), i * 2.4, 1.0 - i * .08, L, 1.7), () => L * .18, cellUV(2), 6, 2, { fold: -.18, rnd: r(), ao: t => .4 + .6 * t }); }
    this.add(q.build(), this.mat('leaf', { cast: true, flex: .9, defines: { ATLAS: 1 } }), moss, 6);
  }
  plants() {
    const R = this.R, Q = this.q; const O = V(0, 0, 0);
    const atlas = (o = {}) => this.mat('leaf', { ...o, defines: { ATLAS: 1 } });
    // ferns, three sizes of droop
    for (const [seed, n] of [[1, 330], [2, 260]]) {
      const g = new Geo(), r = rng(seed); for (let i = 0; i < 15; i++) { const L = .75 + r() * .55, up = i < 5 ? 1.25 : .85; g.strip(arch(O, i * 2.4 + r() * .5, up - r() * .35, L, 1.5 + r() * .8, (r() - .5) * .4), () => L * .19, cellUV(2), 8, 2, { fold: -.18, rnd: r(), ao: t => .3 + .7 * Math.min(1, t * 1.8) }); }
      this.add(g.build(), atlas({ cast: true, flex: .8 }), this.scatter(n * Q | 0, .15, 9, (p) => ({ p: p.add(V(0, -.04, 0)), ry: R() * 6.28, rx: (R() - .5) * .3, s: .55 + R() * .9 }), seed));
    }
    { // tree ferns and palms
      const g = new Geo(), r = rng(8); for (let i = 0; i < 21; i++) { const L = 1.9 + r() * .5; g.strip(arch(O, i * 2.399, .95 - i * .045, L, 1.5 + r() * .4), () => L * .18, cellUV(2), 10, 2, { fold: -.15, rnd: r(), ao: t => .35 + .65 * Math.min(1, t * 2) }); }
      const l = this.scatter(26, 1.2, 14, (p) => { const h = 1.5 + R() * 2.6; return { p: p.add(V(0, h, 0)), h, ry: R() * 6.28, s: .85 + R() * .4 }; });
      this.add(g.build(), atlas({ cast: true, flex: 1.6 }), l);
      this.add(this.trunk(51, 4.2, .085, .7, .6), this.mat('solid', { defines: { BARK: 1 }, cast: true }), l.map(o => ({ p: o.p.clone().add(V(0, -o.h, 0)), ry: 0, s: V(1, (o.h + .02) / 3.5, 1) })), 4);
      const p = new Geo(); for (let i = 0; i < 19; i++) { const L = 2.5 + r() * .7; p.strip(arch(O, i * 2.399, 1.25 - i * .075, L, 1.5 + r() * .5, (r() - .5) * .5), () => L * .23, cellUV(3), 12, 2, { fold: -.45, rnd: r(), ao: t => .4 + .6 * Math.min(1, t * 2) }); }
      const pg = p.build(), pm = atlas({ cast: true, flex: 2.2 });
      const pl = this.scatter(26, 1.0, 14, (q) => { const h = 2.4 + R() * 5.5; return { p: q.add(V(0, h, 0)), h, ry: R() * 6.28, rx: (R() - .5) * .25, s: .8 + R() * .5 }; });
      this.add(pg, pm, pl); this.add(this.trunk(61, 8, .11, .5, .25), this.mat('solid', { defines: { BARK: 1 }, cast: true }), pl.map(o => ({ p: o.p.clone().add(V(0, -o.h, 0)), ry: 0, s: V(1, (o.h + .05) / 7.3, 1) })), 4);
      this.add(pg, pm, this.scatter(60, .6, 14, (q) => ({ p: q, ry: R() * 6.28, s: .4 + R() * .35 })));
    }
    { // elephant ears
      const r = rng(5), g = new Geo(); for (let i = 0; i < 8; i++) {
        const az = i * 2.4 + r() * .6, h = .5 + r() * .75, st = arch(O, az, 1.35 - r() * .2, h, .7); g.strip(st, () => .012, () => [.5, .2], 6, 1, { flex: t => t * .5, ao: t => .4 + t * .4 });
        const tip = st(1).p, L = .55 + r() * .3; const back = V(Math.cos(az), 0, Math.sin(az)).multiplyScalar(-L * .28).add(tip);
        g.strip(arch(back, az, -.15 - r() * .45, L * 1.25, .7, (r() - .5) * .5), t => L * .46 * (t < .22 ? .72 + .28 * Math.sin(t / .22 * 1.57) : Math.pow(Math.max(0, Math.cos((t - .22) / .78 * 1.5708)), .62)) + .001, (u, v) => [u, v], 12, 4, { fold: .2, ripple: .03, rnd: r(), flex: t => .5 + t * .5, ao: () => .95 });
      }
      this.add(g.build(), this.mat('leaf', { cast: true, flex: 1.1 }), this.scatter(210 * Q | 0, .1, 9, (p) => ({ p, ry: R() * 6.28, s: .6 + R() * .95 }), 3));
    }
    { // banana / heliconia paddles
      const r = rng(6), g = new Geo(); for (let i = 0; i < 9; i++) { const az = i * 2.4 + r() * .5, L = 1.5 + r() * .9, w = .19 + r() * .07, st = arch(O, az, 1.38 - r() * .22, .7 + r() * .5, .12); g.strip(st, () => .022, () => [.5, .2], 4, 1, { flex: t => t * .25, ao: () => .55 }); g.strip(arch(st(1).p, az, 1.2 - r() * .3, L, 1.5 + r() * .7, (r() - .5) * .7), t => w * Math.pow(Math.sin(Math.PI * Math.min(.999, .04 + t * .95)), .42) * (Math.sin(t * 61 + i) > .9 ? .5 : 1) + .002, (u, v) => [u, v], 24, 2, { fold: .3, ripple: .05, rnd: r(), flex: t => .25 + t * .75, ao: t => .6 + .4 * t }); }
      this.add(g.build(), this.mat('leaf', { cast: true, flex: 1.6, tint: [1.1, 1.1, .9] }), this.scatter(74, .5, 13, (p) => ({ p, ry: R() * 6.28, s: .75 + R() * .8 }), 5));
    }
    { // split-leaf climbers on trunks and bank
      const r = rng(7), g = new Geo(); for (let i = 0; i < 9; i++) { const az = i * 2.4 + r(), st = arch(O, az, 1.1 - r() * .5, .6 + r() * .5, .6); g.strip(st, () => .01, () => cellUV(7)(.5, .4), 5, 1, { flex: t => t * .4, ao: () => .6 }); g.strip(arch(st(1).p, az, .1 - r() * .6, .62 + r() * .2, .8, (r() - .5) * .5), () => .33, cellUV(7), 6, 2, { fold: .16, rnd: r(), flex: t => .4 + t * .6 }); }
      const geo = g.build(), m = atlas({ cast: true });
      this.add(geo, m, this.scatter(130 * Q | 0, .3, 10, (p) => ({ p, ry: R() * 6.28, s: .6 + R() * .7 }), 8));
      const cl = []; for (const t of this.trunks) if (t.r > .2 && t.p.length() < 34) for (let i = 0; i < 7; i++) { const a = R() * 6.28, rr = t.r * t.s * .85; cl.push({ p: t.p.clone().add(V(Math.cos(a) * rr, .8 + Math.pow(R(), .8) * 8, Math.sin(a) * rr)), ry: R() * 6.28, rx: (R() - .5), s: .35 + R() * .45 }); }
      this.add(geo, m, cl);
    }
    { // reeds and grass at the waterline
      const r = rng(9), g = new Geo(); for (let i = 0; i < 6; i++) { const L = .85 + r() * .3; g.strip(arch(V((r() - .5) * .1, 0, (r() - .5) * .1), i * 1.05, 1.35, L, .6), () => .3, cellUV(6), 5, 1, { rnd: r(), ao: t => .35 + .65 * t }); }
      const l = []; for (let i = 0; i < 620 * Q; i++) { const a = R() * 6.283, d = -.55 + R() * R() * 5, r0 = poolR(a) + d, x = Math.cos(a) * r0, z = Math.sin(a) * r0; if (vn(x * .6, z * .6) < .42) continue; l.push({ p: V(x, ground(x, z) - .03, z), ry: R() * 6.28, s: .35 + R() * .75, c: .4 + R() * .5 }); }
      this.add(g.build(), atlas({ cast: true, flex: 1.2 }), l);
    }
    // shrubs: rounded masses of leaf cards that close the wall of green
    const puff = (seed, cells, n, rad) => { const r = rng(seed), g = new Geo(), c0 = V(0, -.1 * rad, 0); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.399, d = V(Math.cos(a) * Math.sqrt(1 - y * y), y * .8, Math.sin(a) * Math.sqrt(1 - y * y)), c = d.clone().multiplyScalar(rad * (.35 + r() * .4)), L = rad * (1 + r() * .4); const az = Math.atan2(d.z, d.x) + (r() - .5); g.strip(arch(c.addScaledVector(d, -L * .4), az, Math.asin(clamp(d.y, -1, 1)) + (r() - .2) * .8, L, .9, (r() - .5) * 2.2), () => L * .5, cellUV(cells[i % cells.length]), 2, 2, { fold: -.15, rnd: r(), puff: c0, flex: t => .4 + t * .6, ao: (t, q) => clamp(.18 + .82 * (q.length() / rad - .25) * (.75 + .35 * q.y / rad)) }); } return g.build(); };
    this.puffs = [puff(31, [0, 1], 26, .85), puff(32, [1, 5], 26, .9), puff(33, [0], 22, 1)];
    this.puffs.forEach((g, i) => this.add(g, atlas({ cast: true, flex: .8 }), this.scatter(190 * Q | 0, .7, 15, (p, a, d) => ({ p: p.add(V(0, .3 + R() * (.5 + d * .1), 0)), ry: R() * 6.28, s: .6 + R() * .8 + d * .035, ao: .85 }))));
    { const g = new Geo(); for (let i = 0; i < 2; i++) { const a = i * 1.57; g.strip((t) => ({ p: V(Math.sin(t * 5 + i) * .06, -t * 3.4, Math.cos(t * 4) * .06), side: V(Math.cos(a), 0, Math.sin(a)), nrm: V(Math.sin(a), 0, -Math.cos(a)) }), () => .42, (u, v) => cellUV(4)(u, 1 - (v * 2.0) % 1.0001), 10, 1, { rnd: i * .4, ao: () => .8 }); }
      const l = []; for (let i = 0; i < 150; i++) { const a = R() * 6.283, r = poolR(a) - 1.2 + R() * 12; if (opening(a) > .25) continue; l.push({ p: V(Math.cos(a) * r, 5.5 + R() * 7, Math.sin(a) * r), ry: R() * 6.28, s: V(.6 + R() * .5, .7 + R() * .9, .6 + R() * .5), ao: .8 }); }
      this.add(g.build(), atlas({ flex: 3 }), l); }
  }
  canopy() {
    const R = this.R, Q = this.q, l = [[], [], []];
    const big = (x, y, z, s, i) => l[i % 3].push({ p: V(x, y, z), ry: R() * 6.28, rx: (R() - .5) * .6, s, ao: .75 });
    // crowns gathered around the trunks, plus a ragged rim leaning out over the pool
    for (const t of this.trunks) { const n = t.r > .5 ? 13 : t.r > .3 ? 8 : 4; for (let i = 0; i < n * Q; i++) { const a = R() * 6.28, rr = Math.sqrt(R()) * (1.4 + t.r * 5), x = t.p.x + Math.cos(a) * rr, z = t.p.z + Math.sin(a) * rr; if (Math.hypot(x, z) < poolR(Math.atan2(z, x)) - 2.6) continue; big(x, t.p.y + 6.8 + R() * 9, z, 1 + R() * 1.1, i); } }
    for (let i = 0; i < 250 * Q; i++) { const a = R() * 6.283, d = -2.2 + R() * 8, r = poolR(a) + d; if (opening(a) > R() * .5) continue; big(Math.cos(a) * r, 8.4 - d * .16 + R() * 5 + (vn(a * 5, 1) - .5) * 4, Math.sin(a) * r, .9 + R() * 1.1, i); }
    for (let i = 0; i < 170 * Q; i++) { const a = R() * 6.283, d = 6 + R() * 11, r = poolR(a) + d; if (opening(a) > R() * .5) continue; big(Math.cos(a) * r, 1.5 + R() * R() * 9 + d * .12, Math.sin(a) * r, 1.4 + R() * 1.6, i); }
    this.puffs.forEach((g, i) => this.add(g, this.mat('leaf', { defines: { ATLAS: 1 }, flex: 1.8, tint: [.9, .95, .95] }), l[i], 8));
  }
  // the distance: one unbroken mist, darkened by photographed silhouettes standing in it
  dome() {
    const u = { ...this.shared, uFar: { value: this.img.far } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vP;uniform sampler2D uFar;${NOISE}${AIR}
      float ring(float a,float y,float s,float o){vec2 q=vec2(a/6.28319*s+o,y);q.x+=.0011*s*smoothstep(.15,.7,y)*(sin(uTime*.5+a*9.)+.5*sin(uTime*.9+a*31.));return textureLod(uFar,q,.6).r*1.05;}
      void main(){vec3 d=normalize(vP-cameraPosition);vec3 c=hazeColor(d);float a=atan(vP.z,vP.x);float y=vP.y/29.;
        if(y>0.&&y<1.)c*=mix(1.,pow(min(ring(a,y,1.,0.),1.),5.),1.);
        c*=1.+.16*(fbm(vec2(a*3.+uTime*.012,vP.y*.11))-.5);
        c=mix(c,hazeColor(vec3(d.x,.10,d.z))*1.04,exp(-max(vP.y,0.)*.75)*.55);
        gl_FragColor=vec4(c,1.);}` });
    const g = new THREE.CylinderGeometry(38, 38, 90, 96, 1, true).translate(0, 40, 0), me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 10; this.group.add(me);
    const lid = this.lid = new THREE.Mesh(new THREE.CircleGeometry(39, 48).rotateX(-Math.PI / 2).translate(0, 84, 0), m); lid.renderOrder = 10; lid.visible = false; this.group.add(lid); // the sky straight above, only ever seen mirrored when the eye looks down into the pool
    // photographed thickets stand behind the modelled ones, each at its own depth
    const card = (tex, w, h, a, r, s, flip, dark) => {
      const W = w * s, g = new THREE.PlaneGeometry(W, h * s, 24, 1).translate(0, h * s / 2 - .12, 0), P = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < P.count; i++) { const b = a - P.getX(i) / r; P.setXYZ(i, Math.cos(b) * r, P.getY(i), Math.sin(b) * r); if (flip) uv.setX(i, 1 - uv.getX(i)); }
      const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { ...this.shared, t: { value: tex }, k: { value: dark } },
        vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 vUv;varying vec3 vW;uniform sampler2D t;uniform float k;${NOISE}${AIR}
        void main(){vec2 q=vUv;float s=smoothstep(.05,.9,q.y);q+=s*vec2(.0035,.0012)*(sin(uTime*.6+vW.x*.35)+.5*sin(uTime*1.3+vW.z*.8))+s*.0009*vec2(sin(uTime*2.9+q.y*60.+q.x*35.),cos(uTime*2.3+q.x*70.));
          vec4 c=texture2D(t,q);if(c.a<.04)discard;vec3 l=pow(c.rgb,vec3(2.2));l*=k*(.75+2.6*cookie(vW));
          gl_FragColor=vec4(haze(l,vW,cameraPosition),c.a);if(c.a<.4&&vW.y<3.){if(c.a<.2)discard;}}` });
      const me = new THREE.Mesh(g, m); me.renderOrder = 11 + (40 - r) * .1; this.group.add(me);
    };
    const L = this.img.left, Rr = this.img.right;
    for (let i = 0; i < 3; i++) { const c = FACE + i * 2.0944 + 1.0472, k = 1 + i * .06; // centre of each wall; the ragged side of every cut-out faces a clearing
      if (i === 1) { card(Rr, 13.2, 12.5, c + .27, 24, 1.25, false, 1.15); card(L, 18.6, 12.5, c - .33, 25.5, 1.2, false, 1.15); }
      else { card(L, 18.6, 12.5, c + .33, 25.5, 1.2 * k, true, 1.15); card(Rr, 13.2, 12.5, c - .27, 24, 1.2 * k, true, 1.15); }
      card(i === 1 ? L : Rr, i === 1 ? 18.6 : 13.2, 12.5, c + (i === 1 ? .28 : .24), 30, 1.5, i === 1, 1.); card(i === 1 ? Rr : L, i === 1 ? 13.2 : 18.6, 12.5, c - (i === 1 ? .24 : .28), 30.5, 1.5, i === 1, 1.); }
  }
  // the undergrowth's sun shadow never changes enough to notice: render it once
  bakeShadow(renderer, shared) {
    const size = 4096, t = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
    const c = new THREE.OrthographicCamera(-26, 26, 26, -26, 1, 110); c.position.copy(shared.uSunDir.value).multiplyScalar(55); c.lookAt(0, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const s = new THREE.Scene(), parent = this.casters.map(m => m.parent), mats = this.casters.map(m => m.material);
    this.casters.forEach(m => { m.material = m.material.userData.depth; s.add(m); });
    const b = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.clear(); renderer.render(s, c); renderer.setRenderTarget(b);
    this.casters.forEach((m, i) => { m.material = mats[i]; parent[i].add(m); });
    shared.uShadow.value = t.depthTexture; shared.uShadowM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
}
function mergeVerts(g) {
  const P = g.attributes.position, map = new Map(), p = [], ix = [];
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; let j = map.get(k); if (j === undefined) { j = p.length / 3; map.set(k, j); p.push(P.getX(i), P.getY(i), P.getZ(i)); } ix.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setIndex(ix); return o;
}
export function mergeAll(list) {
  // every attribute any part has; a part without one gets zeros (so thin-wire radii can sit on some parts only)
  const o = new THREE.BufferGeometry(), names = [...new Set(list.flatMap(g => Object.keys(g.attributes)))], size = {}, ix = []; let off = 0; const acc = Object.fromEntries(names.map(n => [n, []]));
  for (const g of list) for (const n of names) if (g.attributes[n]) size[n] = g.attributes[n].itemSize;
  for (const g of list) { for (const n of names) { const at = g.attributes[n]; if (!at) { for (let i = 0, k = g.attributes.position.count * size[n]; i < k; i++) acc[n].push(0); continue; } const a = at.array; for (let i = 0; i < a.length; i++) acc[n].push(a[i]); } const c = g.attributes.position.count; if (g.index) for (const i of g.index.array) ix.push(i + off); else for (let i = 0; i < c; i++) ix.push(i + off); off += c; }
  for (const n of names) o.setAttribute(n, new THREE.Float32BufferAttribute(acc[n], size[n])); o.setIndex(ix); return o;
}
// light falling through gaps in the canopy, shared by every surface and by the air itself
export function cookieTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), R = rng(77), k = S / 64;
  x.fillStyle = '#070707'; x.fillRect(0, 0, S, S);
  const hole = (px, pz, r, a) => { x.save(); x.translate((px + 32) * k, (pz + 32) * k); x.rotate(R() * 3); x.scale(1, .55 + R() * .5); const g = x.createRadialGradient(0, 0, r * k * .25, 0, 0, r * k); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.6, `rgba(255,255,255,${a * .55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-r * k, -r * k, 2 * r * k, 2 * r * k); x.restore(); };
  for (let i = 0; i < 190; i++) hole((R() - .5) * 64, (R() - .5) * 64, .5 + R() * 1.8, .4 + R() * .6);
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + R() * .1, r = 14.5 + R() * 5; hole(Math.cos(a) * r - 1.3, Math.sin(a) * r + 2.3, .5 + R() * 1.1, .6 + R() * .4); }
  hole(-1.6, 2.9, 3.2, .95); hole(-4.8, 5.2, 2, .9); hole(2.2, .7, 1.8, .9); hole(.2, 7.7, 1.6, .9); hole(5, -5, 1.8, .9); hole(-5, -3, 1.7, .9);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(6,6,6,${.25 + R() * .5})`; x.save(); x.translate(R() * S, R() * S); x.rotate(R() * 3.1); x.beginPath(); x.ellipse(0, 0, 1 + R() * 5, 1 + R() * 2, 0, 0, 7); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.flipY = false; return t;
}
