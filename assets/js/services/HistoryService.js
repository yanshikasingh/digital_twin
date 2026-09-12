/**
 * services/HistoryService.js
 *
 * Command pattern implementation for executing, undoing, and redoing layout mutations.
 */

class Command {
    execute() {
        throw new Error('Execute not implemented.');
    }
    undo() {
        throw new Error('Undo not implemented.');
    }
}

/**
 * Command to execute multiple layout commands as a single operation.
 */
class CompositeCommand extends Command {
    constructor(commands) {
        super();
        this.commands = [...commands];
    }
    execute() {
        this.commands.forEach(cmd => cmd.execute());
    }
    undo() {
        for (let i = this.commands.length - 1; i >= 0; i--) {
            this.commands[i].undo();
        }
    }
}

/**
 * Command to rotate an entity.
 */
class RotateEntityCommand extends Command {
    constructor(entityId, oldRotY, newRotY) {
        super();
        this.entityId = entityId;
        this.oldRotY = oldRotY;
        this.newRotY = newRotY;
    }
    execute() {
        LayoutEngine.updateEntity(this.entityId, {
            transform: { rotation: { y: this.newRotY } }
        });
    }
    undo() {
        LayoutEngine.updateEntity(this.entityId, {
            transform: { rotation: { y: this.oldRotY } }
        });
    }
}

/**
 * Command to resize an entity.
 */
class ResizeEntityCommand extends Command {
    constructor(entityId, oldGeom, newGeom) {
        super();
        this.entityId = entityId;
        this.oldGeom = JSON.parse(JSON.stringify(oldGeom));
        this.newGeom = JSON.parse(JSON.stringify(newGeom));
    }
    execute() {
        LayoutEngine.updateEntity(this.entityId, {
            geometry: this.newGeom
        });
    }
    undo() {
        LayoutEngine.updateEntity(this.entityId, {
            geometry: this.oldGeom
        });
    }
}

/**
 * Command to update a zone constraints or polygon.
 */
class UpdateZoneCommand extends Command {
    constructor(zoneId, oldData, newData) {
        super();
        this.zoneId = zoneId;
        this.oldData = JSON.parse(JSON.stringify(oldData));
        this.newData = JSON.parse(JSON.stringify(newData));
    }
    execute() {
        const updated = StateStore.getState().zones.map(z => {
            if (z.id === this.zoneId) {
                return Object.assign({}, z, this.newData);
            }
            return z;
        });
        StateStore.setState({ zones: updated });
        window.EventBus.publish('layout:loaded');
    }
    undo() {
        const updated = StateStore.getState().zones.map(z => {
            if (z.id === this.zoneId) {
                return Object.assign({}, z, this.oldData);
            }
            return z;
        });
        StateStore.setState({ zones: updated });
        window.EventBus.publish('layout:loaded');
    }
}

/**
 * Command to add a layout entity.
 */
class AddEntityCommand extends Command {
    constructor(entity) {
        super();
        this.entity = entity;
    }

    execute() {
        LayoutEngine.addEntity(this.entity);
    }

    undo() {
        LayoutEngine.removeEntity(this.entity.id);
    }
}

/**
 * Command to remove a layout entity.
 */
class RemoveEntityCommand extends Command {
    constructor(entityId) {
        super();
        this.entityId = entityId;
        this.removedEntityData = null;
    }

    execute() {
        const entity = ObjectRegistry.get(this.entityId);
        if (entity) {
            this.removedEntityData = JSON.parse(JSON.stringify(entity));
            LayoutEngine.removeEntity(this.entityId);
        }
    }

    undo() {
        if (this.removedEntityData) {
            LayoutEngine.addEntity(this.removedEntityData);
        }
    }
}

/**
 * Command to move an entity in space.
 */
class MoveEntityCommand extends Command {
    constructor(entityId, oldPos, newPos) {
        super();
        this.entityId = entityId;
        this.oldPos = { ...oldPos };
        this.newPos = { ...newPos };
    }

    execute() {
        LayoutEngine.updateEntity(this.entityId, {
            transform: {
                position: this.newPos
            }
        });
    }

    undo() {
        LayoutEngine.updateEntity(this.entityId, {
            transform: {
                position: this.oldPos
            }
        });
    }
}

