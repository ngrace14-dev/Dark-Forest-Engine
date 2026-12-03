// ============================================================================
// Dark Forest Engine - Procedural 8-Bit Armor & Weapon Pixel Sprite Generator
// File: src/systems/armor_generator.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const GEAR_MATERIAL_PALETTES = Object.freeze({
    LEATHER_TUNIC: { O: '#09090b', A: '#6b4423', B: '#9a6b3e', C: '#d4a373' },
    KINETIC_SILK: { O: '#09090b', A: '#312e81', B: '#6366f1', C: '#a5b4fc' },
    IRONBARK_PLATE: { O: '#09090b', A: '#334155', B: '#64748b', C: '#cbd5e1' },
    GRIMSBY_RUNIC: { O: '#09090b', A: '#1e293b', B: '#475569', C: '#38bdf8' },
    BLEAK_TITAN: { O: '#09090b', A: '#3f3f46', B: '#a1a1aa', C: '#fde68a' },
    RUSTY_BLADE: { O: '#09090b', A: '#78350f', B: '#94a3b8', C: '#e2e8f0' },
    IRONWOOD_SPEAR: { O: '#09090b', A: '#451a03', B: '#94a3b8', C: '#f8fafc' },
    COLD_RESIN_BLADE: { O: '#09090b', A: '#1e3a8a', B: '#38bdf8', C: '#bae6fd' },
    ANCHOR_BREAKER: { O: '#09090b', A: '#27272a', B: '#71717a', C: '#fbbf24' },
    CROSSBOW: { O: '#09090b', A: '#451a03', B: '#78350f', C: '#cbd5e1' }
});

const ARMOR_TORSO_TEMPLATES = Object.freeze({
    TUNIC: {
        S: [
            '................', '................', '................', '................',
            '................', '................', '...OOBBBBBBOO...', '..OOBBCCCCBBOO..',
            '..OABBBBBBBBAO..', '...OAAAAAAAOO...', '...OAAAAAAAOO...', '....OAAAAAO.....',
            '................', '................', '................', '................'
        ],
        N: [
            '................', '................', '................', '................',
            '................', '................', '...OOBBBBBBOO...', '..OOBBBBBBBBOO..',
            '..OAAAAAAAAAO...', '...OAAAAAAAOO...', '...OAAAAAAAOO...', '....OAAAAAO.....',
            '................', '................', '................', '................'
        ],
        E: [
            '................', '................', '................', '................',
            '................', '................', '....OBBBBBOO....', '....OBCCCCBO....',
            '....OAAAAABO....', '....OAAAAAAO....', '....OAAAAAAO....', '.....OAAAAO.....',
            '................', '................', '................', '................'
        ],
        W: [
            '................', '................', '................', '................',
            '................', '................', '....OOBBBBBO....', '....OBCCCCBO....',
            '....OBAAAAAO....', '....OAAAAAAO....', '....OAAAAAAO....', '.....OAAAAO.....',
            '................', '................', '................', '................'
        ]
    },
    PLATE: {
        S: [
            '................', '................', '................', '................',
            '................', '................', '..OOCCCCCCCCOO..', '.OOCCBBBBBBCCOO.',
            '.OABBBBBBBBBBAO.', '..OAAACCCCAAAO..', '..OAAAAAAAAAO...', '...OOAAAAAOAO...',
            '................', '................', '................', '................'
        ],
        N: [
            '................', '................', '................', '................',
            '................', '................', '..OOCCCCCCCCOO..', '.OOCCBBBBBBCCOO.',
            '.OABBBBBBBBBBAO.', '..OAAAAAAAAAO...', '..OAAAAAAAAAO...', '...OOAAAAAOAO...',
            '................', '................', '................', '................'
        ],
        E: [
            '................', '................', '................', '................',
            '................', '................', '...OOCCCCCCOO...', '...OCCBBBBCCO...',
            '...OABBBBBBAO...', '....OAAACAAO....', '....OAAAAAAO....', '.....OAAAAO.....',
            '................', '................', '................', '................'
        ],
        W: [
            '................', '................', '................', '................',
            '................', '................', '...OOCCCCCCOO...', '...OCCBBBBCCO...',
            '...OABBBBBBAO...', '....OCAAAAAO....', '....OAAAAAAO....', '.....OAAAAO.....',
            '................', '................', '................', '................'
        ]
    }
});

