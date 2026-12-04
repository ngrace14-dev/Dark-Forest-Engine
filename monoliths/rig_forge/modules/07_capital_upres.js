// ============================================================================
// Dark Forest 64 // Rig Forge - Module 07: 8-Bit Capital -> 64-Bit Projection
// ============================================================================
document.getElementById('btnBuildCapital64')?.addEventListener('click', () => {
    const stageNum = Number(document.getElementById('selCapStage').value || 1);
    const ruined = document.getElementById('selCapState').value === 'RUINED';
    const layout = buildCapitalCoreLayout(stageNum, { halfSpan: 42, ruined });
    const projected = projectGridTo64BitGroup(THREE, layout, { cellSize: 2.0, wireframe: forgeState.wireframeOn });

    forgeState.isExternalMode = false;
    forgeState.chassis = 'PROP';
    forgeState.lockHeight = false;
    forgeState.modelName = `capital_stage${stageNum}_${ruined ? 'ruined' : 'intact'}_64`;
    forgeState.customInflatedGroup = projected.group;
    nodeRefs = { torso: projected.group };

    scene.remove(activeRoot);
    activeRoot = projected.group;
    scene.add(activeRoot);

    restTransforms = { torso: { pos: activeRoot.position.clone(), rot: activeRoot.rotation.clone() } };
    camera.position.set(42, 48, 68);
    orbit.target.set(0, 2, 0);
    orbit.update();

    document.getElementById('capTelemetryBox').innerHTML = [
        `<div>FULL BLUEPRINT: <b>${projected.stats.fullGridSize}</b> → <b>${projected.stats.fullWorldSize}</b></div>`,
        `<div>PREVIEW SLICE: <b>${projected.stats.projectedSlice}</b> (${projected.stats.cellSize}u/tile)</div>`,
        `<div>GREEDY MERGED MESHES: <b>${projected.stats.mergedMeshes}</b> (from ${projected.stats.rawTiles} tiles)</div>`,
        `<div>SOLID WALL COLLIDERS: <b>${projected.colliders.length}</b></div>`
    ].join('');

    updateTelemetryBadges();
    refreshManifestOutputs();
    showToast(`PROJECTED CAPITAL STAGE ${stageNum} (${projected.stats.fullWorldSize})`);
});
