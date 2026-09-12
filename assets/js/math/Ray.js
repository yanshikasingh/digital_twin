/**
 * math/Ray.js
 *
 * Custom Ray class for raycasting, selection, and boundary intersection testing.
 */
class Ray {
    constructor(origin = new Vector3(), direction = new Vector3(0, 0, -1)) {
        this.origin = origin;
        this.direction = direction.normalize();
    }

    set(origin, direction) {
        this.origin.copy(origin);
        this.direction.copy(direction).normalize();
        return this;
    }

    clone() {
        return new Ray(this.origin.clone(), this.direction.clone());
    }

    copy(ray) {
        this.origin.copy(ray.origin);
        this.direction.copy(ray.direction);
        return this;
    }

    /**
     * Compute intersection distance to a flat plane (y = height).
     * @param {number} height
     * @param {Vector3} target - Intersection point output
     * @returns {Vector3|null}
     */
    intersectHorizontalPlane(height, target = new Vector3()) {
        const denom = this.direction.y;
        if (Math.abs(denom) < 0.0001) {
            return null; // Parallel to plane
        }
        const t = (height - this.origin.y) / denom;
        if (t < 0) {
            return null; // Plane is behind the ray
        }
        return target.copy(this.origin).add(this.direction.clone().multiplyScalar(t));
    }
}

window.Ray = Ray;
