/**
 * physics/PhysicsConfig.js
 *
 * Centralized physics configuration for the OmniStock Digital Twin.
 * All physics constants, materials, vehicle profiles, quality presets,
 * and performance targets are defined here — NOT scattered across files.
 */
window.PhysicsConfig = {

    // ── World ───────────────────────────────────────────────────────────
    gravity: { x: 0, y: -9.81, z: 0 },
    fixedTimestep: 1 / 60,          // 60 Hz physics tick
    maxSubSteps: 3,                 // max catch-up steps per frame
    maxFrameDelta: 0.1,             // 100ms cap — prevents spiral of death

    // ── Physics Materials ───────────────────────────────────────────────
    // friction: 0 (ice) → 1 (rubber)   restitution: 0 (clay) → 1 (bouncy ball)
    materials: {
        concrete:  { friction: 0.7,  restitution: 0.1  },
        metal:     { friction: 0.4,  restitution: 0.05 },
        rubber:    { friction: 0.9,  restitution: 0.2  },
        cardboard: { friction: 0.5,  restitution: 0.1  },
        wood:      { friction: 0.6,  restitution: 0.15 }
    },

    // ── Quality Presets ─────────────────────────────────────────────────
    quality: {
        low: {
            label: 'Low',
            solverIterations: 4,
            physicsHz: 30,
            maxDynamicBodies: 50,
            enableSleeping: true,
            sleepSpeedLimit: 0.1,
            sleepTimeLimit: 1.0
        },
        medium: {
            label: 'Medium',
            solverIterations: 8,
            physicsHz: 60,
            maxDynamicBodies: 150,
            enableSleeping: true,
            sleepSpeedLimit: 0.05,
            sleepTimeLimit: 0.5
        },
        high: {
            label: 'High',
            solverIterations: 12,
            physicsHz: 60,
            maxDynamicBodies: 500,
            enableSleeping: true,
            sleepSpeedLimit: 0.02,
            sleepTimeLimit: 0.3
        }
    },

    // ── Dynamic Body Priority ───────────────────────────────────────────
    // When dynamic-body capacity is exceeded, prioritize in this order:
    // 1. Vehicles (always have physics bodies)
    // 2. Workers near active operations
    // 3. Recently moving products
    // 4. Settled/sleeping products (keep sleeping, skip new body creation)
    // 5. NEVER silently remove an operational entity's physics body
    dynamicBodyPriority: ['vehicle', 'worker', 'active_product', 'settled_product'],

    // ── Vehicle Profiles ────────────────────────────────────────────────
    vehicles: {
        forklift: {
            emptyMass: 800,            // kg
            maxLoadMass: 2000,         // kg
            maxSpeed: 5,               // m/s
            acceleration: 2,           // m/s²
            braking: 3,                // m/s²
            turningRate: 1.5,          // rad/s
            turningRadius: 2.5,        // m
            arrivalThreshold: 0.3,     // m — snap to waypoint
            slowDownDistance: 3.0       // m — begin braking
        },
        agv: {
            emptyMass: 200,
            maxLoadMass: 500,
            maxSpeed: 3,
            acceleration: 1.5,
            braking: 2.5,
            turningRate: 2.0,
            turningRadius: 1.5,
            arrivalThreshold: 0.2,
            slowDownDistance: 2.0
        }
    },

    // ── Worker ──────────────────────────────────────────────────────────
    worker: {
        mass: 75,                      // kg
        maxSpeed: 1.4,                 // m/s (walking)
        separationRadius: 0.8          // m
    },

    // ── Collision Severity Thresholds ────────────────────────────────────
    // Based on kinetic energy at impact: ½ m_eff · v_rel² (Joules)
    collisionSeverity: {
        low: 500,                      // < 500 J
        medium: 2000,                  // 500 – 2000 J
        high: 5000,                    // 2000 – 5000 J
        critical: 5000                 // > 5000 J
    },

    // ── Conveyor ────────────────────────────────────────────────────────
    conveyor: {
        defaultSpeed: 1.5,             // m/s
        friction: 0.6
    },

    // ── Performance Targets ─────────────────────────────────────────────
    // physics step time in milliseconds per dynamic body count
    performanceTargets: {
        50:  3,                        // 50 bodies  < 3ms
        100: 5,                        // 100 bodies < 5ms
        250: 10                        // 250 bodies < 10ms
        // 500 bodies: "graceful degradation" defined as:
        //   - no application crash
        //   - no simulation instability
        //   - automatically reduce quality/active physics if necessary
        //   - preserve existing rendering and UI responsiveness
    }
};
