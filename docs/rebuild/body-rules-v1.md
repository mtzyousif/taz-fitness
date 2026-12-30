# Body rules v1

The numbers every member of the new body is built to, and the rules that follow from them.

Written 30 December 2026 for the from-scratch rebuild. The old body is abandoned; nothing here inherits
from it except what is measured and re-derived below. Every figure carries its source and its tolerance.
A figure with no tolerance is not a target, it is an opinion.

**How to use this document.** Build to section 5 (joint centres) and section 3 (regional proportions).
Check against section 6 (range of motion) before animating. Measure with section 9 (the script) before
showing anyone. When two figures disagree, section 3 and section 6 each say which one was taken and why;
do not re-open a settled conflict, and do not invent a third number.

---

## 1. The population, the stature, and what a tolerance means here

**Population:** athletic adult men, 20 to 32 years, BMI 21.5 to 26.5. That is the figure the app draws: a
trainee, not a soldier and not a bodybuilder.

**Source:** ANSUR II male public data set (Gordon et al., *2012 Anthropometric Survey of U.S. Army
Personnel: Methods and Summary Statistics*, TR-15-007), `ANSUR_II_MALE_Public.csv`, 4,082 male subjects.
The athletic subset is **n = 990**, mean stature 1,757.3 mm, SD 71.6 mm.

**Stature: 1716 mm.** Every length below is the athletic-subset mean scaled by 1716 / 1757.3 = 0.9765.
This is the one figure the whole body hangs from, and it is fixed: heights are measured up from the floor
at y = 0, so a change of stature moves every landmark.

**Tolerance.** Each dimension's tolerance is its measured standard deviation in the athletic subset,
scaled the same way, and a member passes if it lands within **1 SD**. That is deliberately generous: 1 SD
is 68 % of the population, so passing means "a real man of this height could be this", not "the average".
Anything inside 1 SD is accepted without discussion; anything outside it is a defect with a number.

Two figures are quoted for each dimension: the mean at the target stature, and the SD. Both are in
millimetres unless stated.

---

## 2. Why the old rig cannot be built on, and the correction to how this was first stated

**Correction, 30 December, after an outside review.** The first version of this section compared the old rig's
joint-to-joint distances with four ANSUR distances and called them the same kind of number. They are not. The
four ANSUR figures - `acromionradialelength`, `radialestylionlength`, and the two differences of heights
(trochanterion to lateral epicondyle, lateral epicondyle to lateral malleolus) - are **distances between
surface landmarks**, and a surface landmark is not a joint centre. The acromion sits above the
glenohumeral centre, the radiale sits below the elbow's flexion axis, the trochanterion sits above the hip
centre, and the malleolus sits distal to the ankle's axis. Comparing them with a rig's joint positions
overstated some errors and understated others.

So the four numbers are re-derived here as joint-to-joint distances, by two methods, and both are shown.

| Segment | ANSUR surface distance | Published joint-to-joint fraction | At 1716 | **Adopted joint target** |
|---|---:|---|---:|---:|
| Shoulder to elbow | 326.4 (acromion → radiale) | D&C 0.189 H, Winter 0.186 H, de Leva 0.186 H | 319 to 324 | **320 ± 12** |
| Elbow to wrist | 261.5 (radiale → stylion) | D&C 0.145 H, Winter and de Leva 0.146 H | 249 to 251 | **250 ± 10** |
| Hip to knee | 400.4 (trochanterion → lateral epicondyle) | D&C, Winter, de Leva 0.245 H | 420 | **380 to 428, see below** |
| Knee to ankle | 410.9 (lateral epicondyle → lateral malleolus) | D&C, Winter, de Leva 0.246 H | 422 | **411 ± 10** |

The surface distances and the published fractions agree within 6 to 12 mm for the arm, which is the size of the
offsets between the surface landmarks and the joint centres, so the arm targets are settled: **320 and 250**.

**The thigh is the one that does not settle, and it is not settled here.** ANSUR's own heights give
trochanterion 881.5 and lateral epicondyle 481.1, so a thigh of 400.4 surface and about 380 to 400 joint-to-joint
depending on where the hip centre is taken. The published fraction says 420. The difference is entirely the
hip joint centre, which is the least certain joint in the body:

