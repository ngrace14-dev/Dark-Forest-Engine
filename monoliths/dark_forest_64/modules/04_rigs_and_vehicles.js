// ============================================================================
// 7. ARTICULATED LOW-POLY CHARACTER & MONSTER RIGS + 4 DRIVABLE VEHICLES
// ============================================================================
function buildArticulatedRig(cfg) {
    const root = new THREE.Group();
    const cloakMat = new THREE.MeshLambertMaterial({ color: cfg.cloakCol || 0x31264a, flatShading: true });
    const bodyMat  = new THREE.MeshLambertMaterial({ color: cfg.bodyCol || 0x1d1e2c, flatShading: true });
    const headMat  = new THREE.MeshLambertMaterial({ color: cfg.skinCol || 0xd8c3a5, flatShading: true });
    const trimMat  = new THREE.MeshBasicMaterial({ color: cfg.eyeCol || 0x2cf4e8 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.35, 6), cloakMat);
    torso.position.y = 1.45;
    root.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.38, 0);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.78, 5), cloakMat);
    hood.position.y = 0.15;
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), headMat);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.06), trimMat);
    eyeL.position.set(-0.11, 0.04, 0.23);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.11;
    headGroup.add(hood, face, eyeL, eyeR);

    if (cfg.antlers) {
        const antMat = new THREE.MeshLambertMaterial({ color: 0xe6e0d2, flatShading: true });
        const antL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 4), antMat);
        antL.position.set(-0.28, 0.55, 0); antL.rotation.z = 0.45;
        const antR = antL.clone(); antR.position.x = 0.28; antR.rotation.z = -0.45;
        headGroup.add(antL, antR);
    }
    root.add(headGroup);

    const armGeo = new THREE.BoxGeometry(0.26, 0.95, 0.26);
    armGeo.translate(0, -0.4, 0);
    const leftArm = new THREE.Mesh(armGeo, bodyMat); leftArm.position.set(-0.56, 2.0, 0);
    const rightArm = new THREE.Mesh(armGeo, bodyMat); rightArm.position.set(0.56, 2.0, 0);

    if (cfg.weapon !== 'none') {
        const bladeMat = new THREE.MeshPhongMaterial({ color: cfg.bladeCol || 0xcfd6e6, flatShading: true, shininess: 60 });
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.34), bladeMat);
        blade.position.set(0, -0.82, 0.45); blade.rotation.x = Math.PI * 0.42;
        rightArm.add(blade);
        root.userData.bladeMesh = blade;
    }

    const legGeo = new THREE.BoxGeometry(0.28, 0.85, 0.30);
    legGeo.translate(0, -0.42, 0);
    const leftLeg = new THREE.Mesh(legGeo, bodyMat); leftLeg.position.set(-0.24, 0.85, 0);
    const rightLeg = new THREE.Mesh(legGeo, bodyMat); rightLeg.position.set(0.24, 0.85, 0);
    root.add(leftArm, rightArm, leftLeg, rightLeg);
    root.scale.setScalar(cfg.scale || 1.0);
    root.userData.parts = { torso, cloakMat, headGroup, leftArm, rightArm, leftLeg, rightLeg };
    return root;
}

function animateRig(rig, dt, movingSpeed, swingTimer = 0, time = 0) {
    const p = rig.userData.parts;
    if (!p) return;
    if (movingSpeed > 0.25) {
        const w = time * (6.5 + Math.min(8, movingSpeed * 0.5));
        const amp = Math.min(0.75, 0.25 + movingSpeed * 0.04);
        p.leftLeg.rotation.x = Math.sin(w) * amp; p.rightLeg.rotation.x = -Math.sin(w) * amp;
        p.leftArm.rotation.x = -Math.sin(w) * amp * 0.8;
        p.rightArm.rotation.x = swingTimer > 0 ? -1.8 + (0.28 - swingTimer) * 9.5 : Math.sin(w) * amp * 0.8;
        p.torso.position.y = 1.45 + Math.abs(Math.sin(w * 2)) * 0.07;
    } else {
        p.leftLeg.rotation.x *= 0.82; p.rightLeg.rotation.x *= 0.82;
        p.leftArm.rotation.x = Math.sin(time * 2.2) * 0.05;
        p.rightArm.rotation.x = swingTimer > 0 ? -1.8 + (0.28 - swingTimer) * 9.5 : -Math.sin(time * 2.2) * 0.05;
    }
}

