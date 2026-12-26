"""Turns a Blender figure plus the reference sheet into one textured, skinned game model."""
import sys; from parts import *
import human,cv2
from mathutils.bvhtree import BVHTree
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import distance_transform_edt as edt
sys.path.insert(0,'/tmp/art'); ART='/tmp/art/'
import os; os.chdir('/tmp/art'); import lm
LM=json.load(open(ART+'lm.json')); TEX=1024; SMALL=('asura','garutman','rakshasa')
def rot_to(a,b):
    a,b=V(a).normalized(),V(b).normalized(); return np.array(a.rotation_difference(b).to_matrix())
def raster(uv,T,size,attrs,depth=None):
    """fills triangles; attrs [n,k] interpolated. depth per vertex keeps the nearest"""
    H=W=size; out=np.zeros((H,W,attrs.shape[1]),np.float32); hit=np.zeros((H,W),bool); zb=np.full((H,W),1e9,np.float32); p=uv*size
    for t in T:
        q=p[t]; x0,y0=np.floor(q.min(0)-.5).astype(int); x1,y1=np.ceil(q.max(0)+.5).astype(int); x0=max(x0,0);y0=max(y0,0);x1=min(x1,W);y1=min(y1,H)
        if x1<=x0 or y1<=y0: continue
        d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); b=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d; c=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d; a=1-b-c; e=-.02 if depth is not None else -.55/max(1,min(x1-x0,y1-y0)); m=(a>=e)&(b>=e)&(c>=e)
        if depth is not None: z=a*depth[t[0]]+b*depth[t[1]]+c*depth[t[2]]; m&=z<zb[y0:y1,x0:x1]
        if not m.any(): continue
        w=np.stack([a[m],b[m],c[m]],1); out[y0:y1,x0:x1][m]=w@attrs[t]; hit[y0:y1,x0:x1][m]=1
        if depth is not None: zb[y0:y1,x0:x1][m]=z[m]
    return out,hit
def sim(a,A,b,B,sw=None):
    """2D map sending a->A, b->B; `sw` sets the sideways scale (pixels per metre)"""
    a,b,A,B=[np.asarray(q,float) for q in(a,b,A,B)]; u=b-a; l=np.hypot(*u); u/=l; U=B-A; L=np.hypot(*U); U/=L; n=np.array([-u[1],u[0]]); N=np.array([U[1],-U[0]]); sw=sw or L/l
    M=np.outer(U,u)*(L/l)+np.outer(N,n)*sw; return M,A-M@a
def Matrix_(rz,rx):
    from mathutils import Matrix as Mx
    return (Mx.Rotation(rz,3,'Z')@Mx.Rotation(rx,3,'X'))
class Sheet:
    def __init__(s,name,bgt=26):
        s.im=cv2.imread(ART+name+'.png').astype(np.float32)[...,::-1]/255; g=cv2.imread(ART+name+'.png').astype(int); bg=np.array([50,40,38]) # slate in BGR
        d=np.abs(g-cv2.GaussianBlur(np.full_like(g,0,np.float32)+bg,(3,3),0)).max(2); sat=g.max(2)-g.min(2); warm=g[...,2]-g[...,0]; fg=(d>bgt)|(warm>4) if bgt>=0 else np.ones(d.shape,bool); fg=cv2.morphologyEx(fg.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)); fg=cv2.morphologyEx(fg,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); nl,lb,st,_=cv2.connectedComponentsWithStats((fg==0).astype(np.uint8),connectivity=4); small=[i for i in range(1,nl) if st[i,4]<110]; fg[np.isin(lb,small)]=1; fg=cv2.erode(fg,np.ones((5,5),np.uint8))
        for name in [q for q in (name,*(('roar',) if name=='hanuman' else ('howl',) if name=='soldier' else ())) if q in LM and 'face' in LM[q]]: h=cv2.convexHull(np.array(LM[name]['face'])[:,:2].astype(np.int32)); f2=np.zeros_like(fg); cv2.fillConvexPoly(f2,h,1); fg|=cv2.dilate(f2,np.ones((7,7),np.uint8))
        s.im=s.im+0; s.im=np.clip(s.im+.55*(s.im-cv2.GaussianBlur(s.im,(0,0),1.3)),0,1)
        i=edt(fg==0,return_distances=False,return_indices=True); s.fill=s.im[i[0],i[1]]; s.fg=fg; bl=cv2.GaussianBlur(fg.astype(np.float32),(0,0),16)+1e-4; big=cv2.GaussianBlur(s.im*fg[...,None],(0,0),16)/bl[...,None]; far=np.clip((edt(fg==0)-3)/9,0,1)[...,None].astype(np.float32); s.fill=s.fill*(1-far)+big*far; w=cv2.GaussianBlur(fg.astype(np.float32),(0,0),5)+1e-4; s.soft=cv2.GaussianBlur(s.im*fg[...,None],(0,0),5)/w[...,None]
    def at(s,q,soft=False):
        n=len(q); k=(n+1023)//1024; z=np.zeros((k*1024,2),np.float32); z[:n]=q; z=z.reshape(k,1024,2); return np.concatenate([cv2.remap(s.soft if soft else s.fill,z[i:i+4096,:,0],z[i:i+4096,:,1],cv2.INTER_LINEAR if soft else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE) for i in range(0,k,4096)]).reshape(-1,3)[:n]
