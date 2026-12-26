"""Original schematic HIIT reference clips. No external footage, audio or packages beyond Pillow.
Coordinates are joint targets; two-link IK maintains consistent limb length whenever possible.
Render: python3 scripts/generate-hiit15-demo.py [output_dir], ffmpeg on PATH.
"""
from PIL import Image, ImageDraw
import math, pathlib, subprocess, sys, json, hashlib

W,H=640,360
FLOOR=311
OUT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'public/hiit15-media')
OUT.mkdir(parents=True,exist_ok=True)
FPS=24
# Body coordinate convention: hips, shoulder centre, left/right ankles, left/right wrists.
def p(x,y): return (float(x),float(y))
def pose(h,s,a,b,l,r,front=False): return (p(*h),p(*s),p(*a),p(*b),p(*l),p(*r),front)
def smooth(t): return t*t*(3-2*t)
def mix(a,b,f): return tuple((1-f)*x+f*y for x,y in zip(a,b))
def ik(a,b,l1,l2,sign):
    dx,dy=b[0]-a[0],b[1]-a[1]; dist=math.hypot(dx,dy)
    if dist<1e-5: dx,dy,dist=0,1,1
    ux,uy=dx/dist,dy/dist
    d=max(abs(l1-l2)+.005,min(dist,l1+l2-.005))
    k=(l1*l1-l2*l2+d*d)/(2*d)
    bend=math.sqrt(max(0,l1*l1-k*k))*sign
    return (a[0]+ux*k-uy*bend,a[1]+uy*k+ux*bend),(a[0]+ux*d,a[1]+uy*d)
def unit(a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]; d=max(1e-8,math.hypot(dx,dy));return dx/d,dy/d
def shifted(q,dx,dy): return (q[0]+dx,q[1]+dy)
def polygon_between(a,b,wa,wb):
    ux,uy=unit(a,b);nx,ny=-uy,ux
    return [shifted(a,nx*wa,ny*wa),shifted(b,nx*wb,ny*wb),shifted(b,-nx*wb,-ny*wb),shifted(a,-nx*wa,-ny*wa)]
