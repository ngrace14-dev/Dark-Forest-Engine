// ============================================================================
// Dark Forest Engine - 1986 NES Zelda PPU Palette & Composite Tile Compositor
// File: src/core/nes_zelda_palette.js
// ============================================================================

export const NES_PALETTE = Object.freeze({
    BLACK: '#000000',
    DEEP_VOID: '#080810',
    FOREST_DARK: '#14240C',
    TURF_OLIVE: '#38541C',
    LEAF_DARK: '#005000',
    LEAF_MID: '#007800',
    LEAF_BRIGHT: '#00A800',
    PATH_OCHRE: '#B88848',
    PATH_SAND: '#D8B070',
    COBBLE_DARK: '#484858',
    COBBLE_MID: '#6C6C7C',
    COBBLE_LIGHT: '#9C9CAC',
    STONE_DARK: '#2C2C38',
    STONE_MID: '#646474',
    STONE_LIGHT: '#A8A8B8',
    PEAT_DARK: '#581800',
    PEAT_MID: '#8C2C08',
    PEAT_LIGHT: '#C84C0C',
    COPPER_MID: '#007868',
    COPPER_BRIGHT: '#28C8B0',
    WATER_DEEP: '#0038A8',
    WATER_BLUE: '#0058F8',
    WATER_WAVE: '#3CBCFC',
    MONOLITH_CYAN: '#00F0FF',
    TORCH_GOLD: '#F8B800',
    CRIMSON: '#D82800',
    VOID_PLUM: '#5828A8'
});

export const NES_ZONE_PALETTES = Object.freeze({
    CAPITAL: {
        id: 'CAPITAL',
        label: 'NES PPU: OBSIDIAN CITADEL',
        turf: '#1C2418',
        road: '#545464',
        roadFleck: '#78788C',
        wallBody: '#383846',
        wallTop: '#78788C',
        wallMortar: '#181822',
        treeBase: '#004810',
        treeTop: '#007820'
    },
    THORNVALE: {
        id: 'THORNVALE',
        label: 'NES PPU: BRIAR-STONE GROVE',
        turf: '#182814',
        road: '#645840',
        roadFleck: '#8C7C5C',
        wallBody: '#344830',
        wallTop: '#588848',
        wallMortar: '#142014',
        treeBase: '#005000',
        treeTop: '#008818'
    },
    IRON_RETORT: {
        id: 'IRON_RETORT',
        label: 'NES PPU: COPPER ALEMBIC WARD',
        turf: '#1C2024',
        road: '#4C505C',
        roadFleck: '#747C8C',
        wallBody: '#383C48',
        wallTop: '#28B8A0',
        wallMortar: '#141820',
        treeBase: '#004820',
        treeTop: '#007838'
    },
    MIRES_EDGE: {
        id: 'MIRES_EDGE',
        label: 'NES PPU: PEAT-BRICK MARSH',
        turf: '#243414',
        road: '#886838',
        roadFleck: '#B89050',
        wallBody: '#8C2C08',
        wallTop: '#C84C0C',
        wallMortar: '#481400',
        treeBase: '#004808',
        treeTop: '#007C18'
    },
    QUARRY: {
        id: 'QUARRY',
        label: 'NES PPU: DUNGEON QUARRY (LVL-1)',
        turf: '#101424',
        road: '#242C44',
        roadFleck: '#3C486C',
        wallBody: '#183878',
        wallTop: '#3C70C8',
        wallMortar: '#081028',
        treeBase: '#182850',
        treeTop: '#284888'
    },
    RUIN: {
        id: 'RUIN',
        label: 'NES PPU: ASH & SHATTERED VOID',
        turf: '#201418',
        road: '#3C282C',
        roadFleck: '#64383C',
        wallBody: '#381C24',
        wallTop: '#882838',
        wallMortar: '#14080C',
        treeBase: '#301418',
        treeTop: '#582028'
    },
    WILDERNESS: {
        id: 'WILDERNESS',
        label: 'NES PPU: OVERWORLD HYRULE-MIST',
        turf: '#283E16',
        road: '#B88848',
        roadFleck: '#D8B070',
        wallBody: '#545464',
        wallTop: '#9898A8',
        wallMortar: '#1C1C24',
        treeBase: '#005000',
        treeTop: '#009018'
    }
});

