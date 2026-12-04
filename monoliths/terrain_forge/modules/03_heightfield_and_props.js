// ============================================================================
// Dark Forest 64 // Terrain Forge - Module 03: Heightfield, Water & Props
// ============================================================================
function initHeightArrays(res) {
    const count = (res + 1) * (res + 1);
    forgeState.heights = new Float32Array(count);
    forgeState.vertColors = new Float32Array(count * 3);
    const baseCol = new THREE.Color(forgeState.activeBiome.palette.flat);
    for (let i = 0; i < count; i++) {
        forgeState.vertColors[i * 3] = baseCol.r; forgeState.vertColors[i * 3 + 1] = baseCol.g; forgeState.vertColors[i * 3 + 2] = baseCol.b;
    }
}

function getHeightAtGrid(ix, iz) {
    const n = forgeState.gridRes + 1;
    return forgeState.heights[Math.max(0, Math.min(n - 1, iz)) * n + Math.max(0, Math.min(n - 1, ix))];
}

function sampleBilinearHeight(worldX, worldZ) {
    const half = forgeState.worldSize * 0.5, res = forgeState.gridRes;
    const u = THREE.MathUtils.clamp((worldX + half) / forgeState.worldSize, 0, 1) * res;
    const v = THREE.MathUtils.clamp((worldZ + half) / forgeState.worldSize, 0, 1) * res;
    const ix = Math.min(res - 1, Math.floor(u)), iz = Math.min(res - 1, Math.floor(v));
    const fx = u - ix, fz = v - iz;
    const h0 = getHeightAtGrid(ix, iz) + (getHeightAtGrid(ix + 1, iz) - getHeightAtGrid(ix, iz)) * fx;
    const h1 = getHeightAtGrid(ix, iz + 1) + (getHeightAtGrid(ix + 1, iz + 1) - getHeightAtGrid(ix, iz + 1)) * fx;
    return h0 + (h1 - h0) * fz;
}

function sampleTerrainNormal(worldX, worldZ) {
    const eps = forgeState.worldSize / forgeState.gridRes;
    return new THREE.Vector3(
        sampleBilinearHeight(worldX - eps, worldZ) - sampleBilinearHeight(worldX + eps, worldZ),
        2.0 * eps,
        sampleBilinearHeight(worldX, worldZ - eps) - sampleBilinearHeight(worldX, worldZ + eps)
    ).normalize();
}

