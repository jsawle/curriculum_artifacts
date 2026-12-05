import numpy as np, geopandas as gpd, json
from shapely.geometry import Point
p=np.load('p_poly.npy')
def fwd(px,py):
    T=np.vstack([np.ones_like(px),px,py,px*px,px*py,py*py]); return p[:6]@T, p[6:]@T
F,K,E='Foreign kingdom (highly uncertain)','Kingdom','Exotic tribe'
pts=[ # name, label on source map, x, y, category
('Uttara Kuru','Uttara Kuru (Kyrgistan)',337,41,F),('Uttara Madra','Uttara Madra',221,66,F),('Huna','Huna',383,91,F),
('Hara Huna','Hara Huna',204,116,F),('Parasika','Parasika',367,125,F),('Parama Kamboja','Parama Kamboja (Tajikistan)',282,135,F),
('Tushara (W)','Tushara (Turkmenistan)',85,161,F),('Saka','Saka',194,165,F),('Yavana','Yavana',244,178,F),
('Bahlika (Balkh)','Bahlika (Balkh)',158,194,F),('Parada','Parada',322,186,F),('Rishika','Rishika',412,182,F),
('Aswaka','Aswaka',227,208,F),('Kamboja (NW)','Kamboja',297,222,F),('Kamboja (E)','Kamboja (E)',398,216,F),
('Tushara (E)','Tushara',461,242,F),('Pahlava','Pahlava',36,273,F),('China','China',505,270,F),
('Pisacha','Pisacha',411,261,E),('Kimpurusha','Kimpurusha',491,300,E),('Deva','Deva',569,304,E),('Kinnara','Kinnara',461,322,E),
('Gandharva','Gandharva',528,324,E),('Asura','Asura',476,338,E),('Yaksha','Yaksha',568,359,E),('Rakshasa','Rakshasa',509,366,E),
('Darada','Darada',330,241,K),('Kasmira','Kasmira',349,269,K),('Gandhara','Gandhara',270,272,K),('Kamboja','Kamboja',316,299,K),
('Bahlika','Bahlika',368,321,K),('Kekaya','Kekaya',255,357,K),('Madra','Madra',321,350,K),('Pulinda','Pulinda',444,349,K),
('Trigarta','Trigarta',375,369,K),('Amvastha','Amvastha',286,390,K),('Sivi','Sivi',256,415,K),('Sindhu','Sindhu',212,428,K),
('Kuru (W)','Kuru (W)',397,425,K),('Kuru (E)','Kuru (E)',433,422,K),('Panchala (N)','Panchala (N)',483,423,K),('Nepa','Nepa',567,422,K),
('Kirata','Kirata',628,433,K),('Salwa','Salwa',339,446,K),('Lauhitya','Lauhitya',965,459,K),('Sauvira','Sauvira',203,468,K),
('Matsya','Matsya',382,477,K),('Surasena','Sura-sena',427,477,K),('Panchala (S)','Panchala (S)',481,478,K),('Abhira','Abhira',271,482,K),
('Videha','Videha',641,485,K),('Sonita','Sonita',900,484,K),('Sudra','Sudra',239,499,K),('Kosala','Kosala',571,499,K),
('Malla','Malla',616,508,K),('Pragjyotisha','Pragjyotisha',794,504,K),('Nishadha','Nishadha',424,514,K),('Nishada','Nishada',327,526,K),
('Chedi','Chedi',463,538,K),('Vatsa','Vatsa',530,529,K),('Kasi','Kasi',576,528,K),('Gurjara','Gurjara',258,544,K),('Kunti','Kunti',374,546,K),
('Dasarna','Dasarna',510,553,K),('Magadha','Magadha',645,547,K),('Anga','Anga',699,543,K),('Suhma','Suhma',774,544,K),
('Karusha','Karusha',445,567,K),('Pundra','Pundra',744,564,K),('Malava','Malava',320,571,K),('Avanti','Avanti',340,604,K),
('Dwaraka','Dwaraka',135,622,K),('Anarta','Anarta',218,617,K),('Vanga','Vanga',731,621,K),('Kosala (S)','Kosala (S)',557,643,K),
('Odra','Odra',673,633,K),('Heyaya','Heyaya',357,647,K),('Saurashtra','Saurashtra',250,652,K),('Surparaka','Surparaka',276,690,K),
('Anupa','Anupa',358,672,K),('Utkala','Utkala',641,666,K),('Vidarbha','Vidarbha',450,675,K),('Asmaka','Asmaka',384,707,K),
('Kalinga','Kalinga',670,707,K),('Dandaka','Dandaka',371,738,K),('Telinga','Telinga',520,778,K),('Konkana','Konkana',288,787,K),
('Andhraka','Andhraka',508,841,K),('Kishkindha','Kishkindha',389,861,K),('Gomanta','Gomanta',294,876,K),('Karanataka','Karanataka',376,909,K),
('Dravida','Dravida',474,906,K),('Mahishaka','Mahishaka',381,945,K),('Kanchi','Kanchi',454,968,K),('Mushika','Mushika',347,984,K),
('Chola','Chola',471,1001,K),('Kerala','Kerala',374,1045,K),('Pandya','Pandya',448,1051,K),('Sinhala','Sinhala',487,1087,K),('Lanka','Lanka',524,1129,K),
]
named={'Pandavas':['Panchala (N)','Panchala (S)','Vatsa','Nishadha','Kunti','Karusha','Pandya','Kerala','Chola'],
 'Both':['Matsya','Rakshasa','Kekaya','Magadha','Kasi','Kosala','Chedi','Asmaka','Kanchi','Dwaraka','Anarta','Surasena'],
 'Kauravas':['Madra','Trigarta','Salwa','Gandhara','Sindhu','Sauvira','Bahlika','Darada','Kamboja','Anga','Vanga','Kalinga','Avanti','Dasarna','Kirata','Pragjyotisha'],
 'Neither':['Vidarbha']}
