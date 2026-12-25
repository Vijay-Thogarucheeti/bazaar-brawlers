"""python3 gods.py OUT [name...]  builds the ten playable figures and the asura bosses"""
import sys; OUT=sys.argv[1]; from godkit import *
import traceback
GOLD=('#c08a2e',.34,.85); 
def g_(h='#c08a2e',r=.34,m=.85): return M_(h,r,m)
def pat(o,k): o['pat']=k; return o
def pic(o,k=1): o['proj']=k; return o
def tube(pts,r,m,seg=7,taper=None):
    pts=[V(p) for p in pts]; vs=[];fs=[]; n=len(pts); up=None
    for i,p in enumerate(pts):
        d=(pts[min(n-1,i+1)]-pts[max(0,i-1)]).normalized(); up=(up-d*up.dot(d)).normalized() if up else d.orthogonal().normalized(); w=d.cross(up); q=r*(taper(i/(n-1)) if taper else 1)
        for j in range(seg): a=6.2832*j/seg; vs.append(p+up*math.cos(a)*q+w*math.sin(a)*q)
    for i in range(n-1):
        for j in range(seg): fs.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    fs+=[tuple(range(seg-1,-1,-1)),tuple(range((n-1)*seg,n*seg))]; o=flat(vs,fs,m); o.data.shade_smooth(); return o
def smooth_path(P,n=24):
    from scipy.interpolate import make_interp_spline
    P=np.array(P,float); t=np.linspace(0,1,len(P)); return make_interp_spline(t,P,k=min(3,len(P)-1))(np.linspace(0,1,n)).tolist()
def person(sex,mus,heavy,sk,skin_='young_asian_male',faces=(),clothed=True,keepz=None,feet=True,eth=IND0 if 'IND0' in globals() else {'asian':.4,'caucasian':.6}):
    F=Hero.__new__(Hero); F.tint=(1,1,1); F.sknm=skin_; F.skc=sk; Human.__init__(F,sex,'young',eth,mus,heavy,1,(0,0,0),0,skin_,(1,1,1),None,(.3,.25,.22),'eyebrow008','brown',faces)
    for o in list(D.objects):
        if o.type=='MESH' and any(q.type=='TEX_IMAGE' and q.image and ('brow' in q.image.filepath or 'lash' in q.image.filepath) for m in o.data.materials if m for q in m.node_tree.nodes): D.objects.remove(o)
    for o in D.objects:
        if o.type=='MESH': o['hd']=3; o['proj']=2; o['n']=500
    H=F.H; F.hip=H['upperleg01.L'].z; F.nk=H['neck01'].z; F.yb=H['spine03'].y; F.hd=V(H['head']); F.knee=H['lowerleg01.L'].z; F.ank=H['foot.L'].z
    jw=[F.v[i] for i in F.used if F.dom.get(i,'').startswith(('jaw','oris','lev','ris'))]; F.chin=min(q[2] for q in jw if q[1]<F.hd.y-.04); F.fy=min(q[1] for q in jw)
    h=F.body(lambda z,b,v:b.startswith(FACE[:1]+FACE[2:]) or (b.startswith('neck') and z>F.nk+.02)); h['n']=5200; h['hd']=1; h['proj']=2; F.face=h
    lim=F.hip-.06 if clothed else -1
    b=F.body(lambda z,b,v:not b.startswith(FACE[:1]+FACE[2:]) and (b.startswith(('neck','spine','clav','should','breast','upperarm','lowerarm')+HANDS+(('foot','toe') if feet else ())) or (b.startswith(('lowerleg','upperleg','pelvis')) and (z<(keepz or 0.0)))) or (b.startswith('pelvis') and z>F.hip+.02)); b['n']=9500; F.sk=b; return F
def ring_on(F,a,b,t,w,off,m,pref,n=150,pt=1,lo=0):
    a,b=V(a),V(b); d=(b-a).normalized(); p=a+(b-a)*t; o=F.piece(pref,[(p-d*w,d),(p+d*w,-d)],off,m,smooth=6,thick=.006,n=n); o['pat']=pt; o['proj']=0; o['low']=lo; return o
def jewels(F,m,arm=True,wrist=True,ank=True,wl=.11):
    H=F.H
    def f(sx,S):
        a,e,w=ARM(F,S)
        if arm: ring_on(F,a,e,.52,.020,.012,m,('upperarm',),lo=2)
        if wrist: ring_on(F,e,w,.86-wl,wl*.25+.012,.010,m,('lowerarm','wrist'),220,lo=2); ring_on(F,e,w,.93,.008,.017,m,('lowerarm','wrist'),100,lo=2)
        if ank: k,an=V(H['lowerleg01'+S]),V(H['foot'+S]); ring_on(F,k,an,.90,.014,.012,m,('lowerleg','foot'),130)
    side(f)
def belt(F,m,w=.030,z=.075,off=.030): o=F.piece(('pelvis','spine','upperleg01'),[((0,0,F.hip+z-w),(0,0,1)),((0,0,F.hip+z+w),(0,0,-1))],off,m,smooth=12,n=420); o['proj']=1; return o
def buckle(F,m,gem,z=.075,s=1):
    y=min(F.v[i][1] for i in F.used if abs(F.v[i][2]-F.hip-z)<.02 and abs(F.v[i][0])<.05)-.038; F.add(pat(ball(m,None,(0,y,F.hip+z),.045*s,(1.15,.35,1)),1),'hips',120); F.add(ball(gem,None,(0,y-.014,F.hip+z),.017*s,(1,.6,1)),'hips',60)
def dhoti(F,m,zb=None,puff=.35,off=.020,top=.075,n=3200,pic_=1,pinch=1):
    zb=zb or F.ank+.05; hz=F.hip+top; o=F.piece(LEG,[((0,0,zb),(0,0,1)),((0,0,hz),(0,0,-1))],off,m,smooth=16,n=n); H=F.H
    for v in o.data.vertices:
        z=v.co.z; sx=1 if v.co.x>0 else -1; S='.L' if sx>0 else '.R'; k,h,a=V(H['lowerleg01'+S]),V(H['upperleg01'+S]),V(H['foot'+S]); t=(z-k.z); c=k+(h-k)*(t/(h.z-k.z)) if t>0 else k+(a-k)*(t/(a.z-k.z)); u=max(0,min(1,(hz-z)/(hz-zb))); p=puff*(math.sin(min(1,u*1.12)*math.pi)**.8 if pinch else u**1.3); fold=.006*math.sin(z*70+math.atan2(v.co.y-c.y,v.co.x-c.x)*3)*min(1,u*4); r=V((v.co.x-c.x,v.co.y-c.y,0)); 
        if u<.12: continue
        r2=r*(1+p)+(r.normalized()*fold if r.length>1e-4 else r); nx=c.x+r2.x; 
        if nx*sx<0: nx=0
        v.co=V((nx,c.y+r2.y,z))
    o['proj']=pic_; o['pat']=0 if pic_ else 2; return o
def frontpanel(F,m,w0=.055,w1=.10,ln=.62,y0=None,x=0,rows=12,cols=8,pic_=1,ws='hips:.4,thighL:.3,thighR:.3',back=0,wave=.012):
    y0=y0 if y0 is not None else min(F.v[i][1] for i in F.used if abs(F.v[i][2]-F.hip)<.03 and abs(F.v[i][0])<.05)-.045; vs=[];fs=[]; z0=F.hip+.05
    for i in range(rows+1):
        t=i/rows
        for j in range(cols+1): u=j/cols*2-1; w=w0+(w1-w0)*t; vs.append((x+u*w,y0-(-.03 if back else .03)*math.sin(t*2.2)+wave*math.sin(u*8)*t+.03*u*u*(1 if not back else -1),z0-ln*t+.05*abs(u)*t))
    for i in range(rows):
        for j in range(cols): k=i*(cols+1)+j; fs.append((k,k+1,k+cols+2,k+cols+1))
    o=flat(vs,fs,m); o.data.shade_smooth(); mod(o,'SOLIDIFY',thickness=.008); o['ws']=ws; o['n']=420; o['proj']=pic_; return o
