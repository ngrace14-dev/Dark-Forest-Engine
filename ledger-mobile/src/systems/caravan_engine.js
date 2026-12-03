// ============================================================================
// Dark Forest Engine - Physicalized Caravan Logistics, 8-Tile Dual-Carriageway
// Traffic & Highway Assault/Trade Economy
// File: src/systems/caravan_engine.js
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export const CANONICAL_TRADE_CORRIDORS = Object.freeze([
    { id: 'route_oak_cap', originId: 1, originName: 'Oakhaven', originHouse: 'House Oakheart', destId: 0, destName: 'The Capital', destHouse: 'House Aethel', commodity: 'ironbark_dust', fuelUnits: 12, resUnits: 16, coinValue: 45 },
    { id: 'route_retort_cap', originId: 14, originName: 'Shadowfen', originHouse: 'House Shadowfen', destId: 0, destName: 'The Capital', destHouse: 'House Aethel', commodity: 'pre_fuel_matrix', fuelUnits: 18, resUnits: 12, coinValue: 60 },
    { id: 'route_retort_mire', originId: 14, originName: 'Shadowfen', originHouse: 'House Shadowfen', destId: 3, destName: "Mire's Edge", destHouse: 'House Mire', commodity: 'pre_fuel_matrix', fuelUnits: 10, resUnits: 12, coinValue: 34 },
    { id: 'route_mire_cap', originId: 3, originName: "Mire's Edge", originHouse: 'House Mire', destId: 0, destName: 'The Capital', destHouse: 'House Aethel', commodity: 'pale_cap_rations', fuelUnits: 6, resUnits: 22, coinValue: 48 },
    { id: 'route_widow_oak', originId: 9, originName: "Widow's Web", originHouse: 'House Widow', destId: 1, destName: 'Oakhaven', destHouse: 'House Oakheart', commodity: 'cold_resin', fuelUnits: 8, resUnits: 14, coinValue: 38 },
    { id: 'route_black_grim', originId: 4, originName: 'Blackwood', originHouse: 'House Blackwood', destId: 13, destName: 'Grimsby', destHouse: 'House Grim', commodity: 'weevil_fluid', fuelUnits: 10, resUnits: 15, coinValue: 42 },
    { id: 'route_ashen_term', originId: 6, originName: 'Ashen Hold', originHouse: 'House Ashen', destId: 19, destName: 'Terminus', destHouse: 'House Terminus', commodity: 'basalt_tablets', fuelUnits: 9, resUnits: 18, coinValue: 50, crossesMountainRing: true },
    { id: 'route_dusk_hollow', originId: 12, originName: 'Duskendale', originHouse: 'House Dusken', destId: 5, destName: 'Hollow Creek', destHouse: 'House Hollow', commodity: 'kinetic_silk', fuelUnits: 7, resUnits: 14, coinValue: 36 }
]);

export const ADVENTURER_ROAM_PARTIES = Object.freeze([
    { id: 'adv_party_1', name: 'Iron-Ledger Guild Escort', faction: 'Adventurers Guild', originId: 1, destId: 0, power: 58, coin: 28 },
    { id: 'adv_party_2', name: 'Gloom-Glass Relic Seekers', faction: 'Adventurers Guild', originId: 11, destId: 8, power: 52, coin: 34 },
    { id: 'adv_party_3', name: 'Terminus Outrider Lancers', faction: 'House Terminus', originId: 19, destId: 6, power: 68, coin: 40 }
]);

export class CaravanLogisticsEngine {
    constructor() {
        this.caravans = [];
        this.adventurers = [];
        this.settlementInventories = new Map();
        this.tradeLedger = [];
        this.assaultLedger = [];
        this.totalDeliveriesCompleted = 0;
        this.totalUnitsDelivered = 0;
        this.totalCaravansAssaulted = 0;
        this.initialized = false;
    }

