import sys; sys.path.insert(0,'.')
import render as R
exec(open('fingers.py').read().split('print("per-finger fine grid')[0])
# label 5 is the index (settled in labels3.py), so its middle phalanx is the pad's target
A={'2':[0,80.0,25.0,55.0],'3':[0,77.0,55.0,62.0],'4':[0,72.0,49.0,78.0],'5':[0,55.0,15.0,55.0]}
depth,tilt=0.009,5.0
ti_mid=np.where(dom==b.jidx[names['5'][2]])[0]
print("target: %s, %d vertices"%(names['5'][2],len(ti_mid)))
def ev(phi,theta,tau):
    P,bc,dd=full(A,depth,tilt,phi,theta,tau)
    sel=L['digits']['1']; t=tipi['1']
    pen=max(0.0,-dd[sel].min()-0.001)
    dist=float(np.linalg.norm(P[t]-P[ti_mid],axis=1).min())
    return 1000*pen+500*abs(dist-0.001), pen, dist, float(dd[t])
bb=None
for phi in range(0,91,10):
    for theta in range(30,141,10):
        for tau in np.arange(0.3,1.9,0.2):
            s=ev(phi,theta,tau)
            if bb is None or s[0]<bb[0]: bb=(s[0],phi,theta,tau,s)
for phi in np.arange(max(0,bb[1]-9),min(90,bb[1]+9)+1,3):
    for theta in np.arange(max(0,bb[2]-9),min(140,bb[2]+9)+1,3):
        for tau in np.arange(max(0.2,bb[3]-0.25),min(2.0,bb[3]+0.25),0.05):
            s=ev(phi,theta,tau)
            if s[0]<bb[0]: bb=(s[0],phi,theta,tau,s)
print("best score %.2f phi %.0f swing %.0f flex %.2f -> thumb penetration %+.2f, pad to index middle phalanx %.2f mm, tip to bar %+.2f"%(
    bb[0],bb[1],bb[2],bb[3],bb[4][1]*1000,bb[4][2]*1000,bb[4][3]*1000))
phi,theta,tau=bb[1],bb[2],bb[3]
P,bc,dd=full(A,depth,tilt,phi,theta,tau)
print("\nFINAL depth %+.1f tilt %+.0f thumb phi %.0f swing %.0f flex %.2f"%(depth*1000,tilt,phi,theta,tau))
print("CHECK 1 (little,ring,middle,index): "+" ".join("%s %+.2f"%(d,float(dd[prox[d]].min())*1000) for d in '2345'))
print("CHECK 2 tips past the axis (little,ring,middle,index): "+" ".join("%s %+.1f"%(d,float((P[tipi[d]]-bc)@palm_dir)*1000) for d in '2345'))
print("CHECK 3 thumb pad %.2f mm from the index's middle phalanx, %+.2f mm from the bar"%(bb[4][2]*1000,bb[4][3]*1000))
print("CHECK 4 "+" ".join("%s %d/%+.2f"%(d,int(((dd<-0.001)&L['digits'][d]).sum()),float(dd[L['digits'][d]].min())*1000) for d in '12345')
      +" palm %d/%+.2f"%(int((dd[nd]<-allow).sum()),float(dd[nd].min())*1000))
print("CHECK 5 %s"%("PASS" if ((mcp['2']-bc)@row)*((mcp['5']-bc)@row)<0 else "FAIL"))
import json; json.dump({'depth':depth,'tilt':tilt,'phi':float(phi),'theta':float(theta),'tau':float(tau),'A':A},open('/workspace/handfit/gripfinal.json','w'),indent=1)
ax2=rotm(n,np.radians(tilt))@bar_axis
def cyl(c,ax_,rr,Lh=0.34,nseg=24):
    e1=np.cross(ax_,[0,1.0,0]); e1/=np.linalg.norm(e1); e2=np.cross(ax_,e1)
    V=[]
    for t in (-Lh/2,Lh/2):
        for k in range(nseg):
            a=2*np.pi*k/nseg; V.append(c+ax_*t+rr*(np.cos(a)*e1+np.sin(a)*e2))
    V=np.array(V); F=[]
    for k in range(nseg):
        k2=(k+1)%nseg; F.append([k,k2,nseg+k2]); F.append([k,nseg+k2,nseg+k])
    return V,np.array(F)
Vb,Fb=cyl(bc,ax2,r)
inH=np.zeros(len(b.P),bool); inH[idx]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[idx]=np.arange(nH); Fh=mapv[Fh]
allP=np.vstack([P,Vb]); allF=np.vstack([Fh,Fb+nH])
col=np.tile(np.array([0xc0,0x8d,0x6b])/255.0,(len(allP),1)); col[nH:]=np.array([0.34,0.36,0.40])
ctr=np.mean(P,0)
for name,camv in (('t5_thumb',np.asarray(palm_dir,float)),('t5_q',np.asarray(palm_dir,float)*0.7+np.asarray(fdir,float)*0.5+np.asarray(row,float)*0.3),('t5_axis',np.asarray(ax2,float))):
    camv=camv/np.linalg.norm(camv); cam=ctr+camv*0.35
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.13,res=(900,900),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=1.0)
    R.save(img,'/workspace/handfit/%s.png'%name)
print("rendered t5_thumb t5_q t5_axis")
