import bpy, sys, json
from pathlib import Path
from mathutils import Vector
source, target = [Path(p) for p in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source))
objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not objects: raise RuntimeError('No mesh')
vertices=[]; colors=[]; triangles=[]
for obj in objects:
    obj.data.calc_loop_triangles()
    offset=len(vertices)//3
    for v in obj.data.vertices: vertices.extend(obj.matrix_world @ v.co)
    attr=obj.data.color_attributes.active_color
    local_colors=[[.7,.65,.55] for v in obj.data.vertices]
    if attr:
        if attr.domain=='POINT': local_colors=[list(c.color[:3]) for c in attr.data]
        else:
            for loop in obj.data.loops: local_colors[loop.vertex_index]=list(attr.data[loop.index].color[:3])
        mat=bpy.data.materials.new('Vertex colours'); mat.use_nodes=True
        vc=mat.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name=attr.name
        mat.node_tree.links.new(vc.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
        obj.data.materials.clear(); obj.data.materials.append(mat)
    for color in local_colors: colors.extend(color)
    for tri in obj.data.loop_triangles: triangles.extend(offset+i for i in tri.vertices)
    for p in obj.data.polygons: p.use_smooth=True
target.mkdir(parents=True,exist_ok=True)
(target/'mesh.json').write_text(json.dumps({'vertices':vertices,'colors':colors,'indices':triangles},separators=(',',':')))
bpy.ops.export_scene.gltf(filepath=str(target/'preview.glb'),export_format='GLB')
points=[Vector(vertices[i:i+3]) for i in range(0,len(vertices),3)]
low=Vector([min(p[i] for p in points) for i in range(3)]); high=Vector([max(p[i] for p in points) for i in range(3)])
center=(low+high)/2; size=max(high-low)
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.samples=12; scene.cycles.device='CPU'
scene.render.resolution_x=scene.render.resolution_y=640; scene.render.resolution_percentage=100
scene.world.color=(.3,.3,.3)
for pos,energy in [((1,2,2),60),((-2,1,1),35)]:
    bpy.ops.object.light_add(type='AREA',location=center+Vector(pos)*size)
    lamp=bpy.context.object; lamp.data.energy=energy*size*size; lamp.data.size=size*2
    lamp.rotation_euler=(center-lamp.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=center+Vector((.7,.35,2.5))*size)
cam=bpy.context.object; cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=size*1.3;scene.camera=cam
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(target/'preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(target/'preview.blend'))
bpy.ops.render.render(write_still=True)
print('GIFTDEE_BLENDER_PREVIEW_OK')
