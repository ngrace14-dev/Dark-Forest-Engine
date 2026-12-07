// [INDEXED_KEY]: VOXEL_BUILDINGS_MODULE
// Procedural building shells (Tavern, Guild Hall, Anchor Watchtower)

const BuildingEngine = {
    structures: [
        { type: 'TAVERN', cx: -14, cz: -10, halfW: 6, halfD: 7, wallH: 6, wallMat: 11, roofMat: 13 },
        { type: 'GUILD_HALL', cx: 16, cz: -12, halfW: 8, halfD: 9, wallH: 8, wallMat: 10, roofMat: 13 },
        { type: 'WATCHTOWER', cx: 0, cz: -28, halfW: 4, halfD: 4, wallH: 12, wallMat: 10, roofMat: 15 }
    ],

    generateTavern(x, y, z) {
        return { type: 'TAVERN', cx: x, cz: z, footprint: [13, 17] };
    },
    generateGuildHall(x, y, z) {
        return { type: 'GUILD_HALL', cx: x, cz: z, footprint: [19, 25] };
    },

    getWallColumnAt(x, z) {
        const ix = Math.round(x), iz = Math.round(z);
        for (const s of this.structures) {
            const dx = Math.abs(ix - s.cx), dz = Math.abs(iz - s.cz);
            if (dx <= s.halfW && dz <= s.halfD) {
                const onPerim = (dx === s.halfW || dz === s.halfD);
                const isDoor = (iz === s.cx ? false : (dz === s.halfD && dx <= 1 && iz > s.cz));
                if (onPerim && !isDoor) {
                    const isWindow = (dx === 2 || dz === 2);
                    return { hit: true, mat: isWindow ? 15 : s.wallMat, height: s.wallH, roofMat: s.roofMat };
                }
            }
        }
        return null;
    },

    isSolidAt(x, z) {
        const col = this.getWallColumnAt(x, z);
        return Boolean(col && col.hit);
    }
};
window.BuildingEngine = BuildingEngine;
