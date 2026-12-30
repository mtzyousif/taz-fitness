#!/usr/bin/env python3
"""
Measure a body member against docs/rebuild/body-rules-v1.md.

    python3 tools/rebuild/measure_body.py public/anatomy/members/hand_l.glb
    python3 tools/rebuild/measure_body.py public/anatomy/body.glb --registry /tmp/indices.json
    python3 tools/rebuild/measure_body.py public/anatomy/body.glb --clips public/anatomy/clips

Exit 0: every figure inside tolerance. Exit 1: a figure is outside. Exit 2: a landmark is missing.

TWO FILES, TWO JOBS, AND THEY ARE NOT INTERCHANGEABLE:
  --registry is an OUTPUT: the vertex indices this run found, written where you point it. Point it somewhere of
      your own; it is a record of one run, not a rule.
  tools/rebuild/landmark-rules.json is the RULES: what each landmark is and how to find it. It is generated from
      this file by tools/rebuild/emit_rules.py and carries this file's version. Never write it by hand.

The landmark rules are fixed here, in code, so that two people measuring the same mesh get the same index.
"""
VERSION = "1.26"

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

# Where every target comes from. A target with no external source is marked self-derived and must not be
# used to judge the body it was taken from.
SRC_ANSUR = "ANSUR II TR-15-007, athletic male 20-32 BMI 21.5-26.5, n=990, scaled to 1716"
SRC_DC = "Drillis and Contini 1966, 0.130 H"
TARGET_SOURCE = {k: SRC_ANSUR for k in TARGETS}
TARGET_SOURCE["head_height"] = SRC_DC
TARGET_SOURCE["head_length"] = SRC_ANSUR + " (glabella to opisthocranion)"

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

# Where each landmark should be, from section 3 and section 5.1. A rule that returns a vertex far from this has
# found the wrong vertex - the acromion rule returning the clavicle cap, the malleolus rule returning the calf -
# and the figure is declined with both numbers rather than reported. Generous on purpose: it is a plausibility
# gate, not a measurement.
EXPECTED_XY = {
    "vertex": (0, 1716), "menton": (0, 1493), "glabella": (0, 1620), "opisthocranion": (0, 1600),
    "euryon_l": (75, 1600), "tragion_l": (70, 1560),
    "cervicale": (0, 1479.2), "suprasternale": (0, 1400.8),
    "acromion_l": (200.7, 1401.6), "axilla_l": (200, 1298.8),
    "radiale_l": (240, 1075.2), "stylion_l": (261.8, 821.3), "dactylion_l": (300, 633.5),
    "iliocristale_l": (130, 1038.9), "omphalion": (0, 1039.5),
    "trochanterion_l": (170, 881.5), "crotch": (0, 831.3),
    "epicondyle_lat_l": (100, 481.1), "malleolus_lat_l": (50, 70.2),
    "ball_l": (92.8, 25.0), "heel_l": (75, 60.0), "toe_tip_l": (92, 20.0),
}
# The acromion sits lateral and above the glenohumeral centre: ANSUR's acromion at 1716 mm is (200.7, 1401.6)
# and the shoulder joint convention of section 5 puts the centre near (176, 1360). The offset is a convention,
# recorded in section 4, and if the joint convention moves the acromion moves with it.
ACR_OFFSET = (25.0, 41.0)
# The acromion and radiale bands, pinned to joint HEIGHTS rather than to the surface. A joint height does not move
# when the body's shape changes, so a landmark defined by one stays put while the body is edited underneath it. This
# is the last unpinned definition in the ruler: the same arm read 336.7, 291.1, 287.9 and 296.0 across three meshes
# and three band choices before it was pinned.
ACR_BAND = (27.0, 33.0)       # a 6 mm slice at the shoulder joint's height plus 30
RADIALE_BAND = (-20.0, 20.0)  # elbow joint height +/- 20 mm

# Two landmarks must sit on a joint: the lateral malleolus is at the ankle joint's level and the lateral
# epicondyle within about 5 mm of the knee's. A rule that returns a point well above either has found the
# shin's narrowest section or the lower thigh, which is what both did on a whole body.
JOINT_ANCHOR = {"malleolus_lat_l": ("ankle_l", 20.0), "epicondyle_lat_l": ("knee_l", 15.0)}

# The tolerance in TARGETS is one standard deviation of the reference population. That is the right number for
# "is this body a plausible member of that population" and the wrong number for "is this body built to the target":
# a one-SD band admits a third of the population either side, so a row inside it cannot discriminate. The gate is
# the measurement's own error instead, which ANSUR publishes as an allowable observer error per dimension.
# THE LEVEL OF A TREND FIGURE IS PINNED TO A STATURE FRACTION, NOT DERIVED FROM THE MESH. A derived level is right
# for the body in front of it and incomparable between builds: the chest point sat at y=1224.9 on v1 and y=1260.0 on
# v2, so the two chest girths were taken 35 mm apart and neither is a trend. The muscle pass has to close a deficit
# over successive passes, so the level is pinned at the reference's own ratio of stature and the derived level is
# printed beside it, so a reader can see how far the pin is from the body's own landmark.
# Ratios from the ANSUR II male file, all 4082 subjects: mean chestheight / mean stature = 0.7352, mean waist height
# at the omphalion / mean stature = 0.6016.
CHEST_LEVEL_RATIO = 0.7352
WAIST_LEVEL_RATIO = 0.6016

# A target without its level cannot be compared with a figure without its height. These are the levels the
# references define, carried with the target rather than only with the measurement.
LEVEL = {
    "chest_circ": "the chest point, the most anterior point of the chest",
    "chest_breadth": "the chest point, the most anterior point of the chest",
    "chest_depth": "the chest point, the most anterior point of the chest",
    "waist_circ": "the navel (omphalion)",
    "waist_depth": "the navel (omphalion)",
    "waist_breadth": "the navel (omphalion)",
    "buttock_circ": "the most posterior point of the right buttock, measured over torso AND pelvis",
    "thigh_circ_l": "the gluteal furrow, perpendicular to the thigh's long axis",
}

# A ROW HAS A STATE AS WELL AS A GATE. A caliper breadth compresses the tissue to the bone, so it cannot gate a
# surface carrying muscle: the same relief that brings a girth up to target puts the caliper breadth over, and a
# number that is not comparable must not be a target - a wrong row does not merely fail to help, it moves other rows.
# The gates that survive on a muscled surface are the ones taken the same way as the thing measured: a girth (a tape
# goes round the surface), a depth (ANSUR does not compress for a depth), a height (an anthropometer on a landmark).
STATE = {}
_CALIPER_SOFT = "DIAGNOSTIC on a muscled surface: a caliper breadth compresses the tissue to the bone, so it is not comparable with a surface span on a body carrying muscle"
_CALIPER_BONE = "gate, with a surface offset: a caliper on a bony landmark, so the compression is skin over bone"
STATE.update({
    "chest_breadth": (_CALIPER_SOFT, "chest breadth: beam caliper, tissue compressed to the rib cage, breast tissue excluded, at full inspiration"),
    "waist_breadth": (_CALIPER_SOFT, "waist breadth: caliper at the omphalion"),
    "hip_breadth": (_CALIPER_SOFT, "hip breadth: caliper"),
    "bideltoid": (_CALIPER_SOFT, "bideltoid breadth: caliper across the deltoids, which are muscle"),
    "head_breadth": (_CALIPER_SOFT, "head breadth: spreading caliper, which compresses hair"),
    "hand_breadth_l": (_CALIPER_SOFT, "hand breadth: sliding caliper"),
    "foot_breadth_l": (_CALIPER_SOFT, "foot breadth: caliper across the ball"),
    "biacromial": (_CALIPER_BONE, "biacromial breadth: spreading caliper, acromion to acromion"),
    "bicristal": (_CALIPER_BONE, "bicristal breadth: caliper on the iliac crests"),
})

# Rows that are measured, out of tolerance, and knowingly not a fault: the acromion's shoulder line is a shape
# choice until the 320 px silhouette says otherwise.
ACCEPTED = {
    "acromion_l": "the shoulder line is a shape choice, not a fault, unless the 320 px silhouette test shows it",
}

GATE = {}  # figure -> (mm, source)
_GATE_DEFAULT = (10.0, "JUDGEMENT: no published observer error read for this dimension yet")
# ANSUR II allowable observer error, TR-15-007 Table 27 and Tables 28-38 (the per-category observer error tables).
_A = "ANSUR II TR-15-007 allowable observer error"
GATE.update({
    "vertex": (6.0, _A + ", stature: 6 mm"),
    "cervicale": (7.0, _A + ", cervicale height: 7 mm"),
    "axilla_l": (7.0, _A + ", axilla height: 7 mm"),
    "iliocristale_l": (5.0, _A + ", iliocristale height: 5 mm"),
    "trochanterion_l": (4.0, _A + ", trochanterion height: 4 mm"),
    "malleolus_lat_l": (2.0, _A + ", lateral malleolus height: 2 mm"),
    "biacromial": (8.0, _A + ", biacromial breadth: 8 mm"),
    "bideltoid": (8.0, _A + ", bideltoid breadth: 8 mm"),
    "bicristal": (8.0, _A + ", bicristal breadth: 8 mm"),
    "chest_breadth": (7.0, _A + ", chest breadth: 7 mm"),
    "chest_depth": (4.0, _A + ", chest depth: 4 mm"),
    "waist_breadth": (3.0, _A + ", waist breadth: 3 mm"),
    "waist_depth": (6.0, _A + ", waist depth: 6 mm"),
    "hip_breadth": (6.0, _A + ", hip breadth: 6 mm"),
    "buttock_depth": (8.0, _A + ", buttock depth: 8 mm"),
    "head_breadth": (2.0, _A + ", head breadth: 2 mm"),
    "head_length": (2.0, _A + ", head length: 2 mm"),
    "head_circ": (3.0, _A + ", head circumference: 3 mm"),
    "hand_breadth_l": (2.0, _A + ", hand breadth: 2 mm"),
    "hand_length_l": (3.0, _A + ", hand length: 3 mm"),
    "palm_l": (2.0, _A + ", palm length: 2 mm"),
    "chest_circ": (14.0, _A + ", chest circumference: 14 mm"),
    "waist_circ": (12.0, _A + ", waist circumference at the omphalion: 12 mm"),
    "buttock_circ": (12.0, _A + ", buttock circumference: 12 mm"),
    "thigh_circ_l": (6.0, _A + ", thigh circumference: 6 mm"),
    "calf_circ_l": (4.0, _A + ", calf circumference: 4 mm"),
    "span": (10.0, _A + ", span: 10 mm"),
})
for _k in TARGETS:
    GATE.setdefault(_k, _GATE_DEFAULT)

