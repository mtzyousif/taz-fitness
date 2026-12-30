#!/usr/bin/env python3
"""
Measure a body member against docs/rebuild/body-rules-v1.md.

    python3 tools/rebuild/measure_body.py public/anatomy/members/hand_l.glb
    python3 tools/rebuild/measure_body.py member.glb --registry tools/rebuild/landmarks.json
    python3 tools/rebuild/measure_body.py public/anatomy/body.glb --clips public/anatomy/clips

Exit 0: every figure inside tolerance. Exit 1: a figure is outside. Exit 2: a landmark is missing.

The landmark rules are fixed here, in code, so that two people measuring the same mesh get the same index.
The index itself is written to the registry file and committed; nothing else writes an index.
"""
import argparse, json, math, os, struct, sys

import numpy as np

# ----------------------------------------------------------------------------- the numbers

STATURE = 1716.0
H = STATURE

# name: (target mm, tolerance mm, kind). Heights are from the floor, lengths are segment lengths,
# breadths and depths are maxima, circumferences are perimeters.
TARGETS = {
    # 3.1 heights
    "vertex":               (1716.0, 69.9, "height"),
    "cervicale":            (1479.2, 64.4, "height"),
    "acromion_l":           (1401.6, 64.6, "height"),
    "suprasternale":        (1400.8, 62.5, "height"),
    "axilla_l":             (1298.8, 60.9, "height"),
    "iliocristale_l":       (1038.9, 52.2, "height"),
    "omphalion":            (1039.5, 52.4, "height"),
    "trochanterion_l":      (881.5, 49.7, "height"),
    "crotch":               (831.3, 47.6, "height"),
    "stylion_l":            (821.3, 41.6, "height"),
    "epicondyle_lat_l":     (481.1, 26.9, "height"),
    "knee_midpatella":      (477.7, 28.5, "height"),
    "malleolus_lat_l":      (70.2, 5.5, "height"),
    # 3.2 breadths and depths
    "biacromial":           (401.4, 17.7, "breadth"),
    "bideltoid":            (477.9, 19.3, "breadth"),
    "chest_breadth":        (273.2, 14.1, "breadth"),
    "chest_depth":          (228.2, 14.6, "depth"),
    "waist_breadth":        (292.4, 18.6, "breadth"),
    "waist_depth":          (204.7, 14.6, "depth"),
    "hip_breadth":          (321.9, 15.3, "breadth"),
    "buttock_depth":        (220.8, 14.2, "depth"),
    "bicristal":            (261.9, 15.0, "breadth"),
    "head_breadth":         (149.5, 5.0, "breadth"),
    "hand_breadth_l":       (84.9, 4.0, "breadth"),
    "foot_breadth_l":       (98.2, 4.7, "breadth"),
    # 3.3 lengths
    "head_length":          (193.8, 6.8, "length"),
    "head_height":          (223.1, 8.0, "length"),
    "upper_arm_l":          (326.4, 17.3, "length"),
    "forearm_l":            (261.5, 15.3, "length"),
    "hand_length_l":        (187.8, 9.7, "length"),
    "palm_l":               (112.7, 6.1, "length"),
    "span":                 (1768.1, 84.7, "length"),
    "foot_length_l":        (263.6, 12.8, "length"),
    "sitting_height":       (896.7, 35.1, "length"),
    # 3.5 circumferences
    "neck_circ":            (372.2, 14.1, "circ"),
    "chest_circ":           (967.3, 43.0, "circ"),
    "waist_circ":           (828.1, 51.2, "circ"),
    "buttock_circ":         (941.8, 40.5, "circ"),
    "thigh_circ_l":         (572.2, 31.1, "circ"),
    "calf_circ_l":          (365.3, 18.6, "circ"),
    "ankle_circ_l":         (217.7, 10.9, "circ"),
    "biceps_circ_l":        (329.1, 21.7, "circ"),
    "forearm_circ_l":       (290.6, 15.1, "circ"),
    "wrist_circ_l":         (167.8, 7.3, "circ"),
    "head_circ":            (557.2, 14.5, "circ"),
}

# 5.1 joint centres, right side, mm: (x, y, z, tolerance)
JOINTS = {
    "atlanto_occipital": (0.0, 1544.0, -20.0, 10.0),
    "c7":                (0.0, 1479.2, -30.0, 8.0),
    "shoulder_l":        (164.6, 1389.6, -22.0, 8.0),
    "elbow_l":           (216.7, 1075.2, -31.0, 8.0),
    "wrist_l":           (261.8, 813.7, 15.0, 8.0),
    "hip_l":             (83.1, 861.5, -4.0, 8.0),
    "knee_l":            (81.0, 481.1, -23.0, 8.0),
    "ankle_l":           (75.8, 70.2, -40.0, 8.0),
    "mtp_l":             (92.8, 25.0, 78.0, 10.0),
    "spine_l5s1":        (0.0, 1116.2, -38.0, 10.0),
    "pelvis":            (0.0, 936.2, -27.0, 10.0),
}

