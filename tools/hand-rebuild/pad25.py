import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
ti_mid=np.where(dom==b.jidx[names['2'][2]])[0]
print("authored pose 88/100/65, thumb abduct 40 then 25/35/30, crease tangent: axis one radius palmar of the plateau")
print("handle | signs | prox little/ring/middle/index | tips | pad to index mid phalanx | thumb tip | inside")
for dia in (28,27,26,25):
    r2=dia/2000.0
    for sgn,tsgn in ((-1,-1),(1,-1)):
        P=skinhand(app_pose(sgn,tsgn)); bc=Pc+(-n)*r2
        v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r2
        g=[float(dd[prox[d]].min())*1000 for d in '2345']
        tips=[float((P[tipi[d]]-bc)@palm_dir)*1000 for d in '2345']
        pad=float(np.linalg.norm(P[tipi['1']]-P[ti_mid],axis=1).min())*1000
        print("  %2d mm | %+d/%+d | %+6.1f %+6.1f %+6.1f %+6.1f | %s | %6.1f mm | %+5.1f | %d worst %+.2f"%(
          dia,sgn,tsgn,g[0],g[1],g[2],g[3]," ".join("%+5.1f"%x for x in tips),pad,float(dd[tipi['1']])*1000,
          int((dd<-0.001).sum()),float(dd.min())*1000))
