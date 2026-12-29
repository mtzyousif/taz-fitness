import sys; sys.path.insert(0,'.')
import numpy as np
from scipy.cluster.vq import kmeans2
import model, handlib, handlib2
from handlib import kabsch

def hand_frame_mesh(body, cfg, k=10):
    idx,pts,wl,loops,amask=handlib2.hand_region(body,cfg)
    gd=handlib2.geodesic(pts,wl,k=k)
    Wm=pts[wl].mean(0)
    # axes: long = farthest geodesic vertex; thickness = PCA smallest of hand shells
    far=pts[np.argmax(gd)]
    u=far-Wm; u/=np.linalg.norm(u)
    shell=np.isin(body.comp,cfg['hand'][:-1]) if len(cfg['hand'])>1 else np.isin(body.comp,cfg['hand'])
    sp=body.P[shell]; X=sp-sp.mean(0)
    w_,V=np.linalg.eigh(X.T@X/len(X))
    n=V[:,0]; n=n-np.dot(n,u)*u; n/=np.linalg.norm(n)
    wv=np.cross(n,u); wv/=np.linalg.norm(wv)
    d=pts-Wm
    a=d@u; b=d@wv; c=d@n
    # thumb side: the side with fewer/ shorter protrusion at mid a -> detect by max |b| at a in [0.5,0.8]*amax
    amax=a.max()
    mid=(a>0.5*amax)&(a<0.85*amax)
    bmin,bmax=b[mid].min(),b[mid].max()
    thumb_side = -1 if abs(bmin)>abs(bmax) else 1
    # thumb: vertices on the thumb side beyond the palm width at mid-a
    thr = 0.55*max(abs(bmin),abs(bmax))
    thumb_sel = mid & (np.sign(b)==thumb_side) & (np.abs(b)>thr)
    # fingers: a > 0.55 amax, excluding thumb
    fsel=(a>0.55*amax)&~thumb_sel
    bf=b[fsel]
    cent,_=kmeans2(bf.reshape(-1,1),4,minit='++',seed=0)
    cent=np.sort(cent.ravel())
    if thumb_side<0: cent=cent[::-1]   # index nearest thumb
    order=np.argsort(cent)
    lab_f=np.zeros(len(bf),int)
    for i,cc in enumerate(cent): lab_f[np.argmin(np.abs(bf[:,None]-cent[None,:]),axis=1)==i]=i
    digits={}
    # digit ids: nearest thumb = 2 ... farthest = 5
    ids=['2','3','4','5']
    for i,dg in enumerate(ids):
        sel=np.zeros(len(pts),bool); sel[np.where(fsel)[0][lab_f==i]]=True
        digits[dg]=sel
    digits['1']=thumb_sel
    tips={}
    for dg,sel in digits.items():
        tips[dg]=pts[sel][np.argmax(a[sel])]
    return dict(idx=idx,pts=pts,wl=wl,gd=gd,Wm=Wm,u=u,n=n,w=wv,a=a,b=b,c=c,
                digits=digits,tips=tips,amask=amask,loops=loops,thumb_side=thumb_side,cent=cent)

def bone_frame(body,cfg):
    return handlib.bone_frame(body,cfg)

def rigid(body,cfg,verbose=True):
    L=hand_frame_mesh(body,cfg); bf=bone_frame(body,cfg)
    A=[];B=[]
    A.append(L['Wm'])
    # wrist bone: use LeftHand
    B.append(bf['Wb'])
    for d in ['1','2','3','4','5']:
        A.append(L['tips'][d]); B.append(bf['tips'][d])
    A=np.array(A);B=np.array(B)
    Rm,t=kabsch(A,B)
    if verbose:
        mv=(Rm@A.T).T+t
        print('  landmark residuals mm:',[round(np.linalg.norm(mv[i]-B[i])*1000,1) for i in range(len(A))])
    return L,bf,Rm,t

if __name__=='__main__':
    b=model.Body()
    for cfg in (handlib.LEFT,handlib.RIGHT):
        print('=== side',cfg['side'])
        L,bf,Rm,t=rigid(b,cfg)
        print('  cluster sizes',{d:int(L['digits'][d].sum()) for d in L['digits']})
        print('  kmeans centres mm',np.round(L['cent']*1000,1),'thumb_side',L['thumb_side'])
        print('  mesh tips', {d:np.round(L['tips'][d],4).tolist() for d in ['1','2','3','4','5']})
        print('  bone tips', {d:np.round(bf['tips'][d],4).tolist() for d in ['1','2','3','4','5']})
