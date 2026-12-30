"""Anny -> glTF 2.0 skinned body: joints, inverse bind matrices, per-vertex weights, normals.

Writes public/anatomy/candidates/anny_body_1716_male_skinned.glb
Verified by reloading the file and skinning it with LBS from the file's own data.
"""
import anny, torch, numpy as np, json, struct, sys
torch.set_num_threads(1)

STATURE_MM = 1716.0
HEAD_EDIT = True            # mesh-space head scale (see tools/rebuild/edit_head.py)
HEAD_SCALE = (0.854, 0.854, 0.907)   # x, y, z in the anny frame: horizontal, horizontal, vertical
TORSO_EDIT = True
TORSO_X = 0.94                       # lateral scale for the torso: chest breadth 288.5 -> 273 target
TORSO_DEPTH = 0.12                   # extra depth at the waist, Gaussian in height
TORSO_WAIST_Z = 1.025
SHOULDER_EDIT = True
SHOULDER_DROP = 0.032        # metres the acromion and clavicle line come down
SHOULDER_SIGMA = 0.035
ARM_EDIT = True
HAND_EDIT = True
PARENT_FIX = True          # every finger's MCP hangs off the wrist, not off the previous finger's metacarpal
HAND_SCALE = 0.93806          # hand length 200.2 -> 187.8 mm along the hand own axis
ARM_GROW = 0.035            # metres added to the upper arm only
ELBOW_BLEND = True          # smooth two-bone blend across the elbow crease
ELBOW_BAND = 0.070          # metres either side of the joint       # metres; the falloff, chosen so the glenohumeral centre barely moves
HEIGHT_PARAM = 0.5577          # solved by bisection in final.py for the male phenotype below

m = anny.Anny(topology="makehuman")
ph = {k: 0.5 for k in m.phenotype_labels}
ph.update(gender=0.0, age=0.45, muscle=0.90, weight=0.45, height=HEIGHT_PARAM, proportions=0.5)
# optional fitted phenotype: pass a JSON with proportions/age/weight/muscle/height as argv[2]
if len(sys.argv) > 2:
    fit = json.load(open(sys.argv[2]))
    for k in ("proportions", "age", "weight", "muscle", "height"):
        if k in fit: ph[k] = float(fit[k])
    print("phenotype from", sys.argv[2], {k: ph[k] for k in ("proportions", "age", "weight", "muscle", "height")})
# Solve the height parameter against the SURFACE stature (attached vertices only). Anny's vertex list
# carries 5,408 unattached helper vertices, and at the default parameters the highest of them sits
# 26.1 mm above the crown, so a bisection over all vertices reports 1716.0 for a surface of 1689.9.
_attached = np.unique(m.faces.numpy())
_L = list(m.bone_labels)
_W = m.dense_vertex_bone_weights.detach().numpy().reshape(-1, len(_L)); _dom = _W.argmax(1)
_HEADMASK = np.array([_L[b] in ("head", "eye.L", "eye.R") for b in _dom])
_TORSO = np.array([(_L[b].startswith("spine") or _L[b].startswith("pelvis")) for b in _dom])
_SPINE = np.array([_L[b].startswith("spine") for b in _dom])
_GIRDLE = np.array([(_L[b].startswith(("clavicle", "shoulder"))) for b in _dom])
def _arm_stretched(V, H):
    """Stretch the UPPER arm only along the acromion-to-wrist axis; the forearm and hand translate.

    The forearm was already at target (elbow to wrist 262.2 mm against 261.5), so lengthening it was
    wrong: the 35 mm belongs in the upper arm alone.
    """
    V = V.copy(); H = H.copy()
    for side, sgn in ((".L", 1.0), (".R", -1.0)):
        A = H[_L.index("shoulder01" + side)] + np.array([0.085 * sgn, 0.0, 0.010])
        W = H[_L.index("wrist" + side)].copy()
        E = H[_L.index("lowerarm01" + side)].copy()
        ax = (W - A) / np.linalg.norm(W - A)
        L1 = float((E - A) @ ax)
        grow = ARM_GROW                                  # metres added to the upper arm
        k = (L1 + grow) / L1
        up = [b + side for b in ("upperarm01", "upperarm02")]
        down = [b + side for b in ("lowerarm01", "lowerarm02", "wrist")] + \
               [b for b in _L if b.endswith(side) and b.startswith(("finger", "metacarpal"))]
        vup = np.array([_L[b] in up for b in _dom]); vdown = np.array([_L[b] in down for b in _dom])
        s_up = (V[vup] - A) @ ax
        V[vup] += np.outer((k - 1.0) * s_up, ax)
        V[vdown] += (k - 1.0) * L1 * ax
        for b in up:
            i = _L.index(b); H[i] += (k - 1.0) * float((H[i] - A) @ ax) * ax
        for b in down:
            i = _L.index(b); H[i] += (k - 1.0) * L1 * ax
    return V, H

