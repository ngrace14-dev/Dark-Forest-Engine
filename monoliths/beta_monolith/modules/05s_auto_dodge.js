
// Auto-dodge: the body slips an incoming swing on its own, as the guard does with auto-block.
// Footwork (DODGE) decides how often. Holding a direction away or aside suggests where to go.
const AutoDodge = {
    COST: 18,

    chance() {
        const pts = SkillEngine.getSkill('DODGE')?.points ?? 20;
        const legs = GameState.limbs || {}, hurt = Math.min(legs.L_LEG ?? 100, legs.R_LEG ?? 100) <= 0;
        return Math.min(0.75, 0.12 + (pts / 200) * 0.63) * (hurt ? 0.35 : 1);
    },

    // which way the player is asking to go, seen from the character: 1 left, -1 right, 'back', or nothing
    suggested(pk) {
        const down = (a, b) => (typeof keys !== 'undefined' && (keys[a] || keys[b]) ? 1 : 0);
        const f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'), r = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
        if (!f && !r) return null;
        const cam = World3D.camera, ahead = cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
        const x = ahead.x * f - ahead.z * r, z = ahead.z * f + ahead.x * r;
        const yaw = pk.state.yaw, fwd = x * Math.sin(yaw) + z * Math.cos(yaw), left = x * Math.cos(yaw) - z * Math.sin(yaw);
        if (Math.abs(left) > Math.abs(fwd)) return left > 0 ? 1 : -1;
        return fwd < 0 ? 'back' : null;
    },

    // true when the blow misses; attacker is turned to face first so left and right mean what they should
    try(attacker, opts = {}) {
        if (!GameState.playerAutoDodge || GameState.down || GuildHall.inside) return false;
        const pk = World3D.playerKinematics;
        if (!pk?.triggerDodge || pk.state.dodge.active || !canSpendStamina(this.COST)) return false;
        const pick = this.suggested(pk), p = Math.min(0.85, this.chance() + (pick ? 0.08 : 0));
        if ((opts.roll ?? Math.random()) >= p) { SkillEngine.evolveInField('DODGE', 0.4); return false; }
        if (attacker && Number.isFinite(attacker.x)) pk.state.yaw = Math.atan2(attacker.x - GameState.x, attacker.z - GameState.z);
        // an untrained body mostly just throws itself backwards
        const way = pick ?? (Math.random() < 0.25 + this.chance() ? (Math.random() < 0.5 ? 1 : -1) : 'back');
        const moved = way === 'back' ? pk.triggerDodge(0, 'back', true) : pk.triggerDodge(way, 'side', false);
        if (!moved) return false;
        spendStamina(this.COST, 0.60);
        SkillEngine.evolveInField('DODGE', 1.2);
        BetaSFX.playSwing?.(1.35, true);
        BetaUI.toast?.(`Auto-dodged ${attacker?.name || 'the blow'}!`);
        this.last = way;
        return true;
    },

    toggle() {
        GameState.playerAutoDodge = !GameState.playerAutoDodge;
        BetaUI.toast(GameState.playerAutoDodge ? `[0] Auto-Dodge: ON (${Math.round(this.chance() * 100)}%)` : '[0] Auto-Dodge: OFF');
    }
};
