/**
 * engines/PutawayOptimizationEngine.js
 *
 * Scores candidate slots for put-away optimization to maximize travel efficiency, balance rack load, and optimize ABC velocity storage.
 */
class PutawayOptimizationEngine {
    /**
     * Scores a candidate slot for a specific product put-away.
     * @param {Object} slot - Slot entity details.
     * @param {Object} parentRack - Parent rack entity.
     * @param {Object} product - Product properties.
     * @param {Object} zonesMap - Map of zone details.
     * @returns {number} Score between 0 and 100.
     */
    scoreSlot(slot, parentRack, product, zonesMap) {
        let score = 50; // Starting baseline

        // Retrieve product characteristics
        const abc = product.abc_class || 'C';
        const weightClass = product.weight_class || 'Light';

        // 1. ABC Storage Placement (Weight: 20%)
        // Fast-moving "A" products should be placed in zones close to shipping/receiving lanes.
        // Slow-moving "C" products further back.
        const parentZoneId = parentRack.rack_properties?.zone_id;
        const parentZone = zonesMap.get(parentZoneId);
        if (parentZone) {
            const priority = parentZone.priority || 1;
            if (abc === 'A') {
                // High priority zones match A-items
                score += (10 - priority) * 2; // Priority 1 gets +18
            } else if (abc === 'C') {
                // Low priority zones match C-items
                score += priority * 2; // Priority 10 gets +20
            } else {
                score += 10;
            }
        }

        // 2. Weight Compatibility / Rack Level Balance (Weight: 20%)
        // Heavy items on lower levels (levels 1 or 2 of the rack), light items higher up.
        const shelfId = slot.parent_id;
        const levelMatch = shelfId.match(/lvl(\d+)/);
        const levelIndex = levelMatch ? parseInt(levelMatch[1]) : 1;

        if (weightClass === 'Heavy' || product.weight > 100.0) {
            if (levelIndex <= 2) {
                score += 20; // safe placement
            } else {
                score -= 15; // penalize heavily placing heavy item on high level
            }
        } else {
            // Light items can go anywhere, but prefer higher levels to keep lower levels free for heavy items.
            if (levelIndex > 2) {
                score += 15;
            }
        }

        // 3. Travel Distance (Weight: 30%)
        // Route-aware picking: closer to center coordinates of Dispatch (usually x=length/2, z=width) or Receiving (x=length/2, z=0)
        // Let's assume Receiving is at (0, 0, 0) and Shipping is at the opposite end.
        const slotPos = slot.transform.position;
        if (abc === 'A') {
            // Put fast items closer to Dispatch/Receiving (assuming near x=0, z=0 bounds)
            const travelDist = Math.sqrt(slotPos.x * slotPos.x + slotPos.z * slotPos.z);
            // Higher score for lower travel distance
            score += Math.max(0, 30 - travelDist * 0.5);
        } else {
            // C items can go further away
            const travelDist = Math.sqrt(slotPos.x * slotPos.x + slotPos.z * slotPos.z);
            score += Math.min(30, travelDist * 0.2);
        }

        // 4. Stacking / Fragility Match (Weight: 20%)
        if (product.fragile) {
            if (levelIndex === 1) {
                // Fragile items on ground floor is safer
                score += 10;
            }
        }

        // Clip score between 0 and 100
        return Math.max(0, Math.min(100, score));
    }

    /**
     * Finds and ranks the best slots for a product among all empty slots.
     * @param {Object[]} slots - List of available slots.
     * @param {Object} product - Product profile.
     * @param {Object[]} entities - All warehouse layout entities.
     * @param {Object[]} zones - All warehouse zones.
     * @returns {Object[]} Ranked slots: { slot, score }
     */
    optimizePutaway(slots, product, entities, zones) {
        const parentRacksMap = new Map(entities.filter(e => e.type === 'rack').map(r => [r.id, r]));
        const zonesMap = new Map(zones.map(z => [z.id, z]));
        const shelvesMap = new Map(entities.filter(e => e.type === 'shelf').map(s => [s.id, s]));

        const results = [];
        for (const slot of slots) {
            const parentShelf = shelvesMap.get(slot.parent_id);
            if (!parentShelf) continue;
            const parentRack = parentRacksMap.get(parentShelf.parent_id);
            if (!parentRack) continue;

            const finalScore = this.scoreSlot(slot, parentRack, product, zonesMap);
            results.push({ slot, score: finalScore });
        }

        // Sort descending by score
        results.sort((a, b) => b.score - a.score);
        return results;
    }
}

window.PutawayOptimizationEngine = new PutawayOptimizationEngine();
