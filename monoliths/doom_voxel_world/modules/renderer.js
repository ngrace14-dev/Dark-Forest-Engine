// [INDEXED_KEY]: VOXEL_RENDERER_MODULE
// DOOM-style 320x240 Voxel-Space & Raycasted Wall/Flora/Character Framebuffer Renderer

const RendererEngine = {
    W: 320,
    H: 240,
    VIEW_H: 208,
    FOV: 1.05,
    MAX_DIST: 52.0,
    playerPos: { x: 0, y: 2.4, z: 18 },
    chunks: new Map(),
    canvas: null,
    ctx: null,
    imgData: null,
    visorMode: false,
    handMode: 0,
    _rgbCache: null,

    hexToRgb(hex) {
        const clean = String(hex || '#888888').replace('#', '');
        const n = parseInt(clean, 16) || 0x888888;
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    },

    getMatRgb(matId) {
        if (!this._rgbCache) {
            this._rgbCache = {};
            for (const [k, v] of Object.entries(PALETTE)) {
                this._rgbCache[k] = this.hexToRgb(v.color);
            }
        }
        return this._rgbCache[matId] || [140, 140, 140];
    },

    init(canvasId) {
        if (typeof document === 'undefined') return false;
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return false;
        this.canvas.width = this.W;
        this.canvas.height = this.H;
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        this.imgData = this.ctx.createImageData(this.W, this.VIEW_H);
        this.updatePlayerPosition(this.playerPos.x, this.playerPos.y, this.playerPos.z);
        return true;
    },

    toggleVisor() {
        this.visorMode = !this.visorMode;
        document.getElementById('btnFocus')?.classList.toggle('on', this.visorMode);
    },

    updatePlayerPosition(vx, vy, vz) {
        this.playerPos = { x: vx, y: vy, z: vz };
        this.renderChunksAroundPlayer();
    },

    renderChunksAroundPlayer() {
        const cx = Math.floor(this.playerPos.x / 16);
        const cz = Math.floor(this.playerPos.z / 16);
        for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
                const chunkId = (cx + dx) + '_' + (cz + dz);
                if (!this.chunks.has(chunkId)) {
                    this.generateChunk(cx + dx, cz + dz);
                }
            }
        }
    },

    generateChunk(cx, cz) {
        this.chunks.set(cx + '_' + cz, { generated: true });
        if (window.FloraEngine && typeof window.FloraEngine.populateChunk === 'function') {
            window.FloraEngine.populateChunk(cx, cz);
        }
    },

    renderFrame(timeSec = 0) {
        if (!this.ctx || !this.imgData) return;
        const W = this.W, VH = this.VIEW_H, data = this.imgData.data;
        const px = this.playerPos.x, py = this.playerPos.y, pz = this.playerPos.z;
        const yaw = window.VoxelController ? window.VoxelController.state.yaw : -Math.PI * 0.5;
        const bob = window.VoxelController ? Math.sin(window.VoxelController.state.bobPhase) * 2.5 : 0;
        const horizon = Math.floor(VH * 0.46 + bob);

        // 1. Doom Crimson/Night Sky Gradient
        for (let y = 0; y < VH; y++) {
            const isSky = y < horizon;
            const t = isSky ? (y / Math.max(1, horizon)) : ((y - horizon) / Math.max(1, VH - horizon));
            const r = isSky ? Math.floor(14 + t * 38) : Math.floor(18 + t * 14);
            const g = isSky ? Math.floor(10 + t * 16) : Math.floor(14 + t * 12);
            const b = isSky ? Math.floor(24 + t * 28) : Math.floor(16 + t * 16);
            for (let x = 0; x < W; x++) {
                const idx = (y * W + x) * 4;
                data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
            }
        }

        // 2. Per-Column Voxel-Space Terrain & Raycasted Building Walls
        const zBuf = new Float32Array(W);
        zBuf.fill(this.MAX_DIST);
        for (let sx = 0; sx < W; sx++) {
            const camAng = (sx / W - 0.5) * this.FOV;
            const rayAng = yaw + camAng;
            const cosA = Math.cos(rayAng), sinA = Math.sin(rayAng);
            const corr = Math.cos(camAng);
            let yMax = VH;

            for (let d = 0.8; d < this.MAX_DIST; d += 0.35 + d * 0.035) {
                const rx = px + cosA * d;
                const rz = pz + sinA * d;
                const dist = d * corr;
                const fog = Math.max(0.14, 1.0 - dist / this.MAX_DIST);

                const gy = window.TerrainEngine ? window.TerrainEngine.getGroundY(rx, rz) : 0;
                const projGround = Math.floor(horizon - ((gy - py) * 142) / Math.max(0.5, dist));
                if (projGround < yMax) {
                    const matId = window.TerrainEngine ? window.TerrainEngine.getSurfaceMaterial(rx, rz, gy, gy) : 1;
                    const rgb = this.getMatRgb(matId);
                    const shade = fog * (this.visorMode ? 1.25 : 1.0);
                    const yStart = Math.max(0, projGround);
                    for (let y = yStart; y < yMax; y++) {
                        const idx = (y * W + sx) * 4;
                        data[idx] = Math.min(255, (rgb[0] * shade) | 0);
                        data[idx + 1] = Math.min(255, (rgb[1] * shade) | 0);
                        data[idx + 2] = Math.min(255, (rgb[2] * shade) | 0);
                    }
                    yMax = yStart;
                    if (dist < zBuf[sx]) zBuf[sx] = dist;
                }

                const wall = window.BuildingEngine ? window.BuildingEngine.getWallColumnAt(rx, rz) : null;
                if (wall && wall.hit) {
                    const projTop = Math.max(0, Math.floor(horizon - ((gy + wall.height - py) * 142) / Math.max(0.5, dist)));
                    if (projTop < yMax) {
                        const rgb = this.getMatRgb(wall.mat);
                        const stripe = ((Math.floor(rx * 2) + Math.floor(rz * 2)) & 1) ? 0.88 : 1.0;
                        const shade = fog * stripe;
                        for (let y = projTop; y < yMax; y++) {
                            const idx = (y * W + sx) * 4;
                            data[idx] = Math.min(255, (rgb[0] * shade) | 0);
                            data[idx + 1] = Math.min(255, (rgb[1] * shade) | 0);
                            data[idx + 2] = Math.min(255, (rgb[2] * shade) | 0);
                        }
                    }
                    zBuf[sx] = dist;
                    break;
                }
                if (yMax <= 0) break;
            }
        }
        this.ctx.putImageData(this.imgData, 0, 0);
        this.drawSprites(px, py, pz, yaw, horizon, zBuf, timeSec);
        this.drawDoomHud(px, py, pz, yaw, bob);
    },

    drawSprites(px, py, pz, yaw, horizon, zBuf, timeSec) {
        const items = [];
        if (window.FloraEngine) {
            for (const t of window.FloraEngine.trees) {
                const dist = Math.hypot(t.x - px, t.z - pz);
                if (dist > 1.2 && dist < this.MAX_DIST) items.push({ kind: 'TREE', data: t, dist, x: t.x, z: t.z });
            }
        }
        if (window.CharacterEngine) {
            window.CharacterEngine.updateActors(timeSec);
            for (const a of window.CharacterEngine.actors) {
                const dist = Math.hypot(a.curX - px, a.curZ - pz);
                if (dist > 1.2 && dist < this.MAX_DIST) items.push({ kind: 'ACTOR', data: a, dist, x: a.curX, z: a.curZ });
            }
        }
        items.sort((a, b) => b.dist - a.dist);

        const ctx = this.ctx, W = this.W, VH = this.VIEW_H;
        for (const it of items) {
            let ang = Math.atan2(it.z - pz, it.x - px) - yaw;
            while (ang > Math.PI) ang -= Math.PI * 2;
            while (ang < -Math.PI) ang += Math.PI * 2;
            if (Math.abs(ang) > this.FOV * 0.68) continue;

            const perp = it.dist * Math.cos(ang);
            if (perp < 0.8) continue;
            const sx = Math.floor((0.5 + ang / this.FOV) * W);
            if (sx < 0 || sx >= W || perp >= zBuf[sx]) continue;

            const gy = window.TerrainEngine ? window.TerrainEngine.getGroundY(it.x, it.z) : 0;
            const baseY = Math.min(VH, Math.floor(horizon - ((gy - py) * 142) / perp));
            const scale = 142 / perp;

            if (it.kind === 'TREE') {
                const hPx = Math.max(4, Math.floor(it.data.height * scale));
                const wPx = Math.max(2, Math.floor(it.data.radius * scale));
                ctx.fillStyle = '#5c3317';
                ctx.fillRect(sx - Math.max(1, wPx >> 2), baseY - Math.floor(hPx * 0.45), Math.max(2, wPx >> 1), Math.floor(hPx * 0.45));
                ctx.fillStyle = it.data.isRedwood ? '#14532d' : '#16a34a';
                ctx.fillRect(sx - wPx, baseY - hPx, wPx * 2, Math.floor(hPx * 0.62));
            } else {
                const hPx = Math.max(6, Math.floor(2.6 * scale));
                const wPx = Math.max(3, Math.floor(1.1 * scale));
                const step = Math.sin(timeSec * 8 + it.data.phase) * Math.max(1, wPx >> 2);
                ctx.fillStyle = '#334155';
                ctx.fillRect(sx - (wPx >> 1), baseY - Math.floor(hPx * 0.36) + step, Math.max(1, wPx >> 1), Math.floor(hPx * 0.36));
                ctx.fillRect(sx + 1, baseY - Math.floor(hPx * 0.36) - step, Math.max(1, wPx >> 1), Math.floor(hPx * 0.36));
                ctx.fillStyle = it.data.tunic;
                ctx.fillRect(sx - (wPx >> 1), baseY - Math.floor(hPx * 0.74), wPx, Math.floor(hPx * 0.40));
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(sx - Math.max(1, wPx >> 2), baseY - hPx, Math.max(2, wPx >> 1), Math.floor(hPx * 0.24));
            }
        }
    },

    drawDoomHud(px, py, pz, yaw, bob) {
        const ctx = this.ctx, W = this.W, VH = this.VIEW_H;
        const hx = 228 + Math.sin(bob * 0.5) * 6;
        const hy = VH - 36 + Math.abs(Math.cos(bob * 0.5)) * 5;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(hx, hy + 10, 10, 28);
        ctx.fillStyle = this.handMode === 0 ? '#f59e0b' : '#cbd5e1';
        ctx.fillRect(hx - 2, hy, 14, 12);

        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, VH, W, this.H - VH);
        ctx.strokeStyle = '#52525b';
        ctx.strokeRect(0.5, VH + 0.5, W - 1, this.H - VH - 1);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 8px monospace';
        ctx.fillText(`POS: ${Math.round(px)}, ${Math.round(py)}, ${Math.round(pz)}`, 8, VH + 12);
        ctx.fillStyle = '#22d3ee';
        ctx.fillText(`CHUNKS: ${this.chunks.size}  TREES: ${window.FloraEngine ? window.FloraEngine.trees.length : 0}`, 8, VH + 24);
        ctx.fillStyle = '#f87171';
        ctx.fillText(`VISOR: ${this.visorMode ? 'ON' : 'OFF'}  YAW: ${((yaw * 180 / Math.PI) | 0)}°`, 160, VH + 12);
        ctx.fillStyle = '#4ade80';
        ctx.fillText('DOOM VOXEL ACTIVE', 160, VH + 24);

        const rx = 286, ry = VH + 4;
        ctx.fillStyle = '#09090b';
        ctx.fillRect(rx, ry, 28, 24);
        ctx.strokeStyle = '#22d3ee';
        ctx.strokeRect(rx, ry, 28, 24);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(rx + 13, ry + 11, 2, 2);
    }
};
window.RendererEngine = RendererEngine;

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const bootDoomVoxel = () => {
        if (!RendererEngine.init('gameCanvas')) return;
        if (window.VoxelController) window.VoxelController.bindInputs();
        document.getElementById('btnFocus')?.addEventListener('click', () => RendererEngine.toggleVisor());
        document.getElementById('btnWeapon')?.addEventListener('click', () => { RendererEngine.handMode = (RendererEngine.handMode + 1) % 2; });
        document.getElementById('btnLog')?.addEventListener('click', () => document.getElementById('guideModal')?.classList.toggle('hidden'));
        document.getElementById('btnHelp')?.addEventListener('click', () => document.getElementById('guideModal')?.classList.toggle('hidden'));
        document.getElementById('btnCloseGuide')?.addEventListener('click', () => document.getElementById('guideModal')?.classList.add('hidden'));

        if (typeof createGameLoop === 'function') {
            RendererEngine._loop = createGameLoop({
                onUpdate: (dt) => { if (window.VoxelController) window.VoxelController.step(dt); },
                onRender: (tSec) => RendererEngine.renderFrame(tSec)
            }).start();
        } else {
            let prev = performance.now();
            const frame = (now) => {
                const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
                prev = now;
                if (window.VoxelController) window.VoxelController.step(dt);
                RendererEngine.renderFrame(now * 0.001);
                requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
        }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootDoomVoxel);
    else bootDoomVoxel();
}
