// What the gathering is for: forge common arms, cook, brew, and sell. Forging and selling need the Capital's smiths and
// merchants; cooking and salves can be done at any campfire you make yourself. [-] opens it.
const Bench = {
    panel: null,

    mats() { return GameState.materials || (GameState.materials = {}); },
    inCity() { return Math.hypot(GameState.x, GameState.z) < 340; },
    has(need) { return Object.entries(need).every(([k, n]) => (this.mats()[k] || 0) >= n); },
    take(need) { for (const [k, n] of Object.entries(need)) this.mats()[k] -= n; },

    recipes(station) { return Object.entries(RECIPES).filter(([, r]) => r.station === station); },

    // anything made from a recipe, at the station it belongs to
    make(id) {
        const r = RECIPES[id], ld = ensurePlayerLoadout();
        if (!r || !ld || Vitals.out() || (r.station === 'forge' && !this.inCity()) || !this.has(r.need) || (r.tool && LifeSkills.has(r.tool))) return false;
        this.take(r.need);
        let said;
        if (r.tool) { (GameState.tools || (GameState.tools = {}))[r.tool] = true; said = `You have a ${r.name.toLowerCase()}.`; }
        else if (r.makes) {
            let grade = LifeSkills.rollGrade(r.tier);
            // rootwood in the haft
            if (ItemAndMagicCatalog.getItemById(r.makes).slot === 'weapon' && this.mats().rootwood > 0 && grade < 3) { this.mats().rootwood--; grade++; }
            const held = (ld.items[r.makes] || 0) > 0;
            const q = GameState.quality || (GameState.quality = {});
            // the best you have made is the one you keep to hand
            q[r.makes] = held ? Math.max(LifeSkills.grade(r.makes), grade) : grade;
            ld.items[r.makes] = (ld.items[r.makes] || 0) + 1;
            said = `${GRADES[grade][0]} work: ${ItemAndMagicCatalog.getItemById(r.makes).name}.`;
        } else if (r.yields) {
            const n = LifeSkills.yield(r.trade);
            this.mats()[r.yields] = (this.mats()[r.yields] || 0) + n;
            said = `+${n} ${r.yields}.`;
        } else { LifeSkills.take(r.gives, r.trade); said = `${r.name}: ${r.text}.`; }
        LifeSkills.train(r.trade, r.makes || r.tool ? 1.5 : 1, r.tier);
        SkillEngine.evolveInField(r.station === 'forge' ? 'TOUGHNESS' : 'SURVIVAL', r.station === 'forge' ? 0.1 : 0.15);
        BetaUI.toast(said);
        return true;
    },
    // put on or take up something you own
    wear(id) {
        const ld = ensurePlayerLoadout();
        if (!ld || !(ld.items[id] > 0) || Vitals.out()) return false;
        equipPlayerItem(id);
        return true;
    },
    use(name) { return LifeSkills.use(name); },
    drop(name) { return Spoils.drop(name); },
    buy(tool) {
        const t = TOOLS[tool];
        if (!t || !this.inCity() || LifeSkills.has(tool) || GameState.tallies < t.price) return false;
        GameState.tallies -= t.price;
        (GameState.tools || (GameState.tools = {}))[tool] = true;
        BetaUI.toast(`You buy a ${t.name.toLowerCase()} for ${t.price} tallies.`);
        return true;
    },
    camp(key) {
        const r = RECIPES[key];
        if (r?.station !== 'camp' || !this.has(r.need) || Vitals.out()) return false;
        this.take(r.need);
        const g = r.gives;
        if (g.hunger) GameState.hunger = Math.min(100, GameState.hunger + g.hunger);
        if (g.warmth) GameState.warmth = Math.min(100, GameState.warmth + g.warmth);
        if (g.hp) GameState.hp = Math.min(GameState.maxHp, GameState.hp + g.hp);
        if (g.cure) GameState.venom = 0;
        LifeSkills.train(r.trade, 1, r.tier);
        SkillEngine.evolveInField('SURVIVAL', 0.2);
        BetaUI.toast(`${r.name}: ${r.text}.`);
        return true;
    },
    sell(kind) { return Village.sell(kind); },
    haul(kind) { return Village.buy(kind); },
    hire() { return Village.hire(); },

    // anything made from a recipe, at the station it belongs to
    make(id) {
        const r = RECIPES[id], ld = ensurePlayerLoadout();
        if (!r || !ld || Vitals.out() || (r.station === 'forge' && !this.inCity()) || !this.has(r.need) || (r.tool && LifeSkills.has(r.tool))) return false;
        this.take(r.need);
        let said;
        if (r.tool) { (GameState.tools || (GameState.tools = {}))[r.tool] = true; said = `You have a ${r.name.toLowerCase()}.`; }
        else if (r.makes) {
            let grade = LifeSkills.rollGrade(r.tier);
            // rootwood in the haft
            if (ItemAndMagicCatalog.getItemById(r.makes).slot === 'weapon' && this.mats().rootwood > 0 && grade < 3) { this.mats().rootwood--; grade++; }
            const held = (ld.items[r.makes] || 0) > 0;
            const q = GameState.quality || (GameState.quality = {});
            // the best you have made is the one you keep to hand
            q[r.makes] = held ? Math.max(LifeSkills.grade(r.makes), grade) : grade;
            ld.items[r.makes] = (ld.items[r.makes] || 0) + 1;
            said = `${GRADES[grade][0]} work: ${ItemAndMagicCatalog.getItemById(r.makes).name}.`;
        } else if (r.yields) {
            const n = LifeSkills.yield(r.trade);
            this.mats()[r.yields] = (this.mats()[r.yields] || 0) + n;
            said = `+${n} ${r.yields}.`;
        } else { LifeSkills.take(r.gives, r.trade); said = `${r.name}: ${r.text}.`; }
        LifeSkills.train(r.trade, r.makes || r.tool ? 1.5 : 1, r.tier);
        SkillEngine.evolveInField(r.station === 'forge' ? 'TOUGHNESS' : 'SURVIVAL', r.station === 'forge' ? 0.1 : 0.15);
        BetaUI.toast(said);
        return true;
    },
    // put on or take up something you own
    wear(id) {
        const ld = ensurePlayerLoadout();
        if (!ld || !(ld.items[id] > 0) || Vitals.out()) return false;
        equipPlayerItem(id);
        return true;
    },
    use(name) { return LifeSkills.use(name); },
    drop(name) { return Spoils.drop(name); },
    buy(tool) {
        const t = TOOLS[tool];
        if (!t || !this.inCity() || LifeSkills.has(tool) || GameState.tallies < t.price) return false;
        GameState.tallies -= t.price;
        (GameState.tools || (GameState.tools = {}))[tool] = true;
        BetaUI.toast(`You buy a ${t.name.toLowerCase()} for ${t.price} tallies.`);
        return true;
    },
    camp(key) {
        const r = RECIPES[key];
        if (r?.station !== 'camp' || !this.has(r.need) || Vitals.out()) return false;
        this.take(r.need);
        const g = r.gives;
        if (g.hunger) GameState.hunger = Math.min(100, GameState.hunger + g.hunger);
        if (g.warmth) GameState.warmth = Math.min(100, GameState.warmth + g.warmth);
        if (g.hp) GameState.hp = Math.min(GameState.maxHp, GameState.hp + g.hp);
        if (g.cure) GameState.venom = 0;
        LifeSkills.train(r.trade, 1, r.tier);
        SkillEngine.evolveInField('SURVIVAL', 0.2);
        BetaUI.toast(`${r.name}: ${r.text}.`);
        return true;
    },
    sell(kind) {
        const n = this.mats()[kind] || 0;
        if (!n || !GOODS[kind] || !this.inCity()) return 0;
        const paid = n * GOODS[kind].price;
        this.mats()[kind] = 0;
        GameState.tallies += paid;
        LifeSkills.train('trading', Math.min(3, paid * 0.05), GOODS[kind].tier);
        BetaUI.toast(`Sold ${n} ${kind} for ${paid} tallies.`);
        return paid;
    },

    toggle(open = !this.panel) {
        if (!open) { this.panel?.remove(); this.panel = null; return; }
        if (!this.panel) {
            this.panel = document.createElement('div');
            this.panel.style.cssText = 'position:fixed;right:16px;top:70px;width:380px;max-height:76vh;overflow:auto;z-index:60;font:13px/1.7 Georgia,serif;color:#f1e4c8;background:rgba(14,11,8,.95);border:1px solid #8a6d3b;border-radius:4px;padding:14px';
            this.panel.addEventListener('click', (e) => {
                const b = e.target.closest('[data-act]');
                if (!b) return;
                const { act, id } = b.dataset;
                if (act === 'close') return this.toggle(false);
                this[act](id);
                this.render();
            });
            document.body.appendChild(this.panel);
        }
        this.render();
    },
    render() {
        const m = this.mats(), city = this.inCity(), ld = ensurePlayerLoadout(), town = Village.where();
        const btn = (act, id, label, on) => `<button data-act="${act}" data-id="${id}" ${on ? '' : 'disabled'} style="margin:2px;font:12px Georgia;background:#231c12;color:${on ? '#ffd257' : '#776a52'};border:1px solid #6b5630;border-radius:3px;cursor:${on ? 'pointer' : 'default'}">${label}</button>`;
        const cost = (need) => Object.entries(need).map(([k, n]) => `${n} ${k}`).join(', ');
        const held = Object.entries(m).filter(([, n]) => n > 0);
        const item = (id) => ItemAndMagicCatalog.getItemById(id);
        const head = (t) => `<hr style="border-color:#4a3b20"><b>${t}</b>`;
        const list = (station, trade, open) => Object.entries(RECIPES).filter(([, r]) => r.station === station && trade.includes(r.trade) && !(r.tool && LifeSkills.has(r.tool)))
            .map(([id, r]) => `<div>${btn('make', id, r.name || item(r.makes)?.name || id, open && this.has(r.need))} <span style="opacity:.75">${cost(r.need)}${r.text ? ` (${r.text})` : ''}</span></div>`).join('');
        const usable = held.filter(([k]) => GOODS[k]?.gives);
        const gear = Object.values(RECIPES).filter((r) => r.makes && (ld?.items[r.makes] || 0) > 0).map((r) => r.makes);
        const worn = new Set(Object.values(ld?.equipped || {}));
        this.panel.innerHTML = `<div style="letter-spacing:.14em">PACK AND BENCH <button data-act="close" style="float:right">×</button></div>`
            + `<div style="opacity:.8">${held.length ? held.map(([k, n]) => `${n} ${k}`).join(' · ') : 'You have gathered nothing yet. Seams, herbs and fallen redwoods lie beyond the barrier.'}</div>`
            + `<div style="color:${Spoils.overloaded() ? '#ff8a6a' : 'inherit'}">Load ${Math.round(Spoils.load())} of ${Math.round(Spoils.capacity())} kg${Spoils.overloaded() ? ' — too heavy to run' : ''}</div>`
            + (held.length ? `<div>${held.map(([k]) => btn('drop', k, `Drop ${k}`, true)).join('')}</div>` : '')
            + Spoils.owed().map((t) => `<div style="color:#ffb46a">${t}</div>`).join('')
            + (usable.length ? `<div>${usable.map(([k, n]) => btn('use', k, `${GOODS[k].use} ${k} (${n})`, true)).join('')}</div>` : '')
            + (gear.length ? head('Your gear') + ` <span style="opacity:.75">armour ${Math.round(LifeSkills.armour(ld))}</span>` + gear.map((id) => `<div>${btn('wear', id, worn.has(id) ? 'In use' : 'Use', !worn.has(id))} ${GRADES[LifeSkills.grade(id)][0]} ${item(id).name}</div>`).join('') : '')
            + head('Your trades') + `<div style="opacity:.8">${['gathering', 'hunting', 'processing', 'smithing', 'cooking', 'alchemy', 'trading'].map((t) => `${LifeSkills.TRADES[t].name}: ${LifeSkills.rankName(t)}`).join(' · ')}</div>`
            + head('Your tools') + `<div>${Object.entries(TOOLS).map(([id, t]) => LifeSkills.has(id) ? `<span style="margin-right:8px">${t.name} ✓</span>` : btn('buy', id, `Buy ${t.name.toLowerCase()} (${t.price}T)`, city && GameState.tallies >= t.price)).join('')}</div>`
            + head('Work the raw stock') + list('camp', ['processing'], true) + list('forge', ['processing'], city)
            + head('Cook') + list('camp', ['cooking'], true)
            + head('Remedies') + list('camp', ['alchemy'], true)
            + head(`The smith${city ? '' : ' (in the Capital)'}`) + list('forge', ['smithing'], city)
            + head(town === 'village' ? `${Village.NAME} market` : `The merchant${city ? '' : ` (in the Capital, or ${Village.NAME})`}`) + '<br>' + (held.filter(([k]) => GOODS[k]).map(([k, n]) => btn('sell', k, `Sell ${n} ${k} (${Village.price(town || 'capital', k)}T each)`, Boolean(town))).join('') || '<span style="opacity:.6">Nothing to sell.</span>')
            + head('Trade loads') + `<div style="opacity:.75">${Village.NAME} lies ${Woods.heading(Village.x, Village.z, GameState.x, GameState.z)}, ${Math.round(Math.hypot(Village.x - GameState.x, Village.z - GameState.z) / 10) * 10} m. Loads weigh 14 kg.</div>`
            + Object.entries(Village.CARGO).map(([k, c]) => `<div>${btn('haul', k, `Buy ${k} (${c.buy}T)`, town === c.from && GameState.tallies >= c.buy)} <span style="opacity:.75">sells in ${c.from === 'capital' ? Village.NAME : 'the Capital'} for up to ${c.sell}T</span></div>`).join('')
            + `<div>${btn('hire', 'guard', Village.state().escort ? 'Road guard hired' : `Hire a road guard (${Village.ESCORT_COST}T)`, Boolean(town) && !Village.state().escort && GameState.tallies >= Village.ESCORT_COST)}</div>`;
    }
};
