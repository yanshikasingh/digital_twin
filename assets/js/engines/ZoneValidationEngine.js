/**
 * engines/ZoneValidationEngine.js
 *
 * Enforces geometric clearances, policy limits, and reservation area containment.
 */
class ZoneValidationEngine {
    /**
     * Simple overlapping check using axis-aligned bounding boxes (AABB).
     * @param {Object[]} polygonA - [{x, z}]
     * @param {Object[]} polygonB - [{x, z}]
     * @returns {boolean} True if they overlap.
     */
    static polygonsOverlap(polygonA, polygonB) {
        if (!polygonA || !polygonB || polygonA.length === 0 || polygonB.length === 0) return false;

        const getBBox = (poly) => {
            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            poly.forEach(p => {
                if (p.x < minX) minX = p.x;
                if (p.x > maxX) maxX = p.x;
                if (p.z < minZ) minZ = p.z;
                if (p.z > maxZ) maxZ = p.z;
            });
            return { minX, maxX, minZ, maxZ };
        };

        const boxA = getBBox(polygonA);
        const boxB = getBBox(polygonB);

        // AABB overlap check
        const overlapX = boxA.minX < boxB.maxX && boxA.maxX > boxB.minX;
        const overlapZ = boxA.minZ < boxB.maxZ && boxA.maxZ > boxB.minZ;

        return overlapX && overlapZ;
    }

    /**
     * Run all space policies and safety validation checks.
     * @param {Object[]} zones - List of active zones.
     * @param {Object[]} workflowEdges - Material routing connections.
     * @param {Object[]} reservations - Immutable locked areas.
     * @returns {Object[]} Array of validation alert details.
     */
    static validate(zones, workflowEdges = [], reservations = []) {
        const warnings = [];
        if (!zones) return warnings;

        const zonesMap = new Map(zones.map(z => [z.id, z]));

        let allReservations = [...reservations];
        
        // Unify Phase 1 ReservedSpace entities by converting to 2D polygon footprint zones
        if (window.LayoutEngine && typeof window.LayoutEngine.getEntities === 'function') {
            const layoutEntities = window.LayoutEngine.getEntities();
            const mapped = layoutEntities.filter(e => e.type === 'ReservedSpace').map(e => {
                const pos = e.transform.position;
                const len = e.geometry.length;
                const wid = e.geometry.width;
                return {
                    id: e.id,
                    type: e.metadata?.name || 'Reserved Space',
                    polygon: [
                        { x: pos.x - len / 2, z: pos.z - wid / 2 },
                        { x: pos.x + len / 2, z: pos.z - wid / 2 },
                        { x: pos.x + len / 2, z: pos.z + wid / 2 },
                        { x: pos.x - len / 2, z: pos.z + wid / 2 }
                    ],
                    locked: true
                };
            });
            allReservations = allReservations.concat(mapped);
        }

        // 1. Verify locked reservation area containment conflicts
        zones.forEach(zone => {
            allReservations.forEach(res => {
                if (this.polygonsOverlap(zone.geometry.polygon, res.polygon)) {
                    warnings.push({
                        type: 'RESERVATION_CONFLICT',
                        zone_id: zone.id,
                        message: `Zone '${zone.name}' conflicts with locked '${res.type}' corridor.`
                    });
                }
            });
        });

        // 2. Validate pharmaceutical Cold Storage temperature bounds
        zones.forEach(zone => {
            if (zone.type === 'Cold Storage' || zone.type === 'Frozen Storage') {
                const temp = zone.constraints.temperature;
                if (temp < -25.0 || temp > 8.0) {
                    warnings.push({
                        type: 'TEMPERATURE_POLICY',
                        zone_id: zone.id,
                        message: `'${zone.name}' temperature (${temp}°C) is outside storage specifications (-25°C to 8°C).`
                    });
                }
            }
        });

        // 3. Validate workflow distance policies
        workflowEdges.forEach(edge => {
            const fromZ = zonesMap.get(edge.from_zone);
            const toZ = zonesMap.get(edge.to_zone);

            if (fromZ && toZ) {
                // Warning if Receiving is too far from QC
                if (fromZ.type === 'Receiving' && toZ.type === 'QC' && edge.distance > 30.0) {
                    warnings.push({
                        type: 'ADJACENCY_POLICY',
                        zone_id: toZ.id,
                        message: `QC buffer is too far (${edge.distance}m) from Receiving dock. Clear workflow distance exceeds 30m.`
                    });
                }
            }
        });

        // 4. Overlap checks between individual layout zones
        for (let i = 0; i < zones.length; i++) {
            for (let j = i + 1; j < zones.length; j++) {
                // If they overlap slightly, report conflict (slicing prevents this normally)
                if (this.polygonsOverlap(zones[i].geometry.polygon, zones[j].geometry.polygon)) {
                    warnings.push({
                        type: 'ZONE_OVERLAP',
                        zone_id: zones[i].id,
                        message: `Zone '${zones[i].name}' overlaps with zone '${zones[j].name}'.`
                    });
                }
            }
        }

        return warnings;
    }
}

window.ZoneValidationEngine = ZoneValidationEngine;