def _hand_scaled(V, H):
    """Shorten the hand along its own axis about the wrist; girth untouched.

    Hand length (wrist to fingertip) measured 202.6 mm against a 187.8 mm target, so the 14.8 mm is
    taken out along the axis only: a girth change would show as a thinner palm.
    """
    V = V.copy(); H = H.copy()
    for side in (".L", ".R"):
        Wr = H[_L.index("wrist" + side)].copy()
        hb = [b for b in _L if b.endswith(side) and b.startswith(("finger", "metacarpal"))]
        mask = np.array([_L[b] in hb for b in _dom])
        d = V[mask] - Wr
        r = np.linalg.norm(d, axis=1)
        ax = d[r > np.percentile(r, 95)].mean(0); ax /= np.linalg.norm(ax)
        along = d @ ax
        before = float(along.max() * 1000)
        V[mask] = Wr + d + np.outer((HAND_SCALE - 1.0) * along, ax)
        after = float(((V[mask] - Wr) @ ax).max() * 1000)
        for b in hb:
            i = _L.index(b); dd = H[i] - Wr
            H[i] = Wr + dd + (HAND_SCALE - 1.0) * float(dd @ ax) * ax
        print("hand edit %s: wrist to fingertip %.1f -> %.1f mm (target 187.8)" % (side, before, after))
    return V, H

def _shoulder_dropped(V, H):
    """Lower the acromion and clavicle line, leaving the glenohumeral centre and the deltoid origin."""
    V = V.copy()
    for side in (".L", ".R"):
        lat = 0.085 if side == ".L" else -0.085
        c = H[_L.index("shoulder01" + side)] + np.array([lat, 0.0, 0.010])   # at the acromion, not the joint
        gh = H[_L.index("upperarm01" + side)]
        near = np.linalg.norm(V - c, axis=1) < 0.090
        sel = near & (V[:, 2] > gh[2] - 0.004)      # the shoulder cap, not the deltoid below the joint
        d = np.linalg.norm(V[sel] - c, axis=1)
        V[sel, 2] -= SHOULDER_DROP * np.exp(-((d / SHOULDER_SIGMA) ** 2))
    return V

def _torso_scaled(V):
    V = V.copy()
    waist = V[:, 2].min() + TORSO_WAIST_Z      # anny's origin is mid-body; the waist is 1.025 m above the floor
    # lateral narrowing ramps in above the iliac crest, so the hips keep their breadth (bicristal 261.9)
    ramp = np.clip(((V[_SPINE, 2] - V[:, 2].min()) - 1.04) / 0.24, 0.0, 1.0)
    V[_SPINE, 0] *= (1.0 - (1.0 - TORSO_X) * ramp)
    V[_TORSO, 1] *= (1.0 + TORSO_DEPTH * np.exp(-(((V[_TORSO, 2] - waist) / 0.12) ** 2)))
    return V
def _head_scaled(V, pivot):
    V = V.copy()
    V[_HEADMASK] = (V[_HEADMASK] - pivot) * np.array(HEAD_SCALE) + pivot
    return V
def _surface_stature(h):
    q = dict(ph); q["height"] = h
    out = m(phenotype_kwargs=q)
    V = out["vertices"].detach().numpy().reshape(-1, 3).astype(np.float64)
    if HEAD_EDIT:
        H0 = out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:, :3, 3].astype(np.float64)
        V = _head_scaled(V, H0[_L.index("head")])
    if TORSO_EDIT:
        V = _torso_scaled(V)
    if SHOULDER_EDIT:
        V = _shoulder_dropped(V, H0)
    return float((V[_attached, 2].max() - V[_attached, 2].min()) * 1000.0)
