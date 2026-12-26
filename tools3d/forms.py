"""python3 forms.py OUT [name...]  builds the ten transformed figures from their sheets"""
import sys; from gods import *; import gods
ARMW=['uarmL','farmL','handL','uarmR','farmR','handR']; ARMI=[BN.index(b) for b in ARMW]; HANDI=[BN.index(b) for b in('handL','handR')]
arms_plain=lambda p,w,J:np.clip(w[:,ARMI].sum(1)*1.6-.3,0,1)
def torso_plain(p,w,J): return np.maximum(arms_plain(p,w,J),np.clip((p[:,2]-J['hips'][2]-.09)/.05,0,1))
def belly_plain(p,w,J): return np.maximum(arms_plain(p,w,J),np.clip((p[:,2]-J['hips'][2]-.08)/.04,0,1)*np.clip((J['neck'][2]-.23-p[:,2])/.05,0,1)*(p[:,1]<J['spine'][1]+.03))
def skulls(F,n=17,z=.30,wd=.150,r=.030,belt_=11,scale=1.0):
    """a garland of skulls, and a row of them on the belt"""
    B=M_('#e6dcc2',.55); K=M_('#1a1210',.8); 
    def skull(p,ax,r,bone):
        p=V(p); [F.add(o,bone,n_) for o,n_ in((ball(B,None,p,r,(.92,1.0,1.05)),46),(ball(B,None,p+V((0,-r*.35,-r*.72)),r*.62,(.9,.9,.8)),24))]
        for sx in(1,-1): F.add(ball(K,None,p+V((sx*r*.38,-r*.80,-r*.02)),r*.27),bone,12)
    for i in range(n):
        t=i/(n-1)*2-1; x=wd*math.copysign(abs(math.sin(t*1.57))**.75,t); zz=F.nk-.01-(1-abs(t)**2.2)*z; 
        if abs(x)<.028: x=math.copysign(0,t) if i==n//2 else math.copysign(.034,t)
        yy=min([F.v[j][1] for j in F.used if abs(F.v[j][2]-zz)<.03 and abs(F.v[j][0]-x)<.04] or [-.1])-.036; skull((x,yy,zz),0,r,'chest' if zz>F.hip+.2 else 'spine')
    for i in range(belt_): a=-math.pi/2+(i-(belt_-1)/2)*.27; skull((math.cos(a)*.185*scale,F.yb-.01+math.sin(a)*.165*scale,F.hip+.045),0,r*.95,'hips')
def flames(F,L,pts,bone,s=1,rr=random.Random(2)):
    for q in pts: a=V(q); F.add(pat(spike(L,a,a+V((rr.uniform(-.03,.03),rr.uniform(-.01,.04),rr.uniform(.08,.18)*s)),.024*s,(rr.uniform(-.03,.03),0,.02),n=5,flatk=.7),3),bone,30)
def axe(m,h,s=1.0):
    P=[(.012,.30),(.060,.285),(.115,.235),(.170,.165),(.215,.250),(.232,.375),(.215,.500),(.170,.585),(.115,.515),(.060,.465),(.012,.45)]; n=len(P); vs=[(x*s,.010*(1-x/.24),z*s+.06) for x,z in P]+[(x*s,-.010*(1-x/.24),z*s+.06) for x,z in P]; mid=[(1,2,3),(1,3,4),(1,4,5),(1,5,9),(5,6,9),(6,7,9),(7,8,9),(0,1,9),(0,9,10)]
    return [N0(cyl(h,None,(0,0,-.30*s),(0,0,.62*s),.015,None,0,8),60),N0(flat(vs,mid+[tuple(n+i for i in reversed(f)) for f in mid]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],m),200,0),N0(spike(h,(0,0,.60*s),(0,0,.74*s),.022),40),N0(torus(h,None,(0,0,.52*s),.024,.008),50),N0(torus(h,None,(0,0,.35*s),.024,.008),50)]
def fsword(L_,h,L=.85,cur=.14): o=sword(L_,h,L,cur); r=random.Random(5); return o+[N0(spike(L_,(cur*(t*t),0,.09+L*t),(cur*(t*t)+r.uniform(.03,.09),r.uniform(-.03,.03),.09+L*t+.12),.022,(.02,0,.02),n=4),20,3) for t in np.linspace(.15,.95,8)]
def round_shield(F,m,m2,S,k,r=.20):
    o=[N0(lath([(.0,.05),(r*.25,.047),(r*.6,.032),(r*.96,.0),(r,-.008)],m,26,(0,-.05,.05),(1.35,0,0)),380),N0(torus(m2,None,(0,-.05,.05),r*.98,.012,(1.35,0,0)),160),N0(torus(m2,None,(0,-.075,.05),r*.55,.008,(1.35,0,0)),110),N0(ball(m2,None,(0,-.10,.05),r*.18),60)]
    for i in range(8): o.append(N0(ball(m2,None,(math.cos(i*.785)*r*.78,-.075,.05+math.sin(i*.785)*r*.78),.014),14))
    held(F,o,S,k,tilt=0)
# ---- animal heads: sculpted at the origin looking along -Y, then turned and placed ----
class Head:
    def __init__(s,F,c,yaw,k,pj): s.F,s.c,s.y,s.k,s.pj=F,V(c),yaw,k,pj
    def __call__(s,o,n=200,pj=None,pt=0,bone='head'):
        from mathutils import Matrix as Mx
        me=o.data; me.transform(o.matrix_basis); o.matrix_basis.identity(); me.transform(Mx.Translation(s.c)@Mx.Rotation(s.y,4,'Z')@Mx.Scale(s.k,4)); s.F.add(o,bone,n); o['proj']=s.pj if pj is None else pj; o['pat']=pt; o['hd']=2; return o
def lock(H,m,a,b,r,bend,n=26,seg=5): return H(tube(smooth_path([a,V(a).lerp(V(b),.5)+V(bend),b],7),r,m,seg,lambda t:1.15-1.05*t**1.4),n,0,4)
def lion(H,fur,mane,eye='#ff8a1a',big=1.0,dens=1.0,rr=None):
    rr=rr or random.Random(7); f=M_(fur,.75); mn=[M_(c,.85) for c in mane]; E=M_(eye,.2,0,.9)
    H(ball(f,None,(0,.02,.03),.100,(1.0,1.12,1.06)),500); H(ball(f,None,(0,-.085,-.012),.062,(1.08,1.0,.86)),420); H(ball(f,None,(0,-.060,-.066),.048,(1.0,1.05,.72)),220); H(ball(f,None,(0,-.070,.050),.046,(.72,1.35,.95)),260)
    H(ball(M_('#2a1712',.4),None,(0,-.150,.012),.019,(1.35,.6,.8)),60,0)
    for sx in(1,-1): H(ball(f,None,(sx*.052,-.050,.012),.045,(1,.9,.95)),180); H(ball(E,None,(sx*.040,-.090,.046),.0115,(1.3,.8,.8)),40,0); H(ball(f,None,(sx*.085,.03,.135),.032,(1,.55,1.1)),80,0)
    for sx in(1,-1): H(spike(M_('#f4ead2',.3),(sx*.026,-.128,-.030),(sx*.024,-.134,-.062),.0085,n=3,seg=5),16,0)
    for ring,(r0,r1,y0,y1,n) in enumerate(((.094,.165,-.030,.00,22),(.100,.205,.015,.05,24),(.095,.225,.06,.11,24),(.070,.20,.10,.17,18),(.03,.12,.12,.20,10))):
        n=int(n*dens)
        for i in range(n):
            a=i/n*6.283+ring*.13+rr.uniform(-.06,.06); lo=max(0,-math.sin(a)); L=(r1+rr.uniform(-.02,.03))*big*(1+.55*lo); p=(math.cos(a)*r0,y0,.03+math.sin(a)*r0*1.02); q=(math.cos(a)*L*(1-.25*lo),y1-.05*lo+rr.uniform(-.02,.02),.03+math.sin(a)*L-.06*lo); lock(H,mn[(i+ring)%len(mn)],p,q,.021,(rr.uniform(-.02,.02),-.02,rr.uniform(0,.03)),n=34)
