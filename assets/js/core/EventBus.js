/**
 * core/EventBus.js
 *
 * Lightweight, central publish-subscribe message broker to decouple modules.
 */
class EventBusClass {
    constructor() {
        this.listeners = new Map();
    }

    /**
     * Subscribe a callback to a specific event.
     * @param {string} event - Event name (e.g. 'warehouse:created')
     * @param {Function} callback - Callback function
     * @returns {Function} Unsubscribe function
     */
    subscribe(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event).add(callback);

        // Return unsubscribe function
        return () => this.unsubscribe(event, callback);
    }

    /**
     * Unsubscribe a callback from a specific event.
     * @param {string} event - Event name
     * @param {Function} callback - Callback function
     */
    unsubscribe(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            callbacks.delete(callback);
            if (callbacks.size === 0) {
                this.listeners.delete(event);
            }
        }
    }

    /**
     * Publish an event to all subscribers.
     * @param {string} event - Event name
     * @param {any} data - Data payload passed to callbacks
     */
    publish(event, data = null) {
        if (!this.listeners.has(event)) return;
        
        // Log locally if logger is initialized
        if (window.Logger && typeof Logger.debug === 'function') {
            Logger.debug(`[EventBus] Publish: ${event}`, data);
        }

        const callbacks = this.listeners.get(event);
        for (const callback of callbacks) {
            try {
                callback(data);
            } catch (err) {
                if (window.Logger && typeof Logger.error === 'function') {
                    Logger.error(`[EventBus] Error calling callback for event "${event}":`, err);
                } else {
                    console.error(`[EventBus] Error calling callback for event "${event}":`, err);
                }
            }
        }
    }
}

// Export singleton instance or attach to global window object
window.EventBus = new EventBusClass();
