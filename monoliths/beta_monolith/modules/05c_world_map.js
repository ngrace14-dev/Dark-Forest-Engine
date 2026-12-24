// World map [M]: a tilted relief of the whole land under drifting cloud, with markers for known places.
// Map units are kilometres (world metres / 1000). North is -z.
const WorldMapView = {
    isOpen: false,
    el: null,
    view: { x: 0, z: 0, dist: 1.05, yaw: 0 },
    target: null,       // marker placed by the player, in world metres
    seen: null,         // ids of places the player has stood in
    MIN: 0.3,
    OPEN: 1.05,         // close enough that the capital fills the view
    MAX: 2300,

    noise(x, z) {
        const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
        const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
        const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
        return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
    },

    // Relief is drawn for reading, not surveyed: detail scales with how far out the view is.
    height(x, z, fine) {
        const r = Math.hypot(x, z), ring = WORLD_SCALE.FOREST_RADIUS / 1000, outer = WORLD_SCALE.MOUNTAIN_OUTER_RADIUS / 1000;
        let h = 0;
        // only features about the size of the view or smaller, so close in the land stays gentle
        for (let w = 256; w >= fine; w /= 2) h += (this.noise(x / w + 17.3, z / w + 5.1) - 0.5) * w * 0.045 * Math.min(1, (this.top || 256) / w);
        const rim = Math.max(0, 1 - Math.abs(r - (ring + outer) / 2) / ((outer - ring) * 0.75));
        if (rim > 0) {
            let m = 0;
            for (let w = 96; w >= fine; w /= 2) {
                const n = 1 - Math.abs(this.noise(x / w + 3.7, z / w + 9.2) * 2 - 1);
                m += n * n * w * 0.17;
            }
            h = h * (1 - rim) + (m + 8) * rim * Math.min(1, rim * 2);
        }
        if (r > outer) h *= 0.35;
        // towns sit on flat ground
        for (const s of CHAINED_SETTLEMENTS_20) {
            const d = Math.hypot(x - s.x / 1000, z - s.z / 1000);
            if (d < 2.4) h *= Math.max(0, Math.min(1, (d - 0.6) / 1.8));
        }
        return h;
    },

    places() {
        const list = CHAINED_SETTLEMENTS_20.map((s, i) => ({
            id: s.id, x: s.x, z: s.z,
            name: s.id === 'aethel' ? 'Obsidian Citadel' : (s.seat || s.name),
            house: s.name,
            kind: s.id === 'aethel' ? 'capital' : (s.kind === 'SANCTUARY' ? 'ward' : (i === CHAINED_SETTLEMENTS_20.length - 1 ? 'gate' : 'keep'))
        }));
        return list;
    },

    // Land is hidden until its survey is bought. The capital is known from the start.
    surveys() {
        const local = [['north', 'North of the Citadel', 0, -1350], ['east', 'East of the Citadel', 1350, 0],
            ['south', 'South of the Citadel', 0, 1350], ['west', 'West of the Citadel', -1350, 0]]
            .map(([id, name, x, z]) => ({ id: 'land_' + id, name, x, z, r: 900, price: 6 }));
        const towns = this.places().slice(1).map((p, i) => ({ id: p.id, name: p.name, x: p.x, z: p.z, r: 1500, price: 12 + i * 2 }));
        return local.concat(towns);
    },
    owned() { return (GameState.surveys = GameState.surveys || []); },
    // what a merchant has to sell: the ground around the capital, then the next few places along the road
    forSale() {
        const left = this.surveys().filter((s) => !this.owned().includes(s.id) && !(GameState.visitedPlaces || []).includes(s.id));
        return left.filter((s) => s.id.startsWith('land_')).concat(left.filter((s) => !s.id.startsWith('land_')).slice(0, 3));
    },
    buy(id) {
        const s = this.forSale().find((q) => q.id === id);
        if (!s) return { ok: false, msg: 'That survey is not for sale.' };
        if (GameState.tallies < s.price) return { ok: false, msg: `Need ${s.price} Tallies.` };
        GameState.tallies -= s.price;
        this.owned().push(s.id);
        return { ok: true, msg: `Survey bought: ${s.name}. It is now on your map.` };
    },
    areas() {
        const have = this.owned(), been = GameState.visitedPlaces || [];
        const known = this.surveys().filter((s) => have.includes(s.id) || (been.includes(s.id) && !s.id.startsWith('land_')));
        return [{ x: 0, z: 0, r: 700 }].concat(known, (GameState.trail || []).map(([x, z]) => ({ x, z, r: 250 })));
    },
    isRevealed(x, z) { return this.areas().some((a) => Math.hypot(x - a.x, z - a.z) < a.r); },

    // called while playing: walking the land charts it, and standing in a town makes it known
    visit() {
        const x = GameState.x, z = GameState.z;
        if (!Number.isFinite(x) || !Number.isFinite(z)) return;
        const been = (GameState.visitedPlaces = GameState.visitedPlaces || ['aethel']);
        for (const s of CHAINED_SETTLEMENTS_20) {
            if (!been.includes(s.id) && Math.hypot(s.x - x, s.z - z) < 600) been.push(s.id);
        }
        const trail = (GameState.trail = GameState.trail || []);
        if (Math.hypot(x, z) > 450 && !trail.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 100)) trail.push([Math.round(x), Math.round(z)]);
    },

    // the known ground, drawn once into a picture that covers the land now on screen
    paintMask() {
        const b = this.built, span = b.dist * 6000, size = 1024, g = this.maskCanvas.getContext('2d');
        const areas = this.areas(), key = [b.x, b.z, b.dist, areas.length].join();
        if (key === this.maskKey) return;
        this.maskKey = key;
        g.fillStyle = '#000';
        g.fillRect(0, 0, size, size);
        g.globalCompositeOperation = 'lighten';
        for (const a of areas) {
            const px = ((a.x - b.x * 1000) / span + 0.5) * size, py = ((a.z - b.z * 1000) / span + 0.5) * size;
            const pr = Math.max(1.5, a.r / span * size);
            if (px < -pr || py < -pr || px > size + pr || py > size + pr) continue;
            const fade = g.createRadialGradient(px, py, pr * 0.75, px, py, pr * 1.08);
            fade.addColorStop(0, '#fff');
            fade.addColorStop(1, '#000');
            g.fillStyle = fade;
            g.fillRect(px - pr * 1.1, py - pr * 1.1, pr * 2.2, pr * 2.2);
        }
        g.globalCompositeOperation = 'source-over';
        this.fogUniforms.uRect.value.set(b.x, b.z, b.dist * 6);
        this.maskTex.needsUpdate = true;
    },

    // every surface on the map is painted over with mist outside the surveyed circles
    veil(material) {
        const fog = this.fogUniforms;
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, fog);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec2 vLand;')
                .replace('#include <project_vertex>', `#include <project_vertex>
                    vec4 land = vec4(transformed, 1.0);
                    #ifdef USE_INSTANCING
                        land = instanceMatrix * land;
                    #endif
                    vLand = (modelMatrix * land).xz;`);
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec2 vLand;
                    uniform sampler2D uMask;
                    uniform vec3 uRect;
                    uniform float uDrift, uGrain;
                    float mist(vec2 p) {
                        vec2 i = floor(p), f = fract(p);
                        f = f * f * (3.0 - 2.0 * f);
                        vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453);
                        return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
                    }`)
                .replace('#include <dithering_fragment>', `#include <dithering_fragment>
                    vec2 q = vLand / uGrain + vec2(uDrift, uDrift * 0.4);
                    float n = mist(q) * 0.65 + mist(q * 2.7 - uDrift) * 0.35;
                    vec2 at = (vLand + (vec2(n, mist(q * 1.3 + 7.0)) - 0.5) * uGrain * 0.9 - uRect.xy) / uRect.z + 0.5;
                    float clear = all(equal(at, clamp(at, 0.0, 1.0))) ? texture2D(uMask, at).r : 0.0;
                    gl_FragColor.rgb = mix(vec3(0.20, 0.23, 0.27) + (n - 0.5) * 0.11, gl_FragColor.rgb, clear);`);
        };
        return material;
    },

    icon(kind, visited) {
        const fill = visited ? '#f4efe2' : 'none';
        const shapes = {
            capital: '<path d="M4 26V10l4 4 3-8 5 7 5-7 3 8 4-4v16z"/><path d="M13 26v-6h6v6"/>',
            keep: '<path d="M6 27V11h4v3h3v-3h6v3h3v-3h4v16z"/><path d="M13 27v-6h6v6"/>',
            ward: '<path d="M16 4l11 5v8c0 6-5 10-11 12C10 27 5 23 5 17V9z"/>',
            gate: '<path d="M5 27V12C9 4 23 4 27 12v15h-6V15c-2-4-8-4-10 0v12z"/>'
        };
        return `<svg viewBox="0 0 32 32" fill="${fill}" stroke="#f4efe2" stroke-width="2" stroke-linejoin="round">${shapes[kind]}</svg>`;
    },

    build() {
        const el = this.el = document.createElement('div');
        el.id = 'world-map';
        el.innerHTML = `<style>