_lo, _hi = 0.0, 1.0
for _ in range(20):
    _mid = (_lo + _hi) / 2
    if _surface_stature(_mid) < STATURE_MM: _lo = _mid
    else: _hi = _mid
ph["height"] = (_lo + _hi) / 2
print("height parameter %.4f -> surface stature %.2f mm" % (ph["height"], _surface_stature(ph["height"])))
out = m(phenotype_kwargs=ph)

V0 = out["vertices"].detach().numpy().reshape(-1, 3).astype(np.float64)
if HEAD_EDIT:
    _pivot = out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:, :3, 3].astype(np.float64)[_L.index("head")]
    V0 = _head_scaled(V0, _pivot)
    _H = out["bone_poses"].detach().numpy().reshape(-1, 4, 4).copy()
    for _b in ("eye.L", "eye.R"):
        _i = _L.index(_b)
        _H[_i, :3, 3] = (_H[_i, :3, 3] - _pivot) * np.array(HEAD_SCALE) + _pivot
    out = dict(out); out["bone_poses"] = torch.from_numpy(_H)
    print("head edit applied: scale", HEAD_SCALE, "about", np.round(_pivot, 3))
if SHOULDER_EDIT:
    V0 = _shoulder_dropped(V0, out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:, :3, 3].astype(np.float64))
    print("shoulder edit applied: drop %.0f mm, sigma %.0f mm" % (SHOULDER_DROP * 1000, SHOULDER_SIGMA * 1000))
if TORSO_EDIT:
    V0 = _torso_scaled(V0)
if ARM_EDIT:
    _H = out["bone_poses"].detach().numpy().reshape(-1, 4, 4).copy()
    V0, _Hn = _arm_stretched(V0, _H[:, :3, 3].astype(np.float64))
    _H[:, :3, 3] = _Hn
    out = dict(out); out["bone_poses"] = torch.from_numpy(_H)
    print("arm edit applied: +%.0f mm to the upper arm, forearm and hand translated" % (ARM_GROW * 1000))
    print("torso edit applied: lateral %.2f, waist depth +%.0f per cent" % (TORSO_X, TORSO_DEPTH * 100))
if HAND_EDIT:
    _H = out["bone_poses"].detach().numpy().reshape(-1, 4, 4).astype(np.float64)
    V0, _Hn = _hand_scaled(V0, _H[:, :3, 3].astype(np.float64))
    _H[:, :3, 3] = _Hn
    out = dict(out); out["bone_poses"] = torch.from_numpy(_H)
F0 = m.faces.numpy().astype(np.int64)
UVT = m.texture_coordinates.numpy().astype(np.float64)
FU = m.face_texture_coordinate_indices.numpy().astype(np.int64)
# split vertices at UV seams: one vertex per (position index, uv index) pair
key = {}
V = []; UV = []; remap = np.zeros((len(F0), FU.shape[1]), dtype=np.int64)
for f in range(len(F0)):
    for c in range(F0.shape[1]):
        k = (int(F0[f, c]), int(FU[f, c]))
        if k not in key:
            key[k] = len(V); V.append(V0[k[0]]); UV.append(UVT[k[1]])
        remap[f, c] = key[k]
V = np.array(V); UV = np.array(UV)
F = remap
print("seam split:", len(V0), "->", len(V), "vertices,", len(UVT), "uv entries")
GP = out["bone_poses"].detach().numpy().reshape(-1, 4, 4).astype(np.float64)
labels = list(m.bone_labels)
parents = list(m.bone_parents) if hasattr(m, "bone_parents") else None
if parents is None:
    parents = [int(p) for p in m.bone_parents]
if PARENT_FIX:
    _fix = 0
    for side in (".L", ".R"):
        for X in (2, 3, 4, 5):
            b = "finger%d-1%s" % (X, side)
            if b in labels and "wrist" + side in labels:
                j = labels.index(b); wj = labels.index("wrist" + side)
                if parents[j] != wj:
                    print("parent fix: %s was a child of %s, now a child of wrist%s" % (b, labels[parents[j]], side))
                    parents[j] = wj; _fix += 1
    print("parent fix applied to %d bones" % _fix)

