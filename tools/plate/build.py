"""Takes the flat rainforest plate apart into a 360 degree set:
   far.webp   a seamless ring of misty forest with every near tree removed
   near-*.webp  the near trees, cut out of the mist with their own colour restored
Run both halves at once: uv run --with numpy --with pillow --with scipy tools/plate/build.py far   (and ... near)"""
import numpy as np, sys
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
here=Path(__file__).parent; out=here.parent.parent/'public/forest'; part=sys.argv[1] if len(sys.argv)>1 else 'all'; dbg=Path(sys.argv[2]) if len(sys.argv)>2 else None
G=lambda a,s:nd.gaussian_filter(a,(s,s,0) if a.ndim==3 else s,mode='nearest')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
I=np.asarray(Image.open(here/'rainforest.png').convert('RGB')).astype(np.float32)/255
WL=579; P=I[:WL]; H,W=P.shape[:2]; yy,xx=np.mgrid[:H,:W].astype(np.float32)
# ---- what the mist alone would look like: its brightness is a lower bound on clear pixels
b=P[...,2]; clear=ss(.40,.52,b-.35*np.clip(P[...,1]-P[...,2]+.06,0,1))
w=clear**2+1e-4
M=G(P*w[...,None],60)/G(w,60)[...,None]
# ---- matte: near leaves are dark, or green rather than blue
ratio=b/np.maximum(M[...,2],.05); green=P[...,1]-P[...,2]
a=np.maximum(1-ss(.50,.80,ratio),ss(-.03,.05,green)*(1-ss(.85,1.1,ratio)))
solid=G(a,9); a=np.maximum(a,ss(.62,.86,solid))            # trunks and dense banks have no holes
far_x=ss(520,700,xx)*(1-ss(1130,1240,xx)); a*=1-far_x*(yy>0)*ss(.0,1,1-ss(.30,.62,1-ratio))   # hazy central trees stay in the distance
a=np.clip(a,0,1)
C=(P-(1-a[...,None])*M)/np.maximum(a[...,None],.12); C=np.clip(C,0,1)
# carry leaf colour outwards so soft edges have no blue fringe
k=(a>.8).astype(np.float32); ext=G(C*k[...,None],3)/np.maximum(G(k,3),1e-3)[...,None]; m=ss(.5,.95,a)[...,None]; C=C*m+np.where(G(k,3)[...,None]>2e-3,ext,C)*(1-m)
if part in('far','all'):
    # ---- far ring: how much each distant silhouette darkens the mist (1 = clear air)
    RW,RH=6144,900; rng=np.random.default_rng(5); base=RH-4
    env=G(np.maximum(nd.percentile_filter(P[::4,::4,1],85,size=45),.05),8); env=nd.zoom(env,(H/env.shape[0],W/env.shape[1]),order=1)
    T=np.clip(P[...,1]/env,.25,1.04); T[a>.5]=np.nan
    def sprite(x0,x1,y0,y1,fx=34,top=40):
        t=T[y0:y1,x0:x1].copy(); n=np.isnan(t); t[n]=1; n=G(n.astype(np.float32),4); t=1-(1-t)*(1-np.clip(n*3,0,1))
        h,w_=t.shape; X=np.arange(w_)[None]+G(rng.standard_normal((h,w_)),9)*160; Y=np.arange(h)[:,None]
        m=ss(0,fx,X)*(1-ss(w_-fx,w_,X))*(ss(0,top,Y) if top else 1); return 1-(1-t)*m
    S=[sprite(808,1022,28,560),sprite(930,1118,180,560),sprite(1096,1300,0,430,40,60),sprite(1180,1345,10,470,40,70),sprite(812,1110,30,560,95,90)]
    ring=np.ones((RH,RW),np.float32); n=30
    for i in range(n):
        q=S[[0,2,1,4,2,0][i%6]]; sc=rng.uniform(.75,1.15) if i%3 else rng.uniform(1.25,1.65); q=nd.zoom(q,sc,order=1)[-RH+8:]
        if rng.random()<.5: q=q[:,::-1]
        h,w_=q.shape; x=int((i+rng.uniform(-.35,.35))*RW/n)-w_//2; k=rng.uniform(.55,1.0)*(1.1 if sc<1.2 else .7); yb=base-int(rng.uniform(0,26)) if i%6 not in(1,4) else base-int(40*sc)
        q=1-(1-q)*k; foot=np.ones((h,1)); L=min(h,90); foot[-L:,0]=1-.85*ss(0,1,np.linspace(0,1,L)); q=1-(1-q)*foot
        idx=(np.arange(w_)+x)%RW; y0=yb-h; c=max(0,-y0); ring[y0+c:yb,idx]*=q[c:]
    # a low hem of undergrowth along the far bank
    nx=lambda s_,k:(lambda z:z/z.std())(nd.gaussian_filter1d(rng.standard_normal(RW),s_,mode='wrap'))*k
    edge=46+nx(90,16)+nx(22,5)+nx(5,2.5)+nx(2,1.5); yy2=(RH-np.arange(RH))[:,None]; ring*=1-.13*ss(-14,14,edge[None]-yy2)*ss(0,50,yy2)
    ring=np.clip(G(ring,.7),0,1.05); Image.fromarray((np.clip(ring/1.05,0,1)*255+.5).astype(np.uint8)).convert('RGB').save(out/'far.webp',quality=88,method=6)
if part in('near','all'):
    rng=np.random.default_rng(3)
    # ---- near groups, at twice the size and gently sharpened
    def group(name,x0,x1,fade):
        c=C[:,x0:x1]; al=a[:,x0:x1].copy(); h,w_=al.shape; X=np.arange(w_)[None]+10*np.sin(np.arange(h)/17)[:,None]+14*G(rng.standard_normal((h,w_)),5)*5
        if fade[0]: al*=ss(0,fade[0],X)
        if fade[1]: al*=1-ss(w_-fade[1],w_,X)
        Y=np.arange(h)[:,None]+60*G(rng.standard_normal(al.shape),12)*9; al*=ss(0,80,Y)   # dissolves into the 3D canopy above
        im=np.dstack([c,al]); im=nd.zoom(im,(2,2,1),order=3); rgb=im[...,:3]; rgb=np.clip(rgb+.55*(rgb-G(rgb,1.6)),0,1); al=np.clip((im[...,3]-.5)*1.25+.5,0,1)
        u=(np.dstack([rgb,al])*255+.5).astype(np.uint8); im=Image.fromarray(u,'RGBA'); im.save(out/f'near-{name}.webp',quality=86,method=6,exact=True); print(name,im.size); return im
    A=group('left',0,860,(70,0)); B=group('right',1060,1672,(0,70))
if dbg:
    if part!='near': Image.open(out/'far.webp').crop((0,0,2000,900)).save(dbg/'farcrop.png')
