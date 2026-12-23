// ============================================================================
// The Seven Rings — Polar-to-Cartesian SVG City Map Renderer & Interaction
// File: monoliths/seven_rings/mapRenderer.js
// ============================================================================

const SVG_NS = 'http://www.w3.org/2000/svg';

function polarToCartesian(r, thetaRad, cx = 1000, cy = 1000) {
    return { x: cx + r * Math.cos(thetaRad), y: cy + r * Math.sin(thetaRad) };
}

function computeCardinalRoadGapRad(r, roadHalfWidthPx = 19) {
    return Math.atan2(roadHalfWidthPx + 6, Math.max(40, r));
}

function sampleRingQuadrantAngles(countPerQuad, r, roadHalfWidthPx = 19, marginPadRad = 0.03) {
    const gap = computeCardinalRoadGapRad(r, roadHalfWidthPx) + marginPadRad;
    const angles = [];
    const quadStarts = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
    for (let q = 0; q < 4; q++) {
        const aStart = quadStarts[q] + gap;
        const aEnd = quadStarts[q] + Math.PI * 0.5 - gap;
        const span = Math.max(0.05, aEnd - aStart);
        for (let i = 0; i < countPerQuad; i++) {
            const t = countPerQuad === 1 ? 0.5 : (i + 0.5) / countPerQuad;
            angles.push({ quadrant: q, indexInQuad: i, theta: aStart + t * span });
        }
    }
    return angles;
}