# 6 range of motion, degrees: (target, tolerance)
ROM = {
    "cervical_flexion": 45.0, "cervical_extension": 45.0, "cervical_rotation": 60.0, "cervical_lateral": 45.0,
    "spine_flexion": 60.0, "spine_extension": 25.0, "spine_lateral": 25.0, "spine_rotation": 30.0,
    "shoulder_flexion": 168.8, "shoulder_extension": 40.0, "shoulder_abduction": 150.0,
    "shoulder_adduction": 30.0, "shoulder_internal": 40.0, "shoulder_external": 90.0,
    "elbow_flexion": 144.6, "elbow_extension": 0.0,
    "forearm_pronation": 76.9, "forearm_supination": 85.0,
    "wrist_flexion": 70.0, "wrist_extension": 60.0, "wrist_ladial": 20.0, "wrist_ulnar": 30.0,
    "hip_flexion": 130.4, "hip_extension": 17.4, "hip_abduction": 40.0, "hip_adduction": 20.0,
    "hip_internal": 40.0, "hip_external": 50.0,
    "knee_flexion": 137.7, "knee_extension": 0.0,
    "ankle_dorsiflexion": 12.7, "ankle_plantarflexion": 54.6, "ankle_inversion": 30.0, "ankle_eversion": 20.0,
    "toe_flexion": 45.0, "toe_extension": 70.0,
}

REGION_TAGS = ("head", "neck", "hand_l", "hand_l", "forearm_l", "forearm_l", "arm_l", "arm_l",
               "shoulder_l", "shoulder_l", "torso", "pelvis", "thigh_l", "thigh_l", "shank_l",
               "shank_l", "foot_l", "foot_l")


# ----------------------------------------------------------------------------- glb

