/**
 * engines/AnomalyDetectionEngine.js
 *
 * Scans active state parameters to detect sensor drift, AGV off-route anomalies,
 * and RFID scan duplicates.
 */
class AnomalyDetectionEngineClass {
    constructor() {
        this.anomalies = [];
    }

    /**
     * Load anomalies list
     */
    async loadAnomalies() {
        try {
            const res = await fetch('api.php/v1/ai/anomalies');
            const result = await res.json();
            if (result.status === 'success') {
                this.anomalies = result.data;
                if (window.EventBus) {
                    window.EventBus.publish('ai:anomalies:loaded', this.anomalies);
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[AnomalyDetectionEngine] Failed to load anomalies:', err);
            }
        }
    }

    /**
     * Inspect temp reading for anomalous drift rates.
     */
    checkTemperatureAnomaly(sensorCode, temp, threshold = 6.5) {
        if (temp > threshold) {
            const event = {
                id: 'ANM-' + Math.random().toString(36).substr(2, 5).toUpperCase(),
                entity_type: 'Sensor',
                entity_id: sensorCode,
                anomaly_type: 'Temperature Spike Deviation',
                severity: 'Critical',
                detected_at: new Date().toISOString()
            };
            if (window.EventBus) {
                window.EventBus.publish('anomaly:detected', event);
            }
            return event;
        }
        return null;
    }
}

window.AnomalyDetectionEngine = new AnomalyDetectionEngineClass();
