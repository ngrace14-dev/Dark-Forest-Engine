// The director, over every monster's head (Alien: Isolation's macro half). It alone knows where you are and how hard you
// are being pressed. One group at a time may come at you; when the pressure has run its full course it calls them all
// off for a while. Anything you walk into, or strike, defends itself whatever the director says.
// When to push and when to pull back it reads from the monster's own needs (05u6): hunger drives one on; thirst, its
// sleeping hours and wounds draw it off. The hungriest may take the floor from another, a starving one ignores the rest.
const HuntDirector = {
    REST: 30, menace: 0, relief: 0, holder: null, clock: 0, near: new Map(), hp: null,

    PUSH: 0.85, BACK: 0.35, STARVING: 1,
    // how much a monster wants this, from what it needs: about 0.25 fed, 0.7 ordinary, 1.15 starving
    drive(o, kind, health = 1) {
        const n = HuntNeeds.of(o), k = HuntNeeds.KINDS[kind];
        let drive = k.food ? 0.25 + n.hunger * 0.9 : 0.65;
        if (k.water && n.thirst > 0.75) drive -= 0.35;
        if (HuntNeeds.asleepHour(kind) && n.hunger < 0.85) drive -= 0.25;
        if (health < 0.55) drive -= 0.4;
        return drive;
    },
    mood(drive) { return drive >= this.PUSH ? 'push' : drive < this.BACK ? 'back' : 'hold'; },
    // every monster near enough to matter says so, each frame
    report(key, d, attacking, drive = 0.65) { this.near.set(key, { d, attacking: Boolean(attacking), drive, t: this.clock }); },
    // may this one come at you now?
    allowed(key, d, struck = false, drive = 0.65) {
        if (!struck && d >= 5) {
            if (drive < this.BACK || (this.relief > 0 && drive < this.STARVING)) return false;
            const h = this.holder !== key && this.near.get(this.holder);
            if (h && h.attacking && this.clock - h.t < 6 && drive <= h.drive + 0.3) return false;
        }
        if (this.holder !== key) { this.holder = key; this.near.set(key, { d, attacking: true, drive, t: this.clock }); }
        return true;
    },
    calm() { this.menace = 0; this.relief = 0; this.holder = null; this.near.clear(); },
    step(dt) {
        this.clock += dt;
        const hp = GameState.hp ?? 100, lost = Math.max(0, (this.hp ?? hp) - hp);
        this.hp = hp;
        if (Math.hypot(GameState.x, GameState.z) < 372 || GameState.down || GameState.dead) return this.calm();
        let press = 0, onYou = false;
        for (const [key, o] of this.near) {
            if (this.clock - o.t > 6) { this.near.delete(key); continue; }
            if (this.clock - o.t > 0.5 || o.d > 25) continue;
            press += (1 - o.d / 25) * (o.attacking ? 1.6 : 0.6);
            if (o.attacking && o.d < 4) onYou = true;
        }
        if (this.relief > 0) { this.relief -= dt; this.menace = Math.max(0, this.menace - dt / this.REST); return; }
        this.menace = Math.max(0, Math.min(1, this.menace + (press ? Math.min(1.6, press) * 0.045 * dt : -0.05 * dt) + lost / 150));
        // it never breaks off in the middle of a blow
        if (this.menace >= 1 && !onYou) {
            const want = this.near.get(this.holder)?.drive ?? 0.65;
            this.relief = Math.max(10, Math.min(40, this.REST * (1.65 - want))); this.holder = null;
        }
    }
};
if (typeof window !== 'undefined') window.HuntDirector = HuntDirector;
