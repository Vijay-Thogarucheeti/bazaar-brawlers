"""Builds the ten original heroes of Neon Monsoon and writes compact skinned meshes.  python3 roster.py OUTDIR [name...]"""
import sys; from human import *
import human, colorsys
OUT=sys.argv[1]
BN=['hips','spine','chest','neck','head','clavL','uarmL','farmL','handL','thighL','shinL','footL','clavR','uarmR','farmR','handR','thighR','shinR','footR','cape1','cape2','cape3','tail']
PAR=[-1,0,1,2,3,2,5,6,7,0,9,10,2,12,13,14,0,16,17,2,19,20,4]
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
IND={'asian':.4,'caucasian':.35,'african':.25}
def siren():
    F=mk('female',IND,.65,0,'young_asian_female',(.66,.45,.33),faces=[('mouth/mouth-lowerlip-volume-incr',.4)]); d,p,k,g=M_('#2a1038'),M_('#ff2f8e',.45),M_('#120a1c',.4),M_('#ff6bb8',.4,0,1); w=M_('#ffe3f1',.5)
    dress(F,dict(pants=d,boot=k,trim=g,top=d,belt=p,sleeve=k,glove=p,bootz=.44)); skin(F); H=F.H; nk=F.nk; hd=V(H['head'])
    F.piece(TOR0,[((0,0,F.hip+.30),(0,0,1)),((0,0,nk-.03),(0,-.2,-1)),((0,F.yb+.02,0),(0,-1,0))],.024,p,n=500); strip(F,TOR0,(0,0,0),(1,0,0),.008,.032,g,[((0,F.yb,0),(0,-1,0)),((0,0,F.hip+.1),(0,0,1)),((0,0,nk-.05),(0,0,-1))])
    for i,(r,m) in enumerate(((.30,k),(.255,g),(.21,p),(.165,g))): o=torus(m,None,(0,F.yb+.10-.02*i,nk+.05),r,.022-.003*i,(1.25,0,0)); F.add(o,'chest',300)
    for sx in(1,-1):
        F.add(cyl(k,None,(sx*.075,hd.y-.02,hd.z+.095),(sx*.118,hd.y-.02,hd.z+.095),.052),'head',120); F.add(torus(g,None,(sx*.12,hd.y-.02,hd.z+.095),.036,.008,(0,math.pi/2,0)),'head',120)
    F.piece(('head',),[((0,hd.y-.052,hd.z+.135),(0,.86,.62))],.018,p,smooth=14,n=500)
    for i in range(9): t=i/8; F.add(spike(p if i%2 else w,(0,hd.y-.075+t*.17,hd.z+.20-.10*t*t),(0,hd.y+.02+t*.34,hd.z+.46-.42*t*t),.055,(0,.08,0),flatk=.35),'head',70)
    for i in range(5): F.add(spike(p,(.05*(i-2),hd.y+.10,hd.z+.10),(.09*(i-2),hd.y+.34,hd.z-.50),.05,(0,.12,0),flatk=.5,n=8),'tail',90)
    side(lambda sx,S:F.add(lath([(.03,.0),(.12,.03),(.165,.10),(.17,.12)],p,20,V(H['upperarm01'+S])+V((sx*.03,0,.05)),(0,sx*.9,0)),'clav'+S[1],160)); return F
def rivet():
    F=mk('male',{'african':.5,'caucasian':.5},1,.25,'middleage_african_male',(1,.95,.9),faces=[('chin/chin-width-incr',.6)]); r,o,s,k,g=M_('#7a2f16',.8),M_('#ff7a1a',.5),M_('#8d98a5',.35,.85),M_('#23262e',.7),M_('#5fe3ff',.4,0,1); lea=M_('#4a2a1a',.75)
    dress(F,dict(pants=k,boot=lea,trim=s,top=r,belt=lea,bootz=.40,pw=.022)); skin(F,'upperarm','lowerarm','shoulder',zcut=.06); H=F.H; hd=V(H['head']); nk=F.nk
    F.piece(TOR0+('upperleg',),[((0,F.yb+.0,0),(0,-1,0)),((.13,0,0),(-1,0,0)),((-.13,0,0),(1,0,0)),((0,0,F.hip-.22),(0,0,1)),((0,0,nk-.13),(0,0,-1))],.034,lea,smooth=16,n=500)
    a,e,w=ARM(F,'.R'); d=(w-e).normalized(); q=d.to_track_quat('Z','Y').to_euler()
    F.add(lath([(.075,0),(.11,.03),(.125,.16),(.15,.24),(.15,.27)],o,12,e+d*.03,q),'farmR',200)
    for sx in(1,-1): u=d.orthogonal().normalized()*sx; b=cube(o,None,w+u*.10+d*.10,(.085,.12,.22),bev=.0); b.rotation_euler=q; F.add(b,'handR',60); b=cube(s,None,w+u*.10+d*.24,(.088,.124,.07),bev=0); b.rotation_euler=q; F.add(b,'handR',60)
    F.add(torus(g,None,w+d*.05,.10,.016,q),'handR',200)
    side(lambda sx,S:[F.add(torus(s,None,V(H['upperarm01'+S])+V((sx*.045,0,.07)),.115,.03,(0,sx*.7,0)),'clav'+S[1],220)]+[F.add(cube(s,None,V(H['upperarm01'+S])+V((sx*.045,0,.07))+V((math.cos(i*.785)*.15*.76,math.sin(i*.785)*.15,-sx*math.cos(i*.785)*.15*.64)),(.05,.05,.06),(0,sx*.7,i*.785),bev=0),'clav'+S[1],12) for i in range(8)])
    for i in range(8): t=i/7; F.add(spike(o,(0,hd.y-.08+t*.17,hd.z+.195-.09*t*t),(0,hd.y-.10+t*.34,hd.z+.36-.16*t*t),.045,flatk=.4),'head',60)
    F.add(torus(lea,None,(0,hd.y-.012,hd.z+.145),.103,.013,(.12,0,0),(1,1.12,1)),'head',160)
    for sx in(1,-1): F.add(cyl(s,None,(sx*.042,hd.y-.10,hd.z+.15),(sx*.045,hd.y-.145,hd.z+.158),.036),'head',90); F.add(cyl(g,None,(sx*.045,hd.y-.143,hd.z+.158),(sx*.045,hd.y-.15,hd.z+.159),.027),'head',60)
    side(lambda sx,S:strip(F,('upperarm',),ARM(F,S)[0]+(ARM(F,S)[1]-ARM(F,S)[0])*.62,ARM(F,S)[1]-ARM(F,S)[0],.022,.010,g)); return F
