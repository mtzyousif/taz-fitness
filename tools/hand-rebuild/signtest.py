import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
W0,_=b.G.world_matrices()
wr=W0[b.node_of['LeftHand']][:3,3]
print("fingertip distance from the wrist, mm: rest vs the authored pose at each sign")
print("digit | rest | sign -1 (grip-pose.js uses this for the left) | sign +1")
for d in '2345':
    rest=float(np.linalg.norm(L['pts'][tipi[d]]-wr))*1000
    out=[]
    for sgn in (-1,1):
        P=skinhand(app_pose(sgn,1))
        out.append(float(np.linalg.norm(P[tipi[d]]-wr))*1000)
    tag="closes" if out[0]<rest-3 else ("EXTENDS" if out[0]>rest+3 else "no change")
    print("  %s   | %5.1f | %5.1f | %5.1f  -> sign -1 %s"%(d,rest,out[0],out[1],tag))
