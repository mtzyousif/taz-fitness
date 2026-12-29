import numpy as np
from PIL import Image, ImageDraw
from geom import Body
import render3 as R3, render2 as R2
MM=1.79
def shoot(P,N,I,view,Wpx,Hpx,floor_row,x_center_m):
    scale=MM/1000.0
    if view=='front': sx,depth,nx,ny,nz=P[:,0],P[:,2],N[:,0],N[:,1],N[:,2]; light=np.array([-0.3,0.5,1.0])
    else: sx,depth,nx,ny,nz=P[:,2],P[:,0],N[:,2],N[:,1],N[:,0]; light=np.array([1.0,0.5,-0.3])
    light=light/np.linalg.norm(light)
    px=(sx-x_center_m)/scale+Wpx/2; py=floor_row-P[:,1]/scale
    zbuf=np.full((Hpx,Wpx),-1e9,np.float32); sh=np.zeros((Hpx,Wpx),np.float32); mask=np.zeros((Hpx,Wpx),bool)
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
        sub=zbuf[y0:y1+1,x0:x1+1]; hit=m&(z>sub)
        if not hit.any(): continue
        sub[hit]=z[hit]
        i0,i1,i2=I[t]
        a=w0*nx[i0]+w1*nx[i1]+w2*nx[i2]; b=w0*ny[i0]+w1*ny[i1]+w2*ny[i2]; c=w0*nz[i0]+w1*nz[i1]+w2*nz[i2]
        n=np.sqrt(a*a+b*b+c*c); n=np.where(n<1e-9,1.0,n)
        lam=np.clip((a*light[0]+b*light[1]+c*light[2])/n,0,None)
        val=(0.30+0.70*lam)*np.clip(0.75+0.25*b/n,0.4,1.0)
        sh[y0:y1+1,x0:x1+1][hit]=val[hit]; mask[y0:y1+1,x0:x1+1][hit]=True
    base=np.array([0x8d,0x99,0xa6])/255.0
    bg=np.array([246,246,244])/255.0
    col=base[None,None,:]*sh[:,:,None]*1.15
    out=np.where(mask[:,:,None],np.clip(col,0,1),bg)
    img=(out*255).astype(np.uint8)
    im=Image.fromarray(img); d=ImageDraw.Draw(im)
    # ruler
    rx=Wpx*0.235
    d.line([(rx,20),(rx,Hpx-8)],fill=(60,60,60),width=1)
    for cm in range(0,180,10):
        y=floor_row-cm/100/scale
        if 12<y<Hpx-10:
            ln=14 if cm%50==0 else 7
            d.line([(rx,y),(rx+ln,y)],fill=(60,60,60),width=1)
            if cm%50==0: d.text((rx+ln+4,y-5),f'{cm} cm',fill=(70,70,70))
    d.text((12,10),f"{view.upper()}  orthographic  1 px = {MM} mm   stature 171.6 cm",fill=(40,40,40))
    d.text((12,26),"bind pose, body.fitted.glb, 12,010 verts / 21,160 tris   units metres, floor y=0",fill=(90,90,90))
    return im
if __name__=='__main__':
    B=Body('/workspace/work/orig.glb'); C=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    FL=int(round(1028-33+1.716/0.00179))
    for view,W in (('front',1367),('side',1031)):
        ims=[shoot(BB.P,BB.N,BB.I,view,W,1028,995,0.0) for BB in (B,C)]
        w,h=ims[0].size
        comp=Image.new('RGB',(w*2+16,h+26),(246,246,244)); d=ImageDraw.Draw(comp)
        comp.paste(ims[0],(4,24)); comp.paste(ims[1],(w+12,24))
        d.text((6,7),f'{view}: BEFORE (36c5fca)',fill=(30,30,30)); d.text((w+14,7),'AFTER',fill=(30,30,30))
        comp.save(f'/workspace/work/ref-pair-{view}.png')
    # hip zoom at 3x
    for view in ('front','side'):
        ims=[]
        for BB in (B,C):
            a=R3.render_win(BB.P,BB.N,BB.I,view,-0.30,0.30,0.68,1.02,900)
            ims.append(Image.fromarray(a))
        w,h=ims[0].size
        comp=Image.new('RGB',(w*2+16,h+26),(246,246,244)); d=ImageDraw.Draw(comp)
        comp.paste(ims[0],(4,24)); comp.paste(ims[1],(w+12,24))
        d.text((6,7),f'hip {view}: before',fill=(30,30,30)); d.text((w+14,7),'after',fill=(30,30,30))
        comp.save(f'/workspace/work/ref-hip-{view}.png')
    print('ok')
