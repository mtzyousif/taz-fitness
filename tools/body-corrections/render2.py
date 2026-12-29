import numpy as np
from PIL import Image, ImageDraw
from geom import Body

W,H=760,1040
Y0,Y1=-0.04,1.78
SCALE=(Y1-Y0)/H
SKIN=np.array([0xF6,0xEA,0xD0])/255.0
STAGE=np.array([0x14,0x16,0x1a])/255.0
EXPOSURE=3.4
def aces(x):
    a=2.51; b=0.03; c=2.43; d=0.59; e=0.14
    return np.clip((x*(a*x+b))/(x*(c*x+d)+e),0,1)
def srgb(x): return np.where(x<=0.0031308,x*12.92,1.055*np.power(np.clip(x,0,None),1/2.4)-0.055)

def render(P,N,I,view):
    if view=='front':   sx, depth, nd, light = P[:,0], P[:,2], N[:,2], np.array([-0.35,0.45,1.0])
    elif view=='back':  sx, depth, nd, light = -P[:,0], -P[:,2], -N[:,2], np.array([0.35,0.45,-1.0])
    else:               sx, depth, nd, light = P[:,2], P[:,0], N[:,0], np.array([1.0,0.35,-0.35])
    sy=P[:,1]
    px=(sx+0.63)/SCALE; py=(Y1-sy)/SCALE
    light=light/np.linalg.norm(light)
    zbuf=np.full((H,W),-1e9,dtype=np.float32)
    shade=np.zeros((H,W),dtype=np.float32); mask=np.zeros((H,W),bool)
    X=px[I]; Y=py[I]; Z=depth[I]
    nx,ny,nz=(N[:,0],N[:,1],N[:,2]) if view!='side' else (N[:,2],N[:,1],N[:,0])
    for t in range(len(I)):
        xs,ys,zs=X[t],Y[t],Z[t]
        xmin=max(int(np.floor(xs.min())),0); xmax=min(int(np.ceil(xs.max())),W-1)
        ymin=max(int(np.floor(ys.min())),0); ymax=min(int(np.ceil(ys.max())),H-1)
        if xmin>xmax or ymin>ymax: continue
        d=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
        if abs(d)<1e-12: continue
        yy,xx=np.mgrid[ymin:ymax+1,xmin:xmax+1]
        w0=((ys[1]-ys[2])*(xx-xs[2])+(xs[2]-xs[1])*(yy-ys[2]))/d
        w1=((ys[2]-ys[0])*(xx-xs[2])+(xs[0]-xs[2])*(yy-ys[2]))/d
        w2=1-w0-w1
        m=(w0>=0)&(w1>=0)&(w2>=0)
        if not m.any(): continue
        z=w0*zs[0]+w1*zs[1]+w2*zs[2]
        sub=zbuf[ymin:ymax+1,xmin:xmax+1]
        hit=m&(z>sub)
        if not hit.any(): continue
        sub[hit]=z[hit]
        i0,i1,i2=I[t]
        nxs=nx[[i0,i1,i2]]; nys=ny[[i0,i1,i2]]; nzs=nz[[i0,i1,i2]]
        nnx=w0*nxs[0]+w1*nxs[1]+w2*nxs[2]
        nny=w0*nys[0]+w1*nys[1]+w2*nys[2]
        nnz=w0*nzs[0]+w1*nzs[1]+w2*nzs[2]
        nn=np.sqrt(nnx*nnx+nny*nny+nnz*nnz); nn=np.where(nn<1e-9,1.0,nn)
        lam=np.clip((nnx*light[0]+nny*light[1]+nnz*light[2])/nn,0,None)
        sh=0.04+0.20*lam+0.05*np.clip(nny/nn,0,1)
        shade[ymin:ymax+1,xmin:xmax+1][hit]=sh[hit]
        mask[ymin:ymax+1,xmin:xmax+1][hit]=True
    # stage: vertical gradient, slightly lighter behind the figure
    g=np.linspace(0.06,0.0,H)[:,None,None]
    bg=np.clip(STAGE[None,None,:]*(1.0+g),0,1)*np.ones((H,W,1))
    col=SKIN[None,None,:]*np.clip(shade,0,1.2)[:,:,None]*EXPOSURE
    out=np.where(mask[:,:,None],aces(col),bg)
    out=srgb(np.clip(out,0,1))
    # soft contact shadow line at the floor
    return (out*255).astype(np.uint8)

def save(arr,path,label):
    im=Image.fromarray(arr); d=ImageDraw.Draw(im); d.text((10,8),label,fill=(210,210,210)); im.save(path); return im
if __name__=='__main__':
    B=Body('/workspace/work/orig.glb'); C=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    for view in ('front','side','back'):
        ims=[]
        for tag,BB in (('before',B),('after',C)):
            a=render(BB.P,BB.N,BB.I,view); ims.append(save(a,f'/workspace/work/look-{tag}-{view}.png',f'{tag} {view}'))
        w,h=ims[0].size
        comp=Image.new('RGB',(w*2+18,h+28),(24,24,26)); d=ImageDraw.Draw(comp)
        comp.paste(ims[0],(6,26)); comp.paste(ims[1],(w+12,26))
        d.text((8,8),'before',fill=(235,235,235)); d.text((w+14,8),'after',fill=(235,235,235))
        comp.save(f'/workspace/work/look-pair-{view}.png')
    print('done')