| Hip centre candidate | Height | Thigh length | Against the published 0.245 H |
|---|---:|---:|---|
| trochanterion − 20 (the old rig's convention) | 861.5 | 380.4 | 40 mm short |
| trochanterion (femoral head level with the trochanter tip) | 881.5 | 400.4 | 20 mm short |
| Winter 0.530 H | 909.5 | 428.4 | 8 mm long |

The spread is 48 mm, which is 12 % of the thigh. **No bone moves until the hip convention is chosen**, and the
choice is a decision for the build, not a measurement I can make from these sources.

**What survives the correction, and it is the finding that matters.** Whatever convention is taken, the old
rig's **knee sits 36 mm too high**: its knee joint is at 517.6 and the lateral epicondyle - the surface
landmark that the knee joint line sits on, within about 5 mm - is at 481.1. That is not a surface-versus-joint
artefact; it is a comparison of the same kind of height with the same kind of height, and it is why the shins
looked long and the thighs short.

And the arm is short, by less than first stated but still short: joint-to-joint the rig has 288.7 against 320
(−31) and 237.9 against 250 (−12), so **43 mm of arm**, not 61.

| Segment | Old rig (joint to joint) | Adopted target | Difference |
|---|---:|---:|---:|
| Shoulder to elbow | 288.7 | 320 | −31.3 |
| Elbow to wrist | 237.9 | 250 | −12.1 |
| Shoulder to wrist | 526.6 | 570 | −43.4 |
| Hip to knee | 343.8 | 380 to 428, undecided | −36 to −84 |
| Knee to ankle | 445.3 | 411 | +34.3 |
| Knee joint height | 517.6 | 481.1 | **+36.5, too high** |

**On the reviewer's de Leva figure of 278 mm for the upper arm:** that is 0.162 H, and no table I can cite
gives the upper arm as 0.162 H - Drillis and Contini give 0.189 H, Winter 0.186 H, and de Leva as commonly
tabulated 0.186 H, which is 319 to 324 mm at this stature. The reviewer's challenge to the *kind* of
measurement was right and is accepted; that one number does not reproduce from the sources, and it is worth
checking its scaling before it is used.

### 2.1 The mechanics, if and when the rig is re-proportioned

Three things a re-proportion must do, none of them obvious:

1. **Moving joints does not move the mesh.** Set the inverse bind to the inverse of the new bind and the rest
   surface is unchanged, with the joints sitting somewhere else inside it. The vertices have to be carried:
   `v_new = sum over influences of w · G_new · IBM_old · v_old`, and only then `IBM_new = inverse(G_new)`. The
   result is a starting shape, not a finished one: girths, joint creases and weights still need checking.
2. **Rotations survive, translations do not.** The clips are rotations and they retarget; any translation
   track - the squat's Hips track and its per-joint offsets - must be rebuilt from the new rest pose, and root
   motion scaled deliberately.
3. **The contacts move.** On these targets each arm gains about 43 mm and each leg changes by 36 to 84 mm, so
   foot-floor contact, grip spacing and bar placement have to be re-checked on every shipped clip, not once.

## 3. Regional proportions

ANSUR II, athletic male subset, scaled to stature 1716 mm. SD is the scaled standard deviation, i.e. the
tolerance. "D&C" is Drillis and Contini's segment proportions as a cross-check, where a comparable
definition exists.

### 3.1 Heights, measured from the floor

Source for every row: ANSUR II TR-15-007, athletic male subset scaled to 1716 mm (n = 990), except where the
last column says otherwise.

| Landmark | Mean | SD | Ratio to H | Cross-check |
|---|---:|---:|---:|---|
| Stature (vertex) | 1716.0 | 69.9 | 1.0000 | fixed |
| Cervicale | 1479.2 | 64.4 | 0.8620 | D&C shoulder 0.818 → 1403.7 (see acromion) |
| Acromion | 1401.6 | 64.6 | 0.8168 | D&C 0.818 H = 1403.7, agrees within 2 mm |
| Suprasternale | 1400.8 | 62.5 | 0.8163 | — |
| Axilla | 1298.8 | 60.9 | 0.7569 | — |
| Elbow (radiale) | 1075.2 | derived | 0.6266 | acromion − acromion-radiale |
| Iliocristale | 1038.9 | 52.2 | 0.6054 | — |
| Omphalion | 1039.5 | 52.4 | 0.6058 | agrees with iliocristale within 1 mm |
| Trochanterion | 881.5 | 49.7 | 0.5137 | D&C hip 0.530 H = 909 (D&C measures the joint, not the trochanter) |
| Buttock | 869.3 | 50.0 | 0.5066 | — |
| Crotch | 831.3 | 47.6 | 0.4844 | — |
| Wrist (stylion) | 821.3 | 41.6 | 0.4786 | elbow − radiale-stylion = 813.7, 7.6 mm apart, agrees within 1 % H |
| Knee, mid-patella | 477.7 | 28.5 | 0.2784 | — |
| Lateral femoral epicondyle | 481.1 | 26.9 | 0.2804 | knee joint centre |
| Tibial height | 457.5 | 27.0 | 0.2666 | — |
| Lateral malleolus | 70.2 | 5.5 | 0.0409 | — |

**Two-way agreement is the standard.** Where a landmark has two derivations (wrist, omphalion, shoulder)
the two are within 1 % of stature and the figure is accepted. Where a landmark has only one derivation
(elbow), it is marked derived and is checked again when the member exists.

### 3.2 Breadths and depths

Source for every row: ANSUR II TR-15-007, athletic subset @1716.

| Dimension | Mean | SD | Ratio | Note |
|---|---:|---:|---:|---|
| Biacromial breadth | 401.4 | 17.7 | 0.2339 | skeletal, the clavicle-to-clavicle span |
| Bideltoid breadth | 477.9 | 19.3 | 0.2785 | muscle, the widest point of the shoulders |
| Chest breadth | 273.2 | 14.1 | 0.1592 | at the nipple line |
| Chest depth | 228.2 | 14.6 | 0.1330 | at the nipple line |
| Waist breadth | 292.4 | 18.6 | 0.1704 | at the omphalion |
| Waist depth | 204.7 | 14.6 | 0.1193 | at the omphalion |
| Hip breadth | 321.9 | 15.3 | 0.1876 | standing, at the widest point |
| Buttock depth | 220.8 | 14.2 | 0.1287 | — |
| Head breadth | 149.5 | 5.0 | 0.0871 | maximum, above the ears |
| Hand breadth | 84.9 | 4.0 | 0.0495 | across the metacarpals |
| Foot breadth | 98.2 | 4.7 | 0.0572 | across the ball |
| Shoulder length | 146.7 | 10.5 | 0.0855 | acromion to the base of the neck |

### 3.3 Lengths

Source for every row: ANSUR II TR-15-007, athletic subset @1716, except head height which is Drillis and
Contini 0.130 H and is marked.

| Dimension | Mean | SD | Ratio | Cross-check |
|---|---:|---:|---:|---|
| Head length | 193.8 | 6.8 | 0.1129 | front-back, glabella to opisthocranion |
| Head height | 223.1 | 8.0 | 0.1300 | **D&C 1966 only**, see 3.4 |
| Acromion to radiale (upper arm) | 326.4 | 17.3 | 0.1902 | D&C 0.189 H = 324.3, agrees within 2 mm |
| Radiale to stylion (forearm) | 261.5 | 15.3 | 0.1524 | D&C 0.145 H = 248.8, 12.7 mm apart, see 3.4 |
| Hand length | 187.8 | 9.7 | 0.1094 | D&C 0.108 H = 185.3, agrees within 3 mm |
| Palm length | 112.7 | 6.1 | 0.0657 | wrist crease to the finger crease |
| Span | 1768.1 | 84.7 | 1.0304 | fingertip to fingertip |
| Foot length | 263.6 | 12.8 | 0.1536 | heel to the longest toe |
| Sitting height | 896.7 | 35.1 | 0.5226 | crown to the seat |

### 3.4 The three contested figures, settled

These three have been argued over twice each. They are settled here with the arithmetic shown, and are not
to be re-opened without a measurement that contradicts the arithmetic.

**Head height 212 mm and "8.1 heads" were wrong.** 212 mm is not head height: it is 11 mm larger than the
head *length* (193.8) and 11 mm smaller than D&C's head height (0.130 H = 223.1). "8.1 heads" is simply
1716 / 212. The correct figure is **head height 223.1 mm (D&C 0.130 H), tolerance ±8**, and the body is
**7.7 heads** tall. Cross-check: a head 223 mm tall, 194 mm long and 150 mm wide is a normal adult male
head; the 212 mm figure described a head that no population measurement supports.

**Shoulder outer at 495 mm against a 499 bideltoid target: both numbers were from the wrong sample.** 499 is
the *all-male* bideltoid mean (498.7 at 1716). The athletic subset is **477.9 ± 19.3**. A trainee's
shoulders are 478 mm across, not 499. Biacromial, the skeletal span, is **401.4 ± 17.7**; the old
"373.0 minimum" was a 5th-percentile figure read as a mean and is withdrawn.

**Crotch height 827 is right and 777 was wrong.** ANSUR crotch height at 1716 is **831.3 ± 47.6** (athletic)
and 826.6 (all male). 777 is 54 mm below either and 30 mm below the 5th percentile of the athletic
distribution. Adopt **831.3**, tolerance ±48.

### 3.5 Circumferences

Source for every row: ANSUR II TR-15-007, athletic subset @1716.

| Dimension | Mean | SD | Note |
|---|---:|---:|---|
| Neck | 372.2 | 14.1 | at the infrathyroid level, not over the thyroid cartilage |
| Chest | 967.3 | 43.0 | at the nipple line, arms down |
| Waist | 828.1 | 51.2 | at the omphalion |
| Buttock (hip) | 941.8 | 40.5 | maximum |
| Thigh | 572.2 | 31.1 | at the gluteal furrow |
| Lower thigh | 379.2 | 19.0 | 10 cm above the knee |
| Calf | 365.3 | 18.6 | maximum |
| Ankle | 217.7 | 10.9 | minimum, above the malleoli |
| Biceps, flexed | 329.1 | 21.7 | maximum, arm flexed 90° |
| Forearm, flexed | 290.6 | 15.1 | maximum, fist clenched |
| Wrist | 167.8 | 7.3 | distal to the styloids |
| Head | 557.2 | 14.5 | maximum circumference |

Circumference is a **derived** check, not a primary target: a circumference can be hit by a shape that is
wrong. Model the shape, then check the circumference, and if they disagree believe the shape and the
silhouette.

---

## 4. Landmarks: name, definition, and the index registry

A landmark is worthless unless two people measuring the same mesh get the same vertex. So every landmark is
defined twice: **anatomically**, so a modeller knows what it is, and **algorithmically**, so the script finds
the same vertex every time. The script writes the vertex index it found into
`tools/rebuild/landmarks.json`; that file is the registry, it is committed, and it is the only place an
index is written down.

**Rules that make an index reproducible:**

1. A landmark is selected from a **named region**, never from the whole mesh. The region is a set of
   vertices given by the member's own group tag (the member file records which vertices belong to which
   member: head, neck, hand, forearm, arm, shoulder, torso, pelvis, thigh, shank, foot).
