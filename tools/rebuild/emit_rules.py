#!/usr/bin/env python3
"""Emit tools/rebuild/landmark-rules.json from the ruler's own constants.

The registry used to be written by hand beside the code, and it drifted: it was still at v1.4 when the code was at
v1.19, with no acromion anchor, no side rule and no gates. A registry that a builder applies has to be the same
rules the ruler runs, so it is generated here from measure_body.py and carries that file's version.
"""
import importlib.util
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("mb", os.path.join(HERE, "measure_body.py"))
mb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mb)

# name, region(s), axis, sign, anchoring, definition, feeds
R = [
    ("vertex", ["head"], 1, 1, "surface", "top of the skull", "stature, head height"),
    ("menton", ["head"], 1, -1, "surface, midline |x| < 25 mm", "lowest point of the mandible on the midline", "head height"),
    ("opisthocranion", ["head"], 2, -1, "surface", "most posterior point of the skull", "head length"),
    ("glabella", ["head"], 2, 1, "surface, midline, band in the upper part of the head's own height", "most anterior point of the brow", "head length"),
    ("euryon_l", ["head"], 0, 1, "surface, left half only", "widest point of the skull; the ear must be excluded", "head breadth"),
    ("cervicale", ["neck", "torso"], 2, -1, "surface, midline, band near the base of the neck", "most posterior point of the neck at the vertebra prominens", "cervicale height"),
    ("suprasternale", ["torso"], 2, 1, "surface, midline, band at the top of the sternum", "top of the sternal notch", "suprasternale height"),
    ("acromion_l", ["shoulder_l", "arm_l"], 0, 1, "NOT INVARIANT to a surface edit. ANCHORED to the glenohumeral centre plus (+25, +41) mm; without a rig, the most lateral vertex in the top 15 per cent of the shoulder region", "the lateral edge of the acromion", "acromion height, biacromial, upper arm length"),
    ("axilla_l", ["arm_l"], 1, -1, "surface, band 0.70 to 0.80 H", "apex of the axilla", "axilla height"),
    ("radiale_l", ["forearm_l"], 1, 1, "ANCHORED to the elbow joint: the forearm vertex nearest it. Independently confirmed: the parametric agent defines it as the lateral extremity in the elbow band 1170 to 1210 mm at the top of the radial head and reads 291.1 against this rule's 287.9 on the same file", "top of the radial head", "upper arm length, forearm length"),
    ("stylion_l", ["forearm_l"], 1, -1, "ANCHORED to the wrist joint: the forearm vertex nearest it", "tip of the radial styloid", "forearm length, hand length"),
    ("dactylion_l", ["hand_l"], 1, -1, "ANCHORED to the wrist joint: the hand vertex farthest from it", "tip of the middle finger", "hand length"),
    ("iliocristale_l", ["pelvis"], 1, 1, "surface, left half only", "highest point of the iliac crest", "bicristal breadth, iliocristale height"),
    ("omphalion", ["torso"], 2, 1, "surface, midline, band 0.59 to 0.61 H", "centre of the navel", "waist depth, waist girth level"),
    ("trochanterion_l", ["thigh_l"], 0, 1, "ANCHORED to the hip joint: the most lateral thigh vertex within 25 mm of its height, DECLINED if it lands on the band edge", "most lateral point of the greater trochanter", "trochanterion height"),
    ("crotch", ["thigh_l", "thigh_r", "pelvis"], 1, -1, "saddle: the highest height at which both thighs reach the midline; if the thighs do not meet, the lowest midline pelvis vertex in 0.44 to 0.55 H", "the perineum", "crotch height, thigh girth level"),
    ("epicondyle_lat_l", ["thigh_l"], 0, 1, "surface, band 0.26 to 0.30 H, DECLINED if more than 15 mm from the knee joint", "lateral epicondyle of the femur", "knee height"),
    ("malleolus_lat_l", ["shank_l"], 0, 1, "surface: the most lateral shank vertex in the 45 mm BELOW the shin's narrowest section", "tip of the lateral malleolus", "malleolus height"),
    ("ball_l", ["foot_l"], 1, 1, "surface, band 0.65 to 0.80 of the foot's own z extent", "ball of the foot", "foot length"),
    ("heel_l", ["foot_l"], 2, -1, "surface", "most posterior point of the heel", "foot length"),
    ("toe_tip_l", ["foot_l"], 2, 1, "surface", "most anterior point of the toes", "foot length"),
]