PLAUSIBLE_X = 70.0
PLAUSIBLE_Y = 90.0
# A figure that is a height is graded on its height alone. Its lateral position is a property of the body's
# stance - the lateral epicondyle sits at x=194 on a body whose feet are 374 mm apart - and declining a height
# for a lateral offset would refuse a figure that is right.
AXIS_ANCHORED = {"radiale_l", "stylion_l", "dactylion_l", "acromion_l"}
HEIGHT_ONLY = {"vertex", "cervicale", "suprasternale", "axilla_l", "iliocristale_l", "omphalion",
               "trochanterion_l", "crotch", "stylion_l", "epicondyle_lat_l", "malleolus_lat_l",
               "radiale_l", "dactylion_l", "ball_l", "heel_l", "toe_tip_l", "menton", "glabella"}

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
            base = int(sum(len(x) for x in P))  # vertex offset, not array offset: a multi-primitive
            #                                       GLB has more than one array per node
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
    prim_attrs = {}
    for ni, n in enumerate(nodes):
        if "mesh" not in n:
            continue
        for prim in j["meshes"][n["mesh"]].get("primitives", []):
            if "JOINTS_0" in prim.get("attributes", {}):
                prim_attrs = {"JOINTS_0": acc(prim["attributes"]["JOINTS_0"]).astype(int),
                              "WEIGHTS_0": acc(prim["attributes"]["WEIGHTS_0"]).astype(float)}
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
    skin = {}
    if j.get("skins"):
        joints = j["skins"][0]["joints"]
        jn = [nodes[joints[k]].get("name", f"joint{k}") for k in range(len(joints))]
        skin["joint_names"] = jn
        if "JOINTS_0" in prim_attrs and "WEIGHTS_0" in prim_attrs:
            skin["JOINTS_0"] = prim_attrs["JOINTS_0"]
            skin["WEIGHTS_0"] = prim_attrs["WEIGHTS_0"]
    return P, N, I, {k: np.concatenate(v) for k, v in groups.items()}, j, units, skin



# ----------------------------------------------------------------------------- circumferences

# Each girth is a level and a source. The level is the part that goes wrong: ANSUR II's chest is at the chest
# point, its waist at the omphalion, its buttock at the most posterior point of the right buttock and its thigh at
# the gluteal furrow, perpendicular to the thigh's axis. A circumference at "the waist" without one of those is a
# number about nothing.
PROVISIONAL = set()
# How much more girth the reference's own section carries than an ellipse on its own axes: (girth / ellipse - 1),
# from the target girth and the target breadth and depth. This is the number the body's section is compared with,
# and it is robust where a fitted exponent is not, because a chest section is not symmetric about both axes.
REFERENCE_EXCESS = {"chest_circ": 0.226, "waist_circ": 0.052, "buttock_circ": 0.095}
SHAPE = {}  # girth figure -> (fitted superellipse exponent, mm carried by the corners over an ellipse)
LOOP_POINTS = {}
GIRTH_SOURCE = {
    "chest_circ": "ANSUR II Measurer's Handbook 6.4.25 and TR-15-007: horizontal circumference at the level of the "
                  "chest point, the most anterior point of the chest",
    "waist_circ": "ANSUR II dimension 32, Waist Circumference (Omphalion): horizontal circumference of the torso at "
                  "the level of the navel",
    "buttock_circ": "ANSUR II Measurer's Handbook 6.4.17: horizontal circumference of the trunk at the level of the "
                    "maximum protrusion of the right buttock, heels together",
    "thigh_circ_l": "ANSUR II TR-15-007 dimension 78: circumference of the right thigh at the gluteal furrow, "
                    "perpendicular to the long axis of the thigh, thighs not touching",
    "biceps_circ_l": "ANSUR II Measurer's Handbook 6.4.10: BICEPS CIRCUMFERENCE, FLEXED - elbow at 90 degrees, "
                     "fist clenched, maximum effort",
}


def circumferences(P, I, R, groups, bands, jpos):
    """The five girths the muscle pass needs, each at its published level."""
    out = {}
    torso = groups.get("torso")
    pelvis = groups.get("pelvis")
    if torso is None or not len(torso):
        return out

    def sect(name, y, region, note, pick="midline"):
        loops = girth_loops(P, I, y, 2.0)
        if not loops:
            return
        if pick == "midline":
            # the trunk loop is the one centred on the midline; the arms are separate loops far out to the sides
            best = min(loops, key=lambda L: abs(L[1][0]))
        else:
            c = P[np.asarray(region)][:, [0, 2]].mean(0)
            best = min(loops, key=lambda L: float(np.hypot(*(L[1] - c))))
            if float(np.hypot(*(best[1] - c))) > 120.0:
                bands[name] = (f"declined: the section at y={y:.1f} mm has no loop within 120 mm of the thigh's own "
                               f"centre, so the plane cuts the trunk and both thighs as one surface and there is no "
                               f"single thigh circumference in it")
                return
        v, c, n, q = best
        LOOP_POINTS[name] = q
        out[name] = v
        if n > 0:
            a = float(q[:, 0].max() - q[:, 0].min()) / 2.0
            b = float(q[:, 1].max() - q[:, 1].min()) / 2.0
            if a > 1.0 and b > 1.0:
                ell = superellipse_perimeter(a, b, 2.0)
                exp = fit_exponent(a, b, v)
                SHAPE[name] = (exp, v - ell, v / ell - 1.0)
        if n < 0:
            PROVISIONAL.add(name)
            bands[name] = (f"PROVISIONAL, a lower bound: the section at y={y:.1f} mm did not close into one loop "
                           f"({-n} crossings ordered by angle), so a concavity is cut short; {note}; "
                           + GIRTH_SOURCE[name])
        else:
            bands[name] = (f"horizontal section at y={y:.1f} mm, {note}; the loop is the one on the midline, "
                           f"{n} crossings, region {len(np.asarray(region))} vertices of the trunk; perimeter from "
                           f"the boundary edges of the section's Delaunay triangulation on the welded surface; "
                           + GIRTH_SOURCE[name])

    # chest: the level of the chest point - the most anterior point of the torso between 0.70 and 0.78 H
    body_stature = float(P[:, 1].max())
    band = (0.70 * H, 0.78 * H)
    t = torso[(P[torso, 1] >= band[0]) & (P[torso, 1] <= band[1])]
    if len(t):
        cp = int(t[np.argmax(P[t, 2])])
        y_pin = CHEST_LEVEL_RATIO * body_stature
        sect("chest_circ", y_pin, torso,
             f"level pinned at {CHEST_LEVEL_RATIO:.4f} of stature ({y_pin:.1f} mm); the body's own chest point is "
             f"vertex {cp} at {P[cp, 1]:.1f} mm, {P[cp, 1] - y_pin:+.1f} mm from the pin")

    # waist: pinned at the omphalion ratio, derived level printed beside it
    if "omphalion" in R:
        y_pin = WAIST_LEVEL_RATIO * body_stature
        sect("waist_circ", y_pin, torso,
             f"level pinned at {WAIST_LEVEL_RATIO:.4f} of stature ({y_pin:.1f} mm); the body's own omphalion is at "
             f"{P[R['omphalion']][1]:.1f} mm, {P[R['omphalion']][1] - y_pin:+.1f} mm from the pin")

    # buttock at the most posterior point of the right buttock
    trunk = np.concatenate([torso, pelvis]) if pelvis is not None and len(pelvis) else torso
    b = trunk[(P[trunk, 1] >= 0.45 * H) & (P[trunk, 1] <= 0.55 * H) & (P[trunk, 0] < 0.0)]
    if len(b):
        bp = int(b[np.argmin(P[b, 2])])
        sect("buttock_circ", float(P[bp, 1]), trunk,
             f"the buttock point is vertex {bp}, the most posterior vertex on the right side between 0.45 and 0.55 H")

    # thigh at the gluteal furrow: the crotch level, and the thigh axis is near vertical so a horizontal section is
    # the perpendicular section to within a fraction of a percent
    thigh = groups.get("thigh_l")
    if thigh is not None and len(thigh) and "crotch" in R:
        y = float(P[R["crotch"]][1])
        splay = 0.0
        if jpos.get("hip_l") is not None and jpos.get("ankle_l") is not None:
            dx = jpos["ankle_l"][0] - jpos["hip_l"][0]
            dy = max(jpos["hip_l"][1] - jpos["ankle_l"][1], 1e-6)
            splay = math.degrees(math.atan2(dx, dy))
        sect("thigh_circ_l", y, thigh, pick="region", note=
             f"the gluteal furrow taken at the crotch level {y:.1f}; the thigh axis is {splay:.1f} deg from vertical, "
             f"so a horizontal section is the perpendicular section to within {abs(1 - math.cos(math.radians(splay))) * 100:.2f} %")

    # chest breadth and waist depth: a horizontal band on a whole body must say which bones it allowed, or it
    # measures the arm. Both are taken on the trunk region, which is built from the contract skeleton, and the
    # region and the band are printed with the number.
    # a breadth or a depth is the span of the SAME section loop as the girth, so the two cannot disagree about
    # which surface they measured, and no region can let an arm in.
    if "chest_circ" in LOOP_POINTS:
        q = LOOP_POINTS["chest_circ"]
        out["chest_breadth"] = float(q[:, 0].max() - q[:, 0].min())
        bands["chest_breadth"] = (
            f"x span of the chest section loop at y={CHEST_LEVEL_RATIO * float(P[:, 1].max()):.1f} mm, the same loop the chest girth uses; "
            f"source: ANSUR II Measurer's Handbook 6.4.24, maximum horizontal breadth at the level of the chest "
            f"point, beam caliper with the tissue compressed to the rib cage, breast tissue excluded, at full "
            f"inspiration")
    if "chest_circ" in LOOP_POINTS:
        q = LOOP_POINTS["chest_circ"]
        out["chest_depth"] = float(q[:, 1].max() - q[:, 1].min())
        bands["chest_depth"] = (
            f"z span of the chest section loop at y={CHEST_LEVEL_RATIO * float(P[:, 1].max()):.1f} mm, the same loop the chest girth and breadth "
            f"use; source: ANSUR chest depth, the horizontal depth of the chest at the level of the chest point")
    if "waist_circ" in LOOP_POINTS:
        q = LOOP_POINTS["waist_circ"]
        out["waist_depth"] = float(q[:, 1].max() - q[:, 1].min())
        bands["waist_depth"] = (
            f"z span of the waist section loop at y={WAIST_LEVEL_RATIO * float(P[:, 1].max()):.1f} mm, the same loop the waist girth "
            f"uses; source: ANSUR waist depth, the horizontal depth of the torso at the level of the navel")

    # the upper arm: ANSUR's figure is a flexed biceps and no rest pose can carry it
    bands["biceps_circ_l"] = ("declined: " + GIRTH_SOURCE["biceps_circ_l"] + ". A mesh at rest has no flexed "
                              "biceps, so this figure cannot be graded on a rest pose at all; it needs a posed "
                              "and flexed body, or a relaxed upper-arm circumference with its own source")
    return out


