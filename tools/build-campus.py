import json,math,pickle,base64,numpy as np
from shapely.geometry import Polygon,LineString,Point,box,MultiLineString
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from shapely import contains_xy
from scipy import ndimage as N
O=pickle.load(open('geo/bld.pkl','rb'))
R=np.load('geo/rast.npz');g,dsm,last=R['g'],R['dsm'],R['last'];X0,Z0,s=-430,-530,.5;H,W=g.shape
def gz(x,z):
    i=min(max((x-X0)/s-.5,0),W-1.01);j=min(max((z-Z0)/s-.5,0),H-1.01);a,b=int(i),int(j);u,v=i-a,j-b
    return float((g[b,a]*(1-u)+g[b,a+1]*u)*(1-v)+(g[b+1,a]*(1-u)+g[b+1,a+1]*u)*v)
def samp(p,q):
    a,b,c,d=p.bounds;I,J=np.meshgrid(np.arange(int((a-X0)/s),int((c-X0)/s)+2),np.arange(int((b-Z0)/s),int((d-Z0)/s)+2));I=I.clip(0,W-1);J=J.clip(0,H-1)
    m=contains_xy(p,X0+(I+.5)*s,Z0+(J+.5)*s);v=last[J[m],I[m]];return float(np.percentile(v,q)) if len(v) else None
def rc(a,b,c,d,ax=None):
    ax=ax or('x' if c-a>d-b else 'z');xm,zm=(a+c)/2,(b+d)/2
    return ln(a,zm,c,zm,(d-b)/2) if ax=='x' else ln(xm,b,xm,d,(c-a)/2)
def ln(ax,az,bx,bz,h):
    l=math.hypot(bx-ax,bz-az);nx,nz=-(bz-az)/l*h,(bx-ax)/l*h
    return dict(p=Polygon([(ax+nx,az+nz),(bx+nx,bz+nz),(bx-nx,bz-nz),(ax-nx,az-nz)]),ax=[ax,az,bx,bz,h])
def po(*pts):return dict(p=Polygon(pts))
def mrr(P):
    c=list(P.minimum_rotated_rectangle.exterior.coords);a=math.dist(c[0],c[1]);b=math.dist(c[1],c[2])
    if a<b:c=c[1:]+[c[1]];a,b=b,a
    m=lambda p,q:((p[0]+q[0])/2,(p[1]+q[1])/2);A=m(c[0],c[3]) if len(c)>4 else m(c[0],c[3]);B=m(c[1],c[2]);
    if (A[0]>B[0] if abs(A[0]-B[0])>abs(A[1]-B[1]) else A[1]>B[1]):A,B=B,A
    return ln(*A,*B,b/2)
def part(sh,roof='flat',e=None,r=None,**k):
    d=dict(sh);d.update(roof=roof,e=e,r=r,**k);return d
