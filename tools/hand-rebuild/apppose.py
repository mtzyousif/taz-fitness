import sys; sys.path.insert(0,'.')
import render as R
exec(open('fingers.py').read().split('print("per-finger fine grid')[0])
r=0.014   # the app's authored barbell handle: 28 mm diameter (lib/taz/grip-poses.json)
POSE={'proximal':88,'middle':100,'distal':65,'tProx':25,'tMid':35,'tDist':30,'abduct':40}
W0,_=b.G.world_matrices()
def head(n):
    n_=b.node_of.get(n); return None if n_ is None else W0[n_][:3,3]
def child_of(bone):
    i=b.node_of.get(bone)
    if i is None: return None
    for j,p in b.parent.items():
        if p==i: return j
    return None
def axis_of(bone):
    i=b.node_of.get(bone)
    if i is None: return None
    ch=child_of(bone)
    if ch is None: return None
    d=W0[ch][:3,3]-W0[i][:3,3]
    if np.linalg.norm(d)<1e-9: return None
    a=np.cross(d/np.linalg.norm(d),n)
    return a/np.linalg.norm(a) if np.linalg.norm(a)>1e-9 else None
def app_pose(sgn,tsgn,depth=0.003):
    ov={}
    for d in '2345':
        for kind,ang in (('proximal',POSE['proximal']),('middle',POSE['middle']),('distal',POSE['distal'])):
            k=1 if kind=='proximal' else (2 if kind=='middle' else 3)
            nm=names[d][k] if len(names[d])>k else None
            if nm is None or nm not in b.node_of: continue
            a=axis_of(nm)
            if a is None: continue
            ov[b.node_of[nm]]=(a,np.radians(sgn*ang))
    # thumb: abduction about the palm normal on the CMC first, then flexion on each bone
    t0=tchain[0]
    if t0 in b.node_of:
        ov[b.node_of[t0]]=(n,np.radians(tsgn*POSE['abduct']))
    for i,(nm,ang) in enumerate(zip(tchain[1:],[POSE['tProx'],POSE['tMid'],POSE['tDist']])):
        if nm not in b.node_of: continue
        a=axis_of(nm)
        if a is None: continue
        ov[b.node_of[nm]]=(a,np.radians(tsgn*ang))
    return ov
def measure(ov,depth):
    P=skinhand(ov); bc=Pc+palm_dir*(r+depth)
    v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    return P,bc,dd
print("the app's authored barbell pose: 88/100/65 per phalanx, thumb abduct 40 then 25/35/30, 28 mm handle")
print("sign | prox gaps (little,ring,middle,index) | tips past axis | thumb tip to bar | penetration")
best=None
for sgn in (1,-1):
    for tsgn in (1,-1):
        P,bc,dd=measure(app_pose(sgn,tsgn),0.003)
        g=[float(dd[prox[d]].min())*1000 for d in '2345']
        tips=[float((P[tipi[d]]-bc)@palm_dir)*1000 for d in '2345']
        th=float(dd[tipi['1']])*1000
        pen=int((dd<-0.001).sum())
        print("  %+d  | %s | %s | %+.2f | %d"%(sgn," ".join("%+.1f"%x for x in g)," ".join("%+.1f"%x for x in tips),th,pen))
        score=sum(abs(x) for x in g)+sum(max(0,x) for x in tips)+abs(th)+0.5*pen
        if best is None or score<best[0]: best=(score,sgn,tsgn)
print("\nbest signs: fingers %+d, thumb %+d"%(best[1],best[2]))
P,bc,dd=measure(app_pose(best[1],best[2]),0.003)
print("CHECK 1 (little,ring,middle,index): "+" ".join("%s %+.2f"%(d,float(dd[prox[d]].min())*1000) for d in '2345'))
print("CHECK 2 tips past the axis: "+" ".join("%s %+.1f"%(d,float((P[tipi[d]]-bc)@palm_dir)*1000) for d in '2345'))
print("CHECK 3 thumb tip %+.2f mm from the bar, %+.1f mm along the palm normal"%(float(dd[tipi['1']])*1000,float((P[tipi['1']]-bc)@palm_dir)*1000))
print("CHECK 4 penetration: %d vertices, worst %+.2f mm"%(int((dd<-0.001).sum()),float(dd.min())*1000))
print("CHECK 5 %s"%("PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL"))
import json; json.dump({'signs':[int(best[1]),int(best[2])],'depth':0.003,'r':r},open('/workspace/handfit/apppose.json','w'))
