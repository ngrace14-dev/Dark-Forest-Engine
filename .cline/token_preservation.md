# Cline Token Preservation & Modular Monolith Protocol

## 1. Core Token Preservation Rules
1. **Read the Index First, Never the Whole Monolith:**
   - Before reading any monolith code, inspect `monoliths/<game_id>/monolith.index.json` or ONLY lines `1–50` (`[INDEXED_KEY]` header) of an exported `.html` monolith.
   - Use the indexed line ranges / module map to read **only** the targeted module file (or exact line slice).
2. **Modular Source, Single-File Offline Export:**
   - Authoring happens in small, focused module files under `monoliths/<game_id>/modules/`.
   - Exporting happens deterministically via `node monoliths/build_monolith.mjs <game_id>`, producing a single offline-first playable HTML5 file at `monoliths/exports/<game_id>.html` with zero external CDN or network dependencies.
3. **Targeted Diff Edits Only:**
   - Never rewrite an entire monolith `.html` file. Always apply minimal diff edits (`editor` with `old_text`/`new_text`) to the specific module in `modules/` and re-run the builder.
4. **Strict Topic Isolation:**
   - Do not modify `src/` or `ledger-mobile/` when working inside `monoliths/` unless explicitly executing a scheduled Engine-Bridge integration phase.
5. **Lazy Context Fetching:**
   - Do not scan or read unrelated directories or large logs unless required for the active task. Summarize findings concisely.

## 2. Standard `[INDEXED_KEY]` Header Format
Every compiled standalone monolith starts with a machine- and human-readable key inside its top HTML comment:

```html
<!--
[INDEXED_KEY]
MONOLITH_ID: grand_theft_barrier_fuel
VERSION: 0.1.0
OFFLINE_FIRST: true
ENGINE_BRIDGE: standalone (commander_engine bridge planned)
STATE_SIGNATURE: <sha256-short>
MODULES:
  - 01_constants_and_audio.js  | lines L1..L2   | Palette, Tile IDs, 8-bit WebAudio Synth
  - ...
[/INDEXED_KEY]
-->
```
