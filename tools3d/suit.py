from lib import *
import json,bmesh,numpy as np
R0='/home/claude/concept/mh/makehuman/data/'
_c={}
def base():
    if _c: return _c
    vs=[];fs=[];g=''
    for l in open(R0+'3dobjs/base.obj'):
        if l.startswith('v '): vs.append([float(q) for q in l.split()[1:4]])
        elif l.startswith('g '): g=l[2:].strip()
        elif l.startswith('f ') and g=='body': fs.append([int(q.split('/')[0])-1 for q in l.split()[1:]])
    _c['v']=np.array(vs);_c['f']=fs;_c['sk']=json.load(open(R0+'rigs/default.mhskel'));_c['w']=json.load(open(R0+'rigs/default_weights.mhw'))['weights'];return _c
def target(v,name,k):
    for l in open(R0+'targets/macrodetails/'+name+'.target'):
        q=l.split()
        if len(q)==4 and q[0]!='#': v[int(q[0])]+=k*np.array([float(e) for e in q[1:]])
class Fig:
    def __init__(s,sex='male',muscle=1.0,heavy=0.0,scale=1.0,loc=(0,0,0),rz=0):
        B=base(); v=B['v'].copy()
        for e in('african','asian','caucasian'): target(v,f'{e}-{sex}-young',1/3)
        target(v,f'universal-{sex}-young-maxmuscle-averageweight',muscle*(1-heavy)); target(v,f'universal-{sex}-young-averagemuscle-averageweight',(1-muscle)*(1-heavy)); target(v,f'universal-{sex}-young-maxmuscle-maxweight',heavy)
        target(v,f'proportions/{sex}-young-maxmuscle-averageweight-idealproportions',.8)
        v=np.stack([v[:,0],-v[:,2],v[:,1]],1)*.1; used=sorted({i for f in B['f'] for i in f}); v[:,2]-=v[used,2].min(); s.v=v; s.f=B['f']; sk=B['sk']; s.J={k:v[i].mean(0) for k,i in sk['joints'].items()}; s.par=empty(loc,rz,scale); s.used=used
        a=D.armatures.new('a'); s.arm=D.objects.new('a',a); C.collection.objects.link(s.arm); s.arm.parent=s.par; C.view_layer.objects.active=s.arm; bpy.ops.object.mode_set(mode='EDIT'); s.bones=sk['bones']; s.H={};s.T={}
        for n,b in s.bones.items():
            e=a.edit_bones.new(n); e.head=s.J[b['head']]; e.tail=s.J[b['tail']]; s.H[n]=V(s.J[b['head']]); s.T[n]=V(s.J[b['tail']])
            if (e.head-e.tail).length<1e-4: e.tail=e.head+V((0,0,.01))
        for n,b in s.bones.items():
            if b['parent']: a.edit_bones[n].parent=a.edit_bones[b['parent']]
        bpy.ops.object.mode_set(mode='OBJECT'); s.arm.hide_render=True
        s.vw={}
        for n,l in B['w'].items():
            for i,w in l: s.vw.setdefault(i,[]).append((n,w))
        s.dom={i:max(l,key=lambda q:q[1])[0] for i,l in s.vw.items()}; s.H_=v[used,2].max()
    def rot(s,bone,axis,deg):
        C.view_layer.update(); pb=s.arm.pose.bones[bone]; h=pb.matrix.to_translation(); from mathutils import Matrix as Mx
        pb.matrix=Mx.Translation(h)@Mx.Rotation(math.radians(deg),4,V(axis))@Mx.Translation(-h)@pb.matrix; C.view_layer.update()
    def mesh(s,pref=None,cuts=(),off=0,smooth=0,thick=.012,m=None,bev=.004,sub=1,grow=1.0,flat=0):
        """part of the body surface, trimmed by planes, pushed outward and thickened"""
        me=D.meshes.new('p'); fs=s.f if pref is None else [f for f in s.f if any(s.dom.get(i,'').startswith(tuple(pref)) for i in f)]
        ids=sorted({i for f in fs for i in f}); mp={i:k for k,i in enumerate(ids)}; me.from_pydata([s.v[i] for i in ids],[],[[mp[i] for i in f] for f in fs]); o=D.objects.new('p',me); C.collection.objects.link(o); G={}
        for i in ids:
            for n,w in s.vw.get(i,[]):
                if n not in G: G[n]=o.vertex_groups.new(name=n)
                G[n].add([mp[i]],w,'REPLACE')
        bm=bmesh.new(); bm.from_mesh(me)
        if smooth:
            for _ in range(smooth): bmesh.ops.smooth_vert(bm,verts=[q for q in bm.verts if not q.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        for co,no in cuts: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=V(co),plane_no=V(no),clear_inner=True,dist=1e-5)
        bm.normal_update()
        if off:
            nn=[(q,q.normal.copy()) for q in bm.verts]
            for q,n in nn: q.co+=n*off
        bm.to_mesh(me); bm.free()
        mod(o,'ARMATURE',object=s.arm)
        if sub: mod(o,'SUBSURF',levels=sub,render_levels=sub)
        if thick: mod(o,'SOLIDIFY',thickness=thick,offset=1)
        if bev: mod(o,'BEVEL',width=bev,segments=2,limit_method='ANGLE',angle_limit=.7)
        return add(o,m,s.par)
    def rig(s,o,bone):
        """rigid part made in rest space, follows one bone"""
        C.view_layer.update(); 
        if o.type=='CURVE':
            me=D.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); p=D.objects.new('q',me); C.collection.objects.link(p); p.matrix_basis=o.matrix_basis; o.hide_render=True; o=p
        o.parent=None; mw=o.matrix_basis.copy(); o.data.transform(mw); o.matrix_basis.identity(); g=o.vertex_groups.new(name=bone); g.add(range(len(o.data.vertices)),1,'REPLACE'); mod(o,'ARMATURE',object=s.arm); o.parent=s.par; return o
    def limb(s,a,b,pref,t0,t1,m,face=None,d=-9,**k):
        """plate around a limb from joint a to joint b, between fractions t0 and t1, optionally only the side facing `face`"""
        A,Bb=V(a),V(b); ax=(Bb-A).normalized(); L=(Bb-A).length; cuts=[(A+ax*L*t0,ax),(A+ax*L*t1,-ax)]
        if face: fv=V(face); fv=(fv-ax*fv.dot(ax)).normalized(); cuts.append((A+fv*d,fv))
        return s.mesh(pref,cuts,m=m,**k)
