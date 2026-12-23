#!/usr/bin/env node
// ============================================================================
// Dark Forest Engine — Local Heavy Asset Cache Scanner & Steam/Console Packager
// File: tools/pack_local_assets.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { AssetRegistry, ASSET_MANIFEST, AAA_ENV_MANIFEST, ACTOR_CATEGORY_FRAME_MANIFEST, CAPITAL_BUILDING_MANIFEST } from '../src/core/asset_registry.js';

const ROOT = process.cwd();
const LOCAL_ROOT = path.resolve(ROOT, 'assets-local');
const SUBDIRS = ['models', 'env', 'raw'];
const LARGE_BYTE_LIMIT = 95 * 1024 * 1024; // 95 MiB safety threshold below GitHub's 100 MiB hard block

for (const sub of SUBDIRS) {
    fs.mkdirSync(path.join(LOCAL_ROOT, sub), { recursive: true });
}

function walkFiles(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walkFiles(full, out);
        else if (ent.isFile() && ent.name !== 'README.md' && ent.name !== 'manifest.local.json') out.push(full);
    }
    return out;
}

const localFiles = walkFiles(LOCAL_ROOT).map((abs) => {
    const stat = fs.statSync(abs);
    const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
    const ext = path.extname(abs).toLowerCase();
    const id = path.basename(abs, ext);
    return { id, relPath: rel, ext, bytes: stat.size, sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)) };
});

const allSlots = { ...ASSET_MANIFEST, ...AAA_ENV_MANIFEST, ...ACTOR_CATEGORY_FRAME_MANIFEST, ...CAPITAL_BUILDING_MANIFEST };
const slotStatus = {};
for (const slotId of Object.keys(allSlots)) {
    const resolved = await AssetRegistry.resolveAssetSource(slotId);
    slotStatus[slotId] = {
        sourceType: resolved.sourceType,
        url: resolved.url || null
    };
}

let trackedLargeFiles = [];
try {
    const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
    for (const rel of tracked) {
        const abs = path.join(ROOT, rel);
        if (fs.existsSync(abs)) {
            const st = fs.statSync(abs);
            if (st.size >= LARGE_BYTE_LIMIT || /\.(glb|gltf|fbx)$/i.test(rel)) {
                trackedLargeFiles.push({ relPath: rel, sizeMB: Number((st.size / (1024 * 1024)).toFixed(2)) });
            }
        }
    }
} catch (_e) {}

const manifest = {
    protocol: 'DFE-LOCAL-ASSET-CACHE-1.0',
    generatedAt: new Date().toISOString(),
    localRoot: 'assets-local',
    subdirs: SUBDIRS,
    totalLocalFiles: localFiles.length,
    totalLocalMB: Number(localFiles.reduce((acc, f) => acc + f.sizeMB, 0).toFixed(2)),
    files: localFiles,
    slotCoverage: {
        totalRegisteredSlots: Object.keys(allSlots).length,
        localFilesystemMatched: Object.values(slotStatus).filter(s => s.sourceType === 'LOCAL_FILESYSTEM').length
    },
    gitSafety: {
        largeOrBinaryTrackedCount: trackedLargeFiles.length,
        flaggedFiles: trackedLargeFiles
    }
};

fs.writeFileSync(path.join(LOCAL_ROOT, 'manifest.local.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`Local Asset Cache ready: ${LOCAL_ROOT}`);
console.log(`  - Subdirs ensured: ${SUBDIRS.map(s => `assets-local/${s}/`).join(', ')}`);
console.log(`  - Local files indexed: ${manifest.totalLocalFiles} (${manifest.totalLocalMB} MB)`);
console.log(`  - Registered slots matched on disk: ${manifest.slotCoverage.localFilesystemMatched}/${manifest.slotCoverage.totalRegisteredSlots}`);
console.log(`  - Git large/binary tracked files (>95MB or .glb/.gltf/.fbx): ${trackedLargeFiles.length}`);
if (trackedLargeFiles.length > 0) {
    console.warn('  [WARN] Tracked large/binary files found:', trackedLargeFiles);
}
