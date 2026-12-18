var _efRoot = typeof window !== 'undefined' ? window : globalThis;

/**
 * DARK FOREST ENGINE - EPISTEMIC FILTER (FRAMEWORK 2)
 * 
 * Role: Intercepts Information before it becomes Belief.
 * Processes KnowledgePackets (Law #3).
 */

_efRoot.EpistemicFilter = {
    init: function() {
        console.log("%c🟢 Framework 2: Epistemic Filter Initialized", "color: #fbbf24; font-weight: bold;");
        this.activeModifiers = {};
        
        if (_efRoot.EventBus && this._boundBus !== _efRoot.EventBus && typeof _efRoot.EventBus.on === 'function') {
            this._boundBus = _efRoot.EventBus;
            _efRoot.EventBus.on('ACTIVE_SYSTEMS_UPDATED', (systems) => this.updateModifiers(systems));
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

    _rng: function() {
        return (_efRoot.EpochManagerInstance?.prng)
            ? _efRoot.EpochManagerInstance.prng()
            : Math.random();
    },

    /**
     * Filters a KnowledgePacket through the current civilization scalars.
     * Enforces Law #3.
     */
    filterPacket: function(packet = {}) {
        const scalars = (_efRoot.CivilizationState?.scalars || {});
        const m = this.activeModifiers || {};
        const num = (k) => (typeof m[k] === 'number' && Number.isFinite(m[k])) ? m[k] : 0;
        let filtered = { ...packet };

        // 1. GLOBAL TRUTH DECAY + F2 signal purity/noise
        const truthDecay = scalars.TRUTH_DECAY ?? 0.15;
        const sigDensity = scalars.SIGNIFICANCE_DENSITY ?? 0.2;
        const noiseAdd =
            num('F2_SIGNAL_NOISE') +
            num('F2_OBFUSCATION_LEVEL') +
            num('F2_HEURISTIC_ERROR') +
            num('F2_PARALLAX_ERROR') +
            num('F2_READ_FAILURE');
        const puritySub = num('F2_SIGNAL_PURITY') + num('F2_INTEL_RESOLUTION') * 0.5;
        const effectiveDecay = Math.max(0.01, Math.min(0.95, truthDecay + noiseAdd * 0.35 - puritySub * 0.30));
        if (this._rng() < effectiveDecay) {
            filtered.accuracy = Math.max(0, (packet.accuracy ?? 1.0) - effectiveDecay);
            if (filtered.accuracy < 0.2) filtered.subject = "Rumor";
        }

        // 2. SIGNIFICANCE FOCUSING + danger shielding & contradictory rejection
        const filterMult = Math.max(0.5, 1.0 + num('F2_FILTER_STRENGTH') * 0.5 + num('contradictory_fact_rejection') * 0.4);
        const dangerShield = packet.isDanger
            ? Math.min(0.9, num('danger_packet_priority') * 0.8 + num('F2_THREAT_RESOLUTION') * 0.5)
            : 0;
        const cutoff = Math.max(0.0, (1.0 - sigDensity) * 0.2 * filterMult * (1.0 - dangerShield));
        if (packet.significance !== undefined && packet.significance < cutoff) {
            return null; // Packet is "lost in the noise"
        }

        // 3. SYSTEM-SPECIFIC CORRUPTION
        const corruptChance = Math.max(
            0.0,
            Math.min(0.95, num('packet_corruption_chance') + num('F2_SENSORY_DAMPING') * 0.25 + num('F2_OBFUSCATION_LEVEL') * 0.20)
        );
        if (corruptChance > 0 && this._rng() < corruptChance) {
            filtered.content = "..." + (filtered.content || "").substring(5); // Corrupt content
        }

        return filtered;
    }
};

// Auto-initialize Framework 2
_efRoot.EpistemicFilter.init();
