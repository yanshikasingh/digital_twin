/**
 * engines/SynchronizationEngine.js
 *
 * Coordinates database-to-twin synchronization, ensuring dashboards, AI context,
 * and 3D scenes receive consistent real-time operational states.
 */
class SynchronizationEngineClass {
    constructor() {
        this.syncInterval = null;
    }

    /**
     * Start the synchronization polling loop
     * @param {number} intervalMs - Poll interval in milliseconds
     */
    start(intervalMs = 3000) {
        this.stop();
        this.sync(); // Initial sync
        this.syncInterval = setInterval(() => this.sync(), intervalMs);
    }

    /**
     * Stop the synchronization loop
     */
    stop() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
    }

    /**
     * Fetch registry and alarms, updating frontend states
     */
    async sync() {
        const state = window.StateStore ? window.StateStore.getState() : null;
        const whId = (state && state.manifest && state.manifest.id) || 1;

        // 1. Sync device registry & health
        if (window.DeviceRegistryService) {
            await window.DeviceRegistryService.loadRegistry(whId);
        }

        // 2. Sync active alarms list
        if (window.AlarmEscalationEngine) {
            await window.AlarmEscalationEngine.fetchActiveAlarms();
        }

        // 3. Update StateStore keys
        if (window.StateStore && window.DeviceRegistryService && window.AlarmEscalationEngine) {
            const devices = window.DeviceRegistryService.getAllDevices();
            const alarms = window.AlarmEscalationEngine.getActiveAlarms();

            window.StateStore.setState({
                iotDevices: devices,
                iotAlerts: alarms,
                iotHealth: devices.map(d => ({
                    device_id: d.id,
                    device_code: d.device_code,
                    device_type: d.device_type,
                    online: d.online,
                    last_seen: d.last_seen,
                    latency: d.latency,
                    battery: d.battery,
                    signal_strength: d.signal_strength
                }))
            });
        }
    }
}

window.SynchronizationEngine = new SynchronizationEngineClass();
