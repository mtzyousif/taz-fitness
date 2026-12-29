import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
from scipy.spatial import cKDTree
import surfdist

def comp_gaps(path,side='l'):
    body=model.Body(path); P=body.P
    cfg=handlib.LEFT if side=='l' else handlib.RIGHT
    arm=np.isin(body.comp,cfg['arm'])
    F=body.I[arm[body.I].all(1)]; tri=P[F]
    res=[]
    for cid in np.unique(body.comp):
        if cid==cfg['arm'][0]: continue
        m=body.comp==cid
        if m.sum()<20: continue
        loops=handlib.boundary_loops(body.I,m)
        if not loops: continue
        lp=np.concatenate(loops)
        if len(lp)>80: lp=lp[np.linspace(0,len(lp)-1,80).astype(int)]
        d=surfdist.pt_tri_dist(P[lp],tri)*1000
        res.append((int(cid),int(m.sum()),float(d.min()),float(np.median(d)),float(d.max())))
    return res
if __name__=='__main__':
    a=comp_gaps('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    b=comp_gaps('/workspace/handfit/body.step4.glb')
    print("comp n | orig min/med/max (rim->arm surface mm) | step4")
    for (c,n,d0,d1,d2),(c2,n2,e0,e1,e2) in zip(a,b):
        flag='  <== CHANGED' if abs(e1-d1)>3 else ''
        print("%3d %4d | %6.1f %6.1f %6.1f | %6.1f %6.1f %6.1f%s"%(c,n,d0,d1,d2,e0,e1,e2,flag))