function autoColorByElevationAndSlope() {
    const res = forgeState.gridRes, n = res + 1, cellSize = forgeState.worldSize / res, pal = forgeState.activeBiome.palette;
    const cLow = new THREE.Color(pal.low), cFlat = new THREE.Color(pal.flat), cCliff = new THREE.Color(pal.cliff), cPeak = new THREE.Color(pal.peak), tmp = new THREE.Color();
    for (let iz = 0; iz < n; iz++) {
        for (let ix = 0; ix < n; ix++) {
            const idx = iz * n + ix, h = forgeState.heights[idx];
            const dx = (getHeightAtGrid(ix + 1, iz) - getHeightAtGrid(ix - 1, iz)) / (2 * cellSize);
            const dz = (getHeightAtGrid(ix, iz + 1) - getHeightAtGrid(ix, iz - 1)) / (2 * cellSize);
            const slope = Math.sqrt(dx * dx + dz * dz);
            if (slope > 0.68) tmp.copy(cCliff);
            else if (forgeState.showWater && h < forgeState.waterLevel + 0.32) tmp.copy(cLow);
            else if (h > 4.2) tmp.copy(cFlat).lerp(cPeak, THREE.MathUtils.clamp((h - 4.2) / 3.2, 0, 1));
            else tmp.copy(cFlat);
            forgeState.vertColors[idx * 3] = tmp.r; forgeState.vertColors[idx * 3 + 1] = tmp.g; forgeState.vertColors[idx * 3 + 2] = tmp.b;
        }
    }
    bakeTerrainVertexColorsTo64Canvas();
}
function rebuildTerrainMeshGeometry() {
    const res = forgeState.gridRes, n = res + 1, worldSize = forgeState.worldSize, half = worldSize * 0.5, step = worldSize / res;
    const withSkirt = forgeState.skirtRim;
    let minH = Infinity, maxH = -Infinity;
    for (let i = 0; i < forgeState.heights.length; i++) {
        if (forgeState.heights[i] < minH) minH = forgeState.heights[i];
        if (forgeState.heights[i] > maxH) maxH = forgeState.heights[i];
    }
    if (!isFinite(minH)) { minH = 0; maxH = 0; }
    const skirtY = Math.min(minH - 2.2, forgeState.waterLevel - 2.0), spanH = Math.max(2.0, maxH - minH);
    const totalVerts = (res * res * 2 + (withSkirt ? res * 4 * 2 : 0)) * 3;

    let geo;
    if (!terrainMesh || !terrainMesh.geometry || terrainMesh.geometry.attributes.position.count !== totalVerts) {
        if (terrainMesh) { mapRoot.remove(terrainMesh); terrainMesh.geometry.dispose(); }
        geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(totalVerts * 2), 2));
        geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3));
        terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
            roughness: 0.94, metalness: 0.04, flatShading: true, vertexColors: true,
            wireframe: forgeState.showWireframe, map: forgeState.colorMode === 'TEX64' ? pixelTexture : null
        }));
        terrainMesh.name = 'terrain_mesh';
        mapRoot.add(terrainMesh);
    } else {
        geo = terrainMesh.geometry;
        terrainMesh.material.map = forgeState.colorMode === 'TEX64' ? pixelTexture : null;
        terrainMesh.material.wireframe = forgeState.showWireframe;
        terrainMesh.material.needsUpdate = true;
    }

    const posArr = geo.attributes.position.array, normArr = geo.attributes.normal.array, uvArr = geo.attributes.uv.array, colArr = geo.attributes.color.array;
    const useTexWhite = forgeState.colorMode === 'TEX64', useAO = forgeState.vertexAO;
    let ptr = 0;
    const ax = new THREE.Vector3(), bx = new THREE.Vector3(), cx = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), fNorm = new THREE.Vector3();

    function pushTri(x1, y1, z1, u1, v1, r1, g1, b1, x2, y2, z2, u2, v2, r2, g2, b2, x3, y3, z3, u3, v3, r3, g3, b3) {
        ax.set(x1, y1, z1); bx.set(x2, y2, z2); cx.set(x3, y3, z3);
        ab.subVectors(bx, ax); ac.subVectors(cx, ax); fNorm.crossVectors(ab, ac).normalize();
        const p3 = ptr * 3, p2 = ptr * 2;
        posArr[p3] = x1; posArr[p3 + 1] = y1; posArr[p3 + 2] = z1;
        posArr[p3 + 3] = x2; posArr[p3 + 4] = y2; posArr[p3 + 5] = z2;
        posArr[p3 + 6] = x3; posArr[p3 + 7] = y3; posArr[p3 + 8] = z3;
        for (let k = 0; k < 9; k += 3) { normArr[p3 + k] = fNorm.x; normArr[p3 + k + 1] = fNorm.y; normArr[p3 + k + 2] = fNorm.z; }
        uvArr[p2] = u1; uvArr[p2 + 1] = v1; uvArr[p2 + 2] = u2; uvArr[p2 + 3] = v2; uvArr[p2 + 4] = u3; uvArr[p2 + 5] = v3;
        const slopeShade = useAO ? (0.72 + 0.28 * Math.max(0, fNorm.y)) : 1.0;
        const ao1 = useAO ? slopeShade * (0.82 + 0.22 * ((y1 - minH) / spanH)) : 1.0;
        const ao2 = useAO ? slopeShade * (0.82 + 0.22 * ((y2 - minH) / spanH)) : 1.0;
        const ao3 = useAO ? slopeShade * (0.82 + 0.22 * ((y3 - minH) / spanH)) : 1.0;
        colArr[p3] = Math.min(1, r1 * ao1); colArr[p3 + 1] = Math.min(1, g1 * ao1); colArr[p3 + 2] = Math.min(1, b1 * ao1);
        colArr[p3 + 3] = Math.min(1, r2 * ao2); colArr[p3 + 4] = Math.min(1, g2 * ao2); colArr[p3 + 5] = Math.min(1, b2 * ao2);
        colArr[p3 + 6] = Math.min(1, r3 * ao3); colArr[p3 + 7] = Math.min(1, g3 * ao3); colArr[p3 + 8] = Math.min(1, b3 * ao3);
        ptr += 3;
    }
    for (let iz = 0; iz < res; iz++) {
        const z0 = -half + iz * step, z1 = z0 + step, v0 = iz / res, v1 = (iz + 1) / res;
        for (let ix = 0; ix < res; ix++) {
            const x0 = -half + ix * step, x1 = x0 + step, u0 = ix / res, u1 = (ix + 1) / res;
            const i00 = iz * n + ix, i10 = i00 + 1, i01 = (iz + 1) * n + ix, i11 = i01 + 1;
            const y00 = forgeState.heights[i00], y10 = forgeState.heights[i10], y01 = forgeState.heights[i01], y11 = forgeState.heights[i11];
            const r00 = useTexWhite ? 1 : forgeState.vertColors[i00 * 3], g00 = useTexWhite ? 1 : forgeState.vertColors[i00 * 3 + 1], b00 = useTexWhite ? 1 : forgeState.vertColors[i00 * 3 + 2];
            const r10 = useTexWhite ? 1 : forgeState.vertColors[i10 * 3], g10 = useTexWhite ? 1 : forgeState.vertColors[i10 * 3 + 1], b10 = useTexWhite ? 1 : forgeState.vertColors[i10 * 3 + 2];
            const r01 = useTexWhite ? 1 : forgeState.vertColors[i01 * 3], g01 = useTexWhite ? 1 : forgeState.vertColors[i01 * 3 + 1], b01 = useTexWhite ? 1 : forgeState.vertColors[i01 * 3 + 2];
            const r11 = useTexWhite ? 1 : forgeState.vertColors[i11 * 3], g11 = useTexWhite ? 1 : forgeState.vertColors[i11 * 3 + 1], b11 = useTexWhite ? 1 : forgeState.vertColors[i11 * 3 + 2];
            if (Math.abs(y00 - y11) <= Math.abs(y10 - y01)) {
                pushTri(x0, y00, z0, u0, v0, r00, g00, b00, x0, y01, z1, u0, v1, r01, g01, b01, x1, y11, z1, u1, v1, r11, g11, b11);
                pushTri(x0, y00, z0, u0, v0, r00, g00, b00, x1, y11, z1, u1, v1, r11, g11, b11, x1, y10, z0, u1, v0, r10, g10, b10);
            } else {
                pushTri(x0, y00, z0, u0, v0, r00, g00, b00, x0, y01, z1, u0, v1, r01, g01, b01, x1, y10, z0, u1, v0, r10, g10, b10);
                pushTri(x1, y10, z0, u1, v0, r10, g10, b10, x0, y01, z1, u0, v1, r01, g01, b01, x1, y11, z1, u1, v1, r11, g11, b11);
            }
        }
    }

    if (withSkirt) {
        const sr = 0.14, sg = 0.15, sb = 0.22;
        const addSkirtQuad = (xa, ya, za, xb, yb, zb) => {
            pushTri(xa, ya, za, 0, 0, sr, sg, sb, xa, skirtY, za, 0, 1, sr * 0.6, sg * 0.6, sb * 0.6, xb, skirtY, zb, 1, 1, sr * 0.6, sg * 0.6, sb * 0.6);
            pushTri(xa, ya, za, 0, 0, sr, sg, sb, xb, skirtY, zb, 1, 1, sr * 0.6, sg * 0.6, sb * 0.6, xb, yb, zb, 1, 0, sr, sg, sb);
        };
        for (let i = 0; i < res; i++) {
            const c0 = -half + i * step, c1 = c0 + step;
            addSkirtQuad(c0, getHeightAtGrid(i, res), half, c1, getHeightAtGrid(i + 1, res), half);
            addSkirtQuad(c1, getHeightAtGrid(i + 1, 0), -half, c0, getHeightAtGrid(i, 0), -half);
            addSkirtQuad(-half, getHeightAtGrid(0, i), c0, -half, getHeightAtGrid(0, i + 1), c1);
            addSkirtQuad(half, getHeightAtGrid(res, i + 1), c1, half, getHeightAtGrid(res, i), c0);
        }
    }

    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
    geo.attributes.uv.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    rebuildOrSyncWaterPlane(); syncPropsAndSpawnsToTerrainHeight(); updateTelemetryAndManifest();
}
function rebuildOrSyncWaterPlane() {
    if (!waterMesh) {
        const wGeo = new THREE.PlaneGeometry(1, 1, 8, 8); wGeo.rotateX(-Math.PI * 0.5);
        waterMesh = new THREE.Mesh(wGeo, new THREE.MeshStandardMaterial({
            color: new THREE.Color(forgeState.waterTint), roughness: 0.25, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.72
        }));
        waterMesh.name = 'water_plane'; mapRoot.add(waterMesh);
    }
    waterMesh.visible = forgeState.showWater && forgeState.sourceMode === 'PROCEDURAL';
    waterMesh.scale.set(forgeState.worldSize, 1, forgeState.worldSize);
    waterMesh.position.set(0, forgeState.waterLevel, 0);
    waterMesh.material.color.set(forgeState.waterTint);
}

