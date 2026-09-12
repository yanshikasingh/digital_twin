/**
 * engines/CapacityEngine.js
 *
 * Evaluates storage occupancy, load constraints, and volume utilization stats.
 */
class CapacityEngine {
    /**
     * Aggregates storage statistics from layout entities.
     * @param {Object[]} entities - Complete entities catalog.
     * @returns {Object} Calculated metrics dashboard payload.
     */
    static calculate(entities) {
        if (!entities || entities.length === 0) {
            return {
                totalSlots: 0,
                occupiedSlots: 0,
                freeSlots: 0,
                weightCapacity: 0.0,
                volumeCapacity: 0.0,
                occupancyRate: 0.0
            };
        }

        const slots = entities.filter(e => e.type === 'slot');
        let occupied = 0;
        let weightCap = 0.0;
        let volumeCap = 0.0;

        slots.forEach(slot => {
            const props = slot.slot_properties || {};
            if (props.occupied) occupied++;
            weightCap += parseFloat(props.capacity) || 0.0;

            const geom = slot.geometry || {};
            const vol = (parseFloat(geom.length) || 0.0) * (parseFloat(geom.width) || 0.0) * (parseFloat(geom.height) || 0.0);
            volumeCap += vol;
        });

        const maxSlots = slots.length;
        const free = maxSlots - occupied;
        const rate = maxSlots > 0 ? Math.round((occupied / maxSlots) * 1000) / 10 : 0.0;

        return {
            totalSlots: maxSlots,
            occupiedSlots: occupied,
            freeSlots: free,
            weightCapacity: weightCap,
            volumeCapacity: volumeCap,
            occupancyRate: rate
        };
    }
}

window.CapacityEngine = CapacityEngine;
