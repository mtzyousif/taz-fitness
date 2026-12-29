import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
from scipy.spatial import cKDTree

body=model.Body('/workspace/handfit/body.step1.glb')
P=body.P; I=body.I
# component sizes
u_,c_=np.unique(body.comp,return_counts=True)
order=np.argsort(-c_)
print("components (comp id, nverts, bbox y-range, centroid):")
for k in order[:12]:
    cid=u_[k]; m=body.comp==cid
    print("  comp %2d n=%4d  y %.3f-%.3f  centroid %s"%(cid,c_[k],P[m,0].min() if False else P[m,1].min(),P[m,1].max(),np.round(P[m].mean(0),3)))
print("total comps",len(u_))

el=body.joint_pos('LeftForeArm'); wr=body.joint_pos('LeftHand')
ax=(wr-el); L=np.linalg.norm(ax); ax/=L
print("left elbow",np.round(el,4),"wrist",np.round(wr,4),"len mm",round(L*1000,1))
def uv(Q):
    t=(Q-el)@ax
    perp=Q-(el+np.outer(t,ax))
    return t*1000, np.linalg.norm(perp,axis=1)*1000
for cid in (37,13):
    m=body.comp==cid; Q=P[m]
    t,r=uv(Q)
    print("\n== arm comp %d n=%d  u(mm) %.1f..%.1f  radial %.1f..%.1f"%(cid,m.sum(),t.min(),t.max(),r.min(),r.max()))
    loops=handlib.boundary_loops(I,m)
    print("  boundary loops:",[len(l) for l in loops])
    for li,lp in enumerate(loops):
        tl,rl=uv(P[lp])
        print("  loop %d: n=%d u %.1f..%.1f  radial %.1f..%.1f"%(li,len(lp),tl.min(),tl.max(),rl.min(),rl.max()))
        # coincidence among loop vertices
        T=cKDTree(P[lp]); d,ii=T.query(P[lp],k=2)
        print("    nearest-other-loop-vertex: min %.3f p50 %.3f mm; pairs<0.05mm: %d"%(d[:,1].min()*1000,np.median(d[:,1])*1000,(d[:,1]<0.00005).sum()))
        # print the loop in order with u
        print("    order u:",np.round(tl,0).astype(int).tolist())