def slag():
    F=mk('male',{'african':.6,'caucasian':.4},1,.7,'young_african_male',(.30,.26,.27),faces=[('head/head-square',.6),('chin/chin-width-incr',.8)]); b,k,g,h=M_('#2b2326',.55),M_('#17131a',.5),M_('#ff6a12',.4,0,1),M_('#ffc04a',.4,0,1); br=M_('#6b2a18',.6)
    dress(F,dict(pants=b,boot=k,trim=g,top=k,belt=br,bootz=.36,pw=.03,neck=.40)); skin(F,'upperarm','lowerarm','shoulder','clavicle','spine','breast'); H=F.H; hd=V(H['head']); nk=F.nk; rr=random.Random(5)
    side(lambda sx,S:[F.add(spike(k,V(H['upperarm01'+S])+V((sx*(.0+.045*i),.03*(i%2),.06)),V(H['upperarm01'+S])+V((sx*(.10+.12*i),.06*(i%2)-.03,.34-.07*i)),.085,seg=5),'clav'+S[1],70) for i in range(4)]+[F.add(lath([(.02,.09),(.13,.06),(.19,-.04),(.20,-.07)],b,9,V(H['upperarm01'+S])+V((sx*.04,0,.06)),(0,sx*.6,0)),'clav'+S[1],120),F.add(torus(g,None,V(H['upperarm01'+S])+V((sx*.075,0,.01)),.17,.014,(0,sx*.6,0)),'clav'+S[1],160)])
    for z in(.09,.17,.25,.33): side(lambda sx,S:strip(F,TOR0,(0,0,F.hip+z),(sx*.7,0,1),.007,.013,g,[((sx*.01,0,0),(sx,0,0)),((sx*.13,0,0),(-sx,0,0)),((0,F.yb,0),(0,-1,0))]))
    side(lambda sx,S:[strip(F,('upperarm','lowerarm'),ARM(F,S)[i>2]+(ARM(F,S)[1+(i>2)]-ARM(F,S)[i>2])*t,(sx*.4,.3,1),.007,.006,g) for i,t in enumerate((.35,.55,.75,.25,.5))])
    side(lambda sx,S:F.add(lath([(.07,0),(.13,.05),(.15,.2),(.12,.27)],k,8,ARM(F,S)[1]+(ARM(F,S)[2]-ARM(F,S)[1])*.3,(ARM(F,S)[2]-ARM(F,S)[1]).to_track_quat('Z','Y').to_euler()),'farm'+S[1],140))
    for i in range(9): a=-.2+i*.44; F.add(spike(k if i%2 else g,(math.cos(a)*.085,hd.y+.0+math.sin(a)*.095,hd.z+.165),(math.cos(a)*.13,hd.y+.02+math.sin(a)*.15,hd.z+(.36 if i%2 else .30)),.036,seg=5),'head',50)
    F.add(lath([(.035,F.hip-.0),(.045,F.hip-.02)],g,8),'hips',20); F.add(lath([(.24,F.hip+.08),(.27,F.hip-.05),(.30,F.hip-.34)],br,20,arc=1.3,start=-math.pi/2-.65,sc=(1,.86,1)),'hips',160); return F
