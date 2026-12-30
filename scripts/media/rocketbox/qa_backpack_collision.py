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
bpy.ops.object.camera_add(location=(4.6,-2.8,1.55));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-.20,.75))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.80;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=64;scene.cycles.use_denoising=False
scene.render.resolution_x=960;scene.render.resolution_y=540;scene.render.resolution_percentage=67;scene.render.fps=24;scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX';scene.render.film_transparent=False
# derive actual bone segment length and two-bone IK triangle with pole direction.
def solve_joint(start,end,a,b,pole): 
    v=end-start;d=min(v.length,a+b-.0001);u=v.normalized();v2=(Vector(pole)-u*Vector(pole).dot(u)).normalized()
    x=(a*a-b*b+d*d)/(2*d); h=math.sqrt(max(0,a*a-x*x));return start+u*x+v2*h
lengths={}
for s in 'LR':
 for a,b in [('UpperArm','Forearm'),('Forearm','Hand'),('Thigh','Calf'),('Calf','Foot')]:lengths[s+a]=(pt(s+' '+b)-pt(s+' '+a)).length
rest_feet={s:pt(s+' Foot').copy() for s in 'LR'}
# Original backpack prop, no third-party geometry or textures.
bpy.ops.object.empty_add(type='PLAIN_AXES'); bagroot=bpy.context.object;bagroot.name='Kyron backpack'
def fabric(name,color,rough=.78):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;n=m.node_tree.nodes; l=m.node_tree.links; bs=n.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough
 tex=n.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=145;tex.inputs['Detail'].default_value=2; bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.003;l.new(tex.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],bs.inputs['Normal'])
 return m
navy=fabric('Backpack charcoal canvas',(.035,.045,.058))
pocketmat=fabric('Backpack slate front pocket',(.055,.065,.08))
strapsmat=fabric('Backpack woven nylon',(.018,.023,.03))
zipmat=fabric('Backpack zipper',(.10,.115,.12),.45)
pullmat=fabric('Backpack fabric pull tab',(.32,.15,.045),.6)
def rounded(name,center,dims,radius,mat):
 bpy.ops.mesh.primitive_cube_add(size=1,location=center);o=bpy.context.object;o.name=name;o.dimensions=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('Rounded textile edges','BEVEL');mod.width=radius;mod.segments=6
 mod=o.modifiers.new('Soft normals','WEIGHTED_NORMAL')
 for f in o.data.polygons:f.use_smooth=True
 o.data.materials.append(mat);o.parent=bagroot;return o
def path(name,points,mat,r=.008):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=16;c.bevel_depth=r;c.bevel_resolution=3
 b=c.splines.new('BEZIER');b.bezier_points.add(len(points)-1)
 for k,p in enumerate(points):
  b.bezier_points[k].co=p;b.bezier_points[k].handle_left_type='AUTO';b.bezier_points[k].handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);scene.collection.objects.link(o);o.data.materials.append(mat);o.parent=bagroot;return o
rounded('Main fabric shell',(0,-.105,-.29),(.34,.19,.40),.057,navy)
rounded('Front zip pocket',(0,-.205,-.355),(.28,.048,.19),.035,pocketmat)
mainzip=path('Main zipper',[(-.145,-.086,-.245),(-.15,-.083,-.14),(-.10,-.091,-.102),(0,-.098,-.096),(.10,-.091,-.102),(.15,-.083,-.14),(.145,-.086,-.245)],zipmat,.005)
pocketzip=path('Pocket zipper',[(-.115,-.129,-.305),(-.08,-.136,-.293),(0,-.138,-.291),(.09,-.136,-.293),(.115,-.129,-.305)],zipmat,.004)
rounded('Zip pull',(.104,-.244,-.316),(.013,.008,.028),.003,pullmat)
mainzip.location.y=-.105;pocketzip.location.y=-.105
# Each strap is attached to the top AND lower rear of backpack; held at apex.
strap_curves={}
def strap_points(s,grip):
 xs=1 if s=='L' else -1; x,y,z=grip
 return [(xs*.10,-.040,-.122),(xs*.13,-.035,-.055),(x,y,z),(xs*.17,.012,-.08),(xs*.155,-.002,-.25),(xs*.13,-.027,-.46)]
for s in 'LR':
 xs=1 if s=='L' else -1
 strap_curves[s]=path('Shoulder strap '+s,strap_points(s,(xs*.17,0,0)),strapsmat,.012)
def orient_hand(s):
 xs=1 if s=='L' else -1
 # hand and fingers point down, thumb side forward, neutral grip.
 aim(s+' Hand',s+' Finger2',(0,0,-1))
 sidevec=pt(s+' Finger1')-pt(s+' Finger4'); sidevec.z=0
 if sidevec.length>.0001:rot(s+' Hand',sidevec.rotation_difference(Vector((0,-1,0))))
 for k in [1,2,3,4]:
  aim(s+' Finger'+str(k),s+' Finger'+str(k)+'1',(-xs*.60,0,-.80))
  aim(s+' Finger'+str(k)+'1',s+' Finger'+str(k)+'2',(-xs*.96,0,-.28))
  rot(s+' Finger'+str(k)+'2',Quaternion((0,xs,0),deg(30)))
 # thumb wraps gently against the curled fingers.
 aim(s+' Finger0',s+' Finger01',(-xs*.7,.45,-.55))
 aim(s+' Finger01',s+' Finger02',(-xs*.8,.45,-.2))
