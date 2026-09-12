/**
 * engines/ConveyorPhysicsController.js
 *
 * Lightweight conveyor belt physics controller.
 * Transfers surface speed to dynamic product bodies resting on kinematic conveyor segments via friction.
 */
class ConveyorPhysicsControllerClass {
    constructor() {
        this.conveyors = new Map(); // conveyorId -> { speed, direction, bodyId }
    }

    /**
     * Register a conveyor segment with a given surface speed and direction vector.
     * @param {string} id - Entity ID of conveyor
     * @param {number} [speed=1.5] - Linear speed (m/s)
     * @param {Object} [direction={x: 0, y: 0, z: 1}] - Normalized direction vector along conveyor belt
     */
    registerConveyor(id, speed = 1.5, direction = { x: 0, y: 0, z: 1 }) {
        const defaultSpeed = window.PhysicsConfig?.conveyor?.defaultSpeed || 1.5;
        this.conveyors.set(id, {
            id,
            speed: speed || defaultSpeed,
            direction: direction || { x: 0, y: 0, z: 1 }
        });
    }

    /**
     * Unregister a conveyor segment.
     */
    unregisterConveyor(id) {
        this.conveyors.delete(id);
    }

    /**
     * Update surface velocity transfer from kinematic conveyor bodies to touching dynamic product/box bodies.
     * Called every physics step.
     */
    updateConveyors() {
        if (!window.PhysicsEngine || !window.PhysicsEngine.world) return;
        const world = window.PhysicsEngine.world;
        const friction = window.PhysicsConfig?.conveyor?.friction || 0.6;

        // Iterate through contact pairs in Cannon-ES world
        for (let i = 0; i < world.contacts.length; i++) {
            const c = world.contacts[i];
            const bodyA = c.bodyA;
            const bodyB = c.bodyB;

            let convBody = null;
            let prodBody = null;

            if (bodyA.type === CANNON.Body.KINEMATIC && bodyB.type === CANNON.Body.DYNAMIC) {
                convBody = bodyA;
                prodBody = bodyB;
            } else if (bodyB.type === CANNON.Body.KINEMATIC && bodyA.type === CANNON.Body.DYNAMIC) {
                convBody = bodyB;
                prodBody = bodyA;
            }

            if (convBody && prodBody && convBody.entityId) {
                const convInfo = this.conveyors.get(convBody.entityId);
                const speed = convInfo ? convInfo.speed : (window.PhysicsConfig?.conveyor?.defaultSpeed || 1.5);
                const dir = convInfo ? convInfo.direction : { x: 0, y: 0, z: 1 };

                // Wake up product body if sleeping
                if (prodBody.sleepState === CANNON.Body.SLEEPING) {
                    prodBody.wakeUp();
                }

                // Apply surface velocity along conveyor direction vector
                const targetVelX = dir.x * speed;
                const targetVelZ = dir.z * speed;

                // Gradually adjust velocity via friction coefficient
                prodBody.velocity.x += (targetVelX - prodBody.velocity.x) * friction * 0.2;
                prodBody.velocity.z += (targetVelZ - prodBody.velocity.z) * friction * 0.2;
            }
        }
    }
}

window.ConveyorPhysicsController = new ConveyorPhysicsControllerClass();
