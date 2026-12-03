// ============================================================================
// PROCEDURAL 8-BIT PIXEL SPRITE CACHE
// ============================================================================
const SPR = {};
function makeSprite(name, rows, cmap) {
    const c = document.createElement('canvas');
    c.width = rows[0].length;
    c.height = rows.length;
    const x = c.getContext('2d');
    for (let r = 0; r < rows.length; r++) {
        for (let col = 0; col < rows[r].length; col++) {
            const ch = rows[r][col];
            if (ch !== '.' && cmap[ch]) {
                x.fillStyle = cmap[ch];
                x.fillRect(col, r, 1, 1);
            }
        }
    }
    SPR[name] = c;
}

function initAllSprites() {
    // 1. Seeker (Default Cloak & Alternate Disguise Outfit + Wendigo Rebirth Form!)
    const seekerTpl = [
        "....CCCCCCCC....",
        "...CCCCCCCCCC...",
        "..CCKKKKKKKKCC..",
        "..CCKSSKKSSKCC..",
        "...SSSSSSSSSS...",
        "..CCCCCCCCCCCC..",
        ".CCCCGGGGGGCCCC.",
        ".SSCCGGGGGGCCSS.",
        "..CCCCCCCCCCCC..",
        "...BBBBBBBBBB...",
        "...CCCC..CCCC...",
        "...KKKK..KKKK...",
        "................"
    ];
    makeSprite('seeker_0', seekerTpl, { C: '#285848', G: PAL.GOLD, S: PAL.SKIN, B: '#5c3c24', K: PAL.BLACK });
    makeSprite('seeker_1', seekerTpl, { C: '#682448', G: PAL.CYAN, S: PAL.SKIN, B: PAL.GRAY_LT, K: PAL.BLACK }); // 1x Outfit Change!

    // Feral Wendigo Form (Antlered gaunt pale stalker)
    makeSprite('wendigo', [
        ".WW..WW..WW..WW.",
        "..WWWWWWWWWWWW..",
        "...WWWWWWWWWW...",
        "...WWKWWWWKWW...",
        "...WWWRRRRWWW...",
        "....WWWWWWWW....",
        "..WWWWWWWWWWWW..",
        ".WW.WWWWWWWW.WW.",
        ".W..WWKKKKWW..W.",
        "....WWWWWWWW....",
        "...WWWW..WWWW...",
        "...WW......WW...",
        "................"
    ], { W: PAL.WENDIGO, R: PAL.RED, K: PAL.BLACK });

    // Noble / Liaison / Jess Nedaf / Guard / Bailiff / Scribe / Huntsman / Shackle
    makeSprite('jess_nedaf', seekerTpl, { C: '#202430', G: PAL.CYAN, S: PAL.SKIN, B: PAL.RED, K: PAL.BLACK });
    makeSprite('king_alaric', seekerTpl, { C: PAL.PURPLE, G: PAL.GOLD, S: PAL.SKIN, B: PAL.RED, K: PAL.BLACK });
    makeSprite('noble', seekerTpl, { C: '#782028', G: PAL.AMBER, S: PAL.SKIN, B: PAL.GOLD, K: PAL.BLACK });
    makeSprite('guard', seekerTpl, { C: '#2c4888', G: PAL.GRAY_LT, S: PAL.SKIN, B: PAL.BLACK, K: PAL.BLACK });
    makeSprite('bailiff', seekerTpl, { C: '#524c66', G: PAL.GOLD, S: PAL.SKIN, B: PAL.RED, K: PAL.BLACK });
    makeSprite('scribe', seekerTpl, { C: '#6c5838', G: PAL.WHITE, S: PAL.SKIN, B: PAL.AMBER, K: PAL.BLACK });
    makeSprite('gang', seekerTpl, { C: '#384c28', G: PAL.FUEL_GLOW, S: PAL.SKIN, B: PAL.DIRT, K: PAL.BLACK });
    makeSprite('hunter_rival', seekerTpl, { C: '#181822', G: PAL.RED, S: PAL.SKIN, B: PAL.GRAY_MD, K: PAL.BLACK });
    makeSprite('lost_npc', seekerTpl, { C: '#6c6c80', G: PAL.AMBER, S: PAL.SKIN, B: PAL.DIRT, K: PAL.BLACK });
    makeSprite('huntsman', [
        "..KKKKKKKKKKKK..",
        ".GGGGGGGGGGGGGG.",
        "...KKKKKKKKKK...",
        "...KKRKKKKRKK...",
        "...KKKKKKKKKK...",
        "..KKKKKKKKKKKK..",
        ".KKKKKKKKKKKKKK.",
        ".KKKKKRRRRKKKKK.",
        "..KKKKKKKKKKKK..",
        "..KKKKK..KKKKK..",
        "..KKKK....KKKK..",
        "................"
    ], { K: '#14141c', G: PAL.GOLD, R: PAL.RED });

    makeSprite('shackle', [
        "....SSSSSSSS....",
        "...SSSSSSSSSS...",
        "...SSKSSSSKSS...",
        "...SSSSSSSSSS...",
        "..CCSSSSSSSSCC..",
        ".CC.SSSSSSSS.CC.",
        ".C..SSSSSSSS..C.",
        "...SSSSSSSSSS...",
        "....SSSSSSSS....",
        ".....SS..SS....."
    ], { S: '#484868', C: PAL.GRAY_LT, K: PAL.CYAN });

    // 4 Types of Drivable & Hijackable Fuel-Convoy Wagons (22x13 facing Right = 0 rad)
    const wagonRows = [
        "..KKKK........KKKK....",
        ".KBBBBBBBBBBBBBBBBK...",
        "KBBCCCCCCCCCCCCCCBBK..",
        "KBCFFFFFFFFFFFFFFCBG..",
        "KBCFFFFFFFFFFFFFFCBK..",
        "KBCFFFFFFFFFFFFFFCBK..",
        "KBCFFFFFFFFFFFFFFCBG..",
        "KBBCCCCCCCCCCCCCCBBK..",
        ".KBBBBBBBBBBBBBBBBK...",
        "..KKKK........KKKK...."
    ];
    // 1. Crown Barrier Fuel Convoy Wagon
    makeSprite('wagon_crown', wagonRows, { K: PAL.BLACK, B: '#5c3c24', C: PAL.GOLD, F: PAL.FUEL_GLOW, G: PAL.AMBER });
    // 2. Shadowfen Gloom-Glass Tanker Wagon (Volatile!)
    makeSprite('wagon_tanker', wagonRows, { K: PAL.BLACK, B: '#2a3444', C: PAL.CYAN, F: '#8c38c8', G: PAL.FUEL_GLOW });
    // 3. Grimsby Iron Chain-Hauler (Armored Juggernaut!)
    makeSprite('wagon_grimsby', wagonRows, { K: PAL.BLACK, B: PAL.GRAY_LT, C: PAL.GRAY_MD, F: '#302c3c', G: PAL.RED });
    // 4. OCP Compliance Patrol Chariot (Mounted Bolt-Caster!)
    makeSprite('wagon_ocp', wagonRows, { K: PAL.BLACK, B: '#1c2030', C: PAL.CYAN, F: '#2c4888', G: PAL.WHITE });
}