F=lambda n:next(b['p'] for b in O if b['name']==n)
def fp(n):return dict(p=F(n))
G='gable';Hp='hip';D={}
def add(name,key,parts,**k):D[key]=dict(name=name,parts=parts,**k)
for n,key,e,rr in(('Armington Hall','armington',12,15.9),('Stevenson Hall','stevenson',11.5,15.5),('Douglass Hall','douglass',10.9,16.7)):add(n,key,[part(mrr(F(n)),G,e=e,r=rr)])
add('Babcock Hall','babcock',[part(mrr(F('Babcock Hall')),G,e=10.8,r=17)])
add('Bissman Hall','bissman',[part(rc(-69,-292.7,-55.6,-238.7),G,e=11.9,r=15.5)])
add('Andrews Hall','andrews',[part(rc(-293.3,-276.2,-279,-242),G,e=10.8,r=14.7),part(rc(-291,-283.2,-281.5,-276.2,'z'),G,e=8.8,r=12.1),part(rc(-291.8,-242,-282.3,-236.5,'z'),G,e=8.8,r=12.1),part(rc(-300,-264.5,-293.3,-256.5),Hp,e=3.6,r=5.6)])
add('Kenarden Lodge','kenarden',[part(rc(-331,-213.75,-281.7,-201.5),G,e=9.6,r=15),part(rc(-331,-213.75,-319.6,-161.2),G,e=9.6,r=15)])
add('Otelia Compton Hall','compton',[part(rc(15,-287.8,56.4,-274.2),G,e=9.6,r=15.1),part(rc(8.3,-281.5,22.7,-250.2),G,e=9.6,r=15.1),part(ln(13.5,-266,31,-283.5,6.6),G,e=9.6,r=15.1)])
add('Kittredge Dining Hall','kittredge',[part(rc(56.4,-294.2,83.3,-261),Hp,e=5,r=8),part(rc(83.3,-294.2,90.2,-284),Hp,e=5,r=8.5)])
add('Wagner Hall','wagner',[part(rc(122.5,-286.7,177.4,-273.3),G),part(rc(122.5,-273.3,131.6,-265),'flat',e=3.6)])
add('Bornhuetter Hall','bornhuetter',[part(rc(-107.4,-356,-65.5,-342.4),G,e=11.2,r=16.8),part(rc(-65.5,-389.8,-52.6,-355),G,e=11.2,r=16.6),part(po((-65.5,-355),(-52.6,-355),(-52.6,-352),(-56.8,-342.4),(-65.5,-342.4)),'flat',e=13.6)])
add('Gault Manor','gaultmanor',[part(rc(11.9,-358.2,47.4,-342.2),Hp,ins=.55),part(rc(24,-342.2,34,-338),'flat',e=9.2,open=1)])
add('Ebert Art Center','ebert',[part(rc(-215.3,-105.5,-175.2,-85.3),G),part(rc(-199.8,-85.3,-190.2,-81.7,'z'),G,e=13.4,r=16.5),part(rc(-198.5,-114.5,-191.5,-105.5),'flat',e=8),part(po((-215.3,-114),(-215.3,-119.5),(-207,-125),(-200,-127.2),(-191,-127.3),(-183,-124.8),(-174.9,-119.5),(-174.9,-114)),'flat')])
add('Galpin Hall','galpin',[part(rc(-281,-64.2,-266,-29.2),G,e=10,r=16.1),part(rc(-285,-52,-262.8,-40.6),'flat',e=12.4,par=1)])
add('Kauke Hall','kauke',[part(rc(-232.8,.5,-157,13),'flat',e=13.4,par=1),part(rc(-232.8,.5,-219.6,38.8),'flat',e=13.4,par=1),part(rc(-169.8,.5,-157,38.8),'flat',e=13.4,par=1),
  part(rc(-201.6,-1,-189.2,16.4),'flat',e=19.4,par=1),part(po((-219.6,13),(-214.8,13),(-219.6,17.8)),'flat',e=6.4,par=1),part(po((-169.8,13),(-174.6,13),(-169.8,17.8)),'flat',e=6.4,par=1)])