export function getNesZonePalette(ltm) {
    if (!ltm) return NES_ZONE_PALETTES.WILDERNESS;
    if (ltm.isVillageDestroyed || ltm.isCapitalDestroyed) return NES_ZONE_PALETTES.RUIN;
    if (ltm.isPrisonQuarry) return NES_ZONE_PALETTES.QUARRY;
    if (ltm.isMiresEdgeVillage) return NES_ZONE_PALETTES.MIRES_EDGE;
    if (ltm.isIronRetortVillage) return NES_ZONE_PALETTES.IRON_RETORT;
    if (ltm.isThornvaleVillage) return NES_ZONE_PALETTES.THORNVALE;
    if (ltm.isCapitalMetropolis || ltm.settlementId === 0) return NES_ZONE_PALETTES.CAPITAL;
    if (ltm.settlementId !== null && ltm.settlementId !== undefined) return NES_ZONE_PALETTES.THORNVALE;
    return NES_ZONE_PALETTES.WILDERNESS;
}

export function renderNesBrickWallSvg(x, y, s, pal, mask = 0, dim = 1.0, isPeat = false, isCopper = false) {
    const body = isPeat ? '#8C2C08' : (isCopper ? '#383C48' : (pal?.wallBody || '#545464'));
    const topCol = isPeat ? '#C84C0C' : (isCopper ? '#28C8B0' : (pal?.wallTop || '#9898A8'));
    const mortar = isPeat ? '#481400' : (pal?.wallMortar || '#181822');
    const h = Math.floor(s / 4);
    const topBevel = !(mask & 1) ? `<rect x="${x}" y="${y}" width="${s}" height="4" fill="${topCol}" opacity="${dim}"/>` : '';
    const botEdge = !(mask & 4) ? `<rect x="${x}" y="${y + s - 2}" width="${s}" height="2" fill="#000000" opacity="${dim}"/>` : '';
    const leftEdge = !(mask & 8) ? `<rect x="${x}" y="${y}" width="2" height="${s}" fill="#000000" opacity="${dim}"/>` : '';
    const rightEdge = !(mask & 2) ? `<rect x="${x + s - 2}" y="${y}" width="2" height="${s}" fill="#000000" opacity="${dim}"/>` : '';
    return `
        <rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${body}" opacity="${dim}"/>
        <rect x="${x}" y="${y + h}" width="${s}" height="2" fill="${mortar}" opacity="${dim * 0.85}"/>
        <rect x="${x}" y="${y + h * 2}" width="${s}" height="2" fill="${mortar}" opacity="${dim * 0.85}"/>
        <rect x="${x}" y="${y + h * 3}" width="${s}" height="2" fill="${mortar}" opacity="${dim * 0.85}"/>
        <rect x="${x + Math.floor(s * 0.5)}" y="${y}" width="2" height="${h}" fill="${mortar}" opacity="${dim * 0.8}"/>
        <rect x="${x + Math.floor(s * 0.25)}" y="${y + h}" width="2" height="${h}" fill="${mortar}" opacity="${dim * 0.8}"/>
        <rect x="${x + Math.floor(s * 0.75)}" y="${y + h * 2}" width="2" height="${h}" fill="${mortar}" opacity="${dim * 0.8}"/>
        ${topBevel}${botEdge}${leftEdge}${rightEdge}
    `;
}