def cape(F,m,w0=.17,w1=.34,ln=1.05,y=.10,pic_=1,edge=None): o=sheet(F,m,(0,F.yb+y,F.nk-.02),w0,w1,ln,cols=14,rows=16,edge=edge); o['proj']=pic_; o['n']=900; return o
def chestplate(F,m,z0=.30,off=.016,n=1500,smooth=14): o=F.piece(TOR0,[((0,0,F.hip+z0),(0,0,1)),((0,0,F.nk-.0),(0,-.15,-1))],off,m,smooth=smooth,n=n); o['proj']=1; return o
def necklace(F,m,off=.012,lo=.10): o=F.piece(TOR0,[((0,0,F.nk-lo),(0,.55,1)),((0,0,F.nk+.022),(0,-.3,-1))],off,m,smooth=5,n=500); o['proj']=1; return o
def garland(F,m,r=.021,z1=.02,w=.13):
    def yf(x,z): return min(F.v[i][1] for i in F.used if abs(F.v[i][2]-z)<.03 and abs(F.v[i][0]-x)<.04)-.030
    P=[]
    for i in range(23):
        t=i/22*2-1; x=w*math.copysign(abs(math.sin(t*1.57))**.8,t); z=F.nk-.015-(1-abs(t)**2.4)*(F.nk-F.hip-z1); P.append((x*(1 if abs(t)>.3 else abs(t)/.3*.92+.08*0),yf(x*.8,z) if abs(t)<.92 else F.yb-.02,z))
    o=tube(smooth_path(P,40),r,m,8); o['ws']='chest:.6,spine:.3,hips:.1'; o['n']=640; o['proj']=1; return o
def pauldron(F,m,s=1.0,tiers=2):
    s*=.80
    def f(sx,S):
        p=V(F.H['upperarm01'+S])
        for i in range(tiers): o=lath([(.012,.105),(.055,.098),(.100,.062),(.122,.010),(.128,-.012),(.122,-.016)],m,22,p+V((sx*(-.010+.036*i),0,.002-.040*i)),(0,sx*(.62+.22*i),0),sc=(s,s*1.08,s*(1-.12*i))); pat(F.add(o,'clav'+S[1],320),1); o['ws']=f"clav{S[1]}:.65,uarm{S[1]}:.35"
    side(f)
def mukut(F,m,gem,halo=True,tall=1.0,wide=1.0,lo=0,ear=True,hood=0):
    """the golden crown with its round halo"""
    c=F.chin; y=F.hd.y+.015; add_=lambda o,n,hd=2,p=2,pt=1:(F.add(o,'head',n),o.__setitem__('proj',p),o.__setitem__('pat',pt),o.__setitem__('low',lo),o)[-1]; W=wide; T=tall; k=.3 if lo else 1; sg=14 if lo else 34
    add_(lath([(.093*W,.170),(.101*W,.176),(.104*W,.200),(.101*W,.222),(.100*W,.245),(.088*W,.272*T),(.062*W,.298*T),(.034*W,.312*T),(.030*W,.320*T),(.040*W,.330*T),(.026*W,.344*T),(.010*W,.360*T),(.002,.392*T)],m,sg,(0,y,c),(-.10,0,0),sc=(1,1.12,1)),int(1300*k))
    fr=[(-.088,.176),(-.060,.196),(-.045,.232),(-.022,.262),(0,.292),(.022,.262),(.045,.232),(.060,.196),(.088,.176),(.045,.164),(0,.158),(-.045,.164)]; vs=[]; 
    for off in(0,-.010): vs+=[(x*W,y-math.sqrt(max(0,.0135*W*W-x*x*W*W))*1.10+off-.004,c+z) for x,z in fr]
    n=len(fr); add_(flat(vs,[tuple(range(n,2*n)),*[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]],m),60)
    if halo:
        R=.150*W; cz=c+.212; vs=[];fs=[]; N=30 if lo else 72
        for a in range(N): q=6.2832*a/N; rr=R*(1.0+(.045 if a%2 else 0)); [vs.append((r*math.cos(q),y+.040+d,cz+r*math.sin(q))) for r,d in((R*.62,0),(rr,0),(rr,.012),(R*.62,.012))]
        for a in range(N):
            b=(a+1)%N
            for j in range(4): fs.append((a*4+j,b*4+j,b*4+(j+1)%4,a*4+(j+1)%4))
        add_(flat(vs,fs,m),int(560*k)+60)['halo']=1
    if ear and not lo:
        for sx in(1,-1): add_(spike(m,(sx*.092,y+.0,c+.165),(sx*.135,y+.03,c+.265),.024,(sx*.02,0,0),flatk=.5),60); add_(ball(m,None,(sx*.083,y+.005,c+.035),.015,(1,1,1.5)),60); add_(ball(m,None,(sx*.083,y+.005,c+.007),.008),40)
def longhair(F,m,ln=.34,w=.105,lo=0,n=1100,p=0):
    """wavy hair falling behind the ears and down the back"""
    y=F.hd.y+.02; c=F.chin; vs=[];fs=[]; R=8 if lo else 18; N=14 if lo else 30
    for i in range(R+1):
        t=i/R; z=c+.215-(ln+.215)*t; wd=(.086+.034*math.sin(min(1,t*1.5)*1.57))*(1 if t<.75 else 1-.55*((t-.75)/.25)**1.5)*w/.105; dp=.095+.02*math.sin(t*3)
        for j in range(N+1): a=-.42+(math.pi+.84)*j/N; wob=1+.07*math.sin(j*2.1+t*9)*min(1,t*2.5); vs.append((math.cos(a)*wd*wob,y+(.02+.03*t)+math.sin(a)*dp*wob*(1 if math.sin(a)>0 else .55),z))
    for i in range(R):
        for j in range(N): k=i*(N+1)+j; fs.append((k,k+1,k+N+2,k+N+1))
    o=flat(vs,fs,m); o.data.shade_smooth(); mod(o,'SOLIDIFY',thickness=.014,offset=1); 
    o['ws']='head:1' if lo else 'head:.45,tail:.2,neck:.35'; o['n']=n; o['proj']=p; o['pat']=4; o['low']=lo; return o
def grip(F,S,k=.072): e,w=ARM(F,S)[1:]; d=(w-e).normalized(); return w+d*k,d
def held(F,objs,S,x=None,tilt=0.5):
    """objs are built along +Z with the grip at the origin; stands them in the fist"""
    p,d=grip(F,S); sx=1 if S=='.L' else -1; ax=(V((0,-1,0))+d*tilt+(V((sx*.7,0,.7))*(.62 if sx<0 else .30) if tilt==0 and x is None else V((0,0,0)))).normalized(); q=ax.to_track_quat('Z','Y').to_matrix(); xx=-d; yy=ax.cross(xx).normalized(); xx=yy.cross(ax).normalized(); from mathutils import Matrix as Mx; R=Mx((xx,yy,ax)).transposed()
    for o in objs:
        me=o.data; me.transform(o.matrix_basis); o.matrix_basis.identity(); me.transform(R.to_4x4()); me.transform(Mx.Translation(p)); F.add(o,'hand'+S[1],o.get('n0',300)); 
        if x is not None: o['x']=x
def N0(o,n,pt=1): o['n0']=n; o['pat']=pt; return o
def gada(m,s=1.0): return [N0(cyl(m,None,(0,0,-.16*s),(0,0,.52*s),.018*s,None,0,12),60),N0(lath([(.0,-.02),(.035,0),(.10,.045),(.138,.11),(.146,.17),(.138,.23),(.10,.295),(.05,.33),(.055,.345),(.02,.375),(.0,.42)],m,20,(0,0,.46*s),sc=(s,s,s),fn=lambda p,q,a:(p[0]*(1+.045*math.cos(a*10)),p[1]*(1+.045*math.cos(a*10)),p[2])),900),N0(torus(m,None,(0,0,.63*s),.150*s,.012*s),160),N0(ball(m,None,(0,0,-.17*s),.032*s),60),N0(torus(m,None,(0,0,.43*s),.030*s,.012*s),80)]
def trishul(m,L=1.0,wood=None,s=1.0):
    w=wood or m; T=.80*L; r=[N0(cyl(w,None,(0,0,-.75*L),(0,0,T),.014,None,0,10),60,1 if w is m else 2),N0(lath([(.0,0),(.03,.02),(.035,.05),(.016,.09)],m,12,(0,0,T-.03)),90),N0(spike(m,(0,0,T),(0,0,T+.36*s),.030,seg=4,flatk=.5),60)]
    for sx in(1,-1): r+=[N0(tube(smooth_path([(0,0,T+.03),(sx*.09*s,0,T+.02),(sx*.125*s,0,T+.10*s),(sx*.105*s,0,T+.20*s),(sx*.125*s,0,T+.31*s)],14),.016,m,6,lambda t:1.1-t*.95),110)]
    return r
