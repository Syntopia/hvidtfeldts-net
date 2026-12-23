import { INSIDE } from '../glsl.js';
import * as THREE from 'three';
import { NOISE } from '../glsl.js';
import { Pass, damp, clamp, lerp, ease, rt } from '../util.js';
// Temporal anti-aliasing for the marched worlds. Each frame the rays shift by a different fraction of a pixel, and the frame is blended
// into a history: a slow-moving view keeps more history and converges on a clean many-sample image; while the view moves fast the history
// is held to the colours around each pixel in the new frame, so nothing trails behind.
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const TAA = `varying vec2 vUv;uniform sampler2D tC,tH;uniform vec2 px;uniform float a,k;
void main(){vec3 c=texture2D(tC,vUv).rgb,mn=c,mx=c;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 s=texture2D(tC,vUv+vec2(i,j)*px).rgb;mn=min(mn,s);mx=max(mx,s);}
 vec3 h=texture2D(tH,vUv).rgb;h=mix(h,clamp(h,mn,mx),k);gl_FragColor=vec4(mix(h,c,a),1.);}`;
const COPY = `varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}`;
let taaPass, copyPass;
export const AA = { taa: true }; // switched from the quality menu (the q readout, bottom right)
// Every world shares the same hands: an orbit, a distance, a chapter that blends into the next.
export class World {
  constructor(ctx) { this.ctx = ctx; this.r = ctx.renderer; this.yaw = this.tyaw = .5; this.pitch = this.tpitch = .25; this.zoom = this.tzoom = 1; this.ptr = new THREE.Vector2(); this.sp = new THREE.Vector2(); this.ch = this.prev = 0; this.mix = 1; this.enter = 0; this.time = 0; this.spin = .05; this.scale = 1; this.down = false; }
  setChapter(i) { if (i === this.ch) return; this.prev = this.ch; this.ch = i; this.mix = 0; }
  drag(dx, dy) { this.tyaw -= dx * 3.2; this.tpitch = clamp(this.tpitch + dy * 2.2, -1.35, 1.35); this.held = 2; }
  wheel(d) { this.tzoom = clamp(this.tzoom * Math.exp(d * .0011), this.zmin || .45, this.zmax || 1.7); }
  click() { }
  resize(w, h) { this.w = w; this.h = h; }
  tick(dt, enter) { this.time += dt; this.held = Math.max(0, (this.held || 0) - dt); if (!this.held) this.tyaw += dt * this.spin; this.yaw = damp(this.yaw, this.tyaw, 6, dt); this.pitch = damp(this.pitch, this.tpitch, 6, dt); this.zoom = damp(this.zoom, this.tzoom, 5, dt); this.sp.lerp(this.ptr, 1 - Math.exp(-4 * dt)); this.mix = Math.min(1, this.mix + dt / 2.4); this.enter = enter; }
  get m() { return ease(this.mix); }
  dispose() { }
}
export class ShaderWorld extends World {
  constructor(ctx, frag, o = {}) {
    super(ctx); this.P = o.params || [[0, 0, 0, 0]]; this.Q = o.params2 || this.P.map(() => [0, 0, 0, 0]); this.scale = o.scale ?? 1; this.spin = o.spin ?? .05; Object.assign(this, o.set || {});
    this.cp = [...this.P[0]]; this.cq = [...this.Q[0]]; this.taa = o.taa ?? frag.includes('gl_FragCoord.xy+uJit'); this.fi = 0;
    this.pass = new Pass(frag, { uTime: { value: 0 }, uRes: { value: new THREE.Vector2() }, uOrb: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector4() }, uQ: { value: new THREE.Vector4() }, uPtr: { value: this.sp }, uJit: { value: new THREE.Vector2() }, uEnter: { value: 0 }, uMix: { value: 1 }, uA: { value: 0 }, uB: { value: 0 }, uEnv: { value: ctx.cube || null }, uIn: { value: ctx.inside?.map || null }, uInD: { value: ctx.inside?.data || null }, uF: { value: ctx.inside?.F || [] }, ...(o.uniforms || {}) });
  }
  setChapter(i) { if (i === this.ch) return; this.fp = [...this.cp]; this.fq = [...this.cq]; super.setChapter(i); }
  render(target) {
    const u = this.pass.u, e = this.m; if (this.fp) for (let k = 0; k < 4; k++) { this.cp[k] = lerp(this.fp[k], this.P[this.ch][k], e); this.cq[k] = lerp(this.fq[k], this.Q[this.ch][k], e); }
    if (this.drive) this.drive(this.time); // a world may move its own parameters over time
    u.uTime.value = this.time; u.uRes.value.set(target.width, target.height); u.uOrb.value.set(this.yaw, this.pitch, this.zoom); u.uP.value.set(...this.cp); u.uQ.value.set(...this.cq); u.uEnter.value = this.enter; u.uMix.value = e; u.uA.value = this.prev; u.uB.value = this.ch;
    if (this.clip) { // seen through an opening: only that part is worked out. It moves too fast there for earlier frames to help
      const [x0, y0, x1, y1] = this.clip, W = target.width, H = target.height; u.uJit.value.set(0, 0);
      target.scissor.set(Math.floor(x0 * W), Math.floor(y0 * H), Math.ceil((x1 - x0) * W) + 1, Math.ceil((y1 - y0) * H) + 1); target.scissorTest = true; this.pass.render(this.r, target); target.scissorTest = false; this.fresh = true; return; }
    if (!this.taa || !AA.taa) { this.pass.render(this.r, target); this.fresh = true; return; }
    const w = target.width, h = target.height, r = this.r;
    if (!this.hA || this.hA.width !== w || this.hA.height !== h) { this.freeTaa(); this.hA = rt(w, h); this.hB = rt(w, h); this.cur = rt(w, h); this.fresh = true; }
    const now = performance.now(); if (now - (this.lastR || 0) > 1000) this.fresh = true; this.lastR = now; // back after a pause: the old history is stale
    this.fi = this.fi % 16 + 1; u.uJit.value.set(halton(this.fi, 2) - .5, halton(this.fi, 3) - .5); this.pass.render(r, this.cur);
    // how far the picture moved since the last frame, in pixels, from the turn, tilt, zoom and the fly-in
    const shift = (Math.abs(this.yaw - (this.ly ?? this.yaw)) + Math.abs(this.pitch - (this.lp ?? this.pitch)) + Math.abs(Math.log(this.zoom / (this.lz ?? this.zoom))) + Math.abs(this.enter - (this.le ?? this.enter)) * 2) * h * .6;
    this.ly = this.yaw; this.lp = this.pitch; this.lz = this.zoom; this.le = this.enter;
    taaPass ||= new Pass(TAA, { tC: { value: null }, tH: { value: null }, px: { value: new THREE.Vector2() }, a: { value: 1 }, k: { value: 0 } });
    copyPass ||= new Pass(COPY, { t: { value: null } });
    const t = taaPass.u; t.tC.value = this.cur.texture; t.tH.value = this.hA.texture; t.px.value.set(1 / w, 1 / h);
    // still: a running average over up to 32 frames, so the picture settles; moving: a fixed share of history, more the faster it moves.
    // A world whose shape keeps changing by itself (taaMin) never averages over more frames than that allows.
    const am = this.fresh ? 1 : Math.max(shift < .03 ? 1 / 32 : clamp(.1 + shift * .6, .1, 1), this.taaMin || 0); this.n = this.fresh ? 1 : Math.min((this.n || 1) + 1, Math.round(1 / am));
    t.a.value = 1 / this.n; t.k.value = this.fresh ? 0 : clamp((shift - .25) / 1.2, 0, 1); this.fresh = false;
    taaPass.render(r, this.hB); copyPass.u.t.value = this.hB.texture; copyPass.render(r, target); [this.hA, this.hB] = [this.hB, this.hA];
  }
  freeTaa() { for (const k of ['hA', 'hB', 'cur']) { this[k]?.dispose(); this[k] = null; } }
  dispose() { this.freeTaa(); super.dispose();
  }
}
export const HEAD = `varying vec2 vUv;uniform float uTime,uEnter,uMix,uA,uB;uniform vec2 uRes,uPtr,uJit;uniform vec3 uOrb;uniform vec4 uP,uQ;${NOISE}
vec2 seat(vec2 uv){float a=uRes.x/uRes.y;uv.x+=.24*smoothstep(1.25,1.65,a)*uEnter;uv.y-=.34*(1.-smoothstep(.65,1.,a))*uEnter;return uv*mix(2.1,1.,smoothstep(.45,1.15,a));} // leave room for the text
vec3 sky(vec3 d){float g=d.y*.5+.5;vec3 c=mix(vec3(.004,.016,.024),vec3(.018,.078,.100),g*g);c+=vec3(.30,.20,.09)*pow(max(dot(d,normalize(vec3(-.6,.5,.6))),0.),5.)*.35;c+=vec3(.02,.10,.11)*pow(max(dot(d,normalize(vec3(.8,.1,-.5))),0.),3.)*.5;return c;}
`;
// Distance-estimated rendering, after the method the fractal community settled on:
// march by the estimate, take the normal from its gradient, colour by orbit trap.
export const march = (de, o = {}) => `${HEAD}
vec4 orb;${o.inside ? `${INSIDE}vec3 envc(vec3 r,float k){return inside(r,3.2+k*6.);}` : o.env ? `uniform samplerCube uEnv;vec3 envc(vec3 r,float k){return textureLod(uEnv,r,1.6+k*6.).rgb;}` : ''}
${de}
vec3 nrm(vec3 p,float e){vec2 k=vec2(1.,-1.)*e;return normalize(k.xyy*de(p+k.xyy)+k.yyx*de(p+k.yyx)+k.yxy*de(p+k.yxy)+k.xxx*de(p+k.xxx));}
float shade(vec3 p,vec3 l,float mx){float r=1.,t=${o.sh0 || '.02'};for(int i=0;i<${o.shN || 22};i++){float d=de(p+l*t);r=min(r,${o.shK || '10.'}*d/t);t+=${o.shS || 'clamp(d,.008,.22)'};if(r<.01||t>mx)break;}return clamp(r,0.,1.);}
void main(){
  vec2 uv=seat(((gl_FragCoord.xy+uJit)*2.-uRes)/uRes.y);
  float cy=cos(uOrb.x),sy=sin(uOrb.x),cp=cos(uOrb.y),sp=sin(uOrb.y);
  vec3 f=-vec3(sy*cp,sp,cy*cp);vec3 r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
  float en=1.-uEnter;en=en*en;
  ${o.cam || 'vec3 ro=-f*uP.w*uOrb.z*(1.+en*1.6);'}
  vec3 rd=normalize(f*${o.foc || '1.9'}+r*uv.x+u*uv.y);
  float t=${o.t0 || '0.'},d=0.,far=${o.far || '14.'};float px=1.1/uRes.y/${o.foc || '1.9'}*${o.px || '1.4'};int n=0;bool hit=false;float gl=0.;
  ${o.bound ? `{float b=dot(ro,rd),c=dot(ro,ro)-${o.bound};float h=b*b-c;if(h<0.){t=far+1.;}else{t=max(t,-b-sqrt(h));far=min(far,-b+sqrt(h));}}` : ''}
  t+=h21(gl_FragCoord.xy+uJit*61.7)*.01;
  ${o.aa ? `float br=1e9,bt=0.;` : ''}
  for(int i=0;i<${o.steps || 120};i++){if(t>far)break;d=de(ro+rd*t);${o.glow === false ? '' : 'gl+=exp(-d*14.);'}${o.aa ? 'float q=d/(px*t);if(q<br){br=q;bt=t;}if(d<px*t*.3)' : 'if(d<px*t)'}{hit=true;break;}t+=d*${o.relax || '.92'};n=i;}
  // anti-aliasing: a ray that passes close to a surface without touching it still takes some of its colour
  float cov=1.;${o.aa ? 'if(!hit){cov=1.-smoothstep(.3,1.7,br);if(cov>0.){t=bt;hit=true;}}' : ''}
  vec3 bg=${o.inside ? `${o.sky || 'sky'}(rd)*.4+inside(rd,.6)*${o.inside}*(.35+.65*smoothstep(-.9,.6,rd.y))` : `${o.sky || 'sky'}(rd)`}; /* inside: the world is seen within its own sphere */vec3 col=bg;
  if(hit){
    vec3 p=ro+rd*t;float e=max(px*t*${o.aa ? '.5' : '1.'},.0002);de(p);vec4 tr=orb;vec3 N=nrm(p,e);if(dot(N,rd)>0.)N=normalize(N-dot(N,rd)*rd*1.02);
    float ao=0.,w=1.;for(int i=1;i<=5;i++){float h=.012*float(i*i)*${o.aoS || '1.'};ao+=(h-de(p+N*h))*w;w*=.55;}ao=clamp(1.-ao*${o.aoK || '9.'},0.,1.);ao*=ao;
    ${o.ao2 ? `{/* far-reaching occlusion: how much of each longer step along the normal is still blocked, so hollows darken too */float a2=0.,w2=1.,ws=0.;for(int i=1;i<=6;i++){float h=${o.ao2}*float(i)/6.;a2+=clamp((h-de(p+N*h))/h,0.,1.)*w2;ws+=w2;w2*=.85;}ao*=pow(clamp(1.-a2/ws,0.,1.),${o.ao2K || '1.5'});}` : ''}
    vec3 L=${o.light || 'normalize(vec3(-.6,.75,.45))'},L2=normalize(vec3(.8,.15,-.5));
    float sh=${o.shadow === false ? '1.' : `dot(N,L)<=0.?0.:shade(p+N*e*3.,L,${o.shMax || '2.5'})`};
    vec3 alb;float met=0.,rough=.3;vec3 em=vec3(0.);
    ${o.color}
    float nl=max(dot(N,L),0.);vec3 H=normalize(L-rd);float sp2=pow(max(dot(N,H),0.),mix(90.,12.,rough))*mix(2.,.4,rough);
    vec3 F0=mix(vec3(.04),alb,met);float fr=pow(1.-max(dot(N,-rd),0.),5.);
    vec3 R=reflect(rd,N);
    col=alb*(1.-met*.75)*(${o.key || 'vec3(3.3,2.6,1.75)'}*nl*sh+${o.fill || 'vec3(.10,.34,.38)'}*max(dot(N,L2),0.)*ao*1.5+${o.amb || 'vec3(.07,.15,.17)'}*(.6+.4*N.y)*ao*1.5);
    col+=F0*sp2*${o.spec || 'vec3(5.,4.1,2.9)'}*nl*sh*2.;
    ${o.env ? `vec3 er=envc(R,rough);er=mix(er,vec3(dot(er,vec3(.3,.59,.11)))*vec3(1.3,.98,.62),${o.envTint || '0.'});` : ''}
    col+=(F0+(1.-F0)*fr*.6)*(${o.env ? `er*${o.envK || '1.'}` : `${o.sky || 'sky'}(R)*${o.skyK || '4.'}`}+${o.rim || 'vec3(.9,.62,.32)'}*smoothstep(.2,.9,R.y)*.35)*ao;
    ${o.env ? `col+=alb*(1.-met)*envc(N,1.)*${o.envK || '1.'}*.35*ao;float coat=${o.coat || '0.'};col=col*(1.-coat*fr*.5)+coat*(.04+.96*fr)*envc(R,.05)*${o.envK || '1.'}*ao;` : ''}
    col+=em*ao;
    col=mix(col,bg,1.-exp(-pow(t*${o.fog || '.05'},2.)));col=mix(bg,col,cov);
  }
  ${o.glow === false ? '' : `col+=${o.glow || 'vec3(.9,.55,.2)'}*gl*.0016;`}
  gl_FragColor=vec4(max(col,0.)*1.35*(.2+.8*uEnter),1.);
}`;
