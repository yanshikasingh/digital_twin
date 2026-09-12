/**
 * engines/HumanFeedbackEngine.js
 *
 * Persists operator acceptance logs and ratings to improve AI recommendations over time.
 */
class HumanFeedbackEngineClass {
    constructor() {}

    /**
     * Submit feedback to database.
     * @param {string} recId
     * @param {boolean} accepted
     * @param {number} rating - 1 to 5 stars
     * @param {string} comment
     */
    async submitFeedback(recId, accepted, rating, comment) {
        try {
            const res = await fetch('api.php/v1/ai/recommendations/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recommendation_id: recId,
                    accepted: accepted ? 1 : 0,
                    rating: rating,
                    reason: comment
                })
            });
            const result = await res.json();
            if (result.status === 'success') {
                if (window.EventBus) {
                    window.EventBus.publish('ai:feedback:submitted', { id: recId, accepted, rating });
                }
                return true;
            }
            return false;
        } catch (err) {
            return false;
        }
    }
}

window.HumanFeedbackEngine = new HumanFeedbackEngineClass();
