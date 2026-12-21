import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function makeMockThree() {
    class Vec3 {
        constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
        set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
        copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
        setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
        clone() { return new Vec3(this.x, this.y, this.z); }
        add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
        addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
        sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
        multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
        length() { return Math.hypot(this.x, this.y, this.z); }
        normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
        applyMatrix4() { return this; }
    }
    class Obj3D {
        constructor() { this.position = new Vec3(); this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; this.scale = new Vec3(1, 1, 1); this.children = []; this.visible = true; this.quaternion = { setFromAxisAngle() {}, copy() {}, slerp() {}, setFromEuler() {} }; this.matrixWorld = { elements: new Float32Array(16) }; }
        add(...objs) { for (const o of objs) { if (o) { o.parent = this; this.children.push(o); } } }
        remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); }
        updateMatrixWorld() {}
    }
    class Geo {
        constructor() { this.attributes = {}; this.index = null; }
        setAttribute(k, v) { this.attributes[k] = v; }
        setIndex(arr) { this.index = arr; }
        computeVertexNormals() {}
        translate() { return this; }
        rotateX() { return this; }
        rotateY() { return this; }
        scale() { return this; }
    }
    class Mesh extends Obj3D { constructor(g, m) { super(); this.geometry = g; this.material = m; } setMatrixAt() {} setColorAt() {} }
    class Color { constructor(v = 0xffffff) { this.v = v; } setHex(v) { this.v = v; return this; } copy(c) { this.v = c?.v ?? 0; return this; } offsetHSL() { return this; } lerp() { return this; } }
    class Mat { constructor(o = {}) { Object.assign(this, o); this.color = new Color(o.color); this.emissive = new Color(o.emissive); } }
    return {
        Vector3: Vec3,
        Color,
        Matrix4: class { constructor() { this.elements = new Float32Array(16); } compose() { return this; } copy() { return this; } },
        Quaternion: class { setFromEuler() { return this; } setFromAxisAngle() { return this; } },
        Euler: class { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;} },
        Group: class extends Obj3D {},
        Mesh,
        InstancedMesh: class extends Mesh { constructor(g, m, c) { super(g, m); this.count = c; this.instanceMatrix = { needsUpdate: false, setUsage() {} }; this.instanceColor = { needsUpdate: false }; } },
        BufferGeometry: Geo,
        BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; } },
        Float32BufferAttribute: class { constructor(a, n) { this.array = a; this.itemSize = n; } },
        CylinderGeometry: class extends Geo {},
        SphereGeometry: class extends Geo {},
        RingGeometry: class extends Geo {},
        PlaneGeometry: class extends Geo {
            constructor() {
                super();
                const mk = () => ({ count: 4, getX: () => 0.5, getY: () => 0.5, getZ: () => 0, setX() {}, setY() {}, setZ() {}, setXY() {}, needsUpdate: false });
                this.attributes.position = mk();
                this.attributes.uv = mk();
            }
        },
        ConeGeometry: class extends Geo {},
        OctahedronGeometry: class extends Geo {},
        DodecahedronGeometry: class extends Geo {},
        IcosahedronGeometry: class extends Geo {},
        TetrahedronGeometry: class extends Geo {},
        TorusGeometry: class extends Geo {},
        BoxGeometry: class extends Geo {},
        DataTexture: class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; this.needsUpdate = false; } },
        ShaderMaterial: class { constructor(o) { Object.assign(this, o); } },
        MeshBasicMaterial: Mat,
        MeshStandardMaterial: Mat,
        AdditiveBlending: 2,
        NormalBlending: 1,
        DoubleSide: 2,
        RGBAFormat: 1023,
        LinearFilter: 1006,
        DynamicDrawUsage: 35048
    };
}

const { ROOT_TEXTURE_SHEETS } = await import('../../src/core/asset_registry.js');
const { MapleAutumnVfx } = await import('../../src/render_core/maple_autumn_vfx.js');
const { buildHuntsmanSwarmRig, createHuntsmanSwarmController } = await import('../../src/render_core/kinematics/huntsman_swarm_rig.js');

