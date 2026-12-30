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
bpy.ops.object.camera_add(location=(5.3,1.05,1.65));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-.43,.83))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.65;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=64;scene.cycles.use_denoising=False
scene.render.resolution_x=960;scene.render.resolution_y=720;scene.render.resolution_percentage=67;scene.render.fps=24;scene.render.image_settings.file_format='PNG'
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
wrists={}
def orient_wall_hand(s):
 xs=1 if s=='L' else -1
 aim(s+' Hand',s+' Finger2',(0,0,1))
 vec=pt(s+' Finger1')-pt(s+' Finger4');vec.z=0
 if vec.length>.0001:rot(s+' Hand',vec.rotation_difference(Vector((-xs,0,0))))
 # Keep finger axes upright and palm flat, relaxed, no impossible wrist bend.
 for k in [1,2,3,4]:
  aim(s+' Finger'+str(k),s+' Finger'+str(k)+'1',(0,-.16,1))
  aim(s+' Finger'+str(k)+'1',s+' Finger'+str(k)+'2',(0,-.16,1))
 aim(s+' Finger0',s+' Finger01',(-xs*.45,.08,.89))
 aim(s+' Finger01',s+' Finger02',(-xs*.12,.025,.99))
def pose(t):
 for bone in arm:bone.matrix_basis.identity()
 bpy.context.view_layer.update()
 p=math.sin(pi*(t%1.0))**2
 # Feet stay planted; move shoulders toward wall by only a few cm and let elbow bend.
 pelvis=pb('Pelvis');m=pelvis.matrix.copy();w=rig.matrix_world.inverted().to_3x3()@Vector((0,.11-.038*p,-.015-.024*p));m.translation+=w;pelvis.matrix=m;bpy.context.view_layer.update()
 rot('Pelvis',Quaternion((1,0,0),deg(54+5*p)))
 for s in 'LR':
  hp=pt(s+' Thigh');end=rest_feet[s].copy();joint=solve_joint(hp,end,lengths[s+'Thigh'],lengths[s+'Calf'],(0,-1,0));aim(s+' Thigh',s+' Calf',joint-hp);aim(s+' Calf',s+' Foot',end-pt(s+' Calf'))
  b=pb(s+' Foot');m=b.bone.matrix_local.to_quaternion().to_matrix().to_4x4();m.translation=b.head;b.matrix=m;bpy.context.view_layer.update()
 for s in 'LR':
  xs=1 if s=='L' else -1;shoulder=pt(s+' UpperArm')
  if s not in wrists:
   wrists[s]=shoulder+Vector((0,-.975,.205)).normalized()*(lengths[s+'UpperArm']+lengths[s+'Forearm'])*.997
  end=wrists[s]
  e=solve_joint(shoulder,end,lengths[s+'UpperArm'],lengths[s+'Forearm'],(xs*.23,0,-1))
  aim(s+' UpperArm',s+' Forearm',e-shoulder);aim(s+' Forearm',s+' Hand',end-pt(s+' Forearm'));orient_wall_hand(s)
 bpy.context.view_layer.update()
 return {'push':p,'hips':tuple(round(x,4) for x in pt('Pelvis')),'head':tuple(round(x,4) for x in pt('Head')),'feet':{s:tuple(round(x,4) for x in pt(s+' Foot')) for s in 'LR'},'hands':{s:tuple(round(x,4) for x in pt(s+' Hand')) for s in 'LR'},'kneeFlexionDegrees':{s:round(180-math.degrees((pt(s+' Thigh')-pt(s+' Calf')).angle(pt(s+' Foot')-pt(s+' Calf'))),2) for s in 'LR'},'elbowFlexionDegrees':{s:round(180-math.degrees((pt(s+' UpperArm')-pt(s+' Forearm')).angle(pt(s+' Hand')-pt(s+' Forearm'))),2) for s in 'LR'}}
pose(0)
dg=bpy.context.evaluated_depsgraph_get(); ev=mesh.evaluated_get(dg); em=ev.to_mesh(); zmin=min((ev.matrix_world@v.co).z for v in em.vertices); ev.to_mesh_clear(); floor.location.z=zmin-.001; print('FLOOR',zmin,flush=True)
dg=bpy.context.evaluated_depsgraph_get(); ev=mesh.evaluated_get(dg);em=ev.to_mesh();wallY=min((ev.matrix_world@v.co).y for v in em.vertices);ev.to_mesh_clear();print('WALL CONTACT',wallY,flush=True)
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,wallY-.04,1.3));wall=bpy.context.object;wall.name='Parede firme';wall.dimensions=(3.5,.08,2.6);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);wm=bpy.data.materials.new('Parede neutra');wm.diffuse_color=(.72,.73,.75,1);wall.data.materials.append(wm)

import json
# Per-hand mesh points and palm contact; require no wall penetration and constant wrists.
weights={}
for side in 'LR':
 groups={g.index for g in mesh.vertex_groups if ('Bip01 '+side+' Hand')==g.name}
 fingers={g.index for g in mesh.vertex_groups if g.name.startswith('Bip01 '+side+' Finger')}
 weights[side]={'palm':[v.index for v in mesh.data.vertices if any(g.group in groups and g.weight>=.5 for g in v.groups)],'fingers':[v.index for v in mesh.data.vertices if any(g.group in fingers and g.weight>=.5 for g in v.groups)]}
out=[]
for i in range(96):
 d=pose(i/96);dg=bpy.context.evaluated_depsgraph_get();ev=mesh.evaluated_get(dg);em=ev.to_mesh();vs=[ev.matrix_world@v.co for v in em.vertices]
 d['wallY']=wallY;d['minMeshY']=min(v.y for v in vs);d['contact']={}
 for side in 'LR':
  d['contact'][side]={part:{'minGapM':min(vs[k].y-wallY for k in ids),'contactVerticesWithin5mm':len([k for k in ids if vs[k].y-wallY<=.005])} for part,ids in weights[side].items()}
 ev.to_mesh_clear();out.append(d)
print('wall y',wallY,'global min max gap',min(d['minMeshY']-wallY for d in out),max(d['minMeshY']-wallY for d in out))
for side in 'LR':
 for part in ['palm','fingers']:
  print(side,part,'minGap range',min(d['contact'][side][part]['minGapM'] for d in out),max(d['contact'][side][part]['minGapM'] for d in out),'min contact points',min(d['contact'][side][part]['contactVerticesWithin5mm'] for d in out))
print('elbow flex',min(d['elbowFlexionDegrees']['L'] for d in out),max(d['elbowFlexionDegrees']['L'] for d in out),'knee flex',min(d['kneeFlexionDegrees']['L'] for d in out),max(d['kneeFlexionDegrees']['L'] for d in out))
open(OUT+'/rocket-wall-contact.json','w').write(json.dumps(out,indent=2))

# Floating-point tolerance for contact with a planar wall (1e-4 m = 0.1 mm).
assert min(d['minMeshY']-wallY for d in out)>=-.0001
for side in 'LR':
 assert len({d['feet'][side] for d in out}) == 1
 assert len({d['hands'][side] for d in out}) == 1
 assert max(d['contact'][side]['palm']['minGapM'] for d in out) <= .005
 assert min(d['contact'][side]['palm']['contactVerticesWithin5mm'] for d in out) >= 1
