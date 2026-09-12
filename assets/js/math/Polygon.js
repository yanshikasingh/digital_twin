/**
 * math/Polygon.js
 *
 * Custom 2D Polygon helper for footprint bounds checks and overlaps.
 */
class Polygon {
    /**
     * @param {Vector2[]} points - Array of 2D vertices in order.
     */
    constructor(points = []) {
        this.points = points;
    }

    clone() {
        return new Polygon(this.points.map(p => p.clone()));
    }

    getArea() {
        let area = 0;
        const j = this.points.length - 1;
        
        for (let i = 0; i < this.points.length; i++) {
            const p1 = this.points[i];
            const p2 = this.points[(i + 1) % this.points.length];
            area += (p1.x + p2.x) * (p1.y - p2.y);
        }
        return Math.abs(area / 2);
    }

    /**
     * Ray-casting point-in-polygon algorithm.
     * @param {Vector2} point
     * @returns {boolean}
     */
    containsPoint(point) {
        let inside = false;
        const x = point.x, y = point.y;
        
        for (let i = 0, j = this.points.length - 1; i < this.points.length; j = i++) {
            const xi = this.points[i].x, yi = this.points[i].y;
            const xj = this.points[j].x, yj = this.points[j].y;
            
            const intersect = ((yi > y) !== (yj > y))
                && (x < (xj - xi) * (y - yi) / (yj - yi || 1) + xi);
            if (intersect) inside = !inside;
        }
        
        return inside;
    }

    /**
     * Test intersection with another Polygon using basic bounding-box check
     * followed by line segment intersection testing.
     * @param {Polygon} polygon
     * @returns {boolean}
     */
    intersectsPolygon(polygon) {
        // First check if any vertex of poly A is inside poly B
        for (let i = 0; i < this.points.length; i++) {
            if (polygon.containsPoint(this.points[i])) return true;
        }
        // Check if any vertex of poly B is inside poly A
        for (let i = 0; i < polygon.points.length; i++) {
            if (this.containsPoint(polygon.points[i])) return true;
        }

        // Check segment intersections
        for (let i = 0; i < this.points.length; i++) {
            const a1 = this.points[i];
            const a2 = this.points[(i + 1) % this.points.length];

            for (let j = 0; j < polygon.points.length; j++) {
                const b1 = polygon.points[j];
                const b2 = polygon.points[(j + 1) % polygon.points.length];

                if (Polygon.lineSegmentsIntersect(a1, a2, b1, b2)) {
                    return true;
                }
            }
        }

        return false;
    }

    static lineSegmentsIntersect(p0, p1, p2, p3) {
        const s1_x = p1.x - p0.x;
        const s1_y = p1.y - p0.y;
        const s2_x = p3.x - p2.x;
        const s2_y = p3.y - p2.y;

        const s = (-s1_y * (p0.x - p2.x) + s1_x * (p0.y - p2.y)) / (-s2_x * s1_y + s1_x * s2_y || 1);
        const t = ( s2_x * (p0.y - p2.y) - s2_y * (p0.x - p2.x)) / (-s2_x * s1_y + s1_x * s2_y || 1);

        return (s >= 0 && s <= 1 && t >= 0 && t <= 1);
    }
}

window.Polygon = Polygon;
