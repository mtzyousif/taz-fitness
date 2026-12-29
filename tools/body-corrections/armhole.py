import numpy as np
from collections import defaultdict
from scipy.spatial import cKDTree
from geom import Body
from skin import Rig
import poses as PS

def loops(B):
    I=B.I; E=np.sort(np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),axis=1)
    u,cnt=np.unique(E,axis=0,return_counts=True); be=u[cnt==1]
    adj=defaultdict(list)
    for a,b in be: adj[a].append(b); adj[b].append(a)
    seen=set(); out=[]
    for v in adj:
        if v in seen: continue
        st=[v]; comp=[]
        while st:
            x=st.pop()
            if x in seen: continue
            seen.add(x); comp.append(x)
            st+= [y for y in adj[x] if y not in seen]
        out.append(comp)
    return out

B=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
LS=loops(B)
# right armhole: loop with centroid x<-0.2, y 0.9..1.4
cand=[L for L in LS if len(L)==80]
L=cand[0] if cand[0][0]<0 else cand[1]
print('armhole loop',len(L),'centroid',np.round(B.P[L].mean(0),3))
torso=np.where((B.armw<1e-6))[0]
torso=torso[(B.P[torso,1]>0.9)&(B.P[torso,1]<1.45)&(np.abs(B.P[torso,0])<0.30)]
print('torso ref verts',len(torso))
def gap(P,tag):
    tr=cKDTree(P[torso]); d,_=tr.query(P[L])
    print('%-10s gap to torso surface: min %.2f  mean %.2f  max %.2f mm | over 2mm: %d/%d'%(tag,d.min()*1000,d.mean()*1000,d.max()*1000,(d>0.002).sum(),len(L)))
    return d
g0=gap(B.P,'rest')
r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
for name,fn in (('overhead',PS.pose_A),('squat',PS.pose_B),('twist',PS.pose_C)):
    r.W=r.world(); fn(r); P,N=r.skin(B.P,B.N)
    g=gap(P,name)
    print('           change vs rest: max %+.2f mm, mean %+.2f mm'%((g.max()-g0.max())*1000,(g.mean()-g0.mean())*1000))
