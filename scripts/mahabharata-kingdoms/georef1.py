import numpy as np, geopandas as gpd
from PIL import Image
from shapely.geometry import box
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
im=np.asarray(Image.open('epicindia.png').convert('RGB')).astype(int)
r,g,b=im[...,0],im[...,1],im[...,2]
sea=(b>r+25)&(b>g+15)
sea=ndimage.binary_opening(sea,iterations=1)
# keep large sea components only
lab,n=ndimage.label(sea); sizes=ndimage.sum(sea,lab,range(1,n+1))
sea=np.isin(lab,1+np.where(sizes>2000)[0])
sea=ndimage.binary_closing(sea,iterations=3)
Image.fromarray((sea*255).astype(np.uint8)).save('seamask.png')
np.save('sea.npy',sea)
print(sea.mean(), n)
# NE land raster
land=gpd.read_file('/home/claude/src/ne_land.geojson').clip(box(50,-5,110,50))
res=0.02; W=int(60/res); H=int(55/res)
tr=from_origin(50,50,res,res)
L=rasterize([(g,1) for g in land.geometry],out_shape=(H,W),transform=tr,fill=0).astype(bool)
np.save('neland.npy',L); print(L.mean())
