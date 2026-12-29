import sys; sys.path.insert(0,'.')
import numpy as np
from scipy.optimize import minimize
import model, handlib, lm3, stage
from fit4 import frame_rigid
from make_exports import export_full

def rod(w):
    th=np.linalg.norm(w)
    if th<1e-12: return np.eye(3)
    a=w/th; K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(th)*K+(1-np.cos(th))*K@K

def seg_array(body,cfg):
    segs=list(stage.bone_segments(body,cfg).values())
    return np.array([[a,b] for a,b in segs])

def dist_to_segs(x,S,cap):
    A=S[:,0]; B=S[:,1]; AB=B-A; L2=(AB*AB).sum(1)
    d=np.full(len(x),cap)
    for i in range(len(S)):
        t=np.clip(((x-A[i])@AB[i])/max(L2[i],1e-12),0,1)
        d=np.minimum(d,np.linalg.norm(x-(A[i]+t[:,None]*AB[i]),axis=1))
    return np.minimum(d,cap)

def place(body,cfg,R0,t0,npts=220,cap=0.025):
    L=lm3.hand_frame_mesh(body,cfg); bf=lm3.bone_frame(body,cfg)
    S=seg_array(body,cfg); pts=L['pts']
    sel=np.linspace(0,len(pts)-1,min(npts,len(pts))).astype(int); sub=pts[sel]
    def cost(p):
        R=rod(p[:3])@R0; t=rod(p[:3])@t0+p[3:]
        return float(dist_to_segs(sub@R.T+t,S,cap).mean())
    r=minimize(cost,np.zeros(6),method='Powell',options=dict(maxiter=120,xtol=1e-4,ftol=1e-6))
    return rod(r.x[:3])@R0, rod(r.x[:3])@t0+r.x[3:], r.fun, L, bf

if __name__=='__main__':
    body=model.Body(); res={}
    for cfg in (handlib.LEFT,handlib.RIGHT):
        L0=lm3.hand_frame_mesh(body,cfg); bf=lm3.bone_frame(body,cfg)
        best=None
        for flip in (1,-1):
            for roll in (0,180):
                R0,t0=frame_rigid(L0,bf,flip,roll)
                R,t,f,L,bf2=place(body,cfg,R0,t0)
                if best is None or f<best[0]: best=(f,R,t,flip,roll)
        f,R,t,flip,roll=best
        ang=np.degrees(np.arccos(np.clip((np.trace(R)-1)/2,-1,1)))
        print('side %s: flip %+d roll %3d cost %.2fmm angle %.1f deg |t| %.1f mm'%(cfg['side'],flip,roll,f*1000,ang,np.linalg.norm(t)*1000))
        res[cfg['side']]=(R,t,L0,bf)
    P=body.P.copy()
    for s,(R,t,L0,bf) in res.items():
        idx=L0['idx']; P[idx]=(R@body.P[idx].T).T+t
    for cfg in (handlib.LEFT,handlib.RIGHT):
        s=cfg['side']; R,t,L0,bf=res[s]; idx=L0['idx']
        X=(R@body.P[idx].T).T+t; gd=L0['gd']
        wr=body.joint_pos('LeftHand' if s=='l' else 'RightHand')
        print('side %s: farthest hand vertex -> wrist joint %.1f mm (rig %.1f mm)'%(s,np.linalg.norm(X[np.argmax(gd)]-wr)*1000,np.linalg.norm(bf['tips']['3']-wr)*1000))
    np.save('/workspace/handfit/step1_P.npy',P)
    export_full(body,'/workspace/handfit/body.step1.glb',P,body.J,body.W)
    G2=model.Body('/workspace/handfit/body.step1.glb')
    print('exported body.step1.glb, rest-skin err %.4f mm'%(np.abs(G2.skin_rest()-P).max()*1000))
