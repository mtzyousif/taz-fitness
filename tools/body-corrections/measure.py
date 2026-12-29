import numpy as np
from geom import Body,sec,hull2
from landmarks import identify, material_point, validate

# Landmark rule: a landmark is a MATERIAL POINT on the reference mesh, stored as a reference triangle
# plus barycentric weights and carried through every deformation. Fixed vertex indices are acceptable
# while topology and vertex identity are unchanged. A fresh nearest-surface projection is validation
# only and must never overwrite the tracked landmark - that is what made the radiale read 345.9 mm after
# a 9.3 mm shortening (a different vertex became nearest; the arm had not grown).
def tracked_landmarks(B0):
    return {'acromion': identify(B0.P,B0.I,B0.bone('Scapular')),
            'radiale': identify(B0.P,B0.I,B0.bone('Radiusr'))}
def arm_length_tracked(B, lm):
    a=material_point(B.P,B.I,lm['acromion']); r=material_point(B.P,B.I,lm['radiale'])
    return float(np.linalg.norm(a-r))*1000

def landmarks(B,P=None):
    if P is None: P=B.P
    def near(target, ids=None):
        d=np.linalg.norm(P-target,axis=1)
        if ids is not None:
            m=np.zeros(len(P),bool); m[ids]=True; d=np.where(m,d,np.inf)
        i=int(d.argmin()); return i,float(d[i])
    ac_r=near(B.bone('Scapular'))
    mir=B.bone('Scapular').copy(); mir[0]*=-1
    ac_l=near(mir)
    ra=near(B.bone('Radiusr'))
    return dict(ac_r=ac_r, ac_l=ac_l, radiale=ra)

def oblique(B,start,end,mask,span,t,P=None):
    if P is None: P=B.P
    I=B.I
    vec=end-start; L=np.linalg.norm(vec); axis=vec/L; p=start+vec*t
    u=np.cross(axis,np.array([0.,0.,1.]))
    if np.linalg.norm(u)<1e-6: u=np.cross(axis,np.array([0.,1.,0.]))
    u/=np.linalg.norm(u); v=np.cross(axis,u)
    tids=np.all(mask[I],axis=1); tr=P[I[tids]]
    along=(tr.mean(1)-start)@axis
    keep=np.abs(along-np.dot(p-start,axis))<span
    tr=tr[keep]; d=(tr-p)@axis
    pts=[]
    for tri,ds in zip(tr,d):
        out=[]
        for k in range(3):
            x,y=tri[k],tri[(k+1)%3]; dx,dy=ds[k],ds[(k+1)%3]
            if abs(dx)<1e-10: out.append(x)
            if dx*dy<0: out.append(x+(y-x)*(-dx)/(dy-dx))
        if len(out)>=2:
            for x in out: pts.append([np.dot(x-p,u),np.dot(x-p,v)])
    if not pts: return None
    h=hull2(pts)
    if len(h)<3: return None
    return dict(girth=float(np.linalg.norm(np.roll(h,-1,axis=0)-h,axis=1).sum()))

def head_cache(B,P=None):
    if P is None: P=B.P
    I=B.I; tri=P[I]
    sub=tri[tri[:,:,1].max(1)>1.55]
    hv=np.where(B.headw>0.5)[0]
    glab_c=hv[(np.abs(P[hv,0])<0.01)&(P[hv,1]>1.60)&(P[hv,1]<1.625)]
    ment_c=hv[(np.abs(P[hv,0])<0.015)&(P[hv,2]>0.02)&(P[hv,1]<1.55)]
    edges=[(sub[:,e],sub[:,(e+1)%3]) for e in range(3)]
    return dict(sub=sub,edges=edges,hv=hv,glab_c=glab_c,ment_c=ment_c)

def sagittal_points(cache,y):
    pts=[]
    for e,(a,b) in enumerate(cache['edges']):
        ya=a[:,1]; yb=b[:,1]
        cr=((ya<=y)&(yb>=y))|((yb<=y)&(ya>=y))
        if not cr.any(): continue
        idx=np.where(cr)[0]
        dy=yb[idx]-ya[idx]
        ok=np.abs(dy)>1e-12
        idx=idx[ok]; dy=dy[ok]
        u=(y-ya[idx])/dy
        x=a[idx,0]+(b[idx,0]-a[idx,0])*u
        z=a[idx,2]+(b[idx,2]-a[idx,2])*u
        for k in range(len(idx)): pts.append((idx[k],e,x[k],z[k]))
    pts.sort(key=lambda q:(q[0],q[1]))
    return pts

