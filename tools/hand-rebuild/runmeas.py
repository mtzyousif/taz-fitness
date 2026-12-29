import sys; sys.path.insert(0,'.')
import numpy as np, json, model, meas
paths=sys.argv[1:]
res={}
for p in paths:
    r=meas.analyse(p,p.split('/')[-1],verbose=False)
    body=model.Body(p)
    sums=body.W.sum(1)
    r['wsum_err']=float(np.abs(sums-1).max())
    res[p.split('/')[-1]]=r
    print("\n== %s"%p)
    for k in ('seam_ring_rim','sleeve_overlap','forearm_axis_deg','elbow_axis_deg','dist_Ulna','dist_Radius','dist_Offset','ring_wrist_weight','armring_wrist_weight','n_loops','loop_sizes','wsum_err'):
        print("   %-20s %s"%(k,r[k]))
    print("   centre off (u,mm):",[(int(a),round(b,0)) for a,b in zip(r['centre_u_mm'],r['centre_off_mm'])])
    print("   band areas:",[(int(a),b) for a,b in zip(np.arange(-240,180,20),r['band_area_mm2'])])
json.dump(res,open('/workspace/handfit/meas_all.json','w'),indent=1)