rules = []
for name, region, axis, sign, anchor, definition, feeds in R:
    gate = mb.GATE.get(name)
    rules.append({
        "name": name, "region": region, "axis": axis, "sign": sign, "anchoring": anchor,
        "definition": definition, "feeds": feeds,
        "target": mb.TARGETS.get(name, [None])[0], "level": mb.LEVEL.get(name),
        "state": (mb.STATE.get(name, (None, None))[0]), "state_reason": (mb.STATE.get(name, (None, None))[1]),
        "gate_mm": gate[0] if gate else None, "gate_source": gate[1] if gate else None,
    })

# every figure the ruler can grade, with the three things a row needs to be admissible: its gate, the gate's
# source, and its state. A figure with no rule yet says so rather than looking like a row that passed.
figures = []
for fname, (target, sd, kind) in mb.TARGETS.items():
    gate = mb.GATE.get(fname)
    st = mb.STATE.get(fname)
    figures.append({
        "figure": fname, "target": target, "population_sd": sd, "kind": kind,
        "gate_mm": gate[0] if gate else None, "gate_source": gate[1] if gate else None,
        "state": st[0] if st else "gate",
        "state_reason": st[1] if st else None,
        "level": mb.LEVEL.get(fname),
        "has_rule": fname in [r["name"] for r in rules] or fname in ("head_height", "head_length", "biacromial",
                                                                     "bicristal", "upper_arm_l", "forearm_l",
                                                                     "hand_length_l", "foot_length_l", "chest_circ",
                                                                     "waist_circ", "buttock_circ", "thigh_circ_l",
                                                                     "chest_breadth", "chest_depth", "waist_depth",
                                                                     "foot_breadth_l"),
    })


out = {
    "_doc": ("The landmark rules of docs/rebuild/body-rules-v1.md section 4, as the ruler runs them. Generated by "
             "tools/rebuild/emit_rules.py from measure_body.py; do not edit by hand. Each landmark is an extremum of "
             "one coordinate along one axis inside one region, or a rule ANCHORED to a joint, as its anchoring says."),
    "_version": mb.VERSION,
    "_frame": "millimetres, +y up, +z forward, +x the figure's left, floor at y=0, stature 1716 unless the body says otherwise",
    "_rules": rules,
    "_figures": figures,
    "_side_rule": "a landmark whose name ends _l is measured on the left half only, x >= 0. A bilateral region's extremum otherwise lands on whichever side the tie-break hits.",
    "_tag_rule": "a region comes from a member tag or, where the file has none, from the contract skeleton. A missing region declines the figure with a printed reason; it never falls back to the whole mesh.",
    "_band_rule": "a band must say why it contains the landmark and nothing else, and is anchored to the member or the joint, never to a stature fraction on a member file.",
    "_edge_rule": "a maximum that sits within 3 mm of its band's edge is not a maximum: the band is clipping the feature, so the figure is declined.",
    "_anchor_rule": "a landmark a fixed distance from a joint is anchored to that joint and the discarded extremum rule is printed beside it. A joint-anchored rule cannot see a surface edit, so the acromion is printed surface-anchored beside it and the gap is reported.",
    "_plausibility_rule": "a landmark found more than 70 mm in x or 90 mm in y from where section 3 puts it is declined with both numbers, because the rule found the wrong vertex.",
    "_gate_rule": "the tolerance on a row is the measurement's own published error, not the population's standard deviation. Where no published error has been read the row says JUDGEMENT.",
    "_population_rule": "a target carries its reference's sex, age band and stature, and the row prints the body's own height beside it.",
    "_kind_rule": "a surface measurement may only be compared with a reference taken the same way: a surface span against a compressed caliper measures the tissue between them, and a girth failing while its own breadth and depth pass is a shape finding, not a girth fault.",
}

path = os.path.join(HERE, "landmark-rules.json")
json.dump(out, open(path, "w"), indent=2)
print(f"wrote {path}: {len(rules)} rules, version {mb.VERSION}")
