/**
 * engines/IoTAbstractionLayer.js
 *
 * Decouples raw hardware payloads from the twin engines by routing through adapters.
 */
class IoTAbstractionLayerClass {
    constructor() {
        this.adapters = {
            'Temperature': new SensorAdapter(),
            'Humidity': new SensorAdapter(),
            'RFID Reader': new RFIDAdapter(),
            'PLC Controller': new PLCAdapter(),
            'Barcode Scanner': new BarcodeAdapter()
        };
    }

    /**
     * Translates and routes incoming telemetry payload.
     * @param {Object} rawPacket - raw packet from device.
     * @returns {Object|null} Normalized event object or null.
     */
    translate(rawPacket) {
        const type = rawPacket.device_type;
        const adapter = this.adapters[type];
        if (adapter) {
            return adapter.normalize(rawPacket);
        }
        return null;
    }
}

class SensorAdapter {
    normalize(packet) {
        const payload = packet.payload || {};
        return {
            eventId: 'EVT-' + Math.random().toString(36).substr(2, 7).toUpperCase(),
            deviceId: packet.id || packet.device_id,
            deviceCode: packet.device_code,
            type: 'sensor_reading',
            timestamp: packet.timestamp || new Date().toISOString(),
            metrics: {
                temperature: payload.temperature !== undefined ? parseFloat(payload.temperature) : null,
                humidity: payload.humidity !== undefined ? parseFloat(payload.humidity) : null,
                battery: payload.battery !== undefined ? parseInt(payload.battery) : 100,
                signalStrength: payload.signal_strength !== undefined ? parseInt(payload.signal_strength) : 100
            }
        };
    }
}

class RFIDAdapter {
    normalize(packet) {
        const payload = packet.payload || {};
        return {
            eventId: 'EVT-' + Math.random().toString(36).substr(2, 7).toUpperCase(),
            deviceId: packet.id || packet.device_id,
            deviceCode: packet.device_code,
            type: 'rfid_scan',
            timestamp: packet.timestamp || new Date().toISOString(),
            scan: {
                tagId: payload.tag_id || 'PALLET-UNKNOWN',
                eventType: payload.event_type || 'Scan',
                location: payload.location || 'Gate',
                slotId: payload.slotId || payload.slot_id || null,
                inventoryId: payload.inventoryId || payload.inventory_id || null
            }
        };
    }
}

class PLCAdapter {
    normalize(packet) {
        const payload = packet.payload || {};
        return {
            eventId: 'EVT-' + Math.random().toString(36).substr(2, 7).toUpperCase(),
            deviceId: packet.id || packet.device_id,
            deviceCode: packet.device_code,
            type: 'plc_signal',
            timestamp: packet.timestamp || new Date().toISOString(),
            signal: {
                name: payload.signal || 'Status',
                value: payload.value || 'Idle'
            }
        };
    }
}

class BarcodeAdapter {
    normalize(packet) {
        const payload = packet.payload || {};
        return {
            eventId: 'EVT-' + Math.random().toString(36).substr(2, 7).toUpperCase(),
            deviceId: packet.id || packet.device_id,
            deviceCode: packet.device_code,
            type: 'barcode_scan',
            timestamp: packet.timestamp || new Date().toISOString(),
            scan: {
                barcode: payload.barcode || payload.tag_id || '',
                actionType: payload.action_type || 'Putaway',
                quantity: payload.quantity || 1
            }
        };
    }
}

window.IoTAbstractionLayer = new IoTAbstractionLayerClass();
