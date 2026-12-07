// ============================================================================
// Dark Forest 64 // Rig Forge - Module 06: External Validator, UI & Render Loop
// ============================================================================
function showToast(msg) {
    const box = document.getElementById('toastBox');
    document.getElementById('toastMsg').textContent = msg;
    box.classList.remove('hidden');
    clearTimeout(window.__forgeToastTmr);
    window.__forgeToastTmr = setTimeout(() => box.classList.add('hidden'), 2600);
}

function refreshNodeValidationPanel() {
    const req = getRequiredNodesForPlan(forgeState.chassis, forgeState.wingsAsArms);
    document.getElementById('nodeMatrixList').innerHTML = req.map(k => {
        const ok = Boolean(nodeRefs[k]);
        return `<div class="flex items-center justify-between px-2 py-1 rounded ${ok ? 'bg-emerald-950/40 text-emerald-300' : 'bg-red-950/50 text-red-300'}">
            <span><code>${k}</code></span><span>${ok ? '✅ BOUND' : '⚠ MISSING'}</span>
        </div>`;
    }).join('');
}

function bindExternalScene(raw) {
    forgeState.isExternalMode = true; forgeState.externalRawScene = raw;
    scene.remove(activeRoot); activeRoot = raw; scene.add(activeRoot);
    const allNames = [];
    activeRoot.traverse(o => { if (o.name) allNames.push(o.name); });
    const bound = bindExternalGlbToChassis(activeRoot, { chassis: forgeState.chassis, wingsAsArms: forgeState.wingsAsArms, nodeMap: forgeState.nodeMap });
    nodeRefs = bound.nodeRefs;
    finalizeAndNormalizeRoot(activeRoot);
    document.getElementById('btnAutoFixGlb').disabled = false;

    document.getElementById('nodeMapWrap').classList.remove('hidden');
    const req = getRequiredNodesForPlan(forgeState.chassis, forgeState.wingsAsArms);
    document.getElementById('nodeMapSelectors').innerHTML = req.map(k => `
        <div><label class="text-zinc-400">${k}</label>
        <select data-req="${k}" class="nodemap-sel w-full">${['', ...allNames].map(n => `<option value="${n}" ${(forgeState.nodeMap[k] || k) === n ? 'selected' : ''}>${n || '(none)'}</option>`).join('')}</select></div>
    `).join('');
}
function syncControlsFromState() {
    document.querySelectorAll('.chassis-btn').forEach(b => b.classList.toggle('active', b.dataset.chassis === forgeState.chassis));
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.toggle('active', b.dataset.preset === forgeState.presetId));
    document.getElementById('lblWingsAsArms').classList.toggle('hidden', forgeState.chassis !== 'DRAGON');
    document.getElementById('chkWingsAsArms').checked = forgeState.wingsAsArms;
    document.getElementById('inpModelName').value = forgeState.modelName;
    document.getElementById('inpManifestScale').value = forgeState.manifestScale;
    document.getElementById('selHead').value = forgeState.head;
    document.getElementById('selTorso').value = forgeState.torso;
    document.getElementById('selShoulders').value = forgeState.shoulders;
    document.getElementById('selArms').value = forgeState.arms;
    document.getElementById('selLegs').value = forgeState.legs;
}

