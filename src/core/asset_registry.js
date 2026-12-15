// ============================================================================
// Dark Forest Engine - Meshy .GLB Asset Manifest, Bloodlines & IndexedDB Registry
// File: src/core/asset_registry.js
// ============================================================================

export const ASSET_DB_NAME = 'df_meshy_asset_forge_v1';
export const ASSET_DB_STORE = 'glb_overrides';

export const BLOODLINE_TINTS = Object.freeze({
    PALE_ASH:       { id: 'PALE_ASH',       name: 'Pale Ash (Base Canvas)', color: '#d8dde6', glow: '#22d3ee' },
    CRIMSON_WYRM:   { id: 'CRIMSON_WYRM',   name: 'Crimson Red Bloodline',  color: '#b91c1c', glow: '#f97316' },
    FROST_WYRM:     { id: 'FROST_WYRM',     name: 'Glacial White Bloodline', color: '#bae6fd', glow: '#38bdf8' },
    OBSIDIAN_BLACK: { id: 'OBSIDIAN_BLACK', name: 'Obsidian Acid Bloodline', color: '#334155', glow: '#4ade80' },
    STORM_BLUE:     { id: 'STORM_BLUE',     name: 'Storm Blue Bloodline',   color: '#1d4ed8', glow: '#67e8f9' },
    VENOM_GREEN:    { id: 'VENOM_GREEN',    name: 'Siphon-Vine Green',      color: '#15803d', glow: '#a3e635' },
    GOLD_SOLAR:     { id: 'GOLD_SOLAR',     name: 'Aethel Solar Gold',      color: '#d97706', glow: '#fde047' },
    SILVER_MOON:    { id: 'SILVER_MOON',    name: 'Terminus Quicksilver',   color: '#94a3b8', glow: '#e2e8f0' },
    BRASS_FORGE:    { id: 'BRASS_FORGE',    name: 'Grimsby Molten Brass',   color: '#b45309', glow: '#fb923c' },
    BRONZE_DUNE:    { id: 'BRONZE_DUNE',    name: 'Endless Dune Bronze',    color: '#92400e', glow: '#fbbf24' },
    COPPER_RETORT:  { id: 'COPPER_RETORT',  name: 'Shadowfen Copper',       color: '#c2410c', glow: '#2dd4bf' },
    AMETHYST_VOID:  { id: 'AMETHYST_VOID',  name: 'White Void Amethyst',    color: '#7e22ce', glow: '#e879f9' },
    BONE_SOVEREIGN: { id: 'BONE_SOVEREIGN', name: 'Pale Sovereign Bone',    color: '#e5dcc8', glow: '#f43f5e' }
});