const Z16 = '................';
const padTop = (rows, topPad) => Array(topPad).fill(Z16).concat(rows).concat(Array(Math.max(0, 16 - topPad - rows.length)).fill(Z16)).slice(0, 16);

const WEAPON_TEMPLATES = Object.freeze({
    BLADE: {
        S_IDLE:   padTop(['.............O..','............OBO.','...........OBCO.','..........OAO...'], 7),
        S_ATTACK: padTop(['......O.........','.....OBO........','....OBBCO.......','....OBCCO.......','.....OCO........','......O.........'], 9),
        N_IDLE:   padTop(['.....O..........','....OBO.........','....OBO.........','.....OAO........'], 3),
        N_ATTACK: padTop(['......O.........','.....OBO........','....OBCCO.......','....OBCCO.......','.....OAO........','......O.........'], 0),
        E_IDLE:   padTop(['...........OOOO.','..........OABCCO','...........OOOO.'], 6),
        E_ATTACK: padTop(['...........OOOOO','..........OABCCC','...........OOOOO'], 6),
        W_IDLE:   padTop(['.OOOO...........','OCCBAO..........','.OOOO...........'], 6),
        W_ATTACK: padTop(['OOOOO...........','CCCBAO..........','OOOOO...........'], 6)
    },
    CLUB: {
        S_IDLE:   padTop(['............OO..','...........OBBO.','..........OAO...'], 7),
        S_ATTACK: padTop(['.....O..........','....OAO.........','...OBBBO........','...OBCCO........','....OOO.........'], 9),
        N_IDLE:   padTop(['....OOO.........','...OBBBO........','....OAO.........','.....O..........'], 1),
        N_ATTACK: padTop(['...OOO..........','..OBCCO.........','..OBBBO.........','...OAO..........','....O...........'], 0),
        E_IDLE:   padTop(['...........OOO..','..........OAABBO','...........OOO..'], 6),
        E_ATTACK: padTop(['...........OOOO.','..........OAABCC','...........OOOO.'], 6),
        W_IDLE:   padTop(['..OOO...........','OBBAAO..........','..OOO...........'], 6),
        W_ATTACK: padTop(['.OOOO...........','CCBAAO..........','.OOOO...........'], 6)
    },
    CROSSBOW: {
        S_IDLE:   padTop(['..OOCCCCOO......','...OAAAAO.......','....OOOO........'], 8),
        S_ATTACK: padTop(['..OOCCCCOO......','...OAAAAO.......','....OBBO........','.....OO.........'], 8),
        N_IDLE:   padTop(['....OOOO........','...OAAAAO.......','..OOCCCCOO......'], 0),
        N_ATTACK: padTop(['.....OO.........','....OBBO........','...OAAAAO.......','..OOCCCCOO......'], 0),
        E_IDLE:   padTop(['...........OO...','..........OCAO..','.........OAAACO.','..........OCAO..','...........OO...'], 5),
        E_ATTACK: padTop(['...........OO...','..........OCAO..','.........OAAACOO','..........OCAO..','...........OO...'], 5),
        W_IDLE:   padTop(['...OO...........','..OACO..........','.OCAAAO.........','..OACO..........','...OO...........'], 5),
        W_ATTACK: padTop(['...OO...........','..OACO..........','OOCAAAO.........','..OACO..........','...OO...........'], 5)
    }
});

