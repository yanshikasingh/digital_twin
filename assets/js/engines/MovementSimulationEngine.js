/**
 * engines/MovementSimulationEngine.js
 *
 * Interpolates worker and vehicle 3D coordinate updates over simulation steps.
 */
class MovementSimulationEngine {
    constructor() {
        this.activeRoutes = new Map(); // key: entityId -> { route: {x, z}[], targetIdx: number, type: string, task: Object }
    }

    /**
     * Binds a route for a vehicle/worker animation sequence.
     * @param {string} id 
     * @param {Object[]} route - Points [{x, z}]
     * @param {string} type - 'vehicle' or 'worker'
     * @param {Object} task - Task info (optional)
     */
    assignRoute(id, route, type, task = null) {
        if (!route || route.length === 0) return;
        this.activeRoutes.set(id, {
            route,
            targetIdx: 1, // start heading to second node
            type,
            task
        });
    }

    /**
     * Advances coordination simulation step. Interpolates positions of active moving items.
     * @param {Object} state - StateStore.
     * @param {number} speedScale - Speed multiplier (1x, 2x, etc.).
     */
    simulateStep(state, speedScale = 1) {
        const stepSize = 0.4 * speedScale; // drive/walk distance step size per tick

        for (const [id, session] of this.activeRoutes.entries()) {
            const { route, targetIdx, type, task } = session;
            if (targetIdx >= route.length) {
                // Route finished!
                this.activeRoutes.delete(id);

                // Update resource status in state & database
                if (type === 'vehicle') {
                    const vehicle = (state.vehicles || []).find(v => v.id === id);
                    if (vehicle) {
                        const destination = route[route.length - 1];
                        vehicle.current_x = destination.x;
                        vehicle.current_z = destination.z;
                        // If the vehicle was routed to a charging station, begin charging instead of returning to Available.
                        vehicle.status = vehicle.chargingAt ? 'Charging' : 'Available';

                        // Unlock vehicle resource
                        if (window.ResourceManager) {
                            window.ResourceManager.releaseResource(id);
                        }

                        // Complete task if linked
                        if (task) {
                            task.status = 'Completed';
                            if (window.MissionEngine) {
                                window.MissionEngine.updateMissionTask(task.mission_id || 1, task.id, 'Completed');
                            }
                            if (window.OperationsOrchestrator) {
                                window.OperationsOrchestrator.logTimelineEvent('TaskCompleted', task.id, {
                                    assigned_vehicle: id
                                }, state.manifest?.id || 1);
                            }
                        }
                    }
                } else {
                    const worker = (state.workers || []).find(w => w.id === id);
                    if (worker) {
                        const destination = route[route.length - 1];
                        worker.current_x = destination.x;
                        worker.current_z = destination.z;
                        worker.status = 'Available';

                        // Unlock worker resource
                        if (window.ResourceManager) {
                            window.ResourceManager.releaseResource(id);
                        }
                    }
                }
                continue;
            }

            // Interpolate position towards current target node
            const targetNode = route[targetIdx];
            let currentX = 0;
            let currentZ = 0;
            let entity = null;

            if (type === 'vehicle') {
                entity = (state.vehicles || []).find(v => v.id === id);
                if (entity) {
                    currentX = parseFloat(entity.current_x) || 0.0;
                    currentZ = parseFloat(entity.current_z) || 0.0;
                }
            } else {
                entity = (state.workers || []).find(w => w.id === id);
                if (entity) {
                    currentX = parseFloat(entity.current_x) || 0.0;
                    currentZ = parseFloat(entity.current_z) || 0.0;
                }
            }

            if (entity) {
                // Physics Integration Branch
                if (type === 'vehicle' && window.PhysicsEngine && window.PhysicsEngine.isEnabled() && window.VehiclePhysicsController) {
                    const reached = window.VehiclePhysicsController.steerToward(entity, targetNode, 0.05 * speedScale);
                    if (reached) {
                        session.targetIdx++;
                    }
                } else {
                    // Standard Interpolation
                    const dx = targetNode.x - currentX;
                    const dz = targetNode.z - currentZ;
                    const distance = Math.sqrt(dx * dx + dz * dz);

                    if (distance <= stepSize) {
                        // Snap to node
                        if (type === 'vehicle') {
                            entity.current_x = targetNode.x;
                            entity.current_z = targetNode.z;
                        } else {
                            entity.current_x = targetNode.x;
                            entity.current_z = targetNode.z;
                        }
                        session.targetIdx++; // target next node
                    } else {
                        // Move towards target
                        const moveX = (dx / distance) * stepSize;
                        const moveZ = (dz / distance) * stepSize;

                        if (type === 'vehicle') {
                            entity.current_x = currentX + moveX;
                            entity.current_z = currentZ + moveZ;
                            entity.speed = 8.0 * speedScale; // speed index representation
                        } else {
                            entity.current_x = currentX + moveX;
                            entity.current_z = currentZ + moveZ;
                        }
                    }
                }
            }
        }
    }
}

window.MovementSimulationEngine = new MovementSimulationEngine();
