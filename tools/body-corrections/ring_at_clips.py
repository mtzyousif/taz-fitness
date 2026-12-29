import numpy as np
from geom import Body
from skin import Rig
import render_clips as RC
B=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
from armhole import loops
LS=[L for L in loops(B) if len(L)==80]
L=[l for l in LS if B.P[l].mean(0)[0]<0][0]
tids=np.all(B.armw[B.I]<1e-6,axis=1); tri=B.P[B.I[tids]]; cen=tri.mean(1)
keep=(cen[:,1]>0.85)&(cen[:,1]<1.45)&(np.abs(cen[:,0])<0.32)
T=B.I[tids][keep]
def pt_tri(p,tri):
    a=tri[:,0];b=tri[:,1];c=tri[:,2];ab=b-a;ac=c-a;ap=p[None,:]-a
    d1=np.einsum('ij,ij->i',ab,ap);d2=np.einsum('ij,ij->i',ac,ap)
    bp=p[None,:]-b;d3=np.einsum('ij,ij->i',ab,bp);d4=np.einsum('ij,ij->i',ac,bp)
    cp=p[None,:]-c;d5=np.einsum('ij,ij->i',ab,cp);d6=np.einsum('ij,ij->i',ac,cp)
    va=d3*d6-d5*d4;vb=d5*d2-d1*d6;vc=d1*d4-d3*d2;den=va+vb+vc
    den=np.where(np.abs(den)<1e-20,1e-20,den)
    v=vb/den;w=vc/den;u=1-v-w;q=a+v[:,None]*ab+w[:,None]*ac
    out=np.where((u>=0)&(v>=0)&(w>=0),np.einsum('ij,ij->i',q-p[None,:],q-p[None,:]),np.inf)
    def seg(s0,s1):
        d=s1-s0;t=np.clip(np.einsum('ij,ij->i',p[None,:]-s0,d)/np.maximum(np.einsum('ij,ij->i',d,d),1e-20),0,1)
        qq=s0+t[:,None]*d;return np.einsum('ij,ij->i',qq-p[None,:],qq-p[None,:])
    for s0,s1 in ((a,b),(b,c),(c,a)): out=np.minimum(out,seg(s0,s1))
    return np.sqrt(np.maximum(out,0))
r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
print('%-26s %6s %6s %6s %6s'%('frame','min','mean','max','>1mm'))
for name,t,view in RC.SHOTS:
    P,N=RC.pose_at(r,name,t)
    d=np.array([pt_tri(P[i],P[T]).min() for i in L])
    print('%-26s %6.2f %6.2f %6.2f %5d/80'%(f'{name} t={t:.2f}',d.min()*1000,d.mean()*1000,d.max()*1000,(d>0.001).sum()))
