"""Original 3D HIIT instructional character, authored procedurally.
No external meshes, footage, sound or services. Blender Workbench 4.3.2.
Generate 24 fps assets: blender -b -t 6 --python scripts/generate-hiit15-demo.py -- /tmp/hiit15-frames all 24
The output directory contains intermediate frames and an encoded/ folder with MP4s, WebP posters and manifest.json.
"""
import bpy, math, sys, pathlib, subprocess, hashlib, json
from mathutils import Vector, Matrix
from math import pi, sin, cos
# self-contained exercise pose sequences inserted below
import math, pathlib, sys
FLOOR=311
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
crouch=side(hip=(288,243),shoulder=(359,239),a=(305,311),b=(319,311),l=(354,312),r=(366,314))
plank=side(hip=(295,267),shoulder=(365,239),a=(191,310),b=(196,311),l=(360,312),r=(370,314))
step1=side(hip=(295,243),shoulder=(365,239),a=(191,310),b=(316,311),l=(360,312),r=(370,314))
step2=side(hip=(295,243),shoulder=(365,239),a=(312,311),b=(196,311),l=(360,312),r=(370,314))
hop=side(hip=(295,237),shoulder=(365,239),a=(249,260),b=(256,260),l=(360,312),r=(370,314))
burpee=[(0,stand),(.16,squat),(.27,crouch),(.33,hop),(.42,plank),(.53,plank),(.60,hop),(.68,crouch),(.78,partial),(.87,jump),(1,stand)]
step_mid1=side(hip=(292,242),shoulder=(362,239),a=(265,280),b=(312,311),l=(358,312),r=(368,314))
step_mid2=side(hip=(295,245),shoulder=(365,239),a=(201,311),b=(274,289),l=(360,312),r=(370,314))
step_mid3=side(hip=(295,245),shoulder=(365,239),a=(274,289),b=(201,311),l=(360,312),r=(370,314))
step_mid4=side(hip=(292,242),shoulder=(362,239),a=(312,311),b=(265,280),l=(358,312),r=(368,314))
pike_two=side(hip=(295,241),shoulder=(365,239),a=(204,311),b=(210,311),l=(360,312),r=(370,314))
stepburpee=[(0,stand),(.11,squat),(.21,crouch),(.27,step_mid1),(.33,step1),(.39,step_mid2),(.43,pike_two),(.48,plank),(.52,plank),(.56,pike_two),(.61,step_mid3),(.66,step2),(.71,step_mid4),(.77,crouch),(.92,stand),(1,stand)]
# Mountain climber: shoulder fixed, hips near plank line, one leg extended.
tuck_l=side(hip=(295,259),shoulder=(365,239),a=(305,298),b=(196,311),l=(360,312),r=(370,314))
tuck_r=side(hip=(295,259),shoulder=(365,239),a=(191,310),b=(311,303),l=(360,312),r=(370,314))
swing_l=side(hip=(295,245),shoulder=(365,239),a=(274,289),b=(201,311),l=(360,312),r=(370,314))
swing_r=side(hip=(295,245),shoulder=(365,239),a=(201,311),b=(274,289),l=(360,312),r=(370,314))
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
standingL=side(hip=(310,194),shoulder=(310,124),a=(351,239),b=(312,311),l=(288,184),r=(340,42))
standingR=side(hip=(310,194),shoulder=(310,124),a=(305,311),b=(351,239),l=(340,42),r=(288,184))
reachL=side(hip=(310,194),shoulder=(310,124),a=(326,284),b=(312,311),l=(288,184),r=(373,108))
reachR=side(hip=(310,194),shoulder=(310,124),a=(305,311),b=(326,284),l=(373,108),r=(288,184))
standingclimb=[(0,standing_profile),(.11,reachL),(.22,standingL),(.36,reachL),(.5,standing_profile),(.61,reachR),(.72,standingR),(.86,reachR),(1,standing_profile)]
breathe_down=front(l=(290,195),r=(330,195))
breathe_up=front(hip=(310,198),shoulder=(310,127),a=(291,311),b=(329,311),l=(262,181),r=(358,181))
breathing=[(0,breathe_down),(.45,breathe_up),(.55,breathe_up),(1,breathe_down)]
mob_open=front(hip=(310,215),shoulder=(310,145),a=(286,311),b=(334,311),l=(236,160),r=(384,160))
mob_tall=front(hip=(310,199),shoulder=(310,129),a=(286,311),b=(334,311),l=(235,114),r=(385,114))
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
SCALE=.0075
Z=Vector((0,0,1))
def v(x):return Vector(x)
def normal(x):
    return x.normalized() if x.length>1e-7 else Z.copy()
