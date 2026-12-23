import { ShaderWorld, march, HEAD } from './base.js';
import * as THREE from 'three';
import { damp } from '../util.js';
const GOLD = 'vec3(1.,.66,.26)', TURQ = 'vec3(.05,.46,.44)', LAPIS = 'vec3(.016,.075,.23)';

export const mandelbox = (c) => new ShaderWorld(c, march(`
 float de(vec3 p){float b=length(p)-uQ.y;vec3 c=p;float dr=1.;orb=vec4(1e3);float a=uQ.x;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<12;i++){p.xy=m*p.xy;p=clamp(p,-1.,1.)*2.-p;float r2=dot(p,p);orb=min(orb,vec4(abs(p),r2));float k=r2<uP.y?1./uP.y:(r2<1.?1./r2:1.);p*=k;dr*=k;p=p*uP.x+c;dr=dr*abs(uP.x)+1.;}
  return (length(p)-uP.z)/abs(dr);}`, { inside: '0.28', color: `float g=smoothstep(.0,.35,tr.w);alb=mix(${GOLD},${LAPIS}*1.6,g);alb=mix(alb,${TURQ},smoothstep(.12,.0,tr.x)*.8);met=1.-g;rough=.35;em=${GOLD}*.25*smoothstep(.03,.0,tr.w);`, far: '40.', fog: '.028', steps: 130, aoS: '3.', aoK: '3.5', foc: '1.8' }),
  { params: [[-1.5, .25, 0, 3.4]], params2: [[.12, 0, 0, 0]], scale: .62, spin: .012, // one view: close under a corner of the folded box, looking up
    set: { zmin: .35, home: { yaw: .7, pitch: -.62, zoom: 1.15 } } });

