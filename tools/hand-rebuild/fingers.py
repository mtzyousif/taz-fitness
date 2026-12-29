import sys; sys.path.insert(0,'.')
exec(open('sweep.py').read().split('print("\\nA.')[0])
tipi={d:np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])] for d in '12345'}
def rotm(a,ang):
    a=np.asarray(a,float); a/=np.linalg.norm(a)
    K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(ang)*K+(1-np.cos(ang))*K@K
nd=np.where(~digmask)[0]
axn=((L['pts'][nd]-cmcp)@fdir); latn=((L['pts'][nd]-rowmid)@row)
allow=np.where((axn>-0.032)&(axn<0.006)&(np.abs(latn)<0.045),0.005,0.001)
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
def full(A,depth,tilt,phi,theta,tau):
    P=skin(A,depth,tilt,phi,theta,tau)
    ax2=rotm(n,np.radians(tilt))@bar_axis; bc=Pc+palm_dir*(r+depth)
    v=P-bc; dd=np.linalg.norm(v-(v@ax2)[:,None]*ax2,axis=1)-r
    return P,bc,dd
A={d:[0.0,85.0,55.0,65.0] for d in '2345'}
depth,tilt,phi,theta,tau=0.0055,5.0,10,115,1.0
def finger_score(d,A_,depth,tilt,phi,theta,tau):
    A2={k:list(A[k]) for k in A}; A2[d]=list(A_)
    P,bc,dd=full(A2,depth,tilt,phi,theta,tau)
    sel=L['digits'][d]
    pen=max(0.0,-dd[sel].min()-0.001)
    g=float(dd[prox[d]].min()); side=float((P[tipi[d]]-bc)@palm_dir)
    return 1000*pen+300*max(0.0,side)+100*max(0.0,abs(g)-0.003)+30*abs(g), g, side, float(dd[sel].min())
print("per-finger fine grid at depth 9.0 mm, tilt 5 deg")
for d in '2345':
    bb=None
    for m in np.arange(40,115,5):
        for p_ in np.arange(10,105,5):
            for dd_ in (40,55,70):
                s=finger_score(d,[0,m,p_,dd_],depth,tilt,phi,theta,tau)
                if bb is None or s[0]<bb[0][0]: bb=(s,[0,m,p_,dd_])
    base=bb[1]
    for m in np.arange(base[1]-4,base[1]+4.1,2):
        for p_ in np.arange(max(0,base[2]-4),base[2]+4.1,2):
            for dd_ in np.arange(max(20,base[3]-8),base[3]+8.1,4):
                s=finger_score(d,[0,m,p_,dd_],depth,tilt,phi,theta,tau)
                if s[0]<bb[0][0]: bb=(s,[0,m,p_,dd_])
    A[d]=[0,bb[1][1],bb[1][2],bb[1][3]]
    print("  digit %s: MCP %.0f PIP %.0f DIP %.0f -> prox %+.2f, tip side %+.1f, own worst %+.2f"%(d,bb[1][1],bb[1][2],bb[1][3],bb[0][1]*1000,bb[0][2]*1000,bb[0][3]*1000))
bb=None
for depth in np.arange(0.004,0.0111,0.0005):
    for tilt in np.arange(0,10.1,1.0):
        P,bc,dd=full(A,depth,tilt,phi,theta,tau)
        pen=sum(max(0.0,-dd[L['digits'][d]].min()-0.001) for d in '12345')+float(np.maximum(0.0,-dd[nd]-allow).sum())
        g={d:float(dd[prox[d]].min()) for d in '2345'}
        con=sum(max(0.0,abs(g[d])-0.003) for d in g)
        side=sum(max(0.0,(P[tipi[d]]-bc)@palm_dir) for d in '2345')
        tg=float(dd[tipi['1']]); ts=float((P[tipi['1']]-bc)@palm_dir)
        sc=1000*pen+300*con+300*side+300*(abs(tg)+max(0.0,ts+0.002)*3)
        if bb is None or sc<bb[0]: bb=(sc,depth,tilt)
print("\ndepth/tilt grid: score %.2f depth %+.1f tilt %+.0f"%bb)
depth,tilt=bb[1],bb[2]
bb2=None
for phi in range(0,91,10):
    for theta in range(20,125,5):
        for tau in np.arange(0.3,1.9,0.1):
            P,bc,dd=full(A,depth,tilt,phi,theta,tau)
            tg=float(dd[tipi['1']]); ts=float((P[tipi['1']]-bc)@palm_dir)
            sel=L['digits']['1']; pen=max(0.0,-dd[sel].min()-0.001)
            sc=1000*pen+300*(abs(tg)+max(0.0,ts+0.002)*3)
            if bb2 is None or sc<bb2[0]: bb2=(sc,phi,theta,tau)
print("thumb re-solve: score %.2f phi %d swing %d flex %.1f"%bb2)
phi,theta,tau=bb2[1],bb2[2],bb2[3]
P,bc,dd=full(A,depth,tilt,phi,theta,tau)
print("\nSOLUTION depth %+.1f mm  tilt %+.0f deg  thumb phi %d swing %d flex %.1f"%(depth*1000,tilt,phi,theta,tau))
for d in '2345': print("  finger %s: MCP %.0f  PIP %.0f  DIP %.0f"%(d,A[d][1],A[d][2],A[d][3]))
print("CHECK 1 proximal phalanges: "+" ".join("%s %+.2f"%(d,float(dd[prox[d]].min())*1000) for d in '2345')+"  (limit 3.00)")
print("CHECK 2 fingertip side (negative = past the axis): "+" ".join("%s %+.1f"%(d,float((P[tipi[d]]-bc)@palm_dir)*1000) for d in '2345'))
print("CHECK 3 thumb tip %+.2f mm from the surface, %+.1f mm along the palm normal"%(float(dd[tipi['1']])*1000,float((P[tipi['1']]-bc)@palm_dir)*1000))
print("CHECK 4 penetration:")
for d in '12345':
    sel=L['digits'][d]; print("   digit %s: %d vertices, worst %+.2f mm"%(d,int(((dd<-0.001)&sel).sum()),float(dd[sel].min())*1000))
mp=(dd[nd]<-allow)
print("   palm/other: %d beyond allowance, worst %+.2f mm"%(int(mp.sum()),float(dd[nd].min())*1000))
print("   TOTAL beyond limits: %d"%int(((dd<-0.001)&digmask).sum()+mp.sum()))
print("CHECK 5 axis between the MCPs: %s"%("PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL"))
import json; json.dump({'depth':depth,'tilt':tilt,'phi':phi,'theta':theta,'tau':tau,'A':A},open('/workspace/handfit/gripfinal.json','w'),indent=1)
