"""Landmark tracking by barycentric coordinates on a fixed reference triangle.

Rule (specialist, 29 Dec 2026): identify a landmark on the ORIGINAL mesh as a material point, store
the reference triangle and its barycentric weights, and carry that same material point through every
deformation. Measure it against the corresponding deformed bone. Fixed vertex indices are acceptable
while topology and vertex identity are unchanged; a fresh nearest-surface projection is VALIDATION ONLY
and must never overwrite the tracked landmark.

Why this exists: the radiale landmark is a skin point 19.8 mm off the Radius bone. After the 9.3 mm
upper-arm correction a different vertex became the nearest surface point to the bone, and a fresh
projection read 345.9 mm - which looks like the arm growing by 20 mm. It is not the arm growing; it is a
different landmark being measured. The tracked material point does not move to a different vertex, so it
reports the actual change.
"""
import numpy as np

def closest_point_on_triangles(p, tris):
    """Return (tri_index, (u,v,w), point, distance) for the closest point on the triangle set."""
    a=tris[:,0]; b=tris[:,1]; c=tris[:,2]
    ab=b-a; ac=c-a; ap=p[None,:]-a
    d1=np.einsum('ij,ij->i',ab,ap); d2=np.einsum('ij,ij->i',ac,ap)
    bp=p[None,:]-b; d3=np.einsum('ij,ij->i',ab,bp); d4=np.einsum('ij,ij->i',ac,bp)
    cp=p[None,:]-c; d5=np.einsum('ij,ij->i',ab,cp); d6=np.einsum('ij,ij->i',ac,cp)
    va=d3*d6-d5*d4; vb=d5*d2-d1*d6; vc=d1*d4-d3*d2
    den=va+vb+vc; den=np.where(np.abs(den)<1e-20,1e-20,den)
    v=vb/den; w=vc/den; u=1-v-w
    inside=(u>=0)&(v>=0)&(w>=0)
    q=a+v[:,None]*ab+w[:,None]*ac
    best=np.inf; bi=-1; bb=None
    if inside.any():
        d=np.linalg.norm(q-p[None,:],axis=1)
        d=np.where(inside,d,np.inf)
        bi=int(d.argmin()); best=float(d[bi]); bb=(u[bi],v[bi],w[bi])
    # edges, as a fallback when the closest point is on a triangle boundary
    for e,(s0,s1,i0,i1) in enumerate(((a,b,0,1),(b,c,1,2),(c,a,2,0))):
        d=s1-s0
        t=np.clip(np.einsum('ij,ij->i',p[None,:]-s0,d)/np.maximum(np.einsum('ij,ij->i',d,d),1e-20),0,1)
        qq=s0+t[:,None]*d
        dd=np.linalg.norm(qq-p[None,:],axis=1)
        k=int(dd.argmin())
        if dd[k]<best:
            best=float(dd[k]); bi=k
            bc=[0.0,0.0,0.0]; bc[i0]=1-t[k]; bc[i1]=t[k]; bb=tuple(bc)
    return bi,bb,best

def identify(P, I, point):
    """Identify a landmark on the reference mesh: reference triangle + barycentric weights."""
    tris=P[I]
    bi,bb,d=closest_point_on_triangles(np.asarray(point,float),tris)
    return {'tri':int(bi),'bary':bb,'rest_offset_mm':d*1000,'rest_tri_indices':I[bi].tolist()}

def material_point(P, I, lm):
    """Evaluate the tracked material point on any mesh with the same topology."""
    i0,i1,i2=I[lm['tri']]
    u,v,w=lm['bary']
    return u*P[i0]+v*P[i1]+w*P[i2]

def validate(P, I, lm, bone_point):
    """Validation only: fresh nearest-surface projection. Never overwrites the tracked landmark."""
    bi,bb,d=closest_point_on_triangles(np.asarray(bone_point,float),P[I])
    return {'nearest_tri':int(bi),'offset_mm':d*1000,'moved_triangle':int(bi)!=lm['tri']}
