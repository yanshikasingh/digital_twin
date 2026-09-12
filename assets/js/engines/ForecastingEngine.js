/**
 * engines/ForecastingEngine.js
 *
 * Runs forecasts for storage capacity, order volumes, and battery levels.
 */
class ForecastingEngineClass {
    constructor() {
        this.forecasts = [];
    }

    /**
     * Fetch forecasts from DB
     */
    async loadForecasts() {
        try {
            const res = await fetch('api.php/v1/ai/predictions');
            const result = await res.json();
            if (result.status === 'success') {
                this.forecasts = result.data;
                if (window.EventBus) {
                    window.EventBus.publish('ai:forecasts:loaded', this.forecasts);
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[ForecastingEngine] Failed to load forecasts:', err);
            }
        }
    }

    /**
     * Extrapolate occupancy growth based on current fill rate
     * @param {number} currentOccupancy
     * @param {number} ratePerDay
     * @param {number} days
     */
    predictCapacityDrift(currentOccupancy, ratePerDay = 1.2, days = 7) {
        const futureVal = currentOccupancy + (ratePerDay * days);
        return {
            current: currentOccupancy,
            predicted: Math.min(100.0, futureVal),
            daysOut: days,
            alertTriggered: futureVal >= 95.0
        };
    }
}

window.ForecastingEngine = new ForecastingEngineClass();
