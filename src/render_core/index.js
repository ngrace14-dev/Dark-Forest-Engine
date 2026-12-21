// ============================================================================
// Dark Forest Engine - Isolated Living Renderer Barrel Export
// File: src/render_core/index.js
// ============================================================================

import { PaletteManager, NES_CRIMSON_PALETTE, BIOME_VISUAL_STYLES } from './palette_manager.js';
import { RenderHooks, createRenderHooks } from './render_hooks.js';
import { SpriteCache, createSpriteCache } from './sprite_cache.js';
import { RendererCore } from './canvas_renderer.js';
import { UltraHD4KRenderer, ProceduralSurfaceManager } from './renderer_4k.js';
import { ProceduralForestSystem, makeForestSeededRandom, hash2, valueNoise2D, fbm2D, ridgedNoise2D, SLOPE_ASPECT_DEFAULTS, sampleTerrainNormal, computeSlopeAspectFactor } from './procedural_forest.js';
import { EnvMasterShaders, ENV_TECH_STANDARDS, LANDSCAPE_LAYER_DEFS } from './env_master_shaders.js';
import { RigController, BODY_PLANS, BONE_ALIASES, AnimationClipRegistry, animateChassis, animateWithClipOrChassis, getRequiredNodesForPlan, bindExternalGlbToChassis, buildKenshiAnatomyHitboxes, normalizeGlbToUnitBox, injectCreatureVertexShader, applyBloodlineTintAndTitanGlow, bindMeshyGlb } from './rig_controller.js';
import { StructuralProjection, STRUCTURAL_SCALE, STRUCTURAL_CATALOG_64, buildCapitalCoreLayout, projectGridTo64BitGroup } from './structural_projection.js';
import { TomographicLayer1Atlas, TomographicLayer2GpuSlicer, TomographicLayer3Shader, TomographicPipeline } from './tomographic_pipeline.js';
import { InputManager, createInputManager } from './input_manager.js';
import { RuntimeLoop, createGameLoop, createHudDiffCache } from './runtime_loop.js';
import { Viewport3DCore, CameraRig3D, createContactShadowFactory, FOLLOW_CAMERA_MODES, FOLLOW_CAMERA_PROFILES, smoothDampVec3, createSmoothFollowCamera } from './viewport_3d.js';
import { CombatVfxEngine, SWIPE_PALETTE_DEFS, JUICY_WEAPON_ANIMS, evaluateJuicyWeaponSwing } from './combat_vfx.js';
import { MotionBlocksEngine, MOTION_BLOCK_LIBRARY, ROLE_MOTION_PRESETS } from './motion_blocks.js';
import { WeatherAndGrassVfx, WEATHER_MODES, WEATHER_AND_GRASS_DEFAULTS, createWeatherAudioEngine, createGrassBladeGeo, createGpuGrassMaterials, createGpuGrassField, createWeatherSystem, stepWeatherSystem, createExplodingBarrel, stepExplodingBarrel } from './weather_and_grass_vfx.js';
import { GatheringAndHitboxVfx, createGatherableNodeMesh, syncGatherableNodeVisuals, stepGatherableNodeJuice, createHitboxDebugPair, createLavaCoreGolemRig, createTransientFxManager } from './gathering_and_hitbox_vfx.js';
import { PlacementVfx, getPlacementSharedMaterials, buildKenshiStructureMesh, createGhostPreview, updateGhostPreview, createPlacementEffectsManager, createWeavePortalMesh, updateWeavePortalMesh, createGrimoireTomeMesh, updateGrimoireTomeMesh } from './placement_vfx.js';
import { CampgroundVfx, EARTH_STEPS_DEFAULT, FIRE_STEPS_DEFAULT, WATER_STEPS_DEFAULT, createEarthMagicSystem, createCampfireSystem, createWaterJumpSystem } from './campground_vfx.js';
import { IsometricProxyVfx, ISOMETRIC_ART_DEFAULTS, projectIsometricUV, createIllustratedProxyTexture, createIsometricProxyMaterial, createIsometricProxyProp } from './isometric_proxy_vfx.js';
import { PlanarShadowVfx, PLANAR_SHADOW_DEFAULTS, GLSL_PLANAR_SHADOW_WPO, computePlanarShadowWPO, createPlanarShadowMaterial, createPlanarShadowManager } from './planar_shadow_vfx.js';
import { GroundEffectVfx, GROUND_RT_DEFAULTS, evaluateTexelMask, createGroundEffectRenderer } from './ground_effect_vfx.js';
import { SmallMagicPerf, SMALL_MAGIC_QUALITY_SETS, SMALL_MAGIC_GRADES, SMALL_MAGIC_BUDGET_MOST, gradeNamed, qualityOf, createCullView, freezeStaticObject, onlyShownObject, createFrameBudget } from './small_magic_perf.js';
import { SmallMagicVfx, SMALL_MAGIC_SIGIL_GLSL, SMALL_MAGIC_BLAST_HEIGHTS, SMALL_MAGIC_BLAST_RADII, SMALL_MAGIC_BLAST_SIDES, createRuneAtlasTexture, strokeGlare, createSmallMagicStrokes, createProceduralWildflowers, createSmallMagicSpells } from './small_magic_vfx.js';
import { MobRushVfx, createMobRushArena3D } from './mob_rush_vfx.js';
import { AlaskanSkyVfx, ALASKAN_SKY_LOD, generateProceduralStarAtlas, createAlaskanSkySystem } from './alaskan_sky_vfx.js';
import { RomanHighwayVfx, ROMAN_HIGHWAY_DEFAULTS, createRomanHighwayTreadmill, createBetaKingsChainHighway } from './roman_highway_vfx.js';
import { MapleAutumnVfx, MAPLE_AUTUMN_PALETTE, MAPLE_ABILITY_CATALOG, evalSWaveDisplacement, evalDissolveMask, evalMapleColorRamp, createMapleLeafGeo, createMapleAutumnSystem, MAPLE_SWAVE_BEAM_VERT, MAPLE_SWAVE_BEAM_FRAG } from './maple_autumn_vfx.js';
import { TextureRemesher, RemeshWrapMode, REMESH_DEFAULTS, CpuTextureBuffer, blendSkinInfluences, remeshGeometryToTexture, remeshMeshToTexture } from './texture_remesher.js';
import { AstronomyEngine, ALASKAN_LOCATIONS, AURORA_PALETTES_HEX, STAR_CATALOG, CONSTELLATION_LINES, CONSTELLATION_NAMES, createAlaskanSkyState, updateEphemeris, buildSkyExportJson } from '../systems/astronomy_engine.js';
import {
    KINEMATICS_CONSTANTS, LOOMIS_8_HEAD_CANON, STUDIO_SOLVER_DEFAULTS, kClamp, kSmoothstep, kNormalizeAngle, kLerpAngle,
    aimBoneInParentSpace, solveTwoBoneIKWorld, invertPoleVectorSafe, createFootState, snapFootState, updateFootStep, solveAndApplyLeg, solveAndApplyArm,
    STANCE_CONFIGS, WEAPON_CONFIGS, OFFHAND_OPTIONS, QUAD_PROPS, MASTER_KEYFRAME_SHEETS, CONFLICTING_RELIC_ANIMS, MotionRegistry,
    createLoomisHeadGeometry, createLoomisRibcageGeometry, createLoomisPelvisGeometry, createAnatomicalCalfGeometry, createDoorstopFootGeometry,
    buildStudioMaterials, buildStudioCharacterRig, enableStudioShadows, buildStudioArsenal, updateStudioEquipmentVisibility, applyBarbarianVisualState, applyArmorPalette, applyKenshiGearSlots, animateStudioNpcRig, remeshRigToTextures, buildWingPair, updateWingKinematics, buildQuadrupedRig, configureQuadrupedSpecies,
    stepDodgeManeuver, stepParkourManeuver,
    SEVERABLE_LIMBS, ALL_LIMB_ZONES, LIMB_HITBOX_SPECS, createDamageState, computeMobilityModifiers, attachBodyPartHitboxMeshes, setBodyHitboxesVisible, syncBodyPartHitboxColors, extractRigBodyPartCapsules, severLimb, applyLimbDamage, attachProsthetic, cauterizeAndBandageAll, healAllLimbs, stepDroppedLimbsAndBlood, DamageRegistry,
    createGlbRetargetState, mapHumanoidBones, buildBindDataFromMapped, attachGltfToRetargetState, clearGlbRetargetState, retargetProceduralPoseToGlb, keepHandOutsideTorso, exportBoneMappingNames, applyBoneMappingByNames,
    WALL_RUN_DEFAULTS, detectLateralWall, applyWallRunVelocity, executeWallJump, stepCoyoteTimer, computeSpeedFov, raycastObbWall, raycastSettlementWalls, WallRunEngine,
    JUMP_PRESETS, createJumpState, stepJumpPhysics, computeFourStepFootIK, JumpPhysicsEngine,
    HUNTSMAN_SWARM_CONSTANTS, createBlackSmokeTexture, createSculpted3DLeafGeo, createSmokeCardGeo, createBoltCardGeo, createLightningBoltFrames, buildHuntsmanSwarmRig, createHuntsmanSwarmController,
    COMBAT_STYLE_DEFAULTS, WEAPON_IDLE_STANCES, COMBAT_SETS, STANCE_OPENERS, WeaponStancesEngine, getWeaponCategoryForType, getMoveDef, makeDefaultPoseSnapshot, slerpDir3, blendBladeDirSafe, blendRecoverBladeDir,
    BIOMECH_WEAPON_CLASSES, BIOMECH_WEIGHT_PROFILES, SWEEP_EDGE_ROLL, BIOMECH_CONFIG_DEFAULTS, BIOMECH_ATTACK_LIBRARY, BIOMECH_KEYFRAMES, getBiomechEffectiveDuration, getBiomechFrameData, remapHeavyCombatTime, evalPlateauWindow, evalBiomechMeleePose, stepWeaponMassAndParrySpring, computeKenshiBlockStats, evaluateKenshiBlockAttempt, computeAutoBlockGuardZone, evaluateSteelClash, computeTipLeadMetrics, computeBallisticTrajectory, BiomechMeleeEngine,
    SHOULDER_EXO_CONSTANTS, SCISSOR_BAR_PAIRS, makeShoulderExoskeleton, updateScapulaSocket, solveShoulderScissorRCM, updateShoulderMechanism, SHOULDER_TREMOR_DEFAULTS, evalShoulderTremorOffset, ShoulderRcmEngine,
    MAGIC_SCHOOL_CATEGORIES, MAGIC_POSE_CATALOG, MAGIC_SPELL_ANIM_MAP, RUNE_TRACE_KEYFRAMES, RUNE_LOCK_KEYFRAMES, TALLY_GRIP_KEYFRAMES, SPINE_WAVE_PHASE_OFFSETS, getMagicAnimForSpell, evalLogSpiralTarget, evalViscousTensionCurve, evalSerpentineSpineWave, evalScalarFluxScale, evalVoidInversionWeight, evalMagicPoseState, MagicPosesEngine,
    ACTION_ATTACK_CATALOG, ANIME_LOCOMOTION_POSTURES, CARRY_MODES, evalAnimeLocomotionPosture, evalActionAttackPose, evalProneCrawlCycle, evalWallRunCycle, evalCarryLocomotion, evalDodgeRollKeyframes, ActionPosesEngine,
    createKinematicsController, KinematicsBridge
} from './kinematics/index.js';
import { AssetRegistry, ASSET_MANIFEST, AAA_ENV_MANIFEST, ACTOR_CATEGORY_FRAME_MANIFEST, SKY_TEXTURE_MANIFEST, ROOT_TEXTURE_SHEETS, BLOODLINE_TINTS, LOCAL_ASSET_ROOT } from '../core/asset_registry.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.DarkForestRenderer = RendererCore;
rootScope.RenderHooks = RenderHooks;
rootScope.UltraHD4KRenderer = UltraHD4KRenderer;
rootScope.ProceduralSurfaceManager = ProceduralSurfaceManager;
rootScope.ProceduralForestSystem = ProceduralForestSystem;
rootScope.RigController = RigController;
rootScope.StructuralProjection = StructuralProjection;
rootScope.TomographicLayer1Atlas = TomographicLayer1Atlas;
rootScope.TomographicLayer2GpuSlicer = TomographicLayer2GpuSlicer;
rootScope.TomographicLayer3Shader = TomographicLayer3Shader;
rootScope.TomographicPipeline = TomographicPipeline;
rootScope.InputManager = InputManager;
rootScope.RuntimeLoop = RuntimeLoop;
rootScope.Viewport3DCore = Viewport3DCore;
rootScope.CameraRig3D = CameraRig3D;
rootScope.KinematicsBridge = KinematicsBridge;
rootScope.MagicPosesEngine = MagicPosesEngine;
rootScope.ActionPosesEngine = ActionPosesEngine;
rootScope.BiomechMeleeEngine = BiomechMeleeEngine;
rootScope.WallRunEngine = WallRunEngine;
rootScope.JumpPhysicsEngine = JumpPhysicsEngine;
rootScope.MotionRegistry = MotionRegistry;
rootScope.CombatVfxEngine = CombatVfxEngine;
rootScope.MotionBlocksEngine = MotionBlocksEngine;
rootScope.WeatherAndGrassVfx = WeatherAndGrassVfx;
rootScope.GatheringAndHitboxVfx = GatheringAndHitboxVfx;
rootScope.PlacementVfx = PlacementVfx;
rootScope.CampgroundVfx = CampgroundVfx;
rootScope.IsometricProxyVfx = IsometricProxyVfx;
rootScope.PlanarShadowVfx = PlanarShadowVfx;
rootScope.GroundEffectVfx = GroundEffectVfx;
rootScope.SmallMagicPerf = SmallMagicPerf;
rootScope.SmallMagicVfx = SmallMagicVfx;
rootScope.MobRushVfx = MobRushVfx;
rootScope.AlaskanSkyVfx = AlaskanSkyVfx;
rootScope.RomanHighwayVfx = RomanHighwayVfx;
rootScope.MapleAutumnVfx = MapleAutumnVfx;
rootScope.TextureRemesher = TextureRemesher;
rootScope.AstronomyEngine = AstronomyEngine;
rootScope.AssetRegistry = AssetRegistry;

