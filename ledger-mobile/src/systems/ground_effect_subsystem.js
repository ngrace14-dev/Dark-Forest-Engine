// ============================================================================
// Dark Forest Engine - System 3 (CPU Gameplay Backend): GroundEffectSubsystem
// Pure-JS Headless Quantized Spatial Grid + Data-Driven Surface Definitions
// File: src/systems/ground_effect_subsystem.js
// ============================================================================

export const GROUND_EFFECT_DEFAULTS = Object.freeze({
    cellSize: 0.60,
    gridWidth: 96,
    gridHeight: 96,
    arenaMinX: -28.8,
    arenaMinZ: -28.8,
    trackerTickHz: 25
});

export const CANONICAL_SURFACE_EFFECTS = Object.freeze({
    'Surface.FrozenGround': Object.freeze({
        id: 'Surface.FrozenGround',
        surfaceTag: 'Surface.FrozenGround',
        label: 'Pale Frost',
        visualShaderID: 1,
        priority: 10,
        defaultDuration: 4.5,
        appearDuration: 0.12,
        shrinkDuration: 0.45,
        colorHex: '#38bdf8',
        edgeHex: '#e0f2fe',
        activeGameplayEffects: Object.freeze(['SLOW_25', 'WARMTH_DRAIN'])
    }),
    'Surface.ScorchedAsh': Object.freeze({
        id: 'Surface.ScorchedAsh',
        surfaceTag: 'Surface.ScorchedAsh',
        label: 'Ember Wake',
        visualShaderID: 2,
        priority: 20,
        defaultDuration: 4.0,
        appearDuration: 0.10,
        shrinkDuration: 0.50,
        colorHex: '#f97316',
        edgeHex: '#fef08a',
        activeGameplayEffects: Object.freeze(['BURN_TICK', 'THAW_FROST'])
    }),
    'Surface.SiphonResin': Object.freeze({
        id: 'Surface.SiphonResin',
        surfaceTag: 'Surface.SiphonResin',
        label: 'Siphon-Vine Mire',
        visualShaderID: 3,
        priority: 15,
        defaultDuration: 5.0,
        appearDuration: 0.14,
        shrinkDuration: 0.48,
        colorHex: '#10b981',
        edgeHex: '#6ee7b7',
        activeGameplayEffects: Object.freeze(['SNARE_40', 'STAMINA_SIPHON'])
    }),
    'Surface.VoidRift': Object.freeze({
        id: 'Surface.VoidRift',
        surfaceTag: 'Surface.VoidRift',
        label: 'White Void Fracture',
        visualShaderID: 4,
        priority: 30,
        defaultDuration: 3.8,
        appearDuration: 0.08,
        shrinkDuration: 0.40,
        colorHex: '#a855f7',
        edgeHex: '#f5d0fe',
        activeGameplayEffects: Object.freeze(['VOID_TAINT_PULSE', 'WARD_SHRED'])
    })
});

export class GroundEffectSubsystem {
    constructor(opts = {}) {
        this.cellSize = Math.max(0.15, opts.cellSize ?? GROUND_EFFECT_DEFAULTS.cellSize);
        this.gridWidth = Math.max(4, Math.floor(opts.gridWidth ?? GROUND_EFFECT_DEFAULTS.gridWidth));
        this.gridHeight = Math.max(4, Math.floor(opts.gridHeight ?? GROUND_EFFECT_DEFAULTS.gridHeight));
        this.arenaMinX = opts.arenaMinX ?? -(this.gridWidth * this.cellSize * 0.5);
        this.arenaMinZ = opts.arenaMinZ ?? -(this.gridHeight * this.cellSize * 0.5);
        this.arenaWorldWidth = this.gridWidth * this.cellSize;
        this.arenaWorldHeight = this.gridHeight * this.cellSize;
        this.arenaMaxX = this.arenaMinX + this.arenaWorldWidth;
        this.arenaMaxZ = this.arenaMinZ + this.arenaWorldHeight;

        const cellCount = this.gridWidth * this.gridHeight;
        // Compact 8 bytes/cell SoA (4B float expireTime + 2B uint16 defIndex + 2B uint16 flags)
        this.expireTimes = new Float32Array(cellCount);
        this.surfaceDefIndices = new Uint16Array(cellCount);
        this.reservedFlags = new Uint16Array(cellCount);
        this.expireTimes.fill(-100.0);

        this.roomStartTime = opts.roomStartTime ?? 0;
        this.relativeTime = 0;

        this.registeredDefs = [null];
        this.defIndexByTag = new Map();
        Object.values(CANONICAL_SURFACE_EFFECTS).forEach((def) => this.registerSurfaceDef(def));
        if (Array.isArray(opts.extraDefs)) opts.extraDefs.forEach((def) => this.registerSurfaceDef(def));

        this.pendingGpuStamps = [];
        this._debugCandidateCells = new Set();
        this.trackers = new Map();
        this._trackerAccum = 0;
        this.trackerInterval = 1.0 / (opts.trackerTickHz ?? GROUND_EFFECT_DEFAULTS.trackerTickHz);
        this.totalStampsApplied = 0;
    }

