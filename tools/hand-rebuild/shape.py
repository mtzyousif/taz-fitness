import sys; sys.path.insert(0,'.')
import numpy as np, json, model, handlib
from handlib import kabsch

def shape_metrics(path,ref='/workspace/handfit/body.step1.glb',side='l',label=''):
    b0=model.Body(ref); b1=model.Body(path)
    P0=b0.P; P1=b1.P
    cfg=handlib.LEFT if side=='l' else handlib.RIGHT; S='Left' if side=='l' else 'Right'
    el=b0.joint_pos(S+'ForeArm'); wr=b0.joint_pos(S+'Hand'); ax=(wr-el); ax/=np.linalg.norm(ax)
    arm=np.isin(b0.comp,cfg['arm']); A=np.where(arm)[0]; u=(P0[A]-el)@ax*1000
    # edge strain
    E=b0.I[arm[b0.I].all(1)]
    L0=np.linalg.norm(P0[E[:,0]]-P0[E[:,1]],axis=1)
    L1=np.linalg.norm(P1[E[:,0]]-P1[E[:,1]],axis=1)
    r=L1/np.maximum(L0,1e-9)
    # per-band rigid residual
    rows=[]
    for u0 in range(-240,180,20):
        m=(u>=u0)&(u<u0+20)
        if m.sum()<8: rows.append((u0,None,None,None)); continue
        X=P0[A[m]]; Y=P1[A[m]]
        R,t=kabsch(X,Y); res=np.linalg.norm((R@X.T).T+t-Y,axis=1)*1000
        rows.append((u0,float(np.sqrt((res**2).mean())),float(res.max()),int(m.sum())))
    # PCA axis of forearm and elbow
    def pca_axis(u0,u1):
        m=(u>=u0)&(u<=u1)
        X=P1[A[m]]; c=X.mean(0); w,V=np.linalg.eigh((X-c).T@(X-c))
        d=V[:,-1]
        return np.degrees(np.arccos(abs(d@ax)))
    fa=pca_axis(20,150); ea=pca_axis(-40,20)
    print("\n%s"%label)
    print("  edge strain: p50 %.4f p95 %.4f p99 %.4f max %.4f min %.4f"%(np.median(r),np.percentile(r,95),np.percentile(r,99),r.max(),r.min()))
    print("  per-band rigid residual rms(mm):",[(a,None if b is None else round(b,1)) for a,b,c,d in rows])
    print("  PCA axis: forearm %.2f deg, elbow %.2f deg"%(fa,ea))
    return dict(strain=[float(np.median(r)),float(np.percentile(r,95)),float(r.max()),float(r.min())],
                band_res=[(a,None if b is None else round(b,2)) for a,b,c,d in rows],
                fa=float(fa),ea=float(ea))
if __name__=='__main__':
    out={}
    for p,l in ((sys.argv[1],sys.argv[2]),):
        out[l]=shape_metrics(p,label=l)
    json.dump(out,open('/workspace/handfit/shape_%s.json'%sys.argv[2],'w'),indent=1)
