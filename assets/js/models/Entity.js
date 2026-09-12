/**
 * models/Entity.js
 *
 * Entity container model in the Entity-Component-System (ECS) architecture.
 */
class Entity {
    /**
     * @param {string} id - Unique identifier
     * @param {string} type - Entity type name (e.g. 'ReservedSpace')
     */
    constructor(id, type) {
        this.id = id || 'entity_' + Math.random().toString(36).substr(2, 9);
        this.type = type;
        this.parent_id = null;
        
        // Components map
        this.components = new Map();
    }

    addComponent(name, componentInstance) {
        this.components.set(name, componentInstance);
        return this;
    }

    getComponent(name) {
        return this.components.get(name) || null;
    }

    hasComponent(name) {
        return this.components.has(name);
    }

    removeComponent(name) {
        this.components.delete(name);
    }
}

/**
 * Standard Component models
 */
class TransformComponent {
    constructor(x = 0, y = 0, z = 0) {
        this.position = { x, y, z };
        this.rotation = { x: 0, y: 0, z: 0 };
        this.scale = { x: 1, y: 1, z: 1 };
    }
}

class GeometryComponent {
    constructor(length = 1, width = 1, height = 1, shape = 'rectangle') {
        this.length = length;
        this.width = width;
        this.height = height;
        this.shape = shape;
        this.points = null; // Used for extruded polygons
    }
}

class RenderComponent {
    constructor(material = 'default', layer = 'default', color = '#ffffff') {
        this.material = material;
        this.layer = layer;
        this.visible = true;
        this.color = color;
    }
}

class MetadataComponent {
    constructor(name = 'Entity', description = '') {
        this.name = name;
        this.description = description;
        this.tags = [];
    }
}

window.Entity = Entity;
window.TransformComponent = TransformComponent;
window.GeometryComponent = GeometryComponent;
window.RenderComponent = RenderComponent;
window.MetadataComponent = MetadataComponent;
