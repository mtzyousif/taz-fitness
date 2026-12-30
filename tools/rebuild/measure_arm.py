import json,struct,numpy as np,sys
def load(p):
    b=open(p,"rb").read(); off=12; ch=[]
    while off<len(b):
        cl,ct=struct.unpack_from("<II",b,off); ch.append((ct,off+8,cl)); off+=8+cl
    j=json.loads(b[ch[0][1]:ch[0][1]+ch[0][2]].decode()); bin0=b[ch[1][1]:ch[1][1]+ch[1][2]]
    def acc(i):
        a=j["accessors"][i]; bv=j["bufferViews"][a["bufferView"]]
        dt={5126:np.float32,5123:np.uint16,5125:np.uint32}[a["componentType"]]
        n={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]]
        return np.frombuffer(bin0,dtype=dt,count=a["count"]*n,offset=bv.get("byteOffset",0)+a.get("byteOffset",0)).reshape(a["count"],n) if n>1 else np.frombuffer(bin0,dtype=dt,count=a["count"],offset=bv.get("byteOffset",0)+a.get("byteOffset",0))
    nodes=j["nodes"]; parent={}
    for i,n in enumerate(nodes):
        for c in n.get("children",[]): parent[c]=i
    def local(i):
        n=nodes[i]; M=np.eye(4); t=n.get("translation",[0,0,0]); x,y,z,w=n.get("rotation",[0,0,0,1])
        R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        M[:3,:3]=R; M[:3,3]=t; return M
    def world(i):
        M=np.eye(4); ch2=[]
        while True:
            ch2.append(i)
            if i not in parent: break
            i=parent[i]
        for k in reversed(ch2): M=M@local(k)
        return M
    skin=j["skins"][0]; names=[nodes[n].get("name") for n in skin["joints"]]
    jp={n: world(skin["joints"][k])[:3,3]*1000 for k,n in enumerate(names)}
    P=[]
    for i,n in enumerate(nodes):
        if n.get("mesh") is None: continue
        M=world(i)
        for pr in j["meshes"][n["mesh"]]["primitives"]:
            P.append((acc(pr["attributes"]["POSITION"]).astype(np.float64)@M[:3,:3].T+M[:3,3])*1000)
    return np.vstack(P), jp
def measure(p):
    P,jp=load(p)
    floor=P[:,1].min(); P=P.copy(); P[:,1]-=floor
    jp={k:(v-np.array([0,floor,0])) for k,v in jp.items()}
    sh=jp["shoulder01.L"][1]; el=jp["lowerarm01.L"][1]
    def pick(y0,y1):
        m=(P[:,1]>=y0)&(P[:,1]<=y1)&(P[:,0]>0); q=P[m]; return q[np.argmax(q[:,0])]
    a=pick(sh-55,sh+30); r=pick(el-20,el+20)
    hand=P[(P[:,0]>0)]
    return float(np.linalg.norm(a-r)), a, r, float(hand[:,0].max()), float(P[:,1].max())
for p in sys.argv[1:]:
    d,a,r,mx,cr=measure(p)
    print(f"{p}: acromion->radiale {d:6.1f}  acromion {np.round(a,1)}  radiale {np.round(r,1)}  fingertip x {mx:.1f}  crown {cr:.1f}")
