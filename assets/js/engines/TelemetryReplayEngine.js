/**
 * engines/TelemetryReplayEngine.js
 *
 * Implements the replay capability. Pauses live simulation loops and plays back
 * time-series data records fetched from the database.
 */
class TelemetryReplayEngineClass {
    constructor() {
        this.records = [];
        this.currentIndex = 0;
        this.isPlaying = false;
        this.timer = null;
        this.playbackSpeed = 1; // 1x, 2x, 5x, 10x
    }

    /**
     * Fetch historical logs for a given range
     * @param {string} startTime - format 'YYYY-MM-DD HH:MM:SS'
     * @param {string} endTime - format 'YYYY-MM-DD HH:MM:SS'
     */
    async loadReplayData(startTime, endTime) {
        try {
            this.stop();
            const res = await fetch(`api.php/v1/iot/replay?start_time=${encodeURIComponent(startTime)}&end_time=${encodeURIComponent(endTime)}`);
            const result = await res.json();
            if (result.status === 'success') {
                this.records = result.data;
                this.currentIndex = 0;
                if (window.Logger) {
                    window.Logger.info(`[TelemetryReplayEngine] Loaded ${this.records.length} replay packets.`);
                }
                if (window.EventBus) {
                    window.EventBus.publish('replay:loaded', { count: this.records.length });
                }
                return true;
            }
            return false;
        } catch (err) {
            return false;
        }
    }

    /**
     * Start playing back historical packets
     */
    play() {
        if (this.records.length === 0) return;
        this.isPlaying = true;
        
        // Pause live simulator if running
        if (window.DeviceSimulatorEngine && window.DeviceSimulatorEngine.isRunning) {
            window.DeviceSimulatorEngine.stop();
        }

        // Notify time sync of replay mode
        if (window.TimeSynchronizationEngine) {
            window.TimeSynchronizationEngine.setReplayMode(true);
        }

        this.step();
        if (window.EventBus) {
            window.EventBus.publish('replay:state:changed', { playing: true });
        }
    }

    /**
     * Pause playback
     */
    pause() {
        this.isPlaying = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        if (window.EventBus) {
            window.EventBus.publish('replay:state:changed', { playing: false });
        }
    }

    /**
     * Stop and reset replay
     */
    stop() {
        this.pause();
        this.currentIndex = 0;
        if (window.TimeSynchronizationEngine) {
            window.TimeSynchronizationEngine.setReplayMode(false);
        }
        if (window.EventBus) {
            window.EventBus.publish('replay:stopped');
        }
    }

    /**
     * Execute one step in replay
     */
    step() {
        if (!this.isPlaying || this.currentIndex >= this.records.length) {
            this.pause();
            return;
        }

        const packet = this.records[this.currentIndex];
        
        // Update synchronized clock time
        if (window.TimeSynchronizationEngine) {
            window.TimeSynchronizationEngine.replayTimestamp = packet.timestamp;
        }

        // Route historical packet to event streams
        if (window.EventStreamingLayer) {
            const rawPacket = {
                id: packet.device_id,
                device_code: packet.device_id,
                device_type: packet.device_type,
                timestamp: packet.timestamp,
                payload: packet.payload,
                quality: packet.quality
            };
            window.EventStreamingLayer.route(rawPacket);
        }

        if (window.EventBus) {
            window.EventBus.publish('replay:tick', {
                index: this.currentIndex,
                total: this.records.length,
                timestamp: packet.timestamp
            });
        }

        this.currentIndex++;

        // Calculate interval to next step
        let delay = 2000; // default step delay
        if (this.currentIndex < this.records.length) {
            const nextPacket = this.records[this.currentIndex];
            const currTime = new Date(packet.timestamp).getTime();
            const nextTime = new Date(nextPacket.timestamp).getTime();
            delay = Math.max(100, (nextTime - currTime) / this.playbackSpeed);
        }

        // Limit maximum delay to keep playback smooth
        delay = Math.min(3000, delay);

        this.timer = setTimeout(() => this.step(), delay);
    }

    /**
     * Seek to a specific index
     * @param {number} idx
     */
    seek(idx) {
        if (idx < 0 || idx >= this.records.length) return;
        this.currentIndex = idx;
        
        // Execute that step visually without continuing autoplay (unless was playing)
        const wasPlaying = this.isPlaying;
        this.isPlaying = true;
        this.step();
        if (!wasPlaying) {
            this.pause();
        }
    }

    setSpeed(speed) {
        this.playbackSpeed = parseFloat(speed) || 1;
    }
}

window.TelemetryReplayEngine = new TelemetryReplayEngineClass();
