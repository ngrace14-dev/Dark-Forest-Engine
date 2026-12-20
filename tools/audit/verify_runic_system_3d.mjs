import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { RunicSystem3D } from '../../src/core/runic_system_3d.js';

const {
    createRunicState, evaluateCircuit, simulateChunkShuffle, compileCircuitToSpellTome,
    buildPresetCircuit, surgicalPurgeTile, resolveLocalFrameOrientation, computeVolumetricBleed,
    checkLineOfSight3D, checkTetrahedralAlignment, runCompilerSelfTests,
    RUNIC_MAGIC_SCHOOLS, RUNIC_ORIENTATIONS
} = RunicSystem3D;

let passed = 0;
function test(name, fn) {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
}

console.log('=== Dark Forest Engine: Elder Futhark 3D Runic System Audit ===');

test('1. Built-in 5 Cline Parity Self-Tests pass 5/5', () => {
    const res = runCompilerSelfTests();
    for (const r of res.results) {
        assert.equal(r.pass, true, `Self-test #${r.id} (${r.name}) failed: ${r.detail}`);
    }
    assert.equal(res.passed, 5);
});

test('2. DAGAZ polarity inversion flips thermal sign & bitwise-inverts bitstream', () => {
    const s = createRunicState({ substrate: 'BASE', fuel: 'CROWN' });
    s.grid[0][4][2].runeId = 'SOWILO';
    s.grid[0][4][3].runeId = 'KENAZ';
    s.grid[0][4][4].runeId = 'DAGAZ';
    evaluateCircuit(s);
    const before = s.lastPackets.get('0,3,4');
    const after = s.lastPackets.get('0,4,4');
    assert.ok(before.thermal > 0 && after.thermal < 0, `Expected thermal flip: ${before.thermal} -> ${after.thermal}`);
    assert.equal(after.bitstream, (~before.bitstream) >>> 0);
});

test('3. GEBO bus splitting conserves energy across outgoing branches', () => {
    const s = createRunicState({ substrate: 'BASE', fuel: 'CROWN' });
    s.grid[0][4][2].runeId = 'URUZ';
    s.grid[0][4][3].runeId = 'GEBO';
    s.grid[0][3][3].runeId = 'ANSUZ';
    s.grid[0][5][3].runeId = 'ANSUZ';
    evaluateCircuit(s);
    const gebo = s.lastPackets.get('0,3,4');
    const bA = s.lastPackets.get('0,3,3');
    const bB = s.lastPackets.get('0,3,5');
    assert.ok(Math.abs(bA.amplitude - gebo.amplitude / 2) < 1e-6);
    assert.ok(Math.abs(bB.amplitude - gebo.amplitude / 2) < 1e-6);
});

test('4. JERA 1-tick delay queue fires deterministically on Tick N+1', () => {
    const s = createRunicState({ substrate: 'BASE', fuel: 'CROWN' });
    s.grid[0][4][2].runeId = 'URUZ';
    s.grid[0][4][3].runeId = 'JERA';
    s.grid[0][4][4].runeId = 'FEHU';
    const t0 = evaluateCircuit(s);
    assert.equal(s.lastPackets.has('0,4,4'), false, 'Downstream of JERA must wait 1 tick');
    assert.equal(t0.jeraQueued, 1);

    evaluateCircuit(s);
    assert.equal(s.lastPackets.has('0,4,4'), true, 'Downstream of JERA must fire on Tick N+1');
});

test('5. 4x5 Chunk Indirection locks OTHALA Crown chunks, preserves GEBO+URUZ cohesion & shears seams', () => {
    const s = createRunicState({ substrate: 'WORLD', fuel: 'CROWN' });
    s.grid[0][0][0].runeId = 'OTHALA';
    s.grid[0][0][1].runeId = 'URUZ';
    s.grid[0][1][4].runeId = 'URUZ';
    s.grid[0][1][5].runeId = 'GEBO';
    s.grid[0][1][7].runeId = 'KENAZ';
    s.grid[0][1][8].runeId = 'ANSUZ';
    evaluateCircuit(s);

    const res = simulateChunkShuffle(s, { seed: 2 });
    assert.equal(res.shuffled, true);
    assert.ok(res.lockedChunks.includes('0,0'));
    assert.equal(s.grid[0][0][0].runeId, 'OTHALA', 'Crown-pinned chunk (0,0) must stay fixed');
    assert.ok(res.cohesionGroupsPreserved >= 1);
    assert.ok(res.shearedEdges >= 1);
});


