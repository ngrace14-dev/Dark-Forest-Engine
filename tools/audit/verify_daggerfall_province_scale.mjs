import assert from 'assert';
import { WORLD_CONSTANTS } from '../../src/core/world_constants.js';

try {
    assert.strictEqual(WORLD_CONSTANTS.WORLD_DIAMETER_MILES, 500000n, 'World diameter must be 500,000 miles');
    console.log('✅ Province Scale Verified (500k miles)');
} catch (e) {
    console.error('❌ Audit Failed:', e.message);
    process.exit(1);
}