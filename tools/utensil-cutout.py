import numpy as np, cv2, os
from PIL import Image
from rembg import remove,new_session
S=new_session('u2net')
U='/mnt/user-data/uploads/%s-image.png'
OUT='/home/claude/meal-tray/weather/pbs/utensil/img/'
def load(f):
    im=Image.open(U%f).convert('RGB'); w,h=im.size
    a=np.asarray(im).copy(); a[h-int(h*.09):, w-int(w*.09):]=248   # 우하단 ✦ 지움
    im=Image.fromarray(a)
    sc=1400/max(w,h); return im.resize((round(w*sc),round(h*sc)),Image.LANCZOS)
def alpha(im):
    o=remove(im,session=S,alpha_matting=False); return np.asarray(o)[...,3]
def solid(al):
    k=(al>110).astype(np.uint8)
    k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(k)
    keep=np.zeros_like(k)
    for i in range(1,n):
        if st[i,4]>st[1:,4].max()*0.05: keep[l==i]=1
    ff=keep.copy(); h,w=keep.shape; m=np.zeros((h+2,w+2),np.uint8); cv2.floodFill(ff,m,(0,0),2); keep[ff==0]=1
    return keep
def hybrid(im):
    ra=solid(alpha(im)); a=np.asarray(im).astype(np.float32); L=a.mean(2); sat=(a.max(2)-a.min(2))/np.maximum(a.max(2),1)
    far=(cv2.dilate(ra,np.ones((41,41),np.uint8))==0).astype(np.float32)
    num=cv2.GaussianBlur(L*far,(0,0),60); den=cv2.GaussianBlur(far,(0,0),60)+1e-6; bgm=num/den
    diff=np.abs(L-bgm)
    near=cv2.dilate(ra,np.ones((9,9),np.uint8))>0
    fg=(((diff>=7)|(sat>0.08))&near).astype(np.uint8)
    fg=cv2.morphologyEx(fg,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    fg=cv2.morphologyEx(fg,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    # 안쪽 하이라이트: 래머브 중심부 중 도구 안쪽 구멍은 메움(바깥과 연결 안 된 구멍만)
    ff=fg.copy(); h,w=fg.shape; m=np.zeros((h+2,w+2),np.uint8); cv2.floodFill(ff,m,(0,0),2); fg[ff==0]=1
    n,l,st,_=cv2.connectedComponentsWithStats(fg); keep=np.zeros_like(fg)
    for i in range(1,n):
        if st[i,4]>st[1:,4].max()*0.05: keep[l==i]=1
    return keep
def save(name,im,keep):
    ys,xs=np.where(keep>0); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    k=keep[y0:y1,x0:x1]
    ker=cv2.erode(k,np.ones((3,3),np.uint8))
    al=cv2.GaussianBlur(ker*255,(0,0),1.0)
    rgb=np.asarray(im)[y0:y1,x0:x1]
    o=Image.fromarray(np.dstack([rgb,al]),'RGBA'); p=10
    c=Image.new('RGBA',(o.width+2*p,o.height+2*p),(0,0,0,0)); c.paste(o,(p,p)); c.thumbnail((512,512),Image.LANCZOS)
    for q in (85,75,65,55):
        c.save(OUT+name+'.webp',quality=q,method=6,exact=True)
        if os.path.getsize(OUT+name+'.webp')<=60000: break
    print(name,c.size,os.path.getsize(OUT+name+'.webp'),'q',q)
for name,f in [('chopsticks','ae9895d9'),('fork','31d358a1')]:
    im=load(f); save(name,im,hybrid(im))
im=load('c46671e9'); k=hybrid(im); save('both',im,k)
n,l,st,_=cv2.connectedComponentsWithStats(k); comps=sorted(range(1,n),key=lambda i:st[i,0]); print(len(comps),[tuple(map(int,st[i])) for i in comps])
save('spoon',im,(l==comps[0]).astype(np.uint8))
