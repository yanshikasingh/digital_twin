/**
 * engines/GeometryEngine.js
 *
 * Dedicated engine for polygon calculations, clearances, collision, and intersection checks.
 */
class GeometryEngine {
    /**
     * Check if a 2D point is inside a polygon.
     * @param {Vector2} point
     * @param {Vector2[]} vertices
     * @returns {boolean}
     */
    static isPointInPolygon(point, vertices) {
        const poly = new Polygon(vertices);
        return poly.containsPoint(point);
    }

    /**
     * Check if two bounding boxes intersect.
     * @param {BoundingBox} boxA
     * @param {BoundingBox} boxB
     * @returns {boolean}
     */
    static checkCollision(boxA, boxB) {
        return boxA.intersectsBox(boxB);
    }

    /**
     * Calculate Euclidean distance between two 2D points.
     */
    static distance2D(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * Calculate warehouse grid cell boundaries.
     * @param {number} length
     * @param {number} width
     * @returns {Polygon}
     */
    static getWarehouseBoundary(length, width) {
        return new Polygon([
            new Vector2(0, 0),
            new Vector2(length, 0),
            new Vector2(length, width),
            new Vector2(0, width)
        ]);
    }

    /**
     * Check if an entity is fully within the warehouse boundaries.
     * @param {BoundingBox} entityBox
     * @param {number} whLength
     * @param {number} whWidth
     * @returns {boolean}
     */
    static isWithinBoundaries(entityBox, whLength, whWidth) {
        return entityBox.min.x >= 0 && entityBox.max.x <= whLength &&
               entityBox.min.z >= 0 && entityBox.max.z <= whWidth;
    }

    /**
     * Get the 4 corners of an entity's 2D footprint.
     */
    static getCorners2D(ent) {
        if (!ent) return [];
        if (ent.geometry && ent.geometry.polygon && ent.geometry.polygon.length > 0) {
            return ent.geometry.polygon;
        }
        const cx = ent.transform.position.x;
        const cz = ent.transform.position.z;
        const theta = ent.transform.rotation ? ent.transform.rotation.y || 0 : 0;
        const halfL = (ent.geometry.length || 0) / 2;
        const halfW = (ent.geometry.width || 0) / 2;
        
        const localCorners = [
            { x: -halfL, z: -halfW },
            { x: halfL, z: -halfW },
            { x: halfL, z: halfW },
            { x: -halfL, z: halfW }
        ];
        
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);
        
        return localCorners.map(p => ({
            x: p.x * cosA - p.z * sinA + cx,
            z: p.x * sinA + p.z * cosA + cz
        }));
    }

    /**
     * Calculate distance from point P to line segment AB.
     */
    static distanceToSegment(px, pz, ax, az, bx, bz) {
        const abx = bx - ax;
        const abz = bz - az;
        const apx = px - ax;
        const apz = pz - az;
        
        const ab2 = abx * abx + abz * abz;
        if (ab2 === 0) return Math.sqrt(apx * apx + apz * apz);
        
        let t = (apx * abx + apz * abz) / ab2;
        t = Math.max(0, Math.min(1, t));
        
        const closestX = ax + t * abx;
        const closestZ = az + t * abz;
        
        const dx = px - closestX;
        const dz = pz - closestZ;
        return Math.sqrt(dx * dx + dz * dz);
    }

    /**
     * Calculate the minimum clearance distance between two 2D polygons.
     */
    static minDistanceBetweenPolygons(polyA, polyB) {
        if (!polyA || !polyB || polyA.length === 0 || polyB.length === 0) return 0;
        let minD = Infinity;
        
        // Check points of A against segments of B
        for (let i = 0; i < polyA.length; i++) {
            const p = polyA[i];
            for (let j = 0; j < polyB.length; j++) {
                const s1 = polyB[j];
                const s2 = polyB[(j + 1) % polyB.length];
                const d = GeometryEngine.distanceToSegment(p.x, p.z, s1.x, s1.z, s2.x, s2.z);
                if (d < minD) minD = d;
            }
        }
        
        // Check points of B against segments of A
        for (let i = 0; i < polyB.length; i++) {
            const p = polyB[i];
            for (let j = 0; j < polyA.length; j++) {
                const s1 = polyA[j];
                const s2 = polyA[(j + 1) % polyA.length];
                const d = GeometryEngine.distanceToSegment(p.x, p.z, s1.x, s1.z, s2.x, s2.z);
                if (d < minD) minD = d;
            }
        }
        
        return minD;
    }

