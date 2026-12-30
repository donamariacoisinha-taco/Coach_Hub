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
bpy.ops.object.camera_add(location=(1.6,-5.0,1.55));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-.06,.87))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.60;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=64;scene.cycles.use_denoising=False
scene.render.resolution_x=960;scene.render.resolution_y=720;scene.render.resolution_percentage=int(os.environ.get("KYRON_RENDER_RESOLUTION","100"));scene.render.fps=24;scene.render.image_settings.file_format='PNG'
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
 # Cycle 4s: neutral -> left knee/right elbow -> neutral -> right knee/left elbow -> neutral.
 for bone in arm:bone.matrix_basis.identity()
 bpy.context.view_layer.update()
 phase=t%1.0
 side='L' if phase<.5 else 'R'
 weight=math.sin(2*pi*(phase if phase<.5 else phase-.5))**2
 sg=1 if side=='L' else -1
 # gentle pelvis lean/transfer toward standing side; keep support ankle planted.
 pelvis=pb('Pelvis')
 m=pelvis.matrix.copy(); w=rig.matrix_world.inverted().to_3x3()@Vector((-sg*.065*weight,0,-.025*weight));m.translation+=w;pelvis.matrix=m
 bpy.context.view_layer.update()
 # bend and rotate upper trunk; pelvis stays forward and knees stable.
 rot('Spine1',Quaternion((1,0,0),deg(15*weight)))
 rot('Spine2',Quaternion((0,0,1),deg(42*sg*weight)))
 rot('Spine2',Quaternion((1,0,0),deg(13*weight)))
 # legs IK, lift to bent knee, foot remains beneath it, with support ankle world fixed.
 for s in 'LR':
  hp=pt(s+' Thigh')
  end=rest_feet[s].copy()
  if s==side:
   end=end.lerp(Vector((sg*.055,-.32,.67)), weight)
  # knees forward
  joint=solve_joint(hp,end,lengths[s+'Thigh'],lengths[s+'Calf'],(0,-1,0))
  aim(s+' Thigh',s+' Calf',joint-hp);aim(s+' Calf',s+' Foot',end-pt(s+' Calf'))
  # foot kept approximately level as rest orientation
  b=pb(s+' Foot');m=b.matrix.copy();q=b.bone.matrix_local.to_quaternion();m= q.to_matrix().to_4x4();m.translation=b.head;b.matrix=m;bpy.context.view_layer.update()
 # hands loosely by temple, elbows bend. Opposite active elbow rotates diagonally down+in.
 # Set hand target relative to actual head and horizontal side vectors.
 center=pt('Head'); twist=deg(42*sg*weight); q=Quaternion((0,0,1),twist)
 for s in 'LR':
  xs=1 if s=='L' else -1; shoulder=pt(s+' UpperArm')
  # At neutral, hands near temple with elbows comfortably open. When opposite side active, hand moves slightly forward and lower.
  active=weight if s!=side else 0
  local=Vector((xs*.13,-.065-.045*active,.095-.025*active))
  end=center+q@local
  pole=q@Vector((xs*(1-.95*active),-.35-.75*active,-.2-.7*active))
  e=solve_joint(shoulder,end,lengths[s+'UpperArm'],lengths[s+'Forearm'],pole)
  if active:
   toward=shoulder+(pt(side+' Calf')-shoulder).normalized()*lengths[s+'UpperArm']
   e=e.lerp(toward,active*.80)
  aim(s+' UpperArm',s+' Forearm',e-shoulder);aim(s+' Forearm',s+' Hand',end-pt(s+' Forearm'))
  # Keep hands unforced and direction toward temple with a slight opening.
  # use finger base as target if available
  names=[b.name for b in arm if b.parent==pb(s+' Hand')]
  if names:
   # choose index/proximal middle finger or first child
   c=next((n for n in names if 'Finger2' in n),names[0])
   aim(s+' Hand',c[6:],q@Vector((-xs*.025,.12,.035)))
 bpy.context.view_layer.update()
 # measured elbow/knee and ankle positions for QA
 return [round((pt(('R' if side=='L' else 'L')+' Forearm')-pt(side+' Calf')).length,3),round(pt(side+' Calf').z,3),round(pt(('R' if side=='L' else 'L')+' Foot').z,3)]
pose(0)
dg=bpy.context.evaluated_depsgraph_get(); ev=mesh.evaluated_get(dg); em=ev.to_mesh(); zmin=min((ev.matrix_world@v.co).z for v in em.vertices); ev.to_mesh_clear(); floor.location.z=zmin-.001; print('FLOOR',zmin,flush=True)
import json
measurements=[]
for i in range(min(96,int(os.environ.get("KYRON_RENDER_FRAME_LIMIT","96")))):
 t=i/96
 measurements.append({'frame':i, 'phase':t, 'oppositeElbowKneeDistance_m':pose(t)[0], 'raisedKneeZ_m':round(pt(('L' if t<.5 else 'R')+' Calf').z,4), 'supportAnkleZ_m':round(pt(('R' if t<.5 else 'L')+' Foot').z,4)})
 print('POSE',i,t,measurements[-1],flush=True)
 scene.render.filepath=f'{OUT}/frame{i:03d}.png';bpy.ops.render.render(write_still=True)

open(OUT+'/measurements.json','w').write(json.dumps(measurements,indent=2))
