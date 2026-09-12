/**
 * engines/TaskSchedulerEngine.js
 *
 * Implements WES Task Scheduler. Selects closest available resources (worker and vehicle)
 * based on spatial metrics, battery levels, capacity, and role certifications.
 */
class TaskSchedulerEngine {
    /**
     * Resolves the best vehicle for a task start location.
     * @param {Object} task - Task details with {start_x, start_z}.
     * @param {Object[]} vehicles - Active vehicles in state.
     * @param {Object} resourceManager - ResourceManager instance.
     * @returns {Object|null} Best vehicle or null.
     */
    findBestVehicle(task, vehicles, resourceManager) {
        // Filter available vehicles that have battery >= 20%
        const candidates = resourceManager.filterAvailable(vehicles, 'vehicle')
            .filter(v => parseInt(v.battery_level || 0) >= 20);

        if (candidates.length === 0) return null;

        let best = null;
        let minDistance = Infinity;

        candidates.forEach(v => {
            const dx = (parseFloat(v.current_x) || 0) - (parseFloat(task.start_x) || 0);
            const dz = (parseFloat(v.current_z) || 0) - (parseFloat(task.start_z) || 0);
            const dist = Math.sqrt(dx * dx + dz * dz);

            if (dist < minDistance) {
                minDistance = dist;
                best = v;
            }
        });

        return best;
    }

    /**
     * Resolves the best worker for a task.
     * @param {Object} task - Task details.
     * @param {Object[]} workers - Active workers.
     * @param {Object} resourceManager - ResourceManager.
     * @returns {Object|null} Best worker or null.
     */
    findBestWorker(task, workers, resourceManager) {
        const candidates = resourceManager.filterAvailable(workers, 'worker');
        if (candidates.length === 0) return null;

        // Match task type to worker role
        let requiredRole = 'Picker';
        if (task.task_type === 'Loading' || task.task_type === 'Unload') {
            requiredRole = 'Loader';
        }

        const roleMatches = candidates.filter(w => w.role === requiredRole);
        const listToSearch = roleMatches.length > 0 ? roleMatches : candidates;

        let best = null;
        let minDistance = Infinity;

        listToSearch.forEach(w => {
            const dx = (parseFloat(w.current_x) || 0) - (parseFloat(task.start_x) || 0);
            const dz = (parseFloat(w.current_z) || 0) - (parseFloat(task.start_z) || 0);
            const dist = Math.sqrt(dx * dx + dz * dz);

            if (dist < minDistance) {
                minDistance = dist;
                best = w;
            }
        });

        return best;
    }
}

window.TaskSchedulerEngine = new TaskSchedulerEngine();