W0 = m.dense_vertex_bone_weights.detach().numpy().reshape(-1, len(labels)).astype(np.float64)
SRC = np.array([k[0] for k in sorted(key, key=lambda k: key[k])]) if 'key' in dir() else None

# z-up (anny) -> y-up (glTF): a proper rotation, so it can be applied to points and to matrices.
R = np.array([[1.0, 0, 0], [0, 0, 1.0], [0, -1.0, 0]])
Rm = np.eye(4); Rm[:3, :3] = R

def to_gltf_mat(M):
    return Rm @ M

W = W0[SRC]
Gp = np.stack([to_gltf_mat(M) for M in GP])
Vg = V @ R.T
floor = Vg[:, 1].min()
Vg[:, 1] -= floor
Gp[:, 1, 3] -= floor

# normals from the mesh (area-weighted)
tri = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
e1 = Vg[tri[:, 1]] - Vg[tri[:, 0]]
e2 = Vg[tri[:, 2]] - Vg[tri[:, 0]]
fn = np.cross(e1, e2)
N = np.zeros_like(Vg)
for k in range(3):
    np.add.at(N, tri[:, k], fn)
ln = np.linalg.norm(N, axis=1); ln[ln == 0] = 1
N = N / ln[:, None]

if ELBOW_BLEND:
    _Hw = out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:, :3, 3].astype(np.float64)
    for side in (".L", ".R"):
        E = _Hw[_L.index("lowerarm01" + side)]
        A = _Hw[_L.index("shoulder01" + side)] + np.array([0.085 if side == ".L" else -0.085, 0.0, 0.010])
        Wr = _Hw[_L.index("wrist" + side)]
        ax = (Wr - A) / np.linalg.norm(Wr - A)
        sdist = (V - E) @ ax
        band = np.abs(sdist) < ELBOW_BAND
        t = np.clip((sdist + ELBOW_BAND) / (2 * ELBOW_BAND), 0.0, 1.0)   # 0 at the upper end, 1 at the lower
        iu = _L.index("upperarm02" + side); il = _L.index("lowerarm01" + side)
        W[band] = 0.0
        W[band, iu] = 1.0 - t[band]
        W[band, il] = t[band]
    print("elbow blend applied: %d mm band either side of the joint" % (ELBOW_BAND * 1000))

# top-4 influences per vertex
idx = np.argsort(-W, axis=1)[:, :4]
w = np.take_along_axis(W, idx, axis=1)
s = w.sum(1, keepdims=True); s[s == 0] = 1
w = w / s
joints = idx.astype(np.uint16)
weights = w.astype(np.float32)

# local transforms and inverse bind matrices
invG = np.linalg.inv(Gp)
IBM = invG.copy()
local = np.zeros_like(Gp)
for i, p in enumerate(parents):
    local[i] = invG[p] @ Gp[i] if p >= 0 else Gp[i]

def trs(M):
    t = M[:3, 3]
    Rm3 = M[:3, :3].copy()
    # orthonormalise
    for c in range(3):
        Rm3[:, c] /= (np.linalg.norm(Rm3[:, c]) or 1.0)
    q = np.empty(4)
    tr = Rm3[0, 0] + Rm3[1, 1] + Rm3[2, 2]
    if tr > 0:
        S = np.sqrt(tr + 1.0) * 2
        q[3] = 0.25 * S; q[0] = (Rm3[2, 1] - Rm3[1, 2]) / S; q[1] = (Rm3[0, 2] - Rm3[2, 0]) / S; q[2] = (Rm3[1, 0] - Rm3[0, 1]) / S
    elif Rm3[0, 0] > Rm3[1, 1] and Rm3[0, 0] > Rm3[2, 2]:
        S = np.sqrt(1.0 + Rm3[0, 0] - Rm3[1, 1] - Rm3[2, 2]) * 2
        q[3] = (Rm3[2, 1] - Rm3[1, 2]) / S; q[0] = 0.25 * S; q[1] = (Rm3[0, 1] + Rm3[1, 0]) / S; q[2] = (Rm3[0, 2] + Rm3[2, 0]) / S
    elif Rm3[1, 1] > Rm3[2, 2]:
        S = np.sqrt(1.0 + Rm3[1, 1] - Rm3[0, 0] - Rm3[2, 2]) * 2
        q[3] = (Rm3[0, 2] - Rm3[2, 0]) / S; q[0] = (Rm3[0, 1] + Rm3[1, 0]) / S; q[1] = 0.25 * S; q[2] = (Rm3[1, 2] + Rm3[2, 1]) / S
    else:
        S = np.sqrt(1.0 + Rm3[2, 2] - Rm3[0, 0] - Rm3[1, 1]) * 2
        q[3] = (Rm3[1, 0] - Rm3[0, 1]) / S; q[0] = (Rm3[0, 2] + Rm3[2, 0]) / S; q[1] = (Rm3[1, 2] + Rm3[2, 1]) / S; q[2] = 0.25 * S
    q /= np.linalg.norm(q)
    return t, q

