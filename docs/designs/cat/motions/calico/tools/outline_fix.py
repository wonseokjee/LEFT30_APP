# 영상 누끼 테두리의 초록 기운 빼기: 가장자리 띠 안의 어두운 선 픽셀만 H1 테두리 색 비율(g ≤ 0.74r, b ≤ 0.50r)로
import sys,glob,numpy as np
from PIL import Image
from scipy import ndimage
def fix(a,band_px):
    a=a.astype(np.float32); m=a[...,3]>0
    dt=ndimage.distance_transform_edt(m)
    r,g,b=a[...,0],a[...,1],a[...,2]
    line=m&(dt<=band_px)&(r<205)
    a[...,1]=np.where(line,np.minimum(g,0.74*r),g)
    a[...,2]=np.where(line,np.minimum(b,0.50*r+8),b)
    # 반투명 가장자리: 초록이 남지 않게
    edge=m&(a[...,3]<250)
    a[...,1]=np.where(edge,np.minimum(a[...,1],np.maximum(r,a[...,2])*0.8),a[...,1])
    return a.clip(0,255).astype(np.uint8)
if __name__=='__main__':
    band=float(sys.argv[1])
    for d in sys.argv[2:]:
        for p in glob.glob(d+'/*.png'):
            Image.fromarray(fix(np.array(Image.open(p).convert('RGBA')),band)).save(p)
