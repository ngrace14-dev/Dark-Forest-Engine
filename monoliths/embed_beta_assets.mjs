// Packs GLB models into the built beta so players get them without the Lab.
// Usage: node monoliths/embed_beta_assets.mjs <folder of <slotId>.glb files>
import fs from 'node:fs';
import path from 'node:path';

function pack(file) {
    // Textures become data: links, which also load in locked-down previews.
    const d = fs.readFileSync(file);
    const n = d.readUInt32LE(12);
    const json = JSON.parse(d.subarray(20, 20 + n).toString('utf8'));
    const bin = d.subarray(28 + n);
    for (const im of json.images || []) {
        if (im.bufferView === undefined) continue;
        const v = json.bufferViews[im.bufferView];
        const o = v.byteOffset || 0;
        im.uri = `data:${im.mimeType};base64,${bin.subarray(o, o + v.byteLength).toString('base64')}`;
        delete im.bufferView;
        delete im.mimeType;
        v.byteOffset = 0;
        v.byteLength = 4;
    }
    const parts = [];
    let len = 0;
    for (const v of json.bufferViews) {
        const o = v.byteOffset || 0;
        const chunk = bin.subarray(o, o + v.byteLength);
        const pad = Buffer.alloc((4 - (chunk.length % 4)) % 4);
        v.byteOffset = len;
        parts.push(chunk, pad);
        len += chunk.length + pad.length;
    }
    json.buffers[0].byteLength = len;
    let js = Buffer.from(JSON.stringify(json));
    js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
    const head = Buffer.alloc(20);
    [0x46546c67, 2, 28 + js.length + len, js.length, 0x4e4f534a].forEach((x, i) => head.writeUInt32LE(x, i * 4));
    const binHead = Buffer.alloc(8);
    binHead.writeUInt32LE(len, 0);
    binHead.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([head, js, binHead, ...parts]).toString('base64');
}

const dir = process.argv[2];
const out = path.join(path.dirname(new URL(import.meta.url).pathname), 'exports', 'beta_monolith.html');
const assets = {};
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb'))) assets[f.slice(0, -4)] = pack(path.join(dir, f));
// Flat textures the game asks for by their original file name.
const textures = {};
for (const [name, file] of [['Meshy_AI_High Detail Seamless Runic Highway.png', 'runic_highway_seamless.jpg'],
    ...['litter', 'moss', 'fern', 'soil'].map((k) => [`forest_floor_${k}`, `forest_floor_${k}.jpg`]),
    ...['wall', 'roof', 'rock'].map((k) => [`castle_${k}`, `castle_${k}.jpg`]),
    ['hill_scrub', 'hill_scrub.jpg'], ['hill_track', 'hill_track.jpg']]) {
    const data = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'textures', file));
    textures[name] = `data:image/jpeg;base64,${data.toString('base64')}`;
}
const tag = `<script id="dfe-assets">self.createImageBitmap=undefined;window.DFE_EMBEDDED_ASSETS=${JSON.stringify(assets)};window.DFE_EMBEDDED_TEXTURES=${JSON.stringify(textures)};</script>`;
const html = fs.readFileSync(out, 'utf8').replace(/<script id="dfe-assets">[\s\S]*?<\/script>/, '');
fs.writeFileSync(out, html.replace(/<head[^>]*>/, (m) => m + tag));
console.log(Object.keys(assets).join(', '), (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
