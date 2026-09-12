/**
 * engines/SpaceAllocationEngine.js
 *
 * Math calculations for splitting the warehouse floor plan among zones.
 */
class SpaceAllocationEngine {
    /**
     * Partition warehouse coordinates based on ratios and constraints.
     * @param {Object} dimensions - { length, width, height }
     * @param {Object[]} zoneConfigs - Array of zone request configurations.
     * @param {Object[]} reservations - Immutable reservation overlays.
     * @returns {Object[]} Computed zones list.
     */
    static allocate(dimensions, zoneConfigs, reservations = []) {
        const { length, width } = dimensions;
        let currentX = 0;

        if (!zoneConfigs || zoneConfigs.length === 0) return [];

        // Sort zones by workflow/priority to ensure logical adjacencies
        const sortedConfigs = [...zoneConfigs].sort((a, b) => {
            const order = { 'Receiving': 1, 'QC': 2, 'Storage': 3, 'Cold Storage': 4, 'Packing': 5, 'Dispatch': 6 };
            const aVal = order[a.type] || 10;
            const bVal = order[b.type] || 10;
            return aVal - bVal;
        });

        // Unify reservations (Phase 2 state + Phase 1 layout entities)
        let allReservations = [...reservations];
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
                    ]
                };
            });
            allReservations = allReservations.concat(mapped);
        }

        const getAABB = (poly) => {
            let minX = Infinity, maxX = -Infinity;
            poly.forEach(p => {
                if (p.x < minX) minX = p.x;
                if (p.x > maxX) maxX = p.x;
            });
            return { minX, maxX };
        };

        // Normalize area ratios
        let totalRatio = sortedConfigs.reduce((sum, z) => sum + (parseFloat(z.ratio) || 0.1), 0);
        if (totalRatio <= 0) totalRatio = 1.0;

        // Slice sequentially along length axis, skipping reservation columns
        return sortedConfigs.map((zone, idx) => {
            const ratio = (parseFloat(zone.ratio) || 0.1) / totalRatio;
            let zoneLength = length * ratio;

            // Push currentX out if it lands inside any reservation interval
            let checkAgain = true;
            while (checkAgain) {
                checkAgain = false;
                for (const res of allReservations) {
                    if (!res.polygon || res.polygon.length === 0) continue;
                    const rBBox = getAABB(res.polygon);
                    if (currentX >= rBBox.minX - 0.01 && currentX < rBBox.maxX) {
                        currentX = rBBox.maxX;
                        checkAgain = true;
                    }
                }
            }

            let startX = currentX;
            let endX = startX + zoneLength;

            // Push endX forward if the zone crosses a reservation interval
            for (const res of allReservations) {
                if (!res.polygon || res.polygon.length === 0) continue;
                const rBBox = getAABB(res.polygon);
                if (startX < rBBox.minX && endX > rBBox.minX) {
                    endX += (rBBox.maxX - rBBox.minX);
                }
            }

            // Lock bounds to total warehouse length
            if (endX > length) endX = length;
            if (startX > length) startX = length;

            const actualZoneLength = endX - startX;
            const polygon = [
                { x: startX, z: 0 },
                { x: endX, z: 0 },
                { x: endX, z: width },
                { x: startX, z: width }
            ];

            const center = {
                x: startX + actualZoneLength / 2,
                z: width / 2
            };

            const area = actualZoneLength * width;
            const perimeter = 2 * (actualZoneLength + width);

            const result = {
                id: zone.id || `zone_${Math.random().toString(36).substr(2, 5)}`,
                parent_zone_id: zone.parent_zone_id || null,
                code: zone.code || `${zone.type.substring(0, 3).toUpperCase()}-${idx + 1}`,
                name: zone.name || `${zone.type} Zone`,
                type: zone.type,
                status: zone.status || 'Active',
                priority: parseInt(zone.priority) || 1,
                level: parseInt(zone.level) || 0,
                ratio: ratio,
                geometry: {
                    polygon: polygon,
                    area: area,
                    perimeter: perimeter,
                    center: center,
                    rotation: 0.0
                },
                constraints: {
                    min_area: parseFloat(zone.constraints?.min_area) || (area * 0.5),
                    max_area: parseFloat(zone.constraints?.max_area) || (area * 2.0),
                    temperature: parseFloat(zone.constraints?.temperature) || 20.0,
                    humidity: parseFloat(zone.constraints?.humidity) || 40.0,
                    fire_rating: zone.constraints?.fire_rating || 'standard',
                    forklift: zone.constraints?.forklift !== false,
                    pedestrian: zone.constraints?.pedestrian !== false,
                    margin: parseFloat(zone.constraints?.margin) || 0.5
                },
                statistics: {
                    total_area: area,
                    usable_area: area,
                    occupied_area: 0.0,
                    free_area: area,
                    utilization: 0.0
                }
            };

            currentX = endX;
            return result;
        });
    }
}

window.SpaceAllocationEngine = SpaceAllocationEngine;
