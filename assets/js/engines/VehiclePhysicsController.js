/**
 * engines/VehiclePhysicsController.js
 *
 * Physics-based movement controller for WES vehicles (Forklifts and AGVs).
 * Implements a realistic vehicle state machine:
 *   IDLE → ACCELERATING → CRUISING → DECELERATING → TURNING → STOPPED
 *   + EMERGENCY_BRAKING & COLLISION_RECOVERY
 *
 * Applies force, acceleration curves, braking distance calculations, smooth steering,
 * and load mass scaling onto the underlying Cannon-ES dynamic body.
 */
class VehiclePhysicsControllerClass {
    constructor() {
        this.vehicleStates = new Map(); // vehicleId -> state object
    }

    /**
     * Get or initialize physics state for a vehicle.
     */
    _getVehicleState(vehicle) {
        if (!this.vehicleStates.has(vehicle.id)) {
            const isForklift = (vehicle.vehicle_type || '').toLowerCase().includes('forklift');
            const profileKey = isForklift ? 'forklift' : 'agv';
            const profile = window.PhysicsConfig?.vehicles?.[profileKey] || {
                emptyMass: 800,
                maxLoadMass: 2000,
                maxSpeed: 5,
                acceleration: 2,
                braking: 3,
                turningRate: 1.5,
                turningRadius: 2.5,
                arrivalThreshold: 0.3,
                slowDownDistance: 3.0
            };

            this.vehicleStates.set(vehicle.id, {
                id: vehicle.id,
                state: 'IDLE', // IDLE | ACCELERATING | CRUISING | DECELERATING | TURNING | STOPPED | EMERGENCY_BRAKING
                profile,
                currentSpeed: 0,
                heading: 0, // Y rotation in radians
                loadedMass: 0, // Extra cargo mass (kg)
                targetWaypoint: null,
                emergencyBrakeActive: false
            });
        }
        return this.vehicleStates.get(vehicle.id);
    }

    /**
     * Update target waypoint and load mass for a vehicle.
     * @param {Object} vehicle - Vehicle state from StateStore
     * @param {Object} targetNode - { x, z }
     * @param {number} [loadMass=0] - Cargo weight in kg
     */
    updateTarget(vehicle, targetNode, loadMass = 0) {
        const vState = this._getVehicleState(vehicle);
        vState.targetWaypoint = targetNode;
        vState.loadedMass = loadMass;
    }

    /**
     * Set emergency braking mode (e.g. on collision or obstacle warning).
     */
    setEmergencyBrake(vehicleId, active = true) {
        if (this.vehicleStates.has(vehicleId)) {
            const vState = this.vehicleStates.get(vehicleId);
            vState.emergencyBrakeActive = active;
            if (active) {
                vState.state = 'EMERGENCY_BRAKING';
            }
        }
    }

    /**
     * Steer and drive a vehicle towards a target waypoint using physics dynamics.
     * @param {Object} vehicle - StateStore vehicle object
     * @param {Object} targetNode - { x, z }
     * @param {number} dt - Frame delta time (seconds)
     * @returns {boolean} true if target waypoint reached
     */
    steerToward(vehicle, targetNode, dt = 0.016) {
        if (!window.PhysicsEngine || !targetNode) return false;

        const vState = this._getVehicleState(vehicle);
        const body = window.PhysicsEngine.getBody(vehicle.id);

        if (!body) {
            // Re-create body if missing
            if (window.PhysicsBodyFactory) {
                window.PhysicsBodyFactory.createVehicleBody(vehicle);
            }
            return false;
        }

        const profile = vState.profile;
        const totalMass = profile.emptyMass + vState.loadedMass;

        // Current position & target vector
        const currentX = body.position.x;
        const currentZ = body.position.z;
        const dx = targetNode.x - currentX;
        const dz = targetNode.z - currentZ;
        const distance = Math.sqrt(dx * dx + dz * dz);

        // 1. Arrival Check
        if (distance <= profile.arrivalThreshold) {
            vState.state = 'STOPPED';
            vState.currentSpeed = 0;
            body.velocity.set(0, 0, 0);
            body.angularVelocity.set(0, 0, 0);

            vehicle.current_x = targetNode.x;
            vehicle.current_z = targetNode.z;
            return true; // Target reached
        }

        // Handle Emergency Braking
        if (vState.emergencyBrakeActive) {
            vState.currentSpeed = Math.max(0, vState.currentSpeed - profile.braking * 2.0 * dt);
            const dirX = Math.sin(vState.heading);
            const dirZ = Math.cos(vState.heading);
            body.velocity.x = dirX * vState.currentSpeed;
            body.velocity.z = dirZ * vState.currentSpeed;
            return false;
        }

        // 2. Heading & Steering Calculation
        const desiredHeading = Math.atan2(dx, dz); // Y-axis rotation in radians
        let headingDiff = desiredHeading - vState.heading;

        // Normalize angle difference to [-PI, PI]
        while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
        while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;

        const turnStep = profile.turningRate * dt;
        if (Math.abs(headingDiff) > 0.1) {
            vState.state = 'TURNING';
            vState.heading += Math.sign(headingDiff) * Math.min(Math.abs(headingDiff), turnStep);
        } else {
            vState.heading = desiredHeading;
        }

        // Apply orientation to body
        const quat = new THREE.Quaternion();
        quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), vState.heading);
        body.quaternion.set(quat.x, quat.y, quat.z, quat.w);

        // 3. State Machine & Speed Scaling based on Load
        const massRatio = profile.emptyMass / totalMass; // Loaded vehicles accelerate & cruise slower
        const effectiveMaxSpeed = profile.maxSpeed * Math.sqrt(massRatio);
        const effectiveAccel = profile.acceleration * massRatio;

        if (distance <= profile.slowDownDistance) {
            // DECELERATE as we approach waypoint
            vState.state = 'DECELERATING';
            const targetSpeed = Math.max(0.5, (distance / profile.slowDownDistance) * effectiveMaxSpeed);
            if (vState.currentSpeed > targetSpeed) {
                vState.currentSpeed = Math.max(targetSpeed, vState.currentSpeed - profile.braking * dt);
            }
        } else if (vState.currentSpeed < effectiveMaxSpeed) {
            // ACCELERATE
            vState.state = 'ACCELERATING';
            vState.currentSpeed = Math.min(effectiveMaxSpeed, vState.currentSpeed + effectiveAccel * dt);
        } else {
            // CRUISE
            vState.state = 'CRUISING';
            vState.currentSpeed = effectiveMaxSpeed;
        }

        // 4. Set Physics Velocity vector along heading
        const moveDirX = Math.sin(vState.heading);
        const moveDirZ = Math.cos(vState.heading);

        body.velocity.x = moveDirX * vState.currentSpeed;
        body.velocity.z = moveDirZ * vState.currentSpeed;

        // Update vehicle state object for UI
        vehicle.current_x = body.position.x;
        vehicle.current_z = body.position.z;
        vehicle.speed = (vState.currentSpeed * 3.6).toFixed(1); // Convert m/s to km/h for UI display
        vehicle.physicsState = vState.state;

        return false;
    }

    /**
     * Clear state for a removed vehicle.
     */
    removeVehicle(vehicleId) {
        this.vehicleStates.delete(vehicleId);
    }
}

window.VehiclePhysicsController = new VehiclePhysicsControllerClass();
