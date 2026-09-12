/**
 * math/BoundingBox.js
 *
 * Custom Bounding Box class for spatial bounds checks.
 */
class BoundingBox {
    constructor(min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity)) {
        this.min = min;
        this.max = max;
    }

    set(min, max) {
        this.min.copy(min);
        this.max.copy(max);
        return this;
    }

    clone() {
        return new BoundingBox(this.min.clone(), this.max.clone());
    }

    copy(box) {
        this.min.copy(box.min);
        this.max.copy(box.max);
        return this;
    }

    makeEmpty() {
        this.min.set(Infinity, Infinity, Infinity);
        this.max.set(-Infinity, -Infinity, -Infinity);
        return this;
    }

    isEmpty() {
        return (this.max.x < this.min.x) || (this.max.y < this.min.y) || (this.max.z < this.min.z);
    }

    getCenter(target = new Vector3()) {
        if (this.isEmpty()) {
            return target.set(0, 0, 0);
        }
        return target.copy(this.min).add(this.max).multiplyScalar(0.5);
    }

    getSize(target = new Vector3()) {
        if (this.isEmpty()) {
            return target.set(0, 0, 0);
        }
        return target.copy(this.max).sub(this.min);
    }

    containsPoint(point) {
        return point.x >= this.min.x && point.x <= this.max.x &&
               point.y >= this.min.y && point.y <= this.max.y &&
               point.z >= this.min.z && point.z <= this.max.z;
    }

    intersectsBox(box) {
        // checks for overlap along each axis
        return box.max.x >= this.min.x && box.min.x <= this.max.x &&
               box.max.y >= this.min.y && box.min.y <= this.max.y &&
               box.max.z >= this.min.z && box.min.z <= this.max.z;
    }

    setFromPoints(points) {
        this.makeEmpty();
        for (let i = 0, il = points.length; i < il; i++) {
            this.expandByPoint(points[i]);
        }
        return this;
    }

    expandByPoint(point) {
        this.min.x = Math.min(this.min.x, point.x);
        this.min.y = Math.min(this.min.y, point.y);
        this.min.z = Math.min(this.min.z, point.z);

        this.max.x = Math.max(this.max.x, point.x);
        this.max.y = Math.max(this.max.y, point.y);
        this.max.z = Math.max(this.max.z, point.z);
        return this;
    }
}

window.BoundingBox = BoundingBox;
