// What the gathering is for: forge common arms, cook, brew, and sell. Forging and selling need the Capital's smiths and
// merchants; cooking and salves can be done at any campfire you make yourself. [-] opens it.
const Bench = {
    panel: null,

    mats() { return GameState.materials || (GameState.materials = {}); },
    inCity() { return Math.hypot(GameState.x, GameState.z) < 340; },
    has(need) { return Object.entries(need).every(([k, n]) => (this.mats()[k] || 0) >= n); },
    take(need) { for (const [k, n] of Object.entries(need)) this.mats()[k] -= n; },

    recipes(station) { return Object.entries(RECIPES).filter(([, r]) => r.station === station); },

    forge(id) {
        const r = RECIPES[id], ld = ensurePlayerLoadout();
        if (r?.station !== 'forge' || !ld || !this.inCity() || !this.has(r.need) || (r.tool && LifeSkills.has(r.tool))) return false;
        this.take(r.need);
        if (r.tool) (GameState.tools || (GameState.tools = {}))[r.tool] = true;
        else ld.items[r.makes] = (ld.items[r.makes] || 0) + 1;
        LifeSkills.train(r.trade, 1.5, r.tier);
        SkillEngine.evolveInField('TOUGHNESS', 0.1);
        BetaUI.toast(`The smith hands you a ${r.tool ? r.name.toLowerCase() : ItemAndMagicCatalog.getItemById(r.makes).name}.`);
        return true;
    },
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
        const m = this.mats(), city = this.inCity();
        const btn = (act, id, label, on) => `<button data-act="${act}" data-id="${id}" ${on ? '' : 'disabled'} style="margin:2px;font:12px Georgia;background:#231c12;color:${on ? '#ffd257' : '#776a52'};border:1px solid #6b5630;border-radius:3px;cursor:${on ? 'pointer' : 'default'}">${label}</button>`;
        const cost = (need) => Object.entries(need).map(([k, n]) => `${n} ${k}`).join(', ');
        const held = Object.entries(m).filter(([, n]) => n > 0);
        this.panel.innerHTML = `<div style="letter-spacing:.14em">PACK AND BENCH <button data-act="close" style="float:right">×</button></div>`
            + `<div style="opacity:.8">${held.length ? held.map(([k, n]) => `${n} ${k}`).join(' · ') : 'You have gathered nothing yet. Seams, herbs and fallen redwoods lie beyond the barrier.'}</div>`
            + `<hr style="border-color:#4a3b20"><b>Your trades</b><div style="opacity:.8">${['gathering', 'hunting', 'smithing', 'cooking', 'alchemy', 'trading'].map((t) => `${LifeSkills.TRADES[t].name}: ${LifeSkills.rankName(t)}`).join(' · ')}</div>`
            + `<hr style="border-color:#4a3b20"><b>Your tools</b><div>${Object.entries(TOOLS).map(([id, t]) => LifeSkills.has(id) ? `<span style="margin-right:8px">${t.name} ✓</span>` : btn('buy', id, `Buy ${t.name.toLowerCase()} (${t.price}T)`, city && GameState.tallies >= t.price)).join('')}</div>`
            + `<hr style="border-color:#4a3b20"><b>At your campfire</b>` + this.recipes('camp').map(([k, r]) => `<div>${btn('camp', k, r.name, this.has(r.need))} ${cost(r.need)} (${r.text})</div>`).join('')
            + `<hr style="border-color:#4a3b20"><b>The smith${city ? '' : ' (in the Capital)'}</b>` + this.recipes('forge').filter(([, r]) => !(r.tool && LifeSkills.has(r.tool))).map(([id, r]) => `<div>${btn('forge', id, r.name || ItemAndMagicCatalog.getItemById(id)?.name || id, city && this.has(r.need))} ${cost(r.need)}</div>`).join('')
            + `<hr style="border-color:#4a3b20"><b>The merchant${city ? '' : ' (in the Capital)'}</b><br>` + (held.filter(([k]) => GOODS[k]).map(([k, n]) => btn('sell', k, `Sell ${n} ${k} (${n * GOODS[k].price}T)`, city)).join('') || '<span style="opacity:.6">Nothing to sell.</span>');
    }
};
