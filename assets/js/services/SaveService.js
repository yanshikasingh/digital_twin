/**
 * services/SaveService.js
 *
 * Manages automated or manual database save operations for the layout engine.
 */
class SaveServiceClass {
    constructor() {
        this.autosaveTimer = null;
        this.autosaveIntervalMs = 10000;
    }

    /**
     * Start the background autosave check loop.
     * @param {AppController} appController
     * @param {number} intervalMs
     */
    startAutosave(appController, intervalMs = 10000) {
        if (this.autosaveTimer) clearInterval(this.autosaveTimer);
        
        this.autosaveIntervalMs = intervalMs;

        this.autosaveTimer = setInterval(() => {
            if (!appController.isDirty || !appController.warehouseId) return;
            this.saveNow(appController);
        }, this.autosaveIntervalMs);
    }

    /**
     * Persist the current layout immediately (manual save).
     * @param {AppController} appController
     * @returns {Promise<boolean>} true on success
     */
    async saveNow(appController) {
        if (!appController || !appController.warehouseId) {
            if (window.Logger) {
                Logger.warn('[SaveService] No active warehouse to save.');
            }
            return false;
        }

        const indicator = document.getElementById('autosave-indicator');
        const indicatorText = document.getElementById('save-text');

        if (indicator) {
            indicator.className = 'save-indicator saving';
            indicatorText.textContent = 'Saving...';
        }

        const state = StateStore.getState();
        const entities = LayoutEngine.getEntities();

        // Prepare save payload
        const payload = {
            grid: state.grid,
            theme: state.theme,
            camera: state.camera,
            dimensions: state.dimensions,
            statistics: state.statistics,
            entities: entities,
            zones: state.zones || [],
            workflow: state.workflow || [],
            reservations: state.reservations || [],
            relationships: state.relationships || [],
            optimization: state.optimization || [],
            cameraBookmarks: state.cameraBookmarks || [],
            workspaceSettings: state.workspaceSettings,
            layers: state.layers || []
        };

        try {
            const res = await fetch(`api.php/v1/warehouses/${appController.warehouseId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();

            if (result.status === 'success') {
                appController.isDirty = false;
                localStorage.removeItem(`omnistock_warehouse_backup_${appController.warehouseId}`);
                if (indicator) {
                    indicator.className = 'save-indicator saved';
                    indicatorText.textContent = 'Saved';
                }
                if (window.Logger) {
                    Logger.info(`[SaveService] Layout saved (v${result.version || '?'}).`);
                }
                return true;
            }
            throw new Error(result.message || 'Save failed.');
        } catch (err) {
            if (window.Logger) {
                Logger.error('[SaveService] Save failed:', err);
            }
            if (indicator) {
                indicator.className = 'save-indicator saving';
                indicatorText.textContent = 'Save Error';
            }
            return false;
        }
    }

    stopAutosave() {
        if (this.autosaveTimer) {
            clearInterval(this.autosaveTimer);
            this.autosaveTimer = null;
        }
    }
}

window.SaveService = new SaveServiceClass();
