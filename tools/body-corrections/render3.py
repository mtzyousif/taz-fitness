import numpy as np
from PIL import Image, ImageDraw
from geom import Body
import render2 as R2

def render_win(P,N,I,view,x0,x1,y0,y1,Wpx=900):
    scale=(y1-y0)/Wpx; Hpx=int(round((y1-y0)/scale)); Wp=Wpx
    if view=='front':   sx,depth = P[:,0],P[:,2]; nd=N[:,2]; light=np.array([-0.35,0.45,1.0])
    elif view=='back':  sx,depth = -P[:,0],-P[:,2]; nd=-N[:,2]; light=np.array([0.35,0.45,-1.0])
    else:               sx,depth = P[:,2],P[:,0]; nd=N[:,0]; light=np.array([1.0,0.35,-0.35])
    light=light/np.linalg.norm(light)
    px=(sx-x0)/scale; py=(y1-P[:,1])/scale
    if view=='side':
        nx,ny,nz=N[:,2],N[:,1],N[:,0]
    elif view=='back':
        nx,ny,nz=-N[:,0],N[:,1],-N[:,2]
    else:
        nx,ny,nz=N[:,0],N[:,1],N[:,2]
    zbuf=np.full((Hpx,Wp),-1e9,dtype=np.float32); shade=np.zeros((Hpx,Wp),np.float32); mask=np.zeros((Hpx,Wp),bool)
    X=px[I];Y=py[I];Z=depth[I]
    for t in range(len(I)):
        xs,ys,zs=X[t],Y[t],Z[t]
        xmin=max(int(np.floor(xs.min())),0);xmax=min(int(np.ceil(xs.max())),Wp-1)
        ymin=max(int(np.floor(ys.min())),0);ymax=min(int(np.ceil(ys.max())),Hpx-1)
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
        sub=zbuf[ymin:ymax+1,xmin:xmax+1]; hit=m&(z>sub)
        if not hit.any(): continue
        sub[hit]=z[hit]
        i0,i1,i2=I[t]
        nnx=w0*nx[i0]+w1*nx[i1]+w2*nx[i2]; nny=w0*ny[i0]+w1*ny[i1]+w2*ny[i2]; nnz=w0*nz[i0]+w1*nz[i1]+w2*nz[i2]
        nn=np.sqrt(nnx*nnx+nny*nny+nnz*nnz); nn=np.where(nn<1e-9,1.0,nn)
        lam=np.clip((nnx*light[0]+nny*light[1]+nnz*light[2])/nn,0,None)
        sh=0.04+0.20*lam+0.05*np.clip(nny/nn,0,1)
        shade[ymin:ymax+1,xmin:xmax+1][hit]=sh[hit]; mask[ymin:ymax+1,xmin:xmax+1][hit]=True
    bg=np.clip(R2.STAGE[None,None,:]*np.ones((Hpx,Wp,1)),0,1)
    col=R2.SKIN[None,None,:]*np.clip(shade,0,1.2)[:,:,None]*R2.EXPOSURE
    out=np.where(mask[:,:,None],R2.aces(col),bg)
    return (R2.srgb(np.clip(out,0,1))*255).astype(np.uint8)

if __name__=='__main__':
    B=Body('/workspace/work/orig.glb'); C=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    jobs=[('upper',-0.34,0.34,1.05,1.62),('hip',-0.30,0.30,0.68,1.02)]
    for name,x0,x1,y0,y1 in jobs:
        for view in ('front','side'):
            ims=[]
            for tag,BB in (('before',B),('after',C)):
                a=render_win(BB.P,BB.N,BB.I,view,x0,x1,y0,y1,900)
                ims.append(Image.fromarray(a))
            w,h=ims[0].size
            comp=Image.new('RGB',(w*2+16,h+26),(24,24,26)); d=ImageDraw.Draw(comp)
            comp.paste(ims[0],(4,24)); comp.paste(ims[1],(w+12,24))
            d.text((6,7),f'{name} {view}: before',fill=(235,235,235)); d.text((w+14,7),'after',fill=(235,235,235))
            comp.save(f'/workspace/work/zoom-{name}-{view}.png')
    print('done')