assert.equal(ROOT_TEXTURE_SHEETS.MAPLE_AUTUMN_VFX_SHEET, 'Meshy_AI_Maple Autumn Elemental VFX Technical.png');
assert.ok(fs.existsSync(path.join(ROOT, ROOT_TEXTURE_SHEETS.MAPLE_AUTUMN_VFX_SHEET)), 'Maple PNG exists at repo root');
assert.equal(Object.keys(MapleAutumnVfx.CATALOG).length, 5);

for (let t = 0; t <= 1.2; t += 0.2) {
    const sw = MapleAutumnVfx.evalSWaveDisplacement(0.5, t, 10.0, 15.0, 0.14);
    assert.ok(Number.isFinite(sw) && Math.abs(sw) <= 0.14 + 1e-6);
    const mask = MapleAutumnVfx.evalDissolveMask(0.5, t, 0.55);
    assert.ok(mask >= 0 && mask <= 1);
    const col = MapleAutumnVfx.evalMapleColorRamp(t);
    assert.equal(col.length, 3);
    assert.ok(col[0] >= 0 && col[0] <= 1 && col[1] >= 0 && col[1] <= 1 && col[2] >= 0 && col[2] <= 1);
}

const THREE = makeMockThree();
const scene = new THREE.Group();
const leafGeo = MapleAutumnVfx.createMapleLeafGeo(THREE);
assert.equal(leafGeo.attributes.position.array.length, 9 * 3, '5-lobed maple leaf has 9 vertices (27 floats)');

const sys = MapleAutumnVfx.createMapleAutumnSystem(THREE, scene, { sampleHeight: () => 0 });
for (const ab of ['maple_beam', 'autumn_tempest', 'autumn_cleaver', 'maple_aegis', 'maple_thornfall']) {
    const res = sys.trigger(ab, { origin: { x: 1, y: 0, z: 2 }, yaw: 0.4 });
    assert.equal(res.ok, true, `triggered ${ab}`);
}
assert.equal(sys.getActiveCount(), 5);
for (let i = 0; i < 80; i++) sys.update(0.05);
assert.equal(sys.getActiveCount(), 0, 'all 5 autumn abilities expire cleanly');

const rig = buildHuntsmanSwarmRig(THREE, { scene, surfaceMode: 'leaves', palette: 'autumn' });
const hmCtrl = createHuntsmanSwarmController(THREE, { rig, surfaceMode: 'leaves', palette: 'autumn' });
hmCtrl.setSurfaceMode('leaves');
hmCtrl.applyPalette('autumn');
assert.equal(rig.bodyMesh.geometry, rig.mapleLeafGeo, 'Autumn Leafborn swaps to 5-lobed maple leaf geometry');
const hmCast = hmCtrl.triggerMapleAbility('maple_thornfall', { yaw: 1.1 });
assert.equal(hmCast.ok, true);
assert.equal(hmCtrl.triggerSlam(), true);
hmCtrl.update(0.033, { pos: { x: 0, z: 0 }, groundY: 0, yaw: 0, vel: { x: 0, z: 0 } });

const labHtml = fs.readFileSync(path.join(ROOT, 'monoliths/exports/kinematics_lab.html'), 'utf8');
const betaHtml = fs.readFileSync(path.join(ROOT, 'monoliths/exports/beta_monolith.html'), 'utf8');
const mobileCopy = path.join(ROOT, 'ledger-mobile/src/render_core/maple_autumn_vfx.js');
assert.ok(labHtml.includes('hm-btn-maple-mode'), 'kinematics_lab has maple preset button');
assert.ok(labHtml.includes('MAPLE_ABILITY_CATALOG'), 'kinematics_lab includes MapleAutumnVfx');
assert.ok(betaHtml.includes('MAPLE_ABILITY_CATALOG'), 'beta_monolith includes MapleAutumnVfx');
assert.ok(fs.existsSync(mobileCopy), 'ledger-mobile synced maple_autumn_vfx.js');

console.log('✅ verify_maple_autumn_vfx PASSED (5 abilities + S-wave shader + 5-lobed Leafborn + bundles)');
