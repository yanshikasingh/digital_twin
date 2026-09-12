/**
 * services/AIModelRegistry.js
 *
 * Keeps track of model versions, training timestamps, accuracy records,
 * and deployment statuses.
 */
class AIModelRegistryClass {
    constructor() {
        this.models = new Map();
    }

    /**
     * Load model records from database
     */
    async loadModels() {
        try {
            const res = await fetch('api.php/v1/ai/models');
            const result = await res.json();
            if (result.status === 'success') {
                this.models.clear();
                result.data.forEach(m => {
                    this.models.set(m.id, m);
                });
                if (window.EventBus) {
                    window.EventBus.publish('ai:models:loaded', this.getAllModels());
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[AIModelRegistry] Failed to fetch models:', err);
            }
        }
    }

    /**
     * Retrieve single model by ID
     * @param {string} id
     */
    getModel(id) {
        return this.models.get(id) || null;
    }

    /**
     * Get list of all registered models
     */
    getAllModels() {
        return Array.from(this.models.values());
    }
}

window.AIModelRegistry = new AIModelRegistryClass();
