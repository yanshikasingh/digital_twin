/**
 * engines/ReplenishmentEngine.js
 *
 * Scans slot inventory levels and flags SKUs falling below their minimum limits to recommend bulk-to-pick replenishment movements.
 */
class ReplenishmentEngine {
    /**
     * Checks inventory levels and suggests replenishment actions.
     * @param {Object[]} inventoryLocations - Current inventory locations list.
     * @param {Object[]} replenishmentRules - Product replenishment thresholds.
     * @param {Object[]} allSlots - All layout slots (to find empty picking slots).
     * @param {Object[]} entities - Layout entities (to locate rack parent ids).
     * @returns {Object[]} List of suggested replenishment actions.
     */
    suggestReplenishments(inventoryLocations, replenishmentRules, allSlots, entities) {
        const suggestions = [];

        // Sum quantities per product in the entire warehouse
        const productQuantities = {};
        for (const loc of inventoryLocations) {
            const sku = loc.product_id;
            if (!productQuantities[sku]) {
                productQuantities[sku] = {
                    total: 0,
                    pickingQty: 0,
                    bulkQty: 0,
                    bulkLocations: [],
                    pickingLocations: []
                };
            }
            const qty = parseInt(loc.quantity) || 0;
            productQuantities[sku].total += qty;

            // Find if this slot is in Bulk or standard storage. We can check the parent zone or slot status
            const slotId = loc.entity_slot_id;
            const slotEntity = entities.find(e => e.id === slotId);
            const parentShelf = slotEntity ? entities.find(e => e.id === slotEntity.parent_id) : null;
            const parentRack = parentShelf ? entities.find(e => e.id === parentShelf.parent_id) : null;
            const rackZoneId = parentRack?.rack_properties?.zone_id || '';

            // Standard picking locations are usually in "Storage" zones
            if (rackZoneId.toLowerCase().includes('bulk') || rackZoneId.toLowerCase().includes('reserve')) {
                productQuantities[sku].bulkQty += qty;
                productQuantities[sku].bulkLocations.push({ slotId, qty, batchId: loc.batch_id });
            } else {
                productQuantities[sku].pickingQty += qty;
                productQuantities[sku].pickingLocations.push({ slotId, qty });
            }
        }

        // Evaluate replenishment rules
        for (const rule of replenishmentRules) {
            const sku = rule.product_id;
            const stats = productQuantities[sku] || { total: 0, pickingQty: 0, bulkQty: 0, bulkLocations: [], pickingLocations: [] };
            
            // Trigger when stock in standard picking slots falls below rule minimum threshold
            if (stats.pickingQty < rule.minimum_quantity) {
                const targetQuantity = rule.maximum_quantity - stats.pickingQty;
                
                // Check if we have stock in bulk reserve locations to replenish the picking slot
                if (stats.bulkQty > 0) {
                    // Pick the bulk location with stock
                    const source = stats.bulkLocations.find(l => l.qty > 0);
                    if (source) {
                        const qtyToMove = Math.min(targetQuantity, source.qty);
                        
                        // Find a picking slot that belongs to this product, or find an empty picking slot
                        let targetSlotId = null;
                        if (stats.pickingLocations.length > 0) {
                            targetSlotId = stats.pickingLocations[0].slotId;
                        } else {
                            // Find an empty standard pick slot
                            const emptyPickSlot = allSlots.find(s => {
                                const parentShelf = entities.find(e => e.id === s.parent_id);
                                const parentRack = parentShelf ? entities.find(e => e.id === parentShelf.parent_id) : null;
                                const zoneId = parentRack?.rack_properties?.zone_id || '';
                                const isBulk = zoneId.toLowerCase().includes('bulk') || zoneId.toLowerCase().includes('reserve');
                                const isOccupied = inventoryLocations.some(il => il.entity_slot_id === s.id);
                                return !isBulk && !isOccupied;
                            });
                            if (emptyPickSlot) targetSlotId = emptyPickSlot.id;
                        }

                        if (targetSlotId) {
                            suggestions.push({
                                product_id: sku,
                                from_slot: source.slotId,
                                to_slot: targetSlotId,
                                quantity: qtyToMove,
                                batch_id: source.batchId,
                                reason: `Replenishment Triggered: Pick stock (${stats.pickingQty}) fell below min threshold (${rule.minimum_quantity}). Transferring from bulk.`
                            });
                        }
                    }
                }
            }
        }

        return suggestions;
    }
}

window.ReplenishmentEngine = new ReplenishmentEngine();
