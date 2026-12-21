# Implementation Plan: The Broken Reality (Hydrology, Tectonics, The Geometer & Void-Touched Fractal Decay)

## 1. Objective & Design Mandate
Upgrade the world-generation and systemic simulation engines to treat geological laws as an **"Ideal Blueprint"** and reality as an **"Entropy-Degrading System."** Integrate **The Geometer** as a hidden (`HOST_ONLY`) systemic entity and the **Void-Touched** system as a high-stakes, fractal decay mechanic for operatives.

## 2. Strict Topic Isolation & Sequential Execution Plan

### Phase 1: Orphic Hydrology & Tectonic Invariants (The Blueprint)
- **Files Affected:**
  - `src/epoch_manager.js`
  - `src/systems/dune_drift.js`
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `tools/audit/verify_hydrology_laws.mjs` (New Audit Script)
- **Technical Specification:**
  1. **Ideal Geological Blueprint (`IdealBlueprint`):** Codify the Mountain Ring ($100\text{–}280\text{km}$) as the primary **Orphic Watershed** and the **Great Lake** (250-mile diameter inner basin sink) as the **Primary Sink**.
  2. **Tectonic Lineaments:** Replace purely random mountain placement with directional chains based on deterministic **Tectonic Plate Vectors** (`TECTONIC_PLATE_VECTORS`).
  3. **Dune Siphon-Flow ("Infinity Feed"):** Implement extra-dimensional anomaly siphon sources (`INFINITY_FEED_ANOMALIES`) for Dune river systems, allowing them to flow inward without traditional mountain watersheds.
  4. **Hydrology Auditor (`tools/audit/verify_hydrology_laws.mjs`):** Verify that every inner river maps from a Mountain Ring source to the Great Lake sink, and every Dune river maps from an Infinity Feed siphon anomaly to the Event Horizon Silt-Lock.


### Phase 2: The Geometer (The Systemic Actor)
- **Files Affected:**
  - `src/core/civilization.js`
  - `src/systems/forces.js`
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `src/systems/commander_ui.js` & `ledger-mobile/src/systems/commander_ui.js`
  - `tools/audit/verify_geometer_system.mjs` (New Audit Script)
- **Technical Specification:**
  1. **The Geometer Registry:** Add `THE_GEOMETER` to `ForceCatalog` in `src/core/civilization.js` and `ForceManager` in `src/systems/forces.js`.
  2. **`HOST_ONLY` Visibility Controller:** Implement `HOST_ONLY` visibility filtering in `CommanderEngine` so clients (`isHost === false`) never see the Geometer's dialogue, position, or Void-Touched UI flickering.
  3. **Procedural Collision Integration:** Link the Geometer to `ProceduralCollisionEngine` (*Grammar of Chaos*); he manifests when `GeologicalDissonance` reaches a critical threshold ($\ge 0.65$).
  4. **Narrative Decay & Entropy Acceleration:** Evolve the Geometer's dialogue across 4 dissolution stages as he merges with the landscape. Killing the Geometer triggers an immediate `10x EntropyMultiplier` and wipes `IdealBlueprint`.

### Phase 3: Stochastic Material Permutation (The Corruption)
- **Files Affected:**
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `tools/audit/verify_material_permutation.mjs` (New Audit Script)
- **Technical Specification:**
  1. **Material Registry:** Refactor static material data (Ironbark Wood, Basalt Stone, etc.) into a dynamic registry supporting property permutation.
  2. **Reality Fracture Event:** Implement a `1 in 100,000` (`1e-5`) collision chance that permutes two random material properties (e.g., Tree density vs. Stone hardness).
  3. **Persistence:** Persist corrupted objects and material states in `persistentSectorMapData`.

### Phase 4: Phase-Shift Breaches (Quantum Tunnelling)
- **Files Affected:**
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `tools/audit/verify_phase_shift_breaches.mjs` (New Audit Script)
- **Technical Specification:**
  1. **Breach Hazard:** Implement a `10^-7` per-tick `Phase-Shift Breach` turning breached objects non-solid (`isSolid: false`).
  2. **Reality Eviction Protocol:** Overlapping a breached `isSolid: false` object triggers a random Overworld teleport.
  3. **Corruption Burst:** Teleportation triggers a `5x5` tile `CORRUPTION_ZONE` that permutes local terrain.

### Phase 5: Void-Touched Agents (Fractal Bloom & Decay)
- **Files Affected:**
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `src/systems/commander_ui.js` & `ledger-mobile/src/systems/commander_ui.js`
  - `tools/audit/verify_void_touched_agents.mjs` (New Audit Script)
