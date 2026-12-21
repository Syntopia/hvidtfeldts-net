import { ShaderWorld, march, HEAD } from './base.js';
import * as THREE from 'three';
const GOLD = 'vec3(1.,.66,.26)', TURQ = 'vec3(.05,.46,.44)', LAPIS = 'vec3(.016,.075,.23)';

export const mandelbox = (c) => new ShaderWorld(c, march(`
 float de(vec3 p){float b=length(p)-uQ.y;vec3 c=p;float dr=1.;orb=vec4(1e3);float a=uQ.x;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<12;i++){p.xy=m*p.xy;p=clamp(p,-1.,1.)*2.-p;float r2=dot(p,p);orb=min(orb,vec4(abs(p),r2));float k=r2<uP.y?1./uP.y:(r2<1.?1./r2:1.);p*=k;dr*=k;p=p*uP.x+c;dr=dr*abs(uP.x)+1.;}
  return (length(p)-uP.z)/abs(dr);}`, { inside: '0.28', color: `float g=smoothstep(.0,.35,tr.w);alb=mix(${GOLD},${LAPIS}*1.6,g);alb=mix(alb,${TURQ},smoothstep(.12,.0,tr.x)*.8);met=1.-g;rough=.35;em=${GOLD}*.25*smoothstep(.03,.0,tr.w);`, far: '40.', fog: '.028', steps: 130, aoS: '3.', aoK: '3.5', foc: '1.8' }),
  { params: [[-1.5, .25, 0, 3.4]], params2: [[.12, 0, 0, 0]], scale: .62, spin: .012, // one view: close under a corner of the folded box, looking up
    set: { zmin: .35, home: { yaw: .7, pitch: -.62, zoom: 1.15 } } });

export const bulb = (c) => new ShaderWorld(c, march(`
 float de(vec3 p){vec3 z=vec3(p.x*.8+p.y*.6,p.z,p.y*.8-p.x*.6).xyz;vec3 c0=z;float dr=1.,r=0.;orb=vec4(1e3);float P=uP.x+uQ.x*sin(uTime*.22);
  for(int i=0;i<8;i++){r=length(z);if(r>2.2)break;float th=acos(clamp(z.z/r,-1.,1.))*P+uTime*.05,ph=atan(z.y,z.x)*P;dr=pow(r,P-1.)*P*dr+1.;z=pow(r,P)*vec3(sin(th)*cos(ph),sin(ph)*sin(th),cos(th))+c0;orb=min(orb,vec4(abs(z),dot(z,z)));}
  return .5*log(max(r,1.0001))*r/dr;}`, { inside: '0.25', color: `float g=smoothstep(.35,.95,tr.w);g=1.-smoothstep(.0,.30,tr.x);alb=mix(${LAPIS}*2.2,${TURQ}*1.1,smoothstep(.05,.45,tr.y));alb=mix(alb,${GOLD},g);met=.8*g;rough=.35;`, far: '8.', bound: '1.65', fog: '.03', steps: 110, foc: '2.0', ao2: '.4', ao2K: '2.', shK: '6.', shN: 36, sh0: '.06' }),
  { params: [[8, 0, 0, 3.1], [3, 0, 0, 3.2], [5.5, 0, 0, 3.1]], params2: [[0, 0, 0, 0], [0, 0, 0, 0], [2.6, 0, 0, 0]], scale: .62 });