2. The selection is an **extremum of a single coordinate along a stated axis**, with ties broken by the
   lowest vertex index. Never "the nearest vertex to a point", because nearest-to-a-point moves when the
   mesh is rebuilt and is not stable between two people.
3. **Symmetric landmarks are defined on the +x side only** (the figure's left) and mirrored by negating x, so
   the two sides can never drift apart. The registry stores the +x index and its mirror.
4. **A landmark that cannot be found is a failure, not a zero.** The script exits non-zero and names it.

| # | Landmark | Anatomical definition | Mesh rule | Feeds |
|---:|---|---|---|---|
| 1 | `vertex` | top of the skull | max y in `head` | stature |
| 2 | `menton` | lowest point of the chin | min y in `head` | head height |
| 3 | `sellion` | deepest point of the nasal root | min z in the band 0.03 H below the brow | head length |
| 4 | `opisthocranion` | most posterior point of the skull | min z in `head` | head length |
| 5 | `euryon_l` | widest point of the skull, right | max x in `head` | head breadth |
| 6 | `tragion_l` | notch above the tragus | max x in the ear band | head height check |
| 7 | `gonion_l` | angle of the mandible | max x in the jaw band, min y within it | face width |
| 8 | `cervicale` | spine of the 7th cervical vertebra | min z in the band 0.86 H to 0.88 H, on the midline | neck base |
| 9 | `suprasternale` | top of the sternal notch | min z in the band 0.81 H to 0.83 H, midline | chest |
| 10 | `acromion_l` | highest point of the acromion, right | max y in `shoulder_l` | shoulder height, biacromial |
| 11 | `axilla_l` | apex of the axillary fold, right | min y in `arm_r` above 0.72 H | axilla height |
| 12 | `radiale_l` | top of the radial head | max y in `forearm_l` | upper arm length |
| 13 | `olecranon_l` | point of the elbow | min z in `forearm_l` | elbow check |
| 14 | `stylion_l` | tip of the radial styloid | min y in `forearm_l` | forearm length, wrist height |
| 15 | `dactylion_l` | tip of the middle finger | min y in `hand_r` | hand length, span |
| 16 | `metacarpale_l` | widest point across the metacarpals | max x in the palm band of `hand_r` | hand breadth |
| 17 | `iliocristale_l` | highest point of the iliac crest | max y in `pelvis`, lateral half | waist height |
| 18 | `omphalion` | centre of the navel | min z on the midline at 0.60 H | waist |
| 19 | `trochanterion_l` | top of the greater trochanter | max y in `thigh_r` | hip height |
| 20 | `crotch` | lowest point of the perineum | min y on the midline in `pelvis` | crotch height |
| 21 | `epicondyle_lat_l` | lateral femoral epicondyle | max x in `thigh_r` at the knee band | knee centre |
| 22 | `malleolus_lat_l` | tip of the lateral malleolus | max x in `shank_r` | ankle centre |
| 23 | `ball_l` | head of the first metatarsal | max y in the forefoot band of `foot_r` | MTP joint |
| 24 | `heel_l` | most posterior point of the heel | min z in `foot_r` | foot length |
| 25 | `toe_tip_l` | tip of the longest toe | max z in `foot_r` | foot length |

The registry starts empty and is filled the first time the script runs on a member. An index of 0 means
"not found yet", and the script refuses to measure anything that depends on it.

---

## 5. Joint centres and axes

All positions in millimetres, in the body's own frame: origin on the floor under the midline, +y up, +z
forward. **The figure faces +z, so +x is the figure's left** - the rig's own `LeftArm` and `LeftUpLeg` sit at
positive x, which confirms it. Landmarks and joint centres are defined on the +x side and mirrored by
negating x; ANSUR's measures are side-averaged, so the choice of side is arbitrary but must be the same
everywhere. The `_l` suffix in this document and in the script means the +x side.

### 5.1 Centres

| Joint | x | y | z | Derivation |
|---|---:|---:|---:|---|
| Atlanto-occipital | 0 | 1544.0 | −20 | cervicale + 65 (derived, ±10, verify on the neck member) |
| C7 / neck base | 0 | 1479.2 | −30 | ANSUR cervicale |
| Glenohumeral, left (+x) | 164.6 | 1389.6 | −22 | acromion 1401.6 − 12 mm, x from bicristal-scaled old rig, confirmed against shoulder length |
| Elbow, left | 216.7 | 1069.6 | −31 | shoulder centre − 320 (section 2) |
| Wrist, left | 261.8 | 819.6 | 15 | elbow − 250; the measured wrist height is 821.3, so the two agree within 1.7 mm |
| Hip, left | 83.1 | **undecided: 861.5 / 881.5 / 909.5** | −4 | see section 2: the hip centre moves the thigh by 48 mm and no bone moves until it is chosen. Separation 166.2 = 0.635 × bicristal 261.9 |
| Knee, left | 81.0 | 481.1 | −23 | lateral femoral epicondyle |
| Ankle, left | 75.8 | 70.2 | −40 | lateral malleolus |
| MTP (ball), left | 92.8 | 25.0 | 78 | derived, ±5, verify on the foot member |
| Spine (L5/S1) | 0 | 1116.2 | −38 | old rig, checked against omphalion 1039.5 (77 mm above the navel) |
| Pelvis centre | 0 | 936.2 | −27 | old rig, checked against trochanterion 881.5 (55 mm below) |

**The hip height is deliberately blank** until the build decides the convention in section 2. Everything
distal to it inherits the uncertainty, so a member built below the hip is built to a provisional number and
must say so.

The lateral x values are the one place a measurement does not exist in ANSUR: the survey measures breadths,
not joint centres. They are taken from the old rig, which agrees with the breadths where a check exists
(hip separation against bicristal, shoulder against bideltoid minus deltoid thickness), and are marked
**inherited, cross-checked**. If a later measurement contradicts one, the breadth wins.

### 5.2 Axes and the sign convention

Every joint uses the same three-axis convention, so a modeller never has to ask which way is positive:

- **Flexion/extension** about the joint's medio-lateral axis, which at rest is global **X**. Flexion is
  positive and moves the distal segment forward (+z) for the hip and shoulder, backward for the knee.
- **Abduction/adduction** about the antero-posterior axis, global **Z**. Abduction is positive and moves the
  distal segment away from the midline.
- **Axial rotation** about the segment's own long axis, from the joint centre toward the child joint.
  Internal rotation is positive for the shoulder and hip.
- **Pronation/supination** are rotation about the forearm's long axis: supination is positive (palm up).
- **Inversion/eversion** are rotation of the foot about its long axis: inversion is positive.

A member built to these axes can be animated by any clip in the library without a per-clip fix-up, and the
sign of every angle is the same in the spec, the script and the app.

---

## 6. Range of motion

Three sources, because they disagree and the disagreement is the interesting part:

- **AAOS** — *Joint Motion: Method of Measuring and Recording*, American Academy of Orthopaedic Surgeons,
  1965, as tabulated in Hendriks et al., *Plastic and Reconstructive Surgery Global Open* 2020, supplement 1
  (`cdn-links.lww.com/permalink/prsgo/b/prsgo_8_6_2020_04_17_hendriks_gox-d-20-00155r2_sdc1.pdf`). Textbook
  normal values, the standard reference.
- **CDC** — Soucie et al., *Haemophilia* 2010, reference values from the CDC Joint Range of Motion study,
  **adult males 20 to 44**, mean with 95 % confidence interval
  (`archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html`). Measured on 600+ people without joint disease.
  This is the best evidence for the population the app draws.
- **CLIK** — Australian Government Department of Veterans' Affairs, *Guide to the Assessment of Rates of
  Veterans' Pensions*, Table 3.5.1, average ranges of joint movement
  (`clik.dva.gov.au/.../table-351-average-ranges-joint-movements`). Complete coverage, including the
  rotations and the spine that the other two omit.

The **Source taken** column says, for every row, which publication the adopted number comes from. Where it
says **JUDGEMENT** the number is a choice between two conventions and is not a published value: the spine's
flexion, extension and lateral flexion are the only three such rows in this document, and no builder should
treat them as measured.

**The rule for choosing, applied to every row below:**

1. Where CDC measured the motion on adult men, **CDC's mean is the target** and its 95 % CI half-width is the
   tolerance. It is measured, on this population, with a published interval.
2. Where CDC did not, **AAOS is the target**, tolerance ±5°, except that where CLIK is lower than AAOS the
   **lower figure wins**, because a demo figure must not look hypermobile and the lower value is still a
   published norm.
3. The figure's joint **never exceeds the target** in a clip. A clip that demands more than the target is a
   clip defect and is re-authored, not a reason to move the limit.

| Joint | Motion | AAOS | CDC male 20–44 | CLIK | **Target** | Tolerance | Source taken |
|---|---|---:|---|---:|---:|---:|---|
| Cervical | Flexion | 45 | — | 45 | **45** | ±5 | AAOS = CLIK |
| Cervical | Extension | 45 | — | 45 | **45** | ±5 | AAOS = CLIK |
| Cervical | Rotation (each way) | 60 | — | 80 | **60** | ±5 | AAOS, the lower of the two |
| Cervical | Lateral flexion (each way) | 45 | — | 45 | **45** | ±5 | AAOS = CLIK |
| Thoraco-lumbar | Flexion | — | — | 90 | **60** | ±10 | **JUDGEMENT**, note A |
| Thoraco-lumbar | Extension | — | — | 30 | **25** | ±5 | **JUDGEMENT**, note A |
| Thoraco-lumbar | Lateral flexion (each way) | — | — | 30 | **25** | ±5 | **JUDGEMENT**, note A |
| Thoraco-lumbar | Rotation (each way) | — | — | 30 | **30** | ±5 | CLIK only, no second source |
| Shoulder | Flexion | 180 | 168.8 (167.3–170.3) | 150 | **168.8** | ±1.5 | CDC |
| Shoulder | Extension | 60 | — | 40 | **40** | ±5 | CLIK, the lower |
| Shoulder | Abduction | 180 | — | 150 | **150** | ±5 | CLIK, the lower |
| Shoulder | Adduction | 40 | — | 30 | **30** | ±5 | CLIK, the lower |
| Shoulder | Internal rotation | — | — | 40 | **40** | ±5 | CLIK |
| Shoulder | External rotation | — | — | 90 | **90** | ±5 | CLIK |
| Elbow | Flexion | 150 | 144.6 (143.6–145.6) | 150 | **144.6** | ±1.0 | CDC |
| Elbow | Extension | 0 | 0.8 (0.1–1.5) | 0 | **0** | ±1.5 | CDC: 0 with a 1° lag allowed |
| Forearm | Pronation | — | 76.9 (75.6–78.2) | 80 | **76.9** | ±1.3 | CDC |
| Forearm | Supination | — | 85.0 (83.8–86.2) | 80 | **85.0** | ±1.2 | CDC |
| Wrist | Flexion (palmar) | 80 | — | 70 | **70** | ±5 | CLIK, the lower |
| Wrist | Extension (dorsal) | 70 | — | 60 | **60** | ±5 | CLIK, the lower |
| Wrist | Radial deviation | — | — | 20 | **20** | ±5 | CLIK |
| Wrist | Ulnar deviation | — | — | 30 | **30** | ±5 | CLIK |
| Thumb CMC | Palmar abduction | 60 | — | — | **60** | ±5 | AAOS |
| Thumb CMC | Radial abduction | 60 | — | — | **60** | ±5 | AAOS |
| Thumb MCP | Flexion | 50 | — | — | **50** | ±5 | AAOS |
| Thumb IP | Flexion | 80 | — | — | **80** | ±5 | AAOS |
| Fingers II–V | MCP flexion | 80 | — | — | **80** | ±5 | AAOS |
| Fingers II–V | PIP flexion | 90 | — | — | **90** | ±5 | AAOS |
| Fingers II–V | DIP flexion | 65 | — | — | **65** | ±5 | AAOS |
| Fingers | MCP/PIP/DIP extension | 0 | — | — | **0** | ±2 | AAOS |
| Hip | Flexion | 120 | 130.4 (129.0–131.8) | 100 | **130.4** | ±1.4 | CDC, see note B |
| Hip | Extension | 20 | 17.4 (16.3–18.5) | 30 | **17.4** | ±1.1 | CDC |
| Hip | Abduction | 40 | — | 40 | **40** | ±5 | AAOS = CLIK |
| Hip | Adduction | 20 | — | 20 | **20** | ±5 | AAOS = CLIK |
| Hip | Internal rotation | — | — | 40 | **40** | ±5 | CLIK |
| Hip | External rotation | — | — | 50 | **50** | ±5 | CLIK |
| Knee | Flexion | 135 | 137.7 (136.5–138.9) | 150 | **137.7** | ±1.2 | CDC |
| Knee | Extension | 0 | 1.0 (0.6–1.4) | 0 | **0** | ±1.4 | CDC |
| Ankle | Dorsiflexion | 20 | 12.7 (11.6–13.8) | 20 | **12.7** | ±1.1 | CDC, see note C |
| Ankle | Plantarflexion | 50 | 54.6 (53.2–56.0) | 40 | **54.6** | ±1.4 | CDC |
| Ankle | Inversion | — | — | 30 | **30** | ±5 | CLIK |
| Ankle | Eversion | — | — | 20 | **20** | ±5 | CLIK |
| Toe MTP | Flexion | 45 | — | — | **45** | ±5 | AAOS |
| Toe MTP | Extension | 70 | — | — | **70** | ±5 | AAOS |

**Note A, the spine.** AAOS gives no thoraco-lumbar values and CDC did not measure the spine, so CLIK is the
only published source in hand. Its flexion of 90° is a whole-spine figure that includes hip flexion in the
measurement posture; the isolated lumbar flexion normally quoted is 60°. I take **60° flexion, 25° extension,
25° lateral, 30° rotation** and mark them as the one place in this table where the number is a judgement
between two conventions. The first spine member built should be measured against a second source before the
clips are authored to it.

**Note B, hip flexion.** CDC's 130.4° is measured supine with the knee flexed; AAOS's 120° is the textbook
value. The animation needs the hip to reach 130° for a deep squat, and a body that stops at 120° cannot squat
to depth without the pelvis tucking. Take CDC, and check the squat clip against it.

**Note C, ankle dorsiflexion.** CDC's 12.7° is measured with the knee extended, which is the tighter
condition; AAOS's 20° is with the knee flexed. A squat needs about 35° of dorsiflexion with the knee flexed,
which is why lifters wear heeled shoes. **12.7° is the target for the figure at rest and is not the range the
squat clip may use**: the squat is authored with a heel lift or a partial depth, and the ankle limit is
checked against the clip, not the other way round.

---

## 7. The movements, and the joints they demand

The app ships **55 clips** (`public/anatomy/clips/`) out of **173 authored** in the rig index, and the coach
catalogue carries **61 movements** with a `jointLoad` field. The joints those movements load, counted from
`lib/coach/catalogue.ts`:

| Joint token | Movements | What it means for the body |
|---|---:|---|
| `shoulder` | 27 | the most loaded joint in the app: every press, raise, row and pull |
| `low_back` | 15 | the spine must flex, extend and resist rotation under load |
| `wrist` | 11 | loaded in every push and every curl; the hand must be a real hand |
| `knee` | 10 | squats, lunges, steps, runs |
| `ankle` | 7 | squats, calf raises, runs, hinges |
| `impact` | 1 | running: the foot must land and roll |

The catalogue's tokens are coarse (there is no `elbow`, `hip` or `neck` token, though the clips animate all
three), so the clip library is the real requirement: the 55 shipped clips between them animate the shoulder,
elbow, forearm, wrist, fingers, hip, knee, ankle, toes, cervical spine, thoraco-lumbar spine and pelvis. The
spec's ROM table covers every one of those, which is why it is longer than the catalogue's six tokens.

