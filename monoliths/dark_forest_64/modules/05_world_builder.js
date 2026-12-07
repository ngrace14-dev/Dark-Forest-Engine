// [INDEXED_KEY] Daggerfall Provincial Scale Expansion

// ============================================================================
// 9. BUILD SEAMLESS 3D AETHELGARD OVERWORLD, LANDMARKS, EPITAPH & QUARRY
// ============================================================================
const world = {
    anchors: [], noticeBoards: [], careerBoards: [], npcs: [], vehicles: [],
    fuelCrates: [], reagents: [], enemies: [], projectiles: [], particles: [],
    focusPlumes: [], fractals: [], colliders: [],
    epitaphWall: null, epitaphAltar: null, weavePortal: null, shackle: null,
    crowMesh: null, orbMesh: null,
    quarryRocks: [], quarryWardens: [],
    quarryCot: { x: -12, z: 8 }, quarryExitGate: { x: 0, z: -22 }
};

    // Daggerfall-Style Province-Scale Aethelgard: Seamless heightfield covering full dominion
    // Expanded dimensions for Daggerfall-scale provincial expanse (500,000 sq mi)
    const tWidth = 8000, tDepth = 8000;
    const terrainGeo = new THREE.PlaneGeometry(tWidth, tDepth, 256, 256);
    terrainGeo.rotateX(-Math.PI * 0.5);
    
    const pos = terrainGeo.attributes.position;
    const colors = [], cTemp = new THREE.Color();
    
    for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i), vy = getTerrainHeight(vx, vz);
        pos.setY(i, vy);
        // Canonical Province Biome Coloring
        const d = Math.hypot(vx, vz);
        if (d > 400) cTemp.setHex(0xc99c58);      // Endless Dunes
        else if (d > 280) cTemp.setHex(0xd8e4f2); // Mountain Peaks
        else if (d > 100) cTemp.setHex(0x8899ad); // Mountain Foothills
        else cTemp.setHex(0x213629);              // Dark Forest
        colors.push(cTemp.r, cTemp.g, cTemp.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    overworldGroup.add(new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

    // Add canonical 8-Lane Iron Anchor Chain causeways linking settlement network
    const roadMat = new THREE.MeshLambertMaterial({ map: TEX.roadCobble });
    const addRoadSegment = (x1, z1, x2, z2, width = 7.5) => {
        const steps = Math.max(6, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 8));
        for (let i = 0; i < steps; i++) {
            const t0 = i / steps, t1 = (i + 1) / steps;
            const mx = (x1 + (x2 - x1) * ((t0 + t1) * 0.5)), mz = (z1 + (z2 - z1) * ((t0 + t1) * 0.5));
            const segLen = Math.hypot(x2 - x1, z2 - z1) / steps + 0.6, angle = Math.atan2(x2 - x1, z2 - z1);
            const tile = new THREE.Mesh(new THREE.PlaneGeometry(width, segLen), roadMat);
            tile.rotation.x = -Math.PI * 0.5; tile.rotation.z = -angle;
            tile.position.set(mx, getTerrainHeight(mx, mz) + 0.08, mz);
            overworldGroup.add(tile);
        }
    };
    // [Insert road segments linking bedrock settlements here]

function buildOverworldGeometry() {
    // Unified seamless heightfield covering Forest (z: +300..-135) + Climbable 100-Mile Mountain Ring (z: -135..-410)
    const tWidth = 640, tDepth = 710;
    const terrainGeo = new THREE.PlaneGeometry(tWidth, tDepth, 112, 136);
    terrainGeo.rotateX(-Math.PI * 0.5);
    terrainGeo.translate(0, 0, -55); // spans z = -410 to +300 seamlessly!
    const pos = terrainGeo.attributes.position;
    const colors = [], cTemp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i), vy = getTerrainHeight(vx, vz);
        pos.setY(i, vy);
        if (vz < -370) cTemp.setHex(0xc99c58);
        else if (vz < -150) cTemp.setHex(0xd8e4f2);
        else if (vz < -135) cTemp.setHex(0x8899ad);
        else if (Math.hypot(vx + 130, vz - 110) < 46) cTemp.setHex(0x163832);
        else if (Math.hypot(vx, vz) < 42) cTemp.setHex(0x272838);
        else cTemp.setHex(0x213629);
        colors.push(cTemp.r, cTemp.g, cTemp.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    overworldGroup.add(new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ map: TEX.forestGrass, vertexColors: true, flatShading: true })));

    const roadMat = new THREE.MeshLambertMaterial({ map: TEX.roadCobble });
    const addRoadSegment = (x1, z1, x2, z2, width = 7.5) => {
        const steps = Math.max(6, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 8));
        for (let i = 0; i < steps; i++) {
            const t0 = i / steps, t1 = (i + 1) / steps;
            const mx = (x1 + (x2 - x1) * ((t0 + t1) * 0.5)), mz = (z1 + (z2 - z1) * ((t0 + t1) * 0.5));
            const segLen = Math.hypot(x2 - x1, z2 - z1) / steps + 0.6, angle = Math.atan2(x2 - x1, z2 - z1);
            const tile = new THREE.Mesh(new THREE.PlaneGeometry(width, segLen), roadMat);
            tile.rotation.x = -Math.PI * 0.5; tile.rotation.z = -angle;
            tile.position.set(mx, getTerrainHeight(mx, mz) + 0.08, mz);
            overworldGroup.add(tile);
        }
    };

    addRoadSegment(0, 0, 0, -185, 8.5);
    addRoadSegment(0, 0, -130, 110, 7.5);
    addRoadSegment(0, 0, 135, 95, 7.5);
    addRoadSegment(0, 0, -135, -85, 7.0);
    addRoadSegment(0, 0, 125, -95, 7.0);
    addRoadSegment(-130, 110, 135, 95, 6.5);
    addRoadSegment(-135, -85, -130, 110, 6.5);
    addRoadSegment(125, -95, 135, 95, 6.5);

    const basaltMat = new THREE.MeshPhongMaterial({ map: TEX.basalt, flatShading: true });
    const runeMat   = new THREE.MeshPhongMaterial({ map: TEX.runeSlab, emissive: 0x105e68, emissiveIntensity: 0.75, flatShading: true });
    const ironMat   = new THREE.MeshPhongMaterial({ map: TEX.grimsbyIron, flatShading: true });
    const glassMat  = new THREE.MeshPhongMaterial({ map: TEX.gloomGlass, emissive: 0x19a89e, emissiveIntensity: 0.8, flatShading: true });

    SETTLEMENTS.forEach((s) => {
        const ax = s.x + (s.id === 'citadel' ? 0 : 6), az = s.z + (s.id === 'citadel' ? -2 : 6), ay = getTerrainHeight(ax, az);
        const monolith = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 7.5, 6), runeMat);
        monolith.position.set(ax, ay + 3.75, az);
        overworldGroup.add(monolith);

        for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI * 0.5) + Math.PI * 0.25;
            const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.2, 5), ironMat);
            chain.position.set(ax + Math.cos(ang) * 2.2, ay + 2.1, az + Math.sin(ang) * 2.2);
            chain.rotation.z = Math.cos(ang) * 0.58; chain.rotation.x = -Math.sin(ang) * 0.58;
            overworldGroup.add(chain);
        }

        const dome = createBarrierDomeMesh(s.domeRadius, s.col);
        dome.position.set(ax, ay, az);
        overworldGroup.add(dome);
        const ptLight = new THREE.PointLight(s.col, 1.35, 34, 1.7);
        ptLight.position.set(ax, ay + 6.5, az);
        overworldGroup.add(ptLight);

        world.anchors.push({ settlement: s, x: ax, y: ay, z: az, monolith, dome, light: ptLight });
        world.colliders.push({ x: ax, z: az, r: 2.1 });

        if (!s.hidden) {
            const bx = s.x - 9, bz = s.z + 8, by = getTerrainHeight(bx, bz);
            const boardGroup = buildNoticeBoard3D(bx, by, bz);
            overworldGroup.add(boardGroup);
            world.noticeBoards.push({ settlement: s, x: bx, y: by, z: bz, group: boardGroup });
            addFocusPlume(bx, by, bz, 0xffbe3c);

            const cx = s.x + 10, cz = s.z + 8, cy = getTerrainHeight(cx, cz);
            const cBoard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.35), new THREE.MeshLambertMaterial({ map: TEX.bark, flatShading: true }));
            cBoard.position.set(cx, cy + 1.4, cz);
            const cTrim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.35, 0.45), new THREE.MeshBasicMaterial({ color: 0x38f8a8 }));
            cTrim.position.set(cx, cy + 2.75, cz);
            overworldGroup.add(cBoard, cTrim);
            world.careerBoards.push({ settlement: s, x: cx, y: cy, z: cz });
        }
    });
    // 64-Bit Structural Projection of The Capital (Obsidian Citadel) from 8-Bit Blueprints
    // Decoupled scale (2.0u/tile) preserves fluid free-roam movement while keeping canonical architecture!
    const capLayout = buildCapitalCoreLayout(1, { halfSpan: 34, ruined: false });
    const capProjected = projectGridTo64BitGroup(THREE, capLayout, { cellSize: 2.0 });
    overworldGroup.add(capProjected.group);
    capProjected.colliders.forEach(c => world.colliders.push(c));

    const depotPad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.6, 9), ironMat);
    depotPad.position.set(-22, 0.3, -3);
    overworldGroup.add(depotPad);
    spawnFuelCrate(-24, -4); spawnFuelCrate(-20, -4); spawnFuelCrate(-22, -1.5);

    const weaveFrame = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.42, 6, 12), runeMat);
    weaveFrame.position.set(19, 2.7, 15);
    const weaveDisc = new THREE.Mesh(new THREE.CircleGeometry(2.35, 12), new THREE.MeshBasicMaterial({ color: 0x9b4dff, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
    weaveDisc.position.set(19, 2.7, 15);
    overworldGroup.add(weaveFrame, weaveDisc);
    world.weavePortal = { x: 19, z: 15, disc: weaveDisc };
    addFocusPlume(19, 0, 15, 0xc084fc);

    [[-138, 102], [-122, 102]].forEach(([vx, vz]) => {
        const vy = getTerrainHeight(vx, vz);
        const vat = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 5.2, 8), ironMat);
        vat.position.set(vx, vy + 2.6, vz);
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.4, 8), glassMat);
        pool.position.set(vx, vy + 5.1, vz);
        overworldGroup.add(vat, pool);
        world.colliders.push({ x: vx, z: vz, r: 4.0 });
    });
    spawnFuelCrate(-134, 116); spawnFuelCrate(-126, 116);

    [[127, 87], [143, 87]].forEach(([rx, rz]) => {
        const ry = getTerrainHeight(rx, rz);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 13, 6), basaltMat);
        spire.position.set(rx, ry + 6.5, rz);
        overworldGroup.add(spire);
        world.colliders.push({ x: rx, z: rz, r: 3.8 });
    });

    const wallY = getTerrainHeight(0, -196);
    const greatWallL = new THREE.Mesh(new THREE.BoxGeometry(34, 15, 6), basaltMat);
    greatWallL.position.set(-24, wallY + 7.5, -196);
    const greatWallR = greatWallL.clone(); greatWallR.position.x = 24;
    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 6.5), ironMat);
    gateArch.position.set(0, wallY + 12.5, -196);
    overworldGroup.add(greatWallL, greatWallR, gateArch);
    world.colliders.push({ x: -24, z: -196, r: 14 }, { x: 24, z: -196, r: 14 });

    const ewX = 152, ewZ = -152, ewY = getTerrainHeight(ewX, ewZ);
    const illusionMat = new THREE.MeshPhongMaterial({ map: TEX.snowRock, emissive: 0x000000, transparent: true, opacity: 1.0, flatShading: true });
    const illusionWall = new THREE.Mesh(new THREE.BoxGeometry(24, 13, 3.5), illusionMat);
    illusionWall.position.set(ewX, ewY + 5.5, ewZ); illusionWall.rotation.y = Math.PI * 0.25;
    overworldGroup.add(illusionWall);
    world.epitaphWall = { mesh: illusionWall, mat: illusionMat, x: ewX, z: ewZ, r: 9.5 };
    addFocusPlume(ewX, ewY, ewZ, 0xffbe3c);

    const epiY = getTerrainHeight(175, -175);
    const altar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 3.2), runeMat);
    altar.position.set(175, epiY + 1.8, -175);
    overworldGroup.add(altar);
    world.epitaphAltar = { x: 175, y: epiY, z: -175, mesh: altar };
    addFocusPlume(175, epiY, -175, 0xffbe3c);
    const trunkMat = new THREE.MeshLambertMaterial({ map: TEX.bark, flatShading: true });
    const leafDark = new THREE.MeshLambertMaterial({ color: 0x163828, flatShading: true });
    const leafSnow = new THREE.MeshLambertMaterial({ color: 0x8fb0c9, flatShading: true });
    for (let i = 0; i < 210; i++) {
        const tx = ((i * 97) % 460) - 230 + Math.sin(i) * 14, tz = ((i * 137) % 460) - 230 + Math.cos(i) * 14;
        let clear = false;
        for (const s of SETTLEMENTS) { if (Math.hypot(tx - s.x, tz - s.z) < 28) { clear = true; break; } }
        if (Math.abs(tx) < 11 && tz < 5 && tz > -195) clear = true;
        if (clear) continue;
        const ty = getTerrainHeight(tx, tz), tree = new THREE.Group(), hScale = 0.85 + (i % 5) * 0.22;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 3.2 * hScale, 5), trunkMat); trunk.position.y = 1.6 * hScale;
        const coneMat = tz < -130 ? leafSnow : leafDark;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.2 * hScale, 4.5 * hScale, 5), coneMat); c1.position.y = 4.2 * hScale;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.6 * hScale, 3.8 * hScale, 5), coneMat); c2.position.y = 6.4 * hScale;
        tree.add(trunk, c1, c2); tree.position.set(tx, ty, tz);
        overworldGroup.add(tree); world.colliders.push({ x: tx, z: tz, r: 0.9 });
    }

    spawnLoreNPC('nedaf',    'DIR. JESS NEDAF (OCP)',        13, -9,    0x1c2536, 0x2cf4e8);
    spawnLoreNPC('corvus',   'MASTER CORVUS CROW (FENCE)',  139, 101,   0x28183b, 0xc084fc);
    spawnLoreNPC('severin',  'VISCOUNT SEVERIN SHADOWFEN', -124, 106,   0x163b34, 0x38f8a8);
    spawnLoreNPC('vane',     'HIGH MARSHAL VANE (300)',      -8, -182,  0x364156, 0x93c5fd);
    spawnLoreNPC('oakheart', 'BARON KAELEN OAKHEART',      -131, -80,   0x234229, 0x4ade80);
    spawnLoreNPC('cull',     'BARON VARGUS CULL',           129, -89,   0x4a251d, 0xf97316);
    spawnLoreNPC('epitaph',  'ELDER HALLDOR OF EPITAPH',    171, -171,  0x524424, 0xffbe3c);

    spawnVehicle('CONVOY',  -14, 12,  Math.PI * 0.5, false);
    spawnVehicle('CHARIOT',  15, -2,  0, false);
    spawnVehicle('TANKER', -118, 114, 0.6, false);
    spawnVehicle('HAULER',  124, 102, -0.8, false);
    spawnVehicle('CONVOY',  -65, 52,  2.2, true);
    spawnVehicle('CONVOY',   68, 48, -2.2, true);
    spawnVehicle('TANKER',    0, -95, 0,   true);

    respawnWildNodes();
    spawnInitialPatrolsAndBeasts();
    const shackleRig = buildArticulatedRig({ cloakCol: 0x090910, bodyCol: 0x111118, skinCol: 0x22222c, eyeCol: 0x9ca3af, weapon: 'none', scale: 1.15 });
    overworldGroup.add(shackleRig);
    world.shackle = { mesh: shackleRig, angle: 0, x: 45, z: 0 };

    // Grounded Flanking Mountain Peaks (seated cleanly on getTerrainHeight, no detached plane!)
    for (let mz = -208; mz >= -388; mz -= 16) {
        [-32, -64, 32, 64].forEach((mx, idx) => {
            const coneH = 26 + (Math.abs(mz) % 14);
            const pk = new THREE.Mesh(new THREE.ConeGeometry(16 + (idx % 2) * 8, coneH, 5), new THREE.MeshLambertMaterial({ map: TEX.snowRock, color: 0x9fb8d1, flatShading: true }));
            pk.position.set(mx, getTerrainHeight(mx, mz) + coneH * 0.42, mz);
            overworldGroup.add(pk);
        });
    }

    // Seamless Rolling Endless Dunes Heightfield starting cleanly at z = -410
    const dunesGeo = new THREE.PlaneGeometry(1200, 760, 44, 36);
    dunesGeo.rotateX(-Math.PI * 0.5);
    const dunesMesh = new THREE.Mesh(
        dunesGeo,
        new THREE.MeshLambertMaterial({ color: 0xc99c58, flatShading: true })
    );
    dunesMesh.position.set(0, 0, -790);
    const dPos = dunesGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
        dPos.setY(i, getTerrainHeight(dPos.getX(i), dPos.getZ(i) - 790));
    }
    dunesGeo.computeVertexNormals();
    overworldGroup.add(dunesMesh);
    world.dunesFloor = dunesMesh;

    const mirageGroup = new THREE.Group();
    const mirageMat = new THREE.MeshLambertMaterial({ color: 0xdbeafe, emissive: 0x1e3a5f, emissiveIntensity: 0.35, flatShading: true });
    for (let i = -5; i <= 5; i++) {
        const mp = new THREE.Mesh(new THREE.ConeGeometry(28, 46 + (Math.abs(i) % 2) * 14, 5), mirageMat);
        mp.position.set(i * 34, 24, 0);
        mirageGroup.add(mp);
    }
    mirageGroup.position.set(0, 0, -346);
    overworldGroup.add(mirageGroup);
    world.mountainMirageWall = mirageGroup;
}

