// ============================================================================
// The Seven Rings — Medieval Capital City Data & Scaling Configuration
// File: monoliths/seven_rings/cityData.js
// ============================================================================

const SEVEN_RINGS_CONFIG = {
    title: 'The Seven Rings — Royal Capital Blueprint',
    subtitle: '2000×2000 Polar-to-Cartesian Architectural Survey (Pop 500 → 1,000)',
    viewBoxSize: 2000,
    center: { x: 1000, y: 1000 },
    roadHalfWidthPx: 19,
    minPopulation: 500,
    maxPopulation: 1000,
    defaultPopulation: 500,

    cardinalGates: [
        { id: 'N', name: 'North High Gate', angleDeg: 270, roadLabel: 'King\'s North Causeway', desc: 'Main fortified approach leading toward the Mountain Ring and Terminus Pass.' },
        { id: 'E', name: 'East Sunward Gate', angleDeg: 0, roadLabel: 'East Guild Road', desc: 'Commercial freight artery connecting merchant plazas to eastern farmlands.' },
        { id: 'S', name: 'South River Gate', angleDeg: 90, roadLabel: 'South Trade Highway', desc: 'Primary caravan thoroughfare linking outer villages to the Merchant Quarter.' },
        { id: 'W', name: 'West Timber Gate', angleDeg: 180, roadLabel: 'West Foundry Road', desc: 'Heavy timber and ore haulage road feeding the Industrial Quarter.' }
    ],

    rings: [
        {
            id: 'ring1',
            number: 1,
            name: 'Ring 1: The Central Citadel',
            shortName: 'Central Citadel',
            rMin: 0,
            rMax: 160,
            moatInner: 135,
            moatOuter: 160,
            islandRadius: 130,
            color: '#6d28d9',
            fillColor: '#d7c9b0',
            accentColor: '#38bdf8',
            pop500: 35,
            pop1000: 50,
            buildings500: 1,
            buildings1000: 1,
            purpose: 'Seat of royal governance, administrative nerve center, spiritual symbol of power, and final vertical fallback point during a siege.',
            structures: [
                '700-foot-tall Gothic Citadel (central spire, flying buttresses, great hall & royal vaults)',
                'Encircling stone water moat (r = 135–160px)',
                'Rocky citadel island bastion (r = 0–130px)',
                'Four fortified cardinal drawbridges aligned with N/E/S/W avenues'
            ],
            lore: 'The 700-foot spires cast a long shadow northeast across the inner wards—a towering vertical anchor visible miles beyond the outer walls.'
        },
        {
            id: 'ring2',
            number: 2,
            name: 'Ring 2: The Noble Quarter',
            shortName: 'Noble Quarter',
            rMin: 160,
            rMax: 290,
            color: '#b45309',
            fillColor: '#e6d8bd',
            accentColor: '#15803d',
            pop500: 70,
            pop1000: 85,
            buildings500: 8,
            buildings1000: 12,
            purpose: 'High-security aristocratic buffer separating the crown from common commerce while funding the capital\'s treasury and politics.',
            structures: [
                '8–12 spacious walled manor estates (L-shaped & U-shaped footprints)',
                'Manicured courtyard gardens, hedges & circular stone fountains',
                'Private family chapels & diplomatic townhomes',
                'Inner curtain wall boundary at r = 290px'
            ],
            lore: 'Expands selectively by appending secondary guest wings rather than subdividing lots; houses 40–60 nobles and ~30 live-in retainers.'
        }
        ,
        {
            id: 'ring3',
            number: 3,
            name: 'Ring 3: The Merchant Quarter',
            shortName: 'Merchant Quarter',
            rMin: 290,
            rMax: 420,
            midRadius: 355,
            color: '#ca8a04',
            fillColor: '#ebdcb9',
            accentColor: '#dc2626',
            pop500: 85,
            pop1000: 145,
            buildings500: 28,
            buildings1000: 44,
            purpose: 'Economic engine and daily distribution hub linking noble wealth inside to commoner labor and residential demand outside.',
            structures: [
                'Four cobblestone open-air Market Plazas at the cardinal road crossings',
                'Tangential guildhalls, counting houses, inns & apothecary storefronts (r = 355px)',
                'Bakeries, tailors & clothier arcades with upper-floor residences',
                'Colorful market stall awnings expanding with city trade volume'
            ],
            lore: 'Shopkeepers reside above their storefronts while merchants crowd the four cardinal plazas from dawn bell until dusk.'
        },
        {
            id: 'ring4',
            number: 4,
            name: 'Ring 4: Residential Housing',
            shortName: 'Residential Housing',
            rMin: 420,
            rMax: 580,
            color: '#15803d',
            fillColor: '#e2d7bc',
            accentColor: '#65a30d',
            pop500: 200,
            pop1000: 500,
            buildings500: 55,
            buildings1000: 110,
            purpose: 'Primary population belt housing the city\'s artisans, laborers, shop clerks, and families within quick walking distance of markets and industry.',
            structures: [
                '55 occupied pitched-roof timber rowhomes (pop 500) scaling to 110 homes & 2-story tenements (pop 1,000)',
                '55 fenced green expansion allotments reserved for urban growth',
                'Neighborhood taverns, communal stone wells & corner shrines',
                'Dual concentric curved street blocks across 4 quadrants'
            ],
            lore: 'Absorbs the lion\'s share of population expansion: dragging the Population Slider from 500 to 1,000 converts empty fenced allotments into bustling tenements.'
        },
        {
            id: 'ring5',
            number: 5,
            name: 'Ring 5: The Industrial Quarter',
            shortName: 'Industrial Quarter',
            rMin: 580,
            rMax: 720,
            color: '#c2410c',
            fillColor: '#cfc5b4',
            accentColor: '#f97316',
            pop500: 30,
            pop1000: 50,
            buildings500: 18,
            buildings1000: 30,
            purpose: 'Heavy production, logistics, and hazard isolation—keeping heat, smoke, chemical fumes, and heavy wagon traffic away from residences while supplying Ring 6 armories.',
            structures: [
                'Heavy iron smelters & circular stone forge kilns with glowing furnace cores',
                'Alchemy workshops venting purple/teal vapor plumes',
                'Lumber yards, mason sheds, grain silos & bulk freight warehouses',
                'Darker slate and soot-stained stone yard paving'
            ],
            lore: 'Operates on a roaring daytime workforce of smiths and alchemists alongside ~30–50 live-in apprentices and night watchmen.'
        },
        {
            id: 'ring6',
            number: 6,
            name: 'Ring 6: The City Guard District',
            shortName: 'City Guard District',
            rMin: 720,
            rMax: 840,
            color: '#991b1b',
            fillColor: '#dccbb0',
            accentColor: '#b91c1c',
            pop500: 80,
            pop1000: 170,
            buildings500: 16,
            buildings1000: 28,
            purpose: 'Rapid-response military perimeter positioned directly behind the outer fortifications to man the battlements, inspect gate freight, and contain breaches.',
            structures: [
                'Uniform barracks blocks & mess halls flanking each cardinal gatehouse',
                'Dirt-textured sparring yards with concentric archery targets',
                'Fortified stone armories supplied straight from Ring 5 forges',
                'Fenced cavalry stables, horse corrals & siege-engine sheds'
            ],
            lore: '80–120 garrisoned troops patrol the perimeter at baseline, swelling up to 170–200 soldiers during full mobilization.'
        },
        {
            id: 'ring7',
            number: 7,
            name: 'Ring 7: Outer Defensive Wall & Farmlands',
            shortName: 'Outer Wall & Fields',
            rMin: 840,
            rMax: 900,
            farmlandMax: 1000,
            wallRadius: 870,
            color: '#475569',
            fillColor: '#d9ceb2',
            accentColor: '#334155',
            pop500: 0,
            pop1000: 0,
            buildings500: 20,
            buildings1000: 20,
            purpose: 'Hard fortification perimeter controlling all entry, taxation, and siege defense for the capital, encircled by cleared agricultural fields.',
            structures: [
                'Thick crenellated stone curtain wall (r = 870px) with dashed inner battlement walk',
                '16 spaced bastion watchtowers positioned every 22.5°',
                '4 grand multi-tower cardinal gatehouses with portcullises (0°, 90°, 180°, 270°)',
                'Exterior farmland patchwork plots & dirt roads (r = 900–1,000px)'
            ],
            lore: 'Every grain cart and timber wagon passes beneath the four heavy gatehouses, where Ring 6 wardens levy crown tariffs before freight enters the city.'
        }
    ]
};