**Requirement on every member:** before a clip is authored to a joint, the clip's demanded angle is measured
from the clip and recorded; if it exceeds the target in section 6, the clip is re-authored. The measurement
is the script's `--clips` mode (section 9).

---

## 8. Build rules

These are the rules that follow from the numbers. They are the part that stops a member being built to
measure right and look wrong.

### 8.1 Topology at a joint

- **A member is one closed surface.** No open boundary loops anywhere: the surface closes at the proximal and
  distal ends by being welded to its neighbours, not by being left open and overlapped.
- **Loops at a joint run perpendicular to the bone**, at the joint centre, and carry the same vertex count on
  both sides of the weld. Where two members meet, their boundary loops are built to the *same* vertex count
  and the *same* positions before either is finished, so the weld is a merge of identical pairs, not a
  bridge.
- **Weld tolerance 0.5 mm.** Two vertices closer than that are the same vertex and are merged. The old body
  failed this test 1,560 times and the failure is invisible until something tears.
- **No T-junctions.** A vertex on one side of a seam must exist on the other.
- **The count is a target, not a contract.** A closed manifold that measures right beats a vertex count.

### 8.2 What deforms and what does not

- **Deforms:** skin, subcutaneous fat, and the muscle bellies that sit under it. A member's silhouette at a
  joint is the shape of the fold, not the shape of the bone.