// The Mandelbulb, and four of Syntopia's own searches for a 3D Mandelbrot set from 2011. Three square a number with three components, a+bi+cj, with
// ii=-1 and a made-up rule for the rest: ij=-j, jj=i (as in Fragmentarium's old Mandelbrot3D.frag); ij=0, jj=i; ij=i, jj=i. The last two rules were
// found again by matching the pictures in the blog post. The fourth is the quaternion set with a turn inside the loop. The distance uses the full
// derivative, a matrix, since these products stretch space unevenly. From one table to the next the rule itself is blended; otherwise the two shapes are.
export const bulb = (c) => new ShaderWorld(c, march(`
 vec3 gA,gB;float gK;
 void table(float k,out vec3 A,out vec3 B){A=k<2.5?vec3(0.,0.,-1.):k<3.5?vec3(0.):vec3(0.,1.,0.);B=vec3(0.,1.,0.);}
 float bulbDe(vec3 p){vec3 z=vec3(p.x*.8+p.y*.6,p.z,p.y*.8-p.x*.6).xyz;vec3 c0=z;float dr=1.,r=0.;orb=vec4(1e3);float P=uP.x+uQ.x*sin(uTime*.22);
  for(int i=0;i<8;i++){r=length(z);if(r>2.2)break;float th=acos(clamp(z.z/r,-1.,1.))*P+uTime*.05,ph=atan(z.y,z.x)*P;dr=pow(r,P-1.)*P*dr+1.;z=pow(r,P)*vec3(sin(th)*cos(ph),sin(ph)*sin(th),cos(th))+c0;orb=min(orb,vec4(abs(z),dot(z,z)));}
  return .5*log(max(r,1.0001))*r/dr;}
 const float SZ=.66;
 float hyperDe(vec3 p){vec3 c0=p/SZ+vec3(-.45,0.,0.),z=c0;mat3 J=mat3(1.);float r=0.;orb=vec4(1e3);
  for(int i=0;i<11;i++){mat3 M=mat3(z,vec3(-z.y,z.x,0.)+z.z*gA,vec3(0.,0.,z.x)+z.y*gA+z.z*gB);/* multiplying by z, as a matrix */J=2.*M*J+mat3(1.);z=M*z+c0;r=length(z);orb=min(orb,vec4(abs(z),r*r));if(r>4.)break;}
  float d=.33*log(max(r,1.0001))*r/sqrt(dot(J[0],J[0])+dot(J[1],J[1])+dot(J[2],J[2]));return max(d*SZ,length(p)-1.95);}
 float quatDe(vec3 p){vec3 c0=p/SZ+vec3(-.45,0.,0.);vec4 z=vec4(c0,0.);float dr=1.,r=0.;orb=vec4(1e3);
  for(int i=0;i<16;i++){dr=2.*length(z)*dr+1.;z=vec4(z.x*z.x-dot(z.yzw,z.yzw),2.*z.x*z.yzw);z.zw=mat2(.174,.985,-.985,.174)*z.zw;z.xyz+=c0;r=length(z);orb=min(orb,vec4(abs(z.xyz),r*r));if(r>6.)break;}
  return .5*log(max(r,1.0001))*r/dr*SZ;}
 float one(vec3 p,float k){if(k<1.5)return bulbDe(p);if(k>4.5)return quatDe(p);table(k,gA,gB);return hyperDe(p);}
 float de(vec3 p){
  if(uMix>.999||uA<1.5&&uB<1.5||uA==uB)return one(p,uB);
  if(uA>1.5&&uB>1.5&&uA<4.5&&uB<4.5){vec3 a,b;table(uA,gA,gB);table(uB,a,b);gA=mix(gA,a,uMix);gB=mix(gB,b,uMix);return hyperDe(p);}
  float a=one(p,uA);vec4 oa=orb;float b=one(p,uB);orb=mix(oa,orb,uMix);return mix(a,b,uMix);}
 void paint(float k,vec4 tr,vec3 N,vec3 rd,out vec3 alb,out float met,out float rough,out vec3 em){em=vec3(0.);
  if(k<1.5){float g=1.-smoothstep(.0,.30,tr.x);alb=mix(${LAPIS}*2.2,${TURQ}*1.1,smoothstep(.05,.45,tr.y));alb=mix(alb,${GOLD},g);met=.8*g;rough=.35;return;}
  float a=smoothstep(.0,.55,tr.y),b=smoothstep(.0,.5,tr.z);
  if(k<2.5){alb=mix(vec3(.30,.33,.40),vec3(.66,.67,.68),a);met=.85;rough=.25;}
  else if(k<3.5){alb=mix(vec3(.05,.30,.13),vec3(.55,.42,.16),b);alb=mix(alb,vec3(.06,.10,.12),a*.6);met=.75;rough=.28;}
  else if(k<4.5){alb=mix(vec3(.025,.03,.035),vec3(.03,.42,.27),b*b);alb=mix(alb,vec3(.40,.28,.14),a*.35);met=.8;rough=.25;}
  else{alb=mix(vec3(.36,.30,.33),vec3(.52,.32,.12),a);alb=mix(alb,vec3(.16,.13,.14),b*.5);met=.75;rough=.28;}
  // the old pictures were lit from beside the camera, with a broad soft light above
  vec3 R=reflect(rd,N),l=normalize(cross(rd,vec3(0.,1.,0.))),o=cross(l,rd);float up=dot(R,o),si=dot(R,-l);
  em=mix(vec3(1.),alb*2.2,met)*(.05+.55*smoothstep(.1,.95,up*.8+si*.45)+.22*smoothstep(.5,1.,-si));}
 float own(){return mix(step(1.5,uA),step(1.5,uB),uMix);}`, { inside: '0.25',
    color: `vec3 a1,e1;float m1,r1;paint(uB,tr,N,rd,alb,met,rough,em);if(uMix<.999){paint(uA,tr,N,rd,a1,m1,r1,e1);alb=mix(a1,alb,uMix);met=mix(m1,met,uMix);rough=mix(r1,rough,uMix);em=mix(e1,em,uMix);}`,
    light: 'normalize(mix(vec3(-.6,.75,.45),-f*.75+u*.75-r*.6,own()))', far: '9.', bound: 'mix(1.65,3.9,own())', fog: '.03', steps: 140, foc: '2.0', ao2: '.4', ao2K: '2.', shK: '6.', shN: '(uB>1.5?14:36)', sh0: '.06', glow: 'vec3(0.)' }),
  { params: [[8, 0, 0, 3.1], [5.5, 0, 0, 3.1], [5.5, 0, 0, 3.6], [5.5, 0, 0, 3.9], [5.5, 0, 0, 4.1], [5.5, 0, 0, 3.7]], params2: [[0, 0, 0, 0], [2.6, 0, 0, 0], [2.6, 0, 0, 0], [2.6, 0, 0, 0], [2.6, 0, 0, 0], [2.6, 0, 0, 0]], scale: .62 });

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
function juliaTour(t) { // the same settings as a chapter's, but at time t of the tour
  const n = JK.length, u = t / SEG, i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f), k = (j) => JK[((i + j) % n + n) % n];
  const cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * e + (2 * a - 5 * b + 4 * c - d) * e * e + (-a + 3 * b - 3 * c + d) * e * e * e), all = (m) => [0, 1, 2, 3].map(j => cr(k(-1)[m][j], k(0)[m][j], k(1)[m][j], k(2)[m][j]));
  const P = all(0), c = all(1), turn = (x, y, a) => { const C = Math.cos(a), S = Math.sin(a), v = c[x]; c[x] = C * v + S * c[y]; c[y] = C * c[y] - S * v; };
  // turning c's imaginary part turns the whole set the same way (J of Rc is R of J c), so the set rolls through the sphere and stays in view
  turn(1, 2, t * .02); turn(2, 3, t * .0146); P[2] = 2; return [P, c];
}
// The chapters share one formula, so each is bent into the next. uK.x lifts space onto the 3-sphere (0: a plain slice of the 4D set, 1: the
// inverse stereographic projection); uK.y splits the 4D point in two, start and seed of the ordinary complex iteration, as Daniel Piker suggested;
// uK.z shifts the point looked at along the diagonal, uK.w brings the light round to the camera.
// uP: sphere offset xyz, offset w, stretch of the lift, camera distance. uQ: the constant c.
const JCH = [ // [uP, uQ, uK]; no settings: the tour
  [[0, 0, 2, 3.3], [.18, .88, .24, .16], [0, 0, 0, 1]],
  [null, null, [1, 0, 0, 0]],
  [[.7, 0, 2.1, 2.3], [.18, .36364, .12122, .60606], [1, 0, -.5, 1]],
  [[0, .4, 2, 3.7], [.18, .36364, .12122, .60606], [1, 1, 0, 1]],
  [[1, 0, 2, 2.5], [.18, .36364, .12122, .60606], [1, 1, -.5, 1]],
];
function juliaDrive(t) {
  const ch = JCH[this.ch], e = this.m, [P, Q] = ch[0] ? ch : juliaTour(t), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * e), k = this.pass.u.uK.value;
  if (this.fp !== this.from) { this.from = this.fp; this.fk = k.toArray(); }
  this.cp = mix(this.fp || P, P); this.cq = mix(this.fq || Q, Q); k.set(...mix(this.fk || ch[2], ch[2])); this.taaMin = this.mix < 1 || !ch[0] ? .2 : 0; // a shape at rest may settle fully
  this.zmin = ch[2][0] && ch[0] ? .75 : .45; this.tzoom = Math.max(this.tzoom, this.zmin); // stay outside the shape
}
export const julia = (c) => new ShaderWorld(c, march(`
 uniform vec4 uK;
 vec4 qs(vec4 a){return vec4(a.x*a.x-dot(a.yzw,a.yzw),2.*a.x*a.yzw);}
 vec3 studio(vec3 d){float g=d.y*.5+.5;vec3 c=mix(vec3(.30,.26,.21),vec3(.50,.52,.58),smoothstep(.15,.95,g));c+=vec3(.20,.19,.17)*pow(max(dot(d,normalize(vec3(-.5,.6,.6))),0.),6.);return c;}
 float de(vec3 p){p+=uK.z;float r2=dot(p,p);vec4 q=mix(vec4(p,0.),vec4(uP.z*p,r2-1.)/(r2+1.),uK.x);
  q.xyz+=uP.x;q.w+=uP.y;
  vec4 z=vec4(q.xy,q.zw*(1.-uK.y)),c=mix(uQ,vec4(q.zw,0.,0.),uK.y);float m=dot(z,z),dr=1.;orb=vec4(1e3);
  for(int i=0;i<20;i++){dr=2.*sqrt(m)*dr+uK.y;z=qs(z)+c;m=dot(z,z);orb=min(orb,vec4(abs(z.xyz),m));if(m>16.)break;}
  return .25*log(max(m,1.0001))*sqrt(m)/dr*.75/mix(1.,uP.z/(1.+r2),uK.x);}`,
  { inside: '.42', sky: 'studio', light: 'normalize(mix(vec3(-.6,.75,.45),-f*.7+u*.8-r*.7,uK.w))', key: 'vec3(2.5,2.35,2.1)', fill: 'vec3(.34,.36,.42)', amb: 'vec3(.22,.21,.20)', spec: 'vec3(4.,3.8,3.5)', rim: 'vec3(.2,.19,.17)', skyK: '2.2', glow: 'vec3(0.)',
    color: `float g=smoothstep(.0,.6,tr.w);alb=mix(vec3(.56,.44,.27),vec3(.66,.64,.60),smoothstep(.35,.9,g)*.55);alb=mix(alb,mix(vec3(.30,.38,.52),vec3(.60,.58,.55),smoothstep(.2,.9,g)),uK.y);met=.88;rough=mix(.14,.24,g);`, far: '16.', fog: '.0', steps: 160, foc: '2.0', relax: '.8', t0: '.05' }),
  { params: JCH.map(k => k[0] || JK[0][0]), params2: JCH.map(k => k[1] || JK[0][1]), scale: .7, uniforms: { uK: { value: new THREE.Vector4(0, 0, 0, 1) } }, set: { drive: juliaDrive } });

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
    { inside: '0.30', env: true, aa: true, envK: '1.2', rim: 'vec3(.1,.09,.07)', color: `alb=mix(vec3(.80,.78,.73),${TURQ}*1.5,smoothstep(-.6,.6,tr.y)*.30);met=0.;rough=.42;float gw=0.;if(tr.x>.5){alb=vec3(1.,.60,.21);met=1.;rough=.30;em=vec3(1.,.60,.21)*.06;gw=.85;}` /* glazed porcelain: a soft sheen instead of a mirror of the busy surround; the joints stay gold */, envTint: 'gw', far: '30.', fog: '.018', steps: 160, shadow: false, foc: "1.9", relax: ".95", aoS: '1.4', aoK: '4.', glow: 'vec3(.30,.55,.55)' }),
    { params: [[0, 0, 0, 4.5], [0, 0, 0, 4.5], [0, 0, 0, 4.7]], scale: .85, spin: .03, uniforms: u });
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
    { params: [[0, 0, 0, 4.4], [0, 0, 0, 4.6], [0, 0, 0, 4.4]], scale: .85, spin: .035, uniforms: u });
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

