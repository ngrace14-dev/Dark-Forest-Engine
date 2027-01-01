// Your companion from the opening lives on: a career master who waits at the Guild Hall, gets you into
// the guild, and shows you the quest board and the trades. This is the tutorial, so it is written by hand.
const Companion = {
    ID: 'npc_companion',
    TRADE: 'hunter',
    SPOT: { x: -31, z: -11 },

    progress() {
        return (GameState.guild ||= { joined: false, board: false, careers: false });
    },

    // called each frame once the opening is over; safe to call again and again
    ensure() {
        if (GameState.openingPending || (typeof Opening !== 'undefined' && Opening.active)) return this.hint('');
        let a = WorldNodesSystem.getActor(this.ID);
        if (!a) {
            let { x, z } = this.SPOT;
            const grid = typeof Townsfolk !== 'undefined' && Townsfolk.grid;
            if (grid) {
                const cell = Townsfolk.freeCell(x, z), R = Townsfolk.REACH;
                if (cell >= 0) { x = (cell % (R * 2)) + 0.5 - R; z = Math.floor(cell / (R * 2)) + 0.5 - R; }
            }
            a = {
                id: this.ID, name: 'Your Companion, Master Hunter', role: 'CAREER_PATH', actorCategory: 'MERCHANT_QUEST_CAREER', presetId: 'career_path_mentor', houseId: 'aethel',
                careerId: this.TRADE, careerName: 'Apex Predator Hunting', stationary: true, settlementX: 0, settlementZ: 0, settlementRadius: 300,
                x, z, hp: 120, maxHp: 120, isKO: false, bound: false, carriedBy: null, containedIn: null, inventory: { rations: 3 }, baseTallyReserve: 120
            };
            WorldNodesSystem.actors.push(a);
        }
        const p = this.progress();
        this.hint(p.careers ? '' : p.joined ? `Ask your companion about ${p.board ? 'careers' : 'the quest board'}` : `Find your companion outside the Guild Hall (${Math.round(Math.hypot(a.x - GameState.x, a.z - GameState.z))} m)`);
    },

    hint(text) {
        if (typeof document === 'undefined') return;
        if (GameState.activeModal || Graphics.panel) text = '';
        let el = document.getElementById('df-tutorial');
        if (!el) {
            if (!text) return;
            el = document.createElement('div');
            el.id = 'df-tutorial';
            el.style.cssText = 'position:fixed;left:50%;top:66px;transform:translateX(-50%);z-index:20;pointer-events:none;color:#f1e6cf;font:15px Georgia,serif;letter-spacing:1px;text-shadow:0 1px 4px #000';
            document.body.appendChild(el);
        }
        if (el.textContent !== text) el.textContent = text;
    },

    // returns the line he says and adds the choices that go with it
    talk(actor, opts) {
        const p = this.progress(), again = () => { DialogueRegistry.openForActor(actor); BetaUI.renderKenshiDialogue(); };
        if (!p.joined) {
            opts.push({ label: 'JOIN THE ADVENTURERS\' GUILD', fn: () => { p.joined = true; BetaSFX.coin?.(); BetaUI.toast(`Guild tag received: ${GuildAndPoliticsSystem.ranks[GuildAndPoliticsSystem.guildRankIdx]}`); again(); } });
            return GameState.lostArm
                ? '"Slayer of the Wendigos, they are calling you. An arm short and still on your feet. Come on, I will put my name to yours at the guild."'
                : '"Still breathing. Good. You need work and I know who hands it out. Come on, I will put my name to yours at the guild."';
        }
        if (!p.board) {
            opts.push({ label: 'SHOW ME THE QUEST BOARD', fn: () => { p.board = true; DialogueRegistry.close(); BetaUI.openModal('QUEST_BOARD'); } });
            return '"First, the board. There is one in the square. Contracts go up as the world makes trouble, so read it often. Someone else may be watching who takes what."';
        }
        if (!p.careers) {
            opts.push({ label: 'TELL ME ABOUT CAREERS', fn: () => { p.careers = true; again(); } });
            return '"Second, a trade. Every trade has a master, and you learn fastest training under one. You will find masters in the settlements. Mine is hunting."';
        }
        opts.push({ label: 'TRAIN HUNTING (+12, 12 TALLIES)', fn: () => { const r = SkillEngine.trainAtSeat(this.TRADE, SkillEngine.getSkill(this.TRADE).seat); BetaUI.toast(r.msg); again(); } });
        opts.push({ label: 'OPEN THE QUEST BOARD', fn: () => { DialogueRegistry.close(); BetaUI.openModal('QUEST_BOARD'); } });
        return '"Board, trade, and keep your head. When you want to learn to hunt what hunted us, I am here."';
    }
};