def bow(m,m2,s=1.0):
    P=smooth_path([(-.16,0,.74),(-.085,0,.70),(-.07,0,.60),(.03,0,.36),(.045,0,.16),(0,0,0),(.045,0,-.16),(.03,0,-.36),(-.07,0,-.60),(-.085,0,-.70),(-.16,0,-.74)],46); P=[(-x*s,y,z*s) for x,y,z in P]; return [N0(tube(P,.017,m,7,lambda t:.55+.65*math.sin(t*math.pi)),520),N0(tube([(.092*s,0,.69*s),(.092*s,0,-.69*s)],.0028,m2,4),16),*[N0(torus(m,None,(-.040*s,0,z*s),.020,.007),60) for z in(.2,-.2)]]
def quiver(F,m,shaft,tip): # on the right shoulder blade, slanted
    a,b=V((.09,F.yb+.17,F.hip+.12)),V((-.13,F.yb+.17,F.nk+.05)); d=(b-a).normalized(); F.add(pat(cyl(m,None,a,b,.050,.062,0,14),1),'chest',160); rr=random.Random(3)
    for i in range(9): o=V((rr.uniform(-.036,.036),rr.uniform(-.036,.036),0)); F.add(cyl(shaft,None,b+o-d*.05,b+o+d*rr.uniform(.12,.19),.004,None,0,5),'chest',12); e=b+o+d*.15; F.add(spike(tip,e-d*.05,e+d*.06,.018,seg=4,n=3,flatk=.3),'chest',14)
def sword(m,h,L=.80,cur=.16): 
    n=12; vs=[]
    for i in range(n+1): t=i/n; b=cur*t*t; w=(.030+.012*math.sin(t*2.6))*(1 if t<.85 else (1-t)/.15+.02); vs+=[(b-w,0,.09+L*t),(b,.006,.09+L*t),(b+w,0,.09+L*t),(b,-.006,.09+L*t)]
    fs=[(i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j) for i in range(n) for j in range(4)]; return [N0(flat(vs,fs,m),100,0),N0(cyl(h,None,(0,0,-.09),(0,0,.09),.015,None,0,8),40),N0(cube(h,None,(0,0,.088),(.13,.035,.022),bev=0),12),N0(ball(h,None,(0,0,-.10),.024),40)]
def axe(m,h):
    vs=[(0,.008,.40),(.055,.006,.47),(.17,0,.545),(.205,0,.46),(.205,0,.36),(.17,0,.275),(.055,.006,.35)]; v2=[(x,-y,z) for x,y,z in vs]; n=len(vs); return [N0(cyl(h,None,(0,0,-.20),(0,0,.52),.014,None,0,8),40),N0(flat(vs+v2,[tuple(range(n)),tuple(range(2*n-1,n-1,-1)),*[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]],m),60,0),N0(spike(h,(0,0,.50),(0,0,.62),.02),40)]
def lotus(m,m2): r=[N0(cyl(m2,None,(0,0,-.16),(0,0,.10),.007,None,0,6),16,0)]; return r+[N0(spike(m,(0,0,.09),(math.cos(a*.785+k*.4)*.075*(1.1-k*.35),math.sin(a*.785+k*.4)*.075*(1.1-k*.35),.17+.035*k),.028,(0,0,.02),seg=5,n=3,flatk=.4),16,0) for k in range(2) for a in range(8)]
def conch(m): return [N0(lath([(.0,-.02),(.022,.02),(.052,.07),(.060,.10),(.048,.135),(.030,.155),(.018,.175),(.0,.20)],m,14,(0,0,0),fn=lambda p,q,a:(p[0]*(1+.1*math.sin(a+p[2]*60)),p[1]*(1+.1*math.sin(a+p[2]*60)),p[2])),240,0)]
def chakra(m,g,r=.115,z=.20): return [N0(torus(m,None,(0,0,z),r,.012,(math.pi/2,0,0)),260),N0(torus(g,None,(0,0,z),r*1.18,.006,(math.pi/2,0,0)),160,0),N0(ball(m,None,(0,0,z),.026,(1,.5,1)),60),*[N0(cyl(m,None,(0,0,z),(math.cos(i*.785)*r,0,z+math.sin(i*.785)*r),.006,None,0,5),10) for i in range(8)]]
def vajra(m,g): r=[N0(cyl(m,None,(0,0,-.10),(0,0,.10),.017,None,0,10),50),N0(ball(m,None,(0,0,0),.032),70)]; return r+[N0(tube(smooth_path([(0,0,s*.10),(math.cos(a)*.062,math.sin(a)*.062,s*.17),(math.cos(a)*.055,math.sin(a)*.055,s*.26),(0,0,s*.36)],9),.011,m,5,lambda t:1.2-t),50) for s in(1,-1) for a in(0,1.57,3.14,4.71)]+[N0(spike(g,(0,0,s*.10),(0,0,s*.42),.016),40,0) for s in(1,-1)]
IND0={'asian':.4,'caucasian':.6}
HAIR='#1d1410'
def hanuman():
    F=person('male',1,.30,(.86,.56,.36),faces=[('head/head-square',.4)],keepz=2); G,R=g_(),M_('#b8161c',.6); T=M_('#c98a5a',.75); dhoti(F,R,F.knee+.10,.42,pinch=0,n=1800); belt(F,G,.026); buckle(F,G,M_('#2b7fd0',.1)); frontpanel(F,R,.05,.085,.62); jewels(F,G); necklace(F,G); mukut(F,G,None,halo=False,tall=.97,wide=1.05); longhair(F,M_(HAIR,.6),.24,.118)
    cape(F,R,.075,.15,.92,.09,pic_=0)['pat']=2; held(F,gada(G,.92),'.R',tilt=1.5); F.add(tube(smooth_path([(0,F.yb+.10,F.hip+.02),(.06,F.yb+.26,F.hip-.10),(.22,F.yb+.38,F.hip-.10),(.40,F.yb+.36,F.hip+.12),(.42,F.yb+.28,F.hip+.40),(.32,F.yb+.24,F.hip+.60),(.40,F.yb+.26,F.hip+.74)],34),.026,T,8,lambda t:1.05-.45*t),'hips',420); F.add(ball(M_('#3a2416',.8),None,(.415,F.yb+.265,F.hip+.75),.036,(1,1,1.6)),'hips',60)
    return F,dict(top=55,sat=1.05)
def ravana():
    F=person('male',1,.25,(.40,.36,.43)); G,K,S=g_('#b5832c'),M_('#17141a',.65),M_('#d5d9e2',.18,.9); dhoti(F,K,puff=.55); belt(F,G,.045); buckle(F,G,M_('#a01818',.1),s=1.3); frontpanel(F,G,.05,.09,.55); chestplate(F,G,.17); pauldron(F,G,1.12,3); jewels(F,G,wl=.2); mukut(F,G,None); longhair(F,M_(HAIR,.6),.20)
    lo=F.body(lambda z,b,v:b.startswith(FACE[:1]+FACE[2:]) and v[1]<F.hd.y+.05); lo['n']=620; lo['hd']=2; lo['proj']=2; lo['low']=1; mukut(F,G,None,halo=False,lo=1); longhair(F,M_(HAIR,.6),.02,.105,1,220)
    cape(F,K,.21,.42,1.12,.11); held(F,sword(S,G,.95,.20),'.R'); held(F,gada(G,.8),'.R',0,tilt=0); held(F,axe(S,G),'.L',1,tilt=0); held(F,sword(S,G,.7,.16),'.R',2,tilt=0); held(F,trishul(G,.6),'.L',3,tilt=0)
    o=lath([(.0,.05),(.05,.045),(.12,.03),(.20,.0),(.21,-.005)],G,26); 
    p,d=grip(F,'.L',.0); o.location=p+V((.05,-.02,.0)); o.rotation_euler=(0,1.0,0); pat(F.add(o,'farmL',420),1); F.add(ball(G,None,p+V((.095,-.02,.03)),.035),'farmL',60)
    hs=[(s*(.150*i+.03),.030+.018*i,.012-.004*i*i,.88-.03*i,s*-.10*i) for s in(1,-1) for i in((1,2,3,4,5) if s>0 else (1,2,3,4))]
    return F,dict(top=41.6,heads=hs,arm='R',armb='L',back={11:(590,152),12:(657,152),23:(603,232),24:(645,232),25:(600,285),26:(648,285),27:(598,340),28:(652,340)},arms=[('R',(-.95,.1,.28),(-.55,-.35,.75)),('L',(.95,.1,.28),(.55,-.35,.75)),('R',(-.98,.1,-.15),(-.85,-.45,.25)),('L',(.98,.1,-.15),(.85,-.45,.25))],hold=1,bgt=-1,gam=.82,val=1.10)
