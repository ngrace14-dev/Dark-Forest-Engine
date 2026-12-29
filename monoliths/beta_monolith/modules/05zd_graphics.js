// Graphics settings. The game starts at the lightest setting so it runs on weak machines; players turn it up from
// the Graphics button (or F8). The choice is kept between visits.
const Graphics = {
    KEY: 'dfe_graphics',
    PRESETS: {
        lowest: { label: 'Lowest', scale: 0.6, shadows: 0, glow: false, view: 'near', sky: false, fps: 30, edges: false, grass: 1, clutter: 1, itemShadows: false, effects: 'cheap' },
        low: { label: 'Low', scale: 0.85, shadows: 0, glow: false, view: 'mid', sky: false, fps: 0, edges: false, grass: 1, clutter: 1, itemShadows: false, effects: 'cheap' },
        medium: { label: 'Medium', scale: 1, shadows: 1024, glow: false, view: 'far', sky: true, fps: 0, edges: true, grass: 2, clutter: 2, itemShadows: false, effects: 'full' },
        high: { label: 'High', scale: 1.5, shadows: 2048, glow: true, view: 'all', sky: true, fps: 0, edges: true, grass: 3, clutter: 2, itemShadows: true, effects: 'full' }
    },
    VIEW: { near: 75, mid: 140, far: 260, all: Infinity },
    saved: null, world: null, sets: [], reach: Infinity, at: null, last: 0, hidden: new Set(), panel: null, shown: 0, frames: 0, since: 0,

    get() {
        if (this.saved) return this.saved;
        let kept = null;
        try { kept = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { /* private browsing */ }
        // phone screens are dense: at the desktop's lightest scale they look smeared
        return (this.saved = { preset: 'lowest', ...this.PRESETS.lowest, ...(Touch.on ? { scale: 1 } : {}), ...(this.PRESETS[kept?.preset] || {}), ...(kept || {}) });
    },
    store() { try { localStorage.setItem(this.KEY, JSON.stringify(this.saved)); } catch (e) { /* kept for this visit only */ } },
    preset(name) { this.saved = { preset: name, ...this.PRESETS[name] }; this.store(); this.apply(); },
    change(key, value) { this.saved = { ...this.get(), [key]: value, preset: 'custom' }; this.store(); this.apply(); },

    // the scenery is all in place: note where every repeated piece stands, so far ones can be left out
    ready(world) {
        this.world = world;
        const managed = new Set(DistanceDetail.sets.flatMap((s) => [s.near, s.far]));
        const at = new THREE.Vector3(), m = new THREE.Matrix4();
        this.sets = [];
        world.scene.updateMatrixWorld(true);
        world.scene.traverse((n) => {
            if (!n.isInstancedMesh || managed.has(n) || !/^(Instanced_|street_|capital_|solid_)/.test(n.name)) return;
            const items = [];
            for (let i = 0; i < n.count; i++) {
                const matrix = new THREE.Matrix4(); n.getMatrixAt(i, matrix);
                at.setFromMatrixPosition(m.multiplyMatrices(n.matrixWorld, matrix));
                const color = n.instanceColor ? new THREE.Color().fromArray(n.instanceColor.array, i * 3) : null;
                items.push({ matrix, color, x: at.x, z: at.z });
            }
            this.sets.push({ mesh: n, items });
        });
        this.at = null;
        this.apply();
    },

    apply() {
        const g = this.get(), world = this.world || (typeof World3D !== 'undefined' ? World3D : null);
        if (GameState.fxSettings) GameState.fxSettings.qualityTier = g.shadows ? (g.shadows > 1024 ? 'high' : 'medium') : 'low';
        if (!world?.renderer) return;
        world.applyQualityTier?.(GameState.fxSettings.qualityTier);
        const sun = world.sunLight;
        if (sun && g.shadows && sun.shadow.mapSize.x !== g.shadows) {
            sun.shadow.mapSize.set(g.shadows, g.shadows);
            sun.shadow.map?.dispose(); sun.shadow.map = null;
        }
        this.at = null;
        DistanceDetail.at = null;
        // lay the forest floor again and hand out shadows again, to suit the new choice
        if (typeof OldGrowth !== 'undefined') OldGrowth.origin = null;
        if (typeof Lighting !== 'undefined') Lighting.nextSweep = 0;
        this.draw();
    },

    // how far from the player the ground can be seen with the camera where it is
    visible(world) {
        const cam = world.camera, hero = world.playerMesh?.position;
        if (!hero) return Infinity;
        const ray = this.ray || (this.ray = new THREE.Vector3());
        let far = 0;
        for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            ray.set(u, v, 0.5).unproject(cam).sub(cam.position).normalize();
            if (ray.y > -0.08) return Infinity;
            const t = (hero.y - cam.position.y) / ray.y;
            far = Math.max(far, Math.hypot(cam.position.x + ray.x * t - hero.x, cam.position.z + ray.z * t - hero.z));
        }
        return far;
    },

    // every frame, after the game has placed everything
    sync(world) {
        const g = this.get(), renderer = world.renderer;
        if (!renderer) return;
        const ratio = Math.min(g.scale, window.devicePixelRatio || 1) || 1;
        const wanted = g.scale < 1 ? g.scale : ratio;
        if (Math.abs(renderer.getPixelRatio() - wanted) > 0.01) renderer.setPixelRatio(wanted);
        const shadows = g.shadows > 0;
        if (world.sunLight) { world.sunLight.castShadow = shadows; renderer.shadowMap.enabled = shadows; }
        if (typeof Lighting !== 'undefined' && Lighting.sheet) Lighting.sheet.visible = Lighting.sheet.visible && shadows;
        const sky = world.scene.getObjectByName('alaskan_night_sky_root');
        if (sky) sky.visible = g.sky;

        const ferns = this.ferns || (this.ferns = world.scene.getObjectByName('hill_ferns'));
        if (ferns) { ferns.userData.full ??= ferns.count; ferns.count = Math.round(ferns.userData.full * this.share()); }
        for (const part of Object.values(world._wildflowers || {})) if (part?.isObject3D) part.visible = g.clutter > 0;
        const limit = this.VIEW[g.view] ?? Infinity;
        const seen = limit === Infinity ? Infinity : Math.min(limit, Math.max(45, this.visible(world) + 14));
        const reach = seen === Infinity ? limit : Math.ceil(seen / 10) * 10;
        const x = GameState.x, z = GameState.z;
        if (reach !== this.reach) { this.reach = reach; this.at = null; DistanceDetail.at = null; DistanceDetail.update(); }
        if (this.sets.length && (!this.at || Math.hypot(x - this.at.x, z - this.at.z) > 4)) {
            this.at = { x, z };
            for (const { mesh, items } of this.sets) {
                let n = 0;
                for (const item of items) {
                    if (Math.hypot(item.x - x, item.z - z) > reach + 8) continue;
                    mesh.setMatrixAt(n, item.matrix);
                    if (item.color) mesh.setColorAt(n, item.color);
                    n++;
                }
                mesh.count = n;
                mesh.instanceMatrix.needsUpdate = true;
                if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
                mesh.computeBoundingSphere();
            }
        }
        // people too far off to be seen are not drawn or posed
        for (const actor of WorldNodesSystem.actors) {
            const mesh = world.actorMeshes?.[actor.id];
            if (!mesh) continue;
            const far = Math.hypot(actor.x - x, actor.z - z) > (reach === Infinity ? Infinity : reach + 4);
            if (far && mesh.visible) { mesh.visible = false; this.hidden.add(mesh); }
            else if (!far && this.hidden.delete(mesh)) mesh.visible = true;
        }
        // the lightest setting keeps only the lamps that follow the player
        if ((this.lampWait = (this.lampWait || 0) - 1) <= 0) {
            this.lampWait = 60;
            const lamps = g.view !== 'near';
            world.scene.traverse((n) => { if (n.isPointLight && n !== Lighting.hero && n !== world._playerIllumLight && (n.userData.lamp || n.intensity > 40)) { n.userData.lamp = true; n.visible = lamps; } });
        }
    },

    // how much of the loose greenery and stones is laid; anything you can bump into stays
    share() { return [0, 0.35, 1][this.get().clutter] ?? 1; },

    // is it time to draw again? the simulation keeps running either way
    due() {
        const fps = this.get().fps, now = performance.now();
        if (fps && now - this.last < 1000 / fps - 4) return false;
        this.last = now;
        this.frames++;
        if (now - this.since > 1000) { this.shown = Math.round(this.frames * 1000 / (now - this.since)); this.frames = 0; this.since = now; this.draw(); }
        return true;
    },

    toggle(open = !this.panel) {
        if (!open) { this.panel?.remove(); this.panel = null; return; }
        if (!this.panel) {
            this.panel = document.createElement('div');
            this.panel.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:360px;max-width:92vw;max-height:86vh;overflow:auto;z-index:90;font:14px/1.5 Georgia,serif;color:#f1e4c8;background:rgba(12,10,14,.96);border:1px solid #8a6d3b;border-radius:8px;padding:16px';
            this.panel.addEventListener('click', (e) => {
                const b = e.target.closest('[data-key]');
                if (!b) return;
                const { key, value } = b.dataset;
                if (key === 'close') return this.toggle(false);
                if (key === 'preset') this.preset(value);
                else if (key === 'restart') location.reload();
                else this.change(key, ['view', 'effects'].includes(key) ? value : (value === 'true' ? true : value === 'false' ? false : Number(value)));
            });
            document.body.appendChild(this.panel);
        }
        this.draw();
    },
    draw() {
        if (!this.panel) return;
        const g = this.get();
        const btn = (key, value, label) => `<button data-key="${key}" data-value="${value}" style="margin:2px 4px 2px 0;padding:3px 9px;font:13px Georgia;cursor:pointer;color:#f1e4c8;border:1px solid #8a6d3b;border-radius:4px;background:${String(key === 'preset' ? g.preset : g[key]) === String(value) ? '#8a4b1e' : '#1c1712'}">${label}</button>`;
        const row = (title, key, list) => `<div style="margin-top:8px"><div style="opacity:.75">${title}</div>${list.map(([v, l]) => btn(key, v, l)).join('')}</div>`;
        const html = `<div style="display:flex;justify-content:space-between"><b style="letter-spacing:.1em">GRAPHICS</b>${btn('close', '', 'Close')}</div>
${row('Overall', 'preset', Object.entries(this.PRESETS).map(([k, p]) => [k, p.label]))}
${row('Sharpness', 'scale', [[0.5, '50%'], [0.6, '60%'], [0.85, '85%'], [1, '100%'], [1.5, '150%']])}
${row('Shadows', 'shadows', [[0, 'Off'], [1024, 'Soft'], [2048, 'Fine']])}
${Lighting.glow ? row('Glow', 'glow', [[false, 'Off'], [true, 'On']]) : ''}
${row('View distance', 'view', [['near', 'Near'], ['mid', 'Middle'], ['far', 'Far'], ['all', 'Everything']])}
${row('Grass', 'grass', [[0, 'Off'], [1, 'Sparse'], [2, 'Medium'], [3, 'Lush']])}
${row('Ferns, brush and flowers', 'clutter', [[0, 'Off'], [1, 'Some'], [2, 'All']])}
${row('Scenery shadows (buildings and people keep theirs)', 'itemShadows', [[false, 'Off'], [true, 'On']])}
${row('Magic effects', 'effects', [['off', 'Off'], ['cheap', 'Cheap'], ['full', 'Full']])}
${row('Night sky', 'sky', [[false, 'Off'], [true, 'On']])}
${row('Frame limit', 'fps', [[30, '30'], [60, '60'], [0, 'None']])}
${row('Smooth edges (after restart)', 'edges', [[false, 'Off'], [true, 'On']])}
<div style="margin-top:10px">${btn('restart', '', 'Restart now')} <span style="opacity:.6" id="df-fps">${this.shown} frames a second</span></div>`;
        const still = html.replace(/\d+ frames a second/, '');
        if (still !== this.lastHtml || !this.panel.firstChild) { this.panel.innerHTML = html; this.lastHtml = still; }
        else { const f = this.panel.querySelector('#df-fps'); if (f) f.textContent = `${this.shown} frames a second`; }
    }
};
