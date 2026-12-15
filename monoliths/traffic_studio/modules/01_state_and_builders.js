// === [MODULE: 01_state_and_builders.js] — Studio State, X-Ray Vehicles, On-Foot Rig & Spline Geometry ===

const PALETTE = { bg: 0x05090e, cyan: 0x00f0b5, lime: 0xd4ff00, danger: 0xff2e4c, chassis: 0x7c9cb5, wire: 0xa3c4dc, road: 0x0e141b, amber: 0xf59e0b };

const state = {
    mode: 'spline',
    playing: true,
    timeScale: 1.0,
    simTime: 0,
    xrayMode: true,
    spline: { engine: 'patent', blockOffset: 0.55, trafficRate: 1.0, phase: 'approach', phaseTimer: 0, autoLoop: true, scanBlocked: true, passProgress: 0, steerAngle: 0 },
    junction: { oncomingSpeed: 1.0, gapSize: 1.0, phase: 'waiting', turnProgress: 0, scanBlocked: true, autoLoop: true, waitTimer: 0 },
    temper: { focus: 'both', coupeGap: 12, truckBrake: 38, cycleTimer: 0 },
    ring: { radius: 11.5, vehicleCount: 28, activeInside: 0, macroOutside: 0 },
    rushhour: { density: 46, realStreet: true },
    onfoot: { pedCount: 16, cartSpeed: 1.0, crosswalkWaiting: 0, scurrying: 0 }
};

let scene, camera, renderer, modeGroup = null, gridHelper = null, floorPlane = null;
const clock = typeof THREE !== 'undefined' ? new THREE.Clock() : null;
let simEntities = {};
const camCtrl = {
    target: new THREE.Vector3(0, 0.8, 0), goalTarget: new THREE.Vector3(0, 0.8, 0),
    theta: 0.65, goalTheta: 0.65, phi: 1.05, goalPhi: 1.05, radius: 13.5, goalRadius: 13.5,
    isDragging: false, lastX: 0, lastY: 0, pinchDist: 0
};

function createXRayVehicle(options = {}) {
    const type = options.type || 'sedan';
    const solidColor = options.solidColor || 0x334155;
    const isXRay = options.xray !== undefined ? options.xray : state.xrayMode;
    const root = new THREE.Group();
    const L = type === 'truck' ? 8.2 : (type === 'pickup' ? 4.9 : (type === 'coupe' ? 4.0 : 4.4));
    const W = type === 'truck' ? 2.35 : 1.92;
    root.userData = { type, frontWheels: [], allWheels: [], shellMeshes: [], wireMeshes: [], mechMeshes: [], length: L, width: W };

    const shellMat = new THREE.MeshPhongMaterial({ color: isXRay ? 0x1e293b : solidColor, emissive: isXRay ? 0x09131c : 0x05080d, shininess: 50, transparent: isXRay, opacity: isXRay ? 0.24 : 1.0, depthWrite: !isXRay });
    const wireMat = new THREE.LineBasicMaterial({ color: options.wireColor || PALETTE.wire, transparent: true, opacity: isXRay ? 0.42 : 0.08 });
    const mechMat = new THREE.MeshStandardMaterial({ color: PALETTE.chassis, roughness: 0.45, metalness: 0.55, visible: isXRay });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });

    const addBox = (w, h, d, x, y, z) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, shellMat); mesh.position.set(x, y, z); root.add(mesh); root.userData.shellMeshes.push(mesh);
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo), wireMat); line.position.set(x, y, z); root.add(line); root.userData.wireMeshes.push(line);
    };
    const addMech = (w, h, d, x, y, z, col = null) => {
        const m = col ? new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2, visible: isXRay }) : mechMat;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); root.add(mesh); root.userData.mechMeshes.push(mesh);
    };

    if (type === 'truck') {
        addBox(W, 1.85, 2.0, 0, 1.38, 2.9);
        addBox(W * 1.02, 2.35, 5.6, 0, 1.65, -1.15);
        for (let i = 0; i < 3; i++) addMech(1.75, 1.45, 1.45, 0, 1.48, -2.85 + i * 1.68, 0xe11d48);
    } else if (type === 'pickup') {
        addBox(W, 0.72, L, 0, 0.76, 0); addBox(W * 0.9, 0.68, 1.65, 0, 1.44, 0.35);
    } else if (type === 'coupe') {
        addBox(W * 0.98, 0.56, L, 0, 0.62, 0); addBox(W * 0.84, 0.48, 1.72, 0, 1.12, -0.15);
    } else {
        addBox(W, 0.64, L, 0, 0.68, 0); addBox(W * 0.88, 0.56, 2.05, 0, 1.26, -0.12);
    }

    addMech(0.11, 0.11, L * 0.78, -W * 0.34, 0.44, 0); addMech(0.11, 0.11, L * 0.78, W * 0.34, 0.44, 0);
    addMech(0.68, 0.42, 0.85, 0, 0.62, L * 0.28); addMech(W * 0.82, 0.07, 0.08, 0, 0.38, L * 0.33, 0x38bdf8);

    const wR = type === 'truck' ? 0.46 : 0.34, wW = type === 'truck' ? 0.32 : 0.24;
    const wGeo = new THREE.CylinderGeometry(wR, wR, wW, 16); wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(wR * 0.56, wR * 0.56, wW + 0.02, 10); rGeo.rotateZ(Math.PI / 2);
    const axles = type === 'truck' ? [[L * 0.36, true], [-L * 0.22, false], [-L * 0.37, false]] : [[L * 0.33, true], [-L * 0.32, false]];
    axles.forEach(([zP, isF]) => {
        [-W * 0.48, W * 0.48].forEach(xP => {
            const p = new THREE.Group(); p.position.set(xP, wR, zP);
            const s = new THREE.Group(); s.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, rimMat));
            p.add(s); root.add(p); root.userData.allWheels.push(s);
            if (isF) root.userData.frontWheels.push(p);
        });
    });

    const hlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe }), blMat = new THREE.MeshBasicMaterial({ color: 0xff2e4c });
    [-W * 0.32, W * 0.32].forEach(hx => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), hlMat); h.position.set(hx, 0.72, L / 2 + 0.01); root.add(h); });
    const bl = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.12, 0.06), blMat); bl.position.set(0, 0.74, -L / 2 - 0.01); root.add(bl);
    return root;
}

