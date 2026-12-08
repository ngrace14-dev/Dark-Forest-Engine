// ============================================================================
// CORE GAME STATE
// ============================================================================
const WEAPONS = [
    { id: 'dirk', name: 'IRON DIRK', type: 'melee', dmg: 14, range: 16, cd: 0.22 },
    { id: 'cleaver', name: 'GRIMSBY CLEAVER', type: 'melee', dmg: 28, range: 20, cd: 0.36, unlocked: false },
    { id: 'boltcaster', name: 'OCP BOLT-CASTER', type: 'ranged', dmg: 20, cd: 0.24, unlocked: false },
    { id: 'alch_bomb', name: 'PRE-FUEL CHARGE', type: 'bomb', dmg: 65, cd: 0.60, unlocked: true }
];

const BODY_SITES = ['NECK (ᚾ)', 'CHEST (ᚠ)', 'L.ARM (ᚦ)', 'R.ARM (ᚺ)', 'L.LEG (ᛉ)', 'R.LEG (ᛞ)'];

const game = {
    mode: 'TITLE', // 'TITLE' | 'OVERWORLD' | 'INTERIOR' | 'QUARRY' | 'SHIFT_VOID'
    logOpen: false,
    logTab: 0,     // 0: Contract & Log, 1: 10 Stats & Careers, 2: Known Dossier, 3: Flesh Runes & Truths

    day: 1,
    dayClock: 0,
    dayLength: 60,
    sunsetAuditedToday: false,
    perceivedYear: 12000,
    objectiveDaysSkipped: 0,
    trueTimelineRevealed: false,
    mountainRotationWitnessed: false,
    founderBetrayalRevealed: false,
    epitaphDiscovered: false,
    blindSpotEntropy: 15,

    gx: 3,
    gy: 3,
    screens: [],
    scrollAnim: null,

    interiorType: null,
    quarryHoursLeft: 0,
    quarryFatigue: 0,
    quarryRocks: [],
    quarryWardens: [],

    p: {
        x: 160, y: 128,
        dir: 'down',
        hp: 100, maxHp: 100,
        stamina: 100, maxStamina: 100,
        hunger: 100, warmth: 100,
        tallies: 35,
        fuelCrates: 0,
        charges: 3,
        dossiers: 0,
        weaponIdx: 0,
        inWagon: null,
        outfitConcessionAvail: true,
        usingAltOutfit: false,
        isWendigoRebirth: false,
        wendigoKills: 0,
        stats: {
            MELEE_ATT: 22, MELEE_DEF: 18, RANGED: 16, TOUGHNESS: 20, DODGE: 20,
            STEALTH: 18, SURVIVAL: 22, LORE: 15, POISE: 20, FOCUS: 24
        },
        preservedBonus: 0,
        fleshRunes: [0, 0, 0, 0, 0, 0],
        foundationFireTimer: 0,
        storyDensity: 8,
        huntsmanCooldownDays: 0,
        scornTimer: 0,
        hasOrb: false,
        orbWhisperTimer: 12,
        heat: 0,
        heatCheckpoint: 0,
        houseFavor: {},
        atkTimer: 0,
        invuln: 0,
        focusActive: false
    },

    metTavernKeepDay1: false,
    activeContract: null,
    completedContracts: 0,
    wagons: [],
    npcs: [],
    projectiles: [],
    bombs: [],
    pickups: [],
    particles: [],
    floats: [],
    banner: '',
    bannerTimer: 0,
    dialog: null,
    time: 0,
    shake: 0
};

// ============================================================================
// MULTI-SCREEN 7x7 ZELDA WORLD GENERATOR
// ============================================================================
function getSettlementAt(gx, gy) {
    return SETTLEMENTS.find(s => s.gx === gx && s.gy === gy) || null;
}

function isAdjacentToSettlement(gx, gy) {
    for (const s of SETTLEMENTS) {
        if (s.hidden) continue;
        if (Math.abs(s.gx - gx) <= 1 && Math.abs(s.gy - gy) <= 1) return true;
    }
    return false;
}