add('Taylor Hall','taylor',[part(rc(-322,56.5,-298,90),Hp,e=13.5,r=17),part(rc(-332.6,73.5,-293.4,90.5),Hp,e=13.5,r=17)])
add('McGaw Chapel','mcgaw',[part(fp('McGaw Chapel'),'flat',e=6.7),part(ln(-261.5,62.3,-234.6,56.4,1.4),'flat',e=13.4),part(ln(-262.5,88.5,-267.5,83,4),'flat',e=15.2),part(rc(-257,89,-251.5,98.3),'flat',e=9.8),part(rc(-239,89,-233.8,98.3),'flat',e=9.8),part(rc(-226.5,84,-220.5,91.8),'flat',e=8.6),part(rc(-268.8,49.4,-259,54.5),'flat',e=8.6)])
add('Timken Science Library in Frick Hall','timken',[part(rc(-150.4,79.6,-109.5,92),G,e=8.3,r=12.1),part(rc(-147,72.4,-111,79.6),'flat',e=8.2)])
add('Gault Library','gaultlib',[part(rc(-85,1.5,-57,27),Hp,e=11.2,r=16,ins=.8),part(rc(-79,27,-63,36.4),'flat',e=11)])
add('Andrews Library','andrewslib',[part(rc(-85,36.4,-57,91),Hp,e=10.8,r=15.6,ins=.9)])
add('Holden Hall','holden',[part(rc(6.9,53.3,19.4,106),G,e=9.9,r=14.9),part(rc(12.3,45,59.6,56.6),G,e=9.9,r=13.9),part(rc(17,93.2,52,103.8),G,e=9.9,r=14.8)])
add('Brush Hall','brush',[part(rc(61.5,63,74.8,89.2),G,e=7.6,r=12.9),part(po((61.5,63),(63.2,60),(65.6,58),(71,58),(73.4,60),(74.8,63)),'flat',e=8),part(po((61.5,89.2),(74.8,89.2),(73.4,92.2),(71,94.4),(65.6,94.4),(63.2,92.2)),'flat',e=8)])
add('Rubbermaid Center','rubbermaid',[part(rc(90.8,93,115.4,104.2),'flat',e=4),part(rc(98,91,108,104.2),'flat',e=6)])
add('Lowry Student Center','lowry',[part(fp('Lowry Student Center'),'flat',e=8.6),part(rc(31,-24.8,64,-3),'flat',e=10.3),part(rc(64.3,-20.8,76.6,-1),Hp,e=9.5,r=13.4,ins=.4),part(rc(36.5,-2.5,67,6.5),'flat',e=10.6)])
add('Armington Physical Education Center / Timken Gymnasium','pec',[part(rc(54.5,-154.9,93.4,-87.3),'flat',e=8.6),part(rc(93.4,-153.3,131.6,-102.3),'flat',e=8.8)])
add('Scot Center','scot',[part(po((93.4,-102.3),(114.5,-102.3),(114.5,-61.8),(93.4,-61.8)),'flat',e=9.8),part(rc(106,-69.5,113.4,-61.4),'flat',e=17.6),part(ln(114.4,-73.8,206.5,-81.5,28.2),Hp,e=8.4,r=18.6,ins=.5)])
add('Papp Stadium stand','stand',[part(ln(202,56,263,95,7.5),'stand',e=4.6)])
add('Freedlander Theatre','freedlander',[part(rc(-310.6,164,-271,196.4),'flat',e=8.2),part(rc(-296.3,148,-271,165),'flat',e=10.6),part(rc(-296.5,178.7,-271,189.4),'flat',e=16.7),part(rc(-296.4,165,-271,178.7),'flat',e=10.7)])
add('Wishart Hall','wishart',[part(rc(-342,141.5,-324.2,173),'flat',e=10.2),part(rc(-324.2,149.9,-296.5,161.6),'flat',e=5.9),part(rc(-310.6,161,-296.5,164.2),'flat',e=5.9)])
add('Scovel Hall','scovel',[part(rc(-240.8,139.8,-225.8,176.8),G,e=13.6,r=16.3,par=1),part(rc(-248.3,151.2,-240.8,165.6,'x'),G,e=13.4,r=15.8),part(rc(-240.8,176.8,-225.8,182.4),'flat',e=7.6)])
add('Burton D. Morgan Hall','morgan',[part(rc(-241.2,191.3,-227,230),G,e=16.6,r=19.4,asym=1),part(rc(-264,213,-241.2,228.6),G,e=12.2,r=14.6),part(rc(-260.3,206.5,-251,213),'flat',e=8.6),part(po((-227,209),(-222,209),(-219.4,229),(-227,229)),'flat',e=7.6),part(rc(-245,193.5,-241.2,204),'flat',e=9.4)])
add('Severance Hall','severance',[part(rc(-167.3,141,-149,178),'flat',e=14.6,par=1),part(rc(-149,150,-139.3,178),'flat',e=15,par=1)])
add('Ruth W. Williams Hall of Life Science','williams',[part(po((-169.6,178),(-143,178),(-143,191),(-137.8,191),(-131.6,232),(-151,232),(-151,237),(-158,237),(-158,232),(-170.8,232),(-171,193)),'flat',e=14.2),part(rc(-151.5,187.5,-144,207.5),'flat',e=16.4)])
add('Scheide Music Center','scheide',[part(rc(-3,152,10,188),Hp,e=5.6,r=10,ins=.6),part(rc(1.5,142.8,34,160),Hp,e=5,r=9.6,ins=.6),part(rc(33.3,140,40.6,161),'flat',e=11.2),part(rc(40.6,143,71,160.5),'flat',e=6.4),part(rc(33.3,160.5,64,176),'flat',e=10.6),part(rc(10,184.5,33.3,190.4),'flat',e=4.6),part(rc(28.5,160,33.3,184.5),'flat',e=4.6),part(rc(10,160,28.5,184.5),'flat',e=1.2)])
add('Luce Hall','luce',[part(rc(-3.4,235.3,14.8,249),G),part(ln(18,248.4,38,250.6,7.1),G),part(ln(40.4,257.2,58.6,261.2,7.1),G),part(ln(13,243,20,246.5,3.2),'flat',e=10.4),part(ln(36,250,42.5,254.5,3.2),'flat',e=10.4)])
add('Longbrake Student Wellness Center','longbrake',[part(fp('Longbrake Student Wellness Center'),'flat',e=3.4),part(rc(85.5,-362,128.7,-349),Hp,e=3.6,r=7.4),part(rc(111,-380.6,122.7,-355,'z'),Hp,e=3.6,r=6.6),part(rc(98,-346,134,-335.2),Hp,e=3.6,r=7)])
add('Gault Alumni Center','alumni',[part(fp('Gault Alumni Center'),'flat',e=4),part(rc(-73,211,-58.5,223),Hp,e=8.4,r=12.4,ins=1)])
add("President's Home",'president',[part(rc(-107,151.6,-84.5,159.5),G,e=6.2,r=10.6),part(rc(-109,155,-103,160),'flat',e=4.6)])
add('Gault Admissions Center','admissions',[part(rc(-182,266.5,-153,281),Hp,e=8.6,r=11.8)])
add('Gault Schoolhouse','schoolhouse',[part(mrr(F('Gault Schoolhouse')),Hp,e=11.8,r=16.6)])
add('Westminster Cottage','westcottage',[part(fp('Westminster Cottage'),'flat',e=7),part(mrr(F('Westminster Cottage')),Hp,e=9,r=12.6)])
add('Miller Manor','miller',[part(mrr(F('Miller Manor')),Hp,e=7,r=10.8)])
add('Westinghouse Power Plant','power',[part(rc(350.4,94.4,375.4,113),'flat',e=13),part(rc(357,97,375.4,111),'flat',e=20.8),part(rc(364.5,69.8,375.9,89.5),'flat',e=3.2)])
# power plant: from footprints near (357,100)
used=[unary_union([q['p'] for q in b['parts']]) for k,b in D.items() ];allu=unary_union(used)
for b in O:
    if b['p'].intersection(allu).area>.25*b['p'].area:continue
    q=b['q'];gm=b['gmed']
    if q[4]-gm<2.4:continue
    m=mrr(b['p']);ev=max(2.4,min(b['eave']-gm,7.5));rd=q[4]-gm
    e2=max(2.6,min(rd-.3,(q[1]-gm)*.55+ev*.45 if q[1]>gm+2 else rd*.62))
    big=b['p'].area>420
    D['h%d'%len(D)]=dict(name=b['name'],house=1,parts=[part(dict(p=b['p']),'flat',e=(rd if big else e2)-.05)]+([] if big else [part(m,G,e=e2,r=max(rd+.3,e2+1.2))]))
