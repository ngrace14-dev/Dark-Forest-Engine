# Dark Forest Engine — March Steam Beta Launch Tracker

> **Target Milestone:** **March Steam Beta Launch** (Public Steam Beta Playtest of `beta_monolith` Flagship)
> **Active Flagship:** `monoliths/exports/beta_monolith.html` (`118,241` lines, `17` modules) + Standalone `🛠️ ASSET & RIG EDITOR` (`kinematics_lab.html`)

---

## 0. Foundation Already Shipped & Verified (Baseline)
- [x] **Core Simulation & Lore Parity (Phases 1–3.4):** 19 Noble Houses, 20 Chained Settlements (+ concealed #21 *Epitaph*), 130+ Tag-Collision Grammar of Chaos, 56-Skill Matrix, Rúnakefli Split-Tallies, 11 Folk Poems + 5-Stage Semantic Decay, Broken Reality Physics (Hydrology, Geometer, Material Permutation, Phase-Shift Breaches, Weibull Void), Kenshi KO/Carry/Cage Kidnap & Trade Windows.
- [x] **3-Zone Procedural World & Cyrodiil Settlements:** Domain-warped FBM/ridged 3-biome terrain (`DARK_FOREST`, `MOUNTAIN_RING`, `ENDLESS_DUNES`), Great Lake Basin, 20 Cyrodiil radial-wheel walled towns (`1,491` Capital buildings in `29` draw calls), wall-to-wall wet cobblestones, ashlar flagstone sidewalks, 19-segment King's Chain Highway, and 24-hour Radiant-AI townsfolk + watch patrols.
- [x] **Kinematics, Creature Rigs & Asset Pipeline:** 2-bone IK humanoid rig, Kenshi limb loss & prosthetics, quadruped rigs (`wolf`, `horse`, `winged_griffin`), `winged_valkyrie` + Flight Mode (`G`), `.GLB` skeletal retargeter (biped/quadruped/winged), and Standalone **Asset & Rig Editor** (`#btn-rig-editor`) with **🚀 Push to Engine** IndexedDB sync.
- [x] **AAA Environment Phase 1 (Shaders & Manifest):** `aaa_environment_manifest.json` (8 `TRN_MAT_01`–`08` layers + 72 prebaked slots), `EnvMasterShaders` (`ORM` generator, `TRN_WAT_01` Blackwater Bog shader, `R/G/B/A` vertex-paint shader, hierarchical wind + player capsule bend).

---

## 1. Stream A — Incoming Major Update (Complete & Verified)
- [x] **Combat Polish Update — Buffered 3-Hit Chained Sword Combo & Additive Crescent Slash Trail (`bridge.js`, `kinematics_lab`, `beta_monolith`):**
  - Added **3-Hit Input-Buffered Sword Chain (`sword_chain`: `1/3` Battō Sweep → `2/3_rising_crosscut` `68 DMG` → `3/3_whirlwind_cleave` 360° spin `96 DMG`)** with `combo.step`, `combo.queuedNext` mid-swing input buffering, and `combo.baseYaw` full-body rotation in `KinematicsBridge`.
  - Upgraded `kinematics_lab` Slash Trail Ribbon to **`THREE.AdditiveBlending` + `vertexColors`** (warm amber-gold hilt fading to bright sky-white edge) and live combo-chain prompt labels (`Queued: 2/3 Rising Cut!`, `Chain 3/3 Whirlwind`, `Whirlwind Finisher! (3/3)`). Rebuilt `kinematics_lab.html` (`89,475` lines) & `beta_monolith.html` (`118,495` lines) and verified via `verify_monoliths_render_core.mjs`.
- [x] **Combat Dojo, Mounted Steed, Companion Wolf, Hurdle Vaulting, Parry & Clip/Preset Studio (`kinematics/bridge.js`, `monoliths/kinematics_lab/`, `beta_monolith`):**
  - Added **Mounted Steed Mode** (`setMounted`, `#btn-mount`, rider seated atop Warhorse with stirrup IK), **Companion Dire Wolf Pack AI** (`#btn-companion`, 0.84x wolf trailing player), **One-Handed Hurdle Vaulting** (`triggerVault` over 2 stone barriers), **Parry (`KeyP` / `#btn-parry`)**, **Archetype Combos** (`wolf_lunge`, `horse_stomp`, `griffin_dive`, `valkyrie_gust`), **Reactive Training Dummy + 0.055s Hit-Stop + Camera Shake + Hit Banner (`#hit-banner`)**, **Stop-Compress** deceleration weight absorption, **Raised Temple Terrace + 7-Step Staircase + Sloped Ramp** (`01_lab_scene_and_terrain.js`), and **Calibration Presets (`localStorage`) + Pose/3s 60fps Clip `.JSON` Exporter**. Rebuilt `kinematics_lab.html` (`89,373` lines) & `beta_monolith.html` (`118,410` lines) and verified via `verify_monoliths_render_core.mjs`.

---

## 2. Stream B — AAA Environment & Visual Readiness (Manifest Phases 2–4)
- [ ] **Phase 2 — Biome Core `P0` Prebaked `.GLB` Assets:** Import/bake & verify `GEO_CLF_01`–`02`, `GEO_BLD_01`–`02`, `FLR_TRE_01`–`02`, `FLR_UND_01`–`02`, `STR_STN_01`–`03`, `TRN_SPL_01` (mud ruts), and `TRN_WAT_02` (forest brook).
- [ ] **Phase 2b — V1 Tactical & Void Props Bake (`8` Core Slots):** Bake/import `def_stake_barricade`, `def_punji_trap`, `prop_evidence_cache`, `prop_shackles`, `flora_void_spore_tree`, `flora_void_dune_cactus`, `vfx_rift_portal`, and `vfx_impact_debris`.
- [ ] **Phase 3 — Architectural & Folklore Dressing (`P1`):** Ruined crypts (`STR_CRP_01`–`05`), timber cabins/palisades (`STR_TMB_01`–`04`), bog boardwalks/bridges (`STR_TRV_01`–`04`), wayshrines/gibbets/ward stones (`STR_FLK_01`–`06`), and storytelling clutter kits (`PRP_CMP_01`, `PRP_WGN_01`, `PRP_REM_01`, `PRP_SIG_01`).
- [ ] **Phase 4 — Decals, 4-Tier HLOD & Overdraw Audit (`P2`):** Deferred scum/ash/mycelium decals (`TRN_DCL_01`–`02`, `FLR_PAR_05`), 4-tier HLOD distance culling, and 60 FPS benchmark pass in a `200m × 200m` vertical slice.

---

## 3. Stream C — "First-Hour" Player Experience & Onboarding
- [ ] **First-Time Player Flow:** Smooth onboarding from Title Screen → Candidate/Origin selection → Capital Citadel Job Board & first expedition without wiki reliance.
- [ ] **Interactive HUD & Action Clarity:** Clear contextual interaction prompts (`[E]` Talk/Gather/Board, `[B]` Observatory, `[M]` Crow's Eye, `[U]` Asset Forge), crisp Shift-countdown & Heat/Infamy warnings, and readable combat/dodge/stamina feedback.
- [ ] **Audio & Atmosphere Polish:** Ambient biome loops (wind/forest/dunes/rain), combat hit/parry/battō SFX, and Shift-wave sound cues.

---

## 4. Stream D — Performance, Stability & Headless Soak Testing
- [ ] **60 FPS Frame-Budget Audit:** Verify instanced draw-call caps (`<= 60` draw calls in Capital), distance culling for 20-settlement NPCs/POIs, and zero GC stutter during chunk transitions.
- [ ] **Bundle & Memory Audit:** Verify `beta_monolith.html` memory footprint, dispose/reuse geometries & textures on Shift/biome rebuilds (`rebuildShiftFlora`), and run 1,000-year headless soak test.
- [ ] **Automated CI Gate:** Keep `verify_monoliths_render_core.mjs`, `verify_proc_gen.mjs`, `test_commander_logic.mjs`, and `verify_beta_monolith_bundle.mjs` 100% green before every build tag.

---

## 5. Stream E — Steam Beta Packaging & Platform Hooks
- [ ] **Desktop Steam Wrapper (Electron / Tauri / NW.js):** Package offline `beta_monolith.html` + prebaked `./assets/` payload into a standalone Windows x64 Steam depot build (zero external CDNs).
- [ ] **Steam Cloud Save Bridge:** Serialize campaign state, Rúnakefli ledger, and player metadata cleanly for Steam Cloud Auto-Cloud sync.
- [ ] **Steam Achievements & Rich Presence:** Map milestone events (Survive First Shift, Expose Bad Deal, Reach Terminus Gate, Herald of the Seed, Defeat Geometer, Shatter/Trinity) to Steamworks achievement hooks.
- [ ] **Steam Input / Gamepad Support:** Verify full controller navigation & remapping alongside WASD/Mouse.
