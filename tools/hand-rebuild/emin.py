import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
# the two ridges either side of the hollow, inside the crease band
band=(axn:=None) if False else None
axp2=(palmv-cmcp)@fdir; latp2=(palmv-rowmid)@row; depp2=(palmv-cmcp)@n
inband=(axp2>-0.032)&(axp2<0.006)
then=(latp2<-0.020)&(latp2>-0.032)&inband
hypo=(latp2>0.020)&(latp2<0.032)&inband
tp=palmv[then][np.argmin(depp2[then])]; hp=palmv[hypo][np.argmin(depp2[hypo])]
print("thenar ridge most palmar: %+.1f mm along the palm normal, lateral %+.1f"%((tp-cmcp)@n*1000,(tp-rowmid)@row*1000))
print("hypothenar ridge most palmar: %+.1f mm, lateral %+.1f"%((hp-cmcp)@n*1000,(hp-rowmid)@row*1000))
print("crease plateau centroid: %+.1f mm"%((Pc-cmcp)@n*1000))
em = tp if (tp-cmcp)@n < (hp-cmcp)@n else hp
print("the more palmar of the two is %s, so the axis goes one radius out from it: %+.1f mm along the normal"%(
   "the thenar" if em is tp else "the hypothenar", (em-cmcp)@n*1000-r*1000))
bcE = em - n*r*0 + (-n)*r        # one radius palmar of the ridge point
print("axis: %+.1f mm along the normal; the crease-tangent axis was %+.1f, so %.1f mm further out"%((bcE-cmcp)@n*1000,(Pc-cmcp)@n*1000-14.0,((bcE-Pc)@n*1000)))
print("")
print("authored pose against that bar (axis parallel to the MCP row):")
for sgn,tsgn in ((1,-1),(-1,-1)):
    P=skinhand(app_pose(sgn,tsgn))
    v=P-bcE; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r
    g=[float(dd[prox[d]].min())*1000 for d in '2345']
    tips=[float((P[tipi[d]]-bcE)@palm_dir)*1000 for d in '2345']
    print("  signs %+d/%+d: proximal little %+.1f ring %+.1f middle %+.1f index %+.1f | tips %s | thumb %+.1f | inside %d worst %+.2f"%(
      sgn,tsgn,g[0],g[1],g[2],g[3]," ".join("%+.1f"%x for x in tips),float(dd[tipi['1']])*1000,int((dd<-0.001).sum()),float(dd.min())*1000))