export const ASSET_MANIFEST = Object.freeze({
    dragon_hatchling:      { id: 'dragon_hatchling',      label: 'Stage I Hatchling',       chassis: 'DRAGON',    defaultScale: 0.55, path: './assets/dragon_hatchling.glb' },
    dragon_western:        { id: 'dragon_western',        label: 'Western High Dragon',     chassis: 'DRAGON',    defaultScale: 3.00, path: './assets/dragon_western.glb' },
    dragon_wyvern:         { id: 'dragon_wyvern',         label: 'Folklore Wyvern',         chassis: 'DRAGON',    defaultScale: 2.60, path: './assets/dragon_wyvern.glb' },
    dragon_drake:          { id: 'dragon_drake',          label: 'Wingless Earth Drake',    chassis: 'QUADRUPED', defaultScale: 2.40, path: './assets/dragon_drake.glb' },
    dragon_lung:           { id: 'dragon_lung',           label: 'Imperial Lung Dragon',    chassis: 'QUADRUPED', defaultScale: 3.20, path: './assets/dragon_lung.glb' },
    dragon_hydra:          { id: 'dragon_hydra',          label: 'Lernaean Hydra',          chassis: 'QUADRUPED', defaultScale: 3.80, path: './assets/dragon_hydra.glb' },
    dragon_lindworm:       { id: 'dragon_lindworm',       label: 'Clawed Lindworm',         chassis: 'QUADRUPED', defaultScale: 2.80, path: './assets/dragon_lindworm.glb' },
    dragon_guivre:         { id: 'dragon_guivre',         label: 'Crowned Guivre Serpent',  chassis: 'QUADRUPED', defaultScale: 2.90, path: './assets/dragon_guivre.glb' },
    dragon_amphiptere:     { id: 'dragon_amphiptere',     label: 'Winged Amphiptere',       chassis: 'DRAGON',    defaultScale: 2.70, path: './assets/dragon_amphiptere.glb' },
    npc_knight_silverlance:{ id: 'npc_knight_silverlance',label: 'Silverlance Knight',      chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_knight_silverlance.glb' },
    npc_soldier_vaelgard:  { id: 'npc_soldier_vaelgard',  label: 'Vaelgard Pikeman',        chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_soldier_vaelgard.glb' },
    npc_mage_astral:       { id: 'npc_mage_astral',       label: 'Astral Battle-Mage',      chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_mage_astral.glb' },
    npc_bandit_ironfang:   { id: 'npc_bandit_ironfang',   label: 'Ironfang Brigand',        chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/npc_bandit_ironfang.glb' },
    siege_harpoon_ballista:{ id: 'siege_harpoon_ballista',label: 'Siege Harpoon Ballista',  chassis: 'PROP',      defaultScale: 1.80, path: './assets/siege_harpoon_ballista.glb' },
    fauna_stag:            { id: 'fauna_stag',            label: 'Forest Stag',             chassis: 'QUADRUPED', defaultScale: 1.15, path: './assets/fauna_stag.glb' },
    seeker_player:         { id: 'seeker_player',         label: 'Unbound Seeker (Player)', chassis: 'HUMANOID',  defaultScale: 1.00, path: './assets/seeker_player.glb' },
    pale_sovereign:        { id: 'pale_sovereign',        label: 'Korvan (Pale Sovereign)', chassis: 'HUMANOID',  defaultScale: 1.45, path: './assets/pale_sovereign.glb' },
    bound_huntsman:        { id: 'bound_huntsman',        label: 'The Bound Huntsman',      chassis: 'HUMANOID',  defaultScale: 1.15, path: './assets/bound_huntsman.glb' }
});

const _memoryOverrides = new Map();

function _openAssetDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open(ASSET_DB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(ASSET_DB_STORE)) {
                    db.createObjectStore(ASSET_DB_STORE, { keyPath: 'slotId' });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch (_e) { resolve(null); }
    });
}


export const AssetRegistry = {
    ASSET_MANIFEST,
    BLOODLINE_TINTS,

    async saveGlbOverride(slotId, buffer, meta = {}) {
        const slot = ASSET_MANIFEST[slotId] || { id: slotId, label: slotId, chassis: meta.chassis || 'PROP', defaultScale: 1.0 };
        const record = {
            slotId,
            buffer,
            rotationYDeg: Number(meta.rotationYDeg || 0),
            scale: Number(meta.scale || slot.defaultScale || 1.0),
            bloodline: meta.bloodline || 'PALE_ASH',
            titanStage: Number(meta.titanStage || 1),
            chassis: meta.chassis || slot.chassis || 'PROP',
            fileName: meta.fileName || `${slotId}.glb`,
            boneMapping: meta.boneMapping || null,
            glbOffsets: meta.glbOffsets || null,
            weaponOffset: meta.weaponOffset || null,
            offhandOffset: meta.offhandOffset || null,
            isQuadruped: Boolean(meta.isQuadruped),
            hasWings: Boolean(meta.hasWings),
            archetype: meta.archetype || null,
            updatedAt: Date.now()
        };
        _memoryOverrides.set(slotId, record);
        const db = await _openAssetDb();
        if (!db) return record;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readwrite');
                tx.objectStore(ASSET_DB_STORE).put(record);
                tx.oncomplete = () => resolve(record);
                tx.onerror = () => resolve(record);
            } catch (_e) { resolve(record); }
        });
    },

    async loadGlbOverride(slotId) {
        if (_memoryOverrides.has(slotId)) return _memoryOverrides.get(slotId);
        const db = await _openAssetDb();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readonly');
                const req = tx.objectStore(ASSET_DB_STORE).get(slotId);
                req.onsuccess = () => {
                    if (req.result) _memoryOverrides.set(slotId, req.result);
                    resolve(req.result || null);
                };
                req.onerror = () => resolve(null);
            } catch (_e) { resolve(null); }
        });
    },

    async deleteGlbOverride(slotId) {
        _memoryOverrides.delete(slotId);
        const db = await _openAssetDb();
        if (!db) return true;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readwrite');
                tx.objectStore(ASSET_DB_STORE).delete(slotId);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (_e) { resolve(false); }
        });
    },

    async listOverrides() {
        const db = await _openAssetDb();
        if (!db) return Array.from(_memoryOverrides.values());
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(ASSET_DB_STORE, 'readonly');
                const req = tx.objectStore(ASSET_DB_STORE).getAll();
                req.onsuccess = () => {
                    const list = req.result || [];
                    list.forEach(r => _memoryOverrides.set(r.slotId, r));
                    resolve(list);
                };
                req.onerror = () => resolve(Array.from(_memoryOverrides.values()));
            } catch (_e) { resolve(Array.from(_memoryOverrides.values())); }
        });
    },

    async resolveAssetSource(slotId, customUrl = '') {
        const slot = ASSET_MANIFEST[slotId] || { id: slotId, label: slotId, chassis: 'PROP', defaultScale: 1.0, path: `./assets/${slotId}.glb` };
        const override = await this.loadGlbOverride(slotId);
        if (override && override.buffer) {
            return { sourceType: 'INDEXED_DB', slot, override, url: null };
        }
        const candidateUrl = customUrl || slot.url || slot.path;
        if (candidateUrl && typeof fetch === 'function' && typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) {
            try {
                const head = await fetch(candidateUrl, { method: 'HEAD' });
                if (head.ok) return { sourceType: 'URL_OR_LOCAL', slot, override: null, url: candidateUrl };
            } catch (_e) {}
        }
        return { sourceType: 'PROCEDURAL_FALLBACK', slot, override: null, url: null };
    }
};

export default AssetRegistry;
