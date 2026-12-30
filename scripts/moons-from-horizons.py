"""Builds public/data/moons.json from one Horizons state per moon (km, km/s, ICRF, planet-centred).
   python3 scripts/moons-from-horizons.py states.json   where states.json = {"rows": [[id, name, rest]…], "S": {id: [x,y,z,vx,vy,vz]}}, taken on 2026-12-30 09:30 UT.
   Moons without a current state keep their row from the present file. The large moons have their own data and are left out."""
import json, math, re, sys
GM = {'5': 126686534, '6': 37931207, '7': 5793951, '8': 6835100}; P = {'5': 'jupiter', '6': 'saturn', '7': 'uranus', '8': 'neptune'}
BIG = {'501','502','503','504','601','602','603','604','605','606','608','701','702','703','704','705','801'}
T = 9859.8958; e0 = math.radians(23.4392911)        # days since J2000 (2000-01-01 12:00) of 2026-12-30 09:30
cross = lambda a, b: [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; dot = lambda a, b: sum(x*y for x, y in zip(a, b)); norm = lambda a: math.sqrt(dot(a, a))
ecl = lambda v: [v[0], v[1]*math.cos(e0)+v[2]*math.sin(e0), -v[1]*math.sin(e0)+v[2]*math.cos(e0)]
d = json.load(open(sys.argv[1])); old = json.load(open('public/data/moons.json')); out, have = [], set()
for id, name, rest in d['rows']:
    if id in BIG: continue
    m = re.match(r'S(\d{4})_([JSUN])\s?(\d+)', name or rest); label = f'S/{m[1]} {m[2]} {m[3]}' if m else name
    s = d['S'].get(id)
    if not isinstance(s, list): print('no state', id, label); continue
    r, v = ecl(s[:3]), ecl(s[3:]); gm = GM[id[0]]; R = norm(r); a = 1/(2/R - dot(v, v)/gm); h = cross(r, v); c = cross(v, h); ev = [c[i]/gm - r[i]/R for i in range(3)]; e = norm(ev)
    inc = math.acos(h[2]/norm(h)); node = math.atan2(h[0], -h[1]); n = [math.cos(node), math.sin(node), 0]; hn = [x/norm(h) for x in h]
    w = math.atan2(dot(cross(n, ev), hn), dot(n, ev)); E = math.atan2(dot(r, v)/math.sqrt(gm*a), 1 - R/a); M = E - e*math.sin(E); D = math.degrees
    was = next((o for o in old if o[0] == label), None)
    out.append([label, P[id[0]], was[2] if was else 0, round(a), round(e, 5), round(D(inc), 3), round(D(node) % 360, 3), round(D(w) % 360, 3), round(D(M) % 360, 3), round(T, 3), round(2*math.pi*math.sqrt(a**3/gm)/86400, 6), 0]); have.add(label)
    # check: the elements give the same place back
    cE, sE, b = math.cos(E), math.sin(E), a*math.sqrt(1-e*e); X = [x/e for x in ev]; Y = cross(hn, X); q = [a*(cE-e)*X[i]+b*sE*Y[i] for i in range(3)]; assert norm([q[i]-r[i] for i in range(3)]) < 1, label
for o in old:
    if o[0] not in have and not re.match(r'(S |Jupiter|Saturn|Uranus|Neptune)', o[0]) and o[0] == 'Daphnis': out.append(o); print('kept', o[0])
json.dump(out, open('public/data/moons.json', 'w'), separators=(',', ':'), ensure_ascii=False)
from collections import Counter; print(Counter(o[1] for o in out))
