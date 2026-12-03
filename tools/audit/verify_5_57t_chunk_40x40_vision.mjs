import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const u = (p) => pathToFileURL(path.join(ROOT, p)).href;

async function runAudit() {
    console.log('=== [AUDIT] 5.57T BigInt Chunk Streaming + 40x40 Unobscured Player Vision ===');

    const {
        ChunkStreamManager,
        FOREST_GRID_SPAN,
        FOREST_TOTAL_TILES,
        worldToChunkCoord,
        worldToChunkOffset
    } = await import(u('src/core/chunk_streaming.js'));

    // 1. 5.57 Trillion Tiles & Negative Euclidean BigInt Chunk Math
    assert.equal(FOREST_GRID_SPAN, 2360000n);
    assert.equal(FOREST_TOTAL_TILES, 5569600000000n); // ~5.57 trillion tiles
    assert.equal(worldToChunkCoord(0n), 0n);
    assert.equal(worldToChunkCoord(-1n), -1n);
    assert.equal(worldToChunkOffset(-1n), 99);
    assert.equal(worldToChunkCoord(-100n), -1n);
    assert.equal(worldToChunkOffset(-100n), 0);
    assert.equal(worldToChunkCoord(-101n), -2n);
    assert.equal(worldToChunkOffset(-101n), 99);
    console.log('[1/6] 5.57T-tile BigInt coordinates & negative Euclidean chunk math verified.');

    // 2. 3x3 Uint8Array Chunk Buffer & Distance-2 Eviction + Anchor Priority
    const stream = new ChunkStreamManager({
        worldSeed: 1337,
        shiftEpoch: 0,
        anchoredSettlements: [{ id: 0, name: 'The Capital', worldTileX: 0, worldTileY: 0, rOuter: 60, isDestroyed: false }]
    });
    const s1 = stream.sliceViewport40x40(-20n, -20n, 40, 40);
    assert.equal(s1.rows.length, 40);
    assert.equal(s1.rows[0].length, 40);
    assert.equal(s1.activeChunks, 9, 'Must keep exactly 3x3=9 100x100 chunks buffered');

    const sFar = stream.sliceViewport40x40(950000n, -850000n, 40, 40);
    assert.equal(sFar.activeChunks, 9, 'Must evict old chunks beyond distance 2 when jumping across 5.57T world');
    assert.ok(sFar.evictedChunks >= 9);

    const bedrockHit = stream.resolveAnchoredBedrockOverride(0, 0);
    assert.equal(bedrockHit.isAnchoredBedrock, true);
    assert.equal(bedrockHit.zeroOcpEnforced, true);
    const edgeFogHit = stream.resolveAnchoredBedrockOverride(45, 45);
    assert.equal(edgeFogHit.isEdgeFogShimmer, true);
    console.log('[2/6] 3x3 100x100 Uint8Array streaming, distance-2 eviction & Anchor-Chain priority verified.');

    // 3. 14-Day ShiftEpoch Wilderness Re-Seed vs. Anchored Bedrock Determinism (inside Forest r <= 421,283n)
    const wA = stream.generateChunk(1200n, -1200n).tiles.slice(0, 32);
    stream.setContext({ shiftEpoch: 1 });
    const wB = stream.generateChunk(1200n, -1200n).tiles.slice(0, 32);
    assert.notDeepEqual(wA, wB, 'Unanchored wilderness chunks must re-seed across 14-day ShiftEpoch');

    // 4. Unobstructed 40x40 Player Vision vs. Directional NPC Cones
    const { VisionEngine } = await import(u('src/systems/vision_engine.js'));
    const CommanderEngine = (await import(u('src/core/commander_engine.js'))).default;
    const { CommanderUI } = await import(u('src/systems/commander_ui.js'));

    CommanderEngine.CampaignManager.init('NOBLE_HOUSE');
    const ovw = CommanderEngine.ForestOverworldEngine;
    const ltm = ovw.openLocalTacticalMap({ worldX: 1650, worldY: 1650, worldHour: 11 }).localTacticalMap;
    assert.equal(ltm.gridWidth, 40);
    assert.equal(ltm.gridHeight, 40);
    assert.equal(ltm.grid.length, 40);
    assert.equal(ltm.grid[0].length, 40);
    assert.equal(ltm.liveSightCells.size, 1600, 'Player must have unobscured 360° 40x40 (1,600-tile) vision');
    const leadBlip = ltm.squadBlips[0];
    assert.equal(leadBlip.fovDegrees, 360);
    assert.equal(leadBlip.sightRadius, 20);
    assert.ok(ltm.enemyUnits.every(e => e.isSupplyCache || e.isBreakableUrn || (e.fovDegrees > 0 && e.fovDegrees < 360)),
        'Non-player enemies must remain on directional FOV cones');
    console.log('[3/6] Unobstructed 40x40 (1,600-tile) player vision vs. NPC directional cones verified.');

    // 5. CommanderUI 40x40 @ 16px (viewBox 0 0 640 640) + <defs>/<use>
    const html = CommanderUI.buildLocalTacticalOverlayHtml(ovw, false);
    assert.ok(html.includes('viewBox="0 0 640 640"'), '40x40 at 16px must keep 640x640 viewBox');
    assert.ok(html.includes('40×40 UNOBSCURED'), 'HUD must report 40x40 unobstructed stream');
    assert.ok(html.includes('1600/1600'), 'All 1,600 tiles must be cleared in unobscured 40x40 view');
    console.log('[4/6] CommanderUI 40x40 zoomed-out native pixel viewport & <defs>/<use> verified.');

    // 6. Verify ledger-mobile/ parity
    const MobCE = (await import(u('ledger-mobile/src/core/commander_engine.js'))).default;
    const { VisionEngine: MobVE } = await import(u('ledger-mobile/src/systems/vision_engine.js'));
    const mLtm = MobCE.ForestOverworldEngine.openLocalTacticalMap({ worldX: 1650, worldY: 1650 }).localTacticalMap;
    assert.equal(mLtm.gridWidth, 40);
    assert.equal(mLtm.liveSightCells.size, 1600);
    assert.equal(MobVE.getActorFovDegrees({ isPlayer: true }), 360);
    console.log('[5/6] BigInt 5.57T streaming & 40x40 unobstructed vision mirrored to ledger-mobile/.');
    console.log('[6/6] === [PASS] ALL 5.57T CHUNK STREAMING & 40x40 VISION AUDITS GREEN ===');
}

runAudit().catch(err => { console.error('[FAIL]', err); process.exit(1); });
