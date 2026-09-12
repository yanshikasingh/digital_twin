/**
 * engines/AislePlanningEngine.js
 *
 * Configures the aisle network, travel lanes, and forklift turnaround corridors.
 */
class AislePlanningEngine {
    /**
     * Calculates the coordinate segments for aisles within a zone.
     * @param {Object} dimensions - Zone dimensions { length, width }
     * @param {number} startX - Start X coordinate of the zone.
     * @param {number} endX - End X coordinate of the zone.
     * @param {number} aisleWidth - Width of secondary access aisles.
     * @returns {Object[]} Generated aisle objects.
     */
    static generateAisles(dimensions, startX, endX, aisleWidth) {
        const { width } = dimensions; // warehouse width (along Z)
        const aisles = [];

        // 1. Generate Main Turnaround Lanes (horizontal at Z-ends)
        const mainAisleThickness = Math.max(parseFloat(aisleWidth) || 3.0, 3.0); // 3m minimum safety corridor, grows with forklift aisle width
        aisles.push({
            id: `aisle_main_bottom_${Math.random().toString(36).substr(2, 5)}`,
            name: 'Main Travel Lane A',
            type: 'aisle',
            geometry: {
                polygon: [
                    { x: startX, z: 0 },
                    { x: endX, z: 0 },
                    { x: endX, z: mainAisleThickness },
                    { x: startX, z: mainAisleThickness }
                ]
            },
            aisle_properties: {
                width: mainAisleThickness,
                direction: 'both',
                forklift_type: 'counterbalance',
                speed_limit: 8.0
            }
        });

        aisles.push({
            id: `aisle_main_top_${Math.random().toString(36).substr(2, 5)}`,
            name: 'Main Travel Lane B',
            type: 'aisle',
            geometry: {
                polygon: [
                    { x: startX, z: width - mainAisleThickness },
                    { x: endX, z: width - mainAisleThickness },
                    { x: endX, z: width },
                    { x: startX, z: width }
                ]
            },
            aisle_properties: {
                width: mainAisleThickness,
                direction: 'both',
                forklift_type: 'counterbalance',
                speed_limit: 8.0
            }
        });

        return aisles;
    }
}

window.AislePlanningEngine = AislePlanningEngine;
