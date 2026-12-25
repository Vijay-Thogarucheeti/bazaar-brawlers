"""Shared parts for the god models."""
import sys; from human import *
import human, colorsys
BN=['hips','spine','chest','neck','head','clavL','uarmL','farmL','handL','thighL','shinL','footL','clavR','uarmR','farmR','handR','thighR','shinR','footR','cape1','cape2','cape3','tail','xarmL','xarmR']
PAR=[-1,0,1,2,3,2,5,6,7,0,9,10,2,12,13,14,0,16,17,2,19,20,4,2,2]
def bmap(n):
    s='L' if n.endswith('.L') else 'R'
    for p,b in(('pelvis','hips'),('spine05','hips'),('spine04','spine'),('spine03','spine'),('spine0','chest'),('breast','chest'),('neck','neck'),('clavicle','clav'),('shoulder','clav'),('upperarm','uarm'),('lowerarm','farm'),('wrist','hand'),('metacarpal','hand'),('finger','hand'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','foot')):
        if n.startswith(p): return b+(s if b in('clav','uarm','farm','hand','thigh','shin','foot') else '')
    return n if n in BN else 'head'
PAL={}
def M_(hexc,rough=.7,metal=0,glow=0):
    k=(hexc,rough,metal,glow)
    if k not in PAL: m=D.materials.new('m%d'%len(PAL)); PAL[k]=m; m['p']=[int(hexc[i:i+2],16)/255 for i in(1,3,5)]+[rough,metal,glow]
    return PAL[k]
class Hero(Human):
    def piece(s,pref,cuts,off,m,smooth=8,thick=.010,n=900,**k):
        o=s.mesh(pref,cuts,off=off,smooth=smooth,thick=0,bev=0,sub=0,m=m); 
        if thick: q=mod(o,'SOLIDIFY',thickness=thick,offset=-1); q.use_rim_only=True
        o['n']=n; return o
    def add(s,o,bone,n=400): o['n']=n; o['bone']=bone; return o
def flat(vs,fs,m):
    me=D.meshes.new('f'); me.from_pydata([tuple(v) for v in vs],[],fs); o=D.objects.new('f',me); C.collection.objects.link(o); add(o,m,None,False); return o
def spike(m,a,b,r,bend=(0,0,0),seg=6,n=5,flatk=1):
    a,b,bd=V(a),V(b),V(bend); vs=[];fs=[]
    for i in range(n):
        t=i/n; c=a+(b-a)*t+bd*math.sin(math.pi*t*.5)*t; d=(b-a+bd).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); rr=r*(1-t)**.75
        for j in range(seg): q=6.2832*j/seg; vs.append(c+u*math.cos(q)*rr+w*math.sin(q)*rr*flatk)
    vs.append(b+bd); 
    for i in range(n-1):
        for j in range(seg): fs.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    for j in range(seg): fs.append(((n-1)*seg+j,(n-1)*seg+(j+1)%seg,len(vs)-1))
    fs.append(tuple(range(seg-1,-1,-1))); o=flat(vs,fs,m); o.data.shade_smooth(); return o
def sheet(F,m,top,w0,w1,ln,m2=None,cols=12,rows=14,back=.10,curve=.35,edge=None,split=0,z1=None):
    """a cape hanging from the shoulders, on its own three bones"""
    vs=[];fs=[]
    for i in range(rows+1):
        t=i/rows
        for j in range(cols+1):
            u=j/cols*2-1; w=w0+(w1-w0)*t**.8; e=edge(u,t) if edge else 0; vs.append((u*w,top[1]+back*t+.05*abs(u)*-curve*(1-t)+.018*math.sin(u*9)*t,top[2]-ln*t-(e*t)))
    for i in range(rows):
        for j in range(cols):
            if split and i>rows*.45 and abs((j+.5)/cols*2-1)<split*(i/rows-.45): continue
            k=i*(cols+1)+j; fs.append((k,k+1,k+cols+2,k+cols+1))
    o=flat(vs,fs,m); o.data.shade_smooth(); q=mod(o,'SOLIDIFY',thickness=.012); o['cape']=1; o['top']=top[2]; o['ln']=ln; o['n']=700
    if m2: o.data.materials.append(m2); q.material_offset=1
    return o
def lath(prof,m,seg=36,loc=(0,0,0),rot=(0,0,0),sc=(1,1,1),fn=None,arc=6.2832,start=0):
    o=lathe(prof,m,None,loc,rot,seg=seg,arc=arc,start=start,thick=.008,sc=sc,fn=fn); o.modifiers.clear(); 
    if arc<6.28 or True: mod(o,'SOLIDIFY',thickness=.012)
    return o
def dress(F,c):
    """shared clothing layers; `c` names colours"""
    H=F.H; F.hip=hip=H['upperleg01.L'].z; F.nk=nk=H['neck01'].z; F.yb=yb=H['spine03'].y; g=c.get
    F.cloth(LEG,[((0,0,.12),(0,0,1)),((0,0,hip+.10),(0,0,-1))],g('pw',.012),g('pants')) 
    F.piece(('foot','toe','lowerleg'),[((0,0,g('bootz',.32)),(0,0,-1))],.018,g('boot'),smooth=26,n=900)
    F.piece(('lowerleg',),[((0,0,g('bootz',.32)-.045),(0,0,1)),((0,0,g('bootz',.32)+.01),(0,0,-1))],.030,g('trim'),n=160)
    F.piece(TOR0,[((0,0,hip+.05),(0,0,1)),((0,0,nk-g('neck',.015)),(0,-.35,-1))],.010,g('top'),n=1500)
    F.piece(('pelvis','spine','upperleg01'),[((0,0,hip+.055),(0,0,1)),((0,0,hip+.11),(0,0,-1))],.028,g('belt'),smooth=12,n=240)
    if g('sleeve'):
        for S in SL: a,e,w=V(H['upperarm01'+S]),V(H['lowerarm01'+S]),V(H['wrist'+S]); d=(w-e).normalized(); F.piece(('upperarm','lowerarm','shoulder','clavicle','wrist'),[(a-(e-a)*.2,(e-a).normalized()),(e+(w-e)*g('slen',.8),-d)],g('soff',.012),g('sleeve'),n=700)
    if g('glove'):
        for S in SL: e,w=V(H['lowerarm01'+S]),V(H['wrist'+S]); d=(w-e).normalized(); F.piece(('lowerarm','wrist'),[(e+(w-e)*g('gt',.5),d),(w+(w-e)*.04,-d)],.020,g('glove'),n=260); F.piece(('lowerarm',),[(e+(w-e)*g('gt',.5),d),(e+(w-e)*(g('gt',.5)+.1),-d)],.030,g('trim'),n=120)
def cloth0(s,pref,cuts,off,m,**k): return s.piece(pref,cuts,off,m,smooth=8,n=1500)
Hero.cloth=cloth0
def side(fn):
    for sx,S in((1,'.L'),(-1,'.R')): fn(sx,S)
ARM=lambda F,S:(V(F.H['upperarm01'+S]),V(F.H['lowerarm01'+S]),V(F.H['wrist'+S]))
def mk(sex,eth,mus,heavy,skin,tint,brow='eyebrow008',eye='brown',faces=()):
    F=Hero.__new__(Hero); F.tint=tint; F.sknm=skin; Human.__init__(F,sex,'young',eth,mus,heavy,1,(0,0,0),0,skin,tint,None,(.3,.25,.22),brow,eye,faces); return F
FACE=('head','neck','jaw','eye','ear','oris','lev','orb','temp','ris','tongue','spec')
HANDS=('metac','finger','wrist')
def skin(F,*more,zcut=None): F.body(lambda z,b,v:b.startswith(FACE+HANDS+more) or(zcut and z>F.H['neck01'].z-zcut)).__setitem__('n',5200)
def strip(F,pref,co,nr,w,off,m,cuts=(),n=120):
    nr=V(nr).normalized(); return F.piece(pref,[(V(co)-nr*w,nr),(V(co)+nr*w,-nr),*cuts],off,m,smooth=8,thick=0,n=n)
