import sys; sys.path.insert(0,'.')
import render as R
exec(open('fingers.py').read().split('print("per-finger fine grid')[0])
import json
A={'2':[0,80.0,25.0,55.0],'3':[0,77.0,55.0,62.0],'4':[0,72.0,49.0,78.0],'5':[0,55.0,15.0,55.0]}
depth,tilt,phi,theta,tau=0.009,5.0,10,120,0.8
P,bc,dd=full(A,depth,tilt,phi,theta,tau)
ax2=rotm(n,np.radians(tilt))@bar_axis
print("SOLUTION depth %+.1f mm tilt %+.0f deg thumb phi %d swing %d flex %.1f"%(depth*1000,tilt,phi,theta,tau))
for d in '2345': print("  finger %s: MCP %.0f PIP %.0f DIP %.0f"%(d,A[d][1],A[d][2],A[d][3]))
print("CHECK 1 "+" ".join("%s %+.2f"%(d,float(dd[prox[d]].min())*1000) for d in '2345'))
print("CHECK 2 "+" ".join("%s %+.1f"%(d,float((P[tipi[d]]-bc)@palm_dir)*1000) for d in '2345'))
print("CHECK 3 %+.2f / %+.1f"%(float(dd[tipi['1']])*1000,float((P[tipi['1']]-bc)@palm_dir)*1000))
print("CHECK 4 "+" ".join("%s %d/%+.2f"%(d,int(((dd<-0.001)&L['digits'][d]).sum()),float(dd[L['digits'][d]].min())*1000) for d in '12345')
      +" palm %d/%+.2f"%(int((dd[nd]<-allow).sum()),float(dd[nd].min())*1000))
json.dump({'depth':depth,'tilt':tilt,'phi':phi,'theta':theta,'tau':tau,'A':A},open('/workspace/handfit/gripfinal.json','w'),indent=1)
# render: app look 1 skin, plain background, no torso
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
views=(('fin_thumb',np.asarray(palm_dir,float),(0,0,1)),
       ('fin_q',np.asarray(palm_dir,float)*0.7+np.asarray(fdir,float)*0.5+np.asarray(row,float)*0.3,(0,0,1)),
       ('fin_axis',np.asarray(ax2,float),(0,0,1)))
for name,camv,upv in views:
    camv=camv/np.linalg.norm(camv)
    cam=ctr+camv*0.35
    img=R.render(allP,allF,cam=cam,target=ctr,up=upv,ortho=0.13,res=(900,900),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=1.0)
    R.save(img,'/workspace/handfit/%s.png'%name)
print("rendered fin_thumb fin_axis fin_row")