function buildAllScreens(isShiftReseed = false) {
    if (!isShiftReseed) {
        game.screens = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(null));
    }
    for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
            const settlement = getSettlementAt(gx, gy);
            if (isShiftReseed && settlement && settlement.fuelLevel > 0) continue;
            const prevPosters = (isShiftReseed && game.screens[gy][gx]) ? game.screens[gy][gx].posters : [];
            game.screens[gy][gx] = generateScreen(gx, gy, settlement, prevPosters);
        }
    }
}

function generateScreen(gx, gy, settlement, existingPosters = []) {
    let region = 'forest';
    if (gx === 0 || gx === 6 || gy === 6) region = 'dunes';
    else if (gy === 0) region = 'mountain_ring';
    else if (settlement) region = settlement.biome;
    else if (gy >= 4 && gx <= 3) region = 'swamp';
    else if (gy <= 2 && gx >= 4) region = 'crag';

    const tiles = Array.from({ length: SCR_ROWS }, () => Array(SCR_COLS).fill(T.GROUND));
    let seed = (gx * 73856093) ^ (gy * 19349663) ^ (game.day * 83492791 + Math.floor(game.objectiveDaysSkipped));
    const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed & 0xffff) / 0x10000;
    };

    for (let r = 0; r < SCR_ROWS; r++) {
        for (let c = 0; c < SCR_COLS; c++) {
            if (gy === 0 && r === 0) tiles[r][c] = T.BASALT_WALL;
            if (gy === GRID_H - 1 && r === SCR_ROWS - 1) tiles[r][c] = T.BASALT_WALL;
            if (gx === 0 && c === 0) tiles[r][c] = T.BASALT_WALL;
            if (gx === GRID_W - 1 && c === SCR_COLS - 1) tiles[r][c] = T.BASALT_WALL;
        }
    }

    const hasRoadH = (gy >= 1 && gy <= 5 && gx >= 1 && gx <= 5);
    const hasRoadV = (gx >= 1 && gx <= 5 && gy >= 0 && gy <= 5);
    if (hasRoadH) {
        for (let c = 0; c < SCR_COLS; c++) { tiles[5][c] = T.ROAD; tiles[6][c] = T.ROAD; }
    }
    if (hasRoadV) {
        for (let r = (gy === 0 ? 2 : 0); r < SCR_ROWS; r++) { tiles[r][9] = T.ROAD; tiles[r][10] = T.ROAD; }
    }

    if (region === 'dunes') {
        for (let r = 1; r < SCR_ROWS - 1; r++) {
            for (let c = 1; c < SCR_COLS - 1; c++) {
                if (gx === 0 && c === SCR_COLS - 2) tiles[r][c] = T.MIRAGE_BORDER;
                else if (gx === 6 && c === 1) tiles[r][c] = T.MIRAGE_BORDER;
                else if (gy === 6 && r === 1) tiles[r][c] = T.MIRAGE_BORDER;
                else if (rand() < 0.06 && r !== 5 && r !== 6 && c !== 9 && c !== 10) tiles[r][c] = T.BASALT_WALL;
            }
        }
    } else if (settlement) {
        if (settlement.hidden) {
            for (let r = 1; r < SCR_ROWS - 1; r++) {
                for (let c = 1; c < SCR_COLS - 1; c++) {
                    if (r === 1 || r === SCR_ROWS - 2 || c === 2 || c === SCR_COLS - 3) tiles[r][c] = T.BASALT_WALL;
                }
            }
            for (let c = 8; c <= 11; c++) { tiles[SCR_ROWS - 2][c] = T.ILLUSION_WALL; tiles[SCR_ROWS - 1][c] = T.GROUND; }
            tiles[3][10] = T.DOOR_TAVERN;
            tiles[5][6] = T.RUNIC_ALTAR;
        } else {
            tiles[3][7] = T.CHAIN_LINK; tiles[3][8] = T.ANCHOR_STONE; tiles[3][9] = T.CHAIN_LINK;
            const wallType = settlement.id === 'aethel' ? T.CITADEL_WALL : T.BASALT_WALL;
            for (let c = 3; c <= 7; c++) tiles[1][c] = wallType;
            for (let c = 12; c <= 16; c++) tiles[1][c] = wallType;
            tiles[2][3] = wallType; tiles[2][7] = wallType; tiles[2][12] = wallType; tiles[2][16] = wallType;
            tiles[2][11] = T.BOARD; tiles[3][14] = T.FUEL_DEPOT;
            tiles[2][5] = T.POSTER_WALL; tiles[2][14] = T.POSTER_WALL; tiles[8][4] = T.POSTER_WALL; tiles[8][15] = T.POSTER_WALL;

            if (settlement.id === 'aethel') { tiles[2][6] = T.DOOR_TAVERN; tiles[2][13] = T.DOOR_TAVERN; }
            else if (settlement.id === 'terminus') { tiles[2][13] = T.QUARRY_ENTRANCE; }
            else if (settlement.id === 'ashen' || settlement.id === 'aegis') { tiles[8][6] = T.RUNIC_ALTAR; }

            if (settlement.biome === 'lake') {
                for (let r = 8; r < 11; r++) for (let c = 1; c < 4; c++) tiles[r][c] = T.WATER;
            } else if (settlement.biome === 'swamp') {
                for (let r = 9; r < 11; r++) for (let c = 13; c < 18; c++) tiles[r][c] = T.SWAMP_TOXIC;
            }
        }
    } else {
        for (let r = 1; r < SCR_ROWS - 1; r++) {
            for (let c = 1; c < SCR_COLS - 1; c++) {
                if (tiles[r][c] !== T.GROUND) continue;
                if ((r <= 1 || r >= SCR_ROWS - 2) && (c >= 8 && c <= 11)) continue;
                if ((c <= 1 || c >= SCR_COLS - 2) && (r >= 4 && r <= 7)) continue;
                const roll = rand();
                if (region === 'mountain_ring') { if (roll < 0.24) tiles[r][c] = T.BASALT_WALL; }
                else if (region === 'swamp') { if (roll < 0.14) tiles[r][c] = T.SWAMP_TOXIC; else if (roll < 0.26) tiles[r][c] = T.TREE; }
                else if (region === 'crag') { if (roll < 0.20) tiles[r][c] = T.BASALT_WALL; }
                else { if (roll < 0.25) tiles[r][c] = T.TREE; else if (roll < 0.29) tiles[r][c] = T.FENCE; }
            }
        }
    }
    return { gx, gy, region, settlement, tiles, posters: existingPosters, killsHere: 0, cascaded: false };
}
// ============================================================================
// WORLD INITIALIZATION & CONVOY WAGONS
// ============================================================================
function startNewCampaign() {
    game.day = 1; game.dayClock = 8; game.sunsetAuditedToday = false;
    game.perceivedYear = 12000; game.objectiveDaysSkipped = 0;
    game.trueTimelineRevealed = false; game.mountainRotationWitnessed = false;
    game.founderBetrayalRevealed = false; game.epitaphDiscovered = false;
    game.blindSpotEntropy = 15;
    game.dossier = INITIAL_DOSSIER.map(d => ({ ...d }));

    const p = game.p;
    p.x = 104; p.y = 68; p.dir = 'down';
    p.hp = 100; p.maxHp = 100; p.stamina = 100; p.maxStamina = 100;
    p.hunger = 100; p.warmth = 100; p.tallies = 35; p.fuelCrates = 0;
    p.charges = 3; p.dossiers = 0; p.weaponIdx = 0; p.inWagon = null;
    p.outfitConcessionAvail = true; p.usingAltOutfit = false;
    p.isWendigoRebirth = false; p.wendigoKills = 0;
    p.fleshRunes = [0, 0, 0, 0, 0, 0]; p.foundationFireTimer = 0;
    p.storyDensity = 8; p.huntsmanCooldownDays = 0; p.scornTimer = 0;
    p.hasOrb = false; p.heat = 0; p.heatCheckpoint = 0;
    p.houseFavor = {}; p.focusActive = false;

    WEAPONS[1].unlocked = false; WEAPONS[2].unlocked = false;
    game.gx = 3; game.gy = 3;
    game.metTavernKeepDay1 = false; game.activeContract = null; game.completedContracts = 0;

    buildAllScreens(false);
    spawnWorldConvoyWagons();
    populateCurrentScreenEntities();

    game.mode = 'OVERWORLD';
    showBanner("DAY 1: HEAD TO THE WEAVE TAVERN [DOOR ABOVE]", 4.5);
}

