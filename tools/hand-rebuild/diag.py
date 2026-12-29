import sys; sys.path.insert(0,'.')
import numpy as np, model, handlib, lm3, render as R
b=model.Body('/workspace/handfit/body.step5.glb'); cfg=handlib.LEFT
L=lm3.hand_frame_mesh(b,cfg); bf=lm3.bone_frame(b,cfg)
n=np.asarray(bf['nb'],float).ravel(); n/=np.linalg.norm(n)
mcp={d:bf['chains'][d][1] for d in ['2','3','4','5']}
cmcp=np.mean(list(mcp.values()),0)
fdir=np.asarray(bf['tips']['3']-mcp['3'],float).ravel(); fdir/=np.linalg.norm(fdir)
bar_axis=np.cross(n,fdir); bar_axis/=np.linalg.norm(bar_axis)
digmask=np.zeros(len(L['pts']),bool)
for d in L['digits']: digmask|=L['digits'][d]
palmv=L['pts'][~digmask]
ax=(palmv-cmcp)@fdir
cand=palmv[(ax>-0.030)&(ax<0.004)]
proj=(cand-cmcp)@n
print("palm slab n=%d, proj on n: min %.1f max %.1f mm"%(len(cand),proj.min()*1000,proj.max()*1000))
print("MCP row: ",[ (d,np.round(mcp[d],4).tolist()) for d in ['2','5']])
print("cmcp",np.round(cmcp,4),"n",np.round(n,3),"fdir",np.round(fdir,3))
print("rest fingertip positions rel cmcp (mm):")
for d in ['2','3','4','5']:
    sel=L['digits'][d]; i=np.where(sel)[0]; j=i[np.argmax(L['a'][sel])]
    p=L['pts'][j]
    print("   digit %s tip rel cmcp %s  (along n %+.1f, along fdir %+.1f)"%(d,np.round((p-cmcp)*1000,1),((p-cmcp)@n)*1000,((p-cmcp)@fdir)*1000))
print("rest proximal phalanx midpoints rel cmcp:")
for d in ['2','3','4','5']:
    ch=bf['chains'][d]; mid=(ch[1]+ch[2])/2
    print("   digit %s mid %s (along n %+.1f)"%(d,np.round((mid-cmcp)*1000,1),((mid-cmcp)@n)*1000))
# render: hand + 3 markers + bar at the plateau centroid
plateau=cand[proj>proj.max()-0.003]
Pc=plateau.mean(0); bar_c=Pc+n*0.014
Vb=[];Fb=[]
def cyl(c,ax_,rr,Lh=0.30,nseg=20):
    e1=np.cross(ax_,[0,1.0,0]); e1/=np.linalg.norm(e1); e2=np.cross(ax_,e1)
    V=[]
    for t in (-Lh/2,Lh/2):
        for k in range(nseg):
            a=2*np.pi*k/nseg; V.append(c+ax_*t+rr*(np.cos(a)*e1+np.sin(a)*e2))
    V=np.array(V); F=[]
    for k in range(nseg):
        k2=(k+1)%nseg; F.append([k,k2,nseg+k2]); F.append([k,nseg+k2,nseg+k])
    return V,np.array(F)
Vb,Fb=cyl(bar_c,bar_axis,0.014)
H=L['idx']; Pp=b.P[H]
inH=np.zeros(len(b.P),bool); inH[H]=True; Fh=b.I[inH[b.I].all(1)]
mapv=-np.ones(len(b.P),int); mapv[H]=np.arange(len(H)); Fh=mapv[Fh]
# markers as small cubes
def cube(c,s=0.004):
    v=np.array([[x,y,z] for x in(-s,s) for y in(-s,s) for z in(-s,s)])+c
    f=np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]])
    return v,f
Vx=[];Fx=[];off=0
for c,col in ((mcp['2'],'i'),(mcp['5'],'l'),(Pc,'c')):
    v,f=cube(c); Vx.append(v); Fx.append(f+off); off+=len(v)
Vx=np.vstack(Vx); Fx=np.vstack(Fx)
allP=np.vstack([Pp,Vb,Vx]); allF=np.vstack([Fh,Fb+len(Pp),Fx+len(Pp)+len(Vb)])
col=np.tile(np.array([246,234,208])/255.0,(len(allP),1))
col[len(Pp):len(Pp)+len(Vb)]=np.array([0.40,0.42,0.47])
col[len(Pp)+len(Vb):]=np.array([1.0,0.2,0.2])
ctr=(Pc+cmcp)/2
for name,camv in (('n',n),('row',bar_axis),('fdir',fdir)):
    cam=ctr+np.asarray(camv,float)*0.4
    img=R.render(allP,allF,cam=cam,target=ctr,up=(0,0,1),ortho=0.30,res=(820,820),colors=col,
                 bg=(0.055,0.06,0.07),light_dir=(-0.35,-0.55,0.75),exposure=3.4)
    R.save(img,'/workspace/handfit/dg_%s.png'%name)
print("rendered dg_n dg_row dg_fdir ; bar centre",np.round(bar_c,4))
