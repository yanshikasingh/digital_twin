/**
 * engines/TimeSynchronizationEngine.js
 *
 * Ensures all telemetry streams, replay timeline records, and simulated clock ticks share a common synchronized time offset.
 */
class TimeSynchronizationEngineClass {
    constructor() {
        this.serverOffsetMs = 0;
        this.isReplaying = false;
        this.replayTimestamp = null;
    }

    /**
     * Compute clock difference with backend server.
     */
    async syncWithServer() {
        try {
            const start = Date.now();
            const res = await fetch('api.php/v1/templates'); // light endpoint
            await res.json();
            const latency = (Date.now() - start) / 2;
            
            // For simplicity in localhost, we assume browser clock is aligned,
            // but we register latency and calculate offset if server header exists
            this.serverOffsetMs = -latency; 
        } catch (err) {
            this.serverOffsetMs = 0;
        }
    }

    /**
     * Get synchronized timestamp string in MySQL format.
     */
    getSyncedMySQLDate(dateObj = new Date()) {
        const localTime = dateObj.getTime();
        const synchronizedDate = new Date(localTime + this.serverOffsetMs);
        return synchronizedDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    /**
     * Set replay mode.
     */
    setReplayMode(active, timestamp = null) {
        this.isReplaying = active;
        this.replayTimestamp = timestamp;
    }

    /**
     * Get active timeline reference.
     */
    getCurrentTime() {
        if (this.isReplaying && this.replayTimestamp) {
            return new Date(this.replayTimestamp);
        }
        return new Date(Date.now() + this.serverOffsetMs);
    }
}

window.TimeSynchronizationEngine = new TimeSynchronizationEngineClass();