function computeCityMetrics(population) {
    const minP = SEVEN_RINGS_CONFIG.minPopulation;
    const maxP = SEVEN_RINGS_CONFIG.maxPopulation;
    const pop = Math.max(minP, Math.min(maxP, Math.round(Number(population) || minP)));
    const t = (pop - minP) / Math.max(1, maxP - minP);

    let totalPop = 0;
    let totalBuildings = 0;
    const ringStats = SEVEN_RINGS_CONFIG.rings.map((ring) => {
        const ringPop = Math.round(ring.pop500 + (ring.pop1000 - ring.pop500) * t);
        const ringBuildings = Math.round(ring.buildings500 + (ring.buildings1000 - ring.buildings500) * t);
        totalPop += ringPop;
        totalBuildings += ringBuildings;
        return {
            id: ring.id,
            number: ring.number,
            name: ring.name,
            population: ringPop,
            buildings: ringBuildings,
            sharePct: pop > 0 ? Math.round((ringPop / pop) * 100) : 0
        };
    });

    return { population: pop, growthRatio: t, totalPop, totalBuildings, ringStats };
}

if (typeof window !== 'undefined') {
    window.SEVEN_RINGS_CONFIG = SEVEN_RINGS_CONFIG;
    window.computeSevenRingsMetrics = computeCityMetrics;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SEVEN_RINGS_CONFIG, computeCityMetrics };
}