# ---- trunk subdivision (additive) and normal weld, applied to the split mesh
SUBDIVIDE_TRUNK = True
WELD_NORMALS = True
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
_domname=[labels[j] for j in joints[:,0]]
vreg=np.array([region(n) for n in _domname])
TRUNK={"torso","pelvis","shoulder_l","shoulder_r","neck"}
CREASE={"hand_l","hand_r","foot_l","foot_r","head"}
def counts(reg, n): 
    u,c=np.unique(reg,return_counts=True); return {k:int(v) for k,v in sorted(zip(u,c))}
print("region counts BEFORE:", counts(vreg,len(vreg)), "total", len(vreg))
if SUBDIVIDE_TRUNK:
    intri=np.isin(vreg[tri],list(TRUNK)).all(1)
    print("trunk triangles %d of %d"%(intri.sum(),len(tri)))
    newV=[]; newUV=[]; newJ=[]; newW=[]; mid={}
    def midpt(a,b):
        k=(a,b) if a<b else (b,a)
        if k in mid: return mid[k]
        acc={}
        for v in (a,b):
            for jj,ww in zip(joints[v],weights[v]):
                if ww>0: acc[int(jj)]=acc.get(int(jj),0.0)+float(ww)
        it=sorted(acc.items(),key=lambda x:-x[1])[:4]; s=sum(x[1] for x in it) or 1.0
        jj=[0,0,0,0]; ww=[0.0,0.0,0.0,0.0]
        for i2,(j2,w2) in enumerate(it): jj[i2]=j2; ww[i2]=w2/s
        newV.append((Vg[a]+Vg[b])/2.0); newUV.append((UV[a]+UV[b])/2.0)
        newJ.append(jj); newW.append(ww)
        idx2=len(Vg)+len(newV)-1; mid[k]=idx2; return idx2
    nt=[]
    for t2 in tri[intri]:
        a,b,c=int(t2[0]),int(t2[1]),int(t2[2])
        ab=midpt(a,b); bc=midpt(b,c); ca=midpt(c,a)
        nt.append((a,ab,ca)); nt.append((ab,b,bc)); nt.append((ca,bc,c)); nt.append((ab,bc,ca))
    tri=np.vstack([tri[~intri],np.array(nt,dtype=tri.dtype)])
    Vg=np.vstack([Vg,np.array(newV)]); UV=np.vstack([UV,np.array(newUV)])
    joints=np.vstack([joints,np.array(newJ,dtype=joints.dtype)])
    weights=np.vstack([weights,np.array(newW,dtype=np.float32)])
    vreg=np.concatenate([vreg,np.array(["torso"]*len(newV))])
    N=np.vstack([N,np.zeros((len(newV),3))])
    print("subdivided: verts %d tris %d"%(len(Vg),len(tri)))
    print("region counts AFTER:", counts(vreg,len(vreg)), "total", len(vreg))
if WELD_NORMALS:
    key2=np.round(Vg,5)
    uniq,inv2,cnt2=np.unique(key2,axis=0,return_inverse=True,return_counts=True)
    acc2=np.zeros((len(uniq),3))
    fn2=np.cross(Vg[tri[:,1]]-Vg[tri[:,0]],Vg[tri[:,2]]-Vg[tri[:,0]])
    for k2 in range(3): np.add.at(acc2,inv2[tri[:,k2]],fn2)
    ln2=np.linalg.norm(acc2,axis=1); ln2[ln2==0]=1
    welded=acc2/ln2[:,None]
    code=np.array([sorted(CREASE).index(r) if r in CREASE else 99 for r in vreg])
    lo=np.full(len(uniq),99); hi=np.full(len(uniq),99)
    np.minimum.at(lo,inv2,code); np.maximum.at(hi,inv2,code)
    N2=welded[inv2].copy()
    keep=(code<99)&(lo[inv2]==hi[inv2])
    N2[keep]=N[keep]
    before=int((np.linalg.norm(N-N2,axis=1)>1e-9).sum())
    N=N2
    print("normal weld: %d of %d vertex normals changed; creases kept inside hand/foot/head"%(before,len(N)))