def eagle(H):
    f=M_('#6a6f7a',.8); d=[M_(c,.85) for c in('#565b66','#7a808c','#454953')]; Y=M_('#e2a92e',.35); H(ball(f,None,(0,.02,.03),.092,(.92,1.15,1.05)),460); H(ball(f,None,(0,-.05,.065),.055,(1.15,1.0,.45)),160)
    H(tube(smooth_path([(0,-.045,.035),(0,-.125,.040),(0,-.178,.005),(0,-.180,-.052)],12),.042,Y,10,lambda t:1.12-1.02*t**1.5),220); H(ball(Y,None,(0,-.090,-.012),.032,(.85,1.5,.40)),90)
    for sx in(1,-1): H(ball(M_('#ffb52e',.15,0,.5),None,(sx*.058,-.052,.044),.0165),50,0); H(ball(M_('#140c08',.1),None,(sx*.064,-.064,.044),.0085),20,0)
    rr=random.Random(3)
    for ring in range(4):
        for i in range(16): a=i/16*6.283+ring*.2; p=V((math.cos(a)*.078,.03+ring*.02,.02+math.sin(a)*.085-.02*ring)); H(spike(d[(i+ring)%3],p,p+V((math.cos(a)*.055,.07,math.sin(a)*.05-.055)),.024,seg=4,n=3,flatk=.35),12,0)
def boar(H):
    f=M_('#7a4f42',.75); k=M_('#4a2c26',.85); H(ball(f,None,(0,.02,.03),.100,(.98,1.15,1.05)),460); H(cyl(f,None,(0,-.03,-.005),(0,-.165,-.035),.066,.040,0,16),260); H(ball(f,None,(0,-.05,.0),.070,(1.1,1.1,.95)),260); H(lath([(.0,.012),(.036,.010),(.040,.0),(.036,-.012)],M_('#a8685c',.5),16,(0,-.168,-.036),(1.67,0,0)),90)
    for sx in(1,-1):
        H(ball(M_('#1a0d0a',.3),None,(sx*.014,-.181,-.034),.008),14,0); H(tube(smooth_path([(sx*.036,-.125,-.050),(sx*.070,-.150,-.050),(sx*.078,-.155,-.005),(sx*.066,-.150,.030)],8),.0125,M_('#f2e8cf',.3),6,lambda t:1.2-t),50,0); H(ball(M_('#ffb03a',.2,0,.6),None,(sx*.044,-.076,.052),.0095),24,0); H(spike(f,(sx*.065,.02,.09),(sx*.145,.03,.165),.034,(0,-.02,0),n=4,flatk=.4),40,0)
    for i in range(22): t=i/21; H(spike(k,(random.Random(i).uniform(-.03,.03),-.03+.16*t,.125-.05*t),(random.Random(i+9).uniform(-.05,.05),.04+.2*t,.215-.09*t),.013,n=3,seg=4),10,0,4)
def horse(H):
    f=M_('#46606e',.7); k=M_('#1e2c38',.85); H(ball(f,None,(0,.03,.045),.088,(.92,1.15,1.1)),420); H(tube(smooth_path([(0,-.0,.05),(0,-.075,.015),(0,-.14,-.050),(0,-.172,-.095)],12),.070,f,14,lambda t:1.05-.38*t),420); H(ball(f,None,(0,-.170,-.095),.046,(.95,.9,.85)),180)
    for sx in(1,-1): H(ball(M_('#0f0a0a',.1),None,(sx*.062,-.045,.052),.015),40,0); H(ball(M_('#16202a',.4),None,(sx*.022,-.208,-.090),.009),16,0); H(spike(f,(sx*.045,.03,.125),(sx*.062,.02,.225),.026,(sx*.01,0,0),n=4,flatk=.5),40,0)
    for i in range(20): t=i/19; rr=random.Random(i); lock(H,k,(rr.uniform(-.02,.02),.02+.10*t,.14-.06*t),(rr.uniform(-.10,.10),.10+.12*t,.06-.18*t),.016,(rr.uniform(-.03,.03),.04,.05),n=18)
def elephant_low(F,R,c,y,G):
    """a simpler elephant head, copied to the sides"""
    def H(o,n,pt=5): F.add(o,'head',n); o['low']=1; o['proj']=2; o['pat']=pt; return o
    H(ball(R,None,(0,y,c+.115),.118,(1.0,1.05,1.1)),420); H(tube(smooth_path([(0,y-.085,c+.13),(0,y-.150,c+.07),(0,y-.175,c+.0),(0,y-.170,c-.07),(.03,y-.185,c-.115),(.06,y-.20,c-.10)],16),.054,R,10,lambda t:1-.62*t),340)
    for sx in(1,-1):
        N=12; vs=[(sx*.09,y+.02,c+.12)]+[(sx*(.10+max(-.2,math.cos(1.95-3.5*i/N))*.098),y+.05,c+.092+math.sin(1.95-3.5*i/N)*.11) for i in range(N+1)]; o=flat(vs,[(0,i+1,i+2) for i in range(N)],R); mod(o,'SOLIDIFY',thickness=.014); H(o,70); s=H(spike(M_('#f6eed8',.3),(sx*.060,y-.09,c+.045),(sx*.085,y-.18,c-.0),.018),30,0); s['proj']=0; e=H(ball(M_('#ffd06a',.1,0,.4),None,(sx*.050,y-.108,c+.147),.011),24,0); e['proj']=0
