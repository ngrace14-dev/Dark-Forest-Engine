# Dark Forest Engine — Local Heavy Asset Cache (`assets-local/`)

This directory holds heavy binary 3D models (`.glb`, `.gltf`, `.fbx`, >100 MB / 500 MB+ raw meshes, textures) **outside of Git tracking** so GitHub pushes stay fast and clean while keeping all assets inside one local project root for **Steamworks Depot** and **Console SDK** packaging.

## Folder Layout
- `assets-local/models/` — Character, Dragon, Creature, and Actor `.glb` models matching `ASSET_MANIFEST` & `ACTOR_CATEGORY_FRAME_MANIFEST` slot IDs (e.g. `dragon_western.glb`, `seeker_player.glb`, `actor_cat_villager.glb`).
- `assets-local/env/` — AAA Environment `.glb` props matching `AAA_ENV_MANIFEST` slot IDs (e.g. `TRN_WAT_01.glb`, `GEO_CLF_01.glb`).
- `assets-local/raw/` — Uncompressed >500 MB source `.glb` / `.fbx` / `.blend` exports prior to Draco/meshopt cooking for Steam & Consoles.

## Runtime & Packaging Commands
- **Scan local assets, check Git safety (>95 MB guard) & build `assets-local/manifest.local.json`:**
  ```bash
  node tools/pack_local_assets.mjs
  ```
- **Sync shared render core & rebuild flagship monolith:**
  ```bash
  node tools/sync_mobile_render_core.mjs
  node monoliths/build_monolith.mjs
  ```

> **Backup Notice:** Files inside `assets-local/` are intentionally ignored by `.gitignore` and are **not** uploaded to GitHub. Back up this folder separately (external drive / S3 / R2 / Steam Depot).