    /**
     * Arrange products inside a slot using a grid-packer strategy.
     * @param {Object} slotGeom - Slot geometry: { length, width, height }
     * @param {Object[]} products - Array of product objects: each has { sku, color, category, shape_3d, width, height, depth }
     * @returns {Object[]} Computed local coordinate placements relative to slot base center.
     */
    static arrangeProductsInSlot(slotGeom, products) {
        if (!products || products.length === 0) return [];

        const L = slotGeom.length || 1.2; // Z size
        const W = slotGeom.width || 0.8;  // X size
        const H = slotGeom.height || 1.5; // Y size

        const placements = [];
        
        let currentX = -W / 2;
        let currentZ = -L / 2;
        let currentY = 0;
        
        let maxHInRow = 0;
        let maxWInRow = 0;

        products.forEach(p => {
            const pw = parseFloat(p.width) || 0.4;
            const ph = parseFloat(p.height) || 0.4;
            const pd = parseFloat(p.depth) || 0.4;

            // Check if it fits in Z direction
            if (currentZ + pd > L / 2 + 0.01) {
                // Wrap to next column along X
                currentZ = -L / 2;
                currentX += maxWInRow;
                maxWInRow = 0;
            }

            // Check if it fits in X direction
            if (currentX + pw > W / 2 + 0.01) {
                // Wrap to next level along Y
                currentX = -W / 2;
                currentZ = -L / 2;
                currentY += maxHInRow;
                maxHInRow = 0;
                maxWInRow = 0;
            }

            // Check if it fits within slot height
            if (currentY + ph <= H + 0.01) {
                placements.push({
                    id: p.id,
                    x: currentX + pw / 2,
                    y: currentY, // offset from slot shelf base
                    z: currentZ + pd / 2,
                    width: pw,
                    height: ph,
                    depth: pd,
                    sku: p.sku,
                    name: p.name || '',
                    color: p.color || '#eab308',
                    category: p.category || 'Cartons',
                    shape_3d: p.shape_3d || 'box'
                });

                currentZ += pd;
                if (ph > maxHInRow) maxHInRow = ph;
                if (pw > maxWInRow) maxWInRow = pw;
            }
        });

        return placements;
    }

    /**
     * Max number of products that fit inside a slot, derived from its geometry
     * and a conservative reference product size (smallest library template).
     * @param {Object} slotGeom - Slot geometry: { length, width, height }
     * @param {Object[]} [templates] - Product library templates with { width, height, depth }
     * @returns {number} Max fitting product count (>= 1)
     */
    static computeSlotCapacity(slotGeom, templates) {
        const L = slotGeom && slotGeom.length ? parseFloat(slotGeom.length) : 1.8;
        const W = slotGeom && slotGeom.width ? parseFloat(slotGeom.width) : 1.3;
        const H = slotGeom && slotGeom.height ? parseFloat(slotGeom.height) : 1.2;

        let refW = 0.5, refD = 0.5, refH = 0.5;
        if (templates && templates.length > 0) {
            refW = Math.min(...templates.map(t => parseFloat(t.width) || 0.5));
            refD = Math.min(...templates.map(t => parseFloat(t.depth) || 0.5));
            refH = Math.min(...templates.map(t => parseFloat(t.height) || 0.5));
        }
        refW = Math.max(0.1, refW);
        refD = Math.max(0.1, refD);
        refH = Math.max(0.1, refH);

        const EPS = 1e-9;
        const colsX = Math.max(1, Math.floor((W / refW) + EPS));
        const colsZ = Math.max(1, Math.floor((L / refD) + EPS));
        const levelsY = Math.max(1, Math.floor((H / refH) + EPS));
        return colsX * colsZ * levelsY;
    }
}

window.GeometryEngine = GeometryEngine;
