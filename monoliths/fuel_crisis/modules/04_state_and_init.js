// ============================================================================
// CORE GAME STATE
// ============================================================================
const game = {
    mode: 'TITLE', // 'TITLE' | 'HORDE' | 'LEVELUP' | 'HIGHWAY' | 'TRANSITION_BANNER' | 'VICTORY' | 'GAMEOVER'
    paused: false,
    selectedChar: 0,
    selectedDraftIdx: 0,
    stage: 1,
    stageTimer: STAGE_DURATION,
    bossSpawned: false,
    midEliteSpawned: false,
    churnBreach: false,
    aegisUnlocked: false,
    fuelRunResult: 'PENDING',
    fuelIntegrityLeft: 0,
    bonusHighwayXp: 0,
    kills: 0,
    time: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    transBanner: null,

    p: {
        x: 900, y: 900, fx: 1, fy: 0,
        baseMaxHp: 105, hp: 105, maxHp: 105,
        shield: 0, maxShield: 0,
        xp: 0, nextXp: 18, level: 1,
        invuln: 0, foundationFire: 0, carvedCount: 0,
        weapons: {}, passives: {}, bindrunes: []
    },

    enemies: [], phantoms: [], projectiles: [], slashes: [],
    pools: [], beams: [], lightnings: [], shockwaves: [],
    gems: [], chests: [], floats: [], particles: [],
    spawnTimer: 0,

    draftType: 'PASSIVE', draftSite: '', draftOptions: [],

    hw: {
        timer: HIGHWAY_DURATION, cartX: 160, cartY: 186, speed: 145,
        boostTimer: 0, roadScroll: 0, volatility: 0, invuln: 0,
        hazards: [], pickups: [], spawnCd: 0.7, pickupCd: 0.85
    }
};

// ============================================================================
// INPUT HANDLING (KEYBOARD, MOUSE, TOUCH)
// ============================================================================
const keys = {};
const pressed = {};

function setKey(code, down) {
    if (down && !keys[code]) pressed[code] = true;
    keys[code] = down;
    if (down) sfx.init();
}

window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    setKey(e.code, true);
});
window.addEventListener('keyup', (e) => setKey(e.code, false));

document.querySelectorAll('[data-key]').forEach(btn => {
    const code = btn.getAttribute('data-key');
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); setKey(code, true); }, { passive: false });
    btn.addEventListener('touchend', (e) => { setKey(code, false); }, { passive: false });
    btn.addEventListener('mousedown', () => setKey(code, true));
    btn.addEventListener('mouseup', () => setKey(code, false));
});

document.getElementById('btnPause').addEventListener('click', () => { sfx.init(); togglePause(); });
document.getElementById('btnAudio').addEventListener('click', (e) => {
    sfx.init(); sfx.enabled = !sfx.enabled;
    e.currentTarget.classList.toggle('on', sfx.enabled);
    e.currentTarget.textContent = sfx.enabled ? '♪ AUDIO [M]' : '♪ MUTE [M]';
});
document.getElementById('btnHelp').addEventListener('click', () => {
    document.getElementById('guideModal').classList.toggle('hidden');
});
document.getElementById('btnCloseGuide').addEventListener('click', () => {
    document.getElementById('guideModal').classList.add('hidden');
});

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

canvas.addEventListener('mousemove', (e) => {
    if (game.mode !== 'LEVELUP') return;
    const r = canvas.getBoundingClientRect();
    const cy = ((e.clientY - r.top) / r.height) * H;
    for (let i = 0; i < game.draftOptions.length; i++) {
        const by = 62 + i * 52;
        if (cy >= by && cy <= by + 46) game.selectedDraftIdx = i;
    }
});

canvas.addEventListener('click', (e) => {
    sfx.init();
    const r = canvas.getBoundingClientRect();
    const cx = ((e.clientX - r.left) / r.width) * W;
    const cy = ((e.clientY - r.top) / r.height) * H;

    if (game.mode === 'TITLE') {
        if (cy >= 72 && cy <= 188) {
            if (cx >= 12 && cx <= 108) { game.selectedChar = 0; startRun(); }
            else if (cx >= 112 && cx <= 208) { game.selectedChar = 1; startRun(); }
            else if (cx >= 212 && cx <= 308) { game.selectedChar = 2; startRun(); }
        } else if (cy > 188) startRun();
        return;
    }
    if (game.mode === 'LEVELUP') {
        for (let i = 0; i < game.draftOptions.length; i++) {
            const by = 62 + i * 52;
            if (cx >= 18 && cx <= W - 18 && cy >= by && cy <= by + 46) { applyDraftChoice(i); return; }
        }
        return;
    }
    if (game.mode === 'TRANSITION_BANNER' && game.transBanner && game.transBanner.allowSkip) {
        const fn = game.transBanner.onDone; game.transBanner = null; fn(); return;
    }
    if (game.mode === 'VICTORY' || game.mode === 'GAMEOVER') game.mode = 'TITLE';
});

function togglePause() {
    if (game.mode === 'HORDE' || game.mode === 'HIGHWAY') {
        game.paused = !game.paused;
        document.getElementById('btnPause').classList.toggle('on', game.paused);
    }
}
// ============================================================================
// RUN & STAGE INITIALIZATION
// ============================================================================
function startRun() {
    const ch = CHARACTERS[game.selectedChar];
    game.stage = 1; game.churnBreach = false; game.aegisUnlocked = false;
    game.fuelRunResult = 'PENDING'; game.fuelIntegrityLeft = 0;
    game.bonusHighwayXp = 0; game.kills = 0; game.paused = false;

    const p = game.p;
    p.x = ARENA_SIZE / 2; p.y = ARENA_SIZE / 2 + 48;
    p.fx = 1; p.fy = 0;
    p.baseMaxHp = ch.hp; p.maxHp = ch.hp; p.hp = ch.hp;
    p.maxShield = ch.shield; p.shield = ch.shield;
    p.xp = 0; p.nextXp = 16; p.level = 1;
    p.invuln = 0; p.foundationFire = 0; p.carvedCount = 0;
    p.weapons = {}; p.passives = {}; p.bindrunes = [];
    p.weapons[ch.startWeapon] = { lv: 1, evolved: false, cd: 0.15 };

    initHordeStage(1);
}

