/**
 * engines/TrafficControlEngine.js
 *
 * Implements real-time traffic control, collision warnings, one-way rules, and speed checks.
 */
class TrafficControlEngine {
    constructor() {
        this.warnings = [];
    }

    /**
     * Inspects active vehicles for safety violations.
     * @param {Object[]} vehicles - State list of vehicles.
     * @param {Object[]} zones - Layout zones.
     * @returns {Object[]} Active warning log.
     */
    evaluateTraffic(vehicles, zones = []) {
        this.warnings = [];

        // 0. Physics Engine Collisions & Incidents
        if (window.PhysicsEngine && window.PhysicsEngine.isEnabled() && window.CollisionResponseSystem) {
            const incidents = window.CollisionResponseSystem.getIncidents();
            const recent = incidents.filter(inc => Date.now() - inc.timestamp < 3000);
            recent.forEach(inc => {
                this.warnings.push({
                    type: 'PHYSICS_COLLISION',
                    message: `Impact Alert (${inc.severity}): Collision between "${inc.entityA}" and "${inc.entityB}" (${inc.kineticEnergy} J).`,
                    involved: [inc.entityA, inc.entityB]
                });
            });
        }

        // 1. Proximity Collision Warnings
        for (let i = 0; i < vehicles.length; i++) {
            for (let j = i + 1; j < vehicles.length; j++) {
                const v1 = vehicles[i];
                const v2 = vehicles[j];

                const dx = parseFloat(v1.current_x) - parseFloat(v2.current_x);
                const dz = parseFloat(v1.current_z) - parseFloat(v2.current_z);
                const distance = Math.sqrt(dx * dx + dz * dz);

                if (distance < 3.0) { // Safety clearance distance threshold
                    this.warnings.push({
                        type: 'COLLISION_RISK',
                        message: `Collision Warning: Vehicle "${v1.vehicle_code}" and "${v2.vehicle_code}" are within safety distance (${distance.toFixed(1)}m).`,
                        involved: [v1.id, v2.id]
                    });
                }
            }
        }

        // 2. Zone Speed limit checks
        vehicles.forEach(v => {
            const vx = parseFloat(v.current_x);
            const vz = parseFloat(v.current_z);

            // Find current zone of vehicle
            const activeZone = zones.find(z => {
                const c = z.geometry?.center;
                const size = z.geometry?.area ? Math.sqrt(z.geometry.area) : 5.0;
                if (!c) return false;
                return Math.abs(vx - c.x) < size / 2 && Math.abs(vz - c.z) < size / 2;
            });

            if (activeZone) {
                // If zone constraints has a speed limit
                const speedLimit = activeZone.constraints?.speed_limit || 8.0; // default max 8 km/h
                if (v.speed > speedLimit) {
                    this.warnings.push({
                        type: 'SPEED_LIMIT_VIOLATION',
                        message: `Speed Alert: Vehicle "${v.vehicle_code}" is traveling at ${v.speed} km/h (Limit: ${speedLimit} km/h) in Zone "${activeZone.name}".`,
                        involved: [v.id]
                    });
                }
            }
        });

        return this.warnings;
    }
}

window.TrafficControlEngine = new TrafficControlEngine();
