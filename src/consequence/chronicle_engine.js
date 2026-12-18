var _ceRoot = typeof window !== 'undefined' ? window : globalThis;

/**
 * DARK FOREST ENGINE - CHRONICLE ENGINE (FRAMEWORK 4)
 * 
 * Role: Modifies the transition from World State -> History.
 * Identifies high-significance events for folklore generation.
 */

_ceRoot.ChronicleEngine = {
    historyCount: 0,
    folkloreCount: 0,
    activeModifiers: {},

    init: function() {
        console.log("%c🟢 Framework 4: Chronicle Engine Initialized", "color: #10b981; font-weight: bold;");
        
        if (_ceRoot.EventBus && this._boundBus !== _ceRoot.EventBus && typeof _ceRoot.EventBus.on === 'function') {
            this._boundBus = _ceRoot.EventBus;
            _ceRoot.EventBus.on('WORLD_STATE_CHANGE', (event) => this.processEvent(event));
            _ceRoot.EventBus.on('ACTIVE_SYSTEMS_UPDATED', (systems) => this.updateModifiers(systems));
        }
    },

    updateModifiers: function(systems) {
        this.activeModifiers = {};
        (systems || []).forEach(sys => {
            if (sys.vectors && sys.vectors.scalar_to_framework) {
                for (const [mod, val] of Object.entries(sys.vectors.scalar_to_framework)) {
                    if (typeof val === 'number' && Number.isFinite(val)) {
                        this.activeModifiers[mod] = (this.activeModifiers[mod] || 0) + val;
                    } else if (val !== undefined && val !== null) {
                        this.activeModifiers[mod] = val;
                    }
                }
            }
        });
    },

    /**
     * Evaluates a world event and determines if it should become History.
     */
    processEvent: function(event = {}) {
        const scalars = (_ceRoot.CivilizationState?.scalars || {});
        const m = this.activeModifiers || {};
        const num = (k) => (typeof m[k] === 'number' && Number.isFinite(m[k])) ? m[k] : 0;

        const sigDensity = scalars.SIGNIFICANCE_DENSITY ?? 0.2;
        const histBoost = Math.min(
            0.30,
            num('F4_PRECEDENT_STRENGTH') * 0.45 +
            num('F4_GRAVITY_WELL') * 0.40 +
            num('F4_ANCHOR_STRENGTH') * 0.35 +
            num('F4_NARRATIVE_LATCH') * 0.30 +
            num('legacy_generation_multiplier') * 0.15 +
            num('narrative_persistence_bonus') * 0.35
        );
        const erasureDrag = Math.min(0.30, num('F4_RECORDS_PURGED') * 0.50 + num('institution_erasure_rate') * 0.40);
        const mythBias = Math.min(0.25, num('mythmaking_rate') + num('lore_persistence_multiplier') * 0.10 + num('F4_LEGEND_WEIGHT') * 0.35);

        const historicalWeight = (event.baseSignificance ?? 0.1) * Math.max(0.5, 1.0 + sigDensity + histBoost - erasureDrag);
        const histCutoff = 0.70 + mythBias * 0.50;

        if (historicalWeight > histCutoff) {
            this.archiveAsHistory(event, historicalWeight);
        } else if (historicalWeight > 0.30) {
            this.archiveAsFolklore(event, historicalWeight);
        }
    },

    archiveAsHistory: function(event, weight) {
        this.historyCount++;
        if ((typeof window !== 'undefined' && !_ceRoot.isHeadless)) {
            console.log(`%c[CHRONICLE] Archiving as History: ${event.name} (Weight: ${weight.toFixed(2)})`, "color: #fbbf24;");
        }
        
        const historyPacket = {
            id: `hist_${_ceRoot.EngineParams?.worldDay || 0}_${this.historyCount}`,
            name: event.name,
            weight: weight,
            scalars_at_time: { ...(_ceRoot.CivilizationState?.scalars || {}) },
            type: "HistoricalFact"
        };

        _ceRoot.EventBus?.emit?.('HISTORY_ARCHIVED', historyPacket);
    },

    archiveAsFolklore: function(event, weight) {
        this.folkloreCount++;
        if ((typeof window !== 'undefined' && !_ceRoot.isHeadless)) {
            console.log(`%c[CHRONICLE] Archiving as Folklore: ${event.name} (Weight: ${weight.toFixed(2)})`, "color: #60a5fa;");
        }
        
        const lorePacket = {
            id: `lore_${_ceRoot.EngineParams?.worldDay || 0}_${this.folkloreCount}`,
            name: event.name,
            weight: weight,
            type: "Folklore"
        };

        _ceRoot.EventBus?.emit?.('FOLKLORE_ARCHIVED', lorePacket);
    }
};

// Auto-initialize Framework 4
_ceRoot.ChronicleEngine.init();
