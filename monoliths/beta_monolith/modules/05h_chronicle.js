// The life of the current character, noted as it happens and told when they die.
// It only ever says what the simulation recorded: nothing here is invented or scripted.
const Chronicle = {
    KEEP: 200,

    book() { return (GameState.chronicle = GameState.chronicle || { events: [], seen: null }); },

    note(k, t = {}) {
        const b = this.book();
        b.events.push({ d: GameState.day, c: GameState.clock, k, ...t });
        // the earliest days and the latest are the ones a life is remembered by
        if (b.events.length > this.KEEP) b.events.splice(20, 1);
    },

    // the things the world keeps count of; anything that has grown since the last look is news
    facts() {
        const g = GuildAndPoliticsSystem;
        return {
            places: [...(GameState.visitedPlaces || [])],
            trials: [...g.tropesCompleted],
            oaths: g.allegianceHistory.length,
            traps: g.exposedTraps,
            contracts: ContractHunterSystem.history.length,
            seed: Boolean(HeraldSeedLifecycle.seedNode?.planted),
            geometer: Boolean(GeometerSystem.slain),
            wendigo: Boolean(GameState.wendigoForm)
        };
    },

    skillPoints() {
        return Object.fromEntries(SaveSystem.skills().map((s) => [s.id, s.points || 0]));
    },

    watch() {
        if (GameState.dead) return;
        const b = this.book(), now = this.facts(), was = b.seen;
        if (!was) {
            b.seen = now;
            b.start = { day: GameState.day, skills: this.skillPoints(), favor: { ...GameState.houseFavor } };
            return;
        }
        const names = Object.fromEntries(WorldMapView.places().map((p) => [p.id, p.name]));
        for (const id of now.places) if (!was.places.includes(id)) this.note('place', { name: names[id] || id });
        for (const id of now.trials) if (!was.trials.includes(id)) this.note('trial', { name: GuildAndPoliticsSystem.animeTropes.find((x) => x.id === id)?.name || id, rank: GuildAndPoliticsSystem.ranks[GuildAndPoliticsSystem.guildRankIdx] });
        if (now.oaths > was.oaths) this.note('oath', { name: NOBLE_HOUSES_19.find((h) => h.id === GuildAndPoliticsSystem.patronHouseId)?.name });
        if (now.traps > was.traps) this.note('trap');
        const fresh = ContractHunterSystem.history.slice(0, Math.max(0, now.contracts - was.contracts)).reverse();
        for (const c of fresh) this.note(c.outcome === 'PLAYER_REDEEMED' ? 'contract' : 'robbed', { name: c.hunterName });
        if (now.seed && !was.seed) this.note('seed');
        if (now.geometer && !was.geometer) this.note('geometer');
        if (now.wendigo && !was.wendigo) this.note('wendigo');
        b.seen = now;
    },

    // ---- telling it ----

    when(e) {
        const h = e.c;
        return h < 5 || h >= 21 ? 'in the night' : (h < 8 ? 'at first light' : (h < 12 ? 'in the morning' : (h < 17 ? 'in the afternoon' : 'as the light failed')));
    },

    list(items) {
        const u = [...new Set(items.filter(Boolean))];
        return u.length < 2 ? (u[0] || '') : u.slice(0, -1).join(', ') + ' and ' + u[u.length - 1];
    },

    count(n, one, many) {
        const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
        return `${words[n] || n} ${n === 1 ? one : (many || one + 's')}`;
    },

    story() {
        const b = this.book(), ev = b.events, of = (k) => ev.filter((e) => e.k === k);
        const death = of('death').pop() || { d: GameState.day, c: GameState.clock };
        const days = Math.max(1, death.d - (b.start?.day || 1) + 1);
        const places = of('place').map((e) => e.name), trials = of('trial'), felled = of('felled'), slain = of('slain'), falls = of('knockout');
        const contracts = of('contract'), robbed = of('robbed');

        const grown = SaveSystem.skills()
            .map((s) => ({ name: s.name, gain: (s.points || 0) - (b.start?.skills?.[s.id] || 0) }))
            .filter((s) => s.gain >= 2).sort((x, y) => y.gain - x.gain).slice(0, 3).map((s) => s.name.toLowerCase());
        const favor = NOBLE_HOUSES_19.map((h) => ({ name: h.name, change: (GameState.houseFavor?.[h.id] ?? 0) - (b.start?.favor?.[h.id] ?? GameState.houseFavor?.[h.id] ?? 0) }))
            .filter((h) => h.change).sort((x, y) => Math.abs(y.change) - Math.abs(x.change));

        const title = of('seed').length ? 'The Rootwarden' : of('geometer').length ? 'The One Who Broke the Geometer'
            : of('wendigo').length ? 'The Twice-Born' : GameState.heat >= 100 ? 'The Outlaw' : trials.length >= 2 ? 'The Guild Blade'
            : places.length >= 3 ? 'The Wayfarer' : slain.length >= 3 ? 'The Hunter' : days <= 2 ? 'A Short Road' : 'The Seeker';

        const parts = [];
        const add = (head, lines) => { const text = lines.filter(Boolean).join(' '); if (text) parts.push({ head, text }); };

        add('The road out', [
            'The Seeker began at the Obsidian Citadel.',
            days === 1 ? 'Their story lasted a single day.' : `Their story ran ${this.count(days, 'day')}.`,
            places.length ? `Their feet carried them to ${this.list(places)}.` : 'They never travelled far beyond the Citadel and its woods.'
        ]);
        add('What they did', [
            ...trials.map((e) => `On day ${e.d} they completed the Guild's ${e.name.toLowerCase()} and earned the ${e.rank.split(': ')[1] || e.rank}.`),
            contracts.length ? `They brought ${this.count(contracts.length, 'contract')} home against rivals who meant to take ${contracts.length === 1 ? 'it' : 'them'}.` : '',
            robbed.length ? `${this.list(robbed.map((e) => e.name))} once left them in the dirt and collected their pay.` : '',
            slain.length === 1 ? `${slain[0].name} fell to them.` : slain.length ? `${this.count(slain.length, 'threat').replace(/^./, (c) => c.toUpperCase())} fell to them, ${this.list(slain.map((e) => e.name))} among them.` : '',
            grown.length ? `They grew practised in ${this.list(grown)}.` : ''
        ]);
        add('The mark they left', [
            of('seed').length ? 'They carried the Luminous Seed to the World-Tree and planted it in the roots. It is there still.' : '',
            of('geometer').length ? 'They ended the Geometer, and the waters have not behaved since.' : '',
            ...of('oath').slice(-2).map((e) => `On day ${e.d} they gave their allegiance to ${e.name}.`),
            of('trap').length ? 'They dragged a noble house\'s hidden bargain into the open.' : '',
            favor[0] ? `${favor[0].name} ${favor[0].change > 0 ? 'came to think well of them' : 'did not forgive them'}.` : '',
            felled.length ? `${this.list(felled.map((e) => e.name))} knew the weight of their arm.` : '',
            of('snitched').length ? `${this.list(of('snitched').map((e) => e.name))} carried word of them to the guard.` : '',
            GameState.heat >= 100 ? 'The guards still had their description when the end came.' : ''
        ]);
        if (!parts.some((p) => p.head === 'The mark they left')) {
            add('The mark they left', ['The world had not yet learned to remember them. The roads and the houses go on much as they were.']);
        }
        add('Close calls', [
            falls.length ? `${falls.length === 1 ? 'Once' : falls.length === 2 ? 'Twice' : this.count(falls.length, 'time').replace(/^./, (c) => c.toUpperCase())} they were beaten senseless${falls.some((e) => e.by) ? `, by ${this.list(falls.map((e) => e.by))}` : ''}.` : '',
            of('wake').length ? `${of('wake').length === 1 ? 'Once' : 'Each time but the last'} they opened their eyes again and got up.` : '',
            of('wendigo').length ? 'Starved and frozen, they died once and rose feral, and never came back to themselves.' : '',
            of('heist').length ? `Against all odds they stole the barrier fuel of ${this.list(of('heist').map((e) => e.name))}.` : '',
            of('taken').length ? `${this.list(of('taken').map((e) => e.name)).replace(/^./, (x) => x.toUpperCase())}, and they were sentenced to be drained.` : '',
            of('escaped').length ? `They got out of the quarry after ${of('escaped').map((e) => e.name).join(', and again after ')}.` : '',
            of('paperdeath').length ? `The ledgers say they died at Terminus, on ${of('paperdeath')[0].name}. In truth they lived on, in secret service to the Crown.` : '',
            of('vampire').length ? 'They starved past the point of death and lived on as a vampire.' : '',
            of('berserker').length ? 'Four Shifts of feeding made a berserker of them.' : ''
        ]);
        add('The end', [
            `On day ${death.d}, ${this.when(death)}, ${death.by ? `wounds dealt by ${death.by} proved too many` : 'their wounds proved too many'}.`,
            death.near ? `It happened near ${death.near}.` : '',
            'They did not get up.'
        ]);
        return { title, parts };
    },

    text(s) {
        return [s.title.toUpperCase(), '', ...s.parts.flatMap((p) => [p.head, p.text, ''])].join('\n');
    },

    // the page shown when a life is over, and again from the title screen
    show(onClose, kept) {
        document.getElementById('life-story')?.remove();
        const s = kept || GameState.lifeStory || this.story(), el = document.createElement('div');
        el.id = 'life-story';
        el.innerHTML = `<style>
#life-story{position:fixed;inset:0;z-index:90;overflow-y:auto;background:rgba(8,5,4,.97);color:#e9e2d0;font-family:Georgia,serif}
#life-story article{max-width:620px;margin:0 auto;padding:48px 24px}
#life-story h1,#life-story h2,#life-story h3{font-family:Cinzel,Georgia,serif;text-align:center;font-weight:500}
#life-story h1{margin:0;letter-spacing:6px}#life-story h2{margin:6px 0 30px;font-size:13px;letter-spacing:4px;color:#a99f8a}
#life-story h3{margin:26px 0 8px;font-size:14px;letter-spacing:3px;color:#c9b27c}
#life-story p{line-height:1.75;margin:0}
#life-story nav{display:flex;gap:14px;justify-content:center;margin-top:36px}
#life-story button{padding:10px 22px;background:none;border:1px solid #8d877a;color:#f4efe2;font-family:Cinzel,Georgia,serif;cursor:pointer}
</style><article><h2>HERE ENDS THE STORY OF</h2><h1></h1><div></div><nav><button data-a="keep">Keep this story</button><button data-a="done"></button></nav></article>`;
        el.querySelector('h1').textContent = s.title;
        for (const p of s.parts) {
            const h = document.createElement('h3'), t = document.createElement('p');
            h.textContent = p.head; t.textContent = p.text;
            el.querySelector('article > div').append(h, t);
        }
        el.querySelector('[data-a="done"]').textContent = onClose ? 'Back' : 'Begin again';
        el.addEventListener('click', (e) => {
            const a = e.target.dataset?.a;
            if (a === 'done') { if (onClose) { el.remove(); onClose(); } else location.reload(); }
            if (a === 'keep') {
                const link = document.createElement('a');
                link.href = URL.createObjectURL(new Blob([this.text(s)], { type: 'text/plain' }));
                link.download = 'dark-forest-life.txt';
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 5000);
            }
        });
        document.body.appendChild(el);
    }
};
