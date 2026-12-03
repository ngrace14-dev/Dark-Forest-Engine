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

function initSprites() {
    const heroTpl = [
        "...CCCCCCCC...",
        "..CCCCCCCCCC..",
        ".CCKKKKKKKKCC.",
        ".CCKSSKKSSKCC.",
        "..SSSSSSSSSS..",
        ".CCCCCCCCCCCC.",
        "CCCCGGGGGGCCCC",
        "SSCCGGGGGGCCSS",
        ".CCCCCCCCCCCC.",
        "..BBBBBBBBBB..",
        "..CCCC..CCCC..",
        "..KKKK..KKKK.."
    ];
    makeSprite('hero_nedaf',  heroTpl, { C: '#1e283c', G: PAL.CYAN, S: PAL.SKIN, B: PAL.RED, K: PAL.BLACK });
    makeSprite('hero_kloues', heroTpl, { C: '#5c1c28', G: PAL.GOLD, S: PAL.SKIN, B: PAL.GRAY_LT, K: PAL.BLACK });
    makeSprite('hero_corvus', heroTpl, { C: '#181824', G: PAL.PURPLE, S: PAL.SKIN, B: PAL.FUEL, K: PAL.BLACK });

    makeSprite('crow_pet', [
        "..KK....KK..",
        ".KKKKKKKKKK.",
        "KKKKPWWWWKK.",
        "..KKKKKKKK..",
        "....KKKK...."
    ], { K: '#181826', P: PAL.PURPLE, W: PAL.CYAN });

    makeSprite('wendigo', [
        "W.W..W..W..W.W",
        ".WWWWWWWWWWWW.",
        "..WWWWWWWWWW..",
        "..WWKWWWWKWW..",
        "..WWWRRRRWWW..",
        "...WWWWWWWW...",
        ".WWWWWWWWWWWW.",
        "WW.WWWWWWWW.WW",
        "...WWKKKKWW...",
        "..WWWW..WWWW..",
        "..WW......WW.."
    ], { W: PAL.WENDIGO, R: PAL.RED, K: PAL.BLACK });

    makeSprite('brigand', [
        "....GGGGGG....",
        "..GGGGGGGGGG..",
        ".GGKKKKKKKKGG.",
        ".GGKRRKKRRKGG.",
        "..GGGGGGGGGG..",
        ".GGGGSSSSGGGG.",
        "GG.GGGGGGGG.GG",
        "...GGGGGGGG...",
        "..GGG....GGG.."
    ], { G: '#2e5842', S: PAL.GOLD, R: PAL.AMBER, K: PAL.BLACK });

    makeSprite('weevil', [
        "..KKKKKKKKKK..",
        ".KBBBBBBBBBBK.",
        "KBBGGGGGGGGBBK",
        "KBGKBBKKBBKGBK",
        "KBBBBBBBBBBBBK",
        ".KBBGGGGGGGBK.",
        "KK.KBBBBBBK.KK",
        "...KK....KK..."
    ], { B: '#58382c', G: PAL.GOLD, K: PAL.BLACK });

    makeSprite('gorestag', [
        "R..R......R..R",
        ".RRR.BBBB.RRR.",
        "..BBBBBBBBBB..",
        "..BBKBBBBKBB..",
        ".BBBBBBBBBBBB.",
        "BBBBBBBBBBBBBB",
        ".BBBB....BBBB.",
        ".KK........KK."
    ], { B: '#6c3428', R: PAL.AMBER, K: PAL.BLACK });

    makeSprite('vampire', [
        "..KKKKKKKKKK..",
        ".KPPPPPPPPPPK.",
        ".KPKWWKKWWKPK.",
        ".KPPWRRRRWPBK.",
        "..KPPPPPPPPK..",
        ".KRRRRRRRRRRK.",
        "KRRPPPPPPPPRRK",
        ".KRRRRRRRRRRK.",
        "..KKK....KKK.."
    ], { P: '#24142c', R: '#a81428', W: PAL.WHITE, K: PAL.BLACK, B: PAL.BLACK });

    makeSprite('berzerker', [
        "R..RRRRRRRR..R",
        ".RRRRRRRRRRRR.",
        ".RRKWWKKWWKRR.",
        ".RRRRWWWWWRRR.",
        "RRRRRRRRRRRRRR",
        "RR.RRRRRRRR.RR",
        "RR.RRKKKKRR.RR",
        "..RRRR..RRRR..",
        "..RRR....RRR.."
    ], { R: '#c82018', W: PAL.AMBER, K: PAL.BLACK });

    makeSprite('hunter', heroTpl, { C: '#14141c', G: PAL.RED, S: PAL.SKIN, B: PAL.GOLD, K: PAL.BLACK });
    makeSprite('huntsman', heroTpl, { C: '#2a1824', G: PAL.AMBER, S: PAL.WENDIGO, B: PAL.CYAN, K: PAL.BLACK });
    makeSprite('cart_player', [
        "....KKKKKKKK....",
        "...KBBBBBBBBK...",
        "..KBBCCCCCCBBK..",
        ".KBCFFFFFFFFCBK.",
        ".KBCFFFFFFFFCBK.",
        ".KBCFFFFFFFFCBK.",
        ".KBCFFFFFFFFCBK.",
        ".KBCFFFFFFFFCBK.",
        ".KBCFFFFFFFFCBK.",
        "..KBBCCCCCCBBK..",
        ".KKBBBBBBBBBBKK.",
        ".KKBGGGGGGGGBKK.",
        "..KBBBBBBBBBBK..",
        "...KKKKKKKKKK..."
    ], { K: PAL.BLACK, B: '#4a3222', C: PAL.GOLD, F: PAL.FUEL, G: PAL.CYAN });

    makeSprite('car_crown', [
        "...KKKKKKKKKK...",
        "..KBBBBBBBBBBK..",
        ".KBBCCCCCCCCBBK.",
        ".KBCWWWWWWWWCBK.",
        ".KBBBBBBBBBBBBK.",
        ".KBBBBBBBBBBBBK.",
        ".KBCGGGGGGGGCBK.",
        "..KBBBBBBBBBBK..",
        "...KKKKKKKKKK..."
    ], { K: PAL.BLACK, B: '#203878', C: PAL.CYAN, W: PAL.WHITE, G: PAL.RED });

    makeSprite('car_grimsby', [
        "..KKKKKKKKKKKK..",
        ".KGGGGGGGGGGGGK.",
        "KGGDDDDDDDDDDGGK",
        "KGDGGGGGGGGGGDGK",
        "KGDGGGGGGGGGGDGK",
        "KGDGGGGGGGGGGDGK",
        "KGGDDDDDDDDDDGGK",
        "KGDKKKKKKKKKKDGK",
        ".KGGGGGGGGGGGGK.",
        "..KKKKKKKKKKKK.."
    ], { K: PAL.BLACK, G: PAL.GRAY_LT, D: PAL.GRAY_MD });

    makeSprite('car_raider', [
        "....KKKKKKKK....",
        "...KRRRRRRRRK...",
        "..KRRGGGGGGGRK..",
        ".KRRRRRRRRRRRRK.",
        "..KRRKKKKKKRRK..",
        "...KRRRRRRRRK...",
        "....KKKKKKKK...."
    ], { K: PAL.BLACK, R: '#682820', G: PAL.FUEL });

    makeSprite('shackle', [
        "...SSSSSSSS...",
        "..SSSSSSSSSS..",
        "..SSKSSSSKSS..",
        "..SSSSSSSSSS..",
        ".CCSSSSSSSSCC.",
        "CC.SSSSSSSS.CC",
        "..SSSSSSSSSS..",
        "...SS....SS..."
    ], { S: '#585878', C: PAL.GRAY_LT, K: PAL.CYAN });
}
