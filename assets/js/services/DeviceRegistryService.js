/**
 * services/DeviceRegistryService.js
 *
 * Client-side catalog for device registration, capabilities, calibration tracking and diagnostics metadata.
 */
class DeviceRegistryServiceClass {
    constructor() {
        this.devices = new Map();
        this.groups = new Map();
    }

    /**
     * Load registry list from api
     * @param {number} warehouseId
     */
    async loadRegistry(warehouseId = 1) {
        try {
            const res = await fetch(`api.php/v1/iot/devices?warehouse_id=${warehouseId}`);
            const result = await res.json();
            if (result.status === 'success') {
                this.devices.clear();
                result.data.forEach(dev => {
                    this.devices.set(dev.id, dev);
                });
                
                // Fire registry loaded event
                if (window.EventBus) {
                    window.EventBus.publish('iot:registry:loaded', this.getAllDevices());
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[DeviceRegistryService] Failed to load registry:', err);
            }
        }
    }

    /**
     * Retrieves all devices
     */
    getAllDevices() {
        return Array.from(this.devices.values());
    }

    /**
     * Find device by ID
     */
    getDevice(id) {
        return this.devices.get(id);
    }

    /**
     * Find devices of a certain type
     */
    getDevicesByType(type) {
        return this.getAllDevices().filter(d => d.device_type === type);
    }

    /**
     * Find devices by associated zone
     */
    getDevicesByZone(zoneId) {
        return this.getAllDevices().filter(d => d.zone_id === zoneId);
    }

    /**
     * Find devices by group name
     */
    getDevicesByGroup(groupName) {
        return this.getAllDevices().filter(d => d.group_name === groupName);
    }
}

window.DeviceRegistryService = new DeviceRegistryServiceClass();