def mycel():
    F=mk('female',IND,.4,.1,'young_african_female',(.95,.88,.95),faces=[('head/head-oval',.4)]); t_,v,c,g,k=M_('#0f6b6a',.7),M_('#5b2c86',.7),M_('#f2e6cf',.8),M_('#5dffc9',.4,0,1),M_('#1a2438',.6)
    dress(F,dict(pants=k,boot=v,trim=g,top=v,belt=c,sleeve=t_,glove=c,bootz=.38)); skin(F,zcut=.03); H=F.H; hd=V(H['head']); nk=F.nk
    F.add(lath([(.0,.30),(.10,.29),(.24,.22),(.36,.10),(.42,-.02),(.40,-.045),(.30,-.01),(.10,.03)],v,30,(0,hd.y+.01,hd.z+.16),(-.12,.05,0)),'head',700); F.add(lath([(.395,-.047),(.30,-.012),(.10,.028)],c,30,(0,hd.y+.01,hd.z+.158),(-.12,.05,0)),'head',200)
    rr=random.Random(3)
    for i in range(16): a=rr.uniform(0,6.28); r=rr.choice((.12,.2,.28,.35)); z={.12:.285,.2:.248,.28:.185,.35:.115}[r]; F.add(ball(g,None,(r*math.cos(a),hd.y+.02+r*math.sin(a),hd.z+.17+z),rr.uniform(.018,.040),(1,1,.5)),'head',40)
    F.add(torus(g,None,(0,hd.y+.01,hd.z+.135),.405,.008,(-.12,.05,0)),'head',160)
    fr=lambda p,q,a:(p[0]*(1+.10*math.sin(a*9)*q),p[1]*(1+.10*math.sin(a*9)*q)+.05*q,p[2]-.06*q*math.sin(a*4)); F.add(lath([(.165,F.hip+.09),(.24,F.hip-.05),(.36,F.hip-.32),(.42,F.hip-.52)],t_,54,fn=fr,arc=4.9,start=-math.pi/2+.69),'hips',900)
    for i,z in enumerate((.10,.02)): F.add(lath([(.14,nk-.02+z*.2),(.25+.03*i,nk-.10-z),(.27+.03*i,nk-.13-z)],c if i else t_,30,(0,.01,0)),'chest',240)
    F.add(spike(v,(.05,hd.y+.07,hd.z+.10),(.10,hd.y+.18,hd.z-.55),.06,(0,.05,0),n=8),'tail',90); F.add(spike(v,(-.05,hd.y+.07,hd.z+.10),(-.10,hd.y+.18,hd.z-.55),.06,(0,.05,0),n=8),'tail',90)
    side(lambda sx,S:F.add(lath([(.05,0),(.09,.08),(.15,.20)],t_,20,ARM(F,S)[1]+(ARM(F,S)[2]-ARM(F,S)[1])*.35,(ARM(F,S)[2]-ARM(F,S)[1]).to_track_quat('Z','Y').to_euler()),'farm'+S[1],160)); return F
def static():
    F=mk('male',IND,.7,0,'young_caucasian_male2',(.55,.38,.27),faces=[('cheek/l-cheek-bones-incr',.5),('cheek/r-cheek-bones-incr',.5)]); y,k,n,g,c=M_('#ffc815',.35),M_('#16181f',.5),M_('#24304a',.7),M_('#fff27a',.4,0,1),M_('#c9743a',.35,.9)
    dress(F,dict(pants=n,boot=k,trim=g,top=k,belt=c,sleeve=y,glove=k,soff=.032,slen=.72,bootz=.42)); skin(F); H=F.H; hd=V(H['head']); nk=F.nk; hip=F.hip
    side(lambda sx,S:F.piece(TOR0,[((0,0,hip+.05),(0,0,1)),((sx*.05,0,hip+.25),(sx,0,-.12)),((0,0,nk),(0,-.2,-1))],.034,y,n=800)); F.piece(TOR0,[((0,0,hip+.05),(0,0,1)),((-.09,0,0),(1,0,0)),((.09,0,0),(-1,0,0)),((0,0,nk),(0,0,-1)),((0,F.yb,0),(0,1,0))],.033,y,n=260)
    F.add(lath([(.185,hip+.08),(.24,hip-.10),(.31,hip-.38)],y,34,(0,.02,0),arc=4.9,start=-math.pi/2+.69,sc=(1,.85,1)),'hips',400); F.add(lath([(.31,hip-.375),(.317,hip-.41)],g,34,(0,.02,0),arc=4.9,start=-math.pi/2+.69,sc=(1,.85,1)),'hips',120)
    hood=lath([(.02,.255),(.10,.235),(.148,.14),(.150,.02),(.165,-.08),(.20,-.14)],y,28,(0,hd.y+.025,hd.z),(.06,0,0),arc=4.5,start=-math.pi/2+.89); F.add(hood,'head',420)
    for i in range(8): a=-.35+i*.55 if i<4 else math.pi+.35-(i-4)*.55; sx=1 if i<4 else -1; q=i%4; p0=V((sx*.085,hd.y-.05+.02*q,hd.z+.07-.03*q)); p1=p0+V((sx*(.07+.02*q),-.05,-.34-.03*q)); F.add(spike(k,p0,p1,.017,(sx*.04,-.02,0),n=6),'head',50); F.add(ball(g,None,p1+V((sx*.04,-.02,0)),.020),'head',30); F.add(torus(c,None,(p0+p1)/2+V((sx*.02,-.01,0)),.018,.007),'head',40)
    side(lambda sx,S:[F.add(torus(c,None,ARM(F,S)[1]+(ARM(F,S)[2]-ARM(F,S)[1])*(.5+i*.12),.070-.005*i,.010,(ARM(F,S)[2]-ARM(F,S)[1]).to_track_quat('Z','Y').to_euler()),'farm'+S[1],110) for i in range(4)]); strip(F,TOR0,(0,0,nk-.17),(0,.0,1),.013,.040,g); return F
