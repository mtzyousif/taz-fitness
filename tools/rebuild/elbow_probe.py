"""Elbow deformation study on a skinned GLB: weight profile, inversion angle, crease area."""
import json,struct,numpy as np,sys
path=sys.argv[1]; mode=sys.argv[2] if len(sys.argv)>2 else "base"
b=open(path,"rb").read(); off=12; ch=[]
while off<len(b):
    cl,ct=struct.unpack_from("<II",b,off); ch.append((ct,off+8,cl)); off+=8+cl
j=json.loads(b[ch[0][1]:ch[0][1]+ch[0][2]].decode()); bin0=b[ch[1][1]:ch[1][1]+ch[1][2]]
def acc(i):
    a=j["accessors"][i]; bv=j["bufferViews"][a["bufferView"]]
    dt={5126:np.float32,5123:np.uint16,5125:np.uint32}[a["componentType"]]
    n={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]]
    return np.frombuffer(bin0,dtype=dt,count=a["count"]*n,offset=bv.get("byteOffset",0)+a.get("byteOffset",0)).reshape(a["count"],n) if n>1 else np.frombuffer(bin0,dtype=dt,count=a["count"],offset=bv.get("byteOffset",0)+a.get("byteOffset",0))
pr=j["meshes"][0]["primitives"][0]
P=acc(pr["attributes"]["POSITION"]).astype(np.float64); I=acc(pr["indices"]).astype(np.int64).reshape(-1,3)
J=acc(pr["attributes"]["JOINTS_0"]).astype(np.int64); W=acc(pr["attributes"]["WEIGHTS_0"]).astype(np.float64)
skin=j["skins"][0]; IBM=acc(skin["inverseBindMatrices"]).astype(np.float64).reshape(-1,4,4).transpose(0,2,1)
names=[j["nodes"][n].get("name") for n in skin["joints"]]; joints=skin["joints"]
nodes=j["nodes"]; parent={}
for i,n in enumerate(nodes):
    for c in n.get("children",[]): parent[c]=i
def local(i):
    n=nodes[i]; M=np.eye(4); t=n.get("translation",[0,0,0]); x,y,z,w=n.get("rotation",[0,0,0,1])
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M[:3,:3]=R; M[:3,3]=t; return M
def world(i,ov=None):
    M=np.eye(4); ch2=[]
    while True:
        ch2.append(i)
        if i not in parent: break
        i=parent[i]
    for k in reversed(ch2): M=M@(ov.get(k,local(k)) if ov else local(k))
    return M
def rot(axis,deg,pt):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); k=np.array(axis,float); k/=np.linalg.norm(k)
    K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]])
    R=np.eye(3)*c+np.sin(a)*K+(1-c)*np.outer(k,k)
    M=np.eye(4); M[:3,:3]=R; M[:3,3]=pt-R@pt; return M
def lbs(ov=None, wts=None):
    M=np.stack([world(jn,ov) for jn in joints]); T=M@IBM
    Wt=W if wts is None else wts
    out=np.zeros_like(P)
    for k in range(4):
        Tk=T[J[:,k]]
        out+=Wt[:,k:k+1]*(np.einsum('nij,nj->ni',Tk[:,:3,:3],P)+Tk[:,:3,3])
    return out
idx={n:i for i,n in enumerate(names)}
E=world(joints[idx["lowerarm01.L"]])[:3,3]; A=world(joints[idx["shoulder01.L"]])[:3,3]; Wr=world(joints[idx["wrist.L"]])[:3,3]
axis=np.array([1.0,0.0,0.0])   # medial-lateral: the elbow flexes in the sagittal plane
print("elbow axis (medial-lateral, world x):",axis)
elbow_joint_node=joints[idx["lowerarm01.L"]]
def pose(deg): return {elbow_joint_node: local(elbow_joint_node)@rot(axis,deg,E)}
# weight profile across the crease
d=np.linalg.norm(P-E,axis=1)
band=d<0.06
slots=[idx[n] for n in ("upperarm01.L","upperarm02.L","lowerarm01.L","lowerarm02.L")]
infl=(W[band]>0.01).sum(1)
two=W[band][:, [list(J[band][i]).index(s) if s in J[band][i] else 0 for i in range(band.sum())]] if False else None
print(f"vertices within 60 mm of the elbow: {band.sum()}")
print(f"  influences per vertex > 0.01: mean {infl.mean():.2f}, min {infl.min()}, max {infl.max()}")
dominant=np.array([names[k] for k in J[:,0]])
for n in ("upperarm01.L","upperarm02.L","lowerarm01.L","lowerarm02.L"):
    m=band&(dominant==n); print(f"  dominant {n:12s}: {int(m.sum())} vertices, mean weight {W[m,0].mean() if m.any() else 0:.2f}")
# inversion and area
tris=I[np.isin(J[:,0],slots)[I].any(1)] if False else I
n0=None
rest=lbs()
n0=np.cross(rest[tris[:,1]]-rest[tris[:,0]],rest[tris[:,2]]-rest[tris[:,0]])
sel=np.isin(I, np.where(band)[0]).any(1)
tris=I[sel]; n0=np.cross(rest[tris[:,1]]-rest[tris[:,0]],rest[tris[:,2]]-rest[tris[:,0]])
def stats(deg,ov=None,wts=None):
    V=lbs(ov,wts); n1=np.cross(V[tris[:,1]]-V[tris[:,0]],V[tris[:,2]]-V[tris[:,0]])
    a0=np.linalg.norm(n0,axis=1); a1=np.linalg.norm(n1,axis=1); ok=(a0>1e-12)&(a1>1e-12)
    dot=(n0[ok]*n1[ok]).sum(1)/(a0[ok]*a1[ok])
    return int((dot<-0.2).sum()), float(a1.sum()/a0.sum())
print("angle  inverted  area ratio")
first=None
for deg in range(0,150,5):
    inv,ar=stats(deg,pose(deg))
    if inv and first is None: first=deg
    if deg%15==0 or (inv and deg<70): print(f"  {deg:3d}   {inv:5d}     {ar:.3f}")
print("first inverted face at",first)

# smoothed two-bone blend over a wider band, then re-test
armax=(Wr-A); armax/=np.linalg.norm(armax)
sdist=(P-E)@armax
band2=np.abs(sdist)<0.07
w2=W.copy()
iu=idx["upperarm02.L"]; il=idx["lowerarm01.L"]
t=np.clip((sdist[band2]+0.07)/0.14,0,1)
w2[band2]=0.0
w2[band2,0]=np.where(J[band2,0]==iu,1-t,np.where(J[band2,0]==il,t,0.0))
# vertices whose dominant bone is neither: leave on their dominant bone
keep=~np.isin(J[band2,0],[iu,il])
w2[band2][keep]=0.0
w2[band2][keep,0]=1.0
w2[band2][keep,1:]=0.0
w2[band2,1]=np.where(J[band2,0]==iu,t,np.where(J[band2,0]==il,1-t,0.0))
w2[band2,2:]=0.0
print("\nsmoothed blend over 140 mm band:")
first2=None
for deg in range(0,150,5):
    inv,ar=stats(deg,pose(deg),w2)
    if inv and first2 is None: first2=deg
print("  first inverted face with the smoothed two-bone blend:",first2)
