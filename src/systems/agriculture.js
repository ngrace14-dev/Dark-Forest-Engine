/**
 * File: src_systems_agriculture.js
 * System 27: Agricultural Production & Famine Dynamics
 */

class AgricultureSystem {
    constructor() {
        window.EventBus.on('ENGINE_READY', () => this.init());
        window.EventBus.on('SHIFT_START', () => {
            this.processShiftHarvest();
            this.applySoilSpores();
        });
    }

    init() {
        if (this._initialized) return;
        this._initialized = true;
        window.EventBus.emit('UI_LOG', '[Agriculture] Soil & Granary Systems Online');
    }

    /**
     * 27.3 Soil Spore Contamination
     * 27.6 Bread Riot Triggers
     */
    processShiftHarvest() {
        window.VillageManager?.villages?.forEach(v => {
            if (!v || v.collapsed || v.region === 'dunes' || !v.stats) return;
            const pop = v.population?.current || 0;
            if (pop <= 0) return;
            const yieldAmount = Math.max(10, Math.floor(pop * 0.25));
            const cap = pop * 25;
            const current = Number.isFinite(v.stats.food) ? v.stats.food : 0;
            v.stats.food = Math.min(cap, current + yieldAmount);
        });
    }

    applySoilSpores() {
        window.VillageManager?.villages?.forEach(v => {
            if (!v || v.collapsed) return;
            // 27.1 Shift-Adapted Farming
            if (Math.random() < 0.05) {
                if (!v?.stats || !Number.isFinite(v.stats.food)) return;
                v.stats.food *= 0.85;
                window.EventBus.emit('UI_LOG', `[FAMINE] Spore contamination in ${v.name} has ruined a portion of the crops.`);
                
                if (v.stats.food < v.population.current) {
                    window.EventBus.emit('UI_LOG', `[UNREST] Bread riots are breaking out in ${v.name}!`);
                    window.EventBus.emit('FAMINE_DECLARED', { villageId: v.id, severity: 1.0 });
                }
            }
        });
    }

    /**
     * 27.4 Strategic Granary Reserves
     */
    manageReserves(villageId) {
        // Logic to move food into long-term storage
    }
}

window.Agriculture = new AgricultureSystem();
export default window.Agriculture;