def ori():
    F=mk('female',{'asian':.8,'caucasian':.2},.5,0,'young_asian_female',(.98,.92,.88),faces=[('head/head-oval',.4)]); w,r,i_,g,k=M_('#f7f2e8',.85),M_('#e0283c',.75),M_('#26305e',.75),M_('#ffd9a0',.4,0,.8),M_('#20202c',.6)
    dress(F,dict(pants=i_,boot=k,trim=r,top=i_,belt=r,sleeve=w,glove=r,bootz=.40)); skin(F,zcut=.03); H=F.H; hd=V(H['head']); nk=F.nk; hip=F.hip; fan=lambda *v:flat(v,[(0,1,2)]+([(0,2,3)] if len(v)>3 else []),w)
    def fold(m,pts,fs,b,n=60): o=flat(pts,fs,m); mod(o,'SOLIDIFY',thickness=.008); F.add(o,b,n)
    def sh(sx,S):
        p=V(H['upperarm01'+S])+V((0,0,.05)); 
        for q,(m,l,u) in enumerate(((w,.34,.18),(r,.27,.08),(w,.20,-.01))): fold(m,[p+V((-sx*.10,-.10,0)),p+V((sx*l*.6,-.13,u*.6)),p+V((sx*l,0,u)),p+V((sx*l*.6,.13,u*.6)),p+V((-sx*.10,.10,0)),p+V((0,0,.07))],[(0,1,5),(1,2,5),(2,3,5),(3,4,5)],'clav'+S[1])
    side(sh)
    for q in range(9): a=-math.pi/2+.62+q*(6.283-1.24)/8; a2=a+.40; m=(w,r,w)[q%3]; c0,s0,c1,s1=math.cos(a-.36),math.sin(a-.36),math.cos(a+.36),math.sin(a+.36); am=a; fold(m,[(c0*.17,s0*.15,hip+.09),(c1*.17,s1*.15,hip+.09),(math.cos(a+.3)*.36,math.sin(a+.3)*.32,hip-.26),(math.cos(am)*.44,math.sin(am)*.40,hip-.47-.05*(q%2)),(math.cos(a-.3)*.36,math.sin(a-.3)*.32,hip-.26),(math.cos(am)*.225,math.sin(am)*.20,hip-.05)],[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5)],'hips',40)
    z=hd.z+.19; y=hd.y+.01; fold(w,[(0,y-.17,z-.02),(.16,y,z-.01),(0,y+.15,z-.03),(-.16,y,z-.01),(0,y,z+.15)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],'head'); 
    for sx in(1,-1): fold(w,[(0,y-.02,z+.06),(sx*.40,y+.10,z+.27),(sx*.16,y+.16,z+.07),(sx*.10,y+.02,z+.13)],[(0,1,3),(1,2,3),(2,0,3)],'head')
    fold(r,[(0,y-.10,z+.07),(.018,y-.20,z+.27),(0,y-.33,z+.22),(-.018,y-.20,z+.27)],[(0,1,2),(0,2,3)],'head'); fold(w,[(.03,y+.08,z+.05),(0,y+.42,z+.20),(-.03,y+.08,z+.05),(0,y+.10,z+.12)],[(0,1,3),(1,2,3)],'head')
    hr=M_('#17141f',.45); F.piece(('head',),[((0,hd.y-.052,hd.z+.135),(0,.86,.62))],.018,hr,smooth=14,n=500); F.add(spike(hr,(0,hd.y+.09,hd.z+.10),(0,hd.y+.20,hd.z-.62),.07,(0,.08,0),n=9,flatk=.6),'tail',110); F.add(cyl(r,None,(0,hd.y+.14,hd.z-.02),(0,hd.y+.145,hd.z-.08),.06),'tail',50); return F
