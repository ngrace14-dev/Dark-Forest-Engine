// Small answers from the screen: a spell pops when it is ready again, the magicka bar shakes when you cannot pay, and
// damage numbers are outlined and sized by the blow.
const HudJuice = {
    was: {}, ready: [], lastShake: 0,
    el(id) { return typeof document !== 'undefined' ? document.getElementById(id) : null; },
    pulse(el, frames, ms) { if (el?.animate) el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,1.4,.3,1)' }); },

    // the press could not be paid for
    refused() {
        const now = performance.now();
        if (now - this.lastShake < 350) return;
        this.lastShake = now;
        const bar = this.el('hud-magicka-bar')?.parentElement;
        this.pulse(bar, [0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)`, boxShadow: x ? '0 0 10px 2px #ef4444' : 'none' })), 320);
        BetaSFX.playBlock?.();
    },
    pop(id) {
        const glow = [{ transform: 'scale(1)', filter: 'brightness(1)', boxShadow: '0 0 0 0 #a5b4fc' },
            { transform: 'scale(1.22)', filter: 'brightness(2.2)', boxShadow: '0 0 14px 4px #a5b4fc' },
            { transform: 'scale(1)', filter: 'brightness(1)', boxShadow: '0 0 0 0 #a5b4fc' }];
        const ld = ensurePlayerLoadout(), bar = this.el('hud-quickbar');
        ItemAndMagicCatalog.QUICK_SLOT_KEYS.forEach((k, i) => { const b = ld.quickSlots?.[k]; if (b?.kind === 'SPELL' && b.id === id) this.pulse(bar?.children[i], glow, 380); });
        if (ld.activeSpellId === id) this.pulse(this.el('hud-spl-name')?.parentElement?.parentElement, glow, 380);
    },
    step() {
        // the bar is redrawn when a cooldown ends, so the pop waits a frame for the new buttons
        for (const id of this.ready.splice(0)) this.pop(id);
        const cds = ensurePlayerLoadout()?.spellCooldowns || {};
        for (const id of Object.keys(this.was)) if (!(cds[id] > 0.01)) { if (this.was[id] > 0.6) this.ready.push(id); delete this.was[id]; }
        for (const [id, left] of Object.entries(cds)) if (left > 0.01) this.was[id] = Math.max(this.was[id] || 0, left);
    },
    number(el, dmg, crit) {
        // a crowd under one spell must not bury the screen: the oldest number goes
        const box = this.el('hud-combat-popups');
        while (box && box.children.length >= 14) box.children[0].remove();
        el.style.textShadow = '-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000,0 2px 8px rgba(0,0,0,.9)';
        el.style.fontSize = `${Math.round(Math.min(26, 13 + dmg * 0.13) + (crit ? 3 : 0))}px`;
        if (crit) el.style.letterSpacing = '1px';
    }
};
if (typeof window !== 'undefined') window.HudJuice = HudJuice;
