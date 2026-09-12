/**
 * engines/KnowledgeBaseEngine.js
 *
 * Stores and catalogizes previous successful optimizations (e.g., historical layout moves
 * and actual travel distance reductions) to reuse in future suggestions.
 */
class KnowledgeBaseEngineClass {
    constructor() {
        this.records = [
            { id: 'KB-LAY-101', description: 'Moved Rack C2 closer to cross-aisle', benefit: '13% travel reduction', date: '2026-07-15' },
            { id: 'KB-REP-102', description: 'Pre-replenished Cold SKU-1002 during night shifts', benefit: 'Stockout avoided during demand spike', date: '2026-07-20' }
        ];
    }

    /**
     * Get all knowledge records
     */
    getKnowledgeRecords() {
        return this.records;
    }

    /**
     * Register a new optimization record
     */
    addRecord(description, benefit) {
        const id = 'KB-LAY-' + (100 + this.records.length + 1);
        const record = {
            id,
            description,
            benefit,
            date: new Date().toISOString().split('T')[0]
        };
        this.records.push(record);
        if (window.EventBus) {
            window.EventBus.publish('kb:record:added', record);
        }
    }
}

window.KnowledgeBaseEngine = new KnowledgeBaseEngineClass();
