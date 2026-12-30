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
bpy.ops.object.camera_add(location=(5.3,-1.5,1.65));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-.10,.87))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.70;scene.camera=cam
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
def smooth(x): 
 x=max(0,min(1,x));return x*x*(3-2*x)
def pose(t):
 for bone in arm:bone.matrix_basis.identity()
 bpy.context.view_layer.update()
 phase=t%1.0; side='L' if phase<.5 else 'R'; u=(phase if phase<.5 else phase-.5)*2
 sg=1 if side=='L' else -1
 if u<.18:step=smooth(u/.18);lift=.07*sin(pi*u/.18);hinge=0
 elif u<.40:step=1;lift=0;hinge=smooth((u-.18)/.22)
 elif u<.60:step=1;lift=0;hinge=1
 elif u<.82:step=1;lift=0;hinge=1-smooth((u-.60)/.22)
 else:step=1-smooth((u-.82)/.18);lift=.07*sin(pi*(u-.82)/.18);hinge=0
 # move hips back while maintaining spine orientation and knees soft.
 pelvis=pb('Pelvis');m=pelvis.matrix.copy();w=rig.matrix_world.inverted().to_3x3()@Vector((sg*.013*step,.11*hinge,-.075*hinge-.045*step));m.translation+=w;pelvis.matrix=m;bpy.context.view_layer.update()
 rot('Pelvis',Quaternion((1,0,0),deg(62*hinge)))
 feet={}
 for s in 'LR':
  hp=pt(s+' Thigh');end=rest_feet[s].copy()
  if s==side:end+=Vector((0,-.28*step,lift))
  feet[s]=end.copy()
  joint=solve_joint(hp,end,lengths[s+'Thigh'],lengths[s+'Calf'],(0,-1,0))
  aim(s+' Thigh',s+' Calf',joint-hp);aim(s+' Calf',s+' Foot',end-pt(s+' Calf'))
  b=pb(s+' Foot');m=b.bone.matrix_local.to_quaternion().to_matrix().to_4x4();m.translation=b.head;b.matrix=m;bpy.context.view_layer.update()
 # Arms reach toward the front foot only to a comfortable amplitude, shoulders relaxed.
 for s in 'LR':
  xs=1 if s=='L' else -1;shoulder=pt(s+' UpperArm')
  target=feet[side]+Vector((xs*.075,-.04,.08))
  direction=(Vector((xs*.095,.015,-1)).lerp((target-shoulder).normalized(),hinge)).normalized()
  end=shoulder+direction*(lengths[s+'UpperArm']+lengths[s+'Forearm'])*.98
  e=solve_joint(shoulder,end,lengths[s+'UpperArm'],lengths[s+'Forearm'],(xs*.2,.8,-.1))
  aim(s+' UpperArm',s+' Forearm',e-shoulder);aim(s+' Forearm',s+' Hand',end-pt(s+' Forearm'))
  names=[b.name for b in arm if b.parent==pb(s+' Hand')]
  if names:
   c=next((n for n in names if 'Finger2' in n),names[0]);aim(s+' Hand',c[6:],direction)
 bpy.context.view_layer.update()
 return {'side':side,'hinge':hinge,'step':step,'frontAnkle':tuple(round(x,4) for x in pt(side+' Foot')),'supportAnkle':tuple(round(x,4) for x in pt(('R' if side=='L' else 'L')+' Foot')),'hands':{s:tuple(round(x,4) for x in pt(s+' Hand')) for s in 'LR'}}
pose(0)
dg=bpy.context.evaluated_depsgraph_get(); ev=mesh.evaluated_get(dg); em=ev.to_mesh(); zmin=min((ev.matrix_world@v.co).z for v in em.vertices); ev.to_mesh_clear(); floor.location.z=zmin-.001; print('FLOOR',zmin,flush=True)
import json
measurements=[]
for i in range(min(144,int(os.environ.get("KYRON_RENDER_FRAME_LIMIT","144")))):
 t=i/144
 data=pose(t);data.update({'frame':i,'phase':t});measurements.append(data);print('POSE',i,t,data,flush=True)
 scene.render.filepath=f'{OUT}/frame{i:03d}.png';bpy.ops.render.render(write_still=True)

open(OUT+'/measurements.json','w').write(json.dumps(measurements,indent=2))
