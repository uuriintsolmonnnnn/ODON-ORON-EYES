"""Builds public/data/moons.json, the small moons of the giant planets, from Celestia's minormoons.ssc.
   python3 scripts/small-moons.py path/to/minormoons.ssc
   Each row: name, planet, radius km, a km, e, i, node, peri, M (degrees), epoch (days since J2000), period (days), frame matrix or 0 for the ecliptic."""
import re, sys, json, math
src = re.sub(r'#.*', '', open(sys.argv[1]).read())
tok = re.findall(r'"[^"]*"|[{}\[\]]|<[^>]*>|[^\s{}\[\]"<]+', src)
i = 0
def val():
    global i
    t = tok[i]; i += 1
    if t == '{':
        d = {}
        while tok[i] != '}':
            k = tok[i]; i += 1
            if tok[i].startswith('<'): i += 1
            d[k] = val()
        i += 1; return d
    if t == '[':
        a = []
        while tok[i] != ']': a.append(tok[i]); i += 1
        i += 1; return [float(x) for x in a if re.match(r'^[-+.\d]', x)]
    return t.strip('"')
out, seen, odd = [], set(), []
while i < len(tok):
    kind = None
    if not tok[i].startswith('"'): kind = tok[i]; i += 1
    if not tok[i].startswith('"'): continue
    name = tok[i].strip('"'); parent = tok[i+1].strip('"'); i += 2; b = val()
    if kind or b.get('Class') not in ('minormoon', 'moon') or 'EllipticalOrbit' not in b: odd.append((kind, name, b.get('Class'), [k for k in b if 'rbit' in k])); continue
    o = b['EllipticalOrbit']; f = b.get('OrbitFrame', {}); g = lambda k: float(o.get(k, 0))
    M = 0
    if 'TwoVector' in f:
        tv = f['TwoVector']; ax = {}
        for s in ('Primary', 'Secondary'): cv = tv[s]['ConstantVector']; ax[tv[s]['Axis']] = (cv['Vector'], list(cv['Frame'])[0])
        x, z = ax['x'][0], ax['z'][0]; frame = ax['x'][1]
        n = math.hypot(*x); x = [v/n for v in x]; d = sum(p*q for p, q in zip(x, z)); z = [q-d*p for p, q in zip(x, z)]; n = math.hypot(*z); z = [v/n for v in z]
        y = [z[1]*x[2]-z[2]*x[1], z[2]*x[0]-z[0]*x[2], z[0]*x[1]-z[1]*x[0]]
        if frame == 'EquatorJ2000':
            e = math.radians(23.4392911); r = lambda v: [v[0], v[1]*math.cos(e)+v[2]*math.sin(e), -v[1]*math.sin(e)+v[2]*math.cos(e)]; x, y, z = r(x), r(y), r(z)
        M = [round(v, 5) for v in x+y+z]
    elif 'EclipticJ2000' not in f: odd.append(('frame', name, list(f))); M = 1      # planet's own equator
    P = float(o['Period']); a = float(o.get('SemiMajorAxis') or 0); w = g('ArgOfPericenter') if 'ArgOfPericenter' in o else g('LongOfPericenter') - g('AscendingNode'); m = g('MeanAnomaly') if 'MeanAnomaly' in o else g('MeanLongitude') - g('AscendingNode') - w
    R = float(b['Radius']) if 'Radius' in b else sum(b.get('SemiAxes', [1]))/len(b.get('SemiAxes', [1]))
    key = (name.split(':')[0], parent)
    if key in seen: odd.append(('dup',)+key); continue
    seen.add(key)
    out.append([key[0], parent[4:].lower(), round(R, 1), round(a), round(g('Eccentricity'), 5), round(g('Inclination'), 3), round(g('AscendingNode') % 360, 3), round(w % 360, 3), round(m % 360, 3), round(float(o.get('Epoch', 2451545))-2451545, 2), P, M])
json.dump(out, open('public/data/moons.json', 'w'), separators=(',', ':'), ensure_ascii=False)
from collections import Counter
print(Counter(r[1] for r in out), len(odd)); [print(o) for o in odd[:40]]; print(out[0], out[20])
