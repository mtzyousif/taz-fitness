import sys; sys.path.insert(0,'.')
exec(open('sweep.py').read().split('print("\\nA.')[0])
SC={'2':0.96,'3':0.90,'4':0.78,'5':0.51}
A={d:[0.0,88.0*SC[d],100.0*SC[d],65.0*SC[d]] for d in '2345'}
phi,theta,tau,depth=10,115,1.1,0.003
tipi={d:np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])] for d in '12345'}
def skin_angles(A,depth,phi=phi,theta=theta,tau=tau):
    ov={}
    for d in '2345':
        for i,nm in enumerate(names[d]):
            if nm not in b.node_of: continue
            a=np.radians(A[d][min(i,3)])
            if abs(a)>1e-9: ov[b.node_of[nm]]=(W0[b.node_of[nm]][:3,:3].T@bar_axis,a)
    e1=np.cross(palm_dir,bar_axis); e1/=np.linalg.norm(e1)
    axs=np.cos(np.radians(phi))*e1+np.sin(np.radians(phi))*bar_axis; axs/=np.linalg.norm(axs)
    for i,nm in enumerate(tchain):
        a=np.radians(theta) if i==0 else np.radians(32*tau)
        if abs(a)>1e-9: ov[b.node_of[nm]]=(W0[b.node_of[nm]][:3,:3].T@(axs if i==0 else bar_axis),a)
    return skinhand(ov)
def report(A,depth,tag):
    P=skin_angles(A,depth); bc=Pc+palm_dir*(r+depth)
    v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    digv=np.zeros(nH,bool)
    for d in L['digits']: digv|=L['digits'][d]
    g={d:float(dd[prox[d]].min()) for d in prox}
    print("\n%s"%tag)
    print("  CHECK 1 proximal phalanges: "+" ".join("%s %+.2f"%(d,g[d]*1000) for d in '2345')+" -> max |gap| %.2f mm"%max(abs(x) for x in g.values()))
    print("  CHECK 2 fingertips past the axis: "+" ".join("%s %+.1f"%(d,(P[tipi[d]]-bc)@palm_dir*1000) for d in '2345'))
    print("  CHECK 4 per region:")
    tot=0
    for d in '12345':
        sel=np.zeros(nH,bool); sel[L['digits'][d]]=True
        m=(dd<-0.001)&sel
        if len(m): tot+=len(m)
        print("     digit %s %d vertices worst %+.2f"%(d,len(m),dd[sel].min()*1000 if sel.any() else 0))
    m=(dd<-0.002)&~digv; tot+=len(m)
    print("     palm %d vertices worst %+.2f ; total %d"%(len(m),dd[~digv].min()*1000,tot))
    return dd,digv,g,bc,P
report(A,depth,"BEFORE (one scale per finger on a fixed 0/88/100/65 ratio)")
for d in '2345':
    sel=np.zeros(nH,bool); sel[L['digits'][d]]=True
    best=None
    for it in range(3):
        for j,(lo,hi,step) in enumerate(((0,100,5),(0,115,5),(0,85,5))):
            bb=None
            for v in np.arange(lo,hi+1e-9,step):
                A2={k:list(A[k]) for k in A}; A2[d][j]=v
                P=skin_angles(A2,depth); bc=Pc+palm_dir*(r+depth)
                vv=P-bc; dd=np.linalg.norm(vv-(vv@bar_axis)[:,None]*bar_axis,axis=1)-r
                pen=max(0.0,-dd[sel].min()-0.001)
                sc=1000*pen+100*max(0.0,abs(dd[prox[d]].min())-0.003)
                tipf=1.0 if (P[tipi[d]]-bc)@palm_dir<0 else 0.0
                sc+= -0.5*tipf
                if bb is None or sc<bb[0]: bb=(sc,v)
            A[d][j]=bb[1]
    print("  digit %s angles -> MCP %.0f PIP %.0f DIP %.0f"%(d,A[d][1],A[d][2],A[d][3]))
dd,digv,g,bc,P=report(A,depth,"AFTER (three angles per finger solved independently)")
