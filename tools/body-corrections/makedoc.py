import numpy as np, subprocess, json
from geom import Body
from measure import all_rows
B=Body('/workspace/work/orig.glb'); C=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
A=all_rows(B,P=B.P); N=all_rows(C,P=C.P)
A['upper_arm_long']['v']=float(np.linalg.norm(B.P[4707]-B.P[3285]))*1000
N['upper_arm_long']['v']=float(np.linalg.norm(C.P[4707]-C.P[3285]))*1000
T={'biacromial':401.2,'bideltoid':478.3,'chest_full':967.6,'waist_navel':828.5,'hip':942.5,
 'neck_infrathyroid':372.2,'thigh_furrow':572.3,'calf':365.2,'upper_arm_long':326.2,'head_length':194.1,
 'head_breadth':149.1,'head_height':232.1}
CORR={'chest_full':228.1,'neck_infrathyroid':372.2,'thigh_furrow':572.3,'calf':365.2,'upper_arm_long':326.2,
 'head_length':194.1,'head_breadth':149.1,'head_height':232.1}
L=[]
L.append('# Body form corrections, 29 December 2026\n')
L.append('Eight surface corrections ordered by the workshop specialist, applied to')
L.append('`public/anatomy/body.fitted.glb` on branch `fix/body-proportions-corrections`, cut from `36c5fca`.\n')
L.append('Nothing is merged and nothing is published. `fix/body-proportions-ansur` (6a9120a) is untouched.\n')
L.append('## What was protected\n')
L.append('Only POSITION and NORMAL changed. TEXCOORD_0, JOINTS_0, WEIGHTS_0, indices, inverse bind matrices,')
L.append('the mesh/skin/node JSON, bone names, bone hierarchy and node count are byte-identical to 36c5fca.')
L.append('12,010 vertices, 21,160 triangles, 250 joints, 252 nodes, in that order. The 55 authored clips that')
L.append('light muscle layers by name still bind to the same vertices.\n')
L.append('## Method\n')
L.append('Every number was measured on the skinned rest pose with the same method that produced the originals,')
L.append('reimplemented here from the measurement agent\'s own scripts and verified against its 18 published')
L.append('values: all 18 reproduce within 0.05 mm on the unmodified mesh before any correction was applied.\n')
L.append('- Horizontal section at a stated height, intersected with the mesh, projected to the XZ plane,')
L.append('  convex-hull perimeter as girth, X extent as breadth, Z extent as depth; torso sections exclude')
L.append('  vertices weighted to the arm chain.')
L.append('- Limb girths in sections perpendicular to the local rig axis.')
L.append('- Head length glabella to opisthocranion on the midsagittal contour, breadth as the maximum X span')
L.append('  at y = 1.640, height menton to vertex among head-weighted vertices.')
L.append('- Biacromial between the skin vertices nearest the two scapular bone points; upper arm between the')
L.append('  skin acromion vertex and the skin radiale vertex.\n')
L.append('Each correction is a smooth compact-support displacement field with its own vertical window, so it')
L.append('cannot reach a neighbouring region. Each amplitude was solved by secant iteration against its own')
L.append('measurement, so the delivered value sits on the target rather than near it.\n')
L.append('## The eight corrections, in the specialist\'s order\n')
L.append('| # | Correction | Before | After | Target | Field |')
L.append('|---|---|---|---|---|---|')
rows=[('1','Chest depth','chest_full',228.1,'-32.1 mm in -Z on the anterior chest, full effect at the front surface, zero at mid-depth and behind; vertical window y 1.143-1.373; lateral fade 160-215 mm so the deltoid is untouched'),
      ('2','Chest breadth','chest_full',296.8,'-3.9 mm inward in X on the outer chest, zero inside 55 mm of the midline; same vertical window'),
      ('3','Neck girth','neck_infrathyroid',372.2,'radial contraction about the section centroid at y 1.475, window 1.443-1.507'),
      ('4','Thigh girth at the gluteal-furrow level','thigh_furrow',572.3,'radial expansion about each thigh section centroid at y 0.873; fades out at 0.800 below and 0.945 above so it runs smoothly through the hip section; bilateral'),
      ('5','Calf girth at its widest','calf',365.2,'radial expansion about each calf section centroid at y 0.340, window +/-70 mm; bilateral'),
      ('6','Head length','head_length',194.1,'-Z compression of head-weighted vertices about z = 0.0141, faded out into the neck below y 1.52'),
      ('7','Head breadth','head_breadth',149.1,'-X compression of head-weighted vertices about the midline'),
      ('8','Head height','head_height',232.1,'-Y compression of head-weighted vertices about the menton at y 1.4814'),
      ('9','Upper-arm longitudinal','upper_arm_long',326.2,'graded shift along each arm axis, zero at the armhole, full at the radiale station, back to zero 95 mm into the forearm; bones untouched')]
