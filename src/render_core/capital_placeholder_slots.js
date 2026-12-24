// ============================================================================
// Dark Forest Engine — Capital City 1 Simple Shape Placeholders & GLB Slot Swap
// File: src/render_core/capital_placeholder_slots.js
// ============================================================================

import { CAPITAL_BUILDING_MANIFEST } from '../core/asset_registry.js';

export const CAPITAL_RING_SLOT_SPECS = Object.freeze([
    { slotId: 'cap_castle_citadel',      radius: 180.0,  angleDeg: 270,  faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_noble_house',         radius: 49.25,  angleDeg: 330, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_guild_hall',          radius: 49.25,  angleDeg: 210,  faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_merchant_tavern',     radius: 69.75,  angleDeg: 330, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_merchant_stall',      radius: 69.75,  angleDeg: 30,  faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_residential_house',   radius: 90.25,  angleDeg: 330, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_industry_forge',      radius: 110.75, angleDeg: 210, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_industry_warehouse',  radius: 131.25, angleDeg: 210, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_guard_armory',        radius: 151.75, angleDeg: 330, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_guard_barracks',      radius: 172.25, angleDeg: 330, faceCenter: true,  blockTag: 'capital_slot' },
    { slotId: 'cap_defensive_gatehouse', radius: 188.4,  angleDeg: 30,  faceCenter: true,  blockTag: 'capital_slot', isGate: true }
]);

export function computeCapitalSlotPlacements(layoutConfig = {}) {
    const baseR = Number(layoutConfig.perimeterRadius || 195);
    const scaleR = baseR / 195;
    return CAPITAL_RING_SLOT_SPECS.map((spec) => {
        const def = CAPITAL_BUILDING_MANIFEST[spec.slotId];
        // only the gatehouse sits on the wall; the rest keep their distance from the square
        const rad = spec.isGate ? spec.radius * scaleR : spec.radius;
        const ang = (spec.angleDeg * Math.PI) / 180;
        const x = Number((Math.cos(ang) * rad).toFixed(3));
        const z = Number((Math.sin(ang) * rad).toFixed(3));
        const fx = spec.faceCenter ? -Math.cos(ang) : Math.cos(ang);
        const fz = spec.faceCenter ? -Math.sin(ang) : Math.sin(ang);
        const rotY = Math.atan2(fx, fz);
        const [w, h, d] = def?.targetSize || [6, 6, 6];
        return {
            slotId: spec.slotId,
            label: def?.label || spec.slotId,
            quarter: def?.quarter || 'Capital',
            ringNumber: def?.ringNumber || 1,
            x,
            y: 0,
            z,
            fx,
            fz,
            rotY,
            width: w,
            height: h,
            depth: d,
            isGate: Boolean(spec.isGate),
            tag: spec.blockTag || 'capital_slot'
        };
    });
}

function _addBox(THREE, grp, w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.isSolid = true;
    grp.add(m);
    return m;
}

function _addCyl(THREE, grp, rt, rb, h, segs, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.isSolid = true;
    grp.add(m);
    return m;
}

function _addRoofPrism(THREE, grp, w, h, d, x, y, z, mat) {
    const geo = new THREE.ConeGeometry(1, h, 4);
    geo.rotateY(Math.PI * 0.25);
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(w * Math.SQRT1_2, 1, d * Math.SQRT1_2);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.isSolid = true;
    grp.add(m);
    return m;
}

export function buildCapitalSlotPlaceholderMesh(THREE, slotDef) {
    const [W, H, D] = slotDef?.targetSize || [6.0, 6.0, 6.0];
    const shape = slotDef?.placeholderShape || 'village_cottage';
    const baseHex = slotDef?.baseColor ?? 0x475569;
    const accentHex = slotDef?.accentColor ?? 0x38bdf8;

    const grp = new THREE.Group();
    grp.name = `Placeholder_${slotDef?.id || 'capital_slot'}`;

    const bodyMat = new THREE.MeshLambertMaterial({ color: baseHex });
    const roofMat = new THREE.MeshLambertMaterial({ color: accentHex });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentHex, wireframe: true, transparent: true, opacity: 0.28 });

    _addBox(THREE, grp, W, 0.24, D, 0, 0.12, 0, trimMat);
    const frameCage = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), glowMat);
    frameCage.position.y = H * 0.5;
    frameCage.userData.isPlaceholderCage = true;
    grp.add(frameCage);

    if (shape === 'castle_keep') {
        const keepH = H * 0.60;
        _addBox(THREE, grp, W * 0.72, keepH, D * 0.72, 0, keepH * 0.5 + 0.12, 0, bodyMat);
        const coreH = H * 0.66;
        const spireH = H * 0.34;
        _addBox(THREE, grp, W * 0.34, coreH, D * 0.34, 0, coreH * 0.5, 0, trimMat);
        _addRoofPrism(THREE, grp, W * 0.38, spireH, D * 0.38, 0, coreH + spireH * 0.5, 0, roofMat);
        const tOffX = W * 0.36, tOffZ = D * 0.36, turH = H * 0.74, capH = H * 0.24;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            _addCyl(THREE, grp, W * 0.11, W * 0.13, turH, 8, sx * tOffX, turH * 0.5, sz * tOffZ, bodyMat);
            _addCyl(THREE, grp, 0.05, W * 0.14, capH, 8, sx * tOffX, turH + capH * 0.5, sz * tOffZ, roofMat);
        }
    } else if (shape === 'gatehouse_twin_tower') {
        const twW = W * 0.29, twH = H * 0.84, twD = D * 0.88;
        _addBox(THREE, grp, twW, twH, twD, -W * 0.34, twH * 0.5, 0, bodyMat);
        _addBox(THREE, grp, twW, twH, twD, W * 0.34, twH * 0.5, 0, bodyMat);
        _addRoofPrism(THREE, grp, twW * 1.06, H * 0.16, twD * 1.04, -W * 0.34, twH + H * 0.08, 0, roofMat);
        _addRoofPrism(THREE, grp, twW * 1.06, H * 0.16, twD * 1.04, W * 0.34, twH + H * 0.08, 0, roofMat);
        _addBox(THREE, grp, W * 0.42, H * 0.26, D * 0.74, 0, H * 0.68, 0, trimMat);
    } else if (shape === 'gabled_hall' || shape === 'long_barracks') {
        const bodyH = H * 0.64;
        _addBox(THREE, grp, W * 0.94, bodyH, D * 0.88, 0, bodyH * 0.5 + 0.12, 0, bodyMat);
        const roofH = H - bodyH - 0.12;
        _addRoofPrism(THREE, grp, W * 0.98, roofH, D * 0.96, 0, bodyH + 0.12 + roofH * 0.5, 0, roofMat);
        if (shape === 'gabled_hall') {
            _addBox(THREE, grp, W * 0.14, bodyH * 0.9, D * 0.96, -W * 0.34, bodyH * 0.45 + 0.12, 0, trimMat);
            _addBox(THREE, grp, W * 0.14, bodyH * 0.9, D * 0.96, W * 0.34, bodyH * 0.45 + 0.12, 0, trimMat);
        }
    } else if (shape === 'forge_chimney') {
        const bodyH = H * 0.54;
        _addBox(THREE, grp, W * 0.76, bodyH, D * 0.84, -W * 0.08, bodyH * 0.5 + 0.12, 0, bodyMat);
        _addRoofPrism(THREE, grp, W * 0.82, H * 0.24, D * 0.90, -W * 0.08, bodyH + 0.12 + H * 0.12, 0, roofMat);
        _addCyl(THREE, grp, W * 0.10, W * 0.15, H * 0.96, 8, W * 0.32, H * 0.48, -D * 0.20, trimMat);
    } else if (shape === 'warehouse_gabled') {
        const bodyH = H * 0.62;
        _addBox(THREE, grp, W * 0.94, bodyH, D * 0.90, 0, bodyH * 0.5 + 0.12, 0, bodyMat);
        const roofH = H - bodyH - 0.12;
        _addRoofPrism(THREE, grp, W * 0.98, roofH, D * 0.94, 0, bodyH + 0.12 + roofH * 0.5, 0, roofMat);
        _addBox(THREE, grp, W * 0.26, H * 0.14, D * 0.24, 0, bodyH * 0.92, D * 0.36, trimMat);
    } else if (shape === 'merchant_stall') {
        _addBox(THREE, grp, W * 0.86, H * 0.28, D * 0.62, 0, H * 0.18, 0, trimMat);
        const postH = H * 0.72;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            _addBox(THREE, grp, 0.22, postH, 0.22, sx * W * 0.40, postH * 0.5 + 0.1, sz * D * 0.38, trimMat);
        }
        _addRoofPrism(THREE, grp, W * 0.96, H * 0.30, D * 0.92, 0, H * 0.84, 0, roofMat);
    } else if (shape === 'noble_manor') {
        const bodyH = H * 0.64;
        const roofH = H * 0.34;
        _addBox(THREE, grp, W * 0.82, bodyH, D * 0.82, -W * 0.04, bodyH * 0.5, 0, bodyMat);
        _addRoofPrism(THREE, grp, W * 0.88, roofH, D * 0.88, -W * 0.04, bodyH + roofH * 0.5, 0, roofMat);
        _addCyl(THREE, grp, W * 0.13, W * 0.15, H * 0.76, 8, W * 0.32, H * 0.38, D * 0.26, trimMat);
        _addCyl(THREE, grp, 0.04, W * 0.16, H * 0.20, 8, W * 0.32, H * 0.86, D * 0.26, roofMat);
    } else {
        const bodyH = H * 0.58;
        _addBox(THREE, grp, W * 0.88, bodyH, D * 0.86, 0, bodyH * 0.5 + 0.12, 0, bodyMat);
        const roofH = H - bodyH - 0.12;
        _addRoofPrism(THREE, grp, W * 0.94, roofH, D * 0.92, 0, bodyH + 0.12 + roofH * 0.5, 0, roofMat);
        _addBox(THREE, grp, W * 0.14, H * 0.88, D * 0.18, W * 0.30, H * 0.44, -D * 0.24, trimMat);
    }

    grp.userData = {
        isCapitalPlaceholder: true,
        capitalSlotId: slotDef?.id || null,
        placeholderShape: shape,
        targetSize: [W, H, D]
    };
    return grp;
}
export function createCapitalSlotContainer(THREE, slotDef, placement = {}) {
    const slotRoot = new THREE.Group();
    slotRoot.name = `CapitalSlot_${slotDef?.id || placement.slotId || 'slot'}`;
    slotRoot.position.set(placement.x || 0, placement.y || 0, placement.z || 0);
    slotRoot.rotation.y = placement.rotY || 0;

    const placeholderGroup = buildCapitalSlotPlaceholderMesh(THREE, slotDef);
    slotRoot.add(placeholderGroup);

    slotRoot.userData = {
        isCapitalSlot: true,
        slotId: slotDef?.id || placement.slotId,
        label: slotDef?.label || placement.label || '',
        quarter: slotDef?.quarter || placement.quarter || '',
        ringNumber: slotDef?.ringNumber || placement.ringNumber || 1,
        targetSize: [...(slotDef?.targetSize || [6, 6, 6])],
        hasLoadedGlb: false,
        sourceType: 'PLACEHOLDER',
        placeholderGroup,
        glbGroup: null,
        slotDef
    };
    return slotRoot;
}

