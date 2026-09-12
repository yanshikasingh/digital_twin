/**
 * engines/SlotGenerationEngine.js
 *
 * Automatically generates shelves and unique storage slots for a rack entity.
 */
class SlotGenerationEngine {
    /**
     * Generates shelves and slots for a given rack.
     * @param {Object} rack - The parent rack entity.
     * @param {string} whCode - Warehouse identifier code.
     * @param {string} zoneCode - Zone identifier code.
     * @param {number} rackIndex - Numeric index of the rack.
     * @param {string} rackCodeSuffix - Single-letter suffix (A/B) disambiguating back-to-back rack pairs.
     * @param {number} levelsCount - Shelf levels.
     * @param {number} rackHeight - Overall rack height in meters.
     * @param {number} rackDepth - Rack depth.
     * @param {number} rackLength - Rack length.
     * @param {number} maxWeight - Weight capacity in kg.
     * @returns {Object} { shelves: Object[], slots: Object[] }
     */
    static generateForRack(rack, whCode, zoneCode, rackIndex, rackCodeSuffix, levelsCount, rackHeight, rackDepth, rackLength, maxWeight) {
        const shelves = [];
        const slots = [];

        const levels = parseInt(levelsCount) || 4;
        const heightStep = rackHeight / levels;
        const slotsPerShelf = parseInt(rack?.rack_properties?.slots_per_shelf ?? rack?.rack_properties?.capacity ?? 3) || 3;
        const slotLength = rackLength / slotsPerShelf;
        const shelfWeightCapacity = Math.round(maxWeight / levels);
        const slotWeightCapacity = Math.round(shelfWeightCapacity / slotsPerShelf);

        const rCodeStr = String(rackIndex).padStart(3, '0') + (rackCodeSuffix || '');

        for (let l = 1; l <= levels; l++) {
            const shelfY = l * heightStep;
            const shelfId = `shelf_${rack.id}_lvl${l}`;
            const sCodeStr = String(l).padStart(2, '0');

            // 1. Shelf Entity
            const shelfEntity = {
                id: shelfId,
                type: 'shelf',
                parent_id: rack.id,
                transform: {
                    position: { x: rack.transform.position.x, y: shelfY - 0.05, z: rack.transform.position.z },
                    rotation: { x: 0, y: 0, z: 0 },
                    scale: { x: 1, y: 1, z: 1 }
                },
                geometry: {
                    length: rackLength,
                    width: rackDepth,
                    height: 0.08,
                    shape: 'box'
                },
                render: {
                    material: 'steel_beam',
                    layer: 'shelves',
                    visible: true,
                    color: '#94a3b8'
                },
                metadata: {
                    name: `Level ${l} Shelf`,
                    description: `Load-bearing shelf for level ${l}`,
                    tags: ['shelf', rack.id]
                },
                shelf_properties: {
                    rack_id: rack.id,
                    shelf_number: l,
                    capacity: shelfWeightCapacity,
                    status: 'Active'
                }
            };
            shelves.push(shelfEntity);

            // 2. Slots for this Shelf
            for (let s = 1; s <= slotsPerShelf; s++) {
                const slCodeStr = String((l - 1) * slotsPerShelf + s).padStart(3, '0');
                const slotCode = `${whCode}-${zoneCode}-R${rCodeStr}-S${sCodeStr}-SL${slCodeStr}`;
                const slotId = `slot_${shelfId}_idx${s}`;

                // Calculate slot offset along Z-axis (since rack length runs along Z)
                const zOffset = (s - (slotsPerShelf + 1) / 2) * slotLength; // Centers the slots

                const slotEntity = {
                    id: slotId,
                    type: 'slot',
                    parent_id: shelfId,
                    transform: {
                        position: {
                            x: rack.transform.position.x,
                            y: shelfY + 0.1,
                            z: rack.transform.position.z + zOffset
                        },
                        rotation: { x: 0, y: 0, z: 0 },
                        scale: { x: 1, y: 1, z: 1 }
                    },
                    geometry: {
                        length: slotLength - 0.1,
                        width: rackDepth - 0.05,
                        height: heightStep - 0.2,
                        shape: 'box'
                    },
                    render: {
                        material: 'air',
                        layer: 'slots',
                        visible: true,
                        color: '#38bdf8' // neon blue transparent outline
                    },
                    metadata: {
                        name: `Slot ${slCodeStr}`,
                        description: `Pallet slot storage cell`,
                        tags: ['slot', slotCode]
                    },
                    slot_properties: {
                        shelf_id: shelfId,
                        slot_code: slotCode,
                        position_index: s,
                        capacity: slotWeightCapacity,
                        occupied: 0
                    }
                };
                slots.push(slotEntity);
            }
        }

        return { shelves, slots };
    }
}

window.SlotGenerationEngine = SlotGenerationEngine;