- **Technical Specification:**
  1. **`VoidTaint` Registry:** Track `VoidTaint` ($0.0\text{–}1.0$) on all operatives.
  2. **Fractal Bloom:** Implement a `Weibull` stat-roller granting massive, unstable power-spikes to `VoidTouched` agents.
  3. **Fractal Decay UI:** Progressive ASCII/data corruption and name fracturing at high Taint (filtered via `isHost`).


### Phase 6: The Chancery & Runic Tally Engine (Elder Futhark Orthography & Rúnakefli Split-Tallies)
- **Files Affected:**
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `src/systems/truth_recovery_observatory.js`
  - `src/systems/commander_ui.js` & `ledger-mobile/src/systems/commander_ui.js`
  - `tools/audit/verify_runic_tally_system.mjs` (New Audit Script)
- **Technical Specification:**
  1. **Elder Futhark Phonetic Transliteration (`RunicTallySystem`):**
     - Implement the 24-Rune Elder Futhark alphabet across the 3 *ættir* (`ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ` | `ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ ᛊ` | `ᛏ ᛒ ᛖ ᛗ ᛚ ᛜ ᛞ ᛟ`).
     - Enforce core phonetic & orthographic laws:
       - **Phonetic Spelling & Silent Letter Elimination:** e.g. `knight` $\rightarrow$ `nait` (`ᚾᚨᛁᛏ`), `stone` $\rightarrow$ `ston` (`ᛊᛏᛟᚾ`).
       - **Single Runes for Digraphs:** `th` $\rightarrow$ `ᚦ` (Thurisaz), `ng` $\rightarrow$ `ᛜ` (Ingwaz).
       - **Missing Modern Letters:** `qu`/`q` $\rightarrow$ `ᚲᚹ`, `x` $\rightarrow$ `ᚲᛊ`, `v` $\rightarrow$ `ᚢ`, soft `c` $\rightarrow$ `ᛊ`, hard `c` $\rightarrow$ `ᚲ`, `y` (consonant) $\rightarrow$ `ᛃ`.
       - **Never Double Consonants (or identical consecutive runes):** `hammer` $\rightarrow$ `ᚺᚨᛗᛖᚱ`, `valley` $\rightarrow$ `ᚢᚨᛚᛖᛁ`.
       - **Optional Nasal Omission Before Stops (`archaicNasalOmission`):** `land` $\rightarrow$ `ᛚᚨᛞ`, `king` $\rightarrow$ `ᚲᛁᚷ`.
       - **Word Dividers (`᛬` or `᛫`) & Rigid Left-to-Right Framing:** `Black River` $\rightarrow$ `ᛒᛚᚨᚲ᛬ᚱᛁᚢᛖᚱ`.
  2. **Rúnakefli Wooden Tally Sticks & Edge-Notch Accounting:**
     - Translate resource manifests into standardized Chancery formulas (`[Owner] ᛬ [Verb] ᛬ [Commodity] ᛬ [Quantity]`) paired with carved edge-notches (`᛭` = 10, `×` = 5, `|` = 1) and `TallyNotchCount`.
     - Generate official **Bind-Rune Seals (Samstavsrunor)** for all 19 Noble Houses + The Crown.
  3. **Split-Tally Anti-Fraud Checksum (`verifySplitTally`):**
     - Split a carved `RunicTallyStick` lengthwise into `stockShard` (creditor/Chancery half) and `foilShard` (debtor/House half) sharing a deterministic wood-grain fracture vector and halved-rune checksum.
     - Wire `verifySplitTally(tallyA, tallyB)` into `RunicTallySystem` and `src/systems/truth_recovery_observatory.js` to detect forged or mismatched tallies.
  4. **UI Rendering (`RunicTallySlat`):**
     - Render interactive Chancery `RunicTallySlat` wooden tally cards with bind-rune seals and edge notches on Emissary Petitions and the 19-House War Board in `CommanderUI`.

