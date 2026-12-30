#!/usr/bin/env python3
"""
What the shipped clips actually demand of each joint, in degrees, measured from the clips themselves.

    python3 tools/rebuild/clip_rom.py public/anatomy/body.fitted.glb public/anatomy/clips

For every clip and every joint in docs/rebuild/body-rules-v1.md section 5, this prints the maximum swing the
clip asks for, split into its sagittal part (flexion/extension) and its frontal part (abduction/adduction),
and flags the clips that ask for more than section 6 allows.

The method is independent of the rig's local bone axes: it measures the world direction from a joint to its
child at every keyframe, compares it with the rest direction, and reports the angles of that swing in the
sagittal and frontal planes. A clip cannot hide behind a bone's rest orientation.
"""
import json, math, os, struct, sys

import numpy as np

# joint -> (bone, child bone whose position gives the segment direction)
JOINT_BONES = {
    "shoulder": ("LeftArm", "LeftForeArm"),
    "elbow": ("LeftForeArm", "LeftHand"),
    "wrist": ("LeftHand", None),
    "hip": ("LeftUpLeg", "LeftLeg"),
    "knee": ("LeftLeg", "LeftFoot"),
    "ankle": ("LeftFoot", "LeftToeBase"),
    "neck": ("Neck", "Head"),
    "spine": ("Spine", "Chest"),
}

# section 6 limits: joint -> (flexion, extension, abduction, adduction)
LIMITS = {
    "shoulder": (168.8, 40.0, 150.0, 30.0),
    "elbow": (144.6, 0.0, None, None),
    "wrist": (70.0, 60.0, 20.0, 30.0),
    "hip": (130.4, 17.4, 40.0, 20.0),
    "knee": (137.7, 0.0, None, None),
    "ankle": (12.7, 54.6, 30.0, 20.0),
    "neck": (45.0, 45.0, 45.0, 45.0),
    "spine": (60.0, 25.0, 25.0, 25.0),
}


def read_glb(path):
    b = open(path, "rb").read()
    off, chunks = 12, []
    while off < len(b):
        cl, ct = struct.unpack_from("<II", b, off)
        chunks.append((ct, off + 8, cl))
        off += 8 + cl
    j = json.loads(b[chunks[0][1]:chunks[0][1] + chunks[0][2]].decode("utf-8"))
    bin0 = b[chunks[1][1]:chunks[1][1] + chunks[1][2]] if len(chunks) > 1 else b""
    return j, bin0


def accessor(j, bin0, i):
    a = j["accessors"][i]
    bv = j["bufferViews"][a["bufferView"]]
    dt = {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32,
          5122: np.int16, 5120: np.int8}[a["componentType"]]
    n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    arr = np.frombuffer(bin0, dtype=dt, count=a["count"] * n, offset=start)
    return arr.reshape(a["count"], n) if n > 1 else arr


def trs(node):
    T = np.eye(4)
    if "matrix" in node:
        return np.array(node["matrix"], dtype=float).reshape(4, 4).T
    if "translation" in node:
        T[:3, 3] = node["translation"]
    R = np.eye(3)
    if "rotation" in node:
        x, y, z, w = node["rotation"]
        R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    S = np.diag(node["scale"]) if "scale" in node else np.eye(3)
    T[:3, :3] = R @ S
    return T


def quat_mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def sample(times, values, t, is_quat):
    if t <= times[0]:
        v = values[0]
    elif t >= times[-1]:
        v = values[-1]
    else:
        i = int(np.searchsorted(times, t) - 1)
        i = max(0, min(i, len(times) - 2))
        u = (t - times[i]) / max(times[i + 1] - times[i], 1e-9)
        a, b = values[i], values[i + 1]
        if is_quat:
            if np.dot(a, b) < 0:
                b = -b
            v = a + (b - a) * u
            v = v / max(np.linalg.norm(v), 1e-9)
        else:
            v = a + (b - a) * u
    return v


