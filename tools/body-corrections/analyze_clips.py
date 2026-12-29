import numpy as np, json
from skin import Rig
J=json.load(open('clips.json'))
def qslerp(a,b,t):
    d=float(a@b)
    if d<0: b=-b; d=-d
    if d>0.9995: q=a+t*(b-a); return q/np.linalg.norm(q)
    th=np.arccos(np.clip(d,-1,1)); s=np.sin(th)
    return (np.sin((1-t)*th)*a+np.sin(t*th)*b)/s
def qmat(q):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                     [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                     [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
def angles():
    def P(n): return r.W[r.node(n)][:3,3]
    down=P('Hips')-P('Neck1'); down/=np.linalg.norm(down)
    o={}
    for s in ('Right','Left'):
        sh=P(s+'Arm'); el=P('Radius.r' if s=='Right' else 'Radius.l'); wr=P(s+'Hand')
        ua=(el-sh)/np.linalg.norm(el-sh); fa=(wr-el)/np.linalg.norm(wr-el)
        o['abd'+s]=np.degrees(np.arccos(np.clip(ua@down,-1,1)))
        o['elb'+s]=np.degrees(np.arccos(np.clip(ua@fa,-1,1)))
        fwd=np.array([0,0,1.0]); fwd[1]=0
        o['flex'+s]=np.degrees(np.arccos(np.clip(ua@(fwd/np.linalg.norm(fwd)),-1,1)))
    t=P('Knee.r')-P('RightUpLeg'); t/=np.linalg.norm(t)
    o['hip']=np.degrees(np.arccos(np.clip(t@down,-1,1)))
    return o
rows=[]
for name,c in J.items():
    best={'abd':0,'elb':0,'hip':0,'flex':0}; at={}
    for i in range(49):
        t=c['duration']*i/48
        r.W=r.world(); r.local=[l.copy() for l in r._base_local]
        for bone,tr in c['tracks'].items():
            times=np.array(tr['times']); vals=np.array(tr['values']).reshape(-1,4)
            k=int(np.searchsorted(times,t)); k=min(max(k,1),len(times)-1)
            t0,t1=times[k-1],times[k]; u=0 if t1==t0 else (t-t0)/(t1-t0)
            q=qslerp(vals[k-1],vals[k],u)
            n=r.node(bone); L=r.local[n].copy(); L[:3,:3]=qmat(q); r.local[n]=L
        r.W=r.world(); a=angles()
        for k,key in (('abd',max(a['abdRight'],a['abdLeft'])),('elb',max(a['elbRight'],a['elbLeft'])),('hip',a['hip']),('flex',max(a['flexRight'],a['flexLeft']))):
            if key>best[k]: best[k]=key; at[k]=round(t,2)
    rows.append((name,c['duration'],best['abd'],at.get('abd'),best['elb'],at.get('elb'),best['hip'],at.get('hip'),best['flex'],at.get('flex')))
    r=Rig('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
    r._base_local=[l.copy() for l in r.local]
rows.sort(key=lambda x:-x[2])
print('%-26s %6s %7s %5s %7s %5s %7s %5s'%('clip','dur','abduct','@t','elbow','@t','hip','@t'))
for x in rows[:14]:
    print('%-26s %6.2f %7.1f %5.2f %7.1f %5.2f %7.1f %5.2f'%(x[0],x[1],x[2],x[3] or 0,x[4],x[5] or 0,x[6],x[7] or 0))
print()
print('MAX abduction any clip %.1f (%s)'%max((x[2],x[0]) for x in rows))
print('MAX elbow flexion any clip %.1f (%s)'%max((x[4],x[0]) for x in rows))
print('MAX hip flexion any clip %.1f (%s)'%max((x[6],x[0]) for x in rows))
print('MAX shoulder forward flexion %.1f (%s)'%max((x[8],x[0]) for x in rows))