/**
 * History Stack Service
 */
class HistoryServiceClass {
    constructor() {
        this.undoStack = [];
        this.redoStack = [];

        // Connect UI elements if available
        document.addEventListener('DOMContentLoaded', () => this.bindUI());
    }

    bindUI() {
        const undoBtn = document.getElementById('undo-btn');
        const redoBtn = document.getElementById('redo-btn');

        if (undoBtn) undoBtn.addEventListener('click', () => this.undo());
        if (redoBtn) redoBtn.addEventListener('click', () => this.redo());

        // Listen for keyboard hotkeys
        window.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
                return;
            }

            if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                this.undo();
            } else if ((e.ctrlKey && e.key === 'y') || (e.ctrlKey && e.shiftKey && e.key === 'Z')) {
                e.preventDefault();
                this.redo();
            } else if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) {
                e.preventDefault();
                // Copy selected entities, zones, and product placements
                if (window.StateStore) {
                    const state = StateStore.getState();
                    const ids = state.selection.selectedEntityIds || [];
                    const placements = state.workspaceSettings?.productPlacements || [];
                    this.clipboard = [];
                    ids.forEach(id => {
                        const ent = ObjectRegistry.get(id);
                        const zone = (state.zones || []).find(z => z.id === id);
                        const placement = placements.find(p => p.id === id);
                        if (ent) {
                            this.clipboard.push({ kind: 'entity', data: JSON.parse(JSON.stringify(ent)) });
                        } else if (zone) {
                            this.clipboard.push({ kind: 'zone', data: JSON.parse(JSON.stringify(zone)) });
                        } else if (placement) {
                            this.clipboard.push({ kind: 'product', data: { sku: placement.sku, slotId: placement.slotId } });
                        }
                    });
                }
            } else if (e.ctrlKey && (e.key === 'v' || e.key === 'V')) {
                e.preventDefault();
                // Paste copied entities, zones, and product placements
                if (this.clipboard && this.clipboard.length > 0) {
                    const state = StateStore.getState();
                    const placements = state.workspaceSettings?.productPlacements || [];
                    const selIds = state.selection.selectedEntityIds || [];
                    // Prefer a selected product's slot or a selected slot as paste target
                    const selProduct = placements.find(p => selIds.includes(p.id));
                    const selSlot = selIds.map(id => ObjectRegistry.get(id)).find(e => e && e.type === 'slot');
                    const targetSlotId = (selProduct && selProduct.slotId) || (selSlot && selSlot.id) || null;

                    const items = this.clipboard.map(item => {
                        if (item.kind === 'product') {
                            return {
                                kind: 'product',
                                data: {
                                    sku: item.data.sku,
                                    slotId: targetSlotId || item.data.slotId
                                }
                            };
                        }
                        return item;
                    });
                    const result = this._cloneItems(items, 1.0);
                    if (result.commands.length > 0) {
                        this.execute(new CompositeCommand(result.commands));
                        if (window.SelectionEngine) {
                            window.SelectionEngine.setSelection(result.newIds);
                        }
                        this._rebuildRackChildren(result.newIds);
                        window.EventBus.publish('layout:loaded');
                    }
                }
            } else if (e.ctrlKey && (e.key === 'd' || e.key === 'D')) {
                e.preventDefault();
                // Duplicate selected entities, zones, and product placements
                if (window.StateStore) {
                    const state = StateStore.getState();
                    const ids = state.selection.selectedEntityIds || [];
                    const placements = state.workspaceSettings?.productPlacements || [];
                    const items = [];
                    ids.forEach(id => {
                        const ent = ObjectRegistry.get(id);
                        const zone = (state.zones || []).find(z => z.id === id);
                        const placement = placements.find(p => p.id === id);
                        if (ent) {
                            items.push({ kind: 'entity', data: JSON.parse(JSON.stringify(ent)) });
                        } else if (zone) {
                            items.push({ kind: 'zone', data: JSON.parse(JSON.stringify(zone)) });
                        } else if (placement) {
                            items.push({ kind: 'product', data: { sku: placement.sku, slotId: placement.slotId } });
                        }
                    });
                    const result = this._cloneItems(items, 1.0);
                    if (result.commands.length > 0) {
                        this.execute(new CompositeCommand(result.commands));
                        if (window.SelectionEngine) {
                            window.SelectionEngine.setSelection(result.newIds);
                        }
                        this._rebuildRackChildren(result.newIds);
                        window.EventBus.publish('layout:loaded');
                    }
                }
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                if (window.StateStore) {
                    const state = StateStore.getState();
                    const ids = state.selection.selectedEntityIds || [];
                    const commands = [];
                    ids.forEach(id => {
                        const ent = ObjectRegistry.get(id);
                        const zone = (state.zones || []).find(z => z.id === id);
                        const placement = (state.workspaceSettings?.productPlacements || []).find(p => p.id === id);
                        if (ent) {
                            // Cascade: also remove the entity's descendants
                            this._collectDescendantIds(id).forEach(childId => {
                                commands.push(new RemoveEntityCommand(childId));
                            });
                            commands.push(new RemoveEntityCommand(id));
                        } else if (zone) {
                            // Cascade: also remove entities parented to the zone
                            LayoutEngine.getEntities().forEach(e => {
                                if (e.parent_id === id) {
                                    commands.push(new RemoveEntityCommand(e.id));
                                    this._collectDescendantIds(e.id).forEach(childId => {
                                        commands.push(new RemoveEntityCommand(childId));
                                    });
                                }
                            });
                            const oldData = JSON.parse(JSON.stringify(zone));
                            commands.push({
                                execute: () => {
                                    const filtered = StateStore.getState().zones.filter(z => z.id !== id);
                                    StateStore.setState({ zones: filtered });
                                    window.EventBus.publish('layout:loaded');
                                },
                                undo: () => {
                                    const restored = [...StateStore.getState().zones, oldData];
                                    StateStore.setState({ zones: restored });
                                    window.EventBus.publish('layout:loaded');
                                }
                            });
                        } else if (placement) {
                            commands.push(new DeleteProductCommand(placement));
                        }
                    });
                    if (commands.length > 0) {
                        const composite = new CompositeCommand(commands);
                        this.execute(composite);
                        if (window.SelectionEngine) {
                            window.SelectionEngine.setSelection(null);
                        }
                        window.EventBus.publish('layout:loaded');
                    }
                }
            } else if (e.key === 'Escape') {
                if (window.SelectionEngine) {
                    window.SelectionEngine.setSelection(null);
                }
            } else if (e.key === 'w' || e.key === 'W') {
                if (window.SceneBuilder && window.SceneBuilder.transformControls) {
                    const tc = window.SceneBuilder.transformControls;
                    tc.setMode('translate');
                    tc.showY = false;
                    tc.showX = true;
                    tc.showZ = true;
                }
            } else if (e.key === 'e' || e.key === 'E') {
                if (window.SceneBuilder && window.SceneBuilder.transformControls) {
                    const tc = window.SceneBuilder.transformControls;
                    tc.setMode('rotate');
                    tc.showY = true;
                    tc.showX = false;
                    tc.showZ = false;
                }
            } else if (e.key === 'r' || e.key === 'R') {
                if (window.SceneBuilder && window.SceneBuilder.transformControls) {
                    const tc = window.SceneBuilder.transformControls;
                    tc.setMode('scale');
                    tc.showY = false;
                    tc.showX = true;
                    tc.showZ = true;
                }
            }
        });
    }

    /**
     * Collect all entity ids that descend from the given entity id.
     */
    _collectDescendantIds(id) {
        const result = [];
        const frontier = [id];
        while (frontier.length) {
            const parentId = frontier.pop();
            LayoutEngine.getEntities().forEach(e => {
                if (e.parent_id === parentId && !result.includes(e.id)) {
                    result.push(e.id);
                    frontier.push(e.id);
                }
            });
        }
        return result;
    }

    /**
     * Rebuild shelf/slot children for any cloned racks (after paste / duplicate).
     */
    _rebuildRackChildren(newIds) {
        if (!window.App || typeof window.App.rebuildRackShelvesAndSlots !== 'function') return;
        newIds.forEach(nid => {
            const ent = ObjectRegistry.get(nid);
            if (ent && ent.type === 'rack') {
                window.App.rebuildRackShelvesAndSlots(ent);
            }
        });
    }

    /**
     * Build undoable clone commands for a list of clipboard items
     * ({ kind: 'entity' } or { kind: 'zone' }), offset from the originals.
     */
    _cloneItems(items, offset) {
        const commands = [];
        const newIds = [];
        items.forEach(item => {
            if (item.kind === 'zone') {
                const newZone = JSON.parse(JSON.stringify(item.data));
                newZone.id = `zone_${Math.random().toString(36).substr(2, 5)}`;
                newZone.geometry = Object.assign({}, newZone.geometry, {
                    center: {
                        x: newZone.geometry.center.x + offset,
                        z: newZone.geometry.center.z + offset
                    },
                    polygon: newZone.geometry.polygon.map(p => ({ x: p.x + offset, z: p.z + offset }))
                });
                const zoneData = newZone;
                commands.push({
                    execute: () => {
                        const current = StateStore.getState().zones || [];
                        if (!current.some(z => z.id === zoneData.id)) {
                            StateStore.setState({ zones: [...current, zoneData] });
                        }
                        window.EventBus.publish('layout:loaded');
                    },
                    undo: () => {
                        StateStore.setState({ zones: (StateStore.getState().zones || []).filter(z => z.id !== zoneData.id) });
                        window.EventBus.publish('layout:loaded');
                    }
                });
                newIds.push(newZone.id);
            } else if (item.kind === 'entity' && item.data) {
                const newEnt = JSON.parse(JSON.stringify(item.data));
                newEnt.id = `${newEnt.type}_${Math.random().toString(36).substr(2, 5)}`;
                newEnt.transform.position.x += offset;
                newEnt.transform.position.z += offset;
                commands.push(new AddEntityCommand(newEnt));
                newIds.push(newEnt.id);
            } else if (item.kind === 'product' && item.data) {
                // Preserve template props (dims/color/category/shape via SKU); new unique ID
                const newPlacement = {
                    id: 'placement_' + Math.random().toString(36).substr(2, 9),
                    sku: item.data.sku,
                    slotId: item.data.slotId
                };
                commands.push(new PlaceProductCommand(newPlacement));
                newIds.push(newPlacement.id);
            }
        });
        return { commands, newIds };
    }

    /**
     * Execute a command and push to history stack.
     * @param {Command} command
     */
    execute(command) {
        try {
            command.execute();
            this.undoStack.push(command);
            this.redoStack = []; // Clear redo stack on new action
            this.updateUI();
            
            // Mark state store dirty to trigger autosave
            if (window.AppController) {
                window.AppController.isDirty = true;
                if (typeof window.AppController.scheduleBackup === 'function') {
                    window.AppController.scheduleBackup();
                }
            }
        } catch (err) {
            Logger.error('[HistoryService] Command execution failed:', err);
        }
    }

    undo() {
        if (this.undoStack.length === 0) return;

        const command = this.undoStack.pop();
        try {
            command.undo();
            this.redoStack.push(command);
            this.updateUI();
            
            if (window.AppController) {
                window.AppController.isDirty = true;
                if (typeof window.AppController.scheduleBackup === 'function') {
                    window.AppController.scheduleBackup();
                }
            }
            Logger.info('[HistoryService] Undo command executed.');
        } catch (err) {
            Logger.error('[HistoryService] Undo failed:', err);
        }
    }

    redo() {
        if (this.redoStack.length === 0) return;

        const command = this.redoStack.pop();
        try {
            command.execute();
            this.undoStack.push(command);
            this.updateUI();

            if (window.AppController) {
                window.AppController.isDirty = true;
                if (typeof window.AppController.scheduleBackup === 'function') {
                    window.AppController.scheduleBackup();
                }
            }
            Logger.info('[HistoryService] Redo command executed.');
        } catch (err) {
            Logger.error('[HistoryService] Redo failed:', err);
        }
    }

    updateUI() {
        const undoBtn = document.getElementById('undo-btn');
        const redoBtn = document.getElementById('redo-btn');

        if (undoBtn) undoBtn.disabled = this.undoStack.length === 0;
        if (redoBtn) redoBtn.disabled = this.redoStack.length === 0;
    }

    clear() {
        this.undoStack = [];
        this.redoStack = [];
        this.updateUI();
    }
}

