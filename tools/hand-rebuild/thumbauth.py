import sys; sys.path.insert(0,'.')
exec(open('apppose.py').read().split('print("the app\'s authored')[0])
ti_mid=np.where(dom==b.jidx[names['2'][2]])[0]     # the index's middle phalanx (bone names are mirrored)
FSGN=-1
def pose_thumb(tp,tm,td,ab):
    ov={}
    for d in '2345':
        for kind,ang in (('proximal',88),('middle',100),('distal',65)):
            k=1 if kind=='proximal' else (2 if kind=='middle' else 3)
            nm=names[d][k] if len(names[d])>k else None
            if nm is None or nm not in b.node_of: continue
            a=axis_of(nm)
            if a is None: continue
            ov[b.node_of[nm]]=(a,np.radians(FSGN*ang))
    t0=tchain[0]
    if t0 in b.node_of: ov[b.node_of[t0]]=(n,np.radians(FSGN*ab))
    for nm,ang in zip(tchain[1:],[tp,tm,td]):
        if nm not in b.node_of: continue
        a=axis_of(nm)
        if a is None: continue
        ov[b.node_of[nm]]=(a,np.radians(FSGN*ang))
    return ov
r2=0.014; bc=Pc+(-n)*r2
def ev(tp,tm,td,ab):
    P=skinhand(pose_thumb(tp,tm,td,ab))
    v=P-bc; dd=np.linalg.norm(v-(v@bar_axis)[:,None]*bar_axis,axis=1)-r2
    sel=L['digits']['1']
    pen=max(0.0,-dd[sel].min()-0.001)
    pad=float(np.linalg.norm(P[tipi['1']]-P[ti_mid],axis=1).min())
    return 1000*pen+pad, pad, pen, float(dd[tipi['1']])
print("authoring the thumb: pad to the index's middle phalanx, subject to the thumb staying out of a 28 mm bar")
print("authored now (25/35/30, abduct 40): pad %.1f mm, thumb %.1f mm inside, tip %+.1f"%(
    ev(25,35,30,40)[1]*1000,ev(25,35,30,40)[2]*1000,ev(25,35,30,40)[3]*1000))
bb=None
for tp in range(0,75,15):
    for tm in range(0,75,15):
        for td in range(0,75,15):
            for ab in range(0,90,15):
                s=ev(tp,tm,td,ab)
                if bb is None or s[0]<bb[0]: bb=(s[0],tp,tm,td,ab,s)
for tp in np.arange(max(0,bb[1]-12),bb[1]+12.1,4):
    for tm in np.arange(max(0,bb[2]-12),bb[2]+12.1,4):
        for td in np.arange(max(0,bb[3]-12),bb[3]+12.1,4):
            for ab in np.arange(max(0,bb[4]-12),bb[4]+12.1,4):
                s=ev(tp,tm,td,ab)
                if s[0]<bb[0]: bb=(s[0],tp,tm,td,ab,s)
print("best: thumbProximal %.0f thumbMiddle %.0f thumbDistal %.0f abduct %.0f -> pad %.1f mm, thumb inside %.1f mm, tip %+.1f"%(
    bb[1],bb[2],bb[3],bb[4],bb[5][1]*1000,bb[5][2]*1000,bb[5][3]*1000))
print("(for scale: the authored pose sits at pad %.1f mm)"%(ev(25,35,30,40)[1]*1000))