def render(P):
    hip,shoulder,foot_l,foot_r,hand_l,hand_r,front=P
    im=Image.new('RGB',(W,H),'#f2f6fc');d=ImageDraw.Draw(im)
    # restrained training studio; no visual noise, no external logos
    for y in range(0,H):
        t=y/H; color=(int(244-14*t),int(248-9*t),int(254-5*t));d.line([(0,y),(W,y)],fill=color)
    d.rounded_rectangle((55,33,585,334),radius=29,fill='#eef4fa',outline='#e2e9f2',width=1)
    d.line((94,FLOOR+9,546,FLOOR+9),fill='#cbd8e7',width=2)
    d.ellipse((min(foot_l[0],foot_r[0])-35,FLOOR+2,max(foot_l[0],foot_r[0])+35,FLOOR+13),fill='#dce6f0')
    # guide line very subtle
    skin='#c78d6c'; far_skin='#a56f58'; shirt='#2b70d9'; far_shirt='#1a4f9e'; shorts='#22334f'; far_shorts='#14233e'; shoe='#263c59'; sole='#f9fcff'
    ux,uy=unit(hip,shoulder); lateral=(-uy,ux)
    if front: shoulder_offsets=[(-18,0),(18,0)]; hip_offsets=[(-12,0),(12,0)]
    else: shoulder_offsets=[(-5,-2),(5,2)];hip_offsets=[(-5,0),(4,0)]
    def circle(q,r,col): d.ellipse((q[0]-r,q[1]-r,q[0]+r,q[1]+r),fill=col)
    def limb(a,b,c,w1,w2,c1,c2):
        d.polygon(polygon_between(a,b,w1/2,w2/2),fill=c1)
        circle(a,w1/2,c1);circle(b,w2/2,c1)
        d.polygon(polygon_between(b,c,w2/2,max(4,w2*.31)),fill=c2)
        circle(b,w2/2,c2);circle(c,max(4,w2*.31),c2)
    def draw_leg(index,far):
        h=shifted(hip,*hip_offsets[index]); ankle=[foot_l,foot_r][index]
        if front:
            # Flexion is mostly sagittal in a front view; project it rather than bowing knees out.
            knee=(h[0]*.42+ankle[0]*.58, h[1]*.46+ankle[1]*.54); a=ankle
        else:
            knee,a=ik(h,ankle,60,57,-1)
        col=far_skin if far else skin; cloth=far_shorts if far else shorts
        # upper 48% of thigh covered in shorts
        top=mix(h,knee,.46)
        limb(h,knee,a,22,15,col,col)
        d.polygon(polygon_between(h,top,13,11),fill=cloth);circle(h,12,cloth)
        # trainer: compact heel-to-toe silhouette appropriate to frontal/profile view
        if front:
            d.rounded_rectangle((a[0]-11,a[1]-3,a[0]+11,a[1]+9),radius=5,fill=shoe)
            d.rounded_rectangle((a[0]-11,a[1]+5,a[0]+11,a[1]+9),radius=2,fill=sole)
        else:
            d.rounded_rectangle((a[0]-7,a[1]-4,a[0]+17,a[1]+8),radius=5,fill=shoe)
            d.rounded_rectangle((a[0]-7,a[1]+4,a[0]+17,a[1]+8),radius=2,fill=sole)
    def draw_arm(index,far):
        shoulder_joint=shifted(shoulder,*shoulder_offsets[index]);wrist=[hand_l,hand_r][index]
        if front: sign=1 if index==0 else -1
        else: sign=1
        elbow,e=ik(shoulder_joint,wrist,37,35,sign)
        col=far_skin if far else skin
        limb(shoulder_joint,elbow,e,17,11,col,col)
        cuff=mix(shoulder_joint,elbow,.27)
        d.polygon(polygon_between(shoulder_joint,cuff,10,8),fill=far_shirt if far else shirt);circle(shoulder_joint,10,far_shirt if far else shirt)
        circle(e,5.2,col)
    draw_leg(0,True);draw_arm(0,True)
    # athletic tee and shorts, neutral spine held by keyframed torso orientation
    d.polygon(polygon_between(hip,shoulder,17 if front else 16,21 if front else 16),fill=shirt)
    circle(hip,16,shorts)
    d.polygon(polygon_between(shifted(hip,ux*12,uy*12),hip,17,17),fill=shorts)
    # shoulder seam and minimal highlight
    d.line([shifted(shoulder,lateral[0]*15,lateral[1]*15),shifted(shoulder,-lateral[0]*15,-lateral[1]*15)],fill='#78a8f2',width=2)
    draw_leg(1,False);draw_arm(1,False)
    neck=shifted(shoulder,ux*11,uy*11);head=shifted(shoulder,ux*30,uy*30)
    d.line((shoulder,neck),fill=skin,width=12);circle(head,16,skin)
    if front:
        d.arc((head[0]-16,head[1]-16,head[0]+16,head[1]+16),180,360,fill='#20314a',width=8)
    else:
        d.arc((head[0]-16,head[1]-16,head[0]+16,head[1]+16),140,310,fill='#20314a',width=7)
        nose=shifted(head,lateral[0]*14,lateral[1]*14);circle(nose,3,skin)
    return im

# Standing, profile, with grounded ankle centre at FLOOR.
def side(hip=(309,194),shoulder=(309,124),a=(305,311),b=(312,311),l=(295,185),r=(337,145)):
    return pose(hip,shoulder,a,b,l,r)
def front(hip=(310,194),shoulder=(310,124),a=(291,311),b=(329,311),l=(289,195),r=(331,195)):
    return pose(hip,shoulder,a,b,l,r,True)
def frames(keys,t):
    t%=1.0
    for (ta,a),(tb,b) in zip(keys,keys[1:]):
        if t<=tb:
            f=smooth((t-ta)/max(1e-6,tb-ta));return tuple(mix(x,y,f) for x,y in zip(a[:6],b[:6]))+(a[6],)
    return keys[-1][1]
def marching(high=False,slow=False,running=False):
    # One foot remains supported for walking. Running adds a short aerial phase.
    center=side(a=(303,311),b=(314,311),l=(295,181),r=(339,147))
    lift=228 if high else (275 if slow else 255)
    x=356 if high else (337 if slow else 350)
    up=side(hip=(310,194),shoulder=(310,124),a=(x,lift),b=(313,311),l=(295,182),r=(344,144))
    down=side(hip=(310,194),shoulder=(310,124),a=(304,311),b=(x,lift),l=(344,144),r=(295,182))
    if running:
        air1=side(hip=(310,180),shoulder=(310,110),a=(308,289),b=(333,281),l=(294,166),r=(342,130))
        air2=side(hip=(310,180),shoulder=(310,110),a=(333,281),b=(308,289),l=(342,130),r=(294,166))
        return [(0,up),(.25,air1),(.5,down),(.75,air2),(1,up)]
    return [(0,center),(.25,up),(.5,center),(.75,down),(1,center)]
