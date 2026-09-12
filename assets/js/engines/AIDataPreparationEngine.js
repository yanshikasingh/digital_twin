/**
 * engines/AIDataPreparationEngine.js
 *
 * Pulls inventory counts, vehicle batteries, task congestion, and IoT readings
 * to format structured, normalized arrays for use by AI prediction engines.
 */
class AIDataPreparationEngineClass {
    constructor() {}

    /**
     * Build standard model feed array
     */
    prepareFeed(state) {
        const inventory = state.inventory || [];
        const vehicles = state.vehicles || [];
        const devices = state.iotDevices || [];

        // Sum overall inventory quantity
        const totalQty = inventory.reduce((sum, item) => sum + (parseInt(item.quantity) || 0), 0);
        
        // Compute average vehicle battery level
        const avgBattery = vehicles.length > 0
            ? vehicles.reduce((sum, v) => sum + (parseFloat(v.battery_level) || 0.0), 0.0) / vehicles.length
            : 100.0;

        // Fetch temperature features
        const temperatureFeatures = devices
            .filter(d => d.device_type === 'Temperature')
            .map(d => ({ deviceCode: d.device_code, online: d.online }));

        return {
            timestamp: new Date().toISOString(),
            totalQuantity: totalQty,
            averageBattery: avgBattery,
            tempSensorsCount: temperatureFeatures.length,
            onlineSensorsCount: temperatureFeatures.filter(s => s.online).length
        };
    }
}

window.AIDataPreparationEngine = new AIDataPreparationEngineClass();