notes={'Pandya':'Source questions whether the Pandya, Kerala and Chola alliance is a later interpolation',
 'Kerala':'Source questions whether the Pandya, Kerala and Chola alliance is a later interpolation',
 'Chola':'Source questions whether the Pandya, Kerala and Chola alliance is a later interpolation',
 'Kamboja':'Main Kamboja forces with the Kauravas; source says some Kamboja warriors fought for the Pandavas for payment',
 'Pragjyotisha':'Assigned via Bhagadatta, who led the Kiratas for the Kauravas',
 'Dwaraka':'Yadavas split: Satyaki with the Pandavas, Kritavarma with the Kauravas','Anarta':'Yadavas split: Satyaki with the Pandavas, Kritavarma with the Kauravas',
 'Surasena':'A Yadava kingdom; source says many Yadava kingdoms were split','Vidarbha':'King Rukmi stayed out of the war',
 'Rakshasa':'Ghatotkacha with the Pandavas; rakshasas such as Alambusha with the Kauravas',
 'Kuru (W)':'Kuru realm: home of both warring parties','Kuru (E)':'Kuru realm: home of both warring parties'}
side_of={n:s for s,ns in named.items() for n in ns}
rows=[]
for i,(n,lab,x,y,cat) in enumerate(pts,1):
    lon,lat=fwd(np.array([x/1000.]),np.array([y/1000.]))
    if n in side_of: side,basis=side_of[n],'Named in source'
    elif cat==E or n.startswith('Kuru'): side,basis='Not stated','Not covered by source'
    else: side,basis='Kauravas','General statement in source (almost all other kingdoms sided with the Kauravas)'
    rows.append(dict(kid=i,name=n,map_label=lab,category=cat,side=side,side_basis=basis,note=notes.get(n,''),geometry=Point(float(lon[0]),float(lat[0]))))
g=gpd.GeoDataFrame(rows,crs='EPSG:4326'); g.to_file('kingdom_points.geojson',driver='GeoJSON')
print(len(g)); print(g.side.value_counts()); print(g[['name','geometry']].head(3)); print(g[g.name.isin(['Kasi','Kerala','Lanka','Gandhara'])][['name','geometry']])
