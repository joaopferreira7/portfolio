"""Renderiza no Blender o mecanismo da cena #fintrack (um relógio em 7 camadas) em quadros WebP.

Roda na sua máquina, nunca no site. Precisa de Blender 5.x e, de preferência, placa NVIDIA:

  blender -b --factory-startup -P tools/mecanismo.py -- PASTA [--quadros 0,16,32] [--largura 800] [--amostras 96]

Gera PASTA/000.png a 096.png (16 quadros entre uma etapa e a próxima; múltiplos de 16 são as paradas).
Depois converta para WebP em img/mecanismo/ (comandos no CLAUDE.md).
"""
import argparse, math, os, sys
from math import cos, pi, sin
import bpy
from mathutils import Vector

POR_ETAPA=16; TOTAL=6*POR_ETAPA+1
def suave(x): x=max(0,min(1,x)); return x*x*(3-2*x)

def renderizar(pos,saida,W,SPP):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    def lin(h):
        c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
        return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
    def mat(n,h,r,m=0,coat=0):
        a=bpy.data.materials.new(n); a.use_nodes=True
        b=next(x for x in a.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value=lin(h); b.inputs['Roughness'].default_value=r
        b.inputs['Metallic'].default_value=m; b.inputs['Coat Weight'].default_value=coat
        return a
    MARFIM=mat('marfim','e8e4da',.45); TINTA=mat('tinta','1b1b1a',.5)
    ACO=mat('aco','b9b7b0',.28,1); LAR=mat('laranja','d25202',.5,0,0); CINZA=mat('cinza','aaa69b',.5)
    circ=lambda r,n=96,x=0,y=0:[(x+r*cos(2*pi*i/n),y+r*sin(2*pi*i/n)) for i in range(n)]
    def ret(w,h,x=0,y=0,a=0):
        return [(x+px*cos(a)-py*sin(a),y+px*sin(a)+py*cos(a)) for px,py in((-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2))]
    def dentes(r,d,n,f=.5,inc=0):
        p=[]
        for i in range(n):
            for u,rr in((0,r-d),(.5-f/2-.1,r-d),(.5-f/2+inc,r),(.5+f/2-.1+inc,r),(.5+f/2+.02,r-d)):
                t=2*pi*(i+u)/n; p.append((rr*cos(t),rr*sin(t)))
        return p
    def arco(r0,r1,a0,a1,n=20):
        A=[a0+(a1-a0)*i/n for i in range(n+1)]
        return [(r1*cos(a),r1*sin(a)) for a in A]+[(r0*cos(a),r0*sin(a)) for a in reversed(A)]
    def placa(contornos,esp,m,z=0,x=0,y=0,pai=None,rot=0,bev=.012):
        c=bpy.data.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'
        c.extrude=max(esp/2-bev,.001); c.bevel_depth=bev; c.bevel_resolution=3; c.offset=-bev
        for pts in contornos:
            s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
            for q,(a,b) in zip(s.points,pts): q.co=(a,b,0,1)
        o=bpy.data.objects.new('p',c); sc.collection.objects.link(o)
        c.materials.append(m); o.location=(x,y,z); o.rotation_euler[2]=rot; o.parent=pai
        return o
    def cil(r,h,m,x=0,y=0,z=0,pai=None): return placa([circ(r,64)],h,m,z,x,y,pai)
    R=1.6; F=.30; PIL=[pi/2+i*2*pi/3 for i in range(3)]; RP=1.44
    furos=[circ(.075,32,RP*cos(a),RP*sin(a)) for a in PIL]
    def base(m,extra=[],esp=.09,pai=None,z=0): return placa([circ(R,160),circ(F)]+furos+extra,esp,m,z,pai=pai)
    def cor(i,m):   # a peça da etapa ativa vai ficando laranja conforme a esfera chega
        w=suave(1.5-2*abs(pos-i)); a=m.copy()
        x=next(n for n in a.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); y=next(n for n in LAR.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        for k in ('Base Color','Roughness','Metallic'):
            p,q=x.inputs[k].default_value,y.inputs[k].default_value
            x.inputs[k].default_value=[u+(v-u)*w for u,v in zip(p,q)] if k=='Base Color' else p+(q-p)*w
        return a
    C=[]
    for i in range(7):
        e=bpy.data.objects.new(f'camada{i+1}',None); sc.collection.objects.link(e); C.append(e)
    chega=lambda i: suave((pos-i+.8)/.7)       # 0→1, completo quando a esfera para na etapa
    passa=lambda i: suave((pos-i+.8)/1.6)      # gira antes, durante e depois da parada
    # 1 Requisição: funil/mostrador de entrada com marcas
    base(MARFIM,pai=C[0]); placa([circ(.62),circ(F)],.16,cor(0,TINTA),.12,pai=C[0])
    for k in range(60):
        a=2*pi*k/60; g=k%5==0
        placa([ret(.17 if g else .08,.028 if g else .014,1.12,0)],.012,TINTA,.05,pai=C[0],rot=a,bev=.001)
    # 2 Autenticação: fechadura (segredos concêntricos com entalhe)
    base(MARFIM,pai=C[1])
    for r0,r1,m,d in((.98,1.2,TINTA,2.2),(.70,.92,ACO,-1.6),(.42,.64,cor(1,TINTA),1.1)):
        placa([arco(r0,r1,.16,2*pi-.16,90)],.13,m,.11,pai=C[1],rot=-pi/2+d*(1-chega(1)))
    # 3 Limite: roda de escape + âncora
    base(MARFIM,pai=C[2])
    placa([dentes(1.14,.2,24,.14,.16),circ(F)]+[arco(.5,.82,k*2*pi/5+.13,(k+1)*2*pi/5-.13) for k in range(5)],.09,cor(2,ACO),.12,pai=C[2],rot=passa(2)*pi/2)
    # 4 Validação: gabarito com formas
    fm=[]
    for k in range(8):
        a=2*pi*k/8+pi/8; x,y=.88*cos(a),.88*sin(a)
        fm.append([circ(.17,40,x,y),ret(.29,.29,x,y,a),circ(.2,3,x,y),circ(.19,6,x,y)][k%4])
    base(TINTA,fm,.12,C[3]); placa([circ(.5),circ(F)],.1,cor(3,MARFIM),.1,pai=C[3])
    # 5 Regra: trem de engrenagens
    base(MARFIM,pai=C[4]); g=passa(4)*pi*.75
    placa([dentes(.66,.1,24),circ(F)],.13,cor(4,TINTA),.13,pai=C[4],rot=g)
    for k,(ang,n,m) in enumerate(((-1.75,14,ACO),(-.45,14,TINTA),(1.6,14,ACO),(3.3,14,TINTA))):
        r=.66*n/24+.04; d=.66+r-.09
        placa([dentes(r,.1,n),circ(.09,32)],.13,m,.13,d*cos(ang),d*sin(ang),C[4],-g*24/n+k)
        cil(.07,.24,ACO,d*cos(ang),d*sin(ang),.14,C[4])
    # 6 Repositório: anel de gavetas, uma aberta
    base(MARFIM,pai=C[5])
    N=18
    for k in range(N):
        a=2*pi*k/N; ab=(k==13)
        d=.24*chega(5)*(1-suave((pos-5.25)/.6)) if ab else 0
        placa([arco(.52,1.2,a+.03,a+2*pi/N-.03,6)],.2,(cor(5,CINZA) if ab else (TINTA if k%3==0 else CINZA)),.15,d*cos(a+pi/N),d*sin(a+pi/N),C[5],bev=.015)
    # 7 Banco: tambor de discos
    for k,(r,m) in enumerate(((R,TINTA),(1.5,MARFIM),(1.5,MARFIM),(1.5,MARFIM))):
        placa([circ(r,160)]+([circ(F)] if k==3 else []),.13,m,-.45+k*.15,pai=C[6])
    placa([circ(.56),circ(F)],.06,cor(6,TINTA),.09,pai=C[6])
    for i,(h,m) in enumerate(((.215,MARFIM),(.13,MARFIM),(.185,MARFIM),(.165,TINTA),(.215,MARFIM),(.13,MARFIM),(.135,MARFIM))):
        placa([circ(F+.1),circ(F)],.05,m,h,pai=C[i])
    # alturas: a camada ativa ganha espaço acima dela
    G=.64; EX=1.0; zs=[]; z=0
    for i in range(7):
        if i: z-=G+EX*suave(1-abs(pos-i))
        zs.append(z); C[i].location[2]=z
    meio=(zs[0]+zs[6]-.4)/2
    for i in range(7): C[i].location[2]-=meio
    zs=[q-meio for q in zs]
    for a in PIL: cil(.05,zs[0]-zs[6]+.3,ACO,RP*cos(a),RP*sin(a),(zs[0]+zs[6])/2+.1)
    a=int(min(pos,5.999)); f=pos-a
    zb=zs[a]+(zs[a+1]-zs[a])*f+(.56 if a<5 else .56-.41*f)   # no fim, a esfera pousa no banco
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.235,location=(0,0,zb))
    b=bpy.context.object; bpy.ops.object.shade_smooth(); b.data.materials.append(LAR)
    # câmera e luz
    sc.render.resolution_x=W; sc.render.resolution_y=int(W*1.5)
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=7.0
    co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    el=math.radians(27); az=math.radians(-90); D=20
    co.location=(D*cos(el)*cos(az),D*cos(el)*sin(az),D*sin(el)); co.rotation_euler=(pi/2-el,0,az+pi/2)
    def luz(p,e,t):
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=t; o=bpy.data.objects.new('l',l)
        o.location=p; o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    luz((-6,-5,7),560,3.5); luz((7,-3,3),110,6); luz((2,7,6),260,5)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
    bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(1,.985,.96,1); bg.inputs[1].default_value=.5
    sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True
    try:
        pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
        for d in pr.devices: d.use=(d.type=='OPTIX')
        sc.cycles.device='GPU'
    except Exception as x: print('GPU indisponível',x)
    sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    sc.render.filepath=saida; bpy.ops.render.render(write_still=True)

a=argparse.ArgumentParser(); a.add_argument('pasta'); a.add_argument('--quadros'); a.add_argument('--largura',type=int,default=800); a.add_argument('--amostras',type=int,default=96)
o=a.parse_args(sys.argv[sys.argv.index('--')+1:])
for q in ([int(x) for x in o.quadros.split(',')] if o.quadros else range(TOTAL)):
    renderizar(q/POR_ETAPA,os.path.join(os.path.abspath(o.pasta),f'{q:03}.png'),o.largura,o.amostras)
