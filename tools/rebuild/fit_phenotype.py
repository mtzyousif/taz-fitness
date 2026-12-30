"""Fit Anny's phenotype to the ANSUR segment targets, with stature held at 1716.0 mm on the SURFACE.

Free: proportions and age. Held: weight 0.45, muscle 0.90, gender 0 (male).
Targets are the spec's section 3.3 segment lengths. Run: python3 tools/rebuild/fit_phenotype.py
"""
import anny, torch, numpy as np, json
from scipy.optimize import minimize
torch.set_num_threads(1)
m = anny.Anny(topology="makehuman"); L = list(m.bone_labels); ATT = np.unique(m.faces.numpy())
SEG = {"upper_arm": ("shoulder01.L", "lowerarm01.L", 326.4, 17.3),
       "forearm": ("lowerarm01.L", "wrist.L", 261.5, 15.3),
       "thigh": ("upperleg01.L", "lowerleg01.L", 400.4, 20.0),
       "shank": ("lowerleg01.L", "foot.L", 410.9, 20.0)}
def build(prop, age, wt=0.45, mus=0.90):
    p = {k: 0.5 for k in m.phenotype_labels}
    p.update(gender=0.0, age=age, muscle=mus, weight=wt, proportions=prop)
    def stat(h):
        q = dict(p); q["height"] = h
        V = m(phenotype_kwargs=q)["vertices"].detach().numpy().reshape(-1, 3)
        return float((V[ATT, 2].max() - V[ATT, 2].min()) * 1000)
    lo, hi = 0.0, 1.0
    for _ in range(20):
        mid = (lo + hi) / 2
        if stat(mid) < 1716.0: lo = mid
        else: hi = mid
    p["height"] = (lo + hi) / 2
    out = m(phenotype_kwargs=p)
    H = out["bone_poses"].detach().numpy().reshape(-1, 4, 4)[:, :3, 3] * 1000.0
    return p, {k: float(np.linalg.norm(H[L.index(a)] - H[L.index(b)])) for k, (a, b, t, tol) in SEG.items()}
def cost(x):
    _, s = build(x[0], x[1]); return sum((s[k] - SEG[k][2]) ** 2 for k in SEG)
if __name__ == "__main__":
    best = None
    for st in ((0.5, 0.45), (0.3, 0.3), (0.7, 0.6)):
        r = minimize(cost, np.array(st), method="Nelder-Mead", options={"maxiter": 80, "xatol": 1e-3, "fatol": 0.2})
        if best is None or r.fun < best.fun: best = r
    x = np.clip(best.x, 0, 1); p, s = build(*x)
    print("proportions %.3f age %.3f weight %.2f muscle %.2f height %.4f" % (x[0], x[1], 0.45, 0.90, p["height"]))
    for k, (a, b, t, tol) in SEG.items():
        print("  %-10s %7.1f  target %6.1f  diff %+7.1f  %s" % (k, s[k], t, s[k] - t, "PASS" if abs(s[k] - t) <= tol else "OUT"))
    json.dump({"proportions": float(x[0]), "age": float(x[1]), "weight": 0.45, "muscle": 0.90, "height": float(p["height"]),
               "segments": s, "residual_mm": {k: round(s[k] - SEG[k][2], 1) for k in SEG}}, open("out/fit_constrained.json", "w"), indent=1)
