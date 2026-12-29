import sys; sys.path.insert(0,'.')
import numpy as np, json, model, handlib
from scipy.spatial import cKDTree, ConvexHull

def analyse(path,label,side='l',verbose=True):
    body=model.Body(path); P=body.P; I=body.I
    cfg=handlib.LEFT if side=='l' else handlib.RIGHT
    S='Left' if side=='l' else 'Right'
    el=body.joint_pos(S+'ForeArm'); wr=body.joint_pos(S+'Hand')
    ax=(wr-el); Lb=np.linalg.norm(ax); ax/=Lb
    arm=np.isin(body.comp,cfg['arm']); hand=np.isin(body.comp,cfg['hand'])
    A=np.where(arm)[0]; Q=P[A]; u=(Q-el)@ax
    loops=handlib.boundary_loops(I,arm)
    ring=loops[0]; uu=(P[ring]-el)@ax*1000; ring=ring[uu>140]
    loopsH=handlib.boundary_loops(I,hand)
    rim=min(((cKDTree(P[arm]).query(P[l2],k=1)[0].min(),l2) for l2 in loopsH),key=lambda z:z[0])[1]
    out={'label':label,'n_arm':int(arm.sum()),'n_loops':len(loops),'loop_sizes':[len(l) for l in loops],
         'ring_n':len(ring),'rim_n':len(rim)}
    # cap rigidity vs reference handled outside; here: ring->rim
    d=cKDTree(P[rim]).query(P[ring],k=1)[0]
    out['seam_ring_rim']=[float(d.min()*1000),float(np.median(d)*1000),float(d.max()*1000)]
    # sleeve overlap = min distance rim->arm surface
    dd=cKDTree(P[arm]).query(P[rim],k=1)[0]
    out['sleeve_overlap']=[float(dd.min()*1000),float(np.median(dd)*1000)]
    # station centres + band areas
    E1=np.cross(ax,np.array([0,1.0,0])); E1/=np.linalg.norm(E1); E2=np.cross(ax,E1)
    def perp(X):
        return X-el-np.outer((X-el)@ax,ax)
    cen=[];cen3=[];us=[]
    for u0 in np.arange(-240,180,10):
        m=(u*1000>=u0)&(u*1000<u0+10)
        if m.sum()<4: continue
        Y=Q[m]; t=(Y-el)@ax
        cp=perp(Y).mean(0)
        cen.append(cp); cen3.append(cp+np.median(t)*ax); us.append(np.median(t)*1000)
    cen=np.array(cen); cen3=np.array(cen3); us=np.array(us)
    # forearm axis: line fit through stations u in [20,150]
    m=(us>=20)&(us<=150)
    X=cen3[m]-cen3[m].mean(0)
    w2,V=np.linalg.eigh(X.T@X); d_=V[:,-1]
    out['forearm_axis_deg']=float(np.degrees(np.arccos(abs(d_@ax))))
    m2=(us>=-30)&(us<=30)
    X2=cen3[m2]-cen3[m2].mean(0); w3,V3=np.linalg.eigh(X2.T@X2); d2=V3[:,-1]
    out['elbow_axis_deg']=float(np.degrees(np.arccos(abs(d2@ax))))
    # transverse centreline offset at each station
    offs=[float(np.linalg.norm(c)*1000) for c in cen]
    out['centre_off_mm']=[round(o,1) for o in offs]
    out['centre_u_mm']=[round(x,0) for x in us]
    # band areas (convex hull of transverse projections) per 20mm
    areas=[]
    for u0 in np.arange(-240,180,20):
        m=(u*1000>=u0)&(u*1000<u0+20)
        if m.sum()<6: areas.append(None); continue
        Yp=perp(Q[m])
        XY=np.c_[Yp@E1,Yp@E2]
        try: areas.append(float(ConvexHull(XY).volume)*1e6)
        except Exception: areas.append(None)
    out['band_area_mm2']=[None if a is None else round(a,0) for a in areas]
    # ulna / radius distances
    for bn in ('Ulna','Radius','Offset'):
        nm=bn+'.'+side
        if nm in body.jidx:
            jp=body.joint_pos(nm); dmin=cKDTree(P).query(jp,k=1)[0]
            out['dist_'+bn]=float(dmin*1000)
    # ring weights
    wr_j=body.jidx[S+'Hand']
    rows=[]
    for v in ring:
        js=body.J[v]; ws=body.W[v]
        tot=sum(ws[k] for k in range(4) if js[k]==wr_j)
        rows.append(tot)
    out['ring_wrist_weight']=[float(min(rows)),float(np.mean(rows))]
    capw=[]
    for v in A[np.isin(A,ring)]:
        js=body.J[v]; ws=body.W[v]
        capw.append(sum(ws[k] for k in range(4) if js[k]==wr_j))
    out['armring_wrist_weight']=[float(min(capw)),float(np.mean(capw))]
    if verbose:
        print("\n==== %s ===="%label)
        for k,v in out.items():
            if k in ('centre_off_mm','centre_u_mm','band_area_mm2'): continue
            print("  %-22s %s"%(k,v))
        print("  centre offset by u:", list(zip([int(x) for x in out['centre_u_mm']],out['centre_off_mm'])))
        print("  band areas:", list(zip([int(x) for x in np.arange(-240,180,20)],out['band_area_mm2'])))
    return out

if __name__=='__main__':
    import sys
    res={}
    for path,label in (('/workspace/taz-fitness/public/anatomy/body.fitted.glb','original'),
                       ('/workspace/handfit/body.step1.glb','step1')):
        res[label]=analyse(path,label)
    json.dump(res,open('/workspace/handfit/meas_base.json','w'),indent=1)