def blendv(a,b,t):return a.lerp(b,t)
def basis(axis, side):
    u=normal(axis);r=side-u*side.dot(u)
    if r.length < 1e-6:r=Vector((1,0,0))-u*u.x
    r.normalize();f=normal(r.cross(u));return r,f,u
def co(point,depth=0):
    x,y=point
    return Vector(((x-320)*SCALE,depth,(FLOOR-y)*SCALE+.068))
def ik3(a,b,l1,l2,bend):
    diff=b-a;length=diff.length
    axis=normal(diff)
    d=min(max(length,abs(l1-l2)+.0001),l1+l2-.0002)
    e=normal(bend-axis*axis.dot(bend))
    # when perfectly parallel to preferred direction, choose the down/up-plane fallback
    if abs(e.dot(axis))>.99:e=normal(Z-axis*axis.z)
    along=(l1*l1-l2*l2+d*d)/(2*d)
    height=math.sqrt(max(0,l1*l1-along*along))
    return a+axis*along+e*height,a+axis*d
def color(hex):
    s=hex.lstrip('#')
    return tuple(int(s[i:i+2],16)/255 for i in (0,2,4))+(1.0,)
SKIN=color('bb886b')
TEE=color('276ad1')
TEE_DARK=color('124783')
SHORT=color('1e2c43')
SOLE=color('dbe3ea')
SHOE=color('34475f')
SHOE_PANEL=color('f2f4f8')
HAIR=color('292726')
EYE=color('282721')
WHITE=color('f3ece2')
MOUTH=color('956a55')
SEAM=color('598bca')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='BLENDER_WORKBENCH'
sh=scene.display.shading
sh.light='STUDIO';sh.color_type='OBJECT';sh.show_shadows=True;sh.show_cavity=True
sh.cavity_type='BOTH';sh.curvature_ridge_factor=1.05;sh.curvature_valley_factor=.80;sh.cavity_ridge_factor=1.1;sh.cavity_valley_factor=1.0
sh.show_specular_highlight=False;sh.show_object_outline=False;sh.background_type='WORLD'
sh.shadow_intensity=.12
sh.studio_light='outdoor.sl'
sh.curvature_ridge_factor=.30;sh.curvature_valley_factor=.25;sh.cavity_ridge_factor=.35;sh.cavity_valley_factor=.45
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.9,.94,.98)
scene.view_settings.view_transform='Standard'
scene.view_settings.look='None'
scene.view_settings.exposure=.43
scene.view_settings.gamma=1.03
try: sh.studiolight_rotate_z=.20
except:pass
scene.render.resolution_x=640;scene.render.resolution_y=360;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
try:scene.display.render_aa='8'
except:pass
scene.render.fps=24
def setcolor(o,c):
    o.color=c
    mat=bpy.data.materials.new(o.name+'_mat');mat.diffuse_color=c
    o.data.materials.append(mat)
def smoothmesh(o):
    for polygon in o.data.polygons:polygon.use_smooth=True
