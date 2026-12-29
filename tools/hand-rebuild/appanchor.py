import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
W0,_=b.G.world_matrices()
wr=None
for nm in ('LeftHand','LeftWrist','LeftHandMetacarpal'):
    if nm in b.node_of: wr=nm; break
print("wrist joint: %s"%wr)
w=W0[b.node_of[wr]][:3,3]
imcp=W0[b.node_of[names['5'][1]]][:3,3]      # label 5 = the index
anchor=w+(imcp-w)/np.linalg.norm(imcp-w)*0.055
print("wrist to index MCP: %.1f mm ; palm_along anchor is 55 mm along that line"%(np.linalg.norm(imcp-w)*1000))
print("anchor sits %.1f mm along the palm normal from the crease plateau centroid (negative = inside the palm)"%((anchor-Pc)@n*1000))
print("bar radius 14 mm, so the bar's axis through the anchor puts its palmar surface %.1f mm from the crease"%(14.0+((anchor-Pc)@n*1000)))
# the app's configuration: authored pose, bar axis through the anchor, axis parallel to the MCP row
for sgn,tsgn in ((1,-1),(-1,-1),(1,1),(-1,1)):
    ov=app_pose(sgn,tsgn)
    P=skinhand(ov)
    bc=anchor
    v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    g=[float(dd[prox[d]].min())*1000 for d in '2345']
    tips=[float((P[tipi[d]]-bc)@palm_dir)*1000 for d in '2345']
    print("  signs %+d/%+d: prox (little,ring,middle,index) %s | tips %s | penetration %d worst %+.2f"%(
      sgn,tsgn," ".join("%+.1f"%x for x in g)," ".join("%+.1f"%x for x in tips),int((dd<-0.001).sum()),float(dd.min())*1000))