// Quaternion Julia sets seen through an inverse stereographic projection, as in the 2012 Syntopia post: every point of
// space is lifted onto a 3-sphere in four dimensions, and the 4D Julia set is drawn where that sphere passes through it.
// The distance comes back down through the projection's stretch, 2/(1+r^2). Pale studio, bronze and pewter.
// The Julia tour: the constant c, and where the 4D sphere sits, glide through a loop of keys (Catmull-Rom, eased),
// so the set keeps reshaping itself. Each key: [[sphere offset xyz, offset w, 4D turn speed, camera distance], c]
const JK = [ // picked by scoring ~250 candidates for fine surface detail; every in-between point stays layered too
  [[.39, -.05, .02, 1.6], [-.123, .423, -.508, .344]],
  [[.38, -.33, .02, 1.7], [-.123, -.248, .183, .678]],
  [[.61, -.3, .02, 1.75], [.355, -.053, -.146, .319]],
  [[.51, -.01, .02, 1.65], [-.54, -.53, .012, .101]],
  [[.44, -.03, .02, 1.6], [-.702, -.169, .142, -.314]],
  [[.48, -.21, .02, 1.7], [-.8, .142, .056, .033]],
];
const SEG = 12; // seconds per key
function juliaTour(t) {
  const n = JK.length, u = t / SEG, i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f), k = (j) => JK[((i + j) % n + n) % n];
  const cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * e + (2 * a - 5 * b + 4 * c - d) * e * e + (-a + 3 * b - 3 * c + d) * e * e * e);
  for (let j = 0; j < 4; j++) { this.cp[j] = cr(k(-1)[0][j], k(0)[0][j], k(1)[0][j], k(2)[0][j]); this.cq[j] = cr(k(-1)[1][j], k(0)[1][j], k(1)[1][j], k(2)[1][j]); }
}
export const julia = (c) => new ShaderWorld(c, march(`
 vec4 qs(vec4 a){return vec4(a.x*a.x-dot(a.yzw,a.yzw),2.*a.x*a.yzw);}
 vec3 studio(vec3 d){float g=d.y*.5+.5;vec3 c=mix(vec3(.30,.26,.21),vec3(.50,.52,.58),smoothstep(.15,.95,g));c+=vec3(.20,.19,.17)*pow(max(dot(d,normalize(vec3(-.5,.6,.6))),0.),6.);return c;}
 float de(vec3 p){float r2=dot(p,p);vec4 q=vec4(2.*p,r2-1.)/(r2+1.);
  q.xyz+=uP.x;q.w+=uP.y;
  // turning c's imaginary part turns the whole set the same way (J of Rc is R of J c), so the set rolls through the sphere and stays in view
  vec4 c=uQ;float a=uTime*uP.z,b=uTime*uP.z*.73;c.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*c.yz;c.zw=mat2(cos(b),sin(b),-sin(b),cos(b))*c.zw;vec4 z=q;float m=dot(z,z),d2=1.,tr=1e3;orb=vec4(1e3);
  for(int i=0;i<20;i++){d2*=4.*m;z=qs(z)+c;m=dot(z,z);tr=min(tr,m);orb=min(orb,vec4(abs(z.xyz),m));if(m>16.)break;}
  float d=.25*log(max(m,1.0001))*sqrt(m/d2);return d*(1.+r2)*.5*.75;}`,
  { inside: '.42', sky: 'studio', key: 'vec3(2.5,2.35,2.1)', fill: 'vec3(.34,.36,.42)', amb: 'vec3(.22,.21,.20)', spec: 'vec3(4.,3.8,3.5)', rim: 'vec3(.2,.19,.17)', skyK: '2.2', glow: 'vec3(0.)',
    color: `float g=smoothstep(.0,.6,tr.w);alb=mix(vec3(.56,.44,.27),vec3(.66,.64,.60),smoothstep(.35,.9,g)*.55);met=.88;rough=mix(.14,.24,g);`, far: '16.', fog: '.0', steps: 160, foc: '2.0', relax: '.8', t0: '.05' }),
  { params: [JK[0][0]], params2: [JK[0][1]], scale: .7, set: { drive: juliaTour } });

