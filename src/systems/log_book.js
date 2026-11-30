// ============================================================================
// Dark Forest Engine - Player Log Book System
// File: src/systems/log_book.js
// Persistent player journal recording:
// 1. What the player was tasked with doing last (active and historical tasks)
// 2. Which village Careers Board and Merchant Liaison directed/assigned them
// 3. Step-by-step objective status (DIRECTED_TO_MERCHANT -> IN_FIELD -> OBJECTIVE_ACQUIRED -> COMPLETED / STOLEN)
// 4. All actionable advice received from merchants, scouts, and omens on how to handle the task
// ============================================================================

const rootScope = typeof window !== 'undefined' ? window : globalThis;

export class LogBookSystem {
    constructor() {
        this.entries = new Map();
        this._entryOrder = [];
        this._nextEntryId = 1;
    }

    recordTask({
        questId = null,
        villageId = 'village_oakhaven',
        villageName = 'Oakhaven',
        careerId = 'hunter',
        careerName = 'Hunter',
        merchantId = null,
        merchantName = 'Master Merchant',
        merchantLocation = 'Market Quarter',
        taskType = 'FETCH_AND_RECOVER',
        title = 'Career Task',
        objectiveDescription = '',
        targetItem = null,
        targetSector = null,
        initialAdvice = '',
        status = 'DIRECTED_TO_MERCHANT',
        day = null
    } = {}) {
        const entryId = questId || `log_entry_${this._nextEntryId++}`;
        const worldDay = day ?? (rootScope.EngineParams?.worldDay || 1);

        const adviceList = [];
        if (initialAdvice) {
            adviceList.push({
                day: worldDay,
                speaker: merchantName || 'Village Careers Board',
                advice: initialAdvice
            });
        }

        const entry = {
            entryId,
            questId: entryId,
            createdDay: worldDay,
            updatedDay: worldDay,
            villageId,
            villageName,
            careerId,
            careerName,
            merchantId,
            merchantName,
            merchantLocation,
            taskType,
            title,
            objectiveDescription,
            targetItem,
            targetSector,
            status,
            hasContractDocument: true,
            hasObjectiveItem: false,
            adviceReceived: adviceList,
            progressNotes: [`Day ${worldDay}: Task recorded at ${villageName} (${title}).`]
        };

        this.entries.set(entryId, entry);
        this._touchOrder(entryId);
        rootScope.EventBus?.emit?.('UI_LOG', `📓 [LOG BOOK] Recorded task "${title}" (${merchantName} @ ${villageName}).`);
        return entry;
    }

    addAdvice(entryId, adviceText, speaker = 'Merchant Liaison', day = null) {
        const entry = this.entries.get(entryId);
        if (!entry || !adviceText) return null;
        const worldDay = day ?? (rootScope.EngineParams?.worldDay || 1);
        entry.adviceReceived.push({ day: worldDay, speaker, advice: adviceText });
        entry.updatedDay = worldDay;
        this._touchOrder(entryId);
        return entry;
    }

    updateTaskStatus(entryId, newStatus, progressNote = '', updates = {}) {
        const entry = this.entries.get(entryId);
        if (!entry) return null;
        const worldDay = rootScope.EngineParams?.worldDay || entry.updatedDay || 1;
        entry.status = newStatus;
        entry.updatedDay = worldDay;

        if (typeof updates.hasContractDocument === 'boolean') entry.hasContractDocument = updates.hasContractDocument;
        if (typeof updates.hasObjectiveItem === 'boolean') entry.hasObjectiveItem = updates.hasObjectiveItem;
        if (updates.objectiveDescription) entry.objectiveDescription = updates.objectiveDescription;
        if (progressNote) entry.progressNotes.push(`Day ${worldDay}: ${progressNote}`);
        this._touchOrder(entryId);
        return entry;
    }

    _touchOrder(entryId) {
        this._entryOrder = this._entryOrder.filter(id => id !== entryId);
        this._entryOrder.push(entryId);
    }

    getLastTaskReminder() {
        if (this._entryOrder.length === 0) return null;
        const latestId = this._entryOrder[this._entryOrder.length - 1];
        const entry = this.entries.get(latestId);
        if (!entry) return null;

        return {
            entryId: entry.entryId,
            title: entry.title,
            status: entry.status,
            villageName: entry.villageName,
            careerName: entry.careerName,
            merchantName: entry.merchantName,
            merchantLocation: entry.merchantLocation,
            whatYouWereTaskedWithLast: entry.objectiveDescription,
            targetItem: entry.targetItem,
            targetSector: entry.targetSector,
            adviceOnHowToHandleIt: entry.adviceReceived.map(a => `[${a.speaker}]: ${a.advice}`),
            rawAdviceRecords: [...entry.adviceReceived],
            progressNotes: [...entry.progressNotes]
        };
    }

    getActiveTasks() {
        return Array.from(this.entries.values()).filter(
            e => e.status !== 'COMPLETED' && e.status !== 'STOLEN_BY_HUNTER' && e.status !== 'FAILED'
        );
    }

    getAllEntries() {
        return this._entryOrder.map(id => this.entries.get(id)).filter(Boolean);
    }
}

rootScope.LogBookSystem = rootScope.LogBookSystem || new LogBookSystem();
export default rootScope.LogBookSystem;
