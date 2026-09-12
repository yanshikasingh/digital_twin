/**
 * ApiService.js
 * Frontend HTTP Service wrapper for OmniStock Digital Twin REST API endpoints.
 */
export class ApiService {
    constructor(baseUrl = 'api.php/v1') {
        this.baseUrl = baseUrl;
    }

    async getWarehouses() {
        const res = await fetch(`${this.baseUrl}/warehouses`);
        return await res.json();
    }

    async getWarehouseDetails(id) {
        const res = await fetch(`${this.baseUrl}/warehouses/${id}`);
        return await res.json();
    }

    async getProducts() {
        const res = await fetch(`${this.baseUrl}/products`);
        return await res.json();
    }

    async getFleetVehicles() {
        const res = await fetch(`${this.baseUrl}/fleet/vehicles`);
        return await res.json();
    }

    async getTwinState() {
        const res = await fetch(`${this.baseUrl}/twin/state`);
        return await res.json();
    }

    async runSimulation(scenarioData) {
        const res = await fetch(`${this.baseUrl}/simulation`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(scenarioData)
        });
        return await res.json();
    }
}