class Tube:
    def __init__(self,name,color,nrings,nseg=24):
        self.N=nrings;self.S=nseg
        mesh=bpy.data.meshes.new(name)
        vs=[(0,0,0)]*(nrings*nseg)
        faces=[]
        for i in range(nrings-1):
            for j in range(nseg):
                a=i*nseg+j;b=i*nseg+(j+1)%nseg;c=(i+1)*nseg+(j+1)%nseg;d=(i+1)*nseg+j
                faces.append((a,b,c,d))
        faces.append(tuple(reversed(range(nseg))));faces.append(tuple((nrings-1)*nseg+j for j in range(nseg)))
        mesh.from_pydata(vs,[],faces);mesh.update()
        self.obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(self.obj);setcolor(self.obj,color);smoothmesh(self.obj)
    def update(self,centers,radii,side):
        coords=[]
        for i,(c,rad) in enumerate(zip(centers,radii)):
            if i==0:tangent=centers[1]-c
            elif i==len(centers)-1:tangent=c-centers[i-1]
            else:tangent=normal(c-centers[i-1])+normal(centers[i+1]-c)
            r,f,u=basis(tangent,side)
            rr,rf=rad
            for j in range(self.S):
                a=2*pi*j/self.S
                q=c+r*(rr*cos(a))+f*(rf*sin(a))
                coords.extend(q)
        self.obj.data.vertices.foreach_set('co',coords);self.obj.data.update()
def ellipsoid(name,c):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,radius=1)
    o=bpy.context.object;o.name=name;setcolor(o,c);smoothmesh(o);return o
def setell(o,center,side,forward,up,scale):
    o.location=center
    m=Matrix((side,forward,up)).transposed()
    if m.determinant()<0:m=Matrix((-side,forward,up)).transposed()
    o.rotation_euler=m.to_euler();o.scale=scale
def set_axis_ell(o,center,axis,side,scale):
    r,f,u=basis(axis,side);setell(o,center,r,f,u,scale)