### Phase 7: The Poem Trap Matrix, Hard Epistemic Ceiling Gates & 18,000-Year Semantic Decay Pipeline
- **Files Affected:**
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js`
  - `src/systems/folklore.js`
  - `src/systems/commander_ui.js` & `ledger-mobile/src/systems/commander_ui.js`
  - `tools/audit/verify_poem_trap_matrix.mjs` (New Audit Script)
- **Technical Specification:**
  1. **5 Epistemic Classes (`EPISTEMIC_CLASSES`):**
     - `OBSERVATIONAL_TRUTH` (Survival Cadence — zero proper nouns or cosmic cosmology).
     - `INSTITUTIONAL_REVISION` (Crown/House Propaganda — flatters authority, enforces 12,000-year timeline).
     - `THE_BAIT_LURE` (Epitaph & Noble Hubris — promises Significance/Glory while omitting Harvest Visibility & Foundation Decay).
     - `ORBS_HALF_TRUTH` (Contextually Incomplete Warning — true immediate mechanical fix hiding catastrophic second-order consequence).
     - `SUPPRESSED_ROOT` (Faded Champion / Terminus Echo — preserves $t=0$ fragments via kennings & relational pronouns).
  2. **Hard Bible Gates (Rule of Observational Horizon & Rule of Spatial/Illusion Fidelity):**
     - Enforce per-origin `ALLOWED_KNOWLEDGE_CEILING` and `FORBIDDEN_KNOWLEDGE_TERMS` across `SURFACE_VILLAGES`, `THE_CROWN`, `HOUSE_TERMINUS`, `EPITAPH_7`, and `THE_ORB_DUNE`, blocking any leak of `hiddenGapKeeper: true` (*Epitaph*) when `blindSpotEntropy < 85`.
  3. **Structural & Prosodic Constraints:**
     - 4-Beat Mnemonic Stanza (4-slot blueprint: `Line 1: Anchor`, `Line 2: Tension`, `Line 3: Pivot/Trap`, `Line 4: Hook/Consequence`).
     - Strip Latinate/clinical jargon unless origin is `OCP_LEAK`.
     - Midpoint Double-Dot Caesura (`᛬`) on every line + Elder Futhark zero-punctuation epigraphy.
     - Two-Key Interlocking Rule (`pairedCounterPoemId`) & all 4 Canonical Bible Addendum Poems (Addendum CA-13, Addendum BY Surface Terminus Rumor, Addendum BY Internal Epitaph Slate, Addendum BN Flesh Ledger).
  4. **18,000-Year Semantic Decay Mutation Pipeline & 19-House Tombstone Records:**
     - Apply `Rule 1: Pronoun Drift`, `Rule 2: Metric Fossilization`, and `Rule 3: Medium Corruption` (`IRON_CHANTRY_STONE`, `FLAYED_QUILL_BONE_TALLY`, `VILLAGE_NURSERY_RHYME`), and generate the 19-House Tombstone Records.

### Phase 8: Asymmetric 3D Isometric Village TD & Pale Sovereign Huntsman Cultivation Slice
- **Files Affected:**
  - `assets/tileset.json` & `src/core/tileset_bridge.js`
  - `src/core/camera_profiles.js`, `src/core/state.js`, `src/engine.js`, `src/systems/input.js`, `src/systems/forest_impostors.js`, `src/systems/volumetric_fog.js`
  - `src/systems/structure_manager.js` & `tools/audit/verify_structure_manager.mjs`
  - `src/systems/squad_cultivation_system.js` & `tools/audit/verify_squad_cultivation_system.mjs`
  - `src/systems/commander_ui.js`, `ledger-mobile/src/systems/commander_ui.js` & `tools/audit/verify_isometric_slice_bridge.mjs`
- **Technical Specification:**
  1. **Step 1 (Classic Isometric Projection):** Lock Three.js camera to `CLASSIC_ISOMETRIC` (`fov: 25°`, `pitch: Math.PI/4`, `angle: Math.PI/4`, quantized 4m shadow frustum snapping) and tune impostor/fog thresholds for crisp wall and woodland lane readability.
  2. **Step 2 & 2.5 (`assets/tileset.json` Source of Truth & `StructureManager`):** Derive all grid cells (`2.0m`), footprints, heights, `mountHeightOffset` (`3.8m` Watchtower, `1.6m` Palisade, `1.2m` OCP Post), material palettes, and `normalCycle` vs. `whiteVoidShift` lighting states directly from `assets/tileset.json`.
  3. **Step 3 (`SquadCultivationSystem`):** Implement Order fuel/relic expeditions (enforcing *Career Integrity* for wall-mounted `villager_militia` vs. woodland `adventurer_dispatch`) and Pale Sovereign probing packs + **The Huntsman & The Orb** cultivation loop (`target.stats > lastHarvestedStats` $\rightarrow$ `HUNTSMAN_MARK` $\rightarrow$ `5% HP` beatdown $\rightarrow$ `HUNTSMAN_SCORN_24H` $\rightarrow$ `MACABRE_HARVEST` Vampire evolution).
  4. **Step 4 (`CommanderUI` Dual-Loop Wrapper):** Connect `commander_ui.js` (`BRIEFING -> ACTIVE_SHIFT_COUNTDOWN -> WHITE_VOID_CLIMAX -> GENERAL_LEDGER_SUMMARY`) across both `src/` and `ledger-mobile/`.

### Phase 9: Fractal Cascade Event, 5x5 Mile Mass-Death Monitor, Actor Displacement & Adventurers Guild Search/Investigation Loop
- **Files Affected:**
  - `assets/tileset.json`
  - `src/systems/death_monitor.js` (New System)
  - `src/systems/fractal_cascade.js` (New System)
  - `src/systems/guild_quests.js` (New System)
  - `tools/audit/verify_fractal_cascade_system.mjs` (New Headless Verification Suite)
- **Technical Specification:**
  1. **5x5 Mile Tile Mass-Death Monitor (`src/systems/death_monitor.js`):**
     - Partition the 500,000 sq. mile Dark Forest domain into a deterministic grid of $5\text{ mile} \times 5\text{ mile}$ tiles ($25\text{ sq. mi.}$ per tile).
     - Track localized mortality density per tile across all combat, starvation, attrition, and skirmish events.
     - **Epistemic Obfuscation (Known Phenomenon, Unknown Cause):** Never expose a UI death-counter or log the mass-death trigger formula in public logs. When a tile breaches the hidden mass-death threshold, silently emit an internal rupture signal (`INTERNAL_REALITY_SHEAR_THRESHOLD`) to initiate a Cascade from that exact epicenter tile at *any* point during the 14-day cycle.
  2. **Broken Fractal Wall & 25%–45% Contiguous Spread (`src/systems/fractal_cascade.js`):**
     - **Visual State (`assets/tileset.json`):** Bind `fractalCascadeShatter` lighting, `fractalShatter` material, and `FRACTAL_CASCADE_DISPLACED` status visuals directly from `assets/tileset.json`—manifesting as a broken, twisting fractal wall that shatters local geometry into recursive fractals rather than a White Void sweep.
     - **Option A Invariant (Global Shift Clock Untouched):** Execute the Cascade as an independent localized mini-shift; do *not* reset, pause, or advance the global 14-day Shift cycle (`ShiftDirector.timelines`) or 7-day White Void perception skip.
     - **Contiguous Adjacency Propagation (25%–45% Map Bounds):** Erupt outward from the epicenter tile and propagate strictly to **touching/adjacent tiles** via a deterministic dendritic frontier expansion governed to consume **at least 25% and at most 45%** of total map tiles (`0.25 <= affectedRatio <= 0.45`).
     - **Preservation vs. Displacement:** Anchored settlements/villages and trade routes remain intact. Actors caught in the affected tiles are **randomly displaced** to new coordinates strictly within the affected Cascade zone (`displacedActors`).
  3. **Adventurers Guild Search & Recovery + Investigative Quests (`src/systems/guild_quests.js`):**
     - Upon `CASCADE_COMPLETE`, automatically mint two classes of high-value Adventurers Guild contracts (enforcing *Builder Manifesto §7 Career Integrity*—restricted exclusively to Adventurers and the Player, never civilian villagers):
       - **Search & Recovery Contracts (`SEARCH_AND_RECOVERY`):** High-bounty contracts to locate and extract—**alive or dead**—every actor displaced inside the fractured Cascade zone.
       - **Investigative Contracts (`CASCADE_INVESTIGATION`):** Forensics expeditions into the shattered epicenter to uncover *why and how* the Cascade erupted, producing a canonical **5-Property Fact Dossier** (`Source`, `Owner`, `Value`, `Cost`, `Risk`) ready for the Manifesto §3 **Editor of Reality** (`PUBLISH`, `LEAK`, `SELL`, `ARCHIVE`, `SUPPRESS`, `DESTROY`).
  4. **Headless Verification (`tools/audit/verify_fractal_cascade_system.mjs`):**
     - Verify 5x5 mile mass-death trigger, epistemic obfuscation, contiguous adjacency spread strictly within `[25%, 45%]`, village/trade-route preservation, actor random displacement within the affected zone, untouched 14-day Shift clock, and Adventurers Guild Search & Recovery (alive or dead) + Investigation Fact Dossier generation.



### Phase 10: Village Careers Board, Merchant Liaison Quests (5x Proficiency), Player Log Book & Contract Hunter Ambush System
- **Files Affected:**
  - `src/systems/careers.js`
  - `src/systems/log_book.js` (New System)
  - `src/systems/career_board.js` (New System)
  - `src/systems/contract_hunter.js` (New System)
  - `tools/audit/verify_career_board_logbook_hunter.mjs` (New Headless Verification Suite)
- **Technical Specification:**
  1. **Village Careers Board & Merchant Liaison Routing (`src/systems/career_board.js`):**
     - Every village hosts a **Careers Board** mapping canonical careers from `CareerManager.definitions` to a local **Merchant / Master Liaison**.
     - Picking a career on the board directs the player to that village's specialist merchant, who issues a career-matched quest (fetch & recover canonical monopoly items, investigate anomalies, or audit records) along with tactical advice.
  2. **5x Career Proficiency Multiplier (`src/systems/careers.js`):**
     - Completing a Career Board quest awards **`5x` more career proficiency points (XP)** (`CAREER_QUEST_PROFICIENCY_MULTIPLIER = 5.0`) than standard passive career actions.
  3. **Player Log Book (`src/systems/log_book.js`):**
     - Persistent player journal recording what the player was last tasked with doing, which merchant liaison assigned it, current objective status, and all advice received on how to handle the task and survive potential threats.
  4. **Contract Hunter Stalk, Ambush & Contract Theft Loop (`src/systems/contract_hunter.js`):**
     - Contract Hunters watch the board when the player picks a quest, then **stalk and track** the player across the field until the player completes the quest objective (collects the quest item/evidence).
     - Once the player secures the quest objective, the Contract Hunter attacks to kill/incapacitate the player, take their **quest contract and quest item**, and **redeem the contract for themselves**.


### Phase 11: Village Mastery Levels, 75% of 200 Attribute/Skill Ceiling Cap, Full Job & Combat Skills Proficiency Lists, and Lore Bible Addenda
- **Files Affected:**
  - `Design bible` & `Local Lore Codex`
  - `src/systems/mastery_engine.js` (New System)
  - `src/systems/career_skills.js` (New System)
  - `src/systems/combat_skills.js` (New System)
  - `tools/audit/verify_mastery_skills_loop.mjs` (New Headless Verification Suite)
- **Technical Specification:**
  1. **Village Mastery Levels & The 75% of 200-Point Ceiling (`src/systems/mastery_engine.js`):**
     - All job skills, combat skills, and individual attributes operate on a **`200`-point maximum ceiling** (`MAX_POINT_CEILING = 200`).
     - Every village possesses its own distinct **Mastery Level** for specific disciplines (`Apprentice Village` cap 50, `Journeyman Village` cap 90, `Artisan Village` cap 120, `True Master Seat` cap **150**). Players must travel across settlements to locate the **True Master** of their chosen discipline.
     - **Hard 75% True Master Limit (`150 / 200`):** Even a True Master can only train an attribute, job skill, or combat proficiency to **75% of the 200-point ceiling (`150` points)**. The final 25% (`151–200`) can only be earned through live field crucibles, Fractal Cascade survivals, and Dangerous Understanding.
  2. **Fleshed-Out Job Skills Proficiency List (`src/systems/career_skills.js`):**
     - Codifies the complete 30-career Job Skills Proficiency List across Tiers 1–6 (matching `CareerManager.definitions`), complete with canonical monopoly outputs, sub-disciplines, True Master village seats, `0–200` point tracking, `150` (`75%`) master training caps, and `5x` Career Quest Proficiency multipliers.
  3. **Fleshed-Out Combat Skills & Attribute Proficiency List (`src/systems/combat_skills.js`):**
     - Codifies all 9 Core Attributes and 12 canonical Combat Skill Proficiencies on the `0–200` scale with the `150` (`75%`) True Master training cap and Village True Master seats.
  4. **Lore Bible Addenda (`Design bible` & `Local Lore Codex`):**
     - Appends canonical addenda covering the Fractal Cascade ("The Broken Fractal Wall"), Village Careers Boards & the Log Book, the `5x` Proficiency Mandate, Contract Hunters, and the `75%` (`150/200`) True Master Ceiling.


### Phase 12: Day One Tavern Onboarding, Known Characters Dossier, Live Actor Status Tracker (Alive/Dead/Lost), 1% Wilderness Lost-Actor Spawn & RDR2/GTA6 Focus Mode
- **Files Affected:**
  - `assets/tileset.json`, `Design bible`, `Local Lore Codex`
  - `src/systems/log_book.js` (Updated with Day 1 Spawn Task & Known Characters Dossier)
  - `src/systems/actor_census.js` (New System — Live Actor Status Tracker: `ALIVE`, `DEAD`, `LOST`)
  - `src/systems/tavern_whisperer.js` (New System — Day 1 Tavern Keep Flavored Whispers & Town Hints)
  - `src/systems/lost_found_engine.js` (New System — 1% Lost Actor Spawn on Non-Village / Non-Path Touching Tiles)
  - `src/systems/focus_mode.js` (New System — RDR2/GTA6 Focus Mode Boilerplate for Highlighting Items of Interest)
  - `tools/audit/verify_day1_dossier_lost_focus.mjs` (New Headless Verification Suite)

### Phase 13: Kenshi-Style Experiential Evolution, Focus as a Core Stat & The 185 Legendary Atrophy Floor
- **Files Affected:**
  - `Design bible` & `Local Lore Codex` (Addendum BZ-7)
  - `src/systems/evolution_engine.js` (New System — Kenshi Action Growth, Practicality Atrophy Rates, 185 Legendary Floor, Perfect Cultivation Breakthrough Check)
  - `src/systems/combat_skills.js`, `src/systems/career_skills.js`, `src/systems/mastery_engine.js`, `src/systems/focus_mode.js` (Added `FOCUS` as 10th Core Attribute, True Master at Gloomhaven, dynamic Focus scan radius, and action-growth/atrophy hooks)

### Phase 14: Adventurers Guild Anime Trope Quests, Hidden & Blatant Bad Deals, 19-House Aristocratic Intrigue (with Flip-Flopping), House Terminus 300-Elite Fortress Siege (Pale Sovereign Glimpse) & Flagship "Hired Help" vs. Mobile Asymmetry
- **Files Affected:**
  - `Design bible` & `Local Lore Codex` (Addenda BZ-8, BZ-9, BZ-10)
  - `src/systems/guild_contract_generator.js` (New System — Adventurers Guild Career Path, Anime Quest Tropes, Hidden Bad Deals, and Blatant Bad Deal House Loyalty Tests)
  - `src/systems/house_politics.js` (New System — 19-House Leader Favor, Interconnected Story Gate, Allegiance Flip-Flopping, and Flagship "Hired Help" vs. Mobile Commander Asymmetry)
  - `src/systems/house_stories.js` (New System — Self-Contained High Aristocratic Intrigue Personal Stories for Noble Houses)
  - `src/systems/terminus_td.js` (New System — House Terminus Shadow of War–Style Mountain Pass Fortress Defense with 300 Elites, Escalating Impossibility, and First Glimpse of the Pale Sovereign)
  - `tools/audit/verify_guild_bad_deals_house_terminus.mjs` (New Headless Verification Suite)

  - `tools/audit/verify_kenshi_evolution_atrophy.mjs` (New Headless Verification Suite)


### Phase 15: GTA 6–Style Guard Pursuit, Universal Actor Parity Bounties, Wanted Posters, Nightly Scribe Sunset Audit & One-Time Outfit Change Concession
- **Files Affected:**
  - `assets/tileset.json`, `Design bible`, `Local Lore Codex` (Addendum BZ-11)
  - `src/systems/bounty_engine.js` (New System — GTA 6 Guard Escalation, Universal Player/NPC Open Adventurers Guild Bounties, Wanted Poster Tear-Downs `-10 Heat` under `400`, Nightly Scribe Sunset Audit & Checkpoint Recovery, and One-Time Outfit Change Concession)
  - `tools/audit/verify_gta6_guards_posters_bounty.mjs` (New Headless Verification Suite)


### Phase 16: Gated Career Progression Tree, Mid-Game Dual-Path Hybrid Classes (Assassin, Runic Healer, Church Priest -> High Grand Priest) & Truth-Gated Void-Navigator
- **Files Affected:**
  - `Design bible` & `Local Lore Codex` (Addendum BZ-12)
  - `src/systems/career_progression_tree.js` (New System — Tier 1–6 Gated Career Tree, Dual-Path Mid-Game Hybrid Classes, Royal Assassin / High Grand Priest Prestige Evolutions with Institutional Checks & Balances, and Truth-Gated Void-Navigator)
  - `src/systems/career_board.js` (Updated with `getGatedBoardCareersForPlayer`)
  - `tools/audit/verify_gated_career_tree_hybrids.mjs` (New Headless Verification Suite)

### Phase 17: NES Zelda–Style Sector-Link Traversal, Overworld Sector Atlas Chart & Local 20×20 Screen-Flip Gameplay
- **Files Affected:**
  - `src/core/commander_engine.js` & `ledger-mobile/src/core/commander_engine.js` (`ForestOverworldEngine`)
  - `src/systems/commander_ui.js` & `ledger-mobile/src/systems/commander_ui.js` (`CommanderUI`)
  - `tools/live_playtester_audit.mjs`
- **Technical Specification:**
  1. **Macro World Grid Partitioning (`40 × 40` World Sectors, `100 × 100` World Units per Sector):**
     - Partition the `4000 × 4000` Overworld into a deterministic `40 × 40` macro sector grid (`sectorGridCols: 40`, `sectorGridRows: 40`, `sectorCellSizePx: 100`).
     - Compute `sectorX = Math.floor(partyX / 100)` (`0..39`), `sectorY = Math.floor(partyY / 100)` (`0..39`), and alphanumeric NES Zelda–style sector designators (`getSectorCode(sx, sy)`, e.g., `S-22:21`), plus a compass bearing & sector-hop count toward any selected destination settlement (`getNavigationBearingToTarget`).
  2. **Overworld View as a Static "NES Zelda Sector Chart / Reference Atlas" (No Macro Click-to-Teleport):**
     - Render the Overworld View (`drawOverworldTerrainCanvas` & `#overworld-fullscreen-svg`) with an explicit `40 × 40` Sector Grid Overlay, highlighting the player's current sector box, visited/mapped sectors (`visitedSectors`), and target destination sector.
     - Clicking a settlement or sector on the Overworld Chart **locks a Navigation Compass Pin** (`selectMapSettlement` / `setCompassDestination`) showing the exact compass direction (`NORTH`, `NORTH-WEST`, `EAST`, etc.) and how many sectors away the destination lies—while actual physical traversal happens inside the Local `20 × 20` Tactical Sector View.
  3. **NES Zelda–Style Screen-Flip Sector Transitions (`transitionToAdjacentSector` & Edge-Entry Spawning):**
     - Inside the `20 × 20` Local Tactical Sector view (`#local-tactical-xcom-overlay`), moving any squad blip (or `SINGLE` / `PAIR` / `GROUP` formation) to the North (`gy <= 1`), South (`gy >= 18`), West (`gx <= 1`), or East (`gx >= 18`) border—or tapping the `⬆️ NORTH SECTOR`, `⬇️ SOUTH SECTOR`, `⬅️ WEST SECTOR`, `➡️ EAST SECTOR` screen-edge transition controls—triggers an **NES Zelda Screen-Flip Transition** (`transitionToAdjacentSector(dirX, dirY)`):
       - Shifts macro world coordinates by one full sector (`±100` world units), enforces the Outer Mountain Mirage boundary (`checkDuneHorizonBoundary`), advances expedition travel time & mileage, and consumes travel supplies every 3 sector transitions (`sectorsTraversedThisTrip`).
       - Generates the new adjacent `20 × 20` local tactical sector deterministically and places the player's Cyan Squad Blips at the **opposite entrance edge** of the new screen (e.g., exiting the North edge `gy = 0` flips to the next sector North and spawns the squad at the South entrance `gy = 17`; exiting East `gx = 19` spawns at the West entrance `gx = 2`), with fresh per-sector Fog of War (`exploredLocalCells`) to uncover as you march across the screen.