A4=[('R',(-.86,.12,.42),(-.45,-.30,.85)),('L',(.86,.12,.42),(.45,-.30,.85)),('R',(-.98,.10,.02),(-.80,-.40,.45)),('L',(.98,.10,.02),(.80,-.40,.45))]
A6=A4+[('R',(-.86,.12,-.42),(-.85,-.45,.10)),('L',(.86,.12,-.42),(.85,-.45,.10))]
A8=[('R',(-.66,.14,.70),(-.30,-.25,.92)),('L',(.66,.14,.70),(.30,-.25,.92))]+[('R',(-.92,.12,.32),(-.55,-.32,.77)),('L',(.92,.12,.32),(.55,-.32,.77)),('R',(-.99,.10,-.06),(-.85,-.42,.32)),('L',(.99,.10,-.06),(.85,-.42,.32)),('R',(-.84,.12,-.46),(-.88,-.45,.02)),('L',(.84,.12,-.46),(.88,-.45,.02))]
def fan(n,lo=-.62,hi=.80): 
    r=[]
    for i in range(n):
        z=hi+(lo-hi)*i/(n-1); x=math.sqrt(max(.05,1-z*z)); e=z+.55; r+=[('R',(-x,.13+.02*(i%2),z),(-.62,-.34,e)),('L',(x,.13+.02*(i%2),z),(.62,-.34,e))]
    return r
def vishnu2(): # Narasimha
    SK='#56657f'; F=person('male',1,.30,(.33,.40,.50),keepz=2); G=g_('#a8803e',.38); W=M_('#6a4a2a',.7); D.objects.remove(F.face); [D.objects.remove(o) for o in [o for o in D.objects if o.get('hd')==3]]
    F.sk['n']=9000; dhoti(F,M_('#8a6a34',.6),F.knee+.0,.62,n=3000); belt(F,G,.040); buckle(F,G,M_('#a02020',.1),s=1.3); frontpanel(F,M_('#6a2030',.7),.055,.10,.56); [necklace(F,G,.014,k)['__class__'] if 0 else necklace(F,G,.014,k).__setitem__('proj',0) for k in(.085,)]; pauldron(F,G,1.12,3); jewels(F,G,wl=.20); cape(F,M_('#6a2030',.75),.13,.26,.95,.12,pic_=0)['pat']=2; quiver(F,g_('#6a4a28',.6,.3),M_('#7a5a3a',.7),M_('#c8b48a',.6))
    for o in D.objects:
        if o.get('pat')==1 and o.get('proj')==1 and o.type=='MESH' and 'bone' not in o: o['proj']=0
    c=V((0,F.hd.y-.005,F.chin+.115)); H=Head(F,c,0,1.20,5); lion(H,'#8a6a4c',('#6e5438','#8a6c48','#584028','#9c7e58'),'#ff7a14',1.0,1.15)
    N=M_('#efe6d0',.3)
    for S in('L','R'):
        w=V(F.H['wrist.'+S]); d=(w-V(F.H['lowerarm01.'+S])).normalized()
        for i in range(4): a=w+d*.15+V((0,(i-1.5)*.022,0)); F.add(spike(N,a,a+d*.055+V((0,-.03,-.03)),.0085,(0,-.01,-.012),n=4,seg=5),'hand'+S,16)
    held(F,gada(G,.72),'.R',0,tilt=0); held(F,bow(G,M_('#e8dcc4',.6),.70),'.L',1,tilt=0); held(F,chakra(G,M_('#ffc84a',.2,0,1),.10,.14),'.R',2,tilt=0); held(F,conch(M_('#f4ece0',.35)),'.L',3,tilt=0); held(F,sword(M_('#d8dde6',.34,.5),G,.72,.18),'.R',4,tilt=0); held(F,lotus(M_('#e0508a',.6),M_('#4a7a4a',.7)),'.L',5,tilt=0)
    return F,dict(fit=0,headmap=(300,0,.1,687,177),cus=[(390,tuple(c+V((0,0,.004))),0,687,172,52,50)],arms=A6,hold=1,keep=belly_plain,headuv=1.5,arm='R',armb='R',sat=1.12,val=1.12,gam=.85)
def shiva2(): # Veerabhadra
    F=person('male',1,.22,(.26,.27,.31),keepz=2); G,R,Tg,H_=g_('#8a6a42',.45),M_('#5a1622',.75),M_('#c8842e',.8),M_('#1c1513',.8); B=M_('#4a1a14',.6); dhoti(F,R,F.ank+.10,.55,n=2600); belt(F,g_('#6a4a30',.6,.3),.036); frontpanel(F,R,.045,.08,.40); jewels(F,G,wl=.24); pauldron(F,G,1.05,3); c=F.chin; y=F.hd.y+.015
    o=lath([(.165,F.hip+.075),(.205,F.hip-.03),(.228,F.hip-.16),(.236,F.hip-.265)],Tg,40,(0,.01,0),sc=(1,.86,1),fn=lambda p,q_,a:(p[0]*(1+.02*math.sin(a*12)),p[1]*(1+.02*math.sin(a*12)),p[2]-(.05*abs(math.sin(a*5.5)) if p[2]<F.hip-.2 else 0))); o['ws']='hips:.44,thighL:.28,thighR:.28'; o['n']=900; o['proj']=1
    o=F.piece(('head',),[((0,F.hd.y-.066,F.hd.z+.120),(0,.86,.62))],.014,H_,smooth=10,n=600); o['pat']=4; o['proj']=2
    for z,r,h in((.255,.062,.034),(.290,.052,.036),(.325,.036,.034)): F.add(pat(ball(H_,None,(0,y+.02,c+z),r,(1,1,h/r*1.25)),4),'head',150)
    F.add(torus(B,None,(0,y+.02,c+.240),.054,.012),'head',120); longhair(F,H_,.52,.125,n=1200); rr=random.Random(8)
    for i in range(30): a=-.35+3.84*i/29; x=math.cos(a)*.10; yy=y+.03+math.sin(a)*.098; F.add(pat(tube(smooth_path([(x*.8,yy,c+.18),(x*1.15,yy+.02,c+.02),(x*1.35+rr.uniform(-.02,.02),yy+.07,c-.22),(x*1.25,yy+.07+rr.uniform(-.02,.03),c-.50-rr.uniform(0,.12))],9),.0155,H_,6,lambda t:1.1-.55*t),4),'tail',80)
    vs=[]; N=14
    for i in range(N+1): q=-2.0+4.0*i/N; w=.020*math.cos(q*.78); vs+=[(-.105+math.cos(q+3.6)*(.052+w),y-.01,c+.275+math.sin(q+3.6)*(.052+w)),(-.105+math.cos(q+3.6)*(.052-w),y-.01,c+.275+math.sin(q+3.6)*(.052-w))]
    o=flat(vs,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(N)],M_('#ffe9b0',.2,0,.9)); mod(o,'SOLIDIFY',thickness=.012); F.add(o,'head',70); skulls(F,19,.30,.150,.031,11); F.add(ball(M_('#e6dcc2',.55),None,(0,y-.045,c+.262),.026),'head',60)
    Sg=M_('#2f4030',.45); P=[(math.cos(a)*(.118+.012*a/6),F.yb-.02+math.sin(a)*.105,F.nk+.02-.012*a+.02*math.sin(a)) for a in np.linspace(-1.9,4.6,28)]+[(-.17,F.yb-.10,F.nk+.05),(-.21,F.yb-.115,F.nk+.17),(-.185,F.yb-.15,F.nk+.23)]; F.add(pat(tube(P,.018,Sg,8,lambda t:.5+.6*min(1,t*2)),4),'chest',500); F.add(ball(Sg,None,(-.182,F.yb-.155,F.nk+.235),.032,(1.25,1.2,.5)),'chest',60)
    T=M_('#ff7a1e',.4,0,.9); S_=M_('#c2c8d2',.34,.5); quiver(F,G,M_('#5a4030',.7),M_('#c0a884',.6)); held(F,trishul(G,1.0)+[N0(spike(T,(sx*.12,0,1.05),(sx*.16,.02,1.24),.02),20,3) for sx in(-1,0,1)],'.R',tilt=0); held(F,fsword(T,G,.80),'.R',0,tilt=0); held(F,axe(S_,G),'.L',1,tilt=0); held(F,trishul(T,.55),'.R',2,tilt=0); held(F,bow(G,M_('#e8dcc4',.6),.70),'.L',3,tilt=0); held(F,[N0(lath([(.0,-.075),(.055,-.075),(.018,0),(.055,.075),(.0,.075)],M_('#7a4424',.6),14,(0,0,.06)),140)],'.R',4,tilt=0); round_shield(F,G,g_('#b08a4a'),'.L',5,.21)
    return F,dict(arms=A6,hold=1,keep=arms_plain,arm='L',armb='L',crop=(635,281,739,386),headuv=1.7,sat=1.10,val=1.14,gam=.84,lw=.95)
