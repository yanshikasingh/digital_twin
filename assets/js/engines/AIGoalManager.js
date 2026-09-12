/**
 * engines/AIGoalManager.js
 *
 * Exposes active weights and constraints based on the chosen profile
 * (e.g. Minimize Travel vs. Maximize Capacity).
 */
class AIGoalManagerClass {
    constructor() {
        this.activeGoal = 'Minimize Travel';
        this.profiles = {
            'Minimize Travel': { travel: 0.8, capacity: 0.2, energy: 0.4 },
            'Maximize Capacity': { travel: 0.15, capacity: 0.9, energy: 0.1 },
            'Balance Workforce': { travel: 0.4, workforce: 0.85, energy: 0.3 }
        };
    }

    /**
     * Set the current active profile
     * @param {string} goalName
     */
    setGoal(goalName) {
        if (this.profiles[goalName]) {
            this.activeGoal = goalName;
            if (window.EventBus) {
                window.EventBus.publish('ai:goal:changed', { goal: goalName, weights: this.profiles[goalName] });
            }
        }
    }

    /**
     * Retrieve active goal weights
     */
    getActiveWeights() {
        return this.profiles[this.activeGoal];
    }
}

window.AIGoalManager = new AIGoalManagerClass();
/**
 * Note: Backwards compatibility binding for older engine references
 */
window.AIGoalProfile = window.AIGoalManager;
