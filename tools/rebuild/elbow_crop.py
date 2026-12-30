import sys, numpy as np
src=open("verify_skinned.py").read().split("# render rest and bent elbow side by side")[0].replace('path=sys.argv[1] if len(sys.argv)>1 else "out/anny_body_skinned.glb"','path=sys.argv[1]')
exec(src)
from PIL import Image, ImageDraw
E=world(name2node["lowerarm01.L"])[:3,3]
def render(V,size=320,half=0.13,threequarter=True):
    V=V.copy()
    if threequarter:            # turn the arm 35 deg so the inner elbow faces the camera
        a=np.radians(35.0); c,s=np.cos(a),np.sin(a)
        R=np.array([[c,0,s],[0,1,0],[-s,0,c]])
        V=(V-E)@R.T+E
    u=(V[:,0]-E[0])/half*size/2+size/2
    v=size/2-(V[:,1]-E[1])/half*size/2
    img=Image.new('RGB',(size,size),(255,255,255)); dr=ImageDraw.Draw(img)
    tri=V[I]; n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); ln=np.linalg.norm(n,axis=1); ln[ln==0]=1
    n=n/ln[:,None]; Lt=np.array([-0.4,0.35,0.85]); Lt/=np.linalg.norm(Lt)
    sh=0.30+0.70*np.clip(n@Lt,0,1); order=np.argsort(tri[:,:,2].mean(1))
    for t in order:
        a2=sh[t]; col=tuple(int(255*c2) for c2 in (0.80*a2+0.12,0.72*a2+0.12,0.68*a2+0.12))
        dr.polygon([(u[I[t,0]],v[I[t,0]]),(u[I[t,1]],v[I[t,1]]),(u[I[t,2]],v[I[t,2]])],fill=col)
    return img
panels=[]
for deg in (0,45,90,120,144):
    V=lbs(pose("lowerarm01.L",'x',deg))
    panels.append(render(V))
comp=Image.new('RGB',(320*5+16,320),(255,255,255))
for k,im in enumerate(panels): comp.paste(im,(k*324,0))
comp.save("out/elbow_crop_320.png"); print("saved")