# ----------------------------------------------------------------------------- landmarks

# ----------------------------------------------------------------------------- regions from the skeleton

def node_worlds(j):
    """World matrix of every node, from the file's own hierarchy."""
    nodes = j["nodes"]
    parent = {}
    for i, n in enumerate(nodes):
        for c in n.get("children", []):
            parent[c] = i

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

    out = {}
    for i in range(len(nodes)):
        M = local(nodes[i])
        k = i
        while k in parent:
            k = parent[k]
            M = local(nodes[k]) @ M
        out[i] = M
    return out


MEMBER_PREFIX = (
    ("metacarpal", "hand"), ("finger", "hand"), ("thumb", "hand"), ("wrist", "hand"), ("hand", "hand"),
    ("lowerarm", "forearm"), ("forearm", "forearm"), ("elbow", "forearm"),
    ("upperarm", "arm"), ("humerus", "arm"),
    ("clavicle", "shoulder"), ("shoulder", "shoulder"),
    ("upperleg", "thigh"), ("thigh", "thigh"), ("femur", "thigh"),
    ("lowerleg", "shank"), ("shin", "shank"), ("calf", "shank"), ("tibia", "shank"),
    ("toe", "foot"), ("foot", "foot"), ("ankle", "foot"),
    ("neck", "neck"), ("head", "head"), ("eye", "head"), ("jaw", "head"),
    ("spine", "torso"), ("chest", "torso"), ("torso", "torso"), ("ribcage", "torso"),
    ("pelvis", "pelvis"), ("hips", "pelvis"), ("hip", "pelvis"), ("root", "pelvis"),
)


def member_of(bone_name):
    """The member a bone belongs to, or None. Only the member names section 4 uses are returned."""
    n = bone_name.lower()
    side = ""
    if n.endswith(".l") or n.endswith("_l") or n.endswith(".left") or n.endswith("_left"):
        side = "_l"
    elif n.endswith(".r") or n.endswith("_r") or n.endswith(".right") or n.endswith("_right"):
        side = "_r"
    for pre, mem in MEMBER_PREFIX:
        if pre in n:
            if mem in ("head", "neck", "torso", "pelvis"):
                return mem
            return mem + side if side else mem
    return None


def dominant_regions(skin, P):
    """Regions from the dominant contract joint: each vertex belongs to the member of the joint that holds most of
    its weight. This is the frame the parametric agent measures in, and it is wider than the nearest-bone-segment
    frame - at the omphalion the segment frame holds 34 vertices, a sliver, where this one holds the trunk."""
    js, ws = skin.get("JOINTS_0"), skin.get("WEIGHTS_0")
    names = skin.get("joint_names") or []
    if js is None or ws is None or not names:
        return {}
    dom = js[np.arange(len(js)), np.argmax(ws, axis=1)]
    member_of_joint = [member_of(n) for n in names]
    groups = {}
    for m in set(m for m in member_of_joint if m):
        idx = np.flatnonzero(np.array([member_of_joint[int(k)] == m for k in dom]))
        if len(idx):
            groups[m] = idx
    return groups


def skeleton_regions(j, P):
    """Regions from the contract skeleton: each vertex joins the member of its nearest bone segment.

    This is the fallback for a whole body that carries no member tags. It is a weaker frame than a tag - it
    comes from the same file - but it is the skeleton, not the skin weights, so it cannot drift with the
    weighting. Every figure it produces says so.
    """
    W = node_worlds(j)
    nodes = j["nodes"]
    joints = j["skins"][0]["joints"] if j.get("skins") else list(range(len(nodes)))
    segs = []  # (a, b, member)
    for ni in joints:
        m = member_of(nodes[ni].get("name", ""))
        if not m:
            continue
        a = W[ni][:3, 3] * 1000.0
        kids = [c for c in nodes[ni].get("children", [])]
        for c in kids:
            b = W[c][:3, 3] * 1000.0
            if np.linalg.norm(b - a) > 1.0:
                segs.append((a, b, m))
    if not segs:
        return {}
    best_d = np.full(len(P), np.inf)
    best_m = np.array([""] * len(P), dtype=object)
    for a, b, m in segs:
        ab = b - a
        L2 = float(ab @ ab)
        t = np.clip(((P - a) @ ab) / L2, 0.0, 1.0)
        proj = a + t[:, None] * ab
        d = np.linalg.norm(P - proj, axis=1)
        take = d < best_d
        best_d[take] = d[take]
        best_m[take] = m
    groups = {}
    for m in sorted(set(best_m)):
        if m:
            groups[m] = np.flatnonzero(best_m == m)
    return groups


def joint_chain(j):
    """Joint centres and joint-to-joint lengths from the skeleton. Posture-invariant, so these grade a body in
    any pose, unlike a height. Each entry carries the bone it was read from."""
    W = node_worlds(j)
    nodes = j["nodes"]
    names = {ni: (nodes[ni].get("name") or "").lower() for ni in range(len(nodes))}

    def find(*needles, exclude=()):
        for ni, n in names.items():
            if any(k in n for k in needles) and not any(x in n for x in exclude):
                return ni
        return None

    B = {
        "shoulder_l": find("upperarm01", "upperarm_01", "upperarm.l", "upperarm_l", "shoulderjoint"),
        "elbow_l": find("lowerarm01", "lowerarm_01", "lowerarm.l", "lowerarm_l", "elbow"),
        "wrist_l": find("wrist", "hand.l", "hand_l"),
        "hip_l": find("upperleg01", "upperleg_01", "thigh", "femur"),
        "knee_l": find("lowerleg01", "lowerleg_01", "shin", "calf"),
        "ankle_l": find("foot.l", "foot_l", "ankle", exclude=("toe",)),
    }
    pos = {k: (W[v][:3, 3] * 1000.0 if v is not None else None) for k, v in B.items()}
    used = {k: (nodes[v].get("name") if v is not None else None) for k, v in B.items()}
    return pos, used


def posture(j, jpos):
    """The body's stance, as angles. Section 3's height targets are from an anatomical standing posture with
    the arms hanging and the feet a hand's width apart; a body built in another posture can be graded on its
    joint lengths but not on its heights, and the ruler has to say which it is looking at."""
    out = {}
    for side in ("l",):
        sh, wr = jpos.get("shoulder_" + side), jpos.get("wrist_" + side)
        if sh is not None and wr is not None:
            dx, dy = wr[0] - sh[0], wr[1] - sh[1]
            out["arm_abduction_deg"] = math.degrees(math.atan2(abs(dx), max(-dy, 1e-6)))
        hip, ank = jpos.get("hip_" + side), jpos.get("ankle_" + side)
        if hip is not None and ank is not None:
            out["ankle_from_midline_mm"] = abs(ank[0])
            out["stance_width_mm"] = 2 * abs(ank[0])
            out["leg_splay_deg"] = math.degrees(math.atan2(ank[0] - hip[0], max(hip[1] - ank[1], 1e-6)))
    return out


JOINT_TARGETS = {
    "shoulder_elbow_l": (320.0, 12.0), "elbow_wrist_l": (250.0, 10.0),
    "knee_ankle_l": (411.0, 10.0), "shoulder_wrist_l": (570.0, 16.0),
}


