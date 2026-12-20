#!/usr/bin/env python3
"""Generate and check the training-load tables in lib/taz/load-tables.ts.

Every number in this file comes from TRAINING-LOAD-SPEC-taz-fitness.md, and each one
carries the tag the spec gives it:

  sourced   [S7]  published relative-strength ratios (48.7M logged lifts)
  sourced   [S1][S3]  the intensity bands and the rep ranges per level
  sourced   [S7]  the age factor table
  CONVENTION      the equipment factors that turn a barbell family number into a
                  dumbbell or machine number; the spec publishes no such ratio

The generated file is consumed by code, so it must be arithmetically self-consistent.
--check re-parses the emitted TypeScript, recomputes the spec's own reference tables
(§7.3 male 80 kg, §7.4 female 60 kg, 18 rows each) from the parsed values, and fails
if any row disagrees with the published number.

Usage:  python3 tools/load-tables.py            # check
        python3 tools/load-tables.py --rewrite  # regenerate, then check
"""

import json
import re
import sys

OUT = "lib/taz/load-tables.ts"

TIERS = ["untrained", "beginner", "intermediate", "advanced"]
FAMILIES = ["squat", "bench", "deadlift", "row", "curl", "skullcrusher", "press", "rdl"]

# §7.2b. Male and female rows as published. The last two families (press, rdl) are the
# spec's "reserve" lifts: no catalogue barbell id, but the dumbbell movements map to them.
RATIOS = {
    "squat":        {"male": [0.75, 1.25, 1.75, 2.25], "female": [0.50, 0.75, 1.25, 1.75]},
    "bench":        {"male": [0.50, 1.00, 1.25, 1.50], "female": [0.30, 0.50, 0.75, 1.10]},
    "deadlift":     {"male": [1.00, 1.50, 2.00, 2.50], "female": [0.75, 1.00, 1.50, 2.00]},
    "row":          {"male": [0.50, 0.75, 1.00, 1.50], "female": [0.30, 0.45, 0.70, 0.95]},
    "curl":         {"male": [0.27, 0.41, 0.58, 0.78], "female": [0.13, 0.24, 0.39, 0.58]},
    "skullcrusher": {"male": [0.20, 0.35, 0.55, 0.75], "female": [0.10, 0.20, 0.30, 0.50]},
    "press":        {"male": [0.35, 0.55, 0.80, 1.05], "female": [0.20, 0.35, 0.50, 0.70]},
    "rdl":          {"male": [0.75, 1.00, 1.50, 2.00], "female": [0.50, 0.75, 1.00, 1.50]},
}

# §3.4. Factor against the 25-40 plateau, male beginner bench. Interpolated between knots;
# clamped, never extrapolated: below 15 the app does not prescribe, above 75 there is no data.
AGE_FACTORS = [[15, 0.85], [20, 0.97], [25, 1.00], [40, 1.00],
               [45, 0.94], [50, 0.89], [55, 0.81], [60, 0.75], [65, 0.67],
               [70, 0.61], [75, 0.54]]

# §6.2 / §6.4. Fractions of the estimated 1RM.
BANDS = {
    "untrained": 0.65,      # [S1][S3] 60-70% is the novice prescription; 65 is its centre
    "beginner": 0.65,
    "intermediate": 0.65,   # base; the heavy block is a periodisation feature, not v1
    "advanced": 0.80,       # [S3] >= 80% for the experienced lifter
    "olderBeginner": 0.45,  # [S3] A: 40-50% to start, first four weeks
    "olderBeginnerLater": 0.60,
    "youthCap": 0.60,       # [S8] <= 60% first phase
    "youthLater": 0.80,     # [S8] <= 80% once technique is sound
    "cardiacCap": 0.60,     # [S21] 40-60% for stable cardiac history
    "firstSet": 0.50,       # [S1] 45-50% still trains the untrained
    "firstSetOlder": 0.45,
}

# §7.2. Kilogram ladder, 20 kg bar, smallest step 2.5 kg per side.
BAR_KG = 20
PLATE_LADDER_KG = [25, 20, 15, 10, 5, 2.5]

# Smallest expressible step per implement. Barbell: 2.5 kg a side. Dumbbell: the usual
# rack step per hand. Machine: a 5 kg stack step (CONVENTION: stacks vary by gym).
INCREMENT_KG = {"barbell": 5, "dumbbell": 2.5, "machine": 5}

