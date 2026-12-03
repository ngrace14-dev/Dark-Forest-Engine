# Dark Forest Engine — Isolated Living Renderer (`src/render_core/`)

Isolated, upgradeable 8-bit rendering module shared across:
1. **Desktop & Mobile (`src/` & `ledger-mobile/`)** via ES module imports in `commander_ui.js`.
2. **Standalone Offline HTML5 Monoliths (`monoliths/`)** via automatic inlining in `monoliths/build_monolith.mjs`.

## Modules
- `palette_manager.js` — Canonical Dark-Gothic 8-bit NES palette (`PAL`), zone themes, and CRT/lighting presets.
- `sprite_cache.js` — Procedural pixel-matrix `HTMLCanvasElement` sprite cache (`makePixelSprite`) + memoized crisp-pixel drawing helpers.
- `render_hooks.js` — Pluggable lifecycle hook registry (`pre-terrain`, `post-terrain`, `post-entities`, `post-render`) so new visual effects (CRT scanlines, Shift vignette, weather embers, bloom) can be added in one place and inherited everywhere.
- `canvas_renderer.js` — High-performance `imageSmoothingEnabled = false` Canvas 2D renderer powering both the Mobile Overworld/Tactical Canvas and standalone 8-bit monoliths.
- `index.js` — Barrel export (`RendererCore`, `RenderHooks`, `PaletteManager`, `SpriteCache`).
