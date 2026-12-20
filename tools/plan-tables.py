#!/usr/bin/env python3
"""Generate and check the plan's tables in lib/coach/plan-tables.ts.

The plan used to decide patterns, sets and effort wherever it happened to build a card: role
slots filled from a catalogue-ordered pool, sets from a multiplication, one RPE per level.
These tables are that decision, in one place, with a check that fails on the shapes of mistake
we actually made.

--check re-parses the emitted file and asserts: every catalogue id has a pattern; no warm-up
is in the finisher pool; the effort table never makes an accessory harder than the primary of
the same session, or a first exposure as hard as a familiar one; every level's caps leave room
for the balance rule to be satisfiable.

Usage:  python3 tools/plan-tables.py            # check
        python3 tools/plan-tables.py --rewrite  # regenerate, then check
"""

import json
import re
import sys

OUT = "lib/coach/plan-tables.ts"
KNOWLEDGE = "public/coach/knowledge.json"

# ---------- patterns ----------
# press = the arm drives the load away from the body; pull = it draws the load in. The balance
# rule is pull >= press, per session, and it is the most common way a self-written programme
# goes wrong.
PRESS = ["pushup", "inclinpushup", "declinepushup", "diamondpushup", "closegrippushup",
         "pikepushup", "benchpress", "dbbenchpress", "machinechestpress", "bandbenchpress",
         "shoulderpress", "machineshoulderpress", "bandshoulderpress", "chairdip", "benchdip",
         "scapulapushup"]
PULL = ["dbrow", "barbellrow", "bandrow", "invertedrow", "latpulldown", "machinerow",
        "cablerow", "pullup", "chinup", "bandpulldown"]
SQUAT = ["squat", "gobletsquat", "barbellsquat", "legpress", "legextension", "stepup",
         "dbstepup", "sidehipadduction", "machinehipadduction"]
HINGE = ["rdl", "dbsldl", "bandstifflegdeadlift", "glutebridge", "inverselegcurl", "legcurl",
         "bandpullthrough", "barbelldeadlift", "backextension", "hyperextension", "superman"]
LUNGE = ["lunge", "splitsquat", "dbsplitsquat"]
CORE = ["plank", "sideplank", "deadbug", "airbike", "russiantwist", "dbsidebend", "bandpallof",
        "necksidestretch"]
ARMS = ["dbcurl", "dbhammercurl", "barbellcurl", "bandbicepscurl", "skullcrusher",
        "dbtricepsext", "bandtricepsext", "cablepushdown", "dbwristcurl"]
SHOULDERS = ["dblateralraise", "dbfrontraise", "dbreardeltfly", "machinelateralraise",
             "bandreversefly", "dbshrug", "bandshrug", "dbfly", "dbpullover"]
CALVES = ["calfraise", "dbcalfraise", "seatedcalfraise", "sidehipabduction", "bandhipabduction",
          "machinehipabduction"]
CONDITIONING = ["mountainclimber", "burpee", "bearcrawl", "run", "cycling", "jumpingjack"]

# A warm-up move is not a finisher, whatever the catalogue calls it. This is the list the
# finisher pool subtracts, and the reason the pool is generated rather than hand-kept.
WARMUP_ONLY = ["jumpingjack"]

# Movements the catalogue carries but a plan should never prescribe as work: a stretch is not a
# set. They stay in the library for the viewer and for warm-ups; they are not selectable.
NOT_PRESCRIBABLE = ["necksidestretch"]

PATTERNS = {}
for ids, name in ((PRESS, "press"), (PULL, "pull"), (SQUAT, "squat"), (HINGE, "hinge"),
                  (LUNGE, "lunge"), (CORE, "core"), (ARMS, "arms"), (SHOULDERS, "shoulder"),
                  (CALVES, "calves"), (CONDITIONING, "conditioning")):
    for i in ids:
        if i in PATTERNS:
            raise SystemExit(f"{i} is in two patterns: {PATTERNS[i]} and {name}")
        PATTERNS[i] = name

# ---------- per-session caps ----------
# How many movements of each pattern one session may contain. A cap on sets would not catch
# three pressing movements at two sets each; this is a cap on the movement count itself.
MAX_MOVEMENTS = {
    "beginner":     {"press": 1, "pull": 2, "squat": 1, "hinge": 1, "lunge": 1, "core": 2,
                     "arms": 1, "shoulder": 1, "calves": 1, "conditioning": 2},
    "intermediate": {"press": 2, "pull": 2, "squat": 2, "hinge": 1, "lunge": 1, "core": 2,
                     "arms": 2, "shoulder": 2, "calves": 1, "conditioning": 2},
    "advanced":     {"press": 2, "pull": 3, "squat": 2, "hinge": 2, "lunge": 2, "core": 3,
                     "arms": 2, "shoulder": 2, "calves": 2, "conditioning": 2},
}

