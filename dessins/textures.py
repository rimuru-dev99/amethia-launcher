"""Dessine l'épée et les objets de la boutique. Les blocs viennent du pack Trailers Vision.
Usage : python dessins/textures.py   (demande Pillow)"""
import random,os
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__)); T=D+'/textures/'; APP=D+'/../app/img/'
os.makedirs(T,exist_ok=True); os.makedirs(APP,exist_ok=True)
hx=lambda h:tuple(int(h[i:i+2],16) for i in(0,2,4))+(255,)
def tache(nom,couleurs,poids,graine,taille=16,grain=1):
    """Bruit en petites taches, qui se répète sans couture."""
    R=random.Random(graine); im=Image.new('RGBA',(taille,taille)); g=[[R.choices(range(len(couleurs)),poids)[0] for _ in range(taille)] for _ in range(taille)]
    for _ in range(grain): g=[[R.choice([g[y][x],g[y][x],g[y][(x+1)%taille],g[(y+1)%taille][x]]) for x in range(taille)] for y in range(taille)]
    for y in range(taille):
        for x in range(taille): im.putpixel((x,y),hx(couleurs[g[y][x]]))
    im.save(T+nom+'.png'); return im
tache('grain',['ffffff','f0f0f0','dedede','cfcfcf'],[4,4,3,1],11,grain=0)
def dessin(chemin,lignes,pal):
    im=Image.new('RGBA',(max(map(len,lignes)),len(lignes)))
    for y,l in enumerate(lignes):
        for x,c in enumerate(l):
            if c in pal: im.putpixel((x,y),hx(pal[c]))
    im.save(chemin); return im
dessin(T+'epee.png',['............kkkk','...........kaabk','..........kaabck','.........kaabck.','........kaabck..','.......kaabck...','......kaabck....','.kk..kaabck.....','.kgkkaabck......','..kgkabck.......','..kggkck........','...kggk.........','..kmkggkk.......','.kmk.kkggk......','kmk....kk.......','kk..............'],{'k':'2a1740','a':'e6ccff','b':'b98af2','c':'8a55cf','g':'f2c94c','m':'6b4a34'})
# la lettre du fond (textures/lettre.png) est lue sur le Z du logo : elle n'est pas dessinée ici
# les objets de la boutique
ING=['................','................','................','................','.........kkkk...','.......kkaaabk..','.....kkaaabbbck.','...kkaaabbbccck.','..kaaabbbccccdk.','..kabbbccccddk..','..kcbccccddkk...','..kccccddkk.....','...kccdkk.......','....kkk.........','................','................']
dessin(APP+'amethyst_ingot.png',ING,{'k':'2a1740','a':'e6ccff','b':'b98af2','c':'8a55cf','d':'5f349b'})
dessin(APP+'solarite_ingot.png',ING,{'k':'4a1f08','a':'ffe3a0','b':'ffb545','c':'ee8420','d':'b3540f'})
dessin(APP+'dynamite.png',['..........yy....','.........yoy....','.........wy.....','........w.......','.......kwk......','......krrrk.....','.....krsrrdk....','.....krsrrdk....','.....kwwwwvk....','.....kwwwwvk....','.....krsrrdk....','.....krsrrdk....','.....krsrrdk....','......krrdk.....','.......kkk......','................'],{'y':'ffe07a','o':'ff9b2e','w':'efe6d8','v':'cbbfae','k':'3a0f14','r':'d23b3b','s':'f07a6a','d':'9e2530'})
lamp=['kkkkkkkkkkkkkkkk']+['kgmmmmmmmmmmmmgk']+['kmaaabbbbbbaaamk','kmaabbccccbbaamk','kmabbccwwccbbamk','kmbbccwwwwccbbmk','kmbccwwwwwwccbmk','kmbccwwwwwwccbmk']*1
lamp=lamp+lamp[::-1]; dessin(APP+'amethyst_lamp.png',lamp,{'k':'2a1740','g':'f2c94c','m':'c4973a','a':'7a48bd','b':'a574e6','c':'d3a9ff','w':'fff2ff'})
dessin(APP+'strong_tnt_side.png',['krrrkrrrkrrrkrrr','krrdkrrdkrrdkrrd','krrdkrrdkrrdkrrd','krrdkrrdkrrdkrrd','krrdkrrdkrrdkrrd','wwwwwwwwwwwwwwww','wwwwwwwoowwwwwww','wwwowwooookwowww','wwwwwoooooowwwww','wwwowwoooowwowww','vvvvvvvoovvvvvvv','krrdkrrdkrrdkrrd','krrdkrrdkrrdkrrd','krrdkrrdkrrdkrrd','krrdkrrdkrrdkrrd','kdddkdddkdddkddd'],{'k':'7a2f0c','r':'f08a2c','d':'c4611a','w':'fff0d6','v':'dcc9a8','o':'e2541e'})
