/**
 * engines/ScenarioAnalysisEngine.js
 *
 * Coordinates sandboxed scenario analyses and what-if calculations.
 */
class ScenarioAnalysisEngineClass {
    constructor() {}

    /**
     * Dry run a what-if scenario.
     * @param {string} scenarioName
     * @param {Object} variables - { orderSpikePct: 0.30, fleetReduction: 2 }
     */
    async evaluateScenario(scenarioName, variables) {
        if (!window.SimulationSnapshotManager) return null;

        // Clone current state safely in sandbox memory
        window.SimulationSnapshotManager.createSnapshot();

        try {
            const res = await fetch('api.php/v1/ai/scenario', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    scenario: scenarioName,
                    order_spike: variables.orderSpikePct,
                    fleet_reduction: variables.fleetReduction
                })
            });
            const result = await res.json();

            // Discard sandbox clone state
            window.SimulationSnapshotManager.discardSandbox();

            return result.status === 'success' ? result.data : null;
        } catch (err) {
            window.SimulationSnapshotManager.discardSandbox();
            return null;
        }
    }
}

window.ScenarioAnalysisEngine = new ScenarioAnalysisEngineClass();
