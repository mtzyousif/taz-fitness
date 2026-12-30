"""Derive each hinge axis from its epicondyle landmarks, then measure about it."""
import sys, numpy as np
path=sys.argv[1]
src=open("verify_skinned.py").read().split("# render rest and bent elbow side by side")[0]
src=src.replace('path=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_skinned.glb"','path=%r'%path)
exec(src)
from scipy.spatial import cKDTree
names=[nodes[jn].get("name") for jn in joints]
def rotv(w,deg):
    w=np.asarray(w,float); w/=np.linalg.norm(w)
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); K=np.array([[0,-w[2],w[1]],[w[2],0,-w[0]],[-w[1],w[0],0]])
    M=np.eye(4); M[:3,:3]=c*np.eye(3)+s*K+(1-c)*np.outer(w,w); return M
def posev(name,w,deg):
    jn=name2node[name]; R0=world(jn)[:3,:3]
    X=np.eye(4); X[:3,:3]=np.linalg.inv(R0)@rotv(w,deg)[:3,:3]@R0
    return {jn: local(jn)@X}
iu=names.index("upperarm02.L"); il=names.index("lowerarm01.L")
lu=names.index("upperleg02.L"); ll=names.index("lowerleg01.L")
dom=J[np.arange(len(P)),np.argmax(W,axis=1)]
side=np.full(len(P),0)
side[dom==iu]=1; side[dom==il]=2; side[dom==lu]=3; side[dom==ll]=4

def landmarks(centre, axisdir, radius, sides):
    """widest pair perpendicular to axisdir among vertices near centre on given sides"""
    sel=np.zeros(len(P),bool)
    for s in sides: sel|=(side==s)
    sel&=np.linalg.norm(P-centre,axis=1)<radius
    Q=P[sel]; rel=Q-centre
    rel=rel-(rel@axisdir)[:,None]*axisdir            # project into the perpendicular plane
    u,s_,vt=np.linalg.svd(rel-rel.mean(0),full_matrices=False)
    d=vt[0]; t=rel@d
    i1=int(np.argmin(t)); i2=int(np.argmax(t))
    return Q[i1],Q[i2],d

def pen_clear(V, centre, sA, sB, radius=0.09):
    tu=I[(np.isin(side[I],sA)).all(1)]; tl=I[(np.isin(side[I],sB)).all(1)]
    best=None; worst=0.0
    for src_tri,dst_tri in ((tl,tu),(tu,tl)):
        if len(src_tri)==0 or len(dst_tri)==0: continue
        cen=V[dst_tri].mean(1); tree=cKDTree(cen)
        for v in np.unique(src_tri):
            p=V[v]
            if np.linalg.norm(p-centre)>radius: continue
            _,cand=tree.query(p,k=6); loc=None
            for t in np.atleast_1d(cand):
                tri=dst_tri[t]; a,b,c=V[tri[0]],V[tri[1]],V[tri[2]]
                # closest point on triangle (vectorised-free barycentric)
                n=np.cross(b-a,c-a); ln=np.linalg.norm(n)
                if ln<1e-12: continue
                n=n/ln; dd=(p-a)@n
                q=p-dd*n
                # inside test via barycentric
                v0=b-a; v1=c-a; v2=q-a
                d00=v0@v0; d01=v0@v1; d11=v1@v1; d20=v2@v0; d21=v2@v1
                den=d00*d11-d01*d01
                if abs(den)<1e-18: continue
                u_=(d11*d20-d01*d21)/den; v_=(d00*d21-d01*d20)/den
                if u_<-0.02 or v_<-0.02 or u_+v_>1.02: continue
                if loc is None or abs(dd)<abs(loc): loc=dd
            if loc is None: continue
            if loc<0: worst=max(worst,-loc)
            elif best is None or loc<best: best=loc
    return worst*1000, (best*1000 if best is not None else float('nan'))

def report(joint, parent_bone, child_bone, sA, sB, angles, tip_bone):
    C=world(name2node[joint])[:3,3]
    limbdir=world(name2node[child_bone])[:3,1]; limbdir/=np.linalg.norm(limbdir)
    p1,p2,axd=landmarks(C,limbdir,0.045,[1,2] if joint.startswith("lowerarm") else [3,4])
    axis=p2-p1; axis/=np.linalg.norm(axis)
    ang=np.degrees(np.arccos(abs(axis@limbdir)))
    print(f"\n{joint}: landmarks at {np.round(p1*1000,1)} and {np.round(p2*1000,1)}  separation {np.linalg.norm(p2-p1)*1000:.1f} mm")
    print(f"  axis {np.round(axis,4)}  angle to limb long axis {ang:.1f} deg")
    resttip=lbs()[P[:,1].argmax()] if False else None
    for deg in angles:
        for sign in (+1,-1):
            a=axis*sign
            Vp=lbs(posev(child_bone,a,deg))
            pen,cl=pen_clear(Vp,C,sA,sB)
            mv=np.linalg.norm(Vp-P,axis=1); tipi=int(np.argmax(mv))
            d=(Vp[tipi]-P[tipi])*1000
            print(f"   {deg:>4} deg sign {sign:+d}: penetration {pen:6.1f} mm  clearance {cl:6.2f} mm  furthest vertex travels {np.round(d,1)} mm (moved {mv[tipi]*1000:.1f})")
    return axis,ang
report("lowerarm01.L","upperarm02.L","lowerarm01.L",[1],[2],(120,144),"hand")
report("lowerleg01.L","upperleg02.L","lowerleg01.L",[3],[4],(90,135),"foot")
