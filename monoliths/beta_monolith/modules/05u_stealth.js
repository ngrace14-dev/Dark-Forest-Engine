// Stealth and watchfulness. Nobody knows where you are until they see or hear you: a sharp cone ahead, a weak one to
// the sides, noise by how you move, darkness, walls, and your Shadow Concealment skill. A meter fills before anyone acts.
// Model after Splinter Cell Blacklist's cones and meter and Kenshi's trained sneaking (docs/aaa_reference_targets.md).
const Stealth = {
    CONE: 0.6, SIDE: 1.75,          // half angles, radians
    FAR: 24, NEAR: 10,              // metres in full daylight
    marks: new Map(),

    skill() { return SkillEngine.getSkill('STEALTH')?.points || 0; },
    light() {
        const h = ((GameState.clock % 24) + 24) % 24;
        if (h >= 7 && h < 17) return 1;
        if (h >= 5 && h < 7) return 0.45 + (h - 5) * 0.275;
        if (h >= 17 && h < 20) return 1 - (h - 17) * 0.183;
        return 0.45;
    },
    crouched() { return Boolean(GameState._crouched) && !GameState._sprinting; },
    // how far your footfalls carry, in metres
    noise() {
        const speed = Math.hypot(GameState.vx || 0, GameState.vz || 0);
        let r = speed < 0.3 ? 0.4 : (GameState._sprinting ? 16 : (this.crouched() ? 2.2 : 8));
        if (World3D?.playerKinematics?.getSwing?.()) r = Math.max(r, 14);
        const armour = typeof Wardrobe !== 'undefined' && Wardrobe.worn ? Object.keys(Wardrobe.worn).length : 0;
        return r * (1 + armour * 0.06) * (1 - Math.min(200, this.skill()) / 320);
    },

    // is there a wall between the two?
    blocked(ax, az, bx, bz) {
        const d = Math.hypot(bx - ax, bz - az);
        if (d < 1) return false;
        const y = (World3D?.sampleGroundHeight?.(ax, az) || 0) + 1.4;
        const r = World3D?.sampleWallRay?.(ax, y, az, (bx - ax) / d, (bz - az) / d, d - 0.6);
        return Boolean(r?.hit && r.dist < d - 0.6);
    },

    // what one watcher picks up this instant: how strongly by eye and by ear (0 to 1)
    sense(a, px, pz) {
        if (typeof Runecraft !== 'undefined' && (Runecraft.veil > 0 || Runecraft.still > 0)) return { sight: 0, hear: 0, d: Math.max(2, Math.hypot(px - a.x, pz - a.z)), off: 0 };
        const dx = px - a.x, dz = pz - a.z, d = Math.hypot(dx, dz);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - (a.heading || 0)), Math.cos(Math.atan2(dx, dz) - (a.heading || 0))));
        const moving = Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.3;
        const show = this.light() * (this.crouched() ? 0.6 - Math.min(200, this.skill()) / 800 : 1) * (moving ? 1 : 0.7);
        let sight = 0;
        if (off < this.CONE && d < this.FAR * show) sight = 0.35 + 0.65 * (1 - d / (this.FAR * show));
        else if (off < this.SIDE && d < this.NEAR * show) sight = 0.35 * (1 - d / (this.NEAR * show)) + 0.05;
        const hear = d < this.noise() ? 0.2 + 0.8 * (1 - d / this.noise()) : 0;
        if ((sight || hear) && this.blocked(a.x, a.z, px, pz)) return { sight: 0, hear: hear * 0.4, d, off };
        return { sight, hear, d, off };
    },

    mind(a) { return a.mind || (a.mind = { aware: 0, state: 'CALM', lost: 0, search: 0, x: a.x, z: a.z }); },

    // one watcher thinks. hostile: will it act against you once sure? Returns where it wants to go, or null to carry on.
    step(a, dt, px, pz, hostile) {
        const m = this.mind(a), s = this.sense(a, px, pz), seen = s.sight > 0 || s.hear > 0;
        if (s.d < 1.3 && !(s.off > this.SIDE && this.crouched())) m.aware = 1;
        const gain = s.sight * 1.7 + s.hear * 0.7;
        m.aware = seen ? Math.min(hostile ? 1 : 0.6, m.aware + gain * dt) : Math.max(0, m.aware - (m.state === 'ALERT' ? 0.05 : 0.18) * dt);
        if (seen && m.aware > 0.25) { m.x = px; m.z = pz; }
        // watching someone you have no quarrel with: a guard may still ask what they are creeping about for
        if (!hostile && a.role === 'GUARD' && this.crouched() && s.sight > 0 && s.d < 9 && m.aware > 0.45 && !(m.barked > 0)) {
            m.barked = 20;
            BetaUI.toast(`${a.name}: "You there. Stand up straight and walk like an honest soul."`);
        }
        if (m.barked > 0) m.barked -= dt;
        if (!hostile && m.state === 'ALERT') { m.state = 'CALM'; m.aware = 0.3; }

        if (hostile && m.aware >= 1) {
            if (m.state !== 'ALERT') this.alarm(a, px, pz);
            m.state = 'ALERT'; m.lost = 0;
        }
        if (m.state === 'ALERT') {
            if (seen) { m.lost = 0; m.aware = 1; return { tx: px, tz: pz, spd: 1, chase: true, sees: true }; }
            m.lost += dt;
            if (m.lost > 2.5) { m.state = 'SEARCH'; m.search = 14; m.probe = 0; }
            return { tx: m.x, tz: m.z, spd: 1, chase: true };
        }
        if (m.state === 'SEARCH') {
            m.search -= dt;
            if (m.search <= 0) { m.state = 'CALM'; m.aware = 0; a.currentTask = 'Back to the watch'; return null; }
            // to where you were last, then ever wider circles about it
            if (Math.hypot((m.tx ?? m.x) - a.x, (m.tz ?? m.z) - a.z) < 1.2 || m.tx === undefined) {
                m.probe++;
                const ang = m.probe * 2.4, r = Math.min(12, 2.5 * m.probe);
                m.tx = m.x + Math.cos(ang) * r; m.tz = m.z + Math.sin(ang) * r;
            }
            a.currentTask = 'Searching';
            return { tx: m.tx, tz: m.tz, spd: 0.7 };
        }
        if (m.aware > 0.3) {
            m.state = 'SUSPICIOUS'; m.tx = undefined;
            a.currentTask = 'Something there?';
            // turn to look; if it keeps nagging, walk over
            if (hostile && m.aware > 0.65) return { tx: m.x, tz: m.z, spd: 0.55 };
            return { tx: a.x, tz: a.z, spd: 0, face: Math.atan2(m.x - a.x, m.z - a.z) };
        }
        m.state = 'CALM';
        return null;
    },

    // a shout: the watch nearby come to look
    alarm(from, px, pz) {
        BetaUI.toast(`${from.name}: "There! Stop them!"`);
        for (const b of WorldNodesSystem.actors) {
            if (b === from || b.role !== from.role || b.isKO || b.containedIn) continue;
            if (Math.hypot(b.x - from.x, b.z - from.z) > 30) continue;
            const m = this.mind(b);
            if (m.state === 'ALERT') continue;
            m.state = 'SEARCH'; m.search = 14; m.probe = 0; m.tx = undefined; m.x = px; m.z = pz; m.aware = 0.8;
        }
    },

    // a blow from behind on someone who has no idea you are there puts them down
    takedown() {
        if (!this.crouched()) return false;
        for (const a of WorldNodesSystem.actors) {
            if (a.isKO || a.containedIn || a.carriedBy === 'player' || a.actorCategory === 'HOSTILE_PREDATOR') continue;
            const dx = GameState.x - a.x, dz = GameState.z - a.z, d = Math.hypot(dx, dz);
            if (d > 1.4) continue;
            const m = this.mind(a);
            const behind = Math.cos(Math.atan2(dx, dz) - (a.heading || 0)) < -0.2;
            if (!behind || m.state === 'ALERT' || m.aware >= 0.6) continue;
            a.isKO = true; a.koTimer = 0; a.isMoving = false; m.aware = 0; m.state = 'CALM';
            SkillEngine.evolveInField('STEALTH', 3);
            BetaSFX.carve();
            BetaUI.toast(`${a.name} drops without a sound.`);
            return true;
        }
        return false;
    },

    // the marks over watchers' heads, and practice for the sneak
    draw(dt, px, pz) {
        const cam = World3D?.camera, el = World3D?.renderer?.domElement;
        const live = new Set();
        let watched = false;
        for (const a of [...WorldNodesSystem.actors, ...(typeof Hunters !== 'undefined' ? Hunters.watchers() : [])]) {
            const m = a.mind;
            if (!m || a.isKO || Math.hypot(a.x - px, a.z - pz) > 40) continue;
            if (this.crouched() && Math.hypot(a.x - px, a.z - pz) < 14 && m.aware < 0.3) watched = true;
            if (!cam || !el || (m.aware < 0.08 && m.state === 'CALM')) continue;
            const v = new THREE.Vector3(a.x, (World3D.sampleGroundHeight?.(a.x, a.z) || 0) + 2.5, a.z).project(cam);
            if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
            let tag = this.marks.get(a.id);
            if (!tag) {
                tag = document.createElement('div');
                tag.style.cssText = 'position:fixed;z-index:40;pointer-events:none;font:700 22px Georgia,serif;transform:translate(-50%,-100%);text-shadow:0 0 4px #000,0 0 2px #000';
                document.body.appendChild(tag); this.marks.set(a.id, tag);
            }
            const r = el.getBoundingClientRect();
            tag.style.left = `${r.left + (v.x * 0.5 + 0.5) * r.width}px`; tag.style.top = `${r.top + (0.5 - v.y * 0.5) * r.height}px`;
            const alert = m.state === 'ALERT';
            tag.textContent = alert ? '!' : '?';
            tag.style.color = alert ? '#e8482c' : (m.state === 'SEARCH' ? '#f08a2c' : '#f2d27a');
            tag.style.opacity = alert || m.state === 'SEARCH' ? '1' : String(Math.min(1, 0.25 + m.aware));
            live.add(a.id);
        }
        for (const [id, tag] of this.marks) if (!live.has(id)) { tag.remove(); this.marks.delete(id); }
        if (watched && Math.hypot(GameState.vx || 0, GameState.vz || 0) > 0.3) SkillEngine.evolveInField('STEALTH', 0.25 * dt);
    }
};
