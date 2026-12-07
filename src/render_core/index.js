// ============================================================================
// Dark Forest Engine - Isolated Living Renderer Barrel Export
// File: src/render_core/index.js
// ============================================================================

import { PaletteManager, NES_CRIMSON_PALETTE, BIOME_VISUAL_STYLES } from './palette_manager.js';
import { RenderHooks, createRenderHooks } from './render_hooks.js';
import { SpriteCache, createSpriteCache } from './sprite_cache.js';
import { RendererCore } from './canvas_renderer.js';
import { UltraHD4KRenderer } from './renderer_4k.js';
import { RigController, BODY_PLANS, animateChassis, getRequiredNodesForPlan, bindExternalGlbToChassis, buildKenshiAnatomyHitboxes, normalizeGlbToUnitBox, injectCreatureVertexShader, applyBloodlineTintAndTitanGlow, bindMeshyGlb } from './rig_controller.js';
import { StructuralProjection, STRUCTURAL_SCALE, STRUCTURAL_CATALOG_64, buildCapitalCoreLayout, projectGridTo64BitGroup } from './structural_projection.js';
import { AssetRegistry, ASSET_MANIFEST, BLOODLINE_TINTS } from '../core/asset_registry.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.DarkForestRenderer = RendererCore;
rootScope.RenderHooks = RenderHooks;
rootScope.UltraHD4KRenderer = UltraHD4KRenderer;
rootScope.RigController = RigController;
rootScope.StructuralProjection = StructuralProjection;
rootScope.AssetRegistry = AssetRegistry;

export {
    RendererCore,
    UltraHD4KRenderer,
    RigController,
    BODY_PLANS,
    animateChassis,
    getRequiredNodesForPlan,
    bindExternalGlbToChassis,
    buildKenshiAnatomyHitboxes,
    normalizeGlbToUnitBox,
    injectCreatureVertexShader,
    applyBloodlineTintAndTitanGlow,
    bindMeshyGlb,
    AssetRegistry,
    ASSET_MANIFEST,
    BLOODLINE_TINTS,
    StructuralProjection,
    STRUCTURAL_SCALE,
    STRUCTURAL_CATALOG_64,
    buildCapitalCoreLayout,
    projectGridTo64BitGroup,
    RenderHooks,
    createRenderHooks,
    PaletteManager,
    NES_CRIMSON_PALETTE,
    BIOME_VISUAL_STYLES,
    SpriteCache,
    createSpriteCache
};

export default RendererCore;