out=[]
rd2=lambda v:round(float(v),2)
for key,b in D.items():
    P=b['parts'];U=unary_union([q['p'].buffer(.03,join_style=2) for q in P if not q.get('open')])
    U=U if U.geom_type=='Polygon' else max(U.geoms,key=lambda a:a.area) if b.get('house') else U
    polys=[U] if U.geom_type=='Polygon' else list(U.geoms)
    per=[gz(*l.interpolate(t,True).coords[0]) for po_ in polys for l in[po_.buffer(1.2).exterior] for t in np.linspace(0,1,60,endpoint=False)]
    gm=float(np.median(per))
    for i,q in enumerate(P):
        if q.get('e') is not None:q['E']=gm+q['e'];q['R']=gm+q['r'] if q.get('r') else q['E']
        elif q['roof'] in(G,Hp):
            a=q['ax'];L=LineString([(a[0],a[1]),(a[2],a[3])]);h=a[4]
            mid=L.interpolate(.5,True)
            q['R']=samp(L.buffer(.8,cap_style=2),60)
            edge=q['p'].buffer(-.4).difference(L.buffer(h-1.3,cap_style=2))
            hi=samp(edge,50);nxt=samp(q['p'].difference(L.buffer(h*.5+.7,cap_style=2)).intersection(L.buffer(h*.5+1.2,cap_style=2)),50)
            # line fit from half-way to ridge
            sl=(q['R']-nxt)/(h*.5+.95) if nxt else .5
            q['E']=max(hi-1.2,min(hi,q['R']-sl*h));
        else:q['E']=samp(q['p'].buffer(-1),50);q['R']=q['E']
    f0=float(np.percentile(per,80))+.3
    walls=[]
    def emit(line,y0,y1,own,n,low):
        c=list(line.coords)
        for a,c2 in zip(c,c[1:]):
            if math.dist(a,c2)<.12:continue
            walls.append([rd2(a[0]),rd2(a[1]),rd2(c2[0]),rd2(c2[1]),None if y0 is None else rd2(y0),rd2(y1),own])
    order=sorted([i for i in range(len(P)) if not P[i].get('open')],key=lambda i:-P[i]['E'])
    for q in polys:
        q=orient(q.simplify(.05),1)
        for ringc in[q.exterior,*q.interiors]:
            c=list(ringc.coords)
            for a,c2 in zip(c,c[1:]):
                if math.dist(a,c2)<.12:continue
                sg=LineString([a,c2])
                rem=sg
                for i in order:
                    if rem.is_empty:break
                    hit=rem.intersection(P[i]['p'].buffer(.12,join_style=2))
                    for h in(hit.geoms if hasattr(hit,'geoms') else [hit]):
                        if h.geom_type=='LineString' and h.length>.12:emit(h if (h.coords[-1][0]-h.coords[0][0])*(c2[0]-a[0])+(h.coords[-1][1]-h.coords[0][1])*(c2[1]-a[1])>0 else LineString(h.coords[::-1]),None,P[i]['E'],i,None,0)
                    rem=rem.difference(P[i]['p'].buffer(.12,join_style=2))
    for i in order:
        c=list(orient(P[i]['p'],1).exterior.coords);bd=unary_union([q.boundary for q in polys]).buffer(.1)
        cut=[P[j]['p'].boundary for j in order if j!=i]
        for a,c2 in zip(c,c[1:]):
            sg=LineString([a,c2]);rem=sg.difference(bd)
            for l in(rem.geoms if hasattr(rem,'geoms') else [rem]):
                if l.is_empty or l.length<.15:continue
                ts=[0,l.length]
                for q in cut:
                    x=l.intersection(q)
                    for p in(x.geoms if hasattr(x,'geoms') else [x]):
                        if not p.is_empty:
                            for cc in p.coords:ts.append(l.project(Point(cc)))
                ts=sorted(set(round(t,2) for t in ts));dx,dz=(c2[0]-a[0])/sg.length,(c2[1]-a[1])/sg.length
                for t0,t1 in zip(ts,ts[1:]):
                    if t1-t0<.12:continue
                    m=l.interpolate((t0+t1)/2);nb=[P[j]['E'] for j in order if j!=i and contains_xy(P[j]['p'],m.x+dz*.15,m.y-dx*.15)]
                    lo=max(nb) if nb else None
                    if lo is not None and lo<P[i]['E']-.15:emit(LineString([l.interpolate(t0),l.interpolate(t1)]),lo,P[i]['E'],i,None,1)
    B=dict(k=key,n=b['name'],g=rd2(gm),f=rd2(f0),w=walls,parts=[])
    if b.get('house'):B['h']=1
    for q in P:
        d=dict(e=rd2(q['E']),t=q['roof'],p=[[rd2(x),rd2(z)] for x,z in orient(q['p'],1).exterior.coords[:-1]])
        if q['R']>q['E']+.05:d['r']=rd2(q['R'])
        if 'ax' in q:d['ax']=[rd2(v) for v in q['ax']]
        for a in('par','ins','open'):
            if a in q:d[a]=q[a]
        B['parts'].append(d)
    out.append(B)
    if not b.get('house'):print(key,'g%.1f f0+%.2f'%(gm,f0-gm),[(round(q['E']-gm,1),round(q['R']-gm,1)) for q in P],len(walls),'w')
