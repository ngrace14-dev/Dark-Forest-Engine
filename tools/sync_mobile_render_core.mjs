import fs from 'node:fs';
import path from 'node:path';

const files = [
    'core/asset_registry.js',
    'core/runic_system_3d.js',
    'render_core/index.js',
    'render_core/combat_vfx.js',
    'render_core/motion_blocks.js',
    'render_core/weather_and_grass_vfx.js',
    'render_core/gathering_and_hitbox_vfx.js',
    'render_core/placement_vfx.js',
    'render_core/viewport_3d.js',
    'render_core/isometric_proxy_vfx.js',
    'render_core/planar_shadow_vfx.js',
    'render_core/ground_effect_vfx.js',
    'render_core/small_magic_perf.js',
    'render_core/small_magic_vfx.js',
    'render_core/mob_rush_vfx.js',
    'render_core/alaskan_sky_vfx.js',
    'render_core/roman_highway_vfx.js',
    'render_core/maple_autumn_vfx.js',
    'render_core/texture_remesher.js',
    'render_core/capital_placeholder_slots.js',
    'render_core/campground_vfx.js',
    'render_core/procedural_forest.js',
    'render_core/env_master_shaders.js',
    'render_core/kinematics/presets.js',
    'render_core/kinematics/glb_retargeter.js',
    'render_core/kinematics/female_mannequin_builder.js',
    'render_core/kinematics/studio_rig_builder.js',
    'render_core/kinematics/bridge.js',
    'render_core/kinematics/index.js',
    'render_core/kinematics/solver.js',
    'render_core/kinematics/maneuvers.js',
    'render_core/kinematics/damage.js',
    'render_core/kinematics/wall_run.js',
    'render_core/kinematics/jump_physics.js',
    'render_core/kinematics/huntsman_swarm_rig.js',
    'render_core/kinematics/weapon_stances.js',
    'render_core/kinematics/biomech_melee.js',
    'render_core/kinematics/shoulder_rcm.js',
    'render_core/kinematics/magic_poses.js',
    'render_core/kinematics/action_poses.js',
    'systems/spline_pathing_engine.js',
    'systems/resource_gathering_and_hitbox.js',
    'systems/speed_sense.js',
    'systems/procedural_placement.js',
    'systems/dialogue_juice.js',
    'systems/weave_engine.js',
    'systems/story_loop_engine.js',
    'systems/actor_category_registry.js',
    'systems/ground_effect_subsystem.js',
    'systems/mob_rush_arena.js',
    'systems/astronomy_engine.js',
    'systems/item_and_magic_catalog.js',
    'systems/living_ecology_director.js'
];

for (const rel of files) {
    const src = path.resolve('src', rel);
    const dst = path.resolve('ledger-mobile/src', rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
}
console.log(`Synced ${files.length} render_core/asset files -> ledger-mobile/src/`);
