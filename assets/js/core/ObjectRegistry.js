/**
 * core/ObjectRegistry.js
 *
 * Fast O(1) registry for locating objects and entities by active ID.
 */
class ObjectRegistryClass {
    constructor() {
        this.registry = new Map();
    }

    register(id, entity) {
        this.registry.set(id, entity);
    }

    unregister(id) {
        this.registry.delete(id);
    }

    get(id) {
        return this.registry.get(id) || null;
    }

    clear() {
        this.registry.clear();
    }

    has(id) {
        return this.registry.has(id);
    }
}

window.ObjectRegistry = new ObjectRegistryClass();