    ensureInitialized(settlements = [], getCoordsFn = null) {
        if (this.initialized && this.caravans.length > 0) return;
        this.settlementInventories.clear();
        const list = (settlements && settlements.length > 0) ? settlements : [
            { id: 0, name: 'The Capital', house: 'House Aethel', barrierFuel: 500, industry: 'barrier_fuel' },
            { id: 1, name: 'Oakhaven', house: 'House Oakheart', barrierFuel: 50, industry: 'ironwood' },
            { id: 3, name: "Mire's Edge", house: 'House Mire', barrierFuel: 50, industry: 'pale_cap_rations' },
            { id: 4, name: 'Blackwood', house: 'House Blackwood', barrierFuel: 50, industry: 'weevil_fluid' },
            { id: 5, name: 'Hollow Creek', house: 'House Hollow', barrierFuel: 50, industry: 'gator_leather' },
            { id: 6, name: 'Ashen Hold', house: 'House Ashen', barrierFuel: 50, industry: 'basalt_tablets' },
            { id: 9, name: "Widow's Web", house: 'House Widow', barrierFuel: 50, industry: 'cold_resin' },
            { id: 11, name: 'Gloomhaven', house: 'House Gloom', barrierFuel: 50, industry: 'gloom_glass' },
            { id: 12, name: 'Duskendale', house: 'House Dusken', barrierFuel: 50, industry: 'kinetic_silk' },
            { id: 13, name: 'Grimsby', house: 'House Grim', barrierFuel: 50, industry: 'tether_chains' },
            { id: 14, name: 'Shadowfen', house: 'House Shadowfen', barrierFuel: 50, industry: 'pre_fuel_matrix' },
            { id: 19, name: 'Terminus', house: 'House Terminus', barrierFuel: 50, industry: 'containment_defense' }
        ];
        list.forEach((s, idx) => {
            const coords = getCoordsFn ? getCoordsFn(s, idx, list.length) : { x: 2000 + (s.id % 5) * 140 - 280, y: 2000 + Math.floor(s.id / 5) * 120 - 200 };
            this.settlementInventories.set(Number(s.id), {
                settlementId: Number(s.id), name: s.name, house: s.house, x: coords.x, y: coords.y,
                barrierFuel: Number(s.barrierFuel ?? 50), resources: 40, coin: s.id === 0 ? 500 : 120,
                commodity: s.industry || 'ironbark_dust', stockUnits: 45
            });
        });
        this.caravans = CANONICAL_TRADE_CORRIDORS.map((r, idx) => {
            const orig = this.settlementInventories.get(r.originId) || { x: 2260, y: 2180, name: r.originName, house: r.originHouse };
            const dest = this.settlementInventories.get(r.destId) || { x: 2000, y: 2000, name: r.destName, house: r.destHouse };
            const startProg = Number(((idx * 0.17 + 0.15) % 0.85).toFixed(2));
            const dir = idx % 2 === 0 ? 1 : -1;
            return {
                id: `caravan_${r.id}`,
                name: `${r.originName} -> ${r.destName} Merchant Caravan`,
                entityType: 'MERCHANT_CARAVAN',
                routeId: r.id,
                originId: r.originId, originName: r.originName, originHouse: r.originHouse,
                destId: r.destId, destName: r.destName, destHouse: r.destHouse,
                directionSign: dir, laneIndex: idx % 4, progress: startProg,
                x: Math.round(orig.x + (dest.x - orig.x) * startProg),
                y: Math.round(orig.y + (dest.y - orig.y) * startProg),
                crossesMountainRing: Boolean(r.crossesMountainRing),
                status: 'IN_TRANSIT', alive: true, hp: 120, maxHp: 120, guardPower: 42,
                cargoManifest: { commodity: r.commodity, commodityUnits: r.resUnits, barrierFuel: r.fuelUnits, coin: r.coinValue }
            };
        });
        this.adventurers = ADVENTURER_ROAM_PARTIES.map((a, idx) => {
            const orig = this.settlementInventories.get(a.originId) || { x: 2260, y: 2180 };
            const dest = this.settlementInventories.get(a.destId) || { x: 2000, y: 2000 };
            const prog = 0.25 + idx * 0.2;
            return {
                id: a.id, name: a.name, entityType: 'ADVENTURER_PARTY', faction: a.faction,
                originId: a.originId, destId: a.destId, directionSign: idx % 2 === 0 ? 1 : -1,
                laneIndex: (idx + 1) % 4, progress: prog,
                x: Math.round(orig.x + (dest.x - orig.x) * prog),
                y: Math.round(orig.y + (dest.y - orig.y) * prog),
                power: a.power, coin: a.coin, alive: true
            };
        });
        this.initialized = true;
    }

