import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3
b=model.Body('/workspace/handfit/body.step5.glb')
L=lm3.hand_frame_mesh(b,handlib.LEFT); bf=lm3.bone_frame(b,handlib.LEFT)
W0,_=b.G.world_matrices()
idx=L['idx']; nH=len(idx)
mapd={'2':'5','5':'2','3':'3','4':'4','1':'1'}
names=handlib.digit_bone_names('l')
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row)
rowmid=(mcp['2']+mcp['5'])/2
# crease plateau on the mid-line
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]
ax=(palmv-cmcp)@fdir; lat=(palmv-rowmid)@row
cand=palmv[(ax>-0.032)&(ax<0.006)&(np.abs(lat)<0.012)]
proj=(cand-cmcp)@n
plateau=cand[proj<proj.min()+0.004]
Pcrease=plateau.mean(0); palm_dir=-n
# vertex groups by dominant bone
Jh=b.J[idx]; Wh=b.W[idx]
dom=Jh[np.arange(nH),np.argmax(Wh,1)]
prox={}; tips={}
for d in ['2','3','4','5']:
    bn=names[d][1]; jj=b.jidx[bn]
    prox[d]=np.where(dom==jj)[0]
for d in ['1','2','3','4','5']:
    sel=L['digits'][d]; i=np.where(sel)[0]; tips[d]=i[np.argmax(L['a'][sel])]
