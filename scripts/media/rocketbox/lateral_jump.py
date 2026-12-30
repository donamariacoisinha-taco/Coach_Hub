import bpy, math, os
from mathutils import Vector, Quaternion, Matrix
from math import radians as deg, sin,pi
ROOT=os.environ['KYRON_ROCKETBOX_ASSET_DIR']
OUT=os.environ['KYRON_RENDER_DIR']
os.makedirs(OUT,exist_ok=True)
if os.listdir(OUT):
 raise RuntimeError("KYRON_RENDER_DIR must be empty (refusing to overwrite)")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=ROOT+'/Export/Sports_Male_04.fbx')
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
arm=rig.pose.bones
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
# Clear imported animation and pose, preserve bind shape.
rig.animation_data_clear()
for b in arm:b.matrix_basis.identity()
bpy.context.view_layer.update()
def pb(name):return arm['Bip01 '+name]
def pt(name):return rig.matrix_world@pb(name).head
def rot(name,q):
    b=pb(name)
    # apply world-space rotation about bone's origin
    qlocal=rig.matrix_world.to_quaternion().inverted() @ q @ rig.matrix_world.to_quaternion()
    p=b.head.copy()
    b.matrix=Matrix.Translation(p)@qlocal.to_matrix().to_4x4()@Matrix.Translation(-p)@b.matrix
    bpy.context.view_layer.update()
def aim(name,child,direction):
    v=pt(child)-pt(name)
    q=v.rotation_difference(Vector(direction))
    rot(name,q)
def materials():
 for label in ['body','head']:
    mat=bpy.data.materials.get('m026_'+label)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes; links=mat.node_tree.links; nodes.clear()
    bs=nodes.new('ShaderNodeBsdfPrincipled'); out=nodes.new('ShaderNodeOutputMaterial'); links.new(bs.outputs['BSDF'],out.inputs['Surface'])
    bs.inputs['Roughness'].default_value=.55
    color=ROOT+f'/Textures/m026_{label}_color.tga'
    if os.path.getsize(color)>0:
      tex=nodes.new('ShaderNodeTexImage'); tex.image=bpy.data.images.load(color); links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    else:bs.inputs['Base Color'].default_value=(.54,.27,.15,1)
    normal=ROOT+f'/Textures/m026_{label}_normal.tga'
    if os.path.exists(normal) and os.path.getsize(normal)>0:
      tex=nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(normal);tex.image.colorspace_settings.name='Non-Color';nm=nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.45;links.new(tex.outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],bs.inputs['Normal'])
materials()
# User preference neutral studio, clean athlete fit, no text.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.045))
floor=bpy.context.object
mat=bpy.data.materials.new('Warm porcelain studio floor');mat.diffuse_color=(.67,.68,.66,1);floor.data.materials.append(mat)
scene=bpy.context.scene
scene.world=bpy.data.worlds.new('Studio') if not scene.world else scene.world
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.75,.80,.88,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.4
def area(name,pos,power,size):
 bpy.ops.object.light_add(type='AREA',location=pos);l=bpy.context.object;l.name=name;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1))-l.location).to_track_quat('-Z','Y').to_euler()
area('Soft key',(1.5,-4,4),700,4)
area('Soft fill',(-3,-1,2.8),350,3)
area('Rim',(1,2,4),400,3)
bpy.ops.object.camera_add(location=(1.85,-5.2,1.55));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-.06,.96))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.60;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=int(os.environ.get('KYRON_RENDER_SAMPLES','32'));scene.cycles.use_denoising=False
scene.render.resolution_x=960;scene.render.resolution_y=800;scene.render.resolution_percentage=int(os.environ.get("KYRON_RENDER_RESOLUTION","75"));scene.render.fps=24;scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX';scene.render.film_transparent=False
# derive actual bone segment length and two-bone IK triangle with pole direction.
def solve_joint(start,end,a,b,pole): 
    v=end-start;d=min(v.length,a+b-.0001);u=v.normalized();v2=(Vector(pole)-u*Vector(pole).dot(u)).normalized()
    x=(a*a-b*b+d*d)/(2*d); h=math.sqrt(max(0,a*a-x*x));return start+u*x+v2*h