    advanceNetworkTick(daysDelta = 1.0) {
        this.ensureInitialized();
        const step = Math.max(0.05, Number(daysDelta || 1) * 0.25);
        const deliveries = [];

        this.caravans.forEach(c => {
            if (!c.alive || c.status === 'ASSAULTED_LOOTED') return;
            c.progress = Number((c.progress + c.directionSign * step).toFixed(3));
            const orig = this.settlementInventories.get(c.originId);
            const dest = this.settlementInventories.get(c.destId);

            if (c.progress >= 1.0 || c.progress <= 0.0) {
                const arrivingAtDest = c.progress >= 1.0;
                const receiver = arrivingAtDest ? dest : orig;
                const sender = arrivingAtDest ? orig : dest;
                c.progress = arrivingAtDest ? 1.0 : 0.0;
                const deliv = this.completeCaravanDelivery(c, sender, receiver);
                if (deliv) deliveries.push(deliv);
                c.directionSign = arrivingAtDest ? -1 : 1;
            }
            if (orig && dest) {
                c.x = Math.round(orig.x + (dest.x - orig.x) * c.progress);
                c.y = Math.round(orig.y + (dest.y - orig.y) * c.progress);
            }
        });

        this.adventurers.forEach(a => {
            if (!a.alive) return;
            a.progress = Number((a.progress + a.directionSign * (step * 1.15)).toFixed(3));
            if (a.progress >= 1.0) { a.progress = 1.0; a.directionSign = -1; }
            else if (a.progress <= 0.0) { a.progress = 0.0; a.directionSign = 1; }
            const orig = this.settlementInventories.get(a.originId);
            const dest = this.settlementInventories.get(a.destId);
            if (orig && dest) {
                a.x = Math.round(orig.x + (dest.x - orig.x) * a.progress);
                a.y = Math.round(orig.y + (dest.y - orig.y) * a.progress);
            }
        });
        return { deliveries, activeCaravans: this.caravans.filter(c => c.alive).length };
    }

    completeCaravanDelivery(caravan, sender, receiver) {
        if (!caravan || !caravan.alive || caravan.status === 'ASSAULTED_LOOTED' || !receiver) return null;
        const m = caravan.cargoManifest || {};
        const fuelDelivered = Number(m.barrierFuel || 0);
        const unitsDelivered = Number(m.commodityUnits || 0);
        const saleCoin = Math.max(10, Number(m.coin || 25));

        receiver.barrierFuel += fuelDelivered;
        receiver.resources += unitsDelivered;
        receiver.coin = Math.max(0, receiver.coin - saleCoin);
        if (sender) {
            sender.coin += saleCoin;
            sender.stockUnits = Math.max(0, sender.stockUnits - unitsDelivered);
        }
        if (caravan.crossesMountainRing) {
            const terminus = this.settlementInventories.get(19);
            if (terminus) terminus.coin += 4;
        }
        const cmSettlement = rootScope.CampaignManager?.settlements?.find?.(s => Number(s.id) === Number(receiver.settlementId));
        if (cmSettlement) {
            cmSettlement.barrierFuel = Math.min(999, (cmSettlement.barrierFuel || 0) + fuelDelivered);
        }

        this.totalDeliveriesCompleted += 1;
        this.totalUnitsDelivered += unitsDelivered + fuelDelivered;
        const record = {
            caravanId: caravan.id,
            fromName: sender?.name || caravan.originName,
            toName: receiver.name,
            commodity: m.commodity,
            unitsDelivered,
            fuelDelivered,
            saleCoin
        };
        this.tradeLedger.unshift(record);
        if (this.tradeLedger.length > 30) this.tradeLedger.pop();

        const nextUnits = Math.min(18, Math.max(6, Math.floor((receiver.stockUnits || 24) * 0.35)));
        receiver.stockUnits = Math.max(0, (receiver.stockUnits || 24) - nextUnits);
        caravan.cargoManifest = {
            commodity: receiver.commodity || 'ironbark_dust',
            commodityUnits: nextUnits,
            barrierFuel: Math.max(4, Math.floor(receiver.barrierFuel * 0.08)),
            coin: 30 + nextUnits
        };
        return record;
    }

