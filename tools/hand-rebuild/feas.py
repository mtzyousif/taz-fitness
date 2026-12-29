import sys; sys.path.insert(0,'.')
exec(open('sweep.py').read().split('print("\\nA.')[0])
# per depth: palm penetration is independent of the fingers. For each finger independently find the
# scale whose proximal-phalanx gap is smallest while that digit stays out of the bar by 1 mm.
tipi={d:np.where(L['digits'][d])[0][np.argmax(L['a'][L['digits'][d]])] for d in '12345'}
print("\nFEASIBILITY: deepest bar depth that keeps the palm within 2 mm, and what the fingers can reach there")
print("  depth | palm worst | palm>2mm |  best proximal gap per digit (2/3/4/5) | tip past axis? | thumb tip")
for depth in np.arange(0.0,0.0151,0.001):
    s={d:0.85 for d in '2345'}
    for d in '2345':
        bb=None
        for v in np.arange(0.15,1.40,0.025):
            s2=dict(s); s2[d]=v; dd2,dv2,g2,bc2,P2=meas(s2,depth)
            digsel=np.zeros(nH,bool); digsel[L['digits'][d]]=True
            pen=max(0.0,-dd2[digsel].min()-0.001)
            sc=1000*pen+abs(g2[d])
            if bb is None or sc<bb[0]: bb=(sc,v)
        s[d]=bb[1]
    dd,digv,g,bc,P=meas(s,depth)
    tips="".join("+" if (P[tipi[d]]-bc)@palm_dir>0 else "-" for d in '2345')
    print("  %+5.1f | %+10.2f | %8d | %+6.2f %+6.2f %+6.2f %+6.2f | %s | %+6.2f"%(
      depth*1000, dd[~digv].min()*1000, int((dd[~digv]<-0.002).sum()),
      g['2']*1000,g['3']*1000,g['4']*1000,g['5']*1000,tips,dd[digv].min()*1000))
