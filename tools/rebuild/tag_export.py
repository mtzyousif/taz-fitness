"""Tag the committed rigged body for measurement: same geometry, same skin, one node per region
carrying extras.member, so the ruler can build its region groups and print a figure table."""
import json, struct, numpy as np, sys
src=sys.argv[2] if len(sys.argv)>2 else "repo/public/anatomy/candidates/anny_body_1716_male_skinned.glb"
dst=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_1716_male_skinned_tagged.glb"
b=open(src,"rb").read(); off=12; ch=[]
while off<len(b):
    cl,ct=struct.unpack_from("<II",b,off); ch.append((ct,off+8,cl)); off+=8+cl
j=json.loads(b[ch[0][1]:ch[0][1]+ch[0][2]].decode()); bin0=b[ch[1][1]:ch[1][1]+ch[1][2]]
def acc(i):
    a=j["accessors"][i]; bv=j["bufferViews"][a["bufferView"]]
    dt={5126:np.float32,5123:np.uint16,5125:np.uint32}[a["componentType"]]
    n={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]]
    arr=np.frombuffer(bin0,dtype=dt,count=a["count"]*n,offset=bv.get("byteOffset",0)+a.get("byteOffset",0))
    return arr.reshape(a["count"],n) if n>1 else arr
pr=j["meshes"][0]["primitives"][0]
A={k:acc(v) for k,v in pr["attributes"].items()}
I=acc(pr["indices"]).astype(np.int64).reshape(-1,3)
skin=j["skins"][0]; joint_names=[j["nodes"][n].get("name") for n in skin["joints"]]
IBM=acc(skin["inverseBindMatrices"]).astype(np.float32)
J=A["JOINTS_0"].astype(np.int64); W=A["WEIGHTS_0"].astype(np.float64)
dom=J[np.arange(len(J)), W.argmax(1)]
def region(n):
    if n in ("head","eye.L","eye.R"): return "head"
    if n.startswith("neck"): return "neck"
    side=".L" if n.endswith(".L") else (".R" if n.endswith(".R") else "")
    r=n[:-2] if side else n; suf="_l" if side==".L" else ("_r" if side==".R" else "")
    if r.startswith(("wrist","metacarpal","finger")): return "hand"+suf
    if r.startswith("lowerarm"): return "forearm"+suf
    if r.startswith("upperarm"): return "arm"+suf
    if r.startswith(("clavicle","shoulder")): return "shoulder"+suf
    if r.startswith("upperleg"): return "thigh"+suf
    if r.startswith("lowerleg"): return "shank"+suf
    if r.startswith(("foot","toe")): return "foot"+suf
    if r.startswith("pelvis") or n=="root": return "pelvis"
    return "torso"
vreg=np.array([region(joint_names[k]) for k in dom])
treg=np.array([max(set(vreg[f]),key=list(vreg[f]).count) for f in I])
buf=bytearray(); views=[]; accs=[]; meshes=[]; nodes=[]
def put(arr,ct,ty,count,mn=None,mx=None):
    while len(buf)%4: buf.append(0)
    o=len(buf); buf.extend(arr.tobytes())
    views.append({"buffer":0,"byteOffset":o,"byteLength":arr.nbytes})
    a={"bufferView":len(views)-1,"componentType":ct,"count":int(count),"type":ty}
    if mn is not None: a["min"]=mn; a["max"]=mx
    accs.append(a); return len(accs)-1
# joint nodes and skin first
nodes.append({"name":"Armature"})
bone_node={}
for i,n in enumerate(joint_names):
    s=j["nodes"][skin["joints"][i]]
    nd={"name":n}
    for k in ("translation","rotation","scale","matrix"):
        if k in s: nd[k]=s[k]
    nodes.append(nd); bone_node[i]=len(nodes)-1
for i,n in enumerate(joint_names):
    # rebuild parent links from the source hierarchy
    src_node=skin["joints"][i]; par=None
    for k,nd in enumerate(j["nodes"]):
        if src_node in nd.get("children",[]): par=k
    if par is not None:
        idx=[kk for kk,nd in enumerate(j["nodes"]) if nd is j["nodes"][par]]
        # find position of parent in joint_names
        pname=j["nodes"][par].get("name")
        if pname in joint_names: nodes[bone_node[joint_names.index(pname)]].setdefault("children",[]).append(bone_node[i])
        else: nodes[0].setdefault("children",[]).append(bone_node[i])
    else:
        nodes[0].setdefault("children",[]).append(bone_node[i])
aibm=put(IBM.reshape(-1),5126,"MAT4",len(IBM))
skin_idx=0
mesh_nodes=[]
for r in sorted(set(treg)):
    f=I[treg==r]; used=np.unique(f)
    rem=-np.ones(len(A["POSITION"]),dtype=np.int64); rem[used]=np.arange(len(used))
    idx=rem[f].astype(np.uint32).reshape(-1)
    ap=put(A["POSITION"][used],5126,"VEC3",len(used),A["POSITION"][used].min(0).tolist(),A["POSITION"][used].max(0).tolist())
    an=put(A["NORMAL"][used],5126,"VEC3",len(used))
    au=put(A["TEXCOORD_0"][used],5126,"VEC2",len(used))
    aj=put(A["JOINTS_0"][used],5123,"VEC4",len(used))
    aw=put(A["WEIGHTS_0"][used],5126,"VEC4",len(used))
    ai=put(idx,5125,"SCALAR",idx.size)
    meshes.append({"name":r,"primitives":[{"attributes":{"POSITION":ap,"NORMAL":an,"TEXCOORD_0":au,"JOINTS_0":aj,"WEIGHTS_0":aw},"indices":ai,"mode":4}]})
    nodes.append({"name":r,"mesh":len(meshes)-1,"skin":skin_idx,"extras":{"member":r}})
    mesh_nodes.append(len(nodes)-1)
nodes[0].setdefault("children",[]).extend(mesh_nodes)
js={"asset":{"version":"2.0","generator":"taz-fitness tagger"},"scene":0,"scenes":[{"nodes":[0]}],"nodes":nodes,
    "meshes":meshes,"skins":[{"name":"anny_rig","inverseBindMatrices":aibm,"joints":[bone_node[i] for i in range(len(joint_names))],"skeleton":bone_node[0]}],
    "accessors":accs,"bufferViews":views,"buffers":[{"byteLength":len(buf)}]}
jb=json.dumps(js,separators=(",",":")).encode()
while len(jb)%4: jb+=b" "
while len(buf)%4: buf.append(0)
tot=12+8+len(jb)+8+len(buf)
open(dst,"wb").write(b"glTF"+struct.pack("<II",2,tot)+struct.pack("<II",len(jb),0x4E4F534A)+jb+struct.pack("<II",len(buf),0x004E4942)+bytes(buf))
print("wrote",dst,"regions",len(set(treg)),"verts",len(A["POSITION"]),"tris",len(I),"joints",len(joint_names))
