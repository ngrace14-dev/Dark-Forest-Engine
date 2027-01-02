// Living off the land, the Kenshi way: stand at a seam or a herb bed and work it; it gives a unit at a time, your skill
// rises, the node runs out and comes back after some days. Also the forest's undergrowth: ferns, stumps, logs, rocks.
const Resources = {
    KINDS: {
        iron: { name: 'Iron seam', model: 'env_ore_iron', give: 'iron ore', tool: 'pick', rare: 'silver ore', skill: 'TOUGHNESS', secs: 4.5, stock: 8, size: 1.7, regrow: 4, verb: 'Mining' },
        copper: { name: 'Copper seam', model: 'env_ore_copper', give: 'copper ore', tool: 'pick', rare: 'silver ore', skill: 'TOUGHNESS', secs: 5.5, stock: 6, size: 1.6, regrow: 5, verb: 'Mining' },
        stone: { name: 'Stone outcrop', model: 'env_stone_outcrop', give: 'stone', tool: 'pick', skill: 'TOUGHNESS', secs: 3, stock: 12, size: 1.9, regrow: 3, verb: 'Quarrying' },
        wood: { name: 'Fallen redwood', model: 'env_fallen_log', give: 'timber', tool: 'hatchet', rare: 'heartwood', skill: 'TOUGHNESS', secs: 3.5, stock: 10, size: 3.4, regrow: 3, verb: 'Cutting' },
        herb: { name: 'Herb bed', model: 'env_herb_patch', give: 'healing herbs', tool: 'sickle', rare: 'bloodroot', skill: 'SURVIVAL', secs: 2.5, stock: 4, size: 1.1, regrow: 2, verb: 'Gathering' }
    },
    SCENERY: [['env_fern_clump', 520, 1.5], ['env_stump_roots', 70, 2.6], ['env_fallen_log', 50, 3.6], ['env_stone_outcrop', 60, 2.0]],
    nodes: [], beds: [], at: null, job: null, models: {}, built: false, bar: null,

    rand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    // nodes sit in small clusters in the woods outside the barrier, the same places every run
    plan() {
        if (this.nodes.length) return;
        const r = this.rand(1807);
        const kinds = ['wood', 'herb', 'stone', 'iron', 'herb', 'wood', 'copper', 'iron'];
        for (let c = 0; c < 26; c++) {
            const ang = c < 4 ? c * 1.57 + 0.15 : r() * Math.PI * 2, rad = c < 4 ? 385 + c * 6 : 390 + r() * 520;
            const kind = kinds[c % kinds.length];
            for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
                this.nodes.push({ id: `res_${c}_${i}`, kind, x: Math.sin(ang) * rad + (r() - 0.5) * 16, z: Math.cos(ang) * rad + (r() - 0.5) * 16, turn: r() * 6.3, grow: 0.85 + r() * 0.35 });
            }
        }
    },
    left(n) {
        const took = (GameState.harvest || (GameState.harvest = {}))[n.id];
        if (took && GameState.day - took.day >= this.KINDS[n.kind].regrow) delete GameState.harvest[n.id];
        return this.KINDS[n.kind].stock - (GameState.harvest[n.id]?.n || 0);
    },

    fetch(id) {
        if (!this.models[id]) {
            this.models[id] = AssetRegistry.resolveAssetSource(id).then((found) => new Promise((done) => {
                if (found.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else done(null);
            })).then((gltf) => {
                let mesh = null;
                gltf?.scene?.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
                if (!mesh) return null;
                Armory.matte(mesh.material);
                const geo = mesh.geometry.clone();
                geo.computeBoundingBox();
                const b = geo.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
                geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
                geo.scale(1 / w, 1 / w, 1 / w);               // one metre wide, standing on the ground
                return { geo, material: mesh.material };
            });
        }
        return this.models[id];
    },

    async build() {
        this.built = true;
        this.plan();
        const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        const place = (model, spots, size, sink) => {
            const mesh = new THREE.InstancedMesh(model.geo, model.material, spots.length);
            const all = spots.map((s) => {
                const k = size * s.grow;
                M.compose(new THREE.Vector3(s.x, (World3D.sampleGroundHeight?.(s.x, s.z) || 0) - sink * k, s.z), q.setFromAxisAngle(up, s.turn), new THREE.Vector3(k, k, k));
                return { x: s.x, z: s.z, m: M.clone() };
            });
            mesh.count = 0;
            mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false;
            World3D.scene.add(mesh);
            this.beds.push({ mesh, all });
            return mesh;
        };
        for (const [kind, k] of Object.entries(this.KINDS)) {
            const model = await this.fetch(k.model);
            if (model) place(model, this.nodes.filter((n) => n.kind === kind), k.size, 0.03);
        }
        // undergrowth, thinning away from the Capital
        const r = this.rand(4021);
        for (const [id, count, size] of this.SCENERY) {
            const model = await this.fetch(id);
            if (!model) continue;
            const spots = [];
            for (let i = 0; i < count; i++) {
                const ang = r() * Math.PI * 2, rad = 372 + r() * r() * 620;
                spots.push({ x: Math.sin(ang) * rad, z: Math.cos(ang) * rad, turn: r() * 6.3, grow: 0.65 + r() * 0.6 });
            }
            place(model, spots, size, 0.06);
        }
        this.at = null;
    },

    // only what stands near enough to be in the picture is handed to the card
    show(px, pz) {
        const far = Math.min(180, Graphics.reach + 14);
        if (this.at && this.at.far === far && Math.hypot(px - this.at.x, pz - this.at.z) < 6) return;
        this.at = { x: px, z: pz, far };
        for (const { mesh, all } of this.beds) {
            let n = 0;
            for (const s of all) if (Math.hypot(s.x - px, s.z - pz) < far) mesh.setMatrixAt(n++, s.m);
            mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true;
        }
    },

    nearest(px, pz) {
        this.plan();
        return this.nodes.map((n) => [n, Math.hypot(n.x - px, n.z - pz)]).filter(([n, d]) => d < 1.2 + this.KINDS[n.kind].size * 0.6 && this.left(n) > 0)
            .sort((a, b) => a[1] - b[1])[0]?.[0] || null;
    },
    start() {
        const n = this.nearest(GameState.x, GameState.z);
        if (!n) return false;
        this.job = { n, t: 0, x: GameState.x, z: GameState.z, swing: 0 };
        GameState.heading = Math.atan2(n.x - GameState.x, n.z - GameState.z);
        const k = this.KINDS[n.kind];
        BetaUI.toast(`${k.verb} the ${k.name.toLowerCase()}${LifeSkills.has(k.tool) ? '' : ` bare-handed (slow without a ${TOOLS[k.tool].name.toLowerCase()})`}. Move to stop.`);
        return true;
    },
    stop() { this.job = null; this.bar?.remove(); this.bar = null; },

    step(dt, px, pz) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        if (!this.built && World3D?.scene && Math.hypot(px, pz) > 250) this.build();
        this.show(px, pz);
        const j = this.job;
        if (!j) return;
        const k = this.KINDS[j.n.kind];
        // walking off, dodging or being thrown clear stops the work; the swing's own lunge does not, so he is held to his spot
        const pk = World3D?.playerKinematics?.state;
        if (GameState._moving || pk?.dodge?.active || Math.hypot(px - j.x, pz - j.z) > 2.5 || Vitals.out() || this.left(j.n) <= 0) return this.stop();
        GameState.x = j.x; GameState.z = j.z;
        if (pk?.pos) { pk.pos.x = j.x; pk.pos.z = j.z; }
        const skill = SkillEngine.getSkill(k.skill)?.points || 0;
        j.t += dt * (1 + skill / 240) * LifeSkills.speed('gathering') * (LifeSkills.has(k.tool) ? 1 : TOOLS[k.tool].bare);
        j.swing -= dt;
        if (j.swing <= 0 && j.n.kind !== 'herb') { j.swing = 1.5; World3D.playerKinematics?.triggerAction?.(); BetaSFX.carve(); Hunters.noise(j.n.x, j.n.z, 35); World3D.triggerImpactVfx?.({ x: j.n.x, y: 0.8, z: j.n.z }, 6); }
        if (j.t >= k.secs) {
            j.t = 0;
            const took = GameState.harvest[j.n.id] || (GameState.harvest[j.n.id] = { n: 0, day: GameState.day });
            took.n++; took.day = GameState.day;
            const m = GameState.materials || (GameState.materials = {});
            const got = LifeSkills.yield('gathering');
            m[k.give] = (m[k.give] || 0) + got;
            // the deep woods give up their rarer things to a practised hand
            let find = '';
            if (k.rare && Math.hypot(j.n.x, j.n.z) > DEEP_WOODS && LifeSkills.rank('gathering') >= 1 && Math.random() < 0.06 * LifeSkills.rank('gathering')) {
                m[k.rare] = (m[k.rare] || 0) + 1;
                find = ` — and ${k.rare}!`;
            }
            LifeSkills.train('gathering', 0.8, GOODS[k.give].tier);
            SkillEngine.evolveInField(k.skill, 0.3);
            BetaUI.toast(`+${got} ${k.give} (${m[k.give]} held)${find}${this.left(j.n) <= 0 ? ' — worked out' : ''}`);
        }
        if (!this.bar) {
            this.bar = document.createElement('div');
            this.bar.style.cssText = 'position:fixed;left:50%;bottom:120px;transform:translateX(-50%);width:220px;height:8px;z-index:41;background:rgba(10,8,6,.8);border:1px solid #6b5630';
            this.bar.appendChild(document.createElement('i')).style.cssText = 'display:block;height:100%;background:#d9a441';
            document.body.appendChild(this.bar);
        }
        this.bar.firstChild.style.width = `${Math.min(100, j.t / k.secs * 100)}%`;
    }
};
