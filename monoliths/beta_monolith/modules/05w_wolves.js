// Dire wolves. A hunt goes by stages, after real packs (MacNulty and others): search, a silent approach from downwind,
// a crouched watch, short testing rushes, then a chase if you run, harassment if you stand, or the kill if you are hurt.
// Stand firm and hit back while healthy and they may think better of it. The ring follows two rules (Muro et al. 2011): close to a safe distance; once there, move away from
// packmates. Encirclement comes out of that with no orders given. On top: a howl, one wolf lunging at a time (from
// behind if it can). A pack is a family, not a ladder of rivals (Mech 1999): a breeding pair and their grown young. The
// young do the testing, the parents weigh in once prey is held, either parent can lead, and without both the young scatter. They cannot cross the Capital's barrier.
const Wolves = {
    SAFE: 5.5, CHASE: 9.2, BARRIER: 365, packs: [], source: null, loading: null, seeded: false,

    fetch() {
        if (!this.loading) {
            this.loading = AssetRegistry.resolveAssetSource('mon_dire_wolf').then((found) => new Promise((done) => {
                if (found.override?.buffer) new GLTFLoader().parse(found.override.buffer.slice(0), '', done, () => done(null));
                else if (found.url) new GLTFLoader().load(found.url, done, undefined, () => done(null));
                else done(null);
            })).then((gltf) => {
                let mesh = null;
                gltf?.scene?.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
                this.source = mesh && this.skin(mesh);
            });
        }
        return this.loading;
    },

    // joints measured from the model: [name, parent, y, z, x]; head toward +z
    JOINTS: [
        ['hips', null, 0.15, -0.28, 0], ['chest', 'hips', 0.19, 0.10, 0], ['neck', 'chest', 0.23, 0.42, 0], ['head', 'neck', 0.25, 0.64, 0],
        ['tail1', 'hips', 0.21, -0.44, 0], ['tail2', 'tail1', 0.19, -0.68, 0],
        ['fl', 'chest', 0.08, 0.25, 0.11], ['flk', 'fl', -0.16, 0.23, 0.11], ['fr', 'chest', 0.08, 0.25, -0.11], ['frk', 'fr', -0.16, 0.23, -0.11],
        ['bl', 'hips', 0.09, -0.32, 0.11], ['blk', 'bl', -0.18, -0.40, 0.11], ['br', 'hips', 0.09, -0.32, -0.11], ['brk', 'br', -0.18, -0.40, -0.11]
    ],
    // the model has no skeleton, so each point is weighted to the joints by where it sits
    skin(mesh) {
        const geo = mesh.geometry.clone(), pos = geo.getAttribute('position');
        const at = Object.fromEntries(this.JOINTS.map((j, i) => [j[0], i]));
        const index = new Uint16Array(pos.count * 4), weight = new Float32Array(pos.count * 4);
        const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            const w = {};
            const front = z > 0.08 && z < 0.55, back = z > -0.56 && z < -0.06;
            const legness = (front || back) ? ramp(y, 0.10, -0.06) : 0;
            if (legness > 0) {
                const leg = (front ? 'f' : 'b') + (x >= 0 ? 'l' : 'r');
                const low = ramp(y, (front ? -0.11 : -0.13), (front ? -0.21 : -0.23));
                w[leg] = legness * (1 - low); w[leg + 'k'] = legness * low;
            }
            const rest = 1 - legness;
            if (rest > 0) {
                const head = ramp(z, 0.55, 0.66), neck = ramp(z, 0.34, 0.48) - head, tail2 = ramp(-z, 0.62, 0.74),
                    tail1 = ramp(-z, 0.42, 0.52) - tail2, chest = ramp(z, -0.22, 0.08) * (1 - head - neck), hips = Math.max(0, 1 - head - neck - tail1 - tail2 - chest);
                for (const [k, v] of Object.entries({ head, neck, tail1, tail2, chest, hips })) if (v > 0) w[k] = (w[k] || 0) + v * rest;
            }
            const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((n, e) => n + e[1], 0) || 1;
            top.forEach(([k, v], n) => { index[i * 4 + n] = at[k]; weight[i * 4 + n] = v / sum; });
        }
        geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
        geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
        // black fur on a dark forest floor vanishes: give it a little light of its own
        const material = mesh.material.clone();
        material.emissive = new THREE.Color(0x6a7080); material.emissiveMap = material.map; material.emissiveIntensity = 0.9;
        return { geo, material };
    },

    build(scale) {
        const bones = {}, list = [], abs = {};
        const root = new THREE.Group(), body = new THREE.Group();
        for (const [name, parent, y, z, x] of this.JOINTS) {
            const b = new THREE.Bone(); b.name = name; abs[name] = [x, y, z];
            const p = parent ? abs[parent] : [0, 0, 0];
            b.position.set(x - p[0], y - p[1], z - p[2]);
            if (parent) bones[parent].add(b);
            bones[name] = b; list.push(b);
        }
        const mesh = new THREE.SkinnedMesh(this.source.geo, this.source.material);
        mesh.add(bones.hips);
        mesh.updateMatrixWorld(true);
        mesh.bind(new THREE.Skeleton(list));
        mesh.frustumCulled = false; mesh.castShadow = true;
        mesh.position.y = 0.49;       // paws on the ground
        // red eyes with a small bloom round each, so they show from the game camera
        const eye = new THREE.MeshBasicMaterial({ color: 0xff2410, toneMapped: false }), eyes = [];
        for (const side of [-1, 1]) {
            const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), eye);
            e.position.set(side * 0.049, 0.022, this.eyeDepth(0.049, 0.022));
            const halo = new THREE.Sprite(this.halo()); halo.scale.setScalar(0.1); e.add(halo);
            bones.head.add(e); eyes.push(e);
        }
        const glow = { value: 1 };
        mesh.material = this.runed(this.source.material, glow);
        body.add(mesh); body.scale.setScalar(scale * 1.25); root.add(body);
        return { root, body, mesh, bones, eyes, glow };
    },

    // set into the face: find where the muzzle's surface actually is at eye height
    eyeDepth(x, y) {
        if (this.eyeZ === undefined) {
            const head = this.JOINTS.find((j) => j[0] === 'head'), probe = new THREE.Mesh(this.source.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
            const hit = new THREE.Raycaster(new THREE.Vector3(x, head[2] + y, 2), new THREE.Vector3(0, 0, -1)).intersectObject(probe)[0];
            this.eyeZ = hit ? hit.point.z - head[3] - 0.004 : 0.175;
        }
        return this.eyeZ;
    },

    halo() {
        if (!this.haloMaterial) {
            const c = document.createElement('canvas'); c.width = c.height = 64;
            const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
            r.addColorStop(0, 'rgba(255,60,30,0.9)'); r.addColorStop(0.35, 'rgba(255,20,0,0.35)'); r.addColorStop(1, 'rgba(255,0,0,0)');
            g.fillStyle = r; g.fillRect(0, 0, 64, 64);
            this.haloMaterial = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
        }
        return this.haloMaterial;
    },

    // Futhark staves painted once; the left half is laid along each flank, the right half down the spine
    runeSheet() {
        if (!this.sheet) {
            const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
            const g = c.getContext('2d');
            g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256);
            g.strokeStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 9;
            // strokes on a 4 x 6 grid: ansuz, raido, tiwaz, sowilo, algiz, kenaz
            const RUNES = [[[1,0,1,6],[1,0,3,2],[1,2,3,4]], [[1,0,1,6],[1,0,3,1.5],[3,1.5,1,3],[1,3,3,6]], [[2,0,2,6],[2,0,0,2],[2,0,4,2]],
                [[3,0,1,2],[1,2,3,4],[3,4,1,6]], [[2,0,2,6],[2,3,0,0.5],[2,3,4,0.5]], [[3,1,1,3],[1,3,3,5]]];
            const rune = (n, x, y, h) => {
                const u = h / 6; g.lineWidth = h * 0.085; g.beginPath();
                for (const [a, b, cx, d] of RUNES[n]) { g.moveTo(x + (a - 2) * u, y - h / 2 + b * u); g.lineTo(x + (cx - 2) * u, y - h / 2 + d * u); }
                g.stroke();
            };
            [[0, 70, 120, 92], [1, 176, 142, 66], [2, 262, 122, 74], [3, 350, 140, 66], [4, 440, 112, 96]].forEach((r) => rune(...r));
            [5, 2, 0, 3, 1].forEach((n, i) => rune(n, 560 + i * 100, 128, 62));
            this.sheet = new THREE.CanvasTexture(c);
        }
        return this.sheet;
    },

    runed(base, glow) {
        const material = base.clone(), sheet = this.runeSheet();
        material.onBeforeCompile = (shader) => {
            shader.uniforms.runeSheet = { value: sheet };
            shader.uniforms.runeGlow = glow;
            // taken from the resting shape, so the marks stay on the hide as it runs
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vRuneAt; varying vec3 vRuneFace;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuneAt = position; vRuneFace = normal;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform sampler2D runeSheet; uniform float runeGlow; varying vec3 vRuneAt; varying vec3 vRuneFace;')
                .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                    vec3 rf = normalize(vRuneFace);
                    float ru = (vRuneAt.z + 0.46) / 0.9;
                    vec2 flank = vec2(ru * 0.5, (vRuneAt.y - 0.02) / 0.27);
                    vec2 spine = vec2(0.5 + ru * 0.5, vRuneAt.x / 0.16 + 0.5);
                    float onBody = step(0.0, ru) * step(ru, 1.0);
                    float side = onBody * step(0.0, flank.y) * step(flank.y, 1.0) * smoothstep(0.35, 0.7, abs(rf.x));
                    float back = onBody * step(0.0, spine.y) * step(spine.y, 1.0) * smoothstep(0.55, 0.85, rf.y) * step(0.12, vRuneAt.y);
                    float mark = max(side * texture2D(runeSheet, flank).r, back * texture2D(runeSheet, spine).r);
                    totalEmissiveRadiance += vec3(1.0, 0.015, 0.005) * mark * runeGlow * 0.5;`);
        };
        material.customProgramCacheKey = () => 'wolf-runes';
        return material;
    },

    seed() {
        if (this.seeded) return;
        this.seeded = true;
        // the woods outside the barrier; the first pack not far down the south road
        [[0.3, 430, 5], [2.4, 640, 4], [4.1, 820, 6]].forEach(([ang, r, n], p) => this.addPack(Math.sin(ang) * r, Math.cos(ang) * r, n, p));
    },
    addPack(x, z, n, id = this.packs.length) {
        const pack = { id, den: { x, z }, goal: { x, z }, state: 'roam', t: 0, nerve: 0, wolves: [] };
        for (let i = 0; i < n; i++) {
            // alpha marks the father: the other player's game is told of him by that name
            const alpha = i === 0, parent = i < 2;
            pack.wolves.push({
                name: alpha ? 'Dire Wolf Father' : parent ? 'Dire Wolf Mother' : 'Dire Wolf', alpha, parent, pack, x: x + Math.cos(i * 2.4) * (2 + i), z: z + Math.sin(i * 2.4) * (2 + i),
                hp: alpha ? 130 : parent ? 115 : 70, maxHp: alpha ? 130 : parent ? 115 : 70, heading: i, speed: 0, gait: i * 0.21, isKO: false,
                lunge: null, rest: 1 + i * 0.7, down: 0, scale: alpha ? 1.38 : parent ? 1.3 : 1.08 + (i % 3) * 0.05, rig: null
            });
        }
        this.packs.push(pack);
        return pack;
    },
    all() { return this.packs.flatMap((p) => p.wolves); },
    // whoever the family is following: the father, or the mother, or failing both the eldest left
    lead(alive) { return alive.find((w) => w.parent) || alive[0]; },

    // each wolf hunts with its own senses (05u2_hunt_mind.js); the pack shares what one of them finds
    hunter(w) {
        return w.hunt || (w.hunt = {
            trail: [], sniffed: 0,
            mind: HuntMind.create('beast', { sight: 30, seed: 23 + (w.pack.id || 0) * 101 + w.pack.wolves.indexOf(w) * 17, lessons: null, pressure: null,
                pace: { stalk: 3, near: 4, far: 5, investigate: 4.5, search: 4, chase: 7, lure: 7 } })
        });
    },
    // what losing you has taught this pack
    lessons(pack) { return (GameState.huntLessons || (GameState.huntLessons = {}))[`wolves${pack.id}`] || {}; },
    sense(pack, alive, dt, px, pz) {
        const prey = Coop.target ? { id: 'player', x: px, z: pz, noise: 8, visible: 1 } : { ...HuntMind.playerTarget(), x: px, z: pz };
        const taught = this.lessons(pack);
        const walk = (ax, az, bx, bz) => Hunters.walk(ax, az, bx, bz), see = (ax, az, bx, bz) => Hunters.see(ax, az, bx, bz);
        let spotter = null;
        for (const w of alive) {
            const h = this.hunter(w), mind = h.mind;
            if ((taught.hiding || 0) >= 3) mind.skills.add('checkCover');
            if ((taught.running || 0) >= 3) mind.skills.add('sharpEars');
            Hunters.sniff(h, w.x, w.z, 20);
            w.out = mind.step(dt, w, {
                targets: [prey], trail: h.trail, blocked: walk, sight: see, memo: Hunters.memo, cell: 3, wind: Hunters.wind(),
                sounds: Hunters.sounds.filter((s) => s.from !== `wolves${pack.id}`),
                cover: mind.has('checkCover') && mind.last ? Hunters.cover(w, mind.last) : null
            });
            if (w.out.mode === 'chase' && mind.quiet === 0) spotter = w;
        }
        return { spotter, prey };
    },
    forget(pack) { for (const w of pack.wolves) w.hunt = null; },

    howl(pack) {
        BetaSFX.howl?.();
        // a howl carries: other packs within earshot take in what this one has learned
        const from = pack.wolves.find((w) => !w.isKO);
        for (const other of this.packs) {
            const to = other.wolves.find((w) => !w.isKO);
            if (other === pack || !from || !to || Math.hypot(to.x - from.x, to.z - from.z) > 1100) continue;          // a howl carries a long way
            if (this.mind(pack).teach(this.mind(other))) BetaUI.toast('Another pack answers. What one knows, they both know now.');
        }
        Hunters.noise(pack.wolves[0].x, pack.wolves[0].z, 60, `wolves${pack.id}`);
        pack.howl = 1.6;
    },

    // moving the hunt on to its next stage
    enter(pack, stage) {
        pack.stage = stage; pack.st = 0; pack.rush = null;
        if (stage === 'watch') { pack.watchFor = 3 + Math.random() * 3; BetaUI.toast('Eyes among the trees. Something is sizing you up.'); }
        else if (stage === 'test') { pack.tests = 0; pack.stood = 0; }
        else if (stage === 'chase') BetaUI.toast('You run, and the pack runs you down.');
        else if (stage === 'capture') BetaUI.toast('They can tell you are hurt. They are coming in for the kill.');
    },
    breakOff(pack) {
        pack.state = 'flee'; pack.t = 7; pack.sated = 60; this.forget(pack);
        BetaUI.toast('Too much trouble. The pack thinks better of it.');
    },
    // how the prey is taking it: running, standing its ground, or weak
    advance(pack, dt, alive, px, pz) {
        const them = Coop.target;
        const health = them ? them.hp / (them.maxHp || 100) : GameState.hp / (GameState.maxHp || 100);
        const cx = alive.reduce((n, w) => n + w.x, 0) / alive.length, cz = alive.reduce((n, w) => n + w.z, 0) / alive.length;
        const last = pack.lastPrey || { x: px, z: pz };
        const away = ((px - last.x) * (px - cx) + (pz - last.z) * (pz - cz)) / (Math.hypot(px - cx, pz - cz) || 1) / Math.max(dt, 1e-3);
        pack.lastPrey = { x: px, z: pz };
        pack.flight = away > 3 && away < 40 ? Math.min(1.5, (pack.flight || 0) + dt) : Math.max(0, (pack.flight || 0) - dt * 1.5);
        const running = pack.flight > 0.7;
        const near = Math.min(...alive.map((w) => Math.hypot(px - w.x, pz - w.z)));
        pack.st += dt;
        if (pack.stage !== 'capture' && health < 0.35) return this.enter(pack, 'capture');
        if (pack.stage === 'capture') { if (health > 0.5) this.enter(pack, 'harass'); return; }
        if (running && pack.stage !== 'chase') return this.enter(pack, 'chase');
        if (pack.stage === 'chase') { if (!running && pack.flight <= 0 && near < this.SAFE * 2) this.enter(pack, 'harass'); }
        else if (pack.stage === 'approach') { if (near < 13 || pack.st > 25) this.enter(pack, 'watch'); }
        else if (pack.stage === 'watch') { if (near < 4) this.enter(pack, 'harass'); else if (pack.st > pack.watchFor) this.enter(pack, 'test'); }
        else if (pack.stage === 'test') {
            const R = pack.rush;
            if (R && (R.wolf.isKO || R.done || pack.st - R.at > 4)) { pack.rush = null; pack.tests++; pack.gap = pack.st + 1.2; }
            else if (!R && pack.tests >= 2) {
                // they stood, fought back and are in good shape: not worth a wolf. But a family does not give ground by its den.
                if (pack.stood > 0 && health > 0.7 && Math.hypot(px - pack.den.x, pz - pack.den.z) > 30) this.breakOff(pack); else this.enter(pack, 'harass');
            } else if (!R && pack.st > (pack.gap || 0.5)) {
                const pick = alive.filter((w) => !w.parent);
                const wolf = (pick.length ? pick : alive)[Math.floor(Math.random() * (pick.length || alive.length))];
                pack.rush = { wolf, at: pack.st, back: false, done: false };
            }
        }
    },
    // where this wolf wants to be: a place on a ring round the prey, counted from one bearing
    post(px, pz, bearing, slot, radius, spread) {
        const a = bearing + spread[slot % spread.length];
        return { x: px + Math.sin(a) * radius, z: pz + Math.cos(a) * radius };
    },
    // one that got away may find the pack lying up on its way home
    layAmbush(pack) {
        const at = pack.at;
        if (!at || Math.random() > 0.5) return false;
        const r = Math.hypot(at.x, at.z), back = Math.max(this.BARRIER + 15, r - 45), wind = Hunters.wind();
        if (r - back < 10) return false;
        pack.state = 'ambush'; pack.t = 90; pack.stage = 'ambush';
        pack.lair = { x: at.x * back / r + wind.x * 7, z: at.z * back / r + wind.z * 7 };
        return true;
    },
    // a roaming howl now and then, so you know they are out there
    call(pack, dt, px, pz) {
        pack.song = (pack.song ?? 20 + Math.random() * 40) - dt;
        if (pack.song > 0) return;
        pack.song = 40 + Math.random() * 50;
        if (Math.hypot(pack.wolves[0].x - px, pack.wolves[0].z - pz) < 120) this.howl(pack);
    },

    strike(x, z, heading, dmg) {
        const w = this.all().filter((e) => !e.isKO && Math.hypot(e.x - x, e.z - z) < 3.2 && Math.cos(Math.atan2(e.x - x, e.z - z) - heading) > 0.2)
            .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
        if (!w) return null;
        this.hurt(w, dmg);
        World3D?.triggerImpactVfx?.({ x: w.x, y: 0.8, z: w.z }, dmg);
        return w;
    },
    mind(pack) { return HuntControl.brain(`wolves${pack.id}`, 'The pack'); },
    hurt(w, dmg) {
        if (Coop.guest()) { const i = this.packs.indexOf(w.pack); Coop.blow('wolf', [i, w.pack.wolves.indexOf(w)], dmg); w.flinch = 0.25; return; }
        w.hp = Math.max(0, w.hp - dmg); w.flinch = 0.25; w.hunt?.mind.hurt(GameState.x, GameState.z); this.mind(w.pack).struck(w); w.lunge = null; w.rest = Math.max(w.rest, 1.2);
        if (w.pack.state !== 'hunt') { w.pack.state = 'hunt'; w.pack.nerve = 0; w.pack.unseen = 0; w.pack.sated = 0; w.pack.at = { x: GameState.x, z: GameState.z }; this.enter(w.pack, 'harass'); }
        else if (w.pack.stage === 'test') w.pack.stood++;                     // hit back
        else if (w.pack.stage === 'approach' || w.pack.stage === 'watch') this.enter(w.pack, 'harass');
        if (w.hp <= 0 && !w.isKO) this.fall(w);
    },
    fall(w) {
        w.isKO = true; w.echoReady = 40; w.hp = 0;
        GameState.tallies += w.alpha ? 9 : 3;
        const m = GameState.materials || (GameState.materials = {});
        const pelt = LifeSkills.skin(1), meat = LifeSkills.yield('hunting', 2);
        m.pelt = (m.pelt || 0) + pelt; m.meat = (m.meat || 0) + meat;
        LifeSkills.train('hunting', 1.5, 1);
        Chronicle.note('slain', { name: w.name });
        BetaUI.toast(`${w.name} falls. +${pelt} pelt, +${meat} meat.`);
        Woods.slain('wolf', this.packs.indexOf(w.pack));
        if (typeof Bears !== 'undefined') Bears.carrion(w.x, w.z);
        if (typeof WendigoLore !== 'undefined') WendigoLore.carrion(w.x, w.z);
        const left = w.pack.wolves.filter((o) => !o.isKO);
        const orphaned = w.parent && !left.some((o) => o.parent);
        this.mind(w.pack).fell(left.length > 0);
        if (orphaned && left.length) this.mind(w.pack).orphan();
        if (left.length <= 1 || orphaned) { w.pack.state = 'flee'; w.pack.t = 14; BetaUI.toast(orphaned ? 'With both parents gone, the young ones scatter.' : 'The pack breaks and runs.'); }
        else if (w.parent) BetaUI.toast('Its mate takes the lead.');
    },

    bite(w) {
        if (Coop.target) { Coop.hurt(Coop.target, w.parent ? 13 : 8, w.name); return; }
        const mind = this.mind(w.pack), plan = w.lunge?.plan;
        if (typeof AutoDodge !== 'undefined' && AutoDodge.try(w)) return mind.landed(plan, 'dodge');
        let dmg = w.parent ? 13 : 8;
        if (World3D?.playerKinematics?.state?.guardHold) {
            if (plan !== 'break') { World3D.triggerParryFeedback?.('normal'); return mind.landed(plan, 'guard'); }
            mind.observe('guard'); dmg = Math.round(dmg * HuntControl.BREAKS);
        }
        Vitals.hurt(dmg, false, w.name);
        World3D?.playerKinematics?.damageLimb?.(Math.random() < 0.5 ? 'L_LEG' : 'R_LEG', dmg);
        World3D?.triggerImpactVfx?.({ x: GameState.x, y: 0.7, z: GameState.z }, dmg);
        mind.landed(plan, 'hit');
    },

    think(pack, dt, px, pz) {
        const alive = pack.wolves.filter((w) => !w.isKO);
        if (!alive.length) return;
        const near = Math.min(...alive.map((w) => Math.hypot(px - w.x, pz - w.z)));
        const sheltered = Math.hypot(px, pz) < this.BARRIER - 8 || (!Coop.target && (GameState.down || GameState.dead));
        pack.howl = Math.max(0, (pack.howl || 0) - dt);
        pack.unseen = (pack.unseen ?? 99) + dt;
        if (sheltered || pack.state === 'flee') this.forget(pack);
        // hunger, thirst, sleep and the edge of their ground (05u6)
        const need = HuntNeeds.tick(pack, 'wolf', dt);
        const plan = pack.state === 'roam' ? HuntNeeds.plan(pack, 'wolf', this.lead(alive), pack.den, dt) : null;
        if (plan) pack.goal = { x: plan.x, z: plan.z };
        if (plan?.state === 'sleep' && HuntNeeds.wakes(near)) pack.woken = 30;
        pack.woken = Math.max(0, (pack.woken || 0) - dt);
        pack.dozing = plan?.state === 'sleep' && !pack.woken;
        if (GameState.down && !Coop.target && near < 5 && pack.state === 'hunt') HuntNeeds.fed(pack);
        if (pack.state === 'hunt' && alive.every((w) => HuntNeeds.strays(pack, 'wolf', w, pack.den))) {
            pack.state = 'roam'; pack.sated = 40; this.forget(pack);
            BetaUI.toast('They stop at the edge of their own ground.');
        }
        // fed wolves let you by unless you walk into them
        // a pack that saw you kill one of theirs does not let you by; young with no elders leave a sound traveller alone
        const known = HuntControl.saved()[`wolves${pack.id}`], wary = this.mind(pack).wary(), orphans = !alive.some((w) => w.parent);
        if (known?.orphan && !orphans) delete known.orphan;
        const sound = (GameState.hp ?? 100) / (GameState.maxHp || 100) > 0.6 && !(GameState.bleed > 0 || GameState.bleedingLimbs > 0);
        const uninterested = pack.state !== 'hunt' && ((need.hunger < 0.2 && near > 14 && !wary) || (orphans && sound && near > 8));
        for (const w of alive) if (w.hunt) w.hunt.mind.cfg.sight = wary ? 40 : 30;
        const { spotter, prey } = sheltered || pack.state === 'flee' || pack.dozing ? {} : this.sense(pack, alive, dt, px, pz);
        pack.sated = Math.max(0, (pack.sated || 0) - dt);
        const sprung = pack.state !== 'ambush' || (spotter && near < 16);
        // the director may be holding everything back
        const held = pack.state !== 'hunt' && near >= 8 && (HuntDirector.mood(HuntDirector.drive(pack, 'wolf')) === 'back' || (HuntDirector.relief > 0 && need.hunger < 0.85));
        if (spotter && sprung && !pack.sated && !uninterested && !held) {
            pack.unseen = 0; pack.at = { x: px, z: pz }; pack.quiet = prey.noise <= 3;
            if (pack.state === 'ambush') { pack.state = 'hunt'; this.enter(pack, 'harass'); BetaUI.toast('They were waiting for you.'); }
            else if (pack.state !== 'hunt') { pack.state = 'hunt'; this.enter(pack, 'approach'); }
            for (const w of alive) if (w !== spotter && Math.hypot(w.x - spotter.x, w.z - spotter.z) < 90) w.hunt.mind.told(px, pz);
        }
        if (pack.state === 'ambush') { if ((pack.t -= dt) <= 0 || sheltered) pack.state = 'roam'; }
        else if (pack.state === 'roam') {
            if (!sheltered) this.call(pack, dt, px, pz);
            if (Math.hypot(alive[0].x - pack.goal.x, alive[0].z - pack.goal.z) < 3) {
                const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 60;
                pack.goal = { x: pack.den.x + Math.cos(a) * r, z: pack.den.z + Math.sin(a) * r };
            }
        } else if (pack.state === 'hunt') {
            const looking = alive.some((w) => w.hunt && ['chase', 'search', 'investigate', 'trail'].includes(w.hunt.mind.mode));
            if (sheltered || near > 90 || pack.unseen > 30 || (pack.unseen > 4 && !looking)) {
                pack.state = 'roam';
                if (!sheltered) {
                    // they got away from: remembered for next time
                    const taught = { ...this.lessons(pack) }, how = pack.quiet ? 'hiding' : 'running';
                    taught[how] = (taught[how] || 0) + 1;
                    GameState.huntLessons[`wolves${pack.id}`] = taught;
                    BetaUI.toast('The pack has lost you.');
                }
                this.forget(pack);
                if (!sheltered) this.layAmbush(pack);
            }
        } else if ((pack.t -= dt) <= 0) pack.state = 'roam';

        const lunging = alive.filter((w) => w.lunge).length;
        const leader = this.lead(alive);
        // while any of them had you a moment ago, the pack closes as one
        const closing = pack.state === 'hunt' && pack.unseen < 1.5;
        if (closing) this.advance(pack, dt, alive, px, pz);
        const stage = pack.state === 'hunt' ? pack.stage : null;
        const wants = stage === 'chase' || stage === 'harass' || stage === 'capture';
        const sore = alive.some((w) => w.flinch > 0), drive = HuntDirector.drive(pack, 'wolf', Math.min(...alive.map((w) => w.hp / w.maxHp)));
        // thirsty, sleepy, hurt or too well fed to bother: they let it go
        if (pack.state === 'hunt' && !Coop.target && !sore && near >= 8 && HuntDirector.mood(drive) === 'back') {
            pack.state = 'roam'; pack.sated = 45; this.forget(pack);
            BetaUI.toast('The pack has other needs, and draws off.');
        }
        const attacking = wants && pack.state === 'hunt' && (Boolean(Coop.target) || HuntDirector.allowed(`wolves${pack.id}`, near, sore, drive));
        if (!Coop.target && !sheltered) HuntDirector.report(`wolves${pack.id}`, near, attacking, drive);
        const wind = Hunters.wind();
        for (const w of alive) {
            const dx = px - w.x, dz = pz - w.z, d = Math.hypot(dx, dz) || 1;
            let vx = 0, vz = 0, pace = 0, face = null;
            w.rest -= dt; w.flinch = Math.max(0, (w.flinch || 0) - dt);
            if (w.chill > 0) w.chill -= dt;
            if (w.burn > 0) { w.burn -= dt; this.hurt(w, 6 * dt); }
            const runs = HuntMind.nerve(w, w.hp, w.maxHp, dt, d, w.parent ? 0.25 : 0.35);
            const mind = this.mind(pack);
            if (!Coop.target) mind.think(w, dt, pack.state === 'hunt' && attacking && !runs);
            if (runs) {
                w.lunge = null; vx = -dx / d; vz = -dz / d; pace = d > 45 ? 0 : 8.5;
            } else if (w.lunge) {
                const L = w.lunge; L.t += dt;
                if (L.plan === undefined) {
                    L.plan = w.plan || 'plain';
                    if (L.plan === 'feint') L.t -= 0.6;                          // it holds the crouch longer
                    if (L.plan === 'feint' || L.plan === 'break') mind.tell(L.plan);
                }
                if (L.t < 0.4) face = Math.atan2(dx, dz);                        // the crouch that gives it away
                else if (L.t < 0.85) {
                    if (!L.dir) L.dir = [dx / d, dz / d];
                    vx = L.dir[0]; vz = L.dir[1]; pace = 11;
                    if (!L.bit && d < 1.7) { L.bit = true; this.bite(w); }
                    if (d < 1.0) pace = 0;
                } else { if (!L.bit && !Coop.target) mind.landed(L.plan, 'dodge'); w.lunge = null; w.rest = 2.2 + Math.random() * 1.8; }
            } else if (pack.state === 'flee') {
                vx = -dx / d; vz = -dz / d; pace = 8.5;
            } else if (pack.state === 'ambush') {
                // lie up, spread a little, and make no sound
                const slot = alive.indexOf(w), g = this.post(pack.lair.x, pack.lair.z, wind.a, slot, 3 + slot * 0.6, [0, 1.6, -1.6, 2.8, -2.8]);
                const ox = g.x - w.x, oz = g.z - w.z, od = Math.hypot(ox, oz);
                if (od > 1) { vx = ox / od; vz = oz / od; pace = od > 10 ? 6 : 2.5; } else face = Math.atan2(px - w.x, pz - w.z);
            } else if (closing && pack.state === 'hunt' && !attacking) {
                const slot = alive.indexOf(w), R = pack.rush;
                if (stage === 'test' && R && R.wolf === w) {
                    // in hard, pull up short, and out again
                    if (!R.back && d < 2.8) R.back = true;
                    if (R.back && d > 8) R.done = true;
                    const s = R.back ? -1 : 1;
                    vx = dx / d * s; vz = dz / d * s; pace = 8;
                } else {
                    // creeping up from downwind, then spreading round to watch
                    const g = stage === 'approach' ? this.post(px, pz, wind.a, slot, 11, [0, 0.6, -0.6, 1.2, -1.2])
                        : this.post(px, pz, wind.a, slot, 10, [0, 1.3, -1.3, 2.4, -2.4]);
                    const ox = g.x - w.x, oz = g.z - w.z, od = Math.hypot(ox, oz);
                    if (od > 1.2) { vx = ox / od; vz = oz / od; pace = d > 30 ? 5 : (stage === 'approach' ? 3 : 2.2); }
                    face = d < 16 ? Math.atan2(dx, dz) : null;
                }
            } else if (closing && stage === 'chase') {
                // run them down: straight after, the flankers a little to each side, and leap without stopping
                const slot = alive.indexOf(w), side = [0, 2.5, -2.5, 3.5, -3.5][slot % 5] * Math.min(1, d / 12);
                const ox = px - dz / d * side - w.x, oz = pz + dx / d * side - w.z, od = Math.hypot(ox, oz) || 1;
                vx = ox / od; vz = oz / od; pace = d > 2.2 ? this.CHASE : 4;
                if (w.rest <= 0 && d < 4.5 && lunging < 2) w.lunge = { t: 0.4 };
            } else if (closing) {
                if (d > this.SAFE * 1.6) {
                    // the leading parent comes straight on; the rest swing wide to get round the sides and behind
                    let gx = dx, gz = dz;
                    const slot = alive.indexOf(w);
                    if (w !== leader) {
                        const a = Math.atan2(leader.x - px, leader.z - pz) + [1.3, -1.3, 2.4, -2.4, Math.PI][Math.max(0, slot - 1) % 5], r = this.SAFE * 1.4;
                        const ax = px + Math.sin(a) * r - w.x, az = pz + Math.cos(a) * r - w.z;
                        if (Math.hypot(ax, az) > 2) { gx = ax; gz = az; }
                    }
                    const gd = Math.hypot(gx, gz) || 1;
                    vx = gx / gd; vz = gz / gd; pace = d > 18 ? 8 : 5.5;
                }
                else {
                    // hold the ring: in toward the safe distance, out from the others
                    const pull = Math.max(-1, Math.min(1, (d - this.SAFE) / 2));
                    vx = dx / d * pull; vz = dz / d * pull;
                    let sx = 0, sz = 0;
                    for (const o of alive) {
                        if (o === w || o.lunge) continue;
                        const ox = w.x - o.x, oz = w.z - o.z, od = Math.hypot(ox, oz) || 0.1;
                        if (od < this.SAFE * 2.2) { sx += ox / od / od; sz += oz / od / od; }
                    }
                    // only the part that goes round the prey
                    const tx = -dz / d, tz = dx / d, round = Math.max(-1, Math.min(1, (sx * tx + sz * tz) * 5));
                    vx += tx * round; vz += tz * round;
                    pace = Math.min(4.5, Math.hypot(vx, vz) * 4);
                    face = Math.atan2(dx, dz);
                    const behind = Math.cos(Math.atan2(w.x - px, w.z - pz) - GameState.heading) < -0.2;
                    const most = stage === 'capture' ? 3 : (alive.length >= 5 ? 2 : 1);
                    if (w.rest <= 0 && d < this.SAFE * 1.4 && lunging < most && (behind || stage === 'capture' || w.rest < -3)) { w.lunge = { t: 0 }; }
                }
            } else if (w.out && ['chase', 'search', 'investigate', 'trail'].includes(w.out.mode)) {
                // on its own nose, ears and eyes
                if (w.out.speed > 0) {
                    const ox = w.out.x - w.x, oz = w.out.z - w.z, od = Math.hypot(ox, oz) || 1;
                    vx = ox / od; vz = oz / od; pace = w.out.speed;
                } else face = w.out.face;
            } else if (pack.state === 'hunt' && pack.at) {
                const ox = pack.at.x - w.x, oz = pack.at.z - w.z, od = Math.hypot(ox, oz);
                if (od > 3) { vx = ox / od; vz = oz / od; pace = 4; }
            } else {
                // travelling, the family strings out behind whichever parent leads
                const first = this.lead(alive), back = 2.5 * Math.max(1, alive.indexOf(w));
                // asleep: each lies where it is, once the family is home
                const bed = pack.dozing && Math.hypot(pack.den.x - w.x, pack.den.z - w.z) < 8;
                const g = bed ? w : w === first ? pack.goal : { x: first.x - Math.sin(first.heading) * back, z: first.z - Math.cos(first.heading) * back };
                const gx = g.x - w.x, gz = g.z - w.z, gd = Math.hypot(gx, gz);
                if (gd > 1.5) { vx = gx / gd; vz = gz / gd; pace = gd > 12 ? 4 : 1.5; }
            }
            if (w.chill > 0) pace *= 0.35;
            if (w.stun > 0) { w.stun -= dt; pace = 0; face = null; w.lunge = null; }      // knocked off its feet
            if (typeof Runecraft !== 'undefined' && Runecraft.still > 0) pace = 0;
            const len = Math.hypot(vx, vz);
            const want = len > 0.01 ? pace : 0;
            w.speed += (want - w.speed) * (1 - Math.exp(-(w.lunge ? 14 : 5) * dt));
            if (len > 0.01) {
                if (face === null) face = Math.atan2(vx, vz);
                w.x += vx / len * w.speed * dt; w.z += vz / len * w.speed * dt;
            }
            if (face !== null) w.heading += Math.atan2(Math.sin(face - w.heading), Math.cos(face - w.heading)) * (1 - Math.exp(-9 * dt));
            Hunters.shove(w);
            const r = Math.hypot(w.x, w.z);
            if (r < this.BARRIER) { w.x *= this.BARRIER / r; w.z *= this.BARRIER / r; }
        }
    },

    // walk, trot and gallop from the speed; the crouch, the leap, the fall and the howl on top
    pose(w, dt) {
        const { bones: b, body, root, eyes, glow } = w.rig;
        // never below the floor the player stands on
        root.position.set(w.x, Math.max(0, World3D.sampleGroundHeight?.(w.x, w.z) || 0), w.z);
        // a slow breathing glow, hotter on the hunt, gone when it dies
        const beat = Math.sin(performance.now() / 420 + w.gait * 2);
        glow.value = w.isKO ? Math.max(0, 1 - (w.down || 0)) * 0.6 : (w.pack.state === 'hunt' ? 1 + beat * 0.25 : 0.6 + beat * 0.15);
        for (const e of eyes) e.visible = !w.isKO;
        root.rotation.y = w.heading;
        if (w.isKO) {
            // over onto the flank it was driven toward: thrown there at once, or front legs folding first
            w.down = Math.min(1, w.down + dt * (w.dropRate || 2.2));
            const roll = w.buckle ? Math.pow(Math.max(0, (w.down - 0.35) / 0.65), 2) : w.down * w.down;
            body.rotation.z = (w.flank || 1) * 1.45 * roll; body.position.y = roll * 0.14 - (w.buckle ? 0.16 * w.scale * Math.sin(Math.PI * Math.min(1, w.down * 1.2)) : 0);
            body.rotation.x = w.buckle ? 0.3 * Math.sin(Math.PI * w.down) : 0;
            b.neck.rotation.y = 0; for (const k of ['fl', 'fr', 'bl', 'br']) b[k].rotation.z = 0;
            for (const k of ['fl', 'fr', 'bl', 'br']) { b[k].rotation.x = -0.3 * w.down; b[k + 'k'].rotation.x = 0.5 * w.down; }
            b.neck.rotation.x = 0.35 * w.down;
            return;
        }
        const v = w.speed, gallop = Math.max(0, Math.min(1, (v - 4.5) / 2.5)), trot = Math.max(0, Math.min(1, (v - 1.8) / 1.2)) * (1 - gallop);
        const stride = 1.0 + v * 0.22;
        w.gait = (w.gait + (v / stride) * dt) % 1;
        const move = Math.min(1, v / 0.6);
        const offs = gallop > 0.5 ? { bl: 0, br: 0.1, fl: 0.5, fr: 0.6 } : (trot > 0.5 ? { fl: 0, br: 0, fr: 0.5, bl: 0.5 } : { bl: 0, fl: 0.25, br: 0.5, fr: 0.75 });
        const amp = (0.32 + 0.16 * trot + 0.45 * gallop) * move;
        for (const k of ['fl', 'fr', 'bl', 'br']) {
            const p = (w.gait + offs[k]) % 1, stance = 0.62 - 0.28 * gallop;
            // on the ground the paw travels straight back; in the air it swings forward, folded
            const swing = p < stance ? -1 + 2 * (p / stance) : Math.cos(Math.PI * (p - stance) / (1 - stance));
            const lift = p < stance ? 0 : Math.sin(Math.PI * (p - stance) / (1 - stance));
            b[k].rotation.x = swing * amp;
            b[k + 'k'].rotation.x = lift * (k[0] === 'f' ? 1.3 : 0.9) * move * (0.7 + 0.5 * gallop);
        }
        const wave = Math.sin(w.gait * Math.PI * 2);
        b.chest.rotation.x = wave * 0.16 * gallop; b.hips.rotation.x = -wave * 0.13 * gallop;
        body.position.y = (Math.abs(Math.sin(w.gait * Math.PI * 2)) * 0.04 * trot + Math.max(0, wave) * 0.16 * gallop) * w.scale;
        body.rotation.x = 0; body.rotation.z = 0;
        const t = performance.now() / 1000 + w.gait * 7;
        const hunting = w.pack.state === 'hunt';
        b.neck.rotation.x = (hunting ? 0.30 : 0.05) - 0.1 * gallop; b.head.rotation.x = hunting ? -0.22 : 0.02;
        b.tail1.rotation.set(-0.25 * gallop + 0.1, Math.sin(t * 2.2) * (hunting ? 0.08 : 0.2), 0); b.tail2.rotation.y = Math.sin(t * 2.2 - 0.7) * 0.2;
        const low = w.pack.state === 'ambush' || (w.pack.state === 'hunt' && (w.pack.stage === 'approach' || w.pack.stage === 'watch'));
        if (low && !w.lunge) {
            body.position.y -= 0.11 * w.scale; b.neck.rotation.x = 0.55; b.head.rotation.x = -0.45;
            for (const k of ['fl', 'fr']) { b[k].rotation.x -= 0.35; b[k + 'k'].rotation.x += 0.5; }
            for (const k of ['bl', 'br']) { b[k].rotation.x -= 0.3; b[k + 'k'].rotation.x += 0.55; }
        }
        if (w.pack.dozing && v < 0.3) {
            // curled down with its head on the ground
            body.position.y -= 0.24 * w.scale; b.neck.rotation.x = 0.7; b.head.rotation.x = -0.2;
            for (const k of ['fl', 'fr']) { b[k].rotation.x = -1.3; b[k + 'k'].rotation.x = 0.2; }
            for (const k of ['bl', 'br']) { b[k].rotation.x = -1.0; b[k + 'k'].rotation.x = 1.6; }
        }
        if (w.pack.howl > 0 && w.parent) { b.neck.rotation.x = -0.75; b.head.rotation.x = -0.6; }
        if (w.lunge) {
            const L = w.lunge.t;
            if (L < 0.4) { const u = L / 0.4; body.position.y = -0.14 * u * w.scale; for (const k of ['fl', 'fr']) b[k].rotation.x = -0.5 * u; for (const k of ['bl', 'br']) { b[k].rotation.x = -0.45 * u; b[k + 'k'].rotation.x = 0.9 * u; } b.neck.rotation.x = 0.45; }
            else { const u = Math.min(1, (L - 0.4) / 0.45); body.position.y = Math.sin(Math.PI * u) * 0.75; body.rotation.x = -0.35 + 0.7 * u;
                for (const k of ['fl', 'fr']) { b[k].rotation.x = -1.1; b[k + 'k'].rotation.x = 0.4; } for (const k of ['bl', 'br']) { b[k].rotation.x = 0.9; b[k + 'k'].rotation.x = 0.3; } b.neck.rotation.x = 0.1; b.head.rotation.x = -0.35; }
        }
        // rocked by a blow: the body goes with it, the head whips after, the legs brace wide
        const rock = Reactions.rock(w), side = rock ? rock.left : 0, brace = rock ? Math.min(0.5, Math.abs(rock.left) + Math.abs(rock.nose) * 0.5) : 0;
        b.neck.rotation.y = -side * 1.5;
        b.fl.rotation.z = b.bl.rotation.z = brace * 0.7; b.fr.rotation.z = b.br.rotation.z = -brace * 0.7;
        if (rock) {
            body.rotation.z -= side * 1.1; body.rotation.x += rock.nose * 0.7;
            body.position.y -= Math.max(0, rock.dip) * 0.6 * w.scale;
            b.neck.rotation.x += Math.max(0, rock.dip) * 1.6; b.head.rotation.x += brace * 0.8;
        }
    },

    // black miasma: one cloud of soft points for every wolf, left hanging where it was shed
    MIASMA: 640,
    miasma() {
        if (this.smoke || !World3D?.scene) return this.smoke;
        const n = this.MIASMA, geo = new THREE.BufferGeometry(), attr = (size) => new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('position', attr(3)); geo.setAttribute('size', attr(1)); geo.setAttribute('alpha', attr(1));
        const material = new THREE.ShaderMaterial({
            uniforms: { halfHeight: { value: 360 } }, transparent: true, depthWrite: false,
            vertexShader: `attribute float size; attribute float alpha; uniform float halfHeight; varying float vA; varying float vSeed;
                void main() { vA = alpha; vSeed = float(gl_VertexID) * 2.4; vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mv; gl_PointSize = size * projectionMatrix[1][1] * halfHeight / -mv.z; }`,
            fragmentShader: `varying float vA; varying float vSeed;
                void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a = atan(p.y, p.x);
                float edge = 0.78 + 0.14 * sin(a * 3.0 + vSeed) + 0.08 * sin(a * 5.0 - vSeed * 1.7);
                float d = length(p); float m = smoothstep(edge, 0.1, d); if (m <= 0.0) discard; // black at the heart, a sickly violet at the fringe so it reads on dark ground
                gl_FragColor = vec4(mix(vec3(0.0), vec3(0.2, 0.16, 0.24), smoothstep(0.2, 0.8, d)), m * vA); }`
        });
        const points = new THREE.Points(geo, material), size = new THREE.Vector2();
        points.frustumCulled = false; points.renderOrder = 2;
        points.onBeforeRender = (renderer) => { material.uniforms.halfHeight.value = renderer.getDrawingBufferSize(size).y / 2; };
        World3D.scene.add(points);
        return (this.smoke = { points, next: 0, puffs: Array.from({ length: n }, () => ({ life: 0, age: 0 })) });
    },
    trail(dt) {
        const S = this.miasma();
        if (!S) return;
        for (const w of this.all()) {
            if (!w.rig?.root.parent || w.isKO) continue;
            w.shed = (w.shed || 0) + dt * (24 + Math.min(8, w.speed) * 3);
            for (; w.shed >= 1; w.shed -= 1) {
                const along = Math.random() * 1.5 - 0.95, across = (Math.random() - 0.5) * 0.5, fx = Math.sin(w.heading), fz = Math.cos(w.heading), k = w.scale * 1.25;
                Object.assign(S.puffs[S.next], {
                    x: w.x + (fx * along + fz * across) * k, z: w.z + (fz * along - fx * across) * k,
                    y: w.rig.root.position.y + (0.3 + Math.random() * 0.55) * k,
                    vx: -fx * 0.25 + (Math.random() - 0.5) * 0.3, vy: 0.25 + Math.random() * 0.4, vz: -fz * 0.25 + (Math.random() - 0.5) * 0.3,
                    age: 0, life: 0.9 + Math.random() * 0.8, size: (0.45 + Math.random() * 0.4) * w.scale
                });
                S.next = (S.next + 1) % S.puffs.length;
            }
        }
        const { position, size, alpha } = S.points.geometry.attributes, wind = Hunters.wind();
        S.puffs.forEach((q, i) => {
            if (q.age >= q.life) { alpha.array[i] = 0; size.array[i] = 0; return; }
            q.age += dt; q.x += (q.vx + wind.x * 0.9) * dt; q.y += q.vy * dt; q.z += (q.vz + wind.z * 0.9) * dt;
            const u = Math.min(1, q.age / q.life);
            position.array.set([q.x, q.y, q.z], i * 3);
            size.array[i] = q.size * (0.7 + u * 1.6);
            alpha.array[i] = 0.82 * Math.min(1, u * 6) * (1 - u);
        });
        position.needsUpdate = size.needsUpdate = alpha.needsUpdate = true;
    },

    // whom a pack singles out in company: close counts, being hurt or off on your own counts more
    choose(lead) {
        const nearest = Coop.nearest(lead.x, lead.z);
        if (!Coop.hosting()) return nearest;
        const party = [{ peer: null, x: GameState.x, z: GameState.z, hurt: GameState.hp / (GameState.maxHp || 100) < 0.45, out: GameState.down || GameState.dead },
            ...Coop.peers().map((p) => ({ peer: p, x: p.x, z: p.z, hurt: p.hp < 45, out: p.hp <= 0 }))].filter((m) => !m.out);
        if (party.length < 2) return nearest;
        const worth = (m) => Math.hypot(m.x - lead.x, m.z - lead.z) - (m.hurt ? 25 : 0) - (party.every((o) => o === m || Math.hypot(o.x - m.x, o.z - m.z) > 14) ? 12 : 0);
        return party.sort((a, b) => worth(a) - worth(b))[0].peer;
    },

    step(dt, px, pz) {
        if (typeof Opening !== 'undefined' && Opening.active) return;
        if (!Coop.guest()) this.seed();
        this.fetch();
        for (const pack of this.packs) {
            // each pack goes after whoever is nearest it
            Coop.target = this.choose(pack.wolves[0]);
            const tx = Coop.target ? Coop.target.x : px, tz = Coop.target ? Coop.target.z : pz;
            // far-off packs stay where they are until someone comes near
            if (Math.hypot(pack.wolves[0].x - tx, pack.wolves[0].z - tz) > 220 && Math.hypot(pack.wolves[0].x - px, pack.wolves[0].z - pz) > 220) { for (const w of pack.wolves) if (w.rig) { World3D.scene.remove(w.rig.root); w.rig = null; } continue; }
            if (!Coop.guest()) this.think(pack, dt, tx, tz);
            Coop.target = null;
            for (const w of pack.wolves) {
                if (w.isKO && w.echoReady > 0) w.echoReady -= dt;
                if (!w.rig && this.source && World3D?.scene) { w.rig = this.build(w.scale); w.rig.root.userData.creature = true; World3D.scene.add(w.rig.root); }
                if (w.rig) this.pose(w, dt);
            }
        }
        this.trail(dt);
    }
};
