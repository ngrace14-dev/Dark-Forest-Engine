// ============================================================================
// Dark Forest Engine - 16x16 Rugged Bearded Survivor & 8 Flagship Cast Sprites
// File: src/core/player_survivor_sheet.js
// ============================================================================

export const PLAYER_SURVIVOR_BASE = {
    id: 'PLAYER_SURVIVOR_BASE',
    name: 'Rugged Bearded Loincloth Survivor',
    tileSize: 16,
    palette: {
        O: '#09090b',
        S: '#d6a37a',
        M: '#a47148',
        D: '#784b2a',
        H: '#3b2314',
        L: '#5c4033',
        R: '#8b6b4a'
    },
    frames: {
        S_IDLE: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHSSSSSSHO...',
            '...OHSMHHMSHO...',
            '....OHHHHHHO....',
            '...OODSSSSDOO...',
            '..OSSSMMMMSSSO..',
            '..OMSSSSSSSSMO..',
            '..OD.ORRRRO.DO..',
            '..O..OLLLLO..O..',
            '.....OLLLLOO....',
            '.....OM..MO.....',
            '.....OD..DO.....',
            '....OOS..SOO....',
            '................'
        ],
        S_WALK_0: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHSSSSSSHO...',
            '...OHSMHHMSHO...',
            '....OHHHHHHO....',
            '..OODSSSSSSDO...',
            '.OSSSMMMMMSSO...',
            '.OM..SSSSSS.MO..',
            '.....ORRRRO..O..',
            '.....OLLLLOO....',
            '.....OLLLLOO....',
            '....OM....MO....',
            '....OD....DO....',
            '...OOS.....O....',
            '................'
        ],
        S_WALK_1: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHSSSSSSHO...',
            '...OHSMHHMSHO...',
            '....OHHHHHHO....',
            '...ODSSSSSSDOO..',
            '...OSSMMMMMSSO..',
            '..OM.SSSSSS..MO.',
            '..O..ORRRRO.....',
            '.....OLLLLOO....',
            '.....OLLLLOO....',
            '....OM....MO....',
            '....OD....DO....',
            '....O.....SOO...',
            '................'
        ],
        N_IDLE: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '....OHHHHHHO....',
            '...OODMMMMDOO...',
            '..OMMMMMMMMMMO..',
            '..ODMMMMMMMMDO..',
            '..O..ORRRRO..O..',
            '..O..OLLLLO..O..',
            '.....OLLLLO.....',
            '.....OM..MO.....',
            '.....OD..DO.....',
            '....OOM..MOO....',
            '................'
        ],
        N_WALK_0: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '....OHHHHHHO....',
            '..OODMMMMMMDO...',
            '.OMMMMMMMMMMO...',
            '.OD..MMMMMM.DO..',
            '.....ORRRRO..O..',
            '.....OLLLLO.....',
            '....OM....MO....',
            '....OD....DO....',
            '...OOM.....O....',
            '................',
            '................'
        ],
        N_WALK_1: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '....OHHHHHHO....',
            '...ODMMMMMMDOO..',
            '...OMMMMMMMMMO..',
            '..OD.MMMMMM..DO.',
            '..O..ORRRRO.....',
            '.....OLLLLO.....',
            '....OM....MO....',
            '....OD....DO....',
            '....O.....MOO...',
            '................',
            '................'
        ],
        E_IDLE: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OHHSSSSO....',
            '....OHHSMHHO....',
            '.....OHHHHHO....',
            '....ODSSSSDO....',
            '....OMSSSSMO....',
            '....OSSMMSSO....',
            '.....ORRRRO.....',
            '.....OLLLLOO....',
            '.....OLLLLOO....',
            '.....OM..MO.....',
            '.....OD..DO.....',
            '.....OOS.OOS....',
            '................'
        ],
        W_IDLE: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OSSSSHHHO...',
            '....OHHMSHHHO...',
            '.....OHHHHHO....',
            '....ODSSSSDO....',
            '....OMSSSSMO....',
            '....OSSMMSSO....',
            '.....ORRRRO.....',
            '....OOLLLLLO....',
            '....OOLLLLLO....',
            '.....OM..MO.....',
            '.....OD..DO.....',
            '....SOO.SOO.....',
            '................'
        ],
        E_WALK_0: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OHHSSSSO....',
            '....OHHSMHHO....',
            '.....OHHHHHO....',
            '....ODSSSSDO....',
            '...OOMSSSSMOO...',
            '...OMSSMMSSMO...',
            '.....ORRRRO.....',
            '.....OLLLLOO....',
            '....OM....MO....',
            '....OD....DO....',
            '...OOS.....O....',
            '................',
            '................'
        ],
        E_WALK_1: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OHHSSSSO....',
            '....OHHSMHHO....',
            '.....OHHHHHO....',
            '....ODSSSSDO....',
            '....OMSSSSMO....',
            '....OSSMMSSO....',
            '.....ORRRRO.....',
            '.....OLLLLOO....',
            '.....OM..MO.....',
            '.....OD..DO.....',
            '.....OOS..SO....',
            '................',
            '................'
        ],
        W_WALK_0: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OSSSSHHHO...',
            '....OHHMSHHHO...',
            '.....OHHHHHO....',
            '....ODSSSSDO....',
            '...OOMSSSSMOO...',
            '...OMSSMMSSMO...',
            '.....ORRRRO.....',
            '....OOLLLLLO....',
            '....OM....MO....',
            '....OD....DO....',
            '....O.....SOO...',
            '................',
            '................'
        ],
        W_WALK_1: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OSSSSHHHO...',
            '....OHHMSHHHO...',
            '.....OHHHHHO....',
            '....ODSSSSDO....',
            '....OMSSSSMO....',
            '....OSSMMSSO....',
            '.....ORRRRO.....',
            '....OOLLLLLO....',
            '.....OM..MO.....',
            '.....OD..DO.....',
            '....OS..SOO.....',
            '................',
            '................'
        ],
        S_ATTACK: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHSSSSSSHO...',
            '...OHSMHHMSHO...',
            '....OHHHHHHO....',
            '..OODSSSSSSDOO..',
            '.OSSSMMMMMMSSSO.',
            '.OM..SSSSSS..MO.',
            '.....ORRRRO.....',
            '.....OLLLLOO....',
            '....OM....MO....',
            '....OD....DO....',
            '...OOS....SOO...',
            '................',
            '................'
        ],
        N_ATTACK: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '...OHHHHHHHHO...',
            '....OHHHHHHO....',
            '..OODMMMMMMDOO..',
            '.OMMMMMMMMMMMMO.',
            '.OD..MMMMMM..DO.',
            '.....ORRRRO.....',
            '.....OLLLLO.....',
            '....OM....MO....',
            '....OD....DO....',
            '...OOM....MOO...',
            '................',
            '................'
        ],
        E_ATTACK: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OHHSSSSO....',
            '....OHHSMHHO....',
            '.....OHHHHHO....',
            '....ODSSSSDOOO..',
            '....OMSSSSMSSSO.',
            '....OSSMMSSMMO..',
            '.....ORRRRO.....',
            '.....OLLLLOO....',
            '....OM....MO....',
            '....OD....DO....',
            '....OOS...SOO...',
            '................',
            '................'
        ],
        W_ATTACK: [
            '.....OOOOOO.....',
            '....OHHHHHHO....',
            '...OHHHHHHHHO...',
            '....OSSSSHHHO...',
            '....OHHMSHHHO...',
            '.....OHHHHHO....',
            '..OOODSSSSDO....',
            '.OSSSMSSSSMO....',
            '..OMMSSMMSSO....',
            '.....ORRRRO.....',
            '....OOLLLLLO....',
            '....OM....MO....',
            '....OD....DO....',
            '...OOS...SOO....',
            '................',
            '................'
        ]
    }
};

