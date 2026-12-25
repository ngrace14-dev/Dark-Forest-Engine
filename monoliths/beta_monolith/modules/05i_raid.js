// Taking the Crown's fuel: the hardest thing in the world. It is a raid to prepare, not a dice roll.
// Fail and you are taken, and sentenced to a slow end unless you get out.
const Raid = {
    INTEL: {
        route: { name: 'The route', price: 120, how: 'bought from those who sell such things' },
        camp: { name: 'The night camp', watch: 20, how: 'learned by shadowing a convoy at night' },
        watches: { name: 'The watch changes', watch: 45, price: 200, how: 'bought, or watched for longer' }
    },
    WAYS: {
        storm: { name: 'Storm it with a hired crew', skill: 'MELEE_ATT', edge: 0, price: 600 },
        forged: { name: 'Walk in on forged tallies', skill: 'STEALTH', edge: 0.05, price: 200, favor: 80 },
        alone: { name: 'Go alone by night', skill: 'STEALTH', edge: -0.08, night: true }
    },
    LAYERS: { convoy: ['The archers', 'The spearmen', 'The swordsmen', 'The men-at-arms'], village: ['The wall watch', 'The store guard'] },
    CAPTAIN: 3,             // the duel ring's master swordsman
    watched: 0, target: null, log: [],

    known() { return (GameState.raidIntel ||= {}); },
    night() { return GameState.clock >= 19 || GameState.clock < 5; },
    points(id) { return SkillEngine.getSkill(id)?.points || 0; },

    // what each layer of guards gives you: nothing for the unready, a real chance for a near-master
    odds(way) {
        const w = this.WAYS[way];
        const skill = Math.max(0, this.points(w.skill) - 60) / 140 * 0.55;
        const prep = Object.keys(this.INTEL).filter((k) => this.known()[k]).length * 0.1;
        return Math.max(0.02, Math.min(0.92, skill + prep + w.edge));
    },

    barred(way) {
        const w = this.WAYS[way];
        if (w.night && !this.night()) return 'only after 19:00';
        if (w.favor && !Object.values(GameState.houseFavor).some((v) => v >= w.favor)) return `needs a House that favours you (${w.favor}+)`;
        if (w.price && GameState.tallies < w.price) return `needs ${w.price} tallies`;
        return '';
    },

    buy(key) {
        const i = this.INTEL[key];
        if (this.known()[key] || !i.price || GameState.tallies < i.price) return false;
        GameState.tallies -= i.price;
        this.known()[key] = true;
        return true;
    },

    // shadowing a convoy at night, close enough to see and far enough not to be seen
    observe(dt) {
        if (!this.night() || (this.known().camp && this.known().watches)) return;
        const near = Fuel.caravans().some((c) => { const d = Math.hypot(c.x - GameState.x, c.z - GameState.z); return d > 18 && d < 60; });
        if (!near) return;
        GameState.raidWatched = (GameState.raidWatched || 0) + dt;
        for (const [key, i] of Object.entries(this.INTEL)) {
            if (i.watch && !this.known()[key] && GameState.raidWatched >= i.watch) {
                this.known()[key] = true;
                BetaUI?.toast?.(`You have learned it: ${i.name.toLowerCase()}.`);
            }
        }
    },

    // ---- the panel ----

    open(target) {
        if (this.duel || GameState.sentence || Vitals.out()) return false;
        if (GameState.sworn) { BetaUI?.toast?.('You are sworn to the Crown. Its fuel is not yours to take.'); return true; }
        this.target = target;
        GameState.activeModal = 'RAID';
        this.draw();
        return true;
    },

    close() {
        this.target = null;
        if (GameState.activeModal === 'RAID') GameState.activeModal = null;
        this.panel(null);
    },

    name() {
        const t = this.target;
        return t.cart ? `${t.cart.name}'s convoy` : CHAINED_SETTLEMENTS_20.find((s) => s.id === t.village).seat;
    },

    draw() {
        const intel = Object.entries(this.INTEL).map(([k, i]) => this.known()[k]
            ? { text: `${i.name}: known` }
            : { text: `${i.name}: ${i.how}`, label: i.price ? `Buy (${i.price}T)` : '', off: GameState.tallies < (i.price || 0), run: () => { this.buy(k); this.draw(); } });
        const layers = this.LAYERS[this.target.cart ? 'convoy' : 'village'].length;
        const ways = Object.entries(this.WAYS).map(([k, w]) => {
            const no = this.barred(k), p = Math.round(this.odds(k) * 100);
            return { text: `${w.name}: ${no || `${p}% to pass each of ${layers} guard lines`}`, label: 'Go in', off: Boolean(no), run: () => this.go(k) };
        });
        this.panel(`The fuel of ${this.name()}`, [
            { head: 'What you know' }, ...intel,
            { head: 'The way in' }, ...ways,
            { head: `If this fails you will be taken and sentenced. You will die slowly unless you get out.${this.target.cart ? ' Past the guard lines, the captain fights you himself.' : ''}` },
            { text: '', label: 'Back out', run: () => this.close() }
        ]);
    },

    go(way, rand = Math.random) {
        const w = this.WAYS[way], p = this.odds(way);
        if (this.barred(way)) return false;
        GameState.tallies -= w.price || 0;
        for (const layer of this.LAYERS[this.target.cart ? 'convoy' : 'village']) {
            if (rand() < p) continue;
            this.capture(`${layer} took them at ${this.name()}`);
            return false;
        }
        if (this.target.cart) this.captain(); else this.win();
        return true;
    },

    captain() {
        const c = this.target.cart, ring = DuelRing;
        if (!ring.foe) return this.win();   // no body to fight with: nothing stands in the way
        const was = { speed: c.speed, skill: ring.skill, x: ring.center.x, z: ring.center.z };
        this.duel = { c, was };
        c.speed = 0;
        c.alarm = 0;          // his guard stands off while he fights
        this.close();
        this.target = { cart: c };
        ring.moveTo(c.x, c.z);
        ring.skill = this.CAPTAIN;
        ring.foe.meleeAtt = ring.foe.meleeDef = ring.SKILLS[this.CAPTAIN].points;
        Object.assign(GameState, { x: c.x - 1.6, z: c.z });
        Object.assign(ring.foe, { x: c.x + 1.6, z: c.z });
        duelReset(ring.foe);
        ring.bout = { win: () => { this.endDuel(); this.win(); }, lose: () => { this.endDuel(); this.capture(`the captain of ${this.name()} beat them`); } };
        BetaUI?.toast?.('The captain draws. Yield or step away and you are his.');
    },

    endDuel() {
        const { c, was } = this.duel, ring = DuelRing;
        ring.bout = null;
        ring.leave();
        ring.skill = was.skill;
        ring.foe.meleeAtt = ring.foe.meleeDef = ring.SKILLS[was.skill].points;
        duelReset(ring.foe);
        ring.moveTo(was.x, was.z);
        Object.assign(ring.foe, { x: was.x, z: was.z });
        c.speed = was.speed;
        this.duel = null;
    },

    win() {
        const t = this.target, name = this.name();
        let crates;
        if (t.cart) {
            crates = t.cart.route.filter((id) => id !== 'aethel').length;
            (GameState.ambushed ||= {})[t.cart.id] = true;
        } else {
            crates = Math.ceil(Fuel.stock()[t.village] / Fuel.CRATE_DAYS);
            Fuel.stock()[t.village] = 0;
        }
        GameState.fuel += crates;
        GameState.heat = GameState.heatCheckpoint = 600;
        Chronicle.note('heist', { name });
        this.close();
        Fuel.tell(`You did it: ${crates} crates from ${name}.`);
    },

    // ---- the sentence ----

    capture(how) {
        this.close();
        this.log = [];
        GameState.sentence = { left: 100, days: 0, worked: 0 };
        GameState.heat = GameState.heatCheckpoint = 600;
        GameState.activeModal = 'RAID';
        Chronicle.note('taken', { name: how });
        const told = how.replace(/ them\b/, ' you');   // the life story says "them"; this screen speaks to you
        this.say(`${told[0].toUpperCase()}${told.slice(1)}. Hundreds of lives hung on that fuel. You are sentenced to the Terminus quarry, and to be drained.`);
        this.showSentence();
    },

    say(text) { this.log.unshift(text); this.log.length = Math.min(this.log.length, 4); },

    // what a prisoner can work on, by day in the rock and by night in the cell
    TRAIN: { MELEE_ATT: 'Attack', MELEE_DEF: 'Guard', DODGE: 'Footwork', STEALTH: 'Stealth', TOUGHNESS: 'Toughness',
        RANGED: 'Throwing', SURVIVAL: 'Survival', LORE: 'Lore', POISE: 'Poise', FOCUS: 'Focus' },

    training() { return GameState.sentence.train || 'TOUGHNESS'; },

    // quick to learn when you are green, slow when you are good
    gain(id) { return 2 * Math.max(0, 1 - this.points(id) / 200); },

    // the Crown does not waste the very good: it buries their name and keeps their hands
    WANTED: ['MELEE_ATT', 'MELEE_DEF', 'RANGED', 'STEALTH'], NOTICE: 140,
    offered() { return this.WANTED.some((id) => this.points(id) >= this.NOTICE); },

    swear() {
        if (!GameState.sentence || !this.offered()) return false;
        Chronicle.note('paperdeath', { name: `day ${GameState.sentence.days} of their sentence` });
        GameState.sworn = true;
        GameState.hp = Math.max(GameState.hp, Math.round(GameState.maxHp * 0.6));
        Object.assign(GameState, { x: 0, z: 20, heat: 0, heatCheckpoint: 0 });
        this.release();
        BetaUI?.toast?.('On paper you died at Terminus. You serve the Crown now, and no one may know it.');
        return true;
    },

    escapeOdds() {
        const s = GameState.sentence;
        return Math.min(0.3, 0.02 + 0.1 * Math.min(1, this.points('STEALTH') / 200) + 0.005 * s.worked);
    },

    // one day under sentence: labour and live a little longer, or run and risk a limb
    day(run, rand = Math.random) {
        const s = GameState.sentence;
        if (!s) return;
        s.days++;
        advanceDayAndShift(1);
        if (run) {
            if (rand() < this.escapeOdds()) return this.escaped();
            s.left -= 6;
            const limb = ['L_ARM', 'L_LEG', 'R_ARM', 'R_LEG'].find((k) => (GameState.limbs?.[k] ?? 100) > -100);
            if (limb && GameState.limbs) {
                GameState.limbs[limb] = -100;
                World3D?.applyPlayerLimbDamage?.(limb, 500);
                World3D?.playerKinematics?.cauterizeLimbs?.();   // they want you to live
                GameState.bleedingLimbs = 0;
                this.say(`You were caught at the gate. They took your ${{ L_ARM: 'left arm', R_ARM: 'right arm', L_LEG: 'left leg', R_LEG: 'right leg' }[limb]}.`);
            } else {
                s.left -= 10;
                this.say('You were caught at the gate. There is no limb left to take, so they draw more blood.');
            }
        } else {
            s.worked++;
            const id = this.training();
            SkillEngine.evolveInField('TOUGHNESS', 0.3);
            const now = SkillEngine.evolveInField(id, this.gain(id));
            this.say(`Day ${s.days}. You broke rock, they bled you at dusk, and you worked on your ${this.TRAIN[id].toLowerCase()} (${Math.floor(now)}).`);
        }
        s.left -= 3;
        if (s.left <= 0) return this.dies();
        this.showSentence();
    },

    release() {
        GameState.sentence = null;
        GameState.activeModal = null;
        this.panel(null);
    },

    escaped() {
        const s = GameState.sentence;
        Chronicle.note('escaped', { name: `${s.days} days` });
        GameState.hp = Math.max(1, Math.round(GameState.maxHp * Math.max(0.15, s.left / 100)));
        // out in the wild on the Oakheart road, well clear of the city's sentinels
        const v = CHAINED_SETTLEMENTS_20[1], far = 600 / (Math.hypot(v.x, v.z) || 1);
        Object.assign(GameState, { x: v.x * far, z: v.z * far, heat: 400, heatCheckpoint: 400 });
        this.release();
        BetaUI?.toast?.(`You are out, after ${s.days} days. You are a hunted name now.`);
    },

    dies() {
        this.release();
        Object.assign(GameState, { lastFoe: 'the draining at Terminus', hunger: 50, warmth: 50, hp: 0 });
        Vitals.die();
    },

    showSentence() {
        const s = GameState.sentence;
        this.panel('Under sentence', [
            { head: `Day ${s.days}. Blood left in you: ${Math.max(0, s.left)} of 100.` },
            ...this.log.map((text) => ({ text })),
            ...(this.offered() ? [{ head: 'A man bearing the Crown\'s seal has read your name. A cleric of the Iron Chantry waits behind him, holding an iron.' },
                { text: 'Die on paper and live in secret service to the Crown. Your name, your heat and your old life end. The Chantry will train what you feel out of you. There is no going back.*', label: 'Accept', run: () => this.swear() },
                { note: '* The Chantry\'s inquisitors have a mark for the condemned, the Hound\'s Brand. Its bearer cannot strike a cleric, serves until the blood-debt is paid, and chokes if they flee their parish.' }] : []),
            { head: 'What you train while you are held' },
            { chips: Object.entries(this.TRAIN).map(([id, name]) => ({ label: `${name} ${Math.floor(this.points(id))}`, on: id === this.training(), run: () => { s.train = id; this.showSentence(); } })) },
            { text: 'Break rock. You live, and learn the guards a little better.', label: 'Labour', run: () => this.day(false) },
            { text: `Run for it: ${Math.round(this.escapeOdds() * 100)}%. Caught, you lose a limb.`, label: 'Run', run: () => this.day(true) }
        ]);
    },

    // called every step: a loaded save brings its sentence back
    held() {
        if (!GameState.sentence) return false;
        if (typeof document !== 'undefined' && !document.getElementById('raid-panel')) { GameState.activeModal = 'RAID'; this.showSentence(); }
        return true;
    },

    panel(title, rows = []) {
        if (typeof document === 'undefined') return;
        document.getElementById('raid-panel')?.remove();
        if (!title) return;
        const el = document.createElement('div');
        el.id = 'raid-panel';
        el.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(6,8,12,.86);display:flex;align-items:center;justify-content:center;font:14px/1.5 Georgia,serif;color:#e8e0cf';
        const box = document.createElement('div');
        box.style.cssText = 'width:min(560px,92vw);max-height:90vh;overflow:auto';
        const h = document.createElement('div');
        h.style.cssText = 'font:600 20px Cinzel,Georgia,serif;margin-bottom:8px';
        h.textContent = title;
        box.appendChild(h);
        for (const r of rows) {
            if (r.chips) {
                const wrap = document.createElement('div');
                wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
                for (const c of r.chips) {
                    const b = document.createElement('button');
                    b.className = 'btn-ui';
                    b.textContent = c.label;
                    if (c.on) b.style.cssText = 'background:#b45309;color:#fff';
                    b.onclick = c.run;
                    wrap.appendChild(b);
                }
                box.appendChild(wrap);
                continue;
            }
            const line = document.createElement('div');
            line.style.cssText = `display:flex;gap:12px;align-items:center;justify-content:space-between;margin:6px 0;${r.head ? 'color:#fbbf24;margin-top:14px' : ''}`;
            const t = document.createElement('span');
            t.textContent = r.head || r.text || r.note || '';
            if (r.note) t.style.cssText = 'font-size:12px;font-style:italic;color:#a8a29e';
            line.appendChild(t);
            if (r.label) {
                const b = document.createElement('button');
                b.className = 'btn-ui amber';
                b.textContent = r.label;
                b.disabled = Boolean(r.off);
                b.style.cssText = `flex:none;${r.off ? 'opacity:.4' : ''}`;
                b.onclick = r.run;
                line.appendChild(b);
            }
            box.appendChild(line);
        }
        el.appendChild(box);
        document.body.appendChild(el);
    }
};