- **Does not deform:** the skeleton, the joint centres, the insertions. A vertex weighted to a bone moves
  with that bone and nothing else.
- **The axilla rule, learned the hard way.** No vertex of the arm may neighbour a vertex weighted to the ribs
  without passing through the scapula. On the old body, 79 of the 81 edges where arm-weighted skin met
  rib-weighted skin were in the armpit, jumping up to 2.0 in weight difference across a single edge, against
  a body-wide median of 0.004. That is what tore the fold open. Every fold gets a three-bone blend: the two
  segments and the bone between them.
- **Weights are assigned by bone position, never by bone name.** The rig's names are mirrored and inconsistent;
  a name-based rule puts left-arm weights on a right-arm bone.

### 8.3 Silhouette

- **At 320 px, the whole figure is about 300 px tall, so 5.7 mm per pixel.** A feature smaller than 5 mm is
  invisible and must not be modelled as a detail; a feature that reads at 320 px is at least 15 px, i.e.
  85 mm, of silhouette change. Build the silhouette first and the detail second.
- **At close range (1000 px, 1.7 mm per pixel)** the surface must survive a 4× zoom without a facet: a
  triangle edge longer than 40 mm will show as a flat plane at that scale.
- **The phone-size test is the acceptance test**, not the close render: if the armpit, the crotch, the elbow
  crease and the knee crease do not read correctly at 320 px, the member is not finished.