print("proximal-phalanx vertex counts:",{d:len(prox[d]) for d in prox})
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65)}
def rot(axv,ang):
    a=np.asarray(axv,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
def skinhand(ov):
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
    T=np.zeros((nH,4,4))
    for k in range(4):
        jn=Jh[:,k]
        M4=np.array([W[b.joint_nodes[j]]@b.IBM[j] for j in jn])
        T+=Wh[:,k][:,None,None]*M4
    P=np.einsum('nij,nj->ni',T,np.c_[b.P[idx],np.ones(nH)])
    return P[:,:3]
def pose(s,th,ts,depth,thumb=True):
    ov={}
    for d in ['2','3','4','5']:
        for i,nm in enumerate(names[d]):
            if nm not in b.node_of: continue
            ni=b.node_of[nm]; ang=np.radians(ANG[d][min(i,3)]*s[d])
            if abs(ang)>1e-9: ov[ni]=(W0[ni][:3,:3].T@bar_axis,ang)
    if thumb:
        for i,nm in enumerate([x for x in names['1'] if x in b.node_of]):
            ni=b.node_of[nm]
            ang=np.radians(th) if i==0 else np.radians(30*ts)
            axu=np.cross(palm_dir,bar_axis) if i==0 else bar_axis
            if abs(ang)>1e-9: ov[ni]=(W0[ni][:3,:3].T@axu/np.linalg.norm(axu),ang)
    return ov
def gaps(s,th,ts,depth):
    P=skinhand(pose(s,th,ts,depth))
    bc=Pcrease+palm_dir*(0.014+depth)
    def sd(Pv):
        v=Pv-bc; return np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-0.014
    g={d:float(sd(P[prox[d]]).min()) for d in prox}
    tt=P[tips['1']]
    v=tt-bc; tg=float(np.linalg.norm(v-(v@bar_axis)*bar_axis)-0.014)
    side=float((tt-bc)@palm_dir)
    return g,tg,side,P
def score(s,th,ts,depth):
    g,tg,side,P=gaps(s,th,ts,depth)
    sc=max(abs(v) for v in g.values())
    pen=max(0.0,-0.001-min(g.values()))
    thumb=abs(tg)+ (0.0 if side<0 else 0.02*(side))
    return sc+200*pen+2*thumb, g,tg,side
s={d:0.8 for d in '2345'}; th=70.0; ts=1.0; depth=-0.007
best=score(s,th,ts,depth)
print("start score %.4f"%best[0],best[1],best[2],best[3])
for it in range(5):
    for d in ['2','3','4','5']:
        bb=None
        for v in np.arange(0.15,1.35,0.03):
            s2=dict(s); s2[d]=v
            r=score(s2,th,ts,depth)
            if bb is None or r[0]<bb[0]: bb=(r[0],v,r)
        s[d]=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(-0.018,0.008,0.001):
        r=score(s,th,ts,v)
        if bb is None or r[0]<bb[0]: bb=(r[0],v,r)
    depth=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(20,100,4):
        r=score(s,v,ts,depth)
        if bb is None or r[0]<bb[0]: bb=(r[0],v,r)
    th=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(0.3,1.7,0.1):
        r=score(s,th,v,depth)
        if bb is None or r[0]<bb[0]: bb=(r[0],v,r)
    ts=bb[1]; best=bb[2]
    print("iter %d score %.4f depth %.1f mm thumb %.0f/%.1f"%(it,best[0],depth*1000,th,ts),{k:round(v,2) for k,v in s.items()},best[1],round(best[2],2),round(best[3],2))
g,tg,side,P=gaps(s,th,ts,depth)
print("\nFINAL: depth %+.1f mm ; scales %s ; thumb swing %.0f flex %.1f"%(
    depth*1000,{k:round(v,2) for k,v in s.items()},th,ts))
print("  proximal phalanx to bar surface (mm):"," ".join("%s %+.2f"%(d,g[d]*1000) for d in ['2','3','4','5']))
print("  thumb tip %+.2f mm from bar, %+.1f mm along the palm normal (%s)"%(tg*1000,side*1000,"far side" if side<0 else "NEAR side"))
bc=Pcrease+palm_dir*(0.014+depth)
np.save('/tmp/grip_solution.npy',np.array([depth,th,ts]+[s[d] for d in ['2','3','4','5']]+list(bc)))
print("\nALL FIVE:")
print("  1 proximal phalanx to bar:"," ".join("%s %+.2f"%(d,g[d]*1000) for d in ['2','3','4','5']),
      "-> max |gap| %.2f mm"%max(abs(g[d])*1000 for d in ['2','3','4','5']))
tipsP={d:P[tips[d]] for d in ['1','2','3','4','5']}
print("  2 fingertips vs the bar axis:"," ".join("%s %+.1f"%(d,(tipsP[d]-bc)@palm_dir*1000) for d in ['2','3','4','5']))
print("  3 thumb tip %+.2f mm from the surface, %+.1f mm along the palm normal"%(tg*1000,side*1000))
v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-0.014
print("  4 penetration: %d hand vertices inside by >1 mm (worst %+.2f mm)"%((dd<-0.001).sum(),dd.min()*1000))
print("  5 axis between index and little MCPs: %s (%.1f / %.1f mm)"%(
    "PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL",((mcp['2']-bc)@row)*1000,((mcp['5']-bc)@row)*1000))
import render as R
def cyl(c,ax_,rr,Lh=0.30,nseg=20):
    e1=np.cross(ax_,[0,1.0,0]); e1/=np.linalg.norm(e1); e2=np.cross(ax_,e1)
    V=[]
    for t in (-Lh/2,Lh/2):
        for k in range(nseg):
            a=2*np.pi*k/nseg; V.append(c+ax_*t+rr*(np.cos(a)*e1+np.sin(a)*e2))
    V=np.array(V); F=[]
    for k in range(nseg):
        k2=(k+1)%nseg; F.append([k,k2,nseg+k2]); F.append([k,nseg+k2,nseg+k])
    return V,np.array(F)
Vb,Fb=cyl(bc,bar_axis,0.014)
inH=np.zeros(len(b.P),bool); inH[idx]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[idx]=np.arange(nH); Fh=mapv[Fh]
allP=np.vstack([P,Vb]); allF=np.vstack([Fh,Fb+nH])
col=np.tile(np.array([246,234,208])/255.0,(len(allP),1)); col[nH:]=np.array([0.40,0.42,0.47])
ctr=np.mean(P,0)
for name,camv in (('row',bar_axis),('n',palm_dir),('fdir',fdir)):
    cam=ctr+np.asarray(camv,float)*0.42
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.30,res=(900,900),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=3.4)
    R.save(img,'/workspace/handfit/g4_%s.png'%name)
print("rendered g4_row g4_n g4_fdir")