const VEHICLE_SPECS = {
    CONVOY:  { name: 'Crown Barrier Fuel Convoy',   maxSpeed: 26, accel: 22, turnRate: 2.05, maxHp: 180, crates: 2, volatile: false, turret: false, ramMult: 1.4 },
    TANKER:  { name: 'Shadowfen Gloom-Glass Tanker',maxSpeed: 31, accel: 26, turnRate: 2.25, maxHp: 115, crates: 3, volatile: true,  turret: false, ramMult: 1.2 },
    HAULER:  { name: 'Grimsby Iron Chain-Hauler',   maxSpeed: 22, accel: 19, turnRate: 1.75, maxHp: 320, crates: 1, volatile: false, turret: false, ramMult: 2.8 },
    CHARIOT: { name: 'OCP Compliance Patrol Chariot',maxSpeed:35, accel: 32, turnRate: 2.65, maxHp: 145, crates: 0, volatile: false, turret: true,  ramMult: 1.1 }
};
function buildVehicleMesh(kind) {
    const g = new THREE.Group();
    const ironMat  = new THREE.MeshPhongMaterial({ map: TEX.grimsbyIron, flatShading: true });
    const woodMat  = new THREE.MeshLambertMaterial({ map: TEX.bark, flatShading: true });
    const glassMat = new THREE.MeshPhongMaterial({ map: TEX.gloomGlass, emissive: 0x169e94, emissiveIntensity: 0.7, flatShading: true });
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x191922, flatShading: true });

    const wheelCount = (kind === 'CONVOY' || kind === 'HAULER') ? 3 : 2;
    const wheels = [];
    for (let i = 0; i < wheelCount; i++) {
        const wz = wheelCount === 3 ? (-2.1 + i * 2.1) : (-1.7 + i * 3.4);
        [-1.45, 1.45].forEach(wx => {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.42, 8), wheelMat);
            w.rotation.z = Math.PI * 0.5; w.position.set(wx, 0.68, wz);
            g.add(w); wheels.push(w);
        });
    }

    if (kind === 'CONVOY') {
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 5.8), woodMat); chassis.position.y = 1.15;
        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.9), ironMat); cab.position.set(0, 2.1, 1.65);
        const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), glassMat); crate1.position.set(-0.6, 2.05, -1.2);
        const crate2 = crate1.clone(); crate2.position.set(0.6, 2.05, -1.2);
        g.add(chassis, cab, crate1, crate2);
    } else if (kind === 'TANKER') {
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 5.6), ironMat); chassis.position.y = 1.05;
        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 1.6), ironMat); cab.position.set(0, 1.95, 1.75);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.5, 10), glassMat);
        tank.rotation.x = Math.PI * 0.5; tank.position.set(0, 2.15, -0.75);
        g.add(chassis, cab, tank);
    } else if (kind === 'HAULER') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.7, 6.2), ironMat); body.position.y = 1.55;
        const plow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.8, 1.4, 4), ironMat);
        plow.rotation.x = Math.PI * 0.5; plow.rotation.y = Math.PI * 0.25; plow.position.set(0, 1.1, 3.55);
        const chainSpool = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.28, 6, 10), ironMat);
        chainSpool.rotation.x = Math.PI * 0.5; chainSpool.position.set(0, 2.6, -1.2);
        g.add(body, plow, chainSpool);
    } else {
        const ocpMat = new THREE.MeshPhongMaterial({ color: 0x141522, flatShading: true });
        const redTrim = new THREE.MeshBasicMaterial({ color: 0xe02844 });
        const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 4.7), ocpMat); hull.position.y = 1.05;
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.2, 4), ocpMat);
        canopy.rotation.y = Math.PI * 0.25; canopy.position.set(0, 1.9, -0.2);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.18, 4.74), redTrim); stripe.position.y = 1.2;
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.4, 6), glassMat);
        turret.rotation.x = Math.PI * 0.5; turret.position.set(0, 1.85, 2.1);
        g.add(hull, canopy, stripe, turret);
    }

    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe28a });
    [-0.9, 0.9].forEach(lx => {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.15), lampMat);
        l.position.set(lx, 1.35, 2.6); g.add(l);
    });
    g.userData.wheels = wheels;
    return g;
}