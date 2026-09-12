/**
 * engines/CollisionResponseSystem.js
 *
 * Warehouse-realistic collision response and incident monitoring system.
 * Listens for physics collision events, calculates relative impact kinetic energy (½ m_eff · v_rel²),
 * triggers emergency braking on vehicles, applies visual flash feedback, and logs incident records.
 */
class CollisionResponseSystemClass {
    constructor() {
        this.incidents = []; // Logged collision incidents
        this.activeFlashMeshes = new Map(); // entityId -> timer

        if (window.EventBus) {
            window.EventBus.subscribe('physics:collision-start', (data) => this.handleCollisionStart(data));
        }
    }

    /**
     * Handle new collision contact event from PhysicsEngine.
     * @param {Object} data - { entityA, entityB, bodyA, bodyB }
     */
    handleCollisionStart(data) {
        const { entityA, entityB, bodyA, bodyB } = data;
        if (!bodyA || !bodyB) return;

        // Skip ground floor contacts
        if (entityA === '__floor__' || entityB === '__floor__') return;

        // Determine relative velocity vector
        const velA = bodyA.velocity || { x: 0, y: 0, z: 0 };
        const velB = bodyB.velocity || { x: 0, y: 0, z: 0 };
        const relVelX = velA.x - velB.x;
        const relVelY = velA.y - velB.y;
        const relVelZ = velA.z - velB.z;
        const relSpeed = Math.sqrt(relVelX * relVelX + relVelY * relVelY + relVelZ * relVelZ);

        // Ignore minor contacts below 0.1 m/s
        if (relSpeed < 0.1) return;

        const massA = bodyA.mass > 0 ? bodyA.mass : 1000;
        const massB = bodyB.mass > 0 ? bodyB.mass : 1000;
        const isStaticCollision = bodyA.type === CANNON.Body.STATIC || bodyB.type === CANNON.Body.STATIC;

        // Effective Mass calculation: reduced mass for dynamic-dynamic, or massA for dynamic-static
        const effectiveMass = isStaticCollision ? Math.max(massA, massB) : (massA * massB) / (massA + massB);

        // Kinetic energy at impact (Joules)
        const kineticEnergy = 0.5 * effectiveMass * relSpeed * relSpeed;
        const momentum = effectiveMass * relSpeed;

        // Classify Severity
        const cfg = window.PhysicsConfig?.collisionSeverity || { low: 500, medium: 2000, high: 5000 };
        let severity = 'LOW';
        if (kineticEnergy >= cfg.high) {
            severity = 'CRITICAL';
        } else if (kineticEnergy >= cfg.medium) {
            severity = 'HIGH';
        } else if (kineticEnergy >= cfg.low) {
            severity = 'MEDIUM';
        }

        const incident = {
            id: `inc_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            entityA,
            entityB,
            relativeSpeed: relSpeed.toFixed(2),
            kineticEnergy: Math.round(kineticEnergy),
            momentum: Math.round(momentum),
            severity,
            timestamp: Date.now(),
            location: {
                x: ((bodyA.position.x + bodyB.position.x) / 2).toFixed(1),
                z: ((bodyA.position.z + bodyB.position.z) / 2).toFixed(1)
            }
        };

        this.incidents.push(incident);
        if (this.incidents.length > 50) this.incidents.shift(); // Keep rolling buffer of 50

        // 1. Trigger Emergency Braking for vehicles involved
        if (window.VehiclePhysicsController) {
            if (entityA && entityA.startsWith('v_') || entityA.startsWith('veh_') || entityA.includes('vehicle') || entityA.includes('forklift')) {
                window.VehiclePhysicsController.setEmergencyBrake(entityA, true);
            }
            if (entityB && entityB.startsWith('v_') || entityB.startsWith('veh_') || entityB.includes('vehicle') || entityB.includes('forklift')) {
                window.VehiclePhysicsController.setEmergencyBrake(entityB, true);
            }
        }

        // 2. Trigger Visual Red Flash on affected meshes
        this.flashEntity(entityA);
        this.flashEntity(entityB);

        // 3. Publish to EventBus
        if (window.EventBus) {
            EventBus.publish('physics:incident', incident);
        }

        if (window.Logger) {
            Logger.warn(`[CollisionResponseSystem] Incident ${severity}: ${entityA} ↔ ${entityB} (${incident.kineticEnergy}J)`);
        }
    }

    /**
     * Flash an entity mesh red briefly to highlight collision impact.
     * @param {string} entityId
     */
    flashEntity(entityId) {
        if (!entityId || entityId === '__floor__' || !window.SceneBuilder) return;

        const mesh = window.SceneBuilder.entityMeshes.get(entityId) ||
                     window.SceneBuilder.vehicleMeshes.get(entityId) ||
                     window.SceneBuilder.workerMeshes.get(entityId);

        if (!mesh) return;

        // Traverse mesh children and apply red flash
        mesh.traverse(child => {
            if (child.isMesh && child.material) {
                if (!child.userData.origColor) {
                    child.userData.origColor = child.material.color.getHex();
                }
                child.material.color.setHex(0xef4444); // Neon red alert
            }
        });

        // Clear existing timer if any
        if (this.activeFlashMeshes.has(entityId)) {
            clearTimeout(this.activeFlashMeshes.get(entityId));
        }

        // Restore original color after 800ms
        const timer = setTimeout(() => {
            mesh.traverse(child => {
                if (child.isMesh && child.material && child.userData.origColor !== undefined) {
                    child.material.color.setHex(child.userData.origColor);
                }
            });
            this.activeFlashMeshes.delete(entityId);
        }, 800);

        this.activeFlashMeshes.set(entityId, timer);
    }

    /**
     * Get list of recorded collision incidents.
     * @returns {Object[]}
     */
    getIncidents() {
        return this.incidents;
    }
}

window.CollisionResponseSystem = new CollisionResponseSystemClass();
