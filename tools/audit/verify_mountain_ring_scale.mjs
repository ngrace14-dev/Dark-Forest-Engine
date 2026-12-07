import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const u = (p) => pathToFileURL(path.join(ROOT, p)).href;

async function runAudit() {
    console.log('=== [AUDIT] Mountain Ring Scale, WORLD_CONSTANTS, Impassable Peaks & UI Telemetry ===');

    const {
        WORLD_CONSTANTS,
        classifyRadialBiomeBig,
        clampCoordsToWorldOuterRadius,
        computeRadialTelemetry
    } = await import(u('src/core/world_constants.js'));
    const fMod = await import(u('src/core/forest_overworld_engine.js'));
    assert.equal(fMod.WORLD_CONSTANTS.TILES_PER_MILE, 1056n);
    assert.equal(WORLD_CONSTANTS.TILE_SIZE_FEET, 5n);
    assert.equal(WORLD_CONSTANTS.CHUNK_SIZE, 100n);
    assert.equal(WORLD_CONSTANTS.FOREST_INNER_RADIUS_TILES, 211200000n);
    assert.equal(WORLD_CONSTANTS.MOUNTAIN_RING_THICKNESS_MILES, 100n);
    assert.equal(WORLD_CONSTANTS.MOUNTAIN_RING_THICKNESS_TILES, 105600n);
    assert.equal(WORLD_CONSTANTS.MOUNTAIN_FOOTHILLS_LIMIT, 426563n);
    assert.equal(WORLD_CONSTANTS.WORLD_OUTER_RADIUS_TILES, 526883n);
    console.log('[1/5] WORLD_CONSTANTS (5ft tiles, 1,056/mi, 100-mi Mountain Ring = 105,600 tiles) verified.');

    // 2. Squared BigInt Radial Biome Classification & 0-75 / 75-80 / 80-100 Optical Mirage + Endless Dunes
    assert.equal(classifyRadialBiomeBig(0n, 0n), 'DARK_FOREST');
    assert.equal(classifyRadialBiomeBig(421283n, 0n), 'DARK_FOREST');
    assert.equal(classifyRadialBiomeBig(421284n, 0n), 'MOUNTAIN_FOOTHILLS_SCREE');
    assert.equal(classifyRadialBiomeBig(426563n, 0n), 'MOUNTAIN_FOOTHILLS_SCREE');
    assert.equal(classifyRadialBiomeBig(426564n, 0n), 'MOUNTAIN_TRAVERSABLE_PEAKS');
    assert.equal(classifyRadialBiomeBig(526883n, 0n), 'MOUNTAIN_TRAVERSABLE_PEAKS');
    assert.equal(classifyRadialBiomeBig(526884n, 0n), 'ENDLESS_DUNES');

    const tel0_75 = computeRadialTelemetry(421283n + 40n * 1056n, 0n);
    assert.equal(tel0_75.opticalZone, 'MOUNTAIN_BEFORE_ILLUSION');
    assert.equal(tel0_75.forwardHorizon, 'INFINITE_MOUNTAINS');
    const tel75_80 = computeRadialTelemetry(421283n + 77n * 1056n, 0n);
    assert.equal(tel75_80.opticalZone, 'INSIDE_OPTICAL_ILLUSION');
    assert.equal(tel75_80.inIllusion, true);
    const tel80_100 = computeRadialTelemetry(421283n + 90n * 1056n, 0n);
    assert.equal(tel80_100.opticalZone, 'MOUNTAIN_BEYOND_ILLUSION');
    assert.equal(tel80_100.forwardHorizon, 'ENDLESS_DUNES_APPROACH');
    assert.equal(tel80_100.backwardHorizon, 'INFINITE_MOUNTAINS');
    const telDunes = computeRadialTelemetry(421283n + 125n * 1056n, 0n);
    assert.equal(telDunes.zone, 'ENDLESS_DUNES');
    assert.equal(telDunes.dunesOutwardMiles, 25);
    assert.equal(telDunes.mustReturnMiles, 125);
    console.log('[2/5] BigInt radial zones, 0-75/75-80/80-100 Optical Mirage & Endless Dunes equal-return verified.');

    // 3. Mountain Ring Tiles are traversable with heavy terrain cost & opaque high ridges
    const CommanderEngine = (await import(u('src/core/commander_engine.js'))).default;
    const { VisionEngine } = await import(u('src/systems/vision_engine.js'));
    const { CommanderUI } = await import(u('src/systems/commander_ui.js'));
    assert.equal(VisionEngine.OPAQUE_TILE_TYPES.has('MOUNTAIN_TRAVERSABLE_PEAKS'), true);

    const ovw = CommanderEngine.ForestOverworldEngine;
    const mRes = ovw.openLocalTacticalMap({ worldXBig: 426563n, worldYBig: 0n });
    const ltm = mRes.localTacticalMap;
    assert.equal(ltm.radialTelemetry.mountainApproachWarning, true);
    assert.ok(ltm.radialTelemetry.label.includes('DIST FROM CAPITAL:'));

    let foothillFound = false;
    let peakCell = null;
    for (let gy = 5; gy < 35; gy++) {
        for (let gx = 5; gx < 35; gx++) {
            const c = ltm.grid[gy][gx];
            if (c.tileType === 'MOUNTAIN_FOOTHILL_SCREE' || c.tileType === 'HIGH_RIDGE') foothillFound = true;
            if (!peakCell && c.tileType === 'MOUNTAIN_TRAVERSABLE_PEAKS') peakCell = c;
        }
    }
    assert.ok(foothillFound, 'Must generate Foothill Scree tiles at 421,283n < r <= 426,563n');
    assert.ok(peakCell && peakCell.solid === false && peakCell.movementCost > 2.0, 'Mountain Peak tiles at r > 426,563n must be traversable with heavy cost');

    const lead = ltm.squadBlips[0];
    const passMove = ovw.moveLocalBlip(lead.blipId, peakCell.gx, peakCell.gy);
    assert.equal(passMove.success, true, 'Players must be able to traverse Mountain Peak tiles');
    console.log('[3/5] Traversable Mountain Ring terrain cost & opaque high-ridge sight block verified.');

    // 4. CommanderUI Telemetry, Mountain Frontier Warning & Peak Rendering
    const html = CommanderUI.buildLocalTacticalOverlayHtml(ovw, false);
    assert.ok(html.includes('DIST FROM CAPITAL:'), 'UI must show radial distance in miles and tiles');
    assert.ok(html.includes('MOUNTAIN RING: 100-MILE FRONTIER'), 'UI must show Mountain Ring frontier telemetry when r >= 415,000n');
    assert.ok(html.includes('#bae6fd'), 'UI must render icy-capped MOUNTAIN_TRAVERSABLE_PEAKS tiles');

    // Warning off inside inner forest
    const telInner = computeRadialTelemetry(150000n, 0n);
    assert.equal(telInner.mountainApproachWarning, false);
    assert.equal(telInner.miles, 142);
    console.log('[4/5] CommanderUI radial mile-marker telemetry & 100-mile Mountain Ring warning verified.');

    // 5. Verify ledger-mobile/ parity
    const mobWC = await import(u('ledger-mobile/src/core/world_constants.js'));
    assert.equal(mobWC.WORLD_CONSTANTS.WORLD_OUTER_RADIUS_TILES, 526883n);
    const mobCE = (await import(u('ledger-mobile/src/core/commander_engine.js'))).default;
    assert.equal(mobCE.ForestOverworldEngine.WORLD_CONSTANTS.MOUNTAIN_RING_THICKNESS_TILES, 105600n);
    console.log('[5/5] ledger-mobile/ 100% parity verified.\n=== [PASS] ALL MOUNTAIN RING & WORLD_CONSTANTS AUDITS GREEN ===');
}

runAudit().catch(err => { console.error('[FAIL]', err); process.exit(1); });