export function normalizeCapitalGlbToSlot(THREE, gltfScene, slotDef = {}, opts = {}) {
    if (!THREE || !gltfScene) return null;
    const pivot = new THREE.Group();
    pivot.name = `CapitalGLB_${slotDef.id || 'model'}`;

    const rotDeg = Number(opts.rotationYDeg || 0);
    if (rotDeg) gltfScene.rotation.y += (rotDeg * Math.PI) / 180;
    pivot.add(gltfScene);

    const box = new THREE.Box3().setFromObject(pivot);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const [tW, tH, tD] = slotDef.targetSize || [6.0, 6.0, 6.0];
    const sx = size.x > 1e-4 ? (tW / size.x) : 1.0;
    const sy = size.y > 1e-4 ? (tH / size.y) : 1.0;
    const sz = size.z > 1e-4 ? (tD / size.z) : 1.0;
    const fitScale = Math.min(sx, sy, sz) * Number(opts.scale || slotDef.defaultScale || 1.0);

    gltfScene.scale.multiplyScalar(fitScale);
    gltfScene.position.set(-center.x * fitScale, -box.min.y * fitScale, -center.z * fitScale);

    pivot.traverse((ch) => {
        if (ch.isMesh) {
            ch.castShadow = true;
            ch.receiveShadow = true;
            ch.userData.isSolid = true;
        }
    });
    pivot.userData = {
        isCapitalGlb: true,
        capitalSlotId: slotDef.id || null,
        fitScale,
        targetSize: [tW, tH, tD]
    };
    return pivot;
}