function spawnWorldConvoyWagons() {
    game.wagons = [
        createWagon('crown', 3, 3, 210, 96, 0, true),
        createWagon('tanker', 3, 4, 160, 96, Math.PI, true),
        createWagon('grimsby', 4, 3, 150, 96, Math.PI, true),
        createWagon('grimsby', 4, 1, 160, 96, 0, false),
        createWagon('ocp', 2, 3, 170, 96, 0, true),
        createWagon('crown', 3, 2, 160, 96, Math.PI * 0.5, true),
        createWagon('tanker', 2, 4, 160, 96, 0, true)
    ];
}

function createWagon(kind, gx, gy, x, y, angle = 0, hasDriver = true) {
    const specs = {
        crown:   { name: 'CROWN FUEL CONVOY', sprite: 'wagon_crown', maxSpd: 118, accel: 165, turn: 2.9, hp: 140, cargoFuel: 2, cargoTallies: 35 },
        tanker:  { name: 'GLOOM-GLASS TANKER', sprite: 'wagon_tanker', maxSpd: 142, accel: 205, turn: 3.3, hp: 95, volatile: true, cargoFuel: 3, cargoTallies: 50 },
        grimsby: { name: 'GRIMSBY CHAIN-HAULER', sprite: 'wagon_grimsby', maxSpd: 90, accel: 140, turn: 2.3, hp: 310, heavy: true, cargoFuel: 1, cargoTallies: 25 },
        ocp:     { name: 'OCP PATROL CHARIOT', sprite: 'wagon_ocp', maxSpd: 150, accel: 220, turn: 3.5, hp: 130, hasBoltCaster: true, cargoFuel: 0, cargoTallies: 20 }
    };
    const sp = specs[kind];
    return { kind, spec: sp, gx, gy, x, y, vx: 0, vy: 0, speed: 0, angle, hp: sp.hp, maxHp: sp.hp, hasDriver, looted: false, shootCd: 0 };
}
function populateCurrentScreenEntities() {
    game.npcs = []; game.projectiles = []; game.bombs = []; game.pickups = [];
    const scr = game.screens[game.gy][game.gx];
    const s = scr.settlement;

    if (s) {
        if (s.hidden) {
            game.npcs.push({ id: 'epitaph_elder', name: 'Archivist Soren', role: 'epitaph', sprite: 'scribe', x: 160, y: 82, hp: 120, maxHp: 120, speed: 22, heat: 0, wanderTimer: 2, ang: 0 });
        } else {
            const rulerSpr = s.id === 'aethel' ? 'jess_nedaf' : 'noble';
            game.npcs.push({ id: s.id + '_master', name: s.ruler, role: 'master', settlement: s, sprite: rulerSpr, x: 152, y: 54, hp: 160, maxHp: 160, speed: 18, heat: 0, wanderTimer: 2, ang: 0 });
            if (s.id === 'aethel') game.npcs.push({ id: 'king_alaric', name: 'King Alaric I', role: 'alaric', settlement: s, sprite: 'king_alaric', x: 88, y: 54, hp: 200, maxHp: 200, speed: 12, heat: 0, wanderTimer: 3, ang: 0 });
            if (s.id === 'ashen') game.npcs.push({ id: 'flayed', name: 'Scribe Vael (Flayed Quill)', role: 'carver', settlement: s, sprite: 'scribe', x: 82, y: 140, hp: 90, maxHp: 90, speed: 15, heat: 0, wanderTimer: 3, ang: 0 });
            game.npcs.push({ id: 'scribe_' + s.id, name: 'House Scribe', role: 'scribe', sprite: 'scribe', x: 188, y: 68, hp: 50, maxHp: 50, speed: 26, heat: 0, wanderTimer: 1.5, ang: 0 });

            const gangNames = ['Fuel-Leech Fence', 'Echo-Walker Broker', 'Runic-Scab Poacher'];
            game.npcs.push({
                id: 'gang_' + s.id, name: gangNames[(game.gx + game.gy) % 3], role: 'gang', sprite: 'gang',
                x: 48, y: 154, hp: 65, maxHp: 65, speed: 34,
                heat: ((game.gx * 3 + game.gy * 5) % 7 === 0) ? 560 : 40,
                wanderTimer: 2, ang: 0
            });

            const guardCount = game.p.heat >= 250 ? 4 : 2;
            for (let i = 0; i < guardCount; i++) {
                game.npcs.push({
                    id: 'guard_' + i, name: s.id === 'aethel' ? 'OCP Enforcer' : 'House Guard',
                    role: 'guard', sprite: 'guard', x: 80 + i * 52, y: 112, hp: 85, maxHp: 85, speed: 54,
                    hasBolt: s.id === 'aethel' || game.p.heat >= 250, shootCd: 1.0, heat: 0, wanderTimer: 1.5, ang: 0
                });
            }
            if (game.p.heat >= 400 && !game.p.isWendigoRebirth) {
                for (let b = 0; b < 2; b++) {
                    game.npcs.push({
                        id: 'bailiff_' + b, name: 'Chancery Bailiff', role: 'bailiff', sprite: 'bailiff',
                        x: game.p.x + (b === 0 ? -22 : 22), y: game.p.y + 18, hp: 130, maxHp: 130, speed: 68,
                        supervising: true, hostile: game.p.heat >= 550, heat: 0, wanderTimer: 1, ang: 0
                    });
                }
                showBanner("400+ INFAMY: BAILIFFS SUPERVISING YOU!", 2.8);
            }
        }
    } else {
        if (scr.region !== 'dunes' && (game.gx + game.gy + game.day) % 4 === 0) {
            game.npcs.push({ id: 'the_shackle', name: 'The Shackle', role: 'shackle', sprite: 'shackle', x: 160, y: 96, hp: 9999, maxHp: 9999, speed: 18, invincible: true, ang: 0, wanderTimer: 4 });
        }
        const isNight = game.dayClock >= 42;
        const inMountains = (scr.region === 'mountain_ring' || scr.region === 'mountain_hidden');
        const isEndGame = (game.p.storyDensity >= 120 || game.p.isWendigoRebirth || game.blindSpotEntropy >= 75);
        const wendigoCount = (inMountains || isEndGame) ? (isNight ? 2 : 1) : (isNight && Math.random() < 0.02 ? 1 : 0);
        for (let w = 0; w < wendigoCount; w++) {
            game.npcs.push({
                id: 'wendigo_' + w, name: 'Feral Wendigo', role: 'wendigo', sprite: 'wendigo',
                x: 50 + ((w * 97 + game.gx * 31) % 210), y: 40 + ((w * 67 + game.gy * 29) % 110),
                hp: 65 + Math.floor(game.p.storyDensity * 0.6), maxHp: 65 + Math.floor(game.p.storyDensity * 0.6),
                speed: 62, hostile: !game.p.isWendigoRebirth, ang: 0, wanderTimer: 1
            });
        }
        const deepWild = !s && !isAdjacentToSettlement(game.gx, game.gy);
        const lostDossierActor = game.dossier.find(d => d.status === 'LOST');
        if ((deepWild && Math.random() < 0.01) || (scr.cascaded && Math.random() < 0.45) || (deepWild && lostDossierActor && Math.random() < 0.22)) {
            const label = lostDossierActor ? lostDossierActor.name : 'Lost Guild Explorer';
            game.npcs.push({ id: 'lost_rescue', name: label, dossierRef: lostDossierActor || null, role: 'lost', sprite: 'lost_npc', x: 136, y: 124, hp: 50, maxHp: 50, speed: 12, ang: 0, wanderTimer: 2 });
        }
        const c = game.activeContract;
        if (c && !c.hasItem && c.targetGx === game.gx && c.targetGy === game.gy) {
            game.pickups.push({ x: 164, y: 98, kind: 'contract_item', label: c.itemName });
        }
        if (c && scr.region !== 'dunes') {
            game.npcs.push({ id: 'contract_hunter', name: 'Shadow Rival (Contract Hunter)', role: 'contract_hunter', sprite: 'hunter_rival', x: 44, y: 44, hp: 95, maxHp: 95, speed: 66, hostile: c.hasItem, ang: 0, wanderTimer: 1 });
        }
        if (Math.random() < 0.65) {
            game.pickups.push({ x: 68 + Math.floor(Math.random() * 180), y: 44 + Math.floor(Math.random() * 100), kind: scr.region === 'dunes' ? 'dune_relic' : 'tally', val: scr.region === 'dunes' ? 45 : 12 });
        }
    }
}
