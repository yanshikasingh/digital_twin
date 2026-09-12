/**
 * CameraController.js
 * Manages 3D Orbit Camera Navigation, Focus Animations, Dynamic Adaptive Zoom Out limits.
 * The maximum zoom-out distance dynamically and strictly depends on the size of the active warehouse:
 * - A compact warehouse limits zoom-out to avoid drifting into empty space.
 * - An expanded or mega warehouse proportionally increases the zoom-out boundary so the whole facility fits.
 */
export class CameraController {
    constructor(camera, domElement) {
        this.camera = camera;
        this.domElement = domElement;
        this.warehouseDims = { length: 38.0, width: 28.0, height: 8.5 };
        
        // Initial setup for OrbitControls
        if (typeof THREE !== 'undefined' && typeof THREE.OrbitControls === 'function') {
            this.controls = new THREE.OrbitControls(camera, domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            this.controls.maxPolarAngle = Math.PI / 2 - 0.01; // Prevent going below floor plane
        } else {
            this.controls = {
                target: new THREE.Vector3(0, 1.2, 0),
                update: () => {}
            };
        }
        
        this.defaultPosition = new THREE.Vector3(18, 14, 20);
        this.defaultTarget = new THREE.Vector3(0, 1.2, 0);

        // Rack inspection uses wider lens for close aisles
        this.defaultFov = camera?.fov || 32;
        this.focusFov = 55;

        // Auto-adapt camera zoom bounds whenever warehouse dimensions change
        window.addEventListener('warehouseDimensionsChanged', (e) => {
            if (e.detail && e.detail.dimensions) {
                this.adaptToWarehouseDimensions(e.detail.dimensions);
            }
        });

        // Initialize with stored or default warehouse dimensions
        this.loadStoredDimensions();
    }

    loadStoredDimensions() {
        try {
            const activeWh = localStorage.getItem('omnistock_active_warehouse');
            let code = 'WH-GEN-01';
            if (activeWh) {
                const parsed = JSON.parse(activeWh);
                if (parsed && parsed.code) code = parsed.code;
            }
            const storedDims = localStorage.getItem(`omnistock_dimensions_${code}`);
            if (storedDims) {
                const dims = JSON.parse(storedDims);
                this.adaptToWarehouseDimensions(dims);
                return;
            }
        } catch (e) {}

        this.adaptToWarehouseDimensions(this.warehouseDims);
    }

    /**
     * Dynamically calculates the max zoom-out limit strictly based on the warehouse's physical dimensions.
     * Formula: Max Distance = (Warehouse Floor Diagonal) * 2.15
     * This guarantees that the max zoom out perfectly frames the warehouse and its immediate perimeter,
     * without allowing the user to zoom out excessively far into the void.
     */
    adaptToWarehouseDimensions(dims) {
        if (!dims) return;
        const l = Math.max(10, parseFloat(dims.length) || 38.0);
        const w = Math.max(10, parseFloat(dims.width) || 28.0);
        const h = Math.max(3, parseFloat(dims.height) || 8.5);

        this.warehouseDims = { length: l, width: w, height: h };

        // Calculate 2D floor footprint diagonal and maximum span
        const floorDiagonal = Math.sqrt(l * l + w * w);
        const maxSpan = Math.max(l, w, h * 2.0);

        // Compute proportional maximum zoom-out distance based on warehouse size
        // e.g. 38x28m (diag ~47.2m) -> maxDist ~101m
        // e.g. 70x50m (diag ~86m)   -> maxDist ~185m
        // e.g. 150x100m (diag ~180m) -> maxDist ~387m
        const computedMaxDist = Math.max(45.0, Math.round(floorDiagonal * 2.15));
        const computedMinDist = Math.max(0.8, Math.min(2.5, h * 0.1));

        if (this.controls) {
            this.controls.minDistance = computedMinDist;
            this.controls.maxDistance = computedMaxDist;
            
            // If current camera is further than the new max distance, gently bring it into range
            if (this.camera && this.controls.target) {
                const currentDist = this.camera.position.distanceTo(this.controls.target);
                if (currentDist > computedMaxDist) {
                    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
                    this.camera.position.copy(this.controls.target).addScaledVector(dir, computedMaxDist * 0.95);
                }
            }
        }

        if (this.camera) {
            this.camera.far = Math.max(4000.0, computedMaxDist * 3.0);
            this.camera.updateProjectionMatrix();
        }
    }

    update() {
        if (this.controls) {
            this.controls.update();
        }
    }

    focusOn(targetPosition, distance = 13.0) {
        if (!targetPosition) return;
        this.setFov(this.defaultFov);
        this.controls.target.set(targetPosition.x, targetPosition.y, targetPosition.z);
        this.camera.position.set(
            targetPosition.x + distance * 0.7,
            targetPosition.y + distance * 0.6,
            targetPosition.z + distance * 0.7
        );
    }

    viewFrom(targetPosition, cameraPosition) {
        if (!targetPosition || !cameraPosition) return;
        this.setFov(this.focusFov);
        this.controls.target.set(targetPosition.x, targetPosition.y, targetPosition.z);
        this.camera.position.set(cameraPosition.x, cameraPosition.y, cameraPosition.z);
    }

    setFov(fov) {
        if (this.camera && this.camera.fov !== fov) {
            this.camera.fov = fov;
            this.camera.updateProjectionMatrix();
        }
    }

    /**
     * Zoom In with proportional speed scaling based on current distance to target.
     */
    zoomIn(delta = 4.0) {
        if (!this.camera || !this.controls) return;
        const currentDist = this.camera.position.distanceTo(this.controls.target);
        if (currentDist <= (this.controls.minDistance || 0.8) + 0.1) return;

        const speed = Math.max(1.2, currentDist * 0.18);
        const effectiveDelta = Math.min(speed, currentDist - (this.controls.minDistance || 0.8));

        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.camera.position.addScaledVector(dir, effectiveDelta);
    }

    /**
     * Zoom Out scaled proportionally to current warehouse bounds.
     * Prevents zooming past the warehouse's proportional maxDistance.
     */
    zoomOut(delta = 4.0) {
        if (!this.camera || !this.controls) return;
        const currentDist = this.camera.position.distanceTo(this.controls.target);
        const maxDist = this.controls.maxDistance || 100.0;

        if (currentDist >= maxDist - 0.5) {
            if (window.UIToast) {
                window.UIToast.showInfo(`Max zoom-out reached for facility size (${this.warehouseDims.length}m × ${this.warehouseDims.width}m). Extend warehouse area to zoom out further.`);
            }
            return;
        }

        const speed = Math.min(Math.max(delta, currentDist * 0.2), maxDist - currentDist);
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.camera.position.addScaledVector(dir, -speed);
    }

    /**
     * Smoothly frames the entire warehouse facility based on its exact live dimensions.
     */
    zoomToFit(paddingFactor = 1.25) {
        const l = this.warehouseDims?.length || 38.0;
        const w = this.warehouseDims?.width || 28.0;
        const h = this.warehouseDims?.height || 8.5;
        const diag = Math.sqrt(l * l + w * w);
        const dist = Math.min(diag * paddingFactor, (this.controls?.maxDistance || 120.0) * 0.95);

        this.setFov(this.defaultFov);
        this.controls.target.set(0, h * 0.2, 0);
        this.camera.position.set(dist * 0.7, Math.max(h * 2.0, dist * 0.55), dist * 0.75);
    }

    /**
     * High-altitude Bird's Eye / Aerial angled panoramic perspective bounded by warehouse extent.
     */
    zoomAerial() {
        const l = this.warehouseDims?.length || 38.0;
        const w = this.warehouseDims?.width || 28.0;
        const h = this.warehouseDims?.height || 8.5;
        const diag = Math.sqrt(l * l + w * w);
        const dist = Math.min(diag * 1.55, (this.controls?.maxDistance || 120.0) * 0.95);

        this.setFov(this.defaultFov);
        this.controls.target.set(0, 0, 0);
        this.camera.position.set(l * 0.2, dist * 0.85, dist * 0.8);
    }

    /**
     * Pure Top-Down Orthogonal Blueprint Plan View scaled to warehouse footprint.
     */
    zoomTopDown() {
        const l = this.warehouseDims?.length || 38.0;
        const w = this.warehouseDims?.width || 28.0;
        const diag = Math.sqrt(l * l + w * w);
        const altitude = Math.min(diag * 1.6, (this.controls?.maxDistance || 120.0) * 0.95);

        this.setFov(this.defaultFov);
        this.controls.target.set(0, 0, 0);
        this.camera.position.set(0.01, altitude, 0.01);
    }

    reset() {
        this.zoomToFit(1.2);
    }
}
