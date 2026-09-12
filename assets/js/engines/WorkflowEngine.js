/**
 * engines/WorkflowEngine.js
 *
 * Coordinates travel graphs, distance paths, and traffic bottlenecks.
 */
class WorkflowEngine {
    /**
     * Build directed workflow connectivity graph.
     * @param {Object[]} workflowEdges - Array of workflow edges from DB/API.
     * @returns {Map} Graph map.
     */
    static buildGraph(workflowEdges) {
        const graph = new Map();
        if (!workflowEdges) return graph;

        workflowEdges.forEach(edge => {
            if (!graph.has(edge.from_zone)) {
                graph.set(edge.from_zone, []);
            }
            graph.get(edge.from_zone).push({
                to: edge.to_zone,
                priority: edge.priority,
                distance: edge.distance
            });
        });
        return graph;
    }

    /**
     * Compute path distances based on geometric centers.
     * @param {Object[]} zones - List of active zones.
     * @param {Object[]} workflowEdges - Array of workflow graph definitions.
     * @returns {Object[]} Updated workflow edges with exact distance.
     */
    static calculateWorkflowDistances(zones, workflowEdges) {
        if (!zones || !workflowEdges) return [];

        const zonesMap = new Map(zones.map(z => [z.id, z]));
        return workflowEdges.map(edge => {
            const fromZ = zonesMap.get(edge.from_zone);
            const toZ = zonesMap.get(edge.to_zone);
            let distance = 0.0;

            if (fromZ && toZ) {
                const dx = fromZ.geometry.center.x - toZ.geometry.center.x;
                const dz = fromZ.geometry.center.z - toZ.geometry.center.z;
                distance = Math.sqrt(dx * dx + dz * dz);
            }

            return {
                id: edge.id,
                warehouse_id: edge.warehouse_id,
                from_zone: edge.from_zone,
                to_zone: edge.to_zone,
                priority: edge.priority,
                distance: parseFloat(distance.toFixed(1))
            };
        });
    }

    /**
     * Find bottleneck zone nodes (high in-degree flow links).
     * @param {Object[]} workflowEdges
     * @returns {string[]} IDs of bottleneck zones.
     */
    static detectBottlenecks(workflowEdges) {
        if (!workflowEdges) return [];

        const inDegree = {};
        workflowEdges.forEach(edge => {
            inDegree[edge.to_zone] = (inDegree[edge.to_zone] || 0) + 1;
        });

        // Node is a bottleneck if it has multiple inbound workflow connections
        return Object.keys(inDegree).filter(zoneId => inDegree[zoneId] >= 2);
    }
}

window.WorkflowEngine = WorkflowEngine;