def head(B,cache=None,P=None):
    if P is None: P=B.P
    if cache is None: cache=head_cache(B,P)
    hv=cache['hv']
    cand=cache['glab_c']; g=cand[np.argmax(P[cand,2])]
    best=(-1,None)
    for y in np.arange(1.55,1.681,0.0001):
        pts=sagittal_points(cache,y)
        if len(pts)<2: continue
        x1=np.array([p[2] for p in pts[:-1]]); x2=np.array([p[2] for p in pts[1:]])
        z1=np.array([p[3] for p in pts[:-1]]); z2=np.array([p[3] for p in pts[1:]])
        st=((x1<=0)&(x2>=0))|((x2<=0)&(x1>=0))
        dx=x2-x1
        st=st&(np.abs(dx)>1e-12)
        if not st.any(): continue
        u=-x1[st]/dx[st]
        zz=z1[st]+(z2[st]-z1[st])*u
        for z in zz:
            if z<-0.02:
                p=np.array([0.,y,z]); d=float(np.linalg.norm(p-P[g]))
                if d>best[0]: best=(d,p)
    s=sec(P,B.I,1.640,np.ones(len(P),bool))
    m=cache['ment_c'][np.argmin(P[cache['ment_c'],1])]; c=hv[np.argmax(P[hv,1])]
    return dict(length=best[0]*1000, length_pt=best[1], glabella=P[g],
                breadth=s['breadth']*1000, breadth_xmin=s['xmin'], breadth_xmax=s['xmax'],
                height=float(P[c,1]-P[m,1])*1000, menton=P[m], crown=P[c])

def head_old(B):
    P=B.P; I=B.I
    hv=np.where(B.headw>0.5)[0]
    # glabella
    cand=hv[(np.abs(P[hv,0])<0.01)&(P[hv,1]>1.60)&(P[hv,1]<1.625)]
    g=cand[np.argmax(P[cand,2])]
    # sagittal midline points via y-planes
    def sagittal_pts(y):
        tri=P[I]; out=[]
        lo=tri[:,:,1].min(1); hi=tri[:,:,1].max(1)
        tri=tri[(lo<=y)&(hi>=y)]
        edges=[]
        for t in tri:
            for e in range(3):
                a,b=t[e],t[(e+1)%3]
                if (a[1]<=y<=b[1]) or (b[1]<=y<=a[1]):
                    if abs(b[1]-a[1])<1e-11: continue
                    u=(y-a[1])/(b[1]-a[1])
                    if 0<=u<=1: edges.append(a+(b-a)*u)
        for e in range(len(edges)-1):
            a,b=edges[e],edges[e+1]
            if (a[0]<=0<=b[0]) or (b[0]<=0<=a[0]):
                if abs(b[0]-a[0])<1e-12: continue
                u=-a[0]/(b[0]-a[0])
                if 0<=u<=1: out.append(np.array([0.,y,a[2]+(b[2]-a[2])*u]))
        return out
    best=(-1,None)
    for y in np.arange(1.55,1.681,0.0001):
        pts=[p for p in sagittal_pts(y) if p[2]<-0.02]
        if not pts: continue
        p=min(pts,key=lambda q:q[2]); d=float(np.linalg.norm(p-P[g]))
        if d>best[0]: best=(d,p)
    # breadth at y=1.640 all triangles
    s=sec(P,I,1.640,np.ones(len(P),bool))
    # height menton..crown
    mc=hv[(np.abs(P[hv,0])<0.015)&(P[hv,2]>0.02)&(P[hv,1]<1.55)]
    m=mc[np.argmin(P[mc,1])]; c=hv[np.argmax(P[hv,1])]
    return dict(length=best[0]*1000, length_pt=best[1], glabella=P[g], glabella_i=int(g),
                breadth=s['breadth']*1000, breadth_xmin=s['xmin'], breadth_xmax=s['xmax'],
                height=float(P[c,1]-P[m,1])*1000, menton=P[m], crown=P[c], menton_i=int(m), crown_i=int(c))

THIGH_REG=lambda P:(P[:,0]<-.025)&(P[:,0]>-.20)&(P[:,1]>.55)&(P[:,1]<.93)
CALF_REG=lambda P:(P[:,0]<-.06)&(P[:,0]>-.27)&(P[:,1]>.06)&(P[:,1]<.47)

