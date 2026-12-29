import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
b=model.Body('/workspace/handfit/body.step5.glb'); cfg=handlib.LEFT
L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
W0,_=b.G.world_matrices()
def rot(ax,ang):
    a=np.asarray(ax,float); a=a/np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
def world_from(ov):
    loc={}
    for i,node in enumerate(b.g['nodes']):
        M=b.G.local_matrix(node)
        if i in ov:
            a,th=ov[i]; R4=np.eye(4); R4[:3,:3]=rot(a,th); M=M@R4
        loc[i]=M
    W={}
    def calc(i):
        if i in W: return W[i]
        p=b.parent.get(i); W[i]=(calc(p)@loc[i]) if p is not None else loc[i]; return W[i]
    for i in range(len(b.g['nodes'])): calc(i)
    return W
def skin(P,W):
    acc=np.zeros((len(P),4)); Ph=np.c_[P,np.ones(len(P))]
    for k in range(4):
        jn=b.J[:,k]; w=b.W[:,k]
        T=np.array([(W[b.joint_nodes[j]]@b.IBM[j]) for j in jn])
        acc+=w[:,None]*np.einsum('nij,nj->ni',T,Ph)
    return acc[:,:3]
mapd={'2':'5','5':'2','3':'3','4':'4','1':'1'}
names=handlib.digit_bone_names('l')
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65)}
def pose_fingers(scale, per=None, extra=None):
    ov={}
    for d,bd in mapd.items():
        if d=='1': continue
        ch=names[d]; s=scale if per is None else per.get(d,scale)
        for i,nm in enumerate(ch):
            if nm not in b.node_of: continue
            ni=b.node_of[nm]; ang=np.radians(ANG[d][min(i,3)]*s)
            if abs(ang)<1e-9: continue
            ov[ni]=(W0[ni][:3,:3].T@bar_axis,ang)
    if extra: ov.update(extra)
    return ov
def tips_of(P):
    out={}
    for d in ['1','2','3','4','5']:
        sel=L['digits'][d]; idx=np.where(sel)[0]; j=idx[np.argmax(L['a'][sel])]
        out[d]=P[L['idx'][j]]
    return out
P1=skin(b.P,world_from(pose_fingers(1.0))); t1=tips_of(P1)
curl=np.mean([t1[d] for d in ['2','3','4','5']],0)-cmcp
palm_dir=n*np.sign(curl@n)
palm_dir=palm_dir-(palm_dir@bar_axis)*bar_axis; palm_dir/=np.linalg.norm(palm_dir)
print("curl dot n %.3f -> palm_dir %s"%(curl@n,np.round(palm_dir,3)))
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]
ax=(palmv-cmcp)@fdir
cand=palmv[(ax>-0.030)&(ax<0.004)]
proj=(cand-cmcp)@palm_dir
Pcrease=cand[np.argmax(proj)]
r=0.014; bar_c=Pcrease+palm_dir*r
print("crease",np.round(Pcrease,4),"palm_dir",np.round(palm_dir,3))
def tipd(P):
    t=tips_of(P); out={}
    for d in t:
        v=t[d]-bar_c; rr=np.linalg.norm(v-(v@bar_axis)*bar_axis)
        out[d]=float(rr-r)
    return out,t
best=None
for s in np.arange(0.35,1.35,0.02):
    dd,t=tipd(skin(b.P,world_from(pose_fingers(s))))
    sc=sum(abs(dd[d]) for d in ['2','3','4','5'])
    if best is None or sc<best[0]: best=(sc,s,dd)
sc,s,dd=best
print("\nGLOBAL SCALE %.2f:"%s, " ".join("%s %+.1f"%(d,dd[d]*1000) for d in ['2','3','4','5']))
per={}
for d in ['2','3','4','5']:
    prev=None; hit=None
    for sd in np.arange(0.25,1.30,0.01):
        p=dict(per); p[d]=sd
        dd2,_=tipd(skin(b.P,world_from(pose_fingers(s,p))))
        v=dd2[d]
        if prev is not None and prev>0 and v<=0: hit=(sd,abs(v),abs(prev)); break
        prev=v
    per[d]=hit[0] if hit else s
dd,_=tipd(skin(b.P,world_from(pose_fingers(s,per))))
print("PER-FINGER",{k:round(v,2) for k,v in per.items()}, " ".join("%s %+.2f"%(d,dd[d]*1000) for d in ['2','3','4','5']))
target=bar_c+palm_dir*(2*r)+((np.asarray(mcp['2'],float)-cmcp)-(np.asarray(mcp['2'],float)-cmcp)@bar_axis*bar_axis)*0.35
bestt=None
tchain=[nm for nm in names['1'] if nm in b.node_of]
for th in np.arange(0,95,5):
    for ts in np.arange(0.2,1.6,0.1):
        ex={}
        for i,nm in enumerate(tchain):
            ni=b.node_of[nm]
            ang=np.radians(th) if i==0 else np.radians(30*ts)
            axu=np.cross(palm_dir,bar_axis) if i==0 else bar_axis
            if abs(ang)>1e-9: ex[ni]=(W0[ni][:3,:3].T@axu/np.linalg.norm(axu),ang)
        P=skin(b.P,world_from(pose_fingers(s,per,ex))); tt=tips_of(P)
        v=tt['1']-bar_c; rr=np.linalg.norm(v-(v@bar_axis)*bar_axis)-r
        far=float(v@(bar_axis))/1.0
        side=(tt['1']-Pcrease)@palm_dir     # >2r means it has come over the top of the bar
        score=abs(rr)+(0.0 if side>0.5*r else 0.05*(0.5*r-side))
        if bestt is None or score<bestt[0]: bestt=(score,th,ts,P)
e,th,ts,P=bestt
dd,_=tipd(P)
print("\nTHUMB swing %.0f flex %.1f tip err %.1f mm ; tip to bar %+.2f mm"%(th,ts,e*1000,dd['1']*1000))
print("ALL FIVE:", " ".join("%s %+.2f"%(d,dd[d]*1000) for d in ['1','2','3','4','5']))
def cyl(c,ax,rr,Lh=0.26,nseg=24):
    e1=np.cross(ax,[0,1.0,0]); e1/=np.linalg.norm(e1); e2=np.cross(ax,e1)
    V=[]
    for t in (-Lh/2,Lh/2):
        for k in range(nseg):
            a=2*np.pi*k/nseg; V.append(c+ax*t+rr*(np.cos(a)*e1+np.sin(a)*e2))
    V=np.array(V); F=[]
    for k in range(nseg):
        k2=(k+1)%nseg; F.append([k,k2,nseg+k2]); F.append([k,nseg+k2,nseg+k])
    return V,np.array(F)
Vb,Fb=cyl(bar_c,bar_axis,r)
H=L['idx']; Pp=P[H]
inH=np.zeros(len(b.P),bool); inH[H]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[H]=np.arange(len(H)); Fh=mapv[Fh]
allP=np.vstack([Pp,Vb]); allF=np.vstack([Fh,Fb+len(Pp)])
SKIN=np.array([246,234,208])/255.0
col=np.tile(SKIN,(len(allP),1)); col[len(Pp):]=np.array([0.40,0.42,0.47])
ctr=np.mean(Pp,0)
for name,camv in (('axis',bar_axis),('perp',palm_dir)):
    cam=ctr+np.asarray(camv,float)*0.45
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.26,res=(860,860),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=3.4)
    R.save(img,'/workspace/handfit/gr_%s.png'%name)
print("rendered")
