# Fractal shade monster (noted for later)

Part of Nicholas's fractal monsters from the lore bible (2026-12-24).

- Model: desktop/models/incoming/shade_fractal/model.glb (6.7 M triangles; not committed)
- Concept: desktop/models/incoming/concepts/shadow_horror.png

## Lore already written (Design bible)
- Addendum AD: in the White Void gauntlet, 1-HP Fractal Monsters swarm a static node and shatter from any hit.
- Addendum BZ-1: the Fractal Cascade, a fractal wall erupting from a tile where mass death happened.
- Which of these (if either) this shade belongs to is not yet decided.

## Before it can go in the game
- Cut to a game budget; no skeleton yet (claws and torso need one; the base can drift as one mass).
- The concept's drifting smoke, ember glow and trapped figures are thinner or missing in the model:
  add smoke and glow as layered effects (same approach as the queued lightning effect).

## How it should move (Nicholas, 2026-12-24)
Broken and fractal. Imperfect skinning is acceptable and can be part of the look.

Ideas, not yet approved:
- Held poses that snap to the next, with uneven timing, in place of smooth blends.
- Parts that lag or jump out of step: one arm arrives late, the head snaps first.
- Smaller, fading copies of the claws or torso trailing the movement (self-similar echo).
- Break apart into shards when hit or when lunging, then pull back together.
- Wind-ups before attacks stay readable, so the player can block or dodge.
- (Nicholas) He need not be fully there: parts shift in and out of existence.
  This needs no skeleton: cut the mesh into chunks (head, claws, torso, base), move each on its own,
  and dissolve them in and out with a shader. Only the parts about to hit need to be solid.
- (Nicholas) The hands matter most for this monster. Give them the detail: finger-by-finger movement,
  the most triangles kept, solid first before a strike. The rest of him can stay loose and flickering.

## Rigged version received (2026-12-24)
desktop/models/incoming/shade_fractal/rigged.glb: 6,442 triangles, 63 bones, no animations.
Both hands have 5 fingers of 3 joints (wrists: Bone_029 outstretched hand, Bone_031 lower hand).
Curl and splay tested: fingers move without tearing. The mesh is faceted at this budget.
Option, not done: cut a higher-detail mesh from the 6.7 M original, most of it in the hands, and copy these bone weights onto it.

Finger control: src/render_core/kinematics/finger_ik.js (hinge limits, curl, grip-until-contact, fingertip reach).
Tested on this rig outside the game; not yet wired into the Lab or beta.

## Pinned (2026-12-24)
incoming/shade_fractal/character.glb: 109,246 triangles, same 63 joint names, but the arm hierarchy differs from rigged.glb.
Curl, grip and arm reach work on it. Known fault: reaching overhead stretches long spikes off the body (weights to fix).