def all_rows(B, verbose=False, P=None):
    if P is None: P=B.P
    I=B.I; m=np.ones(len(P),bool); out={}
    lm=landmarks(B,P)
    acr=P[lm['ac_r'][0]]; acl=P[lm['ac_l'][0]]; ra=P[lm['radiale'][0]]
    out['biacromial']=dict(v=float(np.linalg.norm(acr-acl))*1000, level='skin acromion points', pts=(acr,acl))
    out['upper_arm_long']=dict(v=float(np.linalg.norm(acr-ra))*1000, level='acromion-radiale', pts=(acr,ra))
    for name,y,mask,reg in [('chest_full',1.2575,B.torso,None),('nipple',1.24,B.torso,None),
                            ('waist_navel',1.000,B.torso,None),('waist_narrow',1.033,B.torso,None),
                            ('hip',0.876,B.torso,None),('neck_infrathyroid',1.475,B.torso,None),
                            ('neck_narrow',1.485,B.torso,None),('bideltoid',1.318,m,None)]:
        s=sec(P,I,y,mask,reg)
        out[name]=dict(v=(s['breadth'] if name=='bideltoid' else s['girth'])*1000,breadth=s['breadth']*1000,depth=s['depth']*1000,y=y,hull=s['hull'],
                       xmin=s['xmin'],xmax=s['xmax'],zmin=s['zmin'],zmax=s['zmax'])
    for name,y,mask,reg in [('thigh_furrow',0.873,B.thigh>.01,THIGH_REG(P)),('thigh_widest',0.811,B.thigh>.01,THIGH_REG(P)),
                            ('calf',0.340,B.calf>.01,CALF_REG(P))]:
        s=sec(P,I,y,mask,reg)
        out[name]=dict(v=s['girth']*1000,breadth=s['breadth']*1000,depth=s['depth']*1000,y=y,hull=s['hull'],
                       xmin=s['xmin'],xmax=s['xmax'],zmin=s['zmin'],zmax=s['zmax'])
    # scans: max/min over bands
    def scan(mask,reg,a,b,mode='max'):
        vals=[]
        for y in np.arange(a,b+.0005,0.0005):
            s=sec(P,I,y,mask,reg)
            if s and len(s['hull'])>3: vals.append((y,s['girth']))
        return (max if mode=='max' else min)(vals,key=lambda q:q[1])
    out['calf_widest_scan']=dict(v=scan(B.calf>.01,CALF_REG(P),.08,.47)[1]*1000, y=scan(B.calf>.01,CALF_REG(P),.08,.47)[0])
    out['thigh_widest_scan']=dict(v=scan(B.thigh>.01,THIGH_REG(P),.56,.93)[1]*1000, y=scan(B.thigh>.01,THIGH_REG(P),.56,.93)[0])
    out['chest_max_scan']=dict(v=scan(B.torso,None,1.16,1.39)[1]*1000, y=scan(B.torso,None,1.16,1.39)[0])
    A=B.bone('RightArm'); E=B.bone('RightForeArm'); Wr=B.bone('RightHand')
    for lab,st,en,t in [('upperarm_girth',A,E,.40),('forearm_girth',E,Wr,.335)]:
        o=oblique(B,st,en,B.armR>.02,.10,t,P)
        out[lab]=dict(v=o['girth']*1000, level='perpendicular to limb axis')
    h=head(B,P=P)
    out['head_length']=dict(v=h['length'], pt=h['length_pt'], glabella=h['glabella'])
    out['head_breadth']=dict(v=h['breadth'], xmin=h['breadth_xmin'], xmax=h['breadth_xmax'])
    out['head_height']=dict(v=h['height'], menton=h['menton'], crown=h['crown'])
    return out

ORIG={'biacromial':303.5,'bideltoid':494.9,'chest_full':980.4,'nipple':970.6,'waist_navel':788.4,
      'waist_narrow':776.5,'hip':895.5,'neck_infrathyroid':408.5,'neck_narrow':388.9,
      'thigh_furrow':511.2,'thigh_widest':530.2,'calf':298.6,'upperarm_girth':385.4,'forearm_girth':356.4,
      'upper_arm_long':335.5,'head_length':204.3,'head_breadth':159.4,'head_height':238.9}
