/**
 * TwinStateClient.js
 * Client-side Digital Twin state manager and synchronization client.
 */
import { TwinEventBus } from './TwinEventBus.js';

export class TwinStateClient {
    constructor(apiEndpoint = 'api.php/v1/twin/state') {
        this.apiEndpoint = apiEndpoint;
        this.eventBus = new TwinEventBus();
        this.currentState = null;
        this.pollInterval = null;
    }

    async fetchState() {
        try {
            const response = await fetch(this.apiEndpoint);
            const json = await response.json();
            if (json.status === 'success' && json.data) {
                this.currentState = json.data;
                this.eventBus.emit('stateUpdated', this.currentState);
            }
        } catch (error) {
            console.warn('[TwinStateClient] Telemetry poll failed:', error);
        }
    }

    startPolling(intervalMs = 3000) {
        this.stopPolling();
        this.fetchState();
        this.pollInterval = setInterval(() => this.fetchState(), intervalMs);
    }

    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
    }

    getEventBus() {
        return this.eventBus;
    }

    getCurrentState() {
        return this.currentState;
    }
}