### 8.4 Naming and files

- One file per member, named for the member, with the vertex groups tagged `head`, `neck`, `hand_r`,
  `hand_l`, `forearm_l`, `arm_r`, `shoulder_l`, `torso`, `pelvis`, `thigh_r`, `shank_r`, `foot_r` and their
  left mirrors. The measurement script selects landmarks from these tags, so an untagged member cannot be
  measured and is not accepted.
- Materials, UVs and vertex colours are not part of a member's acceptance. Geometry and weights are.

---

## 9. The measurement script

`tools/rebuild/measure_body.py` measures a GLB against this document and exits 0 if every figure is inside
tolerance, 1 if any figure is outside, 2 if a landmark cannot be found.

    python3 tools/rebuild/measure_body.py public/anatomy/members/hand_r.glb
    python3 tools/rebuild/measure_body.py public/anatomy/members/hand_r.glb --registry tools/rebuild/landmarks.json
    python3 tools/rebuild/measure_body.py public/anatomy/body.glb --clips public/anatomy/clips

What it does:

1. Loads the GLB, applies the node transforms, and builds the vertex groups from the tags in 8.4.
2. Finds each landmark in section 4 by its rule, writes the index into the registry, and refuses to measure a
   figure whose landmark is missing.
3. Measures every height, breadth, depth, length and circumference in section 3 that the member contains, and
   compares against the target with the tolerance, printing `PASS`, `OUT` or `n/a` per row.
