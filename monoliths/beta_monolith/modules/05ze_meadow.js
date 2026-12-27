// The grass from the Kinematics Lab's GPU field, in the game: real blades that sway and part underfoot. It follows
// the player, sits on the true ground (hills included) and grows only where grass would: the castle hill's gentler
// slopes and the land beyond the walls, never on paving, roads, cliffs or the cart track.
const Meadow = {
    SPAN: 80, CELLS: 128,     // metres of ground read around the player, and how finely
    LEVELS: [null, { grass: 0.4, grassWide: 1.8 }, { grass: 0.65, grassWide: 1.45 }, { grass: 1.0, grassWide: 1.15 }],
    field: null, map: null, data: null, at: null, level: -1, live: null,

    create(world) {
        const field = WeatherAndGrassVfx.createGpuGrassField(THREE, world.scene, {
            gridDim: 7, tileSize: 9, bladesHighLOD: 2600, bladesLowLOD: 800, lodDistance: 60, planarShadows: false,
            grassLength: 0.42, grassWidth: 0.055, grassBend: 0.5, windStrength: 0.55, fadeStart: 70, fadeEnd: 110
        });
        if (!field) return null;
        const N = this.CELLS;
        this.data = new Uint16Array(N * N * 4);
        this.map = new THREE.DataTexture(this.data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
        this.map.magFilter = this.map.minFilter = THREE.LinearFilter;
        const mat = field.mainMat;
        mat.uniforms.uGroundMap = { value: this.map };
        mat.uniforms.uGroundArea = { value: new THREE.Vector3(0, 0, this.SPAN) };
        // the lab's ground is flat; here each blade reads its own height and whether it may grow at all
        const must = (text, old, next) => { if (!text.includes(old)) throw new Error(`grass shader changed: ${old}`); return text.split(old).join(next); };
        let v = mat.vertexShader;
        v = must(v, 'attribute float aBladeId;', 'attribute float aBladeId;\nuniform sampler2D uGroundMap;\nuniform vec3 uGroundArea;');
        // blades gather into tufts with soil showing between, not an even sprinkle of single shoots
        v = must(v, 'vec2 bladeWorldXZ = tileWorldCenter + localOffset;', `vec2 bladeWorldXZ = tileWorldCenter + localOffset;
vec2 cell = floor(bladeWorldXZ / 0.62);
vec2 heart = (cell + 0.2 + 0.6 * fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453)) * 0.62;
bladeWorldXZ = mix(bladeWorldXZ, heart, 0.68);`);
        v = must(v, 'float bladeHeight = uGrassLength', 'vec2 ground = texture2D(uGroundMap, (bladeWorldXZ - uGroundArea.xy) / uGroundArea.z).rg;\ngKeep *= smoothstep(0.25, 0.75, ground.g);\nfloat bladeHeight = uGrassLength');
        v = must(v, 'tileBaseY + yPos', 'ground.r + yPos');
        v = must(v, 'tileBaseY + 0.35', 'ground.r + 0.35');
        // every tuft its own height, so the sward rises and falls instead of reading as one repeated plant
        v = must(v, 'float bladeHeight = uGrassLength', 'float tuft = fract(sin(dot(cell, vec2(41.3, 289.1))) * 15731.7);\nfloat sward = 0.5 + 0.5 * sin(bladeWorldXZ.x * 0.19) * sin(bladeWorldXZ.y * 0.23);\ngKeep *= 0.45 + 0.75 * tuft * (0.55 + 0.9 * sward);\nfloat bladeHeight = uGrassLength');
        mat.vertexShader = v;
        let f = mat.fragmentShader;
        // darker, colder greens than the lab's summer field, and the same tone curve as the rest of the game
        f = must(f, 'float realShadow = 1.0;', 'albedo *= mix(vec3(0.46, 0.56, 0.40), vec3(0.66, 0.66, 0.46), smoothstep(-0.4, 0.8, sin(vWorldPos.x * 0.13) * sin(vWorldPos.z * 0.17)));\n            float realShadow = 1.0;');
        f = must(f, 'gl_FragColor = vec4(litColor, 1.0);', 'gl_FragColor = vec4(litColor, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>');
        mat.fragmentShader = f;
        field.group.name = 'meadow';
        // on the lightest setting a blade has two segments, not five
        this.full = field.tiles[0].mesh.geometry;
        this.lean = WeatherAndGrassVfx.createGrassBladeGeo(THREE, 2, 1040, 9);
        for (const t of field.tiles) { t.mesh.castShadow = false; t.mesh.receiveShadow = true; }
        return field;
    },

    // 1 where a blade may stand
    grows(world, x, z, y) {
        const patch = Math.sin(x * 0.31) * Math.sin(z * 0.27) + 0.6 * Math.sin(x * 0.83 + z * 0.71);
        if (patch < -0.55) return 0;                                   // bare patches break up the sward
        const r = Math.hypot(x, z);
        if (r < 331) {                                                 // inside the walls only the hill is green
            if (typeof CapitalRise === 'undefined' || y < 0.35) return 0;
            if (CapitalRise.nearRoad(x, z).d < CapitalRise.HALF + 0.5) return 0;
            const d = 0.8, dx = CapitalRise.terrain(x + d, z) - CapitalRise.terrain(x - d, z), dz = CapitalRise.terrain(x, z + d) - CapitalRise.terrain(x, z - d);
            if (Math.hypot(dx, dz) / (2 * d) > 0.75) return 0;         // bare rock on the steeps
            const M = CapitalRise.MOUNT;
            return y > CapitalRise.HEIGHT - 0.5 && Math.hypot(x - M.x, z - M.z) < 104 ? 0 : 1;
        }
        if (r < 340) return 0;
        return world._isBlockedGrass?.(x, z) ? 0 : 1;
    },

    read(world, cx, cz) {
        const N = this.CELLS, step = this.SPAN / N, x0 = cx - this.SPAN / 2, z0 = cz - this.SPAN / 2, half = THREE.DataUtils.toHalfFloat;
        const live = new Uint8Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step, y = world.sampleGroundHeight(x, z);
            const g = this.grows(world, x, z, y), k = j * N + i;
            this.data[k * 4] = half(y); this.data[k * 4 + 1] = half(g);
            live[k] = g;
        }
        this.map.needsUpdate = true;
        this.field.uniforms.uGroundArea.value.set(x0, z0, this.SPAN);
        this.at = { x: cx, z: cz }; this.live = { grid: live, x0, z0, step };
    },

    // does anything grow on this tile? empty ones are not drawn at all
    any(x, z) {
        const { grid, x0, z0, step } = this.live, N = this.CELLS;
        for (let j = Math.max(0, Math.floor((z - 4.5 - z0) / step)); j < Math.min(N, Math.ceil((z + 4.5 - z0) / step)); j++) {
            for (let i = Math.max(0, Math.floor((x - 4.5 - x0) / step)); i < Math.min(N, Math.ceil((x + 4.5 - x0) / step)); i++) if (grid[j * N + i]) return true;
        }
        return false;
    },

    sync(world, t) {
        const level = Graphics.get().grass;
        if (!level || (typeof Opening !== 'undefined' && Opening.indoors())) { if (this.field) this.field.group.visible = false; return; }
        if (!this.field) { this.field = this.create(world); if (!this.field) return; }
        const field = this.field, x = GameState.x, z = GameState.z;
        field.group.visible = true;
        if (level !== this.level) {
            this.level = level; field.applyQuality(this.LEVELS[level]);
            for (const tile of field.tiles) tile.mesh.geometry = level === 1 ? this.lean : this.full;
        }
        if (!this.at || Math.hypot(x - this.at.x, z - this.at.z) > 6) this.read(world, Math.round(x), Math.round(z));
        field.setCenter(x, z);
        field.setPush(x, z, 1.1, 1.3);
        const u = field.uniforms, sun = world.sunLight;
        u.uTime.value = t;
        u.uSunDirection.value.copy(sun.position).sub(sun.target.position).normalize();
        u.uSunColor.value.copy(sun.color);
        u.uLightIntensity.value = sun.intensity * 0.55;
        if (world.scene.fog) { u.uFogColor.value.copy(world.scene.fog.color); u.uFogDensity.value = world.scene.fog.density; }
        const G = field.group.position;
        for (const tile of field.tiles) {
            const wx = G.x + tile.mesh.position.x, wz = G.z + tile.mesh.position.z;
            tile.mesh.visible = this.any(wx, wz);
        }
    }
};