window.AddEntityCommand = AddEntityCommand;
window.RemoveEntityCommand = RemoveEntityCommand;
window.MoveEntityCommand = MoveEntityCommand;
window.CompositeCommand = CompositeCommand;
window.RotateEntityCommand = RotateEntityCommand;
window.ResizeEntityCommand = ResizeEntityCommand;
window.UpdateZoneCommand = UpdateZoneCommand;

class PlaceProductCommand extends Command {
    constructor(placement) {
        super();
        this.placement = placement; // { id, sku, slotId }
    }
    execute() {
        const state = StateStore.getState();
        const placements = [...(state.workspaceSettings.productPlacements || [])];
        if (!placements.some(p => p.id === this.placement.id)) {
            placements.push(this.placement);
        }
        StateStore.setState({ workspaceSettings: { productPlacements: placements } });
        window.AppController.isDirty = true;
        window.AppController.syncWESInventoryState();
        if (window.SceneBuilder) {
            window.SceneBuilder.updateProductMesh(this.placement.id, 'add');
        }
    }
    undo() {
        const state = StateStore.getState();
        const placements = (state.workspaceSettings.productPlacements || []).filter(p => p.id !== this.placement.id);
        StateStore.setState({ workspaceSettings: { productPlacements: placements } });
        window.AppController.isDirty = true;
        window.AppController.syncWESInventoryState();
        if (state.selection?.selectedEntityId === this.placement.id) {
            if (window.SelectionEngine) window.SelectionEngine.setSelection(null);
        }
        if (window.SceneBuilder) {
            window.SceneBuilder.updateProductMesh(this.placement.id, 'delete');
        }
    }
}

