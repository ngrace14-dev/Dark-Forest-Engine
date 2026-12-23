import fs from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync('assets-local/manifest.local.json', 'utf8'));

for (const entry of manifest.files) {
    const abs = path.resolve(process.cwd(), entry.relPath);
    const fd = fs.openSync(abs, 'r');
    const hdr = Buffer.alloc(20);
    fs.readSync(fd, hdr, 0, 20, 0);
    const jsonLen = hdr.readUInt32LE(12);
    const jsonBuf = Buffer.alloc(jsonLen);
    fs.readSync(fd, jsonBuf, 0, jsonLen, 20);
    fs.closeSync(fd);

    const gltf = JSON.parse(jsonBuf.toString('utf8'));
    const mins = [Infinity, Infinity, Infinity];
    const maxs = [-Infinity, -Infinity, -Infinity];
    let triCount = 0;
    let vertCount = 0;

    for (const mesh of gltf.meshes || []) {
        for (const prim of mesh.primitives || []) {
            const posIdx = prim.attributes?.POSITION;
            if (posIdx !== undefined) {
                const acc = gltf.accessors?.[posIdx];
                if (acc) {
                    vertCount += acc.count || 0;
                    if (Array.isArray(acc.min) && Array.isArray(acc.max)) {
                        for (let i = 0; i < 3; i++) {
                            mins[i] = Math.min(mins[i], acc.min[i]);
                            maxs[i] = Math.max(maxs[i], acc.max[i]);
                        }
                    }
                }
            }
            if (prim.indices !== undefined) {
                const idxAcc = gltf.accessors?.[prim.indices];
                if (idxAcc) triCount += Math.floor((idxAcc.count || 0) / 3);
            }
        }
    }

    const size = mins[0] < Infinity ? maxs.map((v, i) => Number((v - mins[i]).toFixed(3))) : [0, 0, 0];
    const nodeSummary = (gltf.nodes || []).slice(0, 8).map(n => ({
        name: n.name || 'unnamed',
        scale: n.scale || null,
        rotation: n.rotation || null,
        translation: n.translation || null
    }));

    console.log(JSON.stringify({
        relPath: entry.relPath.replace('assets-local/models/Capital city 1 building models/', ''),
        sizeMB: entry.sizeMB,
        meshes: (gltf.meshes || []).length,
        materials: (gltf.materials || []).length,
        images: (gltf.images || []).length,
        verts: vertCount,
        tris: triCount,
        rawSizeXYZ: size,
        rawMinXYZ: mins.map(v => Number(v.toFixed(3))),
        rawMaxXYZ: maxs.map(v => Number(v.toFixed(3))),
        nodes: nodeSummary
    }));
}
