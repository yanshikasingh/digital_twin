/**
 * engines/TelemetryGateway.js
 *
 * Facilitates REST connectivity, posts real-time telemetry events to the backend,
 * and routes responses directly to the streaming layer.
 */
class TelemetryGatewayClass {
    constructor() {
        this.status = 'Disconnected';
    }

    /**
     * Ingest a telemetry packet
     * @param {string} deviceCode
     * @param {Object} payload
     * @param {string} quality
     */
    async submitTelemetry(deviceCode, payload, quality = 'Good') {
        const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
        const packet = {
            device_code: deviceCode,
            timestamp: timestamp,
            payload: payload,
            quality: quality
        };

        try {
            this.status = 'Connected';
            const res = await fetch('api.php/v1/iot/telemetry', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(packet)
            });
            const result = await res.json();

            // Enrich packet with local registry metadata for client streams
            if (window.DeviceRegistryService) {
                const devMetadata = window.DeviceRegistryService.getAllDevices().find(d => d.device_code === deviceCode);
                if (devMetadata) {
                    const localPacket = {
                        id: devMetadata.id,
                        device_code: deviceCode,
                        device_type: devMetadata.device_type,
                        timestamp: timestamp,
                        payload: payload,
                        quality: quality
                    };

                    // Route to local EventStreamingLayer
                    if (window.EventStreamingLayer) {
                        window.EventStreamingLayer.route(localPacket);
                    }
                }
            }

            // Publish any raised alerts to local systems
            if (result.status === 'success' && result.alarms_raised && result.alarms_raised.length > 0) {
                result.alarms_raised.forEach(alarm => {
                    if (window.EventBus) {
                        window.EventBus.publish('alarm:raised', alarm);
                    }
                });
            }

            return result;
        } catch (err) {
            this.status = 'Error';
            if (window.Logger) {
                window.Logger.error('[TelemetryGateway] Ingest failed:', err);
            }
            return { status: 'error', message: err.message };
        }
    }
}

window.TelemetryGateway = new TelemetryGatewayClass();