export const apollonian = (c) => new ShaderWorld(c, march(`
 float de(vec3 p){float s=1.;orb=vec4(1e3);for(int i=0;i<8;i++){p=-1.+2.*fract(.5*p+.5);float r2=dot(p,p);orb=min(orb,vec4(abs(p),r2));float k=uP.x/r2;p*=k;s*=k;}return .25*abs(p.y)/s;}`,
  { cam: 'float tt=uTime*.045+3.;vec3 ro=vec3(2.8*cos(.1+tt),.62+.26*cos(.37*tt*2.),2.8*cos(.5+.35*tt))*1.;ro+=-f*en*.6;', color: `float g=pow(clamp(tr.w,0.,1.),.7);alb=mix(${GOLD},${TURQ}*.6,smoothstep(.10,.42,g));alb=mix(alb,${LAPIS}*.75,smoothstep(.42,.85,g));met=1.-smoothstep(0.,.4,g);rough=.4;em=vec3(1.,.5,.14)*.5*smoothstep(.05,.0,tr.w);`, far: '16.', t0: '.01', fog: '.16', steps: 140, aoS: '.8', aoK: '7.', foc: '1.5', glow: 'vec3(.5,.5,.4)' }),
  { params: [[1.20, 0, 0, 1], [1.30, 0, 0, 1], [1.42, 0, 0, 1]], scale: .62, spin: .025, set: { pitch: -.06, tpitch: -.06 } });