def kohl():
    F=mk('male',IND,.6,0,'young_asian_male',(.70,.55,.44),brow='eyebrow012',faces=[('head/head-oval',.5),('cheek/l-cheek-bones-incr',.6),('cheek/r-cheek-bones-incr',.6)]); k,d,g,gg,w=M_('#0c0b14',.25),M_('#1c1a2b',.6),M_('#d8a336',.3,.9),M_('#ffce5a',.4,0,1),M_('#ece4d4',.8)
    dress(F,dict(pants=k,boot=k,trim=g,top=w,belt=g,sleeve=d,slen=.95,soff=.020,bootz=.36)); skin(F,zcut=.05); H=F.H; hd=V(H['head']); nk=F.nk; hip=F.hip
    side(lambda sx,S:[F.piece(TOR0,[((0,0,hip+.05),(0,0,1)),((sx*.0,0,hip+.10),(sx,0,-.42 if sx>0 else .30)),((0,0,nk-.005),(0,-.2,-1))],.026+.004*sx,d,n=800)])
    F.piece(TOR0,[((0,0,hip+.05),(0,0,1)),((-.09,0,0),(1,0,0)),((.09,0,0),(-1,0,0)),((0,0,nk),(0,0,-1)),((0,F.yb,0),(0,1,0))],.027,d,n=260)
    dr=lambda p,q,a:(p[0],p[1],p[2]-.13*q**3*(math.sin(a*7)+.6*math.sin(a*11+1))); F.add(lath([(.18,hip+.09),(.25,hip-.12),(.33,hip-.42),(.36,hip-.62)],k,60,(0,.015,0),fn=dr,arc=5.5,start=-math.pi/2+.39,sc=(1,.86,1)),'hips',900)
    side(lambda sx,S:F.add(lath([(.055,0),(.10,.10),(.20,.30)],d,24,ARM(F,S)[1]+(ARM(F,S)[2]-ARM(F,S)[1])*.2,(ARM(F,S)[2]-ARM(F,S)[1]).to_track_quat('Z','Y').to_euler(),fn=lambda p,q,a:(p[0],p[1],p[2]+.05*q*math.sin(a*5))),'farm'+S[1],260))
    rr=random.Random(9)
    for i in range(15): a=rr.uniform(-.4,3.5); r=.075; F.add(spike(k,(math.cos(a)*r,hd.y+.02+math.sin(a)*.085,hd.z+.15),(math.cos(a)*.14,hd.y+.10+math.sin(a)*.18,hd.z+rr.uniform(.27,.50)),.05,(rr.uniform(-.07,.07),.09,0),n=6),'head',50)
    F.piece(('head',),[((0,hd.y-.052,hd.z+.135),(0,.86,.62))],.016,k,smooth=14,n=400); F.piece(('head','orb','lev','ris','oris'),[((.004,0,0),(1,0,.15)),((0,hd.y-.02,0),(0,-1,0)),((0,0,hd.z+.03),(.4,0,1)),((0,0,hd.z+.15),(0,0,-1))],.007,k,smooth=3,n=260); F.add(ball(gg,None,(.034,hd.y-.128,hd.z+.085),.014),'head',40)
    for z in(.30,.20): strip(F,TOR0,(0,0,hip+z),(0,0,1),.006,.036,g,[((0,F.yb,0),(0,-1,0))])
    o=sheet(F,k,(0,F.yb+.13,nk-.03),.20,.36,1.02,M_('#8c1f3a',.7),edge=lambda u,t:.16*math.sin(u*8)); return F
def orbit():
    F=mk('female',{'african':.9,'asian':.1},.6,0,'young_african_female',(.95,.86,.80),faces=[('mouth/mouth-lowerlip-volume-incr',.4)]); n,b,w,g,go=M_('#151a5c',.45),M_('#3550ff',.4),M_('#e9ecff',.5),M_('#8fd0ff',.4,0,1),M_('#e8b95a',.3,.9)
    dress(F,dict(pants=n,boot=w,trim=g,top=n,belt=go,sleeve=b,glove=w,bootz=.46)); skin(F); H=F.H; hd=V(H['head']); nk=F.nk; hip=F.hip
    F.piece(TOR0,[((0,0,hip+.29),(0,0,1)),((0,0,nk-.01),(0,-.2,-1))],.022,w,n=700); F.add(ball(g,None,(0,min(v[1] for v in F.v[F.used] if abs(v[2]-(nk-.16))<.02 and abs(v[0])<.03)-.03,nk-.16),.032,(1,.5,1)),'chest',70)
    hr=M_('#1b1230',.9); rr=random.Random(2)
    F.piece(('head',),[((0,hd.y-.052,hd.z+.135),(0,.86,.62))],.018,hr,smooth=14,n=400); F.add(ball(hr,None,(0,hd.y+.045,hd.z+.15),.165,(1.05,.95,.98)),'head',260)
    for i in range(46): a=rr.uniform(0,6.28); e=rr.uniform(-.5,1.5); p=V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))); 
    for i in range(60):
        t=i/59; e=math.acos(1-1.55*t); a=i*2.4; p=V((math.sin(e)*math.cos(a),math.sin(e)*math.sin(a),math.cos(e))); 
        if p.y<-.42 and p.z<.62: continue
        F.add(ball(hr,None,V((0,hd.y+.045,hd.z+.15))+p*.155,.052),'head',30)
    F.add(torus(go,None,(0,hd.y+.05,hd.z+.17),.29,.010,(.42,.22,0)),'head',220); F.add(torus(g,None,(0,hd.y+.05,hd.z+.17),.335,.005,(.42,.22,0)),'head',220)
    for i in range(3): a=i*2.09+1.6; F.add(ball((go,g,b)[i],None,V((0,hd.y+.05,hd.z+.17))+V((math.cos(a)*.31,math.sin(a)*.285,-.07*math.cos(a)+.12*math.sin(a))),.034),'head',60)
    side(lambda sx,S:[F.add(ball(w,None,V(H['upperarm01'+S])+V((sx*.03,0,.03)),.098,(1,1,.85)),'clav'+S[1],160),F.add(torus(go,None,V(H['upperarm01'+S])+V((sx*.03,0,.03)),.115,.009,(0,sx*.8,0)),'clav'+S[1],140)])
    o=sheet(F,b,(0,F.yb+.12,nk-.03),.19,.44,.92,n,edge=lambda u,t:.16*abs(u)); return F
