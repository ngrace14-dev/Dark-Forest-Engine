# Refinement plans: where each stands (27 December 2026)

Marks: **done** (built and tested headless), **partly**, **to do**. Nothing here has yet been played by a person.

## Ten beta passes: movement and combat against Diablo III, Dragon's Dogma 2 and Kenshi
| # | Pass | State | What is left |
|---|---|---|---|
| 1 | Run, stop and turn response | done | Judge the feel by hand |
| 2 | Strike timing, input buffer, cancel on movement | done | Strikes land at 0.43–0.5 s, slower than Diablo III on purpose (heavy combat) |
| 3 | Acrobatics: directed dodge, sprint roll, landing roll, dodge buffer | done | Sprint slide needs its own pose |
| 4 | Guards: sight cone, noise, light, search, alarm, takedown | done | Patrol routes, guard voices |
| 5 | Wolf packs | done, with a howl | Better night visibility |
| 6 | Snakes | done | The World Eater boss (user's Meshy parts not yet used) |
| 7 | Farming: ore, stone, timber, herbs, and their uses (forge, cook, salve, sell: `-` key) | done | Uses for stone, pelts and hide beyond selling |
| 8 | Weapon families | done | Swing sets of their own for dagger, axe and spear; crossbow reload |
| 9 | Climbing large monsters, physics reactions (Dragon's Dogma 2) | to do | Largest gap against Dragon's Dogma 2 |
| 10 | Performance and visuals | partly | Lite build made; needs testing on the target laptop |

## Ten passes: class armour and weapons
| # | Pass | State |
|---|---|---|
| 1 | Concept sheets per class and tier | done |
| 2 | Common to mythic and an evil mythic set: knight, barbarian, rogue, healer, druid, rune master | done |
| 3 | Norse high-fantasy set, common to ultima | done: five armour sets and six weapons; some shoulders stretch in two-handed stances |
| 4 | Rigging and in-game wearing (Armoury, `\` key) | done |
| 5 | Material response (no more black metal) | done |
| 6 | Weapons held in the hand | done; check grips in motion |
| 7 | Weapon stats in the item catalogue | done |
| 8 | Where each set drops or is crafted | partly: common weapons are forged; the rest is a design decision |
| 9 | Set bonuses and class skills | to do |
| 10 | Clipping and cloth motion | to do |

## Ten passes: runic magic (Solo Leveling shaped career, lore-bible end game)
| # | Pass | State |
|---|---|---|
| 1 | Eight tiers with trials | done |
| 2 | Core runes | done |
| 3 | Bindrunes and backfire | done |
| 4 | Daily trial and carving points | done |
| 5 | Echoes of the fallen | done |
| 6 | End-game magics: Spatial-Fold, Photonic Containment, Anchor Tether, Champion's Code | done |
| 7 | Cast animation and effects polish | done: rune circle, sparks, bolt trail; cast pose still to tune by eye |
| 8 | Enemy reactions to magic (fear, law, hunting mages) | partly: townsfolk flee, watch warns then adds heat, bandits and wolves break; mage hunters to do |
| 9 | Carvers in the city as teachers and quest givers | done: two carvers, lessons, work drawn from live threats |
| 10 | Balance from real play | to do |

## What the comparisons say
- Diablo III's base run is about 6 yards (5.5 m) a second and it drops wind-up so presses answer at once. Dark Forest jogs at 3.6 m/s and sprints at 6.6 m/s, keeping a realistic pace and a heavier swing.
- Dragon's Dogma 2 leans on physics and terrain (slopes and height matter) and on climbing giant foes. Dark Forest has neither yet.
- Kenshi: skills grow by use, gathering feeds survival, death stays. The first two are in; permadeath was already the design.

Sources: see `aaa_reference_targets.md`; https://diablo.fandom.com/wiki/Movement_Speed ; https://www.pcgames.de/Diablo-3-Spiel-21367/News/Animations-gameplay-feel-Wyatt-Cheng-1562506/ ; https://wccftech.com/dragons-dogma-2-will-be-a-fantasy-world-simulation-game-with-more-emphasis-on-physics/