class Hyperbolic extends ShaderWorld {
  constructor(c) {
    super(c, `${HEAD}uniform vec4 uM;
    vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}vec2 cd(vec2 a,vec2 b){return vec2(a.x*b.x+a.y*b.y,a.y*b.x-a.x*b.y)/dot(b,b);}
    vec4 tile(vec2 z0,float p,float q,float px){vec2 cb=vec2(uM.z,-uM.w),ca=vec2(uM.x,-uM.y);vec2 dn=cm(cb,z0)+ca;vec2 z=cd(cm(uM.xy,z0)+uM.zw,dn);float dr=1./dot(dn,dn);
      float A=3.14159/p,B=3.14159/q;float k=1./sqrt(cos(B)*cos(B)-sin(A)*sin(A));float d=cos(B)*k,r=sin(A)*k;float par=0.,n=0.;
      for(int i=0;i<34;i++){float a=atan(z.y,z.x),l=length(z);a=mod(a+A,2.*A)-A;if(a<0.){a=-a;par+=1.;}z=l*vec2(cos(a),sin(a));vec2 v=z-vec2(d,0.);float m=dot(v,v);if(m<r*r){float s=r*r/m;z=vec2(d,0.)+v*s;dr*=s;par+=1.;n+=1.;}else break;}
      float w=px*dr;float l=length(z);float R0=d-r;
      float e1=abs(length(z-vec2(d,0.))-r);              // tile edge
      vec2 sv=vec2(cos(A),sin(A));float e2=abs(z.x*sv.y-z.y*sv.x);// spoke to the corner
      vec2 P0=vec2(R0*.985,0.),P1=sv*R0*.42,P2=sv*R0*.80;
      vec2 ab=P1-P0;vec2 no=normalize(vec2(-ab.y,ab.x));float st=dot(z-P0,no);             // star in the middle
      vec2 ac=P2-P0;vec2 n2=normalize(vec2(-ac.y,ac.x));float s2=dot(z-P0,n2);
      float ring=abs(l-R0*.30);
      float ln=min(min(abs(st),abs(s2)),ring);
      float W=R0*.017;float g=1.-smoothstep(W,W+w*1.5,ln);g=max(g,1.-smoothstep(W*1.5,W*1.5+w*1.5,e1));g=max(g,1.-smoothstep(R0*.05,R0*.05+w*1.5,l));g=max(g,(1.-smoothstep(W*.5,W*.5+w,e2))*step(l,R0*.30));
      float zone=st*sign(dot(-P0,no))>0.?1.:(s2*sign(dot(-P0,n2))>0.?2.:3.);if(l<R0*.30)zone=4.;
      float hgt=exp(-ln*ln/(W*W*5.));return vec4(g,zone,n,hgt+exp(-e1*e1/(W*W*9.)));}
    vec3 look(vec2 z,float p,float q){float r2=dot(z,z);if(r2>.9965)return vec3(-1.);float px=2.4/uRes.y*uOrb.z;vec4 t=tile(z,p,q,px);float e=px*1.5;float hx=tile(z+vec2(e,0.),p,q,px).w-t.w,hy=tile(z+vec2(0.,e),p,q,px).w-t.w;
      float s=clamp(.5/(1.+t.z*.15),0.,1.);vec3 N=normalize(vec3(-hx,-hy,1.6));vec3 L=normalize(vec3(-.5+uPtr.x*.6,.6+uPtr.y*.5,.75));float nl=max(dot(N,L),0.),sp=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),34.);
      vec3 c=t.y<1.5?${LAPIS}*1.5:t.y<2.5?${TURQ}*.85:t.y<3.5?vec3(.010,.036,.10):vec3(.30,.07,.035);c*=.8+.4*h11(t.z+t.y*3.);
      c=mix(c*(.35+nl),${GOLD}*(.14+nl*.75)+vec3(1.,.8,.5)*sp*1.3,t.x);c+=vec3(.5,.7,.7)*sp*.10*(1.-t.x);
      return c*pow(1.-r2,.16);}
    void main(){vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y;uv=seat(uv);float en=1.-uEnter;vec2 z=uv*1.06*uOrb.z*(1.-en*en*.7);
      vec3 pq=uA<.5?vec3(7,3,0):uA<1.5?vec3(5,4,0):vec3(8,4,0),pr=uB<.5?vec3(7,3,0):uB<1.5?vec3(5,4,0):vec3(8,4,0);
      float a=smoothstep(0.,1.,clamp((uMix*1.5-length(z)*.5),0.,1.));vec3 c=a<1.&&uMix<1.?look(z,pq.x,pq.y):vec3(0.);vec3 d=look(z,pr.x,pr.y);c=uMix>=1.?d:mix(c,d,a);
      float l=length(z);if(c.x<0.||l>.998)c=vec3(.004,.016,.021)+vec3(.5,.30,.11)*exp(-(l-1.)*26.)*.9+vec3(.02,.09,.10)*exp(-(l-1.)*3.);
      gl_FragColor=vec4(c*1.5*(.2+.8*uEnter),1.);}`, { params: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], scale: 1, uniforms: { uM: { value: new THREE.Vector4(1, 0, 0, 0) } } });
    this.a = [1, 0]; this.b = [0, 0]; this.vel = [.018, .010]; this.zmin = .35; this.zmax = 1.3;
  }
  move(x, y) { // compose with a translation of the disc
    const l = Math.hypot(x, y); if (l < 1e-7) return; const k = Math.min(l, .4) / l; x *= k; y *= k; const s = 1 / Math.sqrt(1 - x * x - y * y), [a, A] = this.a, [b, B] = this.b;
    // M <- M * T, T = [[1,t],[t*,1]]
    this.a = [(a + b * x + B * y) * s, (A + B * x - b * y) * s]; this.b = [(b + a * x - A * y) * s, (B + a * y + A * x) * s];
    const n = Math.sqrt(this.a[0] ** 2 + this.a[1] ** 2 - this.b[0] ** 2 - this.b[1] ** 2); this.a = this.a.map(v => v / n); this.b = this.b.map(v => v / n);
    if (Math.hypot(...this.b) > 3e3) { this.a = [1, 0]; this.b = [0, 0]; }
  }
  drag(dx, dy) { this.held = .5; const k = 1.6 * this.zoom; this.vel = [-dx * k / .016 * .25, dy * k / .016 * .25]; this.move(-dx * k, dy * k); }
  render(t) { if (!this.held) { const d = .985; this.vel = this.vel.map((v, i) => v * d + (i ? .010 : .018) * (1 - d)); this.move(this.vel[0] * .016, this.vel[1] * .016); } this.pass.u.uM.value.set(...this.a, ...this.b); super.render(t); }
}
export const hyperbolic = (c) => new Hyperbolic(c);