def joints(H,facey):
    j={'hips':H['spine05'],'spine':H['spine04'],'chest':H['spine02'],'neck':H['neck01'],'head':H['head']}
    for s in'LR': e='.'+s; j.update({'clav'+s:H['clavicle'+e],'uarm'+s:H['upperarm01'+e],'farm'+s:H['lowerarm01'+e],'hand'+s:H['wrist'+e],'thigh'+s:H['upperleg01'+e],'shin'+s:H['lowerleg01'+e],'foot'+s:H['foot'+e],'xarm'+s:H['upperarm01'+e]})
    nk=H['neck01'].z; yb=H['spine03'].y+.13; j.update(cape1=V((0,yb,nk-.03)),cape2=V((0,yb+.03,nk-.38)),cape3=V((0,yb+.07,nk-.72)),tail=V((0,H['head'].y+.09,H['head'].z+.08))); return {k:np.array(v) for k,v in j.items()}
def collect(F,cfg_q=1):
    """every object -> arrays. proj: 0 painted colour, 1 body picture, 2 head picture"""
    if not hasattr(F,'JJ'):
        for S in SL: pose_hand(F,S,62,82)
    C.view_layer.update(); R=[]
    for o in [o for o in D.objects if o.type=='MESH' and len(o.data.vertices)]:
        for m in list(o.modifiers):
            if m.type in('BEVEL','WEIGHTED_NORMAL','DISPLACE') or (m.type=='SUBSURF' and not o.get('sub')): o.modifiers.remove(m)
            else:
                m.show_viewport=True
                if m.type=='SUBSURF': m.levels=1
        C.view_layer.update(); dg=C.evaluated_depsgraph_get(); me0=D.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); tri=sum(len(p.vertices)-2 for p in me0.polygons); n=o.get('n',500)*(cfg_q); q=D.objects.new('t',me0); C.collection.objects.link(q)
        for g in o.vertex_groups: q.vertex_groups.new(name=g.name)
        q.matrix_world=o.matrix_world
        if tri>n and not o.get('cape'): d=q.modifiers.new('d','DECIMATE'); d.ratio=n/tri
        C.view_layer.update(); dg=C.evaluated_depsgraph_get(); me=D.meshes.new_from_object(q.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world); me.calc_loop_triangles(); nv=len(me.vertices)
        if not nv: D.objects.remove(q); continue
        co=np.zeros(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); tr=np.zeros(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',tr); tr=tr.reshape(-1,3); mi=np.zeros(len(tr),np.int32); me.loop_triangles.foreach_get('material_index',mi)
        mt=[(list(m['p']) if m and 'p' in m else [*F.skc,.5,0,0]) for m in me.materials] or [[*F.skc,.5,0,0]]; gn={g.index:g.name for g in q.vertex_groups}; W=np.zeros((nv,len(BN)),np.float32)
        for v in me.vertices:
            if 'ring' in o:
                a_,b_=o['ring'].split(','); t=(v.index//o['seg'])/max(1,o['rn']-1); t=min(1,max(0,(t-.02)/.55)); t=t*t*(3-2*t); W[v.index,BN.index(a_)]+=1-t; W[v.index,BN.index(b_)]+=t
            elif 'tailw' in o:
                t=max(0,min(1,(co[v.index][1]-F.yb-.05)/2.3)); a=[max(0,1-abs(t-c)/.33) for c in(0,.22,.5,.85)]; a[3]=1 if t>.85 else a[3]; k=sum(a) or 1
                for b,w_ in zip(('hips','cape1','cape2','cape3'),a): W[v.index,BN.index(b)]=w_/k
            elif 'ws' in o:
                for q_ in o['ws'].split(','): b,w_=q_.split(':'); W[v.index,BN.index(b)]=float(w_)
            elif 'bone' in o: W[v.index,BN.index(o['bone'])]=1
            elif 'cape' in o:
                t=(o['top']-co[v.index][2])/o['ln']
                if o.get('wing'): W[v.index,BN.index('cape1' if co[v.index][0]>0 else 'cape2')]=1
                else:
                    a=[max(0,1-abs(t-c)/.36) for c in(.0,.45,.9)]; a[2]=1 if t>.9 else a[2]; k=sum(a) or 1
                    for i in range(3): W[v.index,BN.index('cape%d'%(i+1))]=a[i]/k
            else:
                for g in v.groups: W[v.index,BN.index(bmap(gn[g.group]))]+=g.weight
                if W[v.index].sum()<=0: W[v.index,4]=1
        W/=W.sum(1)[:,None]; vm=np.zeros((nv,6),np.float32); 
        for k in range(len(mt)): vm[tr[mi==k].ravel()]=mt[k]
        pj=o.get('proj',1 if ('bone' not in o and 'cape' not in o) else 0); R.append(dict(co=co,tr=tr,W=W,m=vm,pj=pj,x=o.get('x',-1),pat=o.get('pat',0),hm=tuple(o['hm']) if 'hm' in o else None,head=int(o.get('hd',0)),lo=int(o.get('low',0)),halo=int(o.get('halo',0)),crown='bone' in o and o['bone']=='head')); D.objects.remove(q)
    return R
def facefit(F,parts,name,S2,k=1.0):
    """bends the head so its eyes, nose, mouth and jaw sit where they do in the picture; returns metres->pixels"""
    h=next(p for p in parts if p['head']==1); co=h['co']; T=h['tr']; hd=np.array(F.H['head']); z0,z1=hd[2]-.05,co[:,2].max(); s=.36; c=np.array([0,(z0+z1)/2]); uv=np.stack([(co[:,0]-c[0])/s+.5,.5-(co[:,2]-c[1])/s],1)
    n=np.cross(co[T[:,1]]-co[T[:,0]],co[T[:,2]]-co[T[:,0]]); vn=np.zeros_like(co); [np.add.at(vn,T[:,i],n) for i in range(3)]; vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-9; sh=np.clip(vn@np.array([.25,-.8,.55]),0,1)*.75+.25
    img,hit=raster(uv,T,512,sh[:,None]*np.array([[.82,.62,.5]]),co[:,1]); im=(np.where(hit[...,None],img,.25)*255).astype(np.uint8)[...,::-1].copy()
    e=next((p for p in parts if p['head']==3),None)
    if e is not None:
        for sx in(1,-1): m=e['co'][:,0]*sx>0; q=e['co'][m]; j=q[:,1].argmin(); p=((q[j,0]/s+.5)*512,(.5-(q[:,2].mean()-c[1])/s)*512); cv2.circle(im,(int(p[0]),int(p[1])),7,(30,30,40),-1)
    L,sc=lm.face(im,256,290,330); cv2.imwrite(f'/tmp/art/fit_{name}.png',im); M=np.stack([(L[:,0]/512-.5)*s+c[0],(.5-L[:,1]/512)*s+c[1]],1); I=np.array(LM[name]['face'])[:,:2]
    A,B=M-M.mean(0),I-I.mean(0); B2=B*[1,-1]; a=(A*B2).sum()/(A*A).sum(); f=lambda q:np.stack([(q[:,0]-M[:,0].mean())*a+I[:,0].mean(),I[:,1].mean()-(q[:,1]-M[:,1].mean())*a],1); tgt=np.stack([(I[:,0]-I[:,0].mean())/a+M[:,0].mean(),M[:,1].mean()-(I[:,1]-I[:,1].mean())/a],1)
    rb=RBFInterpolator(M,tgt-M,smoothing=2e-6,neighbors=60); lo,hi=M.min(0),M.max(0); ce=(lo+hi)/2; hw=(hi-lo)/2; print(name,'face score',round(sc,1),'px/m',round(a),'shift cm',round(float(np.abs(tgt-M).max())*100,1))
    for p in parts:
        if p['head']:
            q=p['co'][:,[0,2]].astype(float); r=np.sqrt((((q-ce)/hw)**2).sum(1)); w=np.clip(1-(r-.95)/.55,0,1); w=w*w*(3-2*w)*k*np.clip((q[:,1]-(F.chin-.045))/.035,0,1); q2=ce+(q-ce)/np.maximum(1,r/1.0)[:,None]; d=rb(q2)*w[:,None]; p['co'][:,0]+=d[:,0]; p['co'][:,2]+=d[:,1]
    return f,a
def hsv(c,s,v): c=np.clip(c,0,1); g=c.mean(-1,keepdims=True); return np.clip(g+(c-g)*s,0,1)*v
def finish(F,name,out,cfg):
    pl=cfg.get('plain'); sn=cfg.get('sheet',name); S2=Sheet(sn,cfg.get('bgt',26)); parts=collect(F,.62 if name in SMALL else cfg.get('q',1)); J=getattr(F,'JJ',None) or joints(F.H,0); 
    if not cfg.get('fit',1) and 'headmap' not in cfg: fm=None
    elif cfg.get('fit',1): fm,_=facefit(F,parts,cfg.get('facelm',name),S2,cfg.get('fitk',1))
    else: hm_=cfg['headmap']; fm=lambda q:np.stack([(q[:,0]-hm_[1])*hm_[0]+hm_[3],hm_[4]-(q[:,1]-J['head'][2]-hm_[2])*hm_[0]],1)
    if 'top' in cfg:
        cz=F.chin+.158; I=np.array(LM[name]['face'])[:,:2]; q=np.array([[0,0.],[0,1.]]); y0,y1=fm(q)[:,1]; zof=lambda y:(y-y0)/(y1-y0); xc=(fm(np.array([[0.,0]]))[0,0],fm(np.array([[1.,0]]))[0,0]); a_=xc[1]-xc[0]
        mt=max(p['co'][:,2].max() for p in parts if p['crown'] and p['pj']==2 and not p['halo'] and p['lo']==0); k=(zof(cfg['top'])-cz)/(mt-cz); print('  crown stretch',round(k,2))
        for p in parts:
            if p['halo']: R,cy=cfg.get('ring',(45.5,96)); p['co'][:,0]*=R/a_/.153; p['co'][:,2]=zof(cy)+(p['co'][:,2]-F.chin-.212)*R/a_/.153
            elif p['crown'] and p['lo']==0 or p['lo']==1: z=p['co'][:,2]; p['co'][:,2]=np.where(z>cz,cz+(z-cz)*k,z)
    for p in parts: # slightly bigger head, hands and feet read better at a distance
        for b,s in(('handL',1.12),('handR',1.12),('head',1.0),('footL',1.05),('footR',1.05)): p['co']=p['co']+p['W'][:,BN.index(b)][:,None]*(s-1)*(p['co']-J[b].astype(np.float32))
    n0=0; P=[];T=[];W=[];M=[];PJ=[];X=[];HD=[];OB=[];LO=[];PT=[]
    for i,p in enumerate(parts): k=len(p['co']); P.append(p['co']);T.append(p['tr']+n0);W.append(p['W']);M.append(p['m']);PJ+= [p['pj']]*k;X+=[p['x']]*k;OB+=[i]*k;LO+=[p['lo']]*k;PT+=[p['pat']]*k;n0+=k
    P,T,W,M=map(np.concatenate,(P,T,W,M)); PJ,X,LO,PT=map(np.array,(PJ,X,LO,PT)); hw=np.where(LO==1,1,0) if 'copies' in cfg else W[:,4]+W[:,BN.index('tail')]
    # ---- unwrap, giving the face extra room ----
    fr=(PJ==2)&(P[:,1]<J['head'][1]+.02); U=P.copy(); c=np.array(cfg['copyc']) if 'copies' in cfg else J['head']+[0,0,.1]; U=np.where((hw>.5)[:,None],c+(P-c)*cfg.get('headuv',2.0),P); U=np.where((M[:,5]>.01)[:,None]&(PJ==0)[:,None],P*.6,U)
    me=D.meshes.new('all'); me.from_pydata(U.tolist(),[],T.tolist()); o=D.objects.new('all',me); C.collection.objects.link(o)
    for q in D.objects: q.select_set(False)
    o.select_set(True); C.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.0016,area_weight=.3,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    lv=np.zeros(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); uv=np.zeros(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); me.vertices.foreach_set('co',P.astype(np.float32).ravel()); me.update(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    try: me.set_sharp_from_angle(angle=1.0)
    except Exception: pass
    cn=np.zeros(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3)
    key=np.concatenate([lv[:,None],np.round(uv*4096).astype(int),np.round(cn*12).astype(int)],1); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); src=lv[first]; vp=P[src]; vn=cn[first]; vu=uv[first]; vw=W[src]; vm=M[src]; tri=inv.reshape(-1,3); pj=PJ[src]
    # ---- soft contact shadows ----
    bv=BVHTree.FromPolygons(P.tolist(),T.tolist()); pn=np.zeros_like(P); f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); [np.add.at(pn,T[:,i],f) for i in range(3)]; pn/=np.linalg.norm(pn,axis=1)[:,None]+1e-9; rs=np.random.RandomState(1); dirs=rs.normal(size=(22,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]; ao=np.ones(len(P),np.float32)
    for i in range(len(P)):
        n=pn[i]; a=V(P[i]+n*.006); h=0
        for d in dirs:
            d=d if d@n>0 else -d
            if bv.ray_cast(a,V(d+n*.3),.22)[0] is not None: h+=1
        ao[i]=1-h/len(dirs)
    # ---- where each point sits in the front and back pictures ----
    lf,lb=np.array(LM[sn]['front']) if sn in LM else None,np.array(LM[sn]['back']) if sn in LM else None
    if 'back' in cfg: lb=lb.copy(); [lb.__setitem__(i,v) for i,v in cfg['back'].items()]
    def pmap(L,flip,arm):
        x=-1 if flip else 1; g=lambda b:J[b][[0,2]]*[x,1]; sc=(J['uarmL'][2]+J['uarmR'][2])/2-(J['footL'][2]+J['footR'][2])/2; s=((L[27][1]+L[28][1])-(L[11][1]+L[12][1]))/2/sc; mS,mH=(L[11]+L[12])/2,(L[23]+L[24])/2; A={}; mid=(g('uarmL')+g('uarmR'))/2; mh=(g('thighL')+g('thighR'))/2; tw=s*cfg.get('tw',1); t=sim(mid,mS,mh,mH,tw)
        for b in('hips','spine','chest','neck','head','clavL','clavR','cape1','cape2','cape3','tail'): A[b]=t
        for q,o_ in(('L',0),('R',1)):
            a=o_; mir=0
            if arm and arm!=q: a=1-o_; mir=1
            Q=[L[k+a] for k in(11,13,15)]; j=[g(b+(q if not mir else 'LR'[a])) for b in('uarm','farm','hand')]; aw=s*cfg.get('aw',1)
            for b,(u,v) in(('uarm',(0,1)),('farm',(1,2)),('hand',(1,2))):
                Mx,tx=sim(j[u],Q[u],j[v],Q[v],aw); A[b+q]=(Mx@np.diag([-1,1]),tx) if mir else (Mx,tx)
            a=o_; mir=0; lg=cfg.get('legb' if flip else 'leg')
            if lg and lg!=q: a=1-o_; mir=1
            K=[L[k+a] for k in(23,25,27)]; j=[g(b+'LR'[a]) for b in('thigh','shin','foot')]; lw=s*cfg.get('lw',1); fl=np.diag([-1,1]) if mir else np.eye(2); S1=np.array([[s,0],[0,-s]])
            for b,(Mx,tx) in(('thigh',sim(j[0],K[0],j[1],K[1],lw)),('shin',sim(j[1],K[1],j[2],K[2],lw)),('foot',(S1,K[2]-S1@j[2]))): A[b+q]=(Mx@fl,tx)
        for q in'LR': A['xarm'+q]=t
        return A
    def project(A,flip,pos,wt):
        q=pos[:,[0,2]]*[-1 if flip else 1,1]; r=np.zeros((len(q),2))
        for i,b in enumerate(BN):
            m=wt[:,i]>0
            if m.any(): Mx,t=A[b]; r[m]+=wt[m,i][:,None]*(q[m]@Mx.T+t)
        return r
    at=np.concatenate([vp,vn,vm[:,:3],ao[src][:,None],vw,pj[:,None],vm[:,3:6],PT[src][:,None]],1).astype(np.float32); img,hit=raster(np.stack([vu[:,0],1-vu[:,1]],1),tri,TEX,at); q=img[hit]; p,n,col,a,wt,pr,rm,pt=q[:,:3],q[:,3:6],q[:,6:9].copy(),q[:,9],q[:,10:10+len(BN)],np.round(q[:,10+len(BN)]),q[:,11+len(BN):14+len(BN)],np.round(q[:,-1]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; wt=wt/np.maximum(1e-6,wt.sum(1))[:,None]
    # painted ornament for gold and cloth without a picture
    g=lambda f,ph=0:np.sin(p[:,0]*f+ph)*np.sin(p[:,1]*f*1.1+ph*2)*np.sin(p[:,2]*f+ph*.7); orn=np.clip(np.abs(g(300)+.5*g(170,1.3))*2.4,0,1); band=.5+.5*np.sin(p[:,2]*190+np.sin(p[:,0]*120)*.6); m=pt==1; col[m]*=(.70+.20*orn[m]+.16*band[m])[:,None]*np.array([1,.94,.80]); m=pt==4; st=np.sin(p[m,0]*330+np.sin(p[m,2]*34)*1.6)*.5+np.sin(p[m,0]*150+p[m,1]*170+np.sin(p[m,2]*22)*2)*.5; col[m]=col[m]*(1.05+.55*st)[:,None]; m=pt==5; mt_=np.clip(.5+.5*g(46,.7)+.35*g(120,2),0,1); col[m]=col[m]*(.80+.42*mt_[m])[:,None]; m=pt==6; col[m]*=(.72+.28*np.abs(np.sin((p[m,2]+np.abs(p[m,0]))*130)))[:,None]; m=pt==7; sc=np.abs(np.sin(p[m,2]*62+p[m,1]*62+p[m,0]*70))*np.abs(np.sin(p[m,2]*62-p[m,1]*62-p[m,0]*70)); bel=np.clip((-n[m,1]*1.0-n[m,2]*.4-.35)*4,0,1)[:,None]*(0 if 'planar' in cfg else 1); edge=np.clip(1-sc*3.2,0,1)[:,None]*.35 if 'planar' in cfg else 0; col[m]=(col[m]*(.42+1.05*sc[:,None])+np.array([.55,.40,.16])*edge)*(1-bel)+np.array([.80,.70,.42])*(.75+.25*np.sin(p[m,2]*150+p[m,1]*150))[:,None]*bel; m=pt==2; col[m]*=(.90+.10*np.sin(p[m,0]*46+np.sin(p[m,2]*7)*1.4)+.05*np.sin(p[m,0]*110+p[m,2]*6))[:,None]
    m=pt==3; t=np.clip((p[m,2]-J['head'][2]-.05)/.34,0,1)[:,None]; fl=np.sin(p[m,2]*70+p[m,0]*40)[:,None]*.09; col[m]=np.where(t<.45,np.array([1,.78,.22])*(1-t/.45)+np.array([1,.42,.05])*(t/.45),np.array([1,.42,.05])*(1-(t-.45)/.55)+np.array([.78,.10,.02])*((t-.45)/.55))*(1+fl)
    if 'paint' in cfg: # the new sheets are darker than our plain paints; gold is engraved with a real piece of the picture
        gp=cv2.imread(ART+cfg.get('goldsheet','karna2')+'.png').astype(np.float32)[...,::-1]/255; x0,y0,x1,y1=cfg.get('gold',(478,336,534,386)); gp=cv2.resize(gp[y0:y1,x0:x1],(160,160),interpolation=cv2.INTER_CUBIC); lum=gp.mean(2); lum=lum/cv2.GaussianBlur(lum,(0,0),34); lum=np.clip((lum-1)*1.25+1,.35,1.9); lum=np.block([[lum,lum[:,::-1]],[lum[::-1],lum[::-1,::-1]]]).astype(np.float32); an=np.abs(n)**3; an/=an.sum(1)[:,None]; tl=1/.17
        def trip(u,v): return cv2.remap(lum,(((u*tl)%1)*318).astype(np.float32).reshape(-1,1)[:32000*(len(u)//32000+1)][:len(u)].reshape(-1,1) if len(u)<32000 else np.zeros((1,1),np.float32),(((v*tl)%1)*318).astype(np.float32).reshape(-1,1) if len(u)<32000 else np.zeros((1,1),np.float32),cv2.INTER_LINEAR).ravel() if len(u)<32000 else lum[(((v*tl)%1)*318).astype(int),(((u*tl)%1)*318).astype(int)]
        g3=trip(p[:,1],p[:,2])*an[:,0]+trip(p[:,0],p[:,2])*an[:,1]+trip(p[:,0],p[:,1])*an[:,2]; m=(pt==1)&(rm[:,2]<.05); base_=q[:,6:9]; col[m]=np.clip(base_[m]*g3[m][:,None]*np.array([1.05,1.0,.92]),0,1); m=rm[:,2]<.05; col[m]*=cfg['paint']
    if lf is not None or 'planar' in cfg:
        m=pr==1
        if m.any():
            Af,Ab=pmap(lf,False,cfg.get('arm')),pmap(lb,True,cfg.get('armb')); qf,qb=project(Af,False,p[m],wt[m]),project(Ab,True,p[m],wt[m]); ny=-n[m,1]; F_,B_=S2.at(qf),S2.at(qb); Fs,Bs=S2.at(qf,True),S2.at(qb,True); k=np.clip(ny/.30*.5+.5,0,1)[:,None]; sh_=np.clip((np.abs(ny)-.12)/.28,0,1)[:,None]; c=(F_*sh_+Fs*(1-sh_))*k+(B_*sh_+Bs*(1-sh_))*(1-k); hand=np.clip(wt[m][:,BN.index('handL')]+wt[m][:,BN.index('handR')],0,1)[:,None]*(cfg.get('handskin',1)); hand=np.clip(hand*2.4-.5,0,1); c=c*(1-hand)+col[m]*hand
            if cfg.get('keep'): kk=cfg['keep'](p[m],wt[m],J)[:,None]; c=c*(1-kk)+col[m]*kk
            col[m]=c
        m=pr==4
        if m.any():
            a_,x_,y_,b_,xb,yb_=cfg['planar']; P_=p[m]; ny=-n[m,1]; qf=np.stack([P_[:,0]*a_+x_,np.minimum(y_-P_[:,2]*a_,362)],1); qb=np.stack([-P_[:,0]*b_+xb,yb_-P_[:,2]*b_],1); k=np.clip(ny/.3*.5+.5,0,1)[:,None]; sh_=np.clip((np.abs(ny)-.10)/.3,0,1)[:,None]; col[m]=(S2.at(qf)*sh_+S2.at(qf,True)*(1-sh_))*k+col[m]*(1-k)
        for ci,(a_,c_,ry,x_,y_,hx,hy) in enumerate(cfg.get('cus',[])): # animal faces, each painted from its own close-up in its own direction
            m=pr==5+ci
            if not m.any(): continue
            ca,sa=math.cos(ry),math.sin(ry); R_=np.array([[ca,-sa,0],[sa,ca,0],[0,0,1]]); P_=(p[m]-np.array(c_))@R_; N_=n[m]@R_; dx,dy=P_[:,0]*a_,-P_[:,2]*a_; k=np.clip((-N_[:,1]-.02)/.35,0,1)*np.clip((1-np.maximum(np.abs(dx)/hx,np.abs(dy)/hy))/.12,0,1); q_=np.stack([dx+x_,dy+y_],1); col[m]=S2.at(q_)*k[:,None]+col[m]*(1-k)[:,None]
        m=pr==3
        if m.any():
            a_,cx,cz,x_,y_=cfg['closeup']; P_=p[m]; q_=np.stack([(P_[:,0]-cx)*a_+x_,y_-(P_[:,2]-cz)*a_],1); k=np.clip((np.abs(n[m,1])-.05)/.3,0,1)[:,None]; col[m]=S2.at(q_)*k+S2.at(q_,True)*(1-k)
        m=pr==2
        if m.any():
            qh=fm(p[m][:,[0,2]]); ny=np.abs(n[m,1]); k=np.clip((ny-.02)/.22,0,1)[:,None]*np.clip((J['head'][1]+cfg.get('hy',.10)-p[m,1])/.03,0,1)[:,None]; c=S2.at(qh); bx=cfg.get('crop'); k=k*(np.clip(np.minimum(np.minimum(qh[:,0]-bx[0],bx[2]-qh[:,0]),np.minimum(qh[:,1]-bx[1],bx[3]-qh[:,1]))/5,0,1)[:,None] if bx else 1); col[m]=c*k+(col[m] if cfg.get('crop') else S2.at(qh,True)*.35+col[m]*.65)*(1-k)
    if 'mul' in cfg: m=pr>0; col[m]=col[m]*np.array(cfg['mul'])
    if 'tint' in cfg:
        m=pr>0; l=(col[m]@np.array([.45,.40,.15]))[:,None]; sat_=(col[m].max(1)-col[m].min(1))[:,None]; t_=np.array(cfg['tint']); col[m]=t_*np.clip(l*1.75,0,2)**1.15+np.clip(l-.72,0,1)*.5
    col=hsv(col,cfg.get('sat',1.08),cfg.get('val',1.06)); col=np.clip(col,0,1)**cfg.get('gam',.92); gl=rm[:,2]; col=col*np.where(gl>.05,1,(.50+.50*a))[:,None]
    tex=np.zeros((TEX,TEX,3),np.float32); tex[hit]=col; i=edt(~hit,return_distances=False,return_indices=True); tex=tex[i[0],i[1]]; cv2.imwrite(f'{out}/{name}_t.webp',cv2.resize((np.clip(tex,0,1)*255).astype(np.uint8)[...,::-1],None,fx=.5 if name in SMALL else 1,fy=.5 if name in SMALL else 1,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,88])
    # ---- extra heads and arms share the same texture ----
    xs=X[src]; base=xs<0; keep=base[tri[:,0]]; P2=[vp];N2=[vn];U2=[vu];W2=[vw];M2=[vm];T2=[tri[keep]]; n0=len(vp)
    def dup(mask_t,fn,wfn):
        nonlocal n0
        t=tri[mask_t]; ids,iv=np.unique(t,return_inverse=True); pp,nn=fn(vp[ids],vn[ids],vw[ids]); P2.append(pp);N2.append(nn);U2.append(vu[ids]);W2.append(wfn(ids));M2.append(vm[ids]);T2.append(iv.reshape(-1,3)+n0); n0+=len(ids)
    for k,(sd,u,f_) in enumerate(cfg.get('arms',[])): # sd side, upper-arm direction, forearm direction
        iu,ia,ih=[BN.index(b+sd) for b in('uarm','farm','hand')]; aw=vw[:,iu]+vw[:,ia]+vw[:,ih]; ma=(aw[tri].min(1)>.35)&((base[tri[:,0]])|(xs[tri[:,0]]==k)) if cfg.get('hold') is None and not pl else ((aw[tri].min(1)>.35)&(((base[tri[:,0]])&((pj[tri[:,0]]==1)|(PT[src][tri[:,0]]==5))|(PT[src][tri[:,0]]==1)&base[tri[:,0]]&(LO[src][tri[:,0]]==2))|(xs[tri[:,0]]==k)))
        a0,e0,w0=J['uarm'+sd],J['farm'+sd],J['hand'+sd]; R1=rot_to(e0-a0,u); R2=rot_to(w0-e0,f_); of=np.array(cfg.get('armoff',(0,.05,-.02)))
        def fn(pp,nn,ww,R1=R1,R2=R2,a0=a0,e0=e0,ia=ia,ih=ih): t=(ww[:,ia]+ww[:,ih])[:,None]; e1=a0+R1@(e0-a0); return of+(a0+(pp-a0)@R1.T)*(1-t)+(e1+(pp-e0)@R2.T)*t,(nn@R1.T)*(1-t)+(nn@R2.T)*t
        def wf(ids,sd=sd): w=np.zeros((len(ids),len(BN)),np.float32); w[:,BN.index('xarm'+sd)]=1; return w
        dup(ma,fn,wf)
    if cfg.get('heads'):
        ml=(LO[src][tri].min(1)==1)
        for dx,dy,dz,s,ry in cfg['heads']:
            c=J['head']; ca,sa=math.cos(ry),math.sin(ry); R=np.array([[ca,-sa,0],[sa,ca,0],[0,0,1]])
            def wf(ids): w=np.zeros((len(ids),len(BN)),np.float32); w[:,4]=1; return w
            dup(ml,lambda pp,nn,ww:(c+(pp-c)@R.T*s+np.array([dx,dy,dz]),nn@R.T),wf)
        T2[0]=tri[keep&(LO[src][tri].min(1)!=1)]
    for (dx,dy,dz,s_,rz,rx,bn) in cfg.get('copies',[]):
        c=np.array(cfg['copyc']); R_=np.array(Matrix_(rz,rx)); 
        def wf(ids,bn=bn): w=np.zeros((len(ids),len(BN)),np.float32); w[:,BN.index(bn)]=1; return w
        dup(LO[src][tri].min(1)==1,lambda pp,nn,ww:((pp-c)@R_.T*s_+np.array([dx,dy,dz]),nn@R_.T),wf)
    if cfg.get('copies'): T2[0]=tri[keep&(LO[src][tri].min(1)!=1)]
    P2,N2,U2,W2,M2,T2=map(np.concatenate,(P2,N2,U2,W2,M2,T2)); used=np.unique(T2); mp=np.full(len(P2),-1); mp[used]=np.arange(len(used)); P2,N2,U2,W2,M2=[a[used] for a in(P2,N2,U2,W2,M2)]; T2=mp[T2]
    si=np.argsort(-W2,1)[:,:4]; sw=np.take_along_axis(W2,si,1); sw/=sw.sum(1)[:,None]; wi=np.round(sw*255).astype(int); wi[:,0]+=255-wi.sum(1); cv=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); P2,N2=cv(P2),cv(N2); N2/=np.linalg.norm(N2,axis=1)[:,None]+1e-9; Jn=np.array([[J[b][0],J[b][2],-J[b][1]] for b in BN],np.float32); nv=len(P2); ix=T2.astype(np.uint16 if nv<65536 else np.uint32).ravel()
    hdr=np.array([0x4d4e324e,nv,len(ix),int(getattr(F,'wings',0))],np.uint32); q=np.concatenate([np.clip(np.round(P2*8000),-32767,32767),np.zeros((nv,1))],1).astype(np.int16); n8=np.concatenate([np.round(N2*127),np.zeros((nv,1))],1).astype(np.int8); u16=np.clip(np.round(U2*65535),0,65535).astype(np.uint16); m8=np.concatenate([np.clip(np.round(M2[:,3:6]*255),0,255),np.zeros((nv,1))],1).astype(np.uint8)
    open(f'{out}/{name}.bin','wb').write(hdr.tobytes()+Jn.tobytes()+q.tobytes()+n8.tobytes()+u16.tobytes()+m8.tobytes()+si.astype(np.uint8).tobytes()+wi.astype(np.uint8).tobytes()+ix.tobytes()); print(name,'verts',nv,'tris',len(T2),'height',round(float(P2[:,1].max()),2),'fill',round(float(hit.mean()),2))
