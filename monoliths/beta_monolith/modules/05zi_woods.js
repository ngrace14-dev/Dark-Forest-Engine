// Woods work: the guild board posts whatever the woods are actually doing today. A pack that is hunting becomes a cull,
// a serpent becomes a bounty, the town's shortages become gathering, and now and then somebody does not come home.
// Nothing here is scripted: the board reads the living world, and a new day posts new sheets.
const Woods = {
    MAX: 3, TOWN: 330, marks: new Map(), since: 0,
    GOODS: { herb: ['healing herbs', 'The infirmary is short of herbs'], wood: ['timber', 'The coopers need timber'], stone: ['stone', 'The wall wants stone'], iron: ['iron ore', 'The smiths are out of iron'] },

    state() { return (GameState.woods ||= { day: -1, offers: [], taken: [], done: 0, serial: 0 }); },
    pick(list) { return list[Math.floor(Math.random() * list.length)]; },
    heading(x, z, fx = 0, fz = 0) {
        const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
        return names[((Math.round(Math.atan2(x - fx, -(z - fz)) / (Math.PI / 4)) % 8) + 8) % 8];
    },

    // a woods with nothing left in it fills again by the next posting
    restock() {
        if (Coop.guest()) return;
        Wolves.seed(); Snakes.seed();
        Wolves.packs.forEach((pack, i) => {
            if (pack.wolves.some((w) => !w.isKO)) return;
            for (const w of pack.wolves) if (w.rig) World3D.scene?.remove(w.rig.root);
            const a = Math.random() * Math.PI * 2, r = 430 + Math.random() * 380;
            Wolves.addPack(Math.sin(a) * r, Math.cos(a) * r, 4 + Math.floor(Math.random() * 3), i);
            Wolves.packs[i] = Wolves.packs.pop();
        });
        if (!Snakes.list.some((s) => !s.isKO)) {
            const a = Math.random() * Math.PI * 2, r = 420 + Math.random() * 250;
            Snakes.add(this.pick(['adder', 'adder', 'python']), Math.sin(a) * r, Math.cos(a) * r, a);
        }
    },

    offers() {
        const s = this.state();
        const today = GameState.shiftCount * 14 + GameState.day;
        if (s.day === today) return s.offers;
        this.restock(); Resources.plan();
        const rank = GuildAndPoliticsSystem.guildRankIdx, pool = [];
        const post = (o) => pool.push({ id: `woods_${++s.serial}`, have: 0, ...o });
        Wolves.packs.forEach((pack, i) => {
            const alive = pack.wolves.filter((w) => !w.isKO);
            if (!alive.length) return;
            const need = Math.min(alive.length, 2 + rank), at = alive[0];
            post({ type: 'wolf', pack: i, need, x: Math.round(at.x), z: Math.round(at.z), title: `Cull the wolves to the ${this.heading(at.x, at.z)}`,
                text: `A pack of ${alive.length} is hunting ${Math.round(Math.hypot(at.x, at.z))} m out. Put down ${need}.`, pay: 8 * need + 6 });
        });
        const snake = this.pick(Snakes.list.filter((o) => !o.isKO && (rank > 0 || o.kind === 'adder')));
        if (snake) post({ type: 'snake', kind: snake.kind, need: 1, x: Math.round(snake.homeX), z: Math.round(snake.homeZ), title: `${snake.name} to the ${this.heading(snake.homeX, snake.homeZ)}`,
            text: 'Foragers will not pass it. Kill it.', pay: snake.kind === 'python' ? 48 : 18 });
        const goods = this.pick(Object.keys(this.GOODS)), [item, why] = this.GOODS[goods], need = 3 + Math.floor(Math.random() * 3) + rank;
        const seam = this.pick(Resources.nodes.filter((n) => n.kind === goods));
        post({ type: 'gather', item, need, x: Math.round(seam.x), z: Math.round(seam.z), title: why, text: `Bring in ${need} ${item}. Some lies to the ${this.heading(seam.x, seam.z)}.`, pay: 5 * need + 5 });
        const node = this.pick(Resources.nodes), name = this.pick(['Aldous', 'Berit', 'Corm', 'Dagny', 'Edda', 'Fenn', 'Gisla', 'Hodge', 'Ivo', 'Joran']);
        post({ type: 'lost', need: 1, x: Math.round(node.x + 7), z: Math.round(node.z - 5), title: `${name} has not come home`,
            text: `Last seen working to the ${this.heading(node.x, node.z)}. Find their satchel and bring word.`, pay: 30 });
        // three sheets, a different mix each day
        s.offers = pool.sort(() => Math.random() - 0.5).slice(0, 3);
        s.day = today;
        return s.offers;
    },

    accept(id) {
        const s = this.state(), i = s.offers.findIndex((o) => o.id === id);
        if (i < 0) return false;
        if (s.taken.length >= this.MAX) { BetaUI.toast('Three contracts is all the guild lets you hold.'); return false; }
        const q = s.offers.splice(i, 1)[0];
        // the woods may have changed since the sheet went up
        const left = q.type === 'wolf' ? Wolves.packs[q.pack]?.wolves.filter((w) => !w.isKO).length || 0 : q.type === 'snake' ? Snakes.list.filter((o) => !o.isKO && o.kind === q.kind).length : q.need;
        if (!left) { BetaUI.toast('That work is already done. The sheet comes down.'); return false; }
        q.need = Math.min(q.need, left);
        s.taken.push(q);
        BetaUI.toast(`Contract taken: ${q.title}`);
        Chronicle.note('contract', { name: q.title });
        return true;
    },
    drop(id) { const s = this.state(); s.taken = s.taken.filter((q) => q.id !== id); },

    have(q) { return q.type === 'gather' ? Math.min(q.need, GameState.materials?.[q.item] || 0) : q.have; },
    ready(q) { return this.have(q) >= q.need; },
    inTown() { return Math.hypot(GameState.x, GameState.z) < this.TOWN; },

    slain(type, which) {
        for (const q of this.state().taken) {
            if (this.ready(q) || q.type !== type) continue;
            if (type === 'wolf' ? q.pack !== which : q.kind !== which) continue;
            q.have++;
            BetaUI.toast(this.ready(q) ? `${q.title}: done. Take word back to the city.` : `${q.title}: ${q.have} of ${q.need}`);
        }
    },

    turnIn(id) {
        const s = this.state(), q = s.taken.find((o) => o.id === id);
        if (!q || !this.ready(q)) return false;
        if (!this.inTown()) { BetaUI.toast('Report it inside the city walls.'); return false; }
        if (q.type === 'gather') GameState.materials[q.item] -= q.need;
        GameState.tallies += q.pay;
        s.done++;
        s.taken = s.taken.filter((o) => o !== q);
        const was = GuildAndPoliticsSystem.guildRankIdx;
        GuildAndPoliticsSystem.guildRankIdx = Math.max(was, Math.min(GuildAndPoliticsSystem.ranks.length - 1, Math.floor(s.done / 4)));
        BetaSFX.coin?.();
        BetaUI.toast(GuildAndPoliticsSystem.guildRankIdx > was ? `+${q.pay} tallies. You are now ${GuildAndPoliticsSystem.ranks[GuildAndPoliticsSystem.guildRankIdx]}.` : `+${q.pay} tallies.`);
        Chronicle.note('paid', { name: q.title });
        return true;
    },

    // pressing Use beside a lost forager's satchel
    interact() {
        const q = this.state().taken.find((o) => o.type === 'lost' && !this.ready(o) && Math.hypot(o.x - GameState.x, o.z - GameState.z) < 4);
        if (!q) return false;
        q.have = 1;
        BetaSFX.carve?.();
        BetaUI.toast('You find the satchel, torn and empty. Take word back to the city.');
        return true;
    },

    mark(q) {
        const g = new THREE.Group();
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.36, 0.3), new THREE.MeshStandardMaterial({ color: 0x6b4626, roughness: 0.9 }));
        bag.position.y = 0.2; bag.rotation.set(0.1, 0.7, 0.2);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 24), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 9, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
        beam.position.y = 4.5;
        g.add(bag, ring, beam);
        g.position.set(q.x, World3D.sampleGroundHeight?.(q.x, q.z) || 0, q.z);
        World3D.scene.add(g);
        return g;
    },

    // the list on screen, and the satchels standing in the woods
    show() {
        const s = this.state(), wanted = new Set();
        for (const q of s.taken) {
            if (q.type !== 'lost' || this.ready(q) || !World3D?.scene) continue;
            wanted.add(q.id);
            if (!this.marks.has(q.id)) this.marks.set(q.id, this.mark(q));
        }
        for (const [id, g] of this.marks) if (!wanted.has(id)) { World3D.scene.remove(g); this.marks.delete(id); }
        let el = document.getElementById('df-woods');
        if (!el) {
            const style = document.createElement('style');
            style.textContent = `#df-woods{position:fixed;right:12px;top:150px;z-index:8;pointer-events:none;max-width:270px;text-align:right;font:13px Georgia,serif;color:#f1e6cf;text-shadow:0 1px 3px #000,0 0 6px #000}
#df-woods b{display:block;color:#fbbf24;font-weight:600;margin-top:5px} body.touch #df-woods{top:calc(96px + env(safe-area-inset-top));right:calc(8px + env(safe-area-inset-right));max-width:180px;font-size:11px}
body.df-in-opening #df-woods{display:none}`;
            document.head.appendChild(style);
            el = document.createElement('div'); el.id = 'df-woods';
            document.body.appendChild(el);
        }
        el.style.display = GameState.activeModal ? 'none' : '';
        const lines = s.taken.map((q) => {
            let line;
            if (this.ready(q)) line = this.inTown() ? 'Done. Report at the quest board.' : `Done. Back to the city, ${this.heading(0, 0, GameState.x, GameState.z)}.`;
            else {
                // a pack moves; the line follows whoever of it still stands
                const wolf = q.type === 'wolf' && Wolves.packs[q.pack]?.wolves.find((w) => !w.isKO);
                const x = wolf ? wolf.x : q.x, z = wolf ? wolf.z : q.z, d = Math.round(Math.hypot(x - GameState.x, z - GameState.z) / 5) * 5;
                line = `${q.need > 1 ? `${this.have(q)} of ${q.need} · ` : ''}${d < 15 ? 'here' : `${d} m ${this.heading(x, z, GameState.x, GameState.z)}`}`;
            }
            return `<b>${q.title}</b>${line}`;
        });
        const html = lines.join('');
        if (el.innerHTML !== html) el.innerHTML = html;
    },

    board(card) {
        const s = this.state(), offers = this.offers();
        card.innerHTML = `<div style="color:#fbbf24; font-weight:700; margin-bottom:6px;">WOODS WORK • ${s.done} contracts paid</div>`;
        const row = (q, label, act, note = '') => {
            const div = document.createElement('div');
            div.style.cssText = 'border-top:1px solid #1e293b; padding:6px 0; font-size:12px; display:flex; justify-content:space-between; gap:8px; align-items:center;';
            div.innerHTML = `<div><b style="color:#fde68a;">${q.title}</b><br><span style="color:#cbd5e1;">${note || q.text}</span><br><span style="color:#94a3b8;">Pays ${q.pay} tallies</span></div>`;
            const b = document.createElement('button');
            b.className = 'btn-ui'; b.textContent = label; b.style.flex = 'none';
            b.onclick = () => { act(); BetaUI.renderModal(); this.show(); };
            div.appendChild(b);
            card.appendChild(div);
        };
        for (const q of s.taken) {
            if (this.ready(q)) row(q, 'TURN IN', () => this.turnIn(q.id), 'Done. Collect your pay.');
            else row(q, 'GIVE UP', () => this.drop(q.id), `Yours: ${this.have(q)} of ${q.need}. ${q.text}`);
        }
        for (const q of offers) row(q, 'TAKE', () => this.accept(q.id));
        if (!offers.length) card.insertAdjacentHTML('beforeend', '<div style="font-size:12px; color:#94a3b8;">Nothing new is posted until tomorrow.</div>');
    }
};
if (typeof window !== 'undefined') window.addEventListener('load', () => setInterval(() => { if (!Opening.active && !GameState.openingPending) Woods.show(); }, 400));