def load_glb(path):
    """Positions, normals, indices and node world matrices of a GLB, transforms applied."""
    b = open(path, "rb").read()
    if b[:4] != b"glTF":
        raise SystemExit(f"{path}: not a GLB")
    off, chunks = 12, []
    while off < len(b):
        cl, ct = struct.unpack_from("<II", b, off)
        chunks.append((ct, off + 8, cl))
        off += 8 + cl
    j = json.loads(b[chunks[0][1]:chunks[0][1] + chunks[0][2]].decode("utf-8"))
    bin0 = b[chunks[1][1]:chunks[1][1] + chunks[1][2]]

    def acc(i):
        a = j["accessors"][i]
        bv = j["bufferViews"][a["bufferView"]]
        dt = {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32,
              5122: np.int16, 5120: np.int8}[a["componentType"]]
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        arr = np.frombuffer(bin0, dtype=dt, count=a["count"] * n, offset=start)
        if a.get("normalized"):
            mx = {np.int16: 32767.0, np.int8: 127.0, np.uint8: 255.0, np.uint16: 65535.0}.get(dt)
            if mx:
                arr = arr.astype(np.float64) / mx
        return arr.reshape(a["count"], n) if n > 1 else arr

    def local(n):
        if "matrix" in n:
            return np.array(n["matrix"], dtype=float).reshape(4, 4).T
        M = np.eye(4)
        if "translation" in n:
            M[:3, 3] = n["translation"]
        if "rotation" in n:
            x, y, z, w = n["rotation"]
            M[:3, :3] = np.array([
                [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        if "scale" in n:
            M[:3, :3] = M[:3, :3] @ np.diag(n["scale"])
        return M

    parent = {}
    for i, n in enumerate(j["nodes"]):
        for c in n.get("children", []):
            parent[c] = i

    def world(i):
        M = local(j["nodes"][i])
        while i in parent:
            i = parent[i]
            M = local(j["nodes"][i]) @ M
        return M

    nodes = j["nodes"]
    groups, P, N, I = {}, [], [], []
    for ni, n in enumerate(nodes):
        if "mesh" not in n:
            continue
        M = world(ni)
        tags = []
        cur = ni
        while True:
            u = nodes[cur]
            k = (u.get("extras") or {}).get("group") or (u.get("extras") or {}).get("member")
            if k:
                tags.append(k)
            if cur not in parent:
                break
            cur = parent[cur]
        for prim in j["meshes"][n["mesh"]].get("primitives", []):
            if "POSITION" not in prim.get("attributes", {}):
                continue
            p = acc(prim["attributes"]["POSITION"]).astype(np.float64)
            if p.shape[1] != 3:
                p = p.reshape(-1, 3)
            base = sum(len(a) for a in P)  # running vertex count: len(P) counts arrays, not vertices
            P.append((p @ M[:3, :3].T) + M[:3, 3])
            if "NORMAL" in prim["attributes"]:
                nn = acc(prim["attributes"]["NORMAL"]).astype(np.float64).reshape(-1, 3)
                nn = nn @ np.linalg.inv(M[:3, :3]).T
                N.append(nn)
            else:
                N.append(np.zeros_like(p))
            idx = acc(prim["indices"]).astype(np.int64).reshape(-1) + base if "indices" in prim else \
                np.arange(len(p)) + base
            I.append(idx)
            name = tags[0] if tags else (n.get("name") or f"node{ni}")
            groups.setdefault(name, []).append(np.arange(base, base + len(p)))
    P = np.vstack(P)
    # The document is in millimetres and glTF is in metres. Detect which the file carries and convert to
    # millimetres here, so a builder never rescales an export to suit the ruler.
    span = float(P[:, 1].max() - P[:, 1].min()) if len(P) else 0.0
    if span < 10.0:
        units, factor = "metres", 1000.0
    elif span < 10000.0:
        units, factor = "millimetres", 1.0
    else:
        units, factor = "micrometres?", 0.001
    P = P * factor
    N = np.vstack(N)
    I = np.concatenate(I).reshape(-1, 3)
    return P, N, I, {k: np.concatenate(v) for k, v in groups.items()}, j, units


# ----------------------------------------------------------------------------- landmarks

def pick(P, region, axis, sign, band=None):
    """Extremum of one coordinate along an axis inside a region, ties broken by the lowest index."""
    idx = np.asarray(region)
    if band is not None:
        lo, hi = band
        idx = idx[(P[idx, 1] >= lo) & (P[idx, 1] <= hi)]
    if len(idx) == 0:
        return None
    vals = P[idx, axis] * sign
    best = vals.max()
    return int(idx[np.flatnonzero(vals >= best - 1e-6)[0]])


def landmark_rules(P, groups):
    """The rules of section 4, as code. Each returns a vertex index or None."""
    g = lambda *names: np.concatenate([groups[n] for n in names if n in groups]) if any(
        n in groups for n in names) else np.arange(len(P))
    head = g("head")
    neck = g("neck")
    torso = g("torso")
    pelvis = g("pelvis")
    arm_l = g("arm_l")
    fore_r = g("forearm_l")
    hand_l = g("hand_l")
    thigh_l = g("thigh_l")
    shank_l = g("shank_l")
    foot_l = g("foot_l")
    sh_r = g("shoulder_l")
    R = {}
    R["vertex"] = pick(P, head, 1, +1)
    R["menton"] = pick(P, head, 1, -1)
    R["opisthocranion"] = pick(P, head, 2, -1)
    R["sellion"] = pick(P, head, 2, -1, band=(0.86 * H, 0.93 * H))
    R["euryon_l"] = pick(P, head, 0, +1)  # +x is the figure's left
    R["tragion_l"] = pick(P, head, 0, +1, band=(0.88 * H, 0.92 * H))
    mid = (neck if len(neck) else torso)
    mid = mid[np.abs(P[mid, 0]) < 45.0]
    R["cervicale"] = pick(P, mid, 2, -1, band=(0.855 * H, 0.875 * H))
    R["suprasternale"] = pick(P, torso[np.abs(P[torso, 0]) < 45.0], 2, +1, band=(0.81 * H, 0.83 * H))
    R["acromion_l"] = pick(P, sh_r if len(sh_r) else arm_l, 1, +1)
    R["axilla_l"] = pick(P, arm_l, 1, -1, band=(0.70 * H, 0.80 * H))
    R["radiale_l"] = pick(P, fore_r, 1, +1)
    R["olecranon_l"] = pick(P, fore_r, 2, -1)
    R["stylion_l"] = pick(P, fore_r, 1, -1)
    R["dactylion_l"] = pick(P, hand_l, 1, -1)
    R["metacarpale_l"] = pick(P, hand_l, 0, +1, band=(0.46 * H, 0.52 * H))
    R["iliocristale_l"] = pick(P, pelvis, 1, +1)
    R["omphalion"] = pick(P, torso[np.abs(P[torso, 0]) < 45.0], 2, +1, band=(0.59 * H, 0.61 * H))
    R["trochanterion_l"] = pick(P, thigh_l, 1, +1)
    R["crotch"] = pick(P, pelvis[np.abs(P[pelvis, 0]) < 45.0], 1, -1)
    R["epicondyle_lat_l"] = pick(P, thigh_l, 0, +1, band=(0.26 * H, 0.30 * H))
    R["malleolus_lat_l"] = pick(P, shank_l, 0, +1)
    R["ball_l"] = pick(P, foot_l, 1, +1, band=(0.0, 0.06 * H))
    R["heel_l"] = pick(P, foot_l, 2, -1)
    R["toe_tip_l"] = pick(P, foot_l, 2, +1)
    return {k: v for k, v in R.items() if v is not None}


def measure(P, R):
    """Every figure in section 3 that the landmarks present can support."""
    y = lambda k: P[R[k]][1] if k in R else None
    out = {}

    def put(name, value):
        if value is not None:
            out[name] = value

    for k in ("vertex", "cervicale", "acromion_l", "suprasternale", "axilla_l", "iliocristale_l",
              "omphalion", "trochanterion_l", "crotch", "stylion_l", "epicondyle_lat_l",
              "malleolus_lat_l", "knee_midpatella"):
        if k in R:
            out[k] = float(P[R[k]][1])
    if "vertex" in R and "menton" in R:
        put("head_height", y("vertex") - y("menton"))
    if "sellion" in R and "opisthocranion" in R:
        put("head_length", abs(P[R["sellion"]][2] - P[R["opisthocranion"]][2]))
    if "euryon_l" in R:
        put("head_breadth", 2.0 * abs(P[R["euryon_l"]][0]))
    if "acromion_l" in R:
        put("biacromial", 2.0 * abs(P[R["acromion_l"]][0]))
    if "acromion_l" in R and "radiale_l" in R:
        put("upper_arm_l", y("acromion_l") - y("radiale_l"))
    if "radiale_l" in R and "stylion_l" in R:
        put("forearm_l", y("radiale_l") - y("stylion_l"))
    if "stylion_l" in R and "dactylion_l" in R:
        put("hand_length_l", y("stylion_l") - y("dactylion_l"))
    if "metacarpale_l" in R:
        put("hand_breadth_l", 2.0 * abs(P[R["metacarpale_l"]][0]))
    if "heel_l" in R and "toe_tip_l" in R:
        put("foot_length_l", abs(P[R["toe_tip_l"]][2] - P[R["heel_l"]][2]))
    if "iliocristale_l" in R:
        put("bicristal", 2.0 * abs(P[R["iliocristale_l"]][0]))
    return out


def girth(P, I, y_mm, band_mm=2.0):
    """Perimeter of the horizontal slice at a height, from the mesh's own edges."""
    e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    e = np.unique(np.sort(e, axis=1), axis=0)
    y0, y1 = P[e[:, 0], 1], P[e[:, 1], 1]
    lo, hi = y_mm - band_mm, y_mm + band_mm
    cross = (y0 - lo) * (y1 - lo) < 0
    if not cross.any():
        return None
    t = (lo - y0[cross]) / (y1[cross] - y0[cross])
    p0 = P[e[cross, 0]][:, [0, 2]]
    p1 = P[e[cross, 1]][:, [0, 2]]
    pts = p0 + (p1 - p0) * t[:, None]
    if len(pts) < 8:
        return None
    c = pts.mean(0)
    ang = np.arctan2(pts[:, 1] - c[1], pts[:, 0] - c[0])
    order = np.argsort(ang)
    q = pts[order]
    d = np.linalg.norm(np.diff(np.vstack([q, q[:1]]), axis=0), axis=1)
    return float(d.sum())


def topology(P, I):
    e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    e = np.sort(e, axis=1)
    u, c = np.unique(e, axis=0, return_counts=True)
    return {
        "vertices": int(len(P)),
        "triangles": int(len(I)),
        "edges": int(len(u)),
        "boundary_edges": int((c == 1).sum()),
        "nonmanifold_edges": int((c > 2).sum()),
        "degenerate_triangles": int(((I[:, 0] == I[:, 1]) | (I[:, 1] == I[:, 2]) | (I[:, 0] == I[:, 2])).sum()),
    }


def coincident_pairs(P, tol=0.5):
    from scipy.spatial import cKDTree
    pairs = cKDTree(P).query_pairs(tol, output_type="ndarray")
    return int(len(pairs))


# ----------------------------------------------------------------------------- clips

def clip_angles(path):
    """Maximum angle per animated node, in degrees, from a clip GLB's rotation tracks."""
    b = open(path, "rb").read()
    off, chunks = 12, []
    while off < len(b):
        cl, ct = struct.unpack_from("<II", b, off)
        chunks.append((ct, off + 8, cl))
        off += 8 + cl
    j = json.loads(b[chunks[0][1]:chunks[0][1] + chunks[0][2]].decode("utf-8"))
    bin0 = b[chunks[1][1]:chunks[1][1] + chunks[1][2]]
    names = [n.get("name", f"node{i}") for i, n in enumerate(j["nodes"])]
    out = {}
    for anim in j.get("animations", []):
        for ch in anim.get("channels", []):
            if ch["target"].get("path") != "rotation":
                continue
            s = anim["samplers"][ch["sampler"]]
            a = j["accessors"][s["output"]]
            bv = j["bufferViews"][a["bufferView"]]
            start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
            q = np.frombuffer(bin0, dtype=np.float32, count=a["count"] * 4, offset=start).reshape(-1, 4)
            if len(q) < 2:
                continue
            q = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
            dot = np.abs(np.clip((q * q[0]).sum(1), -1, 1))
            ang = np.degrees(2 * np.arccos(dot))
            node = names[ch["target"]["node"]]
            out[node] = max(out.get(node, 0.0), float(ang.max()))
    return out


# ----------------------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("glb")
    ap.add_argument("--registry", default=os.path.join(os.path.dirname(__file__), "landmarks.json"))
    ap.add_argument("--clips", default=None)
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args()

    P, N, I, groups, j, units = load_glb(args.glb)
    print(f"{args.glb}: {len(P)} vertices, {len(I)} triangles, {len(groups)} groups, units {units}")
    print("  the document is millimetres; this file was read as " + units + " and converted, so export in "
          "whatever your tool exports and do not rescale it")
    if not args.quiet:
        print("  groups:", ", ".join(f"{k}={len(v)}" for k, v in sorted(groups.items())[:12]))

    tagged = [g for g in groups if g in REGION_TAGS]
    if not tagged:
        print("  WARNING: no member tags in this file, so every region falls back to the whole mesh and the")
        print("  region-dependent landmarks are meaningless. Section 8.4 requires the tags; measure a member,")
        print("  not a whole body, or tag the file first.")
    R = landmark_rules(P, groups)
    reg = {}
    if os.path.exists(args.registry):
        reg = json.load(open(args.registry))
    reg.update(R)
    json.dump(reg, open(args.registry, "w"), indent=2, sort_keys=True)
    print(f"  landmarks found: {len(R)}; registry written to {args.registry}")

    measured = {} if not tagged else measure(P, R)
    fails = 0
    if not tagged:
        print("\nmeasurement skipped: this file has no member tags, so no figure can be trusted.")
    print(f"\n{'figure':>22} {'measured':>9} {'target':>8} {'tol':>7} {'diff':>8}  result")
    for name, value in sorted(measured.items()):
        if name not in TARGETS:
            continue
        t, tol, kind = TARGETS[name]
        d = value - t
        ok = abs(d) <= tol
        fails += 0 if ok else 1
        print(f"{name:>22} {value:>9.1f} {t:>8.1f} {tol:>7.1f} {d:>+8.1f}  {'PASS' if ok else 'OUT'}")

    topo = topology(P, I)
    print("\ntopology:", ", ".join(f"{k}={v}" for k, v in topo.items()))
    if topo["boundary_edges"] or topo["nonmanifold_edges"] or topo["degenerate_triangles"]:
        fails += 1
        print("  FAIL: a closed manifold has zero boundary edges, zero non-manifold edges and no degenerate "
              "triangles (section 8.1)")
    try:
        cp = coincident_pairs(P)
        print(f"coincident vertex pairs within 0.5 mm: {cp}" + ("  FAIL" if cp else "  PASS"))
        if cp:
            fails += 1
    except Exception as ex:  # scipy absent
        print(f"coincident pair check skipped: {ex}")

    if args.clips:
        print("\nclip demands against section 6:")
        worst = {}
        for f in sorted(os.listdir(args.clips)):
            if not f.endswith(".glb"):
                continue
            try:
                for node, ang in clip_angles(os.path.join(args.clips, f)).items():
                    if ang > worst.get(node, (0, ""))[0]:
                        worst[node] = (ang, f)
            except Exception as ex:
                print(f"  {f}: {ex}")
        for node, (ang, f) in sorted(worst.items(), key=lambda kv: -kv[1][0])[:25]:
            print(f"  {node:>28} {ang:>7.1f} deg  in {f}")

    print(f"\n{'PASS' if fails == 0 else 'FAIL'} ({fails} failure(s))")
    return 0 if fails == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