def hanuman2(): # Panchamukhi
    F=person('male',1,.35,(.62,.42,.30),faces=[('head/head-square',.4)],keepz=2); G=g_('#9a7440',.42); R=M_('#7a3a24',.75); C=M_('#8a6a34',.65); dhoti(F,R,F.knee+.06,.42,pinch=0,n=2000); belt(F,G,.040); buckle(F,G,M_('#2b8a8a',.1),s=1.3); frontpanel(F,C,.055,.10,.52); necklace(F,G,.014,.13).__setitem__('proj',0); pauldron(F,G,1.12,3); jewels(F,G,wl=.22); mukut(F,G,None,halo=False,tall=1.05,wide=1.02); longhair(F,M_('#5a4634',.8),.26,.13)
    Rd=M_('#b4503c',.6); o=ball(Rd,None,(0,F.fy+.030,F.chin+.043),.046,(1.02,.98,.80)); F.add(o,'head',420); o['hd']=2; o['proj']=2; o=ball(Rd,None,(0,F.fy+.012,F.chin+.075),.020,(1.35,.7,.8)); F.add(o,'head',120); o['hd']=2; o['proj']=2; garland(F,G,.013,.12,.10).__setitem__('proj',0); rr=random.Random(4); yb=min(F.v[i][1] for i in F.used if abs(F.v[i][2]-F.nk+.20)<.03 and abs(F.v[i][0])<.05)-.030; F.add(ball(M_('#2b9a9a',.1,.2),None,(0,yb,F.nk-.21),.026,(1,.5,1.2)),'chest',60); F.add(pat(torus(G,None,(0,yb+.004,F.nk-.21),.034,.010,(1.57,0,0)),1),'chest',90)
    for i in range(26): a=rr.uniform(-2.7,-.45); e=rr.uniform(0,1); q=V((math.cos(a)*.072,F.hd.y-.005+math.sin(a)*.075,F.chin+.012+.02*e)); F.add(pat(spike(M_('#6a5a4a',.85),q,q+V((math.cos(a)*.018,math.sin(a)*.02,-.055-.03*e)),.014,seg=4,n=3),4),'head',12)
    for o in D.objects:
        if o.get('pat')==1 and o.get('proj')==1 and o.type=='MESH' and 'bone' not in o: o['proj']=0
    o=cape(F,C,.17,.36,1.0,.12,pic_=0); o['pat']=2; quiver(F,G,M_('#7a5a3a',.7),M_('#e0d2b4',.6)); cy=F.hd.y+.05; cz=F.chin+.135; cus=[]
    for fn,x,yaw,dy,(px,py,a,hx,hy) in((lion,.190,.62,.045,(581,218,420,46,70)),(eagle,-.190,-.62,.045,(473,232,430,45,70)),(horse,.325,1.05,.13,(919,228,430,45,70)),(boar,-.325,-1.05,.13,(807,226,420,46,70))):
        p=V((x,cy+dy,cz)); H=Head(F,p,yaw,.88 if fn is not lion else .80,5+len(cus)); fn(H,*(('#8a6a52',('#6e5438','#8a6c48','#584028'),'#ffa03a',.72,.55) if fn is lion else ())); cus.append((a,tuple(p),yaw,px,py,hx,hy)); mz=.088
        for prof in((.082,.075),): H(lath([(.075,.085),(.084,.092),(.086,.112),(.078,.130),(.062,.150),(.040,.168),(.020,.180),(.026,.190),(.008,.212),(.001,.232)],G,18,(0,.03,.012),(-.12,0,0)),300,0,1)
    T=M_('#7a4a30',.75); S_=M_('#cfd6e0',.34,.5); held(F,gada(G,.92),'.R',tilt=1.5); round_shield(F,G,M_('#c02a2a',.4,.3),'.L',None if 0 else -1,.20); held(F,gada(G,.62),'.R',0,tilt=0); held(F,axe(S_,G),'.L',1,tilt=0); held(F,chakra(G,M_('#ffc84a',.2,0,1),.10,.13),'.R',2,tilt=0); held(F,conch(M_('#f4ece0',.35)),'.L',3,tilt=0); held(F,sword(S_,G,.85,.2),'.R',4,tilt=0); held(F,lotus(M_('#d070a0',.6),M_('#4a7a4a',.7)),'.L',5,tilt=0); held(F,bow(G,M_('#e8dcc4',.6),.62),'.L',7,tilt=0); held(F,trishul(G,.6),'.R',6,tilt=0)
    F.add(tube(smooth_path([(0,F.yb+.10,F.hip+.02),(.06,F.yb+.26,F.hip-.10),(.22,F.yb+.38,F.hip-.10),(.40,F.yb+.36,F.hip+.12),(.42,F.yb+.28,F.hip+.40),(.32,F.yb+.24,F.hip+.60),(.40,F.yb+.26,F.hip+.74)],34),.027,T,8,lambda t:1.05-.45*t),'hips',420)
    return F,dict(arms=A8,hold=1,keep=torso_plain,crop=(645,150,746,298),cus=cus,arm='R',armb='R',sat=1.15,val=1.12,gam=.85,headuv=1.7)