def karna():
    F=person('male',.9,.1,(.72,.45,.30)); G,W=g_('#c07a3e',.36),M_('#5e1a2e',.75); dhoti(F,W,puff=.62); belt(F,G,.032); buckle(F,G,M_('#c02020',.1),s=1.2); frontpanel(F,W,.055,.10,.60); chestplate(F,G,.20); pauldron(F,G,1.0,2); jewels(F,G,wl=.22); mukut(F,G,None); longhair(F,M_(HAIR,.6),.16); cape(F,W,.18,.46,1.10,.12); quiver(F,G,M_('#7a4a2a',.7),M_('#e8d8c0',.6)); held(F,bow(G,M_('#f2e4c8',.6)),'.L',tilt=0); return F,dict(top=43,ring=(45.2,97),arm='R',armb='L')
def indra():
    F=person('male',1,.1,(.86,.62,.30)); G,W=g_('#c4902f'),M_('#a7a3a4',.6); dhoti(F,W,puff=.5); belt(F,G,.036); buckle(F,G,M_('#3f8fe0',.1),s=1.2); frontpanel(F,W,.05,.09,.62); necklace(F,G); pauldron(F,G,1.02,2); jewels(F,G,wl=.18); mukut(F,G,None); longhair(F,M_(HAIR,.6),.16); garland(F,M_('#e8e4da',.4),.012,.20,.10); cape(F,W,.18,.36,1.05,.11); held(F,vajra(G,M_('#a8e4ff',.3,0,1)),'.R'); return F,dict(top=41,arm='R',armb='L')
def ram():
    F=person('male',.8,0,(.46,.58,.82)); G,O=g_(),M_('#e8861a',.7); dhoti(F,O,puff=.60); belt(F,G,.028); buckle(F,G,M_('#c02020',.1)); frontpanel(F,O,.055,.10,.64); necklace(F,G); jewels(F,G); mukut(F,G,None); longhair(F,M_(HAIR,.6),.16); garland(F,M_('#f4efe2',.8),.020,.0,.12); cape(F,O,.13,.24,.98,.11); quiver(F,g_('#3d6a9a',.4,.4),M_('#8a5a2e',.7),M_('#7fb0e0',.6)); held(F,bow(g_('#4a74b8',.35,.5),M_('#f2e4c8',.6)),'.L',tilt=0); return F,dict(top=41,leg='L',arm='R',armb='L')
def agni():
    F=person('male',1,.15,(.82,.42,.18)); G,O=g_('#c8742a'),M_('#c8431a',.7); L=M_('#ffb52e',.5,0,.75); dhoti(F,O,puff=.55); belt(F,G,.036); buckle(F,G,M_('#ffd23a',.1,0,1)); frontpanel(F,O,.055,.10,.60); necklace(F,G,lo=.12); pauldron(F,G,.98,2); jewels(F,G,wl=.18); rr=random.Random(4); y=F.hd.y+.02; c=F.chin
    F.piece(('head',),[((0,F.hd.y-.052,F.hd.z+.135),(0,.86,.62))],.014,L,smooth=14,n=300)['pat']=3
    for i in range(74):
        a=rr.uniform(-.25,3.39); e=rr.uniform(-.55,1.45); p=V((math.cos(a)*math.cos(e)*.078,y+math.sin(a)*math.cos(e)*.088+.005,c+.155+math.sin(e)*.078)); up=.06+.09*max(0,math.sin(e))+rr.uniform(0,.07); s=spike(L,p,p+V((math.cos(a)*.06*math.cos(e)+rr.uniform(-.02,.02),math.sin(a)*.07*math.cos(e)+.02,up if e>-.1 else .02-.14*rr.random())),.030,(rr.uniform(-.05,.05),rr.uniform(-.02,.04),.02),n=6,flatk=.7); pat(F.add(s,'head',46),3)
    side(lambda sx,S:[pat(F.add(spike(L,V(F.H['upperarm01'+S])+V((sx*.05*i,.02*i,.08)),V(F.H['upperarm01'+S])+V((sx*(.05+.05*i),.03,.19-.03*i)),.030,(sx*.03,0,0),n=5),'clav'+S[1],40),3) for i in range(3)])
    F.add(spike(G,(0,F.fy+.035,c+.158),(0,F.fy+.03,c+.235),.022,seg=4,flatk=.4),'head',40)
    W=M_('#4a2c1c',.7); fl=[N0(cyl(W,None,(0,0,-.75),(0,0,.72),.014,None,0,10),40,2),N0(spike(G,(0,0,.70),(0,0,1.05),.055,seg=4,flatk=.35),60)]+[N0(spike(L,(0,0,.74+.03*k),(math.cos(k*2.4)*.10,math.sin(k*2.4)*.10,1.0+.05*k),.034,(math.cos(k)*.04,math.sin(k)*.04,.05),n=5),44,3) for k in range(8)]; held(F,fl,'.R',tilt=0); cape(F,O,.15,.30,.95,.11,pic_=0)['pat']=2
    return F,dict(arm='R',armb='R',back={11:(586,150),12:(652,150),23:(598,225),24:(640,225),25:(592,275),26:(645,275),27:(590,335),28:(650,335),14:(668,190),16:(676,228),13:(570,190),15:(562,228)},sat=1.12)
def ganesha():
    F=person('male',.35,.75,(.83,.42,.38)); G,C_,R=g_(),M_('#ddd2ba',.8),M_('#d86a62',.7); dhoti(F,C_,puff=.50); belt(F,G,.040); buckle(F,G,M_('#c02020',.1),s=1.2); frontpanel(F,C_,.055,.10,.60); necklace(F,G,lo=.13); pauldron(F,g_('#b9c0c8',.3,.8),.95,2); jewels(F,G); mukut(F,G,None,wide=1.12); D.objects.remove(F.face); c=F.chin; y=F.hd.y
    for o in [o for o in D.objects if o.get('hd')==3]: D.objects.remove(o)
    longhair(F,M_(HAIR,.6),.12,.128); h=ball(R,None,(0,y+.0,c+.115),.125,(1.02,1.05,1.12)); h['hd']=2; F.add(h,'head',900); h['proj']=2
    T=smooth_path([(0,y-.085,c+.13),(0,y-.155,c+.075),(0,y-.185,c+.0),(0,y-.185,c-.085),(.01,y-.19,c-.165),(.045,y-.215,c-.215),(.085,y-.235,c-.205)],26); o=tube(T,.062,R,14,lambda t:1-.62*t+.035*math.sin(t*75)); F.add(o,'head',900); o['proj']=2; o['ws']='head:.75,neck:.25'
    for sx in(1,-1):
        N=16; vs=[(sx*.10,y+.02,c+.12)]; 
        for i in range(N+1): a=1.95-3.5*i/N; r=.108*(1+.08*math.sin(i*1.3))*(1.0 if a>-.6 else .82); vs.append((sx*(.105+max(-.2,math.cos(a))*r*.92),y+.045+.03*math.sin(i*.9),c+.092+math.sin(a)*r*1.05))
        o=flat(vs,[(0,i+1,i+2) for i in range(N)],R); mod(o,'SOLIDIFY',thickness=.016); F.add(o,'head',120); o['proj']=2
        o=spike(M_('#f6eed8',.3),(sx*.066,y-.10,c+.045),(sx*.10,y-.20,c-.01 if sx>0 else c+.012),.021,(0,-.02,.02)); F.add(o,'head',60)
        for r,m in((.0165,M_('#fff6ea',.15)),(.0105,M_('#1a0f0c',.1))): F.add(ball(m,None,(sx*.050,y-.115-(.0165-r)*1.25,c+.147),r,(1.25,.8,.85)),'head',60)
    cape(F,C_,.16,.32,1.0,.13); held(F,axe(M_('#cfd8e2',.18,.9),G),'.R'); held(F,axe(M_('#cfd8e2',.18,.9),G),'.R',0,tilt=0); held(F,lotus(M_('#ff7fa8',.6),M_('#4a8a4a',.7)),'.L',1,tilt=0); p,d=grip(F,'.L',.10); F.add(pat(lath([(.0,0),(.05,.005),(.075,.035),(.078,.045)],G,16,p+V((.02,-.02,.03))),1),'handL',120); [F.add(ball(M_('#f3dfae',.7),None,p+V((.02+math.cos(i*2.1)*.03*(i>0),-.02+math.sin(i*2.1)*.03*(i>0),.075+.025*(i==3))),.027,(1,1,1.2)),'handL',50) for i in range(4)]
    return F,dict(top=41.6,ring=(43.7,92),fit=0,headmap=(325,0,F.chin-F.hd.z+.147,808,130.6),hy=.10,arm='R',armb='R',arms=[('R',(-.80,.12,-.15),(-.35,-.45,.90)),('L',(.80,.12,-.15),(.35,-.45,.90))],hold=1,headuv=1.6)