### Phase 18: Unified Player-Facing Render, Input & Runtime Layer (Optimization & Refactor)
- **Files Affected:**
  - `src/render_core/input_manager.js` & `ledger-mobile/src/render_core/input_manager.js` (New — Unified `InputManager` for keyboard, pointer/wheel, and `[data-key]`/`[data-hold]`/`[data-tap]` touch controls)
  - `src/render_core/runtime_loop.js` & `ledger-mobile/src/render_core/runtime_loop.js` (New — `createGameLoop` with `dt` clamping + throttled `HudDiffCache` eliminating 60fps DOM thrashing)
  - `src/render_core/viewport_3d.js` & `ledger-mobile/src/render_core/viewport_3d.js` (New — `Viewport3DCore`, `CameraRig3D`, and `ContactShadowFactory` unifying Three.js viewport/resize/camera setup)
  - `src/render_core/rig_controller.js`, `canvas_renderer.js`, `index.js` (+ `ledger-mobile/` mirrors) & `monoliths/build_monolith.mjs` (Studio keyframe `AnimationClipRegistry`, shared Canvas2D text helpers, auto-bundled into `00_shared_render_core.js`)
  - `monoliths/beta_monolith/modules/` (`04_three_world_viewport.js`, `05_ui_panels_and_modals.js`, `06_gameplay_loop_and_boot.js`)
  - `monoliths/dark_forest_64/modules/` (`03_three_pipeline_and_shaders.js`, `06_gameplay_and_systems.js`, `07_simulation_hud_and_loop.js`)
  - `monoliths/grand_theft_barrier_fuel/modules/` (`05_input_and_mechanics.js`, `07_renderer_and_loop.js`)
  - `monoliths/fuel_crisis/modules/` (`04_state_and_init.js`, `07_renderer_and_loop.js`)
  - `monoliths/doom_voxel_world/modules/` (`controller.js`, `renderer.js`)
  - `tools/audit/verify_monoliths_render_core.mjs`
