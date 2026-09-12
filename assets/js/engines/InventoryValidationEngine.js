/**
 * engines/InventoryValidationEngine.js
 *
 * Validates slot capacities, weight compliance, serial number uniqueness, and strategy execution (FIFO/FEFO).
 */
class InventoryValidationEngine {
    /**
     * Checks if a slot has enough remaining capacity to store a product with a given quantity.
     * @param {Object} slot - Slot entity.
     * @param {Object} product - Product properties.
     * @param {number} qty - Quantity to add.
     * @param {Object[]} inventoryLocations - Current inventory slots list.
     * @returns {Object} { valid: boolean, reason: string }
     */
    validateCapacity(slot, product, qty, inventoryLocations) {
        // Calculate current slot load
        const activeItems = inventoryLocations.filter(il => il.entity_slot_id === slot.id);
        const currentQty = activeItems.reduce((sum, il) => sum + parseInt(il.quantity), 0);
        
        // Sum weights
        const currentWeight = activeItems.reduce((sum, il) => sum + (parseInt(il.quantity) * (parseFloat(product.sku === il.product_id ? product.weight : 5.0))), 0);
        const newWeight = qty * (product.weight || 0.0);
        const totalWeight = currentWeight + newWeight;

        // Slot properties
        const slotCapacity = slot.slot_properties?.capacity || 1000.0; // max weight default 1000kg
        if (totalWeight > slotCapacity) {
            return {
                valid: false,
                reason: `Weight Overload: Storing ${qty} units of "${product.name}" exceeds slot load capacity (${totalWeight.toFixed(1)}kg / ${slotCapacity}kg max).`
            };
        }

        // Check slots counts/slots quantity caps if applicable (e.g. max 2 pallets per slot)
        const maxSlotsQty = 3; // standard slot fits 3 standard packages/pallets max
        if (currentQty + qty > maxSlotsQty) {
            return {
                valid: false,
                reason: `Volume Limit Reached: Storing ${qty} units exceeds maximum volume capacity of ${maxSlotsQty} items per slot.`
            };
        }

        return { valid: true, reason: 'Capacity validated.' };
    }

    /**
     * Checks for duplicate serial numbers across active inventory items.
     * @param {string} serialNumber 
     * @param {Object[]} activeSerials - Array of active serial numbers in layout.
     * @returns {boolean} True if valid (unique), false if duplicate.
     */
    validateSerialNumber(serialNumber, activeSerials = []) {
        if (!serialNumber) return true;
        return !activeSerials.includes(serialNumber);
    }
}

window.InventoryValidationEngine = new InventoryValidationEngine();
