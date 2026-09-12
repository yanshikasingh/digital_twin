/**
 * engines/PredictionConfidenceEngine.js
 *
 * Formulates prediction confidence intervals and data quality indices.
 */
class PredictionConfidenceEngineClass {
    constructor() {}

    /**
     * Compute confidence bounds and rating for a prediction.
     * @param {number} rawConfidence
     * @param {number} sampleCount
     */
    calculateConfidenceMetric(rawConfidence, sampleCount = 50) {
        const intervalVal = Math.max(1.0, 10.0 - (sampleCount * 0.1));
        let quality = 'Fair';
        if (sampleCount > 80 && rawConfidence > 90) {
            quality = 'Excellent';
        } else if (sampleCount > 40) {
            quality = 'Good';
        }

        return {
            confidence: rawConfidence,
            interval: `±${intervalVal.toFixed(1)}%`,
            dataQuality: quality
        };
    }
}

window.PredictionConfidenceEngine = new PredictionConfidenceEngineClass();
