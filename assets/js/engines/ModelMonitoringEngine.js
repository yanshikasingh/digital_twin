/**
 * engines/ModelMonitoringEngine.js
 *
 * Continuously tracks prediction accuracy, monitors drift indicators,
 * and alerts when models require retraining.
 */
class ModelMonitoringEngineClass {
    constructor() {
        this.driftAlerts = [];
    }

    /**
     * Check active model statuses from Registry and detect drift alerts.
     */
    evaluateDrift() {
        if (!window.AIModelRegistry) return;

        const models = window.AIModelRegistry.getAllModels();
        this.driftAlerts = [];

        models.forEach(model => {
            const driftSeverity = model.drift || 'None';
            const accuracy = parseFloat(model.accuracy) || 100.0;

            if (driftSeverity === 'High' || accuracy < 90.0) {
                this.driftAlerts.push({
                    modelId: model.id,
                    modelName: model.model_name,
                    accuracy: accuracy,
                    drift: driftSeverity,
                    message: `Drift Alert: Model ${model.model_name} (${model.id}) accuracy dropped to ${accuracy}% (Drift: ${driftSeverity}). Retraining highly recommended.`
                });
            }
        });

        if (this.driftAlerts.length > 0 && window.EventBus) {
            window.EventBus.publish('ai:drift:detected', this.driftAlerts);
        }
    }

    /**
     * Verify if retraining is needed
     */
    isRetrainingRequired(modelId) {
        if (!window.AIModelRegistry) return false;
        const model = window.AIModelRegistry.getModel(modelId);
        if (!model) return false;
        return model.drift === 'High' || parseFloat(model.accuracy) < 92.0;
    }
}

window.ModelMonitoringEngine = new ModelMonitoringEngineClass();