function mergeSimpleSubparts(parts) {
    const positions = [], normals = [], colors = [], tmpCol = new THREE.Color();
    const mat4 = new THREE.Matrix4(), euler = new THREE.Euler(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const p of parts) {
        const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
        euler.set(p.rx || 0, p.ry || 0, p.rz || 0); quat.setFromEuler(euler);
        pos.set(p.x || 0, p.y || 0, p.z || 0); sc.set(p.sx || 1, p.sy || 1, p.sz || 1);
        mat4.compose(pos, quat, sc); g.applyMatrix4(mat4); g.computeVertexNormals();
        const pa = g.attributes.position, na = g.attributes.normal; tmpCol.set(p.hex || '#888888');
        for (let i = 0; i < pa.count; i++) {
            positions.push(pa.getX(i), pa.getY(i), pa.getZ(i));
            normals.push(na.getX(i), na.getY(i), na.getZ(i));
            colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        }
        g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return merged;
}

const sharedPropMaterial = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.08, flatShading: true, vertexColors: true });
const propGeometryCache = {};

function getPropGeometry(type) {
    if (propGeometryCache[type]) return propGeometryCache[type];
    let parts = [];
    if (type === 'PINE_TREE') parts = [{ geo: new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6), y: 0.7, hex: '#52341e' }, { geo: new THREE.ConeGeometry(1.35, 1.9, 6), y: 2.0, hex: '#22422d' }, { geo: new THREE.ConeGeometry(1.05, 1.7, 6), y: 3.1, hex: '#22422d' }, { geo: new THREE.ConeGeometry(0.70, 1.4, 6), y: 4.1, hex: '#2f593d' }];
    else if (type === 'DEAD_OAK') parts = [{ geo: new THREE.CylinderGeometry(0.22, 0.38, 1.9, 6), y: 0.95, hex: '#52341e' }, { geo: new THREE.ConeGeometry(0.16, 1.5, 5), x: -0.45, y: 2.2, rz: 0.65, hex: '#52341e' }, { geo: new THREE.ConeGeometry(0.14, 1.3, 5), x: 0.42, y: 2.1, rz: -0.60, hex: '#52341e' }];
    else if (type === 'GLOOM_CRYSTAL') parts = [{ geo: new THREE.OctahedronGeometry(0.65, 0), y: 0.95, sx: 0.55, sy: 1.85, sz: 0.55, hex: '#2cf4e8' }, { geo: new THREE.OctahedronGeometry(0.45, 0), x: -0.42, y: 0.55, rz: 0.38, sx: 0.5, sy: 1.4, sz: 0.5, hex: '#9b4dff' }];
    else if (type === 'BOULDER') parts = [{ geo: new THREE.DodecahedronGeometry(0.95, 0), y: 0.55, sx: 1.25, sy: 0.85, sz: 1.1, hex: '#4a4e68' }, { geo: new THREE.DodecahedronGeometry(0.55, 0), x: 0.65, y: 0.32, z: 0.25, hex: '#31344a' }];
    else if (type === 'RUIN_PILLAR') parts = [{ geo: new THREE.BoxGeometry(0.95, 0.35, 0.95), y: 0.175, hex: '#4a4e68' }, { geo: new THREE.CylinderGeometry(0.34, 0.38, 2.5, 6), y: 1.55, hex: '#8e9bb5' }, { geo: new THREE.BoxGeometry(0.88, 0.28, 0.88), y: 2.85, rz: 0.12, hex: '#4a4e68' }];
    else if (type === 'STONE_WALL') parts = [{ geo: new THREE.BoxGeometry(3.2, 2.1, 0.65), y: 1.05, hex: '#4a4e68' }, { geo: new THREE.BoxGeometry(0.65, 0.55, 0.72), x: -1.15, y: 2.35, hex: '#8e9bb5' }, { geo: new THREE.BoxGeometry(0.65, 0.55, 0.72), x: 1.15, y: 2.35, hex: '#8e9bb5' }];
    else if (type === 'WOOD_BRIDGE') parts = [{ geo: new THREE.BoxGeometry(2.2, 0.18, 4.2), y: 0.25, hex: '#52341e' }, { geo: new THREE.BoxGeometry(0.18, 0.95, 0.18), x: -0.98, y: 0.55, z: -1.8, hex: '#3b2414' }, { geo: new THREE.BoxGeometry(0.18, 0.95, 0.18), x: 0.98, y: 0.55, z: 1.8, hex: '#3b2414' }];
    else parts = [{ geo: new THREE.BoxGeometry(1.2, 0.35, 1.2), y: 0.175, hex: '#1b1d2b' }, { geo: new THREE.CylinderGeometry(0.28, 0.52, 3.2, 4), y: 1.95, ry: Math.PI * 0.25, hex: '#31264a' }, { geo: new THREE.ConeGeometry(0.39, 0.65, 4), y: 3.85, ry: Math.PI * 0.25, hex: '#2cf4e8' }];
    propGeometryCache[type] = mergeSimpleSubparts(parts);
    return propGeometryCache[type];
}
function buildSpawnGizmoVisual(hexColor) {
    const g = new THREE.Group(); g.name = '__preview_gizmo_only__';
    const mat = new THREE.MeshBasicMaterial({ color: hexColor });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat); diamond.position.y = 1.35;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 0.06), mat); pole.position.y = 0.675;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 12), mat); ring.rotation.x = -Math.PI * 0.5; ring.position.y = 0.05; ring.material.side = THREE.DoubleSide;
    g.add(diamond, pole, ring); return g;
}