def durga():
    F=person('female',.55,.1,(.88,.60,.42),'young_asian_female',eth={'asian':.5,'caucasian':.5}); G,R,Gn=g_(),M_('#b51f22',.65),M_('#1f6b4a',.6); o=F.piece(TOR0+('upperarm',),[((0,0,F.hip+.29),(0,0,1)),((0,0,F.nk-.035),(0,-.3,-1)),((.255,0,0),(-1,0,-.6)),((-.255,0,0),(1,0,-.6))],.012,Gn,smooth=6,n=1300); o['proj']=1; dhoti(F,R,puff=.60,n=3400); 
    q=lambda p,q_,a:(p[0],p[1],p[2]); o=lath([(.150,F.hip+.09),(.195,F.hip-.05),(.215,F.hip-.30),(.205,F.hip-.55),(.215,F.hip-.74)],R,34,(0,.012,0),sc=(1.0,.80,1),fn=lambda p,q_,a:(p[0]*(1+.03*math.sin(a*14)),p[1]*(1+.03*math.sin(a*14)),p[2])); o['ws']='hips:.34,thighL:.33,thighR:.33'; o['n']=1000; o['proj']=1
    belt(F,G,.034); buckle(F,G,M_('#c02020',.1)); frontpanel(F,Gn,.05,.08,.50); necklace(F,G); jewels(F,G,wl=.14); mukut(F,G,None,wide=.98); longhair(F,M_('#1d1210',.55),.42,.125); garland(F,M_('#f4efe2',.8),.014,.12,.09); cape(F,R,.14,.30,1.0,.13)
    S=M_('#dfe6ee',.15,.9); held(F,trishul(G,.95),'.R',tilt=0); held(F,sword(S,G,.72,.16),'.R',0,tilt=0); held(F,gada(G,.62),'.L',1,tilt=0); held(F,chakra(G,M_('#ffd23a',.2,0,1),.085,.13),'.R',2,tilt=0); held(F,lotus(M_('#ff6fae',.6),M_('#4a8a4a',.7)),'.L',3,tilt=0); held(F,bow(G,M_('#f2e4c8',.6),.55),'.L',4,tilt=0); held(F,conch(M_('#f8f2ea',.35)),'.R',5,tilt=0)
    return F,dict(top=43,ring=(48.7,98),arm='L',armb='L',back={11:(602,150),12:(664,150),23:(612,240),24:(652,240),25:(608,300),26:(656,300),27:(612,370),28:(652,370),13:(590,195),15:(582,238),14:(676,195),16:(684,238)},arms=[('R',(-.90,.12,.10),(-.45,-.35,.80)),('L',(.90,.12,.10),(.45,-.35,.80)),('R',(-.72,.12,.55),(-.35,-.30,.90)),('L',(.72,.12,.55),(.35,-.30,.90)),('L',(.98,.12,-.35),(.85,-.45,.12)),('R',(-.98,.12,-.35),(-.85,-.45,.12))],hold=1,aw=1.05)
def shiva():
    F=person('male',1,.1,(.47,.57,.82),keepz=2); G,Tg,H_=g_(),M_('#d8842a',.8),M_('#2a1a12',.75); B=M_('#4a2a1a',.6); dhoti(F,Tg,F.knee+.02,.45,pinch=0,n=1900); belt(F,M_('#a8351f',.7),.028); buckle(F,G,M_('#c9973a',.3,.5)); frontpanel(F,Tg,.05,.09,.44); jewels(F,B); c=F.chin; y=F.hd.y+.015
    o=F.piece(('head',),[((0,F.hd.y-.066,F.hd.z+.120),(0,.86,.62))],.014,H_,smooth=10,n=700); o['proj']=2; o['pat']=4
    for z,r,h in((.255,.060,.032),(.287,.050,.034),(.318,.034,.030)): o=ball(H_,None,(0,y+.02,c+z),r,(1,1,h/r*1.25)); F.add(o,'head',200); o['proj']=2; o['pat']=4
    F.add(torus(B,None,(0,y+.02,c+.238),.052,.011),'head',140); longhair(F,H_,.46,.120,n=1300)
    for i in range(16): a=-.25+3.64*i/15; x=math.cos(a)*.098; yy=y+.03+math.sin(a)*.095; F.add(pat(tube(smooth_path([(x*.8,yy,c+.18),(x*1.1,yy+.02,c+.02),(x*1.15,yy+.05,c-.20),(x*.95,yy+.05,c-.44-.04*(i%3))],9),.016,H_,6,lambda t:1.1-.5*t),4),'tail',100)
    vs=[]; N=14
    for i in range(N+1): q=-2.0+4.0*i/N; w=.020*math.cos(q*.78); vs+=[(-.105+math.cos(q+3.6)*(.048+w),y-.01,c+.262+math.sin(q+3.6)*(.048+w)),(-.105+math.cos(q+3.6)*(.048-w),y-.01,c+.262+math.sin(q+3.6)*(.048-w))]
    o=flat(vs,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(N)],M_('#eef6ff',.2,0,.7)); mod(o,'SOLIDIFY',thickness=.012); F.add(o,'head',80)
    Sg=M_('#3f5a35',.45); P=[(math.cos(a)*(.115+.012*a/6),F.yb-.02+math.sin(a)*.105,F.nk+.015-.012*a+.02*math.sin(a)) for a in np.linspace(-1.9,8.4,40)]; P+=[(-.155,F.yb-.10,F.nk+.0),(-.170,F.yb-.115,F.nk+.09),(-.150,F.yb-.15,F.nk+.135)]; F.add(pat(tube(P,.019,Sg,8,lambda t:.5+.6*min(1,t*2)),4),'chest',800); F.add(ball(Sg,None,(-.150,F.yb-.155,F.nk+.138),.032,(1.1,1.2,.6)),'chest',90)
    for r_,z in((.060,.16),(.085,.24)):
        for i in range(17): t=i/16*2-1; x=r_*1.35*math.sin(t*1.5); zz=F.nk-.02-(1-t*t)*z*.95; yy=min(F.v[j][1] for j in F.used if abs(F.v[j][2]-zz)<.03 and abs(F.v[j][0]-x)<.04)-.010; F.add(ball(B,None,(x,yy,zz),.0125),'chest',20)
    dm=[N0(lath([(.0,-.065),(.048,-.065),(.016,0),(.048,.065),(.0,.065)],M_('#a8532a',.6),12,(0,-.045,.62)),120),N0(torus(G,None,(0,-.045,.62),.02,.007),50)]; held(F,trishul(G,1.0)+dm,'.R',tilt=0); side(lambda sx,S:F.add(torus(G,None,(sx*.079,y-.005,c+.045),.022,.0045,(0,1.57,.4)),'head',80))
    return F,dict(top=45.5,arm='L',armb='L',headuv=1.8,keep=None)
def vishnu():
    F=person('male',.9,.05,(.40,.45,.76)); G,Y=g_(),M_('#c9973a',.55); dhoti(F,Y,puff=.60); belt(F,G,.034); buckle(F,G,M_('#c02020',.1)); frontpanel(F,Y,.055,.10,.62); necklace(F,G,lo=.12); pauldron(F,G,1.0,2); jewels(F,G); mukut(F,G,None); longhair(F,M_(HAIR,.6),.16); garland(F,M_('#f0e6de',.8),.020,-.02,.12); cape(F,M_('#6d6a5c',.7),.17,.36,1.05,.11); held(F,gada(G,.80),'.R',tilt=1.5); held(F,chakra(G,M_('#ffd84a',.2,0,1)),'.R',0,tilt=0); held(F,conch(M_('#f8f2ea',.35)),'.L',1,tilt=0); held(F,lotus(M_('#ff8fb8',.6),M_('#4a8a4a',.7)),'.L')
    return F,dict(top=37.7,ring=(46,92),arm='R',armb='L',arms=[('R',(-.82,.12,-.05),(-.38,-.40,.90)),('L',(.82,.12,-.05),(.38,-.40,.90))],hold=1)
