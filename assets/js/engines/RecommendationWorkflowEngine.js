/**
 * engines/RecommendationWorkflowEngine.js
 *
 * Manages the structured lifecycle of optimization recommendations.
 * States: Generated -> Reviewed -> Approved -> Executed -> Verified -> Closed.
 */
class RecommendationWorkflowEngineClass {
    constructor() {
        this.recommendations = [];
    }

    /**
     * Load recommendations from database
     */
    async loadRecommendations() {
        try {
            const res = await fetch('api.php/v1/ai/recommendations');
            const result = await res.json();
            if (result.status === 'success') {
                this.recommendations = result.data;
                if (window.EventBus) {
                    window.EventBus.publish('ai:recommendations:updated', this.recommendations);
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[RecommendationWorkflowEngine] Failed to load recommendations:', err);
            }
        }
    }

    /**
     * Transition a recommendation state
     * @param {string} recId
     * @param {string} action - 'Review' | 'Approve' | 'Execute' | 'Rollback'
     */
    async transition(recId, action) {
        try {
            const res = await fetch('api.php/v1/ai/recommendations/action', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ recommendation_id: recId, action: action })
            });
            const result = await res.json();

            if (result.status === 'success') {
                await this.loadRecommendations();

                // If executing a layout adjustment, reload layout to show coordinate shift!
                if (action === 'Execute' && recId === 'REC-LAY-01') {
                    if (window.LayoutEngine && typeof window.LayoutEngine.loadLayout === 'function') {
                        const state = window.StateStore ? window.StateStore.getState() : null;
                        const whId = (state && state.manifest && state.manifest.id) || 1;
                        await window.LayoutEngine.loadLayout(whId);
                    }
                    if (window.SceneBuilder && typeof window.SceneBuilder.rebuildScene === 'function') {
                        window.SceneBuilder.rebuildScene();
                    }
                }

                if (window.EventBus) {
                    window.EventBus.publish('ai:recommendation:transitioned', { id: recId, action, status: result.new_status });
                }
                return true;
            }
            return false;
        } catch (err) {
            return false;
        }
    }
}

window.RecommendationWorkflowEngine = new RecommendationWorkflowEngineClass();
