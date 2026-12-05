import numpy as np, rasterio, geopandas as gpd
from rasterio.transform import from_origin
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import box
p=np.load('p_poly.npy')
def terms(x,y): return np.vstack([np.ones_like(x),x,y,x*x,x*y,y*y])
def fwd(px,py):
    T=terms(px/1000.,py/1000.); return p[:6]@T, p[6:]@T
# inverse fit: lon/lat -> pixel, cubic
gy,gx=np.mgrid[0:1177:8,0:1003:8]; gx=gx.ravel().astype(float); gy=gy.ravel().astype(float)
lo,la=fwd(gx,gy)
def T3(lo,la):
    u=(lo-80)/15; v=(la-25)/15
    return np.vstack([u**i*v**j for i in range(4) for j in range(4-i)]).T
cx,*_=np.linalg.lstsq(T3(lo,la),gx,rcond=None); cy,*_=np.linalg.lstsq(T3(lo,la),gy,rcond=None)
print('inverse rms px',np.sqrt(np.mean((T3(lo,la)@cx-gx)**2)),np.sqrt(np.mean((T3(lo,la)@cy-gy)**2)))
np.save('inv_cx.npy',cx); np.save('inv_cy.npy',cy)
# output grid
corners=fwd(np.array([0,1002,0,1002,501,0,1002,501]),np.array([0,0,1176,1176,0,588,588,1176]))
print('lon range',corners[0].min(),corners[0].max(),'lat range',corners[1].min(),corners[1].max())
res=0.02
W0,E0=np.floor(corners[0].min()),np.ceil(corners[0].max()); S0,N0=np.floor(corners[1].min()),np.ceil(corners[1].max())
nx=int((E0-W0)/res); ny=int((N0-S0)/res)
LA,LO=np.mgrid[N0-res/2:S0:-res, W0+res/2:E0:res][:, :ny, :nx]
pts=T3(LO.ravel(),LA.ravel()); X=(pts@cx).reshape(LO.shape); Y=(pts@cy).reshape(LO.shape)
img=np.asarray(Image.open('epicindia.png').convert('RGB')).astype(float)
inside=(X>=0)&(X<=1001)&(Y>=0)&(Y<=1175)
out=np.zeros((4,)+LO.shape,np.uint8)
for k in range(3): out[k]=np.clip(ndimage.map_coordinates(img[...,k],[Y,X],order=1),0,255)
out[3]=inside*255
tr=from_origin(W0,N0,res,res)
with rasterio.open('EpicIndia_georef_4326.tif','w',driver='GTiff',height=ny,width=nx,count=4,dtype='uint8',crs='EPSG:4326',transform=tr,compress='deflate',photometric='RGB') as d: d.write(out)
print(W0,E0,S0,N0,nx,ny)
# check overlay
pic=Image.fromarray(np.moveaxis(out[:3],0,-1)); dr=ImageDraw.Draw(pic)
def g2p(c): return [((x-W0)/res,(N0-y)/res) for x,y in c]
land=gpd.read_file('/home/claude/src/ne_land.geojson').clip(box(W0,S0,E0,N0))
lakes=gpd.read_file('/home/claude/src/ne_lakes.geojson').clip(box(W0,S0,E0,N0))
riv=gpd.read_file('/home/claude/src/ne_rivers.geojson').clip(box(W0,S0,E0,N0))
for gdf,col in [(land,(255,0,0)),(lakes,(255,0,0))]:
    for g in gdf.geometry:
        for poly in getattr(g,'geoms',[g]):
            if poly.geom_type=='Polygon': dr.line(g2p(np.array(poly.exterior.coords)[:,:2]),fill=col,width=2)
for g in riv.geometry:
    for ln in getattr(g,'geoms',[g]):
        if ln.geom_type=='LineString': dr.line(g2p(np.array(ln.coords)[:,:2]),fill=(0,255,255),width=1)
pic.save('check_warp.png')
