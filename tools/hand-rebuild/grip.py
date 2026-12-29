import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
from scipy.spatial import cKDTree

import os
BODYP=os.environ.get('GRIPBODY','/workspace/handfit/body.step5.glb')
b=model.Body(BODYP); cfg=handlib.LEFT; S='Left'
L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
wr=b.joint_pos('LeftHand')
# fix the 2<->5 swap by matching mesh tips to bone tips
def gap(dm,db):
    return np.linalg.norm(L['tips'][dm]-bf['tips'][db])*1000
direct=sum(gap(d,d) for d in ['2','3','4','5'])
swap=gap('2','5')+gap('5','2')+gap('3','3')+gap('4','4')
mapping={'2':'2','3':'3','4':'4','5':'5','1':'1'}
if swap<direct: mapping={'2':'5','5':'2','3':'3','4':'4','1':'1'}
print("digit map",mapping,"direct %.1f swap %.1f mm"%(direct,swap))
names=handlib.digit_bone_names('l')
# rest world matrices
W0,_=b.G.world_matrices()
def world_from(body,overrides):
    loc={}
    for i,node in enumerate(body.g['nodes']):
        M=body.G.local_matrix(node)
        if i in overrides:
            a,th=overrides[i]
            R4=np.eye(4); R4[:3,:3]=rot(a,th)
            M=M@R4
        loc[i]=M
    W={}
    def calc(i):
        if i in W: return W[i]
        p=body.parent.get(i)
        W[i]=(calc(p)@loc[i]) if p is not None else loc[i]
        return W[i]
    for i in range(len(body.g['nodes'])): calc(i)
    return W
def skin(P,W):
    acc=np.zeros((len(P),4))
    Ph=np.c_[P,np.ones(len(P))]
    for k in range(4):
        jn=b.J[:,k]; w=b.W[:,k]
        T=np.array([(W[b.joint_nodes[j]]@b.IBM[j]) for j in jn])
        acc+=w[:,None]*np.einsum('nij,nj->ni',T,Ph)
    return acc[:,:3]
def rot(axis,ang):
    a=np.asarray(axis,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
def quat_from_R(Rm):
    tr=np.trace(Rm)
    if tr>0:
        s=np.sqrt(tr+1)*2; w=0.25*s
        x=(Rm[2,1]-Rm[1,2])/s; y=(Rm[0,2]-Rm[2,0])/s; z=(Rm[1,0]-Rm[0,1])/s
    else:
        i=np.argmax(np.diag(Rm))
        if i==0:
            s=np.sqrt(1+Rm[0,0]-Rm[1,1]-Rm[2,2])*2
            w=(Rm[2,1]-Rm[1,2])/s; x=0.25*s; y=(Rm[0,1]+Rm[1,0])/s; z=(Rm[0,2]+Rm[2,0])/s
        elif i==1:
            s=np.sqrt(1+Rm[1,1]-Rm[0,0]-Rm[2,2])*2
            w=(Rm[0,2]-Rm[2,0])/s; x=(Rm[0,1]+Rm[1,0])/s; y=0.25*s; z=(Rm[1,2]+Rm[2,1])/s
        else:
            s=np.sqrt(1+Rm[2,2]-Rm[0,0]-Rm[1,1])*2
            w=(Rm[1,0]-Rm[0,1])/s; x=(Rm[0,2]+Rm[2,0])/s; y=(Rm[1,2]+Rm[2,1])/s; z=0.25*s
    return np.array([x,y,z,w])
# palm normal & bar axis from bones
n=bf['nb']; n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row)
finger_dir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); finger_dir/=np.linalg.norm(finger_dir)
bar_axis=np.cross(n,finger_dir).ravel(); bar_axis/=np.linalg.norm(bar_axis)
finger_dir=finger_dir.ravel(); n=np.asarray(n,float).ravel()
print("palm normal",np.round(n,3),"bar axis",np.round(bar_axis,3),"mcp centre",np.round(np.mean(list(mcp.values()),0),4))
# grip angles
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65),'1':(40,25,25,25)}
overrides={}
for d,bd in mapping.items():
    ch=names[d]
    for i,nm in enumerate(ch):
        if nm not in b.node_of: continue
        ni=b.node_of[nm]
        # flexion axis in world: perpendicular to finger dir and palm normal
        if d!='1':
            axw=np.asarray(bar_axis,float).ravel()
        else:
            axw=np.cross(n,np.asarray(bf['tips']['1']-bf['chains']['1'][0],float).ravel())
        axw=axw/np.linalg.norm(axw)
        Rw=W0[ni][:3,:3]
        axl=Rw.T@axw
        ang=np.radians(ANG[d][min(i,len(ANG[d])-1)])
        if abs(ang)>1e-9: overrides[ni]=(axl,ang)