def durga2(): # Mahakali
    F=person('female',.75,.05,(.22,.25,.36),'young_asian_female',eth={'asian':.5,'caucasian':.5}); G,R=g_('#a87c38',.36),M_('#7a1420',.7); o=F.piece(TOR0,[((0,0,F.hip+.29),(0,0,1)),((0,0,F.nk-.055),(0,-.3,-1))],.012,R,smooth=6,n=900); o['proj']=0; o['pat']=2; dhoti(F,R,puff=.55,n=3200); belt(F,G,.040); frontpanel(F,R,.05,.09,.55); necklace(F,G,.014,.10); jewels(F,G,wl=.20); mukut(F,G,None,wide=1.0,tall=1.02); pauldron(F,G,.78,2); K=M_('#120e14',.75); longhair(F,K,.58,.150,n=1400); rr=random.Random(6); c=F.chin; y=F.hd.y+.02
    for i in range(46):
        a=-.5+4.14*rr.random(); e=rr.uniform(.0,1); x=math.cos(a)*.10; yy=y+.02+math.sin(a)*.10; L=rr.uniform(.30,.62); sp=rr.uniform(.6,1.5); p=(x,yy,c+.19-.10*e); q=(x+math.cos(a)*.20*sp,yy+.05+.14*sp*max(.1,math.sin(a)),c+.10-L); F.add(pat(tube(smooth_path([p,(x+math.cos(a)*.10*sp,yy+.05,c+.05-L*.25),(x+math.cos(a)*.08*sp+rr.uniform(-.05,.05),yy+.09,c+.04-L*.62),q],10),.013,K,5,lambda t:1.2-1.1*t),4),'tail' if i%3 else 'head',44)
    skulls(F,19,.33,.125,.026,0,.9); Sk=M_('#6a5048',.6)
    for i in range(9): a=-math.pi/2+(i-4)*.34; q=V((math.cos(a)*.185,F.yb+math.sin(a)*.16,F.hip+.02)); F.add(tube([q,q+V((0,-.02,-.10)),q+V((.01*(i%2),-.03,-.18))],.017,Sk,6,lambda t:1.1-.5*t),'hips',40); F.add(ball(Sk,None,q+V((0,-.03,-.20)),.022,(1,.5,1.5)),'hips',24)
    F.add(tube([(0,F.fy+.012,c+.045),(0,F.fy-.012,c+.030),(0,F.fy-.014,c-.005),(0,F.fy-.006,c-.030)],.013,M_('#c8283a',.3),8,lambda t:1.05-.4*t),'head',80); T=M_('#ff6a1e',.4,0,.9); S_=M_('#cfd6e0',.34,.5); quiver(F,G,M_('#5a4030',.7),M_('#c0a884',.6))
    held(F,fsword(T,G,.78,.20),'.R',tilt=0); held(F,trishul(G,.7),'.L',1,tilt=0); held(F,gada(G,.55),'.R',0,tilt=0); held(F,chakra(G,M_('#ff8a4a',.2,0,1),.09,.13),'.R',2,tilt=0); held(F,bow(G,M_('#e8dcc4',.6),.62),'.L',3,tilt=0); held(F,trishul(T,.5),'.R',4,tilt=0); round_shield(F,G,g_('#c0964a'),'.L',5,.19); held(F,sword(S_,G,.72,.2),'.L',7,tilt=0); held(F,axe(S_,G),'.R',6,tilt=0)
    return F,dict(arms=A8,hold=1,keep=arms_plain,crop=(635,125,740,229),arm='R',armb='R',sat=1.18,val=1.16,gam=.82,aw=1.05,headuv=1.8,fitk=.8)
def ganesha2(): # Heramba
    F=person('male',.5,.70,(.80,.55,.22)); G,R,B_=g_('#9c7236',.38),M_('#6a1a2a',.7),M_('#2a4a7a',.7); Gd=M_('#c8923c',.5,.25); dhoti(F,R,puff=.55); belt(F,G,.050); buckle(F,G,M_('#c02020',.1),s=1.4); frontpanel(F,B_,.06,.11,.52); necklace(F,G,lo=.14); pauldron(F,G,.95,2); jewels(F,G,wl=.2); D.objects.remove(F.face); c=F.chin; y=F.hd.y
    for o in [o for o in D.objects if o.get('hd')==3]: D.objects.remove(o)
    mukut(F,G,None,wide=1.12,tall=1.08); longhair(F,M_('#3a2a22',.7),.12,.128); h=ball(Gd,None,(0,y,c+.115),.125,(1.02,1.05,1.12)); h['hd']=2; F.add(h,'head',900); h['proj']=2
    T=smooth_path([(0,y-.085,c+.13),(0,y-.155,c+.075),(0,y-.185,c+.0),(0,y-.185,c-.085),(.01,y-.19,c-.165),(.045,y-.215,c-.215),(.085,y-.235,c-.205)],26); o=tube(T,.062,Gd,14,lambda t:1-.62*t+.035*math.sin(t*75)); F.add(o,'head',900); o['proj']=2; o['ws']='head:.75,neck:.25'
    for sx in(1,-1):
        N=16; vs=[(sx*.10,y+.02,c+.12)]+[(sx*(.105+max(-.2,math.cos(1.95-3.5*i/N))*.108*.92*(1 if i<12 else .85)),y+.045+.03*math.sin(i*.9),c+.092+math.sin(1.95-3.5*i/N)*.113) for i in range(N+1)]; o=flat(vs,[(0,i+1,i+2) for i in range(N)],Gd); mod(o,'SOLIDIFY',thickness=.016); F.add(o,'head',120); o['proj']=2; o=spike(M_('#f6eed8',.3),(sx*.066,y-.10,c+.045),(sx*.10,y-.20,c-.0),.021,(0,-.02,.02)); F.add(o,'head',60)
        for r,m in((.0165,M_('#fff6ea',.15)),(.0105,M_('#1a0f0c',.1))): F.add(ball(m,None,(sx*.050,y-.115-(.0165-r)*1.25,c+.147),r,(1.25,.8,.85)),'head',50)
    elephant_low(F,Gd,c,y,G); mukut(F,G,None,halo=False,lo=1); cape(F,B_,.17,.36,1.0,.13,pic_=0)['pat']=2; quiver(F,g_('#7a4a28',.6,.3),M_('#7a5a3a',.7),M_('#e0d2b4',.6)); S_=M_('#cfd6e0',.34,.5)
    held(F,gada(G,.95),'.R',tilt=1.5); held(F,trishul(G,1.0),'.L',tilt=0); held(F,sword(S_,G,.85,.2),'.R',0,tilt=0); held(F,lotus(M_('#ff6fae',.6),M_('#4a8a4a',.7)),'.L',1,tilt=0); held(F,axe(S_,G),'.R',2,tilt=0); round_shield(F,G,g_('#c0964a'),'.L',3,.19); held(F,axe(S_,G),'.R',4,tilt=0); held(F,sword(S_,G,.7,.2),'.L',5,tilt=0)
    return F,dict(arms=A6,hold=1,keep=arms_plain,fit=0,headmap=(330,0,F.chin-F.hd.z+.147,717,180),crop=(642,146,794,263),hy=.10,heads=[(s*(.175*i+.02),.05+.075*i,.012,.84-.06*i,s*-.75*i) for s in(1,-1) for i in(1,2)],arm='R',armb='R',headuv=1.6,sat=1.10,val=1.10,gam=.86)
