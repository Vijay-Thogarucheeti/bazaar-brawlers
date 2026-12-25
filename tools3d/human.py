import sys,lib; lib.FAST=True
from suit import *
import suit,gzip,struct
A3='/tmp/pk/ara3d-data/package/assets/'
def pack(f):
    b=gzip.decompress(open(A3+f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); o=8+n; o+=(-o)%4; T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int8Array':'i1'}
    if len(b)-o < max(a['offset']+a['length']*np.dtype(T[a['type']]).itemsize for a in h['arrays']): o=8+n
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
def polys(sz,*arrs):
    c=np.concatenate([[0],np.cumsum(sz)]).astype(int); return [[a[c[i]:c[i+1]].tolist() for i in range(len(sz))] for a in arrs]
def texmat(name,f,rough,tint=(1,1,1),alpha=False,sss=0,normal=None,sat=1,val=1,spec=.5,bump=0,mix=0):
    m=D.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=next(x for x in n if x.type=='BSDF_PRINCIPLED'); t=n.new('ShaderNodeTexImage'); t.image=D.images.load(A3+'textures/'+f,check_existing=True)
    hs=n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; hs.inputs['Value'].default_value=val; l.new(t.outputs[0],hs.inputs['Color']); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(hs.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(*tint,1); l.new(mx.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec
    if alpha: l.new(t.outputs[1],b.inputs['Alpha'])
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(1,.32,.16); b.inputs['Subsurface Scale'].default_value=.011
    if bump:
        tc=n.new('ShaderNodeTexCoord'); a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=380; a.inputs['Detail'].default_value=4; l.new(tc.outputs['Object'],a.inputs['Vector']); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.0012; l.new(a.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); r=n.new('ShaderNodeMapRange'); r.inputs[3].default_value=rough-.1; r.inputs[4].default_value=rough+.14; a2=n.new('ShaderNodeTexNoise'); a2.inputs['Scale'].default_value=30; l.new(tc.outputs['Object'],a2.inputs['Vector']); l.new(a2.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Roughness'])
    return m
_tp=None
def face_target(v,name,k):
    global _tp
    if _tp is None: _tp=pack('targets.pack')
    m,a=_tp; 
    if name not in m['targets']: print('no target',name); return
    s,c,sc=m['targets'][name]; idx=a['idx'][s:s+c].astype(int); d=np.stack([(a[q+'lo'][s:s+c].astype(np.uint16)|(a[q+'hi'][s:s+c].astype(np.uint16)<<8)) for q in 'xyz'],1); d=d.astype(np.uint16).view(np.int16).astype(float)*sc
    np.add.at(v,idx,d*k)
class Human(Fig):
    def __init__(s,sex,age,eth,muscle,heavy,scale,loc,rz,skin,tint,hair,hairtint,brow,eye,faces=(),hsat=1,hval=1,old=0):
        B=base(); raw=B['v'].copy()
        for e,k in eth.items(): target(raw,f'{e}-{sex}-young',k*(1-old)); old and target(raw,f'{e}-{sex}-old',k*old)
        for n,k in((f'universal-{sex}-young-maxmuscle-averageweight',muscle*(1-heavy)),(f'universal-{sex}-young-averagemuscle-averageweight',(1-muscle)*(1-heavy)),(f'universal-{sex}-young-maxmuscle-maxweight',heavy)): target(raw,n,k)
        target(raw,f'proportions/{sex}-young-maxmuscle-averageweight-idealproportions',.75)
        for n,k in faces: face_target(raw,n,k)
        s.raw=raw; keep=suit.target; ov=B['v']; B['v']=raw; suit.target=lambda *a:None
        try: super().__init__(sex,muscle,heavy,scale,loc,rz)
        finally: suit.target=keep; B['v']=ov
        s.z0=(raw[:,1]*.1-s.v[:,2]).mean(); m,a=pack('base.pack'); s.bm=(m,a); s.hide=set()
        s.skin=texmat('skin','skin_'+skin+'.jpg',.47,tint,sss=.14,bump=.28)
        s.eyes=s.proxy('eyes_high-poly',texmat('eye','eyes_'+eye+'.png',.05,alpha=True,spec=.8)); s.proxy('eyebrows_'+brow,texmat('brow','eyebrows_'+brow+'.png',.7,hairtint,alpha=True)); s.proxy('eyelashes_eyelashes02',texmat('lash','eyelashes_eyelashes02.png',.7,(.3,.25,.2),alpha=True))
        if hair:
            f=json.load(open(A3+'catalog.json'))['hair']; e=next(q for q in f if q['id']==hair); s.proxy('hair_'+hair,texmat('hair',e['material']['diffuse'],.42,hairtint,alpha=True,sat=hsat,val=hval,spec=.35))
    def proxy(s,name,m,push=0,hide=False,sub=1):
        me,a=pack('proxies/'+name+'.pack'); R=a['refs'].reshape(-1,3); W=a['weights'].reshape(-1,3); O=a['offsets'].reshape(-1,3); sc=[]
        for ax,q in enumerate(me.get('scale') or [None]*3): sc.append(abs(s.raw[q[0]][ax]-s.raw[q[1]][ax])/q[2] if q else 1)
        p=(s.raw[R]*W[...,None]).sum(1)+O*np.array(sc); p=np.stack([p[:,0],-p[:,2],p[:,1]],1)*.1; p[:,2]-=s.z0; F,U=polys(a['faceSizes'],a['faceVerts'],a['faceUVs']); uv=a['uvs'].reshape(-1,2)
        o=s.make(p,F,U,uv,[[(int(R[i][k]),float(W[i][k])) for k in range(3)] for i in range(len(p))],m,sub,push)
        if hide: s.hide|=set(a['deleteVerts'].tolist())
        return o
    def make(s,p,F,U,uv,refs,m,sub=1,push=0):
        me=D.meshes.new('h'); me.from_pydata(p.tolist(),[],F); ul=me.uv_layers.new(name='UV'); flat=[i for f in U for i in f]
        ul.data.foreach_set('uv',uv[flat].astype(np.float32).ravel()); o=D.objects.new('h',me); C.collection.objects.link(o); G={}
        for i,rf in enumerate(refs):
            acc={}
            for j,w in rf:
                for n,q in s.vw.get(j,[]): acc[n]=acc.get(n,0)+w*q
            for n,q in acc.items():
                if q>.001:
                    if n not in G: G[n]=o.vertex_groups.new(name=n)
                    G[n].add([i],q,'REPLACE')
        mod(o,'ARMATURE',object=s.arm)
        if sub: mod(o,'SUBSURF',levels=1,render_levels=sub)
        return add(o,m,s.par)
    def body(s,keep=None):
        """skin; `keep(z,dominant bone)` chooses what is not under clothes"""
        m,a=s.bm; F,U=(a['faceVerts'].reshape(-1,4).tolist(),a['faceUVs'].reshape(-1,4).tolist()); ok=set(s.used); uv=a['uvs'].reshape(-1,2); G=[(f,u) for f,u in zip(F,U) if all(i in ok for i in f) and (keep is None or any(keep(s.v[i][2],s.dom.get(i,''),s.v[i]) for i in f))]
        ids=sorted({i for f,_ in G for i in f}); mp={i:k for k,i in enumerate(ids)}; return s.make(s.v[ids],[[mp[i] for i in f] for f,_ in G],[u for _,u in G],uv,[[(i,1.)] for i in ids],s.skin,2)
    def cloth(s,pref,cuts,off,m,loose=.0,wr=.012,ws=.09,smooth=6,thick=.006,flare=None):
        """a fitted garment piece with folds"""
        o=s.mesh(pref,cuts,off=off,smooth=smooth,thick=0,bev=0,sub=2,m=m); t=D.textures.new('f','CLOUDS'); t.noise_scale=ws; t.noise_depth=2; o.modifiers['SUBSURF'].render_levels=3
        d=o.modifiers.new('fold','DISPLACE'); d.texture=t; d.strength=wr; d.mid_level=.45; d.texture_coords='LOCAL'
        if flare:
            z0,z1,k=flare
            for v in o.data.vertices:
                q=max(0,min(1,(z0-v.co.z)/(z0-z1))); v.co.x*=1+k*q; v.co.y=v.co.y*(1+k*1.1*q)
        mod(o,'SOLIDIFY',thickness=thick,offset=1); mod(o,'BEVEL',width=.002,segments=2,limit_method='ANGLE',angle_limit=.9); return o
def fabric(name,a,b,rough=.82,weave=260,bump=.45,scale=16,coat=0,metal=0):
    m=mat(name,a,rough,metal,.06,scale,bump,55,b,coat=coat,weave=weave); x=next(q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED'); x.inputs['Sheen Weight'].default_value=.25 if rough>.6 else 0; return m
TOR=('spine','clavicle','shoulder','breast','upperarm','pelvis','neck01','neck02','upperleg01','lowerarm'); TOR0=('spine','clavicle','shoulder','breast','pelvis','neck01','neck02','upperleg01'); LEG=('pelvis','upperleg','lowerleg','spine05','spine04','foot')
def arms_clear(F,t):
    c=[]
    for S in SL: a,w=V(F.H['lowerarm01'+S]),V(F.H['wrist'+S]); p=a+(w-a)*t; c.append((p,(a-w).normalized()))
    return c
def sleeves(F,t0,t1,off,m,**k):
    for S in SL: F.limb_cloth=1; a,e,w=V(F.H['upperarm01'+S]),V(F.H['lowerarm01'+S]),V(F.H['wrist'+S]); d=(w-e).normalized(); F.cloth(('upperarm','lowerarm','shoulder','clavicle','wrist'),[(a+(e-a)*t0,(e-a).normalized()),(e+(w-e)*t1,-d)],off,m,**k)
def base_outfit(F,top,pants,boot,belt,metal,shirtz=0,sleeve=.86,glove=None,toff=.012,wide=.012):
    H=F.H; hip=H['upperleg01.L'].z; nk=H['neck01'].z; F.cloth(LEG,[((0,0,.13),(0,0,1)),((0,0,hip+.10),(0,0,-1))],wide,pants,wr=.024,ws=.10,smooth=8)
    F.cloth(('foot','toe','lowerleg'),[((0,0,.30),(0,0,-1))],.015,boot,wr=.004,ws=.05,smooth=30,thick=.012); F.mesh(('foot','toe'),[((0,0,.026),(0,0,-1))],off=.022,smooth=30,thick=.012,m=belt)
    for z in(.13,.19,.25): F.mesh(('lowerleg','foot'),[((0,0,z),(0,0,1)),((0,0,z+.022),(0,0,-1))],off=.020,smooth=10,thick=.006,m=belt,bev=.002)
    F.mesh(('pelvis','spine','upperleg01'),[((0,0,hip+.055),(0,0,1)),((0,0,hip+.098),(0,0,-1))],off=.024,smooth=10,thick=.007,m=belt,bev=.003)
    y=min(F.v[i][1] for i in F.used if abs(F.v[i][2]-hip-.075)<.02 and abs(F.v[i][0])<.05); F.rig(cube(metal,None,(0,y-.034,hip+.076),(.058,.014,.046),bev=.005),'spine05')
    for sx in(1,-1): F.rig(cube(belt,None,(sx*.135,y+.045,hip+.055),(.065,.045,.085),(0,0,sx*-.75),bev=.012),'spine05')
    if glove:
        F.mesh(('metacarpal','wrist','finger1-1','finger'),[],off=.0035,smooth=0,thick=.002,m=glove,bev=0)
def pose_hand(F,S,c1,c2,th=0):
    sx=1 if S=='.L' else -1
    for f in range(2,6): F.rot(f'finger{f}-1{S}',(0,1,0),sx*c1); F.rot(f'finger{f}-2{S}',(0,1,0),sx*c2); F.rot(f'finger{f}-3{S}',(0,1,0),sx*c2*.7)
