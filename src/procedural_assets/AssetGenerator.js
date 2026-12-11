import * as THREE from 'three';
import { PALETTE, PrimitiveFactory } from './PrimitiveFactory.js';
import { GeometryCollector } from './GeometryComposer.js';
import { BUILDING_DEFINITIONS, BuildingRegistry } from './BuildingRegistry.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function createBlueprintGridTile(name = 'BlueprintTile_12x12') {
    const c = new GeometryCollector(777, name);
    const size = 12.0;

    c.box(V3(0, -0.05, 0), V3(size, 0.08, size), 0x202D3E, null, { shadeJitter: 0.01 });

    for (let i = -6; i <= 6; i++) {
        const isEdge = Math.abs(i) === 6;
        const thick = isEdge ? 0.06 : 0.02;
        const col = isEdge ? 0x6DA3C7 : 0x35506B;
        c.box(V3(i, -0.005, 0), V3(thick, 0.015, size), col, null, { shadeJitter: 0 });
        c.box(V3(0, -0.005, i), V3(size, 0.015, thick), col, null, { shadeJitter: 0 });
    }
    return c.compileToGroup(name);
}

function createSignPlaque(labelText, indexLabel = '') {
    const plaqueGroup = new THREE.Group();
    plaqueGroup.name = `Plaque_${labelText}`;

    const frame = PrimitiveFactory.CreateBox(V3(0, 0.52, 0), V3(3.2, 0.68, 0.16), PALETTE.WOOD_DARK);
    const postL = PrimitiveFactory.CreateBox(V3(-1.25, 0.25, 0), V3(0.14, 0.5, 0.14), PALETTE.WOOD_DARK);
    const postR = PrimitiveFactory.CreateBox(V3(1.25, 0.25, 0), V3(0.14, 0.5, 0.14), PALETTE.WOOD_DARK);
    plaqueGroup.add(frame, postL, postR);

    const fullText = indexLabel ? `${indexLabel}. ${labelText}` : labelText;
    plaqueGroup.userData.label = fullText;

    if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#182436';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#9AC4CC';
            ctx.lineWidth = 6;
            ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
            ctx.fillStyle = '#E0D1B8';
            ctx.font = 'bold 28px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(fullText, canvas.width * 0.5, canvas.height * 0.5);

            const tex = new THREE.CanvasTexture(canvas);
            const faceMat = new THREE.MeshBasicMaterial({ map: tex });
            const face = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.56), faceMat);
            face.position.set(0, 0.52, 0.09);
            plaqueGroup.add(face);
        }
    } else {
        const plate = PrimitiveFactory.CreateBox(V3(0, 0.52, 0.09), V3(2.96, 0.52, 0.03), PALETTE.CLOTH);
        plaqueGroup.add(plate);
    }

    return plaqueGroup;
}


/**
 * Generates the complete Blueprint Scene:
 * - 12 Industry Buildings arranged in a 4x3 grid (12m x 12m tiles with 8.0m spacing -> 20m pitch)
 * - 12m x 12m blueprint grid tile + labeled sign plaque under/in front of each building
 * - Modular Components showcase area to the side (+X)
 */
export function generateBlueprintShowcaseScene(options = {}) {
    const cols = options.cols ?? 4;
    const tileSize = 12.0;
    const gap = options.spacing ?? 8.0;
    const pitch = tileSize + gap;

    const root = new THREE.Group();
    root.name = 'FantasyIndustryBlueprintScene';

    const buildingsGroup = new THREE.Group();
    buildingsGroup.name = 'IndustryBuildings_4x3';
    root.add(buildingsGroup);

    const rows = Math.ceil(BUILDING_DEFINITIONS.length / cols);
    const gridOffsetX = ((cols - 1) * pitch) * 0.5;
    const gridOffsetZ = ((rows - 1) * pitch) * 0.5;

    for (let i = 0; i < BUILDING_DEFINITIONS.length; i++) {
        const def = BUILDING_DEFINITIONS[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = col * pitch - gridOffsetX;
        const cz = row * pitch - gridOffsetZ;

        const cell = new THREE.Group();
        cell.name = `Cell_${def.index}_${def.id}`;
        cell.position.set(cx, 0, cz);

        const tile = createBlueprintGridTile(`Tile_${def.id}`);
        const building = BuildingRegistry.buildBuilding(def.id, def.seed);
        const plaque = createSignPlaque(def.name, String(def.index).padStart(2, '0'));
        plaque.position.set(0, 0, 5.25);

        cell.add(tile, building, plaque);
        buildingsGroup.add(cell);
    }

    const showcaseGroup = new THREE.Group();
    showcaseGroup.name = 'ModularComponentsShowcase';
    const showcaseX = gridOffsetX + pitch * 1.15;
    showcaseGroup.position.set(showcaseX, 0, 0);
    root.add(showcaseGroup);

    const modularItems = BuildingRegistry.buildModularComponents();
    const modPitchZ = 8.5;
    const modOffsetZ = ((modularItems.length - 1) * modPitchZ) * 0.5;

    for (let m = 0; m < modularItems.length; m++) {
        const item = modularItems[m];
        const slot = new THREE.Group();
        slot.name = `Showcase_${item.id}`;
        slot.position.set(0, 0, m * modPitchZ - modOffsetZ);

        const pad = PrimitiveFactory.CreateBox(V3(0, -0.04, 0), V3(6.0, 0.08, 6.0), 0x202D3E);
        const plaque = createSignPlaque(item.label);
        plaque.position.set(0, 0, 3.25);
        slot.add(pad, item.group, plaque);
        showcaseGroup.add(slot);
    }

    return root;
}

/**
 * Kinematic stepper for animating rotating waterwheels, windmill sails, flywheel,
 * reciprocating saw sash, trip-hammer, and treadwheel crane.
 */
export function updateProceduralKinematics(root, dt, elapsedTime) {
    root.traverse((obj) => {
        const k = obj.userData?.kinematic;
        if (!k) return;
        if (k.type === 'rotate') {
            const axis = k.axis || 'z';
            if (k.tiltX !== undefined) {
                obj.rotation.x = k.tiltX;
            }
            obj.rotation[axis] += (k.speed ?? 1.0) * dt;
        } else if (k.type === 'reciprocate') {
            const axis = k.axis || 'y';
            if (obj.userData._basePos === undefined) {
                obj.userData._basePos = obj.position[axis];
            }
            obj.position[axis] = obj.userData._basePos + Math.sin(elapsedTime * (k.speed ?? 4.0)) * (k.amplitude ?? 0.25);
        } else if (k.type === 'rock') {
            const axis = k.axis || 'z';
            obj.rotation[axis] = Math.sin(elapsedTime * (k.speed ?? 4.0)) * (k.amplitude ?? 0.2);
        }
    });
}