function describeAnnulusSectorPath(cx, cy, rInner, rOuter, startAngle, endAngle) {
    const p1 = polarToCartesian(rOuter, startAngle, cx, cy);
    const p2 = polarToCartesian(rOuter, endAngle, cx, cy);
    const p3 = polarToCartesian(rInner, endAngle, cx, cy);
    const p4 = polarToCartesian(rInner, startAngle, cx, cy);
    const largeArc = (endAngle - startAngle) > Math.PI ? 1 : 0;
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)} A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)} Z`;
}

function createSvgEl(tag, attrs = {}, textContent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    }
    if (textContent !== null) el.textContent = textContent;
    return el;
}

function createSevenRingsRenderer(opts = {}) {
    const cfg = opts.config || (typeof window !== 'undefined' ? window.SEVEN_RINGS_CONFIG : null);
    const metricsFn = opts.computeMetrics || (typeof window !== 'undefined' ? window.computeSevenRingsMetrics : null);
    if (!cfg || typeof document === 'undefined') return null;

    const svg = opts.svgEl || document.getElementById('city-map-svg');
    if (!svg) return null;

    const cx = cfg.center.x, cy = cfg.center.y;
    const roadHalfW = cfg.roadHalfWidthPx || 19;
    const state = {
        population: cfg.defaultPopulation || 500,
        selectedRingId: 'ring1',
        hoveredRingId: null,
        showLabels: true,
        showPlots: true,
        showGuides: true,
        view: { x: 0, y: 0, size: cfg.viewBoxSize || 2000 },
        dragging: false,
        dragStart: { x: 0, y: 0, vx: 0, vy: 0 },
        movedDuringDrag: false
    };
    const layers = {};

    function applyViewBox() {
        const v = state.view;
        svg.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.size.toFixed(1)} ${v.size.toFixed(1)}`);
        opts.onZoomChange?.(cfg.viewBoxSize / v.size);
    }

    function zoomBy(factor, clientX = null, clientY = null) {
        const oldSize = state.view.size;
        const newSize = Math.max(360, Math.min(2600, oldSize / factor));
        if (Math.abs(newSize - oldSize) < 0.5) return;
        const rect = svg.getBoundingClientRect();
        let fx = 0.5, fy = 0.5;
        if (clientX !== null && clientY !== null && rect.width > 0 && rect.height > 0) {
            fx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            fy = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        }
        state.view.x += (oldSize - newSize) * fx;
        state.view.y += (oldSize - newSize) * fy;
        state.view.size = newSize;
        applyViewBox();
    }

    function resetView() {
        state.view = { x: 0, y: 0, size: cfg.viewBoxSize || 2000 };
        applyViewBox();
    }

    function buildDefs() {
        const defs = createSvgEl('defs');
        const parchGrad = createSvgEl('radialGradient', { id: 'parchment-bg', cx: '50%', cy: '50%', r: '60%' });
        parchGrad.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#f5ecd8' }));
        parchGrad.appendChild(createSvgEl('stop', { offset: '70%', 'stop-color': '#e7d7b7' }));
        parchGrad.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#cfb98f' }));
        defs.appendChild(parchGrad);

        const moatGrad = createSvgEl('radialGradient', { id: 'moat-water', cx: '50%', cy: '50%', r: '50%' });
        moatGrad.appendChild(createSvgEl('stop', { offset: '75%', 'stop-color': '#1d4ed8' }));
        moatGrad.appendChild(createSvgEl('stop', { offset: '88%', 'stop-color': '#0284c7' }));
        moatGrad.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#38bdf8' }));
        defs.appendChild(moatGrad);

        const shadowFilter = createSvgEl('filter', { id: 'citadel-shadow', x: '-40%', y: '-40%', width: '200%', height: '200%' });
        shadowFilter.appendChild(createSvgEl('feDropShadow', { dx: '36', dy: '-30', stdDeviation: '9', 'flood-color': '#1e140c', 'flood-opacity': '0.52' }));
        defs.appendChild(shadowFilter);

        const sootPat = createSvgEl('pattern', { id: 'industrial-soot', width: '24', height: '24', patternUnits: 'userSpaceOnUse' });
        sootPat.appendChild(createSvgEl('rect', { width: '24', height: '24', fill: '#c8bfb0' }));
        sootPat.appendChild(createSvgEl('circle', { cx: '6', cy: '7', r: '1.8', fill: '#948b7e', opacity: '0.45' }));
        sootPat.appendChild(createSvgEl('circle', { cx: '18', cy: '19', r: '2.2', fill: '#7c7468', opacity: '0.35' }));
        defs.appendChild(sootPat);

        const cobblePat = createSvgEl('pattern', { id: 'market-cobble', width: '16', height: '16', patternUnits: 'userSpaceOnUse' });
        cobblePat.appendChild(createSvgEl('rect', { width: '16', height: '16', fill: '#d6c6a5' }));
        cobblePat.appendChild(createSvgEl('rect', { x: '1', y: '1', width: '6', height: '6', rx: '1.5', fill: '#b9a682' }));
        cobblePat.appendChild(createSvgEl('rect', { x: '9', y: '9', width: '6', height: '6', rx: '1.5', fill: '#b09d78' }));
        defs.appendChild(cobblePat);

        const dirtPat = createSvgEl('pattern', { id: 'guard-dirt', width: '20', height: '20', patternUnits: 'userSpaceOnUse' });
        dirtPat.appendChild(createSvgEl('rect', { width: '20', height: '20', fill: '#cfb58e' }));
        dirtPat.appendChild(createSvgEl('circle', { cx: '5', cy: '14', r: '1.3', fill: '#a98a5f', opacity: '0.55' }));
        dirtPat.appendChild(createSvgEl('circle', { cx: '15', cy: '5', r: '1.1', fill: '#997a50', opacity: '0.45' }));
        defs.appendChild(dirtPat);
        return defs;
    }

    function attachRingEvents(el, ringId) {
        el.classList.add('ring-hit-band');
        el.dataset.ringId = ringId;
        el.addEventListener('mouseenter', () => {
            state.hoveredRingId = ringId;
            syncRingSelection();
            opts.onRingHover?.(ringId);
        });
        el.addEventListener('mouseleave', () => {
            if (state.hoveredRingId === ringId) state.hoveredRingId = null;
            syncRingSelection();
            opts.onRingHover?.(null);
        });
        el.addEventListener('click', (e) => {
            if (state.movedDuringDrag) return;
            e.stopPropagation();
            state.selectedRingId = ringId;
            syncRingSelection();
            opts.onRingSelect?.(ringId);
        });
    }

    function buildExteriorAndRoads(extLayer, roadsLayer) {
        extLayer.appendChild(createSvgEl('rect', { x: 0, y: 0, width: 2000, height: 2000, fill: 'url(#parchment-bg)' }));
        // Patchwork farmland polygons around r = 900..990 outside cardinal roads
        const cropColors = ['#c9be94', '#b9b583', '#d6c89a', '#aeb47d'];
        const fieldSlots = sampleRingQuadrantAngles(7, 945, roadHalfW + 10, 0.02);
        fieldSlots.forEach((slot, idx) => {
            const pA = polarToCartesian(906, slot.theta - 0.065, cx, cy);
            const pB = polarToCartesian(986, slot.theta - 0.058, cx, cy);
            const pC = polarToCartesian(986, slot.theta + 0.058, cx, cy);
            const pD = polarToCartesian(906, slot.theta + 0.065, cx, cy);
            const poly = createSvgEl('polygon', {
                points: `${pA.x.toFixed(1)},${pA.y.toFixed(1)} ${pB.x.toFixed(1)},${pB.y.toFixed(1)} ${pC.x.toFixed(1)},${pC.y.toFixed(1)} ${pD.x.toFixed(1)},${pD.y.toFixed(1)}`,
                fill: cropColors[idx % cropColors.length], stroke: '#8c7a5b', 'stroke-width': '1.2', opacity: '0.78'
            });
            extLayer.appendChild(poly);
        });

        // 4 Cardinal Axial Roads (from outer farmland r=995 straight to moat bridges r=135)
        const w = roadHalfW * 2;
        const roadSpecs = [
            { x: cx - roadHalfW, y: 5, width: w, height: cy - 135 - 5 },
            { x: cx - roadHalfW, y: cy + 135, width: w, height: 1995 - (cy + 135) },
            { x: 5, y: cy - roadHalfW, width: cx - 135 - 5, height: w },
            { x: cx + 135, y: cy - roadHalfW, width: 1995 - (cx + 135), height: w }
        ];
        roadSpecs.forEach((rs) => {
            roadsLayer.appendChild(createSvgEl('rect', { x: rs.x, y: rs.y, width: rs.width, height: rs.height, fill: '#b8a37e', stroke: '#6c583e', 'stroke-width': '2' }));
            roadsLayer.appendChild(createSvgEl('rect', { x: rs.x + 6, y: rs.y + 6, width: Math.max(4, rs.width - 12), height: Math.max(4, rs.height - 12), fill: 'none', stroke: '#e5d4b3', 'stroke-width': '1', 'stroke-dasharray': '6 6', opacity: '0.65' }));
        });
    }

    function buildRingBaseZones(baseLayer) {
        const ringsDesc = [...cfg.rings].sort((a, b) => b.rMax - a.rMax);
        ringsDesc.forEach((ring) => {
            if (ring.id === 'ring1') {
                const c = createSvgEl('circle', { cx, cy, r: ring.rMax, fill: ring.fillColor, class: 'ring-zone' });
                attachRingEvents(c, ring.id);
                baseLayer.appendChild(c);
                return;
            }
            const g = createSvgEl('g', { class: 'ring-zone' });
            const fill = ring.id === 'ring5' ? 'url(#industrial-soot)' : ring.fillColor;
            // Build annulus via 4 quadrant sectors so hit-testing excludes nothing while remaining crisp
            const band = createSvgEl('path', {
                d: describeAnnulusSectorPath(cx, cy, ring.rMin, ring.rMax, 0, Math.PI * 1.9999),
                fill,
                stroke: ring.color,
                'stroke-width': '1.2',
                'stroke-opacity': '0.28'
            });
            g.appendChild(band);
            attachRingEvents(g, ring.id);
            baseLayer.appendChild(g);
        });
    }

    function buildRing7Wall(layer) {
        // Thick crenellated stone curtain wall (r = 870, stroke-width = 24) + dashed battlement walk
        layer.appendChild(createSvgEl('circle', {
            cx, cy, r: 870, fill: 'none', stroke: '#524b42', 'stroke-width': '24'
        }));
        layer.appendChild(createSvgEl('circle', {
            cx, cy, r: 870, fill: 'none', stroke: '#8f8474', 'stroke-width': '14'
        }));
        layer.appendChild(createSvgEl('circle', {
            cx, cy, r: 866, fill: 'none', stroke: '#d8ceb9', 'stroke-width': '3', 'stroke-dasharray': '10 8', opacity: '0.85'
        }));

        // 16 Bastion watchtowers spaced every 22.5 deg (skip cardinal gate angles)
        for (let i = 0; i < 16; i++) {
            const deg = i * 22.5;
            if (deg % 90 === 0) continue;
            const rad = (deg * Math.PI) / 180;
            const pt = polarToCartesian(870, rad, cx, cy);
            const g = createSvgEl('g', { transform: `rotate(${deg.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });
            g.appendChild(createSvgEl('rect', { x: pt.x - 14, y: pt.y - 14, width: 28, height: 28, rx: 3, fill: '#474139', stroke: '#231d16', 'stroke-width': '2' }));
            g.appendChild(createSvgEl('circle', { cx: pt.x, cy: pt.y, r: 7, fill: '#7c7163', stroke: '#231d16', 'stroke-width': '1.2' }));
            layer.appendChild(g);
        }

        // 4 Prominent Multi-Tower Cardinal Gatehouses at 0, 90, 180, 270 deg
        cfg.cardinalGates.forEach((gate) => {
            const rad = (gate.angleDeg * Math.PI) / 180;
            const pt = polarToCartesian(870, rad, cx, cy);
            const g = createSvgEl('g', { transform: `rotate(${gate.angleDeg}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });
            g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y - 36, width: 48, height: 18, rx: 3, fill: '#3f3932', stroke: '#1c1712', 'stroke-width': '2' }));
            g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y + 18, width: 48, height: 18, rx: 3, fill: '#3f3932', stroke: '#1c1712', 'stroke-width': '2' }));
            g.appendChild(createSvgEl('rect', { x: pt.x - 16, y: pt.y - 22, width: 32, height: 44, fill: '#6c6256', stroke: '#1c1712', 'stroke-width': '2' }));
            // Portcullis iron grill across gate passage
            g.appendChild(createSvgEl('line', { x1: pt.x - 4, y1: pt.y - 20, x2: pt.x - 4, y2: pt.y + 20, stroke: '#1e293b', 'stroke-width': '3', 'stroke-dasharray': '4 3' }));
            g.appendChild(createSvgEl('circle', { cx: pt.x + 8, cy: pt.y - 27, r: 5, fill: '#94a3b8' }));
            g.appendChild(createSvgEl('circle', { cx: pt.x + 8, cy: pt.y + 27, r: 5, fill: '#94a3b8' }));
            layer.appendChild(g);
        });
    }

    function buildRing6Guard(layer, growthRatio) {
        layer.innerHTML = '';
        const slots = sampleRingQuadrantAngles(7, 780, roadHalfW + 8, 0.02);
        const activeBarracksExtra = Math.round(growthRatio * 12);
        let extraUsed = 0;

        slots.forEach((slot) => {
            const pt = polarToCartesian(780, slot.theta, cx, cy);
            const deg = (slot.theta * 180) / Math.PI + 90;
            const g = createSvgEl('g', { transform: `rotate(${deg.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });
            const idxQ = slot.indexInQuad;

            if (idxQ === 0 || idxQ === 6) {
                g.appendChild(createSvgEl('rect', { x: pt.x - 28, y: pt.y - 22, width: 56, height: 18, rx: 2, fill: '#8b261d', stroke: '#2c1810', 'stroke-width': '1.6' }));
                g.appendChild(createSvgEl('rect', { x: pt.x - 28, y: pt.y + 4, width: 56, height: 18, rx: 2, fill: '#7f1d1d', stroke: '#2c1810', 'stroke-width': '1.6' }));
            } else if (idxQ === 2 || idxQ === 4) {
                g.appendChild(createSvgEl('rect', { x: pt.x - 30, y: pt.y - 24, width: 60, height: 48, rx: 4, fill: 'url(#guard-dirt)', stroke: '#785a3a', 'stroke-width': '1.5', 'stroke-dasharray': '4 3' }));
                [-14, 14].forEach((ox) => {
                    g.appendChild(createSvgEl('circle', { cx: pt.x + ox, cy: pt.y - 8, r: 7, fill: '#fef2f2', stroke: '#451a03', 'stroke-width': '1' }));
                    g.appendChild(createSvgEl('circle', { cx: pt.x + ox, cy: pt.y - 8, r: 4.5, fill: '#dc2626' }));
                    g.appendChild(createSvgEl('circle', { cx: pt.x + ox, cy: pt.y - 8, r: 2, fill: '#facc15' }));
                });
                if (extraUsed < activeBarracksExtra) {
                    extraUsed++;
                    g.appendChild(createSvgEl('rect', { x: pt.x - 22, y: pt.y + 8, width: 44, height: 13, rx: 1.5, fill: '#991b1b', stroke: '#2c1810', 'stroke-width': '1.4' }));
                }
            } else if (idxQ === 3) {
                g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y - 20, width: 48, height: 40, rx: 2, fill: '#64748b', stroke: '#1e293b', 'stroke-width': '2' }));
                g.appendChild(createSvgEl('rect', { x: pt.x - 12, y: pt.y - 10, width: 24, height: 20, fill: '#475569', stroke: '#cbd5e1', 'stroke-width': '1' }));
            } else {
                g.appendChild(createSvgEl('rect', { x: pt.x - 26, y: pt.y - 18, width: 52, height: 36, fill: '#bfa276', stroke: '#6b4423', 'stroke-width': '1.8', 'stroke-dasharray': '5 3' }));
                g.appendChild(createSvgEl('rect', { x: pt.x - 22, y: pt.y - 14, width: 44, height: 12, fill: '#7c4a26', stroke: '#2c1810', 'stroke-width': '1.2' }));
                if (extraUsed < activeBarracksExtra) {
                    extraUsed++;
                    g.appendChild(createSvgEl('rect', { x: pt.x - 22, y: pt.y + 4, width: 44, height: 12, fill: '#8b261d', stroke: '#2c1810', 'stroke-width': '1.4' }));
                }
            }
            layer.appendChild(g);
        });
    }

    function buildRing5Industry(layer, growthRatio) {
        layer.innerHTML = '';
        const slots = sampleRingQuadrantAngles(7, 650, roadHalfW + 8, 0.02);
        const extraWarehouses = Math.round(growthRatio * 12);
        let whAdded = 0;

        slots.forEach((slot) => {
            const pt = polarToCartesian(650, slot.theta, cx, cy);
            const deg = (slot.theta * 180) / Math.PI + 90;
            const g = createSvgEl('g', { transform: `rotate(${deg.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });
            const idx = slot.indexInQuad;

            if (idx % 3 === 0) {
                g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y - 18, width: 48, height: 36, rx: 3, fill: '#57534e', stroke: '#1c1917', 'stroke-width': '1.8' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x - 8, cy: pt.y, r: 10, fill: '#44403c', stroke: '#1c1917', 'stroke-width': '1.6' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x - 8, cy: pt.y, r: 4.5, fill: '#f97316' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x + 12, cy: pt.y - 6, r: 4, fill: '#64748b', class: 'smoke-puff smoke-forge' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x + 14, cy: pt.y - 10, r: 3.2, fill: '#94a3b8', class: 'smoke-puff smoke-forge delay-1' }));
            } else if (idx % 3 === 1) {
                g.appendChild(createSvgEl('rect', { x: pt.x - 22, y: pt.y - 16, width: 44, height: 32, rx: 3, fill: '#475569', stroke: '#1e293b', 'stroke-width': '1.8' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x, cy: pt.y, r: 6.5, fill: '#0d9488', stroke: '#99f6e4', 'stroke-width': '1.2' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x + 8, cy: pt.y - 6, r: 4.2, fill: '#a855f7', class: 'smoke-puff smoke-alchemy' }));
                g.appendChild(createSvgEl('circle', { cx: pt.x + 11, cy: pt.y - 11, r: 3.4, fill: '#2dd4bf', class: 'smoke-puff smoke-alchemy delay-1' }));
            } else {
                g.appendChild(createSvgEl('rect', { x: pt.x - 26, y: pt.y - 18, width: 52, height: 22, rx: 2, fill: '#6b4c35', stroke: '#2c1810', 'stroke-width': '1.6' }));
                if (whAdded < extraWarehouses) {
                    whAdded++;
                    g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y + 7, width: 48, height: 15, rx: 2, fill: '#78716c', stroke: '#1c1917', 'stroke-width': '1.6' }));
                } else {
                    g.appendChild(createSvgEl('rect', { x: pt.x - 22, y: pt.y + 8, width: 44, height: 12, fill: '#a89f91', stroke: '#57534e', 'stroke-width': '1.2', 'stroke-dasharray': '4 3', opacity: '0.65' }));
                }
            }
            layer.appendChild(g);
        });
    }

    function buildRing4Residential(layer, growthRatio) {
        layer.innerHTML = '';
        // 110 total plots across 2 concentric rows inside Ring 4 (r=462 & r=538)
        const innerSlots = sampleRingQuadrantAngles(13, 462, roadHalfW + 8, 0.02); // 52 slots
        const outerSlots = sampleRingQuadrantAngles(15, 538, roadHalfW + 8, 0.02); // 60 slots (use 58 for exact 110)
        const allSlots = [
            ...innerSlots.map((s) => ({ ...s, r: 462, isOuter: false })),
            ...outerSlots.slice(0, 58).map((s) => ({ ...s, r: 538, isOuter: true }))
        ];
        const targetOccupied = 55 + Math.round(growthRatio * 55); // 55 -> 110

        allSlots.forEach((slot, idx) => {
            const pt = polarToCartesian(slot.r, slot.theta, cx, cy);
            const deg = (slot.theta * 180) / Math.PI + 90;
            const g = createSvgEl('g', { transform: `rotate(${deg.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });

            // Deterministic mix so initial 55 occupied houses sit along inner lanes and alternating blocks
            const occupied = slot.isOuter ? (idx < targetOccupied) : ((idx % 2 === 0) || idx < targetOccupied - 28);
            const orderRank = (idx * 37) % 110;
            const isOccupied = orderRank < targetOccupied;
            const isTenement = isOccupied && growthRatio > 0.35 && (orderRank >= 55);

            if (isOccupied) {
                const w = isTenement ? 24 : 20;
                const h = isTenement ? 16 : 13;
                const roof = isTenement ? '#9a3412' : '#854d0e';
                g.appendChild(createSvgEl('rect', { x: pt.x - w * 0.5, y: pt.y - h * 0.5, width: w, height: h, rx: 1.5, fill: '#b47b47', stroke: '#3b2412', 'stroke-width': '1.4' }));
                g.appendChild(createSvgEl('line', { x1: pt.x - w * 0.5, y1: pt.y, x2: pt.x + w * 0.5, y2: pt.y, stroke: roof, 'stroke-width': '2.4' }));
                if (isTenement) {
                    g.appendChild(createSvgEl('rect', { x: pt.x - 4, y: pt.y - h * 0.5 - 3, width: 8, height: 4, fill: '#57534e' }));
                }
            } else {
                // Fenced empty green expansion plot (opacity 0.45, dashed border)
                g.appendChild(createSvgEl('rect', {
                    x: pt.x - 10, y: pt.y - 7, width: 20, height: 14, rx: 1.5,
                    fill: '#86efac', 'fill-opacity': '0.45', stroke: '#166534', 'stroke-width': '1.3', 'stroke-dasharray': '3 2', opacity: '0.68'
                }));
            }
            if (slot.indexInQuad === 6 && !slot.isOuter) {
                // Neighborhood communal well & tavern accent between blocks
                g.appendChild(createSvgEl('circle', { cx: pt.x, cy: pt.y + 18, r: 4.5, fill: '#38bdf8', stroke: '#475569', 'stroke-width': '1.6' }));
            }
            layer.appendChild(g);
        });
    }

    function buildRing3Merchant(layer, growthRatio) {
        layer.innerHTML = '';
        // 4 Cobblestone Market Plazas at the cardinal road crossings (r = 355) with colorful stall awnings
        const stallColors = ['#dc2626', '#2563eb', '#eab308', '#16a34a', '#9333ea'];
        const stallsPerPlaza = 4 + Math.round(growthRatio * 4);
        cfg.cardinalGates.forEach((gate, gIdx) => {
            const rad = (gate.angleDeg * Math.PI) / 180;
            const mp = polarToCartesian(355, rad, cx, cy);
            const g = createSvgEl('g', { transform: `rotate(${gate.angleDeg}, ${mp.x.toFixed(1)}, ${mp.y.toFixed(1)})` });
            g.appendChild(createSvgEl('rect', { x: mp.x - 42, y: mp.y - 38, width: 84, height: 76, rx: 6, fill: 'url(#market-cobble)', stroke: '#785a3a', 'stroke-width': '2' }));
            for (let s = 0; s < stallsPerPlaza; s++) {
                const col = s % 2 === 0 ? -24 : 12;
                const row = -26 + Math.floor(s / 2) * 16;
                g.appendChild(createSvgEl('rect', {
                    x: mp.x + col, y: mp.y + row, width: 12, height: 10, rx: 1.5,
                    fill: stallColors[(gIdx + s) % stallColors.length], stroke: '#2c1810', 'stroke-width': '1'
                }));
            }
            layer.appendChild(g);
        });

        // Tangential rows of medium rectangular storefronts rotated along r = 355
        const shopSlots = sampleRingQuadrantAngles(7, 355, roadHalfW + 26, 0.04);
        const extraShops = Math.round(growthRatio * 12);
        let added = 0;
        shopSlots.forEach((slot) => {
            const pt = polarToCartesian(355, slot.theta, cx, cy);
            const deg = (slot.theta * 180) / Math.PI + 90;
            const g = createSvgEl('g', { transform: `rotate(${deg.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });
            g.appendChild(createSvgEl('rect', { x: pt.x - 18, y: pt.y - 16, width: 36, height: 14, rx: 1.5, fill: '#b45309', stroke: '#3b2412', 'stroke-width': '1.4' }));
            g.appendChild(createSvgEl('rect', { x: pt.x - 16, y: pt.y - 14, width: 32, height: 4, fill: '#fbbf24', opacity: '0.7' }));
            if (slot.indexInQuad % 2 === 0 || added < extraShops) {
                if (slot.indexInQuad % 2 !== 0) added++;
                g.appendChild(createSvgEl('rect', { x: pt.x - 17, y: pt.y + 4, width: 34, height: 13, rx: 1.5, fill: '#92400e', stroke: '#3b2412', 'stroke-width': '1.3' }));
            }
            layer.appendChild(g);
        });
    }

    function buildRing2Noble(layer, growthRatio) {
        layer.innerHTML = '';
        // Inner curtain wall bounding Ring 2 at r = 290 (with cardinal road gaps)
        const gap290 = computeCardinalRoadGapRad(290, roadHalfW);
        [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((qStart) => {
            const pA = polarToCartesian(290, qStart + gap290, cx, cy);
            const pB = polarToCartesian(290, qStart + Math.PI * 0.5 - gap290, cx, cy);
            layer.appendChild(createSvgEl('path', {
                d: `M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} A 290 290 0 0 1 ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`,
                fill: 'none', stroke: '#57534e', 'stroke-width': '8'
            }));
        });

        // 8-12 spacious hedged arc parcels with L/U-shaped manors, gardens & fountains
        const perQuad = growthRatio > 0.5 ? 3 : 2;
        const slots = sampleRingQuadrantAngles(perQuad, 225, roadHalfW + 10, 0.04);
        slots.forEach((slot, idx) => {
            const pt = polarToCartesian(225, slot.theta, cx, cy);
            const deg = (slot.theta * 180) / Math.PI + 90;
            const g = createSvgEl('g', { transform: `rotate(${deg.toFixed(1)}, ${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})` });
            // Green courtyard garden polygon
            g.appendChild(createSvgEl('rect', { x: pt.x - 32, y: pt.y - 26, width: 64, height: 52, rx: 4, fill: '#bbf7d0', 'fill-opacity': '0.55', stroke: '#15803d', 'stroke-width': '1.8' }));
            // Main manor wing + L/U secondary wing
            g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y - 18, width: 48, height: 14, rx: 2, fill: '#7c2d12', stroke: '#2c1810', 'stroke-width': '1.6' }));
            g.appendChild(createSvgEl('rect', { x: pt.x - 24, y: pt.y - 4, width: 14, height: 22, rx: 1.5, fill: '#9a3412', stroke: '#2c1810', 'stroke-width': '1.4' }));
            if (idx % 2 === 0 || growthRatio > 0.35) {
                g.appendChild(createSvgEl('rect', { x: pt.x + 10, y: pt.y - 4, width: 14, height: 20, rx: 1.5, fill: '#9a3412', stroke: '#2c1810', 'stroke-width': '1.4' }));
            }
            // Blue courtyard fountain
            g.appendChild(createSvgEl('circle', { cx: pt.x, cy: pt.y + 10, r: 6.5, fill: '#38bdf8', stroke: '#1e3a8a', 'stroke-width': '1.5' }));
            layer.appendChild(g);
        });
    }

    function buildRing1Citadel(layer) {
        // Encircling Water Moat (r = 135..160) with animated shimmer ring
        layer.appendChild(createSvgEl('circle', { cx, cy, r: 160, fill: 'url(#moat-water)', stroke: '#3f3932', 'stroke-width': '4' }));
        layer.appendChild(createSvgEl('circle', { cx, cy, r: 147, fill: 'none', stroke: '#bae6fd', 'stroke-width': '2', 'stroke-dasharray': '18 14', class: 'moat-ripple' }));

        // 4 Fortified Drawbridges aligning with cardinal avenues
        [0, 90, 180, 270].forEach((deg) => {
            const g = createSvgEl('g', { transform: `rotate(${deg}, ${cx}, ${cy})` });
            g.appendChild(createSvgEl('rect', { x: cx + 124, y: cy - 16, width: 40, height: 32, rx: 2, fill: '#7c4a26', stroke: '#2c1810', 'stroke-width': '2.2' }));
            g.appendChild(createSvgEl('line', { x1: cx + 132, y1: cy - 14, x2: cx + 132, y2: cy + 14, stroke: '#3b2412', 'stroke-width': '1.5' }));
            g.appendChild(createSvgEl('line', { x1: cx + 148, y1: cy - 14, x2: cx + 148, y2: cy + 14, stroke: '#3b2412', 'stroke-width': '1.5' }));
            layer.appendChild(g);
        });

        // Rocky Citadel Island Polygon (r = 0..130)
        const islandPts = [];
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2;
            const rad = 123 + ((i % 3) - 1) * 5;
            const p = polarToCartesian(rad, ang, cx, cy);
            islandPts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
        }
        layer.appendChild(createSvgEl('polygon', { points: islandPts.join(' '), fill: '#9c9281', stroke: '#3f3932', 'stroke-width': '4' }));

        // 700-foot Multi-Spire Gothic Castle Silhouette with NE Drop Shadow
        const castle = createSvgEl('g', { filter: 'url(#citadel-shadow)', class: 'citadel-group' });
        castle.appendChild(createSvgEl('circle', { cx, cy, r: 92, fill: '#6b6359', stroke: '#1c1917', 'stroke-width': '3' }));
        // Flying buttress cross-wings
        [0, 45, 90, 135].forEach((deg) => {
            const b = createSvgEl('rect', {
                x: cx - 78, y: cy - 10, width: 156, height: 20, rx: 3,
                fill: '#4b453e', stroke: '#1c1917', 'stroke-width': '2',
                transform: `rotate(${deg}, ${cx}, ${cy})`
            });
            castle.appendChild(b);
        });
        // Great Hall & Royal Vault Keep
        castle.appendChild(createSvgEl('rect', { x: cx - 54, y: cy - 42, width: 108, height: 84, rx: 6, fill: '#575049', stroke: '#0f172a', 'stroke-width': '2.5' }));
        // 4 Outer Corner Spires
        [[-46, -40], [46, -40], [-46, 40], [46, 40]].forEach(([ox, oy]) => {
            castle.appendChild(createSvgEl('circle', { cx: cx + ox, cy: cy + oy, r: 16, fill: '#334155', stroke: '#0f172a', 'stroke-width': '2' }));
            castle.appendChild(createSvgEl('polygon', {
                points: `${cx + ox},${cy + oy - 22} ${cx + ox - 11},${cy + oy + 8} ${cx + ox + 11},${cy + oy + 8}`,
                fill: '#4c1d95', stroke: '#f5f3ff', 'stroke-width': '1'
            }));
        });
        // Central 700ft Cathedral Keep Spire
        castle.appendChild(createSvgEl('circle', { cx, cy, r: 28, fill: '#1e293b', stroke: '#facc15', 'stroke-width': '2.5' }));
        castle.appendChild(createSvgEl('polygon', {
            points: `${cx},${cy - 48} ${cx - 18},${cy + 14} ${cx + 18},${cy + 14}`,
            fill: '#5b21b6', stroke: '#e9d5ff', 'stroke-width': '1.5'
        }));
        castle.appendChild(createSvgEl('circle', { cx, cy: cy - 4, r: 6, fill: '#facc15' }));
        layer.appendChild(castle);
    }

    function buildGuidesAndLabels(guidesLayer, labelsLayer) {
        cfg.rings.forEach((ring) => {
            if (ring.rMax > 0) {
                guidesLayer.appendChild(createSvgEl('circle', {
                    cx, cy, r: ring.rMax, fill: 'none', stroke: ring.color, 'stroke-width': '1.4', 'stroke-dasharray': '8 6', opacity: '0.55'
                }));
            }
            const labelR = ring.rMin === 0 ? 112 : (ring.rMin + ring.rMax) * 0.5;
            const pt = polarToCartesian(labelR, -Math.PI * 0.25, cx, cy);
            const pill = createSvgEl('g', { class: 'ring-label-pill' });
            pill.appendChild(createSvgEl('rect', {
                x: pt.x - 66, y: pt.y - 12, width: 132, height: 22, rx: 11,
                fill: '#f5ecd8', 'fill-opacity': '0.88', stroke: ring.color, 'stroke-width': '1.4'
            }));
            pill.appendChild(createSvgEl('text', {
                x: pt.x, y: pt.y + 4, 'text-anchor': 'middle', class: 'map-ring-label', fill: '#2c1810'
            }, `${ring.number}. ${ring.shortName}`));
            labelsLayer.appendChild(pill);
        });
        cfg.cardinalGates.forEach((gate) => {
            const rad = (gate.angleDeg * Math.PI) / 180;
            const pt = polarToCartesian(936, rad, cx, cy);
            const g = createSvgEl('g');
            g.appendChild(createSvgEl('rect', {
                x: pt.x - 62, y: pt.y - 13, width: 124, height: 24, rx: 4,
                fill: '#2c1810', stroke: '#d4a359', 'stroke-width': '1.5'
            }));
            g.appendChild(createSvgEl('text', {
                x: pt.x, y: pt.y + 4, 'text-anchor': 'middle', class: 'map-gate-label', fill: '#f5ecd8'
            }, `${gate.id}: ${gate.name.replace(' Gate', '')}`));
            labelsLayer.appendChild(g);
        });
    }

    function buildCompassRose(layer) {
        const rx = 1825, ry = 175;
        const g = createSvgEl('g', { class: 'compass-rose' });
        g.appendChild(createSvgEl('circle', { cx: rx, cy: ry, r: 92, fill: '#f5ecd8', 'fill-opacity': '0.9', stroke: '#6c583e', 'stroke-width': '3' }));
        g.appendChild(createSvgEl('circle', { cx: rx, cy: ry, r: 78, fill: 'none', stroke: '#b45309', 'stroke-width': '1.5', 'stroke-dasharray': '4 4' }));
        [0, 90, 180, 270].forEach((deg, idx) => {
            const isN = deg === 270;
            const pTip = polarToCartesian(76, (deg * Math.PI) / 180, rx, ry);
            const pL = polarToCartesian(16, ((deg - 45) * Math.PI) / 180, rx, ry);
            const pR = polarToCartesian(16, ((deg + 45) * Math.PI) / 180, rx, ry);
            g.appendChild(createSvgEl('polygon', {
                points: `${pTip.x},${pTip.y} ${pL.x},${pL.y} ${rx},${ry}`,
                fill: isN ? '#991b1b' : '#451a03'
            }));
            g.appendChild(createSvgEl('polygon', {
                points: `${pTip.x},${pTip.y} ${rx},${ry} ${pR.x},${pR.y}`,
                fill: isN ? '#dc2626' : '#854d0e'
            }));
            const lblPt = polarToCartesian(106, (deg * Math.PI) / 180, rx, ry);
            g.appendChild(createSvgEl('text', {
                x: lblPt.x, y: lblPt.y + 5, 'text-anchor': 'middle', class: 'compass-letter', fill: isN ? '#991b1b' : '#2c1810'
            }, ['E', 'S', 'W', 'N'][idx]));
        });
        layer.appendChild(g);
    }

    function renderDynamicGrowth() {
        const m = metricsFn ? metricsFn(state.population) : { growthRatio: (state.population - 500) / 500 };
        const t = m.growthRatio ?? 0;
        buildRing6Guard(layers.ring6, t);
        buildRing5Industry(layers.ring5, t);
        buildRing4Residential(layers.ring4, t);
        buildRing3Merchant(layers.ring3, t);
        buildRing2Noble(layers.ring2, t);
        opts.onMetricsUpdate?.(m);
    }

    function syncRingSelection() {
        const hits = svg.querySelectorAll('.ring-hit-band');
        hits.forEach((el) => {
            const id = el.dataset.ringId;
            el.classList.toggle('ring-active', id === state.selectedRingId);
            el.classList.toggle('ring-hovered', id === state.hoveredRingId);
        });
    }

    function syncLayerVisibility() {
        if (layers.labels) layers.labels.style.display = state.showLabels ? '' : 'none';
        if (layers.guides) layers.guides.style.display = state.showGuides ? '' : 'none';
        ['ring2', 'ring3', 'ring4', 'ring5', 'ring6', 'ring7'].forEach((k) => {
            if (layers[k]) layers[k].style.display = state.showPlots ? '' : 'none';
        });
    }

    function bindPanAndZoom() {
        svg.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
            zoomBy(factor, e.clientX, e.clientY);
        }, { passive: false });

        svg.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            state.dragging = true;
            state.movedDuringDrag = false;
            state.dragStart = { x: e.clientX, y: e.clientY, vx: state.view.x, vy: state.view.y };
            svg.setPointerCapture?.(e.pointerId);
        });

        svg.addEventListener('pointermove', (e) => {
            if (!state.dragging) return;
            const rect = svg.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const dx = e.clientX - state.dragStart.x;
            const dy = e.clientY - state.dragStart.y;
            if (Math.hypot(dx, dy) > 4) state.movedDuringDrag = true;
            const scale = state.view.size / Math.min(rect.width, rect.height);
            state.view.x = Math.max(-600, Math.min(1800, state.dragStart.vx - dx * scale));
            state.view.y = Math.max(-600, Math.min(1800, state.dragStart.vy - dy * scale));
            applyViewBox();
        });

        const endDrag = () => { state.dragging = false; };
        svg.addEventListener('pointerup', endDrag);
        svg.addEventListener('pointercancel', endDrag);
    }

    function init() {
        svg.innerHTML = '';
        svg.appendChild(buildDefs());
        const mkLayer = (id) => {
            const g = createSvgEl('g', { id: `layer-${id}` });
            svg.appendChild(g);
            layers[id] = g;
            return g;
        };
        buildExteriorAndRoads(mkLayer('exterior'), mkLayer('roads'));
        buildRingBaseZones(mkLayer('rings-base'));
        buildRing7Wall(mkLayer('ring7'));
        mkLayer('ring6');
        mkLayer('ring5');
        mkLayer('ring4');
        mkLayer('ring3');
        mkLayer('ring2');
        buildRing1Citadel(mkLayer('ring1'));
        buildGuidesAndLabels(mkLayer('guides'), mkLayer('labels'));
        buildCompassRose(mkLayer('compass'));

        // Keep architectural layers pointer-transparent so ring-base hit zones cleanly trigger hover/click
        ['ring7', 'ring6', 'ring5', 'ring4', 'ring3', 'ring2', 'ring1', 'guides', 'labels', 'compass'].forEach((k) => {
            if (layers[k]) layers[k].style.pointerEvents = 'none';
        });

        renderDynamicGrowth();
        syncRingSelection();
        syncLayerVisibility();
        applyViewBox();
        bindPanAndZoom();
        opts.onRingSelect?.(state.selectedRingId);
    }

    return {
        state,
        zoomBy,
        resetView,
        setPopulation(pop) {
            state.population = Math.max(cfg.minPopulation, Math.min(cfg.maxPopulation, Math.round(Number(pop) || cfg.minPopulation)));
            renderDynamicGrowth();
        },
        selectRing(ringId) {
            state.selectedRingId = ringId;
            syncRingSelection();
            opts.onRingSelect?.(ringId);
        },
        setLayerVisibility(layerKey, visible) {
            if (layerKey === 'labels') state.showLabels = Boolean(visible);
            if (layerKey === 'plots') state.showPlots = Boolean(visible);
            if (layerKey === 'guides') state.showGuides = Boolean(visible);
            syncLayerVisibility();
        },
        init,
        renderDynamicGrowth,
        syncRingSelection,
        syncLayerVisibility
    };
    // BUILD_RINGS_PLACEHOLDER
    // RENDERER_BODY_PLACEHOLDER
}

if (typeof window !== 'undefined') {
    window.SevenRingsMath = { polarToCartesian, computeCardinalRoadGapRad, sampleRingQuadrantAngles, describeAnnulusSectorPath };
    window.createSevenRingsRenderer = createSevenRingsRenderer;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { polarToCartesian, computeCardinalRoadGapRad, sampleRingQuadrantAngles, describeAnnulusSectorPath, createSevenRingsRenderer };
}