function createPedestrianRig(colorHex = 0x38bdf8) {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.25 });
    const jointMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.24), mat); torso.position.y = 1.05;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), jointMat); head.position.y = 1.54;
    const makeLimb = (w, h, x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat); m.position.y = -h * 0.5; g.add(m); root.add(g); return g; };
    const thighL = makeLimb(0.14, 0.72, 0.11, 0.74), thighR = makeLimb(0.14, 0.72, -0.11, 0.74);
    const armL = makeLimb(0.11, 0.56, 0.29, 1.32), armR = makeLimb(0.11, 0.56, -0.29, 1.32);
    root.add(torso, head);
    root.userData = { torso, head, thigh_L: thighL, thigh_R: thighR, upperArm_L: armL, upperArm_R: armR, mat };
    return root;
}

function setVehicleXRay(car, isXRay, solidColor = 0x334155) {
    car.userData.shellMeshes.forEach(m => { m.material.color.setHex(isXRay ? 0x1e293b : solidColor); m.material.transparent = isXRay; m.material.opacity = isXRay ? 0.24 : 1.0; m.material.depthWrite = !isXRay; });
    car.userData.wireMeshes.forEach(l => { l.material.opacity = isXRay ? 0.42 : 0.06; });
    car.userData.mechMeshes.forEach(m => { m.visible = isXRay; });
}

function createRadarCone(radius, arcAngle, colorHex) {
    const group = new THREE.Group();
    const fillGeo = new THREE.CircleGeometry(radius, 32, -arcAngle / 2, arcAngle); fillGeo.rotateX(-Math.PI / 2);
    const fillMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
    group.add(new THREE.Mesh(fillGeo, fillMat));
    const pts = [new THREE.Vector3(0, 0.02, 0)];
    for (let i = 0; i <= 28; i++) { const a = -arcAngle / 2 + (i / 28) * arcAngle; pts.push(new THREE.Vector3(Math.cos(a) * radius, 0.02, Math.sin(a) * radius)); }
    pts.push(new THREE.Vector3(0, 0.02, 0));
    const borderMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), borderMat));
    group.setColor = (hex) => { fillMat.color.setHex(hex); borderMat.color.setHex(hex); };
    return group;
}

function createSplineRibbon(curve, width = 0.85, colorHex = PALETTE.lime) {
    const segs = 60, positions = [], indices = [];
    for (let i = 0; i <= segs; i++) {
        const t = i / segs, pt = curve.getPoint(t), tan = curve.getTangent(t).normalize();
        const side = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(width / 2);
        positions.push(pt.x - side.x, 0.05, pt.z - side.z, pt.x + side.x, 0.05, pt.z + side.z);
        if (i < segs) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setIndex(indices);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false }));
}

function createRoadMarkings(length = 60, laneWidth = 3.6, crossRoad = false) {
    const g = new THREE.Group();
    const solidMat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.65 });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 });
    [-laneWidth, laneWidth].forEach(x => { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.12, length), solidMat); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.015, 0); g.add(e); });
    for (let z = -length / 2; z < length / 2; z += 3.2) {
        if (crossRoad && Math.abs(z) < laneWidth + 1.2) continue;
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.5), dashMat); d.rotation.x = -Math.PI / 2; d.position.set(0, 0.015, z); g.add(d);
    }
    if (crossRoad) {
        [-laneWidth, laneWidth].forEach(z => { const e = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.12), solidMat); e.rotation.x = -Math.PI / 2; e.position.set(0, 0.015, z); g.add(e); });
        for (let x = -length / 2; x < length / 2; x += 3.2) {
            if (Math.abs(x) < laneWidth + 1.2) continue;
            const d = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.1), dashMat); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.015, 0); g.add(d);
        }
    }
    return g;
}