# Long soft shadow and subtle floor; no distracting labels in media.
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,0))
floor=bpy.context.object;floor.name='Light blue training studio floor';setcolor(floor,color('f4f7fa'))
# Matte accent mat under floor poses is intentionally omitted: all movements require clear ground contact.
shirt=Tube('Athletic performance shirt',TEE,12)
pelvis=Tube('Training shorts waist and seat',SHORT,8)
neck=Tube('Neck',SKIN,5)
head=Tube('Sculpted head',SKIN,11,32)
hair=ellipsoid('Short dark hair',HAIR)
nose=ellipsoid('Nose',SKIN)
mouth=ellipsoid('Neutral lips',MOUTH)
ears=[ellipsoid('Ear '+str(i),SKIN) for i in range(2)]
eyes=[ellipsoid('Eye '+str(i),WHITE) for i in range(2)]
irises=[ellipsoid('Pupil '+str(i),EYE) for i in range(2)]
brows=[ellipsoid('Eyebrow '+str(i),HAIR) for i in range(2)]
class Limb:
    def __init__(self,side):
        self.leg=Tube(side+' continuous leg',SKIN,13)
        self.shorts=Tube(side+' fabric shorts',SHORT,7)
        self.arm=Tube(side+' continuous arm',SKIN,13)
        self.sleeve=Tube(side+' shirt sleeve',TEE,7)
        self.hand=ellipsoid(side+' hand',SKIN)
        self.thumb=ellipsoid(side+' thumb',SKIN)
        self.fingers=[ellipsoid(side+' finger '+str(j),SKIN) for j in range(4)]
        self.shoe=ellipsoid(side+' athletic shoe upper',SHOE_PANEL)
        self.shoegray=ellipsoid(side+' shoe side panel',SHOE)
        self.sole=ellipsoid(side+' athletic shoe sole',SOLE)
        self.heel=ellipsoid(side+' heel collar',SHOE)
        self.laces=[ellipsoid(side+' lace '+str(i),WHITE) for i in range(3)]
    def draw(self, h,k,a, s,e,w, side,forward,ground_hand):
        # Continuous skin rings: broad thigh/deltoid, reduced knee/elbow, calf/forearm taper.
        c=[h.lerp(k,t) for t in (0,.14,.31,.52,.72,.9,1.0)]+[k.lerp(a,t) for t in (.14,.31,.51,.72,.9,1.0)]
        rad=[(.086,.085),(.087,.091),(.082,.093),(.075,.086),(.065,.073),(.054,.057),(.052,.052),(.054,.062),(.065,.073),(.062,.069),(.048,.052),(.037,.039),(.034,.036)]
        self.leg.update(c,rad,side)
        cloth=[h.lerp(k,t) for t in (-.09,0,.13,.25,.37,.45,.49)]
        self.shorts.update(cloth,[(.102,.1),(.101,.104),(.099,.104),(.097,.103),(.094,.1),(.091,.098),(.09,.096)],side)
        c=[s.lerp(e,t) for t in (0,.12,.28,.48,.71,.90,1.0)]+[e.lerp(w,t) for t in (.15,.32,.52,.72,.90,1.0)]
        rad=[(.069,.072),(.074,.076),(.072,.074),(.065,.071),(.054,.058),(.045,.046),(.043,.043),(.046,.05),(.049,.052),(.043,.047),(.034,.037),(.028,.031),(.028,.03)]
        self.arm.update(c,rad,side)
        cs=[s.lerp(e,t) for t in (-.12,0,.12,.22,.32,.39,.42)]
        self.sleeve.update(cs,[(.074,.077),(.079,.083),(.081,.083),(.079,.081),(.076,.079),(.071,.075),(.070,.074)],side)
        # Hands stay close to wrists. A floor hand opens forward with a low flat palm.
        if ground_hand:
            u=normal(Vector((forward.x,forward.y,0)))
            set_axis_ell(self.hand,w+u*.041-Z*.019,u,side,(.038,.019,.063))
            set_axis_ell(self.thumb,w+u*.021+side*.032-Z*.014,u,side,(.013,.013,.029))
            for j,o in enumerate(self.fingers):
                offset=(j-1.5)*.015
                set_axis_ell(o,w+u*(.072+.003*(j==1))+side*offset-Z*.022,u,side,(.008,.010,.033-.004*abs(j-1.25)))
        else:
            u=normal(w-e)
            set_axis_ell(self.hand,w+u*.034,u,side,(.034,.028,.049))
            set_axis_ell(self.thumb,w+u*.024+side*.025,u,side,(.014,.015,.028))
            for j,o in enumerate(self.fingers):
                offset=(j-1.5)*.014
                set_axis_ell(o,w+u*.060+side*offset,u,side,(.0075,.012,.019))
        # Whole shoe: forward toe, upstanding heel, solid sole, integrated lace detailing.
        f=normal(Vector((forward.x,forward.y,0)))
        r=normal(Vector((side.x,side.y,0)))
        toe_angle=.40*max(0,min(1,((h-a).dot(f)-.50)/.19)) if ground_hand else 0.
        f=normal(f*cos(toe_angle)-Z*sin(toe_angle));shoe_up=normal(f.cross(r))
        if shoe_up.z<0:shoe_up=-shoe_up
        setell(self.sole,a+f*.065-shoe_up*.053,r,f,shoe_up,(.055,.137,.018))
        setell(self.shoe,a+f*.064-shoe_up*.020,r,f,shoe_up,(.052,.126,.044))
        setell(self.shoegray,a+f*.055-shoe_up*.025,r,f,shoe_up,(.053,.089,.025))
        setell(self.heel,a-f*.013+shoe_up*.011,r,f,shoe_up,(.047,.053,.045))
        for i,lace in enumerate(self.laces):
            setell(lace,a+f*(.036+i*.022)+shoe_up*.023,r,f,shoe_up,(.035,.0055,.0055))
