/**
 * engines/EquipmentManagementEngine.js
 *
 * Tracks scanners, printers, and auxiliary warehouse hardware tools.
 */
class EquipmentManagementEngine {
    constructor() {
        this.assets = [];
    }

    /**
     * Set active assets register.
     * @param {Object[]} assets 
     */
    setAssets(assets) {
        this.assets = assets || [];
    }

    /**
     * Assigns equipment asset to a worker.
     * @param {string} assetId 
     * @param {string} workerId 
     * @returns {Promise<boolean>}
     */
    async assignAsset(assetId, workerId) {
        const asset = this.assets.find(a => a.asset_id === assetId);
        if (!asset) return false;

        try {
            asset.assigned_to = workerId;
            asset.status = 'In Use';

            if (window.EventBus) {
                window.EventBus.publish('equipment:assigned', { assetId, workerId });
            }
            return true;
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[EquipmentManager] Assign failed:`, err);
            }
            return false;
        }
    }

    /**
     * Releases equipment assignment.
     * @param {string} assetId 
     * @returns {Promise<boolean>}
     */
    async releaseAsset(assetId) {
        const asset = this.assets.find(a => a.asset_id === assetId);
        if (!asset) return false;

        try {
            asset.assigned_to = null;
            asset.status = 'Available';

            if (window.EventBus) {
                window.EventBus.publish('equipment:released', { assetId });
            }
            return true;
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[EquipmentManager] Release failed:`, err);
            }
            return false;
        }
    }

    /**
     * Find assets assigned to worker.
     * @param {string} workerId 
     * @returns {Object[]}
     */
    getWorkerEquipment(workerId) {
        return this.assets.filter(a => a.assigned_to === workerId);
    }
}

window.EquipmentManagementEngine = new EquipmentManagementEngine();
