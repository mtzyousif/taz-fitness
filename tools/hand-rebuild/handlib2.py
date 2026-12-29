import sys; sys.path.insert(0,'.')
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from model import Body
from handlib import boundary_loops, digit_bone_names, kabsch, LEFT, RIGHT

def knn_graph(pts, k=10, maxd=0.04):
    t=cKDTree(pts); d,idx=t.query(pts,k=k+1)
    rows=[];cols=[];vals=[]
    for i in range(len(pts)):
        for jj in range(1,k+1):
            j=idx[i,jj]; w=d[i,jj]
            if w>maxd: continue
            rows.append(i);cols.append(j);vals.append(w)
    return coo_matrix((vals,(rows,cols)),shape=(len(pts),len(pts))).tocsr()

def geodesic(pts, sources, k=10, maxd=0.04):
    G=knn_graph(pts,k,maxd)
    return dijkstra(G, directed=False, indices=sources, min_only=True)

def hand_region(body, cfg):
    hmask=np.isin(body.comp,cfg['hand']); amask=np.isin(body.comp,cfg['arm'])
    idx=np.where(hmask)[0]; pts=body.P[idx]
    loops=boundary_loops(body.I,hmask)
    arm_pts=body.P[amask]
    best=None
    for lp in loops:
        c=body.P[lp].mean(0); d=np.linalg.norm(arm_pts-c,axis=1).min()
        if best is None or d<best[0]: best=(d,lp)
    wloop=best[1]
    wl_local=np.array([np.where(idx==i)[0][0] for i in wloop])
    return idx, pts, wl_local, loops, amask

def side_landmarks(body, cfg, k=10):
    idx, pts, wl_local, loops, amask = hand_region(body,cfg)
    Wm=pts[wl_local].mean(0)
    gd=geodesic(pts, wl_local, k=k)
    rad=gd.copy(); cand=[]
    for _ in range(8):
        i=int(np.nanargmax(rad)); cand.append(i)
        rad[gd < gd[i]+0.035] = -1
    cand=np.array(cand); cand=cand[np.argsort(gd[cand])[::-1]]
    keep=[]
    for i in cand:
        if all(np.linalg.norm(pts[i]-pts[j])>0.030 for j in keep): keep.append(i)
        if len(keep)==5: break
    tips=np.array(keep)
    G=knn_graph(pts,k,0.04)
    D=dijkstra(G,directed=False,indices=tips,min_only=False)
    lab=np.argmin(D,axis=0)
    u=pts[tips].mean(0)-Wm; u/=np.linalg.norm(u)
    shell=np.isin(body.comp,[c for c in cfg['hand']])
    sp=body.P[shell]; c0=sp.mean(0); X=sp-c0
    w,V=np.linalg.eigh(X.T@X/len(X)); n=V[:,0]
    n=n-np.dot(n,u)*u; n/=np.linalg.norm(n)
    e2=np.cross(n,u); e2/=np.linalg.norm(e2)
    ang=np.array([np.arctan2(np.dot(pts[t]-Wm,e2),np.dot(pts[t]-Wm,u)) for t in tips])
    gdt=gd[tips]
    thumb=int(np.argmin(gdt))
    others=sorted([i for i in range(5) if i!=thumb], key=lambda i:ang[i])
    return dict(idx=idx, pts=pts, Wm=Wm, wl_local=wl_local, tips=tips, lab=lab, gd=gd, D=D,
                u=u, n=n, e2=e2, ang=ang, thumb=thumb, others=others, hmask=np.isin(body.comp,cfg['hand']),
                amask=amask, gdt=gdt, loops=loops)
