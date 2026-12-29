import numpy as np
from PIL import Image, ImageDraw

def look_at(eye, target, up=(0,0,1)):
    eye=np.asarray(eye,float); target=np.asarray(target,float); up=np.asarray(up,float)
    f=target-eye; f/=np.linalg.norm(f)
    r=np.cross(f,up); r/=np.linalg.norm(r)
    u=np.cross(r,f)
    M=np.eye(4)
    M[0,:3]=r; M[1,:3]=u; M[2,:3]=-f
    M[:3,3]=-M[:3,:3]@eye
    return M

def project(verts, cam, target, up, fov, res, ortho=None):
    verts=np.asarray(verts,float); W,H=res
    V=look_at(cam,target,up)
    p=np.c_[verts,np.ones(len(verts))]@V.T
    if ortho is not None:
        s=H/2/ortho; sx=p[:,0]*s+W/2; sy=-p[:,1]*s+H/2
    else:
        fl=(H/2)/np.tan(np.radians(fov)/2); z=-p[:,2]
        sx=p[:,0]/np.maximum(z,1e-6)*fl+W/2; sy=-p[:,1]/np.maximum(z,1e-6)*fl+H/2
    return np.c_[sx,sy], -p[:,2]

def render(verts, faces, cam, target, up=(0,0,1), fov=35.0, res=(900,900), colors=None, bg=(0.10,0.11,0.13),
           light_dir=(-0.4,-0.7,0.6), ortho=None, shade=True):
    verts=np.asarray(verts,float); faces=np.asarray(faces,int)
    W,H=res
    sp,depth=project(verts,cam,target,up,fov,res,ortho)
    sx,sy=sp[:,0],sp[:,1]
    img=np.zeros((H,W,3),np.float32); img[:]=bg
    zb=np.full((H,W),np.inf,np.float32)
    v0=verts[faces[:,0]]; v1=verts[faces[:,1]]; v2=verts[faces[:,2]]
    fn=np.cross(v1-v0,v2-v0); ln=np.linalg.norm(fn,axis=1); ln[ln==0]=1; fn=fn/ln[:,None]
    ldir=np.asarray(light_dir,float); ldir/=np.linalg.norm(ldir)
    inten=np.clip(fn@ldir,0,1)*0.75+0.25 if shade else np.ones(len(faces))
    if colors is None:
        base=np.tile(np.array([0.72,0.70,0.68]),(len(faces),1))
    else:
        c=np.asarray(colors,float)
        base=c[faces].mean(1) if (c.ndim==2 and len(c)==len(verts)) else np.tile(c,(len(faces),1))
    for i,f in enumerate(faces):
        x0,y0=sx[f[0]],sy[f[0]]; x1,y1=sx[f[1]],sy[f[1]]; x2,y2=sx[f[2]],sy[f[2]]
        if not np.isfinite([x0,y0,x1,y1,x2,y2]).all(): continue
        minx=int(max(0,np.floor(min(x0,x1,x2)))); maxx=int(min(W-1,np.ceil(max(x0,x1,x2))))
        miny=int(max(0,np.floor(min(y0,y1,y2)))); maxy=int(min(H-1,np.ceil(max(y0,y1,y2))))
        if maxx<minx or maxy<miny: continue
        xs=np.arange(minx,maxx+1)+0.5; ys=np.arange(miny,maxy+1)+0.5
        X,Y=np.meshgrid(xs,ys)
        d=((y1-y2)*(x0-x2)+(x2-x1)*(y0-y2))
        if abs(d)<1e-12: continue
        a=((y1-y2)*(X-x2)+(x2-x1)*(Y-y2))/d
        b=((y2-y0)*(X-x2)+(x0-x2)*(Y-y2))/d
        c_=1-a-b
        m=(a>=0)&(b>=0)&(c_>=0)
        if not m.any(): continue
        zz=a*depth[f[0]]+b*depth[f[1]]+c_*depth[f[2]]
        sub=zb[miny:maxy+1,minx:maxx+1]
        upd=m&(zz<sub)
        if not upd.any(): continue
        sub[upd]=zz[upd]
        tgt=img[miny:maxy+1,minx:maxx+1]
        tgt[upd]=np.array(base[i])*inten[i]
    return np.clip(img,0,1)

def save(arr,path):
    Image.fromarray((np.clip(arr,0,1)*255).astype(np.uint8)).save(path)

def draw_points(img, pts2d, radius=4, color=(1,0,0)):
    im=Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8))
    d=ImageDraw.Draw(im)
    for (x,y) in pts2d:
        if not np.isfinite([x,y]).all(): continue
        d.ellipse([x-radius,y-radius,x+radius,y+radius],fill=tuple(int(c*255) for c in color))
    return np.asarray(im).astype(np.float32)/255

def draw_lines(img, segs2d, width=2, color=(1,0.2,0.2)):
    im=Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8))
    d=ImageDraw.Draw(im)
    for (p,q) in segs2d:
        if not np.isfinite([p[0],p[1],q[0],q[1]]).all(): continue
        d.line([p[0],p[1],q[0],q[1]],fill=tuple(int(c*255) for c in color),width=width)
    return np.asarray(im).astype(np.float32)/255