def sunrays(F,m,c,y,R=.27,n=24,r2=.05): 
    for i in range(n): a=i/n*6.283; F.add(spike(m,(math.cos(a)*R,y,c+math.sin(a)*R),(math.cos(a)*(R+r2*(1+.8*(i%2==0))),y,c+math.sin(a)*(R+r2*(1+.8*(i%2==0)))),.013,seg=4,n=2,flatk=.4),'head',10)
    o=torus(m,None,(0,y,c),R,.0085,(math.pi/2,0,0)); F.add(o,'head',220)
def karna2():
    F=person('male',1,.15,(.78,.45,.22)); G,W=g_('#d8952e',.26,.95),M_('#6a1a2a',.7); L=M_('#ffc24a',.3,.2,.95); dhoti(F,g_('#b8803a',.5,.5),puff=.60); belt(F,G,.036); buckle(F,L,M_('#ffd86a',.1,0,1),s=1.3); frontpanel(F,W,.055,.10,.56); chestplate(F,G,.13,.018,1900); pauldron(F,G,1.16,3); jewels(F,G,wl=.26); mukut(F,G,None).__class__; longhair(F,M_(HAIR,.6),.22); cape(F,W,.18,.36,.98,.12); quiver(F,G,M_('#c8a04a',.6),M_('#ffd86a',.4,0,.6))
    for o in D.objects:
        if o.get('bone')=='head' and o.get('pat')==1 and o.get('proj')==2: o['proj']=0
    sunrays(F,L,F.chin+.20,F.hd.y+.10); y=min(F.v[i][1] for i in F.used if abs(F.v[i][2]-F.nk+.16)<.03 and abs(F.v[i][0])<.05)-.030; F.add(ball(L,None,(0,y,F.nk-.155),.036,(1,.5,1)),'chest',90); [F.add(spike(L,(math.cos(a)*.040,y+.004,F.nk-.155+math.sin(a)*.040),(math.cos(a)*.085,y+.012,F.nk-.155+math.sin(a)*.085),.008,seg=4,n=2),'chest',8) for a in np.arange(12)*.5236]
    side(lambda sx,S:[F.add(torus(L,None,(sx*.080,F.hd.y+.01,F.chin+.028),.020,.0065,(0,1.57,.3)),'head',80),F.add(tube(smooth_path([(sx*.03,F.yb+.155,F.hip+.22),(sx*.05,F.yb+.165,F.hip+.34),(sx*.12,F.yb+.15,F.nk-.03)],8),.008,L,5),'chest',40)])
    held(F,bow(G,L,1.05),'.L',tilt=0); sp=[N0(cyl(G,None,(0,0,-.72),(0,0,.60),.015,None,0,10),60),N0(spike(L,(0,0,.58),(0,0,1.10),.070,seg=4,n=5,flatk=.35),60,0),N0(spike(L,(0,0,.62),(.12,0,.80),.03,seg=4,n=3,flatk=.4),20,0),N0(spike(L,(0,0,.62),(-.12,0,.80),.03,seg=4,n=3,flatk=.4),20,0)]+[N0(spike(M_('#ff7a1e',.4,0,.9),(0,0,.66+.08*i),(math.cos(i*2.4)*.09,math.sin(i*2.4)*.09,.80+.09*i),.022,n=4),20,3) for i in range(5)]; held(F,sp,'.R',tilt=0)
    return F,dict(crop=(666,122,800,242),arm='R',armb='L',sat=1.16,val=1.14,gam=.84,keep=lambda p,w,J:np.clip(w[:,HANDI].sum(1)*2,0,1),headuv=1.8)
def indra2():
    F=person('male',1,.15,(.70,.50,.40)); G,W=g_('#b88a3a',.28,.95),M_('#1c4a8a',.65); E=M_('#8ad8ff',.2,0,.95); L=M_('#d8f2ff',.2,0,1); dhoti(F,W,puff=.60); belt(F,G,.040); buckle(F,G,E,s=1.4); frontpanel(F,W,.055,.10,.58); chestplate(F,G,.13,.018,1900); pauldron(F,G,1.18,3); jewels(F,G,wl=.26); mukut(F,G,None); longhair(F,M_(HAIR,.6),.22); cape(F,W,.18,.34,.98,.12); quiver(F,G,M_('#c8a04a',.6),M_('#cfeaff',.4,0,.6)); c=F.chin+.20; y=F.hd.y+.10
    for i in range(12): a=i/12*6.283; q=V((math.cos(a)*.285,y,c+math.sin(a)*.285)); F.add(ball(M_('#e8f4ff',.2,0,.8),None,q,.026,(1.25,.4,.72)),'head',40); F.add(ball(M_('#1a6ad8',.1,0,.8),None,q+V((0,-.010,0)),.0125),'head',20); F.add(spike(E,q+V((math.cos(a)*.03,0,math.sin(a)*.03)),q+V((math.cos(a)*.085,0,math.sin(a)*.085)),.009,seg=4,n=2),'head',8)
    F.add(torus(E,None,(0,y,c),.245,.007,(math.pi/2,0,0)),'head',200); F.add(torus(E,None,(0,y,c),.325,.004,(math.pi/2,0,0)),'head',200); rr=random.Random(2); bv=BVHTree.FromPolygons(F.v.tolist(),F.f); k=0
    while k<26:
        a=rr.uniform(0,6.283); z=rr.uniform(F.hip+.16,F.nk-.05); h=bv.ray_cast(V((math.cos(a),F.yb+math.sin(a),z)),V((-math.cos(a),-math.sin(a),0)),2); k+=1
        if h[0] is None or abs(h[0].x)>.17: continue
        q=h[0]+h[1]*.026; F.add(ball(M_('#e8f4ff',.2,0,.7),None,q,.0145,(1.2,1.2,.75)),'chest' if z>F.hip+.25 else 'spine',26); F.add(ball(M_('#1a6ad8',.1,0,.8),None,q+h[1]*.0085,.0075),'chest' if z>F.hip+.25 else 'spine',14)
    held(F,bow(G,E,1.05)+[N0(tube([(.05*math.sin(i*1.9)+.02*math.cos(i),.04*math.cos(i*2.3),-.72+i*.12) for i in range(13)],.006,L,4),50,0)],'.L',tilt=0); sw=[N0(cyl(G,None,(0,0,-.13),(0,0,.10),.017,None,0,8),40),N0(spike(L,(0,0,.08),(0,0,1.05),.062,seg=4,n=6,flatk=.3),70,0)]+[N0(tube(smooth_path([(0,0,.09),(s*.10,0,.13),(s*.12,0,.24),(s*.05,0,.36)],9),.014,G,5,lambda t:1.2-t),50) for s in(1,-1)]+[N0(tube([(.05*math.sin(i*2.1+j),.05*math.cos(i*1.7+j),.15+i*.11) for i in range(9)],.005,L,4),40,0) for j in(0,2)]; held(F,sw,'.R',tilt=1.2)
    return F,dict(crop=(664,120,800,243),arm='R',armb='L',sat=1.16,val=1.14,gam=.84,keep=lambda p,w,J:np.clip(w[:,HANDI].sum(1)*2,0,1),headuv=1.8)