export function pasteGlbIntoCapitalSlot(THREE, slotRoot, gltf, opts = {}) {
    if (!THREE || !slotRoot) return null;
    const rawScene = gltf?.scene || gltf;
    if (!rawScene) return null;
    const slotDef = slotRoot.userData?.slotDef || CAPITAL_BUILDING_MANIFEST[slotRoot.userData?.slotId] || {};
    const glbGroup = normalizeCapitalGlbToSlot(THREE, rawScene, slotDef, opts);
    if (!glbGroup) return null;

    if (slotRoot.userData.glbGroup) {
        slotRoot.remove(slotRoot.userData.glbGroup);
    }
    const ph = slotRoot.userData.placeholderGroup;
    if (ph) {
        ph.visible = false;
        if (ph.parent === slotRoot) slotRoot.remove(ph);
    }

    slotRoot.add(glbGroup);
    slotRoot.userData.glbGroup = glbGroup;
    slotRoot.userData.hasLoadedGlb = true;
    slotRoot.userData.sourceType = opts.sourceType || 'GLB_LOADED';
    return glbGroup;
}

export function revertCapitalSlotToPlaceholder(slotRoot) {
    if (!slotRoot) return false;
    if (slotRoot.userData?.glbGroup) {
        slotRoot.remove(slotRoot.userData.glbGroup);
        slotRoot.userData.glbGroup = null;
    }
    const ph = slotRoot.userData?.placeholderGroup;
    if (ph) {
        ph.visible = true;
        if (ph.parent !== slotRoot) slotRoot.add(ph);
    }
    if (slotRoot.userData) {
        slotRoot.userData.hasLoadedGlb = false;
        slotRoot.userData.sourceType = 'PLACEHOLDER';
    }
    return true;
}