// Kaleidoscopic IFS, after Knighty: turn, fold by a few mirrors, scale away from a point, turn again, repeat. The settings are Syntopia's own
// presets for Fragmentarium. Noise: the point drifts a little on every round, by an amount that varies slowly through space, so copies that
// would have been identical each grow their own way.
// The mirrors are the octahedron's. S, O: scale, and the point scaled away from. a, A and b, B: the turns before and after the folds, in
// degrees, and their axes. n: strength and fineness of the noise. d: camera distance.
const PLAIN = { S: 2, O: [1, 0, 0] };
const KUNGSGATAN = { S: 1.83332, O: [.99123, 0, .59649], a: -127.501, A: [.42372, -.0678, .33898], b: -71.2512, B: [-.57628, .55932, .44068] };
const SKELETON = { S: 1.72, O: [.68421, .42105, .23684], a: -119.999, A: [.4, .186, .258], b: 29.9988, B: [-.472, 1, -.628] };
// turn: the two turns inside each round slowly swing, by up to so many degrees. grow: they start from nothing, build up, and settle again.
const KIFS = [{ ...SKELETON, n: [0, 3], d: 1.75 }, { ...SKELETON, n: [0, 3], d: 1.8, turn: 24 }, { ...KUNGSGATAN, n: [0, 3.5], d: 2.7 }, { ...KUNGSGATAN, n: [.3, 3.5], d: 2.8 }, { ...PLAIN, n: [0, 2.6], d: 2.7, turn: 42, grow: 1 }];
class Kifs extends ShaderWorld {
  constructor(c) {
    const u = { uR1: { value: new THREE.Matrix3() }, uM: { value: new THREE.Matrix3() }, uT: { value: new THREE.Vector3() }, uNs: { value: new THREE.Vector4() } };
    super(c, march(`uniform mat3 uR1,uM;uniform vec3 uT;uniform vec4 uNs;
 vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
 vec3 drift(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h33(i),h33(i+vec3(1,0,0)),f.x),mix(h33(i+vec3(0,1,0)),h33(i+vec3(1,1,0)),f.x),f.y),mix(mix(h33(i+vec3(0,0,1)),h33(i+vec3(1,0,1)),f.x),mix(h33(i+vec3(0,1,1)),h33(i+vec3(1,1,1)),f.x),f.y),f.z)-.5;}
 float de(vec3 p){vec3 n=uNs.x>0.?drift(p*uNs.y+vec3(7.3,2.1,uNs.z))*uNs.x*uR1:vec3(0.),z=p*uR1+n,t=n-uT;float s=1.;orb=vec4(1e3);
  for(int i=0;i<13;i++){if(z.x+z.y<0.)z.xy=-z.yx;if(z.x+z.z<0.)z.xz=-z.zx;if(z.x<z.y)z.xy=z.yx;if(z.x<z.z)z.xz=z.zx;
   z=z*uM+t;s*=uNs.w;/* the scaling and both turns at once */float r=dot(z,z);if(i<6)orb=min(orb,vec4(abs(z),r));if(r>200.||s>1500.)break;}
  return (length(z)-1.)/s/(1.+uNs.x*uNs.y*1.3);}`,
      { inside: '.25', light: 'normalize(-f*.7+u*.85-r*.75)', key: 'vec3(2.5,2.15,1.65)', fill: 'vec3(.16,.30,.36)', amb: 'vec3(.13,.17,.19)', spec: 'vec3(1.4,1.2,1.)', rim: 'vec3(.3,.28,.25)', skyK: '1.', glow: 'vec3(0.)',
        color: `float g=sqrt(tr.w)/(.35+uNs.w*.35),h=tr.x/(tr.x+tr.z+.02);alb=mix(vec3(.26,.022,.016),vec3(.62,.30,.17),smoothstep(.12,.42,g));alb=mix(alb,vec3(.66,.56,.40),smoothstep(.36,.75,g));alb=mix(alb,vec3(.10,.20,.17),smoothstep(.62,.95,h)*.7);alb*=.45+.55*smoothstep(.0,.6,ao);met=0.;rough=.5;`,
        far: '9.', bound: '4.5', fog: '.02', steps: 170, foc: '2.0', relax: '.85', ao2: '.3', ao2K: '1.8', shN: 30, sh0: '.01' }),
      { params: KIFS.map(k => [0, 0, 0, k.d]), scale: .66, spin: .035, uniforms: u, set: { taaMin: .2 } });
    const q = (a, A) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...(A || [1, 1, 1])).normalize(), (a || 0) * Math.PI / 180);
    this.L = KIFS.map(k => ({ q1: q(k.a, k.A), q2: q(k.b, k.B), O: new THREE.Vector4(...k.O, k.S), n: new THREE.Vector2(...k.n), turn: k.turn, grow: k.grow })); this.now = this.copy(this.L[0]); this.old = this.copy(this.L[0]); this.T0 = 0;
  }
  copy(k) { return { q1: k.q1.clone(), q2: k.q2.clone(), O: k.O.clone(), n: k.n.clone() }; }
  setChapter(i) { if (i !== this.ch) { this.old = this.copy(this.now); this.T0 = this.time; } super.setChapter(i); }
  swing(q, k, p) { // a turn, turned a little further about an axis that itself wanders. It leaves from the plain turn, at rest
    const t = Math.max(0, this.time - this.T0 - 1.5), a = k.grow ? (1 - Math.cos(t * .11)) / 2 : Math.sin(t * .16 + p) - Math.sin(p) * Math.exp(-t * .3), X = new THREE.Vector3(Math.sin(t * .053 + p), Math.cos(t * .041 + p * 2), Math.sin(t * .067 + 1 + p)).normalize();
    return q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, a * k.turn * Math.PI / 180));
  }
  render(target) {
    let k = this.L[this.ch]; if (k.turn) k = { ...k, q1: this.swing(k.q1, k, 0), q2: this.swing(k.q2, k, 2.1) };
    const o = this.old, w = this.now, e = this.m, u = this.pass.u, M = new THREE.Matrix4(), A = new THREE.Matrix3();
    w.q1.slerpQuaternions(o.q1, k.q1, e); w.q2.slerpQuaternions(o.q2, k.q2, e); w.O.lerpVectors(o.O, k.O, e); w.n.lerpVectors(o.n, k.n, e); const S = w.O.w;
    // a round is fold, scale, turn 2, turn 1. In the shader a vector stands left of its matrix, which undoes the transpose
    A.setFromMatrix4(M.makeRotationFromQuaternion(w.q1.clone().multiply(w.q2))); u.uT.value.set(w.O.x, w.O.y, w.O.z).multiplyScalar(S - 1).applyMatrix3(A); u.uM.value.copy(A).multiplyScalar(S).transpose();
    u.uR1.value.setFromMatrix4(M.makeRotationFromQuaternion(w.q1)).transpose(); u.uNs.value.set(w.n.x, w.n.y, this.time * .045, S); /* the noise itself drifts, so the shape never quite stands still */ super.render(target);
  }
}
export const kifs = (c) => new Kifs(c);

