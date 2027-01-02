// Old growth forest: the Meshy redwoods, streamed densely around the player.
// Near trees use the detailed copy, distant ones the light copy. Full detail masters live outside the build.
const OldGrowth = {
    IDS: [1, 2, 3, 4].map((n) => `env_redwood_${n}`),
    CELL: 19,            // metres between trees
    RADIUS: 170,
    NEAR: { near: 20, mid: 32, far: 45, all: 60 },    // the full model only this close, by how far the player has chosen to see
    HEIGHT: [34, 58],
    CAPITAL_CLEAR: 380,
    kinds: null,
    group: null,
    trees: [],
    origin: null,
    loading: false,
    hero: { value: null },

    hash(i, j, k) { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); },

    // Cut away whatever would hide the player: bark and leaves between the camera and them, and the crown overhead.
    cutaway(material) {
        material.onBeforeCompile = (shader) => {
            shader.uniforms.uHero = this.hero;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vGrowth;')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvGrowth = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vGrowth;\nuniform vec3 uHero;')
                .replace('#include <map_fragment>', `#include <map_fragment>
                    // the painted bark runs to pink and lime: draw it in toward weathered red-brown
                    float grey = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                    diffuseColor.rgb = mix(diffuseColor.rgb, grey * vec3(1.12, 0.96, 0.82), 0.62);`)
                .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
                    {
                        vec3 toHero = uHero - cameraPosition;
                        float t = clamp(dot(vGrowth - cameraPosition, toHero) / dot(toHero, toHero), 0.0, 1.0);
                        float line = length(vGrowth - cameraPosition - toHero * t);
                        // roots stay whole: only bark and leaves high enough to block the view are cut
                        float hide = t < 0.97 ? (1.0 - smoothstep(5.0, 9.0, line)) * smoothstep(3.0, 5.0, vGrowth.y - uHero.y) : 0.0;
                        float overhead = smoothstep(9.0, 13.0, vGrowth.y - uHero.y) * (1.0 - smoothstep(26.0, 36.0, length(vGrowth.xz - uHero.xz)));
                        float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
                        if (max(hide, overhead) > dither) discard;
                    }`);
        };
        material.customProgramCacheKey = () => 'old_growth_cutaway';
        return material;
    },

    async mesh(id) {
        const packed = globalThis.DFE_EMBEDDED_ASSETS?.[id];
        if (!packed) return null;
        const buffer = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer;
        const gltf = await new Promise((ok, no) => new GLTFLoader().parse(buffer, '', ok, no));
        gltf.scene.updateMatrixWorld(true);
        let mesh = null;
        gltf.scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
        if (!mesh) return null;
        const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox;
        // stand it on the ground, one metre tall, so each tree is scaled by its own height
        const k = 1 / (box.max.y - box.min.y);
        geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        geometry.scale(k, k, k);
        return { geometry, material: this.cutaway(mesh.material) };
    },

    // how far the roots spread at shin height, as a share of the tree's height, so they stop you where you see them
    rootReach(geometry) {
        const p = geometry.getAttribute('position'), bins = new Array(16).fill(0);
        for (let i = 0; i < p.count; i++) {
            const y = p.getY(i);
            if (y < 0.012 || y >= 0.03) continue;
            const x = p.getX(i), z = p.getZ(i), b = Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI * 2) * 16) % 16;
            bins[b] = Math.max(bins[b], Math.hypot(x, z));
        }
        const mid = bins.sort((a, b) => a - b)[8];
        return Math.max(0.075, mid * 0.9);
    },

    async load(scene) {
        if (this.loading || this.kinds || !scene) return;
        this.loading = true;
        const kinds = [];
        for (const id of this.IDS) {
            const near = await this.mesh(id);
            if (near) kinds.push({ near, far: (await this.mesh(`${id}_far`)) || near, root: this.rootReach(near.geometry) });
        }
        if (!kinds.length) return;
        this.group = new THREE.Group();
        this.group.name = 'old_growth';
        const room = Math.ceil(Math.PI * (this.RADIUS / this.CELL + 2) ** 2);
        for (const kind of kinds) {
            for (const level of ['near', 'far']) {
                const m = new THREE.InstancedMesh(kind[level].geometry, kind[level].material, room);
                m.count = 0;
                m.frustumCulled = false;
                m.receiveShadow = level === 'near';
                kind[`${level}Mesh`] = m;
                this.group.add(m);
            }
        }
        this.hero.value = new THREE.Vector3();
        scene.add(this.group);
        this.kinds = kinds;
    },

    clear(world, x, z) {
        if (Math.hypot(x, z) < this.CAPITAL_CLEAR) return false;
        if (typeof Opening !== 'undefined' && Opening.reserved(x, z)) return false;
        for (const [dx, dz] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) {
            if (world.isPointInSettlementPlaza?.(x + dx, z + dz)) return false;
            if (typeof TileGrid5x5 !== 'undefined' && TileGrid5x5.isPointOnAnchoredRoad(x + dx, z + dz)) return false;
        }
        return true;
    },

    place(world) {
        const px = GameState.x, pz = GameState.z, c = this.CELL, span = Math.ceil(this.RADIUS / c);
        const ci = Math.round(px / c), cj = Math.round(pz / c);
        const used = this.kinds.map(() => ({ near: 0, far: 0 }));
        const close = this.NEAR[Graphics.get().view] ?? 60, edge = Math.min(this.RADIUS, Graphics.reach + 40);
        const dummy = new THREE.Object3D();
        const stirred = new Map(this.trees.filter((t) => t.crept || t.settle > 0).map((t) => [t.key, { crept: t.crept, settle: t.settle, last: t.last }]));
        this.trees = [];
        // anything the player has to walk up to keeps a clearing: seams, herb beds, a lost forager's satchel
        if (typeof Resources !== 'undefined') Resources.plan();
        const keep = (typeof Resources !== 'undefined' ? Resources.nodes : []).concat((GameState.woods?.taken || []).filter((q) => q.type === 'lost'));
        // a camp is a clearing you can see into
        const camps = typeof Spoils !== 'undefined' ? Object.values(Spoils.CAMPS) : [];
        for (let i = ci - span; i <= ci + span; i++) {
            for (let j = cj - span; j <= cj + span; j++) {
                const x = i * c + (this.hash(i, j, 1) - 0.5) * c * 0.75;
                const z = j * c + (this.hash(i, j, 2) - 0.5) * c * 0.75;
                const d = Math.hypot(x - px, z - pz);
                if (d > this.RADIUS || this.hash(i, j, 3) > 0.88 || !this.clear(world, x, z)) continue;
                const k = Math.floor(this.hash(i, j, 4) * this.kinds.length);
                const height = this.HEIGHT[0] + this.hash(i, j, 5) * (this.HEIGHT[1] - this.HEIGHT[0]);
                const level = d < close ? 'near' : 'far';
                const r = height * this.kinds[k].root;
                if (keep.some((n) => Math.hypot(n.x - x, n.z - z) < r + 1.5)) continue;
                if (camps.some((n) => Math.hypot(n.x - x, n.z - z) < r + 9)) continue;
                if (typeof Village !== 'undefined' && Math.hypot(Village.x - x, Village.z - z) < r + Village.RADIUS) continue;
                const y = (world.sampleGroundHeight ? world.sampleGroundHeight(x, z) : 0) - 0.3;
                const key = `${i},${j}`, [dx, dz] = GameState.walkers?.[key] || [0, 0];
                const tree = { x: x + dx, z: z + dz, hx: x, hz: z, r, key, height, kind: k, level, turn: this.hash(i, j, 6) * Math.PI * 2 };
                const was = stirred.get(key);
                if (was) Object.assign(tree, was);
                this.trees.push(tree);
                if (d > edge) continue;                  // too far off to be in the picture
                tree.slot = used[k][level];
                dummy.position.set(tree.x, y, tree.z);
                dummy.rotation.y = this.hash(i, j, 6) * Math.PI * 2;
                dummy.scale.setScalar(height);
                dummy.updateMatrix();
                this.kinds[k][`${level}Mesh`].setMatrixAt(used[k][level]++, dummy.matrix);
            }
        }
        this.kinds.forEach((kind, k) => {
            for (const level of ['near', 'far']) {
                const m = kind[`${level}Mesh`];
                m.count = used[k][level];
                m.instanceMatrix.needsUpdate = true;
            }
        });
        this.origin = { x: px, z: pz };
        if (typeof ForestDressing !== 'undefined') ForestDressing.place(world);
    },

    // Called every frame; returns true while these trees stand in for the older drawn-in-code forest.
    update(world, biome) {
        if (!this.kinds) return false;
        const on = biome === 'DARK_FOREST';
        this.group.visible = on;
        if (!on) { this.trees = []; this.origin = null; return false; }
        this.hero.value.set(GameState.x, (GameState.y || 0) + 1.2, GameState.z);
        if (!this.origin || Math.hypot(GameState.x - this.origin.x, GameState.z - this.origin.z) > 14) this.place(world);
        return true;
    },

    obstacles() {
        return this.trees.filter((t) => Math.hypot(t.x - GameState.x, t.z - GameState.z) < 30)
            .map((t) => ({ kind: 'circle', x: t.x, z: t.z, r: t.r, topY: 30, tag: 'old_growth' }))
            .concat(typeof ForestDressing !== 'undefined' ? ForestDressing.obstacles() : []);
    }
};
