/**
 * engines/TrafficPredictionEngine.js
 *
 * Forecasts congestion and schedules yields at intersections.
 */
class TrafficPredictionEngine {
    /**
     * Checks all active routes for upcoming overlapping path intersections.
     * @param {Object} activeRoutes - Map of vehicleId -> {x, z}[] route nodes.
     * @returns {Object[]} Recommended speed yields or alternative paths.
     */
    predictCongestion(activeRoutes) {
        const congestionPoints = [];
        const entries = Object.entries(activeRoutes);

        for (let i = 0; i < entries.length; i++) {
            const [vId1, route1] = entries[i];
            if (!route1 || route1.length === 0) continue;

            for (let j = i + 1; j < entries.length; j++) {
                const [vId2, route2] = entries[j];
                if (!route2 || route2.length === 0) continue;

                // Find intersecting nodes
                for (const node1 of route1) {
                    for (const node2 of route2) {
                        const dx = Math.abs(node1.x - node2.x);
                        const dz = Math.abs(node1.z - node2.z);

                        if (dx < 2.0 && dz < 2.0) {
                            congestionPoints.push({
                                location: { x: node1.x, z: node1.z },
                                message: `Predicted Congestion: Route intersect predicted between vehicle ${vId1} and ${vId2}. Scheduling yield.`,
                                yieldVehicleId: vId2 // Recommend vehicle 2 to yield
                            });
                        }
                    }
                }
            }
        }

        return congestionPoints;
    }
}

window.TrafficPredictionEngine = new TrafficPredictionEngine();
