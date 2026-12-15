/**
 * File: ledger-mobile/src/systems/beta_gateway.js
 * Mobile mirror of the home-screen gateway controller for the Beta Monolith path.
 * Boilerplate pass: mounts the standalone beta_monolith export inside the
 * full-screen viewport until Beta runtime systems are hooked in.
 */
const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const BetaGateway = {
    state: {
        active: false,
        exportsBasePath: '../monoliths/exports',
        targetFile: 'beta_monolith.html'
    },
    _viewport: null,
    _container: null,

    start(opts = {}) {
        if (opts.exportsBasePath) this.state.exportsBasePath = opts.exportsBasePath;
        this.state.targetFile = opts.targetFile || 'beta_monolith.html';
        this.state.active = true;

        if (typeof document === 'undefined') return;
        this._viewport = document.getElementById(opts.viewportId || 'text-commander-viewport');
        this._container = document.getElementById(opts.containerId || 'commander-terminal-root');

        const mobileTitle = document.getElementById('mobile-title-screen');
        if (mobileTitle) mobileTitle.classList.add('hidden');

        const brandEl = document.getElementById('viewport-brand-title');
        if (brandEl) brandEl.textContent = opts.brandTitle || '⚔️ DARK FOREST // JULY BETA PUSH (PHASE 2.6 ACTIVE)';

        const recalBtn = document.getElementById('btn-recalibrate-machine') || document.getElementById('btn-nav-recalibrate');
        if (recalBtn) recalBtn.classList.add('hidden');

        if (this._viewport) this._viewport.classList.remove('hidden');
        this.render();
    },

    close() {
        this.state.active = false;
        if (typeof document === 'undefined') return;

        if (this._viewport) this._viewport.classList.add('hidden');
        if (this._container) this._container.innerHTML = '';

        const brandEl = document.getElementById('viewport-brand-title');
        if (brandEl) brandEl.textContent = '📜 DARK FORESTS // ROYAL ARCHIVE';

        const recalBtn = document.getElementById('btn-recalibrate-machine') || document.getElementById('btn-nav-recalibrate');
        if (recalBtn) recalBtn.classList.remove('hidden');

        const mobileTitle = document.getElementById('mobile-title-screen');
        if (mobileTitle) mobileTitle.classList.remove('hidden');
    },

    render() {
        if (!this._container) return;
        const base = this.state.exportsBasePath.replace(/\/+$/, '');
        const url = `${base}/${this.state.targetFile}?beta=1`;
        this._container.innerHTML = `
            <div style="width:100%; height:100%; min-height:82vh; display:flex; flex-direction:column;">
                <iframe id="beta-monolith-frame" src="${url}" title="Dark Forest Beta Monolith" allowfullscreen
                    style="width:100%; flex:1; border:0; background:#04060a; display:block;"></iframe>
            </div>
        `;
    }
};

rootScope.BetaGateway = BetaGateway;
export default BetaGateway;