    tradeWithCaravan(caravanOrId, { buyUnits = 4, buyFuel = 2 } = {}) {
        const c = typeof caravanOrId === 'string'
            ? (this.caravans.find(x => x.id === caravanOrId) || null)
            : caravanOrId;
        if (!c || !c.alive || c.status === 'ASSAULTED_LOOTED') {
            return { success: false, message: 'Caravan unavailable for trade.' };
        }
        const m = c.cargoManifest || { commodityUnits: 0, barrierFuel: 0, coin: 0 };
        const soldUnits = Math.min(Math.max(0, Number(buyUnits) || 0), m.commodityUnits || 0);
        const soldFuel = Math.min(Math.max(0, Number(buyFuel) || 0), m.barrierFuel || 0);
        if (soldUnits === 0 && soldFuel === 0) {
            return { success: false, message: `${c.name} has no remaining cargo to sell.` };
        }
        const costPaid = soldUnits * 2 + soldFuel * 3;
        m.commodityUnits -= soldUnits;
        m.barrierFuel -= soldFuel;
        m.coin = (m.coin || 0) + costPaid;
        if (rootScope.FacilityEngine) {
            rootScope.FacilityEngine.settlementResources = (rootScope.FacilityEngine.settlementResources || 0) + soldUnits;
        }
        return {
            success: true,
            caravanId: c.id,
            commodity: m.commodity,
            soldUnits,
            soldFuel,
            costPaid,
            remainingManifest: { ...m },
            message: `🛒🐪 [CARAVAN TRADE] Purchased ${soldUnits}u ${m.commodity} & ${soldFuel}u Barrier Fuel from ${c.name} (${costPaid} coin).`
        };
    }

    assaultCaravan(caravanOrId, attacker = { name: 'Highway Raider', isPlayer: true }) {
        const targetId = typeof caravanOrId === 'string' ? caravanOrId : (caravanOrId?.sourceCaravanId || caravanOrId?.id);
        const c = this.caravans.find(x => x.id === targetId) || (typeof caravanOrId === 'object' ? caravanOrId : null);
        if (!c || !c.alive || c.status === 'ASSAULTED_LOOTED') {
            return { success: false, message: 'Caravan already looted or destroyed.' };
        }
        const m = c.cargoManifest || { commodity: 'ironbark_dust', commodityUnits: 8, barrierFuel: 6, coin: 25 };
        const lootedFuel = Number(m.barrierFuel || 0);
        const lootedRes = Number(m.commodityUnits || 0);
        const lootedCoin = Number(m.coin || 0);

        c.alive = false;
        c.hp = 0;
        c.status = 'ASSAULTED_LOOTED';
        c.cargoManifest = { commodity: m.commodity, commodityUnits: 0, barrierFuel: 0, coin: 0 };
        this.totalCaravansAssaulted += 1;

        if (attacker.isPlayer !== false && rootScope.FacilityEngine) {
            rootScope.FacilityEngine.settlementResources = (rootScope.FacilityEngine.settlementResources || 0) + lootedRes;
            const h = rootScope.CampaignManager?.state?.house;
            if (h) h.barrierFuelUnits = Math.min(120, (h.barrierFuelUnits || 20) + lootedFuel);
        }

        if (c.originHouse) rootScope.CampaignManager?.mutateWarBoard?.(c.originHouse, -3, 'SKIRMISH', `${c.name} raided on highway`);
        if (c.destHouse && c.destHouse !== c.originHouse) rootScope.CampaignManager?.mutateWarBoard?.(c.destHouse, -2, 'DEFENSIVE', `Incoming supply caravan raided`);

        const rec = {
            caravanId: c.id,
            caravanName: c.name,
            attackerName: attacker.name || 'Highway Raider',
            isPlayerAttacker: attacker.isPlayer !== false,
            lootedCommodity: m.commodity,
            lootedRes,
            lootedFuel,
            lootedCoin
        };
        this.assaultLedger.unshift(rec);
        if (this.assaultLedger.length > 30) this.assaultLedger.pop();

        return {
            success: true,
            ...rec,
            message: `⚔️💰 [CARAVAN ASSAULTED & LOOTED!] ${rec.attackerName} raided [${c.name}]! Seized ${lootedRes}u ${m.commodity}, ${lootedFuel}u Barrier Fuel & ${lootedCoin} Coin (Delivery prevented!).`
        };
    }