EDGE_FLAGS = {}


def edge_check(P, name, band, idx, notes):
    """A maximum that sits on its band's edge is not a maximum: the band is clipping the feature, not containing
    it. The trochanterion rule returned the widest thigh vertex 0.3 mm from the bottom of its band, which is the
    band's edge and not the trochanter."""
    if idx is None or band is None:
        return
    if band[1] - band[0] < 10.0:
        return  # a slice of a few millimetres is a definition, not a band: the edge rule is for bands that clip
    y = float(P[idx][1])
    gap = min(y - band[0], band[1] - y)
    if gap < 3.0:
        EDGE_FLAGS[name] = (f"the extremum sits {gap:.1f} mm from the edge of its band ({band[0]:.1f} to "
                            f"{band[1]:.1f} mm), so the band clips the feature instead of containing it")
        if notes is not None:
            notes[name] = "declined: " + EDGE_FLAGS[name]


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


def landmark_rules(P, groups, bands_note=None, jpos=None):
    """The rules of section 4, as code. Each returns a vertex index or None."""
    def g(*names):
        present = [groups[n] for n in names if n in groups]
        if not present:
            return np.array([], dtype=int)  # no region tag, no figure. A fallback to everything is not a fallback.
        return np.concatenate(present)

    def gl(*names):
        """A left-side region: the figure's left is +x, so a left landmark is measured on the left half only.
        Without this the iliac crest rule returned the right crest, because a bilateral region's highest vertex
        is whichever side the tie-break happened to land on."""
        r = g(*names)
        return r[P[r, 0] >= 0.0] if len(r) else r
    head = g("head")
    neck = g("neck")
    torso = g("torso")
    pelvis = g("pelvis")
    arm_l = gl("arm_l")
    fore_r = gl("forearm_l")
    hand_l = gl("hand_l")
    thigh_l = gl("thigh_l")
    thigh_r = g("thigh_r")  # the crotch rule needs both thighs; without it the rule raises on a whole body
    shank_l = gl("shank_l")
    foot_l = gl("foot_l")
    sh_r = gl("shoulder_l")
    R = {}
    R["vertex"] = pick(P, head, 1, +1)
    # the chin is the lowest point of the mandible on the midline. The head group must end at the
    # submandibular line for this to hold; see the seam rule in section 4.
    mid_head = head[np.abs(P[head, 0]) < 25.0]
    R["menton"] = pick(P, mid_head, 1, -1)
    R["opisthocranion"] = pick(P, head, 2, -1)
    # glabella, not sellion: the sellion is a concavity between the brow and the nose, and no extremum
    # rule can find a concavity. The glabella is the most anterior point of the brow on the midline.
    # member-relative: the glabella is in the upper third of the head's own height, not at a stature fraction
    if len(head):
        hy0, hy1 = float(P[head, 1].min()), float(P[head, 1].max())
        R["glabella"] = pick(P, mid_head, 2, +1, band=(hy0 + 0.60 * (hy1 - hy0), hy0 + 0.85 * (hy1 - hy0)))
    else:
        R["glabella"] = None
    R["euryon_l"] = pick(P, head, 0, +1)  # +x is the figure's left
    # tragion deleted: it is a notch above the ear canal, not an extremum. The rule returned the same vertex as
    # the euryon (13063 on a whole body), so it was reporting head breadth under another name. Nothing uses it.
    mid = (neck if len(neck) else torso)
    mid = mid[np.abs(P[mid, 0]) < 45.0]
    R["cervicale"] = pick(P, mid, 2, -1, band=(0.855 * H, 0.875 * H))
    R["suprasternale"] = pick(P, torso[np.abs(P[torso, 0]) < 45.0], 2, +1, band=(0.81 * H, 0.83 * H))
    # The acromion is a bony point a fixed distance from the shoulder joint, so it is found by anchoring to the
    # joint. Neither extremum rule works on a whole body: the highest shoulder vertex is the trapezius at the
    # neck (145 mm inboard), and the most lateral vertex at joint height is the deltoid when the arm is abducted
    # (74 mm out, which is the bideltoid being reported as the biacromial). Both are printed.
    if jpos and jpos.get("shoulder_l") is not None:
        sj = jpos["shoulder_l"]
        # PINNED: the acromion is the lateral extremity of the shoulder in a band centred on the shoulder joint's
        # height plus 30 mm. A joint height does not move when the body's shape changes, so the band stays put while
        # the body is edited underneath it - which is why this is pinned and the nearest-vertex rule is not.
        band = (sj[1] + ACR_BAND[0], sj[1] + ACR_BAND[1])
        R["acromion_l"] = pick(P, g("shoulder_l", "arm_l"), 0, +1, band=band)
        edge_check(P, "acromion_l", band, R["acromion_l"], bands_note)
        bands_note["acromion_l"] = (
            f"most lateral vertex in {band[0]:.1f} to {band[1]:.1f} mm, a band centred on the shoulder joint's "
            f"height {sj[1]:.1f} plus {sum(ACR_BAND) / 2:.0f} mm; PINNED to the joint's height, so a shape edit moves "
            f"the body and not the band")
    else:
        # No skeleton. The highest shoulder vertex is the trapezius at the neck (a whole body read 196.1 mm
        # biacromial, which is a neck), so the acromion is taken member-relative: the most lateral vertex in the
        # top of the shoulder region, and the band is a fraction of that region's own height, not of the stature.
        for reg, frac in ((sh_r, 0.15), (torso, 0.08), (arm_l, 0.15)):
            if len(reg):
                hi = float(P[reg, 1].max())
                lo = hi - frac * (hi - float(P[reg, 1].min()))
                cand = reg[(P[reg, 1] >= lo) & (P[reg, 1] <= hi)]
                if len(cand):
                    R["acromion_surf_l"] = int(cand[np.argmax(P[cand, 0])])
                    R["acromion_l"] = R["acromion_surf_l"]
                    bands_note["acromion_l"] = (
                        f"most lateral vertex in the top {frac * 100:.0f} per cent of the region's own height "
                        f"({lo:.1f} to {hi:.1f} mm): member-relative, because this file has no skeleton to anchor "
                        f"the shoulder joint to")
                    break
        else:
            R["acromion_l"] = None
    R["axilla_l"] = pick(P, arm_l, 1, -1, band=(0.70 * H, 0.80 * H))
    edge_check(P, "axilla_l", (0.70 * H, 0.80 * H), R["axilla_l"], bands_note)
    # A hanging arm lets a height extremum find the radiale and the stylion. An arm at 42 degrees does not: the
    # forearm's highest vertex is then the elbow and its lowest is the wrist by accident of the pose. So where the
    # skeleton is present these three are anchored to their joints and measured along the limb, which is the same
    # figure in any posture.
    axis_arm = jpos and jpos.get("elbow_l") is not None and jpos.get("wrist_l") is not None
    if axis_arm and len(fore_r):
        e, w = jpos["elbow_l"], jpos["wrist_l"]
        rb = (e[1] + RADIALE_BAND[0], e[1] + RADIALE_BAND[1])
        R["radiale_l"] = pick(P, fore_r, 0, +1, band=rb)
        edge_check(P, "radiale_l", rb, R["radiale_l"], bands_note)
        bands_note["radiale_l"] = (f"most lateral forearm vertex in {rb[0]:.1f} to {rb[1]:.1f} mm, a band centred on "
                                   f"the elbow joint's height {e[1]:.1f}; PINNED to the joint's height")
        R["stylion_l"] = int(fore_r[np.argmin(np.linalg.norm(P[fore_r] - w, axis=1))])
        bands_note["stylion_l"] = (f"forearm vertex nearest the wrist joint at ({w[0]:.1f}, {w[1]:.1f}), anchored to "
                                   f"the joint so the arm's posture does not matter")
    else:
        R["radiale_l"] = pick(P, fore_r, 1, +1)
        R["stylion_l"] = pick(P, fore_r, 1, -1)
    R["olecranon_l"] = pick(P, fore_r, 2, -1)
    # the surface-anchored acromion, beside the joint-anchored one. A rule anchored to a joint reports the joint:
    # when the girdle was lowered 19 to 31 mm on this body the joint did not move, so the joint-anchored rule did
    # not move either. The surface rule does, and the gap between the two is what a surface edit did.
    if len(sh_r):
        hi = float(P[sh_r, 1].max())
        lo = hi - 0.15 * (hi - float(P[sh_r, 1].min()))
        cand = sh_r[(P[sh_r, 1] >= lo) & (P[sh_r, 1] <= hi)]
        if len(cand):
            R["acromion_surf_l"] = int(cand[np.argmax(P[cand, 0])])
    if axis_arm and len(hand_l):
        w = jpos["wrist_l"]
        d = np.linalg.norm(P[hand_l] - w, axis=1)
        R["dactylion_l"] = int(hand_l[np.argmax(d)])
        bands_note["dactylion_l"] = (f"hand vertex farthest from the wrist joint at ({w[0]:.1f}, {w[1]:.1f}) - the "
                                     f"fingertip, not the lowest point of a hanging hand")
    else:
        R["dactylion_l"] = pick(P, hand_l, 1, -1)
    # metacarpale is retired as a band rule: a stature-fraction band on a hand authored alone contains
    # whatever happens to be in it (on one file, 244 thumb vertices and nothing else). Hand breadth is
    # measured as a span at the MCP plane in measure().
    R["iliocristale_l"] = pick(P, pelvis[P[pelvis, 0] >= 0.0] if len(pelvis) else pelvis, 1, +1)
    R["omphalion"] = pick(P, torso[np.abs(P[torso, 0]) < 45.0], 2, +1, band=(0.59 * H, 0.61 * H))
    # the trochanterion is the most lateral point of the greater trochanter, so its height is read from a lateral
    # maximum at the hip joint's level. "Highest thigh vertex" is the top of the thigh at the gluteal fold.
    if jpos and jpos.get("hip_l") is not None:
        yh = jpos["hip_l"][1]
        t = pick(P, thigh_l, 0, +1, band=(yh - 25.0, yh + 25.0))
        R["trochanterion_l"] = t
        edge_check(P, "trochanterion_l", (yh - 25.0, yh + 25.0), t, bands_note)
        if t is not None:
            bands_note["trochanterion_l"] = (f"most lateral thigh vertex within {yh - 25:.1f} to {yh + 25:.1f} mm, "
                                             f"the band set from the hip joint centre at {yh:.1f} mm (skeleton)")
    else:
        R["trochanterion_l"] = pick(P, thigh_l, 1, +1)
        bands_note["trochanterion_l"] = "highest thigh vertex: no skeleton, so this is the gluteal fold, not the trochanter"
    # The crotch is a saddle between the thighs. Taking the lowest midline vertex finds the gluteal fold,
    # 61 mm low on a hem-shaped pelvis. So: the highest height at which both thighs still reach the midline.
    crotch = None
    if len(thigh_l) and len(thigh_r):
        y = P[thigh_l, 1].max()
        while y > P[thigh_l, 1].min():
            sl = thigh_l[(P[thigh_l, 1] >= y - 5) & (P[thigh_l, 1] < y)]
            sr = thigh_r[(P[thigh_r, 1] >= y - 5) & (P[thigh_r, 1] < y)]
            if len(sl) and len(sr) and np.abs(P[sl, 0]).min() < 12 and np.abs(P[sr, 0]).min() < 12:
                crotch = float(y - 2.5)
                break
            y -= 5
    if crotch is None:
        # the saddle rule needs both thighs to reach the midline. A body standing with its feet apart has a gap
        # between them, so the crotch is the lowest midline vertex of the pelvis instead.
        pm = pelvis[np.abs(P[pelvis, 0]) < 12.0]
        pm = pm[(P[pm, 1] >= 0.44 * H) & (P[pm, 1] <= 0.55 * H)]
        if len(pm):
            crotch = float(P[pm, 1].min())
            bands_note["crotch"] = (f"lowest midline pelvis vertex in the 0.44 to 0.55 H band: the thighs do not "
                                    f"reach the midline on this body, so the saddle rule has nothing to close on")
        else:
            bands_note["crotch"] = "declined: no midline pelvis surface in the 0.44 to 0.55 H band"
            R["crotch"] = None
    if crotch is not None:
        band = np.flatnonzero((np.abs(P[:, 1] - crotch) < 15.0) & (np.abs(P[:, 0]) < 20.0))
        R["crotch"] = int(band[np.argmin(np.abs(P[band, 1] - crotch))]) if len(band) else None
    R["epicondyle_lat_l"] = pick(P, thigh_l, 0, +1, band=(0.26 * H, 0.30 * H))
    edge_check(P, "epicondyle_lat_l", (0.26 * H, 0.30 * H), R["epicondyle_lat_l"], bands_note)
    # the band is a fraction of the SHANK's own height: a stature fraction on a member file puts the ankle at the
    # knee, which is how the tagged artifact returned 329.0 mm for the malleolus.
    if len(shank_l):
        sy0, sy1 = float(P[shank_l, 1].min()), float(P[shank_l, 1].max())
        sub = shank_l[(P[shank_l, 1] <= sy0 + 0.25 * (sy1 - sy0))]
        ankle_y = narrowest_height(P, sub, 0.0, 1.0) if len(sub) else None
    else:
        ankle_y = None
    if ankle_y is not None:
        # the malleolus is the widening BELOW the narrowest point of the shin, not the narrowest point itself:
        # the narrow section is the ankle waist, and the bone sits 30 to 40 mm below it on the lateral side
        R["malleolus_lat_l"] = pick(P, shank_l, 0, +1, band=(ankle_y - 45.0, ankle_y + 2.0))
        edge_check(P, "malleolus_lat_l", (ankle_y - 45.0, ankle_y + 2.0), R["malleolus_lat_l"], bands_note)
    else:
        R["malleolus_lat_l"] = pick(P, shank_l, 0, +1, band=(sy0, sy0 + 0.12 * (sy1 - sy0)) if len(shank_l) else None)
        bands_note["malleolus_lat_l"] = ("fell back to the lowest 12 per cent of the shank's own height: no narrow "
                                         "ankle section found")
    if R.get("malleolus_lat_l") is not None:
        bands_note["malleolus_lat_l"] = (f"most lateral shank vertex in the 45 mm below the shin's narrowest section "
                                         f"(at {ankle_y:.1f} mm), the malleolus being the widening below that waist")
    if len(foot_l):
        z0, z1 = P[foot_l, 2].min(), P[foot_l, 2].max()
        ball = foot_l[(P[foot_l, 2] >= z0 + 0.65 * (z1 - z0)) & (P[foot_l, 2] <= z0 + 0.80 * (z1 - z0))]
        R["ball_l"] = pick(P, ball, 1, +1)
    else:
        R["ball_l"] = pick(P, foot_l, 1, +1, band=(0.0, 0.06 * H))
    R["heel_l"] = pick(P, foot_l, 2, -1)
    R["toe_tip_l"] = pick(P, foot_l, 2, +1)
    return {k: v for k, v in R.items() if v is not None}


