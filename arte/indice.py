"""Junta las fichas de todos los modelos en modelos/indice.js."""
import json, glob, os
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modelos'); D = {}
for f in sorted(glob.glob(d + '/*.json')): q = json.load(open(f)); q.pop('id'); D[os.path.basename(f)[:-5]] = q if q['kind'] != 'cosa' else {k: q[k] for k in ('kind', 'alto', 'puntas') if k in q}
open(d + '/indice.js', 'w').write('// Generado por arte/indice.py: esqueleto, ojos y medidas de cada modelo.\nexport default ' + json.dumps(D, separators=(',', ':'), ensure_ascii=False) + ';\n'); print(len(D), 'modelos')