stand=side(l=(288,201),r=(331,201))
squat=side(hip=(276,249),shoulder=(316,191),a=(305,311),b=(312,311),l=(373,190),r=(378,192))
partial=side(hip=(289,223),shoulder=(313,157),a=(305,311),b=(312,311),l=(366,154),r=(369,157))
jump=side(hip=(308,167),shoulder=(308,97),a=(305,279),b=(312,279),l=(292,42),r=(323,44))
def squat_keys(jumping):
    if jumping:return [(0,stand),(.26,squat),(.44,jump),(.60,partial),(.83,stand),(1,stand)]
    return [(0,stand),(.40,squat),(.58,squat),(.96,stand),(1,stand)]
# Burpee floor support: wrists beneath/near shoulders.
crouch=side(hip=(288,243),shoulder=(359,242),a=(305,311),b=(319,311),l=(354,312),r=(366,314))
plank=side(hip=(295,259),shoulder=(365,242),a=(191,310),b=(196,311),l=(360,312),r=(370,314))
step1=side(hip=(295,259),shoulder=(365,242),a=(191,310),b=(316,311),l=(360,312),r=(370,314))
step2=side(hip=(295,259),shoulder=(365,242),a=(312,311),b=(196,311),l=(360,312),r=(370,314))
hop=side(hip=(295,237),shoulder=(365,242),a=(249,260),b=(256,260),l=(360,312),r=(370,314))
burpee=[(0,stand),(.16,squat),(.27,crouch),(.33,hop),(.42,plank),(.53,plank),(.60,hop),(.68,crouch),(.78,partial),(.87,jump),(1,stand)]
step_mid1=side(hip=(292,242),shoulder=(362,242),a=(265,280),b=(312,311),l=(358,312),r=(368,314))
step_mid2=side(hip=(295,245),shoulder=(365,242),a=(201,311),b=(274,289),l=(360,312),r=(370,314))
step_mid3=side(hip=(295,245),shoulder=(365,242),a=(274,289),b=(201,311),l=(360,312),r=(370,314))
step_mid4=side(hip=(292,242),shoulder=(362,242),a=(312,311),b=(265,280),l=(358,312),r=(368,314))
stepburpee=[(0,stand),(.12,squat),(.22,crouch),(.28,step_mid1),(.34,step1),(.40,step_mid2),(.46,plank),(.54,step_mid3),(.60,step2),(.66,step_mid4),(.73,crouch),(.91,stand),(1,stand)]
# Mountain climber: shoulder fixed, hips near plank line, one leg extended.
tuck_l=side(hip=(295,259),shoulder=(365,242),a=(305,298),b=(196,311),l=(360,312),r=(370,314))
tuck_r=side(hip=(295,259),shoulder=(365,242),a=(191,310),b=(311,303),l=(360,312),r=(370,314))
swing_l=side(hip=(295,245),shoulder=(365,242),a=(274,289),b=(201,311),l=(360,312),r=(370,314))
swing_r=side(hip=(295,245),shoulder=(365,242),a=(201,311),b=(274,289),l=(360,312),r=(370,314))
climber=[(0,tuck_l),(.125,swing_l),(.25,plank),(.375,swing_r),(.50,tuck_r),(.625,swing_r),(.75,plank),(.875,swing_l),(1,tuck_l)]
# frontal lateral hops: both feet off ground briefly, soft two-foot landing
landL=front(hip=(264,221),shoulder=(264,151),a=(243,311),b=(285,311),l=(230,211),r=(298,211))
landR=front(hip=(376,221),shoulder=(376,151),a=(355,311),b=(397,311),l=(342,211),r=(410,211))
airR=front(hip=(318,169),shoulder=(318,99),a=(299,281),b=(337,281),l=(287,164),r=(349,164))
airL=front(hip=(318,169),shoulder=(318,99),a=(299,281),b=(337,281),l=(287,164),r=(349,164))
lateraljumps=[(0,landL),(.25,airR),(.5,landR),(.75,airL),(1,landL)]
# side steps: move leading foot then trailing foot, never both airborne.
sideL=front(hip=(265,199),shoulder=(265,129),a=(247,311),b=(283,311),l=(235,191),r=(295,191))
sideR=front(hip=(375,199),shoulder=(375,129),a=(357,311),b=(393,311),l=(345,191),r=(405,191))
stepR=front(hip=(292,201),shoulder=(292,131),a=(247,311),b=(335,278),l=(262,190),r=(328,178))
wideR=front(hip=(318,207),shoulder=(318,137),a=(247,311),b=(393,311),l=(286,195),r=(350,195))
closeR=front(hip=(353,201),shoulder=(353,131),a=(330,278),b=(393,311),l=(320,178),r=(388,190))
stepL=front(hip=(348,201),shoulder=(348,131),a=(305,278),b=(393,311),l=(316,178),r=(382,190))
wideL=wideR
closeL=front(hip=(287,201),shoulder=(287,131),a=(247,311),b=(310,278),l=(252,190),r=(320,178))
lateralstep=[(0,sideL),(.13,stepR),(.25,wideR),(.38,closeR),(.5,sideR),(.63,stepL),(.75,wideL),(.88,closeL),(1,sideL)]
# Standing cross-body knee drive, one support foot and opposite arm elevated.
standing=front()
standing_profile=side(l=(294,193),r=(324,193))
standingL=side(hip=(310,194),shoulder=(310,124),a=(351,239),b=(312,311),l=(288,184),r=(341,62))
standingR=side(hip=(310,194),shoulder=(310,124),a=(305,311),b=(351,239),l=(341,62),r=(288,184))
standingclimb=[(0,standing_profile),(.22,standingL),(.5,standing_profile),(.72,standingR),(1,standing_profile)]
breathe_down=front(l=(290,195),r=(330,195))
breathe_up=front(hip=(310,198),shoulder=(310,127),a=(291,311),b=(329,311),l=(262,181),r=(358,181))
breathing=[(0,breathe_down),(.45,breathe_up),(.55,breathe_up),(1,breathe_down)]
mob_open=front(hip=(310,215),shoulder=(310,145),a=(286,311),b=(334,311),l=(252,132),r=(368,132))
mob_tall=front(hip=(310,199),shoulder=(310,129),a=(286,311),b=(334,311),l=(260,112),r=(360,112))
mobility=[(0,standing),(.23,mob_tall),(.46,mob_open),(.66,mob_open),(.88,standing),(1,standing)]
CLIPS={
 'high-knees':(2.0,marching(high=True,running=True),.50),
 'burpees':(4.8,burpee,.43),
 'lateral-jumps':(2.0,lateraljumps,.25),
 'mountain-climbers':(2.0,climber,0),
 'squat-jumps':(2.5,squat_keys(True),.26),
 'march':(2.4,marching(high=True),.25),
 'step-burpee':(5.5,stepburpee,.49),
 'lateral-step':(3.5,lateralstep,.25),
 'standing-climber':(3.2,standingclimb,.22),
 'squat':(3.2,squat_keys(False),.42),
 'gentle-march':(3.2,marching(slow=True),.25),
 'mobility':(4.0,mobility,.46),
 'breathing':(5.0,breathing,.45),
}
manifest=[]
for name,(seconds,keys,poster_t) in CLIPS.items():
    mp4=OUT/(name+'.mp4');poster=OUT/(name+'.webp')
    proc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart',str(mp4)],stdin=subprocess.PIPE)
    n=round(seconds*FPS)
    def camera(t):
        img=render(frames(keys,t))
        bounds=(126,146,462,335) if name=='mountain-climbers' else (48,20,592,326)
        return img.crop(bounds).resize((W,H),Image.Resampling.LANCZOS)
    for i in range(n):proc.stdin.write(camera(i/n).tobytes())
    proc.stdin.close()
    if proc.wait()!=0:raise RuntimeError(name)
    camera(poster_t).save(poster,'WEBP',quality=85)
    manifest.append({'file':mp4.name,'poster':poster.name,'frames':n,'durationSeconds':round(n/FPS,3),'videoBytes':mp4.stat().st_size,'posterBytes':poster.stat().st_size,'videoSha256':hashlib.sha256(mp4.read_bytes()).hexdigest(),'posterSha256':hashlib.sha256(poster.read_bytes()).hexdigest()})
(OUT/'manifest.json').write_text(json.dumps({'source':'Original Kyron motion diagrams, no audio or external assets','fps':FPS,'width':W,'height':H,'clips':manifest},indent=2)+'\n')
