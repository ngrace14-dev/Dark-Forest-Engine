// ============================================================================
// Dark Forest Engine - 16x16 Paper-Doll Sprite Compositor & SVG Symbol Cache
// File: src/core/sprite_compositor.js
// ============================================================================

import { PLAYER_SURVIVOR_BASE, FLAGSHIP_CAST_SPRITES } from './player_survivor_sheet.js';
import { ProceduralGearSpriteGenerator } from '../systems/armor_generator.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export function normalizeFacingToNSEW(facing = 'UP') {
    const u = String(facing || 'UP').trim().toUpperCase();
    if (u === 'UP' || u === 'NORTH' || u === 'N') return 'N';
    if (u === 'DOWN' || u === 'SOUTH' || u === 'S') return 'S';
    if (u === 'RIGHT' || u === 'EAST' || u === 'E') return 'E';
    if (u === 'LEFT' || u === 'WEST' || u === 'W') return 'W';
    return 'S';
}

export function renderPixelGrid16x16Svg(grid, palette, pxScale = 2, opacity = 1.0) {
    if (!Array.isArray(grid) || !palette) return '';
    let out = '';
    for (let y = 0; y < grid.length; y++) {
        const row = grid[y] || '';
        for (let x = 0; x < row.length; x++) {
            const ch = row[x];
            if (ch === '.' || ch === ' ') continue;
            const col = palette[ch];
            if (!col) continue;
            out += `<rect x="${(x * pxScale).toFixed(2)}" y="${(y * pxScale).toFixed(2)}" width="${Math.ceil(pxScale)}" height="${Math.ceil(pxScale)}" fill="${col}" opacity="${opacity}"/>`;
        }
    }
    return out;
}

export class CompositeSpriteCache {
    constructor() { this.symbols = new Map(); }
    clear() { this.symbols.clear(); }
    getOrRegisterSymbol(key, buildFn) {
        if (!this.symbols.has(key)) {
            const safeId = `spr_${String(key).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            this.symbols.set(key, { id: safeId, inner: buildFn() });
        }
        return this.symbols.get(key);
    }

    buildDefsHtml() {
        if (this.symbols.size === 0) return '';
        let defs = '<defs>';
        for (const sym of this.symbols.values()) defs += `<g id="${sym.id}">${sym.inner}</g>`;
        return `${defs}</defs>`;
    }
}

export function getCompositeArmor(equipment) {
    if (!equipment.armor) return [];
    return Object.keys(equipment.armor).map(slot => equipment.armor[slot]);
}

export function renderPaperDollActorSvg({
    x = 0, y = 0, cellSize = 32, facing = 'UP', action = 'IDLE',
    equipment = {}, isCrouched = false, hiddenInBush = false,
    barrierFuelAura = false, voidTaint = 0, symbolCache = null, opacity = 1.0
} = {}) {
    if (hiddenInBush) return '';
    const dir = normalizeFacingToNSEW(facing);
    const act = String(action || 'IDLE').toUpperCase();
    const frameKey = PLAYER_SURVIVOR_BASE.frames[`${dir}_${act}`] ? `${dir}_${act}` : `${dir}_IDLE`;
    const baseGrid = PLAYER_SURVIVOR_BASE.frames[frameKey] || PLAYER_SURVIVOR_BASE.frames.S_IDLE;
    const armorItem = equipment?.armor || null;
    const weaponItem = equipment?.weapon || null;
    const armorId = armorItem?.id || armorItem || 'none';
    const weaponId = weaponItem?.id || weaponItem || 'none';
    const pxScale = cellSize / 16;

    const buildInner = () => {
        const baseSvg = renderPixelGrid16x16Svg(baseGrid, PLAYER_SURVIVOR_BASE.palette, pxScale, opacity);
        const aSpr = armorItem ? ProceduralGearSpriteGenerator.generateGearSprite(armorItem, dir, act) : null;
        const armorSvg = aSpr ? renderPixelGrid16x16Svg(aSpr.grid, aSpr.palette, pxScale, opacity) : '';
        const wSpr = weaponItem ? ProceduralGearSpriteGenerator.generateGearSprite(weaponItem, dir, act) : null;
        const weaponSvg = wSpr ? renderPixelGrid16x16Svg(wSpr.grid, wSpr.palette, pxScale, opacity) : '';
        // North ('N'): Weapon drops BEHIND Base & Armor so upward swings never clip over head/back
        const ordered = dir === 'N' ? `${weaponSvg}${baseSvg}${armorSvg}` : `${baseSvg}${armorSvg}${weaponSvg}`;
        let fx = '';
        if (barrierFuelAura) fx += `<circle cx="${(cellSize * 0.5).toFixed(1)}" cy="${(cellSize * 0.5).toFixed(1)}" r="${(cellSize * 0.44).toFixed(1)}" fill="none" stroke="#22d3ee" stroke-width="1.2" opacity="0.65"/>`;
        if (Number(voidTaint) >= 0.35) fx += `<circle cx="${(cellSize * 0.5).toFixed(1)}" cy="${(cellSize * 0.5).toFixed(1)}" r="${(cellSize * 0.42).toFixed(1)}" fill="none" stroke="#a855f7" stroke-width="1.2" stroke-dasharray="2,2" opacity="0.75"/>`;
        return `${ordered}${fx}`;
    };

    const cacheKey = `${frameKey}_${armorId}_${weaponId}_${cellSize}_${barrierFuelAura ? 1 : 0}_${Number(voidTaint) >= 0.35 ? 1 : 0}`;
    let coreSvg = '';
    if (symbolCache && typeof symbolCache.getOrRegisterSymbol === 'function') {
        const sym = symbolCache.getOrRegisterSymbol(cacheKey, buildInner);
        coreSvg = `<use href="#${sym.id}" x="${x}" y="${y}"/>`;
    } else {
        coreSvg = `<g transform="translate(${x}, ${y})">${buildInner()}</g>`;
    }

    if (isCrouched) {
        const cy = y + cellSize;
        const dyCrouch = Math.round(cellSize * 0.14);
        return `<g transform="translate(0, ${dyCrouch}) scale(1, 0.85)" style="transform-origin:${x + cellSize * 0.5}px ${cy}px;">${coreSvg}</g>`;
    }
    return coreSvg;
}

export function renderFlagshipCastSpriteSvg(spriteId, x = 0, y = 0, size = 32, opacity = 1.0) {
    const spec = FLAGSHIP_CAST_SPRITES[spriteId];
    if (!spec) return '';
    return `<g transform="translate(${x}, ${y})">${renderPixelGrid16x16Svg(spec.grid, spec.palette, size / (spec.tileSize || 16), opacity)}</g>`;
}

export const CompositeActorRenderer = {
    normalizeFacingToNSEW, renderPixelGrid16x16Svg, CompositeSpriteCache, renderPaperDollActorSvg, renderFlagshipCastSpriteSvg
};
rootScope.CompositeActorRenderer = CompositeActorRenderer;
export default CompositeActorRenderer;
