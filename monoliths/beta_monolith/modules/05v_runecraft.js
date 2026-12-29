// Runic arrays: every spell is written out in Elder Futhark and read ring by ring. The centre names the spell. Each ring
// holds four clauses, read clockwise from the top, and a clause's first rune says which kind it is: ᚠ what is drawn,
// ᚱ where it goes, ᚾ what it does there, ᛉ what keeps the caster safe. A ring of 8n runes has clauses of 2n. The last
// rune of the outermost ring is the seal, reckoned from every other rune, so an altered array will not hold.
// Rule of the carvers: no rune stands beside its own twin.
const RuneArrays = {
    RUNES: 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ',
    W: {
        // ring one: source, road, measure, guard
        heat: ['ᚠᚲ', 'draw heat'], thorn: ['ᚠᚦ', 'draw thorn'], breath: ['ᚠᚨ', 'draw breath'], cold: ['ᚠᛁ', 'draw cold'], sky: ['ᚠᚺ', 'draw sky-water'], sap: ['ᚠᛒ', 'draw sap'],
        blood: ['ᚠᚢ', 'draw on the blood'], ward: ['ᚠᛉ', 'draw a shield'], shade: ['ᚠᛈ', 'draw shadow'], sun: ['ᚠᛊ', 'draw sunlight'], dead: ['ᚠᛇ', 'draw on the dead'], law: ['ᚠᛏ', 'draw on law'],
        line: ['ᚱᛏ', 'send it straight'], ground: ['ᚱᛟ', 'send it through the ground'], round: ['ᚱᛚ', 'send it all round'], within: ['ᚱᛗ', 'send it inward'], above: ['ᚱᛞ', 'send it from above'], leap: ['ᚱᛖ', 'send it in one leap'],
        quick: ['ᚾᛖ', 'quickly'], lasting: ['ᚾᛃ', 'and let it last'], heavy: ['ᚾᚢ', 'with weight'], gentle: ['ᚾᚹ', 'gently'], still: ['ᚾᛁ', 'and hold it still'],
        self: ['ᛉᛗ', 'spare the caster'], footing: ['ᛉᛟ', 'keep my footing'], mind: ['ᛉᚨ', 'keep my mind'],
        // ring two: form, target, effect, price
        point: ['ᚠᛜᚲᛏ', 'pack it to a point'], seeds: ['ᚠᛜᚦᚢ', 'harden seeds of thorn'], lung: ['ᚠᛜᚨᛚ', 'gather a lungful'], shell: ['ᚠᛜᛉᛇ', 'shape a shell'], air: ['ᚠᛜᛁᛚ', 'chill the air'], veins: ['ᚠᛜᚢᛗ', 'quicken the veins'],
        root: ['ᚠᛜᛒᛚ', 'call it up the root'], cloud: ['ᚠᛜᚺᛚ', 'seed a cloud'], fold: ['ᚠᛜᛈᛚ', 'fold the dark'], noon: ['ᚠᛜᛊᛞ', 'hold a noon'], soul: ['ᚠᛜᛇᛗ', 'call what has not yet left'], hour: ['ᚠᛜᛏᛃ', 'name the moment'],
        first: ['ᚱᛏᚨᚲ', 'to the first thing I face'], path: ['ᚱᛏᛟᛖ', 'to all on the path'], front: ['ᚱᛗᛖᚹ', 'to all before me'], me: ['ᚱᛗᛟᚷ', 'to myself alone'], around: ['ᚱᛚᛟᛜ', 'to all around me'], patch: ['ᚱᛞᛏᛜ', 'to one patch of ground'], fallen: ['ᚱᛇᛗᛖ', 'to one who has fallen'], beyond: ['ᚱᛈᛏᛖ', 'to the far side'],
        burn: ['ᚾᚲᛃᚢ', 'burn, and keep burning'], pierce: ['ᚾᚦᛁᛚ', 'pierce and hold'], throw: ['ᚾᚨᚱᚢ', 'strike and throw back'], take: ['ᚾᛉᛇᚢ', 'take the blow for me'], crawl: ['ᚾᛁᛃᚹ', 'slow them to a crawl'], might: ['ᚾᚢᛖᛏ', 'lend strength and speed'],
        knit: ['ᚾᛒᛃᚹ', 'close wounds'], batter: ['ᚾᚺᛃᚢ', 'batter them in waves'], unseen: ['ᚾᛈᛁᚹ', 'hide from eye and ear'], cut: ['ᚾᛖᚦᛏ', 'cut what I pass'], burst: ['ᚾᛊᚢᛞ', 'burst like the sun'], serve: ['ᚾᛖᛗᚹ', 'let it fight beside me'], stop: ['ᚾᛁᛏᛃ', 'stop all motion'],
        focus: ['ᛉᚷᚨᛗ', 'paid from focus, not flesh'], flesh: ['ᛉᚷᚢᛗ', 'paid in my own blood'],
        // ring three: waking, bounds, time, the overflow
        word: ['ᚠᚨᛗᛏᛁᚹ', 'wake on my spoken word'], struck: ['ᚠᚺᚢᛏᛉᚹ', 'wake again each time I am struck'], death: ['ᚠᛇᛗᚨᛏᛖ', 'wake where a death is fresh'],
        circle: ['ᚱᛜᛟᛁᛏᛚ', 'no wider than the circle I set'], skin: ['ᚱᛗᛉᛟᛜᚨ', 'no further than my own skin'], throwlen: ['ᚱᛏᛟᛃᛚᛖ', "no further than a stone's throw"],
        breaths: ['ᚾᛃᛖᚱᛁᛞ', 'for a few breaths'], spent: ['ᚾᛃᛊᛖᚱᛞ', 'until it is spent'], waves: ['ᚾᛃᚹᚨᛖᚱ', 'returning in waves'],
        earth: ['ᛉᛟᚱᛚᛃᛞ', 'let the overflow run to ground'],
        // ring four: anchor, witness, ending, breaking
        unmarked: ['ᚠᛟᛈᚾᛇᛗᛖᛉ', 'anchor it in what others overlook'], bothends: ['ᚠᛟᛖᚱᛏᛈᛞᛗ', 'anchor both ends of the step'], opensky: ['ᚠᛟᛊᛏᛞᚨᛉᛜ', 'anchor it under open sky'], parting: ['ᚠᛟᛇᛗᚷᚾᛏᛖ', 'anchor it to the parting soul'], heart: ['ᚠᛟᛗᚢᛃᛏᛖᛇ', 'anchor it to my heartbeat'],
        notrace: ['ᚱᛈᛁᛏᚨᚹᛖᛗ', 'leave no trace for the watch'], shown: ['ᚱᛊᛞᚨᚷᛏᛃᚹ', 'let it be seen for what it is'],
        fade: ['ᚾᛃᛞᛁᚠᛚᛇᚹ', 'let it fade from the edge inward'], bidding: ['ᚾᚦᛖᛊᚨᛁᛞᛏ', 'end it at my bidding'],
        away: ['ᛉᛗᛟᚾᛚᛖᛇᛟ', 'if it breaks, let it break away from me'],
        // ring five: the covenant
        kin: ['ᛖᚠᚨᛗᛜᛞᚱᛟᛉᚲ', 'as kin and not as master'], shared: ['ᚹᛁᛉᚾᛊᛒᚦᛖᛚᛗ', 'my breath and its breath as one'], feathers: ['ᚨᚷᛇᛞᛜᚱᚺᛏᚢᛈ', 'let it wear me as I wear it'], giveback: ['ᛟᚲᛗᚹᛁᛉᚠᛊᛖᚾ', 'and give me back to myself'],
        // ring five: the oath
        oath: ['ᚠᛏᛟᚷᚨᛗᛖᚹᛇᛉ', 'sworn only against what would kill'], exempt: ['ᚱᛏᛃᛞᛖᛈᛁᛜᛟᛚ', 'the stillness takes all but the caster'], measure: ['ᚾᚢᛃᚱᛁᛊᛚᛏᛖᚹ', 'a breath of stillness for a measure of blood'], whole: ['ᛉᛇᛗᛟᚨᚾᛞᛃᚷᛖ', 'and give time back unbroken']
    },
    SPELLS: {
        // 25 runes: simple attacks
        kenaz: ['heat line quick self', 'point first burn focus'],
        thurisaz: ['thorn ground heavy footing', 'seeds path pierce focus'],
        ansuz: ['breath line heavy footing', 'lung front throw focus'],
        // 49: wards, mending and workings that stay
        algiz: ['ward within lasting self', 'shell me take focus', 'struck skin spent earth'],
        isa: ['cold round still self', 'air around crawl focus', 'word circle breaths earth'],
        uruz: ['blood within heavy mind', 'veins me might focus', 'word skin breaths earth'],
        berkana: ['sap within gentle self', 'root me knit focus', 'word skin breaths earth'],
        hagalaz: ['sky above heavy footing', 'cloud patch batter focus', 'word circle waves earth'],
        volley: ['heat line quick self', 'lung first burn focus', 'word breaths waves earth'],
        cage: ['heat round still self', 'shell patch burn focus', 'word circle breaths earth'],
        // 81: the deep workings
        blade: ['law round quick self', 'point first cut focus', 'word circle spent earth', 'heart shown bidding away'],
        hand: ['law within heavy mind', 'hour first throw focus', 'word breaths spent earth', 'heart notrace bidding away'],
        dread: ['dead round heavy self', 'lung around stop focus', 'word circle breaths earth', 'heart shown fade away'],
        veil: ['shade within gentle mind', 'fold me unseen focus', 'word skin breaths earth', 'unmarked notrace fade away'],
        fold: ['shade leap quick footing', 'fold beyond cut focus', 'word throwlen spent earth', 'bothends notrace bidding away'],
        sol: ['sun round heavy self', 'noon around burst focus', 'word circle spent earth', 'opensky shown fade away'],
        tether: ['dead within lasting mind', 'soul fallen serve focus', 'death throwlen breaths earth', 'parting shown bidding away'],
        muster: ['dead round lasting self', 'soul fallen serve focus', 'death circle breaths earth', 'heart shown bidding away'],
        // the lightning enchantments, and the tide
        rage: ['blood within heavy self', 'veins me might focus', 'word skin breaths earth'],
        swift: ['blood within quick self', 'veins me might focus', 'word skin breaths earth'],
        storm: ['blood above quick self', 'veins me might flesh', 'word skin breaths earth', 'heart shown bidding away'],
        tide: ['dead round heavy self', 'patch around burn flesh', 'word circle waves earth', 'heart shown bidding away', 'oath exempt kin giveback'],
        // 121: the Crow's covenant and the two unions
        covenant: ['dead above lasting mind', 'soul fallen serve focus', 'word circle breaths earth', 'parting shown bidding away', 'kin shared whole giveback'],
        wing: ['shade within quick self', 'veins me might focus', 'word skin breaths earth', 'heart shown fade away', 'feathers shared kin giveback'],
        union: ['shade within heavy self', 'soul me might flesh', 'word skin spent earth', 'heart shown bidding away', 'feathers shared kin giveback'],
        // 121: the Champion's Code
        champion: ['law round still mind', 'hour around stop flesh', 'word circle breaths earth', 'heart shown bidding away', 'oath exempt measure whole']
    },
    seal(body, before, after) {
        let n = body.reduce((t, r, i) => t + (this.RUNES.indexOf(r) + 1) * [1, 5, 7, 11, 13][i % 5], 0) % 24;
        while (this.RUNES[n] === before || this.RUNES[n] === after) n = (n + 1) % 24;
        return this.RUNES[n];
    },
    cache: {},
    build(id, centre) {
        if (this.cache[id]) return this.cache[id];
        const spec = this.SPELLS[id];
        if (!spec) return null;
        const rings = spec.map((line, i) => line.split(' ').map((k, q) => ({ key: k, runes: [...this.W[k][0]], text: this.W[k][1], outer: i === spec.length - 1 && q === 3 })));
        const flat = rings.map((r) => r.flatMap((c) => c.runes));
        const last = flat[flat.length - 1];
        last.pop();
        const seal = this.seal([centre, ...flat.flat()], last[last.length - 1], last[0]);
        last.push(seal);
        return (this.cache[id] = { id, centre, rings: flat, clauses: rings.map((r) => r.map((c) => c.text)), seal, size: 1 + flat.reduce((n, r) => n + r.length, 0) });
    },
    // what the carvers check before trusting anyone's array, their own included
    holds(a) {
        if (!a) return false;
        const shaped = a.rings.every((r, i) => r.length === 8 * (i + 1) && r.every((x, k) => this.RUNES.includes(x) && x !== r[(k + 1) % r.length]));
        const last = a.rings[a.rings.length - 1], body = [a.centre, ...a.rings.flat()];
        body.pop();
        return shaped && last[last.length - 1] === this.seal(body, last[last.length - 2], last[0]);
    }
};
// Runecraft: the Runebearer's path. Eight tiers, as the flesh ledger counts them; each opens a rune drawn from the
// bible (Kenaz fire to the Champion's code). The Crow's Eye shows it to you alone: your tier, your trials, your runes.
// Casting raises Story Density (the world notices power) except the Lost Illusion, which leaves no trace.
// Colours: red through yellow for working runes; gold and lightning blue only for the mythic tiers.
const Runecraft = {
    RANKS: ['Unmarked', 'Stave-Scratcher', 'Carver', 'Rune-Speaker', 'Binder', 'Sigil-Master', 'Anchor-Warden', 'Living Stave', 'Pre-Fracture'],
    RUNES: [
        { id: 'kenaz', tier: 1, glyph: 'ᚲ', name: 'Kenaz · Ember Lance', cost: 12, cool: 1.2, colour: 0xff5a1e, text: 'A lance of fire that keeps burning.' },
        { id: 'algiz', tier: 1, glyph: 'ᛉ', name: 'Algiz · Warding', cost: 18, cool: 8, colour: 0xffb02e, text: 'A ward that takes the next blows for you.' },
        { id: 'isa', tier: 2, glyph: 'ᛁ', name: 'Isa · Stillwater', cost: 20, cool: 7, colour: 0xd8e8f0, text: 'Frost about you: foes slow to a crawl.' },
        { id: 'thurisaz', tier: 2, glyph: 'ᚦ', name: 'Thurisaz · Thornline', cost: 18, cool: 5, colour: 0xe0781e, text: 'Thorns burst from the ground ahead and catch whoever stands there.' },
        { id: 'berkana', tier: 2, glyph: 'ᛒ', name: 'Berkana · Mending', cost: 24, cool: 14, colour: 0xf0c040, text: 'Stops bleeding and knits your wounds over a few seconds.' },
        { id: 'uruz', tier: 3, glyph: 'ᚢ', name: 'Uruz · Aurochs Blood', cost: 22, cool: 20, colour: 0xc8321e, text: 'Strength and speed for a while.' },
        { id: 'hagalaz', tier: 3, glyph: 'ᚺ', name: 'Hagalaz · Hail', cost: 30, cool: 12, colour: 0xd8e8f0, text: 'Hail hammers one patch of ground, slowing all under it.' },
        { id: 'volley', tier: 3, glyph: 'ᚲ', name: 'Kenaz · Ember Volley', cost: 30, cool: 6, colour: 0xff7a1e, text: 'Six short lances of fire, one after another.' },
        { id: 'cage', tier: 3, glyph: 'ᚾ', name: 'Naudiz · Need-Cage', cost: 32, cool: 14, colour: 0xff4a2a, text: 'Bars of need close round a group. Whoever pushes at them burns.' },
        { id: 'blade', tier: 4, glyph: 'ᛃ', name: 'Jera · Blade Ring', cost: 36, cool: 10, colour: 0x9fd8ff, text: 'Spectral blades stand round one foe, then close.' },
        { id: 'hand', tier: 4, glyph: 'ᚷ', name: 'Gebo · Unseen Hand', cost: 34, cool: 9, colour: 0x9a6cff, text: 'Lift a foe, then hurl it into another, or slam it down.' },
        { id: 'dread', tier: 5, glyph: 'ᛈ', name: 'Perthro · Dread', cost: 38, cool: 18, colour: 0xa02040, text: 'The weak flee. The strong strike half as hard.' },
        { id: 'rage', tier: 3, glyph: 'ᚠ', name: 'Fehu · Red Lightning', cost: 30, cool: 30, colour: 0xff2a2a, text: 'Lightning through the arms: your blows land half again as hard.' },
        { id: 'swift', tier: 3, glyph: 'ᚹ', name: 'Wunjo · Blue Lightning', cost: 30, cool: 30, colour: 0x2a9dff, text: 'Lightning through the legs: you move and strike faster.' },
        { id: 'storm', tier: 6, glyph: 'ᛗ', name: 'Mannaz · Violet Lightning', cost: 55, cool: 45, colour: 0xb13cff, text: 'Both at once, strength and speed.' },
        { id: 'ansuz', tier: 4, glyph: 'ᚨ', name: 'Ansuz · Shout', cost: 22, cool: 9, colour: 0xf0a838, text: 'A spoken rune that throws back whoever is in front of you.' },
        { id: 'veil', tier: 4, glyph: 'ᛚ', name: 'Lost Illusion · Veil', cost: 28, cool: 18, colour: 0x8a8a9a, text: 'No eye or ear finds you. Leaves no Story Density.' },
        { id: 'fold', tier: 5, glyph: 'ᚱ', name: 'Aethelian Spatial-Fold', cost: 24, cool: 5, colour: 0xe8782a, text: 'Step through shadow, cutting what you pass.' },
        { id: 'muster', tier: 5, glyph: 'ᛇ', name: 'Eihwaz · Shadow Muster', cost: 36, cool: 4, colour: 0x8a5cff, text: 'The fallen rise as your shadows and stay. Cast with none lying near to call them in or out.' },
        { id: 'sol', tier: 6, glyph: 'ᛊ', name: 'Photonic Containment', cost: 46, cool: 16, colour: 0xffd257, mythic: true, text: 'Sunlit Court light bursts outward.' },
        { id: 'tether', tier: 7, glyph: 'ᛟ', name: 'Anchor Tether · Echo', cost: 40, cool: 6, colour: 0x52b8ff, mythic: true, text: 'Bind the departing soul of the fallen to fight at your side.' },
        { id: 'covenant', tier: 6, glyph: 'ᛖ', name: 'Ehwaz · Crow Covenant', cost: 50, cool: 40, colour: 0x6a6cff, mythic: true, text: 'Call the flock of your partner. Asks a fallen Leafborn.' },
        { id: 'wing', tier: 7, glyph: 'ᛜ', name: 'Ingwaz · Half Union, the Black Wing', cost: 55, cool: 2, colour: 0x8a86ff, mythic: true, text: 'One black wing. Cast again to leap on it.' },
        { id: 'union', tier: 8, glyph: 'ᛞ', name: 'Dagaz · Full Union, the Feather Leafborn', cost: 90, cool: 90, colour: 0xb0a8ff, mythic: true, text: 'Become the Leafborn in crow feathers. It leaves you spent.' },
        { id: 'tide', tier: 8, glyph: 'ᛚ', name: 'Laguz · The Black Tide', cost: 150, cool: 180, colour: 0x5a2a8a, mythic: true, text: 'A consuming black tide: it holds whatever it reaches and melts it away. An army of one.' },
        { id: 'champion', tier: 8, glyph: 'ᛏ', name: "The Champion's Code", cost: 90, cool: 90, colour: 0x7fd0ff, mythic: true, text: 'Still the world for a few breaths. It costs blood.' }
    ],
    // bindrunes: two carved runes on one stave. Cast Binder tier or above.
    BINDS: {
        'isa+kenaz': { name: 'Steam Burst', text: 'Scalds and slows everything near.', colour: 0xffd9c0 },
        'algiz+kenaz': { name: 'Brazier Ward', text: 'A ward that burns whoever stands close.', colour: 0xff8030 },
        'isa+algiz': { name: 'Rime Bulwark', text: 'A heavy ward that freezes the attacker.', colour: 0xc0e0ff },
        'uruz+kenaz': { name: 'Forge Blood', text: 'Strength, and your blows set fire.', colour: 0xff4020 },
        'thurisaz+kenaz': { name: 'Burning Briar', text: 'A thornline that sets what it catches alight.', colour: 0xff6a20 },
        'hagalaz+isa': { name: 'Whiteout', text: 'A wider, colder hail.', colour: 0xe8f4ff }
    },
    // what each tier asks before the next rune may be carved
    TRIALS: [
        null,
        { casts: 0, text: 'Carve your first stave (cost 5 tallies).' },
        { casts: 15, kills: 1, skill: 3, text: 'Cast 15 times and fell a foe.' },
        { casts: 40, kills: 4, skill: 8, text: 'Cast 40 times and fell 4 foes.' },
        { casts: 80, kills: 8, skill: 14, sneak: 120, text: '80 casts, 8 foes, two minutes unseen near watchers.' },
        { casts: 140, kills: 15, skill: 22, binds: 5, text: '140 casts, 15 foes, 5 bindrunes.' },
        { casts: 220, kills: 25, skill: 32, binds: 15, text: '220 casts, 25 foes, 15 bindrunes.' },
        { casts: 320, kills: 40, skill: 45, echoes: 5, text: '320 casts, 40 foes, raise 5 echoes.' },
        { casts: 450, kills: 60, skill: 60, echoes: 15, text: '450 casts, 60 foes, raise 15 echoes.' }
    ],
    fx: [], echoes: [], later: [], mend: 0, cool: {}, ward: 0, wardKind: '', veil: 0, still: 0, forge: 0, panel: null, bound: false,

    s() {
        const have = GameState.runecraft;
        // a character from before runes were taught keeps what their tier had carved
        if (have && !Array.isArray(have.learned)) have.learned = this.RUNES.filter((r) => r.tier <= have.tier).map((r) => r.id);
        return GameState.runecraft || (GameState.runecraft = {
            tier: 0, learned: [], casts: 0, kills: 0, binds: 0, raised: 0, sneak: 0, focus: 50, sel: 'kenaz', bindWith: null,
            levels: {}, points: 0, day: 0, daily: null
        });
    },
    maxFocus() { return 50 + this.s().tier * 15; },
    rune(id) { return this.RUNES.find((r) => r.id === id); },
    known() { return this.RUNES.filter((r) => this.knows(r.id)); },

    // ---------- only a rune scholar can teach a rune ----------
    knows(id) { return this.s().learned.includes(id); },
    fee(id) { return { 25: 4, 49: 10, 81: 24, 121: 60 }[this.arrayFor(id)?.size] || 4; },
    lessons() { return this.RUNES.filter((r) => r.tier <= this.s().tier && !this.knows(r.id)); },
    study(id) {
        const s = this.s(), r = this.rune(id);
        if (!r || this.knows(id) || r.tier > s.tier) return false;
        const fee = this.fee(id);
        if (GameState.tallies < fee) { BetaUI.toast(`The scholar asks ${fee} tallies for that array.`); return false; }
        GameState.tallies -= fee;
        s.learned.push(id); s.sel = id;
        BetaUI.toast(`You have learned ${r.name}: ${this.arrayFor(id).size} runes.`);
        this.hud(); this.draw();
        return true;
    },
    level(id) { return this.s().levels[id] || 0; },
    power(id) { return (1 + this.level(id) * 0.3) * (GameState.foundationFireTimer > 0 ? 2 : 1) * (1 + this.skill() / 400) * this.risk(id).strength; },

    // ---------- an unpractised hand ----------
    // Each size of array has the skill at which it is steady. Short of that it can break (nothing happens, half the
    // focus gone), misfire (it goes wide, or back into the caster) and land with less force. Bigger is worse.
    STEADY: { 25: { at: 14, breaks: 0.12, misfires: 0.10 }, 49: { at: 30, breaks: 0.22, misfires: 0.14 }, 81: { at: 50, breaks: 0.34, misfires: 0.18 }, 121: { at: 75, breaks: 0.45, misfires: 0.22 } },
    risk(id) {
        const size = this.arrayFor(id)?.size, row = this.STEADY[size] || this.STEADY[25];
        const short = Math.max(0, 1 - this.skill() / row.at);
        return { size, breaks: row.breaks * short, misfires: row.misfires * short, strength: 1 - 0.45 * short };
    },
    roll() { return Math.random(); },

    // ---------- Runic Casting ----------
    // Learned only when a working does something: it lands, a ward soaks a blow, a wound closes. Bigger arrays teach
    // more. It makes runes up to half again as strong and up to a quarter cheaper.
    CAREER_BONUS: 0.05,   // the slowest path there is: other careers are paid several times over for career work
    skill() { return SkillEngine.getSkill('RUNECRAFTING')?.points || 0; },
    costOf(cost) { return cost * (1 - Math.min(200, this.skill()) / 800); },
    learn() {
        const l = this.lesson;
        if (!l || performance.now() > l.until) return;
        this.lesson = null;
        SkillEngine.evolveInField('RUNECRAFTING', l.gain);
    },

    // ---------- the path ----------
    trialMet(t = this.TRIALS[this.s().tier + 1]) {
        const s = this.s();
        return Boolean(t) && s.casts >= t.casts && s.kills >= (t.kills || 0) && s.binds >= (t.binds || 0)
            && s.raised >= (t.echoes || 0) && s.sneak >= (t.sneak || 0) && this.skill() >= (t.skill || 0);
    },
    ascend() {
        const s = this.s();
        if (s.tier >= 8) return false;
        if (!this.trialMet()) { BetaUI.toast(`Trial unfinished: ${this.TRIALS[s.tier + 1].text}`); return false; }
        const cost = 5 + s.tier * 10;
        if (GameState.tallies < cost) { BetaUI.toast(`The scholar asks ${cost} tallies.`); return false; }
        GameState.tallies -= cost;
        s.tier++; s.points++; s.focus = this.maxFocus();
        GameState.foundationFireTimer = 120;
        this.ring(GameState.x, GameState.z, 0xffd257, 6, 1.2);
        BetaUI.toast(`Tier ${s.tier} carved: ${this.RANKS[s.tier]}. Foundation Fire burns. Ask a rune scholar for your next array.`);
        this.draw();
        return true;
    },
    upgrade(id) {
        const s = this.s(), r = this.rune(id);
        if (!s.points || !this.knows(id) || this.level(id) >= 3) return false;
        s.points--; s.levels[id] = this.level(id) + 1; this.draw();
        return true;
    },
    // a new trial each day, drawn from what you have not been doing
    daily() {
        const s = this.s();
        if (s.day !== GameState.day || !s.daily) {
            s.day = GameState.day;
            const pick = [['casts', 10 + s.tier * 3, 'Cast runes'], ['kills', 1 + (s.tier >> 1), 'Fell foes'], ['sneak', 45, 'Seconds unseen near watchers']][GameState.day % 3];
            s.daily = { key: pick[0], need: pick[1], label: pick[2], from: s[pick[0]], done: false };
        }
        const d = s.daily;
        if (!d.done && s.tier > 0 && s[d.key] - d.from >= d.need) {
            d.done = true; s.points++; GameState.tallies += 4;
            BetaUI.toast("Crow's Eye: daily trial met. +1 carving point, +4 tallies.");
        }
        return d;
    },

    // ---------- foes ----------
    foes(x, z, radius) {
        const out = [];
        for (const t of HostileThreatsSystem.threats) if (t.active && !t.isKO && Math.hypot(t.x - x, t.z - z) <= radius) out.push({ e: t, threat: true });
        for (const a of WorldNodesSystem.actors) {
            if (a.isKO || a.containedIn || a.carriedBy === 'player') continue;
            const hostile = a.actorCategory === 'HOSTILE_BANDIT' || a.actorCategory === 'HOSTILE_PREDATOR' || (a.role === 'GUARD' && (a.mind?.state === 'ALERT' || a.agenda === 'PURSUE_CRIMINAL'));
            if (hostile && Math.hypot(a.x - x, a.z - z) <= radius) out.push({ e: a, threat: false });
        }
        if (typeof Wolves !== 'undefined') for (const w of Wolves.all()) if (!w.isKO && Math.hypot(w.x - x, w.z - z) <= radius) out.push({ e: w, wolf: true });
        if (typeof Leafborn !== 'undefined') for (const l of Leafborn.foes()) if (Math.hypot(l.x - x, l.z - z) <= radius) out.push({ e: l, leaf: true });
        if (typeof Bears !== 'undefined') for (const b of Bears.foes()) if (Math.hypot(b.x - x, b.z - z) <= radius) out.push({ e: b, bear: true });
        if (typeof Snakes !== 'undefined') for (const n of Snakes.list) if (!n.isKO && Math.hypot(n.x - x, n.z - z) <= radius) out.push({ e: n, snake: true });
        return out.sort((p, q) => Math.hypot(p.e.x - x, p.e.z - z) - Math.hypot(q.e.x - x, q.e.z - z));
    },
    harm(foe, dmg) {
        const e = foe.e;
        if (e.isKO) return;
        if (!this.echoing && dmg >= 8) this.learn();
        const now = performance.now();
        if (this.glyphNow && dmg >= 8 && !(e.branded > now)) { e.branded = now + 500; this.mark(e.x, (World3D?.sampleGroundHeight?.(e.x, e.z) || 0) + 2.1, e.z, this.glyphNow, this.colourNow, 0.8, 0.6); }
        const count = (kind) => { const s = this.s(); s.kills++; if (kind) (s.byKind ||= {})[kind] = (s.byKind[kind] || 0) + 1; };
        if (foe.leaf || e.leaf) { Leafborn.hurt(e, dmg); if (e.isKO) count('leafborn'); return; }
        if (foe.bear) { Bears.hurt(e, dmg); if (e.isKO) count('bear'); return; }
        if (foe.snake || (e.kind && Snakes.KINDS[e.kind])) { Snakes.hurt(e, dmg); if (e.isKO) count('snake'); return; }
        if (foe.wolf || e.pack) { World3D?.triggerImpactVfx?.({ x: e.x, y: 0.8, z: e.z }, dmg); Wolves.hurt(e, dmg); if (e.isKO) count('wolf'); return; }
        e.hp = Math.max(0, e.hp - dmg);
        World3D?.triggerImpactVfx?.({ x: e.x, y: 1.2, z: e.z }, dmg);
        if (e.hp <= (foe.threat ? 0 : (e.maxHp || 100) * 0.15)) {
            e.isKO = true;
            if (foe.threat) e.active = false; else e.hp = Math.max(1, e.hp);
            count(e.actorCategory === 'HOSTILE_BANDIT' ? 'bandit' : null); GameState.storyDensity += 3; e.echoReady = 40;
            Chronicle.note(foe.threat ? 'slain' : 'felled', { name: e.name });
        }
    },

    // ---------- who sees it ----------
    // Townsfolk run from runes. Inside the walls the watch calls unprovoked casting a crime: one warning, then heat.
    witnessed(r) {
        const s = this.s(), x = GameState.x, z = GameState.z, inCity = Math.hypot(x, z) < 330;
        const fighting = this.foes(x, z, 22).length > 0;
        let watch = null;
        for (const a of WorldNodesSystem.actors) {
            if (a.isKO || a.containedIn || a.carriedBy === 'player' || a.runeCarver || a.id === 'npc_companion') continue;
            const d = Math.hypot(a.x - x, a.z - z);
            if (d > 18 || (typeof Stealth !== 'undefined' && Stealth.blocked(a.x, a.z, x, z))) continue;
            if (a.role === 'GUARD') { watch = watch || a; continue; }
            const beast = /^(ANIMAL|HOUND|PREDATOR|STALKER)$/.test(a.role), bandit = a.actorCategory === 'HOSTILE_BANDIT';
            // bandits only break before the great workings
            if (bandit ? r.mythic : !beast && !a.stationary) this.scare(a, x, z, bandit ? 6 : 5);
        }
        if ((r.id === 'kenaz' || r.id === 'sol' || r.id === 'champion') && typeof Wolves !== 'undefined') {
            for (const w of Wolves.all()) if (!w.isKO && !w.alpha && w.pack && Math.hypot(w.x - x, w.z - z) < (r.mythic ? 20 : 7) && (r.mythic || Math.random() < 0.3)) { w.pack.state = 'flee'; w.pack.t = 8; }
        }
        if (!watch || !inCity || fighting) return;
        if (!(s.warnedUntil > s.casts)) {
            s.warnedUntil = s.casts + 12;
            BetaUI.toast(`${watch.name}: "Runes, inside the walls? Put it away. I will not say it twice."`);
            return;
        }
        GameState.heat = Math.min(600, GameState.heat + (r.mythic ? 70 : 35));
        if (GameState.heat >= 100) Stealth?.alarm?.(watch, x, z);
        else BetaUI.toast(`${watch.name} marks your name for unlawful carving.`);
    },
    scare(a, x, z, seconds) {
        const d = Math.hypot(a.x - x, a.z - z) || 1;
        a.spooked = seconds;
        a.fleeTo = { x: a.x + (a.x - x) / d * 16, z: a.z + (a.z - z) / d * 16 };
        a.currentTask = 'Fleeing the runes';
    },

    // ---------- the carvers: teachers in the city, with work drawn from what is loose in the world ----------
    CARVERS: [
        { id: 'npc_carver_square', name: 'Old Sigrun, Rune Scholar', x: 17, z: 9 },
        { id: 'npc_carver_gate', name: 'Brother Ulf, Rune Scholar at the Castle Foot', x: 9, z: -9 }
    ],
    ensureCarvers() {
        if (GameState.openingPending || (typeof Opening !== 'undefined' && Opening.active)) return;
        for (const c of this.CARVERS) {
            if (WorldNodesSystem.getActor(c.id)) continue;
            let { x, z } = c;
            const grid = typeof Townsfolk !== 'undefined' && Townsfolk.grid;
            if (grid) {
                const cell = Townsfolk.freeCell(x, z), R = Townsfolk.REACH;
                if (cell >= 0) { x = (cell % (R * 2)) + 0.5 - R; z = Math.floor(cell / (R * 2)) + 0.5 - R; }
            }
            WorldNodesSystem.actors.push({
                id: c.id, name: c.name, role: 'CAREER_PATH', actorCategory: 'MERCHANT_QUEST_CAREER', presetId: 'career_path_mentor', houseId: 'aethel',
                careerId: 'RUNECRAFTING', careerName: 'Runecraft', runeCarver: true, stationary: true, settlementX: 0, settlementZ: 0, settlementRadius: 300,
                x, z, hp: 90, maxHp: 90, isKO: false, bound: false, carriedBy: null, containedIn: null, inventory: { rations: 2 }, baseTallyReserve: 80
            });
        }
    },
    // what is actually out there right now
    troubles() {
        const list = [
            { kind: 'wolf', word: 'wolves', all: typeof Wolves !== 'undefined' ? Wolves.all() : [] },
            { kind: 'snake', word: 'serpents', all: typeof Snakes !== 'undefined' ? Snakes.list : [] },
            { kind: 'bandit', word: 'road bandits', all: WorldNodesSystem.actors.filter((a) => a.actorCategory === 'HOSTILE_BANDIT') }
        ];
        return list.map((t) => ({ ...t, live: t.all.filter((e) => !e.isKO) })).filter((t) => t.live.length);
    },
    bearing(x, z) {
        const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
        return names[(Math.round(Math.atan2(x - GameState.x, -(z - GameState.z)) / (Math.PI / 4)) + 8) % 8];
    },
    offerJob() {
        const s = this.s(), list = this.troubles();
        if (!list.length) return null;
        const near = (t) => Math.min(...t.live.map((e) => Math.hypot(e.x - GameState.x, e.z - GameState.z)));
        const t = list.sort((a, b) => near(a) - near(b))[0];
        const e = t.live.sort((a, b) => Math.hypot(a.x - GameState.x, a.z - GameState.z) - Math.hypot(b.x - GameState.x, b.z - GameState.z))[0];
        const need = Math.max(1, Math.min(t.live.length, 2 + (s.tier >> 1)));
        return { kind: t.kind, word: t.word, need, from: (s.byKind?.[t.kind]) || 0, where: this.bearing(e.x, e.z), metres: Math.round(near(t)), pay: 6 + s.tier * 3 };
    },
    jobDone() { const s = this.s(), j = s.job; return Boolean(j) && ((s.byKind?.[j.kind]) || 0) - j.from >= j.need; },
    talk(actor, opts) {
        const s = this.s(), again = () => { DialogueRegistry.openForActor(actor); BetaUI.renderKenshiDialogue?.(); };
        if (this.trialMet()) opts.push({ label: `CARVE TIER ${s.tier + 1} (${5 + s.tier * 10}T)`, fn: () => { this.ascend(); again(); } });
        for (const r of this.lessons()) opts.push({ label: `LEARN ${r.name.toUpperCase()} (${this.arrayFor(r.id).size} RUNES, ${this.fee(r.id)}T)`, fn: () => { this.study(r.id); again(); } });
        if (this.jobDone()) {
            opts.push({ label: 'THE WORK IS DONE', fn: () => { s.points++; GameState.tallies += s.job.pay; BetaSFX.coin?.(); BetaUI.toast(`+1 carving point, +${s.job.pay} tallies.`); s.job = null; again(); } });
        } else if (s.tier && !s.job) {
            const j = this.offerJob();
            if (j) opts.push({ label: `TAKE WORK: ${j.need} ${j.word.toUpperCase()} BY RUNE`, fn: () => { s.job = j; BetaUI.toast(`Fell ${j.need} ${j.word} by rune. The nearest is ${j.metres} m ${j.where}.`); again(); } });
        }
        if (s.tier && !(s.study > 0)) opts.push({ label: 'STUDY AT THE STAVE (12T)', fn: () => {
            if (GameState.tallies < 12) return BetaUI.toast('Twelve tallies for the lesson.');
            GameState.tallies -= 12; s.study = 600; BetaUI.toast('For ten minutes each rune that lands teaches you a little more.'); again();
        } });
        opts.push({ label: "OPEN THE CROW'S EYE", fn: () => { DialogueRegistry.close(); this.toggle(true); } });
        if (!s.tier) return '"You have the look of someone who has seen a thing they cannot name. Finish nothing, promise nothing. Bring five tallies and I will carve you your first stave."';
        if (s.job && !this.jobDone()) return `"Your ${s.job.word} still walk. ${Math.floor(((s.byKind?.[s.job.kind]) || 0) - s.job.from)} of ${s.job.need} by rune. Come back when it is finished."`;
        const next = this.TRIALS[s.tier + 1];
        return this.jobDone() ? '"I heard before you reached the door. Good carving."' : `"${next ? `Your next trial: ${next.text}` : 'I have nothing left to teach you.'}"`;
    },

    // ---------- casting ----------
    cast(id = this.s().sel) {
        const s = this.s(), r = this.rune(id);
        if (Vitals.out() || !r) return false;
        if (!this.knows(id)) { BetaUI.toast(s.learned.length ? `No rune scholar has taught you ${r.name}.` : 'You know no runes. Find a rune scholar in the square.'); return false; }
        if ((this.cool[id] || 0) > 0) return false;
        if (this.union > 0 && id !== 'wing') { BetaUI.toast('The Crow has your hands. No other rune will take.'); return false; }
        if (id === 'wing' && (this.winged > 0 || this.union > 0)) return this.leap();
        const barred = this.barred(id);
        if (barred) { BetaUI.toast(barred); return false; }
        // nothing to bind (or no room): the same rune calls the army out of your shadow, or back into it, for free
        if (id === 'muster' && (!this.fallen().length || this.army().length >= this.armyCap())) return this.call();
        const bind = s.bindWith && s.tier >= 4 && s.bindWith !== id ? this.bindKey(id, s.bindWith) : null;
        const cost = this.costOf(r.cost + (bind ? this.rune(s.bindWith).cost * 0.6 : 0));
        const arrays = [this.arrayFor(id), bind ? this.arrayFor(s.bindWith) : null].filter(Boolean);
        if (!arrays.every((a) => RuneArrays.holds(a))) { BetaUI.toast('The array does not hold.'); return false; }
        if (s.focus < cost) { BetaUI.toast('Not enough focus.'); return false; }
        // a bindrune is as unsteady as its larger half
        const risk = [id, bind ? s.bindWith : null].filter(Boolean).map((k) => this.risk(k)).sort((a, b) => b.size - a.size)[0];
        const fate = this.roll();
        if (fate < risk.breaks) {
            s.focus -= cost * 0.5; this.cool[id] = Math.min(r.cool, 2); this.lesson = null;
            for (const a of arrays) this.inscribe(GameState.x, GameState.z, a, 0x6a4a3a);
            this.embers(GameState.x, (World3D?.sampleGroundHeight?.(GameState.x, GameState.z) || 0) + 0.4, GameState.z, 0x8a5a3a, 26, 3);
            BetaUI.toast('The array breaks before it takes.');
            return false;
        }
        const misfire = fate < risk.breaks + risk.misfires;
        s.focus -= cost; s.casts += 1; this.cool[id] = r.cool;
        if (id !== 'veil') { GameState.storyDensity += r.mythic ? 1.5 : 0.25; this.veil = 0; }
        World3D?.playerKinematics?.triggerMagicCast?.(id);
        BetaSFX?.playSpellCast?.('rune');
        // one lesson per cast, waiting on the result
        const fought = this.foes(GameState.x, GameState.z, 22).length > 0;
        this.lesson = { gain: Math.sqrt(arrays.reduce((n, a) => n + a.size, 0) / 25) * (s.study > 0 ? 1 + this.CAREER_BONUS : 1), until: performance.now() + 4000 };
        const teachesByUse = ['uruz', 'veil', 'fold', 'champion', 'tether', 'muster', 'cage', 'dread', 'covenant', 'union', 'rage', 'swift', 'storm'].includes(id) && fought, wounded = GameState.hp < (GameState.maxHp || 100) - 1;
        const x = GameState.x, z = GameState.z, p = this.power(id);
        // a misfired throw goes wide; anything else turns back on whoever wrote it
        const thrown = !bind && ['kenaz', 'thurisaz', 'ansuz', 'hagalaz', 'volley'].includes(id);
        const h = GameState.heading + (misfire && thrown ? (this.roll() < 0.5 ? -1 : 1) * (1.2 + this.roll()) : 0);
        const gy = World3D?.sampleGroundHeight?.(x, z) || 0;
        if (id !== 'veil') this.witnessed(r);
        this.glyphNow = r.glyph; this.colourNow = r.colour;
        // the whole array is written out underfoot, ring by ring; a bindrune writes both, side by side
        arrays.forEach((a, i) => { const off = arrays.length > 1 ? (i ? 1 : -1) * this.arrayRadius(a) * 0.55 : 0; this.inscribe(x + Math.cos(h) * off, z - Math.sin(h) * off, a, this.rune(a.id).colour); });
        if (id !== 'veil') this.mark(x, gy + 2.9, z, r.glyph, r.colour, r.mythic ? 2.4 : 1.5, 1.1);
        this.embers(x, gy + 1.2, z, r.colour, r.mythic ? 60 : 22, r.mythic ? 5 : 2.6);
        if (misfire) {
            this.lesson = null;
            if (thrown) BetaUI.toast('Misfire! The working goes wide.');
            else {
                BetaUI.toast('Misfire! The working turns back on you.');
                this.ring(x, z, 0x551010, 3, 0.7);
                Vitals.hurt(Math.round(3 + risk.size / 12), false, 'a misfired array');
                // a botched union still takes hold, and for a few breaths the Crow does the walking
                if (id === 'union') { this.takeForm(); this.wild = 4; BetaUI.toast('The union takes wrongly. The Crow is in control!'); }
                return true;
            }
        }
        if (bind) { s.binds++; this.castBind(bind); return true; }
        if (id === 'berkana' && wounded) this.learn();
        if (id === 'kenaz') this.bolt(x, z, h, r.colour, 34 * p);
        else if (id === 'algiz') { this.ward = 40 * p; this.wardKind = 'algiz'; this.shell(r.colour); }
        else if (id === 'isa') { this.ring(x, z, r.colour, 7, 0.8); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, d = 2.2 + (i % 3) * 1.6; this.spike(x + Math.cos(a) * d, z + Math.sin(a) * d, i % 2 ? 0xdcefff : 0x9cc4e0, 0.7 + Math.random() * 0.9, 1.8); } for (const f of this.foes(x, z, 7)) { f.e.chill = 4 + this.level(id); this.harm(f, 8 * p); } }
        else if (id === 'thurisaz') this.thorns(x, z, h, 26 * p, false);
        else if (id === 'berkana') { this.mend = 6; this.mendRate = (GameState.maxHp || 100) * 0.06 * p; GameState.bleed = 0; this.ring(x, z, r.colour, 2.2, 0.8); }
        else if (id === 'hagalaz') this.hail(x, z, h, 4.5, 9 * p);
        else if (id === 'ansuz') this.shout(x, z, h, r.colour, 14 * p, 4 + this.level(id));
        else if (id === 'uruz') { GameState.speedBuffTimer = 10 + 3 * this.level(id); this.forge = GameState.speedBuffTimer; this.ring(x, z, r.colour, 2.5, 0.6); }
        else if (id === 'veil') { this.veil = 8 + 3 * this.level(id); this.ring(x, z, r.colour, 2, 0.7); }
        else if (id === 'fold') this.fold(x, z, h, r.colour, 30 * p);
        else if (id === 'sol') { this.ring(x, z, r.colour, 11, 0.9); this.pillar(x, z, r.colour); for (const f of this.foes(x, z, 11)) this.harm(f, 70 * p); }
        else if (id === 'tether') { if (!this.raise()) { s.focus += cost; s.casts -= 1; this.cool[id] = 0.5; BetaUI.toast('No fallen soul near enough to bind.'); return false; } }
        else if (id === 'muster') this.muster();
        else if (id === 'rage' || id === 'swift' || id === 'storm') this.enchant(id, r.colour);
        else if (id === 'tide') this.blackTide(x, z);
        else if (id === 'covenant') this.covenant();
        else if (id === 'wing') { this.winged = 25 + 5 * this.level(id); this.miasma(x, z, 30); BetaUI.toast('One black wing opens. Cast again to leap.'); }
        else if (id === 'union') this.takeForm();
        else if (id === 'volley') this.volley(x, z, h, r.colour, 12 * p);
        else if (id === 'cage') this.cage(x, z, h, r.colour, 9 * p);
        else if (id === 'blade') this.bladeRing(x, z, h, r.colour, 62 * p);
        else if (id === 'hand') this.seize(x, z, h, r.colour, 40 * p);
        else if (id === 'dread') this.dread(x, z, r.colour);
        else if (id === 'champion') { this.still = 4 + this.level(id); Vitals.hurt(12, false, 'the Champion\'s code'); this.ring(x, z, r.colour, 30, 1.6); this.pillar(x, z, r.colour); }
        this.flourish(id, { x, z, h, p });
        if (teachesByUse) this.learn();
        return true;
    },
    bindKey(a, b) { return [`${a}+${b}`, `${b}+${a}`].find((k) => this.BINDS[k]) || null; },
    castBind(key) {
        const b = this.BINDS[key], x = GameState.x, z = GameState.z, p = this.power(key.split('+')[0]);
        BetaUI.toast(`Bindrune: ${b.name}`);
        // a badly laid stave turns merkstave and bites its maker; skill makes that rarer
        if (Math.random() < Math.max(0.02, 0.12 - this.s().tier * 0.012)) { BetaUI.toast('Merkstave! The bind inverts.'); Vitals.hurt(9, false, 'a merkstave backlash'); this.ring(x, z, 0x551010, 3, 0.7); return; }
        this.ring(x, z, b.colour, 6, 0.9);
        if (key === 'isa+kenaz') for (const f of this.foes(x, z, 6)) { f.e.chill = 3; f.e.burn = 3; this.harm(f, 30 * p); }
        else if (key === 'algiz+kenaz' || key === 'isa+algiz') { this.ward = (key === 'isa+algiz' ? 80 : 50) * p; this.wardKind = key; this.shell(b.colour); }
        else if (key === 'thurisaz+kenaz') this.thorns(x, z, GameState.heading, 36 * p, true);
        else if (key === 'hagalaz+isa') this.hail(x, z, GameState.heading, 7, 12 * p);
        else if (key === 'uruz+kenaz') { GameState.speedBuffTimer = 12; this.forge = 12; this.forgeFire = 12; }
    },

    // the ward takes damage first; returns what gets through
    absorb(damage) {
        if (!(this.ward > 0)) return damage;
        const took = Math.min(this.ward, damage);
        this.ward -= took;
        if (took > 0) this.learn();
        for (const f of this.foes(GameState.x, GameState.z, 3)) {
            if (this.wardKind === 'algiz+kenaz') f.e.burn = 3;
            if (this.wardKind === 'isa+algiz') f.e.chill = 3;
        }
        return damage - took;
    },

    // ---------- thorns, hail, shout ----------
    after(t, fn) { this.later.push({ t, fn }); },
    // a shard standing out of the ground: it shoots up, holds, and sinks
    spike(x, z, colour, height, life = 1.4) {
        if (!World3D?.scene) return;
        const m = new THREE.Mesh(this.shard(height), new THREE.MeshBasicMaterial({ color: colour, vertexColors: true, transparent: true }));
        const gy = World3D.sampleGroundHeight?.(x, z) || 0;
        m.position.set(x, gy, z); m.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * 6.3, (Math.random() - 0.5) * 0.7);
        this.add(m, life, (f, u) => { const up = Math.min(1, u * 9) * Math.min(1, (1 - u) * 3); m.scale.y = Math.max(0.01, up); m.position.y = gy + height * 0.45 * up; });
    },
    shard(height) {
        const geo = new THREE.ConeGeometry(height * 0.14, height, 5).toNonIndexed(), p = geo.attributes.position, col = [];
        for (let i = 0; i < p.count; i++) {
            const face = Math.floor(i / 3), tip = p.getY(i) / height + 0.5, k = [1.15, 0.5, 0.85, 0.38, 0.68][face % 5] * (0.55 + 0.75 * tip);
            col.push(k, k, k);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        return geo;
    },
    // a hooked briar: bark-dark at the root, the point still hot from the array
    thorn(x, z, height, burning) {
        if (!World3D?.scene) return;
        const geo = new THREE.ConeGeometry(height * 0.075, height, 5, 5).toNonIndexed(), p = geo.attributes.position, col = [];
        const root = new THREE.Color(0x24120a), tip = new THREE.Color(burning ? 0xffa23a : 0xb8621f), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
            const t = Math.max(0, Math.min(1, p.getY(i) / height + 0.5));
            p.setX(i, p.getX(i) + height * 0.34 * t * t);
            c.copy(root).lerp(tip, t * t * t).multiplyScalar([1.15, 0.6, 0.9, 0.5, 0.75][Math.floor(i / 3) % 5]);
            col.push(c.r, c.g, c.b);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }));
        const gy = World3D.sampleGroundHeight?.(x, z) || 0;
        m.position.set(x, gy, z); m.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * 6.3, (Math.random() - 0.5) * 0.9);
        this.add(m, 1.6, (f, u) => { const up = Math.min(1, u * 9) * Math.min(1, (1 - u) * 3); m.scale.y = Math.max(0.01, up); m.position.y = gy + height * 0.45 * up; });
    },
    // the effects kit draws these when it is loaded
    flourish() {},
    // a row of thorns running out from the caster; each foe is caught once as it passes
    thorns(x, z, h, dmg, burning) {
        const caught = new Set();
        for (let i = 0; i < 9; i++) this.after(i * 0.05, () => {
            const d = 1.4 + i * 1.1, cx = x + Math.sin(h) * d, cz = z + Math.cos(h) * d;
            for (let k = 0; k < 6; k++) this.thorn(cx + (Math.random() - 0.5) * 1.3, cz + (Math.random() - 0.5) * 1.3, 0.7 + Math.random() * 1.2, burning);
            this.embers(cx, (World3D?.sampleGroundHeight?.(cx, cz) || 0) + 0.3, cz, burning ? 0xff5a1e : 0xe0781e, burning ? 10 : 4, 2.5);
            this.flourish('thorn', { x: cx, z: cz, burning });
            for (const f of this.foes(cx, cz, 1.4)) if (!caught.has(f.e)) { caught.add(f.e); f.e.chill = 3 + this.level('thurisaz'); if (burning) f.e.burn = 3; this.harm(f, dmg); }
        });
    },
    // hail on the nearest foe ahead, or a few strides in front: six falls over three seconds
    hail(x, z, h, radius, dmg) {
        const aim = this.foes(x, z, 20).find((f) => Math.cos(Math.atan2(f.e.x - x, f.e.z - z) - h) > 0.5);
        const cx = aim ? aim.e.x : x + Math.sin(h) * 8, cz = aim ? aim.e.z : z + Math.cos(h) * 8;
        this.ring(cx, cz, 0xd8e8f0, radius, 0.7);
        this.flourish('cloud', { x: cx, z: cz, radius });
        for (let i = 0; i < 6; i++) this.after(0.25 + i * 0.45, () => {
            for (let k = 0; k < 7; k++) this.after(Math.random() * 0.35, () => {
                const a = Math.random() * 6.3, d = Math.sqrt(Math.random()) * radius;
                this.stone(cx + Math.cos(a) * d, cz + Math.sin(a) * d);
            });
            for (const f of this.foes(cx, cz, radius)) { f.e.chill = 2 + this.level('hagalaz'); this.harm(f, dmg); }
        });
    },
    stone(x, z) {
        if (!World3D?.scene) return;
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xdcefff, transparent: true }));
        const gy = World3D.sampleGroundHeight?.(x, z) || 0;
        m.scale.y = 2.6;
        const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.05, 1.5, 4, 1, true), this.mat(0x9cc8ee, 0.55));
        streak.position.y = 0.45; m.add(streak);
        this.add(m, 0.35, (f, u) => { m.position.set(x, gy + 7 * (1 - u), z); if (f.life < 0.04) { this.embers(x, gy + 0.15, z, 0xd8e8f0, 6, 2); this.flourish('impact', { x, z }); streak.geometry.dispose(); streak.material.dispose(); this.spike(x, z, 0xb8d8ee, 0.45, 0.8); f.life = 0; } });
    },
    // a cone of force: throws foes back and leaves them reeling
    shout(x, z, h, colour, dmg, throwBack) {
        for (let i = 0; i < 3; i++) this.after(i * 0.09, () => {
            if (!World3D?.scene) return;
            const geo = new THREE.RingGeometry(0.7, 1, 32, 3, -0.8, 1.6), q = geo.attributes.position, col = [];
            for (let k = 0; k < q.count; k++) {
                const r = Math.hypot(q.getX(k), q.getY(k)), a = Math.atan2(q.getY(k), q.getX(k));
                const v = Math.pow(Math.max(0, (r - 0.7) / 0.3), 2.2) * Math.max(0, 1 - (a / 0.8) ** 2);
                col.push(v, v, v);
            }
            geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
            const m = new THREE.Mesh(geo, this.mat(colour));
            m.material.vertexColors = true;
            m.rotation.set(-Math.PI / 2, 0, h - Math.PI / 2); m.position.set(x, (World3D.sampleGroundHeight?.(x, z) || 0) + 1, z);
            this.add(m, 0.45, (f, u) => { m.scale.setScalar(1 + 8 * u); m.material.opacity = 0.9 * (1 - u); });
        });
        this.flourish('shout', { x, z, h });
        for (const f of this.foes(x, z, 9)) {
            const d = Math.hypot(f.e.x - x, f.e.z - z) || 1;
            if (Math.cos(Math.atan2(f.e.x - x, f.e.z - z) - h) < 0.6 && d > 1.5) continue;
            const pos = { x: f.e.x + (f.e.x - x) / d * throwBack, y: 0, z: f.e.z + (f.e.z - z) / d * throwBack };
            World3D?.resolveSolidCollisions?.(pos, null, 0.45);
            f.e.x = pos.x; f.e.z = pos.z; f.e.chill = 1.5;
            this.harm(f, dmg);
        }
    },

    // ---------- the arrays ----------
    arrayFor(id) { const r = this.rune(id); return r ? RuneArrays.build(id, r.glyph) : null; },
    arrayRadius(a) { return 1.6 + a.rings.length * 0.8; },
    strokeRune(g, rune, size) {
        for (const line of this.STROKES[rune] || []) { g.beginPath(); line.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x * size * 0.36, y * size * 0.5)); g.stroke(); }
    },
    // ring n of an array on its own sheet (0 is the centre), so each can be laid down and turned by itself
    ringCanvas(a, n, px = 512) {
        const c = document.createElement('canvas'); c.width = c.height = px;
        const g = c.getContext('2d'), mid = px / 2, step = (mid - 6) / (a.rings.length + 0.6);
        g.translate(mid, mid); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
        const circle = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
        if (!n) { circle(step * 0.55, px / 200); g.lineWidth = px / 70; this.strokeRune(g, a.centre, step * 0.75); return c; }
        const ring = a.rings[n - 1], at = step * (n + 0.1), size = Math.min(step * 0.62, (Math.PI * 2 * at / ring.length) * 0.95);
        circle(at + step * 0.45, px / 260);
        ring.forEach((rune, i) => {
            g.save(); g.rotate(i / ring.length * Math.PI * 2); g.translate(0, -at);
            g.lineWidth = Math.max(2, size / 8); this.strokeRune(g, rune, size); g.restore();
        });
        // a short bar between clauses
        for (let q = 0; q < 4; q++) {
            g.save(); g.rotate((q / 4 - 0.5 / ring.length) * Math.PI * 2);
            g.lineWidth = px / 200; g.beginPath(); g.moveTo(0, -(at - step * 0.36)); g.lineTo(0, -(at + step * 0.45)); g.stroke(); g.restore();
        }
        return c;
    },
    inscribe(x, z, a, colour) {
        if (!World3D?.scene) return;
        if (this.fxLevel() !== 'off') this.flourish('array', { x, z, colour, radius: this.arrayRadius(a), wait: a.rings.length * 0.09 + 0.1 });
        const cache = this.sheets || (this.sheets = {}), radius = this.arrayRadius(a), life = 1.2 + a.rings.length * 0.45;
        const gy = World3D.sampleGroundHeight?.(x, z) || 0;
        for (let n = 0; n <= (this.fxLevel() === 'off' ? 0 : a.rings.length); n++) {
            const map = cache[`${a.id}:${n}`] || (cache[`${a.id}:${n}`] = new THREE.CanvasTexture(this.ringCanvas(a, n, a.rings.length > 2 ? 1024 : 512)));
            map.anisotropy = 4;
            const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), this.mat(colour, 0));
            m.material.map = map; m.rotation.x = -Math.PI / 2; m.position.set(x, gy + 0.1 + n * 0.004, z);
            const wait = n * 0.09, turn = (n % 2 ? 1 : -1) * 0.25;
            this.add(m, life, (f, u, dt) => { const t = u * life - wait; m.rotation.z += dt * turn; m.material.opacity = t < 0 ? 0 : Math.min(1, t * 9) * Math.min(0.9, (1 - u) * 2.5); });
        }
    },
    // the array laid flat for reading, with what each clause says
    arrayPage(id) {
        const a = this.arrayFor(id), pages = this.pages || (this.pages = {});
        if (!a) return '';
        if (!pages[id]) {
            const c = document.createElement('canvas'); c.width = c.height = 600;
            const g = c.getContext('2d');
            for (let n = 0; n <= a.rings.length; n++) g.drawImage(this.ringCanvas(a, n, 600), 0, 0);
            const names = ['Source', 'Form', 'Waking', 'Anchor', 'Oath'];
            pages[id] = `<div style="margin:4px 0 8px"><img alt="array" src="${c.toDataURL()}" style="width:100%">`
                + a.clauses.map((r, i) => `<div style="opacity:.8"><b>${names[i]}</b> (${a.rings[i].length}): ${r.join('; ')}.</div>`).join('')
                + `<div style="opacity:.6">${a.size} runes · seal ${a.seal}</div></div>`;
        }
        return pages[id];
    },

    // ---------- the carved mark ----------
    glyphTexture(glyph) {
        const cache = this.marks || (this.marks = {});
        if (!cache[glyph]) {
            const c = document.createElement('canvas'); c.width = c.height = 128;
            const g = c.getContext('2d');
            g.translate(64, 64); g.lineCap = 'round'; g.lineJoin = 'round';
            // a soft halo under a hard white cut
            for (const [w, a] of [[24, 0.16], [15, 0.3], [7, 1]]) {
                g.lineWidth = w; g.strokeStyle = `rgba(255,255,255,${a})`;
                for (const line of this.STROKES[glyph] || []) { g.beginPath(); line.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x * 30, y * 46)); g.stroke(); }
            }
            cache[glyph] = new THREE.CanvasTexture(c);
        }
        return cache[glyph];
    },
    // the rune standing in the air: large over the caster, small over whoever it strikes
    mark(x, y, z, glyph, colour, size, life) {
        if (!World3D?.scene) return;
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glyphTexture(glyph), color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
        m.position.set(x, y, z);
        this.add(m, life, (f, u, dt) => { m.position.y += dt * 0.5; m.scale.setScalar(size * (1.5 - 0.5 * Math.min(1, u * 6))); m.material.opacity = Math.min(1, (1 - u) * 2.2); });
    },

    // ---------- echoes ----------
    maxEchoes() { return Math.max(0, this.s().tier - 6) * 2 + this.level('tether'); },
    raise() {
        const fallen = [...HostileThreatsSystem.threats, ...WorldNodesSystem.actors, ...(typeof Wolves !== 'undefined' ? Wolves.all() : [])]
            .filter((e) => e.isKO && e.echoReady > 0 && Math.hypot(e.x - GameState.x, e.z - GameState.z) < 12);
        if (!fallen.length || this.echoes.length >= Math.max(1, this.maxEchoes())) return false;
        const e = fallen[0]; e.echoReady = 0;
        const g = new THREE.Group();
        const skin = new THREE.MeshBasicMaterial({ color: 0x1c4a78, transparent: true, opacity: 0.62, depthWrite: false });
        const glow = new THREE.MeshBasicMaterial({ color: 0x7fd0ff });
        const part = (geo, y, x = 0, z = 0, m = skin) => { const n = new THREE.Mesh(geo, m); n.position.set(x, y, z); g.add(n); return n; };
        part(new THREE.CapsuleGeometry(0.24, 0.62, 4, 10), 1.22);
        part(new THREE.SphereGeometry(0.17, 12, 10), 1.82);
        part(new THREE.SphereGeometry(0.035, 6, 6), 1.84, -0.06, 0.15, glow); part(new THREE.SphereGeometry(0.035, 6, 6), 1.84, 0.06, 0.15, glow);
        for (const side of [-1, 1]) { part(new THREE.CapsuleGeometry(0.075, 0.6, 3, 8), 1.2, side * 0.36); part(new THREE.CapsuleGeometry(0.095, 0.62, 3, 8), 0.45, side * 0.14); }
        g.position.set(e.x, World3D.sampleGroundHeight?.(e.x, e.z) || 0, e.z);
        World3D.scene.add(g);
        this.echoes.push({ mesh: g, x: e.x, z: e.z, life: 45 + 15 * this.level('tether'), swing: 0, name: e.name });
        this.s().raised++;
        this.ring(e.x, e.z, 0x52b8ff, 2.5, 0.8);
        this.flourish('soul', { x: e.x, z: e.z });
        BetaUI.toast(`Arise. The echo of ${e.name} answers.`);
        return true;
    },
    stepEchoes(dt) {
        this.echoes = this.echoes.filter((c, i) => {
            c.life -= dt; c.swing -= dt;
            const foe = this.foes(c.x, c.z, 14)[0];
            const tx = foe ? foe.e.x : GameState.x - Math.sin(GameState.heading) * 2 + (i % 2 ? 1.4 : -1.4) * Math.cos(GameState.heading);
            const tz = foe ? foe.e.z : GameState.z - Math.cos(GameState.heading) * 2 - (i % 2 ? 1.4 : -1.4) * Math.sin(GameState.heading);
            const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), reach = foe ? 1.6 : 0.3;
            if (d > 60) { c.x = tx; c.z = tz; }
            else if (d > reach) { const step = Math.min(d - reach, (d > 8 ? 9 : 4.5) * dt); c.x += dx / d * step; c.z += dz / d * step; }
            else if (foe && c.swing <= 0) { c.swing = 1.1; this.echoing = true; this.harm(foe, 14 + this.s().tier * 2); this.echoing = false; }
            c.mesh.position.set(c.x, (World3D.sampleGroundHeight?.(c.x, c.z) || 0) + Math.sin(c.life * 3 + i) * 0.04, c.z);
            if (d > 0.1) c.mesh.rotation.y = Math.atan2(dx, dz);
            c.mesh.rotation.x = c.swing > 0.85 ? 0.35 : 0;
            if (c.life > 0) return true;
            World3D.scene.remove(c.mesh);
            return false;
        });
    },

    // ---------- the shadow army ----------
    // Unlike an echo, a bound shadow stays: it is saved with you, fights beside you and follows you anywhere. A broken
    // one gathers itself again out of your shadow. Kept to six, and built from a few shared shapes, for weak machines.
    SHADOWS: {
        man: { hp: 70, dmg: 14, reach: 1.6, speed: 5, title: 'Shade' },
        wolf: { hp: 55, dmg: 12, reach: 1.5, speed: 9, title: 'Shade Wolf' },
        bear: { hp: 180, dmg: 28, reach: 2.3, speed: 4.5, title: 'Shade Bear' }
    },
    legion: [],
    army() { return this.s().army || (this.s().army = []); },
    armyCap() { return Math.min(6, 1 + Math.floor(this.skill() / 20)); },
    fallen() {
        const wolves = typeof Wolves !== 'undefined' ? Wolves.all() : [], bears = typeof Bears !== 'undefined' ? Bears.list : [];
        for (const b of bears) if (b.isKO && b.echoReady === undefined) b.echoReady = 40;
        return [...HostileThreatsSystem.threats, ...WorldNodesSystem.actors, ...wolves, ...bears]
            .filter((e) => e.isKO && e.echoReady > 0 && e.kind !== 'WENDIGO' && Math.hypot(e.x - GameState.x, e.z - GameState.z) < 14);
    },
    // every fallen foe in reach rises at once, up to what you can hold
    muster() {
        const army = this.army(), wolves = typeof Wolves !== 'undefined' ? Wolves.all() : [], bears = typeof Bears !== 'undefined' ? Bears.list : [];
        const risen = this.fallen().slice(0, this.armyCap() - army.length);
        this.s().stowed = false;
        risen.forEach((e, i) => {
            e.echoReady = 0;
            const kind = bears.includes(e) ? 'bear' : wolves.includes(e) || e.pack ? 'wolf' : 'man';
            const u = { kind, name: e.name || this.SHADOWS[kind].title, hp: this.SHADOWS[kind].hp, down: 0 };
            army.push(u); this.s().raised++;
            this.deploy(u, e.x, e.z, i * 0.18);
        });
        this.learn();
        BetaUI.toast(`Arise. ${risen.length > 1 ? `${risen.length} shadows answer` : `${risen[0].name || 'The fallen'} answers`}. (${army.length}/${this.armyCap()})`);
    },
    call() {
        const s = this.s();
        if (!this.army().length) { BetaUI.toast('No fallen lie near enough to bind.'); return false; }
        s.stowed = !s.stowed; this.cool.muster = 1;
        for (const c of this.legion) this.miasma(c.x, c.z, 18);
        if (s.stowed) this.disband(); else World3D?.playerKinematics?.triggerMagicCast?.('muster');
        this.ring(GameState.x, GameState.z, 0x8a5cff, 3, 0.7);
        BetaUI.toast(s.stowed ? 'The shadows sink back into yours.' : 'Arise.');
        return true;
    },
    release(i) {
        const u = this.army()[i];
        if (!u) return;
        this.army().splice(i, 1);
        BetaUI.toast(`${u.name} is let go.`);
    },
    disband() { for (const c of this.legion) World3D?.scene?.remove(c.mesh); this.legion = []; },
    // the graphics menu's magic effects choice: 'off' keeps only what you need to play, 'cheap' thins the rest
    fxLevel() { return Graphics.get().effects; },
    thinned(count) { return this.fxLevel() === 'full' ? count : this.fxLevel() === 'cheap' ? Math.ceil(count / 3) : 0; },
    miasma(x, z, count) {
        if (!World3D?.scene || !(count = this.thinned(count))) return;
        const y = (World3D.sampleGroundHeight?.(x, z) || 0) + 0.2;
        if (typeof FXParticles !== 'undefined') FXParticles.burst(count, x, y, z, { kind: 'smoke', color: [0.07, 0.03, 0.14], occ: 0.7, speed: 0.8, up: 1.1, gravity: -0.5, size: 0.4, grow: 1.9, life: 0.9 });
        else this.embers(x, y, z, 0x5a3aa8, count, 1.6);
    },
    shadowShapes() {
        if (this.shapes) return this.shapes;
        const shapes = (this.shapes = {
            skin: new THREE.MeshBasicMaterial({ color: 0x150b2e }),
            edge: new THREE.MeshBasicMaterial({ color: 0x7a4cff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }),
            glow: new THREE.MeshBasicMaterial({ color: 0xc9a8ff }),
            torso: new THREE.CylinderGeometry(0.34, 0.19, 0.8, 7), head: new THREE.SphereGeometry(0.17, 8, 7), hood: new THREE.ConeGeometry(0.25, 0.42, 7),
            pauldron: new THREE.ConeGeometry(0.17, 0.34, 5), limb: new THREE.CylinderGeometry(0.095, 0.06, 0.78, 6).translate(0, -0.39, 0),
            blade: new THREE.BoxGeometry(0.05, 0.08, 1.05).translate(0, 0, 0.5), eye: new THREE.SphereGeometry(0.04, 5, 4),
            body: new THREE.CapsuleGeometry(0.27, 0.7, 3, 8).rotateX(Math.PI / 2), snout: new THREE.ConeGeometry(0.13, 0.36, 6).rotateX(Math.PI / 2),
            ear: new THREE.ConeGeometry(0.06, 0.18, 4)
        });
        for (const m of [shapes.skin, shapes.edge, shapes.glow]) this.solid(m);
        return shapes;
    },
    shadowBody(kind) {
        const S = this.shadowShapes(), g = new THREE.Group(), legs = [];
        const part = (geo, x, y, z, m = S.skin) => { const n = new THREE.Mesh(geo, m); n.position.set(x, y, z); g.add(n); return n; };
        // a violet rim: the same shape, a little larger, seen from inside
        const rimmed = (geo, x, y, z) => { const n = part(geo, x, y, z), r = new THREE.Mesh(geo, S.edge); r.scale.setScalar(1.24); n.add(r); return n; };
        if (kind === 'man') {
            rimmed(S.torso, 0, 1.18, 0); rimmed(S.head, 0, 1.75, 0); rimmed(S.hood, 0, 1.9, -0.05).rotation.x = -0.25;
            for (const side of [-1, 1]) {
                rimmed(S.pauldron, side * 0.38, 1.6, 0).rotation.z = -side * 0.9;
                legs.push(rimmed(S.limb, side * 0.14, 0.8, 0));
                const arm = rimmed(S.limb, side * 0.4, 1.5, 0); arm.rotation.z = side * 0.14; legs.push(arm);
                part(S.eye, side * 0.06, 1.76, 0.16, S.glow);
            }
            part(S.blade, 0.47, 0.82, 0.05, S.skin).add(new THREE.Mesh(S.blade, S.edge));
        } else {
            rimmed(S.body, 0, 0.72, 0); rimmed(S.head, 0, 0.98, 0.72).scale.setScalar(1.15); rimmed(S.snout, 0, 0.93, 0.96); rimmed(S.snout, 0, 0.8, -0.78).rotation.x = Math.PI;
            for (const side of [-1, 1]) {
                part(S.ear, side * 0.1, 1.2, 0.68);
                for (const fore of [1, -1]) legs.push(rimmed(S.limb, side * 0.18, 0.72, fore * 0.4));
                part(S.eye, side * 0.08, 1.03, 0.9, S.glow);
            }
            g.scale.setScalar(kind === 'bear' ? 1.6 : 1);
            if (kind === 'bear') for (const n of g.children) if (n.geometry === S.body) n.scale.set(1.35, 1.35, 1);
        }
        g.userData.legs = legs;
        return g;
    },
    deploy(u, x, z, delay = 0) {
        if (!World3D?.scene) return;
        const mesh = this.shadowBody(u.kind), size = mesh.scale.x;
        mesh.position.set(x, World3D.sampleGroundHeight?.(x, z) || 0, z); mesh.visible = false;
        World3D.scene.add(mesh);
        this.legion.push({ u, mesh, size, x, z, swing: 0, rise: -delay, stride: Math.random() * 6, smoke: Math.random() });
    },
    stepArmy(dt) {
        const s = this.s(), army = s.army || [];
        // a loaded save or a released shadow leaves no body behind
        if (this.legion.some((c) => !army.includes(c.u))) {
            this.legion = this.legion.filter((c) => army.includes(c.u) || (World3D.scene.remove(c.mesh), false));
        }
        if (s.stowed) { if (this.legion.length) this.disband(); return; }
        const gx = GameState.x, gz = GameState.z, h = GameState.heading;
        army.forEach((u, i) => {
            if (u.down > 0) { u.down -= dt; if (u.down > 0) return; u.hp = this.SHADOWS[u.kind].hp; }
            if (!this.legion.some((c) => c.u === u)) this.deploy(u, gx - Math.sin(h) * 2.5 + (i - 2.5) * 0.9 * Math.cos(h), gz - Math.cos(h) * 2.5 - (i - 2.5) * 0.9 * Math.sin(h), i * 0.12);
        });
        // holding them out costs focus
        s.focus = Math.max(0, s.focus - this.legion.length * 0.35 * dt);
        const strength = (1 + this.skill() / 200) * (1 + this.level('muster') * 0.2);
        this.legion = this.legion.filter((c) => {
            const i = army.indexOf(c.u), stats = this.SHADOWS[c.u.kind], ground = World3D.sampleGroundHeight?.(c.x, c.z) || 0;
            if ((c.rise += dt) < 0) return true;
            if (!c.mesh.visible) { c.mesh.visible = true; this.miasma(c.x, c.z, 16); this.ring(c.x, c.z, 0x8a5cff, 1.4, 0.8); }
            const up = Math.min(1, c.rise / 1.1);
            if (up < 1) { c.mesh.scale.set(c.size, c.size * (0.05 + 0.95 * up * up), c.size); c.mesh.position.set(c.x, ground, c.z); return true; }
            c.mesh.scale.setScalar(c.size);
            c.swing -= dt;
            const foe = this.foes(c.x, c.z, 16).find((f) => Math.hypot(f.e.x - gx, f.e.z - gz) < 24);
            // two loose ranks behind the caster
            const row = i < 3 ? 2 : 3.6, side = ((i % 3) - 1) * 1.7;
            const spread = i / army.length * Math.PI * 2, reach = foe ? stats.reach : 0.25;
            const tx = foe ? foe.e.x + Math.sin(spread) * 0.8 : gx - Math.sin(h) * row + Math.cos(h) * side;
            const tz = foe ? foe.e.z + Math.cos(spread) * 0.8 : gz - Math.cos(h) * row - Math.sin(h) * side;
            let dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), moved = 0;
            if (Math.hypot(c.x - gx, c.z - gz) > 40) { c.x = gx - Math.sin(h) * row; c.z = gz - Math.cos(h) * row; this.miasma(c.x, c.z, 10); d = 0; }
            else if (d > reach) { moved = Math.min(d - reach, (d > 7 ? stats.speed * 1.7 : stats.speed) * dt); c.x += dx / d * moved; c.z += dz / d * moved; }
            if (foe && d <= reach + 0.4 && c.swing <= 0) {
                c.swing = 1.1; this.echoing = true; this.harm(foe, stats.dmg * strength); this.echoing = false;
                // trading blows wears them down
                c.u.hp -= 4 + Math.random() * 10;
            }
            c.stride += moved * 4;
            c.mesh.userData.legs.forEach((leg, k) => { leg.rotation.x = c.u.kind === 'man' && k % 2 && k === 3 && c.swing > 0.7 ? -2.2 + (1.1 - c.swing) * 6 : moved > 0.002 ? Math.sin(c.stride + (k % 4 === 0 || k % 4 === 3 ? 0 : Math.PI)) * 0.6 : 0; });
            c.mesh.position.set(c.x, ground + (moved > 0.002 ? Math.abs(Math.sin(c.stride)) * 0.05 : 0), c.z);
            c.mesh.rotation.y = d > 0.3 ? Math.atan2(dx, dz) : c.mesh.rotation.y + Math.atan2(Math.sin(h - c.mesh.rotation.y), Math.cos(h - c.mesh.rotation.y)) * Math.min(1, dt * 6);
            if ((c.smoke -= dt) <= 0) { c.smoke = 0.45; this.miasma(c.x, c.z, 1); }
            if (c.u.hp > 0) return true;
            this.miasma(c.x, c.z, 26); c.u.down = 20; World3D.scene.remove(c.mesh);
            BetaUI.toast(`${c.u.name} breaks apart. It will gather again.`);
            return false;
        });
    },

    // ---------- the Crow: covenant, half union, full union ----------
    // The bond grows by fighting beside your partner; each union asks more of it.
    BOND: { wing: 30, union: 100 },
    union: 0, winged: 0, wild: 0, leapT: 0, flock: null,
    bond() { return this.s().bond || 0; },
    barred(id) {
        if (id === 'covenant' && !(GameState.leafborn?.felled > 0)) return 'The Crow will not come. Fell a Leafborn first.';
        if (id === 'tide' && this.skill() < 120) return `The tide would take you too. Runic Casting ${Math.floor(this.skill())} of 120.`;
        const need = this.BOND[id];
        return need && this.bond() < need ? `Your bond with the Crow is ${Math.floor(this.bond())} of ${need}. Fight beside its flock.` : null;
    },
    deepen(n) {
        const s = this.s(), was = s.bond || 0;
        s.bond = was + n;
        for (const [id, need] of Object.entries(this.BOND)) if (was < need && s.bond >= need) BetaUI.toast(`The bond holds. The Crow will grant ${id === 'wing' ? 'its wing' : 'full union'}.`);
    },
    covenant() {
        if (!World3D?.scene) return;
        this.endFlock();
        const crows = Array.from({ length: 7 }, (_, i) => {
            const mesh = World3D.makeCrow(); mesh.scale.setScalar(1.5); mesh.position.set(GameState.x, 6, GameState.z); World3D.scene.add(mesh);
            return { mesh, a: i / 7 * Math.PI * 2, cd: 0.8 + i * 0.3, dive: null };
        });
        this.flock = { left: 20 + 3 * this.level('covenant'), crows };
        this.miasma(GameState.x, GameState.z, 40);
        BetaUI.toast('Your partner answers, and brings its flock.');
    },
    endFlock() { for (const c of this.flock?.crows || []) World3D.scene.remove(c.mesh); this.flock = null; },
    stepFlock(dt) {
        const F = this.flock;
        if (!F) return;
        if ((F.left -= dt) <= 0 || GameState.down || GameState.dead) { this.endFlock(); return; }
        const gx = GameState.x, gz = GameState.z, gy = World3D.sampleGroundHeight?.(gx, gz) || 0;
        const foes = this.foes(gx, gz, 16);
        F.crows.forEach((c, i) => {
            const m = c.mesh;
            c.a += dt * 1.8; c.cd -= dt;
            if (!c.dive && c.cd <= 0 && foes.length) c.dive = foes[i % foes.length];
            if (c.dive?.e.isKO) c.dive = null;
            const e = c.dive?.e;
            const tx = e ? e.x : gx + Math.cos(c.a) * (2 + i % 3), tz = e ? e.z : gz + Math.sin(c.a) * (2 + i % 3);
            const ty = e ? (World3D.sampleGroundHeight?.(e.x, e.z) || 0) + 1.5 : gy + 2.6 + Math.sin(c.a * 2 + i) * 0.4;
            const dx = tx - m.position.x, dy = ty - m.position.y, dz = tz - m.position.z, d = Math.hypot(dx, dy, dz) || 1, step = Math.min(d, (e ? 14 : 9) * dt);
            m.position.x += dx / d * step; m.position.y += dy / d * step; m.position.z += dz / d * step;
            m.rotation.y = Math.atan2(dx, dz);
            m.userData.wings?.forEach((w, k) => { w.rotation.z = Math.sin(c.a * 9 + i) * 0.7 * (k ? -1 : 1); });
            if (e && d < 0.7) {
                this.echoing = true; this.harm(c.dive, 6 * (1 + this.skill() / 200)); this.echoing = false;
                // wings in the eyes: it cannot strike for a moment
                e.atkCooldown = Math.max(e.atkCooldown || 0, 1.2);
                this.deepen(e.isKO ? 6 : 1);
                c.dive = null; c.cd = 1.4 + Math.random();
            }
        });
    },
    wingShape() {
        const g = new THREE.Group(), skin = new THREE.MeshBasicMaterial({ color: 0x0c0a18, side: THREE.DoubleSide }), rim = new THREE.LineBasicMaterial({ color: 0x8f86ff, transparent: true, opacity: 0.8 });
        this.solid(skin); this.solid(rim);
        const quill = new THREE.Shape(); quill.moveTo(0, 0); quill.quadraticCurveTo(-0.14, -0.4, 0, -1); quill.quadraticCurveTo(0.1, -0.4, 0, 0);
        const geo = new THREE.ShapeGeometry(quill, 5), edge = new THREE.EdgesGeometry(geo);
        // an arched arm with flight feathers hanging from it, longer toward the tip
        for (let i = 0; i < 11; i++) {
            const t = i / 10, f = new THREE.Mesh(geo, skin);
            f.add(new THREE.LineSegments(edge, rim));
            f.position.set(-0.15 - t * 1.7, Math.sin(t * 2.4) * 0.55, -0.02 * i);
            f.rotation.z = -0.25 - t * 0.9; f.scale.set(1, 0.6 + t * 0.85, 1);
            g.add(f);
        }
        return g;
    },
    leap() {
        if (this.leapT > 0 || (this.cool.wing || 0) > 0) return false;
        this.cool.wing = 1.6; this.leapT = 0.8; this.leapH = GameState.heading;
        World3D?.playerKinematics?.triggerJump?.();
        this.miasma(GameState.x, GameState.z, 22);
        return true;
    },
    move(dx, dz) {
        const pos = { x: GameState.x + dx, y: GameState._lastWorldY ?? 0, z: GameState.z + dz };
        World3D.resolveSolidCollisions?.(pos, null, 0.45);
        GameState.x = pos.x; GameState.z = pos.z;
        const k = World3D.playerKinematics?.state?.pos; if (k) { k.x = pos.x; k.z = pos.z; }
    },
    takeForm() {
        const secs = 30 + 4 * this.level('union');
        if (typeof Leafborn === 'undefined' || !Leafborn.change(secs)) return;
        this.union = secs; this.miasma(GameState.x, GameState.z, 50);
    },
    stepCrow(dt) {
        this.stepFlock(dt);
        if (this.leapT > 0) { this.leapT -= dt; this.move(Math.sin(this.leapH) * 12 * dt, Math.cos(this.leapH) * 12 * dt); }
        if (this.wild > 0) {
            this.wild -= dt;
            const f = this.foes(GameState.x, GameState.z, 20)[0], h = f ? Math.atan2(f.e.x - GameState.x, f.e.z - GameState.z) : GameState.heading + Math.sin(this.wild * 5);
            GameState.heading = h;
            if (!f || Math.hypot(f.e.x - GameState.x, f.e.z - GameState.z) > 1.8) this.move(Math.sin(h) * 5 * dt, Math.cos(h) * 5 * dt);
        }
        if (this.union > 0) {
            this.union = Leafborn.left > 0 ? Leafborn.left : 0;
            if (!this.union) { this.wild = 0; this.s().focus = 0; GameState.stamina = 0; BetaUI.toast('The feathers fall away. You are spent.'); }
        }
        this.winged = Math.max(0, this.winged - dt);
        // one wing for the half union, both for the full
        const wings = this.union > 0 ? 2 : this.winged > 0 ? 1 : 0;
        if (this.wing3d && this.wing3d.userData.n !== wings) { World3D.scene.remove(this.wing3d); this.wing3d = null; }
        if (wings && !this.wing3d && World3D?.scene) {
            const g = this.wing3d = new THREE.Group(); g.userData.n = wings;
            g.add(this.wingShape());
            if (wings === 2) { const other = this.wingShape(); other.scale.x = -1; g.add(other); g.scale.setScalar(1.35); }
            World3D.scene.add(g);
        }
    },

    // ---------- lightning in the body: red for strength, blue for speed, violet for both ----------
    charge: null,
    might() { return this.charge && this.charge.kind !== 'swift' ? 1.5 : 1; },
    haste() { return this.charge && this.charge.kind !== 'rage' ? 1.4 : 1; },
    // Bolts run along the bones: a wide soft sheath with a thin hot core, forks, thrown sparks, crackle underfoot and,
    // for speed, a streak left behind. Each is one camera-facing strip, all drawn in two calls.
    LIMBS: {
        rage: [['Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'], ['Spine', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], ['Hips', 'Spine02', 'Spine', 'neck', 'Head']],
        swift: [['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase'], ['Hips', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'], ['Spine', 'Spine02', 'Hips']]
    },
    MAXSEG: 420,
    enchant(kind, colour) {
        this.discharge();
        if (!World3D?.scene) return;
        const layer = (tint, opacity) => {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.MAXSEG * 18), 3));
            const mesh = new THREE.Mesh(geo, this.mat(tint, opacity));
            mesh.frustumCulled = false; mesh.renderOrder = 6;
            World3D.scene.add(mesh);
            return mesh;
        };
        const hot = new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.55);
        const limbs = kind === 'storm' ? [...this.LIMBS.rage, ...this.LIMBS.swift.slice(0, 2)] : this.LIMBS[kind];
        const level = this.fxLevel(), left = 20 + 3 * this.level(kind);
        this.ring(GameState.x, GameState.z, colour, 2.4, 0.45);
        // off: the power works the same, with a plain ring underfoot to say it is awake
        if (level === 'off') {
            const halo = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 32), this.mat(colour, 0.7));
            halo.rotation.x = -Math.PI / 2; World3D.scene.add(halo);
            this.charge = { kind, colour, left, halo, t: 0, age: 0, sparks: [], trail: [] };
            return;
        }
        const sheath = layer(colour, 0.8);
        sheath.material.blending = THREE.AdditiveBlending;
        sheath.material.map = this.softEdge();
        // every strip reads the same way across its width: edge, middle, edge
        const uv = new Float32Array(this.MAXSEG * 12);
        for (let i = 0; i < this.MAXSEG; i++) uv.set([0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1], i * 12);
        sheath.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        this.charge = { kind, colour, limbs, left, lean: level === 'cheap', glow: sheath, core: layer(hot, 0.95), t: 0, age: 0, paths: [], sparks: [], trail: [] };
        this.charge.strike = 0.3;
        this.charge.cracks = this.crackSkin(kind, colour);
    },
    // Cracks of the rune's light across skin and armour. A second skin over the same bones, drawn only where the cracks
    // run, so nothing about the character's own materials changes and it costs nothing when no rune is awake. The pattern
    // is cut in the model's resting pose, so it stays put on the body as it moves.
    crackSkin(kind, colour) {
        const root = World3D?.playerKinematics?.state?.glbTarget?.root;
        const lean = this.fxLevel() === 'cheap';
        const uniforms = { uGrow: { value: 0 }, uGlow: { value: 1 }, uLow: { value: kind === 'rage' ? 0.85 : -1 }, uHigh: { value: kind === 'swift' ? 1.15 : 3 } };
        const material = this.solid(new THREE.MeshBasicMaterial({ color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        material.customProgramCacheKey = () => (lean ? 'runecracks-lean' : 'runecracks');
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position;');
            shader.fragmentShader = `${lean ? '#define LEAN_CRACKS' : ''}
                varying vec3 vRest; uniform float uGrow, uGlow, uLow, uHigh;
                vec3 cellAt(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
                // how far from the border between two cells: the borders are the cracks
                float crackAt(vec3 p) {
                #ifdef LEAN_CRACKS
                    return abs(sin(p.x * 1.7 + sin(p.y * 2.3)) + sin(p.y * 1.9 + sin(p.z * 2.9)) + sin(p.z * 2.1 + sin(p.x * 2.7))) * 0.3;
                #else
                    vec3 i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
                    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
                        vec3 g = vec3(float(x), float(y), float(z)); float d = length(g + cellAt(i + g) - f);
                        if (d < a) { b = a; a = d; } else if (d < b) b = d;
                    }
                    return b - a;
                #endif
                }
            ` + shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
                vec3 q = vRest + 0.028 * sin(vRest.yzx * 41.0) + 0.012 * sin(vRest.zxy * 97.0);
                float edge = crackAt(q * 8.0);
                float patches = smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(vRest.x * 13.0 + 1.3) * sin(vRest.y * 9.0) + 0.35 * sin(vRest.z * 17.0 + vRest.y * 5.0));
                // they break out from the heart and reach the hands and feet
                float spread = 1.0 - smoothstep(uGrow - 0.15, uGrow, distance(vRest, vec3(0.0, 1.32, 0.0)));
                float region = smoothstep(uLow - 0.12, uLow + 0.12, vRest.y) * (1.0 - smoothstep(uHigh - 0.12, uHigh + 0.12, vRest.y));
                float core = 1.0 - smoothstep(0.015, 0.065, edge), halo = 1.0 - smoothstep(0.02, 0.26, edge);
                float lit = (core + halo * 0.5) * spread * region * (0.25 + 0.75 * patches) * uGlow;
                if (lit < 0.02) discard;
                gl_FragColor = vec4(mix(gl_FragColor.rgb, vec3(1.0), core * core * 0.22), min(1.0, lit));`);
        };
        const skins = [], sources = [];
        root?.traverse((n) => { if (n.isSkinnedMesh && n.name && n.name !== 'runecracks') sources.push(n); });
        for (const src of sources) {
            const over = new THREE.SkinnedMesh(src.geometry, material);
            over.name = 'runecracks'; over.frustumCulled = false; over.renderOrder = 5;
            over.position.copy(src.position); over.quaternion.copy(src.quaternion); over.scale.copy(src.scale);
            over.bind(src.skeleton, src.bindMatrix);
            src.parent.add(over);
            skins.push({ over, src });
        }
        return { material, uniforms, skins };
    },
    softEdge() {
        if (this.soft) return this.soft;
        const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
        const g = cv.getContext('2d'), fade = g.createLinearGradient(0, 0, 0, 64);
        for (const [at, a] of [[0, 0], [0.25, 0.12], [0.5, 1], [0.75, 0.12], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
        g.fillStyle = fade; g.fillRect(0, 0, 4, 64);
        return (this.soft = new THREE.CanvasTexture(cv));
    },
    discharge() {
        const c = this.charge;
        if (!c) return;
        for (const m of [c.glow, c.core, c.halo].filter(Boolean)) { World3D.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
        for (const k of c.cracks?.skins || []) k.over.parent?.remove(k.over);
        c.cracks?.material.dispose();
        this.charge = null;
        const k = World3D?.playerKinematics?.state; if (k) k.timeScale = 1;
    },
    stepCharge(dt) {
        const c = this.charge;
        if (!c) return;
        if ((c.left -= dt) <= 0 || GameState.down || GameState.dead) { this.discharge(); return; }
        const k = World3D?.playerKinematics?.state; if (k) k.timeScale = this.haste() > 1 ? 1.25 : 1;
        // they flare as they open, then breathe; and gutter in the last three seconds
        const u = c.cracks?.uniforms;
        if (u) {
            u.uGrow.value = Math.min(2, c.age * 2.4);
            u.uGlow.value = (0.85 + 0.15 * Math.sin(c.age * 7) + (Math.random() < 0.06 ? 0.35 : 0) + Math.max(0, 0.6 - c.age)) * (c.left < 3 ? 0.4 + 0.6 * Math.abs(Math.sin(c.left * 9)) * c.left / 3 : 1);
            // a piece of armour taken off or put on takes its cracks with it
            for (const k of c.cracks.skins) k.over.visible = k.src.visible;
        }
        c.age += dt; c.t -= dt; c.dt = dt; c.strike = Math.max(0, (c.strike || 0) - dt);
        for (const p of c.sparks) { p.life -= dt; p.v.y -= 9 * dt; p.at.addScaledVector(p.v, dt); }
        c.sparks = c.sparks.filter((p) => p.life > 0);
        for (const t of c.trail) t.life -= dt;
        c.trail = c.trail.filter((t) => t.life > 0);
    },
    // throw the bolts afresh: shape is kept as offsets along the limb, so it rides the body until the next throw
    rollBolts(c) {
        const jit = (r) => new THREE.Vector3((Math.random() - 0.5) * r, (Math.random() - 0.5) * r, (Math.random() - 0.5) * r);
        c.paths = [];
        for (const chain of c.limbs) {
            if (Math.random() < 0.18) continue; // a limb goes dark now and then: the flicker sells it
            // the bolt winds round the outside of the limb, clear of skin and armour
            const points = [];
            let ang = Math.random() * 6.283;
            const wind = () => { ang += 0.3 + Math.random() * 0.9; const r = 0.12 + Math.random() * 0.12; return new THREE.Vector3(Math.cos(ang) * r, (Math.random() - 0.5) * 0.2, Math.sin(ang) * r); };
            for (let j = 0; j < chain.length - 1; j++) for (let s = 0; s < 4; s++) points.push({ a: chain[j], b: chain[j + 1], f: s / 4, off: wind() });
            points.push({ a: chain[chain.length - 2], b: chain[chain.length - 1], f: 1, off: jit(0.1) });
            const forks = [];
            for (let i = 0; i < (c.lean ? 0 : 2); i++) {
                const out = jit(1).normalize(); out.y = Math.abs(out.y) * 0.6;
                forks.push({ from: 1 + Math.floor(Math.random() * (points.length - 2)), steps: [1, 2, 3].map((n) => out.clone().multiplyScalar(0.18 * n).add(jit(0.18))) });
            }
            c.paths.push({ points, forks, width: 0.6 + Math.random() * 0.6 });
        }
        c.feet = Array.from({ length: c.lean ? 0 : 3 }, () => {
            const ang = Math.random() * 6.283;
            return [0.15, 0.45, 0.75, 1.1].map((d) => [Math.cos(ang) * d + (Math.random() - 0.5) * 0.22, Math.sin(ang) * d + (Math.random() - 0.5) * 0.22]);
        });
    },
    drawBolts() {
        const c = this.charge, body = World3D?.playerKinematics?.state?.glbTarget;
        if (c?.halo) c.halo.position.set(GameState.x, (World3D.sampleGroundHeight?.(GameState.x, GameState.z) || 0) + 0.12, GameState.z);
        if (!c?.glow || !body?.root || !World3D.camera) return;
        body.root.updateWorldMatrix(true, true);
        const bones = c.bones?.root === body.root ? c.bones : (c.bones = { root: body.root });
        const at = (name) => {
            if (bones[name] === undefined) bones[name] = body.root.getObjectByName(name) || null;
            return bones[name] ? bones[name].getWorldPosition(new THREE.Vector3()) : null;
        };
        const hips = at('Hips'), eye = World3D.camera.position;
        if (!hips) return;
        const thrown = c.t <= 0;
        if (thrown) { c.t = 0.055; this.rollBolts(c); }
        const G = c.glow.geometry.attributes.position, C = c.core.geometry.attributes.position;
        let n = 0;
        const d = new THREE.Vector3(), side = new THREE.Vector3(), look = new THREE.Vector3();
        const strip = (layer, v, p, q, wp, wq) => {
            d.subVectors(q, p); look.subVectors(eye, p); side.crossVectors(d, look).normalize();
            const x = side.x, y = side.y, z = side.z;
            layer.setXYZ(v, p.x + x * wp, p.y + y * wp, p.z + z * wp); layer.setXYZ(v + 1, p.x - x * wp, p.y - y * wp, p.z - z * wp);
            layer.setXYZ(v + 2, q.x + x * wq, q.y + y * wq, q.z + z * wq); layer.setXYZ(v + 3, q.x + x * wq, q.y + y * wq, q.z + z * wq);
            layer.setXYZ(v + 4, p.x - x * wp, p.y - y * wp, p.z - z * wp); layer.setXYZ(v + 5, q.x - x * wq, q.y - y * wq, q.z - z * wq);
        };
        const bolt = (pts, width) => {
            for (let i = 0; i < pts.length - 1 && n < this.MAXSEG; i++, n++) {
                const taper = (j) => width * (0.3 + 0.7 * Math.sin(Math.PI * (0.12 + 0.76 * j / (pts.length - 1))));
                strip(G, n * 6, pts[i], pts[i + 1], taper(i) * 0.11, taper(i + 1) * 0.11);
                strip(C, n * 6, pts[i], pts[i + 1], taper(i) * 0.016, taper(i + 1) * 0.016);
            }
        };
        const thick = c.kind === 'rage' ? 1.25 : c.kind === 'storm' ? 1.1 : 0.9;
        for (const path of c.paths) {
            const pts = [];
            for (const q of path.points) { const a = at(q.a), b = at(q.b); if (a && b) pts.push(a.lerp(b, q.f).add(q.off)); }
            if (pts.length < 2) continue;
            bolt(pts, thick * path.width);
            for (const f of path.forks) { const root = pts[Math.min(f.from, pts.length - 1)]; bolt([root, ...f.steps.map((o) => root.clone().add(o))], thick * path.width * 0.55); }
        }
        // crackle along the ground
        const ground = (x, z) => (World3D.sampleGroundHeight?.(x, z) || 0) + 0.12;
        for (const line of c.feet || []) bolt(line.map(([x, z]) => new THREE.Vector3(hips.x + x, ground(hips.x + x, hips.z + z), hips.z + z)), 0.55);
        // sparks off the hands and feet
        if (thrown) {
            const tips = c.kind === 'rage' ? ['LeftHand', 'RightHand'] : c.kind === 'swift' ? ['LeftFoot', 'RightFoot'] : ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot'];
            const from = at(tips[Math.floor(Math.random() * tips.length)]);
            if (from) for (let i = 0; i < 2; i++) c.sparks.push({ at: from.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 3.4, Math.random() * 2.6, (Math.random() - 0.5) * 3.4), life: 0.18 + Math.random() * 0.22 });
            // speed leaves a streak where the body has just been
            if (c.kind !== 'rage' && !c.lean) {
                if (c.last && c.last.distanceTo(hips) > 0.12) for (const h of [0.35, -0.1, -0.55]) c.trail.push({ a: c.last.clone().setY(c.last.y + h + (Math.random() - 0.5) * 0.2), b: hips.clone().setY(hips.y + h + (Math.random() - 0.5) * 0.2), life: 0.3 });
                c.last = hips.clone();
            }
        }
        for (const p of c.sparks) bolt([p.at, p.at.clone().addScaledVector(p.v, -0.035)], 0.7);
        for (const t of c.trail) bolt([t.a, t.a.clone().lerp(t.b, 0.5).add(new THREE.Vector3(0, (Math.random() - 0.5) * 0.16, 0)), t.b], t.life * 4);
        // the strike that wakes the runes
        if (c.strike > 0) {
            const pts = [];
            for (let i = 0; i <= 9; i++) pts.push(new THREE.Vector3(hips.x + (i % 9 ? (Math.random() - 0.5) * 0.7 : 0), hips.y + 7 * (1 - i / 9), hips.z + (i % 9 ? (Math.random() - 0.5) * 0.7 : 0)));
            bolt(pts, 3.2 * c.strike / 0.3 + 0.6);
        }
        for (const layer of [G, C]) layer.needsUpdate = true;
        c.glow.geometry.setDrawRange(0, n * 6); c.core.geometry.setDrawRange(0, n * 6);
        c.segments = n;
    },

    // ---------- the Black Tide: an army of one ----------
    // It spreads from where it was called, holds whatever it reaches and melts it away. Nothing it takes can rise or be
    // bound. The caster, their shadows and townsfolk are not touched.
    TIDE: { radius: 14, spread: 4, lasts: 10 },
    tideFx: null, tideHeld: [],
    blackTide(x, z) {
        if (!World3D?.scene) return;
        this.endTide();
        const SEG = 72, RINGS = 7, g = new THREE.Group(), pos = new Float32Array((1 + SEG * RINGS) * 3), idx = [];
        for (let i = 0; i < SEG; i++) idx.push(0, 1 + (i + 1) % SEG, 1 + i);
        for (let r = 0; r < RINGS - 1; r++) for (let i = 0; i < SEG; i++) {
            const a = 1 + r * SEG + i, b = 1 + r * SEG + (i + 1) % SEG, c = a + SEG, d = b + SEG;
            idx.push(a, d, c, a, b, d);
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
        const black = new THREE.MeshBasicMaterial({ color: 0x030106, transparent: true, opacity: 0.97, side: THREE.DoubleSide, depthWrite: false });
        const disc = new THREE.Mesh(geo, black); disc.frustumCulled = false;
        const lip = new THREE.BufferGeometry(); lip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 3), 3));
        const sheen = new THREE.LineBasicMaterial({ color: 0x8a4ad0, transparent: true, opacity: 0.9 });
        const edge = new THREE.LineLoop(lip, sheen); edge.frustumCulled = false;
        const bubble = new THREE.SphereGeometry(1, 7, 5), skin = new THREE.MeshBasicMaterial({ color: 0x1d0c33 });
        const bubbles = Array.from({ length: this.thinned(70) }, () => { const n = new THREE.Mesh(bubble, skin); n.userData = { a: Math.random() * 6.283, d: Math.sqrt(Math.random()), p: Math.random() * 6.283, s: 0.16 + Math.random() * 0.36 }; return n; });
        const rim = new THREE.MeshBasicMaterial({ color: 0x4a1c80, transparent: true, opacity: 0.45, side: THREE.BackSide, depthWrite: false });
        for (const m of [black, sheen, skin, rim]) this.solid(m);
        g.add(disc, edge, ...bubbles);
        World3D.scene.add(g);
        this.tideFx = { x, z, t: 0, g, geo, lip, black, sheen, bubble, skin, rim, bubbles, SEG, RINGS, extra: [rim] };
        this.tideHeld = [];
        BetaUI.toast('The black tide rises.');
    },
    endTide() {
        const T = this.tideFx;
        if (!T) return;
        World3D.scene.remove(T.g);
        for (const d of [T.geo, T.lip, T.black, T.sheen, T.bubble, T.skin, ...T.extra]) d.dispose();
        this.tideFx = null; this.tideHeld = [];
    },
    stepTide(dt) {
        const T = this.tideFx;
        if (!T) return;
        const { radius, spread, lasts } = this.TIDE;
        T.t += dt;
        if (T.t > lasts) { this.endTide(); return; }
        const ebb = Math.min(1, (lasts - T.t) / 2), R = radius * (1 - (1 - Math.min(1, T.t / spread)) ** 2) * (0.35 + 0.65 * ebb);
        const ground = (x, z) => (World3D.sampleGroundHeight?.(x, z) || 0);
        const lap = (a) => 1 + 0.09 * Math.sin(a * 5 + T.t * 2.1) + 0.06 * Math.sin(a * 11 - T.t * 3.4) + 0.05 * Math.sin(a * 3 + T.t);
        const P = T.geo.attributes.position, L = T.lip.attributes.position;
        P.setXYZ(0, T.x, ground(T.x, T.z) + 0.2, T.z);
        for (let r = 0; r < T.RINGS; r++) for (let i = 0; i < T.SEG; i++) {
            const a = i / T.SEG * Math.PI * 2, f = (r + 1) / T.RINGS, d = R * f * (1 + (lap(a) - 1) * f);
            const px = T.x + Math.cos(a) * d, pz = T.z + Math.sin(a) * d;
            const y = ground(px, pz) + 0.16 + 0.07 * Math.sin(d * 1.9 - T.t * 4) * f;
            P.setXYZ(1 + r * T.SEG + i, px, y, pz);
            if (r === T.RINGS - 1) L.setXYZ(i, px, y + 0.03, pz);
        }
        P.needsUpdate = true; L.needsUpdate = true;
        T.black.opacity = 0.97 * ebb; T.sheen.opacity = 0.9 * ebb;
        for (const n of T.bubbles) {
            const u = n.userData, d = u.d * R, px = T.x + Math.cos(u.a) * d, pz = T.z + Math.sin(u.a) * d, swell = Math.max(0, Math.sin(T.t * 2.6 + u.p));
            n.position.set(px, ground(px, pz) + 0.14, pz); n.scale.set(u.s * (0.6 + swell), u.s * swell * ebb, u.s * (0.6 + swell));
        }
        // whatever it touches is caught
        for (const f of this.foes(T.x, T.z, R)) if (!this.tideHeld.some((c) => c.f.e === f.e)) {
            const e = f.e, kind = f.threat ? 'threat' : f.wolf ? 'wolf' : f.bear ? 'bear' : f.snake ? 'snake' : f.leaf ? 'leaf' : 'actor';
            const c = { f, x: e.x, z: e.z, gy: ground(e.x, e.z), sunk: 0, bite: 0, mesh: typeof FXDirector !== 'undefined' ? FXDirector.meshOf({ e, kind }) : null, arms: new THREE.Group() };
            // tongues of it climb the body
            const arm = new THREE.ConeGeometry(0.22, 2.1, 6).translate(0, 1.05, 0); T.extra.push(arm);
            for (let k = 0; k < 5; k++) { const n = new THREE.Mesh(arm, T.black); const a = k / 5 * Math.PI * 2; n.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6); n.rotation.set(-Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42); n.add(new THREE.Mesh(arm, T.rim)).children[0].scale.set(1.25, 1.02, 1.25); c.arms.add(n); }
            c.arms.position.set(e.x, c.gy, e.z); T.g.add(c.arms);
            this.tideHeld.push(c);
        }
        this.tideHeld = this.tideHeld.filter((c) => {
            const e = c.f.e;
            c.arms.scale.y = Math.min(1, (c.arms.scale.y > 0.99 ? 1 : c.arms.scale.y * 0.5) + dt * 2);
            if (e.isKO) { T.g.remove(c.arms); return false; }
            e.x = c.x; e.z = c.z; e.atkCooldown = Math.max(e.atkCooldown || 0, 1);
            c.sunk = Math.min(1.1, c.sunk + dt * 0.4); c.bite -= dt;
            if (c.bite <= 0) {
                c.bite = 0.4;
                this.echoing = true; this.harm(c.f, 15 + (e.maxHp || e.hp || 100) * 0.08); this.echoing = false;
                this.miasma(e.x, e.z, 3);
                // melted: it does not get up, and there is nothing left to bind
                if (e.isKO) { e.echoReady = 0; if (e.kind === 'WENDIGO') e.burned = true; }
            }
            return true;
        });
    },

    // ---------- the middle arrays: each one takes hold of a fight in one way ----------
    // the nearest foe ahead of the caster, else the nearest at all
    ahead(x, z, h, radius = 18) {
        const near = this.foes(x, z, radius);
        return near.find((f) => Math.cos(Math.atan2(f.e.x - x, f.e.z - z) - h) > 0.5) || near[0] || null;
    },
    volley(x, z, h, colour, dmg) {
        // the lances leave from either side of the caster and close on the mark
        for (let i = 0; i < 6; i++) this.after(i * 0.14, () => {
            const side = (i % 2 ? 1 : -1) * (1 + (i % 3) * 0.7);
            this.bolt(GameState.x + Math.cos(h) * side, GameState.z - Math.sin(h) * side, h, colour, dmg);
        });
    },
    cage(x, z, h, colour, dmg) {
        const aim = this.ahead(x, z, h), cx = aim ? aim.e.x : x + Math.sin(h) * 7, cz = aim ? aim.e.z : z + Math.cos(h) * 7;
        const radius = 3.2, held = this.foes(cx, cz, radius).map((f) => ({ f, burned: 0 }));
        const gy = World3D?.sampleGroundHeight?.(cx, cz) || 0, g = new THREE.Group();
        const bar = new THREE.CylinderGeometry(0.05, 0.08, 2.6, 5), m = this.mat(colour, 0.85);
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, n = new THREE.Mesh(bar, m); n.position.set(Math.cos(a) * radius, 1.3, Math.sin(a) * radius); g.add(n); }
        for (const y of [0.9, 2.5]) { const n = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.04, 4, 48), m); n.rotation.x = Math.PI / 2; n.position.y = y; g.add(n); }
        g.position.set(cx, gy, cz);
        // a group has no geometry or material of its own to free when the working ends
        g.geometry = { dispose: () => g.children.forEach((n) => n.geometry.dispose()) }; g.material = m;
        this.add(g, 5, (f, u, dt) => {
            g.scale.y = Math.min(1, u * 8) * Math.min(1, (1 - u) * 8) + 0.01;
            for (const h2 of held) {
                const e = h2.f.e, dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz), wall = radius - 0.5;
                h2.burned -= dt;
                if (e.isKO || d <= wall) continue;
                e.x = cx + dx / d * wall; e.z = cz + dz / d * wall;
                if (h2.burned <= 0) { h2.burned = 0.8; this.harm(h2.f, dmg); this.embers(e.x, gy + 1, e.z, colour, 14, 2.5); }
            }
        });
        this.ring(cx, cz, colour, radius, 0.6);
        if (!held.length) BetaUI.toast('The cage closes on nothing.');
    },
    bladeRing(x, z, h, colour, dmg) {
        const aim = this.ahead(x, z, h);
        if (!aim) { BetaUI.toast('The blades find no one.'); return; }
        const e = aim.e, count = 10, blade = new THREE.ConeGeometry(0.09, 1.3, 4).rotateX(Math.PI / 2), m = this.mat(colour, 0.95), g = new THREE.Group();
        for (let i = 0; i < count; i++) g.add(new THREE.Mesh(blade, m));
        g.geometry = blade; g.material = m;
        let struck = false;
        this.add(g, 1.5, (f, u) => {
            // stand out, turn, then drive in
            const out = u < 0.6 ? 2.6 : Math.max(0.35, 2.6 - (u - 0.6) / 0.18 * 2.25), turn = u * 3.5;
            g.position.set(e.x, (World3D.sampleGroundHeight?.(e.x, e.z) || 0) + 1.1, e.z);
            g.children.forEach((n, i) => {
                const a = i / count * Math.PI * 2 + turn, grow = Math.min(1, Math.max(0, u * 6 - i * 0.12));
                n.position.set(Math.sin(a) * out, (i % 3 - 1) * 0.3, Math.cos(a) * out); n.rotation.y = a + Math.PI; n.scale.setScalar(grow + 0.01);
            });
            m.opacity = u > 0.85 ? (1 - u) / 0.15 : 0.95;
            if (!struck && u >= 0.78) { struck = true; this.harm(aim, dmg); this.embers(e.x, g.position.y, e.z, colour, 40, 5); this.ring(e.x, e.z, colour, 2, 0.4); }
        });
    },
    seize(x, z, h, colour, dmg) {
        const aim = this.ahead(x, z, h, 14);
        if (!aim) { BetaUI.toast('The hand closes on nothing.'); return; }
        const e = aim.e, from = { x: e.x, z: e.z }, other = this.foes(e.x, e.z, 9).find((f) => f.e !== e);
        const to = other ? { x: other.e.x, z: other.e.z } : from;
        const geo = new THREE.TorusGeometry(0.75, 0.06, 5, 24), m = this.mat(colour, 0.9), band = new THREE.Mesh(geo, m);
        band.rotation.x = Math.PI / 2;
        let done = false;
        this.add(band, 1.7, (f, u) => {
            const gy = World3D.sampleGroundHeight?.(e.x, e.z) || 0;
            // up, hang, then down hard: toward the other foe if there is one
            const lift = u < 0.3 ? u / 0.3 : u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.17), go = Math.max(0, Math.min(1, (u - 0.65) / 0.17));
            if (!done) { e.x = from.x + (to.x - from.x) * go; e.z = from.z + (to.z - from.z) * go; }
            const mesh = typeof FXDirector !== 'undefined' ? FXDirector.meshOf({ e, kind: aim.threat ? 'threat' : aim.wolf ? 'wolf' : aim.bear ? 'bear' : aim.snake ? 'snake' : aim.leaf ? 'leaf' : 'actor' }) : null;
            this.lifted = mesh && !done ? { mesh, e, y: gy + lift * 2.4 } : null;
            band.position.set(e.x, gy + lift * 2.4 + 1, e.z); band.rotation.z += 0.2; m.opacity = u > 0.85 ? (1 - u) / 0.15 : 0.9;
            if (!done && u >= 0.82) {
                done = true; this.lifted = null; if (mesh) mesh.position.y = gy;
                this.harm(aim, dmg); if (other && !other.e.isKO) this.harm(other, dmg * 0.6);
                this.ring(e.x, e.z, colour, 2.5, 0.5); this.embers(e.x, gy + 0.3, e.z, colour, 36, 4.5); this.miasma(e.x, e.z, 12);
            }
        });
    },
    // the world sets each model back on the ground every frame, so a held foe is raised again just before drawing
    pose() {
        this.drawBolts();
        // foes caught in the tide sink into it
        for (const c of this.tideHeld || []) if (c.mesh) c.mesh.position.y = c.gy + 0.14 - c.sunk;
        const w = this.wing3d, body = World3D?.playerKinematics?.state?.glbTarget?.root;
        if (w && body) {
            const h = GameState.heading, beat = Math.sin(performance.now() / 260) * 0.12;
            w.position.set(body.position.x - Math.sin(h) * 0.22, body.position.y + (this.union > 0 ? 1.9 : 1.45), body.position.z - Math.cos(h) * 0.22);
            w.rotation.set(0, h, -beat - (this.leapT > 0 ? 0.35 : 0));
        }
        const l = this.lifted;
        if (l) l.mesh.position.set(l.e.x, l.y, l.e.z);
    },
    cowed: [],
    dread(x, z, colour) {
        const span = 6 + this.level('dread');
        for (const f of this.foes(x, z, 11)) {
            const e = f.e;
            if (this.cowed.some((c) => c.e === e)) continue;
            const weak = !f.bear && !e.alpha && (e.maxHp || e.hp || 100) <= 100;
            const c = { e, f, weak, left: span, att: e.meleeAtt };
            if (!weak && e.meleeAtt) e.meleeAtt = e.meleeAtt * 0.5;
            if (f.wolf && weak && e.pack) { e.pack.state = 'flee'; e.pack.t = span; }
            this.cowed.push(c);
        }
        this.ring(x, z, colour, 11, 0.9); this.miasma(x, z, 30);
    },
    stepDread(dt) {
        this.cowed = this.cowed.filter((c) => {
            const e = c.e;
            c.left -= dt; c.mark = (c.mark || 0) - dt;
            if (c.left <= 0 || e.isKO) { if (c.att !== undefined) e.meleeAtt = c.att; return false; }
            if (c.mark <= 0) { c.mark = 0.7; this.mark(e.x, (World3D?.sampleGroundHeight?.(e.x, e.z) || 0) + 2.2, e.z, 'ᛈ', 0xc02850, 0.6, 0.7); }
            if (c.weak) {
                const dx = e.x - GameState.x, dz = e.z - GameState.z, d = Math.hypot(dx, dz) || 1;
                const pos = { x: e.x + dx / d * 4.2 * dt, y: 0, z: e.z + dz / d * 4.2 * dt };
                World3D?.resolveSolidCollisions?.(pos, null, 0.45);
                e.x = pos.x; e.z = pos.z; e.atkCooldown = Math.max(e.atkCooldown || 0, 0.5);
            } else {
                // the strong hold their ground but hesitate
                if (e.atkCooldown > 0) e.atkCooldown += dt * 0.5;
            }
            return true;
        });
    },

    // ---------- effects ----------
    mat(colour, opacity = 0.9) { return this.solid(new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); },
    // effects opt out of the fade that thins whatever stands between the camera and the player
    solid(m) { m.userData.seeThrough = false; return m; },
    add(mesh, life, tick) { World3D.scene.add(mesh); this.fx.push({ mesh, life, max: life, tick }); return mesh; },
    STROKES: {
        'ᚲ': [[[1, -1], [-1, 0], [1, 1]]],
        'ᚠ': [[[-0.6, -1], [-0.6, 1]], [[-0.6, -0.2], [0.8, -1]], [[-0.6, 0.4], [0.8, -0.4]]], 'ᚷ': [[[-0.8, -1], [0.8, 1]], [[0.8, -1], [-0.8, 1]]],
        'ᚹ': [[[-0.6, 1], [-0.6, -1], [0.6, -0.5], [-0.6, 0]]], 'ᚾ': [[[0, -1], [0, 1]], [[-0.7, -0.4], [0.7, 0.3]]], 'ᛃ': [[[0.2, -1], [-0.7, -0.45], [0.2, 0.1]], [[-0.2, -0.1], [0.7, 0.45], [-0.2, 1]]],
        'ᛇ': [[[0.7, -0.55], [0, -1], [0, 1], [-0.7, 0.55]]], 'ᛈ': [[[0.8, -0.6], [0.2, -1], [-0.6, -0.5], [-0.6, 0.5], [0.2, 1], [0.8, 0.6]]], 'ᛖ': [[[-0.8, 1], [-0.8, -1], [0, -0.3], [0.8, -1], [0.8, 1]]],
        'ᛗ': [[[-0.8, 1], [-0.8, -1], [0.8, 0]], [[-0.8, 0], [0.8, -1], [0.8, 1]]], 'ᛜ': [[[0, -0.8], [0.8, 0], [0, 0.8], [-0.8, 0], [0, -0.8]]], 'ᛞ': [[[-0.8, 1], [-0.8, -1], [0.8, 1], [0.8, -1], [-0.8, 1]]], 'ᚦ': [[[-0.6, -1], [-0.6, 1]], [[-0.6, -0.5], [0.8, 0], [-0.6, 0.5]]],
        'ᚺ': [[[-0.8, -1], [-0.8, 1]], [[0.8, -1], [0.8, 1]], [[-0.8, -0.35], [0.8, 0.35]]], 'ᚨ': [[[-0.5, 1], [-0.5, -1], [0.8, -0.35]], [[-0.5, -0.35], [0.8, 0.3]]],
        'ᛒ': [[[-0.6, 1], [-0.6, -1], [0.7, -0.5], [-0.6, 0], [0.7, 0.5], [-0.6, 1]]], 'ᛉ': [[[0, 1], [0, -1]], [[-1, -1], [0, 0], [1, -1]]], 'ᛁ': [[[0, -1], [0, 1]]],
        'ᚢ': [[[-1, 1], [-1, -1], [1, 0], [1, 1]]], 'ᛚ': [[[-0.5, 1], [-0.5, -1], [1, -0.2]]], 'ᚱ': [[[-1, 1], [-1, -1], [1, -0.6], [-1, 0], [1, 1]]],
        'ᛊ': [[[1, -1], [-1, -0.4], [1, 0.3], [-1, 1]]], 'ᛟ': [[[-1, 1], [1, -0.3], [0, -1], [-1, -0.3], [1, 1]]], 'ᛏ': [[[0, 1], [0, -1]], [[-1, -0.3], [0, -1], [1, -0.3]]]
    },
    // the rune itself, scribed on the ground under the caster
    sigil(x, z, glyph, colour, radius = 1.7, life = 1.1) {
        if (!World3D?.scene) return;
        const cache = this.glyphs || (this.glyphs = {});
        if (!cache[glyph]) {
            const c = document.createElement('canvas'); c.width = c.height = 256;
            const g = c.getContext('2d');
            g.strokeStyle = '#fff';
            for (const [r, w] of [[125, 3], [74, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
            // the cast rune, cut eight times round the band: drawn as strokes so no rune font is needed
            g.lineWidth = 7; g.lineCap = 'round';
            for (let i = 0; i < 8; i++) {
                g.save(); g.translate(128, 128); g.rotate(i / 8 * Math.PI * 2); g.translate(0, -100);
                for (const line of this.STROKES[glyph] || []) { g.beginPath(); line.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x * 14, y * 19)); g.stroke(); }
                g.restore();
            }
            cache[glyph] = new THREE.CanvasTexture(c);
        }
        const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), this.mat(colour));
        m.material.map = cache[glyph];
        m.rotation.x = -Math.PI / 2; m.position.set(x, (World3D.sampleGroundHeight?.(x, z) || 0) + 0.1, z);
        this.add(m, life, (f, u, dt) => { m.rotation.z += dt * 1.4; m.scale.setScalar(0.6 + 0.4 * Math.min(1, u * 5)); m.material.opacity = Math.min(0.55, (1 - u)); });
    },
    // a spray of sparks that rises, falls and dies
    embers(x, y, z, colour, count = 24, speed = 3.5, life = 0.7) {
        if (!World3D?.scene || !(count = this.thinned(count))) return;
        const at = new Float32Array(count * 3), vel = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            at.set([x, y, z], i * 3);
            const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
            vel.set([Math.cos(a) * v, Math.random() * speed, Math.sin(a) * v], i * 3);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
        const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: colour, size: 0.22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.frustumCulled = false;
        this.add(m, life, (f, u, dt) => {
            for (let i = 0; i < count; i++) { vel[i * 3 + 1] -= 6 * dt; for (let k = 0; k < 3; k++) at[i * 3 + k] += vel[i * 3 + k] * dt; }
            geo.attributes.position.needsUpdate = true; m.material.opacity = 1 - u;
        });
    },
    ring(x, z, colour, radius, life) {
        if (!World3D?.scene) return;
        const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), this.mat(colour));
        m.rotation.x = -Math.PI / 2; m.position.set(x, (World3D.sampleGroundHeight?.(x, z) || 0) + 0.12, z);
        this.add(m, life, (f, u) => { m.scale.setScalar(0.3 + radius * u); m.material.opacity = 0.9 * (1 - u); });
    },
    pillar(x, z, colour) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 9, 20, 1, true), this.mat(colour, 0.6));
        m.position.set(x, (World3D.sampleGroundHeight?.(x, z) || 0) + 4.5, z);
        this.add(m, 1, (f, u) => { m.material.opacity = 0.6 * (1 - u); m.scale.set(1 + u, 1, 1 + u); });
    },
    shell(colour) {
        if (this.shellFx) this.shellFx.life = 0;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), this.mat(colour, 0.22));
        m.material.wireframe = true;
        this.add(m, 30, (f) => { m.position.set(GameState.x, (World3D.playerMesh?.position.y || 0) + 1.05, GameState.z); m.rotation.y += 0.02; if (!(this.ward > 0)) f.life = 0; });
        this.shellFx = this.fx[this.fx.length - 1];
    },
    bolt(x, z, h, colour, dmg) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 10), this.mat(colour, 1));
        const y = (World3D.sampleGroundHeight?.(x, z) || 0) + 1.25;
        // lean toward a foe roughly ahead
        const aim = this.foes(x, z, 22).find((f) => Math.cos(Math.atan2(f.e.x - x, f.e.z - z) - h) > 0.86);
        if (aim) h = Math.atan2(aim.e.x - x, aim.e.z - z);
        m.position.set(x + Math.sin(h) * 0.8, y, z + Math.cos(h) * 0.8);
        m.rotation.order = 'YXZ'; m.rotation.set(Math.PI / 2, h, 0);
        this.add(m, 1.1, (f, u, dt) => {
            m.position.x += Math.sin(h) * 26 * dt; m.position.z += Math.cos(h) * 26 * dt;
            this.embers(m.position.x, m.position.y, m.position.z, colour, 3, 0.7, 0.3);
            const hit = this.foes(m.position.x, m.position.z, 1.1)[0];
            if (hit) { this.embers(m.position.x, m.position.y, m.position.z, colour, 40, 5); hit.e.burn = 3; this.harm(hit, dmg); this.ring(hit.e.x, hit.e.z, colour, 2, 0.4); f.life = 0; }
        });
    },
    fold(x, z, h, colour, dmg) {
        const pos = { x: x + Math.sin(h) * 9, y: GameState._lastWorldY ?? 0, z: z + Math.cos(h) * 9 };
        World3D.resolveSolidCollisions?.(pos, null, 0.45);
        for (const f of this.foes((x + pos.x) / 2, (z + pos.z) / 2, 6)) {
            const t = Math.max(0, Math.min(1, ((f.e.x - x) * (pos.x - x) + (f.e.z - z) * (pos.z - z)) / Math.max(1, (pos.x - x) ** 2 + (pos.z - z) ** 2)));
            if (Math.hypot(f.e.x - (x + (pos.x - x) * t), f.e.z - (z + (pos.z - z) * t)) < 1.6) this.harm(f, dmg);
        }
        this.ring(x, z, colour, 1.5, 0.5); this.ring(pos.x, pos.z, colour, 1.5, 0.5);
        GameState.x = pos.x; GameState.z = pos.z;
        const k = World3D.playerKinematics?.state?.pos; if (k) { k.x = pos.x; k.z = pos.z; }
    },

    // ---------- each tick ----------
    step(dt) {
        const s = this.s();
        s.focus = Math.min(this.maxFocus(), s.focus + (3 + s.tier * 0.5) * dt);
        for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
        s.study = Math.max(0, (s.study || 0) - dt); this.veil = Math.max(0, this.veil - dt); this.still = Math.max(0, this.still - dt);
        this.forge = Math.max(0, this.forge - dt); this.forgeFire = Math.max(0, (this.forgeFire || 0) - dt);
        if (typeof Stealth !== 'undefined' && Stealth.crouched() && WorldNodesSystem.actors.some((a) => a.mind && a.mind.aware < 0.3 && Math.hypot(a.x - GameState.x, a.z - GameState.z) < 14)) s.sneak += dt;
        for (const e of [...HostileThreatsSystem.threats, ...WorldNodesSystem.actors]) {
            // anything hostile that falls, by any weapon, can be bound for a short while
            if (!e.isKO) { if (e.echoReady !== undefined) delete e.echoReady; }
            else if (e.echoReady === undefined && e.hp <= 0 && (e.role === undefined || /^HOSTILE_/.test(e.actorCategory))) e.echoReady = 40;
            if (e.echoReady > 0) e.echoReady -= dt;
            if (e.chill > 0) e.chill -= dt;
            if (e.burn > 0 && !e.isKO) { e.burn -= dt; this.harm({ e, threat: e.kind !== undefined && e.role === undefined }, 6 * dt); }
        }
        const due = [];
        this.later = this.later.filter((l) => (l.t -= dt) > 0 || (due.push(l), false));
        for (const l of due) l.fn();
        if (this.mend > 0 && !GameState.down) { this.mend -= dt; GameState.hp = Math.min(GameState.maxHp || 100, GameState.hp + this.mendRate * dt); BetaUI?.syncHud?.(); }
        this.auraT = (this.auraT || 0) - dt;
        if (this.auraT <= 0 && (this.forge > 0 || this.mend > 0)) {
            this.auraT = 0.14;
            const a = Math.random() * 6.3, mending = this.mend > 0;
            this.embers(GameState.x + Math.cos(a) * 0.5, (World3D?.playerMesh?.position.y || 0) + 0.3 + Math.random(), GameState.z + Math.sin(a) * 0.5, mending ? 0xf0c040 : 0xff3018, 6, 1.6, 0.8);
        }
        this.stepEchoes(dt);
        this.stepArmy(dt);
        this.stepDread(dt);
        this.stepCrow(dt);
        this.stepCharge(dt);
        this.stepTide(dt);
        this.fx = this.fx.filter((f) => {
            f.life -= dt;
            if (f.life > 0) f.tick(f, 1 - f.life / f.max, dt);
            if (f.life > 0) return true;
            World3D.scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose();
            return false;
        });
        this.ensureCarvers();
        this.daily();
        this.hudT = (this.hudT || 0) - dt;
        if (this.hudT <= 0) { this.hudT = 0.2; this.hud(); if (this.panel) this.draw(); }
    },

    // ---------- the Crow's Eye ----------
    hud() {
        const s = this.s();
        if (!s.learned.length) { this.bar?.remove(); this.bar = null; return; }
        if (!this.bar) {
            this.bar = document.createElement('div');
            this.bar.style.cssText = 'position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:41;pointer-events:none;font:13px Georgia,serif;color:#f1e4c8;background:rgba(12,10,14,.72);border:1px solid #5b4a2c;border-radius:6px;padding:5px 10px;white-space:nowrap';
            document.body.appendChild(this.bar);
        }
        const r = this.rune(s.sel), c = this.cool[s.sel] || 0;
        const bind = s.bindWith && this.bindKey(s.sel, s.bindWith);
        this.bar.textContent = `${r.glyph} ${bind ? this.BINDS[bind].name : r.name}  ·  focus ${Math.floor(s.focus)}/${this.maxFocus()}${c > 0.05 ? `  ·  ${c.toFixed(0)}s` : ''}${this.ward > 0 ? `  ·  ward ${Math.ceil(this.ward)}` : ''}${this.echoes.length ? `  ·  echoes ${this.echoes.length}` : ''}${this.legion.length ? `  ·  shadows ${this.legion.length}` : ''}`;
    },
    cycle() {
        const s = this.s(), list = this.known();
        if (!list.length) return this.toggle(true);
        s.sel = list[(list.findIndex((r) => r.id === s.sel) + 1) % list.length].id;
        this.hud();
    },
    toggle(open = !this.panel) {
        if (!open) { this.panel?.remove(); this.panel = null; return; }
        if (!this.panel) {
            this.panel = document.createElement('div');
            this.panel.style.cssText = 'position:fixed;right:16px;top:70px;width:340px;max-height:74vh;overflow:auto;z-index:60;font:13px/1.45 Georgia,serif;color:#dbeafe;background:rgba(6,14,28,.93);border:1px solid #52b8ff;box-shadow:0 0 24px rgba(82,184,255,.35);border-radius:4px;padding:14px';
            this.panel.addEventListener('click', (e) => {
                const b = e.target.closest('[data-act]');
                if (!b) return;
                const [act, id] = [b.dataset.act, b.dataset.id];
                if (act === 'up') this.upgrade(id);
                else if (act === 'sel') this.s().sel = id;
                else if (act === 'bind') this.s().bindWith = this.s().bindWith === id ? null : id;
                else if (act === 'read') this.reading = this.reading === id ? null : id;
                else if (act === 'loose') this.release(Number(id));
                else if (act === 'close') return this.toggle(false);
                this.draw(); this.hud();
            });
            document.body.appendChild(this.panel);
        }
        this.draw();
    },
    draw() {
        if (!this.panel) return;
        const s = this.s(), d = this.daily(), t = this.TRIALS[s.tier + 1];
        const btn = (act, id, label, on) => `<button data-act="${act}" data-id="${id}" style="margin-left:4px;font:12px Georgia;background:${on ? '#1d5f96' : '#0b2036'};color:#dbeafe;border:1px solid #52b8ff;border-radius:3px;cursor:pointer">${label}</button>`;
        const prog = t ? [['casts', 'casts'], ['kills', 'foes'], ['binds', 'binds'], ['echoes', 'echoes'], ['sneak', 'unseen s']].filter(([k]) => t[k]).map(([k, l]) => `${l} ${Math.floor(Math.min(s[k === 'echoes' ? 'raised' : k], t[k]))}/${t[k]}`).join(' · ') : '';
        const html = `<div style="letter-spacing:.14em;color:#7fd0ff">THE CROW'S EYE ${btn('close', '', '×')}</div>
<div style="font-size:17px">Tier ${s.tier} · ${this.RANKS[s.tier]}</div>
<div>Focus ${Math.floor(s.focus)}/${this.maxFocus()} · Carving points ${s.points}</div>
<div><b>Runic Casting</b> ${this.skill().toFixed(1)}/200${t?.skill ? ` · next tier needs ${t.skill}` : ''}</div>
<hr style="border-color:#1d3a5c">
${t ? `<div><b>Next trial</b> ${t.text}</div><div style="opacity:.75">${prog}</div><div style="opacity:.75">${this.trialMet() ? 'Trial met. A rune scholar can carve your next tier.' : 'Only a rune scholar can carve a tier or teach a rune.'}</div>` : '<div>Every tier is carved.</div>'}
<div style="margin-top:6px"><b>Daily trial</b> ${d.label}: ${Math.floor(Math.min(d.need, s[d.key] - d.from))}/${d.need}${d.done ? ' ✓' : ''}</div>
<hr style="border-color:#1d3a5c">
${this.army().length ? `<div style="margin-bottom:6px"><b style="color:#b79cff">Shadow army ${this.army().length}/${this.armyCap()}</b>${s.stowed ? ' · in your shadow' : ''}${this.army().map((u, i) => `<br>${this.SHADOWS[u.kind].title}: ${u.name} ${u.down > 0 ? '(gathering)' : `${Math.ceil(Math.max(0, u.hp))} hp`} ${btn('loose', i, 'release', false)}`).join('')}</div>` : ''}
${this.RUNES.map((r) => !this.knows(r.id) ? `<div style="opacity:.35">${r.glyph} ${r.tier > s.tier ? `Tier ${r.tier}: not yet carved` : `${r.name}: learn it from a rune scholar (${this.fee(r.id)}T)`}</div>` : `<div style="margin-bottom:5px"><span style="font-size:17px;color:#${r.colour.toString(16).padStart(6, '0')}">${r.glyph}</span> ${r.name} ${'◆'.repeat(this.level(r.id))}<br><span style="opacity:.7">${r.text}</span><br>${this.risk(r.id).strength < 1 ? `<span style="color:#f0a878">breaks ${Math.round(this.risk(r.id).breaks * 100)}% · misfires ${Math.round(this.risk(r.id).misfires * 100)}% · ${Math.round(this.risk(r.id).strength * 100)}% strength</span><br>` : ''}${btn('sel', r.id, 'ready', s.sel === r.id)}${btn('up', r.id, 'deepen', false)}${btn('read', r.id, `array ${this.arrayFor(r.id).size}`, this.reading === r.id)}${s.tier >= 4 ? btn('bind', r.id, 'bind', s.bindWith === r.id) : ''}${this.reading === r.id ? this.arrayPage(r.id) : ''}</div>`).join('')}
<div style="opacity:.6">[;] next rune · ['] cast · [/] close</div>`;
        if (html !== this.lastHtml || !this.panel.firstChild) { this.panel.innerHTML = html; this.lastHtml = html; }
    }
};