limbs=[Limb('Left'),Limb('Right')]
bpy.ops.object.camera_add()
camera=bpy.context.object;scene.camera=camera;camera.data.type='ORTHO';camera.data.lens=50
def look(loc,target,scale):
    camera.location=loc;camera.rotation_euler=(v(target)-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=scale
def draw_body(P,exercise):
    hip2,s2,a2,b2,l2,r2,front=P
    if exercise=='lateral-step':
        hip2,s2,a2,b2,l2,r2=[(320+(q[0]-320)*.82,q[1]) for q in (hip2,s2,a2,b2,l2,r2)]
    hip=co(hip2);shldr=co(s2)
    side=Vector((1,0,0)) if front else Vector((0,1,0))
    up=normal(shldr-hip);side,forward,up=basis(up,side)
    # Horizontal forward is fixed for the exercise, while torso/head align with the spine.
    fixedf=Vector((0,-1,0)) if front else Vector((1,0,0))
    centers=[hip.lerp(shldr,t) for t in (-.13,-.04,.06,.17,.28,.39,.50,.61,.73,.84,.94,1.015)]
    shirt.update(centers,[(.147,.104),(.15,.105),(.143,.107),(.135,.105),(.13,.106),(.142,.11),(.153,.12),(.167,.132),(.183,.136),(.194,.128),(.191,.116),(.146,.091)],side)
    pcent=[hip+up*t for t in (-.124,-.10,-.070,-.034,0,.044,.078,.10)]
    pelvis.update(pcent,[(.113,.093),(.144,.114),(.156,.125),(.164,.13),(.164,.129),(.156,.119),(.146,.111),(.145,.106)],side)
    ncent=[shldr+up*t for t in (.012,.037,.063,.087,.106)]
    neck.update(ncent,[(.069,.064),(.062,.059),(.056,.053),(.055,.052),(.057,.058)],side)
    hc=shldr+up*.190+forward*.008
    hcent=[hc+up*t for t in (-.101,-.083,-.063,-.040,-.014,.013,.043,.072,.095,.113,.122)]
    head.update(hcent,[(.038,.044),(.047,.061),(.062,.075),(.072,.083),(.077,.089),(.077,.09),(.074,.087),(.067,.079),(.054,.064),(.032,.040),(.003,.003)],side)
    setell(hair,hc+up*.062-forward*.010,side,forward,up,(.080,.086,.064))
    setell(nose,hc+forward*.081+up*.004,side,forward,up,(.014,.019,.025))
    setell(mouth,hc+forward*.081-up*.050,side,forward,up,(.026,.007,.0035))
    for i,sgn in enumerate((-1,1)):
        setell(ears[i],hc+side*(sgn*.077)-forward*.005-up*.001,side,forward,up,(.014,.021,.033))
        eye=hc+forward*.077+up*.027+side*(sgn*.029)
        setell(eyes[i],eye,side,forward,up,(.013,.005,.006))
        setell(irises[i],eye+forward*.004,side,forward,up,(.0045,.003,.0045))
        setell(brows[i],eye+up*.017,side,forward,up,(.017,.006,.004))
    # Joints share continuous muscle meshes. Solve each limb with exact lengths and anatomically meaningful bend.
    for i,sgn in enumerate((-1,1)):
        if front:
            h=hip+side*(sgn*.095);s=shldr+side*(sgn*.175)
            ankle=co((a2,b2)[i]); ankle.y=0
            wrist=co((l2,r2)[i]); wrist.y=-.065
        else:
            h=hip+side*(sgn*.095)
            s=shldr+side*(sgn*.175)
            ankle=co((a2,b2)[i],sgn*.095)
            wrist=co((l2,r2)[i],sgn*.175)
        if not front and shldr.z < .85:
            behind=h.x-ankle.x
            # Full high-plank support is extended, not kneeling. Smoothly correct the rear foot
            # along the ground where the projected pose approaches the supported extended leg.
            blend=max(0,min(1,(behind-.55)/.17))*max(0,min(1,(.15-ankle.z)/.07))
            if blend > 0:
                ankle.z=ankle.z*(1-blend)+.135*blend
                dy=ankle.y-h.y;dz=ankle.z-h.z
                reach=117*SCALE-.0005
                desired=h.x-math.sqrt(max(0,reach*reach-dy*dy-dz*dz))
                ankle.x=ankle.x*(1-blend)+desired*blend
        knee,ankle=ik3(h,ankle,60*SCALE,57*SCALE,fixedf)
        elbow,wrist=ik3(s,wrist,37*SCALE,35*SCALE,-fixedf if i==0 or not front else -fixedf)
        floor_hand=wrist.z<.145 and shldr.z<.85
        limbs[i].draw(h,knee,ankle,s,elbow,wrist,side,fixedf,floor_hand)
def select_camera(name):
    if name=='mountain-climbers':
        look((2.1,-7.8,2.6),(-.28,0,.45),2.4)
    elif name in ('lateral-jumps','lateral-step','mobility','breathing'):
        look((1.65,-8.8,3.2),(0,0,1.0 if name in ('lateral-jumps','lateral-step') else 1.05),4.14 if name in ('lateral-jumps','lateral-step') else 3.85)
    else:
        look((3.3,-8.4,3.1),(-.04,0,1.13 if name in ('burpees','squat-jumps') else (1.08 if name=='standing-climber' else 1.0)),4.25 if name in ('burpees','squat-jumps') else (4.0 if name=='standing-climber' else 3.85))
def render_frame(path,name,t):
    seconds,keys,poster=CLIPS[name]
    select_camera(name);draw_body(frames(keys,t),name)
    scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out=pathlib.Path(args[0] if args else '/tmp/kyron-hiit-3d/out');out.mkdir(parents=True,exist_ok=True)
mode=args[1] if len(args)>1 else 'sample'
if mode=='sample':
    for i,t in enumerate((0,.23,.5,.74)):
        render_frame(out/f'high-knees-{i:02d}.png','high-knees',t)
elif mode=='posters':
    for name,data in CLIPS.items():render_frame(out/f'{name}.png',name,data[2])
elif mode=='review':
    for name,data in CLIPS.items():
        for j,t in enumerate((0,.23,.43,.64,.84)):
            render_frame(out/f'{name}-{j}.png',name,t)
elif mode in CLIPS:
    seconds,keys,poster=CLIPS[mode]
    fps=int(args[2]) if len(args)>2 else 24
    n=round(seconds*fps)
    for i in range(n):
        render_frame(out/f'frame-{i:04d}.png',mode,i/n)
    render_frame(out/'poster.png',mode,poster)
elif mode=='all' or mode=='encode':
    fps=int(args[2]) if len(args)>2 else 24
    encoded=out/'encoded';encoded.mkdir(exist_ok=True)
    manifest=[]
    for name,(seconds,keys,poster) in CLIPS.items():
        dest=out/name;dest.mkdir(exist_ok=True)
        n=round(seconds*fps)
        if mode=='all':
            for i in range(n):render_frame(dest/f'frame-{i:04d}.png',name,i/n)
            render_frame(dest/'poster.png',name,poster)
        video=encoded/(name+'.mp4');image=encoded/(name+'.webp')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate',str(fps),'-i',str(dest/'frame-%04d.png'),'-frames:v',str(n),'-an','-c:v','libx264','-preset','slow','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(video)],check=True)
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(dest/'poster.png'),'-c:v','libwebp','-quality','86',str(image)],check=True)
        manifest.append({'file':video.name,'poster':image.name,'frames':n,'durationSeconds':round(n/fps,3),'videoBytes':video.stat().st_size,'posterBytes':image.stat().st_size,'videoSha256':hashlib.sha256(video.read_bytes()).hexdigest(),'posterSha256':hashlib.sha256(image.read_bytes()).hexdigest()})
    (encoded/'manifest.json').write_text(json.dumps({'source':'Original Kyron 3D instructional character, no audio or external assets','renderer':'Blender Workbench 4.3.2','fps':fps,'width':640,'height':360,'clips':manifest},indent=2)+'\n')

