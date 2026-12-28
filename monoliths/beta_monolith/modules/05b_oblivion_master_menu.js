// === [MODULE: 05b_oblivion_master_menu.js] — Oblivion-Style Master Menu (Character/Skills, Inventory/Items, Magic/Spellbook, World) & Quick-Cast HUD ===

const OblivionMasterMenu = {
    _lastQuickSig: '',

    _getLoadout() {
        if (!GameState.loadout && typeof ItemAndMagicCatalog !== 'undefined') {
            GameState.loadout = ItemAndMagicCatalog.createDefaultLoadoutState();
        }
        return GameState.loadout;
    },

    _findQuickKey(ld, kind, id) {
        if (!ld?.quickSlots) return null;
        for (const [k, b] of Object.entries(ld.quickSlots)) {
            if (b && b.kind === kind && b.id === id) return k;
        }
        return null;
    },

    syncHudExtras(setTxt, setW) {
        const ld = this._getLoadout();
        if (!ld || typeof ItemAndMagicCatalog === 'undefined') return;
        const maxM = ld.maxMagicka || 100;
        const curM = Math.max(0, Math.min(maxM, ld.magicka ?? maxM));
        setTxt('hud-magicka-txt', `${Math.round(curM)} / ${maxM}`);
        setW('hud-magicka-bar', `${(curM / maxM) * 100}%`);

        const wpn = ld.equipped?.weapon ? ItemAndMagicCatalog.getItemById(ld.equipped.weapon) : null;
        const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
        const activeSt = pk?.getActiveWeaponStance?.();
        const mAtt = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_ATT')?.points : 20) || 20;
        const dmg = ItemAndMagicCatalog.computeWeaponDamage(ld, GameState.str || 12, mAtt);
        setTxt('hud-wpn-icon', wpn?.icon || '✊');
        setTxt('hud-wpn-name', wpn?.name || 'Unarmed');
        setTxt('hud-wpn-sub', `[J] ${dmg} DMG${activeSt ? ` • ${activeSt.label}` : ''}`);

        const sp = ItemAndMagicCatalog.getSpellById(ld.activeSpellId);
        const cd = sp ? (ld.spellCooldowns?.[sp.id] || 0) : 0;
        setTxt('hud-spl-icon', sp?.icon || '✨');
        setTxt('hud-spl-name', sp?.name || 'No Spell');
        const lightTag = (sp?.id === 'illumination' && ld.illuminationActive) ? 'ON' : `${sp?.magickaCost || 0} MP`;
        setTxt('hud-spl-sub', cd > 0.05 ? `Recharging ${cd.toFixed(1)}s` : `[Y/RMB] Cast • ${lightTag}`);

        const qb = typeof document !== 'undefined' ? document.getElementById('hud-quickbar') : null;
        if (qb) {
            const sig = JSON.stringify(ld.quickSlots) + '|' + ld.activeSpellId + '|' + Boolean(ld.illuminationActive) + '|' +
                Object.keys(ld.spellCooldowns || {}).map(k => `${k}:${Math.ceil((ld.spellCooldowns[k] || 0) * 2)}`).join(',');
            if (sig !== this._lastQuickSig) {
                this._lastQuickSig = sig;
                qb.innerHTML = '';
                ItemAndMagicCatalog.QUICK_SLOT_KEYS.forEach((k) => {
                    const bind = ld.quickSlots?.[k];
                    const btn = document.createElement('button');
                    let icon = '·', title = `Slot [${k}] (Empty — Bind in Menu)`, costTxt = '', glow = false, onCd = false;
                    if (bind?.kind === 'SPELL') {
                        const s = ItemAndMagicCatalog.getSpellById(bind.id);
                        if (s) {
                            icon = s.icon;
                            title = `[${k}] ${s.name} (${s.magickaCost} MP)`;
                            const scd = ld.spellCooldowns?.[s.id] || 0;
                            onCd = scd > 0.05;
                            costTxt = onCd ? `${scd.toFixed(1)}s` : `${s.magickaCost}`;
                            glow = (s.id === 'illumination' && ld.illuminationActive) || (ld.activeSpellId === s.id);
                        }
                    } else if (bind?.kind === 'ITEM') {
                        const it = ItemAndMagicCatalog.getItemById(bind.id);
                        if (it) {
                            icon = it.icon;
                            const q = ld.items?.[it.id] || 0;
                            title = `[${k}] ${it.name}${it.stackable ? ` (x${q})` : ''}`;
                            costTxt = it.stackable ? `x${q}` : 'EQ';
                            glow = Object.values(ld.equipped || {}).includes(it.id);
                        }
                    }
                    btn.className = `obl-qslot${glow ? ' active-glow' : ''}${onCd ? ' on-cd' : ''}`;
                    btn.title = title;
                    btn.innerHTML = `<span class="obl-qslot-key">${k}</span><span>${icon}</span><span class="obl-qslot-cost">${costTxt}</span>`;
                    btn.onclick = () => { if (typeof activateQuickSlot === 'function') activateQuickSlot(k); };
                    qb.appendChild(btn);
                });
            }
        }
    },

    render(titleEl, subEl, pillarsEl, tabsEl, bodyEl) {
        const ld = this._getLoadout();
        const sec = GameState.masterSection || 'INVENTORY';
        if (pillarsEl) {
            pillarsEl.classList.remove('hidden');
            [
                ['CHARACTER', '🛡️ CHARACTER & SKILLS'],
                ['INVENTORY', '🎒 INVENTORY & ITEMS'],
                ['MAGIC', '✨ MAGIC & SPELLBOOK'],
                ['WORLD', '🗺️ WORLD & SYSTEM']
            ].forEach(([id, lbl]) => {
                const b = document.createElement('button');
                b.className = `obl-pillar-btn ${sec === id ? 'active' : ''}`;
                b.textContent = lbl;
                b.onclick = () => { GameState.masterSection = id; BetaUI.renderModal(); };
                pillarsEl.appendChild(b);
            });
        }
        if (sec === 'CHARACTER') this.renderCharacterSection(titleEl, subEl, tabsEl, bodyEl, ld);
        else if (sec === 'INVENTORY') this.renderInventorySection(titleEl, subEl, tabsEl, bodyEl, ld);
        else if (sec === 'MAGIC') this.renderMagicSection(titleEl, subEl, tabsEl, bodyEl, ld);
        else this.renderWorldSection(titleEl, subEl, tabsEl, bodyEl);
    },
    _renderPaperDollCard(ld) {
        const card = document.createElement('div');
        card.className = 'sub-card';
        card.style.borderColor = '#57442d';
        const mAtt = (typeof SkillEngine !== 'undefined' ? SkillEngine.getSkill('MELEE_ATT')?.points : 20) || 20;
        const dmg = ItemAndMagicCatalog.computeWeaponDamage(ld, GameState.str || 12, mAtt);
        const arm = ItemAndMagicCatalog.computeArmorRating(ld);
        const wt = ItemAndMagicCatalog.computeCarryWeight(ld);
        const cap = ItemAndMagicCatalog.computeCarryCapacity(ld, GameState.str || 12);
        const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
        const stLbl = pk?.getActiveWeaponStance?.()?.label || 'Default';
        card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><span class="font-display" style="color:#fde68a;font-weight:700;font-size:11px;">EQUIPPED PAPER-DOLL</span><span class="font-mono-ui" style="font-size:10px;color:#94a3b8;">DMG <b style="color:#fca5a5;">${dmg}</b> · ARM <b style="color:#67e8f9;">${arm}</b> · WT <b style="color:${wt > cap ? '#f87171' : '#fde68a'};">${wt}/${cap}kg</b></span></div>`;
        const grid = document.createElement('div');
        grid.className = 'obl-paperdoll';
        [
            ['weapon', '⚔️ Weapon'], ['offhand', '🛡️ Off-Hand'], ['head', '⛑️ Head'], ['chest', '🦺 Chest'],
            ['shoulder', '🛡️ Shoulder'], ['arms', '🧤 Arms'], ['waist', '🪢 Waist'],
            ['pack', '🎒 Pack'], ['legs', '🦵 Legs'], ['boots', '🥾 Boots'], ['palette', '🎨 Livery']
        ].forEach(([slot, lbl]) => {
            const id = ld.equipped?.[slot];
            const it = id ? ItemAndMagicCatalog.getItemById(id) : null;
            const chip = document.createElement('div');
            chip.className = 'obl-slot-chip';
            chip.innerHTML = `<span style="color:#94a3b8;">${lbl}</span><span style="color:${it ? '#fde68a' : '#475569'};font-weight:600;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;">${it ? `${it.icon} ${it.name}` : 'Empty'}</span>`;
            if (it && slot !== 'palette' && !(slot === 'weapon' && id === 'wpn_unarmed_cestus')) {
                const uBtn = document.createElement('button');
                uBtn.className = 'btn-ui';
                uBtn.style.cssText = 'padding:1px 4px;font-size:9px;margin-left:3px;';
                uBtn.textContent = '✕';
                uBtn.title = `Unequip ${it.name}`;
                uBtn.onclick = (e) => {
                    e.stopPropagation();
                    ItemAndMagicCatalog.unequipSlotFromLoadout(ld, slot);
                    World3D?.syncPlayerEquipmentFromLoadout?.();
                    BetaUI.renderModal();
                    BetaUI.syncHud();
                };
                chip.appendChild(uBtn);
            }
            grid.appendChild(chip);
        });
        card.appendChild(grid);
        const stFoot = document.createElement('div');
        stFoot.style.cssText = 'font-size:10px;color:#94a3b8;margin-top:5px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;';
        const curFrame = pk?.getBodyFrame?.() || GameState.fxSettings?.playerBodyFrame || 'standard';
        stFoot.innerHTML = `<span>Stance: <b style="color:#67e8f9;">${stLbl}</b></span><span>Spell: <b style="color:#c7d2fe;">${ItemAndMagicCatalog.getSpellById(ld.activeSpellId)?.name || 'None'}</b></span>`;
        const frmBtn = document.createElement('button');
        frmBtn.className = `btn-ui ${curFrame === 'female' ? 'active' : ''}`;
        frmBtn.style.cssText = 'padding:2px 7px;font-size:10px;';
        frmBtn.textContent = curFrame === 'female' ? '♀ Frame: FEMALE' : '👤 Frame: STANDARD';
        frmBtn.onclick = () => {
            const next = curFrame === 'female' ? 'standard' : 'female';
            World3D?.setPlayerBodyFrame?.(next);
            BetaUI.toast(`Body Frame -> ${next.toUpperCase()}`);
            BetaUI.renderModal();
        };
        stFoot.appendChild(frmBtn);
        card.appendChild(stFoot);
        return card;
    },
    _renderSkillsSubTab(bodyEl) {
        const sf = GameState.skillFilter || 'ALL';
        const fRow = document.createElement('div');
        fRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;align-items:center;';
        [['ALL', 'All 56 Disciplines'], ['CORE', 'Core Attributes (10)'], ['COMBAT', 'Combat Arts (12)'], ['JOB', 'Guild Careers (34)']].forEach(([k, l]) => {
            const b = document.createElement('button');
            b.className = `btn-ui ${sf === k ? 'active' : ''}`;
            b.textContent = l;
            b.onclick = () => { GameState.skillFilter = k; BetaUI.renderModal(); };
            fRow.appendChild(b);
        });
        bodyEl.appendChild(fRow);
        const list = (typeof SKILL_MATRIX_56 !== 'undefined' ? SKILL_MATRIX_56 : []).filter(sk => sf === 'ALL' || sk.group === sf);
        const g = document.createElement('div');
        g.className = 'grid-2';
        list.forEach(sk => {
            const tier = ItemAndMagicCatalog.getSkillMasteryTier(sk.points);
            const pct = Math.min(100, (sk.points / 200) * 100);
            const c = document.createElement('div');
            c.className = 'sub-card';
            c.style.borderColor = '#3d3122';
            c.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><span style="font-weight:700;color:#fde68a;font-size:11px;">${sk.name}</span><span class="badge" style="color:${tier.color};border-color:${tier.color};">${tier.label}</span></div><div style="display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;margin-top:2px;"><span>${sk.group} · Seat: ${sk.seat.toUpperCase()}</span><b style="color:#e2e8f0;">${sk.points.toFixed(1)} / 200</b></div><div class="obl-skill-bar"><div class="obl-skill-fill" style="width:${pct}%;background:${tier.color};"></div></div>`;
            g.appendChild(c);
        });
        bodyEl.appendChild(g);
    },
    renderCharacterSection(titleEl, subEl, tabsEl, bodyEl, ld) {
        const sub = GameState.charSubTab || 'STATUS';
        titleEl.textContent = 'CHARACTER LEDGER';
        subEl.textContent = `Level ${GameState.level || 1} Seeker • Day ${GameState.day}/14 • Tallies: ${GameState.tallies}T • Story Density: ${GameState.storyDensity}`;
        [['STATUS', '1. Status & Limbs'], ['SKILLS', '2. Skills'], ['FLESH', '3. Flesh-Ledger'], ['HOUSES', '4. Noble Houses']].forEach(([id, lbl]) => {
            const b = document.createElement('button');
            b.className = `tab-pill ${sub === id ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = () => { GameState.charSubTab = id; BetaUI.renderModal(); };
            tabsEl.appendChild(b);
        });
        if (sub === 'FLESH') { BetaUI.renderFleshModal(titleEl, subEl, bodyEl); return; }
        if (sub === 'SKILLS') { this._renderSkillsSubTab(bodyEl); return; }
        if (sub === 'HOUSES') {
            const g = document.createElement('div');
            g.className = 'grid-3';
            NOBLE_HOUSES_19.forEach(h => {
                const fav = GameState.houseFavor?.[h.id] ?? h.favor;
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.style.borderLeft = `3px solid ${h.blessed10 ? '#fbbf24' : '#475569'}`;
                c.innerHTML = `<div style="font-weight:700;color:#fde68a;font-size:11px;">#${h.blessedRank} ${h.name}</div><div style="font-size:10px;color:#67e8f9;">${h.seat} • Favor: <b>${fav}</b></div><div style="font-size:10px;color:#94a3b8;margin-top:2px;">${h.monopoly}</div>`;
                g.appendChild(c);
            });
            bodyEl.appendChild(g);
            return;
        }
        const split = document.createElement('div');
        split.className = 'obl-split';
        const left = document.createElement('div');
        left.className = 'obl-pane';
        const mAtt = SkillEngine.getSkill('MELEE_ATT')?.points || 20;
        const mDef = SkillEngine.getSkill('MELEE_DEF')?.points || 20;
        const lorePts = SkillEngine.getSkill('LORE')?.points || 20;
        const blk = SkillEngine.getMeleeDefenseProfile ? SkillEngine.getMeleeDefenseProfile() : { effectiveChance: 0.35 };
        left.innerHTML = `<div class="font-display" style="color:#fde68a;font-weight:700;font-size:12px;">ATTRIBUTES &amp; VITAL LEDGER</div>
            <div class="grid-2" style="font-size:11px;">
                <div class="sub-card"><div>Level: <b style="color:#fde68a;">${GameState.level || 1}</b> (${Math.round(GameState.xp || 0)}/${GameState.xpToNext || 100} XP)</div><div>STR: <b style="color:#fca5a5;">${GameState.str || 12}</b> · SPD: <b style="color:#67e8f9;">${GameState.spdStat || 6}</b></div><div>Att: <b>${mAtt.toFixed(1)}</b> · Def: <b>${mDef.toFixed(1)}</b></div></div>
                <div class="sub-card"><div>Vitae: <b style="color:#f87171;">${Math.round(GameState.hp)}/${GameState.maxHp}</b></div><div>Magicka: <b style="color:#a5b4fc;">${Math.round(ld.magicka)}/${ld.maxMagicka}</b></div><div>Ward: <b style="color:#22d3ee;">${Math.round(GameState.ward)}%</b> · Block: <b>${Math.round(blk.effectiveChance * 100)}%</b></div></div>
                <div class="sub-card"><div>Runic Lore: <b style="color:#c084fc;">${lorePts.toFixed(1)}</b></div><div>Density: <b style="color:#f472b6;">${GameState.sensoryVoid ? '0 (VOID)' : GameState.storyDensity}</b></div><div>Heat: <b style="color:#f87171;">${GameState.heat}/600</b></div></div>
                <div class="sub-card"><div>Tallies: <b style="color:#fde68a;">${GameState.tallies}T</b> · Fuel: <b style="color:#22d3ee;">${GameState.fuel}</b></div><div>Hunger: <b>${Math.round(GameState.hunger)}%</b> · Warmth: <b>${Math.round(GameState.warmth)}%</b></div></div>
            </div>`;
        const limbBox = document.createElement('div');
        limbBox.className = 'sub-card';
        const kLimbs = typeof World3D !== 'undefined' ? World3D.playerKinematics?.state?.damage?.limbs : null;
        limbBox.innerHTML = `<div style="font-size:11px;color:#fca5a5;font-weight:700;margin-bottom:5px;">BODY</div><div style="display:flex;flex-wrap:wrap;gap:5px;">${LIMB_KEYS.map(k => {
            const ks = kLimbs?.[k];
            return `<span class="badge" style="color:${ks?.severed ? '#f87171' : '#e2e8f0'};">${k}: ${ks?.severed ? 'SEVERED' : (ks?.prosthetic || `${Math.round(GameState.limbs[k])}%`)}</span>`;
        }).join('')}</div>`;
        left.appendChild(limbBox);
        const right = document.createElement('div');
        right.className = 'obl-pane';
        right.appendChild(this._renderPaperDollCard(ld));
        split.append(left, right);
        bodyEl.appendChild(split);
    },
    _buildQuickSlotBinder(ld, kind, id, label) {
        const qRow = document.createElement('div');
        qRow.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;border-top:1px solid #2b241c;padding-top:6px;';
        qRow.innerHTML = `<span style="font-size:10px;color:#94a3b8;margin-right:2px;">Bind Quick-Slot:</span>`;
        ItemAndMagicCatalog.QUICK_SLOT_KEYS.forEach(k => {
            const b = document.createElement('button');
            const boundHere = ld.quickSlots?.[k]?.kind === kind && ld.quickSlots?.[k]?.id === id;
            b.className = `btn-ui ${boundHere ? 'active' : ''}`;
            b.style.cssText = 'padding:2px 7px;font-size:10px;';
            b.textContent = `[${k}]`;
            b.onclick = () => {
                ItemAndMagicCatalog.setQuickSlotBinding(ld, k, kind, boundHere ? null : id);
                BetaUI.toast(boundHere ? `Cleared Slot [${k}]` : `Bound ${label} -> Slot [${k}]`);
                BetaUI.renderModal();
                BetaUI.syncHud();
            };
            qRow.appendChild(b);
        });
        return qRow;
    },
    _renderItemInspector(right, ld, sel) {
        right.appendChild(this._renderPaperDollCard(ld));
        const box = document.createElement('div');
        box.className = 'sub-card';
        box.style.cssText = 'border-color:#78552b;flex:1;display:flex;flex-direction:column;gap:7px;';
        if (!sel) {
            box.innerHTML = '<div style="color:#94a3b8;font-size:11px;">Select an item on the left to inspect stats, lore, equip, or quick-bind.</div>';
            right.appendChild(box);
            return;
        }
        const qty = ld.items?.[sel.id] || 0;
        const isEq = Boolean(sel.slot && ld.equipped?.[sel.slot] === sel.id);
        const qKey = this._findQuickKey(ld, 'ITEM', sel.id);
        const pills = [];
        if (sel.damage) pills.push(`<span class="badge" style="color:#fca5a5;">⚔️ DMG ${sel.damage}</span>`);
        if (sel.reach) pills.push(`<span class="badge" style="color:#fde68a;">📏 ${sel.reach}m</span>`);
        if (sel.armor) pills.push(`<span class="badge" style="color:#67e8f9;">🛡️ ARM +${sel.armor}</span>`);
        if (sel.carryBonus) pills.push(`<span class="badge" style="color:#34d399;">🎒 +${sel.carryBonus}kg</span>`);
        if (sel.providesLight) pills.push(`<span class="badge" style="color:#fef08a;">💡 Dynamic Light</span>`);
        pills.push(`<span class="badge">⚖️ ${sel.weight}kg</span>`, `<span class="badge" style="color:#fde68a;">🪙 ${sel.value}T</span>`);
        if (qKey) pills.push(`<span class="badge" style="color:#22d3ee;">SLOT [${qKey}]</span>`);
        box.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:28px;">${sel.icon}</span><div><div class="font-display" style="color:#fde68a;font-weight:800;font-size:13px;">${sel.name}</div><div style="font-size:10px;color:#94a3b8;">${sel.houseOrigin} • ${(sel.slot || sel.category).toUpperCase()} • Owned: <b style="color:${qty > 0 ? '#34d399' : '#f87171'};">${qty}</b>${isEq ? ' • <b style="color:#34d399;">EQUIPPED</b>' : ''}</div></div></div><div style="display:flex;flex-wrap:wrap;gap:4px;">${pills.join('')}</div><div style="font-size:11px;color:#cbd5e1;line-height:1.45;">${sel.lore}</div>`;

        const pk = typeof World3D !== 'undefined' ? World3D.playerKinematics : null;
        if (isEq && sel.slot === 'weapon' && pk) {
            const stList = pk.getWeaponStances?.() || [];
            if (stList.length) {
                const stRow = document.createElement('div');
                stRow.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:10px;color:#cbd5e1;';
                stRow.innerHTML = `<span>30-Stance Posture:</span>`;
                const sSel = document.createElement('select');
                sSel.style.cssText = 'flex:1;background:#0c0a08;color:#67e8f9;border:1px solid #57442d;border-radius:4px;padding:3px 6px;font-size:11px;';
                const curSt = pk.getActiveWeaponStance?.();
                stList.forEach((s, i) => {
                    const o = document.createElement('option');
                    o.value = s.id; o.textContent = `${i + 1}. ${s.label}`;
                    if (curSt?.id === s.id) o.selected = true;
                    sSel.appendChild(o);
                });
                sSel.onchange = () => { const r = pk.setWeaponStance?.(sSel.value); if (r) BetaUI.toast(`Stance -> ${r.label}`); BetaUI.syncHud(); };
                stRow.appendChild(sSel);
                box.appendChild(stRow);
            }
        }
        const actRow = document.createElement('div');
        actRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        if (sel.slot && sel.slot !== 'consumable' && sel.slot !== 'relic') {
            const eqBtn = document.createElement('button');
            eqBtn.className = isEq ? 'btn-ui crimson' : 'btn-ui amber';
            eqBtn.textContent = isEq ? 'UNEQUIP' : (qty > 0 ? 'EQUIP TO 3D RIG' : 'CLAIM & EQUIP');
            eqBtn.onclick = () => {
                if (isEq) { ItemAndMagicCatalog.unequipSlotFromLoadout(ld, sel.slot); World3D?.syncPlayerEquipmentFromLoadout?.(); BetaUI.toast(`Unequipped ${sel.name}.`); }
                else if (typeof equipPlayerItem === 'function') equipPlayerItem(sel.id);
                BetaUI.renderModal(); BetaUI.syncHud();
            };
            actRow.appendChild(eqBtn);
        }
        if (sel.effect) {
            const useBtn = document.createElement('button');
            useBtn.className = 'btn-ui active';
            useBtn.textContent = qty > 0 ? (sel.slot === 'relic' ? 'INVOKE / STUDY' : 'USE / CONSUME') : 'CLAIM +1';
            useBtn.onclick = () => {
                if (qty <= 0) { ItemAndMagicCatalog.grantItemToLoadout(ld, sel.id, 1); BetaUI.toast(`Added ${sel.name} to pack.`); }
                else if (typeof usePlayerInventoryItem === 'function') usePlayerInventoryItem(sel.id);
                BetaUI.renderModal(); BetaUI.syncHud();
            };
            actRow.appendChild(useBtn);
        } else if (qty <= 0) {
            const addBtn = document.createElement('button');
            addBtn.className = 'btn-ui';
            addBtn.textContent = '+ CLAIM TO PACK';
            addBtn.onclick = () => { ItemAndMagicCatalog.grantItemToLoadout(ld, sel.id, 1); BetaUI.toast(`Added ${sel.name} to pack.`); BetaUI.renderModal(); };
            actRow.appendChild(addBtn);
        }
        box.append(actRow, this._buildQuickSlotBinder(ld, 'ITEM', sel.id, sel.name));
        right.appendChild(box);
    },
    renderInventorySection(titleEl, subEl, tabsEl, bodyEl, ld) {
        const flt = GameState.itemFilter || 'ALL';
        const wt = ItemAndMagicCatalog.computeCarryWeight(ld);
        const cap = ItemAndMagicCatalog.computeCarryCapacity(ld, GameState.str || 12);
        titleEl.textContent = 'INVENTORY';
        subEl.textContent = `Encumbrance: ${wt}/${cap} kg • Armor Rating: ${ItemAndMagicCatalog.computeArmorRating(ld)} • Tallies: ${GameState.tallies}T • Double-click item to Equip/Use`;
        [
            ['ALL', '1. All Owned'],
            ['WEAPONS', '2. Weapons'],
            ['APPAREL', '3. Apparel & Armor'],
            ['CONSUMABLES', '4. Alchemy & Rations'],
            ['RELICS', '5. Relics & Lore'],
            ...(DFE_DEV ? [['CATALOG', '6. Master Item Catalog']] : [])
        ].forEach(([id, lbl]) => {
            const b = document.createElement('button');
            b.className = `tab-pill ${flt === id ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = () => { GameState.itemFilter = id; BetaUI.renderModal(); };
            tabsEl.appendChild(b);
        });

        const split = document.createElement('div');
        split.className = 'obl-split';
        const left = document.createElement('div');
        left.className = 'obl-pane';
        const searchRow = document.createElement('div');
        searchRow.style.cssText = 'display:flex;gap:6px;align-items:center;';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.placeholder = 'Filter items by name, house, or slot...';
        inp.value = GameState.itemSearch || '';
        inp.style.cssText = 'flex:1;background:#0c0a08;color:#fde68a;border:1px solid #57442d;border-radius:4px;padding:4px 8px;font-size:11px;font-family:monospace;';
        inp.oninput = (e) => { GameState.itemSearch = e.target.value; BetaUI.renderModal(); };
        searchRow.appendChild(inp);
        left.appendChild(searchRow);

        const q = (GameState.itemSearch || '').trim().toLowerCase();
        const isCatalog = flt === 'CATALOG';
        const pool = isCatalog
            ? ItemAndMagicCatalog.MASTER_ITEM_CATALOG.slice()
            : ItemAndMagicCatalog.listItemsByCategory(flt).filter(it => (ld.items?.[it.id] || 0) > 0);
        const filtered = q
            ? pool.filter(it => it.name.toLowerCase().includes(q) || (it.houseOrigin || '').toLowerCase().includes(q) || (it.slot || '').toLowerCase().includes(q))
            : pool;
        if (!filtered.some(it => it.id === ld.selectedItemId) && filtered.length) ld.selectedItemId = filtered[0].id;

        const listEl = document.createElement('div');
        listEl.className = 'obl-list-scroll';
        filtered.forEach(it => {
            const qty = ld.items?.[it.id] || 0;
            const isEq = Boolean(it.slot && ld.equipped?.[it.slot] === it.id);
            const qKey = this._findQuickKey(ld, 'ITEM', it.id);
            const row = document.createElement('div');
            row.className = `obl-row${ld.selectedItemId === it.id ? ' selected' : ''}${isEq ? ' equipped' : ''}`;
            const ratingTxt = it.damage ? `⚔️${it.damage}` : (it.armor ? `🛡️${it.armor}` : (it.stackable ? `x${qty}` : (qty > 0 ? 'OWNED' : 'CATALOG')));
            row.innerHTML = `<span style="font-size:16px;text-align:center;">${it.icon}</span><div style="min-width:0;"><div style="font-weight:700;color:${isEq ? '#6ee7b7' : '#fde68a'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.name}${isEq ? ' [E]' : ''}${qKey ? ` [${qKey}]` : ''}</div><div style="font-size:9px;color:#94a3b8;">${it.houseOrigin} · ${(it.slot || it.category).toUpperCase()}</div></div><span style="font-family:monospace;font-size:10px;color:#cbd5e1;">${ratingTxt}</span><span style="font-family:monospace;font-size:10px;color:#94a3b8;">${it.weight}kg</span>`;
            row.onclick = () => { ld.selectedItemId = it.id; BetaUI.renderModal(); };
            row.ondblclick = () => {
                if (it.slot && it.slot !== 'consumable' && it.slot !== 'relic') {
                    if (typeof equipPlayerItem === 'function') equipPlayerItem(it.id);
                } else if (it.effect && qty > 0 && typeof usePlayerInventoryItem === 'function') {
                    usePlayerInventoryItem(it.id);
                } else if (qty <= 0) {
                    ItemAndMagicCatalog.grantItemToLoadout(ld, it.id, 1);
                    BetaUI.toast(`Claimed ${it.name}.`);
                }
                BetaUI.renderModal();
                BetaUI.syncHud();
            };
            listEl.appendChild(row);
        });
        if (!filtered.length) {
            listEl.innerHTML = '<div style="padding:14px;color:#64748b;font-size:11px;text-align:center;">You carry nothing of that kind.</div>';
        }
        left.appendChild(listEl);

        const right = document.createElement('div');
        right.className = 'obl-pane';
        this._renderItemInspector(right, ld, ItemAndMagicCatalog.getItemById(ld.selectedItemId));
        split.append(left, right);
        bodyEl.appendChild(split);
    },
    renderMagicSection(titleEl, subEl, tabsEl, bodyEl, ld) {
        const flt = GameState.magicFilter || 'ALL';
        const actSpell = ItemAndMagicCatalog.getSpellById(ld.activeSpellId);
        titleEl.textContent = 'SPELLBOOK';
        subEl.textContent = `Magicka: ${Math.round(ld.magicka)}/${ld.maxMagicka} • Active Spell: ${actSpell?.name || 'None'} ([Y] or Right-Click) • Quick-Cast [3]–[8] • Decoupled from Melee`;
        [
            ['ALL', '1. All Spells'],
            ['DESTRUCTION', '2. Destruction'],
            ['VOID_ALTERATION', '3. Void & Alteration'],
            ['SHADOW_LIGHT', '4. Illumination & Shadow'],
            ['CONJURATION', '5. Weave Conjuration'],
            ['ACTIVE', '6. Active Effects']
        ].forEach(([id, lbl]) => {
            const b = document.createElement('button');
            b.className = `tab-pill ${flt === id ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = () => { GameState.magicFilter = id; BetaUI.renderModal(); };
            tabsEl.appendChild(b);
        });

        if (flt === 'ACTIVE') {
            const effects = [];
            if (ld.illuminationActive) effects.push({ icon: '💡', name: 'Runic Illumination Aura', desc: 'Golden Dagaz wisp lighting the Dark Forest (-1.2 MP/s).', off: () => { if (typeof castPlayerSpell === 'function') castPlayerSpell('illumination'); } });
            if (ld.equipped?.offhand === 'off_slag_torch') effects.push({ icon: '🔥', name: 'Slag-Weevil Torch Lantern', desc: 'Equipped off-hand dynamic lantern light.' });
            if (GameState.sensoryVoid) effects.push({ icon: '👁️', name: 'Lost Illusion Sensory Void', desc: 'Story Density masked to 0 against Huntsman & Orb.', off: () => toggleSensoryVoid() });
            if (GameState.crowAwakened) effects.push({ icon: '🐦‍⬛', name: 'Crow Ward Blessing', desc: '1.5x Stamina/Ward regeneration rate.' });
            if (GameState.foundationFireTimer > 0) effects.push({ icon: '🔥', name: 'Foundation Fire (+200%)', desc: `Speed & carving resonance active (${Math.round(GameState.foundationFireTimer)}s left).` });
            if (GameState.speedBuffTimer > 0) effects.push({ icon: '⚡', name: 'Cultivation Speed Rush', desc: `1.6x movement burst (${GameState.speedBuffTimer.toFixed(1)}s left).` });
            if (GameState.playerAutoBlock) effects.push({ icon: '🛡️', name: 'Kenshi Blade Auto-Block [9]', desc: 'Proactive 2-Bone IK blade deflection active.' });
            const g = document.createElement('div');
            g.className = 'grid-2';
            effects.forEach(ef => {
                const c = document.createElement('div');
                c.className = 'sub-card';
                c.innerHTML = `<div style="font-weight:700;color:#fde68a;">${ef.icon} ${ef.name}</div><div style="font-size:11px;color:#94a3b8;margin-top:3px;">${ef.desc}</div>`;
                if (ef.off) {
                    const b = document.createElement('button');
                    b.className = 'btn-ui crimson';
                    b.style.marginTop = '6px';
                    b.textContent = 'DISMISS';
                    b.onclick = () => { ef.off(); BetaUI.renderModal(); BetaUI.syncHud(); };
                    c.appendChild(b);
                }
                g.appendChild(c);
            });
            if (!effects.length) g.innerHTML = '<div class="sub-card" style="color:#94a3b8;">No active sustained enchantments or effects.</div>';
            bodyEl.appendChild(g);
            return;
        }

        const pool = ItemAndMagicCatalog.listSpellsBySchool(flt);
        if (!pool.some(s => s.id === ld.selectedSpellId) && pool.length) ld.selectedSpellId = pool[0].id;
        const sel = ItemAndMagicCatalog.getSpellById(ld.selectedSpellId);

        const split = document.createElement('div');
        split.className = 'obl-split';
        const left = document.createElement('div');
        left.className = 'obl-pane';
        const listEl = document.createElement('div');
        listEl.className = 'obl-list-scroll';
        pool.forEach(sp => {
            const isAct = ld.activeSpellId === sp.id;
            const qKey = this._findQuickKey(ld, 'SPELL', sp.id);
            const row = document.createElement('div');
            row.className = `obl-row${ld.selectedSpellId === sp.id ? ' selected' : ''}${isAct ? ' equipped' : ''}`;
            row.innerHTML = `<span style="font-size:16px;text-align:center;">${sp.icon}</span><div style="min-width:0;"><div style="font-weight:700;color:${isAct ? '#a5b4fc' : '#fde68a'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sp.name}${isAct ? ' [ACTIVE]' : ''}${qKey ? ` [${qKey}]` : ''}</div><div style="font-size:9px;color:#94a3b8;">${sp.runeGlyph} · ${sp.school.replace('_', ' ')}</div></div><span style="font-family:monospace;font-size:10px;color:#93c5fd;">${sp.magickaCost} MP</span><span style="font-family:monospace;font-size:10px;color:#94a3b8;">${sp.cooldown}s</span>`;
            row.onclick = () => { ld.selectedSpellId = sp.id; BetaUI.renderModal(); };
            row.ondblclick = () => {
                ItemAndMagicCatalog.equipActiveSpell(ld, sp.id);
                BetaUI.toast(`Equipped Active Spell: ${sp.name} ([Y] or Right-Click to Cast)`);
                BetaUI.renderModal();
                BetaUI.syncHud();
            };
            listEl.appendChild(row);
        });
        left.appendChild(listEl);

        const right = document.createElement('div');
        right.className = 'obl-pane';
        this._renderSpellInspector(right, ld, sel);
        split.append(left, right);
        bodyEl.appendChild(split);
    },
    _renderSpellInspector(right, ld, sel) {
        const curSp = ItemAndMagicCatalog.getSpellById(ld.activeSpellId);
        const top = document.createElement('div');
        top.className = 'sub-card';
        top.style.borderColor = '#4f46e5';
        top.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;"><span class="font-display" style="color:#c7d2fe;font-weight:700;font-size:11px;">ACTIVE CAST SLOT ([Y] / RIGHT-CLICK)</span><span class="font-mono-ui" style="font-size:10px;color:#93c5fd;">MP ${Math.round(ld.magicka)}/${ld.maxMagicka}</span></div><div style="font-size:12px;color:#fde68a;font-weight:700;margin-top:4px;">${curSp ? `${curSp.icon} ${curSp.name} (${curSp.magickaCost} MP)` : 'None'}</div><div style="font-size:10px;color:#94a3b8;margin-top:2px;">Melee [J] is strictly physical — lightning &amp; illumination are castable spells.</div>`;
        right.appendChild(top);

        const box = document.createElement('div');
        box.className = 'sub-card';
        box.style.cssText = 'border-color:#78552b;flex:1;display:flex;flex-direction:column;gap:8px;';
        if (!sel) {
            box.innerHTML = '<div style="color:#94a3b8;font-size:11px;">Select a spell on the left to inspect, equip, cast, or bind to [3]–[8].</div>';
            right.appendChild(box);
            return;
        }
        const isAct = ld.activeSpellId === sel.id;
        const pills = [`<span class="badge" style="color:#93c5fd;">💧 ${sel.magickaCost} MP</span>`, `<span class="badge">⏱️ ${sel.cooldown}s CD</span>`, `<span class="badge" style="color:#fde68a;">${sel.runeGlyph}</span>`];
        if (sel.damage) pills.push(`<span class="badge" style="color:#fca5a5;">💥 ${sel.damage} DMG</span>`);
        if (sel.radius) pills.push(`<span class="badge" style="color:#67e8f9;">◎ ${sel.radius}m AoE</span>`);
        if (sel.range) pills.push(`<span class="badge">🎯 ${sel.range}m Range</span>`);
        if (sel.isToggle) pills.push(`<span class="badge" style="color:#34d399;">TOGGLE AURA</span>`);
        box.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:30px;">${sel.icon}</span><div><div class="font-display" style="color:#fde68a;font-weight:800;font-size:13px;">${sel.name}</div><div style="font-size:10px;color:#94a3b8;">${sel.school.replace('_', ' ')} • Trains: <b style="color:#c7d2fe;">${sel.skillId}</b></div></div></div><div style="display:flex;flex-wrap:wrap;gap:4px;">${pills.join('')}</div><div style="font-size:11px;color:#cbd5e1;line-height:1.45;">${sel.lore}</div>`;

        const actRow = document.createElement('div');
        actRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        const eqBtn = document.createElement('button');
        eqBtn.className = isAct ? 'btn-ui active' : 'btn-ui amber';
        eqBtn.textContent = isAct ? '✓ EQUIPPED ACTIVE SPELL' : 'EQUIP AS ACTIVE SPELL';
        eqBtn.onclick = () => {
            ItemAndMagicCatalog.equipActiveSpell(ld, sel.id);
            BetaUI.toast(`Active Spell -> ${sel.name} ([Y] or Right-Click to Cast)`);
            BetaUI.renderModal();
            BetaUI.syncHud();
        };
        const castBtn = document.createElement('button');
        castBtn.className = 'btn-ui';
        castBtn.style.cssText = 'border-color:#818cf8;color:#e0e7ff;background:linear-gradient(180deg,#312e81 0%,#1e1b4b 100%);';
        castBtn.textContent = `✨ CAST ${sel.name.toUpperCase()}`;
        castBtn.onclick = () => {
            BetaUI.closeModal();
            if (typeof castPlayerSpell === 'function') castPlayerSpell(sel.id);
        };
        actRow.append(eqBtn, castBtn);
        box.append(actRow, this._buildQuickSlotBinder(ld, 'SPELL', sel.id, sel.name));
        right.appendChild(box);
    },
    renderWorldSection(titleEl, subEl, tabsEl, bodyEl) {
        titleEl.textContent = 'WORLD ATLAS, CODEX & SYSTEM HUB // ORGANIZED TOOLS';
        subEl.textContent = 'Direct access to all simulation panels, world instruments, and visual controls';
        const cards = [
            ['💾 Save Game', 'The game also saves itself every 15 minutes and when you leave.', () => SaveSystem.save(), 'SAVE NOW'],
            ['📤 Save to File', 'Keep a copy you can move to another computer.', () => SaveSystem.exportFile(), 'DOWNLOAD'],
            ['📥 Load from File', 'Replace the current game with a saved copy.', () => SaveSystem.importFile(), 'CHOOSE FILE'],
            ['🤝 Co-op Party', 'Host your world, or join a friend in theirs.', () => { BetaUI.openModal('TACTICAL'); setTimeout(() => document.getElementById('coop-card')?.scrollIntoView(), 50); }, 'OPEN'],
            ['🗺️ World Map [M]', 'The lands you have surveyed, with dreams and news.', () => BetaUI.openModal('ATLAS')],
            ['🏰 Current Settlement [SITE]', 'The nearest House Seat: its fuel, its masters and its politics.', () => BetaUI.openModal('SITE', 'OVERVIEW')],
            ['📜 Master Codex [L]', 'Verbatim 11 Folk Poems, Compacted History, Runakefli Tallies & Story Loops.', () => BetaUI.openModal('CODEX', 'POEMS')],
            ['⚔️ Tactical & Inquest [G]', '4000×4000 Overworld expeditions, Inquest Cages & Asymmetric TD.', () => BetaUI.openModal('TACTICAL')],
            ['🔭 Reality Observatory [B]', '5×5 Tile Grid, 10× Denary Drift, Geometer & Weibull Void.', () => BetaUI.openModal('OBSERVATORY')],
            ...(DFE_DEV ? [['🛠️ .GLB Asset Forge [U]', 'Upload, preview & calibrate custom 3D .GLB actor and prop models.', () => BetaUI.openModal('ASSET_FORGE')]] : []),
            ['⚒️ Pack & Bench [-]', 'Cook, brew, forge and sell what you have gathered.', () => { BetaUI.closeModal(); Bench.toggle(true); }],
            ['⚙️ FX & System Settings [N]', 'Alaskan Night Sky, Weather, Roman Highway, Planar Shadows & Quality Tiers.', () => BetaUI.openModal('SETTINGS')]
        ];
        const g = document.createElement('div');
        g.className = 'grid-2';
        cards.forEach(([title, desc, fn, label]) => {
            const c = document.createElement('div');
            c.className = 'sub-card';
            c.style.borderColor = '#57442d';
            c.innerHTML = `<div class="font-display" style="color:#fde68a;font-weight:700;font-size:12px;">${title}</div><div style="font-size:11px;color:#94a3b8;margin:4px 0 7px;">${desc}</div>`;
            const b = document.createElement('button');
            b.className = 'btn-ui amber';
            b.textContent = label || 'OPEN PANEL';
            b.onclick = fn;
            c.appendChild(b);
            g.appendChild(c);
        });
        bodyEl.appendChild(g);

        const togCard = document.createElement('div');
        togCard.className = 'sub-card';
        togCard.style.borderColor = '#57442d';
        togCard.innerHTML = `<div class="font-display" style="color:#67e8f9;font-weight:700;font-size:11px;margin-bottom:6px;">QUICK WORLD &amp; VIEW TOGGLES</div>`;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        [
            [`[F] Focus Eagle-Eye: ${GameState.focusActive ? 'ON' : 'OFF'}`, GameState.focusActive, () => { toggleFocusMode(); BetaUI.renderModal(); }],
            [`[Z] Sensory Void: ${GameState.sensoryVoid ? 'ON' : 'OFF'}`, GameState.sensoryVoid, () => { toggleSensoryVoid(); BetaUI.renderModal(); }],
            [`[P] 1931 Cinema B&W: ${GameState.classicCinema ? 'ON' : 'OFF'}`, GameState.classicCinema, () => { toggleClassicCinema(); BetaUI.renderModal(); }],
            [`[9] Kenshi Auto-Block: ${GameState.playerAutoBlock ? 'ON' : 'OFF'}`, GameState.playerAutoBlock, () => { GameState.playerAutoBlock = !GameState.playerAutoBlock; World3D?.playerKinematics?.setAutoBlock?.(GameState.playerAutoBlock); BetaUI.renderModal(); BetaUI.syncHud(); }],
            ...(DFE_DEV ? [['[K] Advance +1 Day', false, () => { advanceDayAndShift(1); BetaUI.renderModal(); }]] : []),
            ['[T] Tear Wanted Poster', false, () => { tearWantedPoster(); BetaUI.renderModal(); }]
        ].forEach(([lbl, on, fn]) => {
            const b = document.createElement('button');
            b.className = `btn-ui ${on ? 'active' : ''}`;
            b.textContent = lbl;
            b.onclick = fn;
            row.appendChild(b);
        });
        togCard.appendChild(row);
        bodyEl.appendChild(togCard);
    }
};
