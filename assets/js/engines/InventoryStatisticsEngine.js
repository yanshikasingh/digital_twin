/**
 * engines/InventoryStatisticsEngine.js
 *
 * Computes warehouse statistics, density KPIs, cube utilization, and operational heatmap values.
 */
class InventoryStatisticsEngine {
    /**
     * Compute KPIs for execution stats.
     * @param {Object[]} inventory - Current inventory items list.
     * @param {Object[]} slots - All warehouse slots.
     * @returns {Object} Statistics KPIs.
     */
    calculate(inventory, slots) {
        const totalSlotsCount = slots.length;
        const occupiedSlotsCount = slots.filter(s => s.slot_properties?.occupied || inventory.some(il => il.entity_slot_id === s.id)).length;
        const emptySlotsCount = totalSlotsCount - occupiedSlotsCount;
        const occupancyPercent = totalSlotsCount > 0 ? (occupiedSlotsCount / totalSlotsCount) * 100 : 0.0;
        
        const totalQuantity = inventory.reduce((sum, il) => sum + parseInt(il.quantity || 0), 0);
        const inventoryDensity = totalSlotsCount > 0 ? totalQuantity / totalSlotsCount : 0.0;

        // Cube utilization (assuming average pallet size is 1.2m x 1.0m x 1.5m = 1.8m3, slot size is length x depth x height)
        let totalStorageVolume = 0.0;
        slots.forEach(s => {
            const g = s.geometry;
            totalStorageVolume += (g.length * g.width * g.height);
        });

        // Assuming cargo occupies a percentage of the slot volume
        let cargoVolume = 0.0;
        inventory.forEach(il => {
            const qty = parseInt(il.quantity || 0);
            cargoVolume += (qty * 1.5); // 1.5 m3 per pallet package
        });
        const cubeUtilizationPercent = totalStorageVolume > 0 ? Math.min(100.0, (cargoVolume / totalStorageVolume) * 100) : 0.0;

        // SKU Distribution
        const skuDistribution = {};
        inventory.forEach(il => {
            skuDistribution[il.product_id] = (skuDistribution[il.product_id] || 0) + parseInt(il.quantity || 0);
        });

        return {
            totalSlots: totalSlotsCount,
            occupiedSlots: occupiedSlotsCount,
            emptySlots: emptySlotsCount,
            occupancyPercent: occupancyPercent,
            totalQuantity: totalQuantity,
            density: inventoryDensity,
            cubeUtilizationPercent: cubeUtilizationPercent,
            skuDistribution: skuDistribution
        };
    }

    /**
     * Compute slot heatmap scale values (0.0 to 1.0) based on parameter type.
     * @param {Object[]} inventory - Active inventory locations.
     * @param {Object[]} movements - Inventory movement log.
     * @param {Object[]} slots - All layout slots.
     * @param {string} heatmapType - 'turnover', 'low_turnover', 'frequently_picked', 'overstock', 'understock', 'expiring', 'occupancy'.
     * @returns {Object} Map of slotId -> heat intensity (0.0 to 1.0).
     */
    calculateHeatmapData(inventory, movements, slots, heatmapType = 'occupancy') {
        const heatmap = {};

        // Default all slots to 0.0
        slots.forEach(s => {
            heatmap[s.id] = 0.0;
        });

        if (heatmapType === 'occupancy') {
            inventory.forEach(il => {
                const slotId = il.entity_slot_id;
                const qty = parseInt(il.quantity || 0);
                heatmap[slotId] = Math.min(1.0, qty / 3.0); // max 3 items = 1.0 heat
            });
        } else if (heatmapType === 'turnover') {
            // Count SKU frequencies in movement history
            const skuFrequencies = {};
            movements.forEach(m => {
                skuFrequencies[m.product_id] = (skuFrequencies[m.product_id] || 0) + 1;
            });

            inventory.forEach(il => {
                const sku = il.product_id;
                const freq = skuFrequencies[sku] || 0;
                heatmap[il.entity_slot_id] = Math.min(1.0, freq / 10.0); // 10 movements = full heat
            });
        } else if (heatmapType === 'overstock') {
            inventory.forEach(il => {
                const qty = parseInt(il.quantity || 0);
                if (qty >= 3) {
                    heatmap[il.entity_slot_id] = 1.0; // Overstocked
                } else if (qty === 2) {
                    heatmap[il.entity_slot_id] = 0.5;
                }
            });
        } else if (heatmapType === 'expiring') {
            // Check expiry dates
            const now = Date.now();
            inventory.forEach(il => {
                if (il.expiry_date) {
                    const expiryTime = new Date(il.expiry_date).getTime();
                    const daysLeft = (expiryTime - now) / (1000 * 3600 * 24);
                    if (daysLeft < 30) {
                        // High heat for expiring soon (less than 30 days)
                        heatmap[il.entity_slot_id] = Math.max(0.2, 1.0 - (daysLeft / 30.0));
                    }
                }
            });
        } else if (heatmapType === 'understock') {
            // Slots that are depleted or close to their reserved quantity need replenishment
            inventory.forEach(il => {
                const qty = parseInt(il.quantity || 0);
                const reserved = parseInt(il.reserved_quantity || 0);
                const effective = qty - reserved;
                if (effective <= 0) {
                    heatmap[il.entity_slot_id] = 1.0; // Fully consumed / reserved out
                } else {
                    heatmap[il.entity_slot_id] = Math.max(0.2, 1.0 - (effective / 3.0));
                }
            });
        } else if (heatmapType === 'low_turnover') {
            // Invert turnover: slots holding rarely-moved SKUs get high heat
            const skuFrequencies = {};
            movements.forEach(m => {
                skuFrequencies[m.product_id] = (skuFrequencies[m.product_id] || 0) + 1;
            });
            const maxFreq = Math.max(1, ...Object.values(skuFrequencies));
            inventory.forEach(il => {
                const freq = skuFrequencies[il.product_id] || 0;
                heatmap[il.entity_slot_id] = 1.0 - (freq / maxFreq);
            });
        } else if (heatmapType === 'frequently_picked') {
            // Heat from actual picking movement history
            const pickCounts = {};
            movements.forEach(m => {
                if (m.movement_type === 'Picking' || m.movement_type === 'Picked') {
                    pickCounts[m.product_id] = (pickCounts[m.product_id] || 0) + 1;
                }
            });
            const maxPicks = Math.max(5, ...Object.values(pickCounts));
            inventory.forEach(il => {
                heatmap[il.entity_slot_id] = Math.min(1.0, (pickCounts[il.product_id] || 0) / maxPicks);
            });
        }

        return heatmap;
    }
}

window.InventoryStatisticsEngine = new InventoryStatisticsEngine();