#world-map{position:fixed;inset:0;z-index:60;background:#20252b;overflow:hidden;user-select:none;font-family:Cinzel,Georgia,serif;color:#f4efe2;cursor:grab}
#world-map canvas{position:absolute;inset:0;width:100%;height:100%}
#world-map .wm-mark{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;pointer-events:auto;cursor:pointer;text-shadow:0 1px 3px #000,0 0 8px #000;white-space:nowrap}
#world-map .wm-mark svg{width:26px;height:26px;filter:drop-shadow(0 1px 3px #000)}
#world-map .wm-mark span{font-size:12px;letter-spacing:1px;margin-top:2px}
#world-map .wm-mark:hover svg{transform:scale(1.3)}
#world-map .wm-bar{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:26px;padding:12px;background:linear-gradient(var(--a),rgba(6,8,10,.85),transparent);font-size:12px;letter-spacing:1px;pointer-events:none;text-align:center}
#world-map .wm-top{top:0;--a:180deg;font-size:20px;letter-spacing:4px}
#world-map .wm-bottom{bottom:0;--a:0deg;padding-top:30px}
#world-map .wm-bottom button{pointer-events:auto;background:none;border:1px solid #8d877a;color:#f4efe2;font:inherit;padding:3px 12px;cursor:pointer}
#world-map .wm-info{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);text-align:center;text-shadow:0 1px 4px #000;font-size:13px;pointer-events:none;white-space:nowrap}
#world-map .wm-info b{display:block;font-size:19px;letter-spacing:2px}
#world-map .wm-north{position:absolute;right:26px;top:64px;width:44px;height:44px;border:1px solid #8d877a;border-radius:50%;text-align:center;line-height:44px;pointer-events:none}
</style><div class="wm-marks"></div><div class="wm-bar wm-top"></div><div class="wm-north"><div>&#9650;<br></div></div><div class="wm-info"></div>
<div class="wm-bar wm-bottom"><span>Merchants sell surveys of uncharted land</span><span>Drag to move</span><span>Wheel to zoom</span><span>Right-drag to turn</span><span>Click to set a marker</span>
<button data-a="me">Find me [Space]</button><button data-a="land">Whole land [Z]</button><button data-a="dreams">Dreams &amp; news</button><button data-a="close">Close [M]</button></div>`;
        document.body.appendChild(el);

        const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        el.prepend(renderer.domElement);
        const scene = this.scene = new THREE.Scene();
        scene.background = new THREE.Color(0x333b45);
        this.maskCanvas = document.createElement('canvas');
        this.maskCanvas.width = this.maskCanvas.height = 1024;
        this.maskTex = new THREE.CanvasTexture(this.maskCanvas);
        this.maskTex.flipY = false;
        this.fogUniforms = { uMask: { value: this.maskTex }, uRect: { value: new THREE.Vector3(0, 0, 1) }, uDrift: { value: 0 }, uGrain: { value: 1 } };
        this.camera = new THREE.PerspectiveCamera(35, 1, 0.05, 20000);
        scene.add(new THREE.HemisphereLight(0xdfe8f0, 0x2a2f33, 0.75));
        const sun = new THREE.DirectionalLight(0xfff2dc, 0.9); sun.position.set(-1, 0.8, -0.3); scene.add(sun);

        const c = document.createElement('canvas'); c.width = c.height = 256;
        const g = c.getContext('2d'), img = g.createImageData(256, 256);
        for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
            let n = 0, a = 0.5;
            for (let f = 4; f <= 32; f *= 2) { n += this.noise((i % 256) / 256 * f, (j % 256) / 256 * f) * a; a *= 0.5; }
            const k = (j * 256 + i) * 4;
            img.data[k] = img.data[k + 1] = img.data[k + 2] = 235;
            img.data[k + 3] = Math.max(0, Math.min(1, (n - 0.47) * 3.2)) * 255;
        }
        g.putImageData(img, 0, 0);
        const tex = this.cloudTex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
        this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.4, depthWrite: false }));
        this.clouds.rotation.x = -Math.PI / 2;
        scene.add(this.clouds);

        this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 3), new THREE.MeshBasicMaterial({ color: 0xffd36a, depthTest: false }));
        this.arrow.geometry.rotateX(Math.PI / 2);
        this.arrow.renderOrder = 5;
        this.flag = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), new THREE.MeshBasicMaterial({ color: 0x6fd3ff, depthTest: false }));
        this.flag.renderOrder = 5;
        this.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x6fd3ff, depthTest: false }));
        this.line.renderOrder = 4;
        scene.add(this.arrow, this.flag, this.line);

        el.addEventListener('contextmenu', (e) => e.preventDefault());
        let drag = null;
        el.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button,.wm-mark')) return;
            drag = { x: e.clientX, y: e.clientY, turn: e.button === 2, moved: 0 };
            el.setPointerCapture(e.pointerId);
        });
        el.addEventListener('pointermove', (e) => {
            if (!drag) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y, v = this.view;
            drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
            if (drag.turn) v.yaw -= dx * 0.005;
            else {
                const k = v.dist * 0.63 / el.clientHeight, s = Math.sin(v.yaw), c2 = Math.cos(v.yaw);
                v.x -= (dx * c2 + dy * 1.25 * s) * k;
                v.z -= (-dx * s + dy * 1.25 * c2) * k;
            }
        });
        el.addEventListener('pointerup', (e) => {
            if (drag && !drag.turn && drag.moved < 5) this.setMarker(e);
            drag = null;
        });
        el.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.view.dist = Math.max(this.MIN, Math.min(this.MAX, this.view.dist * Math.exp(e.deltaY * 0.0012)));
        }, { passive: false });
        el.querySelector('.wm-bottom').addEventListener('click', (e) => {
            const a = e.target.dataset.a;
            if (a === 'me') this.findMe();
            if (a === 'land') this.wholeLand();
            if (a === 'close') BetaUI.closeModal();
            if (a === 'dreams') { BetaUI.closeModal(); BetaUI.openModal('ATLAS', 'LORE'); }
        });
        window.addEventListener('keydown', (e) => {
            if (!this.isOpen) return;
            if (e.code === 'Space') this.findMe();
            else if (e.code === 'KeyZ') this.wholeLand();
            else if (e.code === 'KeyM' || e.code === 'Escape') BetaUI.closeModal();
            else return;
            e.preventDefault(); e.stopImmediatePropagation();
        }, true);

        const marks = el.querySelector('.wm-marks');
        this.marks = this.places().map((p) => {
            const m = document.createElement('div');
            m.className = 'wm-mark';
            m.addEventListener('mouseenter', () => { this.hover = p; });
            m.addEventListener('mouseleave', () => { this.hover = null; });
            m.addEventListener('click', () => { this.target = { x: p.x, z: p.z, name: p.name }; });
            marks.appendChild(m);
            return { p, m, html: '' };
        });
    },

    findMe() { Object.assign(this.view, { x: GameState.x / 1000, z: GameState.z / 1000, dist: this.OPEN }); },
    wholeLand() { Object.assign(this.view, { x: 0, z: 0, dist: this.MAX, yaw: 0 }); },

    setMarker(e) {
        const rect = this.el.getBoundingClientRect();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), this.camera);
        const hit = this.terrain && ray.intersectObject(this.terrain)[0];
        if (!hit) return;
        const old = this.target;
        const near = old && Math.hypot(hit.point.x - old.x / 1000, hit.point.z - old.z / 1000) < this.view.dist * 0.02;
        this.target = near ? null : { x: hit.point.x * 1000, z: hit.point.z * 1000 };
    },

    // Rebuild the land around the view, only when it has moved or zoomed enough to matter.
    refresh() {
        const v = this.view, b = this.built;
        if (b && Math.abs(Math.log(v.dist / b.dist)) < 0.3 && Math.hypot(v.x - b.x, v.z - b.z) < b.dist * 0.5) return;
        this.built = { x: v.x, z: v.z, dist: v.dist };
        this.top = Math.max(1, v.dist * 0.6);
        [this.terrain, this.trees, this.road, this.city].forEach((o) => {
            if (!o) return;
            this.scene.remove(o);
            o.traverse((n) => { n.geometry?.dispose(); n.material?.dispose(); });
        });
        this.terrain = this.trees = this.road = this.city = null;

        const span = v.dist * 6, N = 220, cell = span / N, fine = Math.max(0.05, Math.min(cell * 2.5, 64));
        const geo = new THREE.PlaneGeometry(span, span, N, N);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
        const ring = WORLD_SCALE.FOREST_RADIUS / 1000, outer = WORLD_SCALE.MOUNTAIN_OUTER_RADIUS / 1000;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i) + v.x, z = pos.getZ(i) + v.z, h = this.height(x, z, fine), r = Math.hypot(x, z);
            pos.setXYZ(i, x, h, z);
            const patch = this.noise(x / (v.dist * 0.12) + 1, z / (v.dist * 0.12) + 7);
            if (r > outer) c.setRGB(0.55, 0.47, 0.32).multiplyScalar(0.85 + patch * 0.3);
            else if (r > ring) c.setRGB(0.3, 0.3, 0.31).lerp(new THREE.Color(0.9, 0.92, 0.95), Math.max(0, Math.min(1, (h - 12) / 9)));
            else c.setRGB(0.13, 0.19, 0.15).lerp(new THREE.Color(0.27, 0.31, 0.22), patch);
            c.toArray(col, i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.computeVertexNormals();
        this.terrain = new THREE.Mesh(geo, this.veil(new THREE.MeshLambertMaterial({ vertexColors: true })));
        this.scene.add(this.terrain);

        const inTown = (x, z) => CHAINED_SETTLEMENTS_20.some((s) => Math.hypot(x - s.x / 1000, z - s.z / 1000) < (s.id === 'aethel' ? 0.37 : 0.12));
        if (v.dist < 400) {
            // tree cover, thinning into cloud at the edges
            const count = 16000, step = span * 0.6 / Math.sqrt(count), size = step * 0.42;
            const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(size * 0.55, size * 1.5, 5), this.veil(new THREE.MeshLambertMaterial({ color: 0x1c2b22 })), count);
            const m4 = new THREE.Matrix4(), side = Math.floor(Math.sqrt(count));
            let n = 0;
            for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) {
                const gx = Math.round(v.x / step) + i - side / 2, gz = Math.round(v.z / step) + j - side / 2;
                const x = (gx + this.noise(gx * 7.31, gz * 3.17)) * step, z = (gz + this.noise(gx * 2.11, gz * 9.73)) * step;
                if (Math.hypot(x, z) > ring || inTown(x, z) || this.noise(gx / 6, gz / 6) < 0.36) continue;
                m4.makeTranslation(x, this.height(x, z, fine) + size * 0.6, z);
                mesh.setMatrixAt(n++, m4);
            }
            mesh.count = n;
            this.trees = mesh;
            this.scene.add(mesh);
        }

        // the King's Road, keep to keep
        const pts = [];
        for (let i = 0; i < CHAINED_SETTLEMENTS_20.length - 1; i++) {
            const a = CHAINED_SETTLEMENTS_20[i], d = CHAINED_SETTLEMENTS_20[i + 1];
            const seg = Math.max(2, Math.min(400, Math.ceil(Math.hypot(d.x - a.x, d.z - a.z) / 1000 / cell)));
            for (let s = 0; s < seg; s++) {
                const q = (s + 0.5 * (s % 2)) / seg, q2 = Math.min(1, (s + 1) / seg);
                for (const u of [q, q2]) {
                    const x = (a.x + (d.x - a.x) * u) / 1000, z = (a.z + (d.z - a.z) * u) / 1000;
                    pts.push(new THREE.Vector3(x, this.height(x, z, fine) + v.dist * 0.002, z));
                }
            }
        }
        this.road = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), this.veil(new THREE.LineBasicMaterial({ color: 0xd8c79a })));
        this.scene.add(this.road);

        // close in, the capital shows its real buildings
        const boxes = typeof World3D !== 'undefined' ? World3D.houseNodes?.[0]?.solidBoxes : null;
        if (boxes && v.dist < 8 && Math.hypot(v.x, v.z) < 6) {
            const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.veil(new THREE.MeshLambertMaterial({ color: 0xffffff })), boxes.length);
            const m4 = new THREE.Matrix4(), tint = new THREE.Color();
            let n = 0;
            for (const bx of boxes) {
                if (!(bx.halfW > 1 && bx.halfD > 1) || Math.hypot(bx.cx, bx.cz) > 420) continue;
                const citadel = bx.halfW > 50, tall = citadel ? 130 : (bx.tag === 'building' ? 11 : 13);
                m4.makeScale(bx.halfW * 0.002, tall / 1000, bx.halfD * 0.002).setPosition(bx.cx / 1000, tall / 2000, bx.cz / 1000);
                mesh.setMatrixAt(n, m4);
                mesh.setColorAt(n++, tint.set(citadel ? 0x2b2830 : (bx.tag === 'capital_slot' ? 0x8a7a64 : 0x6e6258)));
            }
            mesh.count = n;
            this.city = mesh;
            // the Citadel reads as a keep and its towers, not a block
            const keep = boxes.find((b) => b.halfW > 50);
            if (keep) {
                const stone = this.veil(new THREE.MeshLambertMaterial({ color: 0x3a3542 }));
                const tower = (dx, dz, r, tall) => {
                    const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, tall, 8), stone);
                    t.position.set((keep.cx + dx) / 1000, tall / 2, (keep.cz + dz) / 1000);
                    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, r * 2.2, 8), stone);
                    cap.position.y = tall / 2 + r * 1.1;
                    t.add(cap);
                    mesh.add(t);
                };
                for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * keep.halfW, sz * keep.halfD, 0.016, 0.165);
                tower(0, 0, 0.032, 0.19);
            }
            this.scene.add(mesh);
        }
    },

    travel(metres) {
        const s = metres / KINEMATICS_JOG;
        if (s < 90) return `${Math.round(s)} seconds at a jog`;
        if (s < 5400) return `${Math.round(s / 60)} minutes at a jog`;
        if (s < 172800) return `${(s / 3600).toFixed(1)} hours at a jog`;
        return `${Math.round(s / 86400)} days at a jog, without rest`;
    },

    distance(metres) { return metres < 1600 ? `${Math.round(metres)} m` : `${(metres / 1609).toFixed(metres < 16090 ? 1 : 0)} miles`; },

    frame(t) {
        if (!this.isOpen) return;
        const el = this.el, w = el.clientWidth, h = el.clientHeight, v = this.view;
        if (this.size !== w + 'x' + h) { this.size = w + 'x' + h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
        const reach = WORLD_SCALE.MOUNTAIN_OUTER_RADIUS / 1000;
        v.x = Math.max(-reach, Math.min(reach, v.x)); v.z = Math.max(-reach, Math.min(reach, v.z));
        this.refresh();
        const tilt = 0.93; // about 53 degrees down
        const ground = this.height(v.x, v.z, Math.max(0.05, v.dist / 20));
        this.camera.position.set(v.x + Math.sin(v.yaw) * Math.cos(tilt) * v.dist, ground + Math.sin(tilt) * v.dist, v.z + Math.cos(v.yaw) * Math.cos(tilt) * v.dist);
        this.camera.lookAt(v.x, ground, v.z);
        this.camera.near = v.dist * 0.02; this.camera.far = v.dist * 12;
        this.camera.updateProjectionMatrix();
        this.scene.fog = this.scene.fog || new THREE.Fog(0x333b45, 1, 2);
        this.scene.fog.near = v.dist * 1.3; this.scene.fog.far = v.dist * 3.6;

        // a thin cloud deck between the eye and the land, sliding slowly
        this.clouds.position.set(v.x, ground + v.dist * 0.3, v.z);
        this.clouds.scale.set(v.dist * 5, v.dist * 5, 1);
        this.cloudTex.repeat.set(2.5, 2.5);
        this.cloudTex.offset.set((v.x / v.dist) * 0.5 + t * 0.000004, -(v.z / v.dist) * 0.5);
        this.clouds.material.opacity = 0.04 + 0.2 * Math.min(1, v.dist / 300);
        const fog = this.fogUniforms;
        this.paintMask();
        fog.uGrain.value = v.dist * 0.09;
        fog.uDrift.value = t * 0.00004;

        const me = new THREE.Vector3(GameState.x / 1000, 0, GameState.z / 1000);
        me.y = this.height(me.x, me.z, Math.max(0.05, v.dist / 40)) + v.dist * 0.012;
        this.arrow.position.copy(me);
        this.arrow.scale.setScalar(v.dist * 0.018);
        this.arrow.rotation.y = typeof World3D !== 'undefined' ? (World3D.playerKinematics?.state?.yaw || 0) : 0;
        this.flag.visible = this.line.visible = Boolean(this.target);
        if (this.target) {
            const x = this.target.x / 1000, z = this.target.z / 1000;
            this.flag.position.set(x, this.height(x, z, Math.max(0.05, v.dist / 40)) + v.dist * 0.022, z);
            this.flag.scale.setScalar(v.dist * 0.014);
            this.line.geometry.setFromPoints([me, this.flag.position]);
        }
        this.renderer.render(this.scene, this.camera);

        const p3 = new THREE.Vector3(), used = [];
        for (const mk of this.marks) {
            const p = mk.p, visited = this.seen.has(p.id);
            p3.set(p.x / 1000, v.dist * 0.01, p.z / 1000).project(this.camera);
            const on = p3.z < 1 && Math.abs(p3.x) < 1.05 && Math.abs(p3.y) < 1.05 && this.isRevealed(p.x, p.z);
            mk.m.style.display = on ? '' : 'none';
            if (!on) { if (this.hover === p) this.hover = null; continue; }
            const sx = (p3.x + 1) / 2 * w, sy = (1 - p3.y) / 2 * h;
            // names give way where they would pile up
            const label = p.kind === 'capital' || !used.some(([x, y]) => Math.abs(x - sx) < 90 && Math.abs(y - sy) < 34);
            if (label) used.push([sx, sy]);
            const html = this.icon(p.kind, visited) + (label ? `<span>${p.name}</span>` : '');
            if (mk.html !== html) mk.m.innerHTML = mk.html = html;
            mk.m.style.left = sx + 'px'; mk.m.style.top = sy + 'px';
        }

        const dist = (a) => Math.hypot(a.x - GameState.x, a.z - GameState.z);
        const spot = this.hover || this.target;
        const info = spot ? `<b>${spot.name || 'Your marker'}</b>${spot.house ? spot.house + ' · ' : ''}${this.distance(dist(spot))} as the crow flies · ${this.travel(dist(spot))}` : '';
        if (info !== this.lastInfo) el.querySelector('.wm-info').innerHTML = this.lastInfo = info;
        el.querySelector('.wm-north div').style.transform = `rotate(${v.yaw}rad)`;
        const r = Math.hypot(v.x, v.z) * 1000;
        const title = v.dist > 900 ? 'THE KNOWN LANDS' : (!this.isRevealed(v.x * 1000, v.z * 1000) ? 'UNCHARTED' : (r > WORLD_SCALE.MOUNTAIN_OUTER_RADIUS ? 'THE ENDLESS DUNES' : (r > WORLD_SCALE.FOREST_RADIUS ? 'THE MOUNTAIN RING' : (r < 500 && v.dist < 10 ? 'THE OBSIDIAN CITADEL' : 'THE DARK FOREST'))));
        if (title !== this.lastTitle) el.querySelector('.wm-top').textContent = this.lastTitle = title;
        this.raf = requestAnimationFrame((n) => this.frame(n));
    },

    open() {
        this.visit();
        this.seen = new Set(GameState.visitedPlaces);
        this.maskKey = null;
        if (!this.el) this.build();
        this.el.style.display = '';
        this.isOpen = true;
        this.built = null;
        this.lastInfo = this.lastTitle = null;
        this.findMe();
        cancelAnimationFrame(this.raf);
        this.raf = requestAnimationFrame((n) => this.frame(n));
    },

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        this.hover = null;
        cancelAnimationFrame(this.raf);
        this.el.style.display = 'none';
    }
};
const KINEMATICS_JOG = 3.6;
if (typeof window !== 'undefined' && typeof setInterval === 'function') setInterval(() => { if (typeof GameState !== 'undefined') WorldMapView.visit(); }, 500);
