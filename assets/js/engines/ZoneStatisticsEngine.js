/**
 * engines/ZoneStatisticsEngine.js
 *
 * Compiles real-time space ratios, statistics, capacity indicators, and allocations.
 */
class ZoneStatisticsEngine {
    /**
     * Compile statistical summary of active allocations.
     * @param {Object} dimensions - Footprint bounds.
     * @param {Object[]} zones - Active planned zones.
     * @param {Object[]} reservations - Immutable locked bounds.
     * @returns {Object} Compiled statistics.
     */
    static calculate(dimensions, zones, reservations = []) {
        const totalArea = dimensions.length * dimensions.width;
        let storageArea = 0;
        let operationalArea = 0;
        let reservedArea = 0;

        zones.forEach(z => {
            const area = z.geometry?.area || 0.0;
            if (z.type === 'Storage' || z.type === 'Cold Storage' || z.type === 'Bulk Storage') {
                storageArea += area;
            } else {
                operationalArea += area;
            }
        });

        reservations.forEach(r => {
            // Calculate polygon area if coordinate points exist
            if (r.polygon && r.polygon.length > 0) {
                let area = 0.0;
                let j = r.polygon.length - 1;
                for (let i = 0; i < r.polygon.length; i++) {
                    area += (r.polygon[j].x + r.polygon[i].x) * (r.polygon[j].z - r.polygon[i].z);
                    j = i;
                }
                reservedArea += Math.abs(area / 2.0);
            }
        });

        const freeArea = totalArea - (storageArea + operationalArea + reservedArea);

        return {
            totalArea: totalArea,
            totalVolume: totalArea * dimensions.height,
            usableArea: totalArea - reservedArea,
            reservedArea: reservedArea,
            storageArea: storageArea,
            freeArea: Math.max(0, freeArea),
            zoneCount: zones.length
        };
    }
}

window.ZoneStatisticsEngine = ZoneStatisticsEngine;