def lumen():
    F=mk('male',{'caucasian':.6,'asian':.4},.5,0,'young_caucasian_male',(.92,.80,.70),faces=[('head/head-oval',.5)]); c,a,br,g,k=M_('#efe0c0',.85),M_('#e29a2e',.6),M_('#5a3522',.8),M_('#ffd56a',.4,0,1),M_('#33241f',.7); gr=M_('#3f7f6a',.7)
    dress(F,dict(pants=br,boot=k,trim=a,top=gr,belt=a,sleeve=c,glove=br,bootz=.42)); skin(F); H=F.H; hd=V(H['head']); nk=F.nk; hip=F.hip; rr=random.Random(4)
    for i in range(44): q=i*2.4; r=.115+.05*(i%3)/2; F.add(spike(c if i%4 else a,(math.cos(q)*r*.8,.01+math.sin(q)*r*.75,nk+.02-.02*(i%3)),(math.cos(q)*(r+.13),.01+math.sin(q)*(r+.10),nk-.06-.05*(i%3)),.036,n=3,seg=5),'chest',24)
    def wing(sx):
        for (px,pz,l,h,m,mm) in((.02,-.05,.80,.62,c,a),(.02,-.34,.58,.60,a,br)):
            N=16; vs=[(sx*px,F.yb+.13,nk+pz)]; R=[]
            for i in range(N+1): t=i/N; th=1.25-2.35*t if pz>-.1 else .15-1.9*t; rad=(l if pz>-.1 else l)*(1+.07*math.sin(t*22))*(math.sin(math.pi*min(1,t*.86+.12)))**.55; vs.append((sx*(px+rad*math.cos(th)),F.yb+.16+.10*rad,nk+pz+rad*h/.62*math.sin(th)*.85))
            fs=[(0,i+1,i+2) for i in range(N)]; o=flat(vs,fs,m); mod(o,'SOLIDIFY',thickness=.006); o['cape']=1; o['top']=nk; o['ln']=1.0; o['wing']=1; o['n']=80
            vv=[V(v) for v in vs]; inner=[vv[0]+(v-vv[0])*.86+V((0,-.012,0)) for v in vv[1:]]; outer=[vv[0]+(v-vv[0])*1.0+V((0,-.012,0)) for v in vv[1:]]; o=flat(inner+outer,[(i,i+1,N+2+i,N+1+i) for i in range(N)],mm); o['cape']=1;o['wing']=1;o['top']=nk;o['ln']=1.0;o['n']=80
            e=vv[0]+(vv[1+N//2]-vv[0])*.62+V((0,-.018,0)); 
            for rad,mt in((.085,k),(.058,g)): o=cyl(mt,None,e,e+V((0,-.008 if rad>.07 else -.014,0)),rad,None,0,18); o['cape']=1;o['wing']=1;o['top']=nk;o['ln']=1.0;o['n']=40
    wing(1); wing(-1); F.wings=1
    hr=M_('#e8d9b8',.7); F.piece(('head',),[((0,hd.y-.052,hd.z+.135),(0,.86,.62))],.018,hr,smooth=14,n=400)
    for i in range(13): q=-.3+i*.31; F.add(spike(hr,(math.cos(q)*.075,hd.y+.02+math.sin(q)*.085,hd.z+.145),(math.cos(q)*.15,hd.y+.02+math.sin(q)*.17,hd.z+.24),.05,(0,.02,.0),n=4),'head',40)
    for sx in(1,-1):
        p0=V((sx*.035,hd.y-.06,hd.z+.19)); p1=V((sx*.22,hd.y-.12,hd.z+.46)); F.add(spike(br,p0,p1,.010,(sx*.05,.02,0),n=6),'head',40)
        for i in range(7): t=.3+i*.1; p=p0+(p1-p0)*t+V((sx*.05,.02,0))*t; F.add(spike(a,p,p+V((sx*.075,-.01,-.035)),.010,n=3,seg=4),'head',14); F.add(spike(a,p,p+V((-sx*.045,-.01,.065)),.010,n=3,seg=4),'head',14)
    a_,e,w=ARM(F,'.R'); hnd=w+(w-e).normalized()*.09; F.add(cyl(br,None,hnd+V((0,.0,-.62)),hnd+V((0,0,.80)),.014,None,0,10),'handR',40); t=hnd+V((0,-.0,.80)); F.add(torus(a,None,t+V((0,-.10,.02)),.10,.010,(0,math.pi/2,0)),'handR',120); F.add(ball(g,None,t+V((0,-.20,-.10)),.065,(1,1,1.2)),'handR',90)
    for z in(-.19,-.01): F.add(cyl(a,None,t+V((0,-.20,z-.01)),t+V((0,-.20,z+.01)),.055,None,0,12),'handR',30)
    return F
def kiln():
    F=mk('female',{'asian':.5,'african':.5},1,.35,'young_asian_female',(.72,.55,.46),faces=[('head/head-square',.3)]); w,b,g,d,k=M_('#f4f6fa',.12),M_('#1d4fa8',.2),M_('#ffc552',.3,.6,.65),M_('#2b2f3f',.7),M_('#8a3b22',.8)
    dress(F,dict(pants=d,boot=w,trim=g,top=d,belt=b,glove=w,gt=.12,bootz=.50,pw=.016)); skin(F,'upperarm','lowerarm','shoulder'); H=F.H; hd=V(H['head']); nk=F.nk; hip=F.hip
    F.piece(TOR0,[((0,0,hip+.27),(0,0,1)),((0,0,nk-.02),(0,-.25,-1))],.034,w,smooth=22,n=900); strip(F,TOR0,(0,0,hip+.285),(0,0,1),.012,.042,b,n=160)
    for z,sl in((.33,.5),(.42,-.8),(.38,.15)): strip(F,TOR0,(0,0,hip+z),(sl,0,1),.004,.0375,g,[((0,F.yb,0),(0,-1,0))])
    side(lambda sx,S:[F.add(lath([(.03,.20),(.05,.185),(.045,.15),(.12,.10),(.185,.0),(.18,-.09),(.13,-.15)],w,28,V(H['upperarm01'+S])+V((sx*.07,0,.06)),(0,sx*.55,0)),'clav'+S[1],420),F.add(torus(b,None,V(H['upperarm01'+S])+V((sx*.07,0,.06))+V((0,0,0)),.186,.011,(0,sx*.55,0)),'clav'+S[1],180),F.add(torus(g,None,V(H['upperarm01'+S])+V((sx*.12,0,.145)),.125,.006,(0,sx*.55,0)),'clav'+S[1],120)])
    F.add(lath([(.20,hip+.08),(.27,hip-.02),(.30,hip-.16),(.27,hip-.30)],w,34,arc=4.6,start=-math.pi/2+.84,sc=(1,.86,1)),'hips',420); F.add(lath([(.302,hip-.13),(.304,hip-.18)],b,34,arc=4.6,start=-math.pi/2+.84,sc=(1,.86,1)),'hips',120)
    side(lambda sx,S:[strip(F,('lowerleg','upperleg02'),V(H['lowerleg01'+S])+V((0,0,-.13-.09*i)),(sx*.6*(-1)**i,0,1),.004,.024,g) for i in range(3)])
    F.add(lath([(.0,.215),(.06,.21),(.105,.165),(.122,.09),(.120,.03)],w,28,(0,hd.y+.0,hd.z+.025),sc=(1,1.12,1),arc=4.35,start=-math.pi/2+.97),'head',360); F.add(lath([(.0,.217),(.03,.24),(.022,.28),(.05,.31),(.045,.33)],w,16,(0,hd.y+.0,hd.z+.02)),'head',160); F.add(torus(b,None,(0,hd.y,hd.z+.30),.036,.008),'head',90)
    F.add(torus(g,None,(0,hd.y+.0,hd.z+.125),.121,.006,(.1,0,0),(1,1.12,1)),'head',160); F.add(spike(M_('#231a1c',.6),(0,hd.y+.11,hd.z+.06),(0,hd.y+.20,hd.z-.42),.06,(0,.05,0),n=7),'tail',90); return F
IMG={}
def sample(f,uv):
    if f not in IMG: im=D.images.load(A3+'textures/'+f,check_existing=True); IMG[f]=(np.array(im.pixels[:],dtype=np.float32).reshape(im.size[1],im.size[0],4)); IMG[f]=IMG[f][::2,::2] if im.size[0]>1024 else IMG[f]
    a=IMG[f]; h,w=a.shape[:2]; u=np.clip((uv[:,0]%1.0001)*w,0,w-1).astype(int); v=np.clip((uv[:,1]%1.0001)*h,0,h-1).astype(int); return a[v,u]
def export(F,name):
    H=F.H; j={'hips':H['spine05'],'spine':H['spine04'],'chest':H['spine02'],'neck':H['neck01'],'head':H['head']}
    for s in'LR': e='.'+s; j.update({'clav'+s:H['clavicle'+e],'uarm'+s:H['upperarm01'+e],'farm'+s:H['lowerarm01'+e],'hand'+s:H['wrist'+e],'thigh'+s:H['upperleg01'+e],'shin'+s:H['lowerleg01'+e],'foot'+s:H['foot'+e]})
    nk=H['neck01'].z; yb=H['spine03'].y+.13; j.update(cape1=V((0,yb,nk-.03)),cape2=V((0,yb+.03,nk-.38)),cape3=V((0,yb+.07,nk-.72)),tail=V((0,H['head'].y+.09,H['head'].z+.08)))
    for S in SL: pose_hand(F,S,38,52)
    C.view_layer.update(); W=[];tot=0; P,NN,CC,MM,SI,SW,IX=[],[],[],[],[],[],[]; base_i=0
    objs=[o for o in D.objects if o.type=='MESH' and len(o.data.vertices)]
    for o in objs:
        for m in list(o.modifiers):
            if m.type in('BEVEL','WEIGHTED_NORMAL','DISPLACE'): o.modifiers.remove(m)
            elif m.type=='SUBSURF': o.modifiers.remove(m)
            else: m.show_viewport=True
        dg=C.evaluated_depsgraph_get(); C.view_layer.update(); me0=D.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); tri=sum(len(p.vertices)-2 for p in me0.polygons); n=o.get('n',500); q=D.objects.new('t',me0); C.collection.objects.link(q)
        for g in o.vertex_groups: q.vertex_groups.new(name=g.name)
        q.matrix_world=o.matrix_world
        if tri>n and not o.get('cape'): d=q.modifiers.new('d','DECIMATE'); d.ratio=n/tri
        C.view_layer.update(); dg=C.evaluated_depsgraph_get(); me=D.meshes.new_from_object(q.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world); me.calc_loop_triangles()
        mt=[(list(m['p']) if m and 'p' in m else None) for m in me.materials] or [None]; tx=None
        if mt[0] is None:
            nt=next((x for x in me.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'),None); tx=nt.image.filepath.split('/')[-1]; 
            if 'lash' in tx: D.objects.remove(q); continue
        try: me.set_sharp_from_angle(angle=.9)
        except Exception: pass
        cn=np.zeros(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3); co=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); uv=None
        if tx and me.uv_layers: uv=np.zeros(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); col=sample(tx,uv)
        gn={g.index:g.name for g in q.vertex_groups}; vw=[]
        for v in me.vertices:
            if 'bone' in o: w={BN.index(o['bone']):1}
            elif 'cape' in o:
                x,y,z=co[v.index]; t=(o['top']-z)/o['ln']; 
                if o.get('wing'): w={BN.index('cape1' if x>0 else 'cape2'):1}
                else:
                    a=[max(0,1-abs(t-c)/.36) for c in(.0,.45,.9)]; a[2]=1 if t>.9 else a[2]; k=sum(a) or 1; w={BN.index('cape%d'%(i+1)):a[i]/k for i in range(3)}
            else:
                w={}
                for g in v.groups: b=BN.index(bmap(gn[g.group])); w[b]=w.get(b,0)+g.weight
                if not w: w={4:1}
            it=sorted(w.items(),key=lambda q:-q[1])[:4]; s=sum(x for _,x in it) or 1; vw.append([(b,x/s) for b,x in it])
        seen={}; T=[]
        for t in me.loop_triangles:
            pm=mt[min(t.material_index,len(mt)-1)]
            if pm is None and 'brow' in tx and min(col[l][3] for l in t.loops)<.25: continue
            for l in t.loops:
                vi=me.loops[l].vertex_index; nn=cn[l]; 
                if pm is None:
                    c=col[l][:3]; c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4) if False else c
                    if 'skin' in tx: tint=np.array(F.tint)**.4545; c=c*tint; p5=(*c,.55,0,0)
                    elif 'brow' in tx: p5=(.09,.07,.07,.8,0,0)
                    else: p5=(*c,.1,0,0)
                else: p5=pm
                key=(vi,tuple(np.round(nn*20).astype(int)),tuple(int(x*24) for x in p5[:3]),p5[5])
                if key not in seen: seen[key]=len(P); P.append(co[vi]); NN.append(nn); CC.append(p5[:3]); MM.append((p5[3],p5[4],p5[5])); SI.append([b for b,_ in vw[vi]]+[0]*(4-len(vw[vi]))); SW.append([x for _,x in vw[vi]]+[0]*(4-len(vw[vi])))
                T.append(seen[key])
        IX+=T; D.objects.remove(q)
    P=np.array(P); NN=np.array(NN); CC=np.array(CC); MM=np.array(MM); SI=np.array(SI,np.uint8); SW=np.array(SW)
    for b,s in(('handL',1.16),('handR',1.16),('head',1.09),('footL',1.08),('footR',1.08)):
        w=(SW*(SI==BN.index(b))).sum(1)[:,None]; P=P+w*(s-1)*(P-np.array(j[b]))
    if P[:,2].min()<0: P[:,2]-=np.percentile(P[:,2],.05)*0
    cv=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); P=cv(P); NN=cv(NN); sh=.80+.20*np.clip(NN[:,1]*.5+.5+.15,0,1); gl=MM[:,2]>0; grad=.82+.18*np.clip(P[:,1]/1.5,0,1); CC=np.where(gl[:,None],CC,CC*(sh*grad)[:,None])
    J=np.array([[j[b][0],j[b][2],-j[b][1]] for b in BN],np.float32); wi=np.round(SW*255).astype(int); wi[:,0]+=255-wi.sum(1); nv=len(P); ix=np.array(IX,np.uint16 if nv<65536 else np.uint32)
    hdr=np.array([0x4d4e314e,nv,len(ix),int(getattr(F,'wings',0))],np.uint32); q=np.clip(np.round(P*8000),-32767,32767).astype(np.int16); q=np.concatenate([q,np.zeros((nv,1),np.int16)],1); n8=np.concatenate([np.round(NN*127),np.zeros((nv,1))],1).astype(np.int8); c8=np.concatenate([np.clip(np.round(CC*255),0,255),np.full((nv,1),255)],1).astype(np.uint8); m8=np.concatenate([np.round(MM*255),np.zeros((nv,1))],1).astype(np.uint8)
    open(f'{OUT}/{name}.bin','wb').write(hdr.tobytes()+J.tobytes()+q.tobytes()+n8.tobytes()+c8.tobytes()+m8.tobytes()+SI.tobytes()+wi.astype(np.uint8).tobytes()+ix.tobytes()); print(name,'verts',nv,'tris',len(ix)//3,'h',round(P[:,1].max(),2),'J',J[4])
import traceback
for nme in(sys.argv[2:] or ['siren','rivet','slag','mycel','static','ori','kohl','orbit','lumen','kiln']):
    reset(); PAL.clear()
    try: export(globals()[nme](),nme)
    except Exception: print('FAIL',nme); traceback.print_exc()
