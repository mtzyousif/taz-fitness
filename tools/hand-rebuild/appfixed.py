import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
print("axis placement after the fix: anchor 19.1 mm behind the surface, projected to the surface, then")
print("one radius out -> the axis sits 14.0 mm palmar of the crease plateau centroid")
print("  before: axis +19.1 mm dorsal, bar's palmar surface 5.1 mm INSIDE the palm")
print("  after : axis -14.0 mm palmar, bar's surface tangent to the palm (0.0 mm)")
print("")
print("authored pose at that bar position (each phalanx's own axis, as grip-pose.js does):")
for sgn,tsgn in ((1,-1),(-1,-1),(1,1),(-1,1)):
    P,bc,dd=measure(app_pose(sgn,tsgn),0.0)
    g=[float(dd[prox[d]].min())*1000 for d in '2345']
    tips=[float((P[tipi[d]]-bc)@palm_dir)*1000 for d in '2345']
    th=float(dd[tipi['1']])*1000
    print("  signs %+d/%+d: prox (little,ring,middle,index) %s | tips %s | thumb %+.1f | pen %d worst %+.2f"%(
      sgn,tsgn," ".join("%+.1f"%x for x in g)," ".join("%+.1f"%x for x in tips),th,int((dd<-0.001).sum()),float(dd.min())*1000))