function rebuildPropsAndSpawnsFromRecords() {
    while (propsGroup.children.length > 0) propsGroup.remove(propsGroup.children[0]);
    while (spawnsGroup.children.length > 0) spawnsGroup.remove(spawnsGroup.children[0]);
    let playerSpawnPos = null;
    forgeState.placedRecords.forEach((rec, idx) => {
        rec.y = sampleBilinearHeight(rec.x, rec.z);
        if (rec.category === 'PROP') {
            const mesh = new THREE.Mesh(getPropGeometry(rec.type), sharedPropMaterial);
            mesh.name = `${rec.type.toLowerCase()}_${idx}`; mesh.position.set(rec.x, rec.y, rec.z);
            mesh.rotation.set(rec.rx || 0, rec.ry || 0, rec.rz || 0); mesh.scale.setScalar(rec.scale || 1.0);
            mesh.userData = { propType: rec.type, recordIndex: idx }; propsGroup.add(mesh);
        } else {
            const node = new THREE.Object3D(), sameTypeIdx = spawnsGroup.children.filter(c => c.userData.nodeType === rec.type).length;
            node.name = rec.type === 'player_spawn' && sameTypeIdx === 0 ? 'player_spawn' : `${rec.type}_${sameTypeIdx + 1}`;
            node.position.set(rec.x, rec.y, rec.z); node.rotation.set(0, rec.ry || 0, 0);
            node.userData = { nodeType: rec.type, recordIndex: idx };
            const meta = SPAWN_CATALOG.find(s => s.id === rec.type) || SPAWN_CATALOG[0];
            const gizmo = buildSpawnGizmoVisual(meta.color); gizmo.visible = forgeState.showGuides;
            node.add(gizmo); spawnsGroup.add(node);
            if (rec.type === 'player_spawn' && !playerSpawnPos) playerSpawnPos = node.position;
        }
    });
    if (seekerScaleRef) {
        if (playerSpawnPos) seekerScaleRef.position.set(playerSpawnPos.x + 1.05, sampleBilinearHeight(playerSpawnPos.x + 1.05, playerSpawnPos.z), playerSpawnPos.z);
        else seekerScaleRef.position.set(0, sampleBilinearHeight(0, 0), 0);
    }
}

