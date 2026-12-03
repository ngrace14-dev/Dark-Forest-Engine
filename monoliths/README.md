# Dark Forest Engine — Modular HTML5 Monoliths

Isolated workspace for self-contained, offline-first, 8-bit HTML5 offshoot games built on the **Chronicles of Aethelgard / Dark Forest Engine** lore and systems.

## Architecture: Modular Source → Single Offline-First HTML5 Export
- **Source Modules (`monoliths/<game_id>/modules/`):** Small, single-responsibility JS files so edits never require loading an entire monolith into context.
- **HTML/CSS Shell (`monoliths/<game_id>/template.html`):** Zero-CDN, inline-CSS shell containing `<!-- {{MONOLITH_INDEXED_KEY}} -->` and `<!-- {{MONOLITH_MODULES_SCRIPT}} -->` anchors.
- **Index Manifest (`monoliths/<game_id>/monolith.index.json`):** Tracks module summaries, line counts, and compiled line ranges in the exported file.
- **Single-File Export (`monoliths/exports/<game_id>.html`):** Deterministic, 100% offline-first playable `.html` file (`file://`-ready, zero external network/CDN calls) stamped at lines `1–50` with an `[INDEXED_KEY]` table of contents.

## Build & Verify Command
```bash
node monoliths/build_monolith.mjs grand_theft_barrier_fuel
```

The builder:
1. Concatenates ordered modules from `monolith.config.json`.
2. Validates JavaScript syntax headlessly in Node.js (`vm.Script`).
3. Verifies zero external `<script src="http...">` or `<link href="http...">` CDN dependencies.
4. Injects exact `[INDEXED_KEY]` line numbers and SHA-256 checksum into `monoliths/exports/<game_id>.html` and updates `monolith.index.json`.

## Active Monoliths
- `grand_theft_barrier_fuel` — *Dark Forest: Grand Theft Barrier Fuel (Chronicles of Aethelgard)*: 7x7 Zelda-grid + GTA-style Fuel-Convoy Hijacking & Lore RPG proof-of-concept (slated for progressive bridge integration with `src/core/commander_engine.js`).
- `fuel_crisis` — *Dark Forest Survivors: The Fuel Run*: 8-bit Vampire Survivors–style bullet-hell horde + 45s 4-lane King's Chain Highway Fuel Run & Anchor-Stone Aegis Overshield (slated for Volatility breach bridging with `src/core/commander_engine.js`).

- `dark_forest_64` — *Dark Forest 64: Grand Theft Barrier Fuel*: 3D OoT/FFVII polygonal action-crime RPG with bundled offline Three.js r187 and live `[U]` toggle between **64-Bit N64** (`480x270` Bayer Dither + RGB565) and **4K Ultra-HD** (`3840x2160` ACES Filmic, `PCFSoftShadowMap`, max anisotropy, and volumetric HDR bloom via `src/render_core/renderer_4k.js`).

## Title Card Hook (`monoliths/title_scroller.js`)
Running `node monoliths/build_monolith.mjs` automatically updates `monoliths/manifest.json` and `monoliths/monolith_registry.js`. Both `index.html` and `ledger-mobile/index.html` mount a single `🕹️ 8-BIT MONOLITHS (N) ▾` dropdown options scroller onto the existing Dark Forest title card without cluttering it.

