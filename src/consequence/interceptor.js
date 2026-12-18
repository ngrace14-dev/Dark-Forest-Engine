var _ciRoot = typeof window !== 'undefined' ? window : globalThis;

/**
 * DARK FOREST ENGINE - CONSEQUENCE INTERCEPTOR (FRAMEWORK 3)
 * 
 * Role: Modifies the transition from Intent -> Contract -> Labor.
 * sitting exactly between Intent and Labor.
 */

_ciRoot.ConsequenceInterceptor = {
    init: function() {
        console.log("%c🟢 Framework 3: Consequence Interceptor Initialized", "color: #f87171; font-weight: bold;");
        this.activeModifiers = {};
        
        if (_ciRoot.EventBus && this._boundBus !== _ciRoot.EventBus && typeof _ciRoot.EventBus.on === 'function') {
            this._boundBus = _ciRoot.EventBus;
            _ciRoot.EventBus.on('ACTIVE_SYSTEMS_UPDATED', (systems) => this.updateModifiers(systems));
        }
    },

    /**
     * Updates the framework-direct modifiers from Tier C data.
     */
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
     * Intercepts a Labor request and applies scalar friction.
     * @param {Object} intent - The original agent intent/contract.
     * @returns {Object} - Modified cost and success probability.
     */
    interceptLabor: function(intent = {}) {
        const scalars = (_ciRoot.CivilizationState?.scalars || {});
        const m = this.activeModifiers || {};
        const num = (k) => (typeof m[k] === 'number' && Number.isFinite(m[k])) ? m[k] : 0;
        let modifiedLabor = { ...intent };

        // 1. Apply GLOBAL Scalar Friction
        const matStress = scalars.MATERIAL_STRESS ?? 0.2;
        const bioLoad = scalars.BIOLOGICAL_LOAD ?? 0.1;
        modifiedLabor.costMultiplier = 1.0 + (matStress * 2.0);
        const baseChance = intent.successChance ?? 1.0;
        modifiedLabor.baseSuccessChance = baseChance * (1.0 - (bioLoad * 0.5));

        // 2. Apply SYSTEM-SPECIFIC Modifiers (additive scaling avoids 0.3x inversion)
        const costAdd =
            num('labor_cost_scaling') +
            num('labor_fatigue_penalty') +
            num('resource_extraction_friction') +
            num('F3_COST_SCALING') +
            num('F3_FRICTION_COEFFICIENT') -
            num('cooperative_labor_bonus') -
            num('F3_LABOR_EFFICIENCY') -
            num('F3_HOUSEHOLD_EFFICIENCY') * 0.5;
        modifiedLabor.costMultiplier = Math.max(
            0.25,
            Math.min(5.0, modifiedLabor.costMultiplier * (1.0 + Math.max(-0.5, Math.min(2.5, costAdd))))
        );

        const chanceDelta =
            num('F3_LABOR_PRECISION') * 0.25 -
            num('F3_ACTION_PENALTY') * 0.35 -
            num('F3_INTERCEPTION_DELAY') * 0.15;
        modifiedLabor.baseSuccessChance = Math.max(0.01, Math.min(0.99, modifiedLabor.baseSuccessChance + chanceDelta));

        if (num('labor_delay_factor') > 0) {
            modifiedLabor.delayMultiplier = Math.max(1.0, Math.min(4.0, 1.0 + num('labor_delay_factor')));
        }
        if (num('reward_redirect') > 0) {
            modifiedLabor.rewardRetention = Math.max(0.0, Math.min(1.0, 1.0 - num('reward_redirect')));
        }

        // 3. Log the intervention for the Profiler
        const _prof = _ciRoot.Profiler || _ciRoot.CivProfiler;
        if (_prof && typeof _prof.logInterception === 'function') {
            _prof.logInterception('Labor', modifiedLabor);
        }

        return modifiedLabor;
    },

    /**
     * Intercepts a Contract formation.
     */
    interceptContract: function(contract = {}) {
        const scalars = (_ciRoot.CivilizationState?.scalars || {});
        const m = this.activeModifiers || {};
        const num = (k) => (typeof m[k] === 'number' && Number.isFinite(m[k])) ? m[k] : 0;
        let modifiedContract = { ...contract };

        const trust = scalars.TRUST_DENSITY ?? 0.65;
        const legit = scalars.LEGITIMACY_INDEX ?? 0.7;
        const voidAdd =
            num('contract_fraud_chance') +
            num('F3_CONTRACT_VOID_CHANCE') +
            num('F3_CONTRACT_VOID_RATE') +
            num('F3_BETRAYAL_RISK') +
            num('F3_CONTRACT_FRICTION') * 0.25;
        modifiedContract.violationChance = Math.max(0.0, Math.min(0.95, (1.0 - trust) * 0.5 + voidAdd * 0.5));

        const enfDelta =
            num('formal_contract_enforcement') * 0.35 +
            num('F3_OBLIGATION_TRACKING') * 0.25 +
            num('F3_PROTECTION_UMBRELLA') * 0.20;
        modifiedContract.enforcementWeight = Math.max(0.0, Math.min(1.0, legit + enfDelta));

        if (num('contract_enforcement_floor') > 0) {
            modifiedContract.enforcementWeight = Math.max(
                modifiedContract.enforcementWeight,
                Math.min(1.0, num('contract_enforcement_floor'))
            );
        }
        if (typeof m.contract_type_redirection === 'string') {
            modifiedContract.redirectedType = m.contract_type_redirection;
        }

        return modifiedContract;
    }
};

// Auto-initialize Framework 3
_ciRoot.ConsequenceInterceptor.init();
