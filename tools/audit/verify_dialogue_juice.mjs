// ============================================================================
// Verification Script: 5-Step Actor Dialogue Juice Pipeline
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
    DialogueJuiceEngine,
    DIALOGUE_STEPS_DEFAULT,
    DIALOGUE_MOODS,
    getVoiceProfile,
    parseDialogueScript,
    stripDialogueMarkup,
    computeCharDelay,
    computeVoiceBlipParams,
    formatActorDialogueLine
} from '../../src/systems/dialogue_juice.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

console.log('=== Dark Forest Engine: 5-Step Actor Dialogue Juice Verification ===');

// 1. Markup Parser & Plain-Text Stripping
const sample = '[happy]Welcome, {wave}seeker!{/wave}\n[thinking]...Wait.[pause]\n[angry]Who ate {shake}{red}CAKE?!{/red}{/shake}';
const tokens = parseDialogueScript(sample, 240);
assert.ok(tokens.some(t => t.type === 'emotion' && t.value === 'happy'));
assert.ok(tokens.some(t => t.type === 'emotion' && t.value === 'angry'));
assert.ok(tokens.some(t => t.type === 'pause' && t.duration === 360));
assert.ok(tokens.some(t => t.type === 'char' && t.effects.includes('shake') && t.color === 'red'));
assert.equal(stripDialogueMarkup(sample), 'Welcome, seeker!\n...Wait.\nWho ate CAKE?!');

// 2. Punctuation Pause & Voice Synth Parameter Calculation
assert.equal(computeCharDelay(',', ' ', DIALOGUE_STEPS_DEFAULT, 28, 240), Math.round(240 * 0.72));
assert.equal(computeCharDelay('.', '?', DIALOGUE_STEPS_DEFAULT, 28, 240), Math.round(240 * 0.45));
assert.equal(computeCharDelay('A', 'B', { ...DIALOGUE_STEPS_DEFAULT, typewriter: false }, 28, 240), 0);

const guardProf = getVoiceProfile('GUARD');
const angryBlip = computeVoiceBlipParams('angry', 65, guardProf, 0.5);
const happyBlip = computeVoiceBlipParams('happy', 65, guardProf, 0.5);
assert.ok(happyBlip.freq > angryBlip.freq, 'Happy inflection pitch must exceed angry inflection pitch');

// 3. Dark Forest Actor Line Formatting
const guardLine = formatActorDialogueLine({ role: 'GUARD' }, 'Halt! 120 Heat under your name.', { heat: 120 });
assert.ok(guardLine.startsWith('[angry]') && guardLine.includes('{shake}{red}120 Heat{/red}{/shake}'));
const merchLine = formatActorDialogueLine({ role: 'MERCHANT' }, 'Looking to buy barrier fuel or sell Fact Dossiers?', { heat: 0 });
assert.ok(merchLine.startsWith('[happy]') && merchLine.includes('{gold}{wave}'));

// 4. Compiled Monolith Parity Check (kinematics_lab.html & beta_monolith.html)
for (const file of ['kinematics_lab.html', 'beta_monolith.html']) {
    const html = fs.readFileSync(path.join(rootDir, 'monoliths/exports', file), 'utf8');
    assert.ok(html.includes('DialogueJuiceEngine'), `${file} must bundle DialogueJuiceEngine`);
    const match = html.match(/<script>([\s\S]*)<\/script>/);
    assert.ok(match, `${file} must contain main script`);
    const klMockEl = () => ({
        innerHTML: '', textContent: '', style: {}, value: '1.95',
        classList: { add() {}, remove() {}, toggle() {} },
        appendChild() {}, addEventListener() {}, removeEventListener() {},
        getAttribute() { return null; }
    });
    const ctx = {
        console, Math, Date, Set, Map, Float32Array, Uint32Array, Uint8Array, Uint16Array, Int32Array,
        ArrayBuffer, DataView, JSON, Object, Array, String, Number, Boolean, Error, RangeError, RegExp, URL,
        performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem: () => {} },
        requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, setTimeout, clearTimeout,
        innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
        addEventListener() {}, removeEventListener() {},
        document: {
            readyState: 'loading',
            getElementById: () => klMockEl(),
            createElement: () => ({ width: 64, height: 64, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillStyle: '', fillRect() {} }) }),
            querySelectorAll: () => [], addEventListener() {}
        }
    };
    ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
    const vmCtx = vm.createContext(ctx);
    vm.runInContext(match[1], vmCtx);
    assert.ok(ctx.DialogueJuiceEngine, `${file} VM must expose DialogueJuiceEngine`);
    if (file === 'beta_monolith.html') {
        const out = vm.runInContext('({ gs: GameState, sfx: BetaSFX, dr: DialogueRegistry, ui: BetaUI, wn: WorldNodesSystem })', vmCtx);
        assert.equal(out.gs.fxSettings.dialogueTypewriter, true);
        assert.equal(out.gs.fxSettings.dialogueSpeaker, true);
        assert.equal(typeof out.sfx.playDialogueBlip, 'function');
        assert.equal(typeof out.ui._playDialogueJuiceLine, 'function');
        const merch = out.wn.actors.find(a => a.role === 'MERCHANT') || out.wn.actors[0];
        out.dr.openForActor(merch);
        assert.ok(out.dr.currentRawLine && out.dr.currentVoiceProfile, 'DialogueRegistry.openForActor must populate currentRawLine and currentVoiceProfile');
    } else {
        const rigName = vm.runInContext(`
            Object.defineProperty(THREE, 'WebGLRenderer', { configurable: true, value: class { constructor() { this.domElement = { style: {}, addEventListener() {}, removeEventListener() {} }; this.shadowMap = {}; } setSize() {} setPixelRatio() {} render() {} dispose() {} } });
            LabScene.init(); LabRig.init(); LabUI.init();
            LabRig.ctrl.rig.root.name;
        `, vmCtx);
        assert.equal(rigName, 'studio_seeker_rig', 'kinematics_lab.html LabScene/LabRig/LabUI.init() must succeed with mock DOM');
    }
}

console.log('✅ ALL 5-STEP ACTOR DIALOGUE JUICE CHECKS PASSED.');