    spawnRoadTrafficOnGrid(ltm) {
        if (!ltm || !Array.isArray(ltm.grid)) return [];
        this.ensureInitialized();
        const outboundCells = [];
        const inboundCells = [];
        for (let gy = 0; gy < ltm.grid.length; gy++) {
            for (let gx = 0; gx < (ltm.grid[gy]?.length || 0); gx++) {
                const c = ltm.grid[gy][gx];
                if (!c || c.solid || !c.isRoadTile) continue;
                if (c.roadLaneGroup === 'OUTBOUND_4_LANES') outboundCells.push(c);
                else if (c.roadLaneGroup === 'INBOUND_4_LANES') inboundCells.push(c);
            }
        }
        if (outboundCells.length === 0 && inboundCells.length === 0) return [];

        const liveCaravans = this.caravans.filter(c => c.alive && c.status !== 'ASSAULTED_LOOTED');
        const traffic = [];

        if (outboundCells.length > 0 && liveCaravans.length > 0) {
            const cOut = liveCaravans[0];
            const cell = outboundCells[Math.floor(outboundCells.length * 0.25)];
            traffic.push({
                id: `grid_${cOut.id}`,
                sourceCaravanId: cOut.id,
                name: cOut.name,
                entityType: 'MERCHANT_CARAVAN',
                isMerchantCaravan: true,
                roadLaneGroup: 'OUTBOUND_4_LANES',
                laneDirection: cell.laneDirection || 'WEST',
                gx: cell.gx,
                gy: cell.gy,
                facing: cell.laneDirection || 'WEST',
                fovDegrees: 100,
                sightRadius: 5,
                cargoManifest: cOut.cargoManifest,
                alive: true,
                hp: cOut.hp,
                maxHp: cOut.maxHp
            });
        }
        if (inboundCells.length > 0 && liveCaravans.length > 1) {
            const cIn = liveCaravans[1];
            const cell = inboundCells[Math.floor(inboundCells.length * 0.65)];
            traffic.push({
                id: `grid_${cIn.id}`,
                sourceCaravanId: cIn.id,
                name: cIn.name,
                entityType: 'MERCHANT_CARAVAN',
                isMerchantCaravan: true,
                roadLaneGroup: 'INBOUND_4_LANES',
                laneDirection: cell.laneDirection || 'EAST',
                gx: cell.gx,
                gy: cell.gy,
                facing: cell.laneDirection || 'EAST',
                fovDegrees: 100,
                sightRadius: 5,
                cargoManifest: cIn.cargoManifest,
                alive: true,
                hp: cIn.hp,
                maxHp: cIn.maxHp
            });
        }
        const liveAdv = this.adventurers.find(a => a.alive);
        const advPool = inboundCells.length > 0 ? inboundCells : outboundCells;
        if (liveAdv && advPool.length > 0) {
            const cell = advPool[Math.floor(advPool.length * 0.35)];
            traffic.push({
                id: `grid_${liveAdv.id}`,
                sourceAdventurerId: liveAdv.id,
                name: liveAdv.name,
                entityType: 'ADVENTURER_PARTY',
                isAdventurerTraveler: true,
                roadLaneGroup: cell.roadLaneGroup || 'INBOUND_4_LANES',
                laneDirection: cell.laneDirection || 'EAST',
                gx: cell.gx,
                gy: cell.gy,
                facing: cell.laneDirection || 'EAST',
                fovDegrees: 120,
                sightRadius: 6,
                alive: true,
                hp: 100,
                maxHp: 100
            });
        }
        ltm.roadTrafficActors = traffic;
        return traffic;
    }