# ---------- sets ----------
# TRAINING-LOAD-SPEC §2.1 ([S1] A, [S3] A): untrained 1-3, beginner 2-4, intermediate 2-4,
# advanced 2-4. The role decides where inside that range the movement sits.
SET_RANGE = {"beginner": [2, 4], "intermediate": [2, 4], "advanced": [2, 4]}
ROLE_SETS = {"primary": 1.0, "accessory": 0.75, "core": 0.75, "conditioning": 0.6}

# ---------- effort ----------
# §2.1 puts the novice band at 8-12 reps with effort short of failure; the app's scale is RPE.
# The base is the level's effort, and everything else moves it: the day's primary movement is
# the hardest prescribed effort, accessories sit below it, and a movement the person has never
# done sits lower still, because nobody knows their effort on a lift they have never done.
EFFORT_BASE = {"beginner": 6.0, "intermediate": 7.5, "advanced": 8.0}
EFFORT_ROLE_DELTA = {"primary": 0.5, "accessory": -0.5, "core": -1.0, "conditioning": -1.5}
EFFORT_FIRST_EXPOSURE_DELTA = -1.0
EFFORT_LATE_POSITION_DELTA = -0.5
EFFORT_LATE_POSITION_AFTER = 2   # 0-based: the third movement and beyond
# Isometrics are prescribed in seconds, and a rep range cannot govern them. They are not left
# outside the owner: they get their own table entry, so a duration is chosen rather than
# inherited from whichever knowledge field was nearest.
# A duration is a decision about the movement, not about the category it sits in. A mountain
# climber wants 40 seconds; a run wants minutes, and 40 s of running is a sprint interval
# wearing a finisher's name. Per movement first, per role as the fallback.
HOLD_BY_MOVEMENT = {
    "run": 180, "cycling": 240,
    "mountainclimber": 40, "bearcrawl": 40, "burpee": 40,
    "plank": 30, "sideplank": 30, "deadbug": 40, "airbike": 40, "russiantwist": 40,
}
HOLD_SECONDS = {"core": 30, "conditioning": 40}
# Continuous efforts cannot be expressed as a short burst: below this the prescription is wrong.
CONTINUOUS = {"run": 120, "cycling": 180}

EFFORT_MIN = 5.0
EFFORT_MAX = 10.0

FINISHER_POOL = [i for i in CONDITIONING if i not in WARMUP_ONLY]

HEADER = """/**
 * GENERATED by tools/plan-tables.py. Do not edit by hand: run `npm run plan:emit`.
 *
 * The plan's decisions about shape, volume and effort, in one place: what pattern a movement
 * belongs to, how many of each a session may hold, how many sets a role gets, and what effort
 * a movement is prescribed at given its role, its position in the session and whether the
 * person has done it before.
 *
 * The balance rule - pulling at least matches pressing, every session - is enforced by the
 * selection loop against PATTERNS, not by a check afterwards.
 */
"""


