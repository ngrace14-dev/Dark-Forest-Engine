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
        let best = { kind: 'HOUSE', data: CHAINED_SETTLEMENTS_20[0], dist: 9999 };
        for (const h of CHAINED_SETTLEMENTS_20) {
            const d = Math.hypot(h.x - GameState.x, h.z - GameState.z);
            if (d < best.dist) best = { kind: h.kind === 'SANCTUARY' ? 'AEGIS_REST' : 'HOUSE', data: h, dist: d };
        }
        for (const [k, s] of Object.entries(SANCTUARIES)) {
            if (k === 'epitaph' && !GameState.epitaphFound) continue;
            const d = Math.hypot(s.x - GameState.x, s.z - GameState.z);
            if (d < best.dist) best = { kind: k.toUpperCase(), data: s, dist: d };
        }
        return best;
    },

    syncHud() {
        if (typeof document === 'undefined' || !document.getElementById('hud-clock')) return;
        const hc = this._hudCache || (this._hudCache = (typeof createHudDiffCache === 'function' ? createHudDiffCache() : null));
        const setTxt = (id, v) => { if (hc) hc.setText(id, v); else { const e = document.getElementById(id); if (e) e.textContent = v; } };
        const setW = (id, v) => { if (hc) hc.setStyle(id, 'width', v); else { const e = document.getElementById(id); if (e) e.style.width = v; } };
        const setCls = (id, cls, f) => { if (hc) hc.setClassToggle(id, cls, f); else document.getElementById(id)?.classList.toggle(cls, f); };
        const setHtml = (id, h) => { if (hc) hc.setHtml(id, h); else { const e = document.getElementById(id); if (e) e.innerHTML = h; } };

        const hh = String(Math.floor(GameState.clock)).padStart(2, '0');
        const mm = String(Math.floor((GameState.clock % 1) * 60)).padStart(2, '0');
        setTxt('hud-clock', `DAY ${GameState.day}/14 • ${hh}:${mm}`);
        setTxt('hud-hp-txt', `${Math.round(GameState.hp)} / ${GameState.maxHp}`);
        setW('hud-hp-bar', `${Math.max(0, Math.min(100, (GameState.hp / GameState.maxHp) * 100))}%`);
        setTxt('hud-ward-txt', GameState._staminaExhausted ? `EXHAUSTED (${Math.round(GameState.ward)}%)` : `${Math.round(GameState.ward)}%`);
        setW('hud-ward-bar', `${Math.max(0, Math.min(100, GameState.ward))}%`);
        const wardBarEl = document.getElementById('hud-ward-bar');
        if (wardBarEl) {
            wardBarEl.style.background = GameState._staminaExhausted ? '#ef4444' : (GameState.ward < 25 ? '#f59e0b' : '#22d3ee');
        }
        setTxt('hud-hunger', `${Math.round(GameState.hunger)}%`);
        setTxt('hud-warmth', `${Math.round(GameState.warmth)}%`);
        setTxt('hud-tallies', GameState.tallies);
        setTxt('hud-fuel', GameState.fuel);
        setTxt('hud-density', GameState.sensoryVoid ? '0 (VOID)' : GameState.storyDensity);
        setTxt('hud-heat', `${GameState.heat}/600`);
        setTxt('hud-identity', (GameState.wendigoForm || GameState.vampire) ? Feral.name() : GameState.sworn ? 'SWORN SHADE' : (GameState.mode === 'QUARRY' ? 'TERMINUS QUARRY' : (GameState.title ? GameState.title.toUpperCase() : 'SEEKER')));

        const near = this.nearestSite();
        const tile = TileGrid5x5.toTile(GameState.x, GameState.z);
        const biome = RelativityTimeSystem.getBiome(GameState.x, GameState.z);
        const distMiRaw = Math.hypot(GameState.x, GameState.z) / WORLD_SCALE.UNITS_PER_MILE;
        const distMi = distMiRaw < 10 ? distMiRaw.toFixed(2) : Math.round(distMiRaw);
        setTxt('hud-site-name', MicroPhysicsAndVoid.corruptLabel(near.dist < 32 ? near.data.name.toUpperCase() : `${biome.replace('_', ' ')} (${distMi} MI • NEAR: ${near.data.name.toUpperCase()})`));
        setTxt('hud-coords', DFE_DEV ? `XZ: (${Math.round(GameState.x)}, ${Math.round(GameState.z)}) • ${distMi} mi • Tile [${tile.key}] • Drift ${TileGrid5x5.currentDenaryDrift}x` : `${distMi} mi from the Capital`);
        const nearNode = WorldNodesSystem.findNearestNode(GameState.x, GameState.z, 7.5);
        const nearPortal = (typeof World3D !== 'undefined' && World3D.findNearestWeavePortal) ? World3D.findNearestWeavePortal(6.5) : null;
        const carried = WorldNodesSystem.carriedActorId ? WorldNodesSystem.getActor(WorldNodesSystem.carriedActorId) : null;
        let promptTxt = 'Move [WASD] • Strike [J] • Look around [SITE]';
        if (carried && nearNode?.kind === 'CAGE') promptTxt = `[E] LOCK ${carried.name.toUpperCase()} IN ${nearNode.data.name.toUpperCase()} • [R] DROP/BIND`;
        else if (carried) promptTxt = `Carrying ${carried.name} • Walk to a Cage [E] or [R] Drop/Bind`;
        else if (nearPortal) promptTxt = nearPortal.type === 'PURPLE_POCKET'
            ? `[E] SCRY PURPLE POCKET PORTAL (PARTY ONLY · CANNOT ENTER)`
            : `[E] ENTER THE WEAVE MAGIC TAVERN (${nearPortal.isRandomWorldDoor ? (nearPortal.settlementName || 'RANDOM DOOR') : 'PLAYER PORTAL'})`;
        else if (nearNode?.kind === 'ACTOR') promptTxt = nearNode.data.isKO ? `[E] PICK UP KO'D ${nearNode.data.name.toUpperCase()}` : `[E] TALK (KENSHI) TO ${nearNode.data.name.toUpperCase()} • [J] STRIKE/KO`;
        else if (nearNode?.kind === 'BOARD') promptTxt = `[E] OPEN ${nearNode.data.name.toUpperCase()} (JOB & CAREERS BOARD)`;
        else if (nearNode?.kind === 'CAGE') promptTxt = `[E] INSPECT ${nearNode.data.name.toUpperCase()} (${nearNode.data.prisoners.length} Caged)`;
        else if (Fuel.cartAt(GameState.x, GameState.z)) promptTxt = '[E] PLAN A RAID ON THE CONVOY\'S FUEL';
        else if (Feral.corpse()) promptTxt = '[E] FEED ON THE CORPSE';
        else if (!HeraldSeedLifecycle.seedNode.pickedUp && Math.hypot(HeraldSeedLifecycle.seedNode.x - GameState.x, HeraldSeedLifecycle.seedNode.z - GameState.z) < 10) promptTxt = '[E] PICK UP LUMINOUS SEED (HERALD LIFECYCLE)';
        else if (HeraldSeedLifecycle.carryingSeed && Math.hypot(SANCTUARIES.world_tree.x - GameState.x, SANCTUARIES.world_tree.z - GameState.z) < 16) promptTxt = '[E] PLANT SEED INTO WORLD-TREE';
        setTxt('hud-prompt', promptTxt);
        setTxt('btn-cam', GameState.camMode === 'ISO' ? '[V] View: High' : '[V] View: Close');
        if (DFE_DEV) document.getElementById('btn-forge')?.style.removeProperty('display');
        setCls('btn-focus', 'active', GameState.focusActive);
        setCls('btn-void', 'active', GameState.sensoryVoid);
        setCls('btn-cinema', 'active', Boolean(GameState.classicCinema));
        setCls('btn-settings', 'active', GameState.activeModal === 'SETTINGS');
        setCls('btn-master-menu', 'active', GameState.activeModal === 'MASTER_MENU');
        setCls('btn-items', 'active', GameState.activeModal === 'MASTER_MENU' && GameState.masterSection === 'INVENTORY');
        setCls('btn-magic', 'active', GameState.activeModal === 'MASTER_MENU' && GameState.masterSection === 'MAGIC');
        if (typeof OblivionMasterMenu !== 'undefined') OblivionMasterMenu.syncHudExtras(setTxt, setW);

        const pills = [];
        if (GameState._staminaExhausted) pills.push(`<span class="badge" style="color:#fca5a5; border-color:#ef4444;">STAMINA EXHAUSTED</span>`);
        if (GameState.playerAutoDodge) pills.push(`<span class="badge" style="color:#67e8f9; border-color:#06b6d4;">AUTO-DODGE [0]</span>`);
        if (GameState.playerAutoBlock) {
            const blkProf = (typeof SkillEngine !== 'undefined' && SkillEngine.getMeleeDefenseProfile) ? SkillEngine.getMeleeDefenseProfile() : null;
            const pctStr = blkProf ? ` ${Math.round(blkProf.effectiveChance * 100)}%` : '';
            pills.push(`<span class="badge" style="color:#67e8f9; border-color:#06b6d4;">🛡️ AUTO-BLOCK [9]${pctStr}</span>`);
        }
        if (GameState.classicCinema) pills.push(`<span class="badge" style="color:#f8fafc; border-color:#cbd5e1;">1931 CINEMA B&amp;W</span>`);
        if (GameState.fxSettings && !GameState.fxSettings.enabled) pills.push(`<span class="badge" style="color:#94a3b8; border-color:#475569;">COMBAT FX: OFF</span>`);
        if (RelativityTimeSystem.inTimeDilation) pills.push(`<span class="badge" style="color:#67e8f9; border-color:#22d3ee;">TIME DILATION (+${RelativityTimeSystem.dilationDaysRemaining}D)</span>`);
        if (carried) pills.push(`<span class="badge" style="color:#fbbf24;">CARRYING: ${carried.name}</span>`);
        if (HeraldSeedLifecycle.carryingSeed) pills.push(`<span class="badge" style="color:#4ade80;">CARRYING SEED (-WARMTH)</span>`);
        if (GameState.foundationFireTimer > 0) pills.push(`<span class="badge" style="color:#fbbf24; border-color:#f59e0b;">FOUNDATION FIRE +200%</span>`);
        if (GameState.crowAwakened) pills.push(`<span class="badge" style="color:#22d3ee;">CROW 1.5x WARD</span>`);
        if (GameState.orbMarkActive) pills.push(`<span class="badge" style="color:#fca5a5;">HUNTSMAN MARK</span>`);
        if (GameState.heraldOfSeed) pills.push(`<span class="badge" style="color:#4ade80;">HERALD OF THE SEED</span>`);
        if (GameState.perfectBreakthrough) pills.push(`<span class="badge" style="color:#e879f9;">195+ BREAKTHROUGH</span>`);
        if (MicroPhysicsAndVoid.voidTaint > 0) pills.push(`<span class="badge" style="color:#c084fc;">VOID TAINT ${Math.round(MicroPhysicsAndVoid.voidTaint * 100)}% (${MicroPhysicsAndVoid.weibullBloomMult}x)</span>`);
        if (GeometerSystem.entropyMultiplier > 1) pills.push(`<span class="badge" style="color:#f43f5e;">10x ENTROPY / 2.5x SURGE</span>`);
        const shadeHouse = NOBLE_HOUSES_19[EntropyShadeSystem.currentVillageIdx];
        if (shadeHouse) pills.push(`<span class="badge" style="color:#d8b4fe;">SHADE @ ${shadeHouse.seat.toUpperCase()}</span>`);
        if (GameState.onWall) pills.push(`<span class="badge" style="color:#38bdf8; border-color:#0284c7;">WALL-RUN (${GameState.wallSide < 0 ? 'L' : 'R'})</span>`);
        else if (!GameState.onGround && GameState.coyoteTimer > 0) pills.push(`<span class="badge" style="color:#fbbf24;">COYOTE ${GameState.coyoteTimer.toFixed(2)}s</span>`);
        if (typeof NavigationAgendaSystem !== 'undefined') {
            const safe = NavigationAgendaSystem.isAnchoredSafe(GameState.x, GameState.z);
            pills.push(`<span class="badge" style="color:${safe ? '#34d399' : '#fca5a5'};">${safe ? 'SAFE ANCHORED' : 'EXPOSED CHURN'}</span>`);
            if (NavigationAgendaSystem.worldFeed.length) {
                pills.push(`<span class="badge" style="color:#bae6fd;">${NavigationAgendaSystem.worldFeed[0]}</span>`);
            }
        }
        if (typeof TomographicPipeline !== 'undefined' && TomographicPipeline.enabled) {
            pills.push(`<span class="badge" style="color:#38bdf8; border-color:#0284c7;">MRI SLICE ${Math.round(TomographicPipeline.clipMax * 48)}/48</span>`);
        }
        if (typeof CoopSessionManager !== 'undefined' && CoopSessionManager.mode !== 'OFFLINE') {
            const pCnt = CoopSessionManager.getPeers().length;
            pills.push(`<span class="badge" style="color:#67e8f9; border-color:#22d3ee;">CO-OP ${CoopSessionManager.mode === 'WEBSOCKET' ? 'WS' : 'LOCAL'} (${pCnt + 1}P)</span>`);
        }
        if (typeof WeaveEngine !== 'undefined' && GameState.weaveState) {
            const wt = WeaveEngine.getWeaveTelemetry(GameState.weaveState);
            if (wt.unlocked) pills.push(`<span class="badge" style="color:#38bdf8; border-color:#0ea5e9;">THE WEAVE (${wt.activeRandomDoors}/50 DOORS)</span>`);
            if (GameState.hasAncientTome || GameState.weaveState.hasAncientTome) pills.push(`<span class="badge" style="color:#c084fc; border-color:#9333ea;">POCKET TOME (${wt.pocketItems} STORED)</span>`);
        }
        setHtml('hud-status-pills', pills.join(''));
    },

    openMasterMenu(section = null, subTab = null) {
        if (section) GameState.masterSection = section;
        if (subTab) {
            if (GameState.masterSection === 'CHARACTER') GameState.charSubTab = subTab;
            else if (GameState.masterSection === 'INVENTORY') GameState.itemFilter = subTab;
            else if (GameState.masterSection === 'MAGIC') GameState.magicFilter = subTab;
        }
        this.openModal('MASTER_MENU');
    },

    openModal(kind, tab) {
        // [M] opens the world map; the older text atlas stays reachable from it as 'Dreams & news'
        if (kind === 'ATLAS' && tab !== 'LORE' && typeof WorldMapView !== 'undefined') {
            this.closeModal();
            GameState.activeModal = 'WORLD_MAP';
            WorldMapView.open();
            return;
        }
        if (typeof WorldMapView !== 'undefined') WorldMapView.close();
        GameState.activeModal = kind;
        if (tab) GameState.activeTab = tab;
        document.getElementById('master-modal').classList.remove('hidden');
        this.renderModal();
    },

    closeModal() {
        if (typeof WorldMapView !== 'undefined') WorldMapView.close();
        GameState.activeModal = null;
        document.getElementById('master-modal').classList.add('hidden');
        document.getElementById('modal-pillars')?.classList.add('hidden');
    },

    buildAsciiAtlas() {
        const W = 56, H = 18;
        const SPAN = WORLD_SCALE.MOUNTAIN_OUTER_RADIUS; // 2500 -> encompasses 4000u Forest + 100-mi Mountain Ring
        const grid = Array.from({ length: H }, (_, gy) => Array.from({ length: W }, (__, gx) => {
            const wx = ((gx / (W - 1)) * 2 - 1) * SPAN;
            const wz = ((gy / (H - 1)) * 2 - 1) * SPAN;
            const r = Math.hypot(wx, wz);
            if (r > WORLD_SCALE.MOUNTAIN_OUTER_RADIUS) return '~';
            if (r > WORLD_SCALE.FOREST_RADIUS) return '^';
            return '.';
        }));
        const mapX = (wx) => Math.max(0, Math.min(W - 1, Math.round(((wx + SPAN) / (SPAN * 2)) * (W - 1))));
        const mapY = (wz) => Math.max(0, Math.min(H - 1, Math.round(((wz + SPAN) / (SPAN * 2)) * (H - 1))));
        // Plot single non-branching King's Chain links (0 -> 1 -> ... -> 19)
        for (let i = 0; i < CHAINED_SETTLEMENTS_20.length - 1; i++) {
            const a = CHAINED_SETTLEMENTS_20[i], b = CHAINED_SETTLEMENTS_20[i + 1];
            for (let s = 1; s < 10; s++) {
                const u = s / 10;
                const px = mapX(a.x + (b.x - a.x) * u);
                const py = mapY(a.z + (b.z - a.z) * u);
                if (grid[py][px] === '.' || grid[py][px] === '^') grid[py][px] = '-';
            }
        }
        CHAINED_SETTLEMENTS_20.forEach(h => {
            const ch = h.id === 'aethel' ? 'C' : (h.id === 'terminus' ? 'G' : (h.id === 'aegis_rest' ? 'A' : (h.blessed10 ? 'B' : 'h')));
            grid[mapY(h.z)][mapX(h.x)] = ch;
        });
        if (GameState.epitaphFound) grid[mapY(SANCTUARIES.epitaph.z)][mapX(SANCTUARIES.epitaph.x)] = 'E';
        grid[mapY(SANCTUARIES.world_tree.z)][mapX(SANCTUARIES.world_tree.x)] = 'T';
        grid[mapY(SANCTUARIES.beacon_city.z)][mapX(SANCTUARIES.beacon_city.x)] = 'O';
        if (typeof CoopSessionManager !== 'undefined') {
            CoopSessionManager.getPeers().forEach(p => { grid[mapY(p.z)][mapX(p.x)] = 'P'; });
        }
        grid[mapY(GameState.z)][mapX(GameState.x)] = '@';
        return grid.map(r => r.join('')).join('\n') + '\nLegend: [@] You  [P] Co-Op Ally  [C] Citadel  [B] Blessed-10  [h] Tributary  [A] Aegis Rest  [G] Terminus Gate  [-] Linear Chain  [^] 100-Mi Mountains  [~] Dunes  [E] Epitaph';
    },

    renderModal() {
        const titleEl = document.getElementById('modal-title');
        const subEl = document.getElementById('modal-sub');
        const pillarsEl = document.getElementById('modal-pillars');
        const tabsEl = document.getElementById('modal-tabs');
        const bodyEl = document.getElementById('modal-body');
        if (pillarsEl) { pillarsEl.innerHTML = ''; pillarsEl.classList.add('hidden'); }
        tabsEl.innerHTML = '';
        bodyEl.innerHTML = '';

        if (GameState.activeModal === 'MASTER_MENU' && typeof OblivionMasterMenu !== 'undefined') {
            OblivionMasterMenu.render(titleEl, subEl, pillarsEl, tabsEl, bodyEl);
        } else if (GameState.activeModal === 'ATLAS') {
            this.renderAtlasModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'OBSERVATORY') {
            this.renderObservatoryModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'TACTICAL') {
            this.renderTacticalModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'ASSET_FORGE') {
            this.renderAssetForgeModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'SETTINGS') {
            this.renderSettingsModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'TRADE') {
            this.renderTradeModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'QUEST_BOARD') {
            this.renderQuestBoardModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'WEAVE_TAVERN') {
            this.renderWeaveTavernModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'POCKET_SCRY') {
            this.renderPocketScryModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'FLESH') {
            this.renderFleshModal(titleEl, subEl, bodyEl);
        } else if (GameState.activeModal === 'SITE') {
            this.renderSiteModal(titleEl, subEl, tabsEl, bodyEl);
        } else {
            this.renderCodexModal(titleEl, subEl, tabsEl, bodyEl);
        }
    },

    renderAtlasModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'DREAMS & NEWS';
        subEl.textContent = 'What the crows have seen';
        bodyEl.innerHTML = '';
        if (typeof NavigationAgendaSystem !== 'undefined') {
            const feedCard = document.createElement('div');
            feedCard.className = 'sub-card';
            feedCard.style.marginTop = '8px';
            const lodTxt = NavigationAgendaSystem.lodStats
                ? ` • Ring LOD: ${NavigationAgendaSystem.lodStats.fullPhys} Full / ${NavigationAgendaSystem.lodStats.macroRail} Macro (${NavigationAgendaSystem.lodStats.cpuSavedPct}% CPU Saved)`
                : '';
            feedCard.innerHTML = `<div style="color:#38bdf8; font-weight:700; margin-bottom:4px;">LIVE KENSHI EMERGENT WORLD FEED (Deliveries: ${NavigationAgendaSystem.deliveriesCount} • NPC Barters: ${NavigationAgendaSystem.npcTradesCount} • Shade Hits: ${WorldCollisionSystem.shadeCollisions} • Snitches: ${NavigationAgendaSystem.snitchCount} • Barrier Blocks: ${NavigationAgendaSystem.barrierBlocksCount || 0}${lodTxt})</div>` +
                (NavigationAgendaSystem.worldFeed.slice(0, 6).map(l => `<div style="font-size:11px; color:#cbd5e1;">${l}</div>`).join('') || '<div style="font-size:11px; color:#64748b;">Caravans patrolling roads...</div>');
            bodyEl.appendChild(feedCard);
        }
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
        const kLimbs = typeof World3D !== 'undefined' ? World3D.playerKinematics?.state?.damage?.limbs : null;
        const badges = LIMB_KEYS.map(k => {
            const ks = kLimbs?.[k];
            const st = ks?.severed ? 'SEVERED [STUMP]' : (ks?.prosthetic ? `${ks.prosthetic}` : `${Math.round(GameState.limbs[k])}%`);
            const col = ks?.severed ? '#f87171' : (ks?.prosthetic ? '#22d3ee' : '#e2e8f0');
            return `<span class="badge" style="color:${col};">${k}: ${st}</span>`;
        }).join('');
        limbRow.innerHTML = `<div style="font-size:11px; color:#fca5a5; font-weight:700; margin-bottom:4px;">BODY (A LIMB IS LOST AT -100%)</div><div style="display:flex; flex-wrap:wrap; gap:6px;">${badges}</div>`;
        const limbActions = document.createElement('div');
        limbActions.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;';
        const cautBtn = document.createElement('button');
        cautBtn.className = 'btn-ui';
        cautBtn.textContent = 'CAUTERIZE & BANDAGE (5T)';
        cautBtn.onclick = () => {
            if (GameState.tallies < 5) { this.toast('Need 5 Tallies.'); return; }
            GameState.tallies -= 5;
            if (typeof World3D !== 'undefined' && World3D.playerKinematics) World3D.playerKinematics.cauterizeLimbs();
            GameState.bleedingLimbs = 0;
            BetaSFX.coin(); this.toast('Wounds cauterized & bandaged.'); this.renderModal();
        };
        limbActions.appendChild(cautBtn);
        ['L_ARM', 'R_ARM', 'L_LEG', 'R_LEG'].forEach(lk => {
            const ks = kLimbs?.[lk];
            if (ks?.severed || GameState.limbs[lk] <= -100) {
                const pBtn = document.createElement('button');
                pBtn.className = 'btn-ui cyan';
                pBtn.textContent = `ATTACH IRON ${lk} (12T)`;
                pBtn.onclick = () => {
                    if (GameState.tallies < 12) { this.toast('Need 12 Tallies for Runic Iron Prosthetic.'); return; }
                    GameState.tallies -= 12;
                    GameState.limbs[lk] = 115;
                    if (typeof World3D !== 'undefined' && World3D.playerKinematics) World3D.playerKinematics.attachProsthetic(lk, 'IRON_RUNIC');
                    BetaSFX.carve(); this.toast(`Runic Iron Prosthetic fitted to ${lk}!`); this.renderModal();
                };
                limbActions.appendChild(pBtn);
            }
        });
        limbRow.appendChild(limbActions);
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
        const tabs = [['OVERVIEW', '1. Seat & Sanctuaries'], ['PIPELINE', '2. Fuel & the Blessed Ten'], ['ACADEMY', '3. True Masters'], ['CAREERS', '4. Careers Board'], ['POLITICS', '5. Guild, Whispers & Politics']];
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
        } else if (GameState.activeTab === 'POLITICS') {
            this.renderSitePoliticsTab(near, bodyEl);
        } else if (GameState.activeTab === 'PIPELINE') {
            bodyEl.innerHTML = `<div class="grid-2">${FUEL_PIPELINE_8.map(s => `<div class="sub-card"><div style="color:#22d3ee; font-weight:700;">Stage ${s.stage}: ${s.name}</div><div style="font-size:11px; color:#cbd5e1;">Houses: ${s.houses.join(', ').toUpperCase()}</div><div style="font-size:10px; color:#94a3b8;">${s.input} → ${s.output} (Stock: ${s.stock})</div></div>`).join('')}</div>`;
            const b10 = document.createElement('div');
            b10.className = 'sub-card';
            b10.innerHTML = `<div style="color:#fde68a; font-weight:700; margin-bottom:4px;">THE BLESSED TEN AND THE NINETEEN HOUSES</div><div class="grid-3">${NOBLE_HOUSES_19.map(h => `<div style="font-size:10px; border-left:2px solid ${h.blessed10 ? '#fbbf24' : '#475569'}; padding-left:6px;"><b>#${h.blessedRank} ${h.name}</b><br><span style="color:#94a3b8;">${h.seat} • ${h.memoryFrame}</span></div>`).join('')}</div>`;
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
            btnWine.textContent = h.id === 'aethel' ? 'INSPECT UNDERCROFT (ROYAL SPICED WINE)' : (Fuel.days(h.id) - Fuel.CRATE_DAYS >= 7 - ((GameState.fuelClock || 0) % 7) ? 'SIPHON SPARE FUEL (+HEAT)' : 'PLAN A RAID ON THE LAST STORES');
            btnWine.onclick = () => {
                if (h.id === 'aethel') {
                    GameState.undercroftInspected = true;
                    GameState.hp = GameState.maxHp;
                    CompactedHistoryEngine.mintFactPacket('AETHEL', 'Royal Undercroft Vampire Inquest', 'Discovered the chained proto-wendigo bled for Royal Spiced Wine.', 'THE_CROWN', 'INSTITUTIONAL_REVISION');
                    this.toast('Undercroft Inspected: Royal Spiced Wine vitae logged!');
                } else if (!Fuel.take(h.id)) {
                    if (Fuel.down(h.id)) this.toast(`${h.seat} has no fuel left to take.`);
                    else { this.closeModal(); Raid.open({ village: h.id }); return; }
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
                <div style="color:#fbbf24; font-weight:700;">${GameState.epitaphFound ? 'EPITAPH (#21) & ' : ''}AEGI'S REST (4 PARAGONS)</div>
                ${GameState.epitaphFound ? `<div style="font-size:10px; color:#cbd5e1; margin:4px 0;">Epitaph Sigil: ${SANCTUARIES.epitaph.sigil}</div>` : ''}
                <div style="font-size:10px; color:#94a3b8;">${SANCTUARIES.aegis_rest.paragons.map(p => `• <b>${p.name}</b>: ${p.discipline}`).join('<br>')}</div>
            </div>
            <div class="sub-card">
                <div style="color:#4ade80; font-weight:700;">WORLD-TREE, 300 SIEGE, VOID GAUNTLET & TRINITY</div>
                <div style="font-size:10px; color:#cbd5e1; margin:4px 0;">Quick Travel / Sanctuary Rites:</div>
            </div>
        `;
        const rites = sWrap.children[1];
        [
            ['WARP EPITAPH & STEAL GREAT-CLEAVER', () => { GameState.x = SANCTUARIES.epitaph.x; GameState.z = SANCTUARIES.epitaph.z; SANCTUARIES.epitaph.cleaverStolen = true; GameState.epitaphTruthWitnessed = true; GameState.witnessedCosmologicalTruth = true; SkillEngine.evolveInField('LORE', 8); this.toast('Witnessed Epitaph 18,000y Ledger & Korvan Great-Cleaver!'); }],
            ['WARP AEGI\'S REST', () => { GameState.x = SANCTUARIES.aegis_rest.x; GameState.z = SANCTUARIES.aegis_rest.z; this.toast('Arrived at Aegis Rest (Origin Natives).'); }],
            ['WORLD-TREE SEED BARGAIN', () => { GameState.x = -95; GameState.z = -20; GameState.heraldOfSeed = true; GameState.storyDensity += 10; this.toast('Pact sealed: You are a Herald of the Seed!'); }],
            ['300-GUARDIAN SIEGE / CAUSAL FRACTAL BLADE', () => { GameState.siegeActive = true; GameState.siegeWave++; GameState.fractalBladeUnlocked = true; GameState.beaconShattered = true; this.toast(`300-Guardian Siege Wave ${GameState.siegeWave} — Causal Fractal Blade & Beacon Core Shattered!`); }]
        ].filter(([lbl]) => GameState.epitaphFound || !lbl.includes('EPITAPH')).forEach(([lbl, fn]) => {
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
        titleEl.textContent = 'MASTER CODEX & GENERAL LEDGER [L] // PHASES 1–6 + 2.1–2.5';
        subEl.textContent = `Day ${GameState.day}/14 • Shift #${GameState.shiftCount} • Decay Mode: ${CompactedHistoryEngine.decayMode}`;
        const tabs = [['POEMS', '1. 11 Poems & History'], ['TALLIES', '2. Rúnakefli Stock/Foil'], ['SKILLS', '3. Skills'], ['ENDGAME', '4. Quarry & Endgame Trinity'], ['KORVAN', '5. Korvan, Huntsman & Parity'], ['INTEL', '6. Info Economy & Intel'], ['STORY_LOOPS', '7. Story Loops']];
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
        } else if (GameState.activeTab === 'KORVAN') {
            this.renderKorvanTab(bodyEl);
        } else if (GameState.activeTab === 'INTEL') {
            this.renderInfoEconomyTab(bodyEl);
        } else if (GameState.activeTab === 'STORY_LOOPS') {
            this.renderStoryLoopsTab(bodyEl);
        } else {
            this.renderCodexSkillsAndEndgame(bodyEl);
        }
    },

    renderStoryLoopsTab(bodyEl) {
        if (typeof StoryLoopEngine === 'undefined') { bodyEl.innerHTML = `<div class="sub-card">StoryLoopEngine unavailable.</div>`; return; }
        const near = this.nearestSite?.();
        const houseName = near?.kind === 'HOUSE' ? near.data.name : 'House Terminus';
        const houseId = near?.kind === 'HOUSE' ? near.data.id : 'terminus';
        const settlementName = near?.data?.seat || near?.data?.name || "World's End Gate";
        if (!GameState.storyCascade) {
            GameState.storyCascade = StoryLoopEngine.synthesizeCanonicalCascade({
                archetype: 'FUEL_LEDGER_PARADOX', day: GameState.day, shiftCount: GameState.shiftCount,
                houseId, houseName, settlementName, fuel: Math.max(1, GameState.fuel || 4), blindSpotEntropy: 42
            });
        }
        const cas = GameState.storyCascade;
        const beat = StoryLoopEngine.getCurrentBeat(cas);
        const aud = cas.audit || StoryLoopEngine.auditCascade(cas);

        const bar = document.createElement('div');
        bar.className = 'sub-card';
        bar.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;"><div style="color:#fde68a;font-weight:700;">CASCADING STORY LOOPS // MACRO → MICRO</div><span class="badge" style="color:${aud.valid ? '#34d399' : '#f87171'};">AUDIT ${aud.valid ? 'PASS' : 'FAIL'} (${aud.score}/100)</span></div>`;
        const archRow = document.createElement('div');
        archRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        [['FUEL_LEDGER_PARADOX', 'Fuel Paradox'], ['AQUIFER_MIRAGE_COLLAPSE', 'Dry Siphon'], ['SIX_THOUSAND_YEAR_BOLT', 'Link #14 (6k Gap)'], ['PALE_CAP_CULTIVATION_TRAP', '5% Huntsman Trap']].forEach(([arch, lbl]) => {
            const b = document.createElement('button');
            b.className = `btn-ui ${cas.archetype === arch ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = () => {
                GameState.storyCascade = StoryLoopEngine.synthesizeCanonicalCascade({
                    archetype: arch, day: GameState.day, shiftCount: GameState.shiftCount,
                    houseId, houseName, settlementName, fuel: Math.max(1, GameState.fuel || 4), blindSpotEntropy: 42
                });
                this.renderModal();
            };
            archRow.appendChild(b);
        });
        bar.appendChild(archRow);
        bodyEl.appendChild(bar);
        this.renderStoryLoopStageCard(bodyEl, cas, beat, aud, { houseId, houseName, settlementName });
    },

    renderStoryLoopStageCard(bodyEl, cas, beat, aud, ctx) {
        const card = document.createElement('div');
        card.className = 'sub-card';
        card.style.borderColor = beat?.quadrant === 'HEAD_FAKE' ? '#f87171' : (beat?.quadrant === 'REHOOK' ? '#c084fc' : '#22d3ee');
        const meta = beat?.concreteLever ? `<div style="font-size:10px;color:#fbbf24;">Specificity: <b>${beat.concreteLever}</b></div>`
            : beat?.frame ? `<div style="font-size:10px;color:#38bdf8;">Question Frame: <b>${beat.frame}</b></div>`
            : beat?.headFakeType ? `<div style="font-size:10px;color:#fca5a5;">Head Fake (${beat.headFakeType}) breaks: <i>"${beat.defaultPrediction}"</i><br><span style="color:#34d399;">Partial Payoff: ${beat.partialPayoff}</span></div>`
            : beat?.connector ? `<div style="font-size:10px;color:#d8b4fe;">Rehook (${beat.connector}) • Pattern Interrupt: <b>${beat.patternInterrupt?.visualCue}</b></div>`
            : (beat?.nextArcHook ? `<div style="font-size:10px;color:#fde68a;">Next Seed: <i>${beat.nextArcHook}</i></div>` : '');
        card.innerHTML = `<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px;"><div style="font-weight:700;color:#67e8f9;">${cas.title}</div><span class="badge">L${(beat?.loopIndex ?? 0) + 1}/${cas.loops.length} • ${beat?.quadrant} ${beat?.cadenceSec ? `(${beat.cadenceSec}s)` : ''}</span></div><div style="font-size:12px;color:#f8fafc;line-height:1.4;margin-bottom:6px;">${beat?.text || ''}</div>${meta}`;
        const btn = document.createElement('button');
        btn.className = beat?.resolved ? 'btn-ui active' : 'btn-ui amber';
        btn.style.marginTop = '8px';
        btn.textContent = beat?.resolved ? 'SYNTHESIZE NEXT CASCADE' : 'ADVANCE LOOP BEAT →';
        btn.onclick = () => {
            if (beat?.resolved) {
                GameState.storyCascade = StoryLoopEngine.synthesizeCanonicalCascade({ ...ctx, day: GameState.day, shiftCount: GameState.shiftCount, fuel: Math.max(1, GameState.fuel || 4), seed: Date.now() & 0xfffffff });
            } else {
                const res = StoryLoopEngine.advanceLoopBeat(cas);
                if (res.patternInterrupt) { BetaSFX?.carve?.(); this.toast(`⚡ PATTERN INTERRUPT [${res.patternInterrupt.visualCue}]`); }
                else if (res.nudgeApplied) { GameState.storyDensity = Number((GameState.storyDensity + res.nudgeApplied.scalarFlux).toFixed(1)); BetaSFX?.coin?.(); }
                if (res.resolved) {
                    const out = cas.macroPayoff?.mechanicalOutcome || {};
                    GameState.tallies += (out.talliesDelta || 25);
                    GameState.storyDensity += (out.storyDensityDelta || 6);
                    GameState.fuel += (out.fuelDelta || 2);
                    GameState.storyCascadeHistory.unshift({ id: cas.id, title: cas.title, day: GameState.day, score: aud.score });
                    CompactedHistoryEngine?.mintFactPacket?.('STORY_CASCADE', cas.title, cas.macroPayoff.text, ctx.houseName, 'VERBATIM');
                    this.toast(`MACRO LOOP 1 RESOLVED! +${out.talliesDelta || 25}T, +${out.fuelDelta || 2} Fuel`);
                }
            }
            this.renderModal(); this.syncHud();
        };
        card.appendChild(btn);
        bodyEl.appendChild(card);
        if (cas.runtime.historyLog.length) {
            const log = document.createElement('div');
            log.className = 'sub-card';
            log.innerHTML = `<div style="color:#94a3b8;font-weight:700;margin-bottom:4px;">SEAM LOG (${cas.runtime.beatsRevealed} beats • ${cas.runtime.partialPayoffsDelivered} payoffs • ${cas.runtime.patternInterruptsFired} interrupts)</div>` + cas.runtime.historyLog.slice(-6).map(e => `<div style="font-size:10px;color:#cbd5e1;margin-top:3px;"><b>[L${e.loopIndex + 1} ${e.quadrant}]</b> ${e.text}</div>`).join('');
            bodyEl.appendChild(log);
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
    },

    renderObservatoryModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'BROKEN REALITY OBSERVATORY [B] // PHASE 2.4 TELEMETRY';
        subEl.textContent = `Blueprint: ${OrphicHydrology.idealBlueprintActive ? 'INTACT' : 'WIPED'} • Entropy: ${GeometerSystem.entropyMultiplier}x • Tidewater Surge: ${OrphicHydrology.tidewaterSurgeMult}x`;

        const gv = GeometerSystem.getHostVisibleState();
        const topGrid = document.createElement('div');
        topGrid.className = 'grid-2';
        topGrid.innerHTML = `
            <div class="sub-card">
                <div style="color:#38bdf8; font-weight:700;">ORPHIC HYDROLOGY & THE GEOMETER (${GeometerSystem.isHostView ? 'HOST_ONLY' : 'CLIENT'})</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Great Lake Sink: (${OrphicHydrology.greatLakeSink.x}, ${OrphicHydrology.greatLakeSink.z}) • 4 Tectonic Vectors + 2 Dune Infinity Feeds</div>
                <div style="font-size:11px; color:#fbbf24;">Dissonance: ${GeometerSystem.geologicalDissonance.toFixed(2)} • ${gv.visible ? `Stage ${gv.stage}: ${gv.dialogue}` : (GeometerSystem.slain ? 'SLAIN (10x Entropy / 2.5x Surge)' : 'Dormant / Redacted')}</div>
            </div>
            <div class="sub-card">
                <div style="color:#a855f7; font-weight:700;">STOCHASTIC MICRO-PHYSICS & WEIBULL VOID</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Material Permutations: ${MicroPhysicsAndVoid.materialPermutations.length} (Ironbark density: ${MicroPhysicsAndVoid.materials.Ironbark.density})</div>
                <div style="font-size:11px; color:#f472b6;">Phase Breaches: ${MicroPhysicsAndVoid.phaseBreaches.length} (5x5 Zones: ${MicroPhysicsAndVoid.corruptionZones.length}) • Void Taint: ${Math.round(MicroPhysicsAndVoid.voidTaint * 100)}% (Weibull: ${MicroPhysicsAndVoid.weibullBloomMult}x, Shatters: ${MicroPhysicsAndVoid.shatterCount})</div>
            </div>
        `;
        bodyEl.appendChild(topGrid);

        const actRow = document.createElement('div');
        actRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px;';
        [
            ['TOGGLE HOST_ONLY VIEW', () => { GeometerSystem.isHostView = !GeometerSystem.isHostView; this.renderModal(); }],
            ['SPIKE DISSONANCE (>0.65)', () => { GeometerSystem.setDissonance(0.85); this.toast('The Geometer manifested (HOST_ONLY)!'); this.renderModal(); }],
            ['SLAY GEOMETER (10x ENTROPY)', () => { const r = GeometerSystem.slayGeometer(); if (r.ok) this.toast('Blueprint wiped: 10x Entropy & 2.5x Tidewater Surge!'); this.renderModal(); }],
            ['+0.35 VOID TAINT (WEIBULL)', () => { const r = MicroPhysicsAndVoid.addVoidTaint(0.35); this.toast(r.shattered ? `VOID SHATTER! ${r.anomaly.id}` : `Weibull Bloom: ${r.weibullBloomMult}x`); this.renderModal(); }],
            ['SIMULATE 1e-5 PERMUTATION', () => { const p = MicroPhysicsAndVoid.rollMaterialPermutation(1e-6); this.toast(p ? `Permuted ${p.pair}` : 'No fracture'); this.renderModal(); }],
            ['SIMULATE 1e-7 PHASE BREACH', () => { const b = MicroPhysicsAndVoid.rollPhaseShiftBreach(1e-8); this.toast(b ? `Quantum Breach -> (${b.to[0]},${b.to[1]}) + 5x5 Zone` : 'Stable'); this.renderModal(); }],
            ['HARVEST NEAREST FLORA', () => { const f = FloraSystem.harvestNearest(GameState.x, GameState.z); this.toast(f ? `Harvested ${f.yieldItem} (+10T)` : 'Move closer to forest flora'); this.renderModal(); }],
            ['TRIGGER CASCADE (NO CLOCK RESET)', () => { const t = TileGrid5x5.toTile(GameState.x, GameState.z); const c = FractalCascadeSystem.recordTileMortality(t.tx, t.tz, 5); if (c) this.toast(`Cascade ${c.id}: ${(c.affectedRatio * 100).toFixed(1)}% tiles fractured!`); this.renderModal(); }]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button');
            b.className = 'btn-ui';
            b.textContent = lbl;
            b.onclick = fn;
            actRow.appendChild(b);
        });
        bodyEl.appendChild(actRow);

        const cWrap = document.createElement('div');
        cWrap.className = 'grid-2';
        FractalCascadeSystem.guildContracts.slice(0, 6).forEach(ct => {
            const card = document.createElement('div');
            card.className = 'sub-card';
            card.innerHTML = `<div style="font-weight:700; color:#fde68a;">${ct.title} <span class="badge">${ct.kind}</span></div><div style="font-size:10px; color:#94a3b8;">Reward: +${ct.rewardTallies}T • ${ct.resolved ? 'RESOLVED' : 'OPEN'}</div>`;
            if (!ct.resolved) {
                const b = document.createElement('button');
                b.className = 'btn-ui amber';
                b.style.marginTop = '4px';
                b.textContent = 'COMPLETE CONTRACT';
                b.onclick = () => { FractalCascadeSystem.resolveContract(ct.id); BetaSFX.coin(); this.toast(`Resolved ${ct.id} (+${ct.rewardTallies}T)`); this.renderModal(); };
                card.appendChild(b);
            }
            cWrap.appendChild(card);
        });
        bodyEl.appendChild(cWrap);
    },

    renderSitePoliticsTab(near, bodyEl) {
        const seatId = near.kind === 'HOUSE' ? near.data.id : 'aethel';
        const w = TavernWhisperAndDossier.getDay1Whisper(GameState.day);
        const top = document.createElement('div');
        top.className = 'sub-card';
        top.innerHTML = `<div style="color:#fbbf24; font-weight:700;">DAY-1 TAVERN WHISPERS & GUILD RANK: ${GuildAndPoliticsSystem.ranks[GuildAndPoliticsSystem.guildRankIdx]}</div><div style="font-size:11px; color:#cbd5e1; margin:4px 0; font-style:italic;">"${w}"</div><div style="font-size:11px; color:#67e8f9;">Current House Patron: <b>${GuildAndPoliticsSystem.patronHouseId.toUpperCase()}</b> (Flips: ${GuildAndPoliticsSystem.allegianceHistory.length - 1}) • Favor: ${GameState.houseFavor[seatId] || 40}%</div>`;
        bodyEl.appendChild(top);

        const gRow = document.createElement('div');
        gRow.className = 'grid-2';
        const gCard = document.createElement('div');
        gCard.className = 'sub-card';
        gCard.innerHTML = `<div style="color:#34d399; font-weight:700; margin-bottom:4px;">5 ANIME TROPES & BAD DEALS</div>`;
        GuildAndPoliticsSystem.animeTropes.forEach(tr => {
            const b = document.createElement('button');
            b.className = 'btn-ui';
            b.style.margin = '2px 4px 2px 0';
            b.textContent = `${tr.name}`;
            b.onclick = () => { const r = GuildAndPoliticsSystem.completeAnimeTrope(tr.id); this.toast(`${r.rank} • Completed ${tr.name}`); this.renderModal(); };
            gCard.appendChild(b);
        });
        const hb = document.createElement('button');
        hb.className = 'btn-ui amber'; hb.style.margin = '4px 4px 0 0';
        hb.textContent = 'EXPOSE HIDDEN BAD DEAL (STAGE-0 DOSSIER)';
        hb.onclick = () => { GuildAndPoliticsSystem.executeHiddenBadDeal(seatId, true); this.toast('Trap exposed -> 5-Property Dossier minted to Stage 0!'); this.renderModal(); };
        const bb = document.createElement('button');
        bb.className = 'btn-ui crimson'; bb.style.margin = '4px 4px 0 0';
        bb.textContent = 'BLATANT BAD DEAL (+18 HOUSE FAVOR, 5T)';
        bb.onclick = () => { const r = GuildAndPoliticsSystem.executeBlatantBadDeal(seatId); this.toast(`Blatant Bad Deal: +18 Favor (${r.newFavor}%)`); this.renderModal(); };
        const fl = document.createElement('button');
        fl.className = 'btn-ui'; fl.style.margin = '4px 0 0 0';
        fl.textContent = `FLIP ALLEGIANCE TO ${seatId.toUpperCase()}`;
        fl.onclick = () => { GuildAndPoliticsSystem.flipAllegiance(seatId); this.toast(`Flipped allegiance to ${seatId.toUpperCase()}!`); this.renderModal(); };
        gCard.append(hb, bb, fl);

        const cCard = document.createElement('div');
        cCard.className = 'sub-card';
        const ac = ContractHunterSystem.activeContract;
        cCard.innerHTML = `<div style="color:#c084fc; font-weight:700; margin-bottom:4px;">CONTRACT HUNTER & KNOWN CHARACTERS DOSSIER</div><div style="font-size:11px; color:#cbd5e1; margin-bottom:6px;">${ac ? `Active: ${ac.reagent} (${ac.hunterStatus})` : 'No active liaison contract.'}</div>`;
        if (!ac) {
            const b1 = document.createElement('button'); b1.className = 'btn-ui amber'; b1.textContent = 'ACCEPT LIAISON CONTRACT (5x XP)';
            b1.onclick = () => { ContractHunterSystem.acceptLiaisonContract('gatherer', 'Pale-Cap Extract'); this.toast('Accepted Liaison Contract — Shadow Contract Hunter stalking!'); this.renderModal(); };
            cCard.appendChild(b1);
        } else if (ac.hunterStatus === 'STALKING') {
            const b2 = document.createElement('button'); b2.className = 'btn-ui'; b2.textContent = 'COLLECT REAGENT (TRIGGERS AMBUSH)';
            b2.onclick = () => { ContractHunterSystem.collectObjective(); this.toast('Reagent collected — Contract Hunter ambushing!'); this.renderModal(); };
            cCard.appendChild(b2);
        } else {
            const bw = document.createElement('button'); bw.className = 'btn-ui'; bw.textContent = 'REPEL HUNTER (+55T)';
            bw.onclick = () => { ContractHunterSystem.resolveAmbush(true); this.toast('Hunter repelled (+55T, 5x XP)!'); this.renderModal(); };
            const bl = document.createElement('button'); bl.className = 'btn-ui crimson'; bl.style.marginLeft = '6px'; bl.textContent = 'LOSE AMBUSH (HUNTER REDEEMS)';
            bl.onclick = () => { ContractHunterSystem.resolveAmbush(false); this.toast('Hunter looted contract & reagent and redeemed it at the board!'); this.renderModal(); };
            cCard.append(bw, bl);
        }
        gRow.append(gCard, cCard);
        bodyEl.appendChild(gRow);
    },

    renderKorvanTab(bodyEl) {
        const top = document.createElement('div');
        top.className = 'sub-card';
        top.innerHTML = `<div style="color:#fca5a5; font-weight:700;">${KorvanSystem.name} • MANTLE HOLDER: ${HuntsmanMantleSystem.holderName}</div><div style="font-size:11px; color:#cbd5e1;">Heralds Mutated: ${KorvanSystem.heraldWendigos.length} • 24h Huntsman's Scorn: ${HuntsmanMantleSystem.scornHoursRemaining}h • Baseline: ${HuntsmanMantleSystem.lastHarvestedStats}</div>`;
        bodyEl.appendChild(top);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px;';
        [
            ['MACABRE COMMUNION (MUTATE HERALD)', () => { const r = KorvanSystem.performMacabreCommunion('Commander Lys', 55); this.toast(r.ok ? `Mutated ${r.herald.name}` : r.reason); this.renderModal(); }],
            ['HUNTSMAN MARK CHECK (SENSORY VOID vs HIGH-DENSITY)', () => { const r = HuntsmanMantleSystem.evaluateCandidate({ name: 'Seeker', stats: 110, storyDensity: GameState.sensoryVoid ? 0 : GameState.storyDensity, sensoryVoid: GameState.sensoryVoid }); this.toast(r.marked ? 'Spherical Idol Marked!' : r.reason); this.renderModal(); }],
            ['BEATDOWN TO 5% HP & 24H SCORN', () => { HuntsmanMantleSystem.inflictBeatdownAndScorn(GameState); this.toast('5% HP beatdown — 24h Huntsman Scorn inflicted!'); this.renderModal(); }],
            ['APPLY T5 CRIME TO NPC (UNIVERSAL PARITY)', () => { const npc = TavernWhisperAndDossier.knownCharacters[0]; const r = ActorHeatSystem.applyCrime(npc, 560, 'Treachery'); this.toast(`${npc.name}: ${r.label} (Bounty Open: ${r.bountyOpen})`); this.renderModal(); }]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button'); b.className = 'btn-ui'; b.textContent = lbl; b.onclick = fn; row.appendChild(b);
        });
        bodyEl.appendChild(row);

        const dGrid = document.createElement('div');
        dGrid.className = 'grid-2';
        TavernWhisperAndDossier.knownCharacters.forEach(c => {
            const card = document.createElement('div');
            card.className = 'sub-card';
            card.innerHTML = `<div style="font-weight:700; color:#fde68a;">${c.name} <span class="badge">${c.status}</span></div><div style="font-size:10px; color:#94a3b8;">${c.occupation} (Cap ${c.trainerCap}) • Tile [${c.tile}] • Heat ${c.heat}/600 (${c.posters} Posters)</div>`;
            dGrid.appendChild(card);
        });
        bodyEl.appendChild(dGrid);
    },

    renderTacticalModal(titleEl, subEl, bodyEl) {
        TacticalSector20x20.openScoutSector();
        titleEl.textContent = 'OVERWORLD 4000x4000, 20x20 CYAN-BLIP GRID, 6-STAGE TD & SYNC [G]';
        subEl.textContent = `Perspective: ${CompanionSyncBridge.hudPerspective} • Supplies: ${Overworld4000System.suppliesDays}d • Entropy: ${FacilityGrid6Stage.blindSpotEntropy}%`;

        const top = document.createElement('div');
        top.className = 'grid-2';
        top.innerHTML = `
            <div class="sub-card">
                <div style="color:#22d3ee; font-weight:700;">4000x4000 OVERWORLD (500k SQ. MI.) & 3-DAY SUPPLY LOOP</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Party: (${Math.round(Overworld4000System.partyX)}, ${Math.round(Overworld4000System.partyY)}) • Supplies: ${Overworld4000System.suppliesDays}d • ${Overworld4000System.returningToCamp ? `AUTO-RETURN (${Overworld4000System.returnTrekHoursRemaining}h)` : 'Field March Ready'}</div>
                <div style="font-size:10px; color:#94a3b8;">20x20 Sector: ${TacticalSector20x20.cyanBlips.length} Cyan Blips • FoW Explored: ${TacticalSector20x20.exploredCells.size}/400 • Prisoners: ${TacticalSector20x20.prisoners.length}</div>
            </div>
            <div class="sub-card">
                <div style="color:#fbbf24; font-weight:700;">ASYMMETRIC VILLAGE TD & WATCH DOGS SYNC BRIDGE</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Order Wall Guards: ${AsymmetricTDSystem.orderLayer.wallGuardsMobilized ? 'MOBILIZED (3.8m/1.6m/1.2m)' : 'Standby'} • Fuel Runs: ${AsymmetricTDSystem.orderLayer.fuelExpeditionsCompleted}</div>
                <div style="font-size:10px; color:#fca5a5;">Sovereign Probing Waves: ${AsymmetricTDSystem.sovereignLayer.probingWaves} • Evolutions: ${AsymmetricTDSystem.sovereignLayer.evolvedUnits.map(u => u.to).join(', ') || 'None'}</div>
            </div>
        `;
        bodyEl.appendChild(top);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px;';
        [
            ['MARCH OFF-ROAD (BURN SUPPLIES)', () => { const r = Overworld4000System.marchTo(3400, 3400); this.toast(r.returningToCamp ? `Supplies depleted -> Auto-Return Trek (${r.returnTrekHoursRemaining}h)!` : `Marched to (${r.partyX},${r.partyY}), ${r.suppliesDays}d left`); this.renderModal(); }],
            ['STEP AUTO-RETURN TREK', () => { const r = Overworld4000System.stepReturnTrek(4); this.toast(r.completed ? 'Returned to Camp (3.0d restocked)!' : `Return trek: ${r.returnTrekHoursRemaining || 0}h left`); this.renderModal(); }],
            ['CROSSFIRE ATTACK', () => { const r = TacticalSector20x20.crossfireAttack('en_1'); this.toast(r ? `Crossfire (${r.flankers} blips): ${r.dmg} dmg!` : 'No target'); this.renderModal(); }],
            ['SUPPLY RAID (+FUEL)', () => { const r = TacticalSector20x20.supplyRaid(); this.toast(`Supply Raid: +2 Fuel, +1d Supplies (+35 Heat -> ${r.heat})`); this.renderModal(); }],
            ['KIDNAP SPECIALIST -> INQUEST', () => { const r = TacticalSector20x20.kidnapAdvancedUnit('en_1'); if (r.ok) { const iq = FacilityGrid6Stage.interrogatePrisoner(r.prisoner.id); this.toast(`Kidnapped & Interrogated ${r.prisoner.name} -> Entropy ${iq.blindSpotEntropy}%!`); } else this.toast(r.reason); this.renderModal(); }],
            ['ORDER: MOBILIZE WALLS & FUEL RUN', () => { AsymmetricTDSystem.orderLayer.mobilizeWalls(); AsymmetricTDSystem.orderLayer.dispatchAdventurerFuelRun(); this.toast('Order Walls Mobilized & Adventurer Fuel Run Complete (+3 Fuel)!'); this.renderModal(); }],
            ['SOVEREIGN: WAVE & MACABRE HARVEST', () => { AsymmetricTDSystem.sovereignLayer.spawnProbingWave(); const ev = AsymmetricTDSystem.sovereignLayer.runMacabreHarvestEvolution(120); this.toast(ev.evolved ? `Macabre Harvest -> Evolved ${ev.unit.to}!` : ev.reason); this.renderModal(); }],
            ['TOGGLE HIRED-HELP / COMMANDER & SYNC', () => { const p = CompanionSyncBridge.toggleHudPerspective(); const pkt = CompanionSyncBridge.emitSyncPacket(); this.toast(`${p} • Broadcast ${pkt.protocol} on ${CompanionSyncBridge.channelName}`); this.renderModal(); }]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button'); b.className = 'btn-ui'; b.textContent = lbl; b.onclick = fn; row.appendChild(b);
        });
        bodyEl.appendChild(row);

        if (typeof CoopSessionManager !== 'undefined') {
            const peers = CoopSessionManager.getPeers();
            const coopCard = document.createElement('div');
            coopCard.className = 'sub-card';
            coopCard.id = 'coop-card';
            coopCard.style.cssText = 'border-color:#22d3ee; margin-top:4px;';
            coopCard.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                    <div style="color:#67e8f9; font-weight:700;">🤝 CO-OP PARTY (2–4 PLAYERS)</div>
                    <span class="badge" style="color:${Coop.role ? '#34d399' : '#94a3b8'};">${Coop.role ? (Coop.role === 'host' ? 'HOSTING' : 'GUEST') : 'PLAYING ALONE'} • ${peers.length + 1}/4</span>
                </div>
                <div style="font-size:10px; color:#94a3b8; margin-bottom:6px;">
                    One player hosts and everyone else joins. The world, its beasts and its clock are the host's. A guest's own save is left untouched.
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-bottom:6px;">
                    <input id="coop-ws-input" type="text" aria-label="Party server address" value="${CoopSessionManager.wsUrl}" style="background:#0a0f18; color:#67e8f9; border:1px solid #334155; border-radius:4px; padding:6px; font-size:16px; width:220px; max-width:100%; font-family:monospace;">
                    <button id="coop-btn-ws" class="btn-ui">HOST</button>
                    <button id="coop-btn-join" class="btn-ui">JOIN</button>
                    <button id="coop-btn-local" class="btn-ui">HOST IN THIS BROWSER</button>
                    <button id="coop-btn-local-join" class="btn-ui">JOIN IN THIS BROWSER</button>
                    <button id="coop-btn-ping" class="btn-ui amber">📡 PING PARTY</button>
                    <button id="coop-btn-off" class="btn-ui crimson">LEAVE</button>
                </div>
                <div style="font-size:10px; color:#cbd5e1;">
                    <b>Connected Allies (${peers.length}):</b> ${peers.length ? peers.map(p => `<span class="badge" style="color:#67e8f9;">${p.playerName} (${Math.round(p.hp)}/${p.maxHp} HP • ${Math.round(p.x)},${Math.round(p.z)})</span>`).join(' ') : '<span style="color:#64748b;">Waiting for Co-Op Seekers...</span>'}
                </div>
            `;
            for (const [id, role, local] of [['ws', 'host'], ['join', 'guest'], ['local', 'host', true], ['local-join', 'guest', true]]) {
                coopCard.querySelector(`#coop-btn-${id}`)?.addEventListener('click', () => {
                    if (Coop.role) { this.toast('Leave the current party first.'); return; }
                    if (local) CoopSessionManager.enableLocal(role);
                    else CoopSessionManager.connectWebSocket(coopCard.querySelector('#coop-ws-input').value.trim() || 'ws://localhost:8787', role);
                    this.toast(role === 'host' ? 'Hosting. Others can join you now.' : 'Looking for the host...');
                    this.renderModal();
                    this.syncHud();
                });
            }
            coopCard.querySelector('#coop-btn-ping')?.addEventListener('click', () => {
                const ok = CoopSessionManager.pingParty();
                this.toast(ok ? 'Sent Co-Op Rally Ping to party!' : 'Enable Co-Op first before pinging.');
            });
            coopCard.querySelector('#coop-btn-off')?.addEventListener('click', () => {
                CoopSessionManager.disconnect();
                this.toast('Disconnected from Co-Op session.');
                this.renderModal();
                this.syncHud();
            });
            bodyEl.appendChild(coopCard);
        }

        const fGrid = document.createElement('div');
        fGrid.className = 'grid-3';
        FacilityGrid6Stage.slots.forEach(s => {
            const card = document.createElement('div');
            card.className = 'sub-card';
            card.innerHTML = `<div style="font-size:11px; font-weight:700; color:#fde68a;">Stage ${s.stage}: ${s.name}</div><div style="font-size:10px; color:#94a3b8;">${s.built ? 'BUILT' : 'UNBUILT'} • Mount: ${s.mountHeightM}m • Guards: ${s.guardsAssigned}</div>`;
            if (!s.built) {
                const b = document.createElement('button'); b.className = 'btn-ui amber'; b.style.marginTop = '4px'; b.textContent = 'BUILD (20T)';
                b.onclick = () => { const r = FacilityGrid6Stage.upgradeSlot(s.id); this.toast(r.ok ? `Built ${s.name}` : r.reason); this.renderModal(); };
                card.appendChild(b);
            }
            fGrid.appendChild(card);
        });
        bodyEl.appendChild(fGrid);
    },

    renderAssetForgeModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'MESHY .GLB ASSET FORGE & ACTOR CATEGORY FRAMES [U] // INDEXEDDB';
        subEl.textContent = 'Sorted Actor Categories (1→7) • Studio Presets • Saved .GLB Frames (Model Mode Corrector Ready)';

        const box = document.createElement('div');
        box.className = 'sub-card';
        box.innerHTML = `
            <div id="betaGlbDrop" style="border:2px dashed #22d3ee; border-radius:6px; padding:14px; text-align:center; color:#a5f3fc; cursor:pointer; background:#05080f;">
                Drag &amp; Drop any <b>.glb</b> here (or click to browse) to save into IndexedDB &amp; hot-swap live 3D Actors / Props!
                <input id="betaGlbFile" type="file" accept=".glb,.gltf" class="hidden">
            </div>
            <div class="grid-3" style="margin-top:10px;">
                <div><div style="font-size:10px; color:#94a3b8;">Target Frame / Slot</div><select id="betaSlotSel" style="width:100%; background:#0a0f18; color:#fde68a; border:1px solid #334155; padding:5px;">${typeof CAPITAL_BUILDING_MANIFEST !== 'undefined' ? `<optgroup label="Capital City 1 — 7-Ring District Slots (10)">${Object.values(CAPITAL_BUILDING_MANIFEST).map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</optgroup>` : ''}${typeof ACTOR_CATEGORY_FRAME_MANIFEST !== 'undefined' ? `<optgroup label="Actor Category &amp; Preset Frames (Sorted)">${Object.values(ACTOR_CATEGORY_FRAME_MANIFEST).map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</optgroup>` : ''}<optgroup label="Characters, Dragons &amp; Siege">${Object.values(ASSET_MANIFEST).map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</optgroup>${typeof AAA_ENV_MANIFEST !== 'undefined' ? `<optgroup label="AAA Environment &amp; V1 Props">${Object.values(AAA_ENV_MANIFEST).map(s => `<option value="${s.id}">[${s.id}] ${s.label}</option>`).join('')}</optgroup>` : ''}</select></div>
                <div><div style="font-size:10px; color:#94a3b8;">Bloodline Tint (13)</div><select id="betaTintSel" style="width:100%; background:#0a0f18; color:#67e8f9; border:1px solid #334155; padding:5px;">${Object.values(BLOODLINE_TINTS).map(b => `<option value="${b.id}">${b.name}</option>`).join('')}</select></div>
                <div><div style="font-size:10px; color:#94a3b8;">Scale &amp; 90° Rotation</div><div style="display:flex; gap:6px;"><input id="betaGlbScale" type="number" step="0.1" min="0.55" max="14" value="1.0" style="width:72px; background:#0a0f18; color:#fff; border:1px solid #334155; padding:4px;"><button id="betaGlbRot" class="btn-ui">↻ 90° (0°)</button></div></div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; gap:8px; flex-wrap:wrap;">
                <label style="font-size:11px; color:#cbd5e1;"><input id="betaTitanChk" type="checkbox"> Titan Stage VI–VIII Glow Pulse</label>
                <div style="display:flex; gap:6px;">
                    <button id="betaOpenRigEditor" class="btn-ui amber">🛠️ OPEN STANDALONE RIG &amp; BONE EDITOR</button>
                    <button id="betaGlbClear" class="btn-ui crimson">CLEAR SLOT OVERRIDE</button>
                </div>
            </div>
            <div id="betaPushedList" style="margin-top:8px; padding-top:8px; border-top:1px solid #1e293b; font-size:10px; color:#94a3b8;">Checking IndexedDB pushed overrides...</div>
        `;
        bodyEl.appendChild(box);
        if (typeof CAPITAL_BUILDING_MANIFEST !== 'undefined') {
            const capWrap = document.createElement('div');
            capWrap.className = 'sub-card';
            const capSlots = Object.values(CAPITAL_BUILDING_MANIFEST);
            capWrap.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                    <div style="color:#38bdf8; font-weight:700;">CAPITAL CITY 1 — 7-RING PLACEHOLDER SLOTS (10) → .GLB PASTE-OVER</div>
                    <button id="betaLoadAllCapGlb" class="btn-ui amber" style="padding:3px 8px; font-size:10px;">⚡ LOAD ALL LOCAL CAPITAL .GLBS</button>
                </div>
                <div style="font-size:10px; color:#94a3b8; margin-bottom:8px;">Simple geometric shape placeholders match each model's true proportions and footprint inside Aethelgard Rings 1–7. Loading a local or uploaded .glb pastes it directly over that slot's placeholder.</div>
                <div class="grid-2">
                    ${capSlots.map(s => {
                        const ctr = World3D?.capitalSlotContainers?.[s.id];
                        const loaded = Boolean(ctr?.userData?.hasLoadedGlb);
                        const srcBadge = loaded
                            ? `<span class="badge" style="color:#34d399; border-color:#10b981;">GLB LOADED (${ctr.userData.sourceType || 'ACTIVE'})</span>`
                            : `<span class="badge" style="color:#fde68a; border-color:#d97706;">SIMPLE PLACEHOLDER (${s.placeholderShape})</span>`;
                        return `<div class="sub-card" style="border-color:${loaded ? 'rgba(52,211,153,0.45)' : 'rgba(56,189,248,0.35)'};">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; flex-wrap:wrap;">
                                <b style="color:#e2e8f0; font-size:11px;">${s.label}</b>
                                ${srcBadge}
                            </div>
                            <div style="font-size:9px; color:#94a3b8; margin:3px 0;">Quarter: <b>${s.quarter}</b> · Slot Size: <b>${s.targetSize.join('×')}m</b></div>
                            <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:4px;">
                                <button class="btn-ui cap-load-local-btn" data-slot="${s.id}" style="padding:2px 6px; font-size:9px;">📦 LOAD LOCAL .GLB</button>
                                <button class="btn-ui frame-upload-btn" data-slot="${s.id}" style="padding:2px 6px; font-size:9px;">📁 UPLOAD .GLB</button>
                                <button class="btn-ui cap-revert-btn" data-slot="${s.id}" style="padding:2px 6px; font-size:9px;">↩ PLACEHOLDER</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            `;
            bodyEl.appendChild(capWrap);
        }
        if (typeof ActorCategorySystem !== 'undefined') {
            const catWrap = document.createElement('div');
            catWrap.className = 'sub-card';
            catWrap.innerHTML = `<div style="color:#fde68a; font-weight:700; margin-bottom:6px;">ACTOR CATEGORY SORTING &amp; MODEL FRAMES (1 → 7 • STUDIO HUMANOID DEFAULTS)</div>
                <div style="font-size:10px; color:#94a3b8; margin-bottom:8px;">Barrier Permission: Humanoid NPCs pass past town walls; Wild/Tame Animals, Predators &amp; Monsters are blocked. Upload .glb files to any Category or Preset frame below (saved to IndexedDB with Model Mode Corrector metadata).</div>`;
            const grouped = (typeof WorldNodesSystem !== 'undefined')
                ? WorldNodesSystem.getActorsGroupedByCategory()
                : ActorCategorySystem.groupActorsByCategory([]);
            const catGrid = document.createElement('div');
            catGrid.className = 'grid-2';
            grouped.forEach(({ category, presets, actors }) => {
                const cCard = document.createElement('div');
                cCard.className = 'sub-card';
                cCard.style.borderColor = category.barrierAllowed ? 'rgba(56,189,248,0.45)' : 'rgba(239,68,68,0.45)';
                const permBadge = category.barrierAllowed
                    ? `<span class="badge" style="color:#34d399; border-color:#10b981;">HUMANOID · PASSES BARRIER</span>`
                    : `<span class="badge" style="color:#fca5a5; border-color:#ef4444;">NON-HUMANOID · BARRIER BLOCKED</span>`;
                cCard.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                        <b style="color:#fde68a; font-size:11px;">${category.label}</b>
                        ${permBadge}
                    </div>
                    <div style="font-size:10px; color:#cbd5e1; margin:3px 0;">Default: <b>${category.defaultModelLabel}</b> · Active World Actors: <b>${actors.length}</b></div>
                    <div style="display:flex; gap:5px; align-items:center; margin:5px 0;">
                        <button class="btn-ui frame-upload-btn" data-slot="${category.categoryFrameSlotId}">📁 UPLOAD CATEGORY .GLB</button>
                        <button class="btn-ui frame-select-btn" data-slot="${category.categoryFrameSlotId}">SELECT FRAME</button>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:3px; border-top:1px solid #1e293b; padding-top:5px; margin-top:4px;">
                        ${presets.map(pr => `<div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:10px; color:#94a3b8;"><span>• ${pr.label} <span class="badge" style="font-size:9px;">${pr.modelKind}</span></span><button class="btn-ui frame-upload-btn" data-slot="${pr.frameSlotId}" style="padding:2px 6px; font-size:9px;">UPLOAD .GLB</button></div>`).join('')}
                    </div>
                `;
                catGrid.appendChild(cCard);
            });
            catWrap.appendChild(catGrid);
            bodyEl.appendChild(catWrap);
        }
        const pushedListEl = box.querySelector('#betaPushedList');
        if (typeof AssetRegistry !== 'undefined' && pushedListEl) {
            AssetRegistry.listOverrides().then((list) => {
                if (!list || !list.length) {
                    pushedListEl.textContent = 'No custom .GLB overrides pushed yet. Use the Standalone Rig & Bone Editor to upload, map bones, and Push to Main Engine.';
                } else {
                    pushedListEl.innerHTML = `<b style="color:#34d399;">Active Pushed Overrides (${list.length}):</b> ` + list.map((o) => `<span class="badge">${o.slotId}: ${o.fileName}${o.boneMapping ? ' (Mapped)' : ''}</span>`).join(' ');
                }
            });
        }
        box.querySelector('#betaOpenRigEditor')?.addEventListener('click', () => {
            if (typeof window !== 'undefined') window.open('./kinematics_lab.html', '_blank');
        });

        let rotDeg = 0;
        const dropEl = box.querySelector('#betaGlbDrop');
        const fileEl = box.querySelector('#betaGlbFile');
        const slotEl = box.querySelector('#betaSlotSel');
        const tintEl = box.querySelector('#betaTintSel');
        const scaleEl = box.querySelector('#betaGlbScale');
        const rotEl = box.querySelector('#betaGlbRot');
        const titanEl = box.querySelector('#betaTitanChk');

        const handleBuf = async (buf, fileName, explicitSlotId = null) => {
            const targetSlot = explicitSlotId || slotEl.value;
            const frameSlot = (typeof ACTOR_CATEGORY_FRAME_MANIFEST !== 'undefined') ? ACTOR_CATEGORY_FRAME_MANIFEST[targetSlot] : null;
            const correctorStub = (typeof ActorCategorySystem !== 'undefined')
                ? ActorCategorySystem.createModelModeCorrectorStub({ orientationDeg: rotDeg, scaleFactor: Number(scaleEl.value || 1.0) })
                : undefined;
            await AssetRegistry.saveGlbOverride(targetSlot, buf, {
                rotationYDeg: rotDeg, scale: Number(scaleEl.value || 1.0),
                bloodline: tintEl.value, titanStage: titanEl.checked ? 7 : 1, fileName,
                actorCategory: frameSlot?.category || null,
                actorPreset: targetSlot.startsWith('actor_preset_') ? targetSlot : null,
                modelModeCorrector: correctorStub
            });
            await World3D.loadSlotFromRegistry(targetSlot);
            this.toast(`Saved & Hot-Swapped ${targetSlot} (${fileName}) [Model Mode Corrector Ready]!`);
            this.renderModal();
        };

        dropEl.addEventListener('click', () => fileEl.click());
        dropEl.addEventListener('dragover', (e) => { e.preventDefault(); dropEl.style.borderColor = '#fbbf24'; });
        dropEl.addEventListener('dragleave', () => { dropEl.style.borderColor = '#22d3ee'; });
        dropEl.addEventListener('drop', (e) => {
            e.preventDefault(); dropEl.style.borderColor = '#22d3ee';
            const f = e.dataTransfer?.files?.[0];
            if (f) f.arrayBuffer().then(buf => handleBuf(buf, f.name));
        });
        fileEl.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) f.arrayBuffer().then(buf => handleBuf(buf, f.name));
        });
        rotEl.addEventListener('click', () => { rotDeg = (rotDeg + 90) % 360; rotEl.textContent = `↻ 90° (${rotDeg}°)`; });
        box.querySelector('#betaGlbClear').addEventListener('click', async () => {
            const targetSlot = slotEl.value;
            await AssetRegistry.deleteGlbOverride(targetSlot);
            if (targetSlot === 'seeker_player' && World3D.playerKinematics?.clearGlbModel) {
                World3D.playerKinematics.clearGlbModel();
            } else if (targetSlot.startsWith('actor_cat_') || targetSlot.startsWith('actor_preset_')) {
                World3D?.restoreDefaultActorFrame?.(targetSlot);
            } else if (typeof CAPITAL_BUILDING_MANIFEST !== 'undefined' && CAPITAL_BUILDING_MANIFEST[targetSlot]) {
                World3D?.revertCapitalSlot?.(targetSlot);
            }
            this.toast(`Cleared ${targetSlot} -> Default Model active.`);
            this.renderModal();
        });
        bodyEl.querySelector('#betaLoadAllCapGlb')?.addEventListener('click', async () => {
            this.toast('Resolving & pasting all 10 Capital City 1 .glb models...');
            await World3D?.hydrateCapitalBuildingSlots?.();
            this.renderModal();
        });
        bodyEl.querySelectorAll('.cap-load-local-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const targetSlot = btn.getAttribute('data-slot');
                if (slotEl && targetSlot) slotEl.value = targetSlot;
                const res = await World3D?.loadSlotFromRegistry?.(targetSlot);
                this.toast(res?.sourceType === 'PROCEDURAL_FALLBACK'
                    ? `No local .glb served at ${CAPITAL_BUILDING_MANIFEST?.[targetSlot]?.localPath || targetSlot} — placeholder kept.`
                    : `Loaded ${targetSlot} (${res?.sourceType}) over placeholder!`);
                this.renderModal();
            });
        });
        bodyEl.querySelectorAll('.cap-revert-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const targetSlot = btn.getAttribute('data-slot');
                await AssetRegistry.deleteGlbOverride(targetSlot);
                World3D?.revertCapitalSlot?.(targetSlot);
                this.toast(`Reverted ${targetSlot} -> Simple Shape Placeholder.`);
                this.renderModal();
            });
        });
        bodyEl.querySelectorAll('.frame-select-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (slotEl) slotEl.value = btn.getAttribute('data-slot');
                this.toast(`Selected frame: ${btn.getAttribute('data-slot')}`);
            });
        });
        bodyEl.querySelectorAll('.frame-upload-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetSlot = btn.getAttribute('data-slot');
                if (slotEl && targetSlot) slotEl.value = targetSlot;
                const picker = document.createElement('input');
                picker.type = 'file';
                picker.accept = '.glb,.gltf';
                picker.onchange = (ev) => {
                    const f = ev.target?.files?.[0];
                    if (f) f.arrayBuffer().then(buf => handleBuf(buf, f.name, targetSlot));
                };
                picker.click();
            });
        });
    },

    renderSettingsModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'VISUALS & COMBAT EFFECTS SETTINGS [N]';
        subEl.textContent = 'Adjustable & Toggleable Combat FX + 1931 Classic Horror Cinema Filter (Auto-Saved)';
        const fx = GameState.fxSettings;
        const grid = document.createElement('div');
        grid.className = 'grid-2';

        const cinemaCard = document.createElement('div');
        cinemaCard.className = 'sub-card';
        cinemaCard.innerHTML = `<div style="color:#f8fafc; font-weight:700; margin-bottom:6px;">🎬 CLASSIC 1931 HORROR CINEMA ("DR. FRANKENSTEIN")</div>
            <div style="font-size:10px; color:#94a3b8; margin-bottom:8px;">High-contrast silver-gelatin monochrome, nitrate warmth, vignette &amp; projector flicker. Hotkey: <b>[P]</b></div>`;

        const cinBtn = document.createElement('button');
        cinBtn.className = `btn-ui ${GameState.classicCinema ? 'active' : ''}`;
        cinBtn.style.marginBottom = '8px';
        cinBtn.textContent = GameState.classicCinema ? '1931 MONOCHROME: ON [P]' : '1931 MONOCHROME: OFF [P]';
        cinBtn.onclick = () => {
            if (typeof toggleClassicCinema === 'function') toggleClassicCinema();
            else { GameState.classicCinema = !GameState.classicCinema; FxSettingsStore?.save(); }
            this.renderModal();
        };
        cinemaCard.appendChild(cinBtn);

        const mkSlider = (parent, label, key, min, max, step, fmt = (v) => v.toFixed(2)) => {
            const row = document.createElement('div');
            row.style.marginBottom = '7px';
            const valSpanId = `set-val-${key}`;
            row.innerHTML = `<div style="display:flex; justify-content:space-between; font-size:11px; color:#cbd5e1;"><span>${label}</span><b id="${valSpanId}" style="color:#67e8f9;">${fmt(fx[key])}</b></div>`;
            const inp = document.createElement('input');
            inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = String(step); inp.value = String(fx[key]);
            inp.style.cssText = 'width:100%; accent-color:#22d3ee; cursor:pointer;';
            inp.addEventListener('input', (e) => {
                fx[key] = parseFloat(e.target.value);
                const vs = document.getElementById(valSpanId);
                if (vs) vs.textContent = fmt(fx[key]);
                if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
            });
            row.appendChild(inp);
            parent.appendChild(row);
        };

        mkSlider(cinemaCard, 'Silver-Gelatin Contrast', 'cinemaContrast', 1.0, 2.3, 0.02, v => `${v.toFixed(2)}x`);
        mkSlider(cinemaCard, 'Projector Brightness', 'cinemaBrightness', 0.65, 1.3, 0.02, v => `${v.toFixed(2)}x`);
        mkSlider(cinemaCard, 'Nitrate Sepia Warmth', 'cinemaSepia', 0.0, 0.45, 0.01, v => `${Math.round(v * 100)}%`);
        mkSlider(cinemaCard, 'Film Grain & Flicker', 'cinemaGrain', 0.0, 1.0, 0.05, v => `${Math.round(v * 100)}%`);
        mkSlider(cinemaCard, 'Lens Vignette Depth', 'cinemaVignette', 0.0, 1.0, 0.05, v => `${Math.round(v * 100)}%`);

        const fxCard = document.createElement('div');
        fxCard.className = 'sub-card';
        fxCard.id = 'fx-settings-card';
        grid.append(cinemaCard, fxCard);
        bodyEl.appendChild(grid);
        this._populateCombatFxCard(fxCard, fx, mkSlider);
    },

    _populateCombatFxCard(fxCard, fx, mkSlider) {
        fxCard.innerHTML = `<div style="color:#fbbf24; font-weight:700; margin-bottom:6px;">⚔️ COMBAT EFFECTS CONTROLS (ADJUSTABLE &amp; TOGGLEABLE)</div>
            <div style="font-size:10px; color:#94a3b8; margin-bottom:8px;">Applies live to blade trails, impact sparks, hit-stop, camera shake &amp; trauma FX.</div>`;
        const toggleWrap = document.createElement('div');
        toggleWrap.style.cssText = 'display:flex; flex-wrap:wrap; gap:5px; margin-bottom:9px;';
        [
            ['Master FX', 'enabled'],
            ['Slash Trails', 'trailsEnabled'],
            ['Slash×Mask', 'swipeEnabled'],
            ['Impact Sparks', 'sparksEnabled'],
            ['Shockwaves', 'shockwavesEnabled'],
            ['Hit-Stop', 'hitStopEnabled'],
            ['Cam Shake', 'shakeEnabled'],
            ['Dodge Swirl', 'swirlEnabled'],
            ['Hit Flash', 'hitFlashEnabled'],
            ['Anime Impact', 'animeImpactEnabled'],
            ['Melee Bolt (Opt)', 'lightningOnHit'],
            ['Dmg Popups', 'damagePopupsEnabled'],
            ['Blood/Trauma', 'bloodFxEnabled'],
            ['Hitboxes', 'hitboxesEnabled'],
            ['2F Impact', 'impactFrameEnabled'],
            ['Floor Decals', 'splatterDecalsEnabled'],
            ['Mercy i-Frames', 'mercyFramesEnabled'],
            ['Low-HP Vignette', 'lowHealthVignetteEnabled'],
            ['Ore Cracks', 'oreCracksEnabled'],
            ['Ore Glints', 'oreGlintsEnabled'],
            ['Boss Mercy x2', 'bossMercyEnabled'],
            ['Level-Up Juice', 'levelUpJuiceEnabled'],
            ['Jump Squash', 'jumpSquashEnabled'],
            ['Double Jump', 'jumpDoubleEnabled'],
            ['Hang-Time', 'jumpHangEnabled'],
            ['Speed FOV', 'speedFovEnabled'],
            ['Speed Lines', 'speedLinesEnabled'],
            ['Speed Lag', 'speedCamLagEnabled'],
            ['Wagon Whoosh', 'speedWagonWhooshEnabled'],
            ['Place Ghost', 'placeGhost'],
            ['Place Drop', 'placeDrop'],
            ['Place Dust', 'placeDust'],
            ['Place Sound', 'placeSound'],
            ['Place Links', 'placeNeighbors'],
            ['Dlg Type', 'dialogueTypewriter'],
            ['Dlg Pause', 'dialoguePauses'],
            ['Dlg Sound', 'dialogueSound'],
            ['Dlg FX', 'dialogueEffects'],
            ['Dlg Face', 'dialogueSpeaker'],
            ['Alaskan Sky', 'skyEnabled'],
            ['Sky Sync Clock', 'skySyncClock'],
            ['Constellations', 'skyConstellations'],
            ['Star Labels', 'skyStarLabels'],
            ['RA/Dec Grid', 'skyGrid'],
            ['Sky Compass', 'skyCompass'],
            ['Shoulder Exo', 'shoulderExoVisible'],
            ['Aspect Debug', 'aspectDebug'],
            ['South Hem.', 'aspectSouthHemi']
        ].forEach(([lbl, key]) => {
            const b = document.createElement('button');
            b.className = `btn-ui ${fx[key] ? 'active' : ''}`;
            b.textContent = `${lbl}: ${fx[key] ? 'ON' : 'OFF'}`;
            b.onclick = () => {
                fx[key] = !fx[key];
                if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
                this.renderModal();
                this.syncHud();
            };
            toggleWrap.appendChild(b);
        });
        fxCard.appendChild(toggleWrap);

        mkSlider(fxCard, 'Slash Trail Intensity', 'trailIntensity', 0.0, 2.0, 0.05, v => `${Math.round(v * 100)}%`);
        mkSlider(fxCard, 'Slash×Mask Arc Depth', 'swipeArcWidth', 0.25, 0.92, 0.01, v => `${Math.round(v * 100)}%`);
        mkSlider(fxCard, 'Impact Spark Intensity', 'sparkIntensity', 0.0, 2.0, 0.05, v => `${Math.round(v * 100)}%`);
        mkSlider(fxCard, 'Hit-Stop Freeze Duration', 'hitStopMs', 0, 140, 5, v => `${Math.round(v)} ms`);
        mkSlider(fxCard, 'Camera Shake Scale', 'shakeScale', 0.0, 2.5, 0.05, v => `${v.toFixed(2)}x`);
        mkSlider(fxCard, 'Global Combat FX Scale', 'effectScale', 0.4, 2.0, 0.05, v => `${v.toFixed(2)}x`);
        mkSlider(fxCard, 'Redwood Gust Sway', 'gustStrength', 0.0, 1.5, 0.05, v => v.toFixed(2));
        mkSlider(fxCard, 'Aurora Kp Index', 'skyKp', 0.0, 9.0, 0.1, v => `Kp ${v.toFixed(1)}`);
        mkSlider(fxCard, 'Sky Local Hour (AKST)', 'skyHour', 0.0, 24.0, 0.1, v => `${String(Math.floor(v)%24).padStart(2,'0')}:${String(Math.floor((v%1)*60)).padStart(2,'0')}`);
        mkSlider(fxCard, 'Milky Way Intensity', 'skyMilkyWay', 0.0, 2.2, 0.05, v => `${v.toFixed(2)}x`);
        mkSlider(fxCard, '4×4 Star Flare Intensity', 'skyFlareIntensity', 0.0, 2.2, 0.05, v => `${v.toFixed(2)}x`);
        mkSlider(fxCard, 'Slope-Aspect Foliage Bias', 'aspectStrength', 0.0, 2.0, 0.05, v => `${v.toFixed(2)}x`);

        const palRow = document.createElement('div');
        palRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px; font-size:11px; color:#cbd5e1;';
        palRow.innerHTML = `<span>Slash×Mask Palette</span><select id="set-swipe-pal" style="background:#0a0f18; color:#fde68a; border:1px solid #334155; border-radius:4px; padding:3px 6px; font-size:11px;">
            <option value="gold">Fiery Gold</option><option value="cyan">Cyber Cyan</option><option value="crimson">Blood Crimson</option><option value="violet">Void Violet</option><option value="white">Pure Wind White</option>
        </select>`;
        fxCard.appendChild(palRow);
        const palSel = palRow.querySelector('#set-swipe-pal');
        if (palSel) {
            palSel.value = fx.swipePalette || 'gold';
            palSel.addEventListener('change', (e) => {
                fx.swipePalette = e.target.value;
                if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
            });
        }
        const jRow = document.createElement('div');
        jRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px; font-size:11px; color:#cbd5e1;';
        jRow.innerHTML = `<span>Jump Feel &amp; Walk Gait</span><div style="display:flex;gap:4px;"><select id="set-jump-preset" style="background:#0a0f18; color:#6ee7b7; border:1px solid #334155; border-radius:4px; padding:3px 6px; font-size:11px;">
            <option value="natural">Natural (real gravity)</option><option value="balloon">Balloon (Before)</option><option value="juicy">Juicy Pro (After)</option><option value="mario">Snappy Classic</option><option value="celeste">Precision Air</option>
        </select><select id="set-walk-preset" style="background:#0a0f18; color:#7dd3fc; border:1px solid #334155; border-radius:4px; padding:3px 6px; font-size:11px;">
            <option value="heroSprint">Hero Sprint</option><option value="spiderverse">Spider-Verse 2s</option><option value="casualJog">Casual Jog</option><option value="heavyPower">Heavy Power</option><option value="cartoonDash">Cartoon Dash</option>
        </select></div>`;
        fxCard.appendChild(jRow);
        const wSel = jRow.querySelector('#set-walk-preset');
        if (wSel) {
            wSel.value = fx.traversalPreset || (typeof World3D !== 'undefined' && World3D.playerKinematics?.state?.traversalPreset) || 'heroSprint';
            wSel.addEventListener('change', (e) => {
                fx.traversalPreset = e.target.value;
                if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
                if (typeof World3D !== 'undefined' && World3D.playerKinematics?.setTraversalPreset) {
                    World3D.playerKinematics.setTraversalPreset(e.target.value);
                    this.toast(`Walk/Run Gait -> ${e.target.value}`);
                }
            });
        }
        const jSel = jRow.querySelector('#set-jump-preset');
        if (jSel) {
            jSel.value = fx.jumpPreset || 'natural';
            jSel.addEventListener('change', (e) => {
                fx.jumpPreset = e.target.value;
                if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
            });
        }

        const pkRef = (typeof World3D !== 'undefined') ? World3D.playerKinematics : null;
        if (pkRef) {
            const stRow = document.createElement('div');
            stRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; font-size:11px; color:#cbd5e1; flex-wrap:wrap;';
            stRow.innerHTML = `<span>Weapon &amp; Stance (30)</span><div style="display:flex;gap:4px;flex-wrap:wrap;"><select id="set-weapon-type" style="background:#0a0f18; color:#fde68a; border:1px solid #334155; border-radius:4px; padding:3px 6px; font-size:11px;">
                <option value="sword_2h">Greatsword (2H)</option><option value="sword_1h">Katana (1H)</option><option value="spear">Spear</option><option value="axe_2h">Greataxe</option><option value="unarmed">Unarmed</option>
            </select><select id="set-weapon-stance" style="background:#0a0f18; color:#67e8f9; border:1px solid #334155; border-radius:4px; padding:3px 6px; font-size:11px;"></select></div>`;
            fxCard.appendChild(stRow);
            const wtSel = stRow.querySelector('#set-weapon-type');
            const wsSel = stRow.querySelector('#set-weapon-stance');
            const populateStances = () => {
                if (!wsSel) return;
                const list = pkRef.getWeaponStances?.() || [];
                const activeSt = pkRef.getActiveWeaponStance?.();
                wsSel.innerHTML = '';
                wsSel.style.display = list.length ? 'inline-block' : 'none';
                list.forEach((s, i) => {
                    const o = document.createElement('option');
                    o.value = s.id;
                    o.textContent = `${i + 1}. ${s.label}`;
                    wsSel.appendChild(o);
                });
                if (activeSt) wsSel.value = activeSt.id;
            };
            if (wtSel) {
                wtSel.value = pkRef.state?.weaponType || 'sword_2h';
                populateStances();
                wtSel.addEventListener('change', (e) => {
                    pkRef.setWeapon?.(e.target.value);
                    populateStances();
                    this.toast(`Weapon -> ${e.target.value}`);
                });
            }
            if (wsSel) {
                wsSel.addEventListener('change', (e) => {
                    const res = pkRef.setWeaponStance?.(e.target.value);
                    if (res) this.toast(`Stance -> ${res.label}`);
                });
            }
            const curFrame = pkRef.getBodyFrame?.() || fx.playerBodyFrame || 'standard';
            const frameRow = document.createElement('div');
            frameRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; font-size:11px; color:#f9a8d4; flex-wrap:wrap;';
            frameRow.innerHTML = `<span>Actor Body Frame</span><div style="display:flex;gap:4px;"><button id="set-frame-std" class="btn-ui ${curFrame !== 'female' ? 'active' : ''}" style="padding:3px 8px;font-size:10px;">Standard (8H)</button><button id="set-frame-fem" class="btn-ui ${curFrame === 'female' ? 'active' : ''}" style="padding:3px 8px;font-size:10px;">♀ Female (Sculpted)</button></div>`;
            fxCard.appendChild(frameRow);
            frameRow.querySelector('#set-frame-std')?.addEventListener('click', () => {
                World3D?.setPlayerBodyFrame?.('standard');
                this.toast('Actor Frame -> Standard (8-Head Loomis)');
                this.renderModal();
            });
            frameRow.querySelector('#set-frame-fem')?.addEventListener('click', () => {
                World3D?.setPlayerBodyFrame?.('female');
                this.toast('Actor Frame -> Female (Sculpted Pass 6)');
                this.renderModal();
            });
            if (curFrame === 'female' && typeof FEMALE_PROPORTION_SLIDER_DEFS !== 'undefined') {
                const femCard = document.createElement('div');
                femCard.className = 'sub-card';
                femCard.style.cssText = 'width:100%; margin-bottom:7px; border-color:rgba(244,114,182,0.45);';
                const fStruct = pkRef.getFemaleStruct?.() || fx.femaleStruct || FEMALE_STRUCT_DEFAULTS;
                const fMode = pkRef.rig?.femaleMaterials?.mode || fx.femaleShaderMode || 'carbonMode';
                const fLoops = Boolean(pkRef.rig?._femaleLoopsVisible || fx.femaleLoopsVisible);
                femCard.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;"><span style="color:#f9a8d4;font-weight:700;font-size:11px;">♀ FEMALE PROPORTIONS &amp; SCULPT (PASS 6)</span><div style="display:flex;gap:4px;"><select id="set-fem-shader" class="btn-ui" style="font-size:10px;padding:2px 5px;"><option value="carbonMode">Carbon Mode</option><option value="palette">Armor / Barbarian</option><option value="neonSlate">Neon Slate</option><option value="pureClay">Z-Clay</option><option value="woodMannequin">Beechwood</option><option value="redWax">Sculpt Wax</option></select><button id="set-fem-loops" class="btn-ui ${fLoops ? 'active' : ''}" style="font-size:10px;padding:2px 6px;">Loops: ${fLoops ? 'ON' : 'OFF'}</button><button id="set-fem-reset" class="btn-ui" style="font-size:10px;padding:2px 6px;">↺ Reset</button></div></div>`;
                const sSel = femCard.querySelector('#set-fem-shader');
                if (sSel) {
                    sSel.value = fMode;
                    sSel.addEventListener('change', (e) => {
                        World3D?.setPlayerFemaleShaderMode?.(e.target.value);
                        this.toast(`Female Shader -> ${e.target.value}`);
                    });
                }
                femCard.querySelector('#set-fem-loops')?.addEventListener('click', () => {
                    World3D?.setPlayerFemaleLoops?.(!fLoops);
                    this.renderModal();
                });
                femCard.querySelector('#set-fem-reset')?.addEventListener('click', () => {
                    World3D?.setPlayerFemaleStruct?.({ ...FEMALE_STRUCT_DEFAULTS });
                    this.toast('Reset Female Proportions to 95-pt Baseline.');
                    this.renderModal();
                });
                const slGrid = document.createElement('div');
                slGrid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;';
                FEMALE_PROPORTION_SLIDER_DEFS.body.forEach((def) => {
                    const v = fStruct[def.k] ?? FEMALE_STRUCT_DEFAULTS[def.k];
                    const wrap = document.createElement('div');
                    wrap.style.cssText = 'font-size:10px;color:#cbd5e1;';
                    wrap.innerHTML = `<div style="display:flex;justify-content:space-between;"><span>${def.lbl}</span><b style="color:#f9a8d4;font-family:monospace;">${Math.round(v * 100)}%</b></div><input type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${v}" style="width:100%;accent-color:#f472b6;" />`;
                    const inp = wrap.querySelector('input');
                    const valB = wrap.querySelector('b');
                    inp?.addEventListener('input', (e) => {
                        const nv = parseFloat(e.target.value);
                        if (valB) valB.textContent = `${Math.round(nv * 100)}%`;
                        World3D?.setPlayerFemaleStruct?.({ [def.k]: nv });
                    });
                    slGrid.appendChild(wrap);
                });
                femCard.appendChild(slGrid);
                fxCard.appendChild(femCard);
            }
        }

        const footRow = document.createElement('div');
        footRow.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;';
        const testBtn = document.createElement('button');
        testBtn.className = 'btn-ui amber';
        testBtn.textContent = '⚡ TEST IMPACT BURST';
        testBtn.onclick = () => {
            if (typeof World3D !== 'undefined') {
                World3D.triggerPlayerAttack?.();
                World3D.triggerActorHitJuice?.({ id: '_preview', x: GameState.x + Math.sin(GameState.heading) * 1.6, z: GameState.z + Math.cos(GameState.heading) * 1.6 }, 65, false);
            }
            BetaSFX.carve();
            this.toast('Triggered Combat FX Impact Burst!');
        };
        const barrelBtn = document.createElement('button');
        barrelBtn.className = 'btn-ui crimson';
        barrelBtn.textContent = '💥 DETONATE BARREL';
        barrelBtn.onclick = () => {
            if (typeof World3D !== 'undefined' && World3D.detonateBarrel?.()) {
                this.toast('Detonated Tactical Barrel!');
            }
        };
        const weatherSel = document.createElement('select');
        weatherSel.style.cssText = 'background:#0a0f18; color:#c4b5fd; border:1px solid #334155; border-radius:4px; padding:4px 6px; font-size:11px;';
        ['clear', 'rain', 'storm', 'hail', 'snow', 'fog', 'wind', 'heat'].forEach(wm => {
            const o = document.createElement('option');
            o.value = wm; o.textContent = `Weather: ${wm.toUpperCase()}`;
            weatherSel.appendChild(o);
        });
        weatherSel.value = fx.weatherMode || 'clear';
        weatherSel.addEventListener('change', (e) => {
            fx.weatherMode = e.target.value;
            if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.save();
            this.toast(`Weather Mode -> ${fx.weatherMode.toUpperCase()}`);
        });
        const studioBtn = document.createElement('button');
        studioBtn.className = 'btn-ui';
        studioBtn.textContent = '✨ COMBAT & JUICE STUDIO';
        studioBtn.onclick = () => { if (typeof window !== 'undefined') window.open('./combat_juice_studio.html', '_blank'); };
        const motionBtn = document.createElement('button');
        motionBtn.className = 'btn-ui';
        motionBtn.textContent = '🏃 MOTION.STUDIO';
        motionBtn.onclick = () => { if (typeof window !== 'undefined') window.open('./motion_studio.html', '_blank'); };
        const trafficBtn = document.createElement('button');
        trafficBtn.className = 'btn-ui';
        trafficBtn.textContent = '🚦 TRAFFIC.STUDIO';
        trafficBtn.onclick = () => { if (typeof window !== 'undefined') window.open('./traffic_studio.html', '_blank'); };
        const parryBtn = document.createElement('button');
        parryBtn.className = 'btn-ui';
        parryBtn.textContent = '🛡️ TEST PARRY';
        parryBtn.onclick = () => {
            if (typeof World3D !== 'undefined') {
                World3D.playerKinematics?.triggerParry?.();
                World3D.triggerParryFeedback?.('perfect');
            }
            this.toast('Triggered Perfect Parry Clash!');
        };
        const autoBlkBtn = document.createElement('button');
        const blkProfUi = (typeof SkillEngine !== 'undefined' && SkillEngine.getMeleeDefenseProfile) ? SkillEngine.getMeleeDefenseProfile() : null;
        autoBlkBtn.className = `btn-ui ${GameState.playerAutoBlock ? 'active' : ''}`;
        autoBlkBtn.textContent = `🛡️ [9] AUTO-BLOCK: ${GameState.playerAutoBlock ? 'ON' : 'OFF'}${blkProfUi ? ` (${Math.round(blkProfUi.effectiveChance * 100)}% · ${blkProfUi.tierLabel})` : ''}`;
        autoBlkBtn.onclick = () => {
            GameState.playerAutoBlock = !GameState.playerAutoBlock;
            World3D?.playerKinematics?.setAutoBlock?.(GameState.playerAutoBlock);
            this.renderModal();
            this.syncHud();
        };
        const gatherBtn = document.createElement('button');
        gatherBtn.className = 'btn-ui amber';
        gatherBtn.textContent = '⛏️ STRIKE NEAREST ORE';
        gatherBtn.onclick = () => {
            if (typeof FloraSystem !== 'undefined') {
                const res = FloraSystem.strikeNearest(GameState.x, GameState.z, 25, 250);
                if (res?.node) {
                    World3D?.triggerResourceHitJuice?.(res.node, res);
                    this.toast(res.broken ? `Broke ${res.node.name} (+${res.node.yieldItem})!` : `Chipped ${res.node.name} (${res.hp}/${res.maxHp} HP)`);
                } else this.toast('No resource nodes left nearby.');
            }
        };
        const luBtn = document.createElement('button');
        luBtn.className = 'btn-ui amber';
        luBtn.textContent = '⭐ TEST LEVEL UP';
        luBtn.onclick = () => {
            if (typeof World3D !== 'undefined' && World3D.grantPlayerXp) {
                const need = Math.max(25, (GameState.xpToNext || 100) - (GameState.xp || 0) + 10);
                World3D.grantPlayerXp(need);
                this.toast('Triggered 5-Step Level-Up Celebration!');
            }
        };
        const spdBuffBtn = document.createElement('button');
        spdBuffBtn.className = 'btn-ui';
        spdBuffBtn.textContent = '⚡ SPEED BUFF (10s)';
        spdBuffBtn.onclick = () => {
            GameState.speedBuffTimer = 10.0;
            BetaSFX?.playRuneWhoosh?.(1.1, false);
            this.toast('1.6x Cultivation Speed Rush active for 10s! Hold Shift / Sprint in OTS!');
        };
        const gate = typeof SkillEngine !== 'undefined' ? SkillEngine.checkBaseBuildingUnlock() : { unlocked: Boolean(GameState.baseBuildingUnlocked), reason: 'LOCKED' };
        const buildCard = document.createElement('div');
        buildCard.className = 'sub-card';
        buildCard.style.cssText = 'width:100%; margin-top:8px; border-color:rgba(242,180,90,0.35);';
        const tel = (typeof ProceduralPlacementEngine !== 'undefined' && typeof World3D !== 'undefined' && World3D._outpostState)
            ? ProceduralPlacementEngine.getOutpostTelemetry(World3D._outpostState)
            : { count: 0, netPower: 0, links: 0 };
        buildCard.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><span style="color:#f2b45a;font-weight:700;font-size:12px;">CAREER-END OUTPOST BASE-BUILDING</span><span style="color:#6ee7b7;font-size:11px;font-family:monospace;">Structs:${tel.count} · ${tel.netPower >= 0 ? '+' : ''}${tel.netPower}W</span></div><div style="font-size:11px;color:${gate.unlocked ? '#6ee7b7' : '#fca5a5'};margin-bottom:6px;">${gate.reason}</div>`;
        const bRow = document.createElement('div');
        bRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';
        const unlockBtn = document.createElement('button');
        unlockBtn.className = `btn-ui ${gate.unlocked ? 'active' : 'amber'}`;
        unlockBtn.textContent = gate.unlocked ? '🔓 MASTER BUILDER ACTIVE' : '🔓 UNLOCK MASTER BUILDER (SANDBOX)';
        unlockBtn.onclick = () => { GameState.baseBuildingUnlocked = true; GameState.buildMode = true; this.renderModal(); this.toast('Master Outpost Charter Unlocked! Press [E] to Place, [R] to Rotate.'); };
        const bmBtn = document.createElement('button');
        bmBtn.className = `btn-ui ${GameState.buildMode ? 'active' : ''}`;
        bmBtn.textContent = `🏗️ BUILD MODE: ${GameState.buildMode ? 'ON' : 'OFF'}`;
        bmBtn.onclick = () => {
            if (!gate.unlocked) { this.toast(gate.reason); return; }
            GameState.buildMode = !GameState.buildMode;
            this.renderModal();
            this.toast(GameState.buildMode ? 'Build Mode ON ([E] Place Ahead, [R] Rotate +45°)' : 'Build Mode OFF');
        };
        bRow.append(unlockBtn, bmBtn);
        if (typeof ProceduralPlacementEngine !== 'undefined') {
            ProceduralPlacementEngine.STRUCTURE_DEFS.forEach(def => {
                const sb = document.createElement('button');
                sb.className = `btn-ui ${GameState.buildType === def.id ? 'active' : ''}`;
                sb.textContent = def.shortName;
                sb.onclick = () => {
                    GameState.buildType = def.id;
                    if (gate.unlocked) GameState.buildMode = true;
                    World3D?.rebuildPlacementGhost?.();
                    this.renderModal();
                };
                bRow.appendChild(sb);
            });
        }
        const placeNowBtn = document.createElement('button');
        placeNowBtn.className = 'btn-ui amber';
        placeNowBtn.textContent = '🏗️ PLACE AHEAD ([E])';
        placeNowBtn.onclick = () => {
            const res = World3D?.placeOutpostStructure?.();
            if (res?.ok) { this.renderModal(); this.toast(`Built ${res.def.name}!`); }
            else this.toast(res?.reason || 'Cannot build here');
        };
        const rotBtn = document.createElement('button');
        rotBtn.className = 'btn-ui';
        rotBtn.textContent = '↻ ROTATE +45°';
        rotBtn.onclick = () => { GameState.buildRot = (GameState.buildRot || 0) + Math.PI / 4; this.toast('Rotated Blueprint +45°'); };
        const undoBBtn = document.createElement('button');
        undoBBtn.className = 'btn-ui crimson';
        undoBBtn.textContent = '↶ UNDO';
        undoBBtn.onclick = () => { if (World3D?.undoOutpostStructure?.()) { this.renderModal(); this.toast('Removed last outpost structure'); } };
        const expBBtn = document.createElement('button');
        expBBtn.className = 'btn-ui';
        expBBtn.textContent = '📋 EXPORT JSON';
        expBBtn.onclick = () => {
            if (typeof ProceduralPlacementEngine !== 'undefined' && World3D?._outpostState) {
                const j = ProceduralPlacementEngine.exportOutpostJson(World3D._outpostState);
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(j).catch(() => {});
                this.toast('Outpost JSON copied / exported!');
            }
        };
        bRow.append(placeNowBtn, rotBtn, undoBBtn, expBBtn);
        buildCard.appendChild(bRow);
        const wallBtn = document.createElement('button');
        wallBtn.className = 'btn-ui';
        wallBtn.textContent = '🧗 WALL-RUN STUDIO';
        wallBtn.onclick = () => { if (typeof window !== 'undefined') window.open('./wall_run_studio.html', '_blank'); };
        const resetBtn = document.createElement('button');
        resetBtn.className = 'btn-ui crimson';
        resetBtn.textContent = 'RESET ALL DEFAULTS';
        resetBtn.onclick = () => {
            if (typeof FxSettingsStore !== 'undefined') FxSettingsStore.reset();
            this.toast('Reset Visual & Combat FX Settings to defaults.');
            this.renderModal();
            this.syncHud();
        };
        const testDlgBtn = document.createElement('button');
        testDlgBtn.className = 'btn-ui';
        testDlgBtn.textContent = '💬 TEST DIALOGUE';
        testDlgBtn.onclick = () => {
            if (typeof DialogueRegistry !== 'undefined' && typeof WorldNodesSystem !== 'undefined') {
                const sample = WorldNodesSystem.actors[0] || { id: '_dlg_demo', name: 'Master Alaric', role: 'MERCHANT', houseId: 'aethel' };
                DialogueRegistry.openForActor(sample);
                DialogueRegistry.currentRawLine = '[happy]Welcome back, {wave}seeker!{/wave}\n[thinking]...Hold on.[pause]\n[angry]Who tampered with the {shake}{red}RUNE LEDGER?!{/red}{/shake}';
                this.closeModal();
                this.renderKenshiDialogue();
            }
        };
        const logBtn = document.createElement('button');
        logBtn.className = 'btn-ui amber';
        logBtn.textContent = '🪵 TOSS LOG IN FIRE';
        logBtn.onclick = () => {
            if (typeof World3D !== 'undefined' && World3D._campfireSys) {
                World3D._campfireSys.tossLog({ x: GameState.x, y: World3D.sampleGroundHeight?.(GameState.x, GameState.z) || 0, z: GameState.z });
                this.toast('Tossed firewood into the Sanctuary Campfire!');
            }
        };
        const planarBtn = document.createElement('button');
        planarBtn.className = `btn-ui ${fx.planarShadowsEnabled !== false ? 'active' : ''}`;
        planarBtn.textContent = fx.planarShadowsEnabled !== false ? '🌑 PLANAR SHADOWS: ON' : '🌑 PLANAR SHADOWS: OFF';
        planarBtn.onclick = () => {
            const next = !(fx.planarShadowsEnabled !== false);
            fx.planarShadowsEnabled = next;
            World3D?.setPlanarShadowsEnabled?.(next);
            this.renderModal();
            this.toast(next ? 'Planar Mesh & Grass Shadows ON (ShadowMap bypassed — GPU saved!)' : 'Planar Shadows OFF (Standard ShadowMap active)');
        };
        const dbgGridBtn = document.createElement('button');
        dbgGridBtn.className = `btn-ui ${fx.groundDebugGrid ? 'active' : ''}`;
        dbgGridBtn.textContent = fx.groundDebugGrid ? '🟦 GROUND GRID: ON' : '🟦 GROUND GRID: OFF';
        dbgGridBtn.onclick = () => {
            fx.groundDebugGrid = !fx.groundDebugGrid;
            World3D?._groundEffectVfx?.setDebugGrid?.(fx.groundDebugGrid);
            this.renderModal();
        };
        const stampFrostBtn = document.createElement('button');
        stampFrostBtn.className = 'btn-ui';
        stampFrostBtn.textContent = '❄️ STAMP FROST';
        stampFrostBtn.onclick = () => {
            World3D?.stampGroundSurface?.('Surface.FrozenGround', 2.4);
            this.toast('Stamped Pale Frost (Surface.FrozenGround) onto Ground RT & Spatial Grid!');
        };
        const stampFireBtn = document.createElement('button');
        stampFireBtn.className = 'btn-ui amber';
        stampFireBtn.textContent = '🔥 STAMP EMBER';
        stampFireBtn.onclick = () => {
            World3D?.stampGroundSurface?.('Surface.ScorchedAsh', 2.4);
            this.toast('Stamped Ember Wake (Surface.ScorchedAsh) onto Ground RT & Spatial Grid!');
        };
        const qualSel = document.createElement('select');
        qualSel.className = 'btn-ui';
        ['auto', 'high', 'medium', 'low'].forEach((qt) => {
            const opt = document.createElement('option');
            opt.value = qt;
            opt.textContent = `⚡ Quality: ${qt.toUpperCase()}`;
            if ((fx.qualityTier || 'auto') === qt) opt.selected = true;
            qualSel.appendChild(opt);
        });
        qualSel.onchange = () => {
            fx.qualityTier = qualSel.value;
            World3D?.applyQualityTier?.(qualSel.value);
            this.toast(`Small Magic Quality Tier -> ${qualSel.value.toUpperCase()}`);
        };
        const mkSpellBtn = (label, kind, cls = '') => {
            const b = document.createElement('button');
            b.className = `btn-ui ${cls}`;
            b.textContent = label;
            b.onclick = () => {
                World3D?.castSmallMagicSpell?.(kind);
                this.closeModal();
                this.toast(`Cast Small Magic: ${label}`);
            };
            return b;
        };
        const fCamModes = ['auto', 'default', 'fast', 'center'];
        const fCamBtn = document.createElement('button');
        fCamBtn.className = 'btn-ui';
        fCamBtn.textContent = `🎥 3P CAM: ${(fx.followCamMode || 'auto').toUpperCase()}`;
        fCamBtn.onclick = () => {
            const idx = fCamModes.indexOf(fx.followCamMode || 'auto');
            fx.followCamMode = fCamModes[(idx + 1) % fCamModes.length];
            World3D?._smoothFollowCam?.setCameraMode?.(fx.followCamMode);
            this.renderModal();
            this.toast(`3rd-Person Smooth Follow Cam -> ${fx.followCamMode.toUpperCase()}`);
        };
        const fCamDbgBtn = document.createElement('button');
        fCamDbgBtn.className = `btn-ui ${fx.followCamDebug ? 'active' : ''}`;
        fCamDbgBtn.textContent = fx.followCamDebug ? '🎯 CAM DEBUG: ON' : '🎯 CAM DEBUG: OFF';
        fCamDbgBtn.onclick = () => {
            fx.followCamDebug = !fx.followCamDebug;
            World3D?._smoothFollowCam?.setDrawDebug?.(fx.followCamDebug);
            this.renderModal();
        };
        const skyPalSel = document.createElement('select');
        skyPalSel.className = 'btn-ui';
        ['classic', 'substorm', 'arctic'].forEach((sp) => {
            const opt = document.createElement('option');
            opt.value = sp; opt.textContent = `🌌 Aurora: ${sp.toUpperCase()}`;
            if ((fx.skyAuroraPalette || 'classic') === sp) opt.selected = true;
            skyPalSel.appendChild(opt);
        });
        skyPalSel.onchange = () => { fx.skyAuroraPalette = skyPalSel.value; FxSettingsStore?.save?.(); };
        const hwSel = document.createElement('select');
        hwSel.className = 'btn-ui';
        [['runic_strip', 'Runic 5-Strip (Random)'], ['runic_seamless', 'High-Detail Seamless'], ['basalt', 'Silex Basalt'], ['travertine', 'Travertine'], ['porphyry', 'Imperial Red']].forEach(([val, lbl]) => {
            const opt = document.createElement('option');
            opt.value = val; opt.textContent = `🏛️ Highway: ${lbl}`;
            if ((fx.highwayStoneType || 'runic_strip') === val) opt.selected = true;
            hwSel.appendChild(opt);
        });
        hwSel.onchange = () => { fx.highwayStoneType = hwSel.value; FxSettingsStore?.save?.(); };
        const exoModeSel = document.createElement('select');
        exoModeSel.className = 'btn-ui';
        [['scissor', 'Orange Scissor RCM'], ['topring', 'Blue Top-Ring (A/B)']].forEach(([val, lbl]) => {
            const opt = document.createElement('option');
            opt.value = val; opt.textContent = `🦾 RCM: ${lbl}`;
            if ((fx.shoulderExoMode || 'scissor') === val) opt.selected = true;
            exoModeSel.appendChild(opt);
        });
        exoModeSel.onchange = () => { fx.shoulderExoMode = exoModeSel.value; FxSettingsStore?.save?.(); };
        const nebSel = document.createElement('select');
        nebSel.className = 'btn-ui';
        [['equi', 'Equirectangular'], ['distant', 'Distant Nebulas'], ['cloud', 'Seamless Cloud'], ['off', 'Procedural Only']].forEach(([val, lbl]) => {
            const opt = document.createElement('option');
            opt.value = val; opt.textContent = `🌌 Nebula: ${lbl}`;
            if ((fx.skyNebulaMode || 'equi') === val) opt.selected = true;
            nebSel.appendChild(opt);
        });
        nebSel.onchange = () => { fx.skyNebulaMode = nebSel.value; FxSettingsStore?.save?.(); };
        const skyCopyBtn = document.createElement('button');
        skyCopyBtn.className = 'btn-ui';
        skyCopyBtn.textContent = '📋 SKYBOX JSON';
        skyCopyBtn.onclick = () => {
            const j = World3D?._alaskanSky?.exportJson?.();
            if (j) {
                const txt = JSON.stringify(j, null, 2);
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).catch(() => {});
                this.toast('Copied live Alaskan Skybox & Ephemeris JSON!');
            }
        };
        const remeshBtn = document.createElement('button');
        const tsInfo = (typeof AssetRegistry !== 'undefined' && AssetRegistry.getRootTextureStatus) ? AssetRegistry.getRootTextureStatus() : { loaded: 0, total: 19, isFileProtocol: false };
        remeshBtn.className = `btn-ui ${fx.autoRemeshTextures !== false ? 'active' : ''}`;
        remeshBtn.textContent = `🎨 Remesh: ${fx.autoRemeshTextures !== false ? 'ON' : 'OFF'} (${tsInfo.isFileProtocol ? 'file://' : `${tsInfo.loaded}/${tsInfo.total}`})`;
        remeshBtn.onclick = () => {
            fx.autoRemeshTextures = !(fx.autoRemeshTextures !== false);
            FxSettingsStore?.save?.();
            if (typeof World3D !== 'undefined') World3D.applyBetaAutoRemesh?.(fx.autoRemeshTextures);
            this.renderModal();
        };
        footRow.append(
            testBtn, parryBtn, autoBlkBtn, gatherBtn, luBtn, spdBuffBtn, testDlgBtn, logBtn,
            planarBtn, dbgGridBtn, stampFrostBtn, stampFireBtn, fCamBtn, fCamDbgBtn, remeshBtn, qualSel, skyPalSel, nebSel, hwSel, exoModeSel, skyCopyBtn,
            mkSpellBtn('⚡ STROKE', 'stroke'),
            mkSpellBtn('💥 6-SIGIL BLAST', 'blast', 'amber'),
            mkSpellBtn('🕳️ SINGULARITY', 'singularity'),
            mkSpellBtn('✂️ CLEAVE', 'cleave', 'amber'),
            mkSpellBtn('⛩️ SHRINE', 'shrine', 'crimson'),
            barrelBtn, weatherSel, studioBtn, motionBtn, trafficBtn, wallBtn, resetBtn
        );
        fxCard.appendChild(footRow);
        fxCard.appendChild(buildCard);

        if (typeof WeaveEngine !== 'undefined' && GameState.weaveState) {
            const wGate = WeaveEngine.evaluateTavernUnlock(typeof SKILL_MATRIX_56 !== 'undefined' ? SKILL_MATRIX_56 : [], GameState);
            const wt = WeaveEngine.getWeaveTelemetry(GameState.weaveState);
            const weaveCard = document.createElement('div');
            weaveCard.className = 'sub-card';
            weaveCard.style.cssText = 'width:100%; margin-top:8px; border-color:rgba(168,85,247,0.45);';
            weaveCard.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><span style="color:#c084fc;font-weight:700;font-size:12px;">THE WEAVE (MAGIC TAVERN) &amp; PURPLE POCKET PORTALS</span><span style="color:#67e8f9;font-size:11px;font-family:monospace;">Doors:${wt.activeRandomDoors}/${wt.totalRandomDoors} (Pop:${wt.populatedDoors} · For:${wt.forestDoors}) · Pocket:${wt.pocketItems}</span></div><div style="font-size:11px;color:${wGate.unlocked ? '#6ee7b7' : '#fca5a5'};margin-bottom:6px;">${wGate.reason}</div>`;
            const wRow = document.createElement('div');
            wRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';
            const wUnlockBtn = document.createElement('button');
            wUnlockBtn.className = `btn-ui ${wGate.unlocked ? 'active' : 'amber'}`;
            wUnlockBtn.textContent = wGate.unlocked ? '🍺 INNKEEPER MAX UNLOCKED' : '🍺 UNLOCK TAVERN (SANDBOX)';
            wUnlockBtn.onclick = () => {
                const sk = typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('arcane_proprietor') : null;
                if (sk && sk.points < 150) sk.points = 150;
                GameState.tavernUnlocked = true;
                GameState.weaveState.tavernUnlocked = true;
                World3D?.stepWeavePortals?.(World3D._animTime || 0);
                this.renderModal();
                this.syncHud();
                this.toast('The Weave Unlocked! 50 Magic Doors active ([1] Blue Portal · [2] Purple Scry).');
            };
            const tomeBtn = document.createElement('button');
            tomeBtn.className = `btn-ui ${(GameState.hasAncientTome || GameState.weaveState.hasAncientTome) ? 'active' : ''}`;
            tomeBtn.textContent = (GameState.hasAncientTome || GameState.weaveState.hasAncientTome) ? '📖 ANCIENT TOME HELD' : '📖 CLAIM ANCIENT TOME';
            tomeBtn.onclick = () => {
                GameState.hasAncientTome = true;
                GameState.weaveState.hasAncientTome = true;
                this.renderModal();
                this.syncHud();
                this.toast('Ancient Tome of The Weave acquired! Purple Pocket-Storage Portals unlocked.');
            };
            const blueBtn = document.createElement('button');
            blueBtn.className = 'btn-ui';
            blueBtn.textContent = '🌀 SPAWN BLUE PORTAL ([1])';
            blueBtn.onclick = () => {
                const res = World3D?.spawnWeavePortal?.('BLUE_TAVERN');
                if (res?.ok) { this.renderModal(); this.toast('Spawned Blue Tavern Portal ahead!'); }
                else this.toast(res?.reason || 'Locked.');
            };
            const purpBtn = document.createElement('button');
            purpBtn.className = 'btn-ui';
            purpBtn.style.borderColor = '#a855f7';
            purpBtn.textContent = '🟣 SPAWN PURPLE PORTAL ([2])';
            purpBtn.onclick = () => {
                const res = World3D?.spawnWeavePortal?.('PURPLE_POCKET');
                if (res?.ok) { this.renderModal(); this.toast('Spawned Purple Pocket-Storage Portal (Party-Only · Cannot Enter)!'); }
                else this.toast(res?.reason || 'Locked.');
            };
            const openHubBtn = document.createElement('button');
            openHubBtn.className = 'btn-ui amber';
            openHubBtn.textContent = '🚪 WEAVE GATEKEEPER';
            openHubBtn.onclick = () => {
                if (!wGate.unlocked) { this.toast(wGate.reason); return; }
                this.openModal('WEAVE_TAVERN');
            };
            const openScryBtn = document.createElement('button');
            openScryBtn.className = 'btn-ui';
            openScryBtn.textContent = '👁️ SCRY POCKET STORAGE';
            openScryBtn.onclick = () => { this.openModal('POCKET_SCRY'); };
            wRow.append(wUnlockBtn, tomeBtn, blueBtn, purpBtn, openHubBtn, openScryBtn);
            weaveCard.appendChild(wRow);
            fxCard.appendChild(weaveCard);
        }
    },

    _setDialogueFace(mood, speakerOn = true) {
        const eff = speakerOn ? (mood || 'neutral') : 'neutral';
        const pill = document.getElementById('kd-mood-pill');
        if (pill) pill.textContent = eff;
        ['neutral', 'happy', 'thinking', 'surprised', 'angry', 'sad'].forEach(m => {
            const g = document.getElementById(`kd-face-${m}`);
            if (g) g.style.display = m === eff ? 'block' : 'none';
        });
        const prop = document.getElementById('kd-mood-prop');
        const box = document.getElementById('kenshi-dialogue-box');
        if (prop) {
            if (speakerOn && eff === 'angry') {
                prop.textContent = '💢'; prop.classList.remove('hidden');
                if (box) { box.classList.remove('kd-box-shake'); void box.offsetWidth; box.classList.add('kd-box-shake'); }
            } else if (speakerOn && eff === 'surprised') { prop.textContent = '❗'; prop.classList.remove('hidden'); }
            else if (speakerOn && eff === 'thinking') { prop.textContent = '❓'; prop.classList.remove('hidden'); }
            else prop.classList.add('hidden');
        }
    },

    renderKenshiDialogue() {
        const box = typeof document !== 'undefined' ? document.getElementById('kenshi-dialogue-box') : null;
        if (!box) return;
        const actor = DialogueRegistry.activeActorId ? WorldNodesSystem.getActor(DialogueRegistry.activeActorId) : null;
        const cage = (!actor && DialogueRegistry.activeActorId) ? WorldNodesSystem.cages.find(c => c.id === DialogueRegistry.activeActorId) : null;
        const speakerObj = actor || cage || (DialogueRegistry.activeActorId ? { name: 'Master Alaric', role: 'MERCHANT' } : null);
        if (!speakerObj) { box.classList.add('hidden'); return; }
        box.classList.remove('hidden');
        document.getElementById('kd-speaker').textContent = actor ? `${actor.name.toUpperCase()} (${actor.role})` : (cage ? `${cage.name.toUpperCase()} (CAGE)` : `${speakerObj.name.toUpperCase()}`);
        const optWrap = document.getElementById('kd-options');
        optWrap.innerHTML = '';
        DialogueRegistry.currentOptions.forEach((o, i) => {
            const b = document.createElement('button');
            b.className = 'btn-ui';
            b.style.textAlign = 'left';
            b.textContent = `${i + 1}. ${o.label}`;
            b.onclick = o.fn;
            optWrap.appendChild(b);
        });
        const lineEl = document.getElementById('kd-line');
        const rawText = DialogueRegistry.currentRawLine || DialogueRegistry.currentLine || '';
        const sessionId = (this._dlgSessionId = (this._dlgSessionId || 0) + 1);
        if (typeof DialogueJuiceEngine === 'undefined') { lineEl.textContent = rawText; return; }
        this._playDialogueJuiceLine(lineEl, rawText, speakerObj.role, sessionId);
    },

    _playDialogueJuiceLine(lineEl, rawText, role, sessionId) {
        const fx = GameState.fxSettings || {};
        const steps = {
            typewriter: fx.dialogueTypewriter !== false,
            pauses: fx.dialoguePauses !== false,
            sound: fx.dialogueSound !== false,
            effects: fx.dialogueEffects !== false,
            speaker: fx.dialogueSpeaker !== false
        };
        const tokens = DialogueJuiceEngine.parseDialogueScript(rawText, 240);
        lineEl.innerHTML = '';
        const nodeMap = new Map();
        let curWord = null, chIdx = 0;
        const flushWord = () => { if (curWord) { lineEl.appendChild(curWord); curWord = null; } };
        tokens.forEach((tok, idx) => {
            if (tok.type === 'newline') { flushWord(); lineEl.appendChild(document.createElement('br')); return; }
            if (tok.type !== 'char') return;
            if (tok.char === ' ') {
                flushWord();
                const sp = document.createElement('span');
                sp.className = 'kd-char'; sp.innerHTML = '&nbsp;';
                lineEl.appendChild(sp); nodeMap.set(idx, sp); chIdx++; return;
            }
            if (!curWord) { curWord = document.createElement('span'); curWord.style.cssText = 'display:inline-block; white-space:nowrap;'; }
            const outer = document.createElement('span'); outer.className = 'kd-char';
            const inner = document.createElement('span'); inner.className = 'kd-inner'; inner.textContent = tok.char;
            if (steps.effects) {
                tok.effects.forEach(e => outer.classList.add(`kd-fx-${e}`));
                inner.style.setProperty('--kd-delay', `${(chIdx * 0.055).toFixed(2)}s`);
                const col = DialogueJuiceEngine.TEXT_COLORS[tok.color];
                if (col) inner.style.color = col;
            }
            outer.appendChild(inner); curWord.appendChild(outer);
            nodeMap.set(idx, outer); chIdx++;
        });
        flushWord();

        const revealAll = () => {
            this._dlgSessionId++;
            let lastMood = 'neutral';
            tokens.forEach((t, idx) => {
                if (t.type === 'emotion') lastMood = t.value;
                const n = nodeMap.get(idx); if (n) n.classList.add('instant');
            });
            this._setDialogueFace(lastMood, steps.speaker);
        };
        const skipBtn = document.getElementById('kd-skip-btn');
        if (skipBtn) skipBtn.onclick = revealAll;
        lineEl.onclick = revealAll;

        if (!steps.typewriter) { revealAll(); return; }
        this._setDialogueFace('neutral', steps.speaker);
        const rig = document.getElementById('kd-portrait-rig');
        const profile = DialogueRegistry.currentVoiceProfile || DialogueJuiceEngine.getVoiceProfile(role);
        (async () => {
            let mood = 'neutral', spoken = 0;
            for (let i = 0; i < tokens.length; i++) {
                if (this._dlgSessionId !== sessionId || !DialogueRegistry.activeActorId) return;
                const tok = tokens[i];
                if (tok.type === 'emotion') { mood = tok.value; this._setDialogueFace(mood, steps.speaker); continue; }
                if (tok.type === 'pause') { if (steps.pauses) await new Promise(r => setTimeout(r, tok.duration)); continue; }
                if (tok.type === 'newline') { if (steps.pauses) await new Promise(r => setTimeout(r, 180)); continue; }
                const node = nodeMap.get(i);
                if (node) node.classList.add('visible');
                spoken++;
                const isPunct = /[.,!?;:…]/.test(tok.char);
                if (tok.char !== ' ' && !isPunct) {
                    if (steps.sound) BetaSFX?.playDialogueBlip?.(mood, tok.char.charCodeAt(0), profile);
                    if (steps.speaker && rig && spoken % 2 === 1) {
                        rig.classList.remove('bob-up', 'bob-angry');
                        rig.classList.add(mood === 'angry' ? 'bob-angry' : 'bob-up');
                        setTimeout(() => rig.classList.remove('bob-up', 'bob-angry'), 80);
                    }
                }
                const d = DialogueJuiceEngine.computeCharDelay(tok.char, tokens[i + 1]?.char, steps, 28, 240);
                if (d > 0) await new Promise(r => setTimeout(r, d));
            }
        })();
    },

    renderWeaveTavernModal(titleEl, subEl, bodyEl) {
        const ws = GameState.weaveState;
        const wt = typeof WeaveEngine !== 'undefined' ? WeaveEngine.getWeaveTelemetry(ws) : { activeRandomDoors: 0, totalRandomDoors: 0, populatedDoors: 0, forestDoors: 0 };
        titleEl.textContent = 'THE WEAVE // MAGIC TAVERN & PORTAL GATEKEEPER';
        subEl.textContent = `Bi-Directional Anchor: (${Math.round(ws?.anchorPos?.x ?? GameState.x)}, ${Math.round(ws?.anchorPos?.z ?? GameState.z)}) Day ${ws?.anchorTime?.day ?? GameState.day} · 50 Doors (${wt.populatedDoors} Populated / ${wt.forestDoors} Forest)`;

        const topCard = document.createElement('div');
        topCard.className = 'sub-card';
        topCard.innerHTML = `<div style="color:#67e8f9;font-weight:700;margin-bottom:6px;">THE CONSERVATION LAW &amp; ACCESS POLICY</div>
            <div style="font-size:11px;color:#cbd5e1;margin-bottom:8px;">Unknown travelers may enter by default. Actively hostile threats are strictly barred. Known actors follow your explicit Allow / Disallow ledger below.</div>`;
        const exitBtn = document.createElement('button');
        exitBtn.className = 'btn-ui amber';
        exitBtn.textContent = '↩ EXIT TO EXACT ORIGIN ANCHOR';
        exitBtn.onclick = () => {
            const ex = WeaveEngine.exitTavern(ws);
            if (ex.ok) { GameState.x = ex.pos.x; GameState.z = ex.pos.z; this.closeModal(); this.syncHud(); this.toast(ex.reason); }
        };
        topCard.appendChild(exitBtn);
        bodyEl.appendChild(topCard);

        const knownList = (typeof WorldNodesSystem !== 'undefined' ? WorldNodesSystem.actors.slice(0, 12) : []);
        const gateCard = document.createElement('div');
        gateCard.className = 'sub-card';
        gateCard.style.marginTop = '8px';
        gateCard.innerHTML = `<div style="color:#fbbf24;font-weight:700;margin-bottom:6px;">KNOWN ACTOR PORTAL PERMISSIONS (CLICK TO ALLOW / DISALLOW)</div>`;
        const gGrid = document.createElement('div');
        gGrid.className = 'grid-2';
        knownList.forEach(act => {
            const barred = ws.disallowedKnownIds.includes(act.id);
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:4px 6px;border:1px solid rgba(148,163,184,0.2);border-radius:4px;font-size:11px;';
            row.innerHTML = `<span>${act.name} <span style="color:${barred ? '#f87171' : '#6ee7b7'};">[${barred ? 'DISALLOWED' : 'ALLOWED'}]</span></span>`;
            const tg = document.createElement('button');
            tg.className = `btn-ui ${barred ? 'crimson' : ''}`;
            tg.textContent = barred ? 'ALLOW' : 'DISALLOW';
            tg.onclick = () => {
                if (barred) WeaveEngine.allowKnownActor(ws, act.id);
                else WeaveEngine.disallowKnownActor(ws, act.id);
                this.renderModal();
            };
            row.appendChild(tg);
            gGrid.appendChild(row);
        });
        gateCard.appendChild(gGrid);
        bodyEl.appendChild(gateCard);
    },

    renderPocketScryModal(titleEl, subEl, bodyEl) {
        const ws = GameState.weaveState;
        const hasTome = Boolean(GameState.hasAncientTome || ws?.hasAncientTome);
        titleEl.textContent = 'PURPLE POCKET DIMENSION // TWO-WAY SCRY & STORAGE';
        subEl.textContent = hasTome
            ? 'Visible ONLY to You & Party Members · Cannot Be Entered · Look Into & Out Of Aperture'
            : 'LOCKED: Acquire the Ancient Tome of The Weave to manifest Purple Portals';

        const card = document.createElement('div');
        card.className = 'sub-card';
        card.style.borderColor = 'rgba(168,85,247,0.5)';
        card.innerHTML = `<div style="color:#c084fc;font-weight:700;margin-bottom:6px;">SCRYING APERTURE VIEWPORT (OUTSIDE ↔ POCKET)</div>
            <div style="font-size:11px;color:#e9d5ff;margin-bottom:8px;">Looking Out: XZ (${Math.round(GameState.x)}, ${Math.round(GameState.z)}) · Day ${GameState.day} · Non-party observers see empty air. Physical entry blocked.</div>`;
        const depBtn = document.createElement('button');
        depBtn.className = 'btn-ui';
        depBtn.textContent = '+ STORE RATION / REAGENT IN POCKET';
        depBtn.onclick = () => {
            const p = ws.playerPortals.find(x => x.type === 'PURPLE_POCKET') || { type: 'PURPLE_POCKET', active: true, x: GameState.x, z: GameState.z };
            WeaveEngine.depositToPocketStorage(ws, p, { kind: 'player' }, { id: 'pocket_resin', name: 'Siphon-Vine Cold Resin', qty: 1, category: 'REAGENT' });
            this.renderModal();
            this.syncHud();
        };
        card.appendChild(depBtn);
        const list = document.createElement('div');
        list.style.marginTop = '8px';
        (ws?.pocketStorage || []).forEach(it => {
            const r = document.createElement('div');
            r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:4px 6px;border-bottom:1px solid rgba(168,85,247,0.2);font-size:11px;';
            r.innerHTML = `<span>🟣 ${it.name} × ${it.qty} <span style="color:#94a3b8;">[${it.category}]</span></span>`;
            const wBtn = document.createElement('button');
            wBtn.className = 'btn-ui';
            wBtn.textContent = 'WITHDRAW 1';
            wBtn.onclick = () => {
                const p = ws.playerPortals.find(x => x.type === 'PURPLE_POCKET') || { type: 'PURPLE_POCKET', active: true, x: GameState.x, z: GameState.z };
                WeaveEngine.withdrawFromPocketStorage(ws, p, { kind: 'player' }, it.id, 1);
                this.renderModal();
                this.syncHud();
            };
            r.appendChild(wBtn);
            list.appendChild(r);
        });
        card.appendChild(list);
        bodyEl.appendChild(card);
    },

    renderTradeModal(titleEl, subEl, bodyEl) {
        const m = WorldNodesSystem.getActor(TradeWindowSystem.activeMerchantId) || WorldNodesSystem.actors[0];
        titleEl.textContent = `TRADE WINDOW // ${m.name.toUpperCase()}`;
        subEl.textContent = `Merchant Tallies: ${m.baseTallyReserve}T • Your Tallies: ${GameState.tallies}T • Fact Dossiers: ${CompactedHistoryEngine.packets.length}`;

        const invGrid = document.createElement('div');
        invGrid.className = 'grid-2';
        const buyCard = document.createElement('div');
        buyCard.className = 'sub-card';
        buyCard.innerHTML = `<div style="color:#fde68a; font-weight:700; margin-bottom:6px;">MERCHANT INVENTORY (BUY)</div>`;
        Object.entries(m.inventory || {}).forEach(([k, qty]) => {
            const price = TradeWindowSystem.prices[k] || 15;
            const row = document.createElement('div');
            row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:5px; font-size:11px;';
            row.innerHTML = `<span>${k} (Stock: <b>${qty}</b>)</span>`;
            const b = document.createElement('button');
            b.className = 'btn-ui'; b.disabled = qty <= 0;
            b.textContent = qty <= 0 ? 'OUT OF STOCK' : `BUY (${price}T)`;
            b.onclick = () => { const r = TradeWindowSystem.buyItem(m.id, k); this.toast(r.msg); this.renderModal(); };
            row.appendChild(b); buyCard.appendChild(row);
        });

        if (typeof WorldMapView !== 'undefined') {
            const mapCard = document.createElement('div');
            mapCard.className = 'sub-card';
            mapCard.innerHTML = `<div style="color:#fde68a; font-weight:700; margin-bottom:6px;">MAP SURVEYS</div>`;
            const sale = WorldMapView.forSale();
            if (!sale.length) mapCard.innerHTML += '<div style="font-size:11px; color:#94a3b8;">You own every survey there is.</div>';
            sale.forEach((s) => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:5px; font-size:11px;';
                row.innerHTML = `<span>${s.name}</span>`;
                const b = document.createElement('button');
                b.className = 'btn-ui';
                b.textContent = `BUY (${s.price}T)`;
                b.onclick = () => { this.toast(WorldMapView.buy(s.id).msg); this.renderModal(); };
                row.appendChild(b); mapCard.appendChild(row);
            });
            bodyEl.appendChild(mapCard);
        }

        const sellCard = document.createElement('div');
        sellCard.className = 'sub-card';
        sellCard.innerHTML = `<div style="color:#22d3ee; font-weight:700; margin-bottom:6px;">SELL FACT DOSSIERS (INTEL)</div>`;
        if (!CompactedHistoryEngine.packets.length) {
            sellCard.innerHTML += `<div style="font-size:11px; color:#94a3b8;">No Fact Dossiers held. Knock out &amp; Cage a Specialist, or expose a Hidden Bad Deal!</div>`;
        } else {
            CompactedHistoryEngine.packets.forEach((pkt, idx) => {
                const rival = pkt.ceiling === 'THE_CROWN' && m.houseId !== 'aethel';
                const val = rival ? 70 : 35;
                const row = document.createElement('div');
                row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px; font-size:11px;';
                row.innerHTML = `<span>${pkt.eventTitle} <span class="badge">${pkt.ceiling}</span></span>`;
                const b = document.createElement('button');
                b.className = 'btn-ui amber';
                b.textContent = `SELL (+${val}T)`;
                b.onclick = () => { const r = TradeWindowSystem.sellFactDossier(m.id, idx); this.toast(r.msg); this.renderModal(); };
                row.appendChild(b); sellCard.appendChild(row);
            });
        }
        invGrid.append(buyCard, sellCard);
        bodyEl.appendChild(invGrid);
    },

    renderQuestBoardModal(titleEl, subEl, bodyEl) {
        titleEl.textContent = `QUEST & CAREERS BOARD // GUILD RANK: ${GuildAndPoliticsSystem.ranks[GuildAndPoliticsSystem.guildRankIdx]}`;
        subEl.textContent = 'Simulation-Backed Contracts (Careers, Anime Tropes & Fractal Cascade Recoveries)';
        const avail = [...SKILL_MATRIX_56, VOID_NAVIGATOR_CAREER].filter(s => SkillEngine.canSeeCareerOnBoard(s, GameState.day, GameState.houseFavor));
        const top = document.createElement('div');
        top.className = 'grid-2';
        const cCard = document.createElement('div');
        cCard.className = 'sub-card';
        cCard.innerHTML = `<div style="color:#34d399; font-weight:700; margin-bottom:6px;">DAY-${GameState.day} CAREER CONTRACTS (${avail.length} VISIBLE)</div>`;
        avail.slice(0, 6).forEach(sk => {
            const b = document.createElement('button'); b.className = 'btn-ui'; b.style.margin = '2px 4px 2px 0';
            b.textContent = `T${sk.tier}: ${sk.name}`;
            b.onclick = () => { ContractHunterSystem.acceptLiaisonContract(sk.id, sk.name); this.toast(`Accepted ${sk.name} — Shadow Hunter watching!`); this.closeModal(); };
            cCard.appendChild(b);
        });
        const tCard = document.createElement('div');
        tCard.className = 'sub-card';
        tCard.innerHTML = `<div style="color:#fbbf24; font-weight:700; margin-bottom:6px;">GUILD ANIME TROPES & CASCADE BOUNTIES</div>`;
        GuildAndPoliticsSystem.animeTropes.forEach(tr => {
            const b = document.createElement('button'); b.className = 'btn-ui'; b.style.margin = '2px 4px 2px 0';
            b.textContent = tr.name;
            b.onclick = () => { const r = GuildAndPoliticsSystem.completeAnimeTrope(tr.id); this.toast(`${r.rank} • Completed ${tr.name} (+30T)`); this.renderModal(); };
            tCard.appendChild(b);
        });
        top.append(cCard, tCard);
        bodyEl.appendChild(top);

        if (typeof GraphEngine !== 'undefined' && typeof CaravanLogisticsEngine !== 'undefined') {
            const near = this.nearestSite();
            const slug = near.kind === 'HOUSE' ? near.data.id : 'aethel';
            const nodeId = GraphEngine.resolveNodeId(slug) ?? 0;
            const intel = CaravanLogisticsEngine.getSettlementIntel(nodeId);
            const sigs = [...(intel.arrivedPackets || []), ...(intel.rumors || [])];
            const iCard = document.createElement('div');
            iCard.className = 'sub-card';
            iCard.style.marginTop = '8px';
            iCard.innerHTML = `<div style="color:#38bdf8; font-weight:700; margin-bottom:4px;">CORRIDOR INTEL & CALIBRATION LEADS AT ${near.data.name.toUpperCase()} (${sigs.length} Signals)</div>`;
            if (!sigs.length) {
                iCard.innerHTML += `<div style="font-size:11px; color:#94a3b8;">No courier packets or diffused rumors at this node yet. Advance 1 Day [K] or open [L] Codex → Info Economy!</div>`;
            } else {
                sigs.slice(0, 6).forEach(pkt => {
                    const row = document.createElement('div');
                    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; border-top:1px solid #1e293b; padding:5px 0; font-size:11px;';
                    row.innerHTML = `<div><b style="color:${pkt.calibrationRequired ? '#f43f5e' : '#67e8f9'};">[${pkt.claimState}]</b> ${pkt.payload?.title || pkt.packetType}<br><span style="color:#94a3b8; font-size:10px;">${pkt.packetType} • Hops: ${pkt.hops} • Distortion: ${Math.round((pkt.distortionScore || 0) * 100)}% • Target: ${pkt.payload?.targetHouse || 'Unknown'}</span></div>`;
                    if (pkt.calibrationRequired && typeof calibrateFactPacket === 'function') {
                        const cost = Math.max(2, pkt.calibrationCost || 4);
                        const calBtn = document.createElement('button');
                        calBtn.className = 'btn-ui amber';
                        calBtn.textContent = `CALIBRATE (${cost}T)`;
                        calBtn.onclick = () => {
                            if (GameState.tallies < cost) { this.toast(`Need ${cost} Tallies for split-tally calibration.`); return; }
                            GameState.tallies -= cost;
                            const cal = calibrateFactPacket(pkt, { verified: true });
                            if (cal.calibrated) {
                                Object.assign(pkt, cal.packet);
                                CompactedHistoryEngine.mintFactPacket('CALIBRATED', pkt.payload.title, `Restored via Rúnakefli Split-Tally: ${pkt.payload.source} | ${pkt.payload.risk}`, 'THE_CROWN', 'OBSERVATIONAL_TRUTH');
                                SkillEngine.evolveInField('LORE', 5);
                                BetaSFX.coin();
                                this.toast(`Calibrated & Restored [${pkt.payload.title}] (+5 LORE)!`);
                                this.renderModal();
                            }
                        };
                        row.appendChild(calBtn);
                    }
                    iCard.appendChild(row);
                });
            }
            bodyEl.appendChild(iCard);
        }
    },

    renderInfoEconomyTab(bodyEl) {
        if (typeof GraphEngine === 'undefined' || typeof CaravanLogisticsEngine === 'undefined') {
            bodyEl.innerHTML = `<div class="sub-card">Information Economy bundle offline.</div>`;
            return;
        }
        const near = this.nearestSite();
        const slug = near.kind === 'HOUSE' ? near.data.id : 'aethel';
        const nodeId = GraphEngine.resolveNodeId(slug) ?? 0;
        const node = GraphEngine.getNode(nodeId);
        const intel = CaravanLogisticsEngine.getSettlementIntel(nodeId);
        const neighbors = GraphEngine.getDiffusionNeighbors(nodeId);

        const top = document.createElement('div');
        top.className = 'grid-2';
        top.innerHTML = `
            <div class="sub-card">
                <div style="color:#38bdf8; font-weight:700;">SETTLEMENT GRAPH (${node?.name || 'The Capital'})</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">VoidTaint: <b>${Math.round((GraphEngine.getNodeTaint(nodeId) || 0) * 100)}%</b> • Links: ${neighbors.map(n => `${n.name} (${n.terrainType})`).join(', ')}</div>
                <div style="font-size:10px; color:#94a3b8;">ORDERLY Intel: VoidTaint adds latency & redaction. HERESY Rumors: VoidTaint accelerates spread & mutates claims.</div>
            </div>
            <div class="sub-card">
                <div style="color:#fbbf24; font-weight:700;">HYBRID PROPAGATION LEDGER</div>
                <div style="font-size:11px; color:#cbd5e1; margin:4px 0;">Carrier Packets: <b>${CaravanLogisticsEngine.totalPacketsDelivered}</b> • Rumor Hops: <b>${CaravanLogisticsEngine.totalPassiveDiffusions}</b></div>
                <div style="font-size:10px; color:#94a3b8;">Arrived Here: ${intel.arrivedPackets.length} • Rumors Here: ${intel.rumors.length} • Live Caravans: ${CaravanLogisticsEngine.caravans.filter(c => c.alive).length}</div>
            </div>
        `;
        bodyEl.appendChild(top);

        const actRow = document.createElement('div');
        actRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; margin:8px 0;';
        [
            ['+24H CARAVAN & DIFFUSION TICK', () => {
                const tick = CaravanLogisticsEngine.advanceNetworkTick(1.0);
                BetaSFX.coin();
                this.toast(`Network Tick: ${tick.packetsDelivered.length} Carrier Packets, ${tick.passiveDiffusions} Rumor Hops!`);
                this.renderModal();
            }],
            ['DISPATCH FACT DOSSIER', () => {
                const liveC = CaravanLogisticsEngine.caravans.find(c => c.alive);
                if (!liveC) { this.toast('No live caravans available.'); return; }
                const res = CaravanLogisticsEngine.dispatchCarrierPacket(liveC.id, {
                    packetType: 'FACT_DOSSIER', title: `${liveC.originName} Siphon-Resin Audit`,
                    source: `${liveC.originName} Seal Vault`, owner: liveC.originHouse, targetHouse: liveC.destHouse, valueFuel: 14, valueRes: 18
                });
                this.toast(res.success ? `Loaded FACT_DOSSIER onto ${liveC.name}!` : 'Dispatch failed.');
                this.renderModal();
            }],
            ['SEED & DIFFUSE HERESY (+12H)', () => {
                CaravanLogisticsEngine.seedRumorAtSettlement(nodeId, { packetType: 'OMEN_HERESY', title: `Anchor Stress Omen near ${node?.name || 'Citadel'}` });
                CaravanLogisticsEngine.totalHoursElapsed += 12;
                const d = CaravanLogisticsEngine.stepPassiveRumorDiffusion(true);
                this.toast(`Seeded & Diffused OMEN_HERESY (${d.diffusedCount} neighbor hops)!`);
                this.renderModal();
            }],
            ['INTERCEPT CARAVAN (SEIZE INTEL)', () => {
                const liveC = CaravanLogisticsEngine.caravans.find(c => c.alive);
                if (!liveC) { this.toast('All caravans raided.'); return; }
                const r = CaravanLogisticsEngine.assaultCaravan(liveC.id, { name: 'Seeker', isPlayer: true });
                if (r.success) {
                    GameState.fuel += r.lootedFuel; GameState.heat = Math.min(600, GameState.heat + 65);
                    (r.lootedPackets || []).forEach(pk => CompactedHistoryEngine.mintFactPacket('INTERCEPT', pk.payload.title, `Seized from ${liveC.name}`, 'THE_CROWN', 'OBSERVATIONAL_TRUTH'));
                    BetaSFX.carve();
                    this.toast(`Intercepted ${liveC.name}: +${r.lootedFuel} Fuel, ${r.lootedPackets?.length || 0} reports (+65 Heat)!`);
                }
                this.renderModal();
            }]
        ].forEach(([lbl, fn]) => {
            const b = document.createElement('button'); b.className = 'btn-ui'; b.textContent = lbl; b.onclick = fn; actRow.appendChild(b);
        });
        bodyEl.appendChild(actRow);
        const list = document.createElement('div');
        list.className = 'grid-2';
        const allPackets = [...intel.arrivedPackets, ...intel.rumors];
        if (!allPackets.length) {
            list.innerHTML = `<div class="sub-card" style="grid-column:span 2; color:#94a3b8;">No arrived packets or rumors here yet. Click "+24H CARAVAN & DIFFUSION TICK"!</div>`;
        } else {
            allPackets.slice(0, 8).forEach(pkt => {
                const c = document.createElement('div');
                c.className = 'sub-card';
                const p = pkt.payload || {};
                c.innerHTML = `<div style="font-weight:700; color:${pkt.alignment === 'HERESY' ? '#e879f9' : '#fde68a'};">${p.title || pkt.packetType} <span class="badge">${pkt.claimState}</span></div><div style="font-size:10px; color:#94a3b8; margin:3px 0;">${pkt.packetType} (${pkt.alignment}) • Hops: ${pkt.hops} • ${pkt.transitHours}h • Dist: ${Math.round((pkt.distortionScore || 0) * 100)}% • Mut: ${Math.round((pkt.mutationScore || 0) * 100)}%</div><div style="font-size:10px; color:#cbd5e1;">Source: ${p.source} • Owner: ${p.owner}</div><div style="font-size:10px; color:#fca5a5;">Risk: ${p.risk}</div>`;
                if (pkt.calibrationRequired && typeof calibrateFactPacket === 'function') {
                    const cost = Math.max(2, pkt.calibrationCost || 4);
                    const b = document.createElement('button'); b.className = 'btn-ui amber'; b.style.marginTop = '5px';
                    b.textContent = `CALIBRATE WITH RÚNAKEFLI (${cost}T)`;
                    b.onclick = () => {
                        if (GameState.tallies < cost) { this.toast(`Need ${cost} Tallies.`); return; }
                        GameState.tallies -= cost;
                        const cal = calibrateFactPacket(pkt, { verified: true });
                        if (cal.calibrated) {
                            Object.assign(pkt, cal.packet);
                            CompactedHistoryEngine.mintFactPacket('CALIBRATED', pkt.payload.title, `Restored via Rúnakefli: ${pkt.payload.source}`, 'THE_CROWN', 'OBSERVATIONAL_TRUTH');
                            BetaSFX.coin(); this.toast(`Calibrated [${pkt.payload.title}] to VERIFIED!`); this.renderModal();
                        }
                    };
                    c.appendChild(b);
                }
                list.appendChild(c);
            });
        }
        bodyEl.appendChild(list);
    }
};
