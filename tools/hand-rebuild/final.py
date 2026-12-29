import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
b=model.Body('/workspace/handfit/body.step5.glb')
L=lm3.hand_frame_mesh(b,handlib.LEFT); bf=lm3.bone_frame(b,handlib.LEFT)
W0,_=b.G.world_matrices()
idx=L['idx']; nH=len(idx)
names=handlib.digit_bone_names('l')
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
row=np.asarray(mcp['5']-mcp['2'],float).ravel(); row/=np.linalg.norm(row)
rowmid=(mcp['2']+mcp['5'])/2
palm_dir=-n; r=0.014
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]; pidx=np.where(~digmask)[0]
axp=(palmv-cmcp)@fdir; latp=(palmv-rowmid)@row; depp=(palmv-cmcp)@n
band=(axp>-0.032)&(axp<0.006)
# palm depth profile across the palm's width (the hollow question)
print("palm palmar depth across the width, in the crease band (mm): lateral bin -> deepest point")
for lo,hi in ((-45,-30),(-30,-15),(-15,0),(0,15),(15,30),(30,45)):
    m=band&(latp*1000>=lo)&(latp*1000<hi)
    if m.sum()<3: continue
    print("   lat %+3d..%+3d mm: n=%3d deepest %+.1f mm (most palmar)"%(lo,hi,m.sum(),depp[m].min()*1000))
Jh=b.J[idx]; Wh=b.W[idx]
dom=Jh[np.arange(nH),np.argmax(Wh,1)]
prox={d:np.where(dom==b.jidx[names[d][1]])[0] for d in ['2','3','4','5']}
thsel=np.where(L['digits']['1'])[0]
ANG={'2':(0,88,100,65),'3':(0,88,100,65),'4':(0,88,100,65),'5':(0,88,100,65)}
def rot(a,ang):
    a=np.asarray(a,float); a/=np.linalg.norm(a)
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
        M4=np.array([W[b.joint_nodes[j]]@b.IBM[j] for j in Jh[:,k]])
        T+=Wh[:,k][:,None,None]*M4
    return np.einsum('nij,nj->ni',T,np.c_[b.P[idx],np.ones(nH)])[:,:3]
tchain=[x for x in names['1'] if x in b.node_of]
def pose(s,depth,phi,theta,tau):
    ov={}
    for d in ['2','3','4','5']:
        for i,nm in enumerate(names[d]):
            if nm not in b.node_of: continue
            ni=b.node_of[nm]; a=np.radians(ANG[d][min(i,3)]*s[d])
            if abs(a)>1e-9: ov[ni]=(W0[ni][:3,:3].T@bar_axis,a)
    e1=np.cross(palm_dir,bar_axis); e1/=np.linalg.norm(e1)
    axs=np.cos(np.radians(phi))*e1+np.sin(np.radians(phi))*bar_axis; axs/=np.linalg.norm(axs)
    for i,nm in enumerate(tchain):
        ni=b.node_of[nm]; a=np.radians(theta) if i==0 else np.radians(32*tau)
        axu=axs if i==0 else bar_axis
        if abs(a)>1e-9: ov[ni]=(W0[ni][:3,:3].T@axu,a)
    return ov
def evaluate(s,depth,phi,theta,tau):
    P=skinhand(pose(s,depth,phi,theta,tau))
    crease=palmv[band]
    Pc=crease[depp[band]<depp[band].min()+0.004].mean(0)
    bc=Pc+palm_dir*(r+depth)
    v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    digv=np.zeros(nH,bool)
    for d in L['digits']: digv|=L['digits'][d]
    palmpen=max(0.0,-dd[~digv].min()-0.002)
    digpen=max(0.0,-dd[digv].min()-0.001)
    g={d:float(dd[prox[d]].min()) for d in prox}
    bad=max(0.0,max(abs(g[d]) for d in g)-0.003)
    t=P[thsel[np.argmax(L['a'][L['digits']['1']])]]
    tv=t-bc; tg=float(np.linalg.norm(tv-(tv@bar_axis)*bar_axis)-r); side=float(tv@palm_dir)
    th=abs(tg)+max(0.0,side+0.002)*10
    sc=1000*(palmpen+digpen)+200*bad+3*th
    return sc,bc,dd,g,tg,side,P