- **Guardrails:**
  - Leave `src/core/commander_engine.js`, all simulation systems, and frozen `src/character/PlayerController.js` untouched.
  - Keep all monolith exports 100% offline-first (zero external CDNs).


### Phase 20: Wall-Extended Humanoid Barrier, Sorted Actor Categories (1→7), Studio Humanoid Presets & Saved `.GLB` Actor Frames
- **Files Affected:**
  - `src/systems/actor_category_registry.js` & `ledger-mobile/src/systems/actor_category_registry.js` (New — 7 sorted Actor Categories, `ACTOR_MODEL_PRESETS`, `getSettlementBarrierRadius`, `evaluateBarrierPermission`, `enforceBarrierExclusion`, `createModelModeCorrectorStub`)
  - `src/core/asset_registry.js` & `ledger-mobile/src/core/asset_registry.js` (`ACTOR_CATEGORY_FRAME_MANIFEST`, `resolveActorFrameOverride`, `modelModeCorrector` metadata on `saveGlbOverride`)
  - `src/render_core/kinematics/studio_rig_builder.js`, `src/render_core/index.js`, `monoliths/build_monolith.mjs`, `tools/sync_mobile_render_core.mjs` (`animateStudioNpcRig`)
  - `monoliths/beta_monolith/modules/` (`03b`, `03e`, `03f`, `03g`, `04`, `05`, `06`) & `monoliths/kinematics_lab/modules/03_lab_ui_and_loop.js`
  - `tools/audit/verify_actor_categories_and_barrier.mjs`
