# Reference targets for movement, combat, stealth and creatures

Written for the March 2027 beta. Each target comes from a published source; numbers marked (ours) are choices made for Dark Forest.

## Movement and combat (Diablo III, God of War, Dark Souls III)
- Player attacks have little wind-up; moving cancels the recovery (Diablo III). Target: player strike lands within 0.25 s of the press (ours); movement cancels recovery.
- Cancel windows before and after the hit, plus input buffering (God of War). Target: buffer 0.2 s (ours).
- Hit stop of a few frames, input response under 100 ms. Heavy weapons keep longer anticipation and recovery.
- https://www.pcgames.de/Diablo-3-Spiel-21367/News/Animations-gameplay-feel-Wyatt-Cheng-1562506/
- https://www.gamedeveloper.com/game-platforms/combat-canceled-i-god-of-war-i-action-game-design
- https://playbooks.com/skills/dylantarre/animation-principles/game-development
- https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3

## Stealth and guards (Splinter Cell Blacklist, Thief, Kenshi)
- A sharp centre cone plus a wide, slower peripheral zone; an awareness meter that fills by distance, peripheral or central sight, light, crouch and stillness; line of sight tested by rays.
- Sneaking is a trained skill; clothing and carried weight change it (Kenshi).
- https://www.gdcvault.com/play/1020195/Modeling-AI-Perception-and-Awareness
- https://kenshi.fandom.com/wiki/Stealth

## Wolf packs (Muro et al. 2011)
- Two rules give tracking, encirclement and ambush without a leader: close to a safe distance; then move away from packmates.
- https://phys.org/news/2011-10-wolf-strategy-simple.html

## Snakes (Hirose serpenoid curve)
- Body curvature is a sine along its length; each segment follows the path of the head; the belly slides forward easily and resists sliding sideways.
- https://core.ac.uk/download/357521975.pdf
- https://ccl.northwestern.edu/cm/models/snake/info.html

## Animation (Overgrowth, physics lean)
- Lean follows centripetal acceleration; few key poses with spring smoothing.
- https://docs.vulkan.org/tutorial/latest/Advanced_glTF/Procedural_Animation_IK/06_physics_driven_lean.html
- https://www.gdcvault.com/play/1020583/Animation-Bootcamp-An-Indie-Approach
