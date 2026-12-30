"""Mesh-space head edit: scale the head region about the skull base, then re-solve stature.

Head height 246.1 -> 223.1 needs -9.3 per cent vertical; breadth 175.0 -> 149.5 needs -14.6 per cent
horizontal. The generator's own head-scale local changes saturate at 239.4 / 169.2, so the edit is
done on the mesh. Applies to the vertices whose dominant bone is head or eye, and to the eye bones,
then re-solves the height parameter so the surface stature returns to 1716.0 mm.
"""
import anny, torch, numpy as np
torch.set_num_threads(1)
m = anny.Anny(topology="makehuman"); L = list(m.bone_labels)
ATT = np.unique(m.faces.numpy())
W = m.dense_vertex_bone_weights.detach().numpy().reshape(-1, len(L)); dom = W.argmax(1)
HEAD = np.array([L[b] in ("head", "eye.L", "eye.R") for b in dom])
SY, SX = 0.907, 0.854
def build(h):
    p = {k: 0.5 for k in m.phenotype_labels}
    p.update(gender=0.0, age=0.60, muscle=0.90, weight=0.45, height=h, proportions=1.0)
    out = m(phenotype_kwargs=p)
    V = out["vertices"].detach().numpy().reshape(-1, 3).astype(np.float64)
    H = out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:3 + 0, :3, 3].astype(np.float64) if False else \
        out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:, :3, 3].astype(np.float64)
    pivot = H[L.index("head")].copy()
    V[HEAD] = (V[HEAD] - pivot) * np.array([SX, SX, SY]) + pivot
    for b in ("head", "eye.L", "eye.R"):
        i = L.index(b)
        if b != "head": H[i] = (H[i] - pivot) * np.array([SX, SX, SY]) + pivot
    return V, H, pivot
def surface_stature(h):
    V, _, _ = build(h); return float((V[ATT, 2].max() - V[ATT, 2].min()) * 1000)
if __name__ == "__main__":
    lo, hi = 0.0, 1.0
    for _ in range(20):
        mid = (lo + hi) / 2
        if surface_stature(mid) < 1716.0: lo = mid
        else: hi = mid
    h = (lo + hi) / 2
    V, H, pivot = build(h)
    hh = (V[HEAD & np.isin(np.arange(len(V)), ATT), 2].max() - V[HEAD & np.isin(np.arange(len(V)), ATT), 2].min()) * 1000
    hb = (V[HEAD & np.isin(np.arange(len(V)), ATT), 0].max() - V[HEAD & np.isin(np.arange(len(V)), ATT), 0].min()) * 1000
    print("head scale %.3f vertical, %.3f horizontal; height parameter %.4f" % (SY, SX, h))
    print("surface stature %.1f mm, head height %.1f (target 223.1), breadth %.1f (target 149.5), heads %.2f" %
          (surface_stature(h), hh, hb, surface_stature(h) / hh))
