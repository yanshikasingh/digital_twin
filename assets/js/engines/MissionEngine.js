/**
 * engines/MissionEngine.js
 *
 * Implements the WES Mission framework by decomposing complex flows (e.g. Unload truck -> put-away -> confirm)
 * into ordered tasks, monitoring sequences, and evaluating completion.
 */
class MissionEngine {
    constructor() {
        this.activeMissions = [];
    }

    /**
     * Set active missions list.
     * @param {Object[]} missions 
     */
    setMissions(missions) {
        this.activeMissions = missions || [];
    }

    /**
     * Breaks down operations into ordered tasks (Missions) and submits them.
     * @param {string} missionType - e.g., 'Inbound Carrier Docking'
     * @param {string} priority - 'High', 'Normal', 'Low'
     * @param {Object[]} tasksList - List of task templates to insert in sequence
     * @param {number} warehouseId 
     * @returns {Promise<Object|null>} Created mission data or null on failure.
     */
    async launchMission(missionType, priority, tasksList, warehouseId = 1) {
        try {
            const res = await fetch('api.php/v1/fleet/missions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mission_type: missionType,
                    priority: priority,
                    warehouse_id: warehouseId,
                    tasks: tasksList
                })
            });
            const result = await res.json();

            if (result.status === 'success') {
                const mission = {
                    id: result.mission_id,
                    mission_type: missionType,
                    priority: priority,
                    status: 'Created',
                    tasks: tasksList.map((t, idx) => ({
                        task_id: t.id,
                        task_type: t.task_type,
                        sequence: idx,
                        status: 'Created',
                        assigned_vehicle: t.assigned_vehicle,
                        assigned_worker: t.assigned_worker
                    }))
                };
                this.activeMissions.push(mission);
                
                if (window.EventBus) {
                    window.EventBus.publish('mission:started', mission);
                }
                return mission;
            }
            return null;
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[MissionEngine] Launch mission failed:`, err);
            }
            return null;
        }
    }

    /**
     * Transition a task in a mission to the next state, and advance mission sequence if completed.
     * @param {number|string} missionId 
     * @param {string} taskId 
     * @param {string} nextTaskStatus 
     * @returns {Promise<boolean>}
     */
    async updateMissionTask(missionId, taskId, nextTaskStatus) {
        const mission = this.activeMissions.find(m => m.id == missionId);
        if (!mission) return false;

        const task = mission.tasks.find(t => t.task_id === taskId);
        if (!task) return false;

        task.status = nextTaskStatus;

        // Post status update to server
        try {
            await fetch('api.php/v1/fleet/tasks/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: taskId,
                    status: nextTaskStatus
                })
            });
        } catch (err) {
            if (window.Logger) {
                Logger.error(`[MissionEngine] API task update failed:`, err);
            }
        }

        // Check if all tasks in mission are completed
        const allDone = mission.tasks.every(t => t.status === 'Completed');
        if (allDone && mission.status !== 'Completed') {
            mission.status = 'Completed';
            if (window.EventBus) {
                window.EventBus.publish('mission:completed', { missionId });
            }
        } else if (mission.status === 'Created') {
            mission.status = 'In Progress';
        }

        return true;
    }

    /**
     * Compute completion ratio.
     * @param {number|string} missionId 
     * @returns {number} Percentage between 0 and 100.
     */
    getProgress(missionId) {
        const mission = this.activeMissions.find(m => m.id == missionId);
        if (!mission) return 0;

        const completedCount = mission.tasks.filter(t => t.status === 'Completed').length;
        return Math.round((completedCount / mission.tasks.length) * 100);
    }
}

window.MissionEngine = new MissionEngine();
