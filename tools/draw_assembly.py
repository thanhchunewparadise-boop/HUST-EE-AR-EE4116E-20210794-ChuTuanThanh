"""Optional artwork source. Run from the repository root with Blender 4.3:
blender -b -t 6 --python tools/draw_assembly.py
This classroom illustration only shows component locations. All proportions are illustrative.
"""
import bpy, math, os
from mathutils import Vector
from math import pi, cos, sin
B=bpy
B.ops.wm.read_factory_settings(use_empty=True)
scene=B.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.environ.get('LAB_SAMPLES','48'))
scene.cycles.use_denoising=False
scene.render.film_transparent=True
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=95
scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_x=1600
scene.render.resolution_y=1100
scene.render.resolution_percentage=int(os.environ.get('LAB_SCALE','100'))
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=B.data.worlds.new('studio')
scene.world.color=(.32,.4,.53)
def mat(name,c,metal,rough):
    m=B.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    return m
st=mat('stainless',(.62,.68,.73),.69,.31)
body=mat('housing',(.68,.73,.76),.42,.37)
edge=mat('fittings',(.28,.33,.38),.78,.25)
gasket=mat('rubber',(.026,.035,.041),.2,.62)
iron=mat('brackets',(.17,.21,.25),.66,.32)
poly=mat('silicone',(.214,.047,.021),.12,.33)
rim=mat('silicone shed',(.248,.056,.023),.08,.38)
bake=mat('sleeve',(.14,.032,.014),.24,.32)
brass=mat('lugs',(.63,.32,.10),.8,.23)
tab=mat('manual handle',(1,.39,.003),.28,.29)
red=mat('indicator',(.71,.024,.008),.2,.39)
white=mat('letters',(.92,.93,.92),.15,.32)
def finish(obj,material,b=0,smooth=False):
    obj.data.materials.append(material)
    if smooth:
        for p in obj.data.polygons:p.use_smooth=True
    if b:
        bev=obj.modifiers.new("radius","BEVEL");bev.width=b;bev.segments=3
        obj.modifiers.new('normals','WEIGHTED_NORMAL')
    return obj
def box(loc,dims,material,b=.014):
    B.ops.mesh.primitive_cube_add(size=1,location=loc)
    obj=B.context.object
    obj.dimensions=dims
    B.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(obj,material,b)
def cy(loc,r,h,material,axis='z',b=.006,n=48):
    rot={'x':(0,pi/2,0),'y':(pi/2,0,0),'z':(0,0,0)}[axis]
    B.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=loc,rotation=rot)
    return finish(B.context.object,material,b,n>10)
def ring(loc,major,minor,material,axis='z'):
    B.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,location=loc,rotation={'y':(pi/2,0,0),'z':(0,0,0),'x':(0,pi/2,0)}[axis],major_segments=48,minor_segments=12)
    return finish(B.context.object,material,0,True)
def shed(loc,r,axis):
    # Profile of a sloping weather shed with a rounded rim.
    profile=[(.11,-.04),(.75*r,-.053),(.98*r,-.081),(r,-.076),(r,-.046),(.97*r,-.037),(.74*r,-.013),(.60*r,.013),(.48*r,.032),(.11,.035)]
    N=64;verts=[];faces=[]
    for i,(radius,z) in enumerate(profile):
        for k in range(N):
            a=2*pi*k/N;verts.append((radius*cos(a),radius*sin(a),z))
            if i:
                v=i*N+k;w=i*N+(k+1)%N
                faces.append((v-N,w-N,w,v))
    mesh=B.data.meshes.new("Shed")
    mesh.from_pydata(verts,[],faces);mesh.update()
    o=B.data.objects.new("Shed",mesh);B.context.collection.objects.link(o)
    o.location=loc
    if axis=='y':o.rotation_euler[0]=pi/2
    finish(o,rim,0,True)
def label(txt,loc,size,material,side=False):
    B.ops.object.text_add(location=loc,rotation=(pi/2,0,pi/2 if side else 0))
    obj=B.context.object;obj.data.body=txt;obj.data.align_x='CENTER';obj.data.align_y='CENTER';obj.data.size=size
    obj.data.extrude=.001;obj.data.materials.append(material)
def screw(x,y,z,axis='z',diam=.04):
    cy((x,y,z),diam*1.28,.016,edge,axis,.002)
    delta=Vector({'x':(.021,0,0),'y':(0,-.021,0),'z':(0,0,.021)}[axis])
    cy(Vector((x,y,z))+delta,diam,.036,st,axis,.003,6)
# Three-pole enclosure, lower mounting rails, edge beads and hardware.
box((0,0,.594),(4.12,1.32,1.08),body,.066)
for x in [-1.57,1.57]:
    box((x,.02,.035),(.25,1.72,.09),iron)
    box((x,.02,-.05),(.10,1.72,.15),st)
    box((x,.02,-.144),(.33,1.72,.055),edge)
    for y in [-.765,.80]:screw(x,y,.084)
for z,w,ma in [(.115,.046,st),(1.087,.037,gasket),(1.143,.072,st)]:
    box((0,0,z),(4.18,1.4,w),ma,.014)
for x in [-2.0,-1.78,-1.08,-.50,.50,1.08,1.78,2.0]:
    for y in [-.63,.63]:screw(x,y,1.184,diam=.032)
for x in [-1.94,-1.32,-.68,0,.68,1.32,1.94]:
    for z in [.20,1.0]:screw(x,-.666,z,'y',.026)
for s in [-1,1]:
    x=2.06*s
    for y in [-.50,.50]:
        for z in [.25,.86]:
            screw(x,y,z,'x',.034)
        box((x,y,1.15),(.07,.20,.31),edge)
        ring((x,y,1.37),.107,.036,st,'x')
    box((x,-.045,.139),(.12,1.06,.06),st)
