import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib
from scipy.spatial import cKDTree

def pt_tri_dist(pts, tri):
    A=tri[:,0]; B=tri[:,1]; C=tri[:,2]
    out=[]
    for p in pts:
        ab=B-A; ac=C-A; ap=p-A
        d1=(ab*ap).sum(1); d2=(ac*ap).sum(1)
        bp=p-B; d3=(ab*bp).sum(1); d4=(ac*bp).sum(1)
        cp=p-C; d5=(ab*cp).sum(1); d6=(ac*cp).sum(1)
        va=d3*d6-d5*d4; vb=d5*d2-d1*d6; vc=d1*d4-d3*d2
        denom=va+vb+vc; denom[denom==0]=1e-12
        v=vb/denom; w=vc/denom
        d=np.empty(len(A))
        mA=(d1<=0)&(d2<=0); d[mA]=np.linalg.norm(ap[mA],axis=1)
        mB=(d3>=0)&(d4<=d3); d[mB]=np.linalg.norm(bp[mB],axis=1)
        mC=(d6>=0)&(d5<=d6); d[mC]=np.linalg.norm(cp[mC],axis=1)
        mAB=(vc>=0)&(d1>=0)&(d3<=0)
        if mAB.any():
            t=d1[mAB]/(d1[mAB]-d3[mAB]); d[mAB]=np.linalg.norm(p-(A[mAB]+t[:,None]*ab[mAB]),axis=1)
        mAC=(vb>=0)&(d2>=0)&(d6<=0)
        if mAC.any():
            t=d2[mAC]/(d2[mAC]-d6[mAC]); d[mAC]=np.linalg.norm(p-(A[mAC]+t[:,None]*ac[mAC]),axis=1)
        mBC=(va>=0)&((d4-d3)>=0)&((d5-d6)>=0)
        if mBC.any():
            t=(d4[mBC]-d3[mBC])/((d4[mBC]-d3[mBC])+(d5[mBC]-d6[mBC]))
            d[mBC]=np.linalg.norm(p-(B[mBC]+t[:,None]*(C[mBC]-B[mBC])),axis=1)
        mIn=~(mA|mB|mC|mAB|mAC|mBC)
        if mIn.any():
            q=A[mIn]+v[mIn,None]*ab[mIn]+w[mIn,None]*ac[mIn]
            d[mIn]=np.linalg.norm(p-q,axis=1)
        out.append(d.min())
    return np.array(out)

def run(path,label,side='l'):
    body=model.Body(path); P=body.P
    cfg=handlib.LEFT if side=='l' else handlib.RIGHT; S='Left' if side=='l' else 'Right'
    arm=np.isin(body.comp,cfg['arm']); hand=np.isin(body.comp,cfg['hand'])
    el=body.joint_pos(S+'ForeArm'); wr=body.joint_pos(S+'Hand'); ax=(wr-el); ax/=np.linalg.norm(ax)
    loopsH=handlib.boundary_loops(body.I,hand)
    rim=min(((cKDTree(P[arm]).query(P[l2],k=1)[0].min(),l2) for l2 in loopsH),key=lambda z:z[0])[1]
    F=body.I[arm[body.I].all(1)]
    tri=P[F]
    d=pt_tri_dist(P[rim],tri)*1000
    print("%-12s rim->arm SURFACE: min %.2f p50 %.2f p90 %.2f max %.2f mm"%(label,d.min(),np.median(d),np.percentile(d,90),d.max()))
    return d
if __name__=='__main__':
    for p,l in (('/workspace/taz-fitness/public/anatomy/body.fitted.glb','original'),
                ('/workspace/handfit/body.step1.glb','step1'),
                ('/workspace/handfit/body.step3.glb','step3A'),
                ('/workspace/handfit/body.step4.glb','step4')):
        run(p,l)