export const quasi = (c) => new ShaderWorld(c, `${HEAD}
 float fld(vec2 p,float n){float s=0.;for(float k=0.;k<12.;k++){if(k>=n)break;float a=k*3.14159*(mod(n,2.)<.5?1.:2.)/n;s+=cos(dot(p,vec2(cos(a),sin(a)))+uPtr.x*2.5*cos(a*2.)+uPtr.y*2.5*sin(a*2.)+uTime*.12*(mod(k,2.)*2.-1.));}return s/n;}
 float H(vec2 p){float a=uA<.5?5.:uA<1.5?7.:12.,b=uB<.5?5.:uB<1.5?7.:12.;float y=fld(p,b);return uMix<1.?mix(fld(p,a),y,smoothstep(0.,1.,clamp(uMix*1.8-length(p)*.012,0.,1.))):y;}
 void main(){vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y;float en=1.-uEnter;float a=uOrb.x*.35;float sc=24.*uOrb.z*(1.+en*en*2.);vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*uv*sc;float e=2.2*sc/uRes.y;
  float h=H(p);vec2 g=vec2(H(p+vec2(e,0.))-h,H(p+vec2(0.,e))-h)/e;float q=length(g)+.02;
  vec3 N=normalize(vec3(-g*2.2,1.));vec3 L=normalize(vec3(-.55,.6,.6));float nl=max(dot(N,L),0.),sp=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),50.);
  vec3 c=mix(vec3(.006,.022,.075),${LAPIS}*1.6,smoothstep(-.35,-.05,h));c=mix(c,${TURQ}*.8,smoothstep(.10,.13+q*e,h)*(1.-smoothstep(.33,.36,h)));c=mix(c,vec3(.42,.10,.04),smoothstep(.56,.58,h)*(1.-smoothstep(.74,.76,h)));
  float ln=0.;for(float k=0.;k<5.;k++){float lv=k<.5?-.16:k<1.5?.115:k<2.5?.345:k<3.5?.57:.75;float dd=abs(h-lv)/q;ln=max(ln,1.-smoothstep(.10+.05*step(1.5,k),.10+.05*step(1.5,k)+e*1.6,dd));}ln=max(ln,smoothstep(.86,.9,h));
  c*=.35+1.1*nl;c+=vec3(.6,.8,.8)*sp*.12;c=mix(c,${GOLD}*(.12+.9*nl)+vec3(1.,.8,.5)*sp*1.5,ln);c*=1.5*(1.-.30*dot(uv,uv)*.5);
  gl_FragColor=vec4(max(c,0.)*(.2+.8*uEnter),1.);}`, { params: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], spin: .06, set: { zmin: .3, zmax: 2.4 } });