    registerSurfaceDef(def) {
        if (!def || !def.surfaceTag) return 0;
        if (this.defIndexByTag.has(def.surfaceTag)) return this.defIndexByTag.get(def.surfaceTag);
        const idx = this.registeredDefs.length;
        this.registeredDefs.push(def);
        this.defIndexByTag.set(def.surfaceTag, idx);
        return idx;
    }

    resolveSurfaceDef(surfaceDefOrTag) {
        if (!surfaceDefOrTag) return { index: 0, def: null };
        const tag = typeof surfaceDefOrTag === 'string' ? surfaceDefOrTag : surfaceDefOrTag.surfaceTag;
        if (!tag) return { index: 0, def: null };
        let idx = this.defIndexByTag.get(tag);
        if (!idx && typeof surfaceDefOrTag === 'object') idx = this.registerSurfaceDef(surfaceDefOrTag);
        return { index: idx || 0, def: idx ? this.registeredDefs[idx] : null };
    }

    setTime(worldTimeSeconds) {
        this.relativeTime = Math.max(0, worldTimeSeconds - this.roomStartTime);
        return this.relativeTime;
    }

    advanceTime(dt) {
        this.relativeTime += Math.max(0, dt);
        return this.relativeTime;
    }

    resetRoom(worldTimeSeconds = 0) {
        this.roomStartTime = worldTimeSeconds;
        this.relativeTime = 0;
        this.expireTimes.fill(-100.0);
        this.surfaceDefIndices.fill(0);
        this.reservedFlags.fill(0);
        this.pendingGpuStamps.length = 0;
        this._debugCandidateCells.clear();
        for (const tr of this.trackers.values()) {
            if (tr.activeDefIndex !== 0) {
                const oldDef = this.registeredDefs[tr.activeDefIndex];
                tr.activeDefIndex = 0;
                tr.activeSurfaceTag = 'None';
                tr.onSurfaceExited?.(oldDef, tr);
            }
        }
    }

    worldToGridXY(wx, wz) {
        return {
            x: Math.floor((wx - this.arenaMinX) / this.cellSize),
            y: Math.floor((wz - this.arenaMinZ) / this.cellSize)
        };
    }

    worldToCellID(wx, wz) {
        const gx = Math.floor((wx - this.arenaMinX) / this.cellSize);
        const gz = Math.floor((wz - this.arenaMinZ) / this.cellSize);
        if (gx < 0 || gx >= this.gridWidth || gz < 0 || gz >= this.gridHeight) return -1;
        return gz * this.gridWidth + gx;
    }

    cellIDToWorldCenter(cellID) {
        if (cellID < 0 || cellID >= this.expireTimes.length) return null;
        const gz = Math.floor(cellID / this.gridWidth);
        const gx = cellID - gz * this.gridWidth;
        return { x: this.arenaMinX + (gx + 0.5) * this.cellSize, z: this.arenaMinZ + (gz + 0.5) * this.cellSize, gx, gz };
    }

    worldToArenaUV(wx, wz) {
        return { u: (wx - this.arenaMinX) / this.arenaWorldWidth, v: (wz - this.arenaMinZ) / this.arenaWorldHeight };
    }