function initUI() {
    const presetGrid = document.getElementById('presetGrid');
    presetGrid.innerHTML = PRESETS.map(p => `
        <button data-preset="${p.id}" class="preset-btn forge-btn text-left truncate ${p.id === forgeState.presetId ? 'active' : ''}">
            <span class="text-amber-300">${p.chassis[0]}:</span> ${p.label}
        </button>
    `).join('');

    presetGrid.querySelectorAll('.preset-btn').forEach(btn => btn.addEventListener('click', () => {
        const p = PRESETS.find(x => x.id === btn.dataset.preset);
        if (!p) return;
        forgeState.isExternalMode = false; forgeState.customInflatedGroup = null;
        forgeState.presetId = p.id; forgeState.modelName = `${p.id}_v1`;
        forgeState.chassis = p.chassis; forgeState.wingsAsArms = Boolean(p.wingsAsArms);
        forgeState.head = p.head; forgeState.torso = p.torso; forgeState.shoulders = p.shoulders;
        forgeState.arms = p.arms; forgeState.legs = p.legs;
        forgeState.colors = { ...p.colors }; forgeState.manifestScale = p.scale || 1.0;
        syncControlsFromState(); regenPixelAtlas(); rebuildActiveAsset();
        showToast(`LOADED ${p.label.toUpperCase()}`);
    }));

    document.querySelectorAll('.chassis-btn').forEach(btn => btn.addEventListener('click', () => {
        forgeState.isExternalMode = false; forgeState.customInflatedGroup = null;
        forgeState.chassis = btn.dataset.chassis;
        syncControlsFromState(); rebuildActiveAsset();
    }));
    document.getElementById('chkWingsAsArms').addEventListener('change', (e) => { forgeState.wingsAsArms = e.target.checked; rebuildActiveAsset(); });

    document.querySelectorAll('.tab-pill').forEach(tab => tab.addEventListener('click', () => {
        document.querySelectorAll('.tab-pill').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
        tab.classList.add('active');
        document.getElementById('tab-' + tab.dataset.tab).classList.remove('hidden');
    }));

    document.querySelectorAll('.anim-btn').forEach(b => b.addEventListener('click', () => {
        document.querySelectorAll('.anim-btn').forEach(x => x.classList.remove('active'));
        b.classList.add('active'); forgeState.animMode = b.dataset.anim;
    }));
    document.getElementById('selTestWeapon').addEventListener('change', (e) => { forgeState.testWeapon = e.target.value; attachTestWeapon(); });
    document.getElementById('btnToggleDither').addEventListener('click', () => {
        forgeState.ditherOn = true; forgeState.uhd4kOn = false;
        document.getElementById('btnToggleDither').classList.add('active');
        document.getElementById('btnToggle4K').classList.remove('active');
    });
    document.getElementById('btnToggle4K').addEventListener('click', () => {
        forgeState.ditherOn = false; forgeState.uhd4kOn = true;
        document.getElementById('btnToggle4K').classList.add('active');
        document.getElementById('btnToggleDither').classList.remove('active');
    });
    document.getElementById('btnToggleWire').addEventListener('click', (e) => { forgeState.wireframeOn = !forgeState.wireframeOn; e.target.classList.toggle('active'); rebuildActiveAsset(); });
    document.getElementById('btnTogglePivots').addEventListener('click', (e) => { forgeState.pivotsOn = !forgeState.pivotsOn; e.target.classList.toggle('active'); rebuildPivotHelpers(); });
    document.getElementById('btnResetCam').addEventListener('click', () => { camera.position.set(2.3, 1.8, 3.6); orbit.target.set(0, 1.0, 0); orbit.update(); });
    ['selHead', 'selTorso', 'selShoulders', 'selArms', 'selLegs'].forEach(id => document.getElementById(id).addEventListener('change', () => {
        forgeState.customInflatedGroup = null;
        forgeState.head = document.getElementById('selHead').value; forgeState.torso = document.getElementById('selTorso').value;
        forgeState.shoulders = document.getElementById('selShoulders').value; forgeState.arms = document.getElementById('selArms').value;
        forgeState.legs = document.getElementById('selLegs').value; rebuildActiveAsset();
    }));
    document.getElementById('inpModelName').addEventListener('input', (e) => { forgeState.modelName = e.target.value; refreshManifestOutputs(); });
    document.getElementById('inpManifestScale').addEventListener('input', (e) => { forgeState.manifestScale = Number(e.target.value || 1); refreshManifestOutputs(); });
    document.getElementById('selPolyTier').addEventListener('change', (e) => { forgeState.polySegs = Number(e.target.value); rebuildActiveAsset(); });
    document.getElementById('chkLockHeight').addEventListener('change', (e) => { forgeState.lockHeight = e.target.checked; rebuildActiveAsset(); });
    document.getElementById('rngBulk').addEventListener('input', (e) => { forgeState.bulk = Number(e.target.value); rebuildActiveAsset(); });
    document.getElementById('rngShoulder').addEventListener('input', (e) => { forgeState.shoulderScale = Number(e.target.value); rebuildActiveAsset(); });
    document.getElementById('rngHead').addEventListener('input', (e) => { forgeState.headScale = Number(e.target.value); rebuildActiveAsset(); });

    // Palette Swatches & 64x64 Pixel Painter
    document.getElementById('btnModeVertex').addEventListener('click', () => {
        forgeState.paintMode = 'VERTEX';
        document.getElementById('btnModeVertex').classList.add('active');
        document.getElementById('btnModeTex64').classList.remove('active');
        rebuildActiveAsset();
    });
    document.getElementById('btnModeTex64').addEventListener('click', () => {
        forgeState.paintMode = 'TEXTURE64';
        document.getElementById('btnModeTex64').classList.add('active');
        document.getElementById('btnModeVertex').classList.remove('active');
        rebuildActiveAsset();
    });
    document.getElementById('chkVertexAO').addEventListener('change', (e) => { forgeState.vertexAO = e.target.checked; rebuildActiveAsset(); });
    document.querySelectorAll('.chan-btn').forEach(b => b.addEventListener('click', () => {
        document.querySelectorAll('.chan-btn').forEach(x => x.classList.remove('active'));
        b.classList.add('active'); forgeState.activeChannel = b.dataset.chan;
    }));
    const swatchWrap = document.getElementById('paletteSwatches');
    swatchWrap.innerHTML = PALETTE_SWATCH_LIST.map(s => `<button title="${s.name}" data-hex="${s.hex}" data-css="${s.css}" class="swatch-btn h-7 rounded border border-zinc-800 cursor-pointer" style="background:${s.css};"></button>`).join('');
    swatchWrap.querySelectorAll('.swatch-btn').forEach(b => b.addEventListener('click', () => {
        const hex = Number(b.dataset.hex);
        forgeState.colors[forgeState.activeChannel] = hex;
        forgeState.activeBrushHex = b.dataset.css;
        document.getElementById('lblBrushHex').textContent = b.dataset.css;
        regenPixelAtlas(); rebuildActiveAsset();
    }));
    document.getElementById('btnRegenAtlas').addEventListener('click', () => { regenPixelAtlas(); showToast('64x64 ATLAS RE-STAMPED'); });
    document.getElementById('selBrushSize').addEventListener('change', (e) => { forgeState.brushSize = Number(e.target.value); });

    let isPainting = false;
    const paintAt = (ev) => {
        const r = paintCanvas.getBoundingClientRect();
        const x = Math.floor(((ev.clientX - r.left) / r.width) * 64);
        const y = Math.floor(((ev.clientY - r.top) / r.height) * 64);
        paintCtx.fillStyle = forgeState.activeBrushHex;
        paintCtx.fillRect(x, y, forgeState.brushSize, forgeState.brushSize);
        atlasTexture.needsUpdate = true;
    };
    paintCanvas.addEventListener('pointerdown', (e) => { isPainting = true; paintAt(e); });
    paintCanvas.addEventListener('pointermove', (e) => { if (isPainting) paintAt(e); });
    window.addEventListener('pointerup', () => { isPainting = false; });

    // Image -> 64-Bit .GLB Listeners
    document.getElementById('inpRefImage').addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const img = new Image();
        img.onload = () => { processLoadedImage(img); showToast('IMAGE QUANTIZED TO 64x64'); };
        img.src = URL.createObjectURL(f);
    });
    document.getElementById('rngBgTol').addEventListener('input', () => { if (loadedRefImage) processLoadedImage(loadedRefImage); });
    document.getElementById('btnRunImgTo3D').addEventListener('click', () => {
        if (!loadedRefImage) return showToast('UPLOAD AN IMAGE FIRST');
        const mode = document.getElementById('selImgMode').value;
        forgeState.isExternalMode = false;
        if (mode === 'TRANSFER') {
            applyPaletteAndProportionTransfer();
            forgeState.paintMode = 'TEXTURE64';
            document.getElementById('btnModeTex64').classList.add('active');
            document.getElementById('btnModeVertex').classList.remove('active');
            syncControlsFromState(); rebuildActiveAsset();
            showToast('TRANSFERRED TO 360° RIG');
        } else {
            const grp = buildInflatedGroupFromCanvas(mode === 'INFLATE_RIG');
            if (!grp) return showToast('NO OPAQUE SILHOUETTE FOUND');
            forgeState.customInflatedGroup = grp;
            syncControlsFromState(); rebuildActiveAsset();
            showToast(mode === 'INFLATE_RIG' ? 'INFLATED + AUTO-SLICED RIG' : 'INFLATED STATIC 3D PROP');
        }
    });

    // External .GLB Validator & Auto-Fixer
    document.getElementById('inpExternalGlb').addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        f.arrayBuffer().then(buf => {
            new GLTFLoader().parse(buf, '', (gltf) => {
                bindExternalScene(gltf.scene);
                showToast('EXTERNAL .GLB LOADED');
            }, (err) => showToast('GLB PARSE ERR: ' + err));
        });
    });
    document.getElementById('btnAutoFixGlb').addEventListener('click', () => {
        if (!forgeState.isExternalMode) return;
        activeRoot.traverse(o => {
            if (o.isMesh) {
                o.castShadow = true; o.receiveShadow = true;
                if (o.material) {
                    o.material.flatShading = true;
                    if (o.material.map) { o.material.map.magFilter = THREE.NearestFilter; o.material.map.minFilter = THREE.NearestFilter; o.material.map.needsUpdate = true; }
                    o.material.needsUpdate = true;
                }
            }
        });
        finalizeAndNormalizeRoot(activeRoot);
        showToast('AUTO-FIXED NORMALS, FILTER & PIVOT');
    });
    document.getElementById('btnReturnProc').addEventListener('click', () => {
        forgeState.isExternalMode = false; forgeState.customInflatedGroup = null;
        document.getElementById('nodeMapWrap').classList.add('hidden');
        document.getElementById('btnAutoFixGlb').disabled = true;
        rebuildActiveAsset();
    });
    document.getElementById('btnApplyNodeMap').addEventListener('click', () => {
        document.querySelectorAll('.nodemap-sel').forEach(s => { if (s.value) forgeState.nodeMap[s.dataset.req] = s.value; });
        if (forgeState.externalRawScene) bindExternalScene(forgeState.externalRawScene);
    });

    // Export Buttons
    document.getElementById('btnExportGlb').addEventListener('click', exportCleanGlb);
    document.getElementById('btnCopyManifest').addEventListener('click', () => {
        navigator.clipboard?.writeText(document.getElementById('outManifestJson').textContent);
        showToast('COPIED MANIFEST JSON');
    });
    document.getElementById('btnCopyBlender').addEventListener('click', () => {
        navigator.clipboard?.writeText(document.getElementById('outBlenderPy').textContent);
        showToast('COPIED BLENDER .PY');
    });

    // Meshy Drag-and-Drop Asset Forge + IndexedDB Persistence
    const slotSel = document.getElementById('selMeshySlot');
    const bloodSel = document.getElementById('selMeshyBloodline');
    const dropZone = document.getElementById('meshyDropZone');
    const saveBtn = document.getElementById('btnMeshySaveSlot');
    const statusEl = document.getElementById('meshySlotStatus');
    let meshyRotDeg = 0, meshyScale = 1.0, lastGlbBuf = null, lastGlbFile = '', activeMeshyBind = null;

    if (slotSel && typeof ASSET_MANIFEST !== 'undefined') {
        slotSel.innerHTML = Object.values(ASSET_MANIFEST).map(s => `<option value="${s.id}">${s.label} (${s.chassis})</option>`).join('');
        bloodSel.innerHTML = Object.values(BLOODLINE_TINTS).map(b => `<option value="${b.id}">${b.name}</option>`).join('');

        const previewMeshyBuffer = (buf, fileName = 'meshy.glb') => {
            lastGlbBuf = buf; lastGlbFile = fileName;
            saveBtn.disabled = false;
            new GLTFLoader().parse(buf.slice(0), '', (gltf) => {
                const slot = ASSET_MANIFEST[slotSel.value] || { chassis: 'DRAGON', defaultScale: 1.0 };
                const tint = BLOODLINE_TINTS[bloodSel.value] || BLOODLINE_TINTS.PALE_ASH;
                const titanStage = document.getElementById('chkMeshyTitanGlow').checked ? 7 : 1;
                scene.remove(activeRoot);
                activeMeshyBind = RigController.bindMeshyGlb(THREE, gltf, {
                    chassis: slot.chassis, scale: meshyScale, rotationYDeg: meshyRotDeg,
                    bloodlineTint: tint, titanStage
                });
                activeRoot = activeMeshyBind.root;
                scene.add(activeRoot);
                forgeState.isExternalMode = true;
                window.__activeMeshyBind = activeMeshyBind;
                statusEl.textContent = `Loaded ${fileName} • ${activeMeshyBind.hasSkeletalClips ? `${activeMeshyBind.clips.length} Anim Clips` : 'Static GPU Vertex Shader Active'}`;
                showToast(`MESHY .GLB BOUND TO ${slotSel.value.toUpperCase()}`);
            }, (err) => showToast('GLB ERR: ' + err));
        };

        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.style.borderColor = '#ffbe3c'; });
        dropZone.addEventListener('dragleave', () => { dropZone.style.borderColor = ''; });
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault(); dropZone.style.borderColor = '';
            const f = e.dataTransfer?.files?.[0];
            if (f) f.arrayBuffer().then(buf => previewMeshyBuffer(buf, f.name));
        });
        dropZone.addEventListener('click', () => document.getElementById('inpExternalGlb').click());
        document.getElementById('inpExternalGlb').addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) f.arrayBuffer().then(buf => { lastGlbBuf = buf; lastGlbFile = f.name; saveBtn.disabled = false; });
        });
        document.getElementById('btnMeshyRot90').addEventListener('click', () => {
            meshyRotDeg = (meshyRotDeg + 90) % 360;
            document.getElementById('lblMeshyRot').textContent = `${meshyRotDeg}°`;
            if (lastGlbBuf) previewMeshyBuffer(lastGlbBuf, lastGlbFile);
        });
        document.getElementById('rngMeshyScale').addEventListener('input', (e) => {
            meshyScale = Number(e.target.value);
            document.getElementById('lblMeshyScale').textContent = meshyScale.toFixed(2);
            if (lastGlbBuf) previewMeshyBuffer(lastGlbBuf, lastGlbFile);
        });
        bloodSel.addEventListener('change', () => { if (lastGlbBuf) previewMeshyBuffer(lastGlbBuf, lastGlbFile); });
        document.getElementById('chkMeshyTitanGlow').addEventListener('change', () => { if (lastGlbBuf) previewMeshyBuffer(lastGlbBuf, lastGlbFile); });
        saveBtn.addEventListener('click', async () => {
            if (!lastGlbBuf) return;
            await AssetRegistry.saveGlbOverride(slotSel.value, lastGlbBuf, {
                rotationYDeg: meshyRotDeg, scale: meshyScale, bloodline: bloodSel.value,
                titanStage: document.getElementById('chkMeshyTitanGlow').checked ? 7 : 1,
                fileName: lastGlbFile
            });
            statusEl.textContent = `SAVED TO INDEXEDDB: ${slotSel.value} (${lastGlbFile})`;
            showToast(`SAVED ${slotSel.value.toUpperCase()} TO INDEXEDDB!`);
        });
        document.getElementById('btnMeshyClearSlot').addEventListener('click', async () => {
            await AssetRegistry.deleteGlbOverride(slotSel.value);
            statusEl.textContent = `Cleared IndexedDB slot ${slotSel.value} -> Procedural Fallback active.`;
            showToast(`CLEARED ${slotSel.value.toUpperCase()}`);
        });
    }
}

