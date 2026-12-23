# Dark Forest Engine — Project Map & Guardrails
## Root Sources of Truth (Strict Read-Only Reference)
- `rules.md` — Hard coding standards, active runtime path rules, investigation budgets.
- `Builder Manifesto` — Simulation philosophy, The Anatomy of a Fact, Dangerous Understanding, Career Integrity.
- `Design bible` — World mechanics, 14-day Shift, Dunes Expansion (Addenda Z–AG, CA-13–16), Inverted Progression.
- `Local Lore Codex` — Canonical entities, 19 Noble Houses, Runic Fuel Pipeline, 6k Gap, Pale Sovereign.
- `Dark Forest Folk Anthology` — Canonical folklore poems, 20 vs. 40 settlement cipher.
- `Isomorphic 4D Fractal Cosmology` — Nested self-similar 4D container, the 6 cosmological pillars, micro-macro scale ladder.
�
� 
� 
� 

## Strict Process & Scope Rules
1. **Strict Topic Isolation Rule (NO MULTI-TOPIC DRIFT):**
   - NEVER mix different topics in the same implementation phase.
   - If a phase is about settlements, we touch ONLY settlements and their direct data.
   - Every topic must be built, verified headlessly, and confirmed with the user before moving sequentially to the next.
2. **Simulation-First & Headless Capable:**
   - All core simulation systems must run headlessly in pure Node.js environments without DOM or WebGL canvas dependencies.
   - Every simulation tick must be deterministic, null-safe, and leak-free across multi-century runs (1,000+ years).
3. **Player-Facing Systems Frozen (July Push):**
   - Do NOT touch or refactor player controllers (`PlayerController.js`), camera rigs, player visuals, character UI, or player HUD stacks until the scheduled July milestone.
4. **Additive Architecture (No Disruptive Refactors):**
   - Adhere strictly to existing conventions: `src_core_*`, `src_systems_*`, `src_consequence_*`, `src_workers_*`.
   - Build additively through system registries rather than rewriting existing functioning modules.
5. **Progress & Reporting Protocol:**
   - Report back to the user after completing each step before continuing to the next.
   - If any step or simulation run takes longer than expected, immediately pause and inform the user.

## Cosmological & World Invariants
1. **The Laniakea & Great Attractor Cosmology:**
   - **The Center ($r = 0$): The Dark Forest (The Great Attractor).** The gravitational and reality singularity. Subject to fortnightly spatial rot (the 14-day Shift) and reconstruction during the 7-day White Void.
   - **The Mid-Ring ($r \approx 100\text{–}280\text{km}$): The Mountain Ring (The Event Horizon).** 100-mile wide optical mirage where time skips 7 days (the 6,000-year blind spot), guarded by House Terminus and the 300 Guardians at the World's End Gate.
   - **The Outer Expanse ($r > 280\text{km}$): The Endless Dunes (The Laniakea Web).** A vast, slow-moving ocean of sand where subterranean rivers and sand currents flow inward along dendritic streamlines toward the central Forest Attractor.
2. **The 40-Settlement World Reality:**
   - **The First 20:** 1 Royal Capital + 19 Chained Noble House settlements in the Forest/Mountain Ring, bolted to bedrock with 50-ton chains and fueled by weekly Runic Barrier Fuel deliveries.
   - **The Hidden 20:** 20 Lost Settlements in the Endless Dunes, moored to subterranean aquifers and drifting like galaxy clusters along inward-flowing hydraulic streamlines toward the Mountain Event Horizon.
3. **Crow's Eye Vision (Ascended State):**
   - Starts as a local tactical view, upgrading progressively to a full 3D cosmic map (rendered in July) displaying Aethelgard as a living Laniakea supercluster: glowing dendritic river filaments draining toward the Forest Attractor.
4. **Lore ↔ System Parity:**
   - No generic videogame commodities (`wood`, `stone`, `gold` abstractions). Systems must use canonical monopolies (Ironbark dust, Siphon-Vine cold resins, Slag-weevil fluids, Pale Cap extracts, Basalt tablets).
   - Engine Law #5: Apply 70% scalar-to-scalar flux and 30% scalar-to-framework vector pressure on every systemic nudge.

