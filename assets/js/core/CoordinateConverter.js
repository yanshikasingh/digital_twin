/**
 * core/CoordinateConverter.js
 *
 * Handles coordinates conversions between Screen Pixels, World Space, and local grid metrics (Meters).
 */
class CoordinateConverter {
    /**
     * Map screen coordinate offsets to normalized device coordinates (NDC).
     * @param {number} clientX
     * @param {number} clientY
     * @param {HTMLElement} domElement
     * @returns {Vector2}
     */
    static screenToNDC(clientX, clientY, domElement) {
        const rect = domElement.getBoundingClientRect();
        const x = ((clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((clientY - rect.top) / rect.height) * 2 + 1;
        return new Vector2(x, y);
    }

    /**
     * Convert meter metrics to custom visual scaling factor if needed.
     * By default, Phase 1 keeps a 1:1 scaling relationship (1 unit = 1 meter).
     */
    static metersToUnits(meters) {
        return meters;
    }

    static unitsToMeters(units) {
        return units;
    }

    /**
     * Snap a world meter coordinate to grid increments.
     * @param {number} val
     * @param {number} gridSize
     * @returns {number}
     */
    static snapToGrid(val, gridSize) {
        return Math.round(val / gridSize) * gridSize;
    }
}

window.CoordinateConverter = CoordinateConverter;
