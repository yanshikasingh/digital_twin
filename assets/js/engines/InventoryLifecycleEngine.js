/**
 * engines/InventoryLifecycleEngine.js
 *
 * Implements the inventory lifecycle state machine for warehouse items.
 */
class InventoryLifecycleEngine {
    constructor() {
        this.states = {
            RECEIVED: 'Received',
            QUALITY_INSPECTION: 'Quality Inspection',
            AVAILABLE: 'Available',
            RESERVED: 'Reserved',
            ALLOCATED: 'Allocated',
            PICKING: 'Picking',
            PACKED: 'Packed',
            LOADED: 'Loaded',
            SHIPPED: 'Shipped',
            RETURNED: 'Returned',
            DAMAGED: 'Damaged',
            DISPOSED: 'Disposed'
        };

        // Allowed transitions mapping
        this.transitions = {
            [this.states.RECEIVED]: [this.states.QUALITY_INSPECTION, this.states.DAMAGED, this.states.DISPOSED],
            [this.states.QUALITY_INSPECTION]: [this.states.AVAILABLE, this.states.DAMAGED, this.states.DISPOSED],
            [this.states.AVAILABLE]: [this.states.RESERVED, this.states.ALLOCATED, this.states.PICKING, this.states.DAMAGED],
            [this.states.RESERVED]: [this.states.ALLOCATED, this.states.AVAILABLE, this.states.PICKING],
            [this.states.ALLOCATED]: [this.states.PICKING, this.states.AVAILABLE],
            [this.states.PICKING]: [this.states.PACKED, this.states.AVAILABLE],
            [this.states.PACKED]: [this.states.LOADED, this.states.AVAILABLE],
            [this.states.LOADED]: [this.states.SHIPPED],
            [this.states.SHIPPED]: [this.states.RETURNED],
            [this.states.RETURNED]: [this.states.QUALITY_INSPECTION, this.states.AVAILABLE, this.states.DAMAGED],
            [this.states.DAMAGED]: [this.states.DISPOSED],
            [this.states.DISPOSED]: []
        };
    }

    /**
     * Validate if a state transition is permitted.
     * @param {string} current - Current lifecycle state.
     * @param {string} target - Target lifecycle state.
     * @returns {boolean}
     */
    isValidTransition(current, target) {
        if (!current) return true; // Initializing state is always valid
        const allowed = this.transitions[current] || [];
        return allowed.includes(target);
    }

    /**
     * Executes an inventory item state transition.
     * @param {Object} inventoryItem - The inventory location object ({id, product_id, status...})
     * @param {string} targetState - The new state to apply.
     * @returns {Promise<boolean>}
     */
    async transition(inventoryItem, targetState) {
        if (!this.isValidTransition(inventoryItem.status, targetState)) {
            if (window.Logger) {
                Logger.warn(`[InventoryLifecycleEngine] Invalid transition from "${inventoryItem.status}" to "${targetState}" for inventory item ID ${inventoryItem.id}`);
            }
            return false;
        }

        try {
            const res = await fetch('api.php/v1/inventory-states', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    inventory_id: inventoryItem.id,
                    state: targetState
                })
            });
            const data = await res.json();

            if (data.status === 'success') {
                inventoryItem.status = targetState;
                if (window.EventBus) {
                    window.EventBus.publish('inventory:state:changed', {
                        inventory_id: inventoryItem.id,
                        state: targetState
                    });
                }
                return true;
            }
            return false;
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[InventoryLifecycleEngine] Failed to transition state:`, err);
            }
            return false;
        }
    }
}

window.InventoryLifecycleEngine = new InventoryLifecycleEngine();
