/**
 * engines/RackPlannerEngine.js
 *
 * Places arrays of rack rows, shelves, and slot entities inside target zones.
 */
class RackPlannerEngine {
    /**
     * Generates a coordinate array of racks, shelves, slots, and aisles for a zone.
     * @param {Object} zone - Target layout zone object.
     * @param {Object} config - Config wizard parameters.
     * @param {Object} dimensions - Warehouse dimensions { length, width, height }
     * @param {string} whCode - Warehouse identifier code.
     * @returns {Object} { entities: Object[], aisles: Object[] }
     */
    static generateStorageLayout(zone, config, dimensions, whCode) {
        const entities = [];
        const zoneId = zone.id;

        // Parse bounds of the target zone slice
        const xCoords = zone.geometry.polygon.map(p => p.x);
        const startX = Math.min(...xCoords);
        const endX = Math.max(...xCoords);
        const zoneLength = endX - startX;
        const width = dimensions.width;

        const rackHeight = parseFloat(config.height) || 9.0;
        const rackLength = parseFloat(config.length) || 2.7;
        const rackDepth = parseFloat(config.depth) || 1.1;
        const levels = parseInt(config.levels) || 5;
        const maxWeight = parseFloat(config.maxWeight) || 5000;
        const rackType = config.rackType || 'Selective Pallet Rack';

        const forkliftAisleMap = {
            'Counterbalance': 3.5,
            'Reach Truck': 2.8,
            'VNA': 1.8,
            'Manual': 1.2,
            'AGV': 2.0
        };
        const aisleWidth = forkliftAisleMap[config.forkliftType] || 3.2;

        // 1. Generate local aisle safety lines
        const aisles = AislePlanningEngine.generateAisles(dimensions, startX, endX, aisleWidth);

        // Tag the main turnaround lanes with the configured forklift type so
        // clearance validation compares against the right width threshold.
        const fleet = config.forkliftType || 'Counterbalance';
        aisles.forEach(a => {
            if (a.name === 'Main Travel Lane A' || a.name === 'Main Travel Lane B') {
                a.aisle_properties.forklift_type = fleet;
            }
        });

        // Turnaround buffers at top & bottom ends (grow with the forklift aisle width)
        const mainAisleThickness = Math.max(parseFloat(aisleWidth) || 3.0, 3.0);

        let currentX = startX + 1.0; // 1m border offset
        let rackIndex = 1;

        // Slice column rows along the X axis
        while (currentX + (2 * rackDepth) <= endX - 1.0) {
            const rackX1 = currentX + (rackDepth / 2);
            const rackX2 = currentX + (1.5 * rackDepth);

            let currentZ = mainAisleThickness + 0.5;

            // Generate side-by-side racks vertically along Z axis
            while (currentZ + rackLength <= width - mainAisleThickness - 0.5) {
                const zCenter = currentZ + (rackLength / 2);

                // Row Column pair (back-to-back racks)
                const rackPositions = [
                    { x: rackX1, z: zCenter, rotation: 0, codeSuffix: 'A' },
                    { x: rackX2, z: zCenter, rotation: Math.PI, codeSuffix: 'B' }
                ];

                rackPositions.forEach(pos => {
                    const rackId = `rack_${zoneId}_idx${rackIndex}_${pos.codeSuffix}`;
                    const rCodeStr = String(rackIndex).padStart(3, '0') + pos.codeSuffix;
                    const zCode = zone.code || 'SZ';

                    const rackEntity = {
                        id: rackId,
                        type: 'rack',
                        parent_id: zoneId,
                        transform: {
                            position: { x: pos.x, y: 0.0, z: pos.z },
                            rotation: { x: 0.0, y: pos.rotation, z: 0.0 },
                            scale: { x: 1.0, y: 1.0, z: 1.0 }
                        },
                        geometry: {
                            length: rackLength,
                            width: rackDepth,
                            height: rackHeight,
                            shape: 'box'
                        },
                        render: {
                            material: 'steel_frame',
                            layer: 'racks',
                            visible: true,
                            color: '#10b981' // standard green frames
                        },
                        metadata: {
                            name: `Rack ${rCodeStr}`,
                            description: `${rackType} configuration`,
                            tags: ['rack', zoneId, rackType]
                        },
                        rack_properties: {
                            zone_id: zoneId,
                            rack_type: rackType,
                            status: 'Active',
                            level: 0,
                            levels: levels,
                            depth: rackDepth,
                            capacity: levels * 3, // 3 bays/slots per shelf
                            max_weight: maxWeight,
                            rack_material: 'steel',
                            aisle_width: aisleWidth
                        }
                    };

                    entities.push(rackEntity);

                    // Generate Shelves & Slots hierarchies
                    const childHierarchy = SlotGenerationEngine.generateForRack(
                        rackEntity,
                        whCode,
                        zCode,
                        rackIndex,
                        pos.codeSuffix,
                        levels,
                        rackHeight,
                        rackDepth,
                        rackLength,
                        maxWeight
                    );

                    entities.push(...childHierarchy.shelves);
                    entities.push(...childHierarchy.slots);
                });

                currentZ += rackLength + 0.2; // 20cm beam buffer
                rackIndex++;
            }

            // Generate secondary vertical aisle coordinates
            const aisleX = currentX + (2 * rackDepth) + (aisleWidth / 2);
            aisles.push({
                id: `aisle_sec_${zoneId}_col${rackIndex}_${Math.random().toString(36).substr(2, 5)}`,
                name: `Aisle corridor Z-${rackIndex}`,
                type: 'aisle',
                geometry: {
                    polygon: [
                        { x: currentX + (2 * rackDepth), z: mainAisleThickness },
                        { x: currentX + (2 * rackDepth) + aisleWidth, z: mainAisleThickness },
                        { x: currentX + (2 * rackDepth) + aisleWidth, z: width - mainAisleThickness },
                        { x: currentX + (2 * rackDepth), z: width - mainAisleThickness }
                    ]
                },
                aisle_properties: {
                    width: aisleWidth,
                    direction: 'both',
                    forklift_type: config.forkliftType || 'counterbalance',
                    speed_limit: 5.0,
                    zone_id: zoneId
                }
            });

            currentX += (2 * rackDepth) + aisleWidth;
        }

        return { entities, aisles };
    }
}

window.RackPlannerEngine = RackPlannerEngine;
