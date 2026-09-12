/**
 * engines/LayoutEngine.js
 *
 * Coordinates logical blueprint properties, entities, and spatial boundaries.
 * No rendering dependencies.
 */
class LayoutEngineClass {
    constructor() {
        this.entities = new Map();
        
        // Listen to warehouse updates
        if (window.EventBus) {
            window.EventBus.subscribe('state:changed', (state) => this._onStateChanged(state));
        }
    }

    _onStateChanged(state) {
        // Handle changes in manifest or coordinates if necessary
    }

    /**
     * Load layout data from a layout payload.
     * @param {Object} layoutData
     */
    loadLayout(layoutData) {
        this.entities.clear();
        if (window.ObjectRegistry) {
            window.ObjectRegistry.clear();
        }

        if (layoutData && layoutData.entities) {
            for (const entityData of layoutData.entities) {
                this.addEntity(entityData);
            }
        }
        
        window.EventBus.publish('layout:loaded', this.getEntities());
    }

    /**
     * Return all active entities.
     * @returns {Object[]}
     */
    getEntities() {
        return Array.from(this.entities.values());
    }

    /**
     * Add a logical entity.
     * @param {Object} entityData
     */
    addEntity(entityData) {
        if (!entityData.id) {
            entityData.id = 'entity_' + Math.random().toString(36).substr(2, 9);
        }
        
        this.entities.set(entityData.id, entityData);

        if (window.ObjectRegistry) {
            window.ObjectRegistry.register(entityData.id, entityData);
        }

        window.EventBus.publish('layout:entity:added', entityData);
        return entityData;
    }

    /**
     * Remove a logical entity.
     * @param {string} id
     */
    removeEntity(id) {
        const entity = this.entities.get(id);
        if (entity) {
            this.entities.delete(id);
            if (window.ObjectRegistry) {
                window.ObjectRegistry.unregister(id);
            }
            window.EventBus.publish('layout:entity:removed', id);
        }
    }

    /**
     * Update dynamic properties of an entity.
     */
    updateEntity(id, updates) {
        const entity = this.entities.get(id);
        if (entity) {
            // Recursive deep merge helper to preserve nested properties (e.g., rotation, scale)
            const mergeDeep = (target, source) => {
                for (const key in source) {
                    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                        if (!target[key]) target[key] = {};
                        mergeDeep(target[key], source[key]);
                    } else {
                        target[key] = source[key];
                    }
                }
            };
            mergeDeep(entity, updates);
            window.EventBus.publish('layout:entity:updated', entity);
        }
    }

    /**
     * Move and rotate a rack entity along with all its child shelves, slots,
     * and stored product placements atomically as a single rigid physical assembly.
     * @param {string} rackId
     * @param {number} dx - Translation delta X
     * @param {number} dz - Translation delta Z
     * @param {number} [dry=0] - Rotation delta Y (radians)
     */
    moveRackAssembly(rackId, dx, dz, dry = 0) {
        const rack = this.entities.get(rackId);
        if (!rack || rack.type !== 'rack') return;

        const oldPos = Object.assign({}, rack.transform.position);
        const oldRotY = rack.transform.rotation ? (rack.transform.rotation.y || 0) : 0;
        const newPos = { x: oldPos.x + dx, y: oldPos.y, z: oldPos.z + dz };
        const newRotY = oldRotY + dry;

        // 1. Update Rack Entity transform
        this.updateEntity(rackId, {
            transform: {
                position: newPos,
                rotation: { x: rack.transform.rotation?.x || 0, y: newRotY, z: rack.transform.rotation?.z || 0 }
            }
        });

        const pivot = { x: oldPos.x, z: oldPos.z };
        const state = window.StateStore ? window.StateStore.getState() : null;
        const childSlotIds = new Set();

        // 2. Update Shelves & Slots
        this.getEntities().forEach(child => {
            const isShelf = child.type === 'shelf' && child.parent_id === rackId;
            const isSlot = child.type === 'slot' && child.parent_id && (child.parent_id === rackId || child.parent_id.startsWith('shelf_' + rackId));

            if (isSlot) childSlotIds.add(child.id);

            if (isShelf || isSlot) {
                const cOldPos = Object.assign({}, child.transform.position);
                const cOldRotY = child.transform.rotation ? (child.transform.rotation.y || 0) : 0;

                let cNewPos = { x: cOldPos.x + dx, y: cOldPos.y, z: cOldPos.z + dz };
                let cNewRotY = cOldRotY + dry;

                if (dry !== 0) {
                    const relX = cOldPos.x - pivot.x;
                    const relZ = cOldPos.z - pivot.z;
                    const cosA = Math.cos(dry);
                    const sinA = Math.sin(dry);
                    cNewPos.x = pivot.x + (relX * cosA - relZ * sinA) + dx;
                    cNewPos.z = pivot.z + (relX * sinA + relZ * cosA) + dz;
                }

                this.updateEntity(child.id, {
                    transform: {
                        position: cNewPos,
                        rotation: { x: child.transform.rotation?.x || 0, y: cNewRotY, z: child.transform.rotation?.z || 0 }
                    }
                });
            }
        });

        // 3. Update Product Placements (stored in StateStore workspaceSettings)
        if (state && state.workspaceSettings && Array.isArray(state.workspaceSettings.productPlacements)) {
            let updated = false;
            const placements = state.workspaceSettings.productPlacements.map(p => {
                if (p.slotId && (childSlotIds.has(p.slotId) || p.slotId.includes(rackId))) {
                    updated = true;
                    let pX = (p.x || 0) + dx;
                    let pZ = (p.z || 0) + dz;

                    if (dry !== 0) {
                        const relX = (p.x || 0) - pivot.x;
                        const relZ = (p.z || 0) - pivot.z;
                        const cosA = Math.cos(dry);
                        const sinA = Math.sin(dry);
                        pX = pivot.x + (relX * cosA - relZ * sinA) + dx;
                        pZ = pivot.z + (relX * sinA + relZ * cosA) + dz;
                    }
                    return Object.assign({}, p, { x: pX, z: pZ });
                }
                return p;
            });

            if (updated && window.StateStore) {
                StateStore.setState({
                    workspaceSettings: Object.assign({}, state.workspaceSettings, { productPlacements: placements })
                });
            }
        }

        // 4. Trigger SceneBuilder & PhysicsEngine updates
        if (window.SceneBuilder) {
            SceneBuilder._moveRackChildrenMeshes(rackId, dx, dz, dry, pivot);
        }
        if (window.EventBus) {
            EventBus.publish('layout:loaded');
        }
    }

    /**
     * Filter entities by specific active visibility layer.
     */
    getEntitiesInLayer(layerId) {
        return this.getEntities().filter(e => e.render && e.render.layer === layerId);
    }
}

window.LayoutEngine = new LayoutEngineClass();
