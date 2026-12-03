// ============================================================================
// Dark Forest Engine - Isolated Living Renderer: Procedural Sprite Cache
// File: src/render_core/sprite_cache.js
// ============================================================================

export function createSpriteCache() {
    const cache = new Map();

    return {
        makePixelSprite(name, rows, cmap) {
            if (typeof document === 'undefined') return null;
            const c = document.createElement('canvas');
            c.width = rows[0]?.length || 16;
            c.height = rows.length || 16;
            const x = c.getContext('2d');
            if (x) {
                for (let r = 0; r < rows.length; r++) {
                    const row = rows[r];
                    for (let col = 0; col < row.length; col++) {
                        const ch = row[col];
                        if (ch !== '.' && ch !== ' ' && cmap[ch]) {
                            x.fillStyle = cmap[ch];
                            x.fillRect(col, r, 1, 1);
                        }
                    }
                }
            }
            cache.set(name, c);
            return c;
        },

        get(name) {
            return cache.get(name) || null;
        },

        has(name) {
            return cache.has(name);
        },

        drawPixelSprite(ctx, name, dx, dy, dw = null, dh = null, angleRad = 0) {
            const spr = cache.get(name);
            if (!spr || !ctx) return false;
            ctx.imageSmoothingEnabled = false;
            const w = dw || spr.width;
            const h = dh || spr.height;
            if (angleRad !== 0) {
                const quant = Math.round(angleRad / (Math.PI / 12)) * (Math.PI / 12);
                ctx.save();
                ctx.translate(Math.round(dx), Math.round(dy));
                ctx.rotate(quant);
                ctx.drawImage(spr, Math.round(-w * 0.5), Math.round(-h * 0.5), w, h);
                ctx.restore();
            } else {
                ctx.drawImage(spr, Math.round(dx), Math.round(dy), w, h);
            }
            return true;
        },

        listKeys() {
            return Array.from(cache.keys());
        }
    };
}

export const SpriteCache = createSpriteCache();
export default SpriteCache;