function syncPropsAndSpawnsToTerrainHeight() {
    forgeState.placedRecords.forEach(rec => { rec.y = sampleBilinearHeight(rec.x, rec.z); });
    propsGroup.children.forEach(m => { const r = forgeState.placedRecords[m.userData.recordIndex]; if (r) m.position.y = r.y; });
    spawnsGroup.children.forEach(n => { const r = forgeState.placedRecords[n.userData.recordIndex]; if (r) n.position.y = r.y; });
    if (seekerScaleRef) seekerScaleRef.position.y = sampleBilinearHeight(seekerScaleRef.position.x, seekerScaleRef.position.z);
}
function generateBiomeTerrain(biome) {
    pushUndoSnapshot(); forgeState.sourceMode = 'PROCEDURAL';
    if (externalMapRoot) { scene.remove(externalMapRoot); externalMapRoot = null; }
    if (capitalOverlayGroup) { mapRoot.remove(capitalOverlayGroup); capitalOverlayGroup = null; }
    mapRoot.visible = true;
    forgeState.activeBiome = biome; forgeState.mapName = `${biome.id}_v1`;
    forgeState.waterTint = biome.water; forgeState.waterLevel = biome.waterY; forgeState.showWater = biome.showWater;
    document.getElementById('inpMapName').value = forgeState.mapName;
    document.getElementById('selWaterTint').value = biome.water;
    document.getElementById('rngWaterLevel').value = biome.waterY;
    document.getElementById('lblWaterLevel').textContent = `${biome.waterY.toFixed(2)}u`;
    document.getElementById('btnToggleWater').classList.toggle('active', biome.showWater);
    scene.background.set(biome.sky); scene.fog.color.set(biome.sky);

    const res = forgeState.gridRes, n = res + 1, worldSize = forgeState.worldSize, half = worldSize * 0.5;
    initHeightArrays(res);
    for (let iz = 0; iz < n; iz++) {
        const nz = (-half + (iz / res) * worldSize) / worldSize;
        for (let ix = 0; ix < n; ix++) {
            const nx = (-half + (ix / res) * worldSize) / worldSize, dist = Math.hypot(nx, nz) * 2.0;
            let h = 0;
            if (biome.id === 'oakheart_dark_forest') {
                h = fbm2D(nx * 3.8, nz * 3.8, 4, 101) * 4.2 + 0.9;
                const pd = Math.abs(nx - Math.sin(nz * 4.5) * 0.22);
                if (pd < 0.14) h = THREE.MathUtils.lerp(h, 0.35, (1.0 - pd / 0.14) * 0.85);
            } else if (biome.id === 'cullfield_prison_quarry') h = Math.round(((dist * 5.2) - 2.6 + fbm2D(nx * 4.5, nz * 4.5, 3, 202) * 1.4) / 1.0) * 1.0;
            else if (biome.id === 'world_wall_dragon_peak') { h = Math.max(0, 1.0 - dist * 0.95) * 9.5 + fbm2D(nx * 5.5, nz * 5.5, 4, 303) * 2.6 - 0.8; if (dist < 0.34) h = THREE.MathUtils.lerp(6.4, h, Math.pow(dist / 0.34, 2)); }
            else if (biome.id === 'hollow_swamp_mire') { h = fbm2D(nx * 4.8, nz * 4.8, 4, 404) * 2.1 + 0.05; if (dist > 0.82) h += (dist - 0.82) * 8.0; }
            else if (biome.id === 'duskendale_ruined_keep') {
                const b = Math.max(Math.abs(nx), Math.abs(nz)) * 2.0;
                h = b < 0.48 ? 3.2 : (b < 0.72 ? -1.6 : 0.6 + fbm2D(nx * 3.5, nz * 3.5, 3, 505) * 1.5);
                if (nz > 0.20 && nz < 0.42 && Math.abs(nx) < 0.12) h = THREE.MathUtils.lerp(3.2, 0.65, (nz - 0.20) / 0.22);
            } else if (biome.id === 'frost_wendigo_pass') h = Math.pow(Math.abs(nx) * 2.0, 1.5) * 7.5 + fbm2D(nx * 5.0, nz * 5.0, 4, 606) * 2.0 - 0.4;
            else if (biome.id === 'terminus_300_bastion') { const oct = (Math.abs(nx) + Math.abs(nz) + Math.max(Math.abs(nx), Math.abs(nz))) * 0.9; h = oct < 0.45 ? 2.0 : (oct < 0.75 ? 4.0 : -1.8); }
            forgeState.heights[iz * n + ix] = h;
        }
    }
    autoColorByElevationAndSlope();
    rebuildWorldGridHelper(); scatterBiomePropsAndSpawns(biome); rebuildTerrainMeshGeometry();
    showToast(`GENERATED BIOME: ${biome.label.toUpperCase()} (${forgeState.stats.tris} TRIS)`, '#38f8a8');
}

