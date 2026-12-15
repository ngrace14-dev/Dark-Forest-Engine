// ============================================================================
// Dark Forest Engine - 5-Step Actor Dialogue Juice Kernel
// Pure-JS, Zero-DOM, Zero-Three.js Headless Module
// File: src/systems/dialogue_juice.js
// ============================================================================

export const DIALOGUE_STEPS_DEFAULT = Object.freeze({
    typewriter: true,
    pauses: true,
    sound: true,
    effects: true,
    speaker: true
});

export const DIALOGUE_MOODS = Object.freeze(['neutral', 'happy', 'thinking', 'surprised', 'angry', 'sad']);

export const DIALOGUE_TEXT_COLORS = Object.freeze({
    red: '#f87171',
    gold: '#fbbf24',
    amber: '#f59e0b',
    blue: '#60a5fa',
    cyan: '#22d3ee',
    green: '#4ade80',
    purple: '#c084fc'
});

export const VOICE_PROFILES_BY_ROLE = Object.freeze({
    MERCHANT:   { wave: 'triangle', pitch: 320, variance: 20 },
    GUARD:      { wave: 'sawtooth', pitch: 185, variance: 14 },
    TAVERN:     { wave: 'sine',     pitch: 270, variance: 24 },
    SPECIALIST: { wave: 'square',   pitch: 390, variance: 18 },
    VILLAGER:   { wave: 'triangle', pitch: 340, variance: 22 },
    CAGE:       { wave: 'sine',     pitch: 155, variance: 12 },
    DEFAULT:    { wave: 'triangle', pitch: 310, variance: 20 }
});

export function getVoiceProfile(role = 'DEFAULT') {
    const k = String(role || 'DEFAULT').toUpperCase();
    return VOICE_PROFILES_BY_ROLE[k] || VOICE_PROFILES_BY_ROLE.DEFAULT;
}

export function parseDialogueScript(raw = '', pauseMs = 240) {
    const str = String(raw || '');
    const tokens = [];
    const activeEffects = new Set();
    const colorStack = [];
    const validEmotions = new Set(DIALOGUE_MOODS);
    const validFx = new Set(['wave', 'shake', 'bounce']);

    let i = 0;
    while (i < str.length) {
        if (str[i] === '[') {
            const closeIdx = str.indexOf(']', i);
            if (closeIdx !== -1) {
                const tag = str.slice(i + 1, closeIdx).trim().toLowerCase();
                if (validEmotions.has(tag)) {
                    tokens.push({ type: 'emotion', value: tag });
                    i = closeIdx + 1;
                    continue;
                }
                if (tag === 'pause') {
                    tokens.push({ type: 'pause', duration: Math.round(pauseMs * 1.5) });
                    i = closeIdx + 1;
                    continue;
                }
            }
        }

        if (str[i] === '{') {
            const closeIdx = str.indexOf('}', i);
            if (closeIdx !== -1) {
                const tagRaw = str.slice(i + 1, closeIdx).trim().toLowerCase();
                const isClosing = tagRaw.startsWith('/');
                const tagName = isClosing ? tagRaw.slice(1) : tagRaw;
                if (validFx.has(tagName)) {
                    if (isClosing) activeEffects.delete(tagName);
                    else activeEffects.add(tagName);
                    i = closeIdx + 1;
                    continue;
                }
                if (DIALOGUE_TEXT_COLORS[tagName]) {
                    if (isClosing) {
                        const idx = colorStack.lastIndexOf(tagName);
                        if (idx !== -1) colorStack.splice(idx, 1);
                    } else {
                        colorStack.push(tagName);
                    }
                    i = closeIdx + 1;
                    continue;
                }
            }
        }

        if (str[i] === '\n') {
            tokens.push({ type: 'newline' });
            i++;
            continue;
        }

        tokens.push({
            type: 'char',
            char: str[i],
            effects: Array.from(activeEffects),
            color: colorStack.length ? colorStack[colorStack.length - 1] : null
        });
        i++;
    }
    return tokens;
}

export function stripDialogueMarkup(raw = '') {
    return parseDialogueScript(raw)
        .map(t => (t.type === 'char' ? t.char : (t.type === 'newline' ? '\n' : '')))
        .join('');
}

export function computeCharDelay(ch, nextCh, steps = DIALOGUE_STEPS_DEFAULT, speedMs = 28, pauseMs = 240) {
    if (!steps?.typewriter) return 0;
    let delay = speedMs;
    if (steps.pauses) {
        if (ch === ',') {
            delay = Math.round(pauseMs * 0.72);
        } else if (ch === '.' || ch === '!' || ch === '?') {
            const nextIsSamePunct = Boolean(nextCh && /[.,!?]/.test(nextCh));
            delay = nextIsSamePunct ? Math.round(pauseMs * 0.45) : pauseMs;
        }
    }
    return delay;
}

export function computeVoiceBlipParams(mood = 'neutral', charCode = 65, profile = VOICE_PROFILES_BY_ROLE.DEFAULT, randVal = 0.5) {
    let freq = profile?.pitch ?? 310;
    if (mood === 'happy') freq *= 1.12;
    else if (mood === 'angry') freq *= 0.84;
    else if (mood === 'surprised') freq *= 1.24;
    else if (mood === 'sad') freq *= 0.88;
    else if (mood === 'thinking') freq *= 0.95;

    const varianceRatio = (profile?.variance ?? 20) / 100;
    const jitter = ((randVal * 2 - 1) * varianceRatio) + (((charCode % 5) - 2) * 0.015);
    freq = Math.max(85, freq * (1 + jitter));
    const wave = profile?.wave || 'triangle';
    const slideTarget = mood === 'angry' ? freq * 0.88 : freq * 1.07;
    const filterCutoff = mood === 'angry' ? 2400 : 1800;
    const peakGain = wave === 'sine' ? 0.14 : 0.085;
    return { freq, slideTarget, wave, filterCutoff, peakGain };
}

export function formatActorDialogueLine(actor, baseLine, ctx = {}) {
    const line = String(baseLine || '');
    if (!actor) return line;
    if (actor.isKO || actor.bound) return `[sad]${line}`;
    if (actor.role === 'GUARD') {
        if ((ctx.heat || 0) > 0) return `[angry]${line.replace(/(\d+ Heat)/i, '{shake}{red}$1{/red}{/shake}')}`;
        return `[neutral]${line}`;
    }
    if (actor.role === 'MERCHANT') {
        if ((ctx.heat || 0) >= 100) return `[thinking]${line}`;
        return `[happy]${line.replace(/(Fact Dossiers|barrier fuel)/gi, '{gold}{wave}$1{/wave}{/gold}')}`;
    }
    if (actor.role === 'TAVERN') {
        return `[thinking]${line}`;
    }
    if (ctx.heraldOfSeed) {
        return `[happy]${line.replace(/(World-Tree's roots|Herald)/gi, '{gold}{wave}$1{/wave}{/gold}')}`;
    }
    return `[neutral]${line}`;
}

export const DialogueJuiceEngine = {
    STEPS_DEFAULT: DIALOGUE_STEPS_DEFAULT,
    MOODS: DIALOGUE_MOODS,
    TEXT_COLORS: DIALOGUE_TEXT_COLORS,
    VOICE_PROFILES_BY_ROLE,
    getVoiceProfile,
    parseDialogueScript,
    stripDialogueMarkup,
    computeCharDelay,
    computeVoiceBlipParams,
    formatActorDialogueLine
};

export default DialogueJuiceEngine;
