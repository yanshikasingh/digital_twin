/**
 * engines/ResourceManager.js
 *
 * Coordinates real-time checks and status reservations for vehicles, workers, equipment, and dock doors.
 */
class ResourceManager {
    constructor() {
        this.allocatedResources = new Map();
    }

    /**
     * Attempts to lock a resource.
     * @param {string} resourceId 
     * @param {string} type - 'vehicle', 'worker', 'equipment', 'dock'
     * @param {string} purpose - Details of active task/mission
     * @returns {boolean} True if lock succeeded, false if resource is already in use.
     */
    allocateResource(resourceId, type, purpose) {
        if (this.allocatedResources.has(resourceId)) {
            if (window.Logger) {
                Logger.warn(`[ResourceManager] Resource "${resourceId}" is already locked.`);
            }
            return false;
        }

        this.allocatedResources.set(resourceId, {
            type,
            purpose,
            timestamp: Date.now()
        });

        if (window.EventBus) {
            window.EventBus.publish('resource:allocated', { id: resourceId, type, purpose });
        }
        return true;
    }

    /**
     * Unlocks/releases a resource.
     * @param {string} resourceId 
     * @returns {boolean}
     */
    releaseResource(resourceId) {
        if (!this.allocatedResources.has(resourceId)) return false;

        const info = this.allocatedResources.get(resourceId);
        this.allocatedResources.delete(resourceId);

        if (window.EventBus) {
            window.EventBus.publish('resource:released', { id: resourceId, type: info.type });
        }
        return true;
    }

    /**
     * Check if a resource is available.
     * @param {string} resourceId 
     * @returns {boolean}
     */
    isAvailable(resourceId) {
        return !this.allocatedResources.has(resourceId);
    }

    /**
     * Filters available resources of a given type.
     * @param {Object[]} itemsList - State array of items (vehicles, workers, equipment)
     * @param {string} type - 'vehicle', 'worker', 'equipment'
     * @returns {Object[]}
     */
    filterAvailable(itemsList, type) {
        if (!itemsList) return [];
        return itemsList.filter(item => {
            const id = item.id || item.asset_id || item.employee_id;
            return this.isAvailable(id) && item.status === 'Available';
        });
    }
}

window.ResourceManager = new ResourceManager();
