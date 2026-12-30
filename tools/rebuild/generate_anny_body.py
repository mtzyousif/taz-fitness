import anny, torch, numpy as np, json, struct, subprocess
torch.set_num_threads(1)
m=anny.Anny(topology="makehuman")
def gen(h, **kw):
    p={k:0.5 for k in m.phenotype_labels}
    p.update(gender=0.0, age=0.45, muscle=0.90, weight=0.45, height=h, proportions=0.5); p.update(kw)
    return m(phenotype_kwargs=p)
def stature(h):
    V=gen(h)["vertices"].detach().numpy().reshape(-1,3); return (V[:,2].max()-V[:,2].min())*1000
lo,hi=0.0,1.0
for _ in range(16):
    mid=(lo+hi)/2
    if stature(mid)<1716.0: lo=mid
    else: hi=mid
h=(lo+hi)/2
out=gen(h)
V=out["vertices"].detach().numpy().reshape(-1,3).astype(np.float64)
Hp=out["bone_poses"].detach().numpy().reshape(-1,4,4)[:,:3,3]
F=m.faces.numpy().astype(np.int64); labels=list(m.bone_labels)
G=np.stack([V[:,0],V[:,2],-V[:,1]],axis=1); Gh=np.stack([Hp[:,0],Hp[:,2],-Hp[:,1]],axis=1)
G[:,1]-=G[:,1].min(); Gh[:,1]-=G[:,1].min()
print("height param",round(h,4),"stature_mm",round(G[:,1].max(),1),"verts",len(G),"quads",len(F))
W=m.dense_vertex_bone_weights.detach().numpy().reshape(-1,len(labels)); dom=W.argmax(1)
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
vreg=np.array([region(labels[b]) for b in dom])
tri=np.array([max(set(vreg[f]),key=list(vreg[f]).count) for f in F])
triF=np.vstack([F[:,[0,1,2]],F[:,[0,2,3]]]); reg=np.concatenate([tri,tri])
def write_glb(path,parts):
    bin_=b"";views=[];accs=[];meshes=[];nodes=[]
    def add(arr,ct,ty,count,mn=None,mx=None):
        nonlocal bin_
        while len(bin_)%4: bin_+=b"\x00"
        off=len(bin_);bin_+=arr.tobytes()
        views.append({"buffer":0,"byteOffset":off,"byteLength":arr.nbytes})
        a={"bufferView":len(views)-1,"componentType":ct,"count":count,"type":ty}
        if mn is not None: a["min"]=mn;a["max"]=mx
        accs.append(a);return len(accs)-1
    for name,pos,idx,member in parts:
        ap=add(pos.astype(np.float32),5126,"VEC3",len(pos),[float(x) for x in pos.min(0)],[float(x) for x in pos.max(0)])
        ai=add(idx.astype(np.uint32),5125,"SCALAR",idx.size)
        meshes.append({"primitives":[{"attributes":{"POSITION":ap},"indices":ai,"mode":4}]})
        n={"name":name or "body","mesh":len(meshes)-1}
        if member: n["extras"]={"member":member}
        nodes.append(n)
    js={"asset":{"version":"2.0","generator":"anny-0.6.2"},"scene":0,"scenes":[{"nodes":list(range(len(nodes)))}],
        "nodes":nodes,"meshes":meshes,"accessors":accs,"bufferViews":views,"buffers":[{"byteLength":len(bin_)}]}
    jb=json.dumps(js,separators=(",",":")).encode()
    while len(jb)%4: jb+=b" "
    while len(bin_)%4: bin_+=b"\x00"
    tot=12+8+len(jb)+8+len(bin_)
    with open(path,"wb") as f:
        f.write(b"glTF"+struct.pack("<II",2,tot)); f.write(struct.pack("<II",len(jb),0x4E4F534A)); f.write(jb)
        f.write(struct.pack("<II",len(bin_),0x004E4942)); f.write(bin_)
write_glb("out/anny_body.glb",[("anny_body",G,triF,None)])
parts=[]
for r in sorted(set(reg)):
    faces=triF[reg==r]; used=np.unique(faces)
    rem=-np.ones(len(G),dtype=np.int64); rem[used]=np.arange(len(used))
    parts.append((r,G[used],rem[faces],r))
write_glb("out/anny_body_tagged.glb",parts)
np.save("out/anny_male_h.npy", np.array([h]))
np.savez("out/anny_male_bones.npz", H=Gh, labels=np.array(labels))
# segment lengths from the generated skeleton
def seg(a,b): return float(np.linalg.norm(Gh[labels.index(a)]-Gh[labels.index(b)])*1000)
print("\nsegment lengths from Anny's own skeleton (mm), target in brackets:")
for k,(a,b,t) in {"upper_arm":("shoulder01.L","lowerarm01.L",326.4),"forearm":("lowerarm01.L","wrist.L",261.5),
                  "thigh":("upperleg01.L","lowerleg01.L",400.4),"shank":("lowerleg01.L","foot.L",410.9)}.items():
    v=seg(a,b); print(f"  {k:10s} {v:7.1f}  [{t}]  diff {v-t:+7.1f}")
print("  hand (wrist->middle tip)", round(seg("wrist.L","finger2-3.L"),1), " [187.8]")