def ravana2(): # Dashamukha
    F=person('male',1,.32,(.25,.23,.28)); G,R,K=g_('#b0803a',.32,.9),M_('#7a1216',.7),M_('#17141a',.65); S_=M_('#d5d9e2',.34,.5); dhoti(F,K,puff=.60); belt(F,G,.050); buckle(F,G,M_('#ff3a1a',.1,0,.6),s=2.0); frontpanel(F,R,.065,.12,.62); necklace(F,G,.014,.15); pauldron(F,G,1.18,3); jewels(F,G,wl=.24); mukut(F,G,None,halo=False,tall=1.12); longhair(F,M_(HAIR,.6),.24)
    lo=F.body(lambda z,b,v:b.startswith(FACE[:1]+FACE[2:]) and v[1]<F.hd.y+.05); lo['n']=560; lo['hd']=2; lo['proj']=2; lo['low']=1; mukut(F,G,None,halo=False,lo=1,tall=1.1); longhair(F,M_(HAIR,.6),.02,.105,1,180); cape(F,R,.26,.60,1.18,.13)
    o=torus(M_('#ff9a3a',.3,0,.8),None,(0,F.hd.y+.22,F.chin+.12),.62,.008,(math.pi/2,0,0)); F.add(o,'head',260); held(F,sword(S_,G,1.05,.30),'.R',tilt=1.0); o=0
    wp=[lambda:trishul(G,.62),lambda:sword(S_,G,.75,.25),lambda:axe(S_,G),lambda:sword(S_,G,.7,.25),lambda:gada(G,.6),lambda:gada(G,.6),lambda:sword(S_,G,.6,.3),lambda:axe(S_,G),lambda:trishul(G,.5),lambda:bow(G,M_('#e8dcc4',.6),.55),lambda:sword(S_,G,.6,.3),lambda:axe(S_,G)]
    for i,w in enumerate(wp): held(F,w(),'.L' if i%2 else '.R',i,tilt=0)
    round_shield(F,G,g_('#c89a4a'),'.L',-1,.23)
    hs=[(s*(.150*i+.03),.030+.016*i,.016-.006*i*i*.5,.90-.028*i,s*-.09*i) for s in(1,-1) for i in((1,2,3,4,5) if s>0 else (1,2,3,4))]
    return F,dict(heads=hs,arms=fan(6),hold=1,keep=arms_plain,crop=(826,84,946,212),bgt=-1,arm='R',armb='L',sat=1.15,val=1.18,gam=.80,headuv=1.7)
def agni2(): # seven tongues
    F=person('male',1,.15,(.92,.48,.16)); G,O=g_('#c8842a',.3),M_('#a01a14',.7); L=M_('#ffae2a',.5,0,.9); dhoti(F,g_('#d8902a',.5,.3),puff=.55); belt(F,G,.044); buckle(F,G,M_('#ffd23a',.1,0,1),s=1.3); frontpanel(F,O,.055,.10,.60); necklace(F,G,lo=.14); jewels(F,G,wl=.20); garland(F,M_('#c8401a',.6),.013,.12,.10); rr=random.Random(4); y=F.hd.y+.02; c=F.chin
    o=F.piece(('head',),[((0,F.hd.y-.052,F.hd.z+.135),(0,.86,.62))],.014,M_('#5a2a12',.7),smooth=14,n=300); o['pat']=4; longhair(F,M_('#4a2212',.7),.20,.12)
    lo=F.body(lambda z,b,v:b.startswith(FACE[:1]+FACE[2:]) and v[1]<F.hd.y+.07); lo['n']=900; lo['hd']=2; lo['proj']=2; lo['low']=1
    for i in range(70): a=rr.uniform(-.25,3.39); e=rr.uniform(-.3,1.45); p=V((math.cos(a)*math.cos(e)*.080,y+math.sin(a)*math.cos(e)*.09+.005,c+.155+math.sin(e)*.08)); up=.09+.14*max(0,math.sin(e))+rr.uniform(0,.09); F.add(pat(spike(L,p,p+V((math.cos(a)*.07*math.cos(e)+rr.uniform(-.03,.03),math.sin(a)*.07*math.cos(e)+.02,up)),.030,(rr.uniform(-.06,.06),rr.uniform(-.02,.04),.03),n=6,flatk=.7),3),'head',40)
    for i in range(7): # the tongues
        a=(i-3)*.40; q0=V((math.sin(a)*.05,y+.07,c+.02)); d=V((math.sin(a),0,math.cos(a)*.9+.12)); n_=V((d.z,0,-d.x)); LN=.66+.10*(i%2); P=[q0+d*LN*t+n_*(.075*math.sin(t*8.5+i)*min(1,t*2.2))+V((0,.05*math.sin(t*3),0)) for t in np.linspace(0,1,15)]; t_=tube(P,.034,L,8,lambda t:.85+.45*math.sin(t*2.4)-1.25*t**3); pat(F.add(t_,'cape1' if 0 else 'tail',230),3); F.add(tube([p+V((0,-.012,0)) for p in P],.015,M_('#fff0b0',.4,0,1),5,lambda t:1-.95*t**2),'tail',110)
    for sx in(1,-1):
        for j in range(6): z=F.hip-.05-.10*j; x=sx*(.16+.012*j); flames(F,L,[(x,.02+.03*j,z)],'thigh'+('L' if sx>0 else 'R') if j<4 else 'shin'+('L' if sx>0 else 'R'),1.1,rr)
        S='.L' if sx>0 else '.R'; a_,e_,w_=ARM(F,S); [flames(F,L,[a_+(e_-a_)*t+V((sx*.01,.05,.01))],'uarm'+S[1],.45,rr) for t in(.1,.3,.5,.7)]; [flames(F,L,[e_+(w_-e_)*t+V((sx*.01,.04,.01))],'farm'+S[1],.4,rr) for t in(.1,.3,.5)]
    bowl=[N0(cyl(G,None,(0,0,-.34),(0,0,.12),.017,None,0,10),50),N0(ball(G,None,(0,0,-.10),.030),40),N0(lath([(.0,.12),(.05,.125),(.105,.165),(.120,.205),(.112,.21)],G,22),200)]+[N0(spike(L,(math.cos(i*2.4)*.05,math.sin(i*2.4)*.05,.18),(math.cos(i*2.4)*.05+.02,math.sin(i*2.4)*.03,.28+.07*(i%3)),.030,(math.cos(i)*.04,0,.04),n=5),44,3) for i in range(12)]; held(F,bowl,'.R',tilt=0); held(F,[N0(spike(L,(math.cos(i*2.1)*.02,math.sin(i*2.1)*.02,.05),(math.cos(i*2.1)*.03,0,.22+.06*(i%2)),.035,(.02,0,.02),n=5),40,3) for i in range(4)],'.L',tilt=0); cape(F,O,.18,.46,1.0,.12,pic_=0)['pat']=2
    side(lambda sx,S:F.add(pat(tube(smooth_path([(sx*.15,F.yb+.05,F.hip+.02),(sx*.30,F.yb+.10,F.hip-.12),(sx*.42,F.yb+.12,F.hip-.36),(sx*.36,F.yb+.10,F.hip-.60),(sx*.46,F.yb+.12,F.hip-.74)],16),.055,O,6,lambda t:1.0-.75*t),2),'thigh'+S[1],180))
    return F,dict(heads=[(.095,.055,-.004,.96,-1.0)],crop=(810,105,1003,293),bgt=-1,arm='R',armb='R',keep=lambda p,w,J:np.clip(w[:,HANDI].sum(1)*2,0,1),sat=1.12,val=1.08,gam=.88,headuv=1.7)
