import * as THREE from 'three';
import { World, HEAD } from './base.js';
import { Pass, rt, lerp, rng } from '../util.js';
const RELIEF = (body) => `${HEAD}uniform sampler2D t;uniform vec2 tx;uniform float uAsp;
 float G(vec2 u){return ${body};}
 void main(){vec2 u=vUv;vec2 cc=(u-.5);float en=1.-uEnter;u=.5+cc*(1.-.45*en*en);float h=G(u);float gx=G(u+vec2(tx.x,0.))-G(u-vec2(tx.x,0.)),gy=G(u+vec2(0.,tx.y))-G(u-vec2(0.,tx.y));
 vec3 N=normalize(vec3(-gx,-gy,uP.x));vec3 L=normalize(vec3(-.55,.65,.55)),L2=normalize(vec3(.7,-.3,.4));float nl=max(dot(N,L),0.),sp=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),46.),s2=pow(max(dot(N,normalize(L2+vec3(0,0,1))),0.),20.);`;

export class Reaction extends World {
  constructor(c) {
    super(c); this.F = [[.0545, .0620], [.0300, .0620], [.0370, .0600]]; this.f = [...this.F[0]]; this.spin = 0;
    this.sim = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 tx,fk;uniform vec4 pt;uniform float asp,seed;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+seed)*43758.5);}
      void main(){vec2 e=tx;vec2 c=texture2D(t,vUv).rg;vec2 l=(texture2D(t,vUv+vec2(e.x,0.)).rg+texture2D(t,vUv-vec2(e.x,0.)).rg+texture2D(t,vUv+vec2(0.,e.y)).rg+texture2D(t,vUv-vec2(0.,e.y)).rg)*.2+(texture2D(t,vUv+e).rg+texture2D(t,vUv-e).rg+texture2D(t,vUv+vec2(e.x,-e.y)).rg+texture2D(t,vUv+vec2(-e.x,e.y)).rg)*.05-c;
      float r=c.x*c.y*c.y;c+=vec2(.2097*l.x*4.75-r+fk.x*(1.-c.x),.105*l.y*4.75+r-(fk.x+fk.y)*c.y);vec2 d=(vUv-pt.xy)*vec2(asp,1.);c.y+=pt.z*exp(-dot(d,d)*2600.)*.35;
      if(seed>0.){vec2 g=floor(vUv*vec2(asp,1.)*26.);float o=step(.90,h(g))*step(length(fract(vUv*vec2(asp,1.)*26.)-.5),.33);c=vec2(1.-o*.5,o*.45);}gl_FragColor=vec4(clamp(c,0.,1.),0.,1.);}`, { t: { value: null }, tx: { value: new THREE.Vector2() }, fk: { value: new THREE.Vector2() }, pt: { value: new THREE.Vector4() }, asp: { value: 1 }, seed: { value: 0 } });
    this.look = new Pass(RELIEF('texture2D(t,u).g') + `float k=smoothstep(.10,.30,h);vec3 a=mix(vec3(.006,.026,.085),vec3(.03,.30,.31),smoothstep(.02,.16,h));float ln=smoothstep(.12,.17,h)*(1.-smoothstep(.24,.30,h));a=mix(a,vec3(.016,.07,.21),smoothstep(.26,.36,h));
      vec3 c=a*(.4+1.5*nl)+vec3(.5,.75,.75)*(sp+s2*.3)*.22;c=mix(c,vec3(1.,.58,.18)*(.10+.75*nl)+vec3(1.,.78,.44)*sp*.9,ln);gl_FragColor=vec4(c*1.25*(1.-dot(vUv-.5,vUv-.5)*.7)*(.2+.8*uEnter),1.);}`, { t: { value: null }, tx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4(.42, 0, 0, 0) }, uEnter: { value: 0 }, uAsp: { value: 1 } });
  }
  resize(w, h) { const H = this.ctx.small ? 300 : 440, W = Math.round(H * w / h); if (this.a && this.a.width === W) return; this.a?.dispose(); this.b?.dispose(); const o = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }; this.a = rt(W, H, o); this.b = rt(W, H, o); this.W = W; this.H = H; this.seed = 1; }
  click() { }
  setChapter(i) { super.setChapter(i); this.seed = 3.7 + i; }
  render(target) {
    const u = this.sim.u; u.tx.value.set(1 / this.W, 1 / this.H); u.asp.value = this.W / this.H; u.pt.value.set(this.ptr.x * .5 + .5, this.ptr.y * .5 + .5, this.moved ? 1 : 0, 0); this.moved = false; u.fk.value.set(...this.F[this.ch]);
    const n = this.ctx.small ? 10 : 18; for (let i = 0; i < n; i++) { u.seed.value = this.seed; this.seed = 0; u.t.value = this.a.texture; this.sim.render(this.r, this.b);[this.a, this.b] = [this.b, this.a]; }
    const l = this.look.u; l.t.value = this.a.texture; l.tx.value.set(1 / this.W, 1 / this.H); l.uEnter.value = this.enter; this.look.render(this.r, target);
  }
  dispose() { this.a?.dispose(); this.b?.dispose(); }
}

export class Physarum extends World {
  constructor(c) {
    super(c); const N = this.N = c.small ? 256 : 448; this.K = [[.0105, .42, .36, .00105], [.024, .50, .40, .0016], [.0125, 1.15, .80, .00105]]; this.k = [...this.K[0]]; const R = rng(3), d = new Float32Array(N * N * 4), uv = new Float32Array(N * N * 3);
    for (let i = 0; i < N * N; i++) { const a = R() * 6.283, r = .42 * Math.sqrt(R()); d.set([.5 + Math.cos(a) * r, .5 + Math.sin(a) * r, a + 3.14 + (R() - .5), R()], i * 4); uv.set([(i % N + .5) / N, (Math.floor(i / N) + .5) / N, 0], i * 3); }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.init = t; const o = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.p = rt(N, N, o); this.q = rt(N, N, o);
    const v = (x) => ({ value: x });
    this.step = new Pass(`varying vec2 vUv;uniform sampler2D p,t;uniform vec4 k,pt;uniform float asp,tm;float h(vec2 a){return fract(sin(dot(a,vec2(12.9898,78.233))+tm)*43758.5453);}
      float S(vec2 x,float a){float v=texture2D(t,x+vec2(cos(a)/asp,sin(a))*k.x).r;return v*exp(-v*.8);}
      void main(){vec4 s=texture2D(p,vUv);float a=s.z;float f=S(s.xy,a),l=S(s.xy,a+k.y),r=S(s.xy,a-k.y),n=h(vUv+s.xy);
      if(f<l||f<r){if(l>r)a+=k.z*(.6+n*.6);else if(r>l)a-=k.z*(.6+n*.6);else a+=(n-.5)*2.*k.z;}a+=(n-.5)*.10;
      vec2 d=(pt.xy-s.xy)*vec2(asp,1.);float q=length(d);if(pt.z>0.&&q<.16){float b=atan(d.y,d.x);a+=sin(b-a)*.16*(1.-q/.16);}
      s.xy=fract(s.xy+vec2(cos(a)/asp,sin(a))*k.w*(.75+.5*s.w));s.z=a;if(h(vUv*1.7+s.yx)>.9988)s.xyz=vec3(h(vUv+.31),h(vUv+.73),n*6.283);gl_FragColor=s;}`, { p: v(null), t: v(null), k: v(new THREE.Vector4()), pt: v(new THREE.Vector4()), asp: v(1), tm: v(0) });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(uv, 3)); this.dep = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { p: v(null), a: v(.05) }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'uniform sampler2D p;void main(){vec4 s=texture2D(p,position.xy);gl_Position=vec4(s.xy*2.-1.,0.,1.);gl_PointSize=1.;}', fragmentShader: 'uniform float a;void main(){gl_FragColor=vec4(a,0.,0.,1.);}' })); this.dep.frustumCulled = false; this.ds = new THREE.Scene(); this.ds.add(this.dep); this.cam = new THREE.Camera();
    this.dif = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 tx;void main(){float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture2D(t,vUv+vec2(x,y)*tx).r;float c=mix(texture2D(t,vUv).r,s/9.,.55)*.935;gl_FragColor=vec4(min(c,6.),0.,0.,1.);}`, { t: v(null), tx: v(new THREE.Vector2()) });
    this.look = new Pass(RELIEF('1.-exp(-texture2D(t,u).r*1.1)') + `vec3 a=mix(vec3(.003,.014,.022),vec3(.015,.10,.16),smoothstep(0.,.25,h));a=mix(a,vec3(.03,.42,.40),smoothstep(.22,.5,h));vec3 c=a*(.5+1.1*nl);vec3 g=vec3(1.,.64,.25)*(.2+1.1*nl)+vec3(1.,.82,.5)*sp*1.2;c=mix(c,g,smoothstep(.45,.85,h));c+=vec3(.9,.45,.12)*pow(h,5.)*.8;gl_FragColor=vec4(c*1.35*(.2+.8*uEnter),1.);}`, { t: v(null), tx: v(new THREE.Vector2()), uP: v(new THREE.Vector4(.5, 0, 0, 0)), uEnter: v(0), uAsp: v(1) }); this.first = true;
  }
  resize(w, h) { const H = this.ctx.small ? 480 : 800, W = Math.round(H * w / h); if (this.a?.width === W) return; this.a?.dispose(); this.b?.dispose(); const o = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }; this.a = rt(W, H, o); this.b = rt(W, H, o); this.W = W; this.H = H; for (const x of [this.a, this.b]) { this.r.setRenderTarget(x); this.r.clear(); } }
  render(target) {
    const r = this.r, u = this.step.u; for (let i = 0; i < 4; i++) this.k[i] = lerp(this.k[i], this.K[this.ch][i], .02);
    for (let n = 0; n < 2; n++) { u.p.value = this.first ? this.init : this.p.texture; this.first = false; u.t.value = this.a.texture; u.k.value.set(...this.k); u.asp.value = this.W / this.H; u.tm.value = (this.time * 7.13 + n) % 100; u.pt.value.set(this.ptr.x * .5 + .5, this.ptr.y * .5 + .5, this.hasPtr ? 1 : 0, 0); this.step.render(r, this.q);[this.p, this.q] = [this.q, this.p];
      this.dep.material.uniforms.p.value = this.p.texture; this.dep.material.uniforms.a.value = .075 * (this.W * this.H) / (this.N * this.N) / 4; r.setRenderTarget(this.a); r.render(this.ds, this.cam); this.dif.u.t.value = this.a.texture; this.dif.u.tx.value.set(1 / this.W, 1 / this.H); this.dif.render(r, this.b);[this.a, this.b] = [this.b, this.a]; }
    const l = this.look.u; l.t.value = this.a.texture; l.tx.value.set(1 / this.W, 1 / this.H); l.uEnter.value = this.enter; this.look.render(r, target);
  }
  dispose() { [this.a, this.b, this.p, this.q].forEach(x => x?.dispose()); }
}