function buildNoticeBoard3D(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 0.3), new THREE.MeshLambertMaterial({ map: TEX.bark, flatShading: true }));
    frame.position.y = 1.65; g.add(frame);
    const posterMat = new THREE.MeshBasicMaterial({ map: TEX.wantedPoster }), posterMeshes = [];
    for (let i = 0; i < 6; i++) {
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.88), posterMat);
        pm.position.set(-0.85 + (i % 3) * 0.85, 2.05 - Math.floor(i / 3) * 0.95, 0.18);
        pm.visible = false; g.add(pm); posterMeshes.push(pm);
    }
    g.userData.posters = posterMeshes;
    return g;
}

function addFocusPlume(x, y, z, hexCol) {
    const mat = new THREE.MeshBasicMaterial({ color: hexCol, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.95, 28, 8, 1, true), mat);
    beam.position.set(x, y + 14, z);
    overworldGroup.add(beam); world.focusPlumes.push({ mesh: beam, mat });
    return beam;
}

function spawnFuelCrate(x, z) {
    const y = getTerrainHeight(x, z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), new THREE.MeshPhongMaterial({ map: TEX.gloomGlass, emissive: 0x1cb8ad, emissiveIntensity: 0.85, flatShading: true }));
    mesh.position.set(x, y + 0.65, z);
    overworldGroup.add(mesh);
    world.fuelCrates.push({ x, y, z, mesh, plume: addFocusPlume(x, y, z, 0x2cf4e8), collected: false });
}
function respawnWildNodes() {
    world.reagents.forEach(r => { overworldGroup.remove(r.mesh); if (r.plume) overworldGroup.remove(r.plume.mesh); });
    world.reagents = [];
    const spots = [
        [-152, -62, 'Pale-Cap Spore Cluster'], [-112, -108, 'Siphon-Vine Sap Node'],
        [-155, 128, 'Mire Toxic Root'], [148, -118, 'Slag-Weevil Gland Cache'],
        [96, 124, 'Rúnakefli Split-Tally Chest'], [-68, -135, 'Ghost-Pine Resin Shard'], [72, -142, 'Titan-Bone Pale-Cap']
    ];
    spots.forEach(([rx, rz, label]) => {
        const ry = getTerrainHeight(rx, rz);
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshPhongMaterial({ color: 0x38f8a8, emissive: 0x16804c, flatShading: true }));
        m.position.set(rx, ry + 0.9, rz); overworldGroup.add(m);
        world.reagents.push({ x: rx, y: ry, z: rz, label, mesh: m, plume: addFocusPlume(rx, ry, rz, 0xffbe3c), active: true });
    });
}

