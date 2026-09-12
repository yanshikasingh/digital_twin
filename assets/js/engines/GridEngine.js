/**
 * engines/GridEngine.js
 *
 * Handles logical grids coordinates, snap calculations, and coordinates labeling.
 */
class GridEngineClass {
    constructor() {
        this.size = 1.0;
        this.snap = true;
        this.visible = true;
        this.snapDistance = 0.5;

        if (window.EventBus) {
            window.EventBus.subscribe('state:changed', (state) => {
                if (state.grid) {
                    this.size = state.grid.size || 1.0;
                    this.snap = state.grid.snap !== undefined ? state.grid.snap : true;
                    this.visible = state.grid.visible !== undefined ? state.grid.visible : true;
                    this.snapDistance = state.grid.snapDistance || 0.5;
                }
            });
        }
    }

    /**
     * Snap a 3D Vector coordinates to grid steps.
     * @param {Vector3} position
     * @returns {Vector3}
     */
    snapVector(position) {
        if (!this.snap) return position.clone();
        
        return new Vector3(
            CoordinateConverter.snapToGrid(position.x, this.snapDistance),
            position.y, // Leave altitude/vertical coordinates unaltered
            CoordinateConverter.snapToGrid(position.z, this.snapDistance)
        );
    }

    /**
     * Check snap offset.
     */
    snapValue(val) {
        if (!this.snap) return val;
        return CoordinateConverter.snapToGrid(val, this.snapDistance);
    }
}

window.GridEngine = new GridEngineClass();