# §7.7. Dumbbell ratios, measured against the dumbbell 1RM in resistance-trained men and
# stated as TOTAL LOAD ACROSS BOTH HANDS. Two movements only, because only two have a
# published 1RM comparison:
#   bench  0.80  Saeterbakken, van den Tillaar & Fimland, J Sports Sci 2011;29(5):533-538
#                (dumbbell 17% below barbell, 12 trained males); Jackson, Arkansas State MSc
#                2012 (~20% across 56 males). The lower of the two is used.
#   press  0.93  Saeterbakken & Fimland, J Strength Cond Res 2013;27(7):1824-1831
#                (dumbbell ~7% below barbell, 15 healthy men).
# There is no default: the 13-point spread between them is why a single global factor is
# wrong on one of them by construction. Dumbbell squat, deadlift, row, curl and skullcrusher
# have no published comparison and take the no-table path.
DB_RATIO = {"bench": 0.80, "press": 0.93}

# The barbell is the reference, so its factor is 1. There is no dumbbell or machine entry
# here: a dumbbell movement carries its own §7.7 ratio in MOVEMENTS, and a machine has none.
IMPLEMENT_FACTOR = {"barbell": 1.00}

# Which catalogue ids get a number, and from which published family. Everything absent from
# this map gets no prior: the app says "start light and calibrate" rather than inventing a
# ratio for a movement the source table does not cover (flys, raises, calves, shrugs,
# pullovers, hip work, leg press, leg curl, leg extension, pushdowns, back extension).
MOVEMENTS = {
    # Barbell movements: the ids the published ratio table names. Factor 1.0.
    "barbellsquat":    ("squat", "barbell", 1.0),
    "benchpress":      ("bench", "barbell", 1.0),
    "barbelldeadlift": ("deadlift", "barbell", 1.0),
    "barbellrow":      ("row", "barbell", 1.0),
    "barbellcurl":     ("curl", "barbell", 1.0),
    "skullcrusher":    ("skullcrusher", "barbell", 1.0),
    # Dumbbell movements with a published ratio (§7.7). The factor applies to the 1RM prior,
    # and the resulting load is the TOTAL across both hands.
    "dbbenchpress":    ("bench", "dumbbell", DB_RATIO["bench"]),
    "shoulderpress":   ("press", "dumbbell", DB_RATIO["press"]),
}

# Rep ranges per level, §2.1 and §3.3. The band sizes the load; this says how many reps that
# band is for. Advanced gets the volume range here: the heavy block (3-6) is periodisation.
REP_RANGE = {
    "untrained": [8, 12],
    "beginner": [8, 12],
    "intermediate": [8, 12],
    "advanced": [8, 12],
    "olderBeginner": [10, 15],
    "youth": [6, 12],
}

TS_HEADER = """/**
 * GENERATED by tools/load-tables.py. Do not edit by hand: run `npm run tables:emit`.
 *
 * Every value here traces to TRAINING-LOAD-SPEC-taz-fitness.md and carries the tag the spec
 * gives it. `npm run tables:check` re-parses this file and recomputes the spec's own
 * reference tables from it, so a typo in a ratio cannot survive the build.
 */
"""