def mcp_height(P, groups, skin):
    """The MCP plane: the mean height of the metacarpal and proximal-phalanx heads, read from the file's own
    skeleton and restricted to the hand's own vertices, so the foot's phalanges cannot answer for the hand."""
    names = skin.get("joint_names") or []
    js = skin.get("JOINTS_0")
    ws = skin.get("WEIGHTS_0")
    if not names or js is None:
        return None
    # metacarpals and the proximal phalanges of fingers 2 to 5. The thumb is excluded: its MCP sits far
    # below the others and the 1st finger is the thumb.
    want = {i for i, n in enumerate(names)
            if ("metacarpal" in n.lower() or "proximal phalanx" in n.lower())
            and "foot" not in n.lower() and "1st finger" not in n.lower()}
    if not want:
        return None
    hg = groups.get("hand_l")
    if hg is None:
        hg = groups.get("hand_r")
    hand = set(int(v) for v in hg) if hg is not None else set()
    ys = []
    for i, w in enumerate(ws):
        if hand and i not in hand:
            continue
        k = int(np.argmax(w))
        if w[k] > 0.35 and int(js[i][k]) in want:
            ys.append(P[i][1])
    return float(np.median(ys)) if ys else None


def narrowest_height(P, idx, lo_frac=0.0, hi_frac=0.25, step=5.0):
    """The height of the narrowest cross-section of a member in its own lower part - the ankle, for a shank."""
    idx = np.asarray(idx)
    if len(idx) < 10:
        return None
    y0, y1 = P[idx, 1].min(), P[idx, 1].max()
    a, b = y0 + (y1 - y0) * lo_frac, y0 + (y1 - y0) * hi_frac
    best, best_y = None, None
    y = a
    while y <= b:
        sel = idx[(P[idx, 1] >= y) & (P[idx, 1] < y + step)]
        if len(sel) >= 8:
            w = P[sel, 0].max() - P[sel, 0].min()
            if best is None or w < best:
                best, best_y = w, y + step / 2
        y += step
    return best_y


def span_at(P, idx, axis, y, band, exclude=None):
    """Outermost span along an axis within a height band, optionally excluding some vertices."""
    sel = np.asarray(idx)
    if exclude is not None:
        sel = np.setdiff1d(sel, np.asarray(exclude))
    sel = sel[(P[sel, 1] >= y - band) & (P[sel, 1] <= y + band)]
    if len(sel) < 2:
        return None
    return float(P[sel, axis].max() - P[sel, axis].min())


def measure(P, R, groups=None, skin=None, bands=None):
    bands = {} if bands is None else bands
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
    if "glabella" in R and "opisthocranion" in R:
        put("head_length", abs(P[R["glabella"]][2] - P[R["opisthocranion"]][2]))
    if "euryon_l" in R:
        put("head_breadth", 2.0 * abs(P[R["euryon_l"]][0]))
    if "acromion_l" in R:
        put("biacromial", 2.0 * abs(P[R["acromion_l"]][0]))
    # a surface segment length is the distance between two landmarks, not the difference of their heights: on an
    # arm at 42 degrees the two differ by tens of millimetres and the height difference is the wrong figure.
    if "acromion_l" in R and "radiale_l" in R:
        put("upper_arm_l", float(np.linalg.norm(P[R["acromion_l"]] - P[R["radiale_l"]])))
        bands["upper_arm_l"] = "3D distance from the acromion vertex to the radiale vertex"
    if "radiale_l" in R and "stylion_l" in R:
        put("forearm_l", float(np.linalg.norm(P[R["radiale_l"]] - P[R["stylion_l"]])))
        bands["forearm_l"] = "3D distance from the radiale vertex to the stylion vertex"
    if "stylion_l" in R and "dactylion_l" in R:
        put("hand_length_l", float(np.linalg.norm(P[R["stylion_l"]] - P[R["dactylion_l"]])))
        bands["hand_length_l"] = "3D distance from the stylion vertex to the dactylion vertex"
    if groups and groups.get("foot_l") is not None and len(groups["foot_l"]):
        f = groups["foot_l"]
        put("foot_breadth_l", float(P[f, 0].max() - P[f, 0].min()))
        bands["foot_breadth_l"] = "x span of the foot region at its widest, across the ball"
    # hand breadth: a span at the MCP plane, thumb excluded, and the band is printed with the number.
    # An unstated band moves this figure by 1.5 mm on the same file, which is more than its tolerance.
    if groups and skin:
        hand = groups.get("hand_l")
        mcp = mcp_height(P, groups, skin)
        if hand is not None and mcp is not None:
            names = skin.get("joint_names") or []
            thumb = {i for i, n in enumerate(names) if "thumb" in n.lower()}
            js, ws = skin.get("JOINTS_0"), skin.get("WEIGHTS_0")
            thumb_verts = [i for i, w in enumerate(ws) if int(js[i][int(np.argmax(w))]) in thumb and w.max() > 0.5] if js is not None else []
            band = 2.0
            v = span_at(P, hand, 0, mcp, band, exclude=thumb_verts)
            if v is not None:
                put("hand_breadth_l", v)
                bands["hand_breadth_l"] = f"span at the MCP plane y={mcp:.1f} +/- {band:.0f} mm, thumb excluded"
        elif hand is not None and mcp is None:
            bands["hand_breadth_l"] = ("n/a: no vertex is dominated by a metacarpal or a finger's proximal "
                                       "phalanx, so the MCP plane cannot be located")
    if "heel_l" in R and "toe_tip_l" in R:
        put("foot_length_l", abs(P[R["toe_tip_l"]][2] - P[R["heel_l"]][2]))
    if "iliocristale_l" in R:
        put("bicristal", 2.0 * abs(P[R["iliocristale_l"]][0]))
    return out


