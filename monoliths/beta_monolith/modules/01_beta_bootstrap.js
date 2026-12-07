// Boilerplate Beta Monolith bootstrap shell — ready for future module hooks
const BetaMonolith = {
    id: 'beta_monolith',
    version: '0.0.1-alpha',
    status: 'BOILERPLATE_STANDBY',
    registeredHooks: [],

    registerHook(name, handler) {
        if (!name || typeof handler !== 'function') return;
        this.registeredHooks.push({ name, handler });
    },

    init() {
        const stateEl = typeof document !== 'undefined' ? document.getElementById('beta-stat-state') : null;
        const modsEl = typeof document !== 'undefined' ? document.getElementById('beta-stat-mods') : null;
        const pingBtn = typeof document !== 'undefined' ? document.getElementById('btn-beta-ping') : null;

        if (stateEl) stateEl.textContent = this.status;
        if (modsEl) modsEl.textContent = `${this.registeredHooks.length} Hooked (Prep Ready)`;

        if (pingBtn) {
            pingBtn.addEventListener('click', () => {
                this.status = 'STANDBY_VERIFIED';
                if (stateEl) {
                    stateEl.textContent = this.status;
                    stateEl.style.color = '#22d3ee';
                }
            });
        }
    }
};

if (typeof window !== 'undefined') {
    window.BetaMonolith = BetaMonolith;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => BetaMonolith.init());
    } else {
        BetaMonolith.init();
    }
}
