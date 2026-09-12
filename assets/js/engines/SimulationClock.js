/**
 * engines/SimulationClock.js
 *
 * Coordinates the simulated operations execution clock.
 * Supports running, pausing, speed scaling (1x, 2x, 5x, 10x), and rolling snapshot buffers.
 */
class SimulationClock {
    constructor() {
        this.speed = 1; // 1 = Real time, 2 = 2x, etc.
        this.isPaused = false;
        this.snapshotBuffer = [];
        this.maxBufferLength = 50; // Rolling buffer size
        this.tickCount = 0;
    }

    /**
     * Set the current clock speed.
     * @param {number} rate 
     */
    setSpeed(rate) {
        this.speed = rate;
        if (window.Logger) {
            Logger.info(`[SimulationClock] Speed adjusted to ${rate}x`);
        }
    }

    /**
     * Pauses simulation.
     */
    pause() {
        this.isPaused = true;
        if (window.EventBus) {
            window.EventBus.publish('clock:paused');
        }
    }

    /**
     * Resumes simulation.
     */
    resume() {
        this.isPaused = false;
        if (window.EventBus) {
            window.EventBus.publish('clock:resumed');
        }
    }

    /**
     * Executes single operational tick, captures rolling state snapshot.
     * @param {Object} state - The StateStore contents.
     */
    tick(state) {
        if (this.isPaused) return;

        this.tickCount++;

        // Auto capture operational buffer snapshot
        this.captureSnapshot(state);
    }

    /**
     * Stash snapshot details into rolling playback history.
     * @param {Object} state 
     */
    captureSnapshot(state) {
        const snap = {
            tick: this.tickCount,
            timestamp: Date.now(),
            vehicles: (state.vehicles || []).map(v => ({ id: v.id, x: v.current_x, z: v.current_z, battery: v.battery_level, status: v.status })),
            workers: (state.workers || []).map(w => ({ id: w.id, x: w.current_x, z: w.current_z, status: w.status })),
            tasks: (state.tasks || []).map(t => ({ id: t.id, status: t.status }))
        };

        this.snapshotBuffer.push(snap);
        if (this.snapshotBuffer.length > this.maxBufferLength) {
            this.snapshotBuffer.shift(); // Evict oldest
        }
    }

    /**
     * Retrieve rolling playback history.
     * @returns {Object[]}
     */
    getSnapshotHistory() {
        return this.snapshotBuffer;
    }
}

window.SimulationClock = new SimulationClock();
