import numpy as np
from scipy.optimize import minimize
from scipy import ndimage
sea=np.load('sea.npy'); L=np.load('neland.npy'); H,W=sea.shape
ys,xs=np.mgrid[380:H:2,0:W:2]; xs=xs.ravel()/1000.; ys=ys.ravel()/1000.
obs=(~sea[(ys*1000).astype(int),(xs*1000).astype(int)]).astype(float)
Ls=ndimage.gaussian_filter(L.astype(float),4)
def lookup(lon,lat): return ndimage.map_coordinates(Ls,[(50-lat)/0.02,(lon-50)/0.02],order=1,cval=0)
gcp=np.array([[767.2,330.8,88.99,31.78],[812.3,365.3,90.6,30.74],[187.6,21.3,70.13,40.32]])
def terms(x,y): return np.vstack([np.ones_like(x),x,y,x*x,x*y,y*y])
def model(p,x,y):
    T=terms(x,y); return p[:6]@T, p[6:]@T
a=np.load('p_eq.npy')
p0=np.array([a[0],a[1]*1000,a[2]*1000,0,0,0,a[3],a[4]*1000,a[5]*1000,0,0,0])
def cost(p,w=1.0):
    lon,lat=model(p,xs,ys); c=np.mean((lookup(lon,lat)-obs)**2)
    gl,gt=model(p,gcp[:,0]/1000,gcp[:,1]/1000)
    g=np.mean((gl-gcp[:,2])**2+(gt-gcp[:,3])**2)
    return c+w*0.02*g
r=minimize(cost,p0,method='Powell',options={'maxiter':40000,'xtol':1e-6,'ftol':1e-10})
r=minimize(cost,r.x,method='Nelder-Mead',options={'maxiter':40000,'xatol':1e-8,'fatol':1e-11})
lon,lat=model(r.x,xs,ys); print('coast',np.mean((lookup(lon,lat)-obs)**2))
gl,gt=model(r.x,gcp[:,0]/1000,gcp[:,1]/1000); print('gcp err deg',np.c_[gl-gcp[:,2],gt-gcp[:,3]].round(3))
np.save('p_poly.npy',r.x); print(list(r.x))
# corners
for x,y in [(0,0),(1002,0),(0,1176),(1002,1176)]:
    print((x,y),[round(float(v),3) for v in model(r.x,np.array([x/1000]),np.array([y/1000]))])
