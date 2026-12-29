import sys; sys.path.insert(0,'.')
exec(open('fingers.py').read().split('print("per-finger fine grid')[0])
tipv={d:L['pts'][np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])]] for d in '12345'}
cen={d:L['pts'][np.where(L['digits'][d])[0]].mean(0) for d in '12345'}
print("REST-POSE digit-label mapping, settled by distance to the thumb (name-free)")
print("label | lateral along the row (mm) | to the thumb tip (mm) | to the thumb centroid (mm)")
for d in '2345':
    lat=float((cen[d]-rowmid)@row)*1000
    print("  %s   | %+8.1f | %8.1f | %8.1f"%(d,lat,float(np.linalg.norm(tipv[d]-tipv['1']))*1000,float(np.linalg.norm(cen[d]-cen['1']))*1000))
order=sorted('2345',key=lambda d:float(np.linalg.norm(tipv[d]-tipv['1'])))
print("\nnearest the thumb first: "+", ".join(order))
print("index = label %s, little = label %s"%(order[0],order[-1]))
print("row order (most radial first): "+", ".join(sorted('2345',key=lambda d:float((cen[d]-rowmid)@row))))
