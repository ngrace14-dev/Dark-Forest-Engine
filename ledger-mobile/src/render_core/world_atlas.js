import * as THREE from 'three';

/**
 * Generates a 256x64 nearest-neighbor horizontal strip of four 64x64 pixel-art materials:
 * Tile 0: Forest Loam / Mire Moss
 * Tile 1: Rutted Aethelgard Street Cobbles
 * Tile 2: Brutalist Basalt / Citadel Wall Masonry
 * Tile 3: Obsidian Trim / Anchor Iron
 */
export function createWorldPixelAtlas() {
    const tileSize = 64;
    const canvas = document.createElement('canvas');
    canvas.width = tileSize * 4;
    canvas.height = tileSize;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // Deterministic LCG so textures match across monolith reloads
    let seed = 18000;
    const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };

    // --- Tile 0: Dark Forest Loam & Silt (x: 0..63) ---
    ctx.fillStyle = '#242b22';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rand() > 0.5 ? '#1b211a' : '#2f382c';
        ctx.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 2, 2);
    }

    // --- Tile 1: Rutted Street Cobbles (x: 64..127) ---
    const ox1 = 64;
    ctx.fillStyle = '#3b332b';
    ctx.fillRect(ox1, 0, 64, 64);
    for (let row = 0; row < 8; row++) {
        const y = row * 8;
        const shift = (row % 2) * 5;
        ctx.fillStyle = '#26201b';
        ctx.fillRect(ox1, y, 64, 1); // Mortar line
        for (let col = 0; col < 6; col++) {
            const bx = (col * 11 + shift) % 64;
            ctx.fillStyle = rand() > 0.45 ? '#4a4036' : '#352e27';
            ctx.fillRect(ox1 + bx, y + 1, Math.min(9, 64 - bx), 6);
            ctx.fillStyle = '#26201b';
            ctx.fillRect(ox1 + bx, y + 1, 1, 6);
        }
    }

    // --- Tile 2: Obsidian Citadel / Basalt Masonry (x: 128..191) ---
    const ox2 = 128;
    ctx.fillStyle = '#383d47';
    ctx.fillRect(ox2, 0, 64, 64);
    for (let row = 0; row < 4; row++) {
        const y = row * 16;
        const shift = (row % 2) * 16;
        ctx.fillStyle = '#1f232a';
        ctx.fillRect(ox2, y, 64, 2);
        for (let col = 0; col < 2; col++) {
            const bx = (col * 32 + shift) % 64;
            ctx.fillStyle = rand() > 0.5 ? '#434956' : '#323741';
            ctx.fillRect(ox2 + bx + 2, y + 2, Math.min(28, 62 - bx), 13);
            ctx.fillStyle = '#505766';
            ctx.fillRect(ox2 + bx + 2, y + 2, Math.min(28, 62 - bx), 1); // Top bevel highlight
            ctx.fillStyle = '#1f232a';
            ctx.fillRect(ox2 + bx, y, 2, 16);
        }
    }

    // --- Tile 3: Brutalist Obsidian Monolith Slab (x: 192..255) ---
    const ox3 = 192;
    ctx.fillStyle = '#1d2028';
    ctx.fillRect(ox3, 0, 64, 64);
    ctx.fillStyle = '#2a2f3b';
    ctx.fillRect(ox3 + 2, 2, 60, 60);
    ctx.fillStyle = '#14161c';
    ctx.fillRect(ox3 + 31, 0, 2, 64);
    for (let y = 8; y < 64; y += 16) {
        ctx.fillStyle = '#3d4557';
        ctx.fillRect(ox3 + 6, y, 20, 1);
        ctx.fillRect(ox3 + 38, y, 20, 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}