// Viewport Resize & 60fps Render Loop
let lastW = 0, lastH = 0, prevT = performance.now();
function renderLoop(now) {
    requestAnimationFrame(renderLoop);
    const dt = Math.min(0.05, (now - prevT) / 1000);
    prevT = now;
    forgeState.time += dt;

    const w = viewportWrap.clientWidth || 640, h = viewportWrap.clientHeight || 360;
    if (w !== lastW || h !== lastH) {
        lastW = w; lastH = h;
        camera.aspect = w / h; camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }

    animateChassis(nodeRefs, restTransforms, forgeState.animMode, forgeState.time, forgeState.chassis, { wingsAsArms: forgeState.wingsAsArms });
    if (window.__activeMeshyBind) {
        if (window.__activeMeshyBind.mixer) window.__activeMeshyBind.mixer.update(dt);
        if (window.__activeMeshyBind.creatureUniforms) window.__activeMeshyBind.creatureUniforms.uTime.value = forgeState.time;
    }
    orbit.update();

    if (forgeState.uhd4kOn) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
    } else {
        renderer.setPixelRatio(1);
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.setRenderTarget(rtLow);
        renderer.render(scene, camera);
        postMat.uniforms.uDither.value = forgeState.ditherOn ? 1.0 : 0.0;
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
    }
}

initUI();
syncControlsFromState();
rebuildActiveAsset();
requestAnimationFrame(renderLoop);
