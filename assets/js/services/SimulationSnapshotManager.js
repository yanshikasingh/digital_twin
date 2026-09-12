/**
 * services/SimulationSnapshotManager.js
 *
 * Facilitates isolation of operational data during simulation sandboxes.
 * Clones, holds, and discards dry run JSON objects representing layout, inventory, and fleets.
 */
class SimulationSnapshotManagerClass {
    constructor() {
        this.activeSnapshot = null;
        this.isSandboxActive = false;
    }

    /**
     * Create snapshot clone from current active StateStore
     */
    createSnapshot() {
        if (!window.StateStore) return null;

        const currentState = window.StateStore.getState();
        this.activeSnapshot = JSON.parse(JSON.stringify({
            dimensions: currentState.dimensions,
            inventory: currentState.inventory,
            vehicles: currentState.vehicles,
            workers: currentState.workers,
            zones: currentState.zones
        }));
        
        this.isSandboxActive = true;
        if (window.EventBus) {
            window.EventBus.publish('sandbox:started', this.activeSnapshot);
        }
        return this.activeSnapshot;
    }

    /**
     * Terminate the sandboxing mode and discard changes.
     */
    discardSandbox() {
        this.activeSnapshot = null;
        this.isSandboxActive = false;
        if (window.EventBus) {
            window.EventBus.publish('sandbox:discarded');
        }
    }

    /**
     * Retrieve cloned sandbox coordinates/values.
     */
    getSandboxState() {
        return this.activeSnapshot;
    }
}

window.SimulationSnapshotManager = new SimulationSnapshotManagerClass();
