/**
 * engines/EventStreamingLayer.js
 *
 * Implements a loosely coupled event pipeline where normalized events are dispatched to streaming topics.
 */
class EventStreamingLayerClass {
    constructor() {
        this.subscribers = new Map();
    }

    /**
     * Publish an event to a topic stream
     * @param {string} topic
     * @param {Object} data
     */
    publish(topic, data) {
        if (window.EventBus) {
            window.EventBus.publish(topic, data);
        }
        
        if (this.subscribers.has(topic)) {
            this.subscribers.get(topic).forEach(cb => {
                try {
                    cb(data);
                } catch (err) {
                    if (window.Logger) {
                        window.Logger.error(`[EventStreamingLayer] Error in subscriber callback for ${topic}:`, err);
                    }
                }
            });
        }
    }

    /**
     * Subscribe to a streaming topic
     * @param {string} topic
     * @param {Function} callback
     */
    subscribe(topic, callback) {
        if (!this.subscribers.has(topic)) {
            this.subscribers.set(topic, new Set());
        }
        this.subscribers.get(topic).add(callback);
        return () => this.unsubscribe(topic, callback);
    }

    /**
     * Unsubscribe from topic
     */
    unsubscribe(topic, callback) {
        if (this.subscribers.has(topic)) {
            this.subscribers.get(topic).delete(callback);
        }
    }

    /**
     * Route a raw gateway packet into normalized streams.
     * @param {Object} rawPacket
     */
    route(rawPacket) {
        if (!window.IoTAbstractionLayer) return;
        const normalized = window.IoTAbstractionLayer.translate(rawPacket);
        if (!normalized) return;

        // Publish to general telemetry topic
        this.publish('telemetry:all', normalized);

        // Route to specific topic depending on normalized packet type
        switch (normalized.type) {
            case 'sensor_reading':
                this.publish('telemetry:sensor', normalized);
                break;
            case 'rfid_scan':
                this.publish('telemetry:rfid', normalized);
                break;
            case 'plc_signal':
                this.publish('telemetry:plc', normalized);
                break;
            case 'barcode_scan':
                this.publish('telemetry:barcode', normalized);
                break;
        }
    }
}

window.EventStreamingLayer = new EventStreamingLayerClass();
