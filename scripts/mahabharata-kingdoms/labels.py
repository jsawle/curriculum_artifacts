import numpy as np
from PIL import Image
from scipy import ndimage
im=np.asarray(Image.open('epicindia.png').convert('RGB')).astype(int)
r,g,b=im[...,0],im[...,1],im[...,2]
cls={'yellow':(r>190)&(g>190)&(b<120),'orange':(r>200)&(g>110)&(g<185)&(b<80),'pink':(r>170)&(g>110)&(g<175)&(b>100)&(b<175)&(r-b>30)}
for k,m in cls.items():
    m[0:250,540:1002]&=False if k!='x' else True
    d=ndimage.binary_dilation(m,structure=np.ones((5,9)))
    lab,n=ndimage.label(d)
    out=[]
    for i in range(1,n+1):
        mm=(lab==i)&m
        if mm.sum()<15: continue
        yy,xx=np.where(mm); out.append((int(xx.mean()),int(yy.mean()),int(xx.min()),int(xx.max()),int(yy.min()),int(yy.max()),int(mm.sum())))
    print(k,len(out))
    for o in sorted(out,key=lambda t:(t[1]//15,t[0])): print('  ',o)
