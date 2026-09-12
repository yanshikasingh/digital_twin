/**
 * engines/StorageAllocationEngine.js
 *
 * Estimates warehouse storage capacities and rack layouts.
 */
class StorageAllocationEngine {
    /**
     * Estimates rack/shelf/slot count and space utilization.
     * @param {number} zoneArea - Zone floor area in m².
     * @param {Object} config - Planning wizard inputs.
     * @returns {Object} Estimated layout stats.
     */
    static estimateCapacity(zoneArea, config) {
        const rackWidth = parseFloat(config.depth) || 1.4;
        const rackLength = parseFloat(config.length) || 2.7;
        const levels = parseInt(config.levels) || 5;
        
        const forkliftAisleMap = {
            'Counterbalance': 3.5,
            'Reach Truck': 2.8,
            'VNA': 1.8,
            'Manual': 1.2,
            'AGV': 2.0
        };
        
        const aisleWidth = forkliftAisleMap[config.forkliftType] || 3.2;

        // Double deep / back-to-back rack calculation
        const unitWidth = (2 * rackWidth) + aisleWidth;
        const unitLength = rackLength;
        const unitArea = unitWidth * unitLength;

        const safetyFactor = 0.75; // Account for boundary offsets & crossing corridors
        const doubleRacksCount = Math.floor((zoneArea * safetyFactor) / unitArea);
        const rackCount = Math.max(0, doubleRacksCount * 2);

        const shelvesCount = rackCount * levels;
        const slotsCount = shelvesCount * 3; // 3 bays/slots per shelf

        const utilization = Math.min(95, Math.max(50, Math.round(92 - (aisleWidth * 2.5))));

        return {
            racks: rackCount,
            shelves: shelvesCount,
            slots: slotsCount,
            utilization: utilization
        };
    }
}

window.StorageAllocationEngine = StorageAllocationEngine;
