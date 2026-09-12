/**
 * engines/PhysicsEngine.js
 *
 * Core physics simulation controller for the OmniStock Digital Twin.
 * Manages a Cannon-ES physics world, rigid body lifecycle, fixed-timestep
 * accumulation, Three.js mesh synchronisation, and quality/enable toggling.
 *
 * Architecture:
 *   Existing simulation logic  →  decides WHERE entities go
 *   PhysicsEngine              →  decides HOW they physically get there
 *
 * This engine is ADDITIVE.  When disabled, the legacy
 * MovementSimulationEngine continues operating unchanged.
 */
class PhysicsEngineClass {

    constructor() {
        // ── State ──────────────────────────────────────────────────
        this.world = null;                   // CANNON.World (created in init)
        this.enabled = false;                // physics off by default
        this.initialized = false;
        this.quality = 'medium';             // low | medium | high

        // ── Registries ─────────────────────────────────────────────
        this.bodies = new Map();             // entityId → CANNON.Body
        this.meshMap = new Map();            // entityId → THREE.Mesh reference
        this.bodyMeta = new Map();           // entityId → { type, material, sleeping }

        // ── Materials ──────────────────────────────────────────────
        this.materials = {};                 // name → CANNON.Material
        this.contactMaterials = [];          // CANNON.ContactMaterial[]

        // ── Fixed-timestep accumulator ─────────────────────────────
        this._accumulator = 0;
        this._lastTime = 0;
        this._fixedDt = 1 / 60;        // effective physics tick (from quality preset)

        // ── Stats ──────────────────────────────────────────────────
        this._stats = {
            bodies: 0,
            dynamic: 0,
            staticBodies: 0,
            sleeping: 0,
            contacts: 0,
            collisions: 0,
            stepTimeMs: 0,
            physicsHz: 0
        };
    }

    // ================================================================
    //  LIFECYCLE
    // ================================================================

    /**
     * Initialise the physics world.  Must be called AFTER Cannon-ES is
     * available (awaits window.CANNON_READY).
     *
     * If Cannon-ES failed to load or any error occurs, physics is disabled
     * gracefully and the legacy movement system continues.
     */
    async init() {
        try {
            // Wait for the ESM module to finish loading
            if (window.CANNON_READY) {
                await window.CANNON_READY;
            }

            if (typeof CANNON === 'undefined') {
                throw new Error('CANNON global not found — Cannon-ES did not load.');
            }

            const cfg = window.PhysicsConfig;
            if (!cfg) {
                throw new Error('PhysicsConfig not loaded.');
            }

            // ── Create world ───────────────────────────────────────
            this.world = new CANNON.World({
                gravity: new CANNON.Vec3(cfg.gravity.x, cfg.gravity.y, cfg.gravity.z)
            });

            // Apply quality preset
            this._applyQuality(this.quality);

            // ── Create physics materials ───────────────────────────
            this._createMaterials(cfg);

            // ── Ground plane (static floor) ────────────────────────
            this._createFloor();

            // ── Collision listeners ────────────────────────────────
            this._bindCollisionEvents();

            this.initialized = true;
            this.enabled = false; // user must explicitly turn on

            if (window.Logger) {
                Logger.info('[PhysicsEngine] Initialised successfully. Physics is OFF by default.');
            }
            if (window.EventBus) {
                EventBus.publish('physics:initialized');
            }

        } catch (err) {
            // ── Failure safety ─────────────────────────────────────
            this.initialized = false;
            this.enabled = false;
            if (window.Logger) {
                Logger.error('[PhysicsEngine] Init failed — falling back to legacy movement.', err);
            }
            console.error('[PhysicsEngine] Init failed:', err);
        }
    }

    /**
     * Clear all bodies, recreate the world.
     * Called during full scene rebuilds.
     */
    reset() {
        if (!this.initialized || !this.world) return;

        // Remove all bodies
        const bodiesToRemove = [...this.world.bodies];
        bodiesToRemove.forEach(b => this.world.removeBody(b));

        this.bodies.clear();
        this.meshMap.clear();
        this.bodyMeta.clear();
        this._accumulator = 0;

        // Recreate floor
        this._createFloor();

        this._updateStats();

        if (window.Logger) {
            Logger.info('[PhysicsEngine] World reset.');
        }
    }