function scatterBiomePropsAndSpawns(biome) {
    forgeState.placedRecords = [];
    if (biome.id === 'flat_blank_slate') {
        forgeState.placedRecords.push({ category: 'SPAWN', type: 'player_spawn', x: 0, y: 0, z: 0, ry: 0, scale: 1 });
        rebuildPropsAndSpawnsFromRecords(); return;
    }
    const half = forgeState.worldSize * 0.42;
    forgeState.placedRecords.push({ category: 'SPAWN', type: 'player_spawn', x: 0, y: 0, z: half * 0.78, ry: Math.PI, scale: 1 });
    forgeState.placedRecords.push({ category: 'SPAWN', type: 'enemy_spawn', x: -half * 0.35, y: 0, z: 0, ry: 0, scale: 1 });
    forgeState.placedRecords.push({ category: 'SPAWN', type: 'enemy_spawn', x: half * 0.35, y: 0, z: -half * 0.15, ry: 0, scale: 1 });
    forgeState.placedRecords.push({ category: 'SPAWN', type: biome.id === 'world_wall_dragon_peak' ? 'boss_spawn' : 'portal_gate', x: 0, y: 0, z: biome.id === 'world_wall_dragon_peak' ? 0 : -half * 0.72, ry: 0, scale: 1 });
    const propPool = {
        oakheart_dark_forest: ['PINE_TREE', 'PINE_TREE', 'BOULDER', 'RUIN_PILLAR', 'GLOOM_CRYSTAL'],
        cullfield_prison_quarry: ['BOULDER', 'GLOOM_CRYSTAL', 'RUIN_PILLAR', 'RUNE_OBELISK'],
        world_wall_dragon_peak: ['GLOOM_CRYSTAL', 'BOULDER', 'RUNE_OBELISK', 'DEAD_OAK'],
        hollow_swamp_mire: ['DEAD_OAK', 'GLOOM_CRYSTAL', 'WOOD_BRIDGE', 'BOULDER'],
        duskendale_ruined_keep: ['RUIN_PILLAR', 'STONE_WALL', 'RUNE_OBELISK', 'PINE_TREE'],
        frost_wendigo_pass: ['PINE_TREE', 'BOULDER', 'RUNE_OBELISK', 'DEAD_OAK'],
        terminus_300_bastion: ['RUIN_PILLAR', 'RUNE_OBELISK', 'GLOOM_CRYSTAL', 'STONE_WALL']
    }[biome.id] || ['PINE_TREE', 'BOULDER'];
    const targetCount = Math.min(26, Math.round(forgeState.worldSize * 0.55));
    for (let i = 0; i < targetCount; i++) {
        const rx = (hash2D(i, 19, 909) * 2 - 1) * half, rz = (hash2D(i, 47, 909) * 2 - 1) * half;
        if (Math.hypot(rx, rz - half * 0.78) < 3.2) continue;
        const h = sampleBilinearHeight(rx, rz);
        if (forgeState.showWater && h < forgeState.waterLevel - 0.15) continue;
        forgeState.placedRecords.push({ category: 'PROP', type: propPool[i % propPool.length], x: rx, y: h, z: rz, rx: 0, ry: hash2D(i, 113, 909) * Math.PI * 2, rz: 0, scale: 0.8 + hash2D(i, 83, 909) * 0.55 });
    }
    rebuildPropsAndSpawnsFromRecords();
}