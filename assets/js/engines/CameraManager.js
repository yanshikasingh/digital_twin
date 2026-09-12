/**
 * engines/CameraManager.js
 *
 * Manages Perspective and Orthographic cameras, viewport scales, modes, and transitional animations.
 */
class CameraManagerClass {
    constructor() {
        this.camera = null;
        this.controls = null;
        this.currentMode = 'perspective'; // 'perspective' or 'orthographic'
        this.currentAngle = 'free';       // 'free', 'top', 'isometric'
        this.aspect = 1.0;
        this.animationFrameId = null;

        if (window.EventBus) {
            window.EventBus.subscribe('state:changed', (state) => {
                if (state.camera && (state.camera.mode !== this.currentMode || state.camera.angle !== this.currentAngle)) {
                    this.updateCameraConfig(state.camera.mode, state.camera.angle);
                }
            });
        }
    }

    cancelActiveAnimation() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    init(aspect, containerWidth, containerHeight) {
        this.aspect = aspect;
        this.containerWidth = containerWidth;
        this.containerHeight = containerHeight;
        this._createCameras();
    }

    configure(config) {
        if (!config) return;
        // Stash config in case cameras are not created yet, then apply.
        this.pendingConfig = config;
        this._applyConfig();
    }

    _applyConfig() {
        if (!this.pendingConfig) return;
        const config = this.pendingConfig;

        if (this.perspCamera && config.perspective) {
            this.perspCamera.fov = config.perspective.fov;
            this.perspCamera.near = config.perspective.near;
            this.perspCamera.far = config.perspective.far;
            const pos = config.perspective.defaultPosition;
            if (pos) {
                this.perspCamera.position.set(pos.x, pos.y, pos.z);
            }
            this.perspCamera.updateProjectionMatrix();
        }

        if (this.controls && config.perspective && config.perspective.defaultTarget) {
            const tar = config.perspective.defaultTarget;
            this.controls.target.set(tar.x, tar.y, tar.z);
            this.controls.update();
        }
    }

    _createCameras() {
        // Perspective Camera
        this.perspCamera = new THREE.PerspectiveCamera(45, this.aspect, 0.1, 1000);
        this.perspCamera.position.set(60, 80, 60);

        // Orthographic Camera
        const frustumSize = 100;
        this.orthoCamera = new THREE.OrthographicCamera(
            -frustumSize * this.aspect / 2,
            frustumSize * this.aspect / 2,
            frustumSize / 2,
            -frustumSize / 2,
            0.1,
            1000
        );
        this.orthoCamera.position.set(60, 80, 60);

        // Default set
        this.camera = this.perspCamera;

        // Apply any config stashed before camera creation
        this._applyConfig();
    }

    setControls(orbitControls) {
        this.controls = orbitControls;
        this.controls.addEventListener('change', () => {
            if (window.MinimapEngine && typeof window.MinimapEngine.draw === 'function') {
                window.MinimapEngine.draw();
            }
        });
        // Default target center
        this.controls.target.set(60, 0, 37.5);
        this.controls.update();

        // Apply defaultTarget now that controls exist
        this._applyConfig();
    }

    getActiveCamera() {
        return this.camera;
    }

    updateCameraConfig(mode, angle) {
        if (!this.camera || !this.controls) return;

        Logger.debug(`[CameraManager] Mode: ${mode}, Angle: ${angle}`);

        const oldTarget = this.controls.target.clone();

        if (mode !== this.currentMode) {
            this.currentMode = mode;
            if (mode === 'perspective') {
                this.perspCamera.position.copy(this.camera.position);
                this.camera = this.perspCamera;
            } else {
                this.orthoCamera.position.copy(this.camera.position);
                this.camera = this.orthoCamera;
            }
            this.controls.object = this.camera;
            this.controls.update();

            // Update interaction and selection raycasters camera reference
            if (window.SelectionEngine) {
                window.SelectionEngine.camera = this.camera;
            }
            if (window.InteractionEngine) {
                window.InteractionEngine.camera = this.camera;
            }

            if (window.EventBus) {
                window.EventBus.publish('camera:changed', this.camera);
            }
        }

        if (angle !== this.currentAngle) {
            this.currentAngle = angle;
            this.animateToAngle(angle, oldTarget);
        }
    }

