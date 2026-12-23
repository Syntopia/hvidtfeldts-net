// Shared GLSL. Every surface in the clearing is lit and hazed by the same functions,
// so foliage, stone, water and metal agree about the sun and the air.
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn3(p);p=p*2.03+vec3(3.1,7.7,5.3);a*=.5;}return s;}
`;

export const AIR = /* glsl */`
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform sampler2D uCookie;
uniform vec4 uGate;uniform vec3 uGateC; // an opened project sphere: where it is, how strongly it shines, and the colour of the world inside
float cookie(vec3 p){
  vec2 q=p.xz-uSunDir.xz/uSunDir.y*p.y;
  q+=.25*vec2(sin(uTime*.31+q.y*.2),cos(uTime*.27+q.x*.23));
  return texture2D(uCookie,q/64.+.5).r;
}
vec3 hazeColor(vec3 rd){
  // cool blue mist, palest where the canopy opens, with a pearly glow around the hidden sun
  float s=max(dot(rd,uSunDir),0.),f=max(dot(normalize(rd.xz),normalize(uSunDir.xz)),0.);
  vec3 c=mix(vec3(.045,.195,.235),vec3(.155,.545,.655),smoothstep(-.06,.42,rd.y));
  c*=.66+.62*f*f;
  c+=vec3(.10,.20,.22)*pow(s,3.)+vec3(.34,.37,.35)*pow(s,12.);
  return c*vec3(1.,1.05,1.07);
}
vec3 haze(vec3 col,vec3 wp,vec3 cam){
  vec3 v=wp-cam;float d=length(v);
  float f=1.-exp(-pow(max(d-10.,0.)*.033,1.9)*mix(1.2,.9,smoothstep(0.,14.,wp.y)));
  return mix(col,hazeColor(v/d),f);
}
`;

// Light escaping the half-closed shell. The plates are the twenty faces of an icosahedron, so the
// slits between them are its edges: fold a direction into one octant and measure to the nearest edge.
export const LEAK = /* glsl */`
uniform mat3 uLeakR;uniform vec4 uLeak; // x half-width of a slit, y shell radius, z radius of the project spheres' orbit, w strength
float leakW(vec3 v,float wd){
  float r=length(v);vec3 p=abs(uLeakR*v)/r;
  float e=min(min(abs(dot(p,vec3(-.80902,.5,-.30902))),abs(dot(p,vec3(.5,-.30902,-.80902)))),abs(dot(p,vec3(-.30902,-.80902,.5))));
  if(p.y*1.61803<p.z)e=min(e,p.x);if(p.z*1.61803<p.x)e=min(e,p.y);if(p.x*1.61803<p.y)e=min(e,p.z);
  float o=1.-smoothstep(uLeak.x*.55*wd,uLeak.x*1.35*wd+.004,e);
  // the project spheres stand in the light that leaves through the corners
  float c=max(max(dot(p,vec3(0.,.52573,.85065)),dot(p,vec3(.52573,.85065,0.))),dot(p,vec3(.85065,0.,.52573)));
  o*=1.-smoothstep(.9835,.9885,c)*smoothstep(uLeak.z*.97,uLeak.z*1.06,r);
  return o*uLeak.w*smoothstep(uLeak.y*.9,uLeak.y*1.1,r);
}
float leak(vec3 v){return leakW(v,1.);}
// what the three great rings and the struts between the spheres leave of the core's light: the rings lie in the coordinate
// planes and the struts along the shell's edges, so their shadows are thin blades standing out from the core, turning with it
float blades(vec3 v){
  float r=length(v);vec3 p=abs(uLeakR*v)/r;
  float ring=min(p.x,min(p.y,p.z)),e=min(min(abs(dot(p,vec3(-.80902,.5,-.30902))),abs(dot(p,vec3(.5,-.30902,-.80902)))),abs(dot(p,vec3(-.30902,-.80902,.5))));
  float s=1.-.85*(1.-smoothstep(.030,.060,ring))*smoothstep(.60,.70,r/uLeak.z);
  s*=1.-.6*(1.-smoothstep(.014,.045,e))*smoothstep(.78,.95,r/uLeak.z);
  float c=max(max(dot(p,vec3(0.,.52573,.85065)),dot(p,vec3(.52573,.85065,0.))),dot(p,vec3(.85065,0.,.52573)));
  return s*(1.-.9*smoothstep(.980,.990,c)*smoothstep(uLeak.z*.9,uLeak.z*1.05,r));
}
`;

export const LIT = /* glsl */`
${LEAK}
uniform sampler2D uShadow;
uniform mat4 uShadowM;
uniform vec4 uCore;
float sunVis(vec3 p,vec3 n){
  float c=cookie(p);
  vec4 s=uShadowM*vec4(p+n*.05,1.);
  vec3 q=s.xyz*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return c;
  float a=h21(gl_FragCoord.xy)*6.28;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  float v=0.;vec2 t=vec2(1.8/4096.);
  v+=step(q.z-.0011,texture2D(uShadow,q.xy+m*vec2(1.,0.)*t).r);
  v+=step(q.z-.0011,texture2D(uShadow,q.xy+m*vec2(-.5,.8)*t*1.6).r);
  v+=step(q.z-.0011,texture2D(uShadow,q.xy+m*vec2(-.5,-.8)*t*2.4).r);
  return c*v/3.;
}
vec3 lit(vec3 alb,vec3 trans,vec3 N,vec3 V,vec3 p,float rough,float ao){
  float vis=sunVis(p,N);
  float nl=dot(N,uSunDir);
  vec3 c=alb*max(nl,0.)*uSunCol*vis;
  c+=trans*(max(-nl,0.)*.75+.25*pow(max(dot(-V,uSunDir),0.),3.))*uSunCol*vis;
  // the opening above the pool is the sky light: strongest from overhead and from the clearing side
  vec3 toC=normalize(vec3(-p.x,9.,-p.z));
  float open=.5+.5*dot(N,toC);
  vec3 sky=mix(vec3(.008,.024,.030),vec3(.20,.42,.50),open*open*open);
  ao*=ao;ao*=mix(.30,1.,smoothstep(0.,2.6,p.y))*mix(1.,.55,smoothstep(13.,22.,length(p.xz)));
  c+=(alb+trans*.3)*sky*ao*.72;
  vec3 H=normalize(uSunDir+V);
  float a2=rough*rough;a2*=a2;float nh=max(dot(N,H),0.);
  float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
  float fr=.04+.96*pow(1.-max(dot(V,H),0.),5.);
  c+=D*fr*.25*max(nl,0.)*uSunCol*vis/max(.15,dot(N,V));
  vec3 R=reflect(-V,N);
  float f2=.035+.22*pow(1.-max(dot(N,V),0.),5.);
  c+=f2*(1.-rough)*1.5*mix(vec3(.01,.03,.035),vec3(.36,.56,.58),smoothstep(-.1,.9,R.y))*ao;
  vec3 k=uCore.xyz-p;float kd=dot(k,k);
  if(uCore.w>0.&&kd<170.)c+=(alb+trans*.5)*vec3(1.,.66,.34)*uCore.w*(.35+.65*max(dot(N,normalize(k)),0.))/(kd+1.)*ao*(.34*blades(-k)+1.6*leak(-k))*(1.-kd/170.);
  if(uGate.w>.001){vec3 g=uGate.xyz-p;float gd=dot(g,g);c+=(alb+trans*.6)*uGateC*uGate.w*(.35+.65*max(dot(N,normalize(g)),0.))*ao*9./(gd+2.5);}
  return c;
}
`;

// The inside of a project sphere, read straight from its one rosette: the sphere is a dodecahedron of twelve identical
// pentagons, so any direction folds onto the face it points at and the tile is looked up there. No 360 degree copy is kept.
export const INSIDE = /* glsl */`
uniform sampler2D uIn,uInD;uniform mat3 uF[12];
vec3 inside(vec3 d,float lod){vec3 l=vec3(0.,0.,-1.);for(int j=0;j<12;j++){vec3 q=d*uF[j];if(q.z>l.z)l=q;}
  vec2 uv=.5+.5*l.xy/l.z/.763932*.985;vec3 a=textureLod(uIn,uv,lod).rgb;float m=textureLod(uInD,uv,lod).b;
  float c=smoothstep(.79,.99,l.z); // lit by the core: bright toward each rosette's centre, dark at the seams
  return (a*mix(vec3(.30,.26,.22),vec3(1.05,.84,.62),c)*(1.+m*.9)+a*(1.-m)*.25)*1.1;}`;
