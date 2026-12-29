import sys; sys.path.insert(0,'.')
import numpy as np
from model import Body

LEFT  = dict(hand=[35,36,38], arm=[37], side='l', bones=dict(wrist='LeftHand'))
RIGHT = dict(hand=[12,11,14], arm=[13], side='r', bones=dict(wrist='RightHand'))

def sanitize(nm): return nm.replace(' ','_').replace('.','')

def digit_bone_names(side):
    s='l' if side=='l' else 'r'
    ordn={'2':'2nd','3':'3rd','4':'4th','5':'5th'}
    out={}
    for d in ['2','3','4','5']:
        o=ordn[d]
        meta=f'Metacarpal bone-{o} finger.{s}'
        prox=f'Proximal phalanx of hand-{o} finger.{s}' if d!='3' else f'LeftFingerBase' if s=='l' else f'RightFingerBase'
        mid=f'Middle phalanx of hand-{o} finger.{s}'
        dist=f'Distal phalanx of hand-{o} finger.{s}'
        out[d]=[meta,prox,mid,dist]
    out['1']=[('LeftThumb' if s=='l' else 'RightThumb'),
              f'Proximal phalanx of hand-1st finger.{s}',
              f'Distal phalanx of hand-1st finger.{s}']
    return out

def boundary_loops(I, mask):
    """return list of vertex-index arrays, one per boundary loop, for vertices where mask is True"""
    idx=np.where(mask)[0]; remap=-np.ones(len(mask),int); remap[idx]=np.arange(len(idx))
    sub=I[mask[I].all(1)]; S=remap[sub]
    from collections import defaultdict
    cnt=defaultdict(int)
    for t in S:
        for a,b in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):
            cnt[(min(a,b),max(a,b))]+=1
    bnd=[e for e,c in cnt.items() if c==1]
    # group into loops
    adj=defaultdict(list)
    for a,b in bnd: adj[a].append(b); adj[b].append(a)
    seen=set(); loops=[]
    for a,b in bnd:
        if a in seen: continue
        loop=[a]; seen.add(a); cur=a; prev=None
        while True:
            nxts=[x for x in adj[cur] if x!=prev]
            if not nxts: break
            nxt=nxts[0]
            if nxt==a: break
            if nxt in seen and nxt!=a: break
            loop.append(nxt); seen.add(nxt); prev,cur=cur,nxt
            if len(loop)>20000: break
        loops.append(idx[np.array(loop)])
    return loops

def hand_frame(body, cfg):
    """mesh-side landmarks: wrist centre, 5 tips, digit clusters, palm normal"""
    hmask=np.isin(body.comp, cfg['hand'])
    amask=np.isin(body.comp, cfg['arm'])
    P=body.P
    # wrist loop: hand-region boundary loop nearest the arm
    loops=boundary_loops(body.I, hmask)
    arm_pts=P[amask]
    best=None
    for lp in loops:
        c=P[lp].mean(0)
        d=np.linalg.norm(arm_pts-c,axis=1).min()
        if best is None or d<best[0]: best=(d,lp)
    wloop=best[1]; Wm=P[wloop].mean(0)
    # long axis: farthest vertex from wrist
    hv=P[hmask]
    r=np.linalg.norm(hv-Wm,axis=1)
    far=hv[r>np.percentile(r,90)]
    u=far.mean(0)-Wm; u/=np.linalg.norm(u)
    for _ in range(5):
        a=(hv-Wm)@u
        sel=(a>0.5*a.max())
        u2=hv[sel].mean(0)-Wm
        u2/=np.linalg.norm(u2); u=u2
    # palm normal from hand shells only (PCA thickness)
    shell=np.isin(body.comp, [c for c in cfg['hand'] if c!=cfg['hand'][-1]]) if len(cfg['hand'])>1 else hmask
    sp=P[shell]; c0=sp.mean(0); X=sp-c0
    w,V=np.linalg.eigh(X.T@X/len(X))
    n=V[:,0]; n=n-np.dot(n,u)*u; n/=np.linalg.norm(n)
    # tips by greedy farthest point with suppression
    tips=[]
    cand=hv.copy(); rad=r.copy()
    for i in range(5):
        k=np.argmax(rad)
        tips.append(cand[k].copy())
        rad[np.linalg.norm(cand-cand[k],axis=1)<0.030]=-1
    tips=np.array(tips)
    # order tips by angle in the palm plane
    e2=np.cross(n,u); e2/=np.linalg.norm(e2)
    ang=np.array([np.arctan2(np.dot(t-Wm,e2), np.dot(t-Wm,u)) for t in tips])
    order=np.argsort(ang); tips=tips[order]; ang=ang[order]
    # digit clusters: nearest tip
    d2=np.linalg.norm(hv[:,None,:]-tips[None,:,:],axis=2)
    cl=d2.argmin(1)
    return dict(Wm=Wm, u=u, n=n, tips=tips, ang=ang, wloop=wloop, hmask=hmask, amask=amask,
                tips_idx=np.where(hmask)[0][np.argsort(d2,axis=0)[0]], cluster=cl, hv=hv)

def bone_frame(body, cfg):
    s=cfg['side']
    db=digit_bone_names(s)
    Wb=body.joint_pos(cfg['bones']['wrist'])
    chains={}
    for d,names in db.items():
        pts=[]
        for nm in names:
            if nm not in body.jidx: pts.append(None)
            else: pts.append(body.joint_pos(nm))
        chains[d]=pts
    # tip = last joint + direction*len of last segment*0.8
    tips={}
    for d,pts in chains.items():
        a,b=pts[-2],pts[-1]
        dvec=b-a; L=np.linalg.norm(dvec); dvec/=L
        tips[d]=b+dvec*(L*0.8)
    # palm normal from 3 knuckles
    a=chains['2'][1]; b=chains['3'][1]; c=chains['5'][1]
    nb=np.cross(b-a,c-a); nb/=np.linalg.norm(nb)
    u=body.joint_pos(db['3'][-1]) if db['3'][-1] in body.jidx else chains['3'][-1]
    u=tips['3']-Wb; u/=np.linalg.norm(u)
    return dict(Wb=Wb, chains=chains, tips=tips, nb=nb, u=u)

def kabsch(A,B):
    """rigid transform mapping A->B (rows are points)"""
    ca=A.mean(0); cb=B.mean(0)
    H=(A-ca).T@(B-cb)
    U,S,Vt=np.linalg.svd(H)
    d=np.sign(np.linalg.det(Vt.T@U.T))
    D=np.diag([1,1,d])
    R=Vt.T@D@U.T
    t=cb-R@ca
    return R,t