// Pseudo-Kleinian, after Theli-at and Knighty: a Mandelbox at scale one (fold into a box, invert in a sphere, shift), and after a few rounds a simple
// shape: a plane, or a Menger sponge. One is inside it, so the camera glides round its place and looks about, and scrolling narrows the view.
// k: 0 plane, 1 sponge (mn rounds, scale ms, centre M). mi: rounds. S: size of the sphere. B: the box. C: the shift. O, e: where the shape sits, its
// thickness. rx: how boldly the rays step (bumpy places need care). sn: steps of the shadow. eye, to, up, fov: the view. go: how far the eye travels by itself, pan: how much it glances about. lt: the lamp, from the eye, and its strength. ma: metal, roughness, how fast the lamp fades, veins; vn: their colour. dC, dB, dS, dO, dm: how far the settings swing. pal: three colours of the surface, then the mist low and high.
const PK = [
  { k: 1, mi: 6, rx: 1.3, sn: 12, S: 1.2596, B: [1.1739, 1.137, 1.2034], C: [0, .3386, -.3824], O: [0, .7185, .1552], mn: 3, ms: 3, eye: [0, 3.4943, .358], to: [0, 3.338, 1.3457], up: [0, 0, 1], fov: .7, go: .10, pan: .4, dC: [0, -.007, .056], dB: [-.059, .175, -.057], dS: .026, dO: -.007, dm: .166,
    fog: .15, lt: [-.6, .6, -.3, 1.6], ma: [.85, .2, .25, 0],
    pal: [[.84, .25, .09], [.34, .44, .60], [.86, .88, .92], [.01, .006, .02], [.09, .055, .125]] }, // no shift sideways, so it is a mirror image of itself, and the eye starts on the axis
  { k: 1, mi: 6, sn: 12, S: .9757, B: [1.6875, .8479, 1.0612], C: [-.3906, -.3864, .501], O: [-.1221, -.4562, .2526], mn: 1, ms: 1.949, M: [.8417, 1.3805, 1.141], eye: [-.41, 1.308, -.088], to: [.103, 2.166, -.072], up: [0, 0, 1], fov: .7, go: .25, dC: [.042, .048, -.054], dB: [.036, .024, -.03], dS: .06, dO: .1,
    pal: [[.10, .36, .20], [.66, .10, .42], [.96, .66, .18], [.05, .03, .10], [.36, .26, .44]] },
  { k: 1, mi: 8, rx: 1.1, sn: 12, S: 1.15, B: [1.67796, 1.20336, 1], C: [-.406, 0, 0], O: [.12844, .05504, .09172], mn: 2, eye: [-.619777, -.321106, .607603], to: [5.29611, 3.74761, -6.10836], up: [-.712915, .670765, -.204515], fov: .4, go: .12, dC: [.379, -.369, .003], dB: [-.104, .11, .014], dS: -.028, dO: .36, dm: -.297,
    pal: [[.46, .06, .05], [.62, .24, .20], [.66, .54, .46], [.02, .07, .09], [.10, .27, .31]] }, // two more rounds and a larger sphere than the preset
  { k: 1, mi: 6, rx: 1.5, sn: 12, S: 1, B: [1.71186, .77966, 1.25424], C: [-.01504, -.61656, 1.84964], O: [.01836, -.12844, .75228], mn: 3, ms: 3.08572, M: [1.73738, 2, 1.45454], eye: [-6.2, -3.817, 5.627], to: [-1.779, -10.458, 5.424], up: [-.031708, -.0271639, .999128], fov: .4, go: .12, dC: [-.074, .053, .01], dB: [.009, -.013, -.005], dS: .036, dO: .076, dm: .081,
    pal: [[.58, .38, .18], [.40, .38, .33], [.62, .60, .53], [.13, .11, .08], [.52, .44, .31]] },
  { k: 1, mi: 11, rx: 1.6, sn: 12, S: 1.06348, B: [1.0084, 1, 1.0084], C: [1.97016, -.02984, -.1194], O: [.36364, .2182, -2], e: .00262, mn: 3, M: [1.15998, 1.22, 1.12], eye: [-.949, -1.748, -1.498], to: [-.959, -1.741, -1.399], up: [-.354762, .928207, -.112142], fov: .4, go: .12, dC: [.058, -.005, .046], dB: [.025, -.061, .018], dS: .035, dO: -.111, dm: .175,
    pal: [[.55, .30, .12], [.30, .31, .34], [.64, .60, .54], [.03, .035, .05], [.22, .24, .30]] },
];
// the same estimate as in the shader, for keeping the eye clear of the walls. q: { k, mi, mn, S, B, C, O, e, M, ms }
export const pkDe = (q, x, y, z) => {
  let s = 1; const [a, b, c] = q.B, [u, v, w] = q.C, f = (t, h) => 2 * Math.min(h, Math.max(-h, t)) - t;
  for (let i = 0; i < q.mi; i++) { x = f(x, a); y = f(y, b); z = f(z, c); const k = Math.max(q.S / (x * x + y * y + z * z), 1); x = x * k + u; y = y * k + v; z = z * k + w; s *= k; }
  if (!q.k) return Math.abs(.5 * Math.abs(z - q.O[2]) / s - (q.e || 0));
  const M = q.M || [1, 1, 1], m = q.ms || 3; let g = 1, p = [x - q.O[0], y - q.O[1], z - q.O[2]]; const srt = (h) => { p = p.map(Math.abs).sort((i, j) => j - i); p[2] = Math.abs(p[2] - h) + h; }; srt(1 / 3);
  for (let i = 0; i < (q.mn || 0) && p[0] * p[0] + p[1] * p[1] + p[2] * p[2] <= 100; i++) { p = p.map((t, j) => m * t + M[j] * (1 - m)); srt(M[2] / 3); g *= m; }
  return Math.abs(.5 * Math.abs((p[0] - M[0]) / g) / s - (q.e || 0));
};
class PseudoKleinian extends ShaderWorld {
  constructor(c) {
    const v = (n) => ({ value: n === 4 ? new THREE.Vector4() : new THREE.Vector3() }), u = { uKi: v(4), uBx: v(), uSh: v(), uO: v(4), uMn: v(4), uE: v(), uX: v(), uY: v(), uZ: v(), uFoc: { value: 2 }, uMist: { value: 0 }, uFog: { value: .17 }, uRx: { value: 1 }, uSn: { value: 20 }, uLt: v(4), uMa: v(4), uVn: v(), uPal: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) } };
    super(c, march(`uniform vec4 uKi,uO,uMn;uniform vec3 uBx,uSh,uE,uX,uY,uZ,uPal[5];uniform float uFoc,uFog,uMist,uRx,uSn;uniform vec4 uLt,uMa;uniform vec3 uVn;
 vec3 mist(vec3 d){return mix(uPal[3],uPal[4],smoothstep(-.7,.9,dot(d,uY)));}
 vec3 srt(vec3 z){z=abs(z);float a=max(z.x,max(z.y,z.z)),b=min(z.x,min(z.y,z.z));return vec3(a,z.x+z.y+z.z-a-b,b);}
 float menger(vec3 z,float s){float w=1.,m=uMn.w,q=uMn.z/3.;vec3 o=uMn.xyz*(1.-m);z=srt(z);z.z=abs(z.z-1./3.)+1./3.;
  for(int i=0;i<6;i++){if(float(i)>=uKi.z||dot(z,z)>100.||w*s>2500.)break;z=srt(m*z+o);z.z=abs(z.z-q)+q;w*=m;}
  return (z.x-uMn.x)/w;}
 float de(vec3 p){float s=1.;int n=int(uKi.y);
  for(int i=0;i<12;i++){if(i>=n)break;p=2.*clamp(p,-uBx,uBx)-p;float k=max(uKi.w/dot(p,p),1.);p=p*k+uSh;s*=k;}
  float d=uKi.x<.5?p.z-uO.z:menger(p-uO.xyz,s);return abs(.5*abs(d)/s-uO.w);}
 vec4 trap(vec3 p){vec4 o=vec4(1e3);for(int i=0;i<12;i++){if(float(i)>=uKi.y)break;p=2.*clamp(p,-uBx,uBx)-p;float r2=dot(p,p);p=p*max(uKi.w/r2,1.)+uSh;o=min(o,vec4(abs(p),r2));}return o;}`,
      { sky: 'mist', cam: 'vec3 ro=uE;f=uX*f.x+uY*f.y+uZ*f.z;r=normalize(cross(f,uY));u=cross(r,f);', foc: 'uFoc', light: 'normalize(ro+uX*uLt.x+uY*uLt.y+uZ*uLt.z-p)', key: '(vec3(2.8,2.55,2.2)*uLt.w/(.6+t*t*uMa.z))', fill: '(uPal[4]*.8)', amb: '(uPal[4]*1.25)', spec: 'vec3(2.4,2.3,2.1)', rim: '(uPal[4]*.8)', skyK: '1.8', glow: false,
        color: `tr=trap(p);float g=smoothstep(.0,1.1,tr.w);alb=mix(uPal[0],uPal[1],smoothstep(.05,.45,g));alb=mix(alb,uPal[2],smoothstep(.55,1.,g));alb=mix(alb,uVn,uMa.w*smoothstep(.10,.02,tr.y));met=uMa.x;rough=uMa.y;`,
        far: 'min(14.,2.4/(uFog+uMist))', fog: '(uFog+uMist)', steps: 110, px: '2.1', relax: 'uRx', aoS: '.8', aoK: '6.', shN: 'int(uSn)', sh0: '.01', shK: '20.', shS: 'clamp(d*1.6,uSn<15.?.03:.01,.3)*(.75+.5*h21(gl_FragCoord.xy+uJit*61.7+float(i)))', shMax: 'min(2.5,length(ro+uX*uLt.x+uY*uLt.y+uZ*uLt.z-p))' }),
      { params: PK.map(() => [0, 0, 0, 1]), scale: .66, spin: 0, uniforms: u, set: { yaw: 0, tyaw: 0, pitch: 0, tpitch: 0, zmin: .4, zmax: 1.4, taaMin: .12, at: -1 } });
    this.L = PK.map(k => { const z = new THREE.Vector3(...k.eye).sub(new THREE.Vector3(...k.to)).normalize(), x = new THREE.Vector3(...k.up).cross(z).normalize(); return { ...k, X: x, Y: z.clone().cross(x), Z: z }; });
    this.pal = this.L[0].pal.map(c => new THREE.Vector3(...c));
  }
  drag(dx, dy) { this.tyaw += dx * 1.5 * this.zoom; this.tpitch = Math.min(1.35, Math.max(-1.35, this.tpitch - dy * this.zoom)); this.held = 2; } // from within, the hand moves the surroundings
  setChapter(i) { if (i !== this.ch) { this.from = this.at; this.pal0 = this.pal.map(c => c.clone()); } super.setChapter(i); }
  arrive(i) { // a place, at its starting settings
    const k = this.L[i], u = this.pass.u; this.at = i; this.q = { ...k, B: [...k.B], C: [...k.C], O: [...k.O] }; this.T = this.W = 0; this.eye = [...k.eye]; this.vel = [0, 0, 0]; this.fresh = true;
    u.uRx.value = k.rx || 1; u.uLt.value.set(...(k.lt || [-.25, .35, 0, 1])); u.uMa.value.set(...(k.ma || [.35, .3, .35, 0])); u.uVn.value.set(...(k.vn || [1, 1, 1])); u.uSn.value = k.sn || 20; u.uFog.value = k.fog || .17; u.uX.value.copy(k.X); u.uY.value.copy(k.Y); u.uZ.value.copy(k.Z);
  }
  tick(dt, enter) {
    super.tick(dt, enter); if (this.at < 0) this.arrive(this.ch); dt = Math.min(dt, .05); const q = this.q, k = this.L[this.at], t = this.T += dt, sw = (w) => Math.sin(t * w * 1.7); // starts from rest at zero
    // the settings swing slowly, each at its own pace, so the shape never quite repeats
    for (let j = 0; j < 3; j++) { q.C[j] = k.C[j] + k.dC[j] * sw([.061, .047, .073][j]); q.B[j] = k.B[j] + k.dB[j] * sw([.053, .067, .041][j]); } q.S = k.S + k.dS * sw(.037); q.O[2] = k.O[2] + k.dO * sw(.057); if (k.k) q.ms = (k.ms || 3) + (k.dm || 0) * sw(.044);
    // the eye travels while the mouse is left alone, and eases to a stop when it is used
    const mv = this.ptr.distanceTo(this.lp0 ||= this.ptr.clone()); this.lp0.copy(this.ptr); this.rest = mv > .0005 || this.held ? 0 : (this.rest || 0) + dt; this.pace = damp(this.pace || 0, this.rest > .8 ? 1 : 0, this.rest > .8 ? .9 : 3, dt); this.W += dt * this.pace;
    const w = this.W, x = k.go * Math.sin(w * .13), y = k.go * .5 * Math.sin(w * .097), z = -k.go * Math.sin(w * .071) * 1.2, e = this.eye, v = this.vel, de = (a, b, c) => pkDe(q, a, b, c), c = de(...e), h = .004, room = .045;
    const g = [de(e[0] + h, e[1], e[2]) - de(e[0] - h, e[1], e[2]), de(e[0], e[1] + h, e[2]) - de(e[0], e[1] - h, e[2]), de(e[0], e[1], e[2] + h) - de(e[0], e[1], e[2] - h)], gl = Math.hypot(...g) || 1, push = Math.max(0, 1 - c / room) * .22, on = 1 - Math.exp(-dt * 2.5);
    const X = k.X.toArray(), Y = k.Y.toArray(), Z = k.Z.toArray(); for (let j = 0; j < 3; j++) v[j] += ((k.eye[j] + X[j] * x + Y[j] * y + Z[j] * z - e[j]) * .7 + g[j] / gl * push - v[j]) * on;
    const sp = Math.hypot(...v), f = Math.min(1, Math.max(c, .004) * 1.2 / (sp || 1)); for (let j = 0; j < 3; j++) { v[j] *= f; e[j] += v[j] * dt; } // never faster than the free space allows
    const d = [0, 1, 2].map(j => e[j] - k.eye[j]), dot = (A) => d[0] * A[0] + d[1] * A[1] + d[2] * A[2], far = Math.max(.5, 1.1 + dot(Z)); // it keeps an eye on what it first looked at, and glances about
    this.ay = Math.atan(dot(X) / far) * .7 + .30 * (k.pan ?? 1) * Math.sin(w * .083); this.ap = Math.atan(dot(Y) / far) * .7 + .12 * (k.pan ?? 1) * Math.sin(w * .059);
  }
  render(target) { // on the way from one place to the next the mist closes, and the place is changed behind it
    const u = this.pass.u, w = this.mix, i = w < .5 && this.from >= 0 ? this.from : this.ch;
    if (i !== this.at) { this.arrive(i); if (w < 1) this.yaw = this.tyaw = this.pitch = this.tpitch = this.ay = this.ap = 0; }
    const q = this.q; u.uKi.value.set(q.k, q.mi, q.mn || 0, q.S); u.uBx.value.set(...q.B); u.uSh.value.set(...q.C); u.uO.value.set(...q.O, q.e || 0); u.uMn.value.set(...(q.M || [1, 1, 1]), q.ms || 3); u.uE.value.set(...this.eye);
    this.pal.forEach((c, j) => { c.set(...this.L[this.ch].pal[j]); if (w < 1 && this.pal0) c.lerpVectors(this.pal0[j], c.clone(), this.m); u.uPal.value[j].copy(c); });
    u.uMist.value = w < 1 ? 14 * Math.sin(Math.PI * w) ** 4 : 0; u.uFoc.value = 1 / q.fov / this.zoom;
    const y = this.yaw, p = this.pitch; this.yaw += this.ay || 0; this.pitch += this.ap || 0; super.render(target); this.yaw = y; this.pitch = p;
  }
}
export const kleinian = (c) => new PseudoKleinian(c);