function spawnLoreNPC(id, name, x, z, cloakCol, eyeCol) {
    const y = getTerrainHeight(x, z);
    const rig = buildArticulatedRig({ cloakCol, eyeCol, weapon: id === 'nedaf' || id === 'vane' ? 'blade' : 'none' });
    rig.position.set(x, y, z); overworldGroup.add(rig);
    world.npcs.push({ id, name, x, y, z, mesh: rig });
}

function spawnVehicle(kind, x, z, heading = 0, aiConvoy = false) {
    const spec = VEHICLE_SPECS[kind], mesh = buildVehicleMesh(kind), y = getTerrainHeight(x, z);
    mesh.position.set(x, y, z); mesh.rotation.y = heading; overworldGroup.add(mesh);
    const v = { kind, spec, mesh, x, y, z, heading, speed: 0, vx: 0, vz: 0, hp: spec.maxHp, maxHp: spec.maxHp, cratesLeft: spec.crates, aiDriver: aiConvoy, aiAngle: Math.atan2(z, x), turretCd: 0 };
    world.vehicles.push(v);
    return v;
}

function spawnEnemy(type, x, z) {
    const cfgMap = {
        GUARD:   { name: 'House Enforcer',         cloakCol: 0x22304a, eyeCol: 0xffbe3c, hp: 65,  spd: 7.8,  dmg: 10, scale: 1.0 },
        BAILIFF: { name: 'Chancery Bailiff',       cloakCol: 0x4c1d24, eyeCol: 0xff4d6d, hp: 90,  spd: 8.2,  dmg: 13, scale: 1.06 },
        HUNTER:  { name: 'Shadow Contract Hunter', cloakCol: 0x2b173d, eyeCol: 0xc084fc, hp: 105, spd: 9.4,  dmg: 15, scale: 1.05 },
        BOUNTY:  { name: 'Guild Tier-5 Stalker',   cloakCol: 0x11121a, eyeCol: 0xe02844, hp: 130, spd: 10.0, dmg: 18, scale: 1.12 },
        WENDIGO: { name: 'Lesser Feral Wendigo',   cloakCol: 0xd8e2ec, eyeCol: 0xe02844, hp: 80,  spd: 9.6,  dmg: 14, scale: 1.18, antlers: true },
        OUTLAW:  { name: 'Tier-5 Rogue Bounty NPC',cloakCol: 0x52341e, eyeCol: 0xff9f1c, hp: 95,  spd: 7.5,  dmg: 12, scale: 1.04 }
    };
    const c = cfgMap[type] || cfgMap.GUARD, mesh = buildArticulatedRig(c), y = getTerrainHeight(x, z);
    mesh.position.set(x, y, z); overworldGroup.add(mesh);
    const e = { type, name: c.name, mesh, x, y, z, hp: c.hp, maxHp: c.hp, spd: c.spd, dmg: c.dmg, atkCd: 0, superviseOnly: type === 'BAILIFF' };
    world.enemies.push(e);
    return e;
}

