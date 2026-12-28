# Overnight sprint: spell VFX, combat movement, beta polish
Branch `overnight/combat-vfx-beta`, started from `capital-and-animation-fixes` at a8b5fa6. `main` is not touched.

## Architecture map
- **Engine:** Three.js r187, one offline HTML built from `monoliths/beta_monolith/modules` (order in `monolith.config.json`) plus `src/render_core` and `src/systems`. GLSL through `ShaderMaterial`. No bundler types, no lint; the check is build, then headless Chromium scripts.
- **Render:** a direct `renderer.render(scene, camera)`. No EffectComposer, no float targets, no depth texture.
- **Loop:** `stepSimulation(dt)` in `06_gameplay_loop_and_boot.js` (hit-stop returns early); `World3D.updateCameraAndScene` draws.
- **Spells:** data in `src/systems/item_and_magic_catalog.js`; `castPlayerSpell` -> `World3D.castMagicSpell` (damage applied at once) with old VFX from `SmallMagicVfx`, `MapleAutumnVfx`, earth magic and `CombatVfxEngine`. Runecraft (`05v`) casts separately.
- **Movement:** `stepGroundMotion` (accel/brake), `JumpPhysicsEngine` (coyote 100 ms, buffer 100 ms already), wall run, dodge in `render_core/kinematics/maneuvers.js`, vault/climb in `bridge.js`.
- **Melee:** `handleBetaStrike` -> kinematics combo; hit fires on the swing's impact frame; `_attackLockTimer`, `_bufferedStrike`.

## Decisions (and why)
1. **No post-processing bloom.** The game must run on very weak devices and renders straight to the screen. Glow is built into each effect (hot core plus halo), so nothing hazes the world.
2. **No depth-buffer soft particles** for the same reason; particles fade near the ground height instead, and contact glow is a ground ring.
3. **Heat-haze / lens ripple only on High graphics** (it copies the frame).
4. **One new effects engine** that every spell uses, instead of patching four old systems. Damage lands when the spell hits, not when the key is pressed.
5. **Fixed light pool** (1 on Low, 4 on High) so casting never recompiles shaders.

## Spell schools
| Spell | School |
|---|---|
| blast (Solar Fire) | Fire |
| earth (Basalt Fissure) | Fire + stone (molten fissure) |
| stroke, sky_bolt | Lightning |
| frost | Frost |
| singularity, shadow_blink, sensory_void | Void |
| cleave, illumination, weave_blue, weave_purple | Arcane |
| shrine (Crimson Domain) | Blood |

## Tasks
### Priority 1: spells
- [x] 1.1 Shared shader kit: noise, premultiplied blend, erosion, palettes (`05ud_fx_core.js`)
- [x] 1.2 Pooled particle cloud: embers, smoke, shards, droplets, mist, motes (`05ue_fx_particles.js`)
- [x] 1.3 Pooled ribbons: jagged bolts, trails, arcs (`05uf_fx_ribbons.js`)
- [x] 1.4 Pooled ground marks: telegraph sigil, shock ring, scorch, frost, blood pool, rune burn (`05ug_fx_ground.js`)
- [x] 1.5 Pooled lights, flashes, distance-scaled camera kick (`05uh_fx_stage.js`)
- [x] 1.6 Five-stage spell director: gather, release, travel, impact, aftermath (`05ui_fx_director.js`)
- [x] 1.7 Hit response for every foe type: flash, knockback, hit-stop, numbers
- [x] 1.8 Spells hit wolves, bears, Leafborn and snakes, on impact
- [x] 1.9 Fire school: solar blast
- [x] 1.10 Lightning school: arc stroke and sky bolt
- [x] 1.11 Frost school: ice spikes, sinking mist, chill
- [x] 1.12 Void school: singularity, blink, sensory void
- [x] 1.13 Arcane school: cleave, illumination, portals
- [x] 1.14 Blood school: crimson domain
- [x] 1.15 Molten fissure for the earth spell
- [x] 1.16 Lens ripple on heavy impacts (High only)
### Priority 2: movement and combat
- [x] 2.1 A dodged or cancelled swing no longer lands its hit; explicit windup/active/recovery windows
- [x] 2.2 Spell input buffer (130 ms) and dodge-cancel of a spell gather
- [x] 2.3 Forward lunge curve on strike frames, stopping short of the foe
- [x] 2.4 Sliding along walls and ledges instead of stopping dead
- [x] 2.5 Frame-rate independent smoothing
- [x] 2.6 Lean into turns and landing compression
- [x] 2.7 Sprint momentum carried through jumps, vaults and rolls
- [x] 2.8 Hit-stop scaled 25-65 ms by weight
### Priority 3: readability, feedback, performance
- [x] 3.1 Lethal enemy telegraphs drawn over every effect (`05uj_telegraphs.js`)
- [x] 3.2 Effects thin out round the player and over telegraphs
- [x] 3.3 HUD: cooldown ready pop, not-enough-magicka shake, heavy-hit numbers (`05uk_hud_juice.js`)
- [x] 3.4 Budgets per graphics level, oldest recycled; spam test
- [x] 3.5 Warm the spell shaders at load so the first cast does not hitch
### Pass 2 and handoff
- [x] 4.1 Look at every spell in pictures and fix what reads badly
- [x] 4.2 Full test run, lite and full builds, morning report
- [x] 4.3 Co-op partners see each other's spells (`05ui` remote cast, `05zh` CAST message)

## Pass 2: per-spell signatures (what tells each apart)

| Spell | Rhythm | Leaves behind |
| --- | --- | --- |
| Solar blast | gather, lobbed comet, boiling burst that soots over | cooling cracked scorch |
| Arc stroke | near-instant jagged arc, re-striking | small fulgurite burn |
| Sky bolt | mark on the ground, column from above, chains to nearby foes | fulgurite burn |
| Frost | spikes erupt, then shatter | rime that goes from the edge inward |
| Singularity | long inward pull, dip, burst | dark stain and runes |
| Cleave | one wide crescent | arcane marks |
| Earth | rock shelves travel outward | cracked ground |
| Shrine | domain dome, blood arcs to foes | wet pools that catch later light |
| Rune spells | the carved rune under the caster, plus the school's sparks, ring or pillar | per school |

The attached brief was cut off partway through Pass 2; this is the reading taken.

## Log

- No task hit the three-failure limit.
- 05ut first loaded before Runecraft and stopped the game booting; moved after it and retested.
- Passed headless: smoke (lite and full boot), woods, hunt, co-op (two players), spell, movement and remote-cast checks. The hive check still prints `saved False`, its known length threshold.
- Not tested: hand play, frame rate on real hardware, partner spell effects over a real network.
- Not done: post-processing bloom and depth-based soft particles (the renderer has no float or depth targets); heat haze is only the impact ripple, High graphics only; rune effects are not mirrored to co-op partners.