def ram2(): # Vishnu with Shesha
    F=person('male',.95,.08,(.24,.42,.72)); G,Y=g_('#a07a3e',.34),M_('#1c2a4a',.6); dhoti(F,Y,puff=.60); belt(F,G,.040); buckle(F,G,M_('#2b7fd0',.1),s=1.3); frontpanel(F,Y,.055,.10,.62); necklace(F,G,lo=.13); pauldron(F,G,1.05,3); jewels(F,G,wl=.2); mukut(F,G,None,tall=1.05); longhair(F,M_(HAIR,.6),.22); garland(F,M_('#e8dcd4',.8),.019,-.04,.115); cape(F,M_('#16233f',.7),.19,.42,1.08,.12,pic_=0)['pat']=2; c=F.chin; y=F.hd.y; Sn=M_('#6a5636',.42,.35); Sl=M_('#b89a62',.5,.2)
    for i in range(7): # the hood of Shesha
        a=(i-3)*.36; b=V((math.sin(a)*.06,y+.20,F.nk-.02)); m_=V((math.sin(a)*.24,y+.23,c+.10+math.cos(a)*.16)); e=V((math.sin(a)*.40,y+.10,c+.13+math.cos(a)*.40)); P=smooth_path([b,V((math.sin(a)*.14,y+.24,c-.02)),m_,e+V((0,.05,-.02)),e+V((0,-.05,0))],16); t_=tube(P,.060,Sn,9,lambda t:.8+.55*math.sin(min(1,t*1.1)*2.6)); F.add(pat(t_,7),'chest',330); mid=V(P[10]); w=V((math.cos(a),0,-math.sin(a))); u=V((math.sin(a),0,math.cos(a))); vs=[mid+u*z*.20+w*x*.105*math.cos(z*1.35)+V((0,-.045-.02*(1-x*x),0)) for z in np.linspace(-1,1,9) for x in(-1,-.5,0,.5,1)]; o=flat(vs,[(j*5+k,j*5+k+1,j*5+k+6,j*5+k+5) for j in range(8) for k in range(4)],Sl); o.data.shade_smooth(); mod(o,'SOLIDIFY',thickness=.02); F.add(pat(o,6),'chest',90); F.add(pat(ball(Sn,None,e+V((0,-.055,.005)),.042,(.95,1.35,.72)),7),'chest',120)
        for s in(1,-1): F.add(ball(M_('#ffd23a',.2,0,.9),None,e+V((s*.026,-.088,.012)),.0075),'chest',16)
    held(F,gada(G,1.0),'.R',tilt=1.3); held(F,chakra(G,M_('#ffd84a',.2,0,1),.11,.15),'.R',0,tilt=0); held(F,conch(M_('#f8f2ea',.35)),'.L',1,tilt=0); held(F,lotus(M_('#ff8fb8',.6),M_('#4a8a4a',.7)),'.L',tilt=0); held(F,bow(G,M_('#e8dcc4',.6),.70),'.L',3,tilt=0); held(F,sword(M_('#cfe4ff',.18,.6,.4),G,.80,.05),'.R',2,tilt=0)
    return F,dict(arms=A4,hold=1,keep=arms_plain,crop=(664,112,800,243),bgt=34,arm='R',armb='R',sat=1.12,val=1.14,gam=.85,headuv=1.7)
LMFIX={ # joints the finder missed, read off the sheets: index -> pixel
 'vishnu2':dict(front={11:(288,205),12:(190,200),23:(270,318),24:(210,318),25:(292,372),26:(182,372),27:(310,440),28:(160,440)},back={11:(172,645),12:(290,645),23:(205,765),24:(262,765),25:(186,840),26:(285,840),27:(165,912),28:(298,912)}),
 'hanuman2':dict(back={11:(195,690),12:(335,690),23:(235,790),24:(292,790),25:(224,842),26:(322,830),27:(214,898),28:(338,872)}),
 'durga2':dict(back={11:(172,655),12:(290,655),23:(205,752),24:(260,752),25:(192,835),26:(275,835),27:(172,908),28:(285,912)}),
 'ram2':dict(back={11:(150,655),12:(262,655),23:(182,762),24:(232,762),25:(180,850),26:(238,850),27:(176,925),28:(240,925)}),
 'ravana2':dict(front={11:(338,238),12:(190,238),13:(395,325),14:(148,330),15:(428,408),16:(122,405),23:(300,372),24:(232,372),25:(345,530),26:(188,530),27:(392,672),28:(165,672)},back={11:(205,905),12:(345,905),13:(170,960),14:(380,960),15:(150,1010),16:(400,1010),23:(248,1000),24:(302,1000),25:(236,1080),26:(315,1080),27:(224,1150),28:(326,1150)}),
 'agni2':dict(front={11:(308,228),12:(205,228),13:(350,285),14:(168,285),15:(385,330),16:(135,325),23:(285,372),24:(228,372),25:(285,480),26:(228,480),27:(282,585),28:(232,585)},back={11:(205,892),12:(305,892),13:(162,950),14:(348,950),15:(125,1005),16:(388,1000),23:(226,985),24:(284,985),25:(220,1062),26:(290,1062),27:(228,1138),28:(284,1138)})}
for n_,f_ in LMFIX.items():
    for k_,q_ in f_.items(): [LM[n_][k_].__setitem__(i,list(map(float,v))) for i,v in q_.items()]
FORMS='vishnu2 shiva2 hanuman2 durga2 ganesha2 karna2 indra2 ravana2 agni2 ram2'.split()
if __name__=='__main__':
    for nme in(sys.argv[2:] or FORMS):
        reset(); PAL.clear()
        try: F,c=globals()[nme](); c.pop('keep',None) if c.get('keep') is None else 0; c={'paint':.60,'q':.74,**c}; finish(F,nme,sys.argv[1],c)
        except Exception: print('FAIL',nme); traceback.print_exc()
