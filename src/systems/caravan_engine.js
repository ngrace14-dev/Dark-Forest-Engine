// ============================================================================
// Dark Forest Engine - Physicalized Caravan Logistics, 8-Tile Dual-Carriageway
// Traffic, Carrier PropagationStack & Throttled Rumor Diffusion
// File: src/systems/caravan_engine.js
// ============================================================================

import GraphEngine, { PACKET_ALIGNMENT } from './graph_engine.js';
import {
    createFactPacket,
    propagatePacketAlongPath,
    propagatePacketAlongEdge,
    toRealityVaultFact
} from './narrative_manifest.js';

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
        this.settlementIntelLedger = new Map();
        this.packetDeliveryLog = [];
        this.tradeLedger = [];
        this.assaultLedger = [];
        this.totalDeliveriesCompleted = 0;
        this.totalUnitsDelivered = 0;
        this.totalCaravansAssaulted = 0;
        this.totalPacketsDelivered = 0;
        this.totalPassiveDiffusions = 0;
        this.totalHoursElapsed = 0;
        this.lastDiffusionHour = 0;
        this.passiveDiffusionIntervalHours = 12;
        this.initialized = false;
    }

    ensureInitialized(settlements = [], getCoordsFn = null) {
        if (this.initialized && this.caravans.length > 0) return;
        this.settlementInventories.clear();
        this.settlementIntelLedger.clear();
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
            const sid = Number(s.id);
            this.settlementInventories.set(sid, {
                settlementId: sid, name: s.name, house: s.house, x: coords.x, y: coords.y,
                barrierFuel: Number(s.barrierFuel ?? 50), resources: 40, coin: sid === 0 ? 500 : 120,
                commodity: s.industry || 'ironbark_dust', stockUnits: 45
            });
            this.settlementIntelLedger.set(sid, { arrivedPackets: [], rumors: [], corruptedCount: 0 });
        });
        for (const node of GraphEngine.listNodes({ includeHidden: false })) {
            if (!this.settlementIntelLedger.has(node.id)) {
                this.settlementIntelLedger.set(node.id, { arrivedPackets: [], rumors: [], corruptedCount: 0 });
            }
        }
        this.caravans = CANONICAL_TRADE_CORRIDORS.map((r, idx) => {
            const orig = this.settlementInventories.get(r.originId) || { x: 2260, y: 2180, name: r.originName, house: r.originHouse };
            const dest = this.settlementInventories.get(r.destId) || { x: 2000, y: 2000, name: r.destName, house: r.destHouse };
            const startProg = Number(((idx * 0.17 + 0.15) % 0.85).toFixed(2));
            const dir = idx % 2 === 0 ? 1 : -1;
            const routePath = GraphEngine.getShortestPath(r.originId, r.destId, { alignment: PACKET_ALIGNMENT.ORDERLY });
            const initialPacket = createFactPacket({
                packetType: 'TRADE_INTELLIGENCE',
                originNodeId: dir >= 0 ? r.originId : r.destId,
                targetNodeId: dir >= 0 ? r.destId : r.originId,
                originHouse: dir >= 0 ? r.originHouse : r.destHouse,
                targetHouse: dir >= 0 ? r.destHouse : r.originHouse,
                title: `${r.commodity} Freight Manifest (${r.originName} -> ${r.destName})`,
                source: `${r.originName} Weighhouse Dispatch`,
                owner: r.originHouse,
                valueFuel: r.fuelUnits,
                valueRes: r.resUnits,
                coinValue: r.coinValue,
                commodity: r.commodity,
                costPaid: `${Math.round(routePath.totalTravelHours || 12)}h Corridor Escort`,
                riskDesc: `Exposes ${r.originHouse} ${r.commodity} surplus & toll margin.`
            });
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
                routeHours: routePath.totalTravelHours || 16,
                crossesMountainRing: Boolean(r.crossesMountainRing),
                status: 'IN_TRANSIT', alive: true, hp: 120, maxHp: 120, guardPower: 42,
                cargoManifest: { commodity: r.commodity, commodityUnits: r.resUnits, barrierFuel: r.fuelUnits, coin: r.coinValue },
                propagationStack: [initialPacket]
            };
        });
        this.adventurers = ADVENTURER_ROAM_PARTIES.map((a, idx) => {
            const orig = this.settlementInventories.get(a.originId) || { x: 2260, y: 2180 };
            const dest = this.settlementInventories.get(a.destId) || { x: 2000, y: 2000 };
            const prog = 0.25 + idx * 0.2;
            const routePath = GraphEngine.getShortestPath(a.originId, a.destId, { alignment: PACKET_ALIGNMENT.ORDERLY });
            const guildPacket = createFactPacket({
                packetType: 'GUILD_DISPATCH',
                originNodeId: a.originId,
                targetNodeId: a.destId,
                originHouse: a.faction,
                targetHouse: GraphEngine.getNode(a.destId)?.house || 'House Aethel',
                title: `${a.name} Field Reconnaissance Seal`,
                source: `${a.name} Courier Pouch`,
                owner: a.faction,
                valueFuel: 8,
                valueRes: 14,
                coinValue: a.coin,
                commodity: 'field_recon',
                costPaid: `${Math.round(routePath.totalTravelHours || 10)}h Outrider Dispatch`,
                riskDesc: `Border patrol intel carried by ${a.name}.`
            });
            return {
                id: a.id, name: a.name, entityType: 'ADVENTURER_PARTY', faction: a.faction,
                originId: a.originId, destId: a.destId, directionSign: idx % 2 === 0 ? 1 : -1,
                laneIndex: (idx + 1) % 4, progress: prog,
                x: Math.round(orig.x + (dest.x - orig.x) * prog),
                y: Math.round(orig.y + (dest.y - orig.y) * prog),
                routeHours: routePath.totalTravelHours || 14,
                power: a.power, coin: a.coin, alive: true,
                propagationStack: [guildPacket]
            };
        });
        this.initialized = true;
    }

    advanceNetworkTick(daysDelta = 1.0) {
        this.ensureInitialized();
        const hoursElapsed = Math.max(1, Number(daysDelta || 1) * 24);
        this.totalHoursElapsed += hoursElapsed;
        const baseStep = Math.max(0.05, Number(daysDelta || 1) * 0.25);
        const deliveries = [];
        const packetsDelivered = [];

        this.caravans.forEach(c => {
            if (!c.alive || c.status === 'ASSAULTED_LOOTED') return;
            const pathRes = GraphEngine.getShortestPath(c.originId, c.destId, { alignment: PACKET_ALIGNMENT.ORDERLY });
            const routeHours = Math.max(8, pathRes?.totalTravelHours || c.routeHours || 16);
            c.routeHours = routeHours;
            const step = Math.max(baseStep * 0.65, Math.min(0.65, hoursElapsed / routeHours));
            c.progress = Number((c.progress + c.directionSign * step).toFixed(3));
            const orig = this.settlementInventories.get(c.originId);
            const dest = this.settlementInventories.get(c.destId);

            if (c.progress >= 1.0 || c.progress <= 0.0) {
                const arrivingAtDest = c.progress >= 1.0;
                const receiver = arrivingAtDest ? dest : orig;
                const sender = arrivingAtDest ? orig : dest;
                const fromId = arrivingAtDest ? c.originId : c.destId;
                const toId = arrivingAtDest ? c.destId : c.originId;
                c.progress = arrivingAtDest ? 1.0 : 0.0;
                const deliv = this.completeCaravanDelivery(c, sender, receiver);
                if (deliv) deliveries.push(deliv);
                const arrived = this.deliverCarrierPropagationStack(c, fromId, toId);
                if (arrived.length > 0) packetsDelivered.push(...arrived);
                c.directionSign = arrivingAtDest ? -1 : 1;
            }
            if (orig && dest) {
                c.x = Math.round(orig.x + (dest.x - orig.x) * c.progress);
                c.y = Math.round(orig.y + (dest.y - orig.y) * c.progress);
            }
        });

        this.adventurers.forEach(a => {
            if (!a.alive) return;
            const pathRes = GraphEngine.getShortestPath(a.originId, a.destId, { alignment: PACKET_ALIGNMENT.ORDERLY });
            const routeHours = Math.max(8, pathRes?.totalTravelHours || a.routeHours || 14);
            a.routeHours = routeHours;
            const advStep = Math.max(baseStep * 0.85, Math.min(0.75, (hoursElapsed * 1.15) / routeHours));
            a.progress = Number((a.progress + a.directionSign * advStep).toFixed(3));
            if (a.progress >= 1.0 || a.progress <= 0.0) {
                const arrivingAtDest = a.progress >= 1.0;
                const fromId = arrivingAtDest ? a.originId : a.destId;
                const toId = arrivingAtDest ? a.destId : a.originId;
                a.progress = arrivingAtDest ? 1.0 : 0.0;
                const arrived = this.deliverCarrierPropagationStack(a, fromId, toId);
                if (arrived.length > 0) packetsDelivered.push(...arrived);
                a.directionSign = arrivingAtDest ? -1 : 1;
            }
            const orig = this.settlementInventories.get(a.originId);
            const dest = this.settlementInventories.get(a.destId);
            if (orig && dest) {
                a.x = Math.round(orig.x + (dest.x - orig.x) * a.progress);
                a.y = Math.round(orig.y + (dest.y - orig.y) * a.progress);
            }
        });

        const diffusion = this.stepPassiveRumorDiffusion();
        return {
            deliveries,
            packetsDelivered,
            passiveDiffusions: diffusion.diffusedCount,
            activeCaravans: this.caravans.filter(c => c.alive).length
        };
    }

    completeCaravanDelivery(caravan, sender, receiver) {
        if (!caravan || !caravan.alive || caravan.status === 'ASSAULTED_LOOTED' || !receiver) return null;
        const m = caravan.cargoManifest || {};
        const fuelDelivered = Number(m.barrierFuel || 0);
        const unitsDelivered = Number(m.commodityUnits || 0);
        const saleCoin = Math.max(10, Number(m.coin || 25));

        receiver.barrierFuel = Math.min(999, Math.max(0, Number(receiver.barrierFuel || 0)) + Math.max(0, fuelDelivered));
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
        const nextFuel = Math.min(40, Math.floor(Math.max(0, Number(receiver.barrierFuel || 0)) * 0.08));
        receiver.barrierFuel = Math.max(0, Number(receiver.barrierFuel || 0) - nextFuel);
        caravan.cargoManifest = {
            commodity: receiver.commodity || 'ironbark_dust',
            commodityUnits: nextUnits,
            barrierFuel: nextFuel,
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
        const lootedPackets = Array.isArray(c.propagationStack) ? [...c.propagationStack] : [];

        c.alive = false;
        c.hp = 0;
        c.status = 'ASSAULTED_LOOTED';
        c.cargoManifest = { commodity: m.commodity, commodityUnits: 0, barrierFuel: 0, coin: 0 };
        c.propagationStack = [];
        this.totalCaravansAssaulted += 1;

        if (attacker.isPlayer !== false && rootScope.FacilityEngine) {
            rootScope.FacilityEngine.settlementResources = (rootScope.FacilityEngine.settlementResources || 0) + lootedRes;
            const h = rootScope.CampaignManager?.state?.house;
            if (h) h.barrierFuelUnits = Math.min(120, (h.barrierFuelUnits || 20) + lootedFuel);
            if (rootScope.RealityEditorVault?.discoverFact) {
                for (const pkt of lootedPackets) {
                    const vf = toRealityVaultFact(pkt);
                    if (vf) rootScope.RealityEditorVault.discoverFact(vf);
                }
            }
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
            lootedCoin,
            lootedPackets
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

    dispatchCarrierPacket(carrierId, packetOpts = {}) {
        this.ensureInitialized();
        const carrier = this.caravans.find(c => c.id === carrierId) || this.adventurers.find(a => a.id === carrierId);
        if (!carrier || !carrier.alive || carrier.status === 'ASSAULTED_LOOTED') {
            return { success: false, reason: 'CARRIER_UNAVAILABLE', packet: null };
        }
        const pkt = packetOpts.packetType && packetOpts.payload
            ? packetOpts
            : createFactPacket({
                originNodeId: carrier.originId,
                targetNodeId: carrier.destId,
                originHouse: carrier.originHouse || carrier.faction || 'House Aethel',
                targetHouse: carrier.destHouse || 'House Aethel',
                createdDay: rootScope.EngineParams?.worldDay || 1,
                ...packetOpts
            });
        carrier.propagationStack ??= [];
        carrier.propagationStack.push(pkt);
        return { success: true, carrierId: carrier.id, packet: pkt };
    }

    deliverCarrierPropagationStack(carrier, fromNodeId, toNodeId) {
        if (!carrier || !Array.isArray(carrier.propagationStack) || carrier.propagationStack.length === 0) return [];
        const day = rootScope.EngineParams?.worldDay || 1;
        const ledger = this.settlementIntelLedger.get(Number(toNodeId)) || { arrivedPackets: [], rumors: [], corruptedCount: 0 };
        this.settlementIntelLedger.set(Number(toNodeId), ledger);

        const delivered = [];
        const stack = carrier.propagationStack.splice(0, carrier.propagationStack.length);
        for (const pkt of stack) {
            const pathRes = GraphEngine.getShortestPath(fromNodeId, toNodeId, { alignment: pkt.alignment });
            const arrivedPkt = pathRes.found ? propagatePacketAlongPath(pkt, pathRes, { day }) : pkt;
            ledger.arrivedPackets.unshift(arrivedPkt);
            if (ledger.arrivedPackets.length > 24) ledger.arrivedPackets.pop();
            if (arrivedPkt.calibrationRequired) ledger.corruptedCount += 1;

            this.totalPacketsDelivered += 1;
            const logEntry = {
                packetId: arrivedPkt.id,
                carrierId: carrier.id,
                fromNodeId,
                toNodeId,
                claimState: arrivedPkt.claimState,
                distortionScore: arrivedPkt.distortionScore,
                transitHours: arrivedPkt.transitHours,
                day
            };
            this.packetDeliveryLog.unshift(logEntry);
            if (this.packetDeliveryLog.length > 40) this.packetDeliveryLog.pop();
            delivered.push(arrivedPkt);
            rootScope.EventBus?.emit('CARRIER_INTEL_ARRIVED', arrivedPkt);
        }

        const receiver = this.settlementInventories.get(Number(toNodeId));
        const sender = this.settlementInventories.get(Number(fromNodeId));
        if (receiver && sender) {
            carrier.propagationStack.push(createFactPacket({
                packetType: carrier.entityType === 'ADVENTURER_PARTY' ? 'GUILD_DISPATCH' : 'TRADE_INTELLIGENCE',
                originNodeId: toNodeId,
                targetNodeId: fromNodeId,
                originHouse: receiver.house,
                targetHouse: sender.house,
                title: `${receiver.commodity || 'supply'} Return Ledger (${receiver.name} -> ${sender.name})`,
                source: `${receiver.name} Weighhouse`,
                owner: receiver.house,
                valueFuel: Math.min(40, Math.max(0, Math.floor((receiver.barrierFuel ?? 20) * 0.1))),
                valueRes: Math.max(6, Math.floor((receiver.resources || 20) * 0.25)),
                commodity: receiver.commodity || 'ironbark_dust',
                createdDay: day
            }));
        }
        return delivered;
    }

    seedRumorAtSettlement(nodeIdOrSlug, packetOpts = {}) {
        this.ensureInitialized();
        const nodeId = GraphEngine.resolveNodeId(nodeIdOrSlug);
        if (nodeId === null) return null;
        const node = GraphEngine.getNode(nodeId);
        const pkt = createFactPacket({
            packetType: 'RUMOR_TALK',
            alignment: PACKET_ALIGNMENT.HERESY,
            carrierBound: false,
            allowPassiveDiffusion: true,
            originNodeId: nodeId,
            originHouse: node?.house || 'House Aethel',
            targetHouse: packetOpts.targetHouse || node?.house || 'House Gallows',
            createdDay: rootScope.EngineParams?.worldDay || 1,
            ...packetOpts
        });
        const ledger = this.settlementIntelLedger.get(nodeId) || { arrivedPackets: [], rumors: [], corruptedCount: 0 };
        ledger.rumors.unshift(pkt);
        if (ledger.rumors.length > 16) ledger.rumors.pop();
        this.settlementIntelLedger.set(nodeId, ledger);
        return pkt;
    }

    stepPassiveRumorDiffusion(force = false) {
        if (!force && (this.totalHoursElapsed - this.lastDiffusionHour) < this.passiveDiffusionIntervalHours) {
            return { ran: false, diffusedCount: 0 };
        }
        this.lastDiffusionHour = this.totalHoursElapsed;
        const day = rootScope.EngineParams?.worldDay || 1;
        let diffusedCount = 0;
        const staged = [];

        for (const [nodeId, ledger] of this.settlementIntelLedger.entries()) {
            const spreadable = (ledger.rumors || []).filter(p => p.allowPassiveDiffusion && (p.hops || 0) < 4);
            if (spreadable.length === 0) continue;
            const latest = spreadable[0];
            const neighbors = GraphEngine.getDiffusionNeighbors(nodeId, { alignment: latest.alignment });
            for (const nb of neighbors) {
                const targetLedger = this.settlementIntelLedger.get(nb.neighborId);
                if (!targetLedger) continue;
                const alreadyHas = targetLedger.rumors.some(r => r.id === latest.id || (r.originNodeId === latest.originNodeId && r.payload?.title === latest.payload?.title));
                if (alreadyHas) continue;
                const mutated = propagatePacketAlongEdge(latest, nb, {
                    fromNodeId: nodeId,
                    toNodeId: nb.neighborId,
                    day,
                    stepTag: `diff_${this.totalHoursElapsed}`
                });
                staged.push({ targetId: nb.neighborId, packet: mutated });
                break;
            }
        }

        for (const item of staged) {
            const targetLedger = this.settlementIntelLedger.get(item.targetId);
            if (!targetLedger) continue;
            targetLedger.rumors.unshift(item.packet);
            if (targetLedger.rumors.length > 16) targetLedger.rumors.pop();
            diffusedCount += 1;
            this.totalPassiveDiffusions += 1;
        }
        return { ran: true, diffusedCount };
    }

    getSettlementIntel(nodeIdOrSlug) {
        const nodeId = GraphEngine.resolveNodeId(nodeIdOrSlug);
        if (nodeId === null) return { arrivedPackets: [], rumors: [], corruptedCount: 0 };
        return this.settlementIntelLedger.get(nodeId) || { arrivedPackets: [], rumors: [], corruptedCount: 0 };
    }
}

const singleton = rootScope.CaravanLogisticsEngine || new CaravanLogisticsEngine();
rootScope.CaravanLogisticsEngine = singleton;
export default singleton;