export function extractCapitalSlotSolidColliders(placements = []) {
    const out = [];
    for (const p of placements) {
        const fxRaw = p.fx ?? 0, fzRaw = p.fz ?? 1;
        const fLen = Math.hypot(fxRaw, fzRaw) || 1;
        const fx = fxRaw / fLen, fz = fzRaw / fLen;
        const ux = fz, uz = -fx;
        const w = p.width || 6.0, d = p.depth || 6.0, h = p.height || 7.0;
        if (p.isGate) {
            out.push({ cx: p.x - ux * (w * 0.34), cz: p.z - uz * (w * 0.34), ux, uz, fx, fz, halfW: w * 0.16, halfD: d * 0.46, topY: h, tag: 'capital_slot_gate_tower' });
            out.push({ cx: p.x + ux * (w * 0.34), cz: p.z + uz * (w * 0.34), ux, uz, fx, fz, halfW: w * 0.16, halfD: d * 0.46, topY: h, tag: 'capital_slot_gate_tower' });
        } else {
            // the castle is closed: solid right out to its moat wall and the head of the bridge
            const k = p.slotId === 'cap_castle_citadel' ? 0.5 : 0.48;
            out.push({ cx: p.x, cz: p.z, ux, uz, fx, fz, halfW: w * k, halfD: d * k, topY: h, tag: 'capital_slot' });
        }
    }
    return out;
}

export const CapitalPlaceholderSlots = {
    CAPITAL_RING_SLOT_SPECS,
    computeCapitalSlotPlacements,
    buildCapitalSlotPlaceholderMesh,
    createCapitalSlotContainer,
    normalizeCapitalGlbToSlot,
    pasteGlbIntoCapitalSlot,
    revertCapitalSlotToPlaceholder,
    extractCapitalSlotSolidColliders
};

const _capScope = typeof window !== 'undefined' ? window : globalThis;
if (_capScope) _capScope.CapitalPlaceholderSlots = CapitalPlaceholderSlots;

export default CapitalPlaceholderSlots;

