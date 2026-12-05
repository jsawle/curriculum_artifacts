import numpy as np, geopandas as gpd
from shapely.geometry import Polygon, box, MultiPoint
from shapely.ops import voronoi_diagram, unary_union
from pyproj import Geod
p=np.load('p_poly.npy')
def fwd(px,py):
    T=np.vstack([np.ones_like(px),px,py,px*px,px*py,py*py]); return p[:6]@T, p[6:]@T
# image footprint
t=np.linspace(0,1,60)
ex=np.r_[t*1002, np.full(60,1002), (1-t)*1002, np.zeros(60)]; ey=np.r_[np.zeros(60), t*1176, np.full(60,1176), (1-t)*1176]
lo,la=fwd(ex/1000,ey/1000); foot=Polygon(zip(lo,la))
pts=gpd.read_file('kingdom_points.geojson')
CRS='ESRI:102028'
land=gpd.read_file('/home/claude/src/ne_land.geojson').clip(foot.bounds)
landf=unary_union(land.geometry).intersection(foot)
clip=gpd.GeoSeries([landf],crs=4326).to_crs(CRS).iloc[0]
pp=pts.to_crs(CRS)
vor=voronoi_diagram(MultiPoint(list(pp.geometry)),envelope=clip.envelope.buffer(500000))
cells=gpd.GeoDataFrame(geometry=list(vor.geoms),crs=CRS)
j=gpd.sjoin(cells,pp,predicate='contains').drop(columns='index_right')
CAP=400000
geoms=[]
for _,r in j.iterrows():
    pt=pp.loc[pp.kid==r.kid].geometry.iloc[0]
    geoms.append(r.geometry.intersection(clip).intersection(pt.buffer(CAP,quad_segs=32)))
j['geometry']=geoms
j=j[~j.geometry.is_empty]
j['area_km2']=(j.geometry.area/1e6).round(0).astype(int)
g4=j.to_crs(4326)
geod=Geod(ellps='WGS84')
g4['area_geod']=[abs(geod.geometry_area_perimeter(g)[0])/1e6 for g in g4.geometry]
print('max rel diff equal-area vs geodesic',float(((g4.area_km2-g4.area_geod)/g4.area_geod).abs().max()))
g4=g4.drop(columns='area_geod')
g4['geometry']=g4.geometry.simplify(0.005,preserve_topology=True)
g4=g4.sort_values('kid')
cols=['kid','name','map_label','category','side','side_basis','note','area_km2','geometry']
g4[cols].to_file('kingdom_areas.geojson',driver='GeoJSON')
print(len(g4)); print(g4[['name','area_km2']].sort_values('area_km2').iloc[[0,1,2,-3,-2,-1]])
import os; print(os.path.getsize('kingdom_areas.geojson')//1024,'KB')