export const ProceduralGearSpriteGenerator = {
    resolveItemProfile(itemOrId) {
        const id = typeof itemOrId === 'string' ? itemOrId : (itemOrId?.id || 'unknown');
        const slot = (typeof itemOrId === 'object' && itemOrId?.slot)
            ? itemOrId.slot
            : (/coat|tunic|plate|cuirass|armor|silk|leather/i.test(id) ? 'armor' : 'weapon');
        const name = (typeof itemOrId === 'object' && itemOrId?.name) ? itemOrId.name : id;
        const text = `${id} ${name} ${itemOrId?.material || ''}`.toLowerCase();

        if (slot === 'armor') {
            const isPlate = /plate|cuirass|titan|ironbark_plate|heavy/.test(text);
            let paletteKey = 'LEATHER_TUNIC';
            if (/kinetic|silk/.test(text)) paletteKey = 'KINETIC_SILK';
            else if (/grimsby|runic/.test(text)) paletteKey = 'GRIMSBY_RUNIC';
            else if (/titan|bleak/.test(text)) paletteKey = 'BLEAK_TITAN';
            else if (/ironbark|plate|iron/.test(text)) paletteKey = 'IRONBARK_PLATE';
            return { id, slot: 'armor', shape: isPlate ? 'PLATE' : 'TUNIC', palette: itemOrId?.palette || GEAR_MATERIAL_PALETTES[paletteKey] };
        }

        let shape = 'BLADE';
        if (/crossbow|bow|bolt|sling/.test(text)) shape = 'CROSSBOW';
        else if (/club|mace|breaker|hammer|staff/.test(text)) shape = 'CLUB';

        let paletteKey = 'RUSTY_BLADE';
        if (/spear|ironwood/.test(text)) paletteKey = 'IRONWOOD_SPEAR';
        else if (/cold|resin|siphon|widow/.test(text)) paletteKey = 'COLD_RESIN_BLADE';
        else if (/anchor|breaker|club/.test(text)) paletteKey = 'ANCHOR_BREAKER';
        else if (/crossbow|bow/.test(text)) paletteKey = 'CROSSBOW';

        return { id, slot: 'weapon', shape, palette: itemOrId?.palette || GEAR_MATERIAL_PALETTES[paletteKey] };
    },

    generateGearSprite(itemOrId, dir = 'S', action = 'IDLE') {
        if (!itemOrId) return null;
        const prof = this.resolveItemProfile(itemOrId);
        const d = ['N', 'S', 'E', 'W'].includes(String(dir).toUpperCase()) ? String(dir).toUpperCase() : 'S';
        const isAtk = String(action || '').toUpperCase().startsWith('ATTACK');

        if (prof.slot === 'armor') {
            const tpl = ARMOR_TORSO_TEMPLATES[prof.shape] || ARMOR_TORSO_TEMPLATES.TUNIC;
            return {
                id: `EQUIP_ARMOR_${prof.id}_${d}`,
                slot: 'armor',
                grid: tpl[d] || tpl.S,
                palette: prof.palette
            };
        }

        const tpl = WEAPON_TEMPLATES[prof.shape] || WEAPON_TEMPLATES.BLADE;
        const key = `${d}_${isAtk ? 'ATTACK' : 'IDLE'}`;
        return {
            id: `EQUIP_WEAPON_${prof.id}_${key}`,
            slot: 'weapon',
            grid: tpl[key] || tpl.S_IDLE,
            palette: prof.palette
        };
    },

    generateProceduralGearItem({ slot = 'armor', material = 'IRONBARK_PLATE', tier = 1, seed = 1 } = {}) {
        const isArmor = slot === 'armor';
        const matKey = GEAR_MATERIAL_PALETTES[material] ? material : (isArmor ? 'IRONBARK_PLATE' : 'RUSTY_BLADE');
        const id = `proc_${slot}_${matKey.toLowerCase()}_t${tier}_${seed}`;
        const label = matKey.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        const item = {
            id,
            slot,
            material: matKey,
            tier,
            name: `Forged ${label} (T${tier})`,
            desc: isArmor ? `+${2 + tier * 2} Armor Overlay` : `+${1 + tier * 2} Weapon Overlay`,
            bonuses: isArmor ? { meleeDef: tier + 1, maxHp: tier * 6 } : { meleeAtt: tier + 1 }
        };
        item.spritePreview = this.generateGearSprite(item, 'S', 'IDLE');
        return item;
    }
};

rootScope.ProceduralGearSpriteGenerator = ProceduralGearSpriteGenerator;
export default ProceduralGearSpriteGenerator;


