// ============================================================================
// Dark Forest Engine - Isolated Living Renderer Barrel Export
// File: src/render_core/index.js
// ============================================================================

import { PaletteManager, NES_CRIMSON_PALETTE, BIOME_VISUAL_STYLES } from './palette_manager.js';
import { RenderHooks, createRenderHooks } from './render_hooks.js';
import { SpriteCache, createSpriteCache } from './sprite_cache.js';
import { RendererCore } from './canvas_renderer.js';
import { UltraHD4KRenderer } from './renderer_4k.js';
import { RigController, BODY_PLANS, animateChassis, getRequiredNodesForPlan, bindExternalGlbToChassis } from './rig_controller.js';

const rootScope = typeof window !== 'undefined' ? window : globalThis;
rootScope.DarkForestRenderer = RendererCore;
rootScope.RenderHooks = RenderHooks;
rootScope.UltraHD4KRenderer = UltraHD4KRenderer;
rootScope.RigController = RigController;

export {
    RendererCore,
    UltraHD4KRenderer,
    RigController,
    BODY_PLANS,
    animateChassis,
    getRequiredNodesForPlan,
    bindExternalGlbToChassis,
    RenderHooks,
    createRenderHooks,
    PaletteManager,
    NES_CRIMSON_PALETTE,
    BIOME_VISUAL_STYLES,
    SpriteCache,
    createSpriteCache
};

export default RendererCore;
