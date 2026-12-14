// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: Canvas 2D Core
// File: src/render_core/canvas_renderer.js
// ============================================================================

import { PaletteManager, NES_CRIMSON_PALETTE as PAL } from './palette_manager.js';
import { RenderHooks } from './render_hooks.js';
import { SpriteCache } from './sprite_cache.js';

export const RendererCore = {
    version: '1.0.0',
    PaletteManager,
    RenderHooks,
    SpriteCache,

    addHook(phase, idOrFn, maybeFn) {
        return RenderHooks.addHook(phase, idOrFn, maybeFn);
    },

    removeHook(phase, id) {
        return RenderHooks.removeHook(phase, id);
    },

    listHooks() {
        return RenderHooks.listHooks();
    },

    setBuiltInEffect(name, enabled) {
        RenderHooks.setBuiltIn(name, enabled);
    },

    drawBar(ctx, x, y, w, h, ratio, col, bgCol = '#22222c') {
        if (!ctx) return;
        ctx.fillStyle = bgCol;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
        ctx.fillStyle = col;
        ctx.fillRect(
            Math.round(x),
            Math.round(y),
            Math.max(0, Math.min(Math.round(w), Math.round(w * ratio))),
            Math.round(h)
        );
    },

    drawPixelText(ctx, str, x, y, col = PAL.WHITE, size = 4, align = 'left', fontFamily = '"Press Start 2P", monospace') {
        if (!ctx) return;
        ctx.font = `${size}px ${fontFamily}`;
        ctx.textBaseline = 'top';
        let rx = Math.round(x);
        if (align === 'center') rx = Math.round(x - ctx.measureText(str).width / 2);
        const ry = Math.round(y);
        ctx.fillStyle = PAL.BLACK;
        ctx.fillText(str, rx + 1, ry + 1);
        ctx.fillStyle = col;
        ctx.fillText(str, rx, ry);
    },

    drawText(ctx, str, x, y, col = PAL.WHITE, size = 4) {
        return this.drawPixelText(ctx, str, x, y, col, size, 'left');
    },

    drawCenteredText(ctx, str, cx, y, col = PAL.WHITE, size = 4) {
        return this.drawPixelText(ctx, str, cx, y, col, size, 'center');
    },

    drawWrappedText(ctx, str, x, y, maxW, col = PAL.WHITE, size = 4, lineH = 10, fontFamily = '"Press Start 2P", monospace') {
        if (!ctx) return y;
        ctx.font = `${size}px ${fontFamily}`;
        const words = String(str || '').split(' ');
        let line = '';
        let cy = y;
        for (let i = 0; i < words.length; i++) {
            const w = words[i];
            const test = line ? `${line} ${w}` : w;
            if (ctx.measureText(test).width > maxW && line) {
                this.drawPixelText(ctx, line, x, cy, col, size, 'left', fontFamily);
                line = w;
                cy += lineH;
            } else {
                line = test;
            }
        }
        if (line) this.drawPixelText(ctx, line, x, cy, col, size, 'left', fontFamily);
        return cy + lineH;
    },
    /**
     * Runs RenderHooks cleanly around any standalone monolith frame draw.
     */
    runPhase(phase, ctx, frame) {
        RenderHooks.run(phase, ctx, frame);
    },

    /**
     * Shared Overworld 40x40 Sector Canvas Renderer used by Mobile & Desktop CommanderUI.
     * Integrates Crime-monolith pixel crispness + RenderHooks pipeline.
     */
    renderOverworldTerrainCanvas(ctx, {
        canvasWidth = 800,
        canvasHeight = 800,
        ovw,
        zoom = 2.2,
        panX = 0,
        panY = 0,
        campaignMode = 'HOUSE',
        biomeAssetMap = {},
        drawAsset8x8 = null,
        time = 0
    } = {}) {
        if (!ctx || !ovw) return;
        const cw = canvasWidth;
        const ch = canvasHeight;
        const frame = {
            kind: 'OVERWORLD_TERRAIN',
            width: cw,
            height: ch,
            zoom,
            panX,
            panY,
            campaignMode,
            time
        };

        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, cw, ch);
        ctx.fillStyle = '#05070a';
        ctx.fillRect(0, 0, cw, ch);

        RenderHooks.run('pre-terrain', ctx, frame);

        const z = Number(zoom || 2.2);
        const scale = cw / 4000;

        ctx.save();
        ctx.translate(cw * 0.5, ch * 0.5);
        ctx.scale(z, z);
        ctx.translate(-cw * 0.5 + panX * scale, -ch * 0.5 + panY * scale);

        const step = ovw.exploredCellSize || 100;
        const cellPx = step * scale;
        const partyX = ovw.partyX || 2260;
        const partyY = ovw.partyY || 2180;
        const sightR = ovw.sightRadius || 340;

        for (let gx = 0; gx < 40; gx++) {
            for (let gy = 0; gy < 40; gy++) {
                const wx = gx * step + step * 0.5;
                const wy = gy * step + step * 0.5;
                const distToParty = Math.hypot(wx - partyX, wy - partyY);
                const inLiveSight = distToParty <= sightR;
                const isExplored = inLiveSight || ovw.isCellExplored?.(gx, gy) || (ovw.visitedSectors && ovw.visitedSectors.has(`${gx},${gy}`));

                const rx = gx * cellPx;
                const ry = gy * cellPx;
                if (!isExplored) {
                    ctx.fillStyle = '#05070a';
                    ctx.fillRect(rx, ry, cellPx + 0.6, cellPx + 0.6);
                    ctx.strokeStyle = 'rgba(14, 116, 144, 0.16)';
                    ctx.lineWidth = Math.max(0.4, 0.8 / z);
                    ctx.strokeRect(rx, ry, cellPx, cellPx);
                    continue;
                }

                const biome = ovw.getBiomeAt ? ovw.getBiomeAt(wx, wy) : { color: '#112919', id: 'DENSE_FOREST' };
                const style = PaletteManager.getBiomeStyle(biome.id);
                ctx.fillStyle = inLiveSight ? (biome.color || style.fill) : '#080d14';
                ctx.fillRect(rx, ry, cellPx + 0.6, cellPx + 0.6);

                if (inLiveSight && (gx * 11 + gy * 7) % 5 === 0) {
                    ctx.fillStyle = style.fleck;
                    ctx.globalAlpha = 0.28;
                    ctx.fillRect(rx + cellPx * 0.35, ry + cellPx * 0.35, Math.max(1.5, cellPx * 0.14), Math.max(1.5, cellPx * 0.14));
                    ctx.globalAlpha = 1.0;
                }

                const bAsset = biomeAssetMap[biome.id] || biomeAssetMap.DENSE_FOREST;
                if (bAsset && drawAsset8x8 && (inLiveSight || (gx + gy) % 2 === 0)) {
                    ctx.globalAlpha = inLiveSight ? 0.85 : 0.35;
                    drawAsset8x8(ctx, bAsset, rx + cellPx * 0.15, ry + cellPx * 0.15, cellPx * 0.7, '#090d16');
                    ctx.globalAlpha = 1.0;
                }

                ctx.strokeStyle = inLiveSight ? 'rgba(0, 245, 255, 0.35)' : 'rgba(30, 58, 95, 0.28)';
                ctx.lineWidth = Math.max(0.5, 1.0 / z);
                ctx.strokeRect(rx, ry, cellPx, cellPx);
            }
        }

        RenderHooks.run('post-terrain', ctx, { ...frame, scale, cellPx, partyX, partyY, sightR });

        const curSec = ovw.getSectorCoords ? ovw.getSectorCoords(partyX, partyY) : { sx: Math.floor(partyX / 100), sy: Math.floor(partyY / 100) };
        ctx.strokeStyle = '#00f5ff';
        ctx.lineWidth = Math.max(1.5, 3.0 / z);
        ctx.strokeRect(curSec.sx * cellPx, curSec.sy * cellPx, cellPx, cellPx);

        if (ovw.compassTargetX !== undefined && ovw.compassTargetY !== undefined) {
            const tgtSec = ovw.getSectorCoords
                ? ovw.getSectorCoords(ovw.compassTargetX, ovw.compassTargetY)
                : { sx: Math.floor(ovw.compassTargetX / 100), sy: Math.floor(ovw.compassTargetY / 100) };
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = Math.max(1.5, 2.6 / z);
            ctx.strokeRect(tgtSec.sx * cellPx, tgtSec.sy * cellPx, cellPx, cellPx);
        }

        ctx.strokeStyle = campaignMode === 'SOVEREIGN'
            ? 'rgba(239, 68, 68, 0.6)'
            : 'rgba(0, 245, 255, 0.55)';
        ctx.lineWidth = 2.5 / z;
        ctx.beginPath();
        ctx.arc(partyX * scale, partyY * scale, sightR * scale, 0, Math.PI * 2);
        ctx.stroke();

        RenderHooks.run('post-entities', ctx, { ...frame, scale, cellPx, partyX, partyY, sightR });
        ctx.restore();

        RenderHooks.run('post-render', ctx, frame);
    }
};

export default RendererCore;
