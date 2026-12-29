import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
from scipy.spatial import cKDTree

body=model.Body('/workspace/handfit/body.step1.glb')
P=body.P; cfg=handlib.LEFT
el=body.joint_pos('LeftForeArm'); wr=body.joint_pos('LeftHand')
ax=(wr-el); L=np.linalg.norm(ax); ax/=L
# transverse frame
tmp=np.array([0,0,1.0]); e1=tmp-np.dot(tmp,ax)*ax; e1/=np.linalg.norm(e1); e2=np.cross(ax,e1)
print("axis",np.round(ax,4),"e1(z-ish)",np.round(e1,4),"e2",np.round(e2,4))
arm=np.isin(body.comp,cfg['arm']); hand=np.isin(body.comp,cfg['hand'])
Q=P[arm]; u=(Q-el)@ax
X=np.c_[Q@e1,(Q@e2)]  # transverse coords (absolute)
print("\nstation  n  |  bbox-centre offset (mm)      |  centroid offset  |  radius in dir")
for u0 in range(-240,180,20):
    m=(u*1000>=u0)&(u*1000<u0+20)
    if m.sum()<4: continue
    xx=X[m]
    cbox=(xx.min(0)+xx.max(0))/2
    cen=xx.mean(0)
    axpt=np.array([el@e1+np.median(u[m])*(ax@e1), el@e2+np.median(u[m])*(ax@e2)])
    off=cbox-axpt; offc=cen-axpt
    r=np.linalg.norm(xx-cbox,axis=1)
    print("%6d %3d | %7.1f %7.1f  |off| %5.1f | %7.1f %7.1f |off| %5.1f | rmin %5.1f rmax %5.1f"%(
        u0,m.sum(),off[0]*1000,off[1]*1000,np.linalg.norm(off)*1000,offc[0]*1000,offc[1]*1000,np.linalg.norm(offc)*1000,r.min()*1000,r.max()*1000))

# arm distal ring: loop vertices with u>140
loops=handlib.boundary_loops(body.I,arm)
lp=loops[0]
uu=(P[lp]-el)@ax*1000
ring=lp[uu>140]
print("\narm distal ring n=%d  u %.1f..%.1f"%(len(ring),uu[uu>140].min(),uu[uu>140].max()))
R1=P[ring]; c1=R1.mean(0); print(" ring centroid",np.round(c1,4),"u %.1f"%(((c1-el)@ax)*1000))
# sleeve rim = hand region proximal loop (nearest to arm)
loopsH=handlib.boundary_loops(body.I,hand)
best=None
for l2 in loopsH:
    d=cKDTree(P[arm]).query(P[l2],k=1)[0].min()
    if best is None or d<best[0]: best=(d,l2)
rim=best[1]; R2=P[rim]; c2=R2.mean(0)
print("sleeve rim n=%d centroid %s u %.1f"%(len(rim),np.round(c2,4),((c2-el)@ax)*1000))
print(" delta centroid = %s mm  |d| %.2f mm ; axial %.2f mm"%(
    np.round((c2-c1)*1000,2),np.linalg.norm(c2-c1)*1000,((c2-c1)@ax)*1000))
# radial profile of both loops about their own centroids, in the transverse frame
def prof(Rp,c):
    d=Rp-c; t=d@ax; a=d@e1; b=d@e2
    ang=np.arctan2(b,a); rad=np.hypot(a,b)
    o=np.argsort(ang); return ang[o],rad[o],t[o]
a1,r1,t1=prof(R1,c1); a2,r2,t2=prof(R2,c2)
print(" arm ring radius %.1f..%.1f  axial spread %.1f"%(r1.min()*1000,r1.max()*1000,(t1.max()-t1.min())*1000))
print(" rim      radius %.1f..%.1f  axial spread %.1f"%(r2.min()*1000,r2.max()*1000,(t2.max()-t2.min())*1000))
# sample both at 24 angles, compare radius
aa=np.linspace(-np.pi,np.pi,25)[:-1]
def samp(ang,rad,aa):
    return np.interp(aa,ang,rad,period=2*np.pi)
s1=samp(a1,r1,aa); s2=samp(a2,r2,aa)
print(" radius arm/rim per 15deg:", " ".join("%.0f/%.0f"%(x*1000,y*1000) for x,y in zip(s1,s2)))
# translation-only residual if we move arm ring by delta
print(" translation-only: ring lands on rim centroid; rms radial mismatch %.2f mm"%(np.sqrt(np.mean((s1-s2)**2))*1000))
np.save('/tmp/ring.npy',ring); np.save('/tmp/rim.npy',rim)