s={d:1.0 for d in '2345'}; depth=0.003; phi=10; theta=115; tau=1.1
best=evaluate(s,depth,phi,theta,tau)
print("\nstart score %.4f"%best[0])
for it in range(4):
    for d in ['2','3','4','5']:
        bb=None
        for v in np.arange(0.30,1.30,0.04):
            s2=dict(s); s2[d]=v; rr=evaluate(s2,depth,phi,theta,tau)
            if bb is None or rr[0]<bb[0]: bb=(rr[0],v,rr)
        s[d]=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(-0.006,0.022,0.001):
        rr=evaluate(s,v,phi,theta,tau)
        if bb is None or rr[0]<bb[0]: bb=(rr[0],v,rr)
    depth=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(0,91,10):
        rr=evaluate(s,depth,v,theta,tau)
        if bb is None or rr[0]<bb[0]: bb=(rr[0],v,rr)
    phi=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(60,125,5):
        rr=evaluate(s,depth,phi,v,tau)
        if bb is None or rr[0]<bb[0]: bb=(rr[0],v,rr)
    theta=bb[1]; best=bb[2]
    bb=None
    for v in np.arange(0.5,1.9,0.1):
        rr=evaluate(s,depth,phi,theta,v)
        if bb is None or rr[0]<bb[0]: bb=(rr[0],v,rr)
    tau=bb[1]; best=bb[2]
    print("iter %d score %.4f depth %+.1f phi %.0f theta %.0f tau %.1f"%(it,best[0],depth*1000,phi,theta,tau),
          {k:round(v,2) for k,v in s.items()})
sc,bc,dd,g,tg,side,P=best
digv=np.zeros(nH,bool)
for d in L['digits']: digv|=L['digits'][d]
print("\nFINAL: depth %+.1f mm, scales %s, thumb phi %.0f swing %.0f flex %.1f"%(depth*1000,{k:round(v,2) for k,v in s.items()},phi,theta,tau))
print("CHECK 1 proximal phalanges:"," ".join("%s %+.2f"%(d,g[d]*1000) for d in ['2','3','4','5']),"-> max |gap| %.2f mm"%max(abs(g[d])*1000 for d in g))
tipi={d:np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])] for d in ['1','2','3','4','5']}
print("CHECK 2 fingertips past the axis:"," ".join("%s %+.1f"%(d,(P[tipi[d]]-bc)@palm_dir*1000) for d in ['2','3','4','5']))
print("CHECK 3 thumb: %+.2f mm from surface, %+.1f mm along the palm normal (%s)"%(tg*1000,side*1000,"far side" if side<0 else "NEAR side"))
pen_d=np.where((dd<-0.001)&digv)[0]; pen_p=np.where((dd<-0.002)&~digv)[0]
print("CHECK 4 penetration: digits %d vertices (worst %+.2f mm), palm %d vertices beyond 2 mm (worst %+.2f mm)"%(
    len(pen_d),(dd[digv].min()*1000 if digv.any() else 0),len(pen_p),(dd[~digv].min()*1000 if (~digv).any() else 0)))
if len(pen_p):
    lat=(P[pen_p]-rowmid)@row*1000
    print("   palm penetration lateral position (mm along the row): min %+.1f max %+.1f median %+.1f"%(lat.min(),lat.max(),np.median(lat)))
print("CHECK 5 axis between the MCPs:", "PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL")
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
Vb,Fb=cyl(bc,bar_axis,r)
inH=np.zeros(len(b.P),bool); inH[idx]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[idx]=np.arange(nH); Fh=mapv[Fh]
allP=np.vstack([P,Vb]); allF=np.vstack([Fh,Fb+nH])
col=np.tile(np.array([246,234,208])/255.0,(len(allP),1)); col[nH:]=np.array([0.40,0.42,0.47])
ctr=np.mean(P,0)
for name,camv in (('thumb',palm_dir),('row',bar_axis)):
    cam=ctr+np.asarray(camv,float)*0.42
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.30,res=(900,900),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=3.4)
    R.save(img,'/workspace/handfit/f_%s.png'%name)
print("rendered f_thumb f_row")