allB=unary_union([q['p'] for b in D.values() for q in b['parts']]);allBb=allB.buffer(.8)
# trees
hh=dsm-g;hh[hh>38]=0
I,J=np.meshgrid(np.arange(W),np.arange(H));inside=contains_xy(allBb,X0+(I+.5)*s,Z0+(J+.5)*s);hh[inside]=0
# keep canopies only: remove thin poles
c=N.grey_opening(N.grey_closing(hh,size=(7,7)),size=(5,5));sm=N.gaussian_filter(c,3.2)
trees=[]
mx=(sm==N.maximum_filter(sm,size=13))&(sm>2.4)
js,is_=np.nonzero(mx);lab=np.zeros((H,W),int);lab[js,is_]=np.arange(1,len(js)+1)
from scipy.ndimage import watershed_ift
mk=lab.astype(np.int32);mk[(c<1.8)&(mk==0)]=-1
ws=watershed_ift((255-np.clip(sm*8,0,255)).astype(np.uint8),mk)
area=np.bincount(ws[ws>0],minlength=len(js)+1)*s*s
for n,(j,i) in enumerate(zip(js,is_),1):
    r=math.sqrt(area[n]/math.pi);ht=float(c[max(0,j-3):j+4,max(0,i-3):i+4].max())
    if r<.8 or ht<3:continue
    x,z=X0+(i+.5)*s,Z0+(j+.5)*s
    pth=[(x,z,r,ht)]
    trees.append([round(x,1),round(z,1),round(ht,1),round(min(r*1.12,8),1)])
