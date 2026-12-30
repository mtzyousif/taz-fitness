import json, struct, numpy as np, sys
from PIL import Image, ImageDraw
path=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_skinned.glb"
b=open(path,"rb").read(); off=12; ch=[]
while off<len(b):
    cl,ct=struct.unpack_from("<II",b,off); ch.append((ct,off+8,cl)); off+=8+cl
j=json.loads(b[ch[0][1]:ch[0][1]+ch[0][2]].decode()); bin0=b[ch[1][1]:ch[1][1]+ch[1][2]]
def acc(i):
    a=j["accessors"][i]; bv=j["bufferViews"][a["bufferView"]]
    dt={5126:np.float32,5121:np.uint8,5123:np.uint16,5125:np.uint32}[a["componentType"]]
    n={"SCALAR":1,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]]
    arr=np.frombuffer(bin0,dtype=dt,count=a["count"]*n,offset=bv.get("byteOffset",0)+a.get("byteOffset",0))
    return arr.reshape(a["count"],n) if n>1 else arr
prim=j["meshes"][0]["primitives"][0]
P=acc(prim["attributes"]["POSITION"]).astype(np.float64)
J=acc(prim["attributes"]["JOINTS_0"]).astype(np.int64)
W=acc(prim["attributes"]["WEIGHTS_0"]).astype(np.float64)
I=acc(prim["indices"]).astype(np.int64).reshape(-1,3)
skin=j["skins"][0]; IBM=acc(skin["inverseBindMatrices"]).astype(np.float64).reshape(-1,4,4).transpose(0,2,1)  # column-major in the file
nodes=j["nodes"]; parent={}
for i,n in enumerate(nodes):
    for c in n.get("children",[]): parent[c]=i
def local(i):
    n=nodes[i]; M=np.eye(4)
    if "matrix" in n: return np.array(n["matrix"],float).reshape(4,4).T
    t=n.get("translation",[0,0,0]); q=n.get("rotation",[0,0,0,1]); s=n.get("scale",[1,1,1])
    x,y,z,w=q
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M[:3,:3]=R@np.diag(s); M[:3,3]=t; return M
def world(i, override=None):
    M=np.eye(4); chain=[]
    while True:
        chain.append(i)
        if i not in parent: break
        i=parent[i]
    for k in reversed(chain):
        M=M@ (override.get(k) if override and k in override else local(k))
    return M
def rot(axis, deg):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); M=np.eye(4)
    if axis=='x': M[1,1]=c;M[1,2]=-s;M[2,1]=s;M[2,2]=c
    if axis=='y': M[0,0]=c;M[0,2]=s;M[2,0]=-s;M[2,2]=c
    if axis=='z': M[0,0]=c;M[0,1]=-s;M[1,0]=s;M[1,1]=c
    return M
joints=skin["joints"]
def lbs(override=None):
    M=np.stack([world(jn,override) for jn in joints])   # joint world
    T=M@IBM
    out=np.zeros_like(P)
    for k in range(4):
        Tk=T[J[:,k]]
        p=np.einsum('nij,nj->ni',Tk[:,:3,:3],P)+Tk[:,:3,3]
        out+=W[:,k:k+1]*p
    return out
rest=lbs()
print("verts",len(P),"tris",len(I),"joints",len(joints),"IBM",IBM.shape)
print("rest skinning error mm: max",round(float(np.abs(rest-P).max()*1000),4))
name2node={nodes[jn].get("name"):jn for jn in joints}
def pose(node_name, axis, deg):
    jn=name2node[node_name]
    return {jn: local(jn)@rot(axis,deg)}
def edge_stats(V):
    e=np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]])
    L=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1)*1000
    return np.median(L), np.percentile(L,99), L.max()
print("rest edges mm: median %.2f p99 %.2f max %.2f"%edge_stats(P))
for bone,deg in (("lowerarm01.L",120),("upperarm01.L",90),("finger2-1.L",60),("lowerleg01.L",100)):
    jn=name2node[bone]; head=world(jn)[:3,3]
    best=None
    for axis in ("x","y","z"):
        V=lbs(pose(bone,axis,deg)); d=np.linalg.norm(V-P,axis=1)*1000
        sel=d>5.0
        r=float(np.linalg.norm(P[sel]-head,axis=1).max()*1000) if sel.any() else 1.0
        ratio=float(d.max()/(2*np.sin(np.radians(deg)/2)*r))
        es=edge_stats(V)
        if best is None or d.max()>best[1]: best=(axis,float(d.max()),int((d>5).sum()),r,ratio,es)
    axis,mx,nm,r,ratio,es=best
    print("pose %-12s %3d deg about %s: max move %6.1f mm, %4d verts moved >5mm, furthest vertex %5.0f mm from the joint, ratio %.3f (1.000 = rigid), edges median %.2f p99 %.2f max %.2f"%(bone,deg,axis,mx,nm,r,ratio,es[0],es[1],es[2]))

# render rest and bent elbow side by side
def render(V,W_,H_):
    V=V.copy(); V[:,1]-=V[:,1].min(); st=V[:,1].max(); s=(H_*0.88)/st
    u=W_/2+V[:,0]*s; v=H_-14-V[:,1]*s
    img=Image.new('RGB',(W_,H_),(255,255,255)); dr=ImageDraw.Draw(img)
    tri=V[I]; n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); ln=np.linalg.norm(n,axis=1); ln[ln==0]=1
    n=n/ln[:,None]; Lt=np.array([-0.35,0.45,0.82]); Lt/=np.linalg.norm(Lt)
    sh=0.30+0.70*np.clip(n@Lt,0,1); order=np.argsort(tri[:,:,2].mean(1))
    for t in order:
        a=sh[t]; col=tuple(int(255*c) for c in (0.80*a+0.12,0.72*a+0.12,0.68*a+0.12))
        dr.polygon([(u[I[t,0]],v[I[t,0]]),(u[I[t,1]],v[I[t,1]]),(u[I[t,2]],v[I[t,2]])],fill=col)
    return img
posed=lbs(pose("lowerarm01.L",'x',120))
a=render(P,320,460); c=render(posed,320,460)
comp=Image.new('RGB',(648,460),(255,255,255)); comp.paste(a,(0,0)); comp.paste(c,(328,0)); comp.save("out/skinned_rest_vs_bent.png")
print("wrote out/skinned_rest_vs_bent.png")