Wg=world_from(b,overrides)
P=skin(b.P,Wg)
tips={}; tips_idx={}
for d,bd in mapping.items():
    sel=L['digits'][d]
    idx=np.where(sel)[0]
    dd=L['a'][sel]
    j=idx[np.argmax(dd)]
    tips_idx[d]=j
    tips[d]=P[L['idx'][j]]
print("posed tips vs wrist:",{d:round(float(np.linalg.norm(tips[d]-wr)*1000),1) for d in tips})
# bar: solve offset along palm normal so fingertips touch a 14mm radius bar
rad=0.014   # metres (28 mm bar)
c0=np.mean(list(mcp.values()),0)
def tipdist(off):
    c=c0+n*off
    out={}
    for d in tips:
        v=tips[d]-c
        r=np.linalg.norm(v-(v@bar_axis)*bar_axis)
        out[d]=float(r-rad)
    return out
best=None
for off in np.arange(0.0,0.06,0.001):
    dd=tipdist(off)
    v=[dd[d] for d in ['2','3','4','5']]
    s=abs(np.mean(v))
    if best is None or s<best[0]: best=(s,off,dd)
s,off,dd=best
print("bar offset %.1f mm along palm normal; fingertip dist to surface (mm):"%off)
for d in sorted(dd): print("   digit %s: %+.2f"%(d,dd[d]*1000))
np.save('/tmp/grip_tips.npy',np.array([tips[d] for d in sorted(tips)]))
# render: hand + bar
Pp=P.copy()
res=(820,820)
th=np.linspace(0,2*np.pi,24,endpoint=False)
c=c0+n*off
seg=[]
barpts=[]
for t in np.linspace(-0.10,0.10,25):
    ring=c+bar_axis*t+ (np.cross(bar_axis,n))[:,None]*0
for ang in (0.0,):
    pass
# draw bar as a cylinder mesh
def cyl(c,ax,r,L=0.20,nseg=20):
    e1=np.cross(ax,[0,1.0,0]); e1/=np.linalg.norm(e1); e2=np.cross(ax,e1)
    V=[];F=[]
    for i,(t) in enumerate((-L/2,L/2)):
        for k in range(nseg):
            a=2*np.pi*k/nseg
            V.append(c+ax*t+r*(np.cos(a)*e1+np.sin(a)*e2))
    V=np.array(V)
    for k in range(nseg):
        k2=(k+1)%nseg
        F.append([k,k2,nseg+k2]); F.append([k,nseg+k2,nseg+k])
    return V,np.array(F)
Vb,Fb=cyl(c,bar_axis,rad/1000)
allP=np.vstack([Pp,Vb])
allF=np.vstack([b.I,Fb+len(Pp)])
col=np.tile(np.array([0.62,0.60,0.58]),(len(allP),1))
col[:len(Pp)]=np.array([0.85,0.55,0.45]); col[len(Pp):]=np.array([0.35,0.35,0.38])
ctr=np.mean(Pp[np.isin(b.comp,cfg['hand'])],0)
for name,dirv,up in (('a',(1.0,-0.25,-0.15),(0,1,0)),('b',(0.0,-0.6,-1.0),(0,1,0)),('c',(0.3,-1.0,0.2),(0,0,1))):
    cam=ctr+np.array(dirv)*0.40
    img=R.render(allP,allF,cam=cam,target=ctr,up=up,ortho=0.34,res=res,colors=col)
    R.save(img,'/workspace/handfit/g_%s.png'%name)
print("rendered")
