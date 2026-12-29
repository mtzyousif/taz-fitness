import sys; sys.path.insert(0,'.')
import numpy as np
from scipy.sparse import coo_matrix, identity, vstack as spvstack
from scipy.sparse.linalg import spsolve
import model, handlib, handlib2, lm3
from handlib import kabsch

def seg_dist(pts,segs):
    best=np.full(len(pts),np.inf)
    for a,b in segs:
        ab=b-a; L2=ab@ab
        t=np.clip(((pts-a)@ab)/max(L2,1e-12),0,1)
        best=np.minimum(best,np.linalg.norm(pts-(a+t[:,None]*ab),axis=1))
    return best

def chains(bf):
    out={}
    for d in ['1','2','3','4','5']:
        pts=[p for p in bf['chains'][d] if p is not None]
        out[d]=dict(joints=pts, segs=[(pts[i],pts[i+1]) for i in range(len(pts)-1)])
    return out

def frame_rigid(L,bf,flip=1,roll=0):
    ua,na=L['u'],L['n']; ub,nb=bf['u'],bf['nb']
    def basis(u,n):
        u=u/np.linalg.norm(u); n=n-np.dot(n,u)*u; n/=np.linalg.norm(n)
        w=np.cross(n,u); w/=np.linalg.norm(w); return np.stack([u,w,n],1)
    A=basis(ua,na); B=basis(ub,nb)
    if flip<0: B=B@np.diag([1,-1,-1])
    R0=B@A.T
    u=ub/np.linalg.norm(ub); th=np.radians(roll)
    c,s=np.cos(th),np.sin(th); K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]])
    Rm=(np.eye(3)+s*K+(1-c)*K@K)@R0
    t=bf['Wb']-Rm@L['Wm']
    return Rm,t

def digit_frames(L,bf,ch):
    """per-digit rigid: root centroid -> chain[0], tip -> bone tip, roll from global frame"""
    out={}
    for d,sel in L['digits'].items():
        if sel.sum()<8: continue
        gd=L['gd']; sub=gd[sel]
        lo=sub.min(); ring=sel&(gd<lo+0.014)
        root=L['pts'][ring].mean(0) if ring.sum()>=3 else L['pts'][sel].mean(0)
        tip=L['pts'][sel][np.argmax(gd[sel])]
        bt=bf['tips'][d]; bm=ch[d]['joints'][0]
        # rotation: align (tip-root) to (bt-bm), plus roll from the mesh frame
        v0=tip-root; v0/=np.linalg.norm(v0); v1=bt-bm; v1/=np.linalg.norm(v1)
        ax=np.cross(v0,v1); s=np.linalg.norm(ax); c=np.dot(v0,v1)
        if s<1e-8: Rd=np.eye(3)
        else:
            ax/=s; K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]])
            Rd=np.eye(3)+s*K+(1-c)*K@K
        t=bm-Rd@root
        out[d]=(Rd,t,root,tip,ring)
    return out

def fit_hand(body,cfg,flip=1,roll=0,smooth_iters=1,lam=3.0):
    L=lm3.hand_frame_mesh(body,cfg); bf=lm3.bone_frame(body,cfg); ch=chains(bf)
    Rp,tp=frame_rigid(L,bf,flip,roll)
    pts=L['pts']; n=len(pts)
    df=digit_frames(L,bf,ch)
    x=pts@Rp.T+tp          # palm/global rigid
    init=x.copy()
    for d,(Rd,td,root,tip,ring) in df.items():
        sel=L['digits'][d]
        x[sel]=pts[sel]@Rd.T+td
        init[sel]=x[sel]
    # kNN graph laplacian
    from scipy.spatial import cKDTree
    k=8; t=cKDTree(pts); dd,ii=t.query(pts,k=k+1)
    rows=[];cols=[];vals=[]
    for i in range(n):
        for jj in range(1,k+1):
            if dd[i,jj]>0.035: continue
            rows.append(i);cols.append(ii[i,jj]);vals.append(1.0)
    W=coo_matrix((vals,(rows,cols)),shape=(n,n)).tocsr()
    W=(W+W.T)*0.5
    deg=np.asarray(W.sum(1)).ravel(); deg[deg==0]=1
    Lm=identity(n,format='csr')-coo_matrix((np.ones(len(W.data)),W.nonzero()),shape=(n,n)).multiply(1/deg[:,None])
    # anchors
    anchors=[]; targets=[]
    for d,(Rd,td,root,tip,ring) in df.items():
        sel=L['digits'][d]
        i_tip=np.where(sel)[0][np.argmax(L['gd'][sel])]
        anchors.append(i_tip); targets.append(bf['tips'][d])
        ring_idx=np.where(ring)[0]
        for i in ring_idx: anchors.append(i); targets.append(init[i])
    for i in L['wl']:
        anchors.append(int(i)); targets.append(init[int(i)])
    anchors=np.array(anchors); targets=np.array(targets)
    A=spvstack([Lm, lam*identity(n,format='csr')[anchors]]).tocsr()
    b=np.vstack([Lm@x, lam*targets])
    xs=np.column_stack([spsolve(A,b[:,j]) for j in range(3)])
    return dict(L=L,bf=bf,ch=ch,x=xs,init=init,Rp=Rp,tp=tp,df=df)
