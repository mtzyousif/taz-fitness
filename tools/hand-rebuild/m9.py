import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
b=model.Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
P=b.P
for cid in (16,34,33,10,35,36,38):
    m=b.comp==cid
    print("comp %2d n=%4d bbox y %.3f-%.3f x %.3f-%.3f centroid %s"%(cid,m.sum(),P[m,1].min(),P[m,1].max(),P[m,0].min(),P[m,0].max(),np.round(P[m].mean(0),3)))
    loops=handlib.boundary_loops(b.I,m)
    el=b.joint_pos('LeftForeArm'); wr=b.joint_pos('LeftHand'); ax=(wr-el); ax/=np.linalg.norm(ax)
    for lp in loops[:2]:
        u=(P[lp]-el)@ax*1000
        print("   loop n=%d u %.0f..%.0f  centroid %s"%(len(lp),u.min(),u.max(),np.round(P[lp].mean(0),3)))
# robust centreline offsets, 40mm bands, for orig and step4
for path,tag in (('/workspace/taz-fitness/public/anatomy/body.fitted.glb','orig'),('/workspace/handfit/body.step4.glb','s4')):
    bb=model.Body(path); Q=bb.P
    arm=np.isin(bb.comp,handlib.LEFT['arm']); A=np.where(arm)[0]
    u=(Q[A]-el)@ax*1000
    E1=np.cross(ax,np.array([0,1.0,0])); E1/=np.linalg.norm(E1); E2=np.cross(ax,E1)
    def perp(X): return X-el-np.outer((X-el)@ax,ax)
    XY=np.c_[perp(Q[A])@E1,perp(Q[A])@E2]*1000
    print("\n%s centreline offset (40mm bands):"%tag)
    out=[]
    for a in range(-240,180,40):
        m=(u>=a)&(u<a+40)
        if m.sum()<6: continue
        xy=XY[m]; c=(xy.min(0)+xy.max(0))/2
        out.append((a,int(m.sum()),round(float(np.linalg.norm(c)),1)))
    print("  ",out)