test('6. 3D Spatial Rules: Orientation, Volumetric Bleed, LOS & Tetrahedral Volume', () => {
    assert.equal(resolveLocalFrameOrientation(RUNIC_ORIENTATIONS.UPRIGHT, { determinant: 1 }), RUNIC_ORIENTATIONS.UPRIGHT);
    assert.equal(resolveLocalFrameOrientation(RUNIC_ORIENTATIONS.UPRIGHT, { determinant: -1 }), RUNIC_ORIENTATIONS.MIRRORED);

    const boxA = { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 };
    const boxB = { minX: 0, maxX: 1, minY: 1.2, maxY: 2.2, minZ: 0, maxZ: 1 };
    const bOpen = computeVolumetricBleed(boxA, boxB, { amplitude: 1000, noise: 0.4, thermal: 80 }, false);
    const bIns = computeVolumetricBleed(boxA, boxB, { amplitude: 1000, noise: 0.4, thermal: 80 }, true);
    assert.equal(bOpen.bleeds, true);
    assert.equal(bIns.bleeds, false);

    const wall = { minX: 4, maxX: 6, minY: -2, maxY: 2, minZ: -2, maxZ: 2 };
    assert.equal(checkLineOfSight3D({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, [wall]), false);
    assert.equal(checkLineOfSight3D({ x: 0, y: 5, z: 0 }, { x: 10, y: 5, z: 0 }, [wall]), true);

    const tet = checkTetrahedralAlignment([
        { x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 0, y: 4, z: 0 }, { x: 0, y: 0, z: 4 }
    ]);
    assert.equal(tet.valid, true);
    assert.ok(tet.volume > 10);
});

test('7. Learnable Spell Tome & Diegetic 4-Layer Schematic Generator (<=16 printable vs >16 esoteric)', () => {
    const sSmall = createRunicState();
    buildPresetCircuit(sSmall, 'NOVICE_RESTORATION_WARD');
    const tome = compileCircuitToSpellTome(sSmall, { spellId: 'novice_vital_ward' });
    assert.equal(tome.id, 'book_tome_novice_vital_ward');
    assert.equal(tome.printable, true);
    assert.equal(tome.school, RUNIC_MAGIC_SCHOOLS.RESTORATION);
    assert.ok(tome.diegeticSchematic.length >= 1 && tome.diegeticSchematic[0].ascii.includes('ᛒ'));

    const sBig = createRunicState();
    buildPresetCircuit(sBig, 'WORLD_WELD_120');
    const bigTome = compileCircuitToSpellTome(sBig);
    assert.equal(bigTome.printable, false);
    assert.equal(bigTome.classification, 'UNPRINTABLE_ESOTERIC');
});

test('8. Mastery Atrophy (>185), Surgical Purge (Berkano+Laguz) & Scroll/Weapon Altar Telemetry', () => {
    const s = createRunicState({ substrate: 'SCROLL', fuel: 'BLOOD', skills: { RUNIC_CARVING: 192 } });
    buildPresetCircuit(s, 'ENGRAVED_SWORD_4L');
    s.skills.RUNIC_CARVING = 192;
    const ev = evaluateCircuit(s);
    assert.equal(ev.atrophyActive, true);
    assert.equal(ev.heatScarLimit, 125);
    assert.equal(ev.altar.applicable, true);
    assert.ok(ev.altar.chargeCapacity > 0 && ev.altar.durability > 0);

    s.grid[0][0][0].scar = true;
    const purge = surgicalPurgeTile(s, 0, 0, 0);
    assert.equal(purge.ok, true);
    assert.equal(purge.purgedScar, true);
    assert.equal(s.grid[0][0][0].scar, false);
});

const studioPath = path.resolve('futhark_runic_studio.html');
if (fs.existsSync(studioPath)) {
    test('9. futhark_runic_studio.html inline script syntax & key symbols valid', () => {
        const html = fs.readFileSync(studioPath, 'utf8');
        const m = html.match(/<script>([\s\S]*?)<\/script>/);
        assert.ok(m && m[1], 'Missing <script> block in futhark_runic_studio.html');
        new vm.Script(m[1], { filename: 'futhark_runic_studio.html' });
        assert.ok(html.includes('runCompilerSelfTests') && html.includes('compileCircuitToSpellTome'));
    });
}

console.log(`ALL ${passed} RUNIC SYSTEM 3D AUDITS PASSED.`);
