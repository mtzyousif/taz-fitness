import json,struct,numpy as np,sys
sys.argv=[sys.argv[0]]+sys.argv[1:]
exec(open("verify_skinned.py").read().split("# render rest and bent elbow side by side")[0].replace('path=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_skinned.glb"','path=sys.argv[1]'))
# elbow region: vertices weighted to lowerarm01/02 or upperarm02
slot={n:i for i,n in enumerate([nodes[jn].get("name") for jn in joints])}
el=[slot[n] for n in ("upperarm02.L","lowerarm01.L","lowerarm02.L") if n in slot]
sel=np.isin(J,el).any(1)
tris=I[sel[I].any(1)]
rest=lbs(); n0=np.cross(rest[tris[:,1]]-rest[tris[:,0]],rest[tris[:,2]]-rest[tris[:,0]])
first=None
AX=sys.argv[2] if len(sys.argv)>2 else 'x'
for deg in range(0,150,5):
    V=lbs(pose("lowerarm01.L",AX,deg))
    n1=np.cross(V[tris[:,1]]-V[tris[:,0]],V[tris[:,2]]-V[tris[:,0]])
    a0=np.linalg.norm(n0,axis=1); a1=np.linalg.norm(n1,axis=1)
    ok=(a0>1e-12)&(a1>1e-12)
    dot=(n0[ok]*n1[ok]).sum(1)/(a0[ok]*a1[ok])
    inv=int((dot<-0.2).sum())
    if inv and first is None: first=deg
    print(f"  {deg:3d} deg: inverted faces in the elbow region {inv}")
print("axis",AX,"first inverted face at", first if first is not None else "none up to 145 deg")