# ---- write the GLB
buf = bytearray(); views = []; accs = []
def put(arr, ctype, atype, count, mn=None, mx=None, target=None):
    while len(buf) % 4: buf.append(0)
    off = len(buf); buf.extend(arr.tobytes())
    v = {"buffer": 0, "byteOffset": off, "byteLength": arr.nbytes}
    if target: v["target"] = target
    views.append(v)
    a = {"bufferView": len(views) - 1, "componentType": ctype, "count": int(count), "type": atype}
    if mn is not None: a["min"] = mn; a["max"] = mx
    accs.append(a); return len(accs) - 1

ap = put(Vg.astype(np.float32), 5126, "VEC3", len(Vg), Vg.min(0).tolist(), Vg.max(0).tolist(), 34962)
an = put(N.astype(np.float32), 5126, "VEC3", len(N), None, None, 34962)
aj = put(joints, 5123, "VEC4", len(joints), None, None, 34962)
aw = put(weights, 5126, "VEC4", len(weights), None, None, 34962)
ai = put(tri.astype(np.uint32).reshape(-1), 5125, "SCALAR", tri.size, None, None, 34963)
auv = put(UV.astype(np.float32), 5126, "VEC2", len(UV), UV.min(0).tolist(), UV.max(0).tolist(), 34962)
aibm = put(np.ascontiguousarray(IBM.transpose(0, 2, 1)).reshape(-1).astype(np.float32), 5126, "MAT4", len(IBM))  # glTF MAT4 is column-major: store the transpose

n_bones = len(labels)
nodes = [{"name": "Armature"}]
bone_node = {}
for i, name in enumerate(labels):
    t, q = trs(local[i])
    nodes.append({"name": name, "translation": [float(x) for x in t], "rotation": [float(x) for x in q]})
    bone_node[i] = len(nodes) - 1
for i, p in enumerate(parents):
    if p >= 0:
        nodes[bone_node[p]].setdefault("children", []).append(bone_node[i])
    else:
        nodes[0].setdefault("children", []).append(bone_node[i])
mesh_node = len(nodes)
nodes.append({"name": "anny_body", "mesh": 0, "skin": 0})
nodes[0]["children"].append(mesh_node)

js = {"asset": {"version": "2.0", "generator": "taz-fitness anny exporter"},
      "scene": 0, "scenes": [{"nodes": [0]}], "nodes": nodes,
      "meshes": [{"name": "anny_body", "primitives": [{"attributes": {"POSITION": ap, "NORMAL": an, "TEXCOORD_0": auv, "JOINTS_0": aj, "WEIGHTS_0": aw}, "indices": ai, "mode": 4}]}],
      "skins": [{"name": "anny_rig", "inverseBindMatrices": aibm, "joints": [bone_node[i] for i in range(n_bones)], "skeleton": bone_node[0]}],
      "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(buf)}]}
jb = json.dumps(js, separators=(",", ":")).encode()
while len(jb) % 4: jb += b" "
while len(buf) % 4: buf.append(0)
total = 12 + 8 + len(jb) + 8 + len(buf)
path = sys.argv[1] if len(sys.argv) > 1 else "out/anny_body_skinned.glb"
with open(path, "wb") as f:
    f.write(b"glTF" + struct.pack("<II", 2, total))
    f.write(struct.pack("<II", len(jb), 0x4E4F534A)); f.write(jb)
    f.write(struct.pack("<II", len(buf), 0x004E4942)); f.write(bytes(buf))
print("wrote", path, "verts", len(Vg), "tris", len(tri), "joints", n_bones, "bytes", total)
print("stature_mm", round(Vg[:, 1].max(), 1), "floor", round(Vg[:, 1].min(), 4))
np.save("out/skinned_rest.npy", Vg)
