"""Move a rigged biped's toe joints to the ball of the foot and give them a tight hinge blend.
Usage: python3 toe_joint.py in.glb out.glb   (patches weights, joints and bind matrices in place)"""
import json, struct, sys
import numpy as np

BALL = 0.70      # ball of the foot, as a fraction of heel-to-toe length
BLEND = 0.018    # half width of the foot/toe weight blend, metres

data = open(sys.argv[1], 'rb').read()
n = struct.unpack('<I', data[12:16])[0]
gltf = json.loads(data[20:20 + n])
binary = bytearray(data[20 + n + 8:])
TYPES = {5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4'}
SIZES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def view(i):
    a = gltf['accessors'][i]; v = gltf['bufferViews'][a['bufferView']]
    t = np.dtype(TYPES[a['componentType']]); k = SIZES[a['type']]
    start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return a, t, k, start, v.get('byteStride', t.itemsize * k)

def read(i):
    a, t, k, start, stride = view(i)
    out = np.array([np.frombuffer(binary, t, k, start + x * stride) for x in range(a['count'])])
    if a.get('normalized'):
        out = out / np.iinfo(t).max
    return out

def write(i, values):
    a, t, k, start, stride = view(i)
    if a.get('normalized'):
        values = np.round(values * np.iinfo(t).max)
    for x, row in enumerate(values.astype(t)):
        binary[start + x * stride:start + x * stride + t.itemsize * k] = row.tobytes()

skin = gltf['skins'][0]
names = [gltf['nodes'][j]['name'] for j in skin['joints']]
ibm = read(skin['inverseBindMatrices']).astype(float)
bind = {nm: np.linalg.inv(m.reshape(4, 4).T) for nm, m in zip(names, ibm)}
prims = [p for mesh in gltf['meshes'] for p in mesh['primitives'] if 'JOINTS_0' in p['attributes']]

for side in ('Left', 'Right'):
    fi, ti = names.index(side + 'Foot'), names.index(side + 'ToeBase')
    ankle, toe = bind[side + 'Foot'][:3, 3], bind[side + 'ToeBase'][:3, 3]
    ahead = toe - ankle; ahead[1] = 0; ahead /= np.linalg.norm(ahead)
    skinned = []
    for p in prims:
        V = read(p['attributes']['POSITION']).astype(float)
        J = read(p['attributes']['JOINTS_0']).astype(int)
        W = read(p['attributes']['WEIGHTS_0']).astype(float)
        share = (W * ((J == fi) | (J == ti))).sum(1)
        skinned.append((p, V, J, W, share))
    foot = np.concatenate([V[share > 0.6] for _, V, _, _, share in skinned])
    sole = foot[:, 1].min()
    foot = foot[foot[:, 1] < sole + 0.09]
    along = (foot - ankle) @ ahead
    heel, tip = along.min(), along.max()
    ball = heel + BALL * (tip - heel)
    front = foot[np.abs(along - ball) < 0.012]
    new = ankle + ahead * ball
    new[0] = front[:, 0].mean(); new[2] = front[:, 2].mean()
    new[1] = sole + 0.4 * (np.percentile(front[:, 1], 95) - sole)

    changed = 0
    for p, V, J, W, share in skinned:
        for v in np.nonzero(share > 1e-4)[0]:
            s = np.clip(((V[v] - ankle) @ ahead - (ball - BLEND)) / (2 * BLEND), 0, 1)
            s = s * s * (3 - 2 * s)
            w = {}
            for j, x in zip(J[v], W[v]):
                if x > 0 and j not in (fi, ti):
                    w[j] = w.get(j, 0) + x
            w[fi] = share[v] * (1 - s); w[ti] = share[v] * s
            top = sorted(((x, j) for j, x in w.items() if x > 1e-4), reverse=True)[:4]
            total = sum(x for x, _ in top)
            J[v] = [j for _, j in top] + [0] * (4 - len(top))
            W[v] = [x / total for x, _ in top] + [0] * (4 - len(top))
            changed += 1
        write(p['attributes']['JOINTS_0'], J); write(p['attributes']['WEIGHTS_0'], W)

    # move the joint (its end bone, if any, stays where it was)
    node = gltf['nodes'][skin['joints'][ti]]
    local = lambda pt: (np.linalg.inv(bind[side + 'Foot']) @ np.append(pt, 1))[:3]
    assert np.allclose(local(toe), node.get('translation', [0, 0, 0]), atol=1e-2 * max(1, np.abs(local(toe)).max())), 'rest pose differs from bind pose'
    matrix = bind[side + 'ToeBase'].copy(); matrix[:3, 3] = new
    shift = np.linalg.inv(matrix) @ np.append(toe, 1)
    node['translation'] = [float(x) for x in local(new)]
    for child in node.get('children', []):
        c = gltf['nodes'][child]
        rot = node.get('rotation', [0, 0, 0, 1]); x, y, z, q = rot
        R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*q), 2*(x*z+y*q)], [2*(x*y+z*q), 1-2*(x*x+z*z), 2*(y*z-x*q)], [2*(x*z-y*q), 2*(y*z+x*q), 1-2*(x*x+y*y)]])
        delta = R.T @ (local(toe) - local(new))
        c['translation'] = [float(a + b) for a, b in zip(c.get('translation', [0, 0, 0]), delta)]
    ibm[ti] = np.linalg.inv(matrix).T.reshape(16)
    print(f'{side}: toe joint moved {np.linalg.norm(new - toe) * 100:.1f} cm to the ball, {changed} vertices reweighted, foot length {(tip - heel) * 100:.1f} cm')

write(skin['inverseBindMatrices'], ibm)
text = json.dumps(gltf, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
binary += b'\0' * (-len(binary) % 4)
with open(sys.argv[2], 'wb') as out:
    out.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(binary)))
    out.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
    out.write(struct.pack('<II', len(binary), 0x004E4942) + bytes(binary))