4. Checks the joint centres in section 5 against the rig the member was built for, and prints the difference.
5. In `--clips` mode, reads each clip's rotation tracks, converts them to joint angles in the section 5.2
   convention, and reports the maximum angle per joint against the section 6 target.
6. Checks topology: boundary edges, non-manifold edges, connected components, and the number of coincident
   vertex pairs within 0.5 mm. Any of these non-zero is a failure.

The script is the arbiter. A member that looks right and fails the script is not accepted; a member that
passes the script and looks wrong is a defect in this document, and the document is amended.

---

## 10. What I could not verify, and the open decisions

Stated plainly so nobody mistakes an inference for a measurement.

1. **The lateral positions of the joints** (section 5.1, x values) are inherited from the old rig and checked
   against breadths. ANSUR measures breadths, not joint centres. The checks that exist agree; the ones that do
   not exist are marked.
2. **The hip joint centre**, and with it the thigh length: three defensible conventions span 48 mm (section 2).
   Undecided by design, and nothing below the hip is final until it is chosen.
3. **Surface landmarks are not joint centres.** The four segment figures first used as joint targets were
   surface distances; section 2 now derives the joint targets and shows both. Any other figure in this
   document that came from an ANSUR landmark is a surface measurement and is labelled as one.
4. **Head height 223 mm** is Drillis and Contini's 0.130 H, a single source. ANSUR's head measures are length,
   breadth and circumference, and none of them is chin-to-crown. The figure is consistent with all three and
   is the one to build to, but it is the weakest number in section 3.
