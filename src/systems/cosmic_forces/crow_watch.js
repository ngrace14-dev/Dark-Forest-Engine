// [INDEXED_KEY]: CROW_WATCH_ENGINE
// Tracks Significance Heat and manages the Crow's presence.

export const CrowWatchEngine = {
    squadHeat: new Map(),
    SIGNIFICANCE_THRESHOLD: 80.0,

    update(delta, squads) {
        for (const squad of squads) {
            const heat = this.calculateSquadHeat(squad);
            this.squadHeat.set(squad.id, heat);
        }
    },

    calculateSquadHeat(squad) {
        let heat = (squad.stats?.mastery || 0) * 0.5 + (squad.kills || 0) * 2;
        return Math.min(100, heat);
    },

    isCrowWatching(squadId) {
        return (this.squadHeat.get(squadId) || 0) >= this.SIGNIFICANCE_THRESHOLD;
    }
};
