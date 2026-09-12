/**
 * engines/RackValidationEngine.js
 *
 * Validates storage layouts against physical rules, fire spacing, and forklift corridors.
 */
class RackValidationEngine {
    /**
     * Runs structural validation audits.
     * @param {Object} dimensions - Warehouse dimensions.
     * @param {Object[]} racks - Placed rack entities.
     * @param {Object[]} aisles - Aisle network elements.
     * @returns {Object[]} Clearance warnings checklist.
     */
    static validate(dimensions, racks, aisles = []) {
        const warnings = [];
        const { length, width, height } = dimensions;

        if (!racks || racks.length === 0) return warnings;

        racks.forEach(rack => {
            const pos = rack.transform.position;
            const geom = rack.geometry;

            // 1. Boundary Excursion Check
            if (pos.x - geom.width / 2 < 0 || pos.x + geom.width / 2 > length ||
                pos.z - geom.length / 2 < 0 || pos.z + geom.length / 2 > width) {
                warnings.push({
                    type: 'RACK_BOUNDARY_CONFLICT',
                    entity_id: rack.id,
                    message: `Rack '${rack.metadata.name}' overlaps physical warehouse boundaries.`
                });
            }

            // 2. Ceiling Height Check
            if (geom.height >= height - 1.5) { // Needs 1.5m clearance for safety sprinklers
                warnings.push({
                    type: 'CEILING_CLEARANCE_VIOLATION',
                    entity_id: rack.id,
                    message: `Rack '${rack.metadata.name}' height exceeds ceiling clearance limits. Safety margin requires 1.5m overhead sprinkler buffer.`
                });
            }
        });

        // 3. Aisle Corridor Minimum Width Check
        const forkliftMinAisle = {
            'counterbalance': 3.2,
            'reach truck': 2.8,
            'vna': 1.8,
            'manual': 1.2,
            'agv': 2.0
        };
        aisles.forEach(aisle => {
            const props = aisle.aisle_properties || {};
            const fleet = String(props.forklift_type || 'counterbalance').toLowerCase();
            const minWidth = forkliftMinAisle[fleet] || 3.2;
            if (props.width < minWidth) {
                warnings.push({
                    type: 'AISLE_ACCESSIBILITY_WARNING',
                    entity_id: aisle.id,
                    message: `Main lane '${aisle.name}' width (${props.width}m) is too narrow for ${fleet} forklifts (min ${minWidth}m required).`
                });
            }
        });

        return warnings;
    }
}

window.RackValidationEngine = RackValidationEngine;