    /**
     * Full cleanup — call when the physics system is being torn down.
     */
    dispose() {
        this.enabled = false;

        if (this.world) {
            const bodiesToRemove = [...this.world.bodies];
            bodiesToRemove.forEach(b => this.world.removeBody(b));
        }

        this.bodies.clear();
        this.meshMap.clear();
        this.bodyMeta.clear();
        this.world = null;
        this.initialized = false;
        this._accumulator = 0;

        if (window.Logger) {
            Logger.info('[PhysicsEngine] Disposed.');
        }
    }

    // ================================================================
    //  ENABLE / DISABLE / QUALITY
    // ================================================================

    /** @returns {boolean} */
    isEnabled() {
        return this.enabled && this.initialized;
    }

    /**
     * Toggle physics on/off.
     * When disabled, authority returns to MovementSimulationEngine.
     */
    setEnabled(flag) {
        if (!this.initialized && flag) {
            if (window.Logger) {
                Logger.warn('[PhysicsEngine] Cannot enable — not initialised.');
            }
            return;
        }
        this.enabled = !!flag;
        this._accumulator = 0; // reset accumulator on toggle

        if (window.Logger) {
            Logger.info(`[PhysicsEngine] Physics ${this.enabled ? 'ENABLED' : 'DISABLED'}.`);
        }
        if (window.EventBus) {
            EventBus.publish('physics:toggled', { enabled: this.enabled });
        }
    }

    /**
     * Set simulation quality preset.
     * @param {'low'|'medium'|'high'} level
     */
    setQuality(level) {
        const cfg = window.PhysicsConfig;
        if (!cfg || !cfg.quality[level]) return;

        this.quality = level;
        this._applyQuality(level);

        if (window.Logger) {
            Logger.info(`[PhysicsEngine] Quality set to: ${level}`);
        }
    }

    // ================================================================
    //  UPDATE (called from render loop)
    // ================================================================

    /**
     * Advance the physics world using a fixed-timestep accumulator.
     *
     * @param {number} frameDelta — seconds since last render frame
     */
    update(frameDelta) {
        if (!this.enabled || !this.world) return;

        const cfg = window.PhysicsConfig;
        const FIXED_DT = this._fixedDt || (cfg ? cfg.fixedTimestep : 1 / 60);
        const MAX_FRAME = cfg ? cfg.maxFrameDelta : 0.1;
        const MAX_SUBSTEPS = cfg ? cfg.maxSubSteps : 3;

        // Cap delta to prevent spiral of death after browser tab freeze
        const dt = Math.min(frameDelta, MAX_FRAME);
        this._accumulator += dt;

        const stepStart = performance.now();
        let steps = 0;

        while (this._accumulator >= FIXED_DT && steps < MAX_SUBSTEPS) {
            this.world.step(FIXED_DT);
            this._accumulator -= FIXED_DT;
            steps++;
        }

        // If still overflowing, drain remainder to prevent permanent lag
        if (this._accumulator > FIXED_DT) {
            this._accumulator = 0;
        }

        const stepEnd = performance.now();
        this._stats.stepTimeMs = stepEnd - stepStart;
        this._stats.physicsHz = steps > 0 ? Math.round(1 / FIXED_DT) : 0;

        // Sync physics body positions → Three.js meshes
        this.syncToScene();

        // Update conveyor belt velocity transfers to touching dynamic product bodies
        if (window.ConveyorPhysicsController) {
            window.ConveyorPhysicsController.updateConveyors();
        }

        this._updateStats();

        if (window.EventBus) {
            EventBus.publish('physics:step', {
                steps,
                dt: FIXED_DT,
                stepTimeMs: this._stats.stepTimeMs
            });
        }
    }

    // ================================================================
    //  BODY CREATION
    // ================================================================