def emit():
    L = [HEADER]
    L.append("export type Pattern = \"press\" | \"pull\" | \"squat\" | \"hinge\" | \"lunge\" | \"core\" | \"arms\" | \"shoulder\" | \"calves\" | \"conditioning\"")
    L.append("export type PlanLevel = \"beginner\" | \"intermediate\" | \"advanced\"")
    L.append("")
    L.append("export const PATTERNS: Record<string, Pattern> = {")
    for k in sorted(PATTERNS):
        L.append(f'  "{k}": "{PATTERNS[k]}",')
    L.append("}")
    L.append("")
    L.append("export const MAX_MOVEMENTS: Record<PlanLevel, Record<Pattern, number>> = {")
    for lvl, caps in MAX_MOVEMENTS.items():
        body = ", ".join(f'{k}: {v}' for k, v in caps.items())
        L.append(f"  {lvl}: {{ {body} }},")
    L.append("}")
    L.append("")
    L.append("export const SET_RANGE: Record<PlanLevel, [number, number]> = {")
    for lvl, (lo, hi) in SET_RANGE.items():
        L.append(f"  {lvl}: [{lo}, {hi}],")
    L.append("}")
    L.append("")
    L.append("export const ROLE_SETS: Record<string, number> = { " +
             ", ".join(f"{k}: {v}" for k, v in ROLE_SETS.items()) + " }")
    L.append("")
    L.append("/** Per movement first; a duration is about the movement, not its category. */")
    L.append("export const HOLD_BY_MOVEMENT: Record<string, number> = { " +
             ", ".join(f"{k}: {v}" for k, v in HOLD_BY_MOVEMENT.items()) + " }")
    L.append("")
    L.append("export const CONTINUOUS_MIN_SECONDS: Record<string, number> = { " +
             ", ".join(f"{k}: {v}" for k, v in CONTINUOUS.items()) + " }")
    L.append("")
    L.append("export const HOLD_SECONDS: Record<string, number> = { " +
             ", ".join(f"{k}: {v}" for k, v in HOLD_SECONDS.items()) + " }")
    L.append("")
    L.append("export const EFFORT_BASE: Record<PlanLevel, number> = { " +
             ", ".join(f"{k}: {v}" for k, v in EFFORT_BASE.items()) + " }")
    L.append("export const EFFORT_ROLE_DELTA: Record<string, number> = { " +
             ", ".join(f"{k}: {v}" for k, v in EFFORT_ROLE_DELTA.items()) + " }")
    L.append(f"export const EFFORT_FIRST_EXPOSURE_DELTA = {EFFORT_FIRST_EXPOSURE_DELTA}")
    L.append(f"export const EFFORT_LATE_POSITION_DELTA = {EFFORT_LATE_POSITION_DELTA}")
    L.append(f"export const EFFORT_LATE_POSITION_AFTER = {EFFORT_LATE_POSITION_AFTER}")
    L.append(f"export const EFFORT_MIN = {EFFORT_MIN}")
    L.append(f"export const EFFORT_MAX = {EFFORT_MAX}")
    L.append("")
    L.append("/** Conditioning movements that are actually finishers: the warm-ups are subtracted. */")
    L.append("/** In the library, never in a session: stretches and other non-training movements. */")
    L.append("export const NOT_PRESCRIBABLE: string[] = [" +
             ", ".join(f'"{i}"' for i in NOT_PRESCRIBABLE) + "]")
    L.append("")
    L.append("export const FINISHER_POOL: string[] = [" +
             ", ".join(f'"{i}"' for i in FINISHER_POOL) + "]")
    L.append("")
    return "\n".join(L)


