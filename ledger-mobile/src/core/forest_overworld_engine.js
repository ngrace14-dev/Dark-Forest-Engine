/**
 * Compatibility re-export for `src/core/forest_overworld_engine.js`
 * Exports canonical `WORLD_CONSTANTS` and `ForestOverworldEngine` from `commander_engine.js`.
 */
export {
    WORLD_CONSTANTS,
    bigIntSqrt,
    computeRadialDistSqBig,
    classifyRadialBiomeBig,
    evaluateMountainOpticalZone,
    clampCoordsToWorldOuterRadius,
    computeRadialTelemetry
} from './world_constants.js';
import CommanderEngine from './commander_engine.js';
export const ForestOverworldEngine = CommanderEngine.ForestOverworldEngine;
export default ForestOverworldEngine;