- **Verification:**
  - Run `node tools/audit/verify_actor_categories_and_barrier.mjs`, `verify_monoliths_render_core.mjs`, `verify_weapon_stances.mjs`, `verify_movement_lab.mjs`, `verify_weave_engine.mjs`, and `headless_sim_test.mjs`.


### Phase 19: Modular Procedural Kinematics Lab, Kenshi Limb Loss & Default Beta Player Model (`studio_seeker_rig`)
- **Files Affected:**
  - `src/render_core/kinematics/` (`solver.js`, `presets.js`, `studio_rig_builder.js`, `maneuvers.js`, `damage.js`, `bridge.js`, `index.js`) & `ledger-mobile/src/render_core/kinematics/`
  - `src/render_core/index.js`, `ledger-mobile/src/render_core/index.js`, `monoliths/build_monolith.mjs`
  - `monoliths/kinematics_lab/` (`monolith.config.json`, `template.html`, `modules/01_lab_scene_and_terrain.js`, `02_lab_rig_and_vfx.js`, `03_lab_ui_and_loop.js`) -> `monoliths/exports/kinematics_lab.html`
  - `monoliths/beta_monolith/modules/04_three_world_viewport.js`, `05_ui_panels_and_modals.js`, & `06_gameplay_loop_and_boot.js`
  - `tools/audit/verify_monoliths_render_core.mjs` & `tools/audit/verify_beta_monolith_bundle.mjs`