def parse(path):
    src = open(path).read()
    out = {"patterns": {}, "caps": {}, "sets": {}, "role_sets": {}, "effort_base": {},
           "role_delta": {}, "first": None, "late": None, "late_after": None,
           "min": None, "max": None, "finishers": []}
    m = re.search(r"export const PATTERNS[^=]*= \{(.*?)\n\}", src, re.S)
    out["patterns"] = dict(re.findall(r'"([\w]+)": "(\w+)"', m.group(1)))
    m = re.search(r"export const MAX_MOVEMENTS[^=]*= \{(.*?)\n\}", src, re.S)
    for lvl, body in re.findall(r"(\w+): \{([^}]*)\}", m.group(1)):
        out["caps"][lvl] = {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", body)}
    m = re.search(r"export const SET_RANGE[^=]*= \{(.*?)\n\}", src, re.S)
    for lvl, lo, hi in re.findall(r"(\w+): \[(\d+), (\d+)\]", m.group(1)):
        out["sets"][lvl] = (int(lo), int(hi))
    m = re.search(r"export const ROLE_SETS[^=]*= \{([^}]*)\}", src, re.S)
    out["role_sets"] = {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", m.group(1))}
    m = re.search(r"export const HOLD_BY_MOVEMENT[^=]*= \{([^}]*)\}", src, re.S)
    out["holds_by_movement"] = {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", m.group(1))}
    m = re.search(r"export const CONTINUOUS_MIN_SECONDS[^=]*= \{([^}]*)\}", src, re.S)
    out["continuous"] = {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", m.group(1))}
    m = re.search(r"export const HOLD_SECONDS[^=]*= \{([^}]*)\}", src, re.S)
    out["holds"] = {k: int(v) for k, v in re.findall(r"(\w+): (\d+)", m.group(1))}
    m = re.search(r"export const EFFORT_BASE[^=]*= \{([^}]*)\}", src, re.S)
    out["effort_base"] = {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", m.group(1))}
    m = re.search(r"export const EFFORT_ROLE_DELTA[^=]*= \{([^}]*)\}", src, re.S)
    out["role_delta"] = {k: float(v) for k, v in re.findall(r"(\w+): (-?[0-9.]+)", m.group(1))}
    out["first"] = float(re.search(r"EFFORT_FIRST_EXPOSURE_DELTA = (-?[0-9.]+)", src).group(1))
    out["late"] = float(re.search(r"EFFORT_LATE_POSITION_DELTA = (-?[0-9.]+)", src).group(1))
    out["late_after"] = int(re.search(r"EFFORT_LATE_POSITION_AFTER = (\d+)", src).group(1))
    out["min"] = float(re.search(r"EFFORT_MIN = ([0-9.]+)", src).group(1))
    out["max"] = float(re.search(r"EFFORT_MAX = ([0-9.]+)", src).group(1))
    m = re.search(r"export const NOT_PRESCRIBABLE[^=]*= \[(.*?)\]", src, re.S)
    out["not_prescribable"] = re.findall(r'"(\w+)"', m.group(1))
    m = re.search(r"export const FINISHER_POOL[^=]*= \[(.*?)\]", src, re.S)
    out["finishers"] = re.findall(r'"(\w+)"', m.group(1))
    return out


def effort(t, level, role, position, first_exposure):
    v = t["effort_base"][level] + t["role_delta"].get(role, 0)
    if first_exposure:
        v += t["first"]
    if position > t["late_after"]:
        v += t["late"]
    return max(t["min"], min(t["max"], round(v * 2) / 2))


def check(path):
    t = parse(path)
    fails = []
    ids = [e["id"] for e in json.load(open(KNOWLEDGE))["exercises"]]

    for i in t["not_prescribable"]:
        if i in t["finishers"]:
            fails.append(f"{i} is not prescribable and must not be a finisher")

    # every catalogue movement has a pattern, and no pattern names a movement that is gone
    for i in ids:
        if i not in t["patterns"]:
            fails.append(f"{i} has no pattern")
    for i in t["patterns"]:
        if i not in ids:
            fails.append(f"pattern names {i}, which is not in the catalogue")

    # no warm-up in the finisher pool, and every finisher is a real movement
    for w in WARMUP_ONLY:
        if w in t["finishers"]:
            fails.append(f"{w} is a warm-up and must not be a finisher")
    for f in t["finishers"]:
        if f not in ids:
            fails.append(f"finisher {f} is not in the catalogue")
        if t["patterns"].get(f) != "conditioning":
            fails.append(f"finisher {f} is not a conditioning movement")

    # the balance rule must be satisfiable at every level: room for at least one pull per press
    for lvl, caps in t["caps"].items():
        if caps.get("pull", 0) < caps.get("press", 0):
            fails.append(f"{lvl}: pulls are capped below presses, so balance cannot be met")

    # effort ordering, asserted rather than assumed
    for lvl in t["effort_base"]:
        primary = effort(t, lvl, "primary", 0, False)
        accessory = effort(t, lvl, "accessory", 1, False)
        first = effort(t, lvl, "primary", 0, True)
        late = effort(t, lvl, "accessory", t["late_after"] + 1, False)
        if not primary > accessory:
            fails.append(f"{lvl}: primary ({primary}) is not harder than accessory ({accessory})")
        if not first < primary:
            fails.append(f"{lvl}: a first exposure ({first}) is not easier than a familiar primary ({primary})")
        if not late < accessory:
            fails.append(f"{lvl}: a late accessory ({late}) is not easier than an early one ({accessory})")
        if not (t["min"] <= first <= t["max"]):
            fails.append(f"{lvl}: effort leaves its own bounds")

    # a hold is a plausible duration, not a rep count in disguise
    for role, secs in t["holds"].items():
        if not (10 <= secs <= 600):
            fails.append(f"{role}: hold of {secs}s is outside 10-600s")

    # a continuous effort is never prescribed as a short burst
    for mid, minimum in t["continuous"].items():
        got = t["holds_by_movement"].get(mid, t["holds"].get("conditioning"))
        if got is None or got < minimum:
            fails.append(f"{mid}: {got}s is below the {minimum}s a continuous effort needs")

    # sets inside the guideline range
    for lvl, (lo, hi) in t["sets"].items():
        if (lo, hi) != (2, 4) and lvl != "beginner":
            fails.append(f"{lvl}: set range {lo}-{hi} is outside the sourced 2-4")
        if lvl == "beginner" and hi > 4:
            fails.append(f"beginner set ceiling {hi} is above the sourced ceiling")

    if fails:
        print("PLAN TABLES: FAIL")
        for f in fails:
            print("  -", f)
        return 1
    print(f"PLAN TABLES: OK  ({len(t['patterns'])} movements classified, "
          f"{len(t['finishers'])} finishers after removing {len(WARMUP_ONLY)} warm-up, "
          f"effort ordering asserted at 3 levels)")
    return 0


def main():
    if "--rewrite" in sys.argv:
        open(OUT, "w").write(emit())
        print("wrote", OUT)
    return check(OUT)


if __name__ == "__main__":
    sys.exit(main())