    stepRoadTrafficOnGrid(ltm) {
        if (!ltm || !Array.isArray(ltm.roadTrafficActors) || !Array.isArray(ltm.grid)) return 0;
        let moved = 0;
        const deltaMap = { UP: [0, -1], NORTH: [0, -1], DOWN: [0, 1], SOUTH: [0, 1], LEFT: [-1, 0], WEST: [-1, 0], RIGHT: [1, 0], EAST: [1, 0] };
        const w = ltm.grid[0]?.length || 20;
        const h = ltm.grid.length;

        ltm.roadTrafficActors.forEach(actor => {
            if (!actor.alive) return;
            const [dx, dy] = deltaMap[String(actor.laneDirection || 'EAST').toUpperCase()] || [1, 0];
            let nx = actor.gx + dx;
            let ny = actor.gy + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) {
                nx = (nx + w) % w;
                ny = (ny + h) % h;
            }
            const nextCell = ltm.grid[ny]?.[nx];
            if (nextCell && !nextCell.solid && nextCell.isRoadTile && nextCell.roadLaneGroup === actor.roadLaneGroup) {
                actor.gx = nx;
                actor.gy = ny;
                actor.facing = actor.laneDirection;
                moved++;
                if (actor.isMerchantCaravan && nextCell.isCaravanLoadingDock) {
                    this.dockCaravanAtCommissary(ltm, actor);
                }
            } else {
                const alt = ltm.grid.flat().find(c => c && !c.solid && c.isRoadTile && c.roadLaneGroup === actor.roadLaneGroup && Math.hypot(c.gx - actor.gx, c.gy - actor.gy) <= 1.5 && (c.gx !== actor.gx || c.gy !== actor.gy));
                if (alt) {
                    actor.gx = alt.gx;
                    actor.gy = alt.gy;
                    moved++;
                }
            }
        });
        return moved;
    }

    dockCaravanAtCommissary(ltm, gridCaravanActor) {
        if (!gridCaravanActor || gridCaravanActor.dockedDelivered) return null;
        const src = this.caravans.find(c => c.id === (gridCaravanActor.sourceCaravanId || gridCaravanActor.id));
        if (!src || !src.alive || src.status === 'ASSAULTED_LOOTED') return null;
        const receiver = this.settlementInventories.get(Number(ltm?.settlementId ?? src.destId));
        const sender = this.settlementInventories.get(Number(src.originId));
        if (!receiver) return null;
        const rec = this.completeCaravanDelivery(src, sender, receiver);
        if (rec) {
            gridCaravanActor.dockedDelivered = true;
            if (Array.isArray(ltm?.tacticalLogs)) {
                ltm.tacticalLogs.unshift(`🐪📦 [COMMISSARY DOCK DELIVERY] ${src.name} offloaded ${rec.unitsDelivered}u ${rec.commodity} & ${rec.fuelDelivered}u Fuel at ${receiver.name} (${rec.saleCoin}c)!`);
            }
        }
        return rec;
    }
}

const singleton = rootScope.CaravanLogisticsEngine || new CaravanLogisticsEngine();
rootScope.CaravanLogisticsEngine = singleton;
export default singleton;