    applyGroundSurfaceStamp(worldPos, radius, surfaceDefOrTag, opts = {}) {
        const { index: defIndex, def } = this.resolveSurfaceDef(surfaceDefOrTag);
        if (!defIndex || !def) return { ok: false, affectedCells: 0 };

        const wx = worldPos.x ?? worldPos[0] ?? 0;
        const wz = worldPos.z ?? worldPos.y ?? worldPos[1] ?? 0;
        const r = Math.max(0.05, Number(radius) || 0.8);
        const now = opts.time !== undefined ? opts.time : this.relativeTime;
        const duration = opts.duration ?? def.defaultDuration ?? 4.0;
        const appearDuration = opts.appearDuration ?? def.appearDuration ?? 0.12;
        const shrinkDuration = opts.shrinkDuration ?? def.shrinkDuration ?? 0.45;
        const newExpire = now + duration;

        const minX = Math.max(0, Math.floor(((wx - r) - this.arenaMinX) / this.cellSize));
        const maxX = Math.min(this.gridWidth - 1, Math.floor(((wx + r) - this.arenaMinX) / this.cellSize));
        const minZ = Math.max(0, Math.floor(((wz - r) - this.arenaMinZ) / this.cellSize));
        const maxZ = Math.min(this.gridHeight - 1, Math.floor(((wz + r) - this.arenaMinZ) / this.cellSize));
        const rSq = r * r;
        let affectedCells = 0;

        for (let gz = minZ; gz <= maxZ; gz++) {
            const dz = (this.arenaMinZ + (gz + 0.5) * this.cellSize) - wz;
            const dzSq = dz * dz;
            const rowOffset = gz * this.gridWidth;
            for (let gx = minX; gx <= maxX; gx++) {
                const dx = (this.arenaMinX + (gx + 0.5) * this.cellSize) - wx;
                if (dx * dx + dzSq > rSq) continue;

                const cellID = rowOffset + gx;
                const existingExpire = this.expireTimes[cellID];
                const existingIdx = this.surfaceDefIndices[cellID];
                const isActive = existingIdx !== 0 && now < existingExpire;
                const existingDef = isActive ? this.registeredDefs[existingIdx] : null;

                if (!isActive) {
                    this.surfaceDefIndices[cellID] = defIndex;
                    this.expireTimes[cellID] = newExpire;
                    this._debugCandidateCells.add(cellID);
                    affectedCells++;
                } else if (existingIdx === defIndex) {
                    if (newExpire > existingExpire) this.expireTimes[cellID] = newExpire;
                    affectedCells++;
                } else if (def.priority >= (existingDef?.priority ?? 0)) {
                    this.surfaceDefIndices[cellID] = defIndex;
                    this.expireTimes[cellID] = newExpire;
                    this._debugCandidateCells.add(cellID);
                    affectedCells++;
                }
            }
        }

        const uv = this.worldToArenaUV(wx, wz);
        this.pendingGpuStamps.push({
            worldX: wx, worldZ: wz, radius: r,
            centerU: uv.u, centerV: uv.v,
            radiusU: r / this.arenaWorldWidth, radiusV: r / this.arenaWorldHeight,
            currentTime: now, totalDuration: duration, appearDuration, shrinkDuration,
            surfaceTypeID: def.visualShaderID, priority: def.priority, surfaceTag: def.surfaceTag
        });
        this.totalStampsApplied++;
        return { ok: true, affectedCells, cellID: this.worldToCellID(wx, wz) };
    }
    consumePendingGpuStamps() {
        if (!this.pendingGpuStamps.length) return [];
        const batch = this.pendingGpuStamps.slice();
        this.pendingGpuStamps.length = 0;
        return batch;
    }

    sampleCell(wx, wz, now = this.relativeTime) {
        const cellID = this.worldToCellID(wx, wz);
        if (cellID < 0) return { cellID: -1, defIndex: 0, def: null, surfaceTag: 'None', remaining: 0 };
        const idx = this.surfaceDefIndices[cellID];
        const exp = this.expireTimes[cellID];
        if (idx !== 0 && now < exp) {
            const def = this.registeredDefs[idx];
            return { cellID, defIndex: idx, def, surfaceTag: def.surfaceTag, remaining: exp - now };
        }
        return { cellID, defIndex: 0, def: null, surfaceTag: 'None', remaining: 0 };
    }

