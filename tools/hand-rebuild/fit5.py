import sys; sys.path.insert(0,'.')
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
import model, handlib, handlib2, lm3
from fit4 import frame_rigid, digit_frames, chains, seg_dist

def knn(pts,k=10,maxd=0.04):
    t=cKDTree(pts); d,i=t.query(pts,k=k+1)
    rows=[];cols=[];vals=[]
    for a in range(len(pts)):
        for j in range(1,k+1):
            if d[a,j]>maxd: continue
            rows.append(a);cols.append(i[a,j]);vals.append(d[a,j])
    return coo_matrix((vals,(rows,cols)),shape=(len(pts),len(pts))).tocsr()

def geo_to_seeds(G, seeds):
    return dijkstra(G,directed=False,indices=np.asarray(seeds),min_only=True)

def fit_hand(body,cfg,roll=None,sigma=0.025,verbose=False):
    L=lm3.hand_frame_mesh(body,cfg); bf=lm3.bone_frame(body,cfg); ch=chains(bf)
    pts=L['pts']; n=len(pts); G=knn(pts)
    palm_sel=L['gd']<0.10
    meta=[ch[d]['segs'][0] for d in ['1','2','3','4','5']]
    best=None
    for flip in (1,-1):
        for r in range(0,360,45):
            Rp,tp=frame_rigid(L,bf,flip,r)
            x=pts[palm_sel]@Rp.T+tp
            sc=seg_dist(x,meta).mean()
            if best is None or sc<best[0]: best=(sc,flip,r,Rp,tp)
    sc,flip,r,Rp,tp=best
    if roll is not None: Rp,tp=frame_rigid(L,bf,flip,roll)
    if verbose: print('  palm roll %d flip %+d palm->metacarpal %.1fmm'%(r,flip,sc*1000))
    df=digit_frames(L,bf,ch)
    controls=[(Rp,tp,geo_to_seeds(G,np.where(palm_sel)[0]))]
    for d,(Rd,td,root,tip,ring) in df.items():
        controls.append((Rd,td,geo_to_seeds(G,np.where(L['digits'][d])[0])))
    Ws=np.array([np.exp(-(np.nan_to_num(g,nan=9)/sigma)**2) for (R_,t_,g) in controls])
    Ws/=Ws.sum(0)[None,:]+1e-12
    x=np.zeros_like(pts)
    for k,(R_,t_,g) in enumerate(controls):
        x+=Ws[k][:,None]*(pts@R_.T+t_)
    return dict(L=L,bf=bf,ch=ch,x=x,df=df,palm=(Rp,tp),weights=Ws,roll=r,flip=flip,sigma=sigma)

if __name__=='__main__':
    b=model.Body()
    for cfg in (handlib.LEFT,handlib.RIGHT):
        r=fit_hand(b,cfg,verbose=True)
        L=r['L']; ch=r['ch']; x=r['x']
        print('=== side',cfg['side'],'roll',r['roll'],'flip',r['flip'])
        for d in ['1','2','3','4','5']:
            sel=L['digits'][d]; dd=seg_dist(x[sel],ch[d]['segs'])
            print('  digit %s n=%3d mean %5.1f p90 %5.1f max %5.1f mm'%(d,sel.sum(),dd.mean()*1000,np.percentile(dd,90)*1000,dd.max()*1000))
        palm=L['gd']<0.10
        meta=[ch[d]['segs'][0] for d in ['1','2','3','4','5']]
        print('  palm->metacarpal mean %.1f mm'%(seg_dist(x[palm],meta).mean()*1000))
        print('  wrist loop centroid',x[L['wl']].mean(0).round(4),'bone wrist',r['bf']['Wb'].round(4))
        print('  max vertex displacement %.1f mm'%(np.linalg.norm(x-L['pts'],axis=1).max()*1000))
