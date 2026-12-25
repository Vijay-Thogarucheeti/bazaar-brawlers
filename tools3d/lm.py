import numpy as np,cv2,json
from ai_edge_litert.interpreter import Interpreter
M='mpx/mediapipe/modules/'
def net(f): i=Interpreter(M+f); i.allocate_tensors(); return i
fn=net('face_landmark/face_landmark.tflite'); pn=net('pose_landmark/pose_landmark_full.tflite')
def run(i,x):
    i.set_tensor(i.get_input_details()[0]['index'],x[None].astype(np.float32)); i.invoke(); return {d['name']+str(d['index']):i.get_tensor(d['index']) for d in i.get_output_details()}
def crop(im,cx,cy,s,n):
    A=np.float32([[n/s,0,n/2-cx*n/s],[0,n/s,n/2-cy*n/s]]); return cv2.warpAffine(im,A,(n,n),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def face(im,cx,cy,s,it=4):
    for _ in range(it):
        o=run(fn,crop(im,cx,cy,s,192)[...,::-1]/255.); L=[v for v in o.values() if v.size==1404][0].reshape(468,3); sc=[float(v.ravel()[0]) for v in o.values() if v.size==1]; P=L.copy(); P[:,:2]=P[:,:2]*s/192+[cx-s/2,cy-s/2]; P[:,2]*=s/192
        lo,hi=P[:,:2].min(0),P[:,:2].max(0); cx,cy=(lo+hi)/2; s=max(hi-lo)*1.5
    return P,max(sc)
def pose(im,x0,y0,x1,y1):
    cx,cy,s=(x0+x1)/2,(y0+y1)/2,max(x1-x0,y1-y0)*1.18
    o=run(pn,crop(im,cx,cy,s,256)[...,::-1]/255.); L=[v for v in o.values() if v.size==195][0].reshape(39,5); P=L[:33,:2]*s/256+[cx-s/2,cy-s/2]; return P,1/(1+np.exp(-L[:33,3]))
B=dict(hanuman=((35,10,350,490),(645,25,910,490),(983,183,100)),ravana=((90,25,290,375),(560,55,700,375),(809,127,75)),karna=((60,30,275,375),(550,60,705,375),(808,134,75)),indra=((100,25,275,375),(545,50,720,375),(810,131,75)),ram=((60,15,250,375),(545,50,715,375),(810,131,75)),agni=((75,25,260,380),(550,50,700,380),(809,123,75)),ganesha=((70,10,270,400),(515,35,665,395),(808,150,75)),durga=((90,20,260,400),(545,50,715,400),(810,134,75)),shiva=((90,15,270,400),(570,35,690,400),(805,138,90)),vishnu=((90,10,280,400),(530,30,710,400),(808,150,90)))
if __name__=='__main__':
    out={}; sh=[]
    for n,(f,b,h) in B.items():
        im=cv2.imread(n+'.png'); F,sc=face(im,*h); pf,vf=pose(im,*f); pb,vb=pose(im,*b); out[n]=dict(face=F.tolist(),front=pf.tolist(),back=pb.tolist()); print(n,'face',round(sc,2),'front',round(vf[11:29].mean(),2),'back',round(vb[11:29].mean(),2))
        v=im.copy(); 
        for P in(pf,pb):
            for a,c in((11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),(23,24),(23,25),(25,27),(24,26),(26,28)): cv2.line(v,tuple(np.int32(P[a])),tuple(np.int32(P[c])),(0,255,0),1,cv2.LINE_AA)
            for i in range(11,29): cv2.circle(v,tuple(np.int32(P[i])),2,(0,0,255) if i%2 else (255,255,0),-1)
        A=[v[max(0,q[1]-5):q[3]+5,max(0,q[0]-5):q[2]+5] for q in(f,b)]; s=int(h[2]*2); w=cv2.resize(im[h[1]-s//2:h[1]+s//2,h[0]-s//2:h[0]+s//2],None,fx=400/s,fy=400/s,interpolation=cv2.INTER_CUBIC)
        for q in F: cv2.circle(w,(int((q[0]-h[0]+s//2)*400/s),int((q[1]-h[1]+s//2)*400/s)),1,(0,255,0),-1)
        A=[cv2.resize(a,(int(a.shape[1]*400/a.shape[0]),400)) for a in A]+[w[:400,60:340]]; r=np.concatenate(A,1); r=np.pad(r,((0,0),(0,max(0,960-r.shape[1])),(0,0)))[:,:960]; sh.append(r)
    json.dump(out,open('lm.json','w')); cv2.imwrite('lm.png',np.concatenate([np.concatenate(sh[:5]),np.concatenate(sh[5:])],1))