class MoveProductCommand extends Command {
    constructor(placementId, oldSlotId, newSlotId) {
        super();
        this.placementId = placementId;
        this.oldSlotId = oldSlotId;
        this.newSlotId = newSlotId;
    }
    execute() {
        const state = StateStore.getState();
        const placements = [...(state.workspaceSettings.productPlacements || [])];
        const p = placements.find(x => x.id === this.placementId);
        if (p) {
            p.slotId = this.newSlotId;
            StateStore.setState({ workspaceSettings: { productPlacements: placements } });
            window.AppController.isDirty = true;
            window.AppController.syncWESInventoryState();
            if (window.SceneBuilder) {
                window.SceneBuilder.updateProductMesh(this.placementId, 'move');
            }
        }
    }
    undo() {
        const state = StateStore.getState();
        const placements = [...(state.workspaceSettings.productPlacements || [])];
        const p = placements.find(x => x.id === this.placementId);
        if (p) {
            p.slotId = this.oldSlotId;
            StateStore.setState({ workspaceSettings: { productPlacements: placements } });
            window.AppController.isDirty = true;
            window.AppController.syncWESInventoryState();
            if (window.SceneBuilder) {
                window.SceneBuilder.updateProductMesh(this.placementId, 'move');
            }
        }
    }
}