    /**
     * Create a static body (mass = 0). For racks, walls, shelves, docks, etc.
     * @param {string} id — unique entity ID
     * @param {CANNON.Shape} shape
     * @param {Object} position — { x, y, z }
     * @param {Object} [quaternion] — { x, y, z, w }
     * @param {string} [materialName] — key in PhysicsConfig.materials
     * @returns {CANNON.Body|null}
     */
    createStaticBody(id, shape, position, quaternion, materialName) {
        if (!this.world || this.bodies.has(id)) return null;

        const body = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.STATIC,
            shape: shape,
            position: new CANNON.Vec3(position.x || 0, position.y || 0, position.z || 0),
            material: this.materials[materialName] || this.materials.concrete || null
        });

        if (quaternion) {
            body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
        }

        body.entityId = id;
        this.world.addBody(body);
        this.bodies.set(id, body);
        this.bodyMeta.set(id, { type: 'static', materialName, sleeping: false });

        if (window.EventBus) {
            EventBus.publish('physics:body-created', { id, bodyType: 'static' });
        }
        return body;
    }

    /**
     * Create a dynamic body (has mass, responds to forces).
     * For vehicles, products, pallets.
     * @param {string} id
     * @param {CANNON.Shape} shape
     * @param {number} mass — kg
     * @param {Object} position — { x, y, z }
     * @param {Object} [quaternion]
     * @param {string} [materialName]
     * @param {Object} [options] — { allowSleep, linearDamping, angularDamping }
     * @returns {CANNON.Body|null}
     */
    createDynamicBody(id, shape, mass, position, quaternion, materialName, options = {}) {
        if (!this.world || this.bodies.has(id)) return null;

        // ── Dynamic-body capacity guard ─────────────────────────────
        // Enforces the per-quality maxDynamicBodies budget using the
        // priority list from PhysicsConfig (vehicles always kept first).
        if (!this._canCreateDynamicBody(options.type)) return null;

        const qualityCfg = window.PhysicsConfig?.quality[this.quality] || {};

        const body = new CANNON.Body({
            mass: mass,
            type: CANNON.Body.DYNAMIC,
            shape: shape,
            position: new CANNON.Vec3(position.x || 0, position.y || 0, position.z || 0),
            material: this.materials[materialName] || this.materials.rubber || null,
            allowSleep: options.allowSleep !== undefined ? options.allowSleep : (qualityCfg.enableSleeping || true),
            sleepSpeedLimit: qualityCfg.sleepSpeedLimit || 0.05,
            sleepTimeLimit: qualityCfg.sleepTimeLimit || 0.5,
            linearDamping: options.linearDamping !== undefined ? options.linearDamping : 0.3,
            angularDamping: options.angularDamping !== undefined ? options.angularDamping : 0.5
        });

        if (quaternion) {
            body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
        }

        body.entityId = id;
        this.world.addBody(body);
        this.bodies.set(id, body);
        this.bodyMeta.set(id, { type: 'dynamic', materialName, sleeping: false });

        // Listen for sleep/wake events on this body
        body.addEventListener('sleep', () => {
            const meta = this.bodyMeta.get(id);
            if (meta) meta.sleeping = true;
            // Sync mesh to the resting pose once, since syncToScene skips sleeping bodies
            const mesh = this.meshMap.get(id);
            if (mesh) {
                mesh.position.set(body.position.x, body.position.y, body.position.z);
                mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
            }
            if (window.EventBus) {
                EventBus.publish('physics:resting', { id });
            }
        });
        body.addEventListener('wakeup', () => {
            const meta = this.bodyMeta.get(id);
            if (meta) meta.sleeping = false;
            if (window.EventBus) {
                EventBus.publish('physics:wakeup', { id });
            }
        });

        if (window.EventBus) {
            EventBus.publish('physics:body-created', { id, bodyType: 'dynamic', mass });
        }
        return body;
    }

    /**
     * Create a kinematic body (controlled externally, but affects dynamic bodies).
     * For conveyors, workers.
     * @param {string} id
     * @param {CANNON.Shape} shape
     * @param {Object} position
     * @param {Object} [quaternion]
     * @param {string} [materialName]
     * @returns {CANNON.Body|null}
     */
    createKinematicBody(id, shape, position, quaternion, materialName) {
        if (!this.world || this.bodies.has(id)) return null;

        const body = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.KINEMATIC,
            shape: shape,
            position: new CANNON.Vec3(position.x || 0, position.y || 0, position.z || 0),
            material: this.materials[materialName] || this.materials.metal || null
        });

        if (quaternion) {
            body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
        }

        body.entityId = id;
        this.world.addBody(body);
        this.bodies.set(id, body);
        this.bodyMeta.set(id, { type: 'kinematic', materialName, sleeping: false });

        if (window.EventBus) {
            EventBus.publish('physics:body-created', { id, bodyType: 'kinematic' });
        }
        return body;
    }

    // ================================================================
    //  BODY REMOVAL
    // ================================================================

    /**
     * Set explicit position and/or quaternion for a physics body.
     * @param {string} id
     * @param {Object} [position] - { x, y, z }
     * @param {Object} [quaternion] - { x, y, z, w }
     */
    setTransform(id, position, quaternion) {
        const body = this.bodies.get(id);
        if (!body) return;
        if (position) {
            body.position.set(position.x || 0, position.y || 0, position.z || 0);
        }
        if (quaternion) {
            body.quaternion.set(quaternion.x || 0, quaternion.y || 0, quaternion.z || 0, quaternion.w !== undefined ? quaternion.w : 1);
        }
        if (body.type === CANNON.Body.DYNAMIC) {
            body.wakeUp();
        }
    }

    /**
     * Remove a body by entity ID. Cleans up all registries.
     * @param {string} id
     */
    removeBody(id) {
        const body = this.bodies.get(id);
        if (body && this.world) {
            this.world.removeBody(body);
        }
        this.bodies.delete(id);
        this.meshMap.delete(id);
        this.bodyMeta.delete(id);

        if (window.EventBus) {
            EventBus.publish('physics:body-removed', { id });
        }
    }

    // ================================================================
    //  FORCE / IMPULSE / VELOCITY
    // ================================================================

    /**
     * Apply a continuous force (N) at the body's center of mass.
     * @param {string} id
     * @param {Object} force — { x, y, z }
     */
    applyForce(id, force) {
        const body = this.bodies.get(id);
        if (!body) return;
        body.applyForce(new CANNON.Vec3(force.x, force.y, force.z));
    }

    /**
     * Apply an instantaneous impulse (kg·m/s).
     * @param {string} id
     * @param {Object} impulse — { x, y, z }
     */
    applyImpulse(id, impulse) {
        const body = this.bodies.get(id);
        if (!body) return;
        body.applyImpulse(new CANNON.Vec3(impulse.x, impulse.y, impulse.z));
    }

    /**
     * Set the linear velocity directly.
     * @param {string} id
     * @param {Object} velocity — { x, y, z }
     */
    setVelocity(id, velocity) {
        const body = this.bodies.get(id);
        if (!body) return;
        body.velocity.set(velocity.x || 0, velocity.y || 0, velocity.z || 0);
    }

    /**
     * Retrieve a body by entity ID.
     * @param {string} id
     * @returns {CANNON.Body|undefined}
     */
    getBody(id) {
        return this.bodies.get(id);
    }

    /**
     * Register a Three.js mesh for automatic position synchronisation.
     * @param {string} id — entity ID matching a physics body
     * @param {THREE.Mesh} mesh
     */
    registerMesh(id, mesh) {
        this.meshMap.set(id, mesh);
    }

    // ================================================================
    //  SCENE SYNCHRONISATION
    // ================================================================

    /**
     * Copy physics body transforms → Three.js meshes.
     * Only dynamic and kinematic bodies are synced (statics never move).
     */
    syncToScene() {
        for (const [id, body] of this.bodies.entries()) {
            // Only sync bodies that move
            const meta = this.bodyMeta.get(id);
            if (!meta || meta.type === 'static') continue;

            // Skip sleeping bodies (no change)
            if (meta.sleeping && meta.type === 'dynamic') continue;

            const mesh = this.meshMap.get(id);
            if (!mesh) continue;

            mesh.position.set(body.position.x, body.position.y, body.position.z);
            mesh.quaternion.set(
                body.quaternion.x,
                body.quaternion.y,
                body.quaternion.z,
                body.quaternion.w
            );
        }
    }

    // ================================================================
    //  STATS
    // ================================================================

    /**
     * @returns {Object} Current physics diagnostics.
     */
    getStats() {
        return { ...this._stats };
    }

    // ================================================================
    //  INTERNAL HELPERS
    // ================================================================

    /** Apply a quality preset from PhysicsConfig. */
    _applyQuality(level) {
        const cfg = window.PhysicsConfig;
        if (!cfg || !cfg.quality[level] || !this.world) return;

        const q = cfg.quality[level];
        this.world.solver.iterations = q.solverIterations;
        this.world.allowSleep = q.enableSleeping;
        this._fixedDt = 1 / (q.physicsHz || 60);
    }

    /**
     * Enforce the dynamic-body budget for the current quality preset.
     * Priority (from PhysicsConfig.dynamicBodyPriority):
     *   1. Vehicles (rank 0) always get bodies.
     *   2. Over budget — refuse new bodies for lower-priority types
     *      (workers near ops / moving / settled products). Operational
     *      bodies already in the world are never removed here.
     * @param {string} [type] — body type ('vehicle', 'product', 'pallet', …)
     * @returns {boolean}
     */
    _canCreateDynamicBody(type) {
        const qualityCfg = window.PhysicsConfig?.quality[this.quality] || {};
        const max = typeof qualityCfg.maxDynamicBodies === 'number' ? qualityCfg.maxDynamicBodies : 150;

        // Count current dynamic bodies live (stats may be stale before first step)
        let dynamicCount = 0;
        for (const meta of this.bodyMeta.values()) {
            if (meta.type === 'dynamic') dynamicCount++;
        }
        if (dynamicCount < max) return true;

        // Over budget — allow vehicles (priority rank 0) unconditionally
        const priority = window.PhysicsConfig?.dynamicBodyPriority || [];
        if (type === 'vehicle' || priority.indexOf(type) === 0) return true;

        if (window.Logger) {
            Logger.warn(`[PhysicsEngine] Dynamic-body capacity reached (${max}). Skipping body creation for "${type || 'unknown'}".`);
        }
        return false;
    }

    /** Create all CANNON.Material instances and contact pairs. */
    _createMaterials(cfg) {
        if (!cfg.materials) return;

        // Create individual materials
        for (const [name, props] of Object.entries(cfg.materials)) {
            this.materials[name] = new CANNON.Material({
                name: name,
                friction: props.friction,
                restitution: props.restitution
            });
        }

        // Create contact material pairs between all combinations
        const names = Object.keys(this.materials);
        for (let i = 0; i < names.length; i++) {
            for (let j = i; j < names.length; j++) {
                const matA = this.materials[names[i]];
                const matB = this.materials[names[j]];
                const propsA = cfg.materials[names[i]];
                const propsB = cfg.materials[names[j]];

                const cm = new CANNON.ContactMaterial(matA, matB, {
                    friction: (propsA.friction + propsB.friction) / 2,
                    restitution: Math.min(propsA.restitution, propsB.restitution)
                });
                this.world.addContactMaterial(cm);
                this.contactMaterials.push(cm);
            }
        }
    }

    /** Create the static ground plane (y = 0). */
    _createFloor() {
        if (!this.world) return;

        const floorShape = new CANNON.Plane();
        const floorBody = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.STATIC,
            shape: floorShape,
            material: this.materials.concrete || null
        });

        // Rotate plane so it faces upward (Cannon planes face +Z by default)
        floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
        floorBody.entityId = '__floor__';

        this.world.addBody(floorBody);
        this.bodies.set('__floor__', floorBody);
        this.bodyMeta.set('__floor__', { type: 'static', materialName: 'concrete', sleeping: false });
    }

    /** Bind world-level collision events → EventBus. */
    _bindCollisionEvents() {
        if (!this.world) return;

        this.world.addEventListener('beginContact', (event) => {
            const bodyA = event.bodyA;
            const bodyB = event.bodyB;
            const idA = bodyA.entityId || 'unknown';
            const idB = bodyB.entityId || 'unknown';

            this._stats.collisions++;

            if (window.EventBus) {
                EventBus.publish('physics:collision-start', {
                    entityA: idA,
                    entityB: idB,
                    bodyA: bodyA,
                    bodyB: bodyB
                });
            }
        });

        this.world.addEventListener('endContact', (event) => {
            const bodyA = event.bodyA;
            const bodyB = event.bodyB;
            const idA = bodyA.entityId || 'unknown';
            const idB = bodyB.entityId || 'unknown';

            if (window.EventBus) {
                EventBus.publish('physics:collision-end', {
                    entityA: idA,
                    entityB: idB
                });
            }
        });
    }

    /** Update internal stats counters. */
    _updateStats() {
        if (!this.world) return;

        let dynamicCount = 0;
        let staticCount = 0;
        let sleepingCount = 0;

        for (const [id, meta] of this.bodyMeta.entries()) {
            if (meta.type === 'dynamic') {
                dynamicCount++;
                if (meta.sleeping) sleepingCount++;
            } else {
                staticCount++;
            }
        }

        this._stats.bodies = this.bodies.size;
        this._stats.dynamic = dynamicCount;
        this._stats.staticBodies = staticCount;
        this._stats.sleeping = sleepingCount;
        this._stats.contacts = this.world.contacts ? this.world.contacts.length : 0;
    }
}

window.PhysicsEngine = new PhysicsEngineClass();
