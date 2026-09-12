/**
 * services/FeatureStore.js
 *
 * Centralizes the calculation and distribution of reusable operational features
 * such as 7-day moving averages, zone temperature trends, and vehicle idle times.
 */
class FeatureStoreClass {
    constructor() {
        this.features = new Map();
    }

    /**
     * Fetch feature sets from database
     */
    async loadFeatures() {
        try {
            const res = await fetch('api.php/v1/ai/features');
            const result = await res.json();
            if (result.status === 'success') {
                this.features.clear();
                result.data.forEach(f => {
                    this.features.set(f.feature_name, f.feature_value);
                });
                if (window.EventBus) {
                    window.EventBus.publish('ai:features:loaded', this.getAllFeatures());
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[FeatureStore] Failed to load features:', err);
            }
        }
    }

    /**
     * Get feature value by name
     * @param {string} name
     * @param {number} fallback
     */
    getFeature(name, fallback = 0.0) {
        return this.features.has(name) ? this.features.get(name) : fallback;
    }

    /**
     * Get list of all compiled features
     */
    getAllFeatures() {
        return Array.from(this.features.entries()).map(([name, value]) => ({ name, value }));
    }
}

window.FeatureStore = new FeatureStoreClass();