    animateToAngle(angle, target) {
        let newPos = new THREE.Vector3();
        if (angle === 'top') {
            newPos.set(target.x, target.y + 100, target.z);
        } else if (angle === 'isometric') {
            newPos.set(target.x + 60, target.y + 60, target.z + 60);
        } else {
            return; // Free camera doesn't animate automatically
        }

        // Smoothly animate camera position using simple JS loop or direct offsets
        this._animatePosition(newPos, target);
    }

    _animatePosition(newPos, target) {
        this.cancelActiveAnimation();

        const duration = 600; // ms
        const startPos = this.camera.position.clone();
        const startTarget = this.controls.target.clone();
        const startTime = performance.now();

        const step = (now) => {
            const progress = Math.min((now - startTime) / duration, 1);
            // Ease in-out cubic
            const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;

            this.camera.position.lerpVectors(startPos, newPos, ease);
            this.controls.target.lerpVectors(startTarget, target, ease);
            this.controls.update();

            if (window.MinimapEngine && typeof window.MinimapEngine.draw === 'function') {
                window.MinimapEngine.draw();
            }

            if (progress < 1) {
                this.animationFrameId = requestAnimationFrame(step);
            } else {
                this.animationFrameId = null;
            }
        };

        this.animationFrameId = requestAnimationFrame(step);
    }

    handleResize(aspect, width, height) {
        this.aspect = aspect;
        this.containerWidth = width;
        this.containerHeight = height;

        if (this.perspCamera) {
            this.perspCamera.aspect = aspect;
            this.perspCamera.updateProjectionMatrix();
        }

        if (this.orthoCamera) {
            const frustumSize = 100;
            this.orthoCamera.left = -frustumSize * aspect / 2;
            this.orthoCamera.right = frustumSize * aspect / 2;
            this.orthoCamera.top = frustumSize / 2;
            this.orthoCamera.bottom = -frustumSize / 2;
            this.orthoCamera.updateProjectionMatrix();
        }
    }

    /**
     * Fit camera bounds to warehouse bounding-box dimensions.
     */
    fitToWarehouse(length, width, height) {
        if (length <= 0 || width <= 0) return;
        const target = new THREE.Vector3(length / 2, 0, width / 2);
        const position = new THREE.Vector3(length / 2, Math.max(length, width) * 1.0, width * 1.2);
        this._animatePosition(position, target);
        Logger.debug(`[CameraManager] Fitted camera viewport bounds: Centered at (${target.x}, ${target.z})`);
    }

    /**
     * Focus smoothly on a specific rack entity.
     */
    focusOnRack(entity) {
        if (!entity || !this.controls) return;
        const target = new THREE.Vector3(
            entity.transform.position.x,
            entity.geometry.height / 2,
            entity.transform.position.z
        );
        // Position camera offset from target
        const offsetDist = Math.max(entity.geometry.length, entity.geometry.height) * 1.5;
        const position = new THREE.Vector3(
            target.x + offsetDist,
            target.y + offsetDist * 0.8,
            target.z + offsetDist
        );
        this._animatePosition(position, target);
    }

    /**
     * Restore camera to show the full warehouse layout.
     */
    resetFocusView() {
        if (!window.StateStore || !this.controls) return;
        const state = window.StateStore.getState();
        const { length, width } = state.dimensions;
        if (length <= 0 || width <= 0) return;

        const target = new THREE.Vector3(length / 2, 0, width / 2);
        const position = new THREE.Vector3(
            length / 2,
            Math.max(length, width) * 1.0,
            width * 1.2
        );
        this._animatePosition(position, target);
    }

    /**
     * Smoothly zoom the camera closer toward the current orbit target.
     */
    zoomIn(factor = 0.7) {
        if (!this.camera || !this.controls) return;
        const target = this.controls.target;
        const current = this.camera.position.clone();
        const direction = target.clone().sub(current);
        const distance = direction.length();
        if (distance < 1.0) return;
        const newPos = current.clone().add(direction.clone().multiplyScalar(1.0 - factor));
        this._animatePosition(newPos, target);
    }

    /**
     * Smoothly zoom the camera farther away from the current orbit target.
     */
    zoomOut(factor = 1.4) {
        if (!this.camera || !this.controls) return;
        const target = this.controls.target;
        const current = this.camera.position.clone();
        const direction = current.clone().sub(target);
        const distance = direction.length();
        if (distance > 500) return;
        const newPos = current.clone().add(direction.clone().multiplyScalar(factor - 1.0));
        this._animatePosition(newPos, target);
    }
}

window.CameraManager = new CameraManagerClass();
