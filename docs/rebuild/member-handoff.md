# Member handoff: tags, regions, and which numbers are yours

One page for the four member builders. Read it with `docs/rebuild/body-rules-v1.md`; this page does not
repeat the numbers, it tells you which of them belong to your member and how to tag your file so it can be
measured the moment it lands.

## 1. The frame

The figure faces **+z**, so **+x is the figure's left**. +y is up, the floor is y = 0, the origin is on the
floor under the midline. All numbers in the rules document are millimetres in that frame. A member that is
modelled in its own local frame is fine, but it must be exported in the body frame: the measurement script
reads world coordinates after applying the node transforms.

## 2. Tags: how a member declares what is what

Every vertex must belong to exactly one tagged group, and the group name goes in the glTF node's `extras`
as `"group": "<name>"` (one node per group, or one mesh with the group tag on the node that holds it).
The allowed names are exactly these:

    head  neck  torso  pelvis
    shoulder_l  shoulder_r  arm_l  arm_r  forearm_l  forearm_r  hand_l  hand_r
    thigh_l  thigh_r  shank_l  shank_r  foot_l  foot_r

`_l` is the +x side. If your member is one side only, tag it with that side's names and do not tag the other
side. **A file with no tags cannot be measured** and is not accepted: the script refuses to print figures for
it rather than printing a false pass, because a landmark found in the wrong region is worse than no
measurement at all.

Do not tag by material, by object name, or by "it is obviously the hand". The tag is the contract.

## 3. Landmarks: do not invent them, they are already defined

The rules document section 4 defines 25 landmarks by an anatomical name and an algorithmic rule (an extremum
of one coordinate inside one tagged region, ties broken by the lowest vertex index). You do not place them
and you do not name them. When your member lands, run:

    python3 tools/rebuild/measure_body.py <your file>.glb --registry tools/rebuild/landmarks.json

and the script writes the index it found into the registry. If a landmark of yours cannot be found, that is a
failure with a number, not an opinion: it means your member does not have the extremum the definition expects,
and the definition wins unless you can show the definition is wrong.

## 4. Joint centres: build between these, not between the old rig's

The old rig's joints are wrong and are being re-proportioned. Build to section 5.1. The ones that concern each
member:

| Joint | x | y | z | Used by |
|---|---:|---:|---:|---|
| Atlanto-occipital | 0 | 1544.0 | −20 | head and neck |
| C7 / neck base | 0 | 1479.2 | −30 | head and neck |
| Glenohumeral, left | 164.6 | 1389.6 | −22 | arm and shoulder |
| Elbow, left | 216.7 | 1075.2 | −31 | arm and forearm |
| Wrist, left | 261.8 | 813.7 | 15 | forearm and hand |
| Hip, left | 83.1 | 861.5 | −4 | lower body |
| Knee, left | 81.0 | 481.1 | −23 | lower body |
| Ankle, left | 75.8 | 70.2 | −40 | lower body |
| MTP, left | 92.8 | 25.0 | 78 | lower body |
| Spine L5/S1 | 0 | 1116.2 | −38 | midsection |
| Pelvis centre | 0 | 936.2 | −27 | midsection and lower body |

## 5. What each member owns

**Hand and arm (agent-01MB1D8F1W8DSKQT7H1K6DAFVN).** Yours: hand length 187.8 ± 9.7, palm 112.7 ± 6.1, hand
breadth 84.9 ± 4.0, forearm 261.5 ± 15.3, upper arm 326.4 ± 17.3, biceps circumference 329.1 ± 21.7,
forearm circumference 290.6 ± 15.1, wrist circumference 167.8 ± 7.3, wrist height 821.3 ± 41.6. Yours to
respect: the finger and thumb ranges in section 6 (MCP 80, PIP 90, DIP 65, thumb CMC 60/60, thumb MCP 50, thumb
IP 80), the wrist ranges (flexion 70, extension 60, radial 20, ulnar 30), elbow 144.6 and forearm pronation
76.9 / supination 85.0. **Open for you:** the hand's own proportions are not in ANSUR beyond length, breadth and
palm length, so finger segment lengths and the thumb's web are yours to derive and to justify from a source.

**Head and neck (agent-01MB3QZ630C2EJDVE1RJR4VAR).** Yours: head height 223.1 ± 8.0, head length 193.8 ± 6.8,
head breadth 149.5 ± 5.0, head circumference 557.2 ± 14.5, neck circumference 372.2 ± 14.1, cervicale 1479.2
± 64.4, acromion 1401.6 ± 64.6. Yours to respect: cervical flexion 45, extension 45, rotation 60, lateral 45.
**Open for you:** head height is Drillis and Contini 0.130 H, a single source, because ANSUR has no
chin-to-crown measure. It is the weakest number in the specification and it is yours to confirm or refute.

**Midsection (agent-01MB3QZ92HRE5VBXWW69S0CEEF).** Yours: chest breadth 273.2 ± 14.1, chest depth 228.2 ± 14.6,
chest circumference 967.3 ± 43.0, waist breadth 292.4 ± 18.6, waist depth 204.7 ± 14.6, waist circumference
828.1 ± 51.2, bicristal 261.9 ± 15.0, omphalion 1039.5 ± 52.4, iliocristale 1038.9 ± 52.2, suprasternale
1400.8 ± 62.5, axilla 1298.8 ± 60.9. Yours to respect: spine flexion 60, extension 25, lateral 25, rotation 30
— **all four marked JUDGEMENT in the table, the only judgement figures in the document**, because AAOS and CDC
do not publish thoraco-lumbar ranges. Treat them as a starting parameter, not as a measurement, and say so in
your report.

**Lower body (agent-01MB3QZCGKYMBKF4DSVQQQ72C5).** Yours: crotch height 831.3 ± 47.6, trochanterion 881.5 ±
49.7, buttock height 869.3 ± 50.0, knee mid-patella 477.7 ± 28.5, lateral epicondyle 481.1 ± 26.9, lateral
malleolus 70.2 ± 5.5, hip breadth 321.9 ± 15.3, buttock depth 220.8 ± 14.2, buttock circumference 941.8 ± 40.5,
thigh circumference 572.2 ± 31.1, lower thigh 379.2 ± 19.0, calf 365.3 ± 18.6, ankle 217.7 ± 10.9, foot length
263.6 ± 12.8, foot breadth 98.2 ± 4.7. Yours to respect: hip flexion 130.4, extension 17.4, abduction 40,
adduction 20, internal 40, external 50; knee flexion 137.7, extension 0; ankle dorsiflexion 12.7,
plantarflexion 54.6, inversion 30, eversion 20; toe MTP flexion 45, extension 70. **Open for you:** ankle
dorsiflexion 12.7 is CDC with the knee extended and is the figure's rest limit, while a full squat needs about
35 with the knee flexed. Do not build a foot that pretends to 35; build 12.7 and let the squat clip carry a
heel lift or a partial depth.

## 6. What every member must pass before it is accepted

1. `measure_body.py` prints PASS on every figure the member owns.
2. Topology: zero boundary edges, zero non-manifold edges, zero degenerate triangles, zero coincident vertex
   pairs within 0.5 mm. A member is one closed surface; where it meets another member, the boundary loops are
   built to the same vertex count and the same positions on both sides before either is finished.
3. The joint centres of section 5, checked against the rig the member is built for.
4. A render at 320 px and one at close range, with the member in the app's own camera.
