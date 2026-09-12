/**
 * core/StateStore.js
 *
 * Single source of truth for front-end application state.
 */
class StateStoreClass {
    constructor() {
        this.state = this._getInitialState();
    }

    /**
     * Define default properties.
     */
    _getInitialState() {
        return {
            manifest: {
                id: null,
                code: '',
                name: '',
                type: '',
                status: 'draft',
                createdAt: null,
                updatedAt: null
            },
            dimensions: {
                length: 0.0,
                width: 0.0,
                height: 0.0,
                unit: 'm',
                wallThickness: 0.3
            },
            grid: {
                size: 1.0,
                snap: true,
                visible: true
            },
            theme: 'dark', // 'dark', 'light', 'blueprint', 'high-contrast'
            camera: {
                mode: 'perspective', // 'perspective' or 'orthographic'
                angle: 'free'        // 'free', 'top', 'isometric'
            },
            selection: {
                selectedEntityId: null,
                selectedEntityIds: []
            },
            layers: [
                { id: 'structure', name: 'Warehouse Structure', visible: true, locked: false },
                { id: 'racks', name: 'Racks', visible: true, locked: false },
                { id: 'shelves', name: 'Shelves', visible: true, locked: false },
                { id: 'zones', name: 'Storage Areas', visible: true, locked: false },
                { id: 'gates', name: 'Gates', visible: true, locked: false },
                { id: 'labels', name: 'Labels', visible: true, locked: false },
                { id: 'grid', name: 'Grid', visible: true, locked: false }
            ],
            cameraBookmarks: [],
            workspaceSettings: {
                units: 'm', // 'm' or 'ft'
                backgroundColor: '#0c0f1d', // Premium dark background default
                productLibrary: [
                    { sku: 'PROD-CARTON', name: 'Standard Carton', category: 'Cartons', color: '#eab308', width: 0.6, height: 0.5, depth: 0.6, shape_3d: 'box' },
                    { sku: 'PROD-BOX', name: 'Small Box', category: 'Boxes', color: '#a855f7', width: 0.4, height: 0.4, depth: 0.4, shape_3d: 'box' },
                    { sku: 'PROD-BARREL', name: 'Chemical Barrel', category: 'Barrels', color: '#ef4444', width: 0.6, height: 0.9, depth: 0.6, shape_3d: 'cylinder' },
                    { sku: 'PROD-CONTAINER', name: 'Bulk Container', category: 'Containers', color: '#3b82f6', width: 1.2, height: 1.0, depth: 1.0, shape_3d: 'box' }
                ],
                productPlacements: []
            },
            statistics: {
                totalArea: 0.0,
                usableArea: 0.0,
                reservedArea: 0.0,
                totalVolume: 0.0,
                occupancyPercent: 0.0
            },
            heatmapType: 'none', // 'none', 'occupancy', 'category', 'density'
            labelLOD: 'mid', // 'far', 'mid', 'near', 'focus'
            lightingMode: 'normal', // 'normal', 'enhanced', 'spotlight', 'dimmed'
            legendVisible: true,
            minimapVisible: true,
            isDirty: false,
            isSaving: false,
            lastSavedAt: null
        };
    }

    /**
     * Retrieve a read-only deep clone of the current state.
     */
    getState() {
        return JSON.parse(JSON.stringify(this.state));
    }

    /**
     * Update state properties and dispatch appropriate events.
     * @param {Object} updates - Nested updates object.
     */
    setState(updates) {
        let changed = false;
        
        // Helper to recursively update state object
        const mergeDeep = (target, source) => {
            for (const key in source) {
                if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                    if (!target[key]) target[key] = {};
                    mergeDeep(target[key], source[key]);
                } else if (Array.isArray(source[key])) {
                    // Overwrite array structures directly
                    if (JSON.stringify(target[key]) !== JSON.stringify(source[key])) {
                        target[key] = [...source[key]];
                        changed = true;
                    }
                } else {
                    if (target[key] !== source[key]) {
                        target[key] = source[key];
                        changed = true;
                    }
                }
            }
        };

        mergeDeep(this.state, updates);

        if (changed) {
            if (window.Logger) {
                window.Logger.debug('[StateStore] State changed', this.state);
            }
            if (window.EventBus) {
                window.EventBus.publish('state:changed', this.getState());
            }
        }
    }

    /**
     * Reset store back to initial empty settings.
     */
    reset() {
        this.state = this._getInitialState();
        if (window.EventBus) {
            window.EventBus.publish('state:changed', this.getState());
        }
    }
}

// Attach singleton to window
window.StateStore = new StateStoreClass();
