import sys, importlib
from comunes import *
for m in ('reptiles', 'acuaticos', 'bichos', 'pelo', 'gente', 'escena'):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), m + '.py')): importlib.import_module(m)
from PIL import Image
sal, ids = sys.argv[1], sys.argv[2:]; filas = []
for id in ids:
    c, piel, duras = SEC[id](); o = Obra(c, piel, duras, 8); im = [Image.open(o.foto(f'/tmp/v{id}{i}.png', 520, 400, yaw=y, pitch=p, zoom=z, spp=12)).convert('RGB') for i, (y, p, z) in enumerate(((.65, .16, 1.15 - .45 * (c.clase == 'human')), (3.75, .25, 1.15 - .45 * (c.clase == 'human'))))]
    y = c.huesos.get('head', dict(p=(0, .5, .2)))['p']; im.append(Image.open(o.foto(f'/tmp/v{id}2.png', 520, 400, yaw=.8, pitch=.1, zoom=2.7, centro=(0, y[1], y[2] + .08), spp=12)).convert('RGB')); s = Image.new('RGB', (1560, 400)); [s.paste(q, (i * 520, 0)) for i, q in enumerate(im)]; filas.append(s)
S = Image.new('RGB', (1560, 400 * len(filas))); [S.paste(f, (0, i * 400)) for i, f in enumerate(filas)]; S.save(sal, quality=90)
