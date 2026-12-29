import numpy as np, json
from PIL import Image, ImageDraw
from skin import Rig
import render_ref as RR
J=json.load(open('clips.json'))
def qslerp(a,b,t):
    d=float(a@b)
    if d<0: b=-b; d=-d
    if d>0.9995: q=a+t*(b-a); return q/np.linalg.norm(q)
    th=np.arccos(np.clip(d,-1,1)); s=np.sin(th)
    return (np.sin((1-t)*th)*a+np.sin(t*th)*b)/s
def qmat(q):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                     [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                     [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
BODY=np.array([0xc0,0x8d,0x6b])/255.0
SKY=np.array([0xff,0xf1,0xe0])/255.0; GROUND=np.array([0x2a,0x21,0x19])/255.0
KEY=np.array([0xff,0xf0,0xdc])/255.0
HEMI=0.72; KEYI=1.3; FILL=0.42
L=np.array([2.4,3.2,3.0]); L/=np.linalg.norm(L)
LF=np.array([-1.2,1.4,1.0]); LF/=np.linalg.norm(LF)
def shade(nx,ny,nz):
    n=np.stack([nx,ny,nz],-1); ln=np.linalg.norm(n,axis=-1,keepdims=True); ln=np.where(ln<1e-9,1,ln); n=n/ln
    up=np.clip(0.5+0.5*n[...,1],0,1)[...,None]
    hemi=(GROUND*(1-up)+SKY*up)*HEMI
    k=np.clip(n@L,0,None)[...,None]
    f=np.clip(n@LF,0,None)[...,None]
    return BODY*(hemi+KEY*k*KEYI+FILL*f)
def aces(x):
    a,b,c,d,e=2.51,0.03,2.43,0.59,0.14
    return np.clip((x*(a*x+b))/(x*(c*x+d)+e),0,1)
def srgb(x): return np.where(x<=0.0031308,x*12.92,1.055*np.power(np.clip(x,0,None),1/2.4)-0.055)
def render(P,N,I,view,Wpx=1000,Hpx=1028,floor_row=995,scale=0.00179):
    if view=='front': sx,depth,nx,ny,nz=P[:,0],P[:,2],N[:,0],N[:,1],N[:,2]
    else: sx,depth,nx,ny,nz=P[:,2],P[:,0],N[:,2],N[:,1],N[:,0]
    px=(sx)/scale+Wpx/2; py=floor_row-P[:,1]/scale
    zb=np.full((Hpx,Wpx),-1e9,np.float32); mask=np.zeros((Hpx,Wpx),bool)
    acc=np.zeros((Hpx,Wpx,3),np.float32)
    X=px[I];Y=py[I];Z=depth[I]
    for t in range(len(I)):
        xs,ys,zs=X[t],Y[t],Z[t]
        x0=max(int(np.floor(xs.min())),0);x1=min(int(np.ceil(xs.max())),Wpx-1)
        y0=max(int(np.floor(ys.min())),0);y1=min(int(np.ceil(ys.max())),Hpx-1)
        if x0>x1 or y0>y1: continue
        d=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
        if abs(d)<1e-12: continue
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1]
        w0=((ys[1]-ys[2])*(xx-xs[2])+(xs[2]-xs[1])*(yy-ys[2]))/d
        w1=((ys[2]-ys[0])*(xx-xs[2])+(xs[0]-xs[2])*(yy-ys[2]))/d
        w2=1-w0-w1; m=(w0>=0)&(w1>=0)&(w2>=0)
        if not m.any(): continue
        z=w0*zs[0]+w1*zs[1]+w2*zs[2]
        sub=zb[y0:y1+1,x0:x1+1]; hit=m&(z>sub)
        if not hit.any(): continue
        sub[hit]=z[hit]
        i0,i1,i2=I[t]
        a=w0*nx[i0]+w1*nx[i1]+w2*nx[i2]; b=w0*ny[i0]+w1*ny[i1]+w2*ny[i2]; c=w0*nz[i0]+w1*nz[i1]+w2*nz[i2]
        col=shade(a,b,c)
        tile=acc[y0:y1+1,x0:x1+1]; tile[hit]=col[hit]; mask[y0:y1+1,x0:x1+1][hit]=True
    bg=np.full((Hpx,Wpx,3),0.06,np.float32)
    out=np.where(mask[:,:,None],aces(acc),bg)
    return Image.fromarray((srgb(np.clip(out,0,1))*255).astype(np.uint8))
def pose_at(r,name,t):
    c=J[name]; r.W=r.world(); r.local=[l.copy() for l in r._base_local]
    for bone,tr in c['tracks'].items():
        times=np.array(tr['times']); vals=np.array(tr['values']).reshape(-1,4)
        k=int(np.searchsorted(times,t)); k=min(max(k,1),len(times)-1)
        t0,t1=times[k-1],times[k]; u=0 if t1==t0 else (t-t0)/(t1-t0)
        q=qslerp(vals[k-1],vals[k],u)
        n=r.node(bone); Lm=r.local[n].copy(); Lm[:3,:3]=qmat(q); r.local[n]=Lm
    r.W=r.world()
    return r.skin(r.B.P,r.B.N)
SHOTS=[('jumping-jack',0.79,'front'),('jumping-jack',0.79,'side'),('lateral-raise',1.29,'front'),
       ('shoulder-press-machine',1.44,'side'),('back-squat',1.65,'side'),('russian-twist',3.00,'front')]
if __name__=='__main__':
    r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    ims=[]
    for name,t,view in SHOTS:
        P,N=pose_at(r,name,t)
        im=render(P,N,r.B.I,view)
        fn=f'/workspace/work/clip-{name}-{t:.2f}-{view}.png'
        d=ImageDraw.Draw(im); d.text((10,10),f'{name} t={t:.2f}s {view}  look 1',fill=(230,230,230))
        im.save(fn); ims.append(im); print(fn,flush=True)
    w,h=ims[0].size
    sheet=Image.new('RGB',(w*3+20,h*2+20),(20,20,20))
    for k,im in enumerate(ims):
        sheet.paste(im,((k%3)*(w+8),(k//3)*(h+8)))
    sheet.save('/workspace/work/clip-contact-sheet.png')
    print('sheet done')
