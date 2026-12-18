// ============================================================================
// Dark Forest Engine - Small Magic 1:1 Performance, Quality Tiers, Frustum & Budget
// Replicated from Small Magic (quality.js, cull.js, budget.js)
// File: src/render_core/small_magic_perf.js
// ============================================================================

export const SMALL_MAGIC_QUALITY_SETS = Object.freeze({
    high:   Object.freeze({ ratio: 1.5, scale: 1.0,  samples: 4, leaves: 1.0,  leafSize: 1.0, leafShadow: 1, shadow: 4096, shadowEvery: 1, grass: 1.0, grassWide: 1.0 }),
    medium: Object.freeze({ ratio: 1.0, scale: 1.0,  samples: 4, leaves: 0.45, leafSize: 1.3, leafShadow: 1, shadow: 2048, shadowEvery: 2, grass: 0.5, grassWide: 1.35 }),
    low:    Object.freeze({ ratio: 1.0, scale: 0.75, samples: 2, leaves: 0.3,  leafSize: 1.5, leafShadow: 1, shadow: 1024, shadowEvery: 3, grass: 0.3, grassWide: 1.6 })
});

export const SMALL_MAGIC_GRADES = Object.freeze(['high', 'medium', 'low']);

export const SMALL_MAGIC_BUDGET_MOST = Object.freeze({
    frame: 18.5,
    page: 6.0,
    card: 8.5,
    physics: 5.0
});

export function gradeNamed(name) {
    const base = SMALL_MAGIC_QUALITY_SETS[name] || SMALL_MAGIC_QUALITY_SETS.high;
    return { name: SMALL_MAGIC_QUALITY_SETS[name] ? name : 'high', ...base };
}

export function qualityOf(queryParams = null, wanted = 'auto', found = null) {
    const qGet = (k) => (queryParams && typeof queryParams.get === 'function') ? queryParams.get(k) : null;
    const qHas = (k) => (queryParams && typeof queryParams.has === 'function') ? queryParams.has(k) : false;

    const qVal = qGet('q');
    const asked = SMALL_MAGIC_QUALITY_SETS[qVal] ? qVal : null;
    const name = asked ?? (SMALL_MAGIC_QUALITY_SETS[wanted] ? wanted : (SMALL_MAGIC_QUALITY_SETS[found] ? found : 'high'));
    const set = {
        ...gradeNamed(name),
        auto: !asked && !qHas('qv') && !SMALL_MAGIC_QUALITY_SETS[wanted],
        fixed: Boolean(asked) || qHas('qv')
    };

    const qv = qGet('qv') || '';
    if (qv) {
        for (const pair of qv.split(',')) {
            const [k, v] = pair.split(':');
            if (k in SMALL_MAGIC_QUALITY_SETS.high && v !== undefined && Number.isFinite(Number(v))) {
                set[k] = Number(v);
                set.name = `${name}*`;
            }
        }
    }
    return set;
}

export function createCullView(THREE) {
    const frustum = THREE?.Frustum ? new THREE.Frustum() : null;
    const mat = THREE?.Matrix4 ? new THREE.Matrix4() : null;
    const eye = THREE?.Vector3 ? new THREE.Vector3() : { x: 0, y: 0, z: 0 };
    return {
        eye,
        everything: false,
        take(camera) {
            if (!camera || !frustum || !mat) return;
            camera.updateMatrixWorld?.();
            mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
            frustum.setFromProjectionMatrix(mat);
            eye.setFromMatrixPosition(camera.matrixWorld);
        },
        ball(x, y, z, r) {
            if (this.everything || !frustum) return true;
            const P = frustum.planes;
            for (let i = 0; i < 6; i++) {
                const p = P[i], n = p.normal;
                if (n.x * x + n.y * y + n.z * z + p.constant < -r) return false;
            }
            return true;
        },
        swept(x, y, z, r, dx, dy, dz) {
            if (this.everything || !frustum) return true;
            const P = frustum.planes;
            for (let i = 0; i < 6; i++) {
                const p = P[i], n = p.normal;
                const d = n.x * x + n.y * y + n.z * z + p.constant;
                if (Math.max(d, d + n.x * dx + n.y * dy + n.z * dz) < -r) return false;
            }
            return true;
        }
    };
}

