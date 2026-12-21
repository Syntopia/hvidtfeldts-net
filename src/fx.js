import * as THREE from 'three';
import { NOISE, AIR, LIT } from './glsl.js';
import { mergeAll, poolR, ground } from './jungle.js';
import { rng, clamp, lerp, smooth } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SOFT = `uniform sampler2D tDepth;uniform vec2 uRes;uniform vec2 uNF;float ld(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
float vis(float z){return clamp((ld(texture2D(tDepth,gl_FragCoord.xy/uRes).r)-z)*6.,0.,1.);}`;

export class Life {
  constructor(shared, pipe, scene, small) {
    this.pipe = pipe; this.shared = shared; this.R = rng(99); this.time = 0;
    const soft = { tDepth: pipe.depthU, uRes: pipe.resU, uNF: pipe.final.u.uNF };
    { // motes: lit only where a shaft of light finds them
      const n = small ? 900 : 2200, p = new Float32Array(n * 3), s = new Float32Array(n * 2), R = this.R; for (let i = 0; i < n; i++) { p.set([R() * 24, R() * 11, R() * 24], i * 3); s.set([R(), R()], i * 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2));
      const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, ...soft },
        vertexShader: `attribute vec2 s;varying float vB,vZ,vG;uniform vec2 uRes;${NOISE}${AIR}void main(){vec3 p=position;p+=vec3(sin(uTime*.11+s.x*40.)*.8+uTime*.05,sin(uTime*.17+s.y*30.)*.5-uTime*.02*(s.x-.3),cos(uTime*.13+s.x*20.)*.8);
          p=mod(p,vec3(24.,11.,24.))-vec3(12.,-.05,12.);vec4 m=viewMatrix*vec4(p,1.);vZ=-m.z;float c=cookie(p);vB=(c*c*1.5+.010)*(.4+.6*sin(uTime*(.5+s.y)+s.x*50.))*smoothstep(.6,2.5,vZ);vG=s.y;gl_Position=projectionMatrix*m;gl_PointSize=uRes.y*(.0042+.006*s.x*s.x*s.x)*3.2/max(vZ,.5)+1.;}`,
        fragmentShader: `varying float vB,vZ,vG;${SOFT}void main(){vec2 q=gl_PointCoord*2.-1.;float a=exp(-dot(q,q)*4.);gl_FragColor=vec4(mix(vec3(1.,.86,.58),vec3(.55,.95,.9),step(.8,vG))*a*max(vB,0.)*1.5*vis(vZ),1.);}` });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pipe.overlay.add(pts);
    }
    { // falling water
      this.N = 420; this.d = Array.from({ length: this.N }, () => ({ on: false, p: V(0, 0, 0), v: V(0, 0, 0), r: 1 })); this.next = 0;
      const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
      this.dp = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); g.setAttribute('d', this.dp); g.instanceCount = this.N;
      const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, ...soft },
        vertexShader: `attribute vec4 d;varying vec2 vUv;varying float vZ,vC;${NOISE}${AIR}void main(){vUv=uv;vec4 m=viewMatrix*vec4(d.xyz,1.);vZ=-m.z;vC=cookie(d.xyz);float r=abs(d.w)>0.?.011:0.;m.x+=position.x*r*1.5;m.y+=position.y*(r*2.+abs(d.w)*.022);gl_Position=d.w==0.?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
        fragmentShader: `varying vec2 vUv;varying float vZ,vC;${SOFT}void main(){vec2 q=vUv*2.-1.;float a=exp(-q.x*q.x*5.)*smoothstep(1.,.2,abs(q.y));float e=pow(abs(q.x),2.)*a;gl_FragColor=vec4((vec3(.30,.48,.50)*(a*.35+e)+vec3(1.,.85,.6)*vC*a*.9)*vis(vZ),1.);}` });
      this.drops = new THREE.Mesh(g, m); this.drops.frustumCulled = false; pipe.overlay.add(this.drops);
    }
    this.birds(scene); this.herons(scene); this.butterflies(scene); this.frame();
  }
  drip(p, v) { const d = this.d[this.next = (this.next + 1) % this.N]; d.on = true; d.p.copy(p); v ? d.v.copy(v) : d.v.set(0, 0, 0); d.r = .6 + this.R() * .8; }
  birds(scene) {
    const n = 9, g = new THREE.InstancedBufferGeometry(), P = [], W = []; // body + two jointed wings
    const t = (a, w) => { P.push(...a); W.push(...w); };
    t([.0, .02, .5, .07, 0, -.1, -.07, 0, -.1], [0, 0, 0]); t([.07, 0, -.1, 0, 0, -.5, -.07, 0, -.1], [0, 0, 0]); t([0, -.07, .05, .07, 0, -.1, 0, .02, .5], [0, 0, 0]); t([0, -.07, .05, -.07, 0, -.1, 0, .02, .5], [0, 0, 0]);
    for (const s of [-1, 1]) { t([0, 0, .2, s * .5, 0, .22, 0, 0, -.12], [0, .5, 0]); t([s * .5, 0, .22, s * .5, 0, -.06, 0, 0, -.12], [.5, .5, 0]); t([s * .5, 0, .22, s * 1.15, 0, -.08, s * .5, 0, -.06], [.5, 1.15, .5]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(W, 1)); const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o.set([(this.R() - .5) * 4 - Math.abs(i - 4) * .7, (this.R() - .5) * 1.6, (this.R() - .5) * 3, this.R()], i * 4); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    this.birdU = { ...this.shared, uT: { value: -9 }, uA: { value: V(0, 0, 0) }, uB: { value: V(0, 0, 0) } };
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.birdU, vertexShader: `attribute float w;attribute vec4 o;uniform float uT;uniform vec3 uA,uB;varying vec3 vW;varying float vS;${NOISE}${AIR}
      void main(){float ph=uTime*(9.+o.w*3.)+o.w*20.;float gl=smoothstep(-.2,.5,sin(uTime*.7+o.w*9.));float fl=sin(ph-w*.9)*gl+.25;vec3 p=position;p.y+=w*fl*.62+(w>0.?0.:-.05*sin(ph)*gl);p.x*=1.-.18*abs(fl)*step(.01,w);
      vec3 f=normalize(uB-uA);vec3 r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);vec3 c=mix(uA,uB,uT)+r*o.z+f*o.x+u*(o.y+sin(uTime*.8+o.w*6.)*.3+3.*pow(uT-.5,2.));vec3 q=c+(r*p.x+u*p.y+f*p.z)*.27;vW=q;vS=.55+.45*sign(position.y+.01)+.3*fl;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
      fragmentShader: `varying vec3 vW;varying float vS;${NOISE}${AIR}void main(){vec3 c=vec3(.52,.60,.58)*(.12+.12*vS+cookie(vW)*2.2);gl_FragColor=vec4(haze(c,vW,cameraPosition),1.);}` });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); this.bird = { t: -1, wait: 7 };
  }
  herons(scene) {
    const tube = (pts, r, n = 20) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); const g = new THREE.TubeGeometry(c, n, 1, 8); const P = g.attributes.position, pt = V(0, 0, 0); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, pt); const rr = r(i / n); for (let j = 0; j <= 8; j++) { const k = i * 9 + j; P.setXYZ(k, pt.x + (P.getX(k) - pt.x) * rr, pt.y + (P.getY(k) - pt.y) * rr, pt.z + (P.getZ(k) - pt.z) * rr); } } g.computeVertexNormals(); return g; };
    const col = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set(c, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const white = [.62, .66, .62], grey = [.30, .27, .17], beak = [.62, .36, .06];
    const body = mergeAll([col(tube([[-.34, .50, 0], [-.2, .60, 0], [.02, .68, 0], [.2, .74, 0], [.28, .82, 0]], t => .015 + .115 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .93 + .05)), .8)), white), col(tube([[-.42, .46, .0], [-.28, .55, 0], [-.1, .64, 0]], t => .01 + .05 * t), white), ...[-.045, .045].map((z, i) => col(tube([[0, .62, z], [.02 - i * .05, .34, z], [-.02 + i * .05, .31, z], [.0, -.1, z]], t => .015 - .003 * t), grey))]);
    const neck = mergeAll([col(tube([[0, 0, 0], [.09, .10, 0], [.04, .24, 0], [-.03, .36, 0], [.02, .47, 0], [.09, .50, 0]], t => .046 - .028 * t), white), col(tube([[.05, .49, 0], [.11, .505, 0], [.17, .49, 0]], t => .03 - .012 * t), white), col(tube([[.16, .492, 0], [.25, .478, 0], [.36, .46, 0]], t => .0125 * (1 - t) + .001), beak), col(tube([[.05, .51, 0], [-.04, .5, 0], [-.12, .45, 0]], t => .008 * (1 - t) + .001), white)]);
    const m = new THREE.ShaderMaterial({ uniforms: this.shared, vertexColors: true, vertexShader: 'varying vec3 vW,vN,vC;void main(){vC=color;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vW,vN,vC;${NOISE}${AIR}${LIT}void main(){vec3 N=normalize(vN);float f=vn3(vW*vec3(40.,90.,40.));vec3 c=lit(vC*(.85+.25*f),vC*.12,N,normalize(cameraPosition-vW),vW,.8,1.);c+=vC*.05;gl_FragColor=vec4(haze(c,vW,cameraPosition),1.);}` });
    this.herons_ = [[-1.22, .9, 2.7], [-1.36, .72, .4], [1.9, .85, 4.]].map(([a, s, yaw], i) => { const r = poolR(a) - .55, g = new THREE.Group(), x = Math.cos(a) * r, z = Math.sin(a) * r; g.add(new THREE.Mesh(body, m)); const n = new THREE.Mesh(neck, m); n.position.set(.26, .80, 0); g.add(n); g.position.set(x, Math.max(ground(x, z), -.2) + .12, z); g.rotation.y = yaw; g.scale.setScalar(s * 1.25); scene.add(g); return { g, n, yaw: 0, ty: 0, dip: 0, td: 0, next: 2 + i * 3, x, z }; });
  }
  butterflies(scene) {
    const n = 9, P = [], W = []; for (const s of [-1, 1]) { const sh = [[0, .0, .35], [s * .55, 0, .62], [s * .8, 0, .45], [s * .62, 0, .0], [s * .5, 0, -.45], [s * .12, 0, -.4], [0, 0, -.1]]; for (let i = 1; i < sh.length - 1; i++) { P.push(...sh[0], ...sh[i], ...sh[i + 1]); W.push(0, Math.abs(sh[i][0]), Math.abs(sh[i + 1][0])); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(W, 1)); const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + this.R(), r = 6.5 + this.R() * 5; o.set([Math.cos(a) * r, .7 + this.R() * 2.2, Math.sin(a) * r, this.R()], i * 4); } g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const me = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.shared, vertexShader: `attribute float w;attribute vec4 o;uniform float uTime;varying vec3 vW;varying vec2 vP;void main(){float t=uTime*.35+o.w*50.;vec3 c=o.xyz+vec3(sin(t)+.5*sin(t*2.3),.35*sin(t*1.9)+.12*sin(t*7.),cos(t*.8)+.5*sin(t*1.7))*1.1;float h=t*1.3+sin(t*2.);float f=.35+.95*sin(uTime*(13.+o.w*5.)+sin(t*3.)*3.);vec3 p=position;float l=abs(p.x);p.x=sign(p.x)*l*cos(f);p.y=l*sin(f);vP=position.xz;p=vec3(p.x*cos(h)-p.z*sin(h),p.y,p.x*sin(h)+p.z*cos(h))*.085;vW=c+p;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fragmentShader: `varying vec3 vW;varying vec2 vP;${NOISE}${AIR}void main(){float e=smoothstep(.50,.74,length(vP*vec2(1.,.95)));float s=gl_FrontFacing?1.:.5;vec3 c=mix(vec3(.02,.22,.62)*(.7+.6*vn(vP*14.)),vec3(.008,.010,.014),e)*(.5+cookie(vW)*3.)*s;gl_FragColor=vec4(haze(c,vW,cameraPosition),1.);}` })); me.frustumCulled = false; scene.add(me);
  }
  frame() { // out-of-focus leaves close to the lens
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), R = rng(5); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 1; const leaf = (px, py, a, L, w) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -L * .45, 0, -L); x.quadraticCurveTo(-w, -L * .45, 0, 0); x.fill(); x.restore(); };
    for (let i = 0; i < 9; i++) { const t = i / 9, px = 8 + t * 34, py = 8 + t * 30; x.beginPath(); x.moveTo(8, 8); x.lineTo(px, py); x.stroke(); leaf(px, py, 2.36 + (i % 2 ? 1 : -1) * (1 - t * .5), 19 - t * 5, 7); } void R;
    const t = new THREE.CanvasTexture(c); this.leaves = [];
    for (const [px, py, s, rot, o] of [[-1.06, 1.1, .8, 0, .8], [1.1, 1.06, .7, -1.45, .8]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.36, -.36, 0), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: t }, o: { value: o }, uA: { value: new THREE.Vector4() }, uS: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv;uniform vec4 uA;uniform vec2 uS;void main(){vUv=uv;float c=cos(uA.w),s=sin(uA.w);vec2 p=mat2(c,s,-s,c)*position.xy*uA.z;gl_Position=vec4(uA.xy+p*uS,0.,1.);}', fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform float o;void main(){float a=0.;for(int i=0;i<12;i++){float f=float(i)*2.4;a+=texture2D(t,vUv+vec2(cos(f),sin(f))*.075*sqrt((float(i)+.5)/12.)).a;}a=smoothstep(.0,1.,a/12.);gl_FragColor=vec4(vec3(.0035,.0125,.013)*(1.+vUv.y),a*o);}' }));
      m.frustumCulled = false; m.renderOrder = 20; this.pipe.overlay.add(m); this.leaves.push({ m, px, py, s, rot, o });
    }
  }
  update(dt, t, cam, view) {
    const rp = this.pipe.ripples, R = this.R;
    for (let i = 0; i < this.N; i++) { const d = this.d[i]; if (d.on) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0) { d.on = false; rp.drop(d.p.x, d.p.z, .10 + d.r * .05, -.055 * d.r * clamp(-d.v.y / 5, .3, 1.2)); this.onDrop?.(d.p, d.r); } } this.dp.array.set([d.p.x, d.p.y, d.p.z, d.on ? d.v.y - .01 : 0], i * 4); } this.dp.needsUpdate = true;
    const b = this.bird; if (b.t < 0) { b.wait -= dt; this.birdU.uT.value = -9; this.birdU.uA.value.set(0, -50, 0); this.birdU.uB.value.set(1, -50, 0); if (b.wait < 0) { b.t = 0; const a = Math.atan2(cam.position.x, cam.position.z) + Math.PI, s = R() < .5 ? -1 : 1, f = V(Math.sin(a), 0, Math.cos(a)), r = V(f.z, 0, -f.x); this.birdU.uA.value.copy(f).multiplyScalar(9).addScaledVector(r, s * 17).setY(6 + R() * 1.5); this.birdU.uB.value.copy(f).multiplyScalar(11).addScaledVector(r, -s * 17).setY(6.4 + R() * 2); this.onBirds?.(this.birdU.uA.value, this.birdU.uB.value); } } else { b.t += dt / 8.5; this.birdU.uT.value = b.t; if (b.t > 1) { b.t = -1; b.wait = 14 + R() * 22; } }
    for (const h of this.herons_) { h.next -= dt; if (h.next < 0) { h.next = 2.5 + R() * 7; h.ty = (R() - .5) * 1.5; h.td = R() < .3 ? 1 : 0; if (h.td) h.next = 1.4; } h.yaw = lerp(h.yaw, h.ty, 1 - Math.exp(-dt * 3.2)); const pd = h.dip; h.dip = lerp(h.dip, h.td, 1 - Math.exp(-dt * (h.td ? 3.5 : 2))); if (pd < .8 && h.dip >= .8) rp.drop(h.x, h.z, .16, -.07); h.n.rotation.set(0, h.yaw, -h.dip * 1.75 + Math.sin(t * .7 + h.x) * .03); }
    if (R() < dt * .5) { const a = R() * 6.28, r = 3 + R() * 9; rp.drop(Math.cos(a) * r, Math.sin(a) * r, .12 + R() * .1, -.05 - R() * .05); }
    const asp = cam.aspect; for (const [i, l] of this.leaves.entries()) { const u = l.m.material.uniforms, par = (i % 2 ? 1.4 : 1) * view.px * .10; u.uA.value.set(l.px * (1 + view.push * .9) + par, l.py * (1 + view.push * .9) - view.py * .07 * (1 + i * .1), l.s, l.rot + Math.sin(t * .5 + i * 2) * .035 + Math.sin(t * 1.3 + i) * .012); u.uS.value.set(1 / Math.max(asp, .8) * 1.3, 1.3); u.o.value = l.o * (1 - smooth(.3, .9, view.push)); l.m.visible = u.o.value > .01; }
  }
}
