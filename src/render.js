import * as THREE from 'three';
import { NOISE, AIR, LEAK } from './glsl.js';
import { Pass, rt } from './util.js';

// ---------------------------------------------------------------- ripples
const SPAN = 30, RES = 512, MAXD = 24;
export class Ripples {
  constructor() {
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.a = rt(RES, RES, o); this.b = rt(RES, RES, o); this.queue = []; this.acc = 0;
    this.pass = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec4 d[${MAXD}];uniform int n;
      void main(){vec2 e=vec2(1./${RES}.,0.);vec4 c=texture2D(t,vUv);
        float l=texture2D(t,vUv+e.xy).r+texture2D(t,vUv-e.xy).r+texture2D(t,vUv+e.yx).r+texture2D(t,vUv-e.yx).r;
        float h=(2.*c.r-c.g+.24*(l-4.*c.r))*.9885;
        vec2 p=(vUv-.5)*${SPAN}.;
        for(int i=0;i<${MAXD};i++){if(i>=n)break;float q=length(p-d[i].xy)/d[i].z;h+=d[i].w*exp(-q*q)*(1.-q*q);}
        float edge=smoothstep(15.,13.5,length(p));
        gl_FragColor=vec4(clamp(h,-.5,.5)*edge,c.r*edge,0.,1.);}`,
      { t: { value: null }, d: { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) }, n: { value: 0 } });
  }
  drop(x, z, r, s) { if (this.queue.length < 200) this.queue.push([x, z, r, s]); }
  step(renderer, dt) {
    this.acc = Math.min(this.acc + dt, .05);
    while (this.acc > 1 / 60) {
      this.acc -= 1 / 60; const k = this.queue.splice(0, MAXD); k.forEach((q, i) => this.pass.u.d.value[i].set(...q)); this.pass.u.n.value = k.length;
      this.pass.u.t.value = this.a.texture; this.pass.render(renderer, this.b);[this.a, this.b] = [this.b, this.a];
    }
  }
}

const WATER = /* glsl */`
varying vec2 vUv;
uniform sampler2D tScene,tDepth,tRefl,tRip,tVol,tText;
uniform mat4 uInvPV,uReflVP;uniform vec3 uCam;uniform vec4 uText;uniform vec2 uTextR;uniform vec2 uTextS,uPageR;uniform vec4 uHot;uniform float uStill;uniform vec4 uVeil;uniform vec4 uCore;uniform float uVol;
${NOISE}${AIR}
vec3 wpos(vec2 uv,float d){vec4 p=uInvPV*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}
float swell(vec2 p){float t=uTime;
  return vn(p*.55+vec2(t*.10,t*.07))*.62+vn(mat2(.8,.6,-.6,.8)*p*1.35-vec2(t*.17,-t*.12))*.36+vn(mat2(.5,-.87,.87,.5)*p*3.4+vec2(-t*.28,t*.31))*.125+vn(p*8.5+vec2(t*.6,-t*.5))*.034;}
void main(){
  vec3 far=wpos(vUv,1.);vec3 rd=normalize(far-uCam);
  float dz=texture2D(tDepth,vUv).r;vec3 sp=wpos(vUv,dz);float ds=length(sp-uCam);
  vec3 col=texture2D(tScene,vUv).rgb;
  float tw=rd.y<0.?-uCam.y/rd.y:1e5;
  if(tw<ds&&tw<60.){
    vec3 P=uCam+rd*tw;
    float e=.02+tw*.0022,k=uStill/(1.+tw*.028);
    float s0=swell(P.xz);vec2 g=vec2(swell(P.xz+vec2(e,0.))-s0,swell(P.xz+vec2(0.,e))-s0)/e*.052*k;
    vec2 ru=P.xz/${SPAN}.+.5,re=vec2(1./${RES}.,0.);
    if(ru.x>0.&&ru.y>0.&&ru.x<1.&&ru.y<1.){vec2 rg=vec2(texture2D(tRip,ru+re.xy).r-texture2D(tRip,ru-re.xy).r,texture2D(tRip,ru+re.yx).r-texture2D(tRip,ru-re.yx).r);g+=rg*4.2/(1.+tw*.04);}
    vec3 N=normalize(vec3(-g.x,1.,-g.y));
    float thick=ds-tw;
    // mirror world
    vec3 R=reflect(rd,N);R.y=abs(R.y);
    vec4 rc=uReflVP*vec4(P+vec3(N.x,0.,N.z)*(1.2+tw*.22),1.);vec2 ruv=rc.xy/rc.w*.5+.5;
    vec3 refl=texture2D(tRefl,clamp(ruv,.002,.998)).rgb;
    float F=.02+.98*pow(1.-max(dot(-rd,N),0.),5.);F=clamp(F*1.25+.035,0.,1.);
    // what lies below
    vec2 off=N.xz*min(thick,1.5)*.35/(1.+tw*.12);vec2 uv2=clamp(vUv+vec2(dot(off,uTextR),dot(off,vec2(uTextR.y,-uTextR.x))),.001,.999);
    vec3 q=wpos(uv2,texture2D(tDepth,uv2).r);float below=step(q.y,.0);vec2 uvr=mix(vUv,uv2,below);
    float th=mix(thick,length(q-uCam)-tw,below);
    vec3 absb=exp(-th*vec3(1.35,.52,.47));
    // the structure on its way down: the water round it thickens, reds first, until nothing of it is left to see
    float vl=uVeil.w*(1.-smoothstep(3.,3.8,length(mix(sp,q,below)-uVeil.xyz)));absb*=exp(-vl*vec3(5.,3.4,2.6))*(1.-vl*vl*vl);
    vec3 under=texture2D(tScene,uvr).rgb*absb*.9;
    float ck=cookie(P);
    under+=vec3(.0010,.0085,.0110)*(1.-absb.g)*(.5+2.6*ck);
    vec3 cv=uCore.xyz-P;float cd=dot(cv,cv);
    under+=vec3(.030,.017,.006)*uCore.w*.6*(1.+10.*uVeil.w*(1.-uVeil.w))/(cd*.30+1.); // its light follows it down, and is the last thing to go
    // the About page, written in light under the surface. It comes up from the deep line by line, blurred at first; whatever bends the water bends the words
    if(uText.z>.001){
      vec2 p0=P.xz-uText.xy;float pv=dot(p0,vec2(uPageR.y,-uPageR.x))/uTextS.y+.5;float on=smoothstep(0.,1.,clamp(uText.z*1.7-(1.-pv)*.7,0.,1.));
      vec3 T=refract(rd,N,.752);vec2 tp=p0+T.xz*(mix(1.5,.16,on)/max(-T.y,.2))+N.xz*.16;
      vec2 tl=vec2(dot(tp,uPageR),dot(tp,vec2(uPageR.y,-uPageR.x)))/uTextS+.5;vec2 tdx=dFdx(tl),tdy=dFdy(tl);
      if(tl.x>0.&&tl.y>0.&&tl.x<1.&&tl.y<1.){
        float bl=mix(26.,.8,on);vec4 tx=textureGrad(tText,tl,tdx*bl,tdy*bl),g4=textureLod(tText,tl,4.),g6=textureLod(tText,tl,6.);
        vec2 hl=step(uHot.xy,tl)*step(tl,uHot.zw);float hot=hl.x*hl.y;vec2 ed=smoothstep(vec2(0.),vec2(.05),tl)*smoothstep(vec2(1.),vec2(.95),tl);
        vec2 rim=smoothstep(vec2(0.),vec2(.02),tl)*smoothstep(vec2(1.),vec2(.98),tl);tx*=rim.x*rim.y; /* no reliable gradients on the very edge */vec3 pale=vec3(.66,.84,.88),gold=vec3(1.15,.74,.30)*(1.+.9*hot);float sh=.90+.14*vn(P.xz*1.3+uTime*.22);
        under+=(((pale*tx.r+gold*tx.g)*sh+(vec3(.20,.42,.48)*(g4.r*.10+g6.r*.10)+gold*(g4.g*(.10+.25*hot)+g6.g*.08))*ed.x*ed.y)*on*uText.w);}}
    refl*=mix(vec3(.50,.80,.84),vec3(.86,.97,1.),smoothstep(6.,30.,tw));vec3 w=mix(under,refl,F);
    vec3 H=normalize(uSunDir-rd);float sg=pow(max(dot(N,H),0.),900.);
    w+=uSunCol*sg*ck*1.6/(1.+tw*.05);
    if(uGate.w>.001){vec3 gv=uGate.xyz-P;float gd=dot(gv,gv);under+=uGateC*uGate.w*.075/(gd*.22+1.);
      w+=uGateC*uGate.w*(.05/(gd*.22+1.)+2.2*pow(max(dot(N,normalize(normalize(gv)-rd)),0.),180.)/(gd*.08+1.));}
    // the core's own glitter path: warm sparks on the ripples between the eye and the light
    vec3 cl=normalize(cv);float cg=pow(max(dot(N,normalize(cl-rd)),0.),260.);
    w+=vec3(1.,.60,.26)*uCore.w*cg*1.6/(cd*.06+1.);
    float shore=smoothstep(0.,.10,thick*-rd.y);
    vec3 wet=col*.55;
    col=mix(mix(wet,refl,F*.8),w,shore);
  }
  vec3 vol=texture2D(tVol,vUv).rgb;
  gl_FragColor=vec4(col+vol*uVol,1.);
}`;

const VOL = /* glsl */`
varying vec2 vUv;uniform sampler2D tDepth,tMain;uniform mat4 uInvPV;uniform vec3 uCam;uniform vec4 uCore,uCoreS;
${NOISE}${AIR}${LEAK}
void main(){
  vec4 p=uInvPV*vec4(vec3(vUv,texture2D(tDepth,vUv).r)*2.-1.,1.);vec3 v=p.xyz/p.w-uCam;float d=length(v);vec3 rd=v/d;
  if(rd.y<0.)d=min(d,-uCam.y/rd.y);d=min(d,44.);
  const float N=30.;float dt=d/N;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float a=0.,b2=0.;
  for(float i=0.;i<N;i++){vec3 q=uCam+rd*(i+j)*dt;
    float den=.45+.9*vn3(q*vec3(.28,.42,.28)+vec3(uTime*.06,-uTime*.02,uTime*.04));
    den*=smoothstep(21.,9.,q.y);
    // the edges of leaves comb each beam into fine parallel streaks
    vec2 pl=q.xz-uSunDir.xz/uSunDir.y*q.y;float c=smoothstep(.10,.75,cookie(q))*(.10+2.4*pow(vn(pl*1.5+3.),3.)*(.4+1.2*vn(pl*5.3)));
    a+=c*1.9*den*dt;
    if(q.y<2.2)b2+=exp(-q.y*2.1)*smoothstep(.42,.78,vn3(vec3(q.x*.30+uTime*.05,q.y*.8,q.z*.30-uTime*.035)))*dt*smoothstep(1.,5.,(i+j)*dt);}
  float mu=dot(rd,uSunDir);float g=.45;float ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.25;
  vec3 c=uSunCol*vec3(.80,.97,1.10)*a*ph*.0042+vec3(.12,.46,.62)*a*.0030;c=.55*(1.-exp(-c/.55));
  c+=vec3(.030,.072,.078)*b2*.20;
  // the far air is combed by the canopy: fine streaks fanning out from the hidden sun
  vec3 ex=normalize(cross(uSunDir,vec3(0.,1.,0.))),ey=cross(ex,uSunDir);float an=atan(dot(rd,ex),-dot(rd,ey));
  float st=pow(vn(vec2(an*7.+3.,uTime*.05)),2.)*(.35+1.1*pow(vn(vec2(an*23.,uTime*.08+5.)),2.)+.45*vn(vec2(an*61.,uTime*.11)));
  st=smoothstep(.02,.62,st);st*=smoothstep(-.05,.75,mu)*smoothstep(1.,.93,mu)*(1.-exp(-max(d-7.,0.)*.055))*smoothstep(-.22,.12,rd.y);
  c+=vec3(.56,.80,.86)*st*.60;
  // sheets of light standing in the mist wherever the shell leaves a slit, sampled densest near the core
  vec3 oc=uCam-uCore.xyz;float b=dot(oc,rd);float h=sqrt(max(dot(oc,oc)-b*b,.0004));
  if(uCore.w>0.&&h<7.){float t0=-b,A=atan(-t0/h),B=atan((min(d,60.)-t0)/h),s=0.,g0=0.;const float M=18.;
    for(float i=0.;i<M;i++){float t=h*tan(mix(A,B,(i+j)/M));vec3 q=uCam+rd*(t0+t)-uCore.xyz;float r=length(q);float den=.35+1.3*vn3(q*vec3(1.1,1.5,1.1)+vec3(uTime*.10,-uTime*.07,0.));
      float bl=blades(q);bl*=bl;s+=leakW(q,.42)*den*exp(-r*.22)*bl;g0+=den*exp(-r*.36)*bl;}
    // shadow rays: walk from the core out to this pixel on screen, and count how much of the structure stands in between
    vec2 dl=vUv-uCoreS.xy;float rs=length(dl*vec2(uCoreS.w,1.)),L=1.;
    if(uCoreS.z>.5){float oc2=0.;const float K=24.;
      for(float i=0.;i<K;i++){vec2 su=uCoreS.xy+dl*(i+j)/K;vec4 sp=uInvPV*vec4(vec3(su,textureLod(tDepth,su,0.).r)*2.-1.,1.);float sr=length(sp.xyz/sp.w-uCore.xyz);
        oc2+=step(.66,sr)*step(sr,uLeak.z*1.22);}
      float ob=oc2/K*max(rs/.34,.6);L=mix(1.,1.-smoothstep(.10,.42,ob),uLeak.w*smoothstep(.05,.16,rs));
      c*=mix(1.,.28+.72*L,smoothstep(.95,.25,rs)); // the cool mist dims a little too where the core is hidden
      c+=vec3(1.,.50,.17)*uCore.w*uLeak.w*L*.040*exp(-2.5*rs)*smoothstep(1.1,.5,rs)*smoothstep(.04,.20,rs);}
    float w=(B-A)/M/(h+.22)*smoothstep(7.,4.5,h)*(.25+.75*L);c+=uCore.w*w*(vec3(1.,.66,.36)*s*.20+vec3(1.,.43,.10)*g0*.0100*uLeak.w);
    // and the moving parts in front of it break what is left into rays, as seen from here
    float sh=0.;
    if(uCoreS.z>.5&&rs<.7){
      for(float i=0.;i<14.;i++){vec3 m=textureLod(tMain,uCoreS.xy+dl*(.05+.72*(i+j)/14.),0.).rgb;sh+=smoothstep(.9,2.6,m.r);}
      c+=vec3(1.,.58,.24)*uLeak.w*sh*.024*exp(-5.*rs)*smoothstep(.7,.45,rs);}}
  // the opened sphere pours its world's light into the mist: a glow round the opening, combed into shafts by the petals
  if(uGate.w>.001){vec3 go=uCam-uGate.xyz;float gb=dot(go,rd),gh=sqrt(max(dot(go,go)-gb*gb,.0)+.05);
    float gl=(atan((d+gb)/gh)-atan(gb/gh))/gh;
    vec3 gn=normalize(uGate.xyz-uCore.xyz),gx=normalize(cross(gn,vec3(0.,1.,0.))),gy=cross(gx,gn),gq=uCam+rd*clamp(-gb,0.,d)-uGate.xyz;
    float ga=atan(dot(gq,gy),dot(gq,gx)),gr=pow(.5+.5*cos(ga*5.+uTime*.5),2.)*.8+.9*pow(vn(vec2(ga*6.+20.,uTime*.25)),2.)+.5*pow(vn(vec2(ga*17.+60.,uTime*.4)),2.);
    c+=uGateC*uGate.w*gl*(.011+.080*gr*smoothstep(.30,.8,gh))*smoothstep(.9,3.6,length(go))*(.6+.6*vn3(gq*1.2+uTime*.15));}
  gl_FragColor=vec4(c,1.);
}`;
const BLUR = `varying vec2 vUv;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316;c+=(texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.0702;gl_FragColor=vec4(c,1.);}`;
const DOWN = `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;
vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.));return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c;}
void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;
c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;gl_FragColor=vec4(c,1.);}`;
const UPS = `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float k;
void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*2.;
c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb;gl_FragColor=vec4(c/16.*k,1.);}`;
const FINAL = /* glsl */`
varying vec2 vUv;uniform sampler2D tA,tBloom,tDepth;uniform float uTime,uBloom,uExp,uDof,uFocus,uFade,uGrade,uAspect,uPop,uMip;uniform vec2 uNF;
${NOISE}
float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){
  vec3 c=texture2D(tA,vUv).rgb;
  if(uDof>.01){
    float z=lin(texture2D(tDepth,vUv).r);float coc=clamp(abs(1./uFocus-1./z)*uFocus,0.,1.)*uDof*.011;
    float w=1.;float a0=h21(gl_FragCoord.xy)*6.28;
    for(int i=1;i<=16;i++){float f=float(i);float r=sqrt(f/16.),a=f*2.39996+a0;vec2 o=vec2(cos(a),sin(a)*uAspect)*r*uDof*.011;
      float zz=lin(texture2D(tDepth,vUv+o).r);float cc=clamp(abs(1./uFocus-1./zz)*uFocus,0.,1.)*uDof*.011;if(zz>z)cc=min(cc,coc);
      float k=smoothstep(r*uDof*.011*.8,r*uDof*.011,cc+.0002);c+=min(texture2D(tA,vUv+o).rgb,vec3(8.))*k;w+=k;}
    c/=w;}
  c+=texture2D(tBloom,vUv).rgb*uBloom*uMip;
  c*=uExp;
  vec2 q=vUv-.5;c*=1.-dot(q,q)*1.15*uGrade;
  c=aces(c);
  float l=dot(c,vec3(.2126,.7152,.0722));
  vec3 g=mix(c,c*vec3(.78,1.02,1.09),(1.-smoothstep(0.,.45,l)));g=mix(g,g*vec3(.96,1.01,1.03),smoothstep(.35,.95,l)*smoothstep(-.02,.08,c.b-c.r));
  g+=vec3(.0,.0035,.0055)*(1.-l);
  g=max(mix(vec3(dot(g,vec3(.2126,.7152,.0722))),g,1.22),0.);
  g=mix(g,g*g*(3.-2.*g),.72);
  c=mix(c,g,uGrade);
  // the clearing only: shade falls away to near black, the light holds; warm tones warmer, against a cooler rest
  {float m=dot(c,vec3(.2126,.7152,.0722)),wm=smoothstep(-.02,.16,c.r-c.b);
   vec3 o=c*mix(.62,1.12,smoothstep(.0,.20,m));o*=mix(vec3(.97,1.,1.01),vec3(1.10,1.,.86),wm);c=mix(c,min(o,1.),uPop);}
  c=pow(max(c,0.),vec3(1./2.2));
  c+=(h21(gl_FragCoord.xy+fract(uTime)*311.)-.5)*.022;
  gl_FragColor=vec4(c*uFade,1.);
}`;

export class Pipeline {
  constructor(renderer, shared) {
    this.r = renderer; this.shared = shared; this.ripples = new Ripples();
    const s = shared, v = (x) => ({ value: x });
    this.invPV = v(new THREE.Matrix4()); this.camPos = v(new THREE.Vector3());
    this.water = new Pass(WATER, { ...s, tScene: v(), tDepth: v(), tRefl: v(), tRip: v(), tVol: v(), tText: v(), uInvPV: this.invPV, uReflVP: v(new THREE.Matrix4()), uCam: this.camPos, uVeil: v(new THREE.Vector4(0, -6, 0, 0)), uText: v(new THREE.Vector4(0, 0, 0, 1)), uPageR: v(new THREE.Vector2(1, 0)), uHot: v(new THREE.Vector4(2, 2, 2, 2)), uStill: v(1), uTextR: v(new THREE.Vector2(1, 0)), uTextS: v(new THREE.Vector2(7, 2)), uVol: v(1) });
    this.vol = new Pass(VOL, { ...s, tDepth: v(), tMain: v(), uCoreS: v(new THREE.Vector4()), uInvPV: this.invPV, uCam: this.camPos });
    this.blur = new Pass(BLUR, { t: v(), d: v(new THREE.Vector2()) });
    this.down = new Pass(DOWN, { t: v(), px: v(new THREE.Vector2()), first: v(0) });
    this.up = new Pass(UPS, { t: v(), px: v(new THREE.Vector2()), k: v(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = new Pass(FINAL, { tA: v(), tBloom: v(), tDepth: v(), uTime: s.uTime, uBloom: v(.10), uExp: v(1), uDof: v(0), uFocus: v(8), uFade: v(0), uPop: v(0), uMip: v(1), uGrade: v(1), uAspect: v(1), uNF: v(new THREE.Vector2(.03, 160)) });
    this.mirror = new THREE.PerspectiveCamera(); this.mirror.matrixAutoUpdate = false; this.mirror.matrixWorldAutoUpdate = false;
    this.overlay = new THREE.Scene(); this.depthU = v(null); this.resU = v(new THREE.Vector2());
  }
  resize(w, h, samples) {
    this.sets?.forEach(s => [s.main, s.refl, s.volA, s.volB, s.comp, ...s.mips].forEach(t => { t.depthTexture?.dispose(); t.dispose(); }));
    this.W = w; this.H = h; // two sets of targets, both made now: the full one, and a lighter one for flights, so that changing over costs nothing
    this.sets = [1, .74].map(k => this.targets(w * k | 0, h * k | 0, samples)); this.use(0);
  }
  use(i) { if (this.sets[i] === this.set) return false; this.set = this.sets[i]; Object.assign(this, this.set); this.cont = false; this.resU.value.set(this.w, this.h); this.depthU.value = this.main.depthTexture; this.final.u.uAspect.value = this.w / this.h; return true; }
  targets(w, h, samples) {
    const o = { w, h };
    o.main = rt(w, h, { samples, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    o.refl = rt(w * .5, h * .5, { depthBuffer: true });
    o.volA = rt(w / 3, h / 3); o.volB = rt(w / 3, h / 3); o.comp = rt(w, h);
    o.mips = []; let a = w / 2, b = h / 2; for (let i = 0; i < 5; i++) /* the glow starts at a quarter of the size: it is a blur, and the half-size step was its dearest */ { a /= 2; b /= 2; o.mips.push(rt(a, b)); }
    return o;
  }
  setMirror(cam) {
    const m = this.mirror, S = new THREE.Matrix4().makeScale(1, -1, 1);
    m.matrixWorld.copy(S).multiply(cam.matrixWorld).multiply(S); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(cam.projectionMatrix);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), .03).applyMatrix4(m.matrixWorldInverse);
    const c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = m.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q));
    e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.water.u.uReflVP.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
  }
  renderClearing(scene, cam, dt, hideInMirror = []) {
    const r = this.r; cam.updateMatrixWorld(); this.ripples.step(r, dt);
    // the water's mirror image and the mist are both soft, so they take turns: each is drawn anew every other frame, and the work per
    // frame stays even. After a break both are made at once; and the mist, which belongs to the view, follows every frame while that moves fast.
    const cont = this.cont, last = this.lastView ||= cam.matrixWorld.clone(), fast = cam.matrixWorld.elements.some((e, i) => Math.abs(e - last.elements[i]) > (i > 11 ? .012 : .0012)); last.copy(cam.matrixWorld);
    this.turn = !this.turn; const mirror = !cont || this.turn, mist = !cont || !this.turn || fast;
    if (mirror) { this.setMirror(cam); // rippled water forgives a thinner forest: draw every other leaf cluster in the mirror
    const thin = this.thin ||= (() => { const l = []; scene.traverse(o => { if (o.userData.half) l.push([o, o.count]); }); return l; })();
    for (const [o, n] of thin) o.count = Math.ceil(n * .55); hideInMirror.forEach(o => o.visible = false);
    r.setRenderTarget(this.refl); r.clear(); r.render(scene, this.mirror); hideInMirror.forEach(o => o.visible = true); for (const [o, n] of thin) o.count = n; }
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    this.invPV.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); this.camPos.value.setFromMatrixPosition(cam.matrixWorld);
    this.vol.u.tDepth.value = this.main.depthTexture; this.vol.u.tMain.value = this.main.texture; if (mist) { this.vol.render(r, this.volA);
    this.blur.u.t.value = this.volA.texture; this.blur.u.d.value.set(1 / this.volA.width, 0); this.blur.render(r, this.volB);
    this.blur.u.t.value = this.volB.texture; this.blur.u.d.value.set(0, 1 / this.volA.height); this.blur.render(r, this.volA); }
    const u = this.water.u; u.tScene.value = this.main.texture; u.tDepth.value = this.main.depthTexture; u.tRefl.value = this.refl.texture; u.tRip.value = this.ripples.a.texture; u.tVol.value = this.volA.texture;
    this.water.render(r, this.comp);
    r.setRenderTarget(this.comp); r.render(this.overlay, cam); this.final.u.tDepth.value = this.main.depthTexture; this.final.u.uNF.value.set(cam.near, cam.far);
    this.present(this.comp.texture); this.cont = true;
  }
  present(tex) {
    this.cont = false; const r = this.r; let src = tex, w = this.w, h = this.h;
    this.mips.forEach((m, i) => { this.down.u.t.value = src; this.down.u.px.value.set((i ? 1 : 2) / w, (i ? 1 : 2) / h); this.down.u.first.value = i ? 0 : 1; this.down.render(r, m); src = m.texture; w = m.width; h = m.height; });
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.u.t.value = m.texture; this.up.u.px.value.set(1 / m.width, 1 / m.height); this.up.u.k.value = .95; this.up.render(r, this.mips[i - 1]); }
    this.final.u.tA.value = tex; this.final.u.tBloom.value = this.mips[0].texture; /* one level fewer adds up to a little less */ this.final.u.uMip.value = 1.17; this.final.render(r, null);
  }
}