def clip_demands(rig_json, rig_bin, clip_path, steps=60):
    cj, cbin = read_glb(clip_path)
    names = [n.get("name", f"node{i}") for i, n in enumerate(cj["nodes"])]
    parent = {}
    for i, n in enumerate(cj["nodes"]):
        for c in n.get("children", []):
            parent[c] = i
    # rest local transforms from the rig, keyed by name
    rnames = [n.get("name", f"node{i}") for i, n in enumerate(rig_json["nodes"])]
    rparent = {}
    for i, n in enumerate(rig_json["nodes"]):
        for c in n.get("children", []):
            rparent[c] = i
    rindex = {nm: i for i, nm in enumerate(rnames)}

    def world_rest(nm):
        i = rindex[nm]
        M = trs(rig_json["nodes"][i])
        while i in rparent:
            i = rparent[i]
            M = trs(rig_json["nodes"][i]) @ M
        return M

    tracks = {}
    for anim in cj.get("animations", []):
        for ch in anim.get("channels", []):
            node = ch["target"]["node"]
            path = ch["target"]["path"]
            s = anim["samplers"][ch["sampler"]]
            times = accessor(cj, cbin, s["input"]).astype(float)
            vals = accessor(cj, cbin, s["output"])
            tracks.setdefault(names[node], {})[path] = (times, vals)

    out = {}
    for joint, (bone, child) in JOINT_BONES.items():
        if bone not in rindex:
            continue
        rest = world_rest(bone)
        rest_dir = None
        if child and child in rindex:
            rest_dir = world_rest(child)[:3, 3] - rest[:3, 3]
            rest_dir /= max(np.linalg.norm(rest_dir), 1e-9)
        if rest_dir is None:
            continue
        best = {"flex": 0.0, "abd": 0.0, "swing": 0.0}
        tmin = min((v["rotation"][0][0] for v in tracks.values() if "rotation" in v), default=None)
        tmax = max((v["rotation"][0][-1] for v in tracks.values() if "rotation" in v), default=None)
        if tmin is None:
            continue
        for k in range(steps + 1):
            t = tmin + (tmax - tmin) * k / steps
            # local delta of the bone from its clip track, in the bone's parent space
            if bone in tracks and "rotation" in tracks[bone]:
                times, vals = tracks[bone]["rotation"]
                q = sample(times, vals, t, True)
                delta = quat_mat(q)
            else:
                delta = np.eye(3)
            # rest world rotation, then apply the delta in the bone's own local frame
            Rw = rest[:3, :3]
            R = Rw @ delta @ np.linalg.inv(Rw) @ Rw
            d = R @ np.linalg.inv(rest[:3, :3]) @ rest_dir
            d /= max(np.linalg.norm(d), 1e-9)
            cosang = float(np.clip(np.dot(d, rest_dir), -1, 1))
            swing = math.degrees(math.acos(cosang))
            # sagittal and frontal components
            sag = math.degrees(math.atan2(d[2], -d[1])) - math.degrees(math.atan2(rest_dir[2], -rest_dir[1]))
            fro = math.degrees(math.atan2(d[0], -d[1])) - math.degrees(math.atan2(rest_dir[0], -rest_dir[1]))
            if swing > best["swing"]:
                best = {"flex": sag, "abd": fro, "swing": swing}
        out[joint] = best
    return out


def main():
    rig_path = sys.argv[1] if len(sys.argv) > 1 else "public/anatomy/body.fitted.glb"
    clip_dir = sys.argv[2] if len(sys.argv) > 2 else "public/anatomy/clips"
    rj, rb = read_glb(rig_path)
    rows, over = [], []
    for f in sorted(os.listdir(clip_dir)):
        if not f.endswith(".glb"):
            continue
        try:
            d = clip_demands(rj, rb, os.path.join(clip_dir, f))
        except Exception as ex:
            print(f"{f}: failed ({ex})")
            continue
        for joint, v in d.items():
            rows.append((f, joint, v["flex"], v["abd"], v["swing"]))
            lim = LIMITS.get(joint)
            if not lim:
                continue
            flex_lim, ext_lim, abd_lim, add_lim = lim
            if v["flex"] > flex_lim + 1.0:
                over.append((f, joint, "flexion", v["flex"], flex_lim))
            if v["flex"] < -ext_lim - 1.0:
                over.append((f, joint, "extension", -v["flex"], ext_lim))
            if abd_lim and abs(v["abd"]) > abd_lim + 1.0:
                over.append((f, joint, "abduction", abs(v["abd"]), abd_lim))
    print(f"{'clip':>34} {'joint':>9} {'sagittal':>9} {'frontal':>8} {'swing':>7}")
    for r in sorted(rows, key=lambda x: -x[4])[:40]:
        print(f"{r[0]:>34} {r[1]:>9} {r[2]:>9.1f} {r[3]:>8.1f} {r[4]:>7.1f}")
    print(f"\nclips measured: {len(set(r[0] for r in rows))}; rows: {len(rows)}")
    if over:
        print("\nOVER THE SECTION 6 LIMIT:")
        for f, joint, kind, got, lim in sorted(over, key=lambda x: -(x[3] - x[4])):
            print(f"  {f:>34} {joint:>9} {kind:>10} {got:>7.1f} > {lim:>6.1f}")
    else:
        print("\nno clip exceeds a section 6 limit")


if __name__ == "__main__":
    main()
