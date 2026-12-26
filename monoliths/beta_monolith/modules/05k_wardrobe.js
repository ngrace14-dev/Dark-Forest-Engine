// Worn armour: every piece is a separate skinned mesh that rides the body's own skeleton.
const Wardrobe = {
    PACK: 'armor_player',
    SLOTS: ['shoulder', 'chest', 'arms', 'waist', 'legs', 'boots'],
    body: null,
    worn: [],
    loading: null,

    // the pack is read once; its meshes are moved onto whichever body the player has now
    fetch() {
        if (!this.loading) {
            this.loading = AssetRegistry.resolveAssetSource(this.PACK).then((found) => new Promise((done) => {
                if (found.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else if (found.url) new GLTFLoader().load(found.url, done, undefined, () => done(null));
                else done(null);
            }));
        }
        return this.loading;
    },

    async sync(world) {
        const model = world?.playerKinematics?.state?.glbTarget?.model;
        if (!model) return;
        if (model !== this.body) {
            this.body = model;
            this.worn = [];
            const pack = await this.fetch();
            // the body may have been swapped again while the file was read
            if (!pack?.scene || this.body !== model) return;
            this.dress(model, pack);
        }
        this.show();
    },

    dress(model, pack) {
        const bones = {};
        let skin = null;
        model.traverse((n) => { if (n.isBone) bones[n.name] = n; else if (n.isSkinnedMesh && !skin) skin = n; });
        if (!skin) return;
        const pieces = [];
        pack.scene.traverse((n) => { if (n.isSkinnedMesh && n.name.startsWith('armor_')) pieces.push(n); });
        for (const source of pieces) {
            const mapped = source.skeleton.bones.map((b) => bones[b.name]);
            if (mapped.some((b) => !b)) continue;
            const mesh = new THREE.SkinnedMesh(source.geometry, source.material);
            mesh.name = source.name;
            mesh.position.copy(source.position);
            mesh.quaternion.copy(source.quaternion);
            mesh.scale.copy(source.scale);
            mesh.bind(new THREE.Skeleton(mapped, source.skeleton.boneInverses), source.bindMatrix);
            mesh.frustumCulled = false;
            mesh.castShadow = mesh.receiveShadow = true;
            skin.parent.add(mesh);
            this.worn.push(mesh);
        }
    },

    show() {
        const equipped = GameState.loadout?.equipped || ItemAndMagicCatalog.createDefaultLoadoutState().equipped;
        const on = this.SLOTS.map((slot) => equipped[slot] && ItemAndMagicCatalog.getItemById(equipped[slot])?.wear).filter(Boolean);
        // the trousers underneath are never taken off
        for (const mesh of this.worn) mesh.visible = mesh.name.startsWith('armor_under') || on.some((w) => mesh.name.startsWith(w));
    },

    upgrade(saved, loadout) {
        if (!loadout?.equipped || !saved?.equipped || 'shoulder' in saved.equipped) return;
        const fresh = ItemAndMagicCatalog.createDefaultLoadoutState().equipped;
        for (const slot of this.SLOTS) {
            loadout.equipped[slot] = fresh[slot];
            loadout.items[fresh[slot]] = Math.max(1, loadout.items[fresh[slot]] || 0);
        }
    }
};
