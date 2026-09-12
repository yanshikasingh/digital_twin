/**
 * services/AIContextBuilder.js
 *
 * Compiles a snapshot of the logical warehouse layout and WES inventory for AI model reasoning.
 */
class AIContextBuilder {
    /**
     * Build the structured snapshot payload.
     * @param {Object} state - The StateStore snapshot.
     * @param {Object[]} entities - Logical entities list.
     * @param {Object} extraData - Additional WES inventory objects.
     * @returns {Object} Context schema.
     */
    static build(state, entities, extraData = {}) {
        return {
            warehouse: {
                id: state.manifest.id,
                name: state.manifest.name,
                code: state.manifest.code,
                dimensions: {
                    length: state.dimensions.length,
                    width: state.dimensions.width,
                    height: state.dimensions.height,
                    unit: state.dimensions.unit
                }
            },
            inventory: {
                products: extraData.products || [],
                locations: extraData.locations || [],
                reservations: extraData.reservations || []
            },
            fleet: {
                vehicles: state.vehicles || [],
                chargingStations: state.chargingStations || [],
                routes: Array.from(window.MovementSimulationEngine.activeRoutes.entries()).map(([id, info]) => ({
                    id,
                    type: info.type,
                    routeLength: info.route.length,
                    targetIdx: info.targetIdx
                }))
            },
            workforce: {
                workers: state.workers || []
            },
            missions: {
                missions: state.missions || []
            },
            operations: {
                docks: state.docks || [],
                appointments: state.appointments || []
            },
            timeline: {
                events: (window.OperationsOrchestrator && window.OperationsOrchestrator.timeline) || []
            },
            traffic: {
                warnings: (window.TrafficControlEngine && window.TrafficControlEngine.warnings) || [],
                prediction: (window.TrafficPredictionEngine && window.TrafficPredictionEngine.predictedCongestion) || []
            },
            simulation: {
                speed: (window.SimulationClock && window.SimulationClock.speed) || 1,
                isPaused: (window.SimulationClock && window.SimulationClock.isPaused) || false
            },
            statistics: {
                occupancyPercent: state.statistics?.occupancyPercent || 0.0,
                usableArea: state.statistics?.usableArea || 0.0,
                totalArea: state.statistics?.totalArea || 0.0,
                totalVolume: state.statistics?.totalVolume || 0.0
            },
            iot: {
                devices: state.iotDevices || [],
                alerts: state.iotAlerts || [],
                health: state.iotHealth || []
            },
            predictions: state.aiPredictions || [],
            recommendations: (window.RecommendationWorkflowEngine && window.RecommendationWorkflowEngine.recommendations) || [],
            models: (window.AIModelRegistry && window.AIModelRegistry.getAllModels()) || [],
            features: (window.FeatureStore && window.FeatureStore.getAllFeatures()) || [],
            goals: {
                activeGoal: (window.AIGoalManager && window.AIGoalManager.activeGoal) || 'Minimize Travel',
                weights: (window.AIGoalManager && window.AIGoalManager.getActiveWeights()) || {}
            },
            feedback: (window.DecisionSupportEngine && window.DecisionSupportEngine.getAuditTrail()) || [],
            confidence: {
                avgConfidence: 94.20
            }
        };
    }
}

window.AIContextBuilder = AIContextBuilder;
