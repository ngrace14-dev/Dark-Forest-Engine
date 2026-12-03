// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: Palette Manager
// File: src/render_core/palette_manager.js
// ============================================================================

export const NES_CRIMSON_PALETTE = Object.freeze({
    BLACK: '#08080c',
    VOID: '#f4f8ff',
    WHITE: '#f8f8f8',
    GRAY_DK: '#262632',
    GRAY_MD: '#58586a',
    GRAY_LT: '#9c9cae',
    DIRT: '#4a3628',
    ROAD: '#38343c',
    ROAD_TRIM: '#6e6672',
    FOREST_BG: '#122018',
    TREE: '#1c4c2c',
    TREE_LT: '#3c8044',
    SWAMP_BG: '#182420',
    SWAMP_POOL: '#2c5c48',
    CRAG_BG: '#261818',
    BASALT: '#302c3c',
    BASALT_LT: '#524c66',
    DUNE_SAND: '#d8a858',
    DUNE_DARK: '#a07028',
    WATER: '#143878',
    WATER_LT: '#2c6cb8',
    GOLD: '#fca044',
    AMBER: '#f8d860',
    CYAN: '#00e8d8',
    AEGIS: '#64f8ff',
    FUEL_GLOW: '#38f8b8',
    RED: '#d82800',
    BLOOD: '#881400',
    PURPLE: '#8c38c8',
    PINK: '#f078b8',
    SKIN: '#f4b488',
    WENDIGO: '#dce8f8'
});

export const BIOME_VISUAL_STYLES = Object.freeze({
    DENSE_FOREST: { fill: '#122018', accent: '#1c4c2c', fleck: '#3c8044', border: 'rgba(0, 245, 255, 0.28)' },
    CLEARING:     { fill: '#1b2b1d', accent: '#2c482c', fleck: '#588848', border: 'rgba(74, 222, 128, 0.28)' },
    RIVER:        { fill: '#143878', accent: '#2c6cb8', fleck: '#3CBCFC', border: 'rgba(56, 189, 248, 0.35)' },
    MOUNTAIN_RING:{ fill: '#261818', accent: '#302c3c', fleck: '#524c66', border: 'rgba(252, 160, 68, 0.32)' },
    ROYAL_ROAD:   { fill: '#38343c', accent: '#4a3628', fleck: '#6e6672', border: 'rgba(248, 216, 96, 0.35)' },
    SWAMP:        { fill: '#182420', accent: '#2c5c48', fleck: '#38f8b8', border: 'rgba(56, 248, 184, 0.28)' },
    ENDLESS_DUNES:{ fill: '#a07028', accent: '#d8a858', fleck: '#f8d860', border: 'rgba(252, 160, 68, 0.40)' }
});

export const PaletteManager = {
    PAL: NES_CRIMSON_PALETTE,
    BIOME_VISUAL_STYLES,
    getBiomeStyle(biomeId) {
        return BIOME_VISUAL_STYLES[biomeId] || BIOME_VISUAL_STYLES.DENSE_FOREST;
    }
};

export default PaletteManager;