lengths={}
for s in 'LR':
 for a,b in [('UpperArm','Forearm'),('Forearm','Hand'),('Thigh','Calf'),('Calf','Foot')]:lengths[s+a]=(pt(s+' '+b)-pt(s+' '+a)).length
rest_feet={s:pt(s+' Foot').copy() for s in 'LR'}

def pose(t):
    for bone in arm: bone.matrix_basis.identity()
    bpy.context.view_layer.update()
    phase=(t%1.0)*2.0
    direction=1 if phase<1 else -1
    p=phase%1.0
    x_start=-direction*.34
    x_end=direction*.34
    air=0.0; crouch=0.0; x=x_start
    if p < .27: # stand then gather with both feet planted
        crouch=.11*math.sin(math.pi*p/.27)**2
    elif p < .69: # short lateral hop, both feet travel together
        u=(p-.27)/(.69-.27)
        # eased translation only while feet are airborne; no sliding on the floor
        x=x_start+(x_end-x_start)*(u*u*(3-2*u))
        air=.155*math.sin(math.pi*u)
    else: # softly absorb impact and come upright
        x=x_end
        crouch=.155*math.sin(math.pi*(p-.69)/.31)**2
    pelvis=pb('Pelvis')
    m=pelvis.matrix.copy()
    m.translation+=rig.matrix_world.inverted().to_3x3()@Vector((x,.72*crouch,air-crouch-.035*(air/.155)**2))
    pelvis.matrix=m
    bpy.context.view_layer.update()
    rot('Spine1',Quaternion((1,0,0),deg(16*crouch/.155)))
    # both feet stay in their original spacing and face forward.
    for side in 'LR':
        hip=pt(side+' Thigh')
        target=rest_feet[side]+Vector((x+(.055 if side=='L' else -.055),0,air))
        joint=solve_joint(hip,target,lengths[side+'Thigh'],lengths[side+'Calf'],(0,-1,0))
        aim(side+' Thigh',side+' Calf',joint-hip)
        aim(side+' Calf',side+' Foot',target-pt(side+' Calf'))
        b=pb(side+' Foot'); m=b.bone.matrix_local.to_quaternion().to_matrix().to_4x4();m.translation=b.head;b.matrix=m
        bpy.context.view_layer.update()
    for side in 'LR':
        xs=1 if side=='L' else -1
        shoulder=pt(side+' UpperArm')
        # Small relaxed counterbalance, no exaggerated arm movement.
        target=shoulder+Vector((xs*.055,-.17-.13*(air/.155)+.20*(crouch/.155),-.40+.16*(air/.155)))
        e=solve_joint(shoulder,target,lengths[side+'UpperArm'],lengths[side+'Forearm'],(xs*.4,.85,-.25))
        aim(side+' UpperArm',side+' Forearm',e-shoulder);aim(side+' Forearm',side+' Hand',target-pt(side+' Forearm'))
        names=[b.name for b in arm if b.parent==pb(side+' Hand')]
        if names:
            c=next((n for n in names if 'Finger2' in n),names[0])
            aim(side+' Hand',c[6:],(-xs*.035,-.45,-.24))
    bpy.context.view_layer.update()
    return dict(x=x,air=air,crouch=crouch,feet=[list(pt(s+' Foot')) for s in 'LR'])
pose(0)
dg=bpy.context.evaluated_depsgraph_get();ev=mesh.evaluated_get(dg);em=ev.to_mesh()
zmin=min((ev.matrix_world@v.co).z for v in em.vertices);ev.to_mesh_clear();floor.location.z=zmin-.001
import json
frames=60
indices=[0,4,14,20,25,30,34,44,50,55] if os.environ.get('KYRON_REVIEW_ONLY')=='1' else list(range(frames))
measures=[]
for i in indices:
    data=pose(i/frames);data['frame']=i
    ev=mesh.evaluated_get(dg);em=ev.to_mesh();data['meshMinZM']=min((ev.matrix_world@v.co).z for v in em.vertices);ev.to_mesh_clear()
    measures.append(data)
    scene.render.filepath=f'{OUT}/frame{i:03d}.png';bpy.ops.render.render(write_still=True)
open(OUT+'/measurements.json','w').write(json.dumps(measures,indent=2))
