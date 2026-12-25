import bpy, math, random
from mathutils import Vector as V
D=bpy.data; C=bpy.context
FAST=False
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,base,rough=.5,metal=0,noise=0,scale=20,bump=0,bscale=60,col2=None,coat=0,emit=None,est=0,weave=0,trans=0):
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Transmission Weight'].default_value=trans
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=est
    tc=n.new('ShaderNodeTexCoord')
    def nz(s,d=8):
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=s; t.inputs['Detail'].default_value=d; t.inputs['Roughness'].default_value=.65; l.new(tc.outputs['Object'],t.inputs['Vector']); return t
    def ramp(src,a,b2,p0=.35,p1=.65):
        r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=p0; r.color_ramp.elements[1].position=p1; r.color_ramp.elements[0].color=a; r.color_ramp.elements[1].color=b2; l.new(src,r.inputs[0]); return r
    if col2: l.new(ramp(nz(scale).outputs[0],(*base,1),(*col2,1)).outputs[0],b.inputs['Base Color'])
    if noise: l.new(ramp(nz(scale*1.7).outputs[0],(max(0,rough-noise),)*3+(1,),(min(1,rough+noise),)*3+(1,)).outputs[0],b.inputs['Roughness'])
    if bump:
        bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02; l.new(nz(bscale).outputs[0],bp.inputs['Height']); last=bp
        if weave:
            w=n.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=weave; w.inputs['Distortion'].default_value=2; l.new(tc.outputs['Object'],w.inputs['Vector']); b2=n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.25; b2.inputs['Distance'].default_value=.004; l.new(w.outputs[0],b2.inputs['Height']); l.new(bp.outputs[0],b2.inputs['Normal']); last=b2
        l.new(last.outputs[0],b.inputs['Normal'])
    return m
def add(o,m,par=None,smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth: o.data.shade_smooth()
    if par: o.parent=par
    return o
def capsules(chains):
    """chains: lists of (x,y,z,r); returns one fused organic mesh"""
    vs=[];fs=[]
    def sph(c,r):
        k=len(vs);U,W=20,12
        for i in range(W+1):
            t=math.pi*i/W
            for j in range(U):
                a=2*math.pi*j/U; vs.append((c[0]+r*math.sin(t)*math.cos(a),c[1]+r*math.sin(t)*math.sin(a),c[2]+r*math.cos(t)))
        for i in range(W):
            for j in range(U): fs.append((k+i*U+j,k+(i+1)*U+j,k+(i+1)*U+(j+1)%U,k+i*U+(j+1)%U))
    for ch in chains:
        for a,b in zip(ch,ch[1:]):
            d=(V(a[:3])-V(b[:3])).length; n=max(2,int(d/(min(a[3],b[3])*.22)))
            for i in range(n+1):
                t=i/n; sph([a[q]+(b[q]-a[q])*t for q in range(3)],a[3]+(b[3]-a[3])*t)
    me=D.meshes.new('b'); me.from_pydata(vs,[],fs); o=D.objects.new('b',me); C.collection.objects.link(o)
    return o
def mod(o,kind,**k):
    m=o.modifiers.new(kind,kind)
    for a,b in k.items(): setattr(m,a,b)
    if FAST and kind in('SUBSURF','SOLIDIFY','BEVEL','WEIGHTED_NORMAL'): m.show_viewport=False
    return m
def body(chains,m,par,vox=.014,sm=8,wr=.02,wscale=.16):
    o=capsules(chains); mod(o,'REMESH',mode='VOXEL',voxel_size=vox); mod(o,'SMOOTH',factor=.6,iterations=sm)
    if wr:
        t=D.textures.new('w','CLOUDS'); t.noise_scale=wscale; t.noise_depth=3; mod(o,'DISPLACE',texture=t,strength=wr,mid_level=.5)
    add(o,m,par); mod(o,'SMOOTH',factor=.4,iterations=2); 
    n=o.modifiers.new('n','NODES') if False else None
    C.view_layer.update(); dg=C.evaluated_depsgraph_get(); me=D.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; add(o,m,par); return o
def lathe(prof,m,par,loc=(0,0,0),rot=(0,0,0),folds=0,fa=.0,arc=2*math.pi,start=0,seg=160,thick=.012,sc=(1,1,1),fn=None):
    vs=[];fs=[];full=arc>6.28; n=seg if full else seg+1; P=len(prof)
    fine=[]
    for a,b in zip(prof,prof[1:]):
        for i in range(10): fine.append((a[0]+(b[0]-a[0])*i/10,a[1]+(b[1]-a[1])*i/10))
    fine.append(prof[-1]) 
    if folds==0 and not fn: fine=prof
    P=len(fine)
    for i,(r,z) in enumerate(fine):
        q=i/(P-1)
        for j in range(n):
            a=start+arc*j/seg; rr=r+(fa*q*(math.sin(a*folds)+.45*math.sin(a*folds*2.3+1.7)) if folds else 0); p=(rr*math.cos(a),rr*math.sin(a),z)
            vs.append(fn(p,q,a) if fn else p)
    for i in range(P-1):
        for j in range(seg): 
            k=(j+1)%n; fs.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j))
    me=D.meshes.new('l'); me.from_pydata(vs,[],fs); o=D.objects.new('l',me); C.collection.objects.link(o); o.location=loc;o.rotation_euler=rot;o.scale=sc
    mod(o,'SOLIDIFY',thickness=thick); 
    if folds==0: mod(o,'BEVEL',width=.005,segments=3,limit_method='ANGLE')
    add(o,m,par); 
    if folds==0: e=mod(o,'WEIGHTED_NORMAL')
    return o
def cube(m,par,loc,dim,rot=(0,0,0),bev=.01):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=C.object; o.scale=dim; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); mod(o,'BEVEL',width=bev,segments=3); return add(o,m,par)
def cyl(m,par,a,b,r,r2=None,bev=.004,seg=48):
    a,b=V(a),V(b); d=b-a; bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length,location=(a+b)/2,rotation=d.to_track_quat('Z','Y').to_euler()); o=C.object
    if bev: mod(o,'BEVEL',width=bev,segments=2,limit_method='ANGLE')
    return add(o,m,par)
def ball(m,par,loc,r,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=loc,segments=48,ring_count=24); o=C.object; o.scale=sc; return add(o,m,par)
def torus(m,par,loc,R,r,rot=(0,0,0),sc=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=loc,rotation=rot,major_segments=72,minor_segments=14); o=C.object; o.scale=sc; return add(o,m,par)
def empty(loc,rz=0,s=1):
    o=D.objects.new('e',None); C.collection.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rz); o.scale=(s,)*3; return o
def curve(m,par,pts,r,cyc=False):
    cu=D.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q[:3],1); p.radius=q[3] if len(q)>3 else 1
    s.use_cyclic_u=cyc; o=D.objects.new('c',cu); C.collection.objects.link(o); cu.materials.append(m); o.parent=par; return o
def light(kind,loc,to,power,col,size=1):
    l=D.lights.new('l',kind); l.energy=power; l.color=col
    if kind=='AREA': l.size=size
    elif kind=='SPOT': l.spot_size=size; l.shadow_soft_size=.1
    else: l.shadow_soft_size=size
    o=D.objects.new('l',l); C.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); return o
