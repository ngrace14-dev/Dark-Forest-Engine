// Saving: the game writes itself to this device (autosave and on request) and can be exported to a file.
// Only the listed state is stored, so new content in an update is never overwritten by an old save.
const SaveSystem = {
    KEY: 'dark_forest_save_v1',
    VERSION: 1,
    AUTOSAVE_MS: 15 * 60000,
    armed: false,       // nothing is written until the player has chosen to continue or start anew
    screen: null,
    lastError: '',
    lastWrite: 0,

    // GameState fields that describe the moment rather than the game
    TRANSIENT: ['activeModal', 'activeTab', 'masterSection', 'charSubTab', 'itemFilter', 'itemSearch', 'magicFilter', 'skillFilter',
        'vx', 'vy', 'vz', 'onGround', 'onWall', 'wallNormal', 'lastWallNormal', 'wallSide', 'wallTilt', 'coyoteTimer',
        'jumpQueued', 'jumpHeld', 'jumpReleased', 'jumpScaleX', 'jumpScaleY', 'speedFov', 'focusActive', 'classicCinema', 'fxSettings'],

    parts() {
        const o = (fn) => { try { return fn(); } catch (_) { return null; } };
        const list = [
            ['history', o(() => CompactedHistoryEngine), ['packets', 'tombstones', 'decayMode']],
            ['flora', o(() => FloraSystem), ['nodes', 'harvestedCount']],
            ['cascade', o(() => FractalCascadeSystem), ['tileDeaths', 'cascades', 'guildContracts']],
            ['tiles', o(() => TileGrid5x5), ['visitedTiles', 'lostActors', 'currentTileKey']],
            ['geometer', o(() => GeometerSystem), ['geologicalDissonance', 'manifested', 'calcificationStage', 'slain', 'entropyMultiplier', 'x', 'z']],
            ['void', o(() => MicroPhysicsAndVoid), ['materialPermutations', 'phaseBreaches', 'corruptionZones', 'voidTaint', 'weibullBloomMult', 'shatterCount', 'voidFractures']],
            ['whispers', o(() => TavernWhisperAndDossier), ['whispers', 'knownCharacters']],
            ['contracts', o(() => ContractHunterSystem), ['activeContract', 'history']],
            ['guild', o(() => GuildAndPoliticsSystem), ['guildRankIdx', 'tropesCompleted', 'patronHouseId', 'allegianceHistory', 'exposedTraps']],
            ['korvan', o(() => KorvanSystem), ['heraldWendigos', 'vampirePurgatoryCount']],
            ['huntsman', o(() => HuntsmanMantleSystem), ['holderName', 'lastHarvestedStats', 'refugeesDiverted', 'scornHoursRemaining', 'markedTargets']],
            ['people', o(() => WorldNodesSystem), ['actors', 'questBoards', 'cages', 'carriedActorId']],
            ['shade', o(() => EntropyShadeSystem), ['x', 'z', 'currentVillageIdx', 'visitedThisShift', 'mutationsTriggered']],
            ['time', o(() => RelativityTimeSystem), ['inTimeDilation', 'dilationDaysRemaining', 'horizonRotationDeg']],
            ['seed', o(() => HeraldSeedLifecycle), ['seedNode', 'carryingSeed', 'defenseTimer', 'ambushStalkers']],
            ['agendas', o(() => NavigationAgendaSystem), ['worldFeed', 'deliveriesCount', 'npcTradesCount', 'snitchCount', 'barrierBlocksCount']],
            ['shift', o(() => ShiftWaveSystem), ['active', 'radius', 'hitPlayerThisWave', 'lastOutcome']],
            ['threats', o(() => HostileThreatsSystem), ['threats']],
            ['caravans', o(() => window.CaravanLogisticsEngine), ['caravans', 'adventurers', 'settlementInventories', 'settlementIntelLedger',
                'packetDeliveryLog', 'tradeLedger', 'assaultLedger', 'totalDeliveriesCompleted', 'totalUnitsDelivered', 'totalCaravansAssaulted',
                'totalPacketsDelivered', 'totalPassiveDiffusions', 'totalHoursElapsed', 'lastDiffusionHour']]
        ];
        const game = o(() => GameState);
        list.unshift(['game', game, Object.keys(game || {}).filter((k) => !k.startsWith('_') && !this.TRANSIENT.includes(k))]);
        return list.filter((p) => p[1]);
    },

    // proficiency lives in the shared skill tables
    skills() {
        const all = typeof SKILL_MATRIX_56 !== 'undefined' ? SKILL_MATRIX_56.slice() : [];
        if (typeof VOID_NAVIGATOR_CAREER !== 'undefined') all.push(VOID_NAVIGATOR_CAREER);
        return all;
    },

    encode(v, stack = new Set()) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : { $num: String(v) };
        if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
        // scene objects are rebuilt by the game, never stored
        if (v.isObject3D || v.isMaterial || v.isBufferGeometry || v.isTexture || v.nodeType || stack.has(v)) return undefined;
        stack.add(v);
        let out;
        if (v instanceof Set || Object.prototype.toString.call(v) === '[object Set]') out = { $set: [...v].map((x) => this.encode(x, stack)) };
        else if (v instanceof Map || Object.prototype.toString.call(v) === '[object Map]') out = { $map: [...v].map(([k, x]) => [k, this.encode(x, stack)]) };
        else if (Array.isArray(v)) out = v.map((x) => this.encode(x, stack) ?? null);
        else {
            out = {};
            for (const [k, x] of Object.entries(v)) { const e = this.encode(x, stack); if (e !== undefined) out[k] = e; }
        }
        stack.delete(v);
        return out;
    },

    // Put saved data back into the live objects, keeping the objects other code already holds.
    revive(live, saved) {
        if (saved === null || typeof saved !== 'object') return saved;
        if (saved.$num) return Number(saved.$num);
        if (saved.$set) {
            const set = live && typeof live.add === 'function' ? live : new Set();
            set.clear(); saved.$set.forEach((x) => set.add(this.revive(null, x)));
            return set;
        }
        if (saved.$map) {
            const map = live && typeof live.set === 'function' ? live : new Map();
            const old = new Map(map); map.clear();
            saved.$map.forEach(([k, x]) => map.set(k, this.revive(old.get(k), x)));
            return map;
        }
        if (Array.isArray(saved)) {
            const arr = Array.isArray(live) ? live : [];
            const byId = new Map(arr.filter((x) => x && x.id !== undefined).map((x) => [x.id, x]));
            const next = saved.map((x, i) => this.revive(x && x.id !== undefined ? byId.get(x.id) : (byId.size ? null : arr[i]), x));
            arr.length = 0;
            for (const x of next) arr.push(x);
            return arr;
        }
        const obj = live && typeof live === 'object' && !Array.isArray(live) ? live : {};
        const plain = Object.getPrototypeOf(obj) === null || obj.constructor?.name === 'Object';
        if (plain) {
            for (const k of Object.keys(obj)) {
                const x = obj[k];
                if (!(k in saved) && typeof x !== 'function' && !x?.isObject3D) delete obj[k];
            }
        }
        for (const [k, x] of Object.entries(saved)) obj[k] = this.revive(obj[k], x);
        return obj;
    },

    snapshot() {
        // someone in the hall is written down as standing at its door
        if (GuildHall.inside && !this.standing) {
            const { x, z, camMode } = GameState; this.standing = true;
            Object.assign(GameState, { x: GuildHall.out.x, z: GuildHall.out.z, camMode: GuildHall.out.cam });
            try { return this.snapshot(); } finally { Object.assign(GameState, { x, z, camMode }); this.standing = false; }
        }
        const data = {};
        for (const [name, obj, keys] of this.parts()) {
            data[name] = {};
            for (const k of keys) { const e = this.encode(obj[k]); if (e !== undefined) data[name][k] = e; }
        }
        data.skills = this.skills().map((s) => ({ id: s.id, points: s.points, lastUsedDay: s.lastUsedDay }));
        return { version: this.VERSION, savedAt: Date.now(), day: GameState.day, clock: GameState.clock, data };
    },

    apply(save) {
        // saves from before runes had to be taught: forget what this session knows, so the old runes are granted afresh
        if (save.data.game?.runecraft && !save.data.game.runecraft.learned && GameState.runecraft) delete GameState.runecraft.learned;
        for (const [name, obj, keys] of this.parts()) {
            const from = save.data[name];
            if (!from) continue;
            const wanted = name === 'game' ? Object.keys(from).filter((k) => !this.TRANSIENT.includes(k)) : keys;
            for (const k of wanted) if (k in from) obj[k] = this.revive(obj[k], from[k]);
        }
        const byId = new Map(this.skills().map((s) => [s.id, s]));
        for (const s of save.data.skills || []) {
            const sk = byId.get(s.id);
            if (sk) { sk.points = s.points; if (s.lastUsedDay !== undefined) sk.lastUsedDay = s.lastUsedDay; }
        }
        Object.assign(GameState, { vx: 0, vy: 0, vz: 0, activeModal: null });
        const pos = typeof World3D !== 'undefined' ? World3D.playerKinematics?.state?.pos : null;
        if (pos) { pos.x = GameState.x; pos.z = GameState.z; }
        // saves from before the set existed are given it once
        if (typeof Wardrobe !== 'undefined') Wardrobe.upgrade(save.data.game?.loadout, GameState.loadout);
        World3D?.syncPlayerEquipmentFromLoadout?.();
        BetaUI.syncHud();
    },

    parse(text) {
        try {
            const save = JSON.parse(text);
            return save && save.version === this.VERSION && save.data?.game ? save : null;
        } catch (_) { return null; }
    },
    read() {
        try { return this.parse(localStorage.getItem(this.KEY)) || this.parse(localStorage.getItem(this.KEY + '_backup')); } catch (_) { return null; }
    },

    save(quiet) {
        // a guest is playing in someone else's world; their own save stays as they left it
        if (Coop.guest()) { if (!quiet) BetaUI.toast('Your own game is not saved while you are a guest.'); return false; }
        // the opening is not saved part way through: it begins again from the start
        if (!this.armed || (typeof Opening !== 'undefined' && (Opening.active || Opening.waiting))) return false;
        // the game still writes itself while you are down, so closing it cannot undo a knockout
        if (!quiet && (GameState.down || GameState.dead)) {
            BetaUI.toast('You cannot save while down.');
            return false;
        }
        try {
            const text = JSON.stringify(this.snapshot());
            const old = localStorage.getItem(this.KEY);
            localStorage.setItem(this.KEY, text);
            // the save before this one is kept if there is room for it
            try { if (old && Date.now() - this.lastWrite > 10000) localStorage.setItem(this.KEY + '_backup', old); } catch (_) {}
            this.lastWrite = Date.now();
            this.lastError = '';
            if (!quiet) BetaUI.toast('Game saved.');
            return true;
        } catch (err) {
            this.lastError = String(err?.message || err);
            BetaUI.toast('The game could not be saved on this device. Use "Save to file" instead.');
            return false;
        }
    },

    // a death is written over every copy kept on this device
    saveDeath() {
        if (!this.armed) return;
        try {
            const text = JSON.stringify(this.snapshot());
            localStorage.setItem(this.KEY, text);
            localStorage.setItem(this.KEY + '_backup', text);
        } catch (_) {}
    },

    exportFile() {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(this.armed ? this.snapshot() : this.read())], { type: 'application/json' }));
        a.download = `dark-forest-day-${GameState.day}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },

    importFile() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = async () => {
            const save = input.files[0] && this.parse(await input.files[0].text());
            if (!save) { BetaUI.toast('That file is not a Dark Forest save.'); return; }
            this.begin(save);
            this.save(true);
            BetaUI.toast('Save loaded.');
        };
        input.click();
    },

    begin(save) {
        if (save) this.apply(save);
        else GameState.activeModal = null;
        this.screen?.remove();
        this.screen = null;
        this.armed = true;
        if (GameState.openingPending && typeof Opening !== 'undefined') Opening.start();
    },

    newGame() {
        GameState.openingPending = true;
        this.begin(null);
        // written before the opening takes hold, so the old save is replaced
        const running = typeof Opening !== 'undefined' && (Opening.active || Opening.waiting);
        if (running) { try { localStorage.setItem(this.KEY, JSON.stringify(this.snapshot())); } catch (_) {} } else this.save(true);
    },

    showStart(save) {
        const el = this.screen = document.createElement('div');
        el.id = 'save-start';
        const when = new Date(save.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
        el.innerHTML = `<style>