def horn(F,m,sx,p,q,r,bend,n=8,bn='head',nt=160): o=spike(m,(sx*p[0],p[1],p[2]),(sx*q[0],q[1],q[2]),r,(sx*bend[0],bend[1],bend[2]),seg=8,n=n); pat(F.add(o,bn,nt),6); return o
def fiend(F,sk,eye='#ffd23a',tusk=1,ears=1,brow=1):
    """turns the head into an asura's: glowing eyes, tusks, pointed ears"""
    c=F.chin; y=F.fy; E=M_(eye,.3,0,1); T=M_('#efe2c2',.4)
    for o in [o for o in D.objects if o.get('hd')==3]: o['proj']=0; o.data.materials.clear(); o.data.materials.append(E); o['pat']=0
    def f(sx,S):
        if tusk: F.add(spike(T,(sx*.026,y+.012,c+.052),(sx*.040,y-.022,c+.052+.052*tusk),.0085*(.7+.3*tusk),(sx*.008,0,.0),n=4),'head',30)
        if ears: F.add(pat(spike(M_(sk,.6),(sx*.068,F.hd.y+.0,c+.10),(sx*.17,F.hd.y+.05,c+.18),.028,(0,.02,0),flatk=.4),5),'head',40)
        if brow: F.add(pat(spike(M_(sk,.6),(sx*.006,y+.022,c+.128),(sx*.066,y+.040,c+.160),.013,n=4),5),'head',30)
    side(f)
def rags(F,m,G,ln=.40,puff=.30): dhoti(F,m,F.knee+.02,puff,pinch=0,n=1300,pic_=0); o=belt(F,G,.032); o['proj']=0; o['pat']=1; frontpanel(F,m,.05,.09,ln,pic_=0)['pat']=2; b=frontpanel(F,m,.07,.12,ln*.9,y0=F.yb+.13,pic_=0,back=1); b['pat']=2
def rgb(h): return tuple(int(h[i:i+2],16)/255 for i in(1,3,5))
def greaves(F,m,off=.014): side(lambda sx,S:F.piece(('lowerleg','foot'),[((0,0,F.ank+.03),(0,0,1)),((0,0,F.knee-.03),(0,0,-1))],off,m,smooth=6,n=360).__setitem__('proj',1))
def tatters(F,m,G,zb=None,puff=.34,pal=.52,n=1500):
    """torn war skirt, belt and front cloth, all painted from the sheet"""
    dhoti(F,m,zb or F.knee-.02,puff,pinch=0,n=n); belt(F,G,.046); frontpanel(F,m,.07,.10,pal); frontpanel(F,m,.10,.16,pal*.95,y0=F.yb+.14,back=1)
def shield(F,m,sh='oct',w=.19,h=.27):
    p,_=grip(F,'.L',.0); P=[(-.6,1),(.6,1),(1,.55),(.85,-.4),(0,-1),(-.85,-.4),(-1,.55)] if sh=='oct' else [(math.cos(a),math.sin(a)) for a in np.arange(18)*.349]; vs=[(x*w,-.010-.03*(1-(x*x+z*z)*.5),z*h) for x,z in P]+[(x*w*.97,.012,z*h*.97) for x,z in P]+[(0,-.075,0)]; n=len(P); fs=[(i,(i+1)%n,2*n) for i in range(n)]+[tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    o=flat([V(v)+p+V((.05,-.06,.02)) for v in vs],fs,m); pat(F.add(o,'farmL',90),1); o=torus(m,None,p+V((.05,-.075,.02)),.055,.014,(1.57,0,0)); pat(F.add(o,'farmL',80),1)
def cleaver(m,h,L=.95): return [N0(flat([(-.045,0,.10),(.045,.0,.10),(.085,0,.10+L*.82),(.150,0,.10+L*.84),(-.02,0,.10+L),(-.075,0,.10+L*.80)]+[(-.040,.022,.12),(.015,.022,.12),(.045,.022,.10+L*.80),(-.055,.022,.10+L*.80)]+[(-.040,-.022,.12),(.015,-.022,.12),(.045,-.022,.10+L*.80),(-.055,-.022,.10+L*.80)],[(6,7,8,9),(13,12,11,10),(0,1,7,6),(1,2,8,7),(2,3,4,8),(4,5,9,8),(5,0,6,9),(1,0,10,11),(2,1,11,12),(4,3,2,12),(5,4,12,13),(0,5,13,10)],m),40,6),N0(cyl(h,None,(0,0,-.20),(0,0,.10),.018,None,0,8),40,2),N0(cube(h,None,(0,0,.10),(.17,.045,.03),bev=0),12),N0(ball(h,None,(0,0,-.21),.028),40)]
def spiked(F,m,k=4,ln=.12):
    def f(sx,S):
        p=V(F.H['upperarm01'+S])
        for i in range(k): a=-.9+1.8*i/(k-1); q=p+V((sx*(.035+.03*math.cos(a)),math.sin(a)*.085,.085-.02*abs(a))); F.add(pat(spike(m,q,q+V((sx*(.045+.02*(i%2)),math.sin(a)*.05,ln*(1-.18*abs(a)))),.018,seg=5,n=3),6),'clav'+S[1],18)
    side(f)
def ears(F,c): side(lambda sx,S:F.add(pat(spike(M_(c,.6),(sx*.068,F.hd.y+.0,F.chin+.10),(sx*.15,F.hd.y+.05,F.chin+.17),.026,(0,.02,0),flatk=.4),5),'head',40))
def trooper(heavy=.15,mus=1,face='soldier',mul=(1.1,1.05,1.1),weapon=1,ph=.0):
    F=person('male',mus,heavy,(.40,.34,.40),keepz=2,faces=[('head/head-square',.6),('chin/chin-width-incr',.6)]); G,C_,S=g_('#6a5638',.45,.7),M_('#4a2420',.85),M_('#8a8a92',.35,.8); tatters(F,C_,G,n=700); chestplate(F,G,.26,n=700); greaves(F,G); pauldron(F,g_('#3a342e',.42,.8),1.18,3); spiked(F,g_('#8a8a88',.35,.8),4,.085); jewels(F,g_('#5a4a34',.45,.7),ank=False,wl=.24); ears(F,'#54464e')
    o=F.piece(('head',),[((0,F.hd.y-.045,F.hd.z+.145),(0,.86,.62))],.010,M_('#17110f',.6),smooth=10,n=240); o['pat']=4; pat(F.add(tube(smooth_path([(0,F.hd.y+.10,F.hd.z+.17),(0,F.hd.y+.16,F.hd.z+.14),(0,F.hd.y+.15,F.hd.z-.02),(0,F.hd.y+.13,F.hd.z-.16)],8),.028,M_('#17110f',.7),6,lambda t:1.1-.7*t),'tail',70),4)
    F.sk['n']=2300; F.face['n']=1300; return F,S,G
SOL=dict(sheet='soldier',plain=1,bgt=-1,gam=.90,val=1.0,arm='R',armb='L',sat=1.12)
def asura(): F,S,G=trooper(); held(F,cleaver(S,G,.98),'.R',tilt=.7); shield(F,g_('#7a5c34',.4,.7)); return F,dict(SOL,facelm='soldier')
def rakshasa(): F,S,G=trooper(.7); held(F,cleaver(S,G,1.12),'.R',tilt=.8); spiked(F,g_('#8a8a88',.35,.8),6,.14); return F,dict(SOL,facelm='howl',mul=(1.30,.80,.74))
def garutman():
    F,S,G=trooper(0,.85); F.wings=1; W=M_('#4a2a30',.7); J_=[N0(cyl(M_('#3a2a24',.7),None,(0,0,-.7),(0,0,.62),.013,None,0,7),30,2),N0(spike(M_('#a878d8',.3,.3,.5),(0,0,.58),(0,0,1.0),.055,seg=4,n=3,flatk=.35),24,0)]; held(F,J_,'.R',tilt=0)
    for sx in(1,-1):
        P=[(.03,.02),(.42,.52),(.95,.72),(1.45,.40),(1.20,.12),(1.05,-.18),(.82,-.02),(.66,-.36),(.46,-.14),(.28,-.42),(.10,-.22)]; vs=[(sx*x,F.yb+.14+.12*x,F.nk-.10+z) for x,z in P]+[(sx*.40,F.yb+.12,F.nk+.02)]; n=len(P); o=flat(vs,[(i,(i+1)%n,n) for i in range(n)],W); mod(o,'SOLIDIFY',thickness=.012); o['cape']=1; o['wing']=1; o['top']=F.nk; o['ln']=1.; o['n']=90; o['pat']=5
        for q in((.42,.52),(.95,.72),(1.45,.40),(1.05,-.18),(.66,-.36),(.28,-.42)): o=tube([vs[0],(sx*q[0]*.5,F.yb+.15,F.nk-.06+q[1]*.6),(sx*q[0],F.yb+.14+.12*q[0],F.nk-.10+q[1])],.018,M_('#241418',.6),5,lambda t:1.2-.8*t); o['cape']=1; o['wing']=1; o['top']=F.nk; o['ln']=1.; o['n']=40
    return F,dict(SOL,facelm='howl',mul=(.95,.95,1.25))
def flail(m,h): r=[N0(cyl(h,None,(0,0,-.12),(0,0,.34),.014,None,0,8),40)]+[N0(torus(h,None,(.03+.022*i,0,.34-.045*i),.020,.006,(1.57,0,i*1.57)),40) for i in range(5)]; c=V((.15,0,.08)); return r+[N0(ball(m,None,c,.062),110)]+[N0(spike(m,c,c+V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)))*.115,.018,seg=4,n=2),8,0) for a in np.arange(5)*1.257 for e in(-.6,.6)]
def spikemace(m,h): c=V((0,0,.46)); return [N0(cyl(h,None,(0,0,-.16),(0,0,.42),.015,None,0,8),40),N0(ball(m,None,c,.072),120)]+[N0(spike(m,c,c+V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)))*.13,.020,seg=4,n=2),8,0) for a in np.arange(6)*1.047 for e in(-.7,0,.7)]
def spear_(m,h): return [N0(cyl(h,None,(0,0,-.7),(0,0,.62),.014,None,0,8),40,2),N0(spike(m,(0,0,.58),(0,0,1.02),.060,seg=4,n=4,flatk=.3),40,0)]
def mahisha():
    F=person('male',1,.55,(.34,.29,.32),keepz=2); G,C_,S=g_('#7a6a3a',.4,.7),M_('#2f3322',.85),M_('#9a9aa4',.3,.85); tatters(F,C_,G,pal=.60,n=2200); chestplate(F,G,.24,n=1700); greaves(F,G); pauldron(F,G,1.25,3); spiked(F,g_('#8a8468',.4,.8),5,.10); jewels(F,G,ank=False,wl=.22); buckle(F,G,M_('#2f8a4a',.1),s=1.4); c=F.chin; y=F.hd.y; K=M_('#3f353a',.6); D.objects.remove(F.face); [D.objects.remove(o) for o in list(D.objects) if o.get('hd')==3]
    def h_(o,n,p=2): F.add(o,'head',n); o['proj']=p; return o
    h_(ball(K,None,(0,y+.02,c+.135),.125,(1.0,1.05,1.0)),900); h_(ball(K,None,(0,y-.09,c+.085),.092,(.95,1.35,1.0)),900); h_(ball(K,None,(0,y-.19,c+.030),.066,(1.08,.9,.95)),600); h_(ball(K,None,(0,y-.02,c+.215),.075,(1.35,.9,.6)),400)
    for sx in(1,-1):
        h_(tube(smooth_path([(sx*.03,y-.02,c+.225),(sx*.13,y+.0,c+.235),(sx*.235,y-.03,c+.175),(sx*.285,y-.08,c+.170),(sx*.300,y-.12,c+.25),(sx*.265,y-.13,c+.335),(sx*.215,y-.12,c+.385)],26),.052,M_('#6a5a3a',.45),11,lambda t:1.05-.98*t**1.25),560); F.add(ball(M_('#ff3a1a',.2,0,1),None,(sx*.063,y-.128,c+.128),.0165,(1,.8,.75)),'head',50); h_(spike(K,(sx*.10,y+.02,c+.14),(sx*.24,y+.03,c+.105),.036,(0,.02,-.02),flatk=.5),70); F.add(pat(spike(M_('#efe2c2',.4),(sx*.035,y-.225,c-.005),(sx*.045,y-.245,c+.045),.009,n=3),6),'head',20)
    for i in range(9): a=(i-4)*.30; F.add(pat(spike(G,(math.sin(a)*.085,y+.03,c+.225+.02*math.cos(a)),(math.sin(a)*.22,y+.06,c+.225+.245*math.cos(a)),.028,seg=4,n=3,flatk=.3),1),'head',26); i%2 or F.add(ball(M_('#c02030' if i%4 else '#2f8a4a',.1),None,(math.sin(a)*.13,y+.022,c+.225+.115*math.cos(a)),.012),'head',30)
    o=longhair(F,M_('#120b0d',.8),.26,.14,n=700); held(F,cleaver(S,G,1.0),'.R',tilt=.9); shield(F,g_('#4a4a26',.4,.7),'o',.24,.26); held(F,spear_(S,M_('#3a2a1c',.8)),'.R',0,tilt=0); held(F,spikemace(g_('#5a5040',.4),G),'.R',2,tilt=0); held(F,spikemace(g_('#5a5040',.4),G),'.L',1,tilt=0); held(F,flail(g_('#6a5a5a',.4),G),'.L',3,tilt=0); F.sk['n']=7000
    return F,dict(plain=1,fit=0,headmap=(235,0,F.chin-F.hd.z+.118,809,116),hy=.12,bgt=-1,gam=.86,val=1.06,sat=1.15,arm='R',armb='L',hold=1,arms=[('R',(-.90,.12,.22),(-.45,-.35,.82)),('L',(.90,.12,.22),(.45,-.35,.82)),('R',(-.98,.1,-.12),(-.80,-.42,.42)),('L',(.98,.1,-.12),(.85,-.42,.20))])