    registerTracker(actorId, opts = {}) {
        const tracker = {
            actorId, cachedCellID: -1, activeDefIndex: 0, activeSurfaceTag: 'None',
            getPosition: opts.getPosition || null,
            onSurfaceEntered: opts.onSurfaceEntered || null,
            onSurfaceExited: opts.onSurfaceExited || null,
            enterCount: 0, exitCount: 0, cellTransitions: 0,
            lastWorldPos: { x: 0, y: 0, z: 0 }
        };
        this.trackers.set(actorId, tracker);
        return tracker;
    }

    unregisterTracker(actorId) { return this.trackers.delete(actorId); }

    evaluateTracker(tracker, worldPos = null, now = this.relativeTime) {
        if (!tracker) return null;
        const pos = worldPos || tracker.getPosition?.();
        if (!pos) return null;
        tracker.lastWorldPos.x = pos.x ?? 0; tracker.lastWorldPos.y = pos.y ?? 0; tracker.lastWorldPos.z = pos.z ?? 0;

        const currentCellID = this.worldToCellID(tracker.lastWorldPos.x, tracker.lastWorldPos.z);
        if (currentCellID !== tracker.cachedCellID) { tracker.cachedCellID = currentCellID; tracker.cellTransitions++; }

        let effectiveDefIndex = 0;
        if (currentCellID >= 0) {
            const idx = this.surfaceDefIndices[currentCellID];
            if (idx !== 0 && now < this.expireTimes[currentCellID]) effectiveDefIndex = idx;
        }
        if (effectiveDefIndex !== tracker.activeDefIndex) {
            const oldDef = tracker.activeDefIndex ? this.registeredDefs[tracker.activeDefIndex] : null;
            const newDef = effectiveDefIndex ? this.registeredDefs[effectiveDefIndex] : null;
            tracker.activeDefIndex = effectiveDefIndex;
            tracker.activeSurfaceTag = newDef ? newDef.surfaceTag : 'None';
            if (oldDef) { tracker.exitCount++; tracker.onSurfaceExited?.(oldDef, tracker); }
            if (newDef) { tracker.enterCount++; tracker.onSurfaceEntered?.(newDef, tracker); }
        }
        return { cellID: currentCellID, surfaceTag: tracker.activeSurfaceTag, debugLabel: `${tracker.activeSurfaceTag} : P${currentCellID >= 0 ? currentCellID : 'OUT'}` };
    }

    step(dt, forceEval = false) {
        this.advanceTime(dt);
        this._trackerAccum += dt;
        if (!forceEval && this._trackerAccum < this.trackerInterval) return;
        this._trackerAccum = 0;
        for (const tr of this.trackers.values()) this.evaluateTracker(tr, null, this.relativeTime);
    }

    getActiveDebugCells(now = this.relativeTime) {
        const active = [];
        for (const cellID of Array.from(this._debugCandidateCells)) {
            const idx = this.surfaceDefIndices[cellID];
            const exp = this.expireTimes[cellID];
            if (idx !== 0 && now < exp) {
                const c = this.cellIDToWorldCenter(cellID);
                if (c) active.push({ cellID, x: c.x, z: c.z, surfaceTag: this.registeredDefs[idx]?.surfaceTag || 'Unknown', remaining: exp - now });
            } else {
                this._debugCandidateCells.delete(cellID);
            }
        }
        return active;
    }

    getTelemetry() {
        return {
            relativeTime: this.relativeTime, gridWidth: this.gridWidth, gridHeight: this.gridHeight,
            cellCount: this.expireTimes.length, bytesPerCell: 8,
            totalGridBytes: this.expireTimes.byteLength + this.surfaceDefIndices.byteLength + this.reservedFlags.byteLength,
            totalStampsApplied: this.totalStampsApplied, activeTrackers: this.trackers.size, pendingGpuStamps: this.pendingGpuStamps.length
        };
    }
}

export function createGroundEffectSubsystem(opts = {}) { return new GroundEffectSubsystem(opts); }

export const GroundEffectEngine = {
    DEFAULTS: GROUND_EFFECT_DEFAULTS,
    CANONICAL_SURFACE_EFFECTS,
    GroundEffectSubsystem,
    createGroundEffectSubsystem
};

export default GroundEffectEngine;
