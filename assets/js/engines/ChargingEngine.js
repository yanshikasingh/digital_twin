/**
 * engines/ChargingEngine.js
 *
 * Simulates electric vehicle battery decay, handles charging queues, and opportunity charging schedules.
 */
class ChargingEngine {
    /**
     * Updates vehicle battery level based on its movement state.
     * @param {Object} vehicle - Vehicle object.
     * @param {boolean} isMoving - If vehicle is actively driving.
     * @returns {boolean} True if battery low alert is triggered.
     */
    decayBattery(vehicle, isMoving) {
        let currentBattery = parseInt(vehicle.battery_level || 100);
        
        if (vehicle.status === 'Charging') {
            currentBattery = Math.min(100, currentBattery + 5); // Charge 5% per step
            vehicle.battery_level = currentBattery;
            if (currentBattery === 100) {
                vehicle.status = 'Available';
            }
            return false;
        }

        if (isMoving) {
            currentBattery = Math.max(0, currentBattery - 1); // Decay 1% per active moving step
        } else {
            currentBattery = Math.max(0, currentBattery - 0.1); // Idle decay
        }

        vehicle.battery_level = Math.round(currentBattery);

        if (currentBattery < 20 && vehicle.status !== 'ChargingNeeded') {
            vehicle.status = 'ChargingNeeded';
            if (window.EventBus) {
                window.EventBus.publish('vehicle:battery:low', { vehicleId: vehicle.id, level: vehicle.battery_level });
            }
            return true;
        }

        return false;
    }

    /**
     * Assigns a low-battery vehicle to the nearest free charging station.
     * @param {Object} vehicle 
     * @param {Object[]} stations - List of charging station entities.
     * @returns {Object|null} Station to route to, or null if none available.
     */
    findChargingStation(vehicle, stations) {
        const available = stations.filter(s => s.status === 'Available');
        if (available.length === 0) return null;

        let best = null;
        let minDist = Infinity;

        available.forEach(s => {
            const dx = s.location_x - parseFloat(vehicle.current_x);
            const dz = s.location_z - parseFloat(vehicle.current_z);
            const dist = Math.sqrt(dx * dx + dz * dz);
            
            if (dist < minDist) {
                minDist = dist;
                best = s;
            }
        });

        return best;
    }
}

window.ChargingEngine = new ChargingEngine();