def indrajit():
    F=person('male',1,.25,(.42,.36,.46)); G,C_,B,I=g_('#a07a32',.36),M_('#5a1820',.8),M_('#241a1c',.7),M_('#5ad8ff',.25,.1,.8); F.sk['n']=6500; tatters(F,C_,G,pal=.62,n=2200); chestplate(F,G,.18,n=1700); pauldron(F,G,1.15,3); jewels(F,G,wl=.24); buckle(F,G,M_('#2a3f7a',.1),s=1.5); mukut(F,G,None,halo=False,tall=1.0,wide=1.02); F.body(lambda z,b,v:b.startswith('lowerleg') and z<F.knee+.05).__setitem__('n',900); greaves(F,G)
    c=F.chin; y=F.hd.y; [F.add(pat(spike(G,(math.sin(a)*.10,y+.02-math.cos(a)*.10,c+.215),(math.sin(a)*.135,y+.03-math.cos(a)*.11,c+.335+.05*math.cos(a)),.022,seg=4,n=3,flatk=.5),1),'head',26) for a in np.linspace(-1.5,1.5,7)]; longhair(F,M_('#1a1212',.7),.26,.112)
    lo=F.body(lambda z,b,v:b.startswith(FACE[:1]+FACE[2:]) and v[1]<F.hd.y+.05); lo['n']=700; lo['hd']=2; lo['proj']=2; lo['low']=1; mukut(F,G,None,halo=False,lo=1); longhair(F,M_('#1a1212',.7),.05,.105,1,240); cape(F,C_,.17,.34,1.0,.12); quiver(F,G,M_('#5a4634',.7),M_('#8ad8ff',.4))
    held(F,sword(I,G,1.05,.02),'.R',tilt=.6); shield(F,G,'oct',.17,.24); held(F,spikemace(G,G),'.R',0,tilt=0); held(F,trishul(I,.72,s=1.15),'.L',1,tilt=0); held(F,flail(g_('#7a6a5a',.4),G),'.L',3,tilt=0); held(F,[N0(torus(M_('#8a7a5a',.8),None,(0,0,-.10),.085,.010,(1.57,0,0)),120,2)],'.R',2,tilt=0)
    return F,dict(plain=1,bgt=-1,gam=.88,val=1.04,sat=1.15,arm='R',armb='R',hold=1,top=38,heads=[(sx*(.118*i+.012),.035+.03*i,.0-.008*i,.92-.05*i,sx*-.35*i) for sx in(1,-1) for i in(1,2)],arms=[('R',(-.88,.12,.30),(-.55,-.35,.75)),('L',(.88,.12,.30),(.55,-.35,.75)),('R',(-.98,.1,-.05),(-.85,-.42,.35)),('L',(.98,.1,-.05),(.85,-.42,.30))])
class Beast:
    skc=(.2,.18,.2)
    def add(s,o,bone,n=400): o['n']=n; o['bone']=bone; return o