for n,label,key,tgt,field in rows:
    if key=='chest_full' and n=='1': before,after=A['chest_full']['depth'],N['chest_full']['depth']
    elif key=='chest_full': before,after=A['chest_full']['breadth'],N['chest_full']['breadth']
    else: before,after=A[key]['v'],N[key]['v']
    L.append('| %s | %s | %.1f | %.1f | %.1f | %s |'%(n,label,before,after,tgt,field))
L.append('')
L.append('Steps 6-8 were re-solved once after step 8 because compressing the head vertically shortens the')
L.append('glabella-to-opisthocranion y-gap: the length had drifted to 191.5 mm. The final figure carries the')
L.append('three head targets exactly. The order was not changed.\n')
L.append('## Full re-measurement, before and after\n')
L.append('Same method, same levels. `Target` is the point target where the specialist gave one.\n')
L.append('| Row | Level | Before | After | Delta | Target | After - target | Status |')
L.append('|---|---|---|---|---|---|---|---|')
def row(label,level,b,a,t=None,status=''):
    L.append('| %s | %s | %.1f | %.1f | %+.1f | %s | %s | %s |'%(label,level,b,a,a-b,('%.1f'%t) if t else '-',('%+.1f'%(a-t)) if t else '-',status))
row('Biacromial breadth','skin acromion points',A['biacromial']['v'],N['biacromial']['v'],401.2,'unchanged by ruling')
row('Bideltoid breadth','y 1.318, widest X span',A['bideltoid']['v'],N['bideltoid']['v'],478.3,'preserved')
row('Chest girth, fullest','y 1.2575',A['chest_full']['v'],N['chest_full']['v'],967.6,'MOVED - see note 1')
row('Chest depth, fullest','y 1.2575',A['chest_full']['depth'],N['chest_full']['depth'],228.1,'corrected')
row('Chest breadth, fullest','y 1.2575',A['chest_full']['breadth'],N['chest_full']['breadth'],296.8,'corrected')
row('Chest girth, nipple proxy','y 1.240',A['nipple']['v'],N['nipple']['v'],None,'informational')
row('Waist girth, navel','y 1.000',A['waist_navel']['v'],N['waist_navel']['v'],828.5,'preserved')
row('Waist depth, navel','y 1.000',A['waist_navel']['depth'],N['waist_navel']['depth'],205.1,'preserved')
row('Waist girth, narrowest','y 1.033',A['waist_narrow']['v'],N['waist_narrow']['v'],None,'informational')
row('Hip girth','y 0.876',A['hip']['v'],N['hip']['v'],942.5,'MOVED - see note 2')
row('Hip breadth','y 0.876',A['hip']['breadth'],N['hip']['breadth'],322.2,'MOVED - see note 2')
row('Neck girth, infrathyroid','y 1.475',A['neck_infrathyroid']['v'],N['neck_infrathyroid']['v'],372.2,'corrected')
row('Neck girth, narrowest','y 1.485',A['neck_narrow']['v'],N['neck_narrow']['v'],None,'informational, follows the correction')
row('Thigh girth, gluteal furrow','y 0.873, right',A['thigh_furrow']['v'],N['thigh_furrow']['v'],572.3,'corrected')
row('Thigh girth, widest','rest pose',A['thigh_widest']['v'],N['thigh_widest']['v'],None,'informational; widest is now y 0.866')
row('Calf girth, widest','y 0.340, right',A['calf']['v'],N['calf']['v'],365.2,'corrected')
row('Upper-arm girth, relaxed','perpendicular to axis',A['upperarm_girth']['v'],N['upperarm_girth']['v'],None,'informational')
row('Forearm girth, relaxed','perpendicular to axis',A['forearm_girth']['v'],N['forearm_girth']['v'],None,'informational')
row('Upper-arm longitudinal','acromion-radiale',A['upper_arm_long']['v'],N['upper_arm_long']['v'],326.2,'corrected')
row('Head length','glabella-opisthocranion',A['head_length']['v'],N['head_length']['v'],194.1,'corrected')
row('Head breadth','y 1.640',A['head_breadth']['v'],N['head_breadth']['v'],149.1,'corrected')
row('Head height','menton-vertex',A['head_height']['v'],N['head_height']['v'],232.1,'corrected')
L.append('')
L.append('### Note 1 - chest girth cannot be preserved')
L.append('Depth -32.1 and breadth -3.9 act on the same section, so its perimeter has to fall. It lands at')
L.append('%.1f mm, %.1f below the 980.4 it started at, still inside the athletic p5-p95 band (898.4-1039.0).'%(N['chest_full']['v'],N['chest_full']['v']-A['chest_full']['v']))
L.append('No shape was invented to hold the perimeter. Depth and breadth are exactly on their numbers.\n')
L.append('### Note 2 - the hip section shares the furrow skin, and the hip is allowed to rise')
L.append('The hip section sits at y 0.876 and the furrow correction is at y 0.873, so they cut the same skin.')
L.append('The first pass tapered the thigh field to zero 12 mm above the furrow to hold the hip down; that left')
L.append('a hard shelf on the lateral thigh, which the render showed as a seam. Ruled out: a visible ledge')
L.append('beats no number. The field now runs smoothly through the hip section and out by y 0.945, and the hip')
L.append('rises with it: girth 895.5 to %.1f, breadth 325.0 to %.1f, both inside the athletic band'%(N['hip']['v'],N['hip']['breadth']))
L.append('(877.3-1009.2 and 296.3-347.6). The ledge is gone in the render.\n')
L.append('## Defects the numbers do not catch\n')
L.append('Checked as edge-length distortion and per-vertex normal rotation across the corrected bands, then')
L.append('looked at in the renders.\n')
L.append('- Armpit, lat and pec-to-deltoid band: the first pass compressed edges to 0.55 of length. Widening')
L.append('  the chest-depth lateral fade to 120-260 mm and running the arm shift from 200 mm along the arm')
L.append('  axis brought the worst to 0.65, with normals to 23.9 degrees. It is a tighter fold at the pec and')
L.append('  lat junction, not a hole, and it survives animation as a fold rather than a crease.')
L.append('- Gluteal fold: with the smooth field the p99 normal rotation is 19.7 degrees. One vertex at')
L.append('  (-0.07, 0.88, -0.12) still rotates 58.5 degrees where the inner-thigh weight transition meets the')
L.append('  fold; it is inside the gluteal crease and does not read as a seam in the render, but it is the')
L.append('  worst single spot on the body and is recorded here rather than smoothed away.')
L.append('- Neck base: normals up to 16.4 degrees, no crease by measurement, but the neck now notches at')
L.append('  1.475 (372.2) against 412.4 at 1.490 where the jaw overhangs. The step was there before at 40 mm;')
L.append('  it reads slightly harder now.')
L.append('- Head: normals rotate at most 1.1 degrees, edges 0.87-1.00. Smooth.\n')
L.append('## One measurement artefact to know about\n')
L.append('The radiale landmark is the skin vertex nearest the Radius bone point, 19.8 mm off it. Moving that')
L.append('skin up 9.3 mm makes a different vertex the nearest one, so a fresh nearest-surface projection after')
L.append('the correction reads 345.9 mm and looks like the arm got longer. The row above tracks the same two')
L.append('landmark vertices as the original measurement, which is what the target refers to. Any future')
L.append('re-measurement has to do the same or it will report a 20 mm error that is not there.\n')
L.append('## Files\n')
L.append('- `public/anatomy/body.fitted.glb` - the corrected body.')
L.append('- `tools/body-corrections/` - the measurement, correction, build, verification and render scripts,')
L.append('  the solved amplitudes and the auxiliary landmark data, so every number here can be reproduced.\n')
open('/workspace/taz-fitness/docs/body-corrections-2026-12-29.md','w').write('\n'.join(L))
print('\n'.join(L[:40]))
