#!/usr/bin/env python3
"""Measure any body GLB against the binding targets in docs/body-construction-spec.md.

    python3 tools/rebuild/measure_v2.py                       # the v2 target, public/anatomy/body.v2.glb
    python3 tools/rebuild/measure_v2.py path/to/body.glb      # any candidate

Every number is produced by tools/body-corrections/measure.py at the level and definition the spec gives,
so a target is reproducible rather than reconstructed. Exit status: 0 all binding rows inside tolerance,
1 a binding row is out, 2 the file is missing or cannot be measured.
"""
import os, sys, json
HERE=os.path.dirname(os.path.abspath(__file__))
ROOT=os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT,'tools','body-corrections'))
import numpy as np
from geom import Body
from measure import all_rows, ORIG

DEFAULT=os.path.join(ROOT,'public','anatomy','body.v2.glb')
REFERENCE=os.path.join(ROOT,'tools','body-corrections','body.fitted.36c5fca.glb')

# Binding rows: (name, callable, target, tolerance, kind)
def rows(R):
    return [
      ('stature',              (R['stature']),                     1715.99, 0.5, 'mm'),
      ('chest depth',          (R['chest_full']['depth']),          228.1,  0.5, 'mm'),
      ('chest breadth',        (R['chest_full']['breadth']),        296.8,  0.5, 'mm'),
      ('neck girth',           (R['neck_infrathyroid']['v']),       372.2,  1.0, 'mm'),
      ('thigh girth',          (R['thigh_furrow']['v']),            572.3,  1.0, 'mm'),
      ('calf girth',           (R['calf_widest_scan']['v']),        365.2,  1.0, 'mm'),
      ('head length',          (R['head_length']['v']),             194.1,  0.5, 'mm'),
      ('head breadth',         (R['head_breadth']['v']),            149.1,  0.5, 'mm'),
      ('head height',          (R['head_height']['v']),             232.1,  0.5, 'mm'),
      ('upper arm',            (R['upper_arm_long']['v']),          326.2,  1.0, 'mm'),
    ]
BANDS=[('chest girth',('chest_full','v'),898.4,1039.0),('bideltoid',('bideltoid','v'),445.7,509.7),
       ('hip girth',('hip','v'),877.3,1009.2),('hip breadth',('hip','breadth'),296.3,347.6),
       ('biacromial',('biacromial','v'),373.0,431.6)]

def main(path):
    if not os.path.exists(path):
        print('target file absent: %s'%os.path.relpath(path,ROOT))
        print('nothing to measure yet; the harness is ready for the first v2 body.')
        return 2
    B=Body(path)
    R=all_rows(B,P=B.P)
    R['stature']=(B.P[:,1].max()-B.P[:,1].min())*1000
    R['upper_arm_long']={'v':float(np.linalg.norm(B.P[4707]-B.P[3285]))*1000}
    print('file %s'%os.path.relpath(path,ROOT))
    print('%-16s %10s %10s %8s  %s'%('row','value','target','delta','status'))
    bad=0
    for name,val,tgt,tol,unit in rows(R):
        d=val-tgt; ok=abs(d)<=tol
        bad+= 0 if ok else 1
        print('%-16s %10.2f %10.2f %+8.2f  %s'%(name,val,tgt,d,'PASS' if ok else 'FAIL (tol %.1f)'%tol))
    print('\nbanded rows (watched, not fitted):')
    for name,(k,f),lo,hi in BANDS:
        v=R[k][f]; ok=lo<=v<=hi
        print('%-16s %10.2f   band %7.1f-%7.1f  %s'%(name,v,lo,hi,'inside' if ok else 'OUTSIDE'))
    return 0 if bad==0 else 1

if __name__=='__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv)>1 else DEFAULT))
