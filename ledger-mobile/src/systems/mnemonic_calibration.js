/**
 * File: src/systems/mnemonic_calibration.js
 * Player-Facing Early Access Intro: The Mnemonic Calibration Rig.
 * Calibrates harmonic waveforms to recover suppressed memories of the player,
 * then launches directly into the 64-Bit Flagship 3D experience (Dark Forest 64).
 */
const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const MNEMONIC_STORAGE_KEY = 'df_mnemonic_calibration_v1';

export const MNEMONIC_BIRTHRIGHTS = [
    {
        id: 'HOUSE_REMNANT',
        label: 'House Remnant',
        memoryTag: 'A shattered crest still warm with barrier-salt.',
        effectText: 'Begin with +15 Iron Tallies & heightened Story Presence'
    },
    {
        id: 'FUEL_BORN',
        label: 'Fuel-Born',
        memoryTag: 'The scent of cold resin and burning convoy lanterns.',
        effectText: 'Begin with +1 extra Barrier Fuel Crate in your pack'
    },
    {
        id: 'CHAMPION_KIN',
        label: 'Champion-Kin',
        memoryTag: 'Calloused knuckles around a Forgotten Great-Cleaver.',
        effectText: 'Begin with +8 Melee Precision & +10 Max Vitae'
    },
    {
        id: 'ECHO_OF_THE_SEAL',
        label: 'Echo of the Seal',
        memoryTag: 'Eyes trained on golden mirages beyond the Mountain Ring.',
        effectText: 'Begin with +8 Eagle-Eye Focus & Shadow Concealment'
    }
];

export const MEMORY_FRAGMENTS = [
    {
        id: 'frag_highway',
        numeral: 'MEMORY I',
        title: "The King's Chain Highway",
        text: 'Steel wheels rattle over crushed basalt. You remember the blind spot of a Crown Barrier Fuel Convoy—and the clean snap of a crowbar prying loose a glowing fuel crate before the bells ring out.'
    },
    {
        id: 'frag_quarry',
        numeral: 'MEMORY II',
        title: 'Red Lanterns of Terminus Quarry',
        text: 'Four stars of Chancery infamy carved into wet parchment. You remember tearing down your own Wanted Posters beneath the sunset bell—and the rhythm of a quarry pickaxe when the Wardens turn away.'
    },
    {
        id: 'frag_mirage',
        numeral: 'MEMORY III',
        title: 'The Eighteen-Thousand-Year Mirage',
        text: 'Twelve thousand years on the surface rolls, eighteen thousand beneath the stone. You remember pulsing your Focus northward where the mountain wall shimmers like thin glass over an older world.'
    }
];