function recalcPlayerMaxStats() {
    const p = game.p;
    const tetherLv = p.passives.tether || 0;
    const gloomLv = p.passives.gloom || 0;
    const ch = CHARACTERS[game.selectedChar];

    const newMaxHp = Math.round(p.baseMaxHp * (1 + tetherLv * 0.20));
    if (newMaxHp > p.maxHp) p.hp += (newMaxHp - p.maxHp);
    p.maxHp = newMaxHp;

    let baseShieldCap = ch.shield + gloomLv * 15;
    if (game.aegisUnlocked) {
        const integrityBonus = 1.0 + 0.5 * (game.fuelIntegrityLeft / 100);
        baseShieldCap += Math.round(p.maxHp * integrityBonus);
    }
    p.maxShield = baseShieldCap;
    if (p.shield > p.maxShield) p.shield = p.maxShield;
}

function initHordeStage(stageNum) {
    game.stage = stageNum; game.mode = 'HORDE'; game.stageTimer = STAGE_DURATION;
    game.bossSpawned = false; game.midEliteSpawned = false;
    game.enemies = []; game.phantoms = []; game.projectiles = [];
    game.slashes = []; game.pools = []; game.beams = [];
    game.lightnings = []; game.shockwaves = []; game.gems = [];
    game.chests = []; game.floats = []; game.particles = [];
    game.spawnTimer = 0.4;

    const p = game.p;
    p.x = ARENA_SIZE / 2; p.y = ARENA_SIZE / 2 + 52;
    if (stageNum === 2 && game.bonusHighwayXp > 0) { p.xp += game.bonusHighwayXp; game.bonusHighwayXp = 0; }

    if (stageNum === 1) {
        recalcPlayerMaxStats();
        showBanner("STAGE 1: SHADOWFEN — THE IRON RETORT (SURVIVE 2:30)", 4.0);
    } else if (game.churnBreach) {
        game.aegisUnlocked = false; p.shield = 0; recalcPlayerMaxStats(); p.shield = 0;
        showBanner("CHURN BREACH! ZERO OVERSHIELD + AGGRESSIVE HORDE (+65% SPAWNS)!", 4.8);
        for (let i = 0; i < 4; i++) spawnEnemy(i % 2 === 0 ? 'vampire' : 'berzerker', true);
    } else {
        game.aegisUnlocked = true; recalcPlayerMaxStats();
        p.shield = p.maxShield; p.foundationFire = Math.max(p.foundationFire, 15.0);
        showBanner(`ANCHOR-STONE AEGIS! +${p.shield} RUNIC OVERSHIELD & 15s FOUNDATION FIRE!`, 4.8);
    }
}

function startHighwayTransition() {
    game.mode = 'HIGHWAY';
    const hw = game.hw;
    hw.timer = HIGHWAY_DURATION; hw.cartX = W / 2; hw.cartY = 186;
    hw.speed = 148; hw.boostTimer = 0; hw.roadScroll = 0;
    hw.volatility = 0; hw.invuln = 0;
    hw.hazards = []; hw.pickups = []; hw.spawnCd = 0.72; hw.pickupCd = 0.85;
    showBanner("THE KING'S CHAIN HIGHWAY — DELIVER FUEL TO WORLD'S END GATE!", 4.0);
}

// ============================================================================
// LORE-ACCURATE PASSIVE & CHARACTER STAT HELPERS
// ============================================================================
function getMoveSpeed() {
    const ch = CHARACTERS[game.selectedChar];
    const silkLv = game.p.passives.silk || 0;
    const fireMult = game.p.foundationFire > 0 ? 1.50 : 1.0;
    return ch.speed * (1 + silkLv * 0.15) * fireMult;
}
function getDodgeChance() { return Math.min(0.45, (game.p.passives.silk || 0) * 0.08); }
function getCooldownMult() {
    const ch = CHARACTERS[game.selectedChar];
    const crowLv = game.p.passives.crow || 0;
    const baseCd = Math.max(0.35, 1.0 - ch.cdBonus - crowLv * 0.10);
    return game.p.foundationFire > 0 ? baseCd / 3.0 : baseCd;
}
function getProjSpeedMult() { return 1.0 + (game.p.passives.crow || 0) * 0.15; }
function getDamageMult() { return 1.0 + (game.p.passives.vitae || 0) * 0.12; }
function getRegenPerSec() { return (game.p.passives.vitae || 0) * 1.2; }
function getAreaMult() { return 1.0 + (game.p.passives.gloom || 0) * 0.20; }
function getKnockbackMult() { return 1.0 + (game.p.passives.tether || 0) * 0.15; }
function getArmor() { return (game.p.passives.tether || 0) * 1.5; }
function getMagnetRadius() {
    const ch = CHARACTERS[game.selectedChar];
    return 46 * ch.magBonus * (1.0 + (game.p.passives.palecap || 0) * 0.25);
}
function getXpGainMult() { return 1.0 + (game.p.passives.palecap || 0) * 0.10; }
function getCartVolatilityReduction() { return Math.min(0.80, (game.p.passives.palecap || 0) * 0.25); }