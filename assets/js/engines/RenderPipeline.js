/**
 * engines/RenderPipeline.js
 *
 * Manages WES rendering passes (Grid, Warehouse, Storage, Inventory, Vehicles, Workers, Equipment, Task Markers, Mission Paths, Traffic, Alerts, Selection, Debug).
 */
class RenderPipelineClass {
    constructor() {
        this.passes = new Map();
        this._initPasses();
    }

    _initPasses() {
        this.passes.set('grid', (scene) => this._renderGrid(scene));
        this.passes.set('warehouse', (scene) => this._renderWarehouse(scene));
        this.passes.set('storage', (scene) => this._renderStorage(scene));
        this.passes.set('inventory', (scene) => this._renderInventory(scene));
        this.passes.set('fleet', (scene) => this._renderVehicles(scene));
        this.passes.set('workers', (scene) => this._renderWorkers(scene));
        this.passes.set('iot_devices', (scene) => this._renderIoTDevices(scene));
        this.passes.set('predictions', (scene) => this._renderPredictions(scene));
        this.passes.set('optimization_paths', (scene) => this._renderOptimizationPaths(scene));
        this.passes.set('ghost_layout', (scene) => this._renderGhostLayout(scene));
        this.passes.set('risk_heatmaps', (scene) => this._renderRiskHeatmaps(scene));
        this.passes.set('confidence_overlay', (scene) => this._renderConfidenceOverlay(scene));
        this.passes.set('selection', (scene) => this._renderSelection(scene));
        this.passes.set('debug', (scene) => this._renderDebug(scene));
    }

    render(scene, camera, renderer) {
        if (!renderer || !scene || !camera) return;

        this.camera = camera;
        this.renderer = renderer;

        // Execute sequential pre-render passes
        this.executePass('grid', scene);
        this.executePass('warehouse', scene);
        this.executePass('storage', scene);
        this.executePass('inventory', scene);
        this.executePass('fleet', scene);
        this.executePass('workers', scene);
        this.executePass('iot_devices', scene);
        
        // Phase 7 AI Rendering Passes
        this.executePass('predictions', scene);
        this.executePass('optimization_paths', scene);
        this.executePass('ghost_layout', scene);
        this.executePass('risk_heatmaps', scene);
        this.executePass('confidence_overlay', scene);
        this.executePass('selection', scene);

        // Perform main WebGL render loop call
        renderer.render(scene, camera);

        // Execute post-render pass
        this.executePass('debug', scene);
    }

    executePass(passName, scene) {
        if (this.passes.has(passName)) {
            try {
                this.passes.get(passName)(scene);
            } catch (err) {
                Logger.error(`[RenderPipeline] Error in pass: ${passName}`, err);
            }
        }
    }

    _renderGrid(scene) {
        // Managed dynamically in SceneBuilder
    }

    _renderWarehouse(scene) {
        // Floor and walls geometry
    }

    _renderStorage(scene) {
        // Racks, shelves, and slots
    }

    _renderInventory(scene) {
        // Pallets and boxes
    }

    _renderVehicles(scene) {
        // Forklifts, AGVs, Reach Trucks
    }

    _renderWorkers(scene) {
        // Personnel walking paths
    }

    _renderIoTDevices(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.renderIoTDevices === 'function') {
            window.SceneBuilder.renderIoTDevices();
        }
    }

    _renderPredictions(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.renderPredictions === 'function') {
            window.SceneBuilder.renderPredictions();
        }
    }

    _renderOptimizationPaths(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.renderOptimizationPaths === 'function') {
            window.SceneBuilder.renderOptimizationPaths();
        }
    }

    _renderGhostLayout(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.renderGhostLayout === 'function') {
            window.SceneBuilder.renderGhostLayout();
        }
    }

    _renderRiskHeatmaps(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.renderRiskHeatmaps === 'function') {
            window.SceneBuilder.renderRiskHeatmaps();
        }
    }

    _renderConfidenceOverlay(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.renderConfidenceOverlay === 'function') {
            window.SceneBuilder.renderConfidenceOverlay();
        }
    }

    _renderSelection(scene) {
        if (window.SceneBuilder && typeof window.SceneBuilder.updateSelectionHighlight === 'function') {
            window.SceneBuilder.updateSelectionHighlight();
        }
    }

    _renderDebug(scene) {
        if (window.SceneBuilder && this.camera && this.renderer) {
            const canvas = this.renderer.domElement;
            if (typeof window.SceneBuilder.updateLabels === 'function') {
                window.SceneBuilder.updateLabels(this.camera, canvas.clientWidth, canvas.clientHeight);
            }
            if (typeof window.SceneBuilder.updateAmbientEffects === 'function') {
                window.SceneBuilder.updateAmbientEffects(0.16);
            }
            if (typeof window.SceneBuilder.updateDynamicLights === 'function') {
                window.SceneBuilder.updateDynamicLights();
            }
        }
    }
}

window.RenderPipeline = new RenderPipelineClass();