def move_bag():
 # position grips at curled finger base; both straps adjust to exact hand centers.
 grips={s:(pt(s+' Finger2')+pt(s+' Finger21'))*.5 for s in 'LR'}
 center=(grips['L']+grips['R'])*.5;bagroot.location=center
 for s in 'LR':
  pts=strap_points(s,grips[s]-center)
  for bp,v in zip(strap_curves[s].data.splines[0].bezier_points,pts):bp.co=v
 bpy.context.view_layer.update()
 return grips
def pose(t):
 for bone in arm:bone.matrix_basis.identity()
 bpy.context.view_layer.update()
 # Fixed neutral hinge: no torso movement whatsoever while rowing.
 pelvis=pb('Pelvis');m=pelvis.matrix.copy();w=rig.matrix_world.inverted().to_3x3()@Vector((0,.105,-.07));m.translation+=w;pelvis.matrix=m;bpy.context.view_layer.update()
 rot('Pelvis',Quaternion((1,0,0),deg(48)))
 for s in 'LR':
  hp=pt(s+' Thigh');end=rest_feet[s].copy();joint=solve_joint(hp,end,lengths[s+'Thigh'],lengths[s+'Calf'],(0,-1,0));aim(s+' Thigh',s+' Calf',joint-hp);aim(s+' Calf',s+' Foot',end-pt(s+' Calf'))
  b=pb(s+' Foot');m=b.bone.matrix_local.to_quaternion().to_matrix().to_4x4();m.translation=b.head;b.matrix=m;bpy.context.view_layer.update()
 # symmetrical elbows pull backward, wrists lift toward waist, hands do not swing.
 p=math.sin(pi*(t%1.0))**2
 for s in 'LR':
  xs=1 if s=='L' else -1; shoulder=pt(s+' UpperArm')
  start=Vector((-xs*.012,-.015,-(lengths[s+'UpperArm']+lengths[s+'Forearm'])*.98))
  finish=Vector((-xs*.012,.12,-.185))
  end=shoulder+start.lerp(finish,p)
  pole=(xs*.11,1,.28)
  e=solve_joint(shoulder,end,lengths[s+'UpperArm'],lengths[s+'Forearm'],pole)
  aim(s+' UpperArm',s+' Forearm',e-shoulder);aim(s+' Forearm',s+' Hand',end-pt(s+' Forearm'))
  orient_hand(s)
 grips=move_bag()
 return {'pull':p,'hip':tuple(round(x,4) for x in pt('Pelvis')),'shoulders':{s:tuple(round(x,4) for x in pt(s+' UpperArm')) for s in 'LR'},'elbows':{s:tuple(round(x,4) for x in pt(s+' Forearm')) for s in 'LR'},'grips':{s:tuple(round(x,4) for x in grips[s]) for s in 'LR'},'ankles':{s:tuple(round(x,4) for x in pt(s+' Foot')) for s in 'LR'}}
pose(0)
dg=bpy.context.evaluated_depsgraph_get(); ev=mesh.evaluated_get(dg); em=ev.to_mesh(); zmin=min((ev.matrix_world@v.co).z for v in em.vertices); ev.to_mesh_clear(); floor.location.z=zmin-.001; print('FLOOR',zmin,flush=True)
from mathutils.bvhtree import BVHTree
def bvh(o):
 dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); me=ev.to_mesh(); vs=[ev.matrix_world@v.co for v in me.vertices];polys=[tuple(p.vertices) for p in me.polygons]; b=BVHTree.FromPolygons(vs,polys,all_triangles=False);ev.to_mesh_clear();return b,min(v.z for v in vs)
shell=bpy.data.objects['Main fabric shell'];pocket=bpy.data.objects['Front zip pocket']
import json
results=[]
for i in range(96):
 t=i/96; d=pose(t);d.update({'frame':i,'phase':t});a,_=bvh(mesh); b,z=bvh(shell); c,zz=bvh(pocket)
 d['shellIntersectionCount']=len(a.overlap(b));d['pocketIntersectionCount']=len(a.overlap(c));d['bagLowestZ']=min(z,zz)
 results.append(d)
print('COLLISION',[(d['frame'],d['shellIntersectionCount'],d['pocketIntersectionCount']) for d in results if d['shellIntersectionCount'] or d['pocketIntersectionCount']])
print('BAG MIN Z',min(d['bagLowestZ'] for d in results))
open(OUT+'/rocket-backpack-collision.json','w').write(json.dumps(results,indent=2))

# Fail if the prop penetrates body/floor or supports move.
assert all(d['shellIntersectionCount'] == 0 and d['pocketIntersectionCount'] == 0 for d in results)
assert min(d['bagLowestZ'] - floor.location.z for d in results) > 0
assert len({d['hip'] for d in results}) == 1
for side in 'LR':
 assert len({d['shoulders'][side] for d in results}) == 1
 assert len({d['ankles'][side] for d in results}) == 1
