// ============================================================================
// 3 PLAYABLE CHARACTERS, 6 WEAPONS (LV 1–8) & 6 LORE PASSIVES (LV 1–5)
// ============================================================================
const CHARACTERS = [
    {
        id: 'nedaf', name: 'DIR. JESS NEDAF', title: 'OCP Director',
        sprite: 'hero_nedaf', startWeapon: 'bolt',
        perk: '-10% Weapon Cooldown',
        hp: 105, shield: 0, speed: 74, cdBonus: 0.10, magBonus: 1.0, col: PAL.CYAN
    },
    {
        id: 'kloues', name: 'KLOUES ARTFLARE', title: 'Aegis Rest',
        sprite: 'hero_kloues', startWeapon: 'cleaver',
        perk: '+25 HP & +25 Runic Aegis',
        hp: 130, shield: 25, speed: 70, cdBonus: 0.0, magBonus: 1.0, col: PAL.GOLD
    },
    {
        id: 'corvus', name: 'CORVUS CROW', title: 'The Rookery',
        sprite: 'hero_corvus', startWeapon: 'daggers',
        perk: '+20% Move & +35% Magnet',
        hp: 95, shield: 0, speed: 88, cdBonus: 0.0, magBonus: 1.35, col: PAL.PURPLE
    }
];

const WEAPON_DEFS = {
    bolt: {
        id: 'bolt', name: 'BOLT-CASTER', icon: 'B', col: PAL.CYAN,
        evoWith: 'crow', evoName: "THE HOUND'S BRAND",
        desc: 'Rapid bolts at nearest foe.',
        evoDesc: 'Silver inquisitor bolts chain lightning & bleed!'
    },
    cleaver: {
        id: 'cleaver', name: 'GREAT-CLEAVER', icon: 'C', col: PAL.GOLD,
        evoWith: 'tether', evoName: 'THE FRACTAL BLADE',
        desc: 'Heavy horizontal cleaving arcs.',
        evoDesc: '360° void slashes spawn allied phantoms on kill!'
    },
    daggers: {
        id: 'daggers', name: 'BLINK DAGGERS', icon: 'D', col: PAL.PURPLE,
        evoWith: 'silk', evoName: 'THE PALE VERDICT',
        desc: 'Fires fan of daggers in facing dir.',
        evoDesc: 'Homing death-mark blades with critical executes!'
    },
    orbitals: {
        id: 'orbitals', name: 'BASALT TABLETS', icon: 'O', col: PAL.GRAY_LT,
        evoWith: 'vitae', evoName: 'THE CHARNEL SEAL',
        desc: 'Orbiting House Ashen runic stones.',
        evoDesc: 'Freezing frost-ward ring + high-speed outer blades!'
    },
    siphon: {
        id: 'siphon', name: 'SIPHON-VINE FLASKS', icon: 'S', col: PAL.FUEL,
        evoWith: 'palecap', evoName: 'THE WHISPERING NOOSE',
        desc: 'Lobs toxic cold-resin puddles.',
        evoDesc: 'Grave-ash vortexes pull foes inward & melt them!'
    },
    photonic: {
        id: 'photonic', name: 'PHOTONIC BEAM', icon: 'P', col: PAL.AMBER,
        evoWith: 'gloom', evoName: 'SUNLIT COURT',
        desc: 'Sky-strikes on high-HP targets.',
        evoDesc: 'Sweeping solar lances leave burning ground!'
    }
};

const PASSIVE_DEFS = {
    silk: {
        id: 'silk', name: 'KINETIC-SILK WEAVE', rune: 'ᚲ', house: 'House Dusken', icon: 'K', col: PAL.PURPLE,
        pairs: 'Blink Daggers',
        desc: '+15% Move Spd & +8% Dodge/rk. [Pairs: Blink Daggers]'
    },
    tether: {
        id: 'tether', name: 'GRIMSBY TETHER-IRON', rune: 'ᛏ', house: 'House Grim', icon: 'T', col: PAL.GOLD,
        pairs: 'Great-Cleaver',
        desc: '+20% Max HP & +15% Knockback/Armor. [Pairs: Cleaver]'
    },
    gloom: {
        id: 'gloom', name: 'GLOOM-GLASS LENS', rune: 'ᚷ', house: 'House Gloom', icon: 'G', col: PAL.CYAN,
        pairs: 'Photonic Beam',
        desc: '+20% Area & +15 Max Overshield/rk. [Pairs: Photonic]'
    },
    crow: {
        id: 'crow', name: "CROW'S WATCH FEATHER", rune: 'ᛉ', house: 'Crow Force', icon: 'W', col: PAL.AEGIS,
        pairs: 'Bolt-Caster',
        desc: '-10% Cooldown, +15% Proj Spd & Crow Pet! [Pairs: Bolt]'
    },
    palecap: {
        id: 'palecap', name: 'PALE-CAP STABILIZER', rune: 'ᛇ', house: 'House Bleak', icon: 'M', col: PAL.FUEL,
        pairs: 'Siphon-Vine',
        desc: '+25% Magnet, +10% XP, -25% Cart Volatility! [Pairs: Vine]'
    },
    vitae: {
        id: 'vitae', name: 'ROYAL VAMPIRE VITAE', rune: 'ᚠ', house: 'House Aethel', icon: 'V', col: PAL.RED,
        pairs: 'Basalt Tablets',
        desc: '+1.2 HP/s Regen & +12% Damage/rk. [Pairs: Tablets]'
    }
};