export const MnemonicCalibration = {
    state: {
        stage: 1, // 1 = Machine Sync, 2 = Fragment Retrieval, 3 = Launch 64-Bit World
        freq: 38,
        phase: 74,
        gain: 52,
        targetFreq: 64,
        targetPhase: 42,
        targetGain: 78,
        birthright: 'FUEL_BORN',
        ultraHD: false,
        recovered: [false, false, false],
        exportsBasePath: './monoliths/exports'
    },
    _rafId: null,
    _container: null,
    _viewport: null,

    computeCoherence() {
        const s = this.state;
        const dF = Math.abs(s.freq - s.targetFreq) / 80;
        const dP = Math.abs(s.phase - s.targetPhase) / 100;
        const dG = Math.abs(s.gain - s.targetGain) / 80;
        const err = (dF + dP + dG) / 3;
        return Math.max(0, Math.min(100, Math.round((1 - err * 1.45) * 100)));
    },

    start(opts = {}) {
        this.stopWaveform();
        this.state.stage = 1;
        this.state.recovered = [false, false, false];
        if (opts.exportsBasePath) this.state.exportsBasePath = opts.exportsBasePath;

        if (typeof document === 'undefined') return;
        this._viewport = document.getElementById(opts.viewportId || 'text-commander-viewport');
        this._container = document.getElementById(opts.containerId || 'commander-terminal-root');
        if (this._viewport) this._viewport.classList.remove('hidden');
        const mobileTitle = document.getElementById('mobile-title-screen');
        if (mobileTitle) mobileTitle.classList.add('hidden');

        this.render();
    },

    close() {
        this.stopWaveform();
        if (this._viewport) this._viewport.classList.add('hidden');
        if (this._container) this._container.innerHTML = '';
        const mobileTitle = document.getElementById('mobile-title-screen');
        if (mobileTitle) mobileTitle.classList.remove('hidden');
    },

    stopWaveform() {
        if (this._rafId && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
    },
    render() {
        if (!this._container) return;
        this.stopWaveform();
        if (this.state.stage === 1) this.renderStage1();
        else if (this.state.stage === 2) this.renderStage2();
        else this.renderStage3World();
    },

    renderStage1() {
        const s = this.state;
        const coherence = this.computeCoherence();
        const locked = coherence >= 88;
        this._container.innerHTML = `
            <div style="max-width:940px; margin:10px auto; padding:18px; background:linear-gradient(180deg, rgba(14,17,28,0.96) 0%, rgba(8,10,16,0.98) 100%); border:1.5px solid #3f4b66; border-radius:8px; box-shadow:0 16px 48px rgba(0,0,0,0.8); color:#e6dfd1; font-family:'Cinzel', Georgia, serif;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #2b3346; padding-bottom:10px; margin-bottom:12px;">
                    <div>
                        <div style="font-size:10px; letter-spacing:0.22em; color:#2cf4e8; font-family:monospace;">ROYAL ARCHIVE // MNEMONIC INTERFACE</div>
                        <h2 style="margin:3px 0 0; font-size:20px; color:#fcd34d; letter-spacing:0.08em;">STEP I: HARMONIC ALIGNMENT</h2>
                    </div>
                    <div style="text-align:right; font-family:monospace;">
                        <div style="font-size:10px; color:#9ca3af;">SIGNAL COHERENCE</div>
                        <div id="mnem-coh-val" style="font-size:18px; font-weight:bold; color:${locked ? '#38f8a8' : '#ffbe3c'};">${coherence}% ${locked ? '// LOCKED' : '// TUNING'}</div>
                    </div>
                </div>
                <p style="font-size:13px; color:#cbd5e1; font-family:Georgia, serif; margin:0 0 12px; line-height:1.45;">
                    The Archive apparatus hums to life. Tune the three harmonic dials until your carrier wave matches the dormant memory imprint beneath the Forest.
                </p>
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:14px;">
                    <div style="background:#07090f; border:1px solid #2b3346; border-radius:6px; padding:12px;">
                        <canvas id="mnem-wave-canvas" width="420" height="145" style="width:100%; height:136px; display:block; background:#04060a; border:1px solid #1e293b; border-radius:4px; margin-bottom:10px;"></canvas>
                        <div style="font-family:monospace; font-size:11.5px; display:flex; flex-direction:column; gap:7px;">
                            <label style="display:flex; justify-content:space-between; color:#a5f3fc;"><span>FREQUENCY DRIFT</span><span id="mnem-lbl-freq">${s.freq} Hz</span></label>
                            <input id="mnem-rng-freq" type="range" min="20" max="100" value="${s.freq}" style="width:100%; accent-color:#2cf4e8;">
                            <label style="display:flex; justify-content:space-between; color:#fde68a;"><span>PHASE LOCK</span><span id="mnem-lbl-phase">${s.phase}°</span></label>
                            <input id="mnem-rng-phase" type="range" min="0" max="100" value="${s.phase}" style="width:100%; accent-color:#ffbe3c;">
                            <label style="display:flex; justify-content:space-between; color:#6ee7b7;"><span>RESONANCE GAIN</span><span id="mnem-lbl-gain">${s.gain} dB</span></label>
                            <input id="mnem-rng-gain" type="range" min="20" max="100" value="${s.gain}" style="width:100%; accent-color:#38f8a8;">
                        </div>
                    </div>
                    <div id="mnem-right-col" style="display:flex; flex-direction:column; justify-content:space-between; gap:10px;"></div>
                </div>
                <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-top:14px; padding-top:10px; border-top:1px solid #2b3346;">
                    <button type="button" id="mnem-autolock" style="padding:9px 14px; background:#151b2b; border:1px solid #475569; color:#cbd5e1; border-radius:4px; cursor:pointer; font-family:monospace; font-size:11px;">⚡ AUTO-ALIGN HARMONICS</button>
                    <button type="button" id="mnem-next-2" ${locked ? '' : 'disabled'} style="padding:11px 22px; border-radius:4px; font-family:'Cinzel',serif; font-weight:bold; font-size:13px; letter-spacing:0.1em; cursor:${locked ? 'pointer' : 'not-allowed'}; background:${locked ? 'linear-gradient(180deg,#f5b938 0%,#c97e12 100%)' : '#1e293b'}; border:1.5px solid ${locked ? '#fde68a' : '#334155'}; color:${locked ? '#090910' : '#64748b'};">
                        ${locked ? 'STABILIZE & RETRIEVE MEMORIES ►' : 'ALIGN SIGNAL ABOVE 88% TO PROCEED'}
                    </button>
                </div>
            </div>
        `;
        this.renderStage1RightCol();
        this.bindStage1Events();
        this.startWaveformLoop();
    },
    renderStage1RightCol() {
        const s = this.state;
        const right = document.getElementById('mnem-right-col');
        if (!right) return;
        right.innerHTML = `
            <div style="background:#07090f; border:1px solid #2b3346; border-radius:6px; padding:12px;">
                <div style="font-size:11px; color:#fcd34d; letter-spacing:0.12em; margin-bottom:8px;">MEMORY IMPRINT (BIRTHRIGHT)</div>
                <div style="display:grid; grid-template-columns:1fr; gap:6px;">
                    ${MNEMONIC_BIRTHRIGHTS.map(b => {
                        const active = s.birthright === b.id;
                        return `
                            <button type="button" data-birthright="${b.id}" class="mnem-birth-btn" style="text-align:left; padding:7px 10px; border-radius:4px; cursor:pointer; background:${active ? 'rgba(44,244,232,0.12)' : '#0d111a'}; border:1.5px solid ${active ? '#2cf4e8' : '#2b3346'}; color:#f1f5f9;">
                                <div style="font-size:12px; font-weight:bold; color:${active ? '#2cf4e8' : '#fde68a'};">${active ? '◆' : '◇'} ${b.label}</div>
                                <div style="font-size:11px; color:#94a3b8; font-family:Georgia, serif;">${b.memoryTag}</div>
                                <div style="font-size:10px; color:#6ee7b7; font-family:monospace; margin-top:2px;">${b.effectText}</div>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
            <div style="background:#07090f; border:1px solid #2b3346; border-radius:6px; padding:10px; display:flex; align-items:center; justify-content:space-between; gap:8px; font-family:monospace; font-size:11px;">
                <span style="color:#cbd5e1;">RECONSTRUCTION FIDELITY:</span>
                <div style="display:flex; gap:6px;">
                    <button type="button" id="mnem-gfx-64" style="padding:5px 9px; cursor:pointer; border-radius:4px; border:1px solid ${!s.ultraHD ? '#2cf4e8' : '#3f4b66'}; background:${!s.ultraHD ? '#0d3238' : '#111622'}; color:${!s.ultraHD ? '#2cf4e8' : '#94a3b8'};">64-BIT RETRO</button>
                    <button type="button" id="mnem-gfx-4k" style="padding:5px 9px; cursor:pointer; border-radius:4px; border:1px solid ${s.ultraHD ? '#38f8a8' : '#3f4b66'}; background:${s.ultraHD ? '#0c3325' : '#111622'}; color:${s.ultraHD ? '#38f8a8' : '#94a3b8'};">4K ULTRA-HD</button>
                </div>
            </div>
        `;
        right.querySelectorAll('.mnem-birth-btn').forEach(btn => btn.addEventListener('click', () => {
            this.state.birthright = btn.dataset.birthright;
            this.renderStage1RightCol();
        }));
        document.getElementById('mnem-gfx-64')?.addEventListener('click', () => { this.state.ultraHD = false; this.renderStage1RightCol(); });
        document.getElementById('mnem-gfx-4k')?.addEventListener('click', () => { this.state.ultraHD = true; this.renderStage1RightCol(); });
    },

    bindStage1Events() {
        const updateTuning = () => {
            const c = this.computeCoherence();
            const locked = c >= 88;
            const cohEl = document.getElementById('mnem-coh-val');
            if (cohEl) {
                cohEl.textContent = `${c}% ${locked ? '// LOCKED' : '// TUNING'}`;
                cohEl.style.color = locked ? '#38f8a8' : '#ffbe3c';
            }
            const nextBtn = document.getElementById('mnem-next-2');
            if (nextBtn) {
                nextBtn.disabled = !locked;
                nextBtn.style.cursor = locked ? 'pointer' : 'not-allowed';
                nextBtn.style.background = locked ? 'linear-gradient(180deg,#f5b938 0%,#c97e12 100%)' : '#1e293b';
                nextBtn.style.borderColor = locked ? '#fde68a' : '#334155';
                nextBtn.style.color = locked ? '#090910' : '#64748b';
                nextBtn.textContent = locked ? 'STABILIZE & RETRIEVE MEMORIES ►' : 'ALIGN SIGNAL ABOVE 88% TO PROCEED';
            }
        };
        document.getElementById('mnem-rng-freq')?.addEventListener('input', (e) => {
            this.state.freq = Number(e.target.value);
            document.getElementById('mnem-lbl-freq').textContent = `${this.state.freq} Hz`;
            updateTuning();
        });
        document.getElementById('mnem-rng-phase')?.addEventListener('input', (e) => {
            this.state.phase = Number(e.target.value);
            document.getElementById('mnem-lbl-phase').textContent = `${this.state.phase}°`;
            updateTuning();
        });
        document.getElementById('mnem-rng-gain')?.addEventListener('input', (e) => {
            this.state.gain = Number(e.target.value);
            document.getElementById('mnem-lbl-gain').textContent = `${this.state.gain} dB`;
            updateTuning();
        });
        document.getElementById('mnem-autolock')?.addEventListener('click', () => {
            this.state.freq = this.state.targetFreq;
            this.state.phase = this.state.targetPhase;
            this.state.gain = this.state.targetGain;
            this.renderStage1();
        });
        document.getElementById('mnem-next-2')?.addEventListener('click', () => {
            if (this.computeCoherence() >= 88) {
                this.state.stage = 2;
                this.render();
            }
        });
    },
    startWaveformLoop() {
        if (typeof requestAnimationFrame !== 'function') return;
        let t = 0;
        const tick = () => {
            const cvs = document.getElementById('mnem-wave-canvas');
            if (!cvs) { this._rafId = null; return; }
            const ctx = cvs.getContext('2d');
            const W = cvs.width, H = cvs.height, mid = H / 2;
            t += 0.06;
            ctx.fillStyle = '#04060a'; ctx.fillRect(0, 0, W, H);
            ctx.strokeStyle = 'rgba(44,244,232,0.12)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(W, mid); ctx.stroke();

            ctx.strokeStyle = 'rgba(255,190,60,0.45)'; ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let x = 0; x < W; x += 2) {
                const y = mid + Math.sin((x * 0.04) * (this.state.targetFreq / 50) + t + this.state.targetPhase * 0.05) * (this.state.targetGain * 0.48);
                if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();

            const coh = this.computeCoherence();
            ctx.strokeStyle = coh >= 88 ? '#38f8a8' : '#2cf4e8'; ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let x = 0; x < W; x += 2) {
                const jitter = coh >= 88 ? 0 : Math.sin(x * 0.35 + t * 4) * (1 - coh / 100) * 14;
                const y = mid + Math.sin((x * 0.04) * (this.state.freq / 50) + t + this.state.phase * 0.05) * (this.state.gain * 0.48) + jitter;
                if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
            this._rafId = requestAnimationFrame(tick);
        };
        this._rafId = requestAnimationFrame(tick);
    },

    renderStage2() {
        const s = this.state;
        const doneCount = s.recovered.filter(Boolean).length;
        const allRecovered = doneCount === MEMORY_FRAGMENTS.length;
        this._container.innerHTML = `
            <div style="max-width:900px; margin:14px auto; padding:22px; background:linear-gradient(180deg, rgba(14,17,28,0.96) 0%, rgba(8,10,16,0.98) 100%); border:1.5px solid #3f4b66; border-radius:8px; box-shadow:0 16px 48px rgba(0,0,0,0.8); color:#e6dfd1; font-family:'Cinzel', Georgia, serif;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #2b3346; padding-bottom:10px; margin-bottom:12px;">
                    <div>
                        <div style="font-size:10px; letter-spacing:0.22em; color:#38f8a8; font-family:monospace;">CARRIER WAVE LOCKED // ${this.computeCoherence()}%</div>
                        <h2 style="margin:3px 0 0; font-size:20px; color:#fcd34d; letter-spacing:0.08em;">STEP II: MEMORY FRAGMENT RETRIEVAL</h2>
                    </div>
                    <div style="font-family:monospace; font-size:12px; color:#2cf4e8;">${doneCount} / ${MEMORY_FRAGMENTS.length} RECOVERED</div>
                </div>
                <p style="font-size:13px; color:#cbd5e1; font-family:Georgia, serif; margin:0 0 14px;">Pulse each dormant memory node to reconstruct your recollection of Aethelgard before entering the simulation.</p>
                <div style="display:grid; grid-template-columns:1fr; gap:10px;">
                    ${MEMORY_FRAGMENTS.map((frag, idx) => {
                        const rec = s.recovered[idx];
                        return `
                            <div data-frag="${idx}" class="mnem-frag-card" style="padding:12px 14px; border-radius:6px; cursor:pointer; background:${rec ? 'rgba(56,248,168,0.08)' : '#07090f'}; border:1.5px solid ${rec ? '#38f8a8' : '#334155'};">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                    <span style="font-family:monospace; font-size:11px; color:${rec ? '#38f8a8' : '#ffbe3c'};">${frag.numeral} // ${frag.title}</span>
                                    <span style="font-family:monospace; font-size:10px; color:${rec ? '#38f8a8' : '#94a3b8'};">${rec ? '✓ IMPRINT RECONSTRUCTED' : 'CLICK TO PULSE MEMORY'}</span>
                                </div>
                                <div style="font-family:Georgia, serif; font-size:13px; line-height:1.5; color:${rec ? '#f1f5f9' : '#64748b'}; filter:${rec ? 'none' : 'blur(1.4px)'};">${frag.text}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-top:16px; padding-top:12px; border-top:1px solid #2b3346;">
                    <div style="display:flex; gap:8px;">
                        <button type="button" id="mnem-back-1" style="padding:9px 14px; background:#151b2b; border:1px solid #475569; color:#cbd5e1; border-radius:4px; cursor:pointer; font-family:monospace; font-size:11px;">← RE-TUNE</button>
                        <button type="button" id="mnem-pulse-all" style="padding:9px 14px; background:#151b2b; border:1px solid #2cf4e8; color:#2cf4e8; border-radius:4px; cursor:pointer; font-family:monospace; font-size:11px;">⚡ RECOVER ALL FRAGMENTS</button>
                    </div>
                    <button type="button" id="mnem-enter-64" ${allRecovered ? '' : 'disabled'} style="padding:11px 24px; border-radius:4px; font-family:'Cinzel',serif; font-weight:bold; font-size:13px; letter-spacing:0.1em; cursor:${allRecovered ? 'pointer' : 'not-allowed'}; background:${allRecovered ? 'linear-gradient(180deg,#f5b938 0%,#c97e12 100%)' : '#1e293b'}; border:1.5px solid ${allRecovered ? '#fde68a' : '#334155'}; color:${allRecovered ? '#090910' : '#64748b'};">
                        ${allRecovered ? 'ENTER DARK FOREST 64 ►' : 'RECOVER ALL 3 FRAGMENTS TO ENTER'}
                    </button>
                </div>
            </div>
        `;
        this._container.querySelectorAll('.mnem-frag-card').forEach(card => card.addEventListener('click', () => {
            this.state.recovered[Number(card.dataset.frag)] = true;
            this.renderStage2();
        }));
        document.getElementById('mnem-back-1')?.addEventListener('click', () => { this.state.stage = 1; this.render(); });
        document.getElementById('mnem-pulse-all')?.addEventListener('click', () => { this.state.recovered = [true, true, true]; this.renderStage2(); });
        document.getElementById('mnem-enter-64')?.addEventListener('click', () => {
            if (this.state.recovered.every(Boolean)) {
                this.saveCalibration();
                this.state.stage = 3;
                this.render();
            }
        });
    },

    saveCalibration() {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(MNEMONIC_STORAGE_KEY, JSON.stringify({
                    birthright: this.state.birthright,
                    ultraHD: this.state.ultraHD,
                    coherence: this.computeCoherence(),
                    calibratedAt: Date.now()
                }));
            }
        } catch (_e) {}
    },

    renderStage3World() {
        const s = this.state;
        const url = `${s.exportsBasePath}/dark_forest_64.html?calibrated=1&autoStart=1&birthright=${encodeURIComponent(s.birthright)}&uhd=${s.ultraHD ? '1' : '0'}`;
        this._container.innerHTML = `
            <div style="width:100%; height:100%; min-height:82vh; display:flex; flex-direction:column;">
                <iframe id="mnem-world-frame" src="${url}" title="Dark Forest 64" allowfullscreen
                    style="width:100%; flex:1; border:0; background:#04060a; display:block;"></iframe>
            </div>
        `;
    }
};

rootScope.MnemonicCalibration = MnemonicCalibration;
export default MnemonicCalibration;