def vritra():
    F=Beast(); F.nohand=1; k=1/180; P=lambda x,y,d=0:(( x-177)*k,d,(375-y)*k); B_=M_('#43331f',.34,.4); F.JJ={b:np.array((0.,0.,.3)) for b in BN}; J=F.JJ; root=np.array((0,.02,1.12)); J['spine']=np.array((0,-.2,.55)); J['chest']=np.array((0,-.05,.95))
    def tb(path,r,ring=None,bone=None,seg=14,n=26,pr=4,m=B_,pt=7,tp=None): pts=smooth_path(path,n); o=tube(pts,r,m,seg,tp); o['n']=99999; o['proj']=pr; o['pat']=pt; o['seg']=seg; o['rn']=n; o['ring' if ring else 'bone']=ring or bone; return o
    tb([(0,-.30,-.02),(0,-.33,.20),(0,-.27,.50),(0,-.14,.80),(0,-.02,1.02),(0,.02,1.16)],.19,'hips,chest',seg=22,n=26,tp=lambda t:.92+.42*math.sin(min(1,t*1.15)*2.4)*t)
    co=[]; [co.append((math.cos(a)*(.66-.05*i/40),.20+math.sin(a)*(.50-.05*i/40),.155+.0062*i if i<40 else .40)) for i,a in enumerate(np.linspace(-1.45,-1.45+8.6,46))]; tb([(0,-.30,.05)]+co[2:],.150,'hips,cape3',seg=14,n=84,pr=0,tp=lambda t:1.05 if t<.55 else 1.05-.98*((t-.55)/.45)**1.2)
    hd=dict(head=(177,118,-.36,.50),tail=(177,50,.10,.40),thighL=(230,72,-.02,.40),shinL=(268,98,-.06,.38),footL=(252,150,-.26,.38),thighR=(124,72,-.02,.40),shinR=(86,98,-.06,.38),footR=(102,150,-.26,.38)); cop=[]; c0=(0,-2.0,1.0)
    for b,(x,y,d,s) in hd.items():
        e=np.array(P(x,y,d)); sx=np.sign(e[0]); mid=root+(e-root)*.5+np.array((sx*.03,.10,.06)); tb([tuple(root-np.array((0,0,.10))),tuple(root+(e-root)*.22+np.array((0,.07,.03))),tuple(mid),tuple(e+np.array((0,.13,-.03)))],.112,'chest,'+b,seg=12,n=16,tp=lambda t:1.12-.52*t); J[b]=root.copy(); cop.append((e[0],e[1],e[2],s*1.55,-sx*.0+math.atan2(e[0],.9)*.9,-.06 if y>100 else .05,b))
        for i in range(5): t=.25+.14*i; q=root+(e-root)*t+np.array((0,.17-.05*t,.05)); o=spike(M_('#c09a3a',.4,.4),q,q+np.array((sx*.02,.10,.06)),.022,seg=4,n=3,flatk=.4); o['n']=30; o['bone']=b if t>.45 else 'chest'
    def H(o,n=400,p=3,pt=0): o['n']=n; o['bone']='head'; o['low']=1; o['proj']=p; o['pat']=pt; return o
    X,Y,Z=c0; Kd=M_('#5a5058',.4,.2); Gd=M_('#d0a030',.35,.5); Br=M_('#ff4a1a',.2,0,1)
    H(ball(Kd,None,(X,Y+.05,Z+.02),.115,(1.0,1.25,.85)),700); H(ball(Kd,None,(X,Y-.12,Z-.005),.075,(.92,1.75,.62)),700); H(ball(Kd,None,(X,Y-.09,Z-.105),.060,(.92,1.8,.42)),420); H(ball(M_('#7a1a1a',.5),None,(X,Y-.06,Z-.062),.052,(.9,1.8,.35)),160,0)
    for sx in(1,-1):
        H(ball(Br,None,(X+sx*.058,Y-.085,Z+.050),.017),50,0); H(spike(Kd,(X+sx*.02,Y-.13,Z+.062),(X+sx*.085,Y-.03,Z+.095),.020,n=3),24)
        for q,r,ln in(((.05,.06,.09),.030,(.05,.16,.20)),((.085,.06,.05),.026,(.12,.13,.10)),((.10,.05,-.01),.022,(.12,.10,-.01)),((.085,.03,-.07),.018,(.09,.09,-.07))): H(spike(Gd if ln[2]>.05 else Kd,(X+sx*q[0],Y+q[1],Z+q[2]),(X+sx*(q[0]+ln[0]),Y+q[1]+ln[1],Z+q[2]+ln[2]),r,(0,.02,.02),seg=5,n=4),34,0,6)
        for i in range(4): H(spike(M_('#f0e6cc',.3),(X+sx*(.050-.008*i),Y-.09-.045*i,Z-.035),(X+sx*(.048-.008*i),Y-.095-.045*i,Z-.083-.012*(i==3)),.0085,seg=4,n=2),8,0); H(spike(M_('#f0e6cc',.3),(X+sx*(.046-.008*i),Y-.08-.04*i,Z-.088),(X+sx*(.046-.008*i),Y-.08-.04*i,Z-.055),.007,seg=4,n=2),8,0)
    for i in range(4): H(spike(Gd,(X,Y-.06+.06*i,Z+.09),(X,Y-.02+.09*i,Z+.19+.035*(i==1)),.022,seg=4,n=3,flatk=.4),20,0,6)
    for sx,S in((1,'L'),(-1,'R')):
        a,e,w=np.array((sx*.20,-.02,1.02)),np.array((sx*.44,.02,.86)),np.array((sx*.37,-.30,.66)); J['clav'+S]=np.array((sx*.10,0,1.05)); J['uarm'+S]=a; J['farm'+S]=e; J['hand'+S]=w
        tb([tuple(a+np.array((-sx*.10,.02,.02))),tuple(a),tuple((a+e)/2+np.array((0,0,.03))),tuple(e)],.088,'chest,uarm'+S,seg=10,n=12,tp=lambda t:1.15-.35*t); tb([tuple(e),tuple((e+w)/2+np.array((sx*.02,.0,.02))),tuple(w)],.066,'uarm%s,farm%s'%(S,S),seg=10,n=10,tp=lambda t:1.05-.35*t); o=ball(B_,None,w,.055,(1,1.2,.7)); o['n']=140; o['bone']='hand'+S; o['proj']=4
        for i in range(4): q=w+np.array(((i-1.5)*.035,-.04,-.01)); o=spike(M_('#d8c8a0',.4),q,q+np.array(((i-1.5)*.03,-.09,-.09)),.017,(0,-.03,.02),seg=5,n=4); o['n']=30; o['bone']='hand'+S; o['pat']=6
        L=[(112,165),(62,108),(30,150),(9,225),(34,325),(52,290),(68,312),(84,275),(98,285),(118,235)]; vs=[]; 
        for x,y in L: q=P(x,y); vs.append((-q[0]*1.12*sx if sx>0 else q[0]*1.12,.20+.20*abs(q[0]),q[2]))
        cc=P(75,200); vs.append(((-cc[0] if sx>0 else cc[0])*1.1,.24,cc[2])); n=len(L); o=flat(vs,[(i,(i+1)%n,n) for i in range(n)],M_('#4a2c1e',.7)); o['pat']=5; mod(o,'SOLIDIFY',thickness=.012); bn='cape1' if sx>0 else 'cape2'; o['bone']=bn; o['n']=200; o['proj']=4; J[bn]=np.array((sx*.16,.16,1.10))
        for x,y in((62,108),(9,225),(34,325),(68,312),(98,285)): q=P(x,y); q=np.array(((-q[0] if sx>0 else q[0])*1.12,.19+.20*abs(q[0]),q[2])); r0=np.array(vs[0]); r1=np.array(vs[1]); st=r0 if (x,y)==(62,108) else r1; tb([tuple(r0 if st is r0 else r1),tuple((st+q)/2+np.array((0,-.01,.03))),tuple(q)],.024,None,bn,seg=6,n=7,pr=0,m=M_('#3a2618',.5),tp=lambda t:1.2-.85*t)
    J['neck']=root.copy(); J['cape3']=np.array((0,.2,.15)); J['xarmL']=J['uarmL'].copy(); J['xarmR']=J['uarmR'].copy(); F.wings=2; F.H={}; F.chin=1.4
    return F,dict(plain=1,fit=0,planar=(180,177,375,168,650,372),closeup=(400,0,1.0,812,112),copies=cop,copyc=c0,headuv=2.2,bgt=20,gam=.86,val=1.10,sat=1.15)
ASURAS='asura garutman rakshasa mahisha vritra indrajit'.split()
ALL='hanuman ravana karna indra ram agni ganesha durga shiva vishnu'.split()
if __name__=='__main__':
    for nme in(sys.argv[2:] or ALL+ASURAS):
        reset(); PAL.clear()
        try: F,c=globals()[nme](); c.pop('keep',None) if c.get('keep') is None else 0; finish(F,nme,OUT,c)
        except Exception: print('FAIL',nme); traceback.print_exc()
