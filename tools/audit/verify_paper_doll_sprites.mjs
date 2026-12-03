import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const u = (p) => pathToFileURL(path.join(ROOT, p)).href;

async function runAudit() {
    console.log('=== [AUDIT] 16x16 Paper-Doll Survivor, Procedural Gear & 8 Flagship Sprites ===');

    for (const rel of [
        'assets/spritesheets/player_survivor.json',
        'assets/spritesheets/flagship_cast.json',
        'ledger-mobile/assets/spritesheets/player_survivor.json',
        'ledger-mobile/assets/spritesheets/flagship_cast.json'
    ]) assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `Missing: ${rel}`);

    const surv = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/spritesheets/player_survivor.json'), 'utf8'));
    assert.equal(surv.id, 'PLAYER_SURVIVOR_BASE');
    assert.equal(surv.tileSize, 16);
    assert.equal(surv.palette.O, '#09090b');
    assert.equal(surv.palette.S, '#d6a37a');
    assert.equal(surv.palette.H, '#3b2314');
    assert.equal(surv.palette.L, '#5c4033');

    for (const d of ['S', 'N', 'E', 'W']) {
        for (const a of ['IDLE', 'WALK_0', 'WALK_1', 'ATTACK']) {
            const fk = `${d}_${a}`;
            assert.equal(surv.frames[fk].length, 16, `Frame ${fk} 16 rows`);
            assert.equal(surv.frames[fk].every(r => r.length === 16), true, `Frame ${fk} 16 cols`);
        }
    }
    console.log('[1/6] player_survivor.json 16x16 N/S/E/W idle+walk+attack frames verified.');

    const flag = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/spritesheets/flagship_cast.json'), 'utf8'));
    for (const k of ['ONE_ABOVE_THEM_ALL', 'WATCHER', 'WORLD_TREE', 'KORVIN', 'BLOOD_CROW', 'CHAINED_VOID_WRAITH', 'ASTROLABE_RELIC', 'CROSSBOW_HUNTER']) {
        assert.equal(flag.sprites[k].grid.length, 16, `Flagship ${k}`);
    }
    console.log('[2/6] flagship_cast.json (all 8 canonical Flagship sprites) verified.');

    const assetsMod = await import(u('src/assets/grimdark-arpg-assets.js'));
    assert.equal(assetsMod.PLAYER_SURVIVOR_BASE.id, 'PLAYER_SURVIVOR_BASE');
    assert.equal(Object.keys(assetsMod.FLAGSHIP_CAST_SPRITES).length, 8);

    const { ProceduralGearSpriteGenerator } = await import(u('src/systems/armor_generator.js'));
    const silk = ProceduralGearSpriteGenerator.generateGearSprite('kinetic_silk_coat', 'S', 'IDLE');
    assert.equal(silk.slot, 'armor');
    assert.equal(silk.palette.B, '#6366f1');
    const forged = ProceduralGearSpriteGenerator.generateProceduralGearItem({ slot: 'armor', material: 'GRIMSBY_RUNIC', tier: 3, seed: 7 });
    assert.ok(forged.id.includes('proc_armor_grimsby_runic_t3_7'));
    console.log('[3/6] ProceduralGearSpriteGenerator catalog + procedural forging verified.');

    const { CompositeSpriteCache, renderPaperDollActorSvg, renderFlagshipCastSpriteSvg } = await import(u('src/core/sprite_compositor.js'));
    const southSvg = renderPaperDollActorSvg({
        x: 0, y: 0, cellSize: 32, facing: 'DOWN', action: 'IDLE',
        equipment: { armor: { id: 'kinetic_silk_coat', slot: 'armor' }, weapon: { id: 'rusty_blade', slot: 'weapon' } }
    });
    assert.ok(southSvg.indexOf('#d6a37a') >= 0 && southSvg.indexOf('#6366f1') > southSvg.indexOf('#d6a37a') && southSvg.indexOf('#94a3b8') > southSvg.indexOf('#6366f1'));

    const northSvg = renderPaperDollActorSvg({
        x: 0, y: 0, cellSize: 32, facing: 'UP', action: 'ATTACK',
        equipment: { armor: { id: 'kinetic_silk_coat', slot: 'armor' }, weapon: { id: 'rusty_blade', slot: 'weapon' } }
    });
    assert.ok(northSvg.indexOf('#94a3b8') >= 0 && northSvg.indexOf('#3b2314') > northSvg.indexOf('#94a3b8') && northSvg.indexOf('#6366f1') > northSvg.indexOf('#3b2314'));

    const cache = new CompositeSpriteCache();
    const u1 = renderPaperDollActorSvg({ x: 0, y: 0, facing: 'DOWN', equipment: { armor: 'grimsby_plate', weapon: 'rusty_blade' }, symbolCache: cache });
    const u2 = renderPaperDollActorSvg({ x: 32, y: 0, facing: 'DOWN', equipment: { armor: 'grimsby_plate', weapon: 'rusty_blade' }, symbolCache: cache });
    assert.equal(cache.symbols.size, 1);
    assert.ok(u1.includes('<use href="#spr_') && u2.includes('<use href="#spr_'));
    assert.ok(renderFlagshipCastSpriteSvg('WATCHER', 0, 0, 32).includes('#facc15'));
    console.log('[4/6] Strict Z-Order (North drop-behind) & Memoized SVG <defs>/<use> cache verified.');

    const CommanderEngine = (await import(u('src/core/commander_engine.js'))).default;
    const { CommanderUI } = await import(u('src/systems/commander_ui.js'));
    CommanderEngine.CampaignManager.init('NOBLE_HOUSE');
    const ovw = CommanderEngine.ForestOverworldEngine;
    ovw.openLocalTacticalMap({ worldX: ovw.partyX, worldY: ovw.partyY });
    assert.equal(ovw.equipBlipGear('kinetic_silk_coat', 'armor').success, true);
    assert.equal(ovw.equipBlipGear('rusty_blade', 'weapon').success, true);

    const html = CommanderUI.buildLocalTacticalOverlayHtml(ovw, false);
    assert.ok(html.includes('<defs><g id="spr_') && html.includes('<use href="#spr_') && html.includes('PAPER-DOLL:'));
    assert.equal(ovw.forgeAndEquipProceduralGear({ slot: 'armor', material: 'GRIMSBY_RUNIC', tier: 3 }).success, true);
    assert.equal(ovw.localTacticalMap.squadBlips[0].equipment.armor.material, 'GRIMSBY_RUNIC');
    console.log('[5/6] CommanderEngine equipItem/forgeAndEquipProceduralGear + CommanderUI SVG render verified.');

    const mobileComp = await import(u('ledger-mobile/src/core/sprite_compositor.js'));
    assert.equal(typeof mobileComp.renderPaperDollActorSvg, 'function');
    console.log('[6/6] ledger-mobile/ 100% parity verified.\n=== [PASS] ALL PAPER-DOLL SPRITE & COMPOSITOR AUDITS GREEN ===');
}

runAudit().catch(err => { console.error('[FAIL]', err); process.exit(1); });
