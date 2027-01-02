// The menus as a player sees them. The panels in 05_ui were built for testing and still show in full when the address
// ends in ?dev; without it these simpler ones stand in for them, and whatever is left is put into plain words.
const Plain = {
    // names keep their capitals when shouted text is brought down to normal case
    NAMES: ['House', 'Aethel', 'Terminus', 'Crow', 'Dusken', 'Thorn', 'Wraith', 'Mire', 'Blackwood', 'Hollow', 'Cull', 'Ashen', 'Grim', 'Gloom', 'Bleak', 'Shadowfen',
        'Blightwatch', 'Oakheart', 'Gallows', 'Widow', 'Korvan', 'Huntsman', 'Weave', 'Aegi', 'Capital', 'Seeker', 'Seed', 'Herald', 'Wendigo', 'Leafborn'],
    WORDS: [
        [/\bVitae\b/gi, 'health'], [/\bMax health\b/g, 'greatest health'], [/\bWard armou?r\b/gi, 'armour'], [/\bWard \/ Stamina\b|\bStamina\/Ward\b/gi, 'stamina'],
        [/ • Story Density: \S+/g, ''], [/ ?& Story Focus/g, ''], [/\bTallies: (\d+)T\b/g, 'Tallies: $1'], [/(\d+)T\b/g, '$1 tallies'], [/\b(\d+) MP\b/g, '$1 magicka'], [/\bMP (\d+)/g, 'Magicka $1'],
        [/\bDMG\b/g, 'damage'], [/\bARM (?=\d)/g, 'armour '], [/\bWT (?=\d)/g, 'load '], [/\bXP\b/g, 'experience'], [/\bSTR\b/g, 'Strength'], [/\bSPD\b/g, 'Speed'], [/\bDEF\b/g, 'defence'],
        [/\bAoE\b/g, 'wide'], [/ CD\b/g, ' wait'], [/\bAtt: /g, 'Attack: '], [/\bDef: /g, 'Defence: '], [/\bHeat\b/g, 'bounty'], [/^\/600/, ''], [/\/600/g, ''], [/\/14/g, ''],
        [/\bPAPER-DOLL\b/gi, 'gear'], [/\bVITAL LEDGER\b|\bVITAL LEDGER\b/gi, 'condition'], [/\bFLESH-LEDGER\b/gi, 'body runes'], [/\bMERKSTAVE\b/gi, 'carve reversed'], [/\bASH-TONGUE\b/gi, ''],
        [/ ?\/\/ ?48 INSCRIPTIONS & 7-PART LIMBS/gi, ''], [/ ?\[(C|L|G|B|N|SITE|I|K)\]/g, ''], [/\bKENSHI\b ?/gi, ''], [/ ?• ?Decoupled from Melee/gi, ''], [/ ?Decoupled from melee swings\.?/gi, ''],
        [/Melee \[J\] is strictly physical[^.]*\./g, 'Cast with Y or the right mouse button.'], [/ or Sandbox Unlock/g, ''], [/ ?• ?Trains: [\w ]+/gi, ''], [/ independently of attacks/g, ''],
        [/Supports \d+ greatsword stances\.?/g, ''], [/\bL_(ARM|LEG)\b/g, 'LEFT $1'], [/\bR_(ARM|LEG)\b/g, 'RIGHT $1'], [/\bAll 56 Disciplines\b/g, 'All skills'], [/ \((10|12|34)\)/g, ''], [/ · Seat: /g, ' · taught at '],
        [/\bCORE\b/g, 'Core'], [/\bJOB\b/g, 'Trade'], [/^\d\. /, ''], [/ ?\(COMBAT\)| ?\(PRACTICAL\)/g, ''], [/\bNPCs?\b/g, 'folk'], [/ARM \d+ · WT/g, (m) => m.replace('ARM', 'armour').replace('WT', 'load')], [/\bcarve reversed Inversions\b/gi, 'Carved reversed'], [/_/g, ' '], [/ ?\/\/ ?/g, ', ']
    ],
    item(k) { return ({ fuelCrates: 'Crate of barrier fuel', ironCages: 'Iron cage', coldResin: 'Cold resin' })[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).toLowerCase().replace(/^./, (c) => c.toUpperCase()); },

    text(t) {
        if (!t || !/[A-Za-z]/.test(t)) return t;
        if (/^ ?x\d+$/.test(t)) return t;
        t = t.replace(/\b(fuelCrates|ironCages|coldResin|rations)\b/g, (k) => this.item(k)).replace(/(?:\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}\uFE0F\u200D♀♂✕✓])+ ?/gu, (m) => (m.trim() === '✕' ? '✕' : ''));
        for (const [from, to] of this.WORDS) t = t.replace(from, to);
        // runs of capitals come down to an ordinary sentence; keys in [brackets] are left alone
        t = t.replace(/(^|[^\[A-Za-z])([A-Z][A-Z'’\-]{2,}(?:[ ,&\/'’\-]+(?:[A-Z][A-Z'’\-]*|\d+)(?![a-z]))*)/g, (all, before, run) => {
            if (/^(WASD|TAB|ESC|VOM)$/.test(run)) return all;
            let low = run.toLowerCase();
            for (const n of this.NAMES) low = low.replace(new RegExp(`\\b${n.toLowerCase()}\\b`, 'g'), n);
            const starts = /(^|[.!?:•·|"(] *)$/.test(before) || before === '' || before === '"' || before === '(';
            return before + (starts ? low[0].toUpperCase() + low.slice(1) : low);
        });
        return t.replace(/^(\s*["“]?)([a-z])/, (m, a, b) => a + b.toUpperCase());
    },

    // messages that flash up in play, said the way the world would say them; null is not worth a word
    SAID: [
        [/^Out of Stamina.*/i, 'You are too winded.'], [/^Node Mercy|PATTERN INTERRUPT|^Ground Effect:|^Stamped |^Network Tick|^Cascade |^>185|Re-entered Dark Forest|^Time Dilation \(|^\(?.*\(\+[\d.]+ u\/s\)$|^Bindrune: undefined/i, null],
        [/^.*GLANCING BLOCK vs (.+?) \(-(\d+) HP.*$/i, 'You turn most of $1\'s blow.'], [/^.*\[9\] (?:AUTO-)?BLOCKED (.+?)!.*$/i, 'You block $1.'],
        [/^.*?(\S.*?) BLOCKED YOUR STRIKE!$/, '$1 blocks it.'], [/^.*?(\S.*?) PARRIED YOUR STRIKE!$/, '$1 turns your blade.'],
        [/^(?:.*Glancing Hit on |Struck )(.+?) \(.*$/, null], [/^(.+?) struck you \(-(\d+).*$/, '$1 hits you for $2.'],
        [/^KNOCKED OUT (.+?)!.*$/, '$1 is out cold. [E] to lift them.'], [/^(.+?) DROPPED YOU & STOLE YOUR CONTRACT!$/, '$1 puts you down and takes your contract.'],
        [/^.*LEVEL UP! LV (\d+).*$|^LEVEL (\d+)!.*$/, (m, a, b) => `You are stronger than you were. Level ${a || b}.`],
        [/^SNITCHED! (.+?) reported you to (.+?) \(.*$/, '$1 has told $2 about you.'], [/^THE HUNTSMAN & ORB STRUCK.*$/, 'The Huntsman leaves you a breath from death.'],
        [/^WORLD-TREE BLOOMED!.*$/, 'The World-Tree blooms. You are a Herald of the Seed.'], [/^FOREST RETURNED.*$/, 'The forest has shifted. The old paths are gone.'],
        [/^06:00 SHIFT WITNESSED.*$/, 'You were outside when the forest shifted. Time runs strangely now.'], [/^1% Deep-Wilderness Discovery: (.+?) spotted.*$/, 'You are not alone out here. $1 has been living in these woods.'],
        [/^Shattered (.+?) (?:->|\() ?\+(.+?)(?:,| &).*$/, '$1 breaks. You take $2.'], [/^Chipped (.+?) \(.*$/, '$1 is cracking.'], [/^Harvested (.+?) \(\+10T\).*$/, 'You take $1. Ten tallies\' worth.'],
        [/^Tore Wanted Poster.*$/, 'You tear one down. Leave at least one up, or the scribes will notice at sunset.'], [/^No Chancery Wanted Posters.*$/, 'No poster bears your name.'],
        [/^400\+ Infamy.*$/, 'The watch knows your face. Tearing posters will not help now.'], [/^Bribed Sentinel.*$/, 'The sentinel looks the other way.'], [/^Paid Bandit toll.*$/, 'You pay them fifteen tallies to let you by.'],
        [/^Locked (.+?) inside .*$/, '$1 is locked in.'], [/^Carved (.+?) Tier (\d+).*$/, '$1 is carved. The fire of it runs through you.'], [/^Blood-inverted.*$/, 'The rune is carved reversed.'],
        [/^House Crow Spatial-Fold.*$|^Huntsman Wraith Sprint.*$|^(?:\S+ )?(?:Cast )?.+ executed!$|^(?:\S+ )?Cast .+$/, null], [/^(?:Active Spell ->|Equipped Active Spell:) (.+?) \(.*$/, '$1 is ready.'],
        [/^Quick-Slot \[(.)\] empty.*$/, 'Nothing on $1. Set it from the menu.'], [/^Body Frame -> (.+)$/, null], [/^(?:Stance|Weapon) -> (.+)$/, 'Stance: $1'],
        [/^CO-OP: (.+?) joined.*$/, '$1 has joined you.'], [/^.*CO-OP PING from (.+?) at .*$/, '$1 is calling you over.'], [/^Sent Co-Op Rally Ping.*$/, 'You call the others over.'], [/^Enable Co-Op first.*$/, 'You are on your own.'], [/^Disconnected from Co-Op.*$/, 'You have left the party.'],
        [/^Locked: Unlock Max Innkeeper.*$|^Requires Max Innkeeper.*$/, 'You do not know how to open that door yet.'], [/^Rested & Fed.*$/, 'You are fed, warm and rested.'], [/^.*Mercy.*i-Frame.*$/i, null],
        [/^Worked (.+?) shift.*$|^Completed (.+?) shift.*$/, (m, a, b) => `A day of ${(a || b).toLowerCase()}. Fifteen tallies.`], [/^Spawned .*Blue.*$/, 'A blue door opens ahead.'], [/^Spawned .*Purple.*$/, 'A seam opens in the air.'], [/^Entered The Weave.*$/, 'You step into the Weave.']
    ],
    said(m) {
        m = m.replace(/^(?:\p{Extended_Pictographic}|[\uFE0F\u200D])+ ?/u, '');
        for (const [from, to] of this.SAID) if (from.test(m)) return to === null ? null : this.text(m.replace(from, to));
        return this.text(m);
    },

    // go over a finished menu
    tidy(root) {
        if (DFE_DEV || !root) return;
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
        while (walk.nextNode()) nodes.push(walk.currentNode);
        for (const n of nodes) {
            const was = n.nodeValue;
            if (/^\s*(?:\p{Extended_Pictographic}|[\uFE0F\u200D])+\s*$/u.test(was)) { n.parentElement?.classList.add('ico'); continue; }
            const first = !n.previousSibling;
            let now = this.text(was);
            if (!first && was.trim() && /^\s*[a-z]/.test(was)) now = now.replace(/[A-Z]/, (c) => c.toLowerCase());    // the middle of a sentence
            if (now !== was) n.nodeValue = now;
        }
        for (const el of root.querySelectorAll('[title]')) el.title = this.text(el.title);
    }
};

const PlayerMenus = {
    button(label, fn, kind = '') {
        const b = document.createElement('button');
        b.className = `btn-ui ${kind}`; b.textContent = label; b.onclick = fn;
        return b;
    },
    card(title, text = '') {
        const c = document.createElement('div');
        c.className = 'sub-card';
        c.innerHTML = `${title ? `<div class="font-display" style="color:#e3cd9b;font-weight:700;margin-bottom:4px;">${title}</div>` : ''}${text ? `<div style="font-size:12.5px;line-height:1.5;color:#cbbfa8;">${text}</div>` : ''}`;
        return c;
    },
    grid(list, cols = 2) { const g = document.createElement('div'); g.className = `grid-${cols}`; g.append(...list); return g; },
    tabs(tabsEl, list, fallback) {
        if (!list.some(([id]) => id === GameState.activeTab)) GameState.activeTab = fallback;
        for (const [id, label] of list) {
            const b = document.createElement('button');
            b.className = `tab-pill ${GameState.activeTab === id ? 'active' : ''}`; b.textContent = label;
            b.onclick = () => { GameState.activeTab = id; BetaUI.renderModal(); };
            tabsEl.appendChild(b);
        }
        return GameState.activeTab;
    },

    // what is known of the world: old songs, the houses, how the barrier is fed
    journal(titleEl, subEl, tabsEl, bodyEl) {
        titleEl.textContent = 'Journal'; subEl.textContent = 'What you have heard, and what you have seen';
        const tab = this.tabs(tabsEl, [['SONGS', 'Old songs'], ['HOUSES', 'The nineteen houses'], ['FUEL', 'How the barrier is fed'], ['SEEN', 'What you have witnessed']], 'SONGS');
        if (tab === 'SONGS') bodyEl.appendChild(this.grid(FOLK_POEMS_11.map((p) => this.card(p.title.replace(/^Poem #\d+: /, ''), `<i>${p.verbatim}</i>`))));
        else if (tab === 'HOUSES') bodyEl.appendChild(this.grid(NOBLE_HOUSES_19.map((h) => this.card(h.name, `${h.seat}, ruled by ${h.ruler}.<br>${h.monopoly}.<br><span style="color:#a09580;">Their regard for you: ${GameState.houseFavor?.[h.id] ?? h.favor}</span>`)), 3));
        else if (tab === 'FUEL') bodyEl.appendChild(this.grid(FUEL_PIPELINE_8.map((s) => this.card(`${s.stage}. ${s.name}`, `${s.input || s.desc || ''}${s.output ? ` become ${s.output}` : ''}<br><span style="color:#a09580;">The work of ${[].concat(s.houses).map((h) => `House ${String(h)[0].toUpperCase()}${String(h).slice(1).toLowerCase()}`).join(', ')}</span>`))));
        else if (!CompactedHistoryEngine.packets.length) bodyEl.appendChild(this.card('', 'Nothing yet that anyone would ask you about.'));
        else bodyEl.appendChild(this.grid(CompactedHistoryEngine.packets.slice(0, 24).map((k) => this.card(k.eventTitle, k.verbatim || k.text || k.summary || ''))));
    },

    // the settlement you are in: who holds it, how long its fuel will last, who teaches there
    town(titleEl, subEl, tabsEl, bodyEl) {
        const near = BetaUI.nearestSite(), d = near.data, house = near.kind === 'HOUSE';
        titleEl.textContent = near.kind === 'HOUSE' && d.id === 'aethel' ? 'The Capital' : (d.seat || d.name);
        subEl.textContent = house ? `${d.name}, ruled by ${d.ruler}` : '';
        const tab = this.tabs(tabsEl, house ? [['OVERVIEW', 'The town'], ['ACADEMY', 'Masters']] : [['OVERVIEW', 'The place']], 'OVERVIEW');
        if (tab === 'ACADEMY') {
            bodyEl.appendChild(this.card('', 'A master in their own seat can take you as far as 150. Past that, only the field teaches.'));
            const skills = SKILL_MATRIX_56.filter((s) => s.seat === d.id);
            bodyEl.appendChild(this.grid(skills.map((s) => {
                const c = this.card(s.name, `${s.points.toFixed(0)} of 200`);
                c.appendChild(Object.assign(this.button('Train, 12 tallies', () => { BetaUI.toast(SkillEngine.trainAtSeat(s.id, d.id).msg); BetaUI.renderModal(); }), { style: 'margin-top:6px' }));
                return c;
            })));
            if (!skills.length) bodyEl.appendChild(this.card('', 'Nobody here teaches.'));
            return;
        }
        if (!house) { bodyEl.appendChild(this.card(d.name, d.desc || '')); return; }
        const days = Math.max(0, Math.floor(Fuel.days(d.id)));
        bodyEl.appendChild(this.grid([
            this.card('Trade', `${d.monopoly}.`),
            this.card('The barrier', Fuel.down(d.id) ? 'The barrier here is down.' : `Fuel in store for about ${days} ${days === 1 ? 'day' : 'days'}.`),
            this.card('Their regard for you', String(GameState.houseFavor?.[d.id] ?? d.favor))
        ], 3));
        if (d.id !== 'aethel' && !Fuel.down(d.id)) {
            const c = this.card('Steal their fuel', 'What you carry off is a day the barrier will not stand.');
            c.appendChild(Object.assign(this.button('Plan a raid', () => { BetaUI.closeModal(); Raid.open({ village: d.id }); }, 'crimson'), { style: 'margin-top:6px' }));
            bodyEl.appendChild(c);
        }
    },

    // the co-op panel on its own, without the war table round it
    party(full, titleEl, subEl, bodyEl) {
        const aside = document.createElement('div');
        full(document.createElement('div'), document.createElement('div'), aside);
        titleEl.textContent = 'Party'; subEl.textContent = 'Up to four, in the host\'s world';
        const card = aside.querySelector('#coop-card');
        if (card) bodyEl.appendChild(card);
    },

    settings(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'Settings'; subEl.textContent = 'Kept between visits';
        const fx = GameState.fxSettings, save = () => { FxSettingsStore.save(); BetaUI.renderModal(); BetaUI.syncHud(); };
        const row = (card, label, note, control) => {
            const r = document.createElement('div');
            r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 0;border-top:1px solid #38302a;';
            r.innerHTML = `<div><div style="color:#e4dac6;">${label}</div>${note ? `<div style="font-size:11.5px;color:#a09580;">${note}</div>` : ''}</div>`;
            r.appendChild(control); card.appendChild(r);
        };
        const onOff = (card, label, note, key) => row(card, label, note, this.button(fx[key] ? 'On' : 'Off', () => { fx[key] = !fx[key]; save(); }, fx[key] ? 'active' : ''));
        const slide = (card, label, note, key, max) => {
            const i = document.createElement('input');
            Object.assign(i, { type: 'range', min: 0, max, step: 0.05, value: fx[key] });
            i.style.cssText = 'width:130px;accent-color:#c9a66b;';
            i.oninput = () => { fx[key] = Number(i.value); FxSettingsStore.save(); };
            row(card, label, note, i);
        };
        const see = this.card('Picture'), fight = this.card('Fighting'), other = this.card('Talk and sound');
        row(see, 'Graphics', 'Detail, distance, shadows and resolution', this.button('Open', () => { BetaUI.closeModal(); Graphics.toggle(true); }));
        slide(see, 'Camera shake', 'On heavy blows', 'shakeScale', 1.5);
        onOff(see, 'Red edges when badly hurt', '', 'lowHealthVignetteEnabled');
        row(see, 'Old film', 'Black and white, with grain', this.button(GameState.classicCinema ? 'On' : 'Off', () => { toggleClassicCinema(); BetaUI.renderModal(); }, GameState.classicCinema ? 'active' : ''));
        onOff(fight, 'Damage numbers', '', 'damagePopupsEnabled');
        onOff(fight, 'Blood', '', 'bloodFxEnabled');
        onOff(fight, 'Blade trails', '', 'trailsEnabled');
        onOff(fight, 'Pause on impact', 'A beat of weight when a blow lands', 'hitStopEnabled');
        row(fight, 'Auto-block', 'Raises your guard for you. It can still fail.', this.button(GameState.playerAutoBlock ? 'On' : 'Off', () => {
            GameState.playerAutoBlock = !GameState.playerAutoBlock;
            World3D?.playerKinematics?.setAutoBlock?.(GameState.playerAutoBlock); BetaUI.renderModal(); BetaUI.syncHud();
        }, GameState.playerAutoBlock ? 'active' : ''));
        row(fight, 'Auto-dodge', '', this.button(GameState.playerAutoDodge ? 'On' : 'Off', () => { AutoDodge.toggle(); BetaUI.renderModal(); }, GameState.playerAutoDodge ? 'active' : ''));
        onOff(other, 'Words appear as they are spoken', '', 'dialogueTypewriter');
        onOff(other, 'Voices', 'The sound under speech', 'dialogueSound');
        row(other, 'All sound', '', this.button(BetaSFX.enabled ? 'On' : 'Off', () => { document.getElementById('btn-audio')?.click(); BetaUI.renderModal(); }, BetaSFX.enabled ? 'active' : ''));
        bodyEl.appendChild(this.grid([see, fight, other]));
    },

    board(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'Quest board'; subEl.textContent = 'Work posted by the guild. New sheets go up each day.';
        const woods = this.card(); Woods.board(woods);
        const trades = this.card('Trade work', 'Take a sheet and bring back what it asks. Somebody else may be after it too.');
        const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin-top:8px;';
        const open = SKILL_MATRIX_56.filter((s) => SkillEngine.canSeeCareerOnBoard(s, GameState.day, GameState.houseFavor)).slice(0, 6);
        if (ContractHunterSystem.activeContract) wrap.appendChild(this.card('', 'You already hold a sheet. Finish it before you take another.'));
        else for (const s of open) wrap.appendChild(this.button(s.name, () => { ContractHunterSystem.acceptLiaisonContract(s.id, s.name); BetaUI.toast(`You took the sheet: ${s.name}`); BetaUI.closeModal(); }));
        trades.appendChild(wrap);
        bodyEl.appendChild(this.grid([woods, trades]));
    },

    news(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'News'; subEl.textContent = 'What the crows have seen';
        const feed = (NavigationAgendaSystem?.worldFeed || []).slice(0, 10).map((l) => Plain.text(l.replace(/^\[D(\d+) (\d+):00\] /, 'Day $1. ')));
        bodyEl.appendChild(this.card('On the roads', feed.length ? feed.join('<br>') : 'Quiet. The caravans are moving.'));
        bodyEl.appendChild(this.button('Back to the map', () => BetaUI.openModal('ATLAS')));
    },

    world(titleEl, subEl, bodyEl) {
        titleEl.textContent = 'World'; subEl.textContent = '';
        const line = (title, text, label, fn) => { const c = this.card(title, text); c.appendChild(Object.assign(this.button(label, fn), { style: 'margin-top:8px' })); return c; };
        bodyEl.appendChild(this.grid([
            line('Map', 'The lands you have surveyed, and news from the roads.', 'Open', () => BetaUI.openModal('ATLAS')),
            line('Journal', 'Old songs, the great houses, and what you have witnessed.', 'Open', () => BetaUI.openModal('CODEX', 'SONGS')),
            line('This town', 'Who rules here, how long the fuel will last, and who teaches.', 'Open', () => BetaUI.openModal('SITE', 'OVERVIEW')),
            line('Pack and bench', 'Cook, brew, forge and sell what you have gathered.', 'Open', () => { BetaUI.closeModal(); Bench.toggle(true); }),
            line('Party', 'Host your world, or join a friend in theirs.', 'Open', () => BetaUI.openModal('TACTICAL')),
            line('Settings', 'Picture, fighting and sound.', 'Open', () => BetaUI.openModal('SETTINGS')),
            line('Save', 'The game also saves itself every 15 minutes and when you leave.', 'Save now', () => SaveSystem.save()),
            line('Save to a file', 'Keep a copy you can move to another computer.', 'Download', () => SaveSystem.exportFile()),
            line('Load from a file', 'Replaces the game you are playing.', 'Choose file', () => SaveSystem.importFile())
        ], 3));
    },

    install() {
        const ui = BetaUI;
        ui.partOfDay = () => { const h = GameState.clock % 24; return h < 5 ? 'night' : h < 7 ? 'dawn' : h < 11 ? 'morning' : h < 14 ? 'midday' : h < 18 ? 'afternoon' : h < 20 ? 'dusk' : 'night'; };
        ui.placeName = (near, biome) => {
            if (Math.hypot(GameState.x, GameState.z) < 335) return 'The Capital';
            if (typeof Village !== 'undefined' && Math.hypot(GameState.x - Village.x, GameState.z - Village.z) < Village.RADIUS) return Village.NAME;
            if (near.dist < 32) return near.data.seat || near.data.name;
            return { DARK_FOREST: 'The Dark Forest' }[biome] || biome.toLowerCase().replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());
        };
        // out in the woods, which way the Capital lies and how far
        ui.wayHome = () => {
            const d = Math.hypot(GameState.x, GameState.z);
            if (d < 335) return '';
            const far = d > 1600 ? `${(d / 1609).toFixed(1)} miles` : `${Math.round(d / 10) * 10} m`;
            const side = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'][Math.round((Math.atan2(-GameState.x, -GameState.z) + Math.PI * 2) / (Math.PI / 4)) % 8];
            return `The Capital is ${far} to the ${{ south: 'south', north: 'north' }[side] || side}`;
        };
        ui.conditions = (carried) => [GameState.playerAutoBlock && 'Auto-block', GameState.playerAutoDodge && 'Auto-dodge', carried && `Carrying ${carried.name}`, HeraldSeedLifecycle.carryingSeed && 'Carrying the seed',
            GameState.foundationFireTimer > 0 && 'Foundation Fire', GameState.orbMarkActive && 'Marked by the Huntsman', GameState.heraldOfSeed && 'Herald of the Seed', RelativityTimeSystem.inTimeDilation && 'Out of time',
            MicroPhysicsAndVoid.voidTaint > 0.3 && 'Void taint', typeof CoopSessionManager !== 'undefined' && CoopSessionManager.mode !== 'OFFLINE' && `Party of ${CoopSessionManager.getPeers().length + 1}`].filter(Boolean);
        if (DFE_DEV) return;
        const tactical = ui.renderTacticalModal.bind(ui), modal = ui.renderModal, open = ui.openModal, toast = ui.toast;
        ui.renderCodexModal = (t, s, tabs, b) => this.journal(t, s, tabs, b);
        ui.renderSiteModal = (t, s, tabs, b) => this.town(t, s, tabs, b);
        ui.renderTacticalModal = (t, s, b) => this.party(tactical, t, s, b);
        ui.renderSettingsModal = (t, s, b) => this.settings(t, s, b);
        ui.renderQuestBoardModal = (t, s, b) => this.board(t, s, b);
        ui.renderAtlasModal = (t, s, b) => this.news(t, s, b);
        OblivionMasterMenu.renderWorldSection = (t, s, tabs, b) => this.world(t, s, b);
        ui.openModal = function (kind, tab) { if (kind !== 'OBSERVATORY' && kind !== 'ASSET_FORGE') return open.call(this, kind, tab); };
        ui.renderModal = function (...a) { const r = modal.apply(this, a); Plain.tidy(document.getElementById('master-modal')); return r; };
        ui.toast = function (m) { const t = Plain.said(String(m)); if (t) return toast.call(this, t); };
        const speak = ui.renderKenshiDialogue;
        ui.renderKenshiDialogue = function (...a) {
            const r = speak.apply(this, a), who = document.getElementById('kd-speaker');
            if (who) who.textContent = Plain.text(who.textContent.replace(/ \([A-Z_ ]+\)$/, '')).replace(/\b[a-z]/g, (c, i, all) => (/['’]/.test(all[i - 1] || '') ? c : c.toUpperCase()));
            for (const b of document.querySelectorAll('#kd-options .btn-ui')) b.textContent = b.textContent.replace(/^(\d+\. )(.*)$/, (m, n, rest) => n + Plain.text(rest));
            return r;
        };
    }
};
PlayerMenus.install();