class DeleteProductCommand extends Command {
    constructor(placement) {
        super();
        this.placement = placement; // cached placement object
    }
    execute() {
        const state = StateStore.getState();
        const placements = (state.workspaceSettings.productPlacements || []).filter(p => p.id !== this.placement.id);
        StateStore.setState({ workspaceSettings: { productPlacements: placements } });
        window.AppController.isDirty = true;
        window.AppController.syncWESInventoryState();
        if (state.selection?.selectedEntityId === this.placement.id) {
            if (window.SelectionEngine) window.SelectionEngine.setSelection(null);
        }
        if (window.SceneBuilder) {
            window.SceneBuilder.updateProductMesh(this.placement.id, 'delete');
        }
    }
    undo() {
        const state = StateStore.getState();
        const placements = [...(state.workspaceSettings.productPlacements || [])];
        if (!placements.some(p => p.id === this.placement.id)) {
            placements.push(this.placement);
        }
        StateStore.setState({ workspaceSettings: { productPlacements: placements } });
        window.AppController.isDirty = true;
        window.AppController.syncWESInventoryState();
        if (window.SceneBuilder) {
            window.SceneBuilder.updateProductMesh(this.placement.id, 'add');
        }
    }
}

window.PlaceProductCommand = PlaceProductCommand;
window.MoveProductCommand = MoveProductCommand;
window.DeleteProductCommand = DeleteProductCommand;
window.HistoryService = new HistoryServiceClass();