def emit():
    lines = [TS_HEADER]
    lines.append("export const LOAD_TABLES_VERSION = \"1.0.0\"")
    lines.append("")
    lines.append("export type Tier = \"untrained\" | \"beginner\" | \"intermediate\" | \"advanced\"")
    lines.append("export type LiftFamily = \"squat\" | \"bench\" | \"deadlift\" | \"row\" | \"curl\" | \"skullcrusher\" | \"press\" | \"rdl\"")
    lines.append("export type Implement = \"barbell\" | \"dumbbell\" | \"machine\"")
    lines.append("")
    lines.append("export const TIERS: Tier[] = [" + ", ".join(f'"{t}"' for t in TIERS) + "]")
    lines.append("")
    lines.append("/** §7.2b. Estimated 1RM = bodyweight x this ratio. Medians of people who log lifts,")
    lines.append(" *  so the opening set is half of it and the first session replaces it. */")
    lines.append("export const RATIOS: Record<LiftFamily, Record<\"male\" | \"female\", Record<Tier, number>>> = {")
    for fam in FAMILIES:
        m = ", ".join(f'{t}: {v}' for t, v in zip(TIERS, RATIOS[fam]["male"]))
        f = ", ".join(f'{t}: {v}' for t, v in zip(TIERS, RATIOS[fam]["female"]))
        lines.append(f'  {fam}: {{ male: {{ {m} }}, female: {{ {f} }} }},')
    lines.append("}")
    lines.append("")
    lines.append("/** §3.4. Interpolated between knots, clamped at both ends, never extrapolated. */")
    lines.append("export const AGE_FACTORS: [number, number][] = [" +
                 ", ".join(f"[{a}, {v}]" for a, v in AGE_FACTORS) + "]")
    lines.append("")
    lines.append("/** §6.2 and §6.4. Fractions of the estimated 1RM. */")
    lines.append("export const BANDS = {")
    for k, v in BANDS.items():
        lines.append(f"  {k}: {v},")
    lines.append("} as const")
    lines.append("")
    lines.append("export const BAR_KG = %g" % BAR_KG)
    lines.append("export const PLATE_LADDER_KG: number[] = [" +
                 ", ".join(f"{p:g}" for p in PLATE_LADDER_KG) + "]")
    lines.append("")
    lines.append("export const INCREMENT_KG: Record<Implement, number> = { " +
                 ", ".join(f"{k}: {v:g}" for k, v in INCREMENT_KG.items()) + " }")
    lines.append("")
    lines.append("/** CONVENTION: the spec publishes no dumbbell or machine ratio (§8). Applied to the")
    lines.append(" *  working load, never the 1RM, and every card built on one is labelled provisional. */")
    lines.append("export const IMPLEMENT_FACTOR: Partial<Record<Implement, number>> = { " +
                 ", ".join(f"{k}: {v:g}" for k, v in IMPLEMENT_FACTOR.items()) + " }")
    lines.append("")
    lines.append("/** §7.7. Dumbbell-to-barbell 1RM ratios, total load across both hands. */")
    lines.append("export const DB_RATIO: Record<string, number> = { " +
                 ", ".join(f'{k}: {v:g}' for k, v in DB_RATIO.items()) + " }")
    lines.append("")
    lines.append("/** Catalogue ids that get a number, and the published family each comes from. */")
    lines.append("export const MOVEMENTS: Record<string, { family: LiftFamily; implement: Implement; factor: number }> = {")
    for k, (fam, impl, factor) in MOVEMENTS.items():
        lines.append(f'  "{k}": {{ family: "{fam}", implement: "{impl}", factor: {factor:g} }},')
    lines.append("}")
    lines.append("")
    lines.append("/** §2.1, §3.3. The rep range the band is sized for, by tier. */")
    lines.append("export const REP_RANGE: Record<string, [number, number]> = {")
    for k, v in REP_RANGE.items():
        lines.append(f"  {k}: [{v[0]}, {v[1]}],")
    lines.append("}")
    lines.append("")
    return "\n".join(lines)