print('trees',len(trees),np.percentile([t[2] for t in trees],[10,50,90]),np.percentile([t[3] for t in trees],[10,50,90]))
# osm
from pyproj import Transformer
k=math.cos(math.radians(40.8110));T=Transformer.from_crs(4326,3857,always_xy=True);ox,oy=T.transform(-81.9340,40.8110)
def L(p):
    x,y=T.transform(p['lon'],p['lat']);return round((x-ox)*k,2),round(-(y-oy)*k,2)
ways=[];areas=[];bb=box(-428,-528,428,528);sf={}
for e in json.load(open('osm/osm.json'))['elements']:
    t=e.get('tags',{})
    if e['type']!='way' or 'geometry' not in e:continue
    pts=[L(p) for p in e['geometry']]
    if 'highway' in t:
        h=t['highway'];sf[(h,t.get('surface'))]=sf.get((h,t.get('surface')),0)+1
        w={'residential':7.5,'tertiary':8.5,'secondary':10,'primary':11.5,'service':5,'footway':2.1,'path':1.8,'cycleway':2.4,'steps':2.2}.get(h,3)
        if t.get('service')=='parking_aisle':w=6
        l=LineString(pts).intersection(bb)
        for q in(l.geoms if hasattr(l,'geoms') else [l]):
            if q.geom_type=='LineString' and len(q.coords)>1:ways.append(dict(h=h,s=t.get('surface',''),n=t.get('name',''),c=t.get('footway',''),w=w,p=[[rd2(x),rd2(z)] for x,z in q.simplify(.15).coords]))
    kind=None
    if t.get('amenity')=='parking':kind='parking'
    elif t.get('leisure')=='pitch':kind='pitch:'+t.get('sport','')
    elif t.get('natural') in('sand','water','wood'):kind=t['natural']
    elif t.get('leisure') in('garden','bleachers'):kind=t['leisure']
    elif t.get('barrier')=='fence':kind='fence'
    if kind and len(pts)>2 and bb.contains(Point(pts[0])):areas.append(dict(k=kind,n=t.get('name',''),p=pts))
print(sf);print([(a['k'],a['n'],a['p'][0]) for a in areas])
from shapely.strtree import STRtree
wl=[LineString(w['p']).buffer(w['w']/2+.7) for w in ways];tr=STRtree(wl);keep=[]
for t in trees:
    x,z=t[0],t[1];ok=False
    for rr in(0,1.5,2.5,3.5):
        for a in range(8 if rr else 1):
            p=Point(x+rr*math.cos(a*.785),z+rr*math.sin(a*.785))
            if len(tr.query(p,predicate='within'))==0 and not contains_xy(allBb,p.x,p.y):ok=True;break
        if ok:break
    if ok:t[0],t[1]=round(p.x,1),round(p.y,1);keep.append(t)
trees=keep;print('kept',len(trees))
from collections import Counter
print('max pts',[(X0+i/2,Z0+j/2,float((dsm-g)[j,i])) for j,i in [np.unravel_index(k,dsm.shape) for k in np.argsort((dsm-g).ravel())[-6:]]])
# terrain 2m
st=2;gx=np.arange(X0,431,st);gz_=np.arange(Z0,531,st)
ti=np.clip(((gx-X0)/s).astype(int),0,W-1);tj=np.clip(((gz_-Z0)/s).astype(int),0,H-1);t=N.gaussian_filter(g,1)[np.ix_(tj,ti)]
arr=np.round((t-290)*100).astype('<u2')
json.dump(dict(t=dict(x0=X0,z0=Z0,s=st,nx=len(gx),nz=len(gz_),b=base64.b64encode(arr.tobytes()).decode()),b=out,trees=trees,ways=ways,areas=areas),open('site/campus.json','w'),separators=(',',':'))
import os;print(os.path.getsize('site/campus.json'),len(out),'buildings',len(ways))
