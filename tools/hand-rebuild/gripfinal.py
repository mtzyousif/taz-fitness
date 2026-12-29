import sys; sys.path.insert(0,'.')
exec(open('sweep.py').read().split('print("\\nA.')[0])
tipi={d:np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])] for d in '12345'}
def rotm(a,ang):
    a=np.asarray(a,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
nd=np.where(~digmask)[0]
axn=((L['pts'][nd]-cmcp)@fdir); latn=((L['pts'][nd]-rowmid)@row)
inband=(axn>-0.032)&(axn<0.006)&(np.abs(latn)<0.045)
allow=np.where(inband,0.005,0.001)
def skin(A,depth,tilt,phi,theta,tau):
    ax2=rotm(n,np.radians(tilt))@bar_axis
    ov={}
    for d in '2345':
        for i,nm in enumerate(names[d]):
            if nm not in b.node_of: continue
            a=np.radians(A[d][min(i,3)])
            if abs(a)>1e-9: ov[b.node_of[nm]]=(W0[b.node_of[nm]][:3,:3].T@ax2,a)
    e1=np.cross(palm_dir,ax2); e1/=np.linalg.norm(e1)
    axs=np.cos(np.radians(phi))*e1+np.sin(np.radians(phi))*ax2; axs/=np.linalg.norm(axs)
    for i,nm in enumerate(tchain):
        a=np.radians(theta) if i==0 else np.radians(32*tau)
        if abs(a)>1e-9: ov[b.node_of[nm]]=(W0[b.node_of[nm]][:3,:3].T@(axs if i==0 else ax2),a)
    return skinhand(ov)
def score(A,depth,tilt,phi,theta,tau,detail=False):
    P=skin(A,depth,tilt,phi,theta,tau)
    ax2=rotm(n,np.radians(tilt))@bar_axis; bc=Pc+palm_dir*(r+depth)
    v=P-bc; dd=np.linalg.norm(v-(v@ax2)[:,None]*ax2,axis=1)-r
    pen=0.0
    for d in '12345':
        sel=L['digits'][d]; pen+=max(0.0,-dd[sel].min()-0.001)
    pen+=float(np.maximum(0.0,-dd[nd]-allow).sum())
    g={d:float(dd[prox[d]].min()) for d in '2345'}
    con=sum(abs(g[d]) for d in g)
    wrap=sum(max(0.0,(P[tipi[d]]-bc)@palm_dir) for d in '2345')
    tg=float(dd[tipi['1']]); tside=float((P[tipi['1']]-bc)@palm_dir)
    th=abs(tg)+max(0.0,tside+0.002)*3
    sc=1000*pen+500*con+500*wrap+300*th
    if detail: return sc,P,bc,ax2,dd,g
    return sc
A={d:[0.0,85.0,35.0,45.0] for d in '2345'}
depth,tilt,phi,theta,tau=0.003,0.0,10,115,1.1
print("start %.4f"%score(A,depth,tilt,phi,theta,tau))
for it in range(6):
    for d in '2345':
        for j,(lo,hi,st) in enumerate(((20,105,5),(0,110,5),(20,85,5))):
            bb=None
            for v in np.arange(lo,hi+1e-9,st):
                A2={k:list(A[k]) for k in A}; A2[d][j]=v
                s=score(A2,depth,tilt,phi,theta,tau)
                if bb is None or s<bb[0]: bb=(s,v)
            A[d][j]=bb[1]
    bb=None
    for v in np.arange(0.002,0.0101,0.0005):
        s=score(A,v,tilt,phi,theta,tau)
        if bb is None or s<bb[0]: bb=(s,v)
    depth=bb[1]
    bb=None
    for v in np.arange(-10,10.1,1.0):
        s=score(A,depth,v,phi,theta,tau)
        if bb is None or s<bb[0]: bb=(s,v)
    tilt=bb[1]
    bb=None
    for v in range(0,91,5):
        s=score(A,depth,tilt,v,theta,tau)
        if bb is None or s<bb[0]: bb=(s,v)
    phi=bb[1]
    bb=None
    for v in range(20,125,5):
        s=score(A,depth,tilt,phi,v,tau)
        if bb is None or s<bb[0]: bb=(s,v)
    theta=bb[1]
    bb=None
    for v in np.arange(0.3,2.0,0.1):
        s=score(A,depth,tilt,phi,theta,v)
        if bb is None or s<bb[0]: bb=(s,v)
    tau=bb[1]
    print("iter %d score %.4f depth %+.1f tilt %+.0f thumb %d/%d/%.1f"%(it,score(A,depth,tilt,phi,theta,tau),depth*1000,tilt,phi,theta,tau))
sc,P,bc,ax2,dd,g=score(A,depth,tilt,phi,theta,tau,detail=True)
print("\nSOLUTION depth %+.1f mm  tilt %+.0f deg  thumb phi %d swing %d flex %.1f"%(depth*1000,tilt,phi,theta,tau))
for d in '2345':
    print("  finger %s: MCP %.0f  PIP %.0f  DIP %.0f deg"%(d,A[d][1],A[d][2],A[d][3]))
print("CHECK 1 proximal phalanges: "+" ".join("%s %+.2f"%(d,g[d]*1000) for d in '2345')+"  (limit 3.00)")
print("CHECK 2 fingertips along the palm normal: "+" ".join("%s %+.1f"%(d,(P[tipi[d]]-bc)@palm_dir*1000) for d in '2345'))
print("CHECK 3 thumb tip %+.2f mm from the surface, %+.1f mm along the palm normal"%(dd[tipi['1']]*1000,(P[tipi['1']]-bc)@palm_dir*1000))
print("CHECK 4 penetration:")
for d in '12345':
    sel=L['digits'][d]; m=(dd<-0.001)&sel
    print("   digit %s: %d vertices, worst %+.2f mm"%(d,int(m.sum()),dd[sel].min()*1000))
mp=(dd[nd]<-allow)
print("   palm/other: %d beyond allowance, worst %+.2f mm (crease band 5.00, elsewhere 1.00)"%(int(mp.sum()),dd[nd].min()*1000))
print("   TOTAL beyond limits: %d"%int(((dd<-0.001)&digmask).sum()+mp.sum()))
print("CHECK 5 axis between the MCPs: %s (%+.1f / %+.1f mm)"%("PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL",(mcp['2']-bc)@row*1000,(mcp['5']-bc)@row*1000))
import json; json.dump({'depth':depth,'tilt':tilt,'phi':phi,'theta':theta,'tau':tau,'A':A},open('/workspace/handfit/gripfinal.json','w'),indent=1)