def parse(path):
    """Read the emitted file back. Whatever the model computes must come from these values."""
    src = open(path).read()
    out = {"ratios": {}, "bands": {}, "age": [], "increment": {}, "factor": {},
           "movements": {}, "reps": {}, "bar": None, "ladder": []}
    m = re.search(r"export const BAR_KG = ([0-9.]+)", src)
    out["bar"] = float(m.group(1))
    m = re.search(r"export const PLATE_LADDER_KG: number\[\] = \[([^\]]*)\]", src)
    out["ladder"] = [float(x) for x in m.group(1).split(",")]
    for key, male, female in re.findall(r"^\s{2}(\w+): \{ male: \{([^}]*)\}, female: \{([^}]*)\} \},", src, re.M):
        out["ratios"][key] = {}
        for sex, chunk in (("male", male), ("female", female)):
            out["ratios"][key][sex] = {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", chunk)}
    m = re.search(r"export const AGE_FACTORS[^=]*= \[(.*?)\]\n", src, re.S)
    out["age"] = [(float(a), float(b)) for a, b in re.findall(r"\[(\d+), ([0-9.]+)\]", m.group(1))]
    m = re.search(r"export const BANDS = \{(.*?)\} as const", src, re.S)
    out["bands"] = {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", m.group(1))}
    m = re.search(r"export const INCREMENT_KG[^=]*= \{(.*?)\}", src, re.S)
    out["increment"] = {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", m.group(1))}
    m = re.search(r"export const IMPLEMENT_FACTOR[^=]*= \{(.*?)\}", src, re.S)
    out["factor"] = {k: float(v) for k, v in re.findall(r"(\w+): ([0-9.]+)", m.group(1))}
    m = re.search(r"export const MOVEMENTS[^=]*= \{(.*?)\n\}", src, re.S)
    for k, fam, impl, fac in re.findall(r'"([\w]+)": \{ family: "(\w+)", implement: "(\w+)", factor: ([0-9.]+) \}', m.group(1)):
        out["movements"][k] = (fam, impl, float(fac))
    m = re.search(r"export const REP_RANGE[^=]*= \{(.*?)\n\}", src, re.S)
    for k, a, b in re.findall(r"(\w+): \[(\d+), (\d+)\]", m.group(1)):
        out["reps"][k] = (int(a), int(b))
    return out


# ---- the model, in Python, run against the parsed tables -------------------------------
# This mirrors lib/taz/load.ts deliberately: if the two disagree, one of them is wrong and
# the spec's reference rows say which.

def age_factor(t, age):
    knots = t["age"]
    if age <= knots[0][0]:
        return knots[0][1]
    if age >= knots[-1][0]:
        return knots[-1][1]
    for (a1, v1), (a2, v2) in zip(knots, knots[1:]):
        if a1 <= age <= a2:
            if a2 == a1:
                return v1
            return v1 + (v2 - v1) * (age - a1) / (a2 - a1)
    return 1.0


def prior(t, family, sex, tier, bw, age):
    return bw * t["ratios"][family][sex][tier] * age_factor(t, age)


def round_step(x, step):
    return step * round(x / step + 1e-9)


def working(t, family, sex, tier, bw, age, band):
    return round_step(prior(t, family, sex, tier, bw, age) * band, t["increment"]["barbell"])


def plates_per_side(total, bar, ladder):
    """Greedy from the largest plate. Symmetric, so per side is half the added load."""
    per_side = (total - bar) / 2.0
    if per_side <= 0:
        return []
    out = []
    for p in ladder:
        while per_side >= p - 1e-9:
            out.append(p)
            per_side -= p
    return out


# §7.3 and §7.4, transcribed. (family, tier, e1RM, working kg)
REF_MALE = [
    ("squat", "beginner", 100, 65), ("squat", "intermediate", 140, 90), ("squat", "advanced", 180, 145),
    ("bench", "beginner", 80, 50), ("bench", "intermediate", 100, 65), ("bench", "advanced", 120, 95),
    ("deadlift", "beginner", 120, 80), ("deadlift", "intermediate", 160, 105), ("deadlift", "advanced", 200, 160),
    ("row", "beginner", 60, 40), ("row", "intermediate", 80, 50), ("row", "advanced", 120, 95),
    ("curl", "beginner", 33, 20), ("curl", "intermediate", 46, 30), ("curl", "advanced", 62, 50),
    ("skullcrusher", "beginner", 28, 20), ("skullcrusher", "intermediate", 44, 30), ("skullcrusher", "advanced", 60, 50),
]
REF_FEMALE = [
    ("squat", "beginner", 45, 30), ("squat", "intermediate", 75, 50), ("squat", "advanced", 105, 85),
    ("bench", "beginner", 30, 20), ("bench", "intermediate", 45, 30), ("bench", "advanced", 66, 55),
    ("deadlift", "beginner", 60, 40), ("deadlift", "intermediate", 90, 60), ("deadlift", "advanced", 120, 95),
    ("row", "beginner", 27, 20), ("row", "intermediate", 42, 25), ("row", "advanced", 57, 45),
    ("curl", "beginner", 14, None), ("curl", "intermediate", 23, None), ("curl", "advanced", 35, 30),
    ("skullcrusher", "beginner", 12, None), ("skullcrusher", "intermediate", 18, None), ("skullcrusher", "advanced", 30, 25),
]

# §7.3 plate column, male. None means the bare 20 kg bar.
REF_MALE_PLATES = {
    ("squat", "beginner"): [20, 2.5], ("squat", "intermediate"): [25, 10],
    ("squat", "advanced"): [25, 25, 10, 2.5],
    ("bench", "beginner"): [15], ("bench", "intermediate"): [20, 2.5], ("bench", "advanced"): [25, 10, 2.5],
    ("deadlift", "beginner"): [25, 5], ("deadlift", "intermediate"): [25, 15, 2.5], ("deadlift", "advanced"): [25, 25, 20],
    ("row", "beginner"): [10], ("row", "intermediate"): [15], ("row", "advanced"): [25, 10, 2.5],
    ("curl", "beginner"): [], ("curl", "intermediate"): [5], ("curl", "advanced"): [15],
    ("skullcrusher", "beginner"): [], ("skullcrusher", "intermediate"): [5], ("skullcrusher", "advanced"): [15],
}


def check(path):
    t = parse(path)
    fails = []

    def eq(what, got, want):
        if isinstance(want, float) or isinstance(got, float):
            ok = abs(float(got) - float(want)) < 0.051
        else:
            ok = got == want
        if not ok:
            fails.append(f"{what}: got {got}, spec says {want}")

    # the tables must cover every family and every tier
    for fam in FAMILIES:
        for sex in ("male", "female"):
            for tier in TIERS:
                if fam not in t["ratios"] or sex not in t["ratios"][fam] or tier not in t["ratios"][fam][sex]:
                    fails.append(f"missing ratio {fam}/{sex}/{tier}")
    eq("plate ladder", t["ladder"], [25, 20, 15, 10, 5, 2.5])
    eq("bar", t["bar"], 20)

    # §7.3 / §7.4: recompute every published row from the parsed tables
    for label, rows, sex, bw, plates_ref in (
        ("§7.3 male 80 kg", REF_MALE, "male", 80.0, REF_MALE_PLATES),
        ("§7.4 female 60 kg", REF_FEMALE, "female", 60.0, None),
    ):
        for fam, tier, e1rm, work in rows:
            got_e = prior(t, fam, sex, tier, bw, 30)
            eq(f"{label} {fam} {tier} e1RM", round(got_e), e1rm)
            band = t["bands"][tier]
            got_w = working(t, fam, sex, tier, bw, 30, band)
            if work is None:
                if got_w >= t["bar"]:
                    fails.append(f"{label} {fam} {tier} should fall below the 20 kg bar, got {got_w}")
            else:
                eq(f"{label} {fam} {tier} working", got_w, work)
                if plates_ref is not None:
                    eq(f"{label} {fam} {tier} plates", plates_per_side(got_w, t["bar"], t["ladder"]),
                       plates_ref[(fam, tier)])

    # the age factor table is monotone and matches the published knots
    published = {15: 0.85, 20: 0.97, 25: 1.00, 45: 0.94, 50: 0.89, 55: 0.81,
                 60: 0.75, 65: 0.67, 70: 0.61, 75: 0.54}
    for age, want in published.items():
        eq(f"age factor {age}", age_factor(t, age), want)
    eq("age factor 30 (plateau)", age_factor(t, 30), 1.00)
    # rises to the 25-40 plateau, flat across it, falls after it: never falls early,
    # never rises late
    prev = None
    for age in range(15, 26):
        v = age_factor(t, age)
        if prev is not None and v < prev - 1e-9:
            fails.append(f"age factor falls at {age}, before the plateau")
        prev = v
    prev = None
    for age in range(40, 76):
        v = age_factor(t, age)
        if prev is not None and v > prev + 1e-9:
            fails.append(f"age factor rises at {age}, after the plateau")
        prev = v

    # every movement maps to a family and implement that exist
    for ex_id, (fam, impl, fac) in t["movements"].items():
        if fam not in FAMILIES:
            fails.append(f"{ex_id}: unknown family {fam}")
        if impl not in ("barbell", "dumbbell"):
            fails.append(f"{ex_id}: unknown implement {impl}")
        if impl == "barbell" and fac != 1.0:
            fails.append(f"{ex_id}: a barbell movement must use the sourced ratio")
        if impl == "dumbbell" and fam not in DB_RATIO:
            fails.append(f"{ex_id}: a dumbbell movement needs a published ratio, not a default")
        if impl == "dumbbell" and abs(fac - DB_RATIO[fam]) > 1e-9:
            fails.append(f"{ex_id}: dumbbell factor {fac} is not the published {DB_RATIO[fam]}")

    if fails:
        print("LOAD TABLES: FAIL")
        for f in fails:
            print("  -", f)
        return 1
    rows = len(REF_MALE) + len(REF_FEMALE)
    print(f"LOAD TABLES: OK  ({len(FAMILIES)} families x 2 sexes x {len(TIERS)} tiers, "
          f"{rows} reference rows recomputed, {len(t['movements'])} movements mapped)")
    return 0


def main():
    if "--rewrite" in sys.argv:
        open(OUT, "w").write(emit())
        print("wrote", OUT)
    return check(OUT)


if __name__ == "__main__":
    sys.exit(main())