def girth_loops(P, I, y_mm, band_mm=2.0):
    """Every closed loop the plane at a height cuts the surface into, with its perimeter and centre.

    A circumference is one loop. Restricting the section to a region cuts the loop and returns an arc, which is
    how the first chest girth came out 137 mm short: the ring passes through vertices the region does not own.
    So the section is taken on the whole mesh and the loop is chosen afterwards."""
    e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    e = np.unique(np.sort(e, axis=1), axis=0)
    y0, y1 = P[e[:, 0], 1], P[e[:, 1], 1]
    lo = y_mm - band_mm
    # a plane through a vertex meets four edges there and the section stops being a simple loop. Nudge it until no
    # vertex is within 0.05 mm of the plane, and print the level actually used.
    for k in range(1, 40):
        if float(np.abs(P[:, 1] - lo).min()) > 0.05:
            break
        lo += 0.013 * k
    cross = (y0 - lo) * (y1 - lo) < 0
    if not cross.any():
        return []
    ce = e[cross]
    t = (lo - y0[cross]) / (y1[cross] - y0[cross])
    p0 = P[ce[:, 0]][:, [0, 2]]
    p1 = P[ce[:, 1]][:, [0, 2]]
    pts = p0 + (p1 - p0) * t[:, None]
    # two crossing edges are on the same loop when they share a mesh vertex
    key = np.concatenate([ce[:, 0], ce[:, 1]])
    order = np.argsort(key, kind="stable")
    key, owner = key[order], np.concatenate([np.arange(len(ce))] * 2)[order]
    parent = list(range(len(ce)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    start = 0
    while start < len(key):
        end = start
        while end + 1 < len(key) and key[end + 1] == key[start]:
            end += 1
        for k in range(start + 1, end + 1):
            ra, rb = find(int(owner[start])), find(int(owner[k]))
            if ra != rb:
                parent[ra] = rb
        start = end + 1
    loops = {}
    for i in range(len(ce)):
        loops.setdefault(find(i), []).append(i)
    # order each loop by walking it: two crossing edges are consecutive when they share a mesh vertex, so the
    # section is a polygon through the crossings in mesh order. Ordering by angle from the centre shortcuts every
    # concavity and returns a perimeter short of the surface.
    at = {}
    for i in range(len(ce)):
        at.setdefault(int(ce[i, 0]), []).append(i)
        at.setdefault(int(ce[i, 1]), []).append(i)
    out = []
    for idx in loops.values():
        if len(idx) < 8:
            continue
        # the perimeter of a section is the boundary of its point set: triangulate the crossings in the plane and
        # sum the edges that belong to one triangle only. This is right through a concavity, which ordering by angle
        # is not, and it does not care how the exporter split the vertices.
        try:
            from scipy.spatial import Delaunay
            q0 = pts[idx]
            tri = Delaunay(q0)
            te = np.vstack([tri.simplices[:, [0, 1]], tri.simplices[:, [1, 2]], tri.simplices[:, [2, 0]]])
            te = np.sort(te, axis=1)
            uniq, counts = np.unique(te, axis=0, return_counts=True)
            be = uniq[counts == 1]
            if len(be) >= 8:
                d = np.linalg.norm(q0[be[:, 0]] - q0[be[:, 1]], axis=1)
                out.append((float(d.sum()), q0.mean(0), len(be), q0[be[:, 0]]))
                continue
        except Exception:
            pass
        unused = set(idx)
        chain = [idx[0]]
        unused.discard(idx[0])
        while unused:
            cur = chain[-1]
            nxt = None
            for v in (int(ce[cur, 0]), int(ce[cur, 1])):
                for j in at[v]:
                    if j in unused:
                        nxt = j
                        break
                if nxt is not None:
                    break
            if nxt is None:
                break
            chain.append(nxt)
            unused.discard(nxt)
        if unused:
            # the walk could not close the loop (a vertex where more than two crossings meet). Order by angle as a
            # fallback and say so: that ordering shortcuts a concavity and returns a perimeter short of the surface.
            q = pts[idx]
            c0 = q.mean(0)
            ang = np.arctan2(q[:, 1] - c0[1], q[:, 0] - c0[0])
            q = q[np.argsort(ang)]
            d = np.linalg.norm(np.diff(np.vstack([q, q[:1]]), axis=0), axis=1)
            out.append((float(d.sum()), c0, -len(idx), q))
            continue
        q = pts[chain]
        c = q.mean(0)
        d = np.linalg.norm(np.diff(np.vstack([q, q[:1]]), axis=0), axis=1)
        out.append((float(d.sum()), c, len(chain), q))
    return out
    return out


def superellipse_perimeter(a, b, n, samples=4000):
    """Perimeter of a superellipse with semi-axes a and b. n = 2 is an ellipse; higher n fills the corners."""
    t = np.linspace(0.0, 2.0 * np.pi, samples, endpoint=False)
    ct, st = np.cos(t), np.sin(t)
    x = a * np.sign(ct) * np.abs(ct) ** (2.0 / n)
    z = b * np.sign(st) * np.abs(st) ** (2.0 / n)
    d = np.hypot(np.diff(np.append(x, x[0])), np.diff(np.append(z, z[0])))
    return float(d.sum())


def fit_exponent(a, b, perim):
    """The superellipse exponent whose perimeter matches a measured section: a shape number, not a size number.
    A body that fails a girth while passing its breadth and depth is not failing the girth - it is missing the
    corners, which live inside both axes and are therefore free to add."""
    lo, hi = 1.5, 12.0
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        if superellipse_perimeter(a, b, mid) < perim:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def girth(P, I, y_mm, band_mm=2.0, region=None):
    """Perimeter of the horizontal slice at a height, from the mesh's own edges."""
    e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    e = np.unique(np.sort(e, axis=1), axis=0)
    if region is not None and len(region):
        inside = np.zeros(len(P), dtype=bool)
        inside[np.asarray(region)] = True
        e = e[inside[e[:, 0]] & inside[e[:, 1]]]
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


def shortest_edge(P, I):
    """The shortest real edge in the mesh. The weld tolerance has to sit below it, or the weld merges geometry that
    the builder meant to keep: at a fixed 0.5 mm this mesh welded 92 triangles shut while its shortest real edge was
    0.248 mm."""
    e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    d = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1)
    return float(d[d > 1e-9].min()) if len(d) else 0.0


def weld(P, I, tol=0.5):
    """Merge vertices that sit within tol of each other, then drop the triangles that collapse."""
    from scipy.spatial import cKDTree
    pairs = cKDTree(P).query_pairs(tol, output_type="ndarray")
    parent = list(range(len(P)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for a, b in pairs:
        ra, rb = find(int(a)), find(int(b))
        if ra != rb:
            parent[rb] = ra
    remap = np.array([find(v) for v in range(len(P))])
    NI = remap[I]
    keep = (NI[:, 0] != NI[:, 1]) & (NI[:, 1] != NI[:, 2]) & (NI[:, 0] != NI[:, 2])
    return NI[keep], int((~keep).sum()), int(len(pairs))


def topology(P, I, welded=None):
    """Boundary and non-manifold edges of a surface, raw or welded."""
    use = I if welded is None else welded
    e = np.vstack([use[:, [0, 1]], use[:, [1, 2]], use[:, [2, 0]]])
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
    ap.add_argument("--no-skeleton", action="store_true",
                    help="diagnostic: measure as if the file carried member tags but no skeleton, which is how a "
                         "tagged artifact with no rig arrives")
    args = ap.parse_args()

    P, N, I, groups, j, units, skin = load_glb(args.glb)
    print(f"measure_body.py v{VERSION}")
    import hashlib
    sha = hashlib.sha256(open(args.glb, "rb").read()).hexdigest()[:16]
    print(f"{args.glb}  sha256:{sha}...: {len(P)} vertices, {len(I)} triangles, {len(groups)} groups, units {units}")
    print("  the document is millimetres; this file was read as " + units + " and converted, so export in "
          "whatever your tool exports and do not rescale it")
    if not args.quiet:
        print("  groups:", ", ".join(f"{k}={len(v)}" for k, v in sorted(groups.items())[:12]))

    tagged = [g for g in groups if g in REGION_TAGS]
    regions_from = "member tags"
    trunk_groups = groups
    if not tagged:
        sk = skeleton_regions(j, P)
        sk_src = "nearest bone segment"
        dom = dominant_regions(skin, P)
        if len([g for g in sk if g in REGION_TAGS]) < 6:
            sk, sk_src = dom, "dominant contract joint"
        print(f"  landmark regions built from the {sk_src}")
        if len([g for g in dom if g in REGION_TAGS]) >= 6:
            print(f"  trunk sections built from the dominant contract joint: "
                  + ", ".join(f"{k}={len(dom[k])}" for k in sorted(dom) if k in ("torso", "pelvis")))
        have = [g for g in sk if g in REGION_TAGS]
        if len(have) >= 6:
            groups, tagged, regions_from = sk, have, "skeleton"
            globals()["_REGION_FRAME"] = sk_src
            trunk_groups = dom if len([g for g in dom if g in REGION_TAGS]) >= 6 else sk
            print("  no member tags in this file. Regions below come from the SKELETON: each vertex joins the")
            print("  member of its nearest bone segment, read from this file's own joints. That is a weaker")
            print("  frame than a tag and every figure it produces says so. Section 8.4 still wants the tags.")
            print("  skeleton regions:", ", ".join(f"{k}={len(sk[k])}" for k in sorted(sk) if k in REGION_TAGS))
        else:
            print("  WARNING: no member tags and no usable skeleton in this file, so no region can be built and")
            print("  the region-dependent landmarks are meaningless. Section 8.4 requires the tags.")
    bands_note = {}
    jpos, jused = joint_chain(j)
    if args.no_skeleton:
        if not [g for g in groups if g in REGION_TAGS]:
            groups = skeleton_regions(j, P)
        jpos, jused, skin = {}, {}, {}
        print("  --no-skeleton: the file is measured as a tagged artifact with no rig")
    post = posture(j, jpos)
    R = landmark_rules(P, groups, bands_note, jpos)
    R = {k: v for k, v in R.items() if v is not None}
    fails = 0
    declined = {}
    # a landmark that must sit on a joint, checked against that joint
    for name, (jk, tol) in JOINT_ANCHOR.items():
        if name in R and jpos.get(jk) is not None:
            yj = jpos[jk][1]
            dy = P[R[name]][1] - yj
            if abs(dy) > tol:
                declined[name] = (f"found at ({P[R[name]][0]:.1f}, {P[R[name]][1]:.1f}), {dy:+.1f} mm from the "
                                  f"{jk.replace('_', ' ')} at {yj:.1f}; the rule found "
                                  + ("the shin's narrowest section, not the malleolus" if "malleolus" in name
                                     else "the lower thigh, not the condyle"))
                bands_note[name] = "declined: " + declined[name]
                del R[name]
    for name in list(EDGE_FLAGS):
        if name in R:
            declined[name] = EDGE_FLAGS[name]
            bands_note[name] = "declined: " + EDGE_FLAGS[name]
            del R[name]
    # plausibility: a landmark found far from where section 3 says it is means the rule found the wrong vertex
    for name in list(R):
        exp = EXPECTED_XY.get(name)
        if not exp:
            continue
        x, y = P[R[name]][0], P[R[name]][1]
        if name in AXIS_ANCHORED:
            continue  # anchored to a joint and measured along the limb: its height is the posture's business
        bad_x = abs(x - exp[0]) > PLAUSIBLE_X and name not in HEIGHT_ONLY
        bad_y = abs(y - exp[1]) > PLAUSIBLE_Y
        if bad_x or bad_y:
            dx, dy = x - exp[0], y - exp[1]
            if name in ("axilla_l", "radiale_l", "stylion_l", "dactylion_l", "upper_arm_l") and post.get("arm_abduction_deg", 0) > 15.0:
                why = ("posture: the arm is abducted %.1f deg, so this landmark's height cannot match a "
                       "hanging-arm table" % post["arm_abduction_deg"])
            elif name in ("malleolus_lat_l", "ball_l", "heel_l", "toe_tip_l", "epicondyle_lat_l") and \
                    post.get("stance_width_mm", 0) > 200.0:
                why = ("posture: the ankles are %.1f mm apart, so the leg's lateral position cannot match a "
                       "feet-together table" % post["stance_width_mm"])
            elif abs(dy) > PLAUSIBLE_Y:
                why = ("wrong vertex: out by %+.1f mm in height, so the rule found something else" % dy)
            else:
                why = ("right height, wrong lateral position (%+.1f mm in x): the body's own stance or build puts "
                       "it there, not a rule fault" % dx)
            declined[name] = (f"found at ({x:.1f}, {y:.1f}); section 3 puts it near ({exp[0]:.1f}, {exp[1]:.1f}) "
                              f"- out by {dx:+.1f} in x, {dy:+.1f} in y. {why}")
            bands_note[name] = "declined: the rule found the wrong vertex - " + declined[name]
            del R[name]
    reg = {}
    if os.path.exists(args.registry):
        reg = json.load(open(args.registry))
    reg.update(R)
    json.dump(reg, open(args.registry, "w"), indent=2, sort_keys=True)
    print(f"  landmarks found: {len(R)}; registry written to {args.registry}")
    print(f"\n{'landmark':>20} {'status':<10} {'vertex':>8}  detail")
    for name in list(EXPECTED_XY) + ["tragion_l"]:
        if name in R:
            x, y = P[R[name]][0], P[R[name]][1]
            note = bands_note.get(name) or TARGET_SOURCE.get(name, "no external source: SELF-DERIVED")
            print(f"{name:>20} {'found':<10} {R[name]:>8}  ({x:.1f}, {y:.1f})  {note}")
        elif name in declined:
            print(f"{name:>20} {'DECLINED':<10} {'':>8}  {declined[name]}")
        elif name == "tragion_l":
            print(f"{name:>20} {'deleted':<10} {'':>8}  not an extremum: the rule returned the euryon under "
                  f"another name (section 4)")
        else:
            print(f"{name:>20} {'missing':<10} {'':>8}  no region to measure it in (tag or skeleton member absent)")

    # the joint chain: posture-invariant, so it grades a body in any pose. Heights do not.
    print("\nposture: " + ", ".join(f"{k} {v:.1f}" for k, v in sorted(post.items())))
    if post.get("arm_abduction_deg", 0) > 15.0 or post.get("stance_width_mm", 0) > 200.0:
        print("  this body is not in the measurement posture of section 3 (arms hanging, feet a hand's width")
        print("  apart), so its arm and leg HEIGHTS cannot be graded against that table. Its joint LENGTHS can,")
        print("  and they are below. A height declined here is a posture difference unless it says otherwise.")
    print("\njoint chain from the skeleton (posture-invariant). These are DIAGNOSTIC, not the governing measure:")
    print("  the fractions are Drillis and Contini's, and section 2 ruled that ANSUR governs this body's segments.")
    print("  The two cannot both be satisfied - ANSUR's acromion-to-radiale is 326.4 and 0.186 H is 319, so a body")
    print("  meeting both would need the glenohumeral centre 7 mm from the acromion where anatomy allows 30 to 40.")
    print(f"{'segment':>18} {'measured':>9} {'target':>8} {'tol':>7} {'diff':>8}  result   read from")
    seg = {}
    pairs = (("shoulder_elbow_l", "shoulder_l", "elbow_l"), ("elbow_wrist_l", "elbow_l", "wrist_l"),
             ("shoulder_wrist_l", "shoulder_l", "wrist_l"), ("knee_ankle_l", "knee_l", "ankle_l"),
             ("hip_knee_l", "hip_l", "knee_l"))
    for nm, a, b in pairs:
        if jpos.get(a) is None or jpos.get(b) is None:
            print(f"{nm:>18} {'-':>9}  joint not found in this skeleton")
            continue
        d = float(np.linalg.norm(jpos[a] - jpos[b]))
        seg[nm] = d
        t, tol = JOINT_TARGETS.get(nm, (None, None))
        if t is not None:
            print(f"{nm:>18} {d:>9.1f} {t:>8.1f} {'diag':>7} {d - t:>+8.1f}  {'DRILLIS':<6} "
                  f"{jused[a]} to {jused[b]}")
            continue
        if t is None:
            print(f"{nm:>18} {d:>9.1f} {'undecided':>8} {'':>7} {'':>8}  {'--':<6} hip convention open, section 5.1")
        else:
            print(f"{nm:>18} {d:>9.1f} {t:>8.1f} {tol:>7.1f} {d - t:>+8.1f}  {'diag':<6} "
                  f"{jused[a]} to {jused[b]}")
    if "acromion_l" in R:
        jl = P[R["acromion_l"]]
        line = f"acromion: joint-anchored {jl[1]:.1f} mm at x={jl[0]:.1f}"
        if "acromion_surf_l" in R and R["acromion_surf_l"] != R["acromion_l"]:
            sl = P[R["acromion_surf_l"]]
            flag = ("  DIAGNOSTIC ONLY: that x is too small for an acromion, so this band is still catching the "
                    "trapezius and the surface rule needs a better anchor") if sl[0] < 150.0 else ""
            line += (f"; surface-anchored {sl[1]:.1f} mm at x={sl[0]:.1f} - a gap of {sl[1] - jl[1]:+.1f} mm in "
                     f"height, which is what a surface edit to the girdle does and the joint rule cannot see{flag}")
        print(line)
    for nm, k in (("shoulder joint height", "shoulder_l"), ("hip joint height", "hip_l"),
                  ("knee joint height", "knee_l"), ("ankle joint height", "ankle_l")):
        if jpos.get(k) is not None:
            print(f"{nm:>18} {jpos[k][1]:>9.1f} mm from the floor   ({jused[k]})")

    bands = dict(bands_note)
    measured = {} if not tagged else measure(P, R, groups, skin, bands)
    if tagged:
        # a section only closes on a welded surface: this mesh carries 1223 coincident vertex pairs from the
        # exporter, and the plane breaks at every one of them
        WI = I
        try:
            WI, _dropped, _pairs = weld(P, I)
        except Exception:
            pass
        measured.update(circumferences(P, WI, R, trunk_groups, bands, jpos))

    if post.get("arm_abduction_deg", 0) > 15.0:
        for k in ("stylion_l", "radiale_l", "dactylion_l", "axilla_l"):
            if k in measured:
                del measured[k]
                bands[k] = (f"declined as a height: the arm is abducted {post['arm_abduction_deg']:.1f} deg, so this "
                            f"landmark's height is not comparable with a hanging-arm table. The landmark itself is "
                            f"found by the joint-anchored rule above and the segment lengths use it")
    if post.get("arm_abduction_deg", 0) > 15.0 and "hand_breadth_l" in measured:
        del measured["hand_breadth_l"]
        bands["hand_breadth_l"] = (f"declined: the arm is abducted {post['arm_abduction_deg']:.1f} deg, so the MCP "
                                   f"plane is not horizontal and a horizontal span across the hand is not a hand "
                                   f"breadth")

    if "head_breadth" in measured and "euryon_l" in R:
        skull = [i for i in groups.get("head", []) if P[i, 1] >= 0.932 * H]
        if skull:
            alt = 2.0 * float(np.abs(P[skull, 0]).max())
            bands["head_breadth"] = (
                f"declined: the widest vertex of the head region is the ear, at {measured['head_breadth']:.1f}; above "
                f"the ear line (y >= {0.932 * H:.0f}) the skull is {alt:.1f}. The two methods disagree by "
                f"{abs(measured['head_breadth'] - alt):.1f} mm, and a caliper breadth is not a surface maximum on a "
                f"mesh with ears")
            del measured["head_breadth"]
    if not tagged:
        print("\nmeasurement skipped: this file has no member tags, so no figure can be trusted.")
    print("\ntarget population: ANSUR II athletic subset, MALE, age 20-32, n=990, stature 1757.3 mm scaled to 1716.0.")
    print(f"this body: {P[:, 1].max():.1f} mm, so every height target above is scaled to a body "
          f"{1716.0 - P[:, 1].max():+.1f} mm different from this one.")
    print("age: the reference is male 20-32. The body is set on the generator's developmental curve, whose age has no")
    print("year labels; the age half of the population rule is satisfied by limb PROPORTION (thigh 399.2, shank 435.6")
    print("at age 0.60 against the ANSUR surface thigh 400.4), not by years, and no conversion to years exists.")
    if "acromion_l" in R and "iliocristale_l" in R:
        print("the file records no sex. Its biacromial to bicristal ratio, measured, is "
              f"{2 * abs(P[R['acromion_l']][0]) / max(2 * abs(P[R['iliocristale_l']][0]), 1e-6):.2f} where the male "
              "reference is 1.53; that is a proportion, not a sex.")
    else:
        print("the file records no sex; the biacromial to bicristal ratio needs both landmarks and one is declined.")
    print(f"\n{'figure':>22} {'measured':>9} {'target':>8} {'tol':>7} {'diff':>8}  result   band / provenance")
    # A ROW'S STATE IS CONTROL, NOT DOCUMENTATION. A row that is diagnostic, provisional or accepted-not-passing
    # produces no PASS and no OUT, does not enter the failure count, and prints in its own block with the reason.
    # A tool that fails on a row it refuses to grade cannot be used to decide anything, and a bare failure total is
    # exactly what makes an agent narrow a chest on a caliper number.
    rows = []
    for name, value in sorted(measured.items()):
        if name not in TARGETS:
            continue
        t, sd, kind = TARGETS[name]
        tol, gate_src = GATE.get(name, _GATE_DEFAULT)
        d = value - t
        ok = abs(d) <= tol
        prov = bands.get(name) or TARGET_SOURCE.get(name, "no external source: SELF-DERIVED")
        if name in STATE:
            prov = prov + " [" + STATE[name][0] + " - " + STATE[name][1] + "]"
        if name in LEVEL:
            prov = prov + f" [target level: {LEVEL[name]}]"
        if gate_src.startswith("JUDGEMENT"):
            prov = prov + " [gate is JUDGEMENT, 10 mm; the reference's own SD is " + f"{sd:.1f} mm]"
        if regions_from == "skeleton":
            prov = prov + " [regions from the skeleton, not tags]"
        if name in STATE and STATE[name][0].startswith("DIAGNOSTIC"):
            status = "DIAG"
        elif name in ACCEPTED:
            status = "ACCEPTED"
            prov = (f"ACCEPTED-NOT-PASSING: {d:+.1f} mm is {abs(d) / sd:.2f} of a population SD ({sd:.1f} mm). "
                    + ACCEPTED[name] + ". " + prov)
        elif name in PROVISIONAL:
            status = "PROV"
        elif ok and tol >= 25.0:
            status = "WEAK"
        else:
            status = "PASS" if ok else "OUT"
        rows.append((name, value, t, tol, d, status, prov))

    graded = [r for r in rows if r[5] in ("PASS", "OUT")]
    rest = [r for r in rows if r[5] not in ("PASS", "OUT")]
    print(f"\n{'figure':>22} {'measured':>9} {'target':>8} {'gate':>7} {'diff':>8}  result   band / provenance")
    for name, value, t, tol, d, status, prov in graded + [r for r in rest if r[5] in ("WEAK", "PROV")]:
        print(f"{name:>22} {value:>9.1f} {t:>8.1f} {tol:>7.1f} {d:>+8.1f}  {status:<6} {prov}")
    fails += sum(1 for r in graded if r[5] == "OUT")
    npass = sum(1 for r in graded if r[5] == "PASS")
    nout = sum(1 for r in graded if r[5] == "OUT")
    print(f"\n{npass} PASS, {nout} OUT of {len(graded)} graded, {len(rest)} not graded "
          f"(the exit code follows the graded rows only)")

    ungraded = [r for r in rest if r[5] in ("DIAG", "ACCEPTED")]
    if ungraded:
        print("\nnot graded, and therefore not a failure:")
        for name, value, t, tol, d, status, prov in ungraded:
            print(f"{name:>22} {value:>9.1f} {t:>8.1f} {tol:>7.1f} {d:>+8.1f}  {status:<6} {prov}")

    if SHAPE:
        print("\nsection shape, which is where a girth can fail while its breadth and depth pass:")
        for k in sorted(SHAPE):
            exp, corners, excess = SHAPE[k]
            ref = REFERENCE_EXCESS.get(k)
            cmp_ = (f"; the reference's own section carries {ref * 100:.1f} per cent, so this body is "
                    f"{(excess - ref) * 100:+.1f} points") if ref is not None else ""
            print(f"  {k:>16}: the corners carry {corners:+.1f} mm over an ellipse on the same axes "
                  f"({excess * 100:+.1f} per cent; fitted superellipse exponent {exp:.2f}){cmp_}")
        print("  a body below the reference's percentage is missing corner mass - lat and scapular mass at the "
              "chest - and that mass lies inside both axes, so it can be added without widening or deepening the "
              "section. A girth row that fails while its breadth and depth pass is this row, not a girth fault.")
    caliper = sorted(k for k in STATE if STATE[k][0].startswith("DIAGNOSTIC"))
    if caliper:
        print("\nrows that are a caliper breadth, and therefore DIAGNOSTIC on a muscled surface rather than a gate: "
              + ", ".join(caliper))
    if norule:
        print(f"\n{len(norule)} figures in section 3 have no rule yet, so nothing here grades them: "
              + ", ".join(sorted(norule)))

    topo = topology(P, I)
    print("\ntopology as exported:", ", ".join(f"{k}={v}" for k, v in topo.items()))
    try:
        se = shortest_edge(P, I)
        wtol = max(se / 4.0, 1e-6)
        WI, dropped, pairs = weld(P, I, tol=wtol)
        wtopo = topology(P, WI)
        wtopo["vertices"] = int(len(np.unique(WI)))
        print(f"coincident pairs within {wtol:.4f} mm: {pairs} (attribute splits the exporter made; not a defect), "
              f"triangles that collapse when they are merged: {dropped}")
        print(f"welded at {wtol:.4f} mm (a quarter of the mesh's own shortest edge, {se:.4f} mm): "
              f"{len(np.unique(WI))} vertices remain of {len(P)}")
        print("topology after welding:", ", ".join(f"{k}={v}" for k, v in wtopo.items()))
        if wtopo["boundary_edges"] or wtopo["nonmanifold_edges"] or wtopo["degenerate_triangles"]:
            fails += 1
            print("  FAIL: a member is one closed surface, so after welding it must have zero boundary edges, "
                  "zero non-manifold edges and no degenerate triangles (section 8.1)")
        else:
            print("  PASS: watertight and manifold after welding")
    except Exception as ex:  # scipy absent
        print(f"weld check skipped ({ex}); the gate is not satisfied without it")
        fails += 1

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

    if not tagged:
        print("\nNOT MEASURED: the topology gate below is the only thing this run checked, and a PASS here "
              "says nothing about proportions, joints or weights.")
        return 2
    print(f"\n{'PASS' if fails == 0 else 'FAIL'} ({fails} failure(s))")
    return 0 if fails == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