def armour(name,col,rough=.38,metal=.0,dirt=(.03,.025,.02),wear=(.32,.32,.33),coat=.25):
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=next(x for x in n if x.type=='BSDF_PRINCIPLED'); tc=n.new('ShaderNodeTexCoord')
    def nz(sc,de=8):
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=sc; t.inputs['Detail'].default_value=de; t.inputs['Roughness'].default_value=.7; l.new(tc.outputs['Object'],t.inputs['Vector']); return t.outputs[0]
    def rp(src,p0,p1,a=0,c=1):
        r=n.new('ShaderNodeMapRange'); r.inputs[1].default_value=p0; r.inputs[2].default_value=p1; r.inputs[3].default_value=a; r.inputs[4].default_value=c; l.new(src,r.inputs[0]); return r.outputs[0]
    def mixc(f,a,c):
        x=n.new('ShaderNodeMix'); x.data_type='RGBA'; l.new(f,x.inputs[0]); 
        for i,q in((6,a),(7,c)):
            if isinstance(q,tuple): x.inputs[i].default_value=(*q,1)
            else: l.new(q,x.inputs[i])
        return x.outputs[2]
    def mul(a,c): q=n.new('ShaderNodeMath'); q.operation='MULTIPLY'; l.new(a,q.inputs[0]); l.new(c,q.inputs[1]); return q.outputs[0]
    geo=n.new('ShaderNodeNewGeometry'); scr=rp(nz(38),.60,.66); edge=mul(rp(geo.outputs['Pointiness'],.515,.56),rp(nz(26),.36,.56)); q=n.new('ShaderNodeMath'); q.operation='MAXIMUM'; l.new(edge,q.inputs[0]); l.new(mul(scr,rp(nz(4),.5,.62)),q.inputs[1]); chip=q.outputs[0]
    grime=rp(nz(5),.42,.72,0,.8); c1=mixc(grime,col,tuple(x*.45+y*.55 for x,y in zip(col,dirt))); l.new(mixc(chip,c1,wear),b.inputs['Base Color'])
    mt=n.new('ShaderNodeMath'); mt.operation='MAXIMUM'; mt.inputs[1].default_value=metal; l.new(chip,mt.inputs[0]); l.new(mt.outputs[0],b.inputs['Metallic']); l.new(rp(nz(9),.3,.7,max(.08,rough-.13),rough+.2),b.inputs['Roughness']); b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.2
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.004; l.new(nz(70),bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def glowm(name,col,st): return mat(name,col,.4,emit=col,est=st)
SL='.L','.R'
def suit(F,A,B2,U,G,bulk=0.0,glow=True):
    """full armour set. A main paint, B2 dark metal, U undersuit, G light strips"""
    H,T=F.H,F.T; F.mesh(None,off=.002,thick=0,bev=0,m=U,sub=1); o1=.012+bulk; hz=F.H_
    nk=H['neck01'].z; hip=H['upperleg01.L'].z; chestTop=nk-.015; ster=hip+(nk-hip)*.56; tor=('spine','clavicle','shoulder','breast','upperarm01','pelvis','upperleg01','neck01')
    yb=H['spine03'].y
    for sx in(1,-1): # split breastplate, layered, with a raised collar
        F.mesh(tor,[((sx*.012,0,0),(sx,0,0)),((0,0,ster),(0,0,1)),((0,0,chestTop+.0),(0,-.25,-1)),((sx*.185,0,ster+.08),(-sx,0,-.18)),((0,yb-.02,0),(0,-1,0))],off=o1+.012,smooth=14,thick=.02,m=A,bev=.006)
        F.mesh(tor,[((sx*.045,0,0),(sx,0,0)),((0,0,ster+.045),(sx*.45,0,1)),((0,0,ster+.075),(sx*.45,0,-1)),((sx*.15,0,0),(-sx,0,0)),((0,yb-.04,0),(0,-1,0))],off=o1+.030,smooth=14,thick=.012,m=B2,bev=.004)
        F.mesh(tor,[((sx*.02,0,0),(sx,0,0)),((0,0,ster-.05),(0,0,1)),((0,0,chestTop),(0,.2,-1)),((sx*.18,0,0),(-sx,0,0)),((0,yb+.015,0),(0,1,0))],off=o1+.012,smooth=14,thick=.022,m=A,bev=.006)
        F.mesh(tor,[((sx*.055,0,0),(sx,0,0)),((0,0,hip+.05),(0,0,1)),((0,0,ster-.012),(0,0,-1)),((0,yb+.07,0),(0,-1,0))],off=o1,smooth=8,thick=.012,m=B2,bev=.004)
        F.mesh(('pelvis','upperleg01','spine05','spine04'),[((sx*.085,0,0),(sx,0,0)),((0,0,hip-.10),(sx*-.5,0,1)),((0,0,hip+.045),(0,0,-1)),((0,.06,0),(0,-1,0))],off=o1+.022,smooth=8,thick=.016,m=A,bev=.005)
    for i in range(4): z0=hip+.055+i*(ster-hip-.075)/4; F.mesh(tor,[((0,0,z0),(0,0,1)),((0,0,z0+(ster-hip-.075)/4-.007),(0,0,-1)),((.05,0,0),(-1,0,0)),((-.05,0,0),(1,0,0)),((0,yb-.03,0),(0,-1,0))],off=o1+.004,smooth=8,thick=.012,m=B2,bev=.004)
    F.mesh(('pelvis','spine','upperleg01'),[((0,0,hip+.018),(0,0,1)),((0,0,hip+.055),(0,0,-1))],off=o1+.012,smooth=8,thick=.014,m=B2,bev=.004)
    F.mesh(('pelvis','spine05','upperleg01'),[((0,0,hip-.085),(0,0,1)),((0,0,hip+.02),(0,0,-1)),((.05,0,0),(-1,0,-.35)),((-.05,0,0),(1,0,-.35)),((0,-.02,0),(0,-1,0))],off=o1+.01,smooth=10,thick=.014,m=A,bev=.005)
    F.mesh(('neck','spine01','clavicle','head'),[((0,0,nk-.012),(0,.35,1)),((0,0,nk+.045),(0,-.35,-1)),((.1,0,0),(-1,0,0)),((-.1,0,0),(1,0,0))],off=o1+.022,smooth=10,thick=.014,m=B2,bev=.004)
    for S in SL:
        sx=1 if S=='.L' else -1; out=(sx,0,.45)
        a,e=H['upperarm01'+S],H['lowerarm01'+S]; w=H['wrist'+S]; ua=('upperarm','shoulder','clavicle','lowerarm01'); la=('lowerarm','upperarm02','wrist')
        for t0,t1,of in((-.20,.13,.046),(.06,.33,.034),(.27,.50,.022)): F.limb(a,e,ua,t0,t1,A if t0<.2 else B2,face=out,d=-.012,off=o1+of,smooth=16,thick=.017,bev=.005)
        F.limb(a,e,ua,.56,.80,A,face=out,d=-.02,off=o1+.004,smooth=6,thick=.013); F.limb(a,e,('upperarm02','lowerarm01'),.88,1.10,B2,face=(sx*.3,1,.2),d=.0,off=o1+.014,smooth=8,thick=.014)
        F.limb(e,w,la,.13,.90,B2,off=o1-.002,smooth=6,thick=.012); F.limb(e,w,la,.18,.84,A,face=out,d=-.004,off=o1+.014,smooth=10,thick=.016,bev=.005); F.limb(e,w,la,.05,.30,A,face=(sx*.4,1,.4),d=.004,off=o1+.024,smooth=10,thick=.012)
        h,k,an=H['upperleg01'+S],H['lowerleg01'+S],H['foot'+S]; ul=('upperleg','pelvis','lowerleg01'); ll=('lowerleg','upperleg02','foot'); fr=(sx*.35,-1,0)
        F.limb(h,k,ul,.20,.60,A,face=fr,d=.0,off=o1+.014,smooth=10,thick=.016,bev=.005); F.limb(h,k,ul,.57,.84,B2,face=fr,d=-.01,off=o1+.006,smooth=10,thick=.014); F.limb(h,k,ul,.20,.72,A,face=(sx,.2,0),d=.03,off=o1+.024,smooth=12,thick=.012)
        F.limb(h,k,('upperleg02','lowerleg01'),.88,1.10,A,face=(0,-1,0),d=.004,off=o1+.024,smooth=16,thick=.018,bev=.006)
        F.limb(k,an,ll,.12,.97,B2,off=o1,smooth=8,thick=.013); F.limb(k,an,ll,.13,.90,A,face=(0,-1,0),d=-.012,off=o1+.016,smooth=12,thick=.017,bev=.006); F.limb(k,an,ll,.22,.62,A,face=(0,1,0),d=.02,off=o1+.016,smooth=10,thick=.014)
        ft=('foot','toe'); az=an.z; F.mesh(ft,[((0,0,.012),(0,0,1)),((0,0,az+.02),(0,0,-1))],off=o1+.004,smooth=10,thick=.012,m=B2); F.mesh(ft,[((0,0,.028),(0,0,1)),((0,an.y-.045,0),(0,-1,.0)),((0,0,az),(0,0,-1))],off=o1+.016,smooth=14,thick=.014,m=A,bev=.005)
        F.mesh(ft,[((0,0,.034),(0,0,-1))],off=o1+.018,smooth=10,thick=.012,m=B2)
        F.mesh(('metacarpal','wrist','finger1-1'),[(w+(e-w).normalized()*-.022,(w-e).normalized())],off=.010,smooth=5,thick=.009,m=B2,bev=.003)
        for f in range(2,6):
            for q in('1','2'): 
                n=f'finger{f}-{q}{S}'; F.limb(H[n],T[n],(f'finger{f}-{q}',),.12,.80,B2,off=.005,smooth=1,thick=.004,bev=.0015)
        if glow:
            for A0,A1,bn,pf,t,fc,dd in((e,w,'',la,(.30,.72),out,None),(h,k,'',ul,(.28,.52),(sx,.2,0),None),(k,an,'',ll,(.25,.70),(sx*1,-.35,0),None)):
                ax=(V(A1)-V(A0)).normalized(); fv=V(fc); fv=(fv-ax*fv.dot(ax)).normalized(); sd=ax.cross(fv); F.mesh(pf,[(V(A0)+ax*(V(A1)-V(A0)).length*t[0],ax),(V(A0)+ax*(V(A1)-V(A0)).length*t[1],-ax),(V(A0),fv),(V(A0)+sd*.004,-sd),(V(A0)-sd*.004,sd)],off=o1+.040,smooth=12,thick=.004,m=G,bev=0)
def helmet(F,A,B2,G,style,o1=.02):
    H=F.H; hd=('head','jaw','eye','ear','neck03','oris','levator','orbicularis','temporalis','risorius','tongue','special'); hz=F.H_; nk=H['head'].z; ys=[F.v[i][1] for i in F.used if F.v[i][2]>nk+.05]; fy=min(ys); ym=(min(ys)+max(ys))/2; ez=nk+(hz-nk)*.47
    def h(c,of,m,sm=45,th=.012,bev=.005): return F.mesh(hd,[((0,0,nk-.035),(0,-.25,1)),*c],off=of,smooth=sm,thick=th,m=m,bev=bev,sub=2)
    if style=='bar':
        h([],o1,B2); h([((0,0,ez+.018),(0,-.12,1))],o1+.013,A,th=.014); h([((0,0,ez-.022),(0,.1,-1)),((0,0,nk-.02),(0,.4,1))],o1+.012,A,th=.014); h([((0,0,ez-.016),(0,0,1)),((0,0,ez+.014),(0,0,-1)),((0,ym-.005,0),(0,-1,0))],o1+.008,G,th=.006,bev=0)
        h([((.014,0,0),(-1,0,0)),((-.014,0,0),(1,0,0)),((0,0,ez+.035),(0,0,1))],o1+.027,B2,th=.018); h([((.03,0,0),(-1,0,.2)),((-.03,0,0),(1,0,.2)),((0,0,ez-.034),(0,0,-1)),((0,ym-.04,0),(0,-1,0))],o1+.026,B2,th=.012)
        for sx in(1,-1): F.rig(cyl(B2,None,(sx*.088,ym+.015,ez-.02),(sx*.125,ym+.02,ez-.02),.034),'head'); F.rig(cyl(A,None,(sx*.12,ym+.02,ez-.02),(sx*.132,ym+.02,ez-.02),.022),'head'); F.rig(cyl(B2,None,(sx*.112,ym+.045,ez),(sx*.118,ym+.09,ez+.17),.005,.0025),'head')
    elif style=='slit':
        h([],o1-.004,B2); 
        for sx in(1,-1): h([((sx*.007,0,0),(sx,0,0)),((0,0,ez-.075),(sx*.5,0,1))],o1+.008,A,th=.013); h([((sx*.020,0,0),(sx,0,.0)),((0,0,ez-.012),(-sx*.45,0,1)),((0,0,ez+.010),(sx*.45,0,-1)),((0,ym-.03,0),(0,-1,0))],o1+.020,G,th=.004,bev=0)
        h([((.003,0,0),(-1,0,0)),((-.003,0,0),(1,0,0)),((0,0,ez+.03),(0,0,1)),((0,ym+.02,0),(0,-1,0))],o1+.008,G,th=.004,bev=0)
        for sx in(1,-1): F.rig(cyl(B2,None,(sx*.080,ym+.02,ez-.025),(sx*.104,ym+.022,ez-.025),.030),'head'); F.rig(torus(G,None,(sx*.105,ym+.022,ez-.025),.018,.003,(0,math.pi/2,0)),'head')
    else:
        h([],o1+.004,B2); h([((0,0,ez+.034),(0,-.35,1))],o1+.026,A,th=.02); h([((0,0,ez-.045),(0,.25,-1))],o1+.024,A,th=.018)
        for x,z,r in((-.036,.0,.024),(.030,.012,.017),(.026,-.026,.012)): F.rig(cyl(B2,None,(x,fy-.012,ez+z),(x,fy-.052,ez+z),r*1.35),'head'); F.rig(cyl(G,None,(x,fy-.045,ez+z),(x,fy-.0545,ez+z),r),'head')
        for sx in(1,-1): F.rig(cyl(B2,None,(sx*.045,fy-.02,ez-.10),(sx*.065,fy-.062,ez-.115),.024),'head'); curve_=curve(B2,None,[(sx*.065,fy-.05,ez-.115),(sx*.12,fy,ez-.15),(sx*.13,ym+.06,ez-.16),(sx*.09,ym+.13,ez-.20)],.012); F.rig(curve_,'head')
