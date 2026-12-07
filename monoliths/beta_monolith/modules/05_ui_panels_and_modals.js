// === [MODULE: 05_ui_panels_and_modals.js] — HUD, Crow's Eye Atlas [M], Flesh-Ledger [C], [SITE] & Master Codex [L] ===

const BetaUI = {
    toastTimer: null,
    toast(msg) {
        const el = typeof document !== 'undefined' ? document.getElementById('toast-box') : null;
        if (!el) return;
        el.textContent = msg;
        el.classList.remove('hidden');
        if (this.toastTimer) clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
    },

    nearestSite() {
        let best = { kind: 'HOUSE', data: NOBLE_HOUSES_19[0], dist: 9999 };
        for (const h of NOBLE_HOUSES_19) {
            const d = Math.hypot(h.x - GameState.x, h.z - GameState.z);
            if (d < best.dist) best = { kind: 'HOUSE', data: h, dist: d };
        }
        for (const [k, s] of Object.entries(SANCTUARIES)) {
            const d = Math.hypot(s.x - GameState.x, s.z - GameState.z);
            if (d < best.dist) best = { kind: k.toUpperCase(), data: s, dist: d };
        }
        return best;
    },

    syncHud() {
        if (typeof document === 'undefined') return;
        const hh = String(Math.floor(GameState.clock)).padStart(2, '0');
        const mm = String(Math.floor((GameState.clock % 1) * 60)).padStart(2, '0');
        document.getElementById('hud-clock').textContent = `DAY ${GameState.day}/14 • ${hh}:${mm}`;
        document.getElementById('hud-hp-txt').textContent = `${Math.round(GameState.hp)} / ${GameState.maxHp}`;
        document.getElementById('hud-hp-bar').style.width = `${Math.max(0, Math.min(100, (GameState.hp / GameState.maxHp) * 100))}%`;
        document.getElementById('hud-ward-txt').textContent = `${Math.round(GameState.ward)}%`;
        document.getElementById('hud-ward-bar').style.width = `${Math.max(0, Math.min(100, GameState.ward))}%`;
        document.getElementById('hud-hunger').textContent = `${Math.round(GameState.hunger)}%`;
        document.getElementById('hud-warmth').textContent = `${Math.round(GameState.warmth)}%`;
        document.getElementById('hud-tallies').textContent = GameState.tallies;
        document.getElementById('hud-fuel').textContent = GameState.fuel;
        document.getElementById('hud-density').textContent = GameState.sensoryVoid ? '0 (VOID)' : GameState.storyDensity;
        document.getElementById('hud-heat').textContent = `${GameState.heat}/600`;
        document.getElementById('hud-identity').textContent = GameState.wendigoForm ? `FERAL WENDIGO (${GameState.wendigoKillsNeeded})` : (GameState.mode === 'QUARRY' ? 'TERMINUS QUARRY' : 'SEEKER // PHASE 2.3R');

        const near = this.nearestSite();
        document.getElementById('hud-site-name').textContent = near.dist < 28 ? near.data.name.toUpperCase() : `THE CHURN (NEAREST: ${near.data.name.toUpperCase()})`;
        document.getElementById('hud-coords').textContent = `XZ: (${Math.round(GameState.x)}, ${Math.round(GameState.z)}) • Perceived 12,000 AF`;
        document.getElementById('btn-cam').textContent = GameState.camMode === 'ISO' ? '[V] CAM: ISO 25°' : '[V] CAM: OTS 60°';
        document.getElementById('btn-focus').classList.toggle('active', GameState.focusActive);
        document.getElementById('btn-void').classList.toggle('active', GameState.sensoryVoid);

        const pills = [];
        if (GameState.foundationFireTimer > 0) pills.push(`<span class="badge" style="color:#fbbf24; border-color:#f59e0b;">FOUNDATION FIRE +200%</span>`);
        if (GameState.crowAwakened) pills.push(`<span class="badge" style="color:#22d3ee;">CROW 1.5x WARD</span>`);
        if (GameState.orbMarkActive) pills.push(`<span class="badge" style="color:#fca5a5;">HUNTSMAN MARK</span>`);
        if (GameState.heraldOfSeed) pills.push(`<span class="badge" style="color:#4ade80;">HERALD OF THE SEED</span>`);
        if (GameState.perfectBreakthrough) pills.push(`<span class="badge" style="color:#e879f9;">195+ BREAKTHROUGH</span>`);
        document.getElementById('hud-status-pills').innerHTML = pills.join('');
    },

    openModal(kind, tab) {
        GameState.activeModal = kind;
        if (tab) GameState.activeTab = tab;
        document.getElementById('master-modal').classList.remove('hidden');
        this.renderModal();
    },

    closeModal() {
        GameState.activeModal = null;
        document.getElementById('master-modal').classList.add('hidden');
    },

    buildAsciiAtlas() {
        const W = 56, H = 18;
        const grid = Array.from({ length: H }, () => Array(W).fill('.'));
        const mapX = (wx) => Math.max(0, Math.min(W - 1, Math.round(((wx + 180) / 360) * (W - 1))));
        const mapY = (wz) => Math.max(0, Math.min(H - 1, Math.round(((wz + 180) / 360) * (H - 1))));
        NOBLE_HOUSES_19.forEach(h => { grid[mapY(h.z)][mapX(h.x)] = h.id === 'aethel' ? 'C' : (h.blessed10 ? 'B' : 'h'); });
        grid[mapY(SANCTUARIES.epitaph.z)][mapX(SANCTUARIES.epitaph.x)] = 'E';
        grid[mapY(SANCTUARIES.aegis_rest.z)][mapX(SANCTUARIES.aegis_rest.x)] = 'A';
        grid[mapY(SANCTUARIES.world_tree.z)][mapX(SANCTUARIES.world_tree.x)] = 'T';
        grid[mapY(SANCTUARIES.beacon_city.z)][mapX(SANCTUARIES.beacon_city.x)] = 'O';
        grid[mapY(GameState.z)][mapX(GameState.x)] = '@';
        return grid.map(r => r.join('')).join('\n') + '\nLegend: [@] You  [C] Citadel  [B] Blessed-10  [h] Tributary  [E] Epitaph  [A] Aegis Rest  [T] World-Tree  [O] Beacon';
    },

    renderModal() {
        const titleEl = document.getElementById('modal-title');
        const subEl = document.getElementById('modal-sub');
        const tabsEl = document.getElementById('modal-tabs');
        const bodyEl = document.getElementById('modal-body');
        tabsEl.innerHTML = '';
        bodyEl.innerHTML = '';

        if (GameState.activeModal === 'ATLAS') {
            this.renderAtlasModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'FLESH') {
            this.renderFleshModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'SITE') {
            this.renderSiteModal(titleEl, subEl, tabsEl, bodyEl);
        } else {
            this.renderCodexModal(titleEl, subEl, tabsEl, bodyEl);
        }
    },

    renderAtlasModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = "CROW'S EYE LIVING ATLAS [M] // 56x18 & SYMBOLIC DREAMS";
        subEl.textContent = 'Observatory & Living Atlas driven by Curiosity & Story Density';
        bodyEl.innerHTML = `<div class="ascii-atlas">${this.buildAsciiAtlas()}</div>`;
        const dreams = [
            'Dream I: The Chained Gladiator Beneath Bedrock',
            'Dream II: Six Thousand Years Missing From the Glass',
            'Dream III: The Crow & The Arboreal Seed',
            'Dream IV: 19 Houses Fighting to Be the Blessed Ten',
            'Dream V: The Spherical Idol & The Bound Huntsman',
            'Dream VI: Walking Barrier & Beacon City Core'
        ];
        const dWrap = document.createElement('div');
        dWrap.className = 'grid-3';
        dreams.forEach((d, idx) => {
            const c = document.createElement('div');
            c.className = 'sub-card';
            c.innerHTML = `<div style="font-size:11px; color:#67e8f9; font-weight:700;">${d}</div><div style="font-size:10px; color:#94a3b8; margin:4px 0;">Symbolic Dream (+2 Story Density)</div>`;
            const b = document.createElement('button');
            b.className = 'btn-ui';
            b.textContent = 'WEAVE DREAM';
            b.onclick = () => {
                GameState.storyDensity += 2;
                GameState.dreamHistory.push(d);
                CompactedHistoryEngine.mintFactPacket('DREAM', d, `Crow's Eye dream ${idx + 1} pulsed across the Churn.`, 'THE_ORB_DUNE', 'ORBS_HALF_TRUTH');
                BetaSFX.blink();
                this.toast(`Wove ${d}`);
                this.renderModal();
            };
            c.appendChild(b);
            dWrap.appendChild(c);
        });
        bodyEl.appendChild(dWrap);
    },

    renderFleshModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'ASH-TONGUE FLESH-LEDGER [C] // 48 INSCRIPTIONS & 7-PART LIMBS';
        subEl.textContent = `Carved: ${Object.values(GameState.bodyRunes).reduce((a, b) => a + b, 0)}/48 • Merkstave Inversions: ${GameState.merkstaveCount}`;
        const limbRow = document.createElement('div');
        limbRow.className = 'sub-card';
        limbRow.innerHTML = `<div style="font-size:11px; color:#fca5a5; font-weight:700; margin-bottom:4px;">7-PART KENSHI LIMB STATUS</div><div style="display:flex; flex-wrap:wrap; gap:6px;">${LIMB_KEYS.map(k => `<span class="badge">${k}: ${Math.round(GameState.limbs[k])}%</span>`).join('')}</div>`;
        bodyEl.appendChild(limbRow);

        const grid = document.createElement('div');
        grid.className = 'grid-2';
        BODY_SITES_6.forEach(site => {
            const tier = GameState.bodyRunes[site.id] || 0;
            const cost = 15 + tier * 10;
            const card = document.createElement('div');
            card.className = 'sub-card';
            card.innerHTML = `<div style="font-weight:700; color:#fde68a;">${site.name} — ${site.rune}</div><div style="font-size:11px; color:#94a3b8; margin:3px 0 6px;">Tier ${tier}/8 • ${site.bonus}</div>`;
            const btn = document.createElement('button');
            btn.className = 'btn-ui amber';
            btn.textContent = tier >= 8 ? 'MAX TIER VIII' : `CARVE TIER ${tier + 1} (${cost}T)`;
            btn.disabled = tier >= 8;
            btn.onclick = () => {
                if (GameState.tallies < cost) { this.toast(`Need ${cost} Tallies.`); return; }
                GameState.tallies -= cost;
                GameState.bodyRunes[site.id] = tier + 1;
                GameState.storyDensity += 6;
                if (site.id === 'NECK') { GameState.maxHp += 10; GameState.hp = Math.min(GameState.maxHp, GameState.hp + 10); }
                SkillEngine.evolveInField(site.stat, 4);
                GameState.foundationFireTimer = 120;
                BetaSFX.carve();
                this.toast(`Carved ${site.rune} Tier ${tier + 1} — Foundation Fire (+200%) ignited!`);
                this.renderModal();
            };
            const mk = document.createElement('button');
            mk.className = 'btn-ui crimson';
            mk.style.marginLeft = '6px';
            mk.textContent = 'MERKSTAVE';
            mk.onclick = () => { GameState.merkstaveCount++; GameState.storyDensity += 4; GameState.hp = Math.max(15, GameState.hp - 8); BetaSFX.carve(); this.toast('Blood-inverted Merkstave Bindrune etched!'); this.renderModal(); };
            card.append(btn, mk);
            grid.appendChild(card);
        });
        bodyEl.appendChild(grid);
    },

    renderSiteModal(titleEl, subEl, tabsEl, bodyEl) {
        const near = this.nearestSite();
        titleEl.textContent = `[SITE] ${near.data.name.toUpperCase()}`;
        subEl.textContent = near.kind === 'HOUSE' ? `${near.data.ruler} • ${near.data.monopoly}` : 'Sanctuary & Cosmological Landmark';
        const tabs = [['OVERVIEW', '1. Seat & Sanctuaries'], ['PIPELINE', '2. 8-Stage Fuel & Blessed 10'], ['ACADEMY', '3. 56-Skill True Master'], ['CAREERS', '4. Day-1 Careers Board']];
        if (!tabs.some(t => t[0] === GameState.activeTab)) GameState.activeTab = 'OVERVIEW';
        tabs.forEach(([id, lbl]) => {
            const b = document.createElement('button');
            b.className = `tab-pill ${GameState.activeTab === id ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = () => { GameState.activeTab = id; this.renderModal(); };
            tabsEl.appendChild(b);
        });
        if (GameState.activeTab === 'OVERVIEW') {
            this.renderSiteOverview(near, bodyEl);
        } else if (GameState.activeTab === 'PIPELINE') {
            bodyEl.innerHTML = `<div class="grid-2">${FUEL_PIPELINE_8.map(s => `<div class="sub-card"><div style="color:#22d3ee; font-weight:700;">Stage ${s.stage}: ${s.name}</div><div style="font-size:11px; color:#cbd5e1;">Houses: ${s.houses.join(', ').toUpperCase()}</div><div style="font-size:10px; color:#94a3b8;">${s.input} → ${s.output} (Stock: ${s.stock})</div></div>`).join('')}</div>`;
            const b10 = document.createElement('div');
            b10.className = 'sub-card';
            b10.innerHTML = `<div style="color:#fde68a; font-weight:700; margin-bottom:4px;">THE BLESSED 10 VS. 19 NOBLE HOUSES (POEM #4)</div><div class="grid-3">${NOBLE_HOUSES_19.map(h => `<div style="font-size:10px; border-left:2px solid ${h.blessed10 ? '#fbbf24' : '#475569'}; padding-left:6px;"><b>#${h.blessedRank} ${h.name}</b><br><span style="color:#94a3b8;">${h.seat} • ${h.memoryFrame}</span></div>`).join('')}</div>`;
            bodyEl.appendChild(b10);
        } else if (GameState.activeTab === 'ACADEMY') {
            const seatId = near.kind === 'HOUSE' ? near.data.id : 'aethel';
            const seatSkills = SKILL_MATRIX_56.filter(s => s.seat === seatId);
            const hNote = document.createElement('div');
            hNote.className = 'sub-card';
            hNote.innerHTML = `<div style="font-size:11px; color:#67e8f9;">Seat True Master Disciplines at <b>${near.data.name}</b> (Cap: <b>150/200</b>). Points 151–200 require live field crucibles; >185 decays daily unless maintained.</div>`;
            bodyEl.appendChild(hNote);
            const list = document.createElement('div');
            list.className = 'grid-2';
            (seatSkills.length ? seatSkills : SKILL_MATRIX_56.slice(0, 8)).forEach(sk => {
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.innerHTML = `<div style="font-weight:700; color:#fde68a;">${sk.name} <span class="badge">${sk.group}</span></div><div style="font-size:11px; color:#94a3b8;">${sk.points.toFixed(1)} / 200 (Master Cap 150)</div>`;
                const btn = document.createElement('button');
                btn.className = 'btn-ui';
                btn.style.marginTop = '4px';
                btn.textContent = 'TRAIN (+12, 12T)';
                btn.onclick = () => { const r = SkillEngine.trainAtSeat(sk.id, seatId); this.toast(r.msg); this.renderModal(); };
                c.appendChild(btn);
                list.appendChild(c);
            });
            bodyEl.appendChild(list);
        } else {
            const avail = [...SKILL_MATRIX_56, VOID_NAVIGATOR_CAREER].filter(s => SkillEngine.canSeeCareerOnBoard(s, GameState.day, GameState.houseFavor));
            bodyEl.innerHTML = `<div class="sub-card"><div style="color:#fde68a; font-weight:700;">VILLAGE CAREERS BOARD (DAY ${GameState.day})</div><div style="font-size:11px; color:#94a3b8;">Day-1 boards strictly expose Tier-1 Foundation careers (${avail.length} unlocked). Advance days/proficiency for Tiers 2–6 & Void-Navigator.</div></div>`;
            const g = document.createElement('div');
            g.className = 'grid-2';
            avail.forEach(sk => {
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.innerHTML = `<div style="font-weight:700; color:#34d399;">Tier ${sk.tier} • ${sk.name}</div><div style="font-size:10px; color:#94a3b8;">Seat: ${sk.seat.toUpperCase()} • ${sk.points.toFixed(1)}/200</div>`;
                const b = document.createElement('button');
                b.className = 'btn-ui';
                b.style.marginTop = '4px';
                b.textContent = 'WORK SHIFT (+4 XP, +15T)';
                b.onclick = () => { SkillEngine.evolveInField(sk.id, 4); GameState.tallies += 15; BetaSFX.coin(); this.toast(`Completed ${sk.name} shift (+4 XP, +15 Tallies)`); this.renderModal(); };
                c.appendChild(b);
                g.appendChild(c);
            });
            bodyEl.appendChild(g);
        }
    },

    renderSiteOverview(near, bodyEl) {
        const card = document.createElement('div');
        card.className = 'sub-card';
        if (near.kind === 'HOUSE') {
            const h = near.data;
            card.innerHTML = `
                <div style="font-weight:700; color:#fde68a;">${h.name} (${h.seat})</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Ruler: <b>${h.ruler}</b> • Secondary Seat: ${h.secondarySeat}</div>
                <div style="font-size:11px; color:#67e8f9;">Monopoly: ${h.monopoly} (${h.pipelineStage})</div>
                <div style="font-size:11px; color:#fca5a5; margin-top:4px;">Classified Secret: ${h.secret}</div>
            `;
            const act = document.createElement('div');
            act.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;';
            const btnWine = document.createElement('button');
            btnWine.className = 'btn-ui amber';
            btnWine.textContent = h.id === 'aethel' ? 'INSPECT UNDERCROFT (ROYAL SPICED WINE)' : 'SIPHON BARRIER FUEL (+HEAT)';
            btnWine.onclick = () => {
                if (h.id === 'aethel') {
                    GameState.undercroftInspected = true;
                    GameState.hp = GameState.maxHp;
                    CompactedHistoryEngine.mintFactPacket('AETHEL', 'Royal Undercroft Vampire Inquest', 'Discovered the chained proto-wendigo bled for Royal Spiced Wine.', 'THE_CROWN', 'INSTITUTIONAL_REVISION');
                    this.toast('Undercroft Inspected: Royal Spiced Wine vitae logged!');
                } else {
                    GameState.fuel++;
                    GameState.heat = Math.min(600, GameState.heat + 45);
                    GameState.heatCheckpoint = Math.max(GameState.heatCheckpoint, GameState.heat);
                    this.toast(`Siphoned Fuel from ${h.seat} (+45 Heat)!`);
                }
                this.renderModal();
            };
            act.appendChild(btnWine);
            card.appendChild(act);
        } else {
            card.innerHTML = `<div style="font-weight:700; color:#fde68a;">${near.data.name}</div><div style="font-size:11px; color:#cbd5e1; margin:4px 0;">${near.data.desc || near.data.secret || ''}</div>`;
        }
        bodyEl.appendChild(card);

        const sWrap = document.createElement('div');
        sWrap.className = 'grid-2';
        sWrap.innerHTML = `
            <div class="sub-card">
                <div style="color:#fbbf24; font-weight:700;">EPITAPH (#21) & AEGI'S REST (4 PARAGONS)</div>
                <div style="font-size:10px; color:#cbd5e1; margin:4px 0;">Epitaph Sigil: ${SANCTUARIES.epitaph.sigil}</div>
                <div style="font-size:10px; color:#94a3b8;">${SANCTUARIES.aegis_rest.paragons.map(p => `• <b>${p.name}</b>: ${p.discipline}`).join('<br>')}</div>
            </div>
            <div class="sub-card">
                <div style="color:#4ade80; font-weight:700;">WORLD-TREE, 300 SIEGE, VOID GAUNTLET & TRINITY</div>
                <div style="font-size:10px; color:#cbd5e1; margin:4px 0;">Quick Travel / Sanctuary Rites:</div>
            </div>
        `;
        const rites = sWrap.children[1];
        [
            ['WARP EPITAPH & STEAL GREAT-CLEAVER', () => { GameState.x = 155; GameState.z = -155; SANCTUARIES.epitaph.cleaverStolen = true; GameState.epitaphTruthWitnessed = true; GameState.witnessedCosmologicalTruth = true; SkillEngine.evolveInField('LORE', 8); this.toast('Witnessed Epitaph 18,000y Ledger & Korvan Great-Cleaver!'); }],
            ['WARP AEGI\'S REST', () => { GameState.x = -155; GameState.z = -145; this.toast('Arrived at Aegis Rest (Origin Natives).'); }],
            ['WORLD-TREE SEED BARGAIN (POEM #9)', () => { GameState.x = -95; GameState.z = -20; GameState.heraldOfSeed = true; GameState.storyDensity += 10; this.toast('Pact sealed: You are a Herald of the Seed!'); }],
            ['300-GUARDIAN SIEGE / CAUSAL FRACTAL BLADE', () => { GameState.siegeActive = true; GameState.siegeWave++; GameState.fractalBladeUnlocked = true; GameState.beaconShattered = true; this.toast(`300-Guardian Siege Wave ${GameState.siegeWave} — Causal Fractal Blade & Beacon Core Shattered!`); }]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button');
            b.className = 'btn-ui';
            b.style.margin = '3px 4px 0 0';
            b.textContent = lbl;
            b.onclick = () => { fn(); this.renderModal(); };
            rites.appendChild(b);
        });
        bodyEl.appendChild(sWrap);
    },

    renderCodexModal(titleEl, subEl, tabsEl, bodyEl) {
        titleEl.textContent = 'MASTER CODEX & GENERAL LEDGER [L] // PHASES 1–6 + 2.1–2.3';
        subEl.textContent = `Day ${GameState.day}/14 • Shift #${GameState.shiftCount} • Decay Mode: ${CompactedHistoryEngine.decayMode}`;
        const tabs = [['POEMS', '1. 11 Poems & History'], ['TALLIES', '2. Rúnakefli Stock/Foil'], ['SKILLS', '3. 56-Skill Matrix'], ['ENDGAME', '4. Quarry & Endgame Trinity']];
        if (!tabs.some(t => t[0] === GameState.activeTab)) GameState.activeTab = 'POEMS';
        tabs.forEach(([id, lbl]) => {
            const b = document.createElement('button');
            b.className = `tab-pill ${GameState.activeTab === id ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = () => { GameState.activeTab = id; this.renderModal(); };
            tabsEl.appendChild(b);
        });

        if (GameState.activeTab === 'POEMS') {
            const bar = document.createElement('div');
            bar.className = 'sub-card';
            bar.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; align-items:center;';
            bar.innerHTML = `<span style="font-size:11px; color:#67e8f9;">DECAY MODE:</span>`;
            ['VERBATIM', 'CAESURA', 'STONE', 'BONE', 'NURSERY'].forEach(m => {
                const b = document.createElement('button');
                b.className = `btn-ui ${CompactedHistoryEngine.decayMode === m ? 'active' : ''}`;
                b.textContent = m;
                b.onclick = () => { CompactedHistoryEngine.decayMode = m; this.renderModal(); };
                bar.appendChild(b);
            });
            const er = document.createElement('button');
            er.className = 'btn-ui amber';
            er.textContent = 'ERODE +1 STAGE';
            er.onclick = () => { CompactedHistoryEngine.erodeAllPackets(); this.renderModal(); };
            bar.appendChild(er);
            bodyEl.appendChild(bar);

            const pGrid = document.createElement('div');
            pGrid.className = 'grid-2';
            FOLK_POEMS_11.forEach(p => {
                const text = CompactedHistoryEngine.applySemanticDecay(p.verbatim, CompactedHistoryEngine.decayMode);
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.innerHTML = `<div style="font-weight:700; color:#fde68a;">${p.title} <span class="badge">${p.epistemicClass}</span></div><div style="font-size:11px; color:#e2e8f0; margin:4px 0; font-style:italic;">"${text}"</div><div style="font-size:10px; color:#94a3b8;">Ceiling: ${p.ceiling} • Counter: #${p.counterId} • Fossils: ${p.fossils.join(', ')}</div>`;
                pGrid.appendChild(c);
            });
            bodyEl.appendChild(pGrid);
            if (CompactedHistoryEngine.packets.length) {
                const hCard = document.createElement('div');
                hCard.className = 'sub-card';
                hCard.innerHTML = `<div style="color:#c084fc; font-weight:700;">LIVE 5-STAGE COMPACTED HISTORY & 19 TOMBSTONES</div>${CompactedHistoryEngine.packets.slice(0, 4).map(pk => `<div style="font-size:10px; color:#cbd5e1; margin-top:3px;">${pk.renderedText}</div>`).join('')}`;
                bodyEl.appendChild(hCard);
            }
        } else if (GameState.activeTab === 'TALLIES') {
            const mintBtn = document.createElement('button');
            mintBtn.className = 'btn-ui amber';
            mintBtn.textContent = 'MINT NEW RÚNAKEFLI STOCK/FOIL STICK (+10 FUEL)';
            mintBtn.onclick = () => { GameState.talliesLedger.unshift(RunicTallyEngine.mintSplitTally('aethel', 'DISPATCH', 'BARRIER_FUEL', 10)); this.renderModal(); };
            bodyEl.appendChild(mintBtn);
            const g = document.createElement('div');
            g.className = 'grid-2';
            GameState.talliesLedger.forEach(t => {
                const v = RunicTallyEngine.verifySplitTally(t.stockShard, t.foilShard);
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.innerHTML = `<div style="color:#fde68a; font-weight:700;">${t.seal} ${t.formula}</div><div style="font-size:12px; color:#22d3ee; margin:3px 0;">${t.runes}</div><div style="font-size:11px; color:#cbd5e1;">Notches: ${t.notches} • <b>${v.reason}</b></div>`;
                g.appendChild(c);
            });
            bodyEl.appendChild(g);
        } else {
            this.renderCodexSkillsAndEndgame(bodyEl);
        }
    },

    renderCodexSkillsAndEndgame(bodyEl) {
        if (GameState.activeTab === 'SKILLS') {
            const note = document.createElement('div');
            note.className = 'sub-card';
            note.innerHTML = `<div style="font-size:11px; color:#67e8f9;">Canonical <b>56-Skill Matrix</b> (10 Core + 12 Combat + 34 Jobs) • True Master Cap: <b>150/200</b> • Differential Atrophy &gt;185: <b>1.50/d</b> Combat vs. <b>0.20/d</b> Practical • Perfect Breakthrough: 3+ skills &gt;195.</div>`;
            bodyEl.appendChild(note);
            const g = document.createElement('div');
            g.className = 'grid-3';
            SKILL_MATRIX_56.forEach(sk => {
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.innerHTML = `<div style="font-size:11px; font-weight:700; color:#fde68a;">${sk.name}</div><div style="font-size:10px; color:#94a3b8;">${sk.group} T${sk.tier} • ${sk.seat.toUpperCase()} • ${sk.points.toFixed(1)}/200 (${sk.atrophyClass})</div>`;
                g.appendChild(c);
            });
            bodyEl.appendChild(g);
            return;
        }

        bodyEl.innerHTML = `<div class="sub-card"><div style="color:#fca5a5; font-weight:700;">TERMINUS QUARRY & THE ENDGAME TRINITY</div><div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Current Endgame State: <b>${GameState.endgameState || 'ACTIVE SEEKER'}</b> • Quarry Hours: ${GameState.quarryHours}</div></div>`;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px;';
        [
            ['ADVANCE 14-DAY SHIFT', () => { advanceDayAndShift(14); this.renderModal(); }],
            ['REMAND TO TERMINUS QUARRY', () => { GameState.mode = 'QUARRY'; GameState.quarryHours = 8; this.toast('Remanded to Terminus Prison Quarry!'); this.renderModal(); }],
            ['OUROBOROS LOOP RESET', () => { GameState.endgameState = 'OUROBOROS'; CompactedHistoryEngine.erodeAllPackets(); advanceDayAndShift(14); this.toast('Ouroboros Loop engaged — History compacted!'); this.renderModal(); }],
            ['5D CUSTODIAN ASCENSION', () => { GameState.endgameState = 'CUSTODIAN'; this.toast('Ascended as 5D Custodian of Aethelgard!'); this.renderModal(); }],
            ['60S WALK-AWAY BLACKOUT', () => { GameState.endgameState = 'BLACKOUT'; this.toast('Walked away into the White Void Blackout.'); this.renderModal(); }]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button');
            b.className = 'btn-ui';
            b.textContent = lbl;
            b.onclick = fn;
            row.appendChild(b);
        });
        bodyEl.appendChild(row);
    }
};
