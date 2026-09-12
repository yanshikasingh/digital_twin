/**
 * services/TwinIdentityManager.js
 *
 * Guarantees mapping between physical assets/devices and their 3D digital twins in the WebGL scene.
 */
class TwinIdentityManagerClass {
    constructor() {
        this.physicalToDigital = new Map();
    }

    /**
     * Map a physical asset ID to its Three.js Group/Mesh
     * @param {string} id - Device ID or Asset ID
     * @param {THREE.Object3D} mesh - WebGL mesh reference
     */
    registerTwin(id, mesh) {
        this.physicalToDigital.set(id, mesh);
        if (window.EventBus) {
            window.EventBus.publish('twin:registered', { id, mesh });
        }
    }

    /**
     * Unregister mapping
     * @param {string} id
     */
    unregisterTwin(id) {
        if (this.physicalToDigital.has(id)) {
            const mesh = this.physicalToDigital.get(id);
            this.physicalToDigital.delete(id);
            if (window.EventBus) {
                window.EventBus.publish('twin:unregistered', { id, mesh });
            }
        }
    }

    /**
     * Retrieve digital twin reference
     * @param {string} id
     * @returns {THREE.Object3D|null}
     */
    getTwin(id) {
        return this.physicalToDigital.get(id) || null;
    }

    /**
     * Check if asset has a registered twin
     */
    hasTwin(id) {
        return this.physicalToDigital.has(id);
    }

    /**
     * Clear all mappings
     */
    clear() {
        this.physicalToDigital.clear();
    }
}

window.TwinIdentityManager = new TwinIdentityManagerClass();