#save-start{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(5,7,9,.92);color:#f4efe2;font-family:Cinzel,Georgia,serif}
#save-start h1{margin:0 0 18px;letter-spacing:8px;font-weight:600}
#save-start button{width:300px;padding:10px;background:none;border:1px solid #8d877a;color:#f4efe2;font:inherit;letter-spacing:2px;cursor:pointer}
#save-start button:hover{background:#2a2e33}
#save-start small{display:block;letter-spacing:0;color:#b8b2a4;margin-top:3px}
</style><h1>DARK FOREST</h1>
${save.data.game.dead ? `<div>Your last character died on day ${save.day}.</div><button data-a="story">Read their story</button>` : `<button data-a="continue">Continue<small>Day ${save.day} &middot; saved ${when}</small></button>`}
<button data-a="new">New game</button>
<button data-a="file">Load from file</button>`;
        document.body.appendChild(el);
        GameState.activeModal = 'START';
        el.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.a === 'continue') this.begin(save);
            if (b.dataset.a === 'new' && save.data.game.dead) { this.newGame(); return; }
            if (b.dataset.a === 'file') this.importFile();
            if (b.dataset.a === 'story') Chronicle.show(() => {}, save.data.game.lifeStory);
            if (b.dataset.a === 'new') {
                if (!b.dataset.sure) { b.dataset.sure = '1'; b.innerHTML = 'Start over?<small>Press again. Your saved game will be replaced.</small>'; return; }
                this.newGame();
            }
        });
    },

    boot() {
        if (typeof document === 'undefined' || typeof localStorage === 'undefined') return;
        if (typeof Vitals !== 'undefined') Vitals.boot();
        // keys do nothing behind the start screen
        for (const type of ['keydown', 'keyup']) {
            window.addEventListener(type, (e) => { if (this.screen) e.stopImmediatePropagation(); }, true);
        }
        const save = this.read();
        if (save) this.showStart(save);
        else this.newGame();
        if (typeof setInterval === 'function') setInterval(() => this.save(true), this.AUTOSAVE_MS);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.save(true); });
        // beforeunload runs while the browser still waits for the page; pagehide can be cut short on a busy one
        window.addEventListener('beforeunload', () => { this.save(true); });
        window.addEventListener('pagehide', () => this.save(true));
    }
};
