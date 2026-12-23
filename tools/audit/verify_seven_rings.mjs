// ============================================================================
// Headless & Mock-DOM Audit: The Seven Rings (4-File Modular Blueprint)
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'monoliths', 'seven_rings');

for (const fname of ['index.html', 'styles.css', 'cityData.js', 'mapRenderer.js']) {
    assert.ok(fs.existsSync(path.join(DIR, fname)), `Missing modular file: ${fname}`);
}
const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
assert.equal(/<(script|link)[^>]+(src|href)=["']https?:\/\//i.test(html), false, 'index.html must be 100% zero-dependency offline');
assert.ok(html.includes('viewBox="0 0 2000 2000"'));

const cityDataSrc = fs.readFileSync(path.join(DIR, 'cityData.js'), 'utf8');
const mapRendSrc = fs.readFileSync(path.join(DIR, 'mapRenderer.js'), 'utf8');
const cssSrc = fs.readFileSync(path.join(DIR, 'styles.css'), 'utf8');
assert.ok(cssSrc.includes('smokePuffFloat') && cssSrc.includes('moatRippleSpin'));

function makeMockEl(tag = 'g') {
    const attrs = {};
    const children = [];
    const classes = new Set();
    const listeners = {};
    return {
        tagName: tag,
        attrs,
        children,
        dataset: {},
        style: {},
        classList: {
            add: (...c) => c.forEach(x => classes.add(x)),
            remove: (...c) => c.forEach(x => classes.delete(x)),
            toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
            contains: (c) => classes.has(c)
        },
        setAttribute: (k, v) => { attrs[k] = String(v); },
        getAttribute: (k) => attrs[k] ?? null,
        appendChild: (ch) => { children.push(ch); return ch; },
        addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 }),
        querySelectorAll: (sel) => {
            const out = [];
            const cls = sel.startsWith('.') ? sel.slice(1) : null;
            const walk = (n) => {
                if (cls && n.classList?.contains(cls)) out.push(n);
                for (const c of (n.children || [])) walk(c);
            };
            walk({ children });
            return out;
        },
        get innerHTML() { return ''; },
        set innerHTML(v) { if (v === '') children.length = 0; }
    };
}

const svgEl = makeMockEl('svg');
const ctx = {
    console, Math, Number, String, Array, Object, Set, Map,
    document: {
        getElementById: (id) => (id === 'city-map-svg' ? svgEl : null),
        createElementNS: (_ns, tag) => makeMockEl(tag)
    }
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(cityDataSrc, ctx);
vm.runInContext(mapRendSrc, ctx);

const cfg = ctx.SEVEN_RINGS_CONFIG;
assert.equal(cfg.rings.length, 7);
assert.equal(JSON.stringify(cfg.rings.map(r => [r.rMin, r.rMax])), JSON.stringify([
    [0, 160], [160, 290], [290, 420], [420, 580], [580, 720], [720, 840], [840, 900]
]));

const m500 = ctx.computeSevenRingsMetrics(500);
const m1000 = ctx.computeSevenRingsMetrics(1000);
assert.equal(m500.totalPop, 500, 'Sum of 7 ring populations at 500 must equal 500');
assert.equal(m1000.totalPop, 1000, 'Sum of 7 ring populations at 1000 must equal 1000');

// Verify Polar-to-Cartesian math & cardinal road gap clearance
const pEast = ctx.SevenRingsMath.polarToCartesian(355, 0, 1000, 1000);
assert.equal(pEast.x, 1355);
assert.equal(pEast.y, 1000);
const ring4Angles = ctx.SevenRingsMath.sampleRingQuadrantAngles(13, 462, 19, 0.02);
assert.equal(ring4Angles.length, 52);
for (const slot of ring4Angles) {
    const pt = ctx.SevenRingsMath.polarToCartesian(462, slot.theta, 1000, 1000);
    assert.ok(Math.abs(pt.x - 1000) > 22 && Math.abs(pt.y - 1000) > 22, 'Polar building slot must clear N/E/S/W axial avenues');
}

// Verify full SVG render + Population 500 -> 1,000 plot conversion + zoom/pan/layer toggles
let latestMetrics = null;
const renderer = ctx.createSevenRingsRenderer({
    config: cfg,
    computeMetrics: ctx.computeSevenRingsMetrics,
    svgEl,
    onMetricsUpdate: (m) => { latestMetrics = m; }
});
renderer.init();
assert.equal(latestMetrics.population, 500);

const findLayer = (id) => svgEl.children.find(c => c.attrs?.id === `layer-${id}`);
const r4At500 = findLayer('ring4');
assert.equal(r4At500.children.length, 110, 'Ring 4 must render 110 total residential parcels (55 houses + 55 green plots)');
const emptyPlots500 = r4At500.children.filter(g => g.children.some(ch => ch.attrs?.['fill-opacity'] === '0.45')).length;
assert.equal(emptyPlots500, 55, 'At pop=500, Ring 4 must have exactly 55 fenced empty green plots');

renderer.setPopulation(1000);
assert.equal(latestMetrics.population, 1000);
const emptyPlots1000 = r4At500.children.filter(g => g.children.some(ch => ch.attrs?.['fill-opacity'] === '0.45')).length;
assert.equal(emptyPlots1000, 0, 'At pop=1000, all 55 Ring 4 empty plots must convert into houses/tenements');

renderer.zoomBy(2.0);
assert.equal(renderer.state.view.size, 1000);
renderer.resetView();
assert.equal(renderer.state.view.size, 2000);
renderer.setLayerVisibility('labels', false);
assert.equal(findLayer('labels').style.display, 'none');

console.log('✅ ALL SEVEN RINGS 4-FILE BLUEPRINT, POLAR MATH, ROAD CLEARANCE & POP-SCALING AUDITS PASSED!');