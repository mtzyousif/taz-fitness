import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
from scipy.spatial import cKDTree

def side_data(path, side):
    body=model.Body(path)
    P=body.P
    cfg=handlib.LEFT if side=='l' else handlib.RIGHT
    el=body.joint_pos('LeftForeArm' if side=='l' else 'RightForeArm')
    wr=body.joint_pos('LeftHand' if side=='l' else 'RightHand')
    ax=(wr-el); L=np.linalg.norm(ax); ax/=L
    arm=np.isin(body.comp,cfg['arm']); hand=np.isin(body.comp,cfg['hand'])
    def uv(Q):
        t=(Q-el)@ax
        return t, Q-(el+np.outer(t,ax))
    return body,P,cfg,el,wr,ax,L,arm,hand,uv

for path in ('/workspace/taz-fitness/public/anatomy/body.fitted.glb','/workspace/handfit/body.step1.glb'):
    print("\n########",path)
    for side in ('l',):
        body,P,cfg,el,wr,ax,L,arm,hand,uv=side_data(path,side)
        t,perp=uv(P[arm])
        print("arm u(mm) %.1f..%.1f"%(t.min()*1000,t.max()*1000))
        print("station  n   centroid-transverse(mm)   |off|   rad_min rad_max  bone-to-surface")
        for u0 in range(-240,180,20):
            m=(t*1000>=u0)&(t*1000<u0+20)
            if m.sum()<3: continue
            c=perp[m].mean(0); r=np.linalg.norm(perp[m]-c,axis=1)
            # nearest surface point to the bone axis point at this u
            uu=np.median(t[m])
            axis_pt=np.zeros(3)
            dsurf=r.min()
            print("%6d %3d  %s  %6.1f  %5.1f %5.1f  %6.1f"%(u0,m.sum(),np.round(c*1000,1),np.linalg.norm(c)*1000,r.min()*1000,r.max()*1000,dsurf*1000))
        # cap: u>160
        capm=t*1000>158
        cc=perp[capm].mean(0); print("cap n=%d centroid-transverse %s |off| %.1f mm, u range %.1f..%.1f"%(
            capm.sum(),np.round(cc*1000,1),np.linalg.norm(cc)*1000,t[capm].min()*1000,t[capm].max()*1000))
        # hand region proximal loop
        loops=handlib.boundary_loops(body.I,hand)
        armp=P[arm]
        best=None
        for lp in loops:
            d=cKDTree(armp).query(P[lp],k=1)[0].min()
            if best is None or d<best[0]: best=(d,lp)
        rim=best[1]
        tr,pr=uv(P[rim]); cr=pr.mean(0)
        print("sleeve proximal rim n=%d u %.1f..%.1f centroid-transverse %s |off| %.1f  radius %.1f..%.1f"%(
            len(rim),tr.min()*1000,tr.max()*1000,np.round(cr*1000,1),np.linalg.norm(cr)*1000,
            np.linalg.norm(pr-cr,axis=1).min()*1000,np.linalg.norm(pr-cr,axis=1).max()*1000))
        # gap between arm distal end and sleeve rim
        arm_distal=P[arm][t*1000>140]
        d=cKDTree(P[rim]).query(arm_distal,k=1)[0]
        print("arm distal(>140mm) -> sleeve rim: min %.1f p50 %.1f max %.1f mm"%(d.min()*1000,np.median(d)*1000,d.max()*1000))
        # distance cap centroid to wrist joint
        print("cap centroid -> wrist joint %.1f mm;  elbow-wrist L %.1f"%(np.linalg.norm(P[arm][capm].mean(0)-wr)*1000,L*1000))