# relay interface and circular connector
for x,rr in [(-1.60,.118),(-1.19,.088)]:
    cy((x,-.695,.63),rr*1.32,.08,edge,'y',.008,8)
    cy((x,-.776,.63),rr,.12,st,'y')
    for j in range(4):ring((x,-.73-.029*j,.63),rr,.009,iron,'y')
    cy((x,-.844,.63),rr*.875,.04,gasket,'y')
    for j in range(7):
        a=j*2*pi/7;cy((x+.055*cos(a),-.87,.63+.055*sin(a)),.009,.02,brass,'y')
# Position indicator, permanent equipment plate and a yellow trip loop.
box((-.41,-.669,.615),(.82,.02,.43),iron,.013)
box((-.41,-.683,.615),(.767,.015,.37),st,.01)
label("AR   /   27 kV",(-.41,-.694,.710),.085,gasket)
for j in range(5):
    box((-.41,-.693,.625-j*.038),(.69,.005,.008),iron,.001)
    for p in range(4):box((-.702+p*.153,-.694,.611-j*.038),(.094,.005,.008),edge,0)
for l in [-.749,-.07]:
    for h in [.47,.759]:screw(l,-.69,h,'y',.014)
box((.67,-.69,.619),(.72,.07,.38),edge,.03)
box((.67,-.734,.619),(.62,.048,.256),gasket,.019)
box((.67,-.761,.619),(.547,.019,.198),red,.012)
label("I   ON",(.67,-.773,.619),.151,white)
for x in [.36,.98]:screw(x,-.73,.617,'y',.02)
cy((1.60,-.70,.67),.168,.09,edge,'y')
cy((1.60,-.78,.67),.136,.1,tab,'y')
cy((1.60,-.834,.67),.063,.04,iron,'y',.005,6)
box((1.60,-.782,.45),(.125,.095,.354),tab,.029)
ring((1.60,-.782,.142),.175,.045,tab,'y')
# Side with earth stud and a small identification field.
box((2.066,.009,.58),(.02,.57,.28),iron,.012)
label("A C R",(2.083,.009,.58),.14,white,True)
cy((2.092,-.402,.391),.060,.089,brass,'x',.005,6)
for ix,x in enumerate([-1.40,0,1.40]):
    y=.114
    # Flange, sensor ring, molded body housing a vacuum interrupter.
    box((x,y-.007,1.23),(.902,.967,.089),edge,.046)
    cy((x,y,1.301),.451,.10,st)
    for a in range(8):
        angle=a*pi/4+.12
        screw(x+.408*cos(angle),y+.408*sin(angle),1.355,diam=.033)
    cy((x,y,1.464),.347,.255,bake)
    for z in [1.395,1.49,1.556]:cy((x,y,z),.369,.035,rim)
    cy((x,y,2.057),.295,1.152,poly)
    for j in range(5):shed((x,y,1.648+j*.142),.45 if j%2==0 else .409,'z')
    cy((x,y,2.513),.325,.404,poly)
    cy((x,y,3.286),.176,1.23,poly)
    for j in range(9):shed((x,y,2.805+j*.134),.396 if j%2==0 else .34,'z')
    cy((x,y,3.902),.192,.134,bake)
    # Six line terminals, each with a tapped connector block.
    for direction in ['z','y']:
        def point(q):return (x,y,q) if direction=='z' else (x,-q,2.497)
        q=3.962 if direction=='z' else 1.405
        if direction=='y':
            cy(point(.74),.172,1.366,poly,'y')
            cy(point(.19),.213,.21,poly,'y')
            for j in range(8):shed(point(.368+j*.134),.333 if j%2==0 else .306,'y')
            cy(point(1.345),.18,.11,bake,'y')
        cy(point(q),.162,.101,st,direction)
        cy(point(q+.107),.106,.16,brass,direction)
        pt=point(q+.274)
        box(pt,(.236,.188,.305) if direction=='z' else (.236,.305,.188),st,.019)
        for dd in [-.067,.067]:
            p=point(q+.274+dd)
            cy((p[0]+.126,p[1],p[2]),.053,.07,edge,'x',.004,6)
            cy((p[0]+.142,p[1],p[2]),.039,.111,st,'x')
        cy(point(q+.430),.071,.013,iron,direction)
        cy(point(q+.440),.047,.012,gasket,direction)
    label('ABC'[ix],(x,-.665,.892),.082,iron)
group=B.data.objects.new("Assembly",None)
B.context.collection.objects.link(group)
for o in list(B.context.scene.objects):
    if o != group: o.parent=group
group.scale=(1.16,1.08,.95)
group.location.z=.10
def look(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def light(p,energy,size,color):
    B.ops.object.light_add(type='AREA',location=p)
    obj=B.context.object;obj.data.energy=energy;obj.data.color=color
    obj.data.shape='DISK';obj.data.size=size;look(obj,(0,0,2))
light((-4,-5,9),905,5,(1,.92,.80))
light((-6,2,5),660,4,(.53,.71,1))
light((4,2.3,7),1290,3.2,(.79,.91,1))
light((2,-6,3),345,4,(1,.94,.91))
light((8,-1,1),240,3,(.7,.82,1))
B.ops.object.camera_add();cam=B.context.object;scene.camera=cam
cam.data.type='ORTHO';cam.data.ortho_scale=8.38
for name,loc in [('assembly',(7.5,-12,6.8)),('rear',(-8,11,5.9))]:
    cam.location=loc;look(cam,(0,-.20,2.105))
    scene.render.filepath=os.path.abspath('app/static/images/'+name+'.webp')
    B.ops.render.render(write_still=True)