// Regular 4D polytopes, built as in Polytopia: four mirrors meeting at the angles of a Coxeter group fold all of space
// into one small cell, where a single vertex and a single edge are enough. The 3-sphere they live on is shown by
// stereographic projection, so the straight edges of four dimensions arrive here as arcs.
const GROUPS = [[4, 3, 3], [3, 4, 3], [5, 3, 3]], TUBE = [.032, .022, .0115];
function coxeter([a, b, c]) {
  const m = [[1, a, 2, 2], [a, 1, b, 2], [2, b, 1, c], [2, 2, c, 1]], G = m.map((r, i) => r.map((k, j) => i === j ? 1 : -Math.cos(Math.PI / k)));
  const L = [0, 1, 2, 3].map(() => [0, 0, 0, 0]); // Cholesky: the rows are the mirror normals
  for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) { let s = G[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  // the vertex lies on the last three mirrors and away from the first: solve the lower-triangular system
  const v = [0, 0, 0, 0], rhs = [1, 0, 0, 0]; for (let i = 0; i < 4; i++) { let s = rhs[i]; for (let k = 0; k < i; k++) s -= L[i][k] * v[k]; v[i] = s / L[i][i]; }
  const nv = Math.hypot(...v); v.forEach((x, i) => v[i] = x / nv);
  const d = L[0].reduce((s, x, i) => s + x * v[i], 0), w = L[0].map((x, i) => x - d * v[i]), nw = Math.hypot(...w);
  return { n: L.map(r => new THREE.Vector4(...r)), v: new THREE.Vector4(...v), w: new THREE.Vector4(...w.map(x => -x / nw)), al: Math.asin(d) };
}
class Polytopes extends ShaderWorld {
  constructor(c) {
    const g = GROUPS.map(coxeter), u = { uN: { value: g[0].n.map(x => x.clone()) }, uV: { value: g[0].v.clone() }, uW: { value: g[0].w.clone() }, uS: { value: new THREE.Vector2(g[0].al, TUBE[0]) } };
    super(c, march(`uniform vec4 uN[4],uV,uW;uniform vec2 uS;
 float de(vec3 p){p/=1.25;float r2=dot(p,p);vec4 q=vec4(2.*p,r2-1.)/(r2+1.);
  float a=uTime*.11,b=uTime*.07;q=vec4(q.x*cos(a)-q.w*sin(a),q.y*cos(b)+q.z*sin(b),q.z*cos(b)-q.y*sin(b),q.x*sin(a)+q.w*cos(a));
  for(int i=0;i<24;i++){bool done=true;for(int k=0;k<4;k++){float t=dot(q,uN[k]);if(t<0.){q-=2.*t*uN[k];done=false;}}if(done)break;}
  float ang=clamp(atan(dot(q,uW),dot(q,uV)),0.,uS.x);float de=length(q-cos(ang)*uV-sin(ang)*uW)-uS.y,dv=length(q-uV)-uS.y*2.1;
  orb=vec4(step(dv,de),q.w,0.,0.);
  // a chord c on the 3-sphere is |p-x|*2/sqrt((1+|p|^2)(1+|x|^2)) here; with |x|>=|p|-|p-x| that gives the longest safe step in closed form
  float c=min(de,dv),k=c*sqrt(1.+r2)*.5,r=sqrt(r2),s=k;if(k>0.&&k<1.){float t=(k*sqrt(max(r2+1.-k*k,0.))-k*k*r)/(1.-k*k);if(t<r)s=max(s,t);}
  return (c<0.?c*sqrt(1.+r2)*.5:s)*1.25;}`,
    { inside: '0.30', env: true, aa: true, envK: '1.2', rim: 'vec3(.1,.09,.07)', color: `alb=mix(vec3(.70,.74,.76),${TURQ}*1.8,smoothstep(-.6,.6,tr.y)*.45);met=1.;rough=.13;float gw=0.;if(tr.x>.5){alb=vec3(1.,.60,.21);met=1.;rough=.12;em=vec3(1.,.60,.21)*.06;gw=.85;}`, envTint: 'gw', far: '30.', fog: '.018', steps: 160, shadow: false, foc: "1.9", relax: ".95", aoS: '1.4', aoK: '4.', glow: 'vec3(.30,.55,.55)' }),
    { params: [[0, 0, 0, 5.2], [0, 0, 0, 5.2], [0, 0, 0, 5.4]], scale: .85, spin: .03, uniforms: u });
    this.g = g; this.on = 0;
  }
  render(target) {
    // between chapters the edges thin away to nothing, the mirrors change, and the new polytope thickens out of the air
    const e = this.m, k = this.ch !== this.prev && e < .5 ? this.prev : this.ch, s = this.ch !== this.prev ? Math.abs(2 * e - 1) : 1, u = this.pass.u, G = this.g[k];
    if (k !== this.on) { this.on = k; G.n.forEach((x, i) => u.uN.value[i].copy(x)); u.uV.value.copy(G.v); u.uW.value.copy(G.w); }
    u.uS.value.set(G.al, TUBE[k] * Math.max(.02, s * s * (3 - 2 * s)));
    super.render(target);
  }
}
export const polytopes = (c) => new Polytopes(c);

// A chapter that cannot be blended (a different knot, a different solid) is swapped instead: the old form thins or
// shrinks to nothing, the new one grows out of the same point. Returns the chapter to draw and how much of it is there.
function swap(w) { const e = w.m, k = w.ch !== w.prev && e < .5 ? w.prev : w.ch, s = w.ch !== w.prev ? Math.abs(2 * e - 1) : 1; return [k, Math.max(.02, s * s * (3 - 2 * s))]; }

// Knots, after DarkBeam and Knighty on Fractal Forums. No curve is traced: space is twisted around a ring and folded
// into n sectors, so that one straight tube becomes a torus knot. When n and the twist share a factor, the tube closes
// up early and several knots are linked; folding the tube once more braids it from thinner knots.
// [sectors, twists, cable, tube radius, strand offset]
const KNOTS = [[3, 2, 0, .19, .56], [6, 4, 0, .13, .60], [3, 2, 2, .075, .56]];
class Knots extends ShaderWorld {
  constructor(c) {
    const u = { uKn: { value: new THREE.Vector4(...KNOTS[0]) }, uTk: { value: KNOTS[0][3] } };
    super(c, march(`uniform vec4 uKn;uniform float uTk;
 vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
 // fold the plane into n sectors; k is the sector the point came from
 vec2 fold(vec2 q,float n,out float k){float s=6.2831853/n,a=atan(q.y,q.x)+s*.5;k=mod(floor(a/s),n);a=mod(a,s)-s*.5;return length(q)*vec2(cos(a),sin(a));}
 float de(vec3 p){p.yz=rot(p.yz,.42);p.xy=rot(p.xy,uTime*.05);
  float R=1.45,ph=atan(p.z,p.x);vec2 q=vec2(length(p.xz)-R,p.y),k,kk;float id=0.,sk;
  q=rot(q,uKn.y/uKn.x*ph);q=fold(q,uKn.x,sk);q.x-=uKn.w;float sh=uKn.y/uKn.x*(uKn.w+.25)/R;
  if(uKn.x>4.5)id=mod(sk,2.);
  if(uKn.z>.5){float sub;q=rot(q,3.*ph);q=fold(q,3.,sub);q.x-=.15;sh+=3.*.15/R;id=sub;}
  float band=sin(atan(q.y,q.x)*2.+ph*(uKn.z>.5?2.:6.));
  orb=vec4(band,id,0.,0.);return (length(q)-uTk)/sqrt(1.+sh*sh);}`,
    { color: `float b=smoothstep(.962,.97,tr.x);int id=int(tr.y+.5);
      float kc=.0;if(id==1){alb=vec3(1.,.60,.21);met=1.;rough=.17;alb=mix(alb,vec3(.018,.05,.15),b);met=mix(met,.35,b);}
      else if(id==2){alb=vec3(.80,.78,.72);met=.0;rough=.35;kc=.9;alb=mix(alb,vec3(1.,.60,.21),b);met=mix(met,1.,b);}
      else{alb=vec3(.014,.04,.135);met=.0;rough=.4;kc=1.;alb=mix(alb,vec3(1.,.60,.21),b);met=mix(met,1.,b);rough=mix(rough,.17,b);kc*=1.-b;}float gw=met*.85;`, envTint: 'gw', inside: '0.30', env: true, aa: true, coat: 'kc', envK: '1.15', rim: 'vec3(.12,.10,.07)', far: '20.', fog: '.03', steps: 190, foc: '1.9', relax: '.9', aoS: '1.4', aoK: '4.', glow: 'vec3(.15,.22,.3)' }),
    { params: [[0, 0, 0, 5.4], [0, 0, 0, 5.6], [0, 0, 0, 5.4]], scale: .85, spin: .035, uniforms: u });
  }
  render(target) { const [k, s] = swap(this), K = KNOTS[k], u = this.pass.u; u.uKn.value.set(K[0], K[1], K[2], K[4]); u.uTk.value = K[3] * s; super.render(target); }
}
export const knots = (c) => new Knots(c);

// The Platonic solids made recursive, after Knighty's kaleidoscopic IFS: fold space by the solid's mirrors, scale it
// away from one corner, repeat. Each solid ends as itself, so the smallest copies keep their faces.
const SOLIDS = [[9, .80], [5, .80], [9, 1.45], [5, 1.45], [7, 1.45]];
class Platonic extends ShaderWorld {
  constructor(c) {
    const u = { uK: { value: 0 }, uSz: { value: 1 } };
    super(c, march(`uniform float uK,uSz;
 const float PHI=1.618034,PH2=2.618034;
 float tetra(vec3 z){float s=1.,m=1e3;for(int i=0;i<9;i++){if(z.x+z.y<0.)z.xy=-z.yx;if(z.x+z.z<0.)z.xz=-z.zx;if(z.y+z.z<0.)z.zy=-z.yz;z=z*2.-1.;s*=2.;m=min(m,length(z));}
  orb.x=m;return (max(max(-z.x-z.y-z.z,z.x+z.y-z.z),max(-z.x+z.y+z.z,z.x-z.y+z.z))-1.)*.57735/s;}
 float menger(vec3 z){float s=1.,m=1e3;for(int i=0;i<5;i++){z=abs(z);if(z.x<z.y)z.xy=z.yx;if(z.x<z.z)z.xz=z.zx;if(z.y<z.z)z.yz=z.zy;z=z*3.-2.;if(z.z<-1.)z.z+=2.;s*=3.;m=min(m,length(z));}
  orb.x=m;vec3 q=abs(z)-1.;return (length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.))/s;}
 float octa(vec3 z){float s=1.,m=1e3;for(int i=0;i<9;i++){if(z.x+z.y<0.)z.xy=-z.yx;if(z.x+z.z<0.)z.xz=-z.zx;if(z.x-z.y<0.)z.xy=z.yx;if(z.x-z.z<0.)z.xz=z.zx;z=z*2.-vec3(1.,0.,0.);s*=2.;m=min(m,length(z));}
  orb.x=m;z=abs(z);return (z.x+z.y+z.z-1.)*.57735/s;}
 // dodecahedral mirrors from [5,3]: every corner folds onto v; scaled by the golden ratio squared, as in Fragmentarium
 vec3 dfold(vec3 z){const vec3 m1=vec3(-.809017,.587785,0.),m2=vec3(0.,-.850651,.525731);for(int j=0;j<6;j++){z.x=abs(z.x);z-=2.*min(0.,dot(z,m1))*m1;z-=2.*min(0.,dot(z,m2))*m2;}return z;}
 float dodeca(vec3 z){const vec3 v=vec3(.356822,.491123,.794654);float s=1.,m=1e3;
  for(int i=0;i<5;i++){z=dfold(z);z=z*PH2-v*(PH2-1.);s*=PH2;m=min(m,length(z));}
  orb.x=m*1.4;z=dfold(z);return (z.z-.79465)/s;}
 // icosahedral mirrors from the Coxeter group [3,5] (computed as for the polytopes): every corner folds onto v,
 // and the face nearest the folded point is always the one facing +z, at the inradius .79465
 vec3 ifold(vec3 z){const vec3 m1=vec3(-.5,.866025,0.),m2=vec3(0.,-.934172,.356822);for(int j=0;j<6;j++){z.x=abs(z.x);z-=2.*min(0.,dot(z,m1))*m1;z-=2.*min(0.,dot(z,m2))*m2;}return z;}
 float icosa(vec3 z){const vec3 v=vec3(.525731,.303531,.794654);float s=1.,m=1e3;
  for(int i=0;i<7;i++){z=ifold(z);z=z*2.-v;s*=2.;m=min(m,length(z));}
  orb.x=m*1.4;z=ifold(z);return (z.z-.79465)/s;}
 float de(vec3 p){float k=uSz;p/=k;orb=vec4(0.);float d=uK<.5?tetra(p):uK<1.5?menger(p):uK<2.5?octa(p):uK<3.5?dodeca(p):icosa(p);return d*k;}`,
    { inside: '0.25', color: `float g=clamp(tr.x,0.,1.);alb=mix(${GOLD},vec3(.60,.64,.67),smoothstep(.05,.5,g));alb=mix(alb,${TURQ}*1.2,smoothstep(.7,1.2,g)*.35);met=.94;rough=mix(.18,.30,g);`, far: '20.', fog: '.03', steps: 150, foc: '1.9', relax: '.9', aoS: '.7', aoK: '7.', ao2: 'uSz*.45', ao2K: '2.', glow: 'vec3(.5,.45,.35)' }),
    { params: SOLIDS.map(() => [0, 0, 0, 5.0]), scale: .62, spin: .03, uniforms: u });
  }
  render(target) { const [k, s] = swap(this), u = this.pass.u; u.uK.value = k; u.uSz.value = SOLIDS[k][1] * s; super.render(target); }
}
export const platonic = (c) => new Platonic(c);
