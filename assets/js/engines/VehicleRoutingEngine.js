/**
 * engines/VehicleRoutingEngine.js
 *
 * Implements WES vehicle routing and topology path generation.
 * Generates structured path sequences that navigate through main traffic aisles.
 */
class VehicleRoutingEngine {
    /**
     * Calculates routing path between start and end coordinates.
     * @param {Object} start - {x, z}
     * @param {Object} end - {x, z}
     * @param {Object[]} zones - Active layout zones to avoid restricted spaces.
     * @returns {Object[]} Sequenced coordinate route points.
     */
    calculateRoute(start, end, zones = []) {
        const route = [];
        
        const startX = parseFloat(start.x) || 0.0;
        const startZ = parseFloat(start.z) || 0.0;
        const endX = parseFloat(end.x) || 0.0;
        const endZ = parseFloat(end.z) || 0.0;

        // Start Node
        route.push({ x: startX, z: startZ });

        // Define a main highway corridor (e.g., Z = 3.0 meters is the central cross-aisle)
        const centralCorridorZ = 3.0;

        // If not already in the main corridor, drive out of the slot/aisle into the corridor
        if (Math.abs(startZ - centralCorridorZ) > 0.5) {
            route.push({ x: startX, z: centralCorridorZ });
        }

        // Travel along the central corridor to destination X line
        if (Math.abs(startX - endX) > 0.5) {
            route.push({ x: endX, z: centralCorridorZ });
        }

        // Turn down destination aisle to the target coordinate
        if (Math.abs(endZ - centralCorridorZ) > 0.5) {
            route.push({ x: endX, z: endZ });
        } else {
            // End Node
            route.push({ x: endX, z: endZ });
        }

        // Check if any route nodes violate pedestrian exclusion or restricted zones.
        // If a node falls in a restricted zone, offset the coordinates.
        const restrictedZones = zones.filter(z => z.type === 'Office' || z.name?.toLowerCase().includes('restrict'));
        
        return route.map(point => {
            for (const rz of restrictedZones) {
                const center = rz.geometry?.center;
                const size = rz.geometry?.area ? Math.sqrt(rz.geometry.area) : 4.0;
                
                if (center) {
                    const dx = Math.abs(point.x - center.x);
                    const dz = Math.abs(point.z - center.z);
                    if (dx < size / 2 && dz < size / 2) {
                        // Offset route node slightly to bypass restricted zone
                        point.x += (size / 2 + 1.0);
                    }
                }
            }
            return point;
        });
    }
}

window.VehicleRoutingEngine = new VehicleRoutingEngine();