export function renderNesZeldaTreeSvg(x, y, s, pal, dim = 1.0) {
    const base = pal?.treeBase || '#005000';
    const top = pal?.treeTop || '#009018';
    return `
        <rect x="${x + 10}" y="${y + 20}" width="12" height="10" fill="#582808" stroke="#000000" stroke-width="1.5" opacity="${dim}"/>
        <rect x="${x + 4}" y="${y + 4}" width="24" height="20" rx="4" fill="${base}" stroke="#000000" stroke-width="1.8" opacity="${dim}"/>
        <rect x="${x + 7}" y="${y + 6}" width="18" height="12" rx="3" fill="${top}" opacity="${dim}"/>
        <rect x="${x + 10}" y="${y + 8}" width="4" height="4" fill="#40D838" opacity="${dim * 0.75}"/>
        <rect x="${x + 18}" y="${y + 11}" width="4" height="3" fill="#40D838" opacity="${dim * 0.65}"/>
    `;
}

export function renderNesZeldaWaterSvg(x, y, s, mask = 0, dim = 1.0) {
    const topShore = !(mask & 1) ? `<rect x="${x}" y="${y}" width="${s}" height="3" fill="#B88848" opacity="${dim}"/>` : '';
    const rightShore = !(mask & 2) ? `<rect x="${x + s - 3}" y="${y}" width="3" height="${s}" fill="#B88848" opacity="${dim}"/>` : '';
    const botShore = !(mask & 4) ? `<rect x="${x}" y="${y + s - 3}" width="${s}" height="3" fill="#B88848" opacity="${dim}"/>` : '';
    const leftShore = !(mask & 8) ? `<rect x="${x}" y="${y}" width="3" height="${s}" fill="#B88848" opacity="${dim}"/>` : '';
    return `
        <rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#0058F8" opacity="${dim}"/>
        <rect x="${x + 5}" y="${y + 9}" width="8" height="2" fill="#3CBCFC" opacity="${dim * 0.9}"/>
        <rect x="${x + 17}" y="${y + 14}" width="8" height="2" fill="#3CBCFC" opacity="${dim * 0.85}"/>
        <rect x="${x + 8}" y="${y + 22}" width="9" height="2" fill="#3CBCFC" opacity="${dim * 0.85}"/>
        ${topShore}${rightShore}${botShore}${leftShore}
    `;
}

export function renderNesZeldaRoadSvg(x, y, s, pal, dim = 1.0, laneIdx = 0) {
    const base = pal?.road || '#B88848';
    const fleck = pal?.roadFleck || '#D8B070';
    const dash = (laneIdx === 3) ? `<rect x="${x + 4}" y="${y + s - 2}" width="8" height="1.5" fill="${fleck}" opacity="${dim * 0.45}"/>` : '';
    return `
        <rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${base}" opacity="${dim}"/>
        <rect x="${x + 6}" y="${y + 7}" width="3" height="2" fill="${fleck}" opacity="${dim * 0.65}"/>
        <rect x="${x + 20}" y="${y + 21}" width="3" height="2" fill="${fleck}" opacity="${dim * 0.55}"/>
        ${dash}
    `;
}

export function renderNesZeldaDoorSvg(x, y, s, dim = 1.0) {
    return `
        <rect x="${x + 5}" y="${y + 2}" width="${s - 10}" height="${s - 2}" fill="#000000" stroke="#78788C" stroke-width="2" opacity="${dim}"/>
        <rect x="${x + 2}" y="${y + 8}" width="4" height="5" fill="#F8B800" opacity="${dim * 0.95}"/>
        <rect x="${x + s - 6}" y="${y + 8}" width="4" height="5" fill="#F8B800" opacity="${dim * 0.95}"/>
    `;
}

export function renderNesZOrderCanopyTopSvg(x, y, s, pal, dim = 1.0) {
    // Classic NES Zelda Z-order overlap lip: upper crown strip drawn AFTER actors
    return `<rect x="${x + 6}" y="${y}" width="${s - 12}" height="5" rx="2" fill="${pal?.treeTop || '#009018'}" opacity="${dim * 0.88}" pointer-events="none"/>`;
}