export function freezeStaticObject(o) {
    if (!o) return o;
    o.updateMatrixWorld?.(true);
    if (typeof o.traverse === 'function') {
        o.traverse((c) => { c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; });
    }
    o.updateMatrixWorld = () => {};
    return o;
}

export function onlyShownObject(o) {
    if (!o || typeof o.updateMatrixWorld !== 'function') return o;
    const orig = o.updateMatrixWorld;
    o.updateMatrixWorld = function (force) {
        if (this.visible) orig.call(this, force);
    };
    return o;
}
export function createFrameBudget({ onLeafFiner = null, onGradeStepDown = null, initialGrade = 'high', auto = true, warmupFrames = 120 } = {}) {
    const took = { frame: 0, page: 0, card: 0, physics: 0 };
    const ease = (k, v, by = 0.06) => { took[k] = took[k] ? took[k] + (v - took[k]) * by : v; };

    let pressure = 0, told = -1, seen = 0, longFrames = 0, frameCounter = 0;
    let gradeIdx = Math.max(0, SMALL_MAGIC_GRADES.indexOf(initialGrade));
    let autoEnabled = Boolean(auto);

    return {
        took,
        get pressure() { return pressure; },
        get gradeName() { return SMALL_MAGIC_GRADES[gradeIdx] || 'high'; },
        get quality() { return gradeNamed(SMALL_MAGIC_GRADES[gradeIdx] || 'high'); },
        setGrade(name, isAuto = false) {
            const idx = SMALL_MAGIC_GRADES.indexOf(name);
            if (idx >= 0) gradeIdx = idx;
            autoEnabled = Boolean(isAuto);
            longFrames = 0;
            return this.quality;
        },
        shouldRedrawShadow() {
            const every = this.quality.shadowEvery || 1;
            return (frameCounter % every) === 0;
        },
        frame(ms, pageMs = 0, cardMs = 0, physicsMs = 0) {
            frameCounter++;
            if (!(ms > 0) || ms > 250) return pressure;
            if (autoEnabled && seen >= 20 && seen < 360 && gradeIdx < SMALL_MAGIC_GRADES.length - 1) {
                if (ms > 24.0) longFrames++;
                else longFrames = Math.max(0, longFrames - 0.5);
                if (longFrames >= 24) {
                    longFrames = 0;
                    gradeIdx = Math.min(SMALL_MAGIC_GRADES.length - 1, gradeIdx + 1);
                    onGradeStepDown?.(this.quality);
                }
            }
            if (++seen < warmupFrames) return pressure;
            ease('frame', ms); ease('page', pageMs); ease('card', cardMs); ease('physics', physicsMs);

            const work = Math.max(
                took.page / SMALL_MAGIC_BUDGET_MOST.page,
                took.card / SMALL_MAGIC_BUDGET_MOST.card,
                took.physics / SMALL_MAGIC_BUDGET_MOST.physics
            );
            const over = Math.max(work, took.frame / SMALL_MAGIC_BUDGET_MOST.frame);
            const dt = ms / 1000;
            if (over > 1) pressure = Math.min(1, pressure + dt * Math.min(1.2, 2 * (over - 1) + 0.1));
            else if (work < 0.82) pressure = Math.max(0, pressure - dt * 0.12);

            if (Math.abs(pressure - told) > 0.02) {
                told = pressure;
                onLeafFiner?.(1 - 0.35 * pressure, pressure);
            }
            return pressure;
        },
        reset() { pressure = 0; seen = 0; told = -1; longFrames = 0; }
    };
}

export const SmallMagicPerf = {
    QUALITY_SETS: SMALL_MAGIC_QUALITY_SETS,
    GRADES: SMALL_MAGIC_GRADES,
    MOST: SMALL_MAGIC_BUDGET_MOST,
    gradeNamed,
    qualityOf,
    createCullView,
    freezeStaticObject,
    onlyShownObject,
    createFrameBudget
};

export default SmallMagicPerf;
