// The armoury: class armour from common to the evil mythics (and the Norse Ultima), and forged weapons held in the
// hand. A set replaces the body with its own rigged figure; a weapon replaces the plain studio shape at the same grip.
// [\] opens it. It is a preview rack: what drops it in the world is still to be decided.
const Armory = {
    CLASSES: { knight: 'Knight', barbarian: 'Barbarian', rogue: 'Rogue', healer: 'Healer', druid: 'Druid', runemaster: 'Rune Master', norse: 'Norse' },
    TIERS: { common: ['Common', 12, '#c9c9c9'], rare: ['Rare', 22, '#5aa0ff'], legendary: ['Legendary', 34, '#ff9a3c'], mythic: ['Mythic', 50, '#ffd257'], evil: ['Evil Mythic', 50, '#e0364a'], ultima: ['Ultima', 70, '#9ff2ff'] },
    cache: {}, held: null, panel: null, wearing: null,

    has(id) { return Boolean(globalThis.DFE_EMBEDDED_ASSETS?.[id]); },
    sets() {
        const out = [];
        for (const c in this.CLASSES) for (const t in this.TIERS) if (this.has(`set_${c}_${t}`)) out.push({ id: `set_${c}_${t}`, cls: c, tier: t });
        return out;
    },
    load(id) {
        if (!this.cache[id]) {
            this.cache[id] = AssetRegistry.resolveAssetSource(id).then((found) => new Promise((done) => {
                if (found.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else if (found.url) new GLTFLoader().load(found.url, done, undefined, () => done(null));
                else done(null);
            })).then((gltf) => { gltf?.scene?.traverse((n) => { if (n.isMesh) this.matte(n.material); }); return gltf; });
        }
        return this.cache[id];
    },
    // with no sky to reflect, full metal renders black: make it mostly matte and let the paint carry itself a little
    matte(m) {
        if (!m || m.userData.matte) return;
        m.userData.matte = true;
        m.metalnessMap = null; m.metalness = 0.18; m.roughnessMap = null; m.roughness = 0.62;
        if (m.map) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.16; }
        m.needsUpdate = true;
    },
    // armour turns part of every blow
    soften(damage) {
        const t = GameState.armorSet?.split('_')[2];
        const a = Math.max(t ? this.TIERS[t][1] : 0, typeof LifeSkills !== 'undefined' ? LifeSkills.armour() : 0);
        return damage * (100 / (100 + a));
    },

    async wear(id, world = World3D) {
        const kin = world?.playerKinematics;
        if (!kin) return false;
        GameState.armorSet = id || null;
        if (!id) { this.wearing = null; await world.loadSlotFromRegistry('seeker_player'); Wardrobe.body = null; return true; }
        const gltf = await this.load(id);
        if (!gltf?.scene || GameState.armorSet !== id) return false;
        // the sets are rigged arms-out, so they need no hand-to-hip clean-up; that pass is tuned for bare slim arms and
        // ties thick gauntlets and cuffs to the hips
        gltf.scene.traverse((n) => { if (n.isSkinnedMesh) n.userData.dfeCleanWeights = true; });
        const old = world.customBindings.seeker_player?.root;
        if (old) world.scene.remove(old);
        kin.attachGlbModel(gltf, {});
        world.customBindings.seeker_player = { root: kin.state.glbTarget?.root || gltf.scene, retargeted: true };
        this.wearing = id;
        return true;
    },

    wield(itemId) {
        const ld = ensurePlayerLoadout();
        if (!ld || !ItemAndMagicCatalog.getItemById(itemId)) return false;
        ld.items[itemId] = Math.max(1, ld.items[itemId] || 0);
        ld.equipped.weapon = itemId;
        World3D.syncPlayerEquipmentFromLoadout();
        return true;
    },
    // put the forged model where the studio shape was, grip in the palm, blade along the group's length (+z)
    async mount(world) {
        const rig = world?.playerKinematics?.rig, ld = GameState.loadout;
        if (!rig || !ld) return;
        const item = ld.equipped?.weapon ? ItemAndMagicCatalog.getItemById(ld.equipped.weapon) : null;
        const want = item?.model && this.has(item.model) ? item.id : null;
        if (want === (this.held?.id || null) || this.mounting === want) return;
        if (this.held) { this.held.group.remove(this.held.model); for (const c of this.held.group.children) c.visible = true; this.held = null; }
        if (!want) return;
        this.mounting = want;
        const gltf = await this.load(item.model);
        this.mounting = undefined;
        const group = rig.twoHandMeshes?.[item.rigValue] || rig.oneHandMeshes?.[item.rigValue];
        if (!gltf?.scene || !group || this.held || GameState.loadout.equipped.weapon !== want) return;
        const model = this.upright(gltf.scene, item);
        for (const c of group.children) c.visible = false;
        group.add(model);
        this.held = { id: want, group, model };
    },
    upright(scene, item) {
        const mesh = scene.clone(true);
        const box = new THREE.Box3().setFromObject(mesh), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
        mesh.position.sub(mid);
        const inner = new THREE.Group(); inner.add(mesh);
        // the long axis of the model, except a crossbow, whose bow is wider than its stock is long
        const k = item.length / Math.max(size.x, size.y, size.z);
        inner.scale.setScalar(k);
        inner.position.y = item.length * (0.5 - item.grip);      // grip at the origin
        const outer = new THREE.Group(); outer.add(inner);
        outer.rotation.x = Math.PI / 2;
        outer.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.frustumCulled = false; } });
        return outer;
    },

    toggle(open = !this.panel) {
        if (!open) { this.panel?.remove(); this.panel = null; return; }
        if (this.panel) return;
        const p = this.panel = document.createElement('div');
        p.style.cssText = 'position:fixed;left:16px;top:70px;width:420px;max-height:76vh;overflow:auto;z-index:60;font:13px/1.6 Georgia,serif;color:#f1e4c8;background:rgba(14,11,8,.95);border:1px solid #8a6d3b;border-radius:4px;padding:14px';
        const btn = (act, id, label, colour) => `<button data-act="${act}" data-id="${id}" style="margin:2px;font:12px Georgia;background:#231c12;color:${colour};border:1px solid #6b5630;border-radius:3px;cursor:pointer">${label}</button>`;
        const by = {};
        for (const s of this.sets()) (by[s.cls] = by[s.cls] || []).push(s);
        const weapons = ItemAndMagicCatalog.MASTER_ITEM_CATALOG.filter((i) => i.model && this.has(i.model));
        p.innerHTML = `<div style="letter-spacing:.14em">THE ARMOURY ${btn('close', '', '×', '#fff')}</div>`
            + Object.entries(by).map(([c, list]) => `<div><b>${this.CLASSES[c]}</b><br>${list.map((s) => btn('wear', s.id, this.TIERS[s.tier][0], this.TIERS[s.tier][2])).join('')}</div>`).join('')
            + `<div>${btn('wear', '', 'Own clothes', '#fff')}</div><hr style="border-color:#4a3b20"><b>Weapons</b><br>`
            + weapons.map((i) => btn('wield', i.id, i.name, this.TIERS[i.tier][2])).join('');
        p.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.dataset.act === 'close') this.toggle(false);
            else if (b.dataset.act === 'wear') this.wear(b.dataset.id || null);
            else this.wield(b.dataset.id);
        });
        document.body.appendChild(p);
    }
};
