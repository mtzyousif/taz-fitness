import sys; sys.path.insert(0,'.')
exec(open('sweep.py').read().split('print("\\nA.')[0])
SC={'2':0.96,'3':0.90,'4':0.78,'5':0.51}
dd,digv,g,bc,P=meas(SC,0.003,10,115,1.1)
print("per-digit penetration at the accepted solution (depth 3 mm)")
for d in '12345':
    sel=np.zeros(nH,bool); sel[L['digits'][d]]=True
    m=np.where((dd<-0.001)&sel)[0]
    # which bone segment each vertex is dominated by
    if len(m)==0:
        print("  digit %s: none"%d); continue
    dm=dom[m]
    from collections import Counter
    cc=Counter()
    for j in dm:
        nm_=[k for k in names[d] if k in b.jidx and b.jidx[k]==j]
        cc[nm_[0] if nm_ else str(j)]+=1
    lat=((P[m]-rowmid)@row)*1000
    print("  digit %s: %d vertices, worst %+.2f mm, by bone %s"%(d,len(m),dd[m].min()*1000,dict(cc)))
    axm=(((P[m]-cmcp)@fdir)*1000)
    print("      axial %+.1f..%+.1f  lateral %+.1f..%+.1f"%(axm.min(),axm.max(),lat.min(),lat.max()))
    print("      |distance from the bar's centre in the axial plane| for the worst: %.1f mm (r=14)"%(
        np.linalg.norm((P[m][np.argmin(dd[m])]-bc)-((P[m][np.argmin(dd[m])]-bc)@bar_axis)*bar_axis)*1000))
m=np.where((dd<-0.001)&~digv)[0]
print("\npalm: %d vertices, worst %+.2f mm"%(len(m),dd[m].min()*1000))
for lo,hi in ((-70,-30),(-30,-15),(-15,0),(0,15),(15,30),(30,70)):
    s_=((P[m]-rowmid)@row)*1000; k=(s_>=lo)&(s_<hi)
    if k.sum(): print("   lateral %+3d..%+3d mm: %d vertices, worst %+.2f mm"%(lo,hi,k.sum(),dd[m][k].min()*1000))
print("\nhow much the bar must move out to clear the palm by 2 mm at the crease:")
need=(-dd[~digv].min()-0.002)*1000
print("   %.2f mm -> depth %.1f mm"%(need, 3.0+need))
