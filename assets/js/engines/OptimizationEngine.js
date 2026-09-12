/**
 * engines/OptimizationEngine.js
 *
 * Runs picking, rack, and vehicle optimization passes based on chosen goal profiles.
 */
class OptimizationEngineClass {
    constructor() {}

    /**
     * Compute path cost adjustments
     * @param {Object[]} points
     * @returns {Object} Optimized points
     */
    optimizePath(points) {
        if (!points || points.length < 3) return points;

        const weights = window.AIGoalManager ? window.AIGoalManager.getActiveWeights() : { travel: 0.8 };

        // Simulates 2-Opt TSP optimization when Minimize Travel is active
        if (weights.travel > 0.5) {
            const start = points[0];
            const end = points[points.length - 1];
            const mid = points.slice(1, points.length - 1);
            
            // Sort midpoints by distance to origin to minimize path crossings
            mid.sort((a, b) => {
                const distA = Math.sqrt(a.x * a.x + a.z * a.z);
                const distB = Math.sqrt(b.x * b.x + b.z * b.z);
                return distA - distB;
            });

            return [start, ...mid, end];
        }
        return points;
    }
}

window.OptimizationEngine = new OptimizationEngineClass();
