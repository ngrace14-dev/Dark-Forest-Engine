// ============================================================================
// Dark Forest Engine - House Terminus Shadow of War–Style Mountain Pass Fortress Siege
// File: src/systems/terminus_td.js
// Implements Addendum BZ-9:
// 1. Mountain pass fortress defense at World's End Gate alongside the 300 Elite Guardians.
// 2. Shadow of War–style fortress segments: Outer Gates, Rampart Battlements, Choke-Point Phalanx Courtyard, Inner Keep.
// 3. Every subsequent siege wave grows exponentially more impossible (impossibilityMultiplier).
// 4. Climax Wave triggers the player's FIRST GLIMPSE OF THE PALE SOVEREIGN (Korvan).
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export class TerminusFortressSiegeEngine {
    constructor() {
        this.resetCampaign();
    }

    resetCampaign() {
        this.currentWave = 0;
        this.elitesStanding = 300; // The 300 Elite Guardians of the Mountain Pass
        this.impossibilityMultiplier = 1.0;
        this.paleSovereignGlimpseTriggered = false;
        this.paleSovereignGlimpseManifest = null;

        this.fortress = {
            name: "World's End Gate — Mountain Pass Fortress",
            outerGatesIntegrity: 100,
            rampartBattlementsIntegrity: 100,
            chokePointCourtyardIntegrity: 100,
            innerKeepIntegrity: 100,
            warchiefCaptainsActive: 6
        };
    }

    /**
     * Reinforces a fortress segment or rallies the 300 Elites between waves.
     */
    rallyElitesOnFortressSegment(segmentKey = 'rampartBattlementsIntegrity', repairAmount = 15) {
        if (typeof this.fortress[segmentKey] === 'number') {
            this.fortress[segmentKey] = Math.min(100, this.fortress[segmentKey] + repairAmount);
        }
        return {
            ok: true,
            elitesStanding: this.elitesStanding,
            fortress: { ...this.fortress }
        };
    }

    /**
     * Advances the House Terminus Fortress Siege by one wave.
     * Each following wave is strictly more impossible than the last (exponential horde scaling),
     * culminating in the climax where the player gets their first glimpse of the Pale Sovereign.
     */
    executeNextFortressSiegeWave(climaxWaveThreshold = 5) {
        const previousImpossibility = this.impossibilityMultiplier;
        this.currentWave += 1;
        // Exponentially more impossible every following time
        this.impossibilityMultiplier = Number(Math.pow(1.85, this.currentWave).toFixed(2));

        const rawHordeAssaultDamage = Math.round(14 * this.impossibilityMultiplier);

        // Apply Shadow of War–style multi-stage fortress pressure across Gates -> Ramparts -> Courtyard
        if (this.fortress.outerGatesIntegrity > 0) {
            this.fortress.outerGatesIntegrity = Math.max(0, this.fortress.outerGatesIntegrity - rawHordeAssaultDamage);
        } else if (this.fortress.rampartBattlementsIntegrity > 0) {
            this.fortress.rampartBattlementsIntegrity = Math.max(0, this.fortress.rampartBattlementsIntegrity - rawHordeAssaultDamage);
        } else {
            this.fortress.chokePointCourtyardIntegrity = Math.max(0, this.fortress.chokePointCourtyardIntegrity - rawHordeAssaultDamage);
        }

        const eliteCasualties = Math.min(this.elitesStanding - 12, Math.floor(this.currentWave * 9 * (this.impossibilityMultiplier / 4)));
        this.elitesStanding = Math.max(12, this.elitesStanding - Math.max(1, eliteCasualties));

        // Climax check: Wave >= climaxWaveThreshold OR Choke-Point Courtyard buckled
        if ((this.currentWave >= climaxWaveThreshold || this.fortress.chokePointCourtyardIntegrity <= 15) && !this.paleSovereignGlimpseTriggered) {
            this._triggerPaleSovereignClimaxGlimpse();
        }

        return {
            ok: true,
            wave: this.currentWave,
            previousImpossibility,
            impossibilityMultiplier: this.impossibilityMultiplier,
            moreImpossibleThanPrevious: this.impossibilityMultiplier > previousImpossibility,
            elitesStanding: this.elitesStanding,
            fortress: { ...this.fortress },
            paleSovereignGlimpseTriggered: this.paleSovereignGlimpseTriggered,
            paleSovereignGlimpseManifest: this.paleSovereignGlimpseManifest
        };
    }

    _triggerPaleSovereignClimaxGlimpse() {
        this.paleSovereignGlimpseTriggered = true;
        this.paleSovereignGlimpseManifest = {
            entitySeen: 'Korvan the Variable (The Pale Sovereign)',
            location: "World's End Gate — Shattered Mountain Pass Choke-Point",
            description: 'As the 300 Elites lock shields in the broken mountain pass courtyard against an impossible tide of subterranean horrors, the blizzard suddenly freezes dead in mid-air. Through the sheared basalt gate-arch, a towering, antlered ash-white silhouette trailing crimson frost steps onto the ridge—your first terrifying glimpse of the Pale Sovereign.',
            storyDensitySpike: 65
        };

        rootScope.EventBus?.emit?.(
            'UI_LOG',
            `👁️❄️ [CLIMAX — FIRST GLIMPSE OF THE PALE SOVEREIGN] ${this.paleSovereignGlimpseManifest.description}`
        );
        rootScope.EventBus?.emit?.('PALE_SOVEREIGN_FIRST_GLIMPSE', this.paleSovereignGlimpseManifest);
    }
}

rootScope.TerminusFortressSiegeEngine = rootScope.TerminusFortressSiegeEngine || new TerminusFortressSiegeEngine();
export default rootScope.TerminusFortressSiegeEngine;
