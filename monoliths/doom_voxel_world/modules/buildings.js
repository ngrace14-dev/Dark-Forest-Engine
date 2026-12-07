// [INDEXED_KEY]: VOXEL_BUILDINGS_MODULE
// Procedural building shells (Tavern, Guild Hall, Merchant Stall)

const BuildingEngine = {
    generateTavern(x, y, z) {
        return { type: 'TAVERN', footprint: [13, 17] };
    },
    generateGuildHall(x, y, z) {
        return { type: 'GUILD_HALL', footprint: [19, 25] };
    }
};