function spawnInitialPatrolsAndBeasts() {
    [[-78, 35], [82, -38], [-45, -125], [64, 145], [-168, 20], [168, -25]].forEach(([wx, wz]) => spawnEnemy('WENDIGO', wx, wz));
    spawnEnemy('OUTLAW', 75, -45);
}

function buildPrisonQuarryScene() {
    const floorMat = new THREE.MeshLambertMaterial({ map: TEX.basalt, flatShading: true });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), floorMat);
    floor.rotation.x = -Math.PI * 0.5; quarryGroup.add(floor);

    const wallGeo = new THREE.BoxGeometry(56, 14, 3);
    [[0, -26, 0], [0, 26, 0], [-26, 0, Math.PI * 0.5], [26, 0, Math.PI * 0.5]].forEach(([wx, wz, rot]) => {
        const w = new THREE.Mesh(wallGeo, floorMat); w.position.set(wx, 7, wz); w.rotation.y = rot; quarryGroup.add(w);
    });
    [[-16, -14], [16, -14], [-16, 14], [16, 14]].forEach(([lx, lz]) => {
        const tl = new THREE.PointLight(0xff8c32, 1.8, 32, 1.5); tl.position.set(lx, 6.5, lz); quarryGroup.add(tl);
    });

    const rockMat = new THREE.MeshPhongMaterial({ color: 0x3b3f54, flatShading: true });
    [[-15, -4], [-8, -10], [12, -5], [15, 7], [-4, 14]].forEach(([rx, rz]) => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 0), rockMat);
        rock.position.set(rx, 1.2, rz); quarryGroup.add(rock);
        world.quarryRocks.push({ x: rx, z: rz, hp: 3, maxHp: 3, mesh: rock });
    });

    const cot = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 4.2), new THREE.MeshLambertMaterial({ color: 0x9c7e44, flatShading: true }));
    cot.position.set(world.quarryCot.x, 0.3, world.quarryCot.z); quarryGroup.add(cot);

    const gate = new THREE.Mesh(new THREE.BoxGeometry(6.5, 6.5, 0.6), new THREE.MeshPhongMaterial({ map: TEX.grimsbyIron, flatShading: true }));
    gate.position.set(world.quarryExitGate.x, 3.25, world.quarryExitGate.z); quarryGroup.add(gate);

    [[-7, -14, 0], [8, -12, Math.PI]].forEach(([wx, wz, phase]) => {
        const wRig = buildArticulatedRig({ cloakCol: 0x3a1820, eyeCol: 0xff3b3b, scale: 1.1 });
        wRig.position.set(wx, 0, wz);
        const coneGeo = new THREE.ConeGeometry(4.2, 11.5, 12, 1, true);
        coneGeo.rotateX(Math.PI * 0.5); coneGeo.translate(0, 0.18, 5.75);
        wRig.add(new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xff2438, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })));
        quarryGroup.add(wRig);
        world.quarryWardens.push({ mesh: wRig, baseX: wx, baseZ: wz, phase, heading: 0 });
    });
}