## Investigation & Execution Guardrails
- **Hard Constraints:** Never reference, read, or edit files in `archive/` or `src_systems_editor_backup.js`.
- **The Nervous Nelly Rule:** Never run silent tool loops. Pause every few actions to report progress, summarize findings, and state next planned steps.
- **Fail Fast Protocol:** If a tool call or command fails repeatedly, stop and ask the user for guidance rather than brute-forcing.
- **Investigation Budget:** 1 Problem → 1 Root Cause → 1 Fix → 1 Validation.

## 01-Workflow Standards & Memory Bank Protocol
- **Memory Bank Continuity:** At the start of every session, read all files in `memory-bank/` (`projectbrief.md`, `productContext.md`, `systemPatterns.md`, `techContext.md`, `activeContext.md`, `progress.md`) before taking action.
- **Imperative Verification:** Never assume a command succeeded. Read outputs, check logs, and run tests.
- **Diff Editing:** Prefer targeted diff edits over full file rewrites.
- **No Silent Failures:** If a dependency is missing or a build fails, stop and address it. Do not attempt to bypass it silently.
- **Context Updates:** When you reach a milestone or pivot architecture, you MUST update the `memory-bank/` files to reflect the new reality.
- **Plan & Act Lifecycle:** Maintain `implementation_plan.md` in the project root with step-by-step technical requirements, affected files, and edge cases before executing in Act Mode.
- **No Unapproved Autonomy:** "Helpful and proactive" does not mean acting without explicit user confirmation of the specific action. If a step involves a file modification or state change, present the plan and wait for the user to explicitly approve the specific change in the current turn before proceeding. Do NOT run builds, syncs, or edits unless the user specifically authorized that step in the current Act-mode sequence.
- **Asset & Look Source of Truth (`assets/tileset.json`):** All procedural structure meshes, wall-mount slot offsets, actor silhouettes, material palettes, Shift lighting states (`normalCycle` vs `whiteVoidShift`), and status indicators (`HUNTSMAN_MARK`, `HUNTSMAN_SCORN_24H`, `STORY_DENSITY_HIGH`) must read directly from `assets/tileset.json`.



## 02-Token Preservation & Modular Monolith Protocol
See also `.cline/token_preservation.md`.
- **Indexed Key Mandatory:** Every HTML5 monolith MUST have an `[INDEXED_KEY]` header at the top of its standalone export and a `monolith.index.json` manifest in its workspace folder listing exact module filenames, responsibilities, and compiled line offsets.
- **Lazy Context Fetching:** Before reading any monolith code, read ONLY `monolith.index.json` (or the first 45 lines `[INDEXED_KEY]` header of the standalone HTML). Only read the specific `modules/*.js` file or line slice required for the current task.
- **Modular Source -> Single Offline-First Export:** Edit small, isolated files inside `monoliths/<game_id>/modules/` and run `node monoliths/build_monolith.mjs <game_id>` to compile a 100% self-contained, zero-CDN, offline-first `.html` file into `monoliths/exports/<game_id>.html`.
- **No Full-File Rewrites on Monoliths:** Never rewrite an entire compiled monolith HTML file by hand. Always patch the targeted module and rebuild via `build_monolith.mjs`.
- **Summary-First Responses & Milestone Memory Updates:** Summarize large outputs concisely; update `memory-bank/` at completed milestones rather than after trivial edits.

## 03-Mode Safety & Triple-Confirm Protocol (MANDATORY)
Before calling ANY file-modifying tool (`editor`) or state-changing shell command (`Set-Content`, `Out-File`, `node tools/...`, `git`, etc.), ALWAYS perform this 3-step check:
1. **Check 1 — Mode Tag Verification:** Inspect the newest `<user_input mode="...">` / `<mode_notice>` block in the current turn. Confirm explicitly that the active mode is `act` (never assume `act` from earlier turns if the user switched to `plan`).
2. **Check 2 — Tool & Guardrail Verification:** Confirm `editor` is available in this turn and no Plan-Mode guardrail applies. Never attempt to bypass a Plan-Mode block by using `run_commands` (`Set-Content` / `Out-File` / redirection) to modify files.
3. **Check 3 — Explicit Authorization & Scope Check:** Confirm the user explicitly approved edits for the target file(s) in this session. If ANY of Checks 1–3 fails or is ambiguous, treat the turn as **PLAN MODE** (read-only analysis + plan output only, zero edits).
- Start every Act-mode implementation response/thought trace with `[MODE_CHECK: ACT]` after verifying all 3 checks pass.








