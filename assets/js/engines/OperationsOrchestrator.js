/**
 * engines/OperationsOrchestrator.js
 *
 * Coordinates execution flows between the MissionEngine, TaskScheduler, ResourceManager,
 * ChargingEngine, and SceneBuilder. Acts as the central event coordinator.
 */
class OperationsOrchestrator {
    constructor() {
        this.timeline = [];
    }

    /**
     * Set active timeline events.
     * @param {Object[]} events 
     */
    setTimeline(events) {
        this.timeline = events || [];
    }

    /**
     * Logs an operational event onto the database timeline.
     * @param {string} eventName - e.g. 'TaskCreated', 'MissionCompleted'
     * @param {string} entityId 
     * @param {Object} payload 
     * @param {number} warehouseId 
     */
    async logTimelineEvent(eventName, entityId, payload = {}, warehouseId = 1) {
        try {
            const res = await fetch('api.php/v1/fleet/timeline', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    event: eventName,
                    entity: entityId,
                    payload: payload,
                    warehouse_id: warehouseId
                })
            });
            const data = await res.json();
            
            if (data.status === 'success') {
                const localEvent = {
                    id: Math.random().toString(36).substr(2, 5),
                    timestamp: new Date().toISOString(),
                    event: eventName,
                    entity: entityId,
                    payload: JSON.stringify(payload)
                };
                this.timeline.push(localEvent);

                if (window.EventBus) {
                    window.EventBus.publish('timeline:updated', localEvent);
                }
            }
        } catch (err) {
            if (window.Logger) {
                Logger.error('[OperationsOrchestrator] Timeline log error:', err);
            }
        }
    }

    /**
     * Automatically coordinates task assignment for a new task.
     * @param {Object} task 
     * @param {Object} state - Current StateStore contents
     * @returns {Promise<Object|null>} Updated task object if assigned, null otherwise
     */
    async dispatchTask(task, state) {
        const vehicle = window.TaskSchedulerEngine.findBestVehicle(task, state.vehicles || [], window.ResourceManager);
        const worker = window.TaskSchedulerEngine.findBestWorker(task, state.workers || [], window.ResourceManager);

        if (vehicle && worker) {
            // Lock resources
            window.ResourceManager.allocateResource(vehicle.id, 'vehicle', `Executing task ${task.id}`);
            window.ResourceManager.allocateResource(worker.id, 'worker', `Executing task ${task.id}`);

            task.assigned_vehicle = vehicle.id;
            task.assigned_worker = worker.id;
            task.status = 'Assigned';

            // Post task creation / assignment status
            try {
                await fetch('api.php/v1/fleet/tasks', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: task.id,
                        task_type: task.task_type,
                        priority: task.priority,
                        status: 'Assigned',
                        assigned_worker: worker.id,
                        assigned_vehicle: vehicle.id,
                        start_x: task.start_x,
                        start_z: task.start_z,
                        end_x: task.end_x,
                        end_z: task.end_z,
                        warehouse_id: state.manifest?.id || 1
                    })
                });

                await this.logTimelineEvent('TaskAssigned', task.id, {
                    assigned_vehicle: vehicle.id,
                    assigned_worker: worker.id
                }, state.manifest?.id || 1);
            } catch (err) {
                if (window.Logger) {
                    Logger.error('[OperationsOrchestrator] Dispatch posting failed:', err);
                }
            }

            return task;
        }

        return null;
    }
}

window.OperationsOrchestrator = new OperationsOrchestrator();