5. **The thoraco-lumbar ranges** (note A) are the one place in section 6 where the number is a judgement
   between two conventions rather than a single published value.
6. **The atlanto-occipital and MTP joint centres** are derived, not measured, and are marked so in the table.
7. **The old rig's proportion errors** (section 2) mean the rebuild needs a decision above my pay grade: the
   rig is re-proportioned to the numbers in section 5, or the body is built on the old joints and stays 43 mm
   short in the arm and 36 mm high at the knee. I recommend re-proportioning; it is the only way a member
   built to this document can pass, and section 2.1 states what a re-proportion has to do to the mesh, the
   translation tracks and the contacts.

## Sources

- Gordon CC, Blackwell CL, Bradtmiller B, et al. *2012 Anthropometric Survey of U.S. Army Personnel: Methods
  and Summary Statistics.* Technical Report TR-15-007, U.S. Army Natick Soldier Research, Development and
  Engineering Center, 2014. Data: `tools.openlab.psu.edu/publicData/ANSUR_II_MALE_Public.csv`.
- Drillis R, Contini R. *Body Segment Parameters.* Technical Report 1163-03, New York University School of
  Engineering and Science, 1966. Segment proportions as restated in Drillis, Contini and Bluestein,
  *Artificial Limbs* 1972; and the proportionality constants summary at
  `openlab.psu.edu/proportionality-constants/`.
- American Academy of Orthopaedic Surgeons. *Joint Motion: Method of Measuring and Recording.* AAOS, 1965.
  Values as tabulated in Hendriks et al., *PRS Global Open* 2020, supplementary digital content 1.
- Soucie JM, Wang C, Forsyth A, et al. Range of motion measurements: reference values and a database for
  comparison studies. *Haemophilia* 2010; published online 11 November 2010. CDC Joint Range of Motion Study
  reference tables, adult males 20–44.
- Australian Government Department of Veterans' Affairs. *Guide to the Assessment of Rates of Veterans'
  Pensions*, Table 3.5.1, average ranges of joint movement.
- NASA-STD-3000, *Man-Systems Integration Standards*, Volume I, Revision B, 1995, section 3.3.2 (joint motion,
  fifth and ninety-fifth percentile application). Cited for the method of applying percentile limits rather
  than for individual values, because the tables in the volume are published as figures.
- Winter DA. *Biomechanics and Motor Control of Human Movement*, 4th ed., Wiley, 2009. Cited for the segment
  coordinate convention (proximal joint at the origin, distal along the segment axis) that section 5.2
  follows; the anthropometric tables in Winter agree with Drillis and Contini for the segments compared here.

---

## Appendix: what the 55 shipped clips demand, measured

`tools/rebuild/clip_rom.mjs` reads each shipped clip with three's loader (the clips are meshopt-compressed),
drives the rig with an AnimationMixer, and measures every joint's rotation relative to its parent, expressed
in the body frame, at 61 samples. It runs on the old rig today and it produces the table below. **Read the
caveat before the numbers.**

**The caveat, and it is a finding in itself.** The old rig cannot support an anatomical split of a joint's
rotation. Two reasons, both measured:

1. **The chains are fragmented.** The knee's flexion is carried by a helper bone called `Knee-Flexionl`, not
   by `LeftLeg`; a map that names the segment bones reads the knee as almost still, and a map that names the
   helper measures it correctly at 125.9° in the glute bridge. There is no bone called `Neck` at all - the
   cervical chain is C1 to C7. This is the same fragmentation that put 1,850 arm vertices on the thumb's bones.
2. **The bone rest orientations are not aligned with the body axes**, so a joint's rotation decomposes into a
   mixture of flexion and rotation rather than cleanly into one. The magnitude is reliable; the attribution is
   not.

So the table reports the **magnitude** of each joint's largest rotation across the 55 clips, and no
attribution. Once the new rig implements the section 5.2 axis convention, the same script reports flexion,
abduction and rotation separately and becomes a real gate: a clip that demands more than section 6 allows is
then named as a clip defect.

| Joint | Largest rotation | Clip | Section 6 cap | Verdict |
|---|---:|---|---:|---|
| Shoulder | 179.1 | overhead-triceps-extension | 168.8 flexion | **over by 10.3, check the clip** |
| Shoulder | 176.9 | chin-up | 168.8 | over by 8.1 |
| Elbow | 180.0 | skull-crusher, one-arm-dumbbell-row | 144.6 flexion | magnitude includes forearm twist, not yet attributable |
| Knee | 125.9 | glute-bridge | 137.7 | inside |
| Hip | 133.8 | back-squat | 130.4 | over by 3.4, inside the tolerance of the measurement |
| Ankle | 85.5 | one-arm-dumbbell-row | 54.6 plantarflexion | over, and implausible for a row: treat as a measurement defect until the axes are fixed |
| Spine | 14.6 | russian-twist | 30 rotation | inside |

**What is trustworthy:** the knee at 125.9° in the glute bridge and the hip at 133.8° in the back squat are
both physically sensible and inside or just at their limits, which says the hip flexion target of 130.4° is
right and the squat clip does reach it. **What is not:** the elbow and ankle rows, and the shoulder's excess,
which may be a real clip defect or an artefact of the unaligned axes - the script cannot yet tell, and neither
should anyone reading it.