export const FLAGSHIP_CAST_SPRITES = Object.freeze({
    ONE_ABOVE_THEM_ALL: {
        id: 'ONE_ABOVE_THEM_ALL',
        name: 'One Above Them All',
        tileSize: 16,
        palette: { O: '#09090b', A: '#e2e8f0', C: '#00f0ff', V: '#312e81', G: '#fbbf24' },
        grid: [
            '......OGGO......', '.....OGCCGO.....', '....OOAAAAOO....', '...OAAACCAAAO...',
            '...OAVVVVVVAO...', '..OAVVCCCCVVAO..', '..OAVCCCCCCVAO..', '.OAAVVCCCCVVAAO.',
            '.OAVVVVVVVVVVAO.', '..OAVVVCCVVVAO..', '..OAVVVVVVVVAO..', '...OAVVVVVVAO...',
            '...OAVV..VVAO...', '....OAV..VAO....', '....OO....OO....', '................'
        ]
    },
    WATCHER: {
        id: 'WATCHER',
        name: 'The Watcher',
        tileSize: 16,
        palette: { O: '#09090b', K: '#1e293b', R: '#64748b', E: '#facc15', C: '#38bdf8' },
        grid: [
            '.....OOOOOO.....', '....OKKKKKKO....', '...OKKRRRRKKO...', '...OKREEEEKRO...',
            '...OKKECCEKRO...', '....OKKKKKKO....', '...OOKKKKKKOO...', '..OKKRRRRRRKKO..',
            '..OKKKKKKKKKKO..', '...OKKKKKKKKO...', '...OKKKKKKKKO...', '....OKKKKKKO....',
            '....OKK..KKO....', '....OKK..KKO....', '.....OO..OO.....', '................'
        ]
    },
    WORLD_TREE: {
        id: 'WORLD_TREE',
        name: 'The World Tree',
        tileSize: 16,
        palette: { O: '#09090b', T: '#451a03', B: '#78350f', L: '#14532d', G: '#22c55e', C: '#00f0ff' },
        grid: [
            '....OOLLLLOO....', '..OOLLGGGGLLOO..', '.OLGGGCCCCCGGGO.', '.OLGCCCCCCCCGGO.',
            '.OLGGGCCCCCGGGO.', '..OOLGGGGGGLLO..', '....OOTTTTOO....', '.....OTBBTO.....',
            '.....OTBBTO.....', '.....OTBBTO.....', '....OOTBBTOO....', '...OTTTBBTTTO...',
            '..OTB.OTBO.BTO..', '.OO...O..O...OO.', '................', '................'
        ]
    },
    KORVIN: {
        id: 'KORVIN',
        name: 'Korvin (The Pale Sovereign)',
        tileSize: 16,
        palette: { O: '#09090b', W: '#e2e8f0', P: '#94a3b8', R: '#dc2626', V: '#3b0764' },
        grid: [
            '..O..O....O..O..', '...OO.OOOO.OO...', '...OWWWWWWWWO...', '..OWWWWRRWWWWO..',
            '...OWWWWWWWWO...', '....OWWWWWWO....', '..OOVVVVVVVVOO..', '.OVVVVVRRVVVVVO.',
            '.OVVVVRRRRVVVVO.', '..OVVVVVVVVVVO..', '..OVVPPPPPPVVO..', '...OVVVVVVVVO...',
            '...OVV....VVO...', '...OVV....VVO...', '....OO....OO....', '................'
        ]
    },
    BLOOD_CROW: {
        id: 'BLOOD_CROW',
        name: 'Blood-Crow',
        tileSize: 16,
        palette: { O: '#09090b', B: '#18181b', R: '#dc2626', D: '#7f1d1d', Y: '#fbbf24' },
        grid: [
            '................', '.....OOOOO......', '....OBBBBBO.....', '...OBBRBBYYO....',
            '....OBBBBBO.....', '..OOOBRRRRBOO...', '.OBBBRRRRRBBBO..', 'OBB..ORRRRO.BBO.',
            '.....ORRRRO.....', '....OBDDDDDO....', '....OB....BO....', '.....O....O.....',
            '....OO....OO....', '................', '................', '................'
        ]
    },
    CHAINED_VOID_WRAITH: {
        id: 'CHAINED_VOID_WRAITH',
        name: 'Chained Void-Wraith',
        tileSize: 16,
        palette: { O: '#09090b', V: '#581c87', P: '#c084fc', C: '#64748b', M: '#cbd5e1' },
        grid: [
            '.....OOOOOO.....', '....OVVVVVVO....', '...OVVPPPPPVO...', '...OVPWWWWPVO...',
            '....OVVVVVVO....', '..CCOVVVVVVOCC..', '.CMMOVVVVVVOMMC.', '..CCOVVVVVVOCC..',
            '...OVVPPPPPVO...', '...OVVVVVVVVO...', '..OVVVV..VVVVO..', '..OVV......VVO..',
            '....O......O....', '................', '................', '................'
        ]
    },
    ASTROLABE_RELIC: {
        id: 'ASTROLABE_RELIC',
        name: 'Astrolabe Relic',
        tileSize: 16,
        palette: { O: '#09090b', G: '#fbbf24', B: '#92400e', C: '#00f0ff' },
        grid: [
            '......OOOO......', '.....OGGGGO.....', '....OG....GO....', '..OOG.OCCO.GOO..',
            '.OG..OC..CO..GO.', '.OG.OC.GG.CO.GO.', '.OG.OC.GG.CO.GO.', '.OG..OC..CO..GO.',
            '..OOG.OCCO.GOO..', '....OG....GO....', '.....OGGGGO.....', '.....OBBBBO.....',
            '....OBBBBBBO....', '.....OOOOOO.....', '................', '................'
        ]
    },
    CROSSBOW_HUNTER: {
        id: 'CROSSBOW_HUNTER',
        name: 'Crossbow Hunter',
        tileSize: 16,
        palette: { O: '#09090b', G: '#14532d', B: '#78350f', S: '#94a3b8', F: '#d6a37a' },
        grid: [
            '.....OOOOOO.....', '....OGGGGGGO....', '...OGGGGGGGGO...', '....OGFFFFGO....',
            '.....OGGGGO.....', '...OOGGGGGGOO...', '..OGGBBBBBBGGO..', '..OSSOSSSSOSSO..',
            '...OGBBBBBBGO...', '.....OGGGGO.....', '.....OB..BO.....', '.....OB..BO.....',
            '....OOB..BOO....', '................', '................', '................'
        ]
    }
});