export {
    RendererCore,
    UltraHD4KRenderer,
    ProceduralSurfaceManager,
    ProceduralForestSystem,
    makeForestSeededRandom,
    hash2,
    valueNoise2D,
    fbm2D,
    ridgedNoise2D,
    SLOPE_ASPECT_DEFAULTS,
    sampleTerrainNormal,
    computeSlopeAspectFactor,
    EnvMasterShaders,
    ENV_TECH_STANDARDS,
    LANDSCAPE_LAYER_DEFS,
    RigController,
    BODY_PLANS,
    BONE_ALIASES,
    AnimationClipRegistry,
    animateChassis,
    animateWithClipOrChassis,
    getRequiredNodesForPlan,
    bindExternalGlbToChassis,
    buildKenshiAnatomyHitboxes,
    normalizeGlbToUnitBox,
    injectCreatureVertexShader,
    applyBloodlineTintAndTitanGlow,
    bindMeshyGlb,
    InputManager,
    createInputManager,
    RuntimeLoop,
    createGameLoop,
    createHudDiffCache,
    Viewport3DCore,
    CameraRig3D,
    createContactShadowFactory,
    FOLLOW_CAMERA_MODES,
    FOLLOW_CAMERA_PROFILES,
    smoothDampVec3,
    createSmoothFollowCamera,
    CombatVfxEngine,
    SWIPE_PALETTE_DEFS,
    JUICY_WEAPON_ANIMS,
    evaluateJuicyWeaponSwing,
    MotionBlocksEngine,
    MOTION_BLOCK_LIBRARY,
    ROLE_MOTION_PRESETS,
    WeatherAndGrassVfx,
    WEATHER_MODES,
    WEATHER_AND_GRASS_DEFAULTS,
    createWeatherAudioEngine,
    createGrassBladeGeo,
    createGpuGrassMaterials,
    createGpuGrassField,
    createWeatherSystem,
    stepWeatherSystem,
    createExplodingBarrel,
    stepExplodingBarrel,
    GatheringAndHitboxVfx,
    createGatherableNodeMesh,
    syncGatherableNodeVisuals,
    stepGatherableNodeJuice,
    createHitboxDebugPair,
    createLavaCoreGolemRig,
    createTransientFxManager,
    PlacementVfx,
    getPlacementSharedMaterials,
    buildKenshiStructureMesh,
    createGhostPreview,
    updateGhostPreview,
    createPlacementEffectsManager,
    createWeavePortalMesh,
    updateWeavePortalMesh,
    createGrimoireTomeMesh,
    updateGrimoireTomeMesh,
    CampgroundVfx,
    EARTH_STEPS_DEFAULT,
    FIRE_STEPS_DEFAULT,
    WATER_STEPS_DEFAULT,
    createEarthMagicSystem,
    createCampfireSystem,
    createWaterJumpSystem,
    IsometricProxyVfx,
    ISOMETRIC_ART_DEFAULTS,
    projectIsometricUV,
    createIllustratedProxyTexture,
    createIsometricProxyMaterial,
    createIsometricProxyProp,
    PlanarShadowVfx,
    PLANAR_SHADOW_DEFAULTS,
    GLSL_PLANAR_SHADOW_WPO,
    computePlanarShadowWPO,
    createPlanarShadowMaterial,
    createPlanarShadowManager,
    GroundEffectVfx,
    GROUND_RT_DEFAULTS,
    evaluateTexelMask,
    createGroundEffectRenderer,
    SmallMagicPerf,
    SMALL_MAGIC_QUALITY_SETS,
    SMALL_MAGIC_GRADES,
    SMALL_MAGIC_BUDGET_MOST,
    gradeNamed,
    qualityOf,
    createCullView,
    freezeStaticObject,
    onlyShownObject,
    createFrameBudget,
    SmallMagicVfx,
    SMALL_MAGIC_SIGIL_GLSL,
    SMALL_MAGIC_BLAST_HEIGHTS,
    SMALL_MAGIC_BLAST_RADII,
    SMALL_MAGIC_BLAST_SIDES,
    createRuneAtlasTexture,
    strokeGlare,
    createSmallMagicStrokes,
    createProceduralWildflowers,
    createSmallMagicSpells,
    MobRushVfx,
    createMobRushArena3D,
    AlaskanSkyVfx,
    ALASKAN_SKY_LOD,
    generateProceduralStarAtlas,
    createAlaskanSkySystem,
    RomanHighwayVfx,
    ROMAN_HIGHWAY_DEFAULTS,
    createRomanHighwayTreadmill,
    createBetaKingsChainHighway,
    MapleAutumnVfx,
    MAPLE_AUTUMN_PALETTE,
    MAPLE_ABILITY_CATALOG,
    evalSWaveDisplacement,
    evalDissolveMask,
    evalMapleColorRamp,
    createMapleLeafGeo,
    createMapleAutumnSystem,
    MAPLE_SWAVE_BEAM_VERT,
    MAPLE_SWAVE_BEAM_FRAG,
    TextureRemesher,
    RemeshWrapMode,
    REMESH_DEFAULTS,
    CpuTextureBuffer,
    blendSkinInfluences,
    remeshGeometryToTexture,
    remeshMeshToTexture,
    AstronomyEngine,
    ALASKAN_LOCATIONS,
    AURORA_PALETTES_HEX,
    STAR_CATALOG,
    CONSTELLATION_LINES,
    CONSTELLATION_NAMES,
    createAlaskanSkyState,
    updateEphemeris,
    buildSkyExportJson,
    KINEMATICS_CONSTANTS,
    LOOMIS_8_HEAD_CANON,
    STUDIO_SOLVER_DEFAULTS,
    kClamp,
    kSmoothstep,
    kNormalizeAngle,
    kLerpAngle,
    aimBoneInParentSpace,
    solveTwoBoneIKWorld,
    invertPoleVectorSafe,
    createFootState,
    snapFootState,
    updateFootStep,
    solveAndApplyLeg,
    solveAndApplyArm,
    STANCE_CONFIGS,
    WEAPON_CONFIGS,
    OFFHAND_OPTIONS,
    QUAD_PROPS,
    MASTER_KEYFRAME_SHEETS,
    CONFLICTING_RELIC_ANIMS,
    MotionRegistry,
    createLoomisHeadGeometry,
    createLoomisRibcageGeometry,
    createLoomisPelvisGeometry,
    createAnatomicalCalfGeometry,
    createDoorstopFootGeometry,
    buildStudioMaterials,
    buildStudioCharacterRig,
    enableStudioShadows,
    buildStudioArsenal,
    updateStudioEquipmentVisibility,
    applyBarbarianVisualState,
    applyArmorPalette,
    applyKenshiGearSlots,
    animateStudioNpcRig,
    remeshRigToTextures,
    buildWingPair,
    updateWingKinematics,
    buildQuadrupedRig,
    configureQuadrupedSpecies,
    stepDodgeManeuver,
    stepParkourManeuver,
    SEVERABLE_LIMBS,
    ALL_LIMB_ZONES,
    LIMB_HITBOX_SPECS,
    createDamageState,
    computeMobilityModifiers,
    attachBodyPartHitboxMeshes,
    setBodyHitboxesVisible,
    syncBodyPartHitboxColors,
    extractRigBodyPartCapsules,
    severLimb,
    applyLimbDamage,
    attachProsthetic,
    cauterizeAndBandageAll,
    healAllLimbs,
    stepDroppedLimbsAndBlood,
    DamageRegistry,
    createGlbRetargetState,
    mapHumanoidBones,
    buildBindDataFromMapped,
    attachGltfToRetargetState,
    clearGlbRetargetState,
    retargetProceduralPoseToGlb,
    keepHandOutsideTorso,
    exportBoneMappingNames,
    applyBoneMappingByNames,
    WALL_RUN_DEFAULTS,
    detectLateralWall,
    applyWallRunVelocity,
    executeWallJump,
    stepCoyoteTimer,
    computeSpeedFov,
    raycastObbWall,
    raycastSettlementWalls,
    WallRunEngine,
    JUMP_PRESETS,
    createJumpState,
    stepJumpPhysics,
    computeFourStepFootIK,
    JumpPhysicsEngine,
    HUNTSMAN_SWARM_CONSTANTS,
    createBlackSmokeTexture,
    createSculpted3DLeafGeo,
    createSmokeCardGeo,
    createBoltCardGeo,
    createLightningBoltFrames,
    buildHuntsmanSwarmRig,
    createHuntsmanSwarmController,
    COMBAT_STYLE_DEFAULTS,
    WEAPON_IDLE_STANCES,
    COMBAT_SETS,
    STANCE_OPENERS,
    WeaponStancesEngine,
    getWeaponCategoryForType,
    getMoveDef,
    makeDefaultPoseSnapshot,
    slerpDir3,
    blendBladeDirSafe,
    blendRecoverBladeDir,
    BIOMECH_WEAPON_CLASSES,
    BIOMECH_WEIGHT_PROFILES,
    SWEEP_EDGE_ROLL,
    BIOMECH_CONFIG_DEFAULTS,
    BIOMECH_ATTACK_LIBRARY,
    BIOMECH_KEYFRAMES,
    getBiomechEffectiveDuration,
    getBiomechFrameData,
    remapHeavyCombatTime,
    evalPlateauWindow,
    evalBiomechMeleePose,
    stepWeaponMassAndParrySpring,
    computeKenshiBlockStats,
    evaluateKenshiBlockAttempt,
    computeAutoBlockGuardZone,
    evaluateSteelClash,
    computeTipLeadMetrics,
    computeBallisticTrajectory,
    BiomechMeleeEngine,
    SHOULDER_EXO_CONSTANTS,
    SCISSOR_BAR_PAIRS,
    makeShoulderExoskeleton,
    updateScapulaSocket,
    solveShoulderScissorRCM,
    updateShoulderMechanism,
    SHOULDER_TREMOR_DEFAULTS,
    evalShoulderTremorOffset,
    ShoulderRcmEngine,
    MAGIC_SCHOOL_CATEGORIES,
    MAGIC_POSE_CATALOG,
    MAGIC_SPELL_ANIM_MAP,
    RUNE_TRACE_KEYFRAMES,
    RUNE_LOCK_KEYFRAMES,
    TALLY_GRIP_KEYFRAMES,
    SPINE_WAVE_PHASE_OFFSETS,
    getMagicAnimForSpell,
    evalLogSpiralTarget,
    evalViscousTensionCurve,
    evalSerpentineSpineWave,
    evalScalarFluxScale,
    evalVoidInversionWeight,
    evalMagicPoseState,
    MagicPosesEngine,
    ACTION_ATTACK_CATALOG,
    ANIME_LOCOMOTION_POSTURES,
    CARRY_MODES,
    evalAnimeLocomotionPosture,
    evalActionAttackPose,
    evalProneCrawlCycle,
    evalWallRunCycle,
    evalCarryLocomotion,
    evalDodgeRollKeyframes,
    ActionPosesEngine,
    createKinematicsController,
    KinematicsBridge,
    AssetRegistry,
    ASSET_MANIFEST,
    AAA_ENV_MANIFEST,
    ACTOR_CATEGORY_FRAME_MANIFEST,
    SKY_TEXTURE_MANIFEST,
    ROOT_TEXTURE_SHEETS,
    BLOODLINE_TINTS,
    LOCAL_ASSET_ROOT,
    StructuralProjection,
    STRUCTURAL_SCALE,
    STRUCTURAL_CATALOG_64,
    buildCapitalCoreLayout,
    projectGridTo64BitGroup,
    TomographicLayer1Atlas,
    TomographicLayer2GpuSlicer,
    TomographicLayer3Shader,
    TomographicPipeline,
    RenderHooks,
    createRenderHooks,
    PaletteManager,
    NES_CRIMSON_PALETTE,
    BIOME_VISUAL_STYLES,
    SpriteCache,
    createSpriteCache
};

export default RendererCore;