### Phase 21: Kinematics Sprint Upgrade & Leafborn Swarm Fix
- **Files Affected:**
  - `src/render_core/kinematics/huntsman_swarm_rig.js` & `ledger-mobile/src/render_core/kinematics/huntsman_swarm_rig.js` (Tapered lightning arcs `drawTaperedAccent`, frame-rate-independent `damp`, `periodicBump`, soft-knee `solve2BonePlanar`, C1-continuous `evalSmoothFootCycle` with figure-4 heel-to-glute recovery & high-knee whip, unified conical vortex `evalConicalVortex` + smooth 3D trail spine + zero-pop `tailBlend`, and 17-bone sprint polish)
  - `src/render_core/kinematics/solver.js` & `ledger-mobile/src/render_core/kinematics/solver.js` (Soft-knee `solveTwoBoneIKStudio` anti-pop compression, figure-4 recovery refinement in `STAND_SPRINT_OVAL_*`, and `heelKickScale` support in `evaluateStudioFootSwingCurve`)
  - `src/render_core/kinematics/bridge.js` & `ledger-mobile/src/render_core/kinematics/bridge.js` (`kickScale` state & `setTraversalConfig`, cross-body sprinter arm drive + `swingScale` scaling in `computeNaturalWalkRunArms`, `setHuntsmanWraithOnRun`, and forwarding `leanScale`/`kickScale`/`sprintBlend`/`wraithSprint` to `huntsmanRig.update`)
  - `monoliths/kinematics_lab/template.html` & `monoliths/kinematics_lab/modules/03_lab_ui_and_loop.js` (Heel Kick & Knee Drive slider + Huntsman/Leafborn Bipedal Sprint toggle)
  - `tools/audit/verify_movement_lab.mjs` (Regression coverage for Leafborn unified conical vortex, C1 smooth foot cycle, soft-knee IK, and sprint kinematics)
- **Guardrails:**
  - Preserve all existing `KINEMATICS_CONSTANTS`, `STAND_SPRINT_OVAL_*` apex assertions, `smoke_fire`/`lightning`/`leaves` modes, and `beta_monolith` Huntsman pursuit behavior.

