"""La scène du fond, faite dans Blender avec les textures de Trailers Vision (DiamondIsntHere et Roxtro, CC BY 4.0), à décompresser dans dessins/pack.
Usage : blender -b --factory-startup -P dessins/scene.py -- <dossier de sortie> <pourcentage> <échantillons>"""
import bpy,json,math,random,os,sys
from mathutils import Matrix,Vector
D_=os.path.dirname(os.path.abspath(__file__)); T=D_+'/pack/assets/minecraft/textures/'
OUT,PCT,SPP=sys.argv[sys.argv.index('--')+1:][:3]; PCT=int(PCT); SPP=int(SPP)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; R=random.Random(5); D=math.radians
mats={}
def mat(path,tint=None,glow=0,rough=.75):
    k=(path,tint,glow)
    if k in mats: return mats[k]
    m=bpy.data.materials.new(os.path.basename(path)); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(path,check_existing=True); t.interpolation='Closest'; c=t.outputs[0]
    if tint:
        x=n.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1
        a=[s for s in x.inputs if s.type=='RGBA']; l.new(c,a[0]); a[1].default_value=(*[(v/255)**2.2 for v in tint],1); c=next(s for s in x.outputs if s.type=='RGBA')
    l.new(c,b.inputs['Base Color']); l.new(t.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=rough
    if glow: l.new(c,b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=glow
    mats[k]=m; return m
class M:
    """Collects textured quads: four corners and four uvs each."""
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.mi=[];s.ms=[]
    def quad(s,p,uv,m):
        i=len(s.v); s.v+=[tuple(q) for q in p]; s.f.append((i,i+1,i+2,i+3)); s.uv+=uv
        if m not in s.ms: s.ms.append(m)
        s.mi.append(s.ms.index(m))
    def done(s,name,mx=Matrix()):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); u=me.uv_layers.new()
        for i,q in enumerate(s.uv): u.data[i].uv=q
        for m in s.ms: me.materials.append(m)
        for p,i in zip(me.polygons,s.mi): p.material_index=i
        o=bpy.data.objects.new(name,me); o.matrix_world=mx; sc.collection.objects.link(o); return o
SQ=[(0,0),(1,0),(1,1),(0,1)]
def block(q,x,y,z,top,side=None,bottom=None,s=1,skip=()):
    side=side or top; bottom=bottom or top; a,b,c=x,y,z; X,Y,Z=x+s,y+s,z+s
    for n,p,m in (('t',[(a,b,Z),(X,b,Z),(X,Y,Z),(a,Y,Z)],top),('b',[(a,Y,c),(X,Y,c),(X,b,c),(a,b,c)],bottom),('s',[(a,b,c),(X,b,c),(X,b,Z),(a,b,Z)],side),('e',[(X,b,c),(X,Y,c),(X,Y,Z),(X,b,Z)],side),('n',[(X,Y,c),(a,Y,c),(a,Y,Z),(X,Y,Z)],side),('w',[(a,Y,c),(a,b,c),(a,b,Z),(a,Y,Z)],side)):
        if n not in skip: q.quad(p,SQ,m)
def cross(q,x,y,z,m,s=1):
    for (a,b),(c,d) in (((.12,.12),(.88,.88)),((.12,.88),(.88,.12))): q.quad([(x+a*s,y+b*s,z),(x+c*s,y+d*s,z),(x+c*s,y+d*s,z+s),(x+a*s,y+b*s,z+s)],SQ,m)
r2=math.sqrt(.5); C=Vector((0,0))
def at(r,f): return ((r+f)*r2,(f-r)*r2)      # right / beyond on the picture, in blocks
b=lambda n:T+'block/'+n+'.png'
GR=(158,216,104); LE=(132,190,80)
grass=mat(b('grass_block_top'),GR); gside=mat(b('grass_block_side')); dirt=mat(b('dirt'))
# --- ground, with a few steps
def h(x,y):
    f=(x+y)*r2; r=(x-y)*r2
    e=math.sin(x*.21+1)*1.3+math.cos(y*.19)*1.3
    if f>17+e: return 2 if f>21+e else 1
    if r>19.5+e and f<-7: return 1
    if r<-20+e: return 1
    return 0
g=M(); N=46
for x in range(-N,N):
    for y in range(-N,N):
        z=h(x,y); g.quad([(x,y,z),(x+1,y,z),(x+1,y+1,z),(x,y+1,z)],SQ,grass)
        for dx,dy,p in ((-1,0,[(0,1),(0,0)]),(0,-1,[(0,0),(1,0)])):
            for k in range(h(x+dx,y+dy),z): 
                (a,c),(d,e)=p; m=gside if k==z-1 else dirt; g.quad([(x+a,y+c,k),(x+d,y+e,k),(x+d,y+e,k+1),(x+a,y+c,k+1)],SQ,m)
                if k==z-1: g.quad([(x+a+dx*.004,y+c+dy*.004,k),(x+d+dx*.004,y+e+dy*.004,k),(x+d+dx*.004,y+e+dy*.004,k+1),(x+a+dx*.004,y+c+dy*.004,k+1)],SQ,mat(b('grass_block_side_overlay'),GR))
g.done('ground')
busy=set()
def hold(x,y,k=1):
    for i in range(-k,k+1):
        for j in range(-k,k+1): busy.add((int(math.floor(x))+i,int(math.floor(y))+j))
# --- rails: a list of grid corners
def rails(pts):
    path=[]
    for (x,y),(X,Y) in zip(pts,pts[1:]):
        n=max(abs(X-x),abs(Y-y)); path+=[(x+(X-x)*i//n,y+(Y-y)*i//n) for i in range(n)]
    path.append(pts[-1]); q=M()
    for i,(x,y) in enumerate(path):
        p=path[i-1] if i else None; n=path[i+1] if i+1<len(path) else None; d=[(t[0]-x,t[1]-y) for t in(p,n) if t]; z=h(x,y)+.07; hold(x,y,0)
        c=[(x,y,z),(x+1,y,z),(x+1,y+1,z),(x,y+1,z)]; turn=0; name='rail'
        if len(d)==2 and d[0][0]!=-d[1][0]:
            name='rail_corner'; turn={((0,-1),(1,0)):0,((0,1),(1,0)):1,((-1,0),(0,1)):2,((-1,0),(0,-1)):3}[tuple(sorted(d))]
        elif d[0][0]: turn=1
        uv=SQ[-turn:]+SQ[:-turn] if turn else SQ
        q.quad(c,uv,mat(b(name)))
    q.done('rails')
rails([(-44,6),(-5,6),(-5,17),(21,17),(21,-21),(3,-21),(3,-44)])
# --- game models, from the game's own boxes
def part(q,boxes,pos,rot,tex,tw,th,m):
    mx=Matrix.Translation(pos)@Matrix.Rotation(rot[2],4,'Z')@Matrix.Rotation(rot[1],4,'Y')@Matrix.Rotation(rot[0],4,'X')
    for u,v,x,y,z,w,hh,d in boxes:
        X,Y,Z=x+w,y+hh,z+d; t=[(x,y,z),(X,y,z),(X,Y,z),(x,Y,z)]; l=[(x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z)]
        a,b_,c,e,f=u+d,u+d+w,u+d+w+d,u+d+2*w,u+2*d+2*w
        for p,(u0,v0,u1,v1) in (([l[1],l[0],t[0],t[1]],(a,v,b_,v+d)),([t[2],t[3],l[3],l[2]],(b_,v+d,e,v)),([t[0],l[0],l[3],t[3]],(u,v+d,a,v+d+hh)),([t[1],t[0],t[3],t[2]],(a,v+d,b_,v+d+hh)),([l[1],t[1],t[2],l[2]],(b_,v+d,c,v+d+hh)),([l[0],l[1],l[2],l[3]],(c,v+d,f,v+d+hh))):
            o=[mx@Vector(k) for k in p]; q.quad([(-k.x/16,-k.z/16,-k.y/16) for k in o],[(i/tw,1-j/th) for i,j in((u1,v0),(u0,v0),(u0,v1),(u1,v1))],m)
def place(o,r,f,z,turn,s=1):
    x,y=at(r,f); o.matrix_world=Matrix.Translation((x,y,z))@Matrix.Rotation(D(turn),4,'Z')@Matrix.Scale(s,4); return o
def wither(r,f,z,turn,s):
    w=T+'entity/wither/wither.png'; m=mat(w,rough=.6); q=M(); a=.2; rb=[(0,22,0,0,0,3,10,3)]+[(24,22,-4,k,.5,11,2,2) for k in(1.5,4,6.5)]
    part(q,[(0,16,-10,3.9,-.5,20,3,3)],(0,0,0),(0,0,0),w,64,64,m); part(q,rb,(-2,6.9,-.5),(a,0,0),w,64,64,m)
    part(q,[(12,22,0,0,0,3,6,3)],(-2,6.9+math.cos(a)*10,-.5+math.sin(a)*10),(.95,0,0),w,64,64,m)
    part(q,[(0,0,-4,-4,-4,8,8,8)],(0,0,0),(.18,.12,0),w,64,64,m)
    part(q,[(32,0,-4,-4,-4,6,6,6)],(-8,4,0),(.3,.45,0),w,64,64,m); part(q,[(32,0,-4,-4,-4,6,6,6)],(10,4,0),(.1,-.4,0),w,64,64,m)
    return place(q.done('wither'),r,f,z,turn,s)
def cart(x,y,turn,load):
    q=M(); w=T+'entity/minecart/minecart.png'; m=mat(w,rough=.5); H=math.pi/2
    part(q,[(0,10,-10,-8,-1,20,16,2)],(0,4,0),(H,0,0),w,64,32,m)
    for p,a in(((-9,4,0),3*H),((9,4,0),H),((0,4,-7),2*H),((0,4,7),0)): part(q,[(0,0,-8,-9,-1,16,8,2)],p,(0,a,0),w,64,32,m)
    o=q.done('cart',Matrix.Translation((x+.5,y+.5,h(x,y)+.42))@Matrix.Rotation(D(turn),4,'Z'))
    if load=='tnt': q=M(); block(q,-.375,-.375,-.12,mat(b('tnt_top')),mat(b('tnt_side')),s=.75); q.done('load',o.matrix_world)
    else: chest(None,None,None,None,.75,40,o.matrix_world@Matrix.Translation((-.375,.375,-.12)))
def chest(r,f,z,turn,s,lid,mx=None):
    q=M(); w=T+'entity/chest/normal.png'; m=mat(w)
    # chest boxes have y up: flip through a half turn about x
    def up(boxes,pos,a):
        q2=M(); part(q2,boxes,(0,0,0),(a,0,0),w,64,64,m)
        for i in range(0,len(q2.v),4): q.quad([(-k[0]+pos[0]/16,k[1]-pos[2]/16,-k[2]+pos[1]/16) for k in q2.v[i:i+4]],q2.uv[i:i+4],m)
    up([(0,19,1,0,1,14,10,14)],(0,0,0),0); up([(0,0,1,0,0,14,5,14),(0,0,7,-2,14,2,4,1)],(0,9,1),-D(lid)); o=q.done('chest')
    if mx is None: return place(o,r,f,z,turn,s)
    o.matrix_world=mx@Matrix.Scale(s,4)
def sword(path,r,f,z,s,turn=0,lean=0):
    im=bpy.data.images.load(path,check_existing=True); w,hh=im.size; px=list(im.pixels); q=M(); m=mat(path,rough=.35)
    on=lambda i,j:0<=i<w and 0<=j<hh and px[(j*w+i)*4+3]>.3
    for i in range(w):
        for j in range(hh):
            if not on(i,j): continue
            a,c,e,d=i/w-.5,j/hh-.5,1/w,.5/w; uv=[((i+.5)/w,(j+.5)/hh)]*4; A,Cc=a+e,c+e
            q.quad([(a,-d,c),(A,-d,c),(A,-d,Cc),(a,-d,Cc)],uv,m); q.quad([(A,d,c),(a,d,c),(a,d,Cc),(A,d,Cc)],uv,m)
            if not on(i-1,j): q.quad([(a,d,c),(a,-d,c),(a,-d,Cc),(a,d,Cc)],uv,m)
            if not on(i+1,j): q.quad([(A,-d,c),(A,d,c),(A,d,Cc),(A,-d,Cc)],uv,m)
            if not on(i,j-1): q.quad([(a,d,c),(A,d,c),(A,-d,c),(a,-d,c)],uv,m)
            if not on(i,j+1): q.quad([(a,-d,Cc),(A,-d,Cc),(A,d,Cc),(a,d,Cc)],uv,m)
    o=q.done('item'); x,y=at(r,f); o.matrix_world=Matrix.Translation((x,y,z))@Matrix.Rotation(D(-45+turn),4,'Z')@Matrix.Rotation(D(lean),4,'Y')@Matrix.Rotation(D(-35),4,'X')@Matrix.Scale(s,4)
def modele(nom,r,f,z,turn,s,pitch=0,roll=0):
    q=M()
    for p,c in json.load(open(D_+'/modeles/'+nom+'.json'))['quads']:
        d=[math.dist(p[0],p[1])/16,math.dist(p[1],p[2])/16]; q.quad([(o[0]/16,-o[2]/16,o[1]/16) for o in p][::-1],[(0,d[1]),(d[0],d[1]),(d[0],0),(0,0)],mat(D_+'/textures/grain.png',tuple(c)))
    o=q.done(nom); x,y=at(r,f); o.matrix_world=Matrix.Translation((x,y,z))@Matrix.Rotation(D(turn),4,'Z')@Matrix.Rotation(D(pitch),4,'X')@Matrix.Rotation(D(roll),4,'Y')@Matrix.Scale(s,4); return o
# --- trees
def tree(r,f,kind,s=1):
    x,y=[int(round(v)) for v in at(r,f)]; z=h(x,y); hold(x,y,1); q=M(); k={}
    leaf,log={'cherry':(mat(b('cherry_leaves')),'cherry_log'),'oak':(mat(b('oak_leaves'),LE),'oak_log'),'spruce':(mat(b('spruce_leaves'),(104,170,104)),'spruce_log')}[kind]
    lm=(mat(b(log+'_top')),mat(b(log)))
    if kind=='spruce':
        H=R.randint(8,10)
        for i in range(H): k[(0,0,i)]=lm
        rad={0:0}
        for i in range(2,H+2):
            t=H+1-i; q_=0 if t==0 else 1 if t in(1,2) else (2 if t%2 else 1) if t<5 else (3 if t%2 else 2)
            for a in range(-q_,q_+1):
                for c in range(-q_,q_+1):
                    if abs(a)+abs(c)<=q_+(q_>1): k.setdefault((a,c,i),leaf)
    else:
        H=R.randint(4,5); rr=3 if kind=='cherry' else 2
        for i in range(H): k[(0,0,i)]=lm
        for i in range(H-2,H+2):
            q_=rr if i<H else rr-1
            for a in range(-q_,q_+1):
                for c in range(-q_,q_+1):
                    if a*a+c*c<=q_*q_+((3 if rr==3 else 1) if i<H else 0) and not(i==H+1 and a*a+c*c>1+(rr-2)*2): k.setdefault((a,c,i),leaf)
    for (a,c,i),m in k.items():
        t,sd=m if isinstance(m,tuple) else (m,m); sk=[n for n,o in(('t',(a,c,i+1)),('b',(a,c,i-1)),('s',(a,c-1,i)),('n',(a,c+1,i)),('e',(a+1,c,i)),('w',(a-1,c,i))) if o in k and k[o]==m]
        block(q,x+a,y+c,z+i,t,sd,t,skip=sk)
    q.done('tree')
def crystal(r,f,H,s=1):
    x,y=[int(round(v)) for v in at(r,f)]; z=h(x,y); hold(x,y,2); q=M(); am=mat(b('amethyst_block'),glow=.25,rough=.3); cl=mat(b('amethyst_cluster'),glow=.6)
    for a in range(-2,3):
        for c in range(-2,3):
            d=abs(a)+abs(c); t=H if d==0 else H-2-R.randint(0,1) if d==1 else H//3-R.randint(0,1) if d==2 else 0
            for i in range(max(t,0)): block(q,x+a,y+c,z+i,am)
            if t>0: cross(q,x+a,y+c,z+t,cl)
            elif d==3: block(q,x+a,y+c,z-.96,mat(b('calcite')))
    q.done('crystal')
# --- the letter: the Z of the logo, every pixel raised
im=bpy.data.images.load(D_+'/textures/lettre.png'); iw,ih=im.size; px=list(im.pixels); am=mat(D_+'/textures/lettre.png',glow=.1,rough=.4)
on=lambda i,j:0<=i<32 and 0<=j<32 and px[((ih-1-(16+j))*iw+i)*4+3]>.5
lx,ly=at(11.3,-3.4); e=15.5/32; TH=3.6; q=M(); X0,Y0=lx-16*e,ly+16*e
def uvq(u,v): a,c,d,f=(u+.02)/iw,(u+.98)/iw,1-(v+.98)/ih,1-(v+.02)/ih; return [(a,d),(c,d),(c,f),(a,f)]
def flat(name,col):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); n.inputs['Base Color'].default_value=(*col,1); n.inputs['Roughness'].default_value=.6; return m
dark=flat('base',(.016,.008,.03)); full={(i,j) for i in range(32) for j in range(32) if on(i,j)}
def raised(cells,z0,z1,top,side):
    for i,j in cells:
        x,y=X0+i*e,Y0-(j+1)*e; q.quad([(x,y,z1),(x+e,y,z1),(x+e,y+e,z1),(x,y+e,z1)],uvq(i,16+j) if top else SQ,top or dark)
        for d,c in (((0,1),[(x,y),(x+e,y)]),((1,0),[(x+e,y),(x+e,y+e)]),((0,-1),[(x+e,y+e),(x,y+e)]),((-1,0),[(x,y+e),(x,y)])):
            if (i+d[0],j+d[1]) in cells: continue
            k=8 if side else 1
            for t in range(k):
                a,b_=z0+(z1-z0)*t/k,z0+(z1-z0)*(t+1)/k; (r,f),(r2_,f2)=c
                q.quad([(r,f,a),(r2_,f2,a),(r2_,f2,b_),(r,f,b_)],uvq(8+(i+j)%16,15-t*2) if side else SQ,am if side else dark)
base={(i+a,j+c) for i,j in full for a in range(-2,3) for c in range(-2,3)}
# the base also fills the holes of the face
seen={(-4,-4)}; todo=[(-4,-4)]
while todo:
    i,j=todo.pop()
    for a,c in ((1,0),(-1,0),(0,1),(0,-1)):
        k=(i+a,j+c)
        if -4<=k[0]<36 and -4<=k[1]<36 and k not in base and k not in seen: seen.add(k); todo.append(k)
base|={(i,j) for i in range(-3,35) for j in range(-3,35) if (i,j) not in seen}
raised(base,0,.55,None,False); raised(full,.55,TH,am,True); q.done('letter').matrix_world=Matrix.Translation((lx,ly,0))@Matrix.Rotation(D(-45),4,'Z')@Matrix.Translation((-lx,-ly,0))
for i in range(-13,14):
    for j in range(-13,14):
        if abs((i-j)*r2)<9.8 and abs((i+j)*r2)<9.8: busy.add((int(lx)+i,int(ly)+j))
wither(3.2,7.5,6.6,160,3.5)
x,y=[int(v) for v in at(9,14.5)]; q=M(); tn=(mat(b('tnt_top')),mat(b('tnt_side')),mat(b('tnt_bottom'))); block(q,x,y,h(x,y),*tn,s=3); block(q,x+3.4,y+.3,h(x,y),*tn,s=2); block(q,x+.5,y+.4,h(x,y)+3,*tn,s=2); q.done('tnt'); hold(x+1,y+1,3)
x,y=at(16,10.5); hold(x,y,2); chest(16,10.5,h(x,y),-45,3,42)
cart(21,-3,90,'tnt'); cart(21,-1,90,'chest'); cart(8,17,0,'tnt')
modele('biplan',-11,8,6.6,150,1.25,8,-8)
modele('soucoupe',-2.6,12,4.6,-120,.95,8,-6)
modele('golem',15.5,-16.5,0,-195,1.8)
sword(D_+'/textures/epee.png',22,8.5,3.4,4,0,-20)
for t in [(-17,12,'cherry'),(-22,4,'oak'),(-19,19,'spruce'),(-11,20,'spruce'),(22,18,'cherry'),(27,11,'spruce'),(-27,-9,'spruce'),(-1,20,'oak'),(15,22,'spruce'),(4,23,'cherry'),(-24,25,'cherry'),(-15,-14,'oak'),(-1,-21,'spruce'),(24,-17,'cherry'),(-24,-20,'cherry'),(9,-24,'oak'),(29,0,'oak'),(-31,12,'cherry'),(-6,28,'oak'),(29,24,'oak'),(12,29,'cherry'),(-6,-24,'cherry'),(-17,28,'spruce')]: tree(*t)
for t in [(-11.5,5,6),(23.5,-8,5),(25.5,3.5,7),(23,-20,6),(-20,-4,7),(-5,-17,6)]: crystal(*t)

# --- small plants
q=M()
for x in range(-39,39):
    for y in range(-39,39):
        if (x,y) in busy: continue
        k=R.random(); z=h(x,y)
        if k<.10: cross(q,x,y,z,mat(b('short_grass'),GR))
        elif k<.115: cross(q,x,y,z,mat(b('allium')))
        elif k<.125: cross(q,x,y,z,mat(b('oxeye_daisy')))
q.done('plants')
# --- camera, light, render
cam=bpy.data.cameras.new('cam'); cam.type='ORTHO'; cam.ortho_scale=50; cam.clip_end=300; c=bpy.data.objects.new('cam',cam); sc.collection.objects.link(c); sc.camera=c
el=D(36); d=Vector((-r2*math.cos(el),-r2*math.cos(el),math.sin(el))); c.location=d*90; c.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
s=bpy.data.lights.new('sun','SUN'); s.energy=4.6; s.angle=D(2.5); s.color=(1,.95,.86); SUN=o=bpy.data.objects.new('sun',s); o.rotation_euler=(D(42),D(-8),D(-78)); sc.collection.objects.link(o)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.72,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
sc.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences
try:
    p.compute_device_type='OPTIX'; p.get_devices()
    for x in p.devices: x.use=x.type=='OPTIX'
    sc.cycles.device='GPU'
except Exception as e: print('cpu',e)
sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.transparent_max_bounces=24; sc.cycles.max_bounces=5; sc.view_settings.view_transform='Standard'
sc.render.resolution_x=1920; sc.render.resolution_y=1080; sc.render.resolution_percentage=PCT; sc.render.filepath=OUT; sc.render.image_settings.file_format='PNG'
bg=w.node_tree.nodes['Background'].inputs; base=OUT
crys=[m for m in bpy.data.materials if m.name.startswith(('amethyst_block','amethyst_cluster','lettre'))]
glow={m:next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs['Emission Strength'] for m in crys}; g0={m:v.default_value for m,v in glow.items()}
LOOK={'jour':(4.6,(1,.95,.86),(42,-8,-78),(.62,.72,1),.75,1),'soir':(4.2,(1,.52,.24),(66,-6,-80),(.42,.34,.75),.6,2.2),'nuit':(.75,(.45,.58,1),(40,-8,-78),(.10,.13,.36),.55,5)}
def shot(n): sc.render.filepath=f'{base}/{n}.png'; bpy.ops.render.render(write_still=True)
for n,(en,co,ro,sky,st,gl) in (LOOK.items() if PCT==100 else [('jour',LOOK['jour'])]):
    s.energy=en; s.color=co; o.rotation_euler=[D(v) for v in ro]; bg[0].default_value=(*sky,1); bg[1].default_value=st
    for m,v in glow.items(): v.default_value=g0[m]*gl
    shot(n)
# les images des news : la même scène, vue de près
if PCT==100:
    en,co,ro,sky,st,gl=LOOK['jour']; s.energy=en; s.color=co; o.rotation_euler=[D(v) for v in ro]; bg[0].default_value=(*sky,1); bg[1].default_value=st
    for m,v in glow.items(): v.default_value=g0[m]*gl
    sc.render.resolution_x=800; sc.render.resolution_y=600; centre=c.location.copy(); droite=Vector((r2,-r2,0)); haut=c.rotation_euler.to_matrix()@Vector((0,1,0))
    for n,x,y,z in (('news-amethia',11.3,-1,25),('news-soucoupe',-2.6,10.8,11),('news-minerai',-12,4.6,14)):
        cam.ortho_scale=z; c.location=centre+droite*x+haut*y; shot(n)
