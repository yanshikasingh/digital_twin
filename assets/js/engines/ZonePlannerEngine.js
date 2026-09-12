/**
 * engines/ZonePlannerEngine.js
 *
 * Coordinates creation, deletions, and template executions of space planning zones.
 */
class ZonePlannerEngine {
    /**
     * Applies a template configuration preset to generate zones sequentially.
     * @param {Object} template - Layout configuration preset.
     */
    static applyTemplate(template) {
        if (!template || !template.layout_json || !template.layout_json.zones) return;

        const state = StateStore.getState();
        const dimensions = state.dimensions;

        Logger.info(`[ZonePlannerEngine] Applying layout template: ${template.name}`);

        // Map template percentages/ratios to configs
        const zonesConfig = template.layout_json.zones.map((z, idx) => ({
            id: `${z.type.toLowerCase().replace(/\s+/g, '_')}_${Math.random().toString(36).substr(2, 5)}`,
            name: `${z.type} Area`,
            type: z.type,
            ratio: parseFloat(z.ratio) || 0.1,
            priority: 1,
            level: 0
        }));

        // Allocate geometries sequentially
        const allocatedZones = SpaceAllocationEngine.allocate(dimensions, zonesConfig, state.reservations || []);

        // Build default sequential workflow links (Receiving -> QC -> Storage -> Packing -> Dispatch)
        const workflow = [];
        for (let i = 0; i < allocatedZones.length - 1; i++) {
            workflow.push({
                from_zone: allocatedZones[i].id,
                to_zone: allocatedZones[i + 1].id,
                priority: 1,
                distance: 0.0
            });
        }

        // Calculate workflow paths distances
        const calculatedWorkflow = WorkflowEngine.calculateWorkflowDistances(allocatedZones, workflow);

        // Update StateStore
        StateStore.setState({
            zones: allocatedZones,
            workflow: calculatedWorkflow,
            relationships: []
        });

        // Trigger scene builder redraw
        window.EventBus.publish('layout:loaded');

        if (window.AppController) {
            window.AppController.isDirty = true;
        }
    }

    /**
     * Create a single zone.
     * @param {Object} zoneConfig - Request parameters.
     */
    static addZone(zoneConfig) {
        const state = StateStore.getState();
        const currentZones = state.zones || [];

        // Append zone by scaling ratios proportionally
        const totalZones = currentZones.length + 1;
        const newRatio = 1.0 / totalZones;

        const updatedConfigs = currentZones.map(z => ({
            id: z.id,
            name: z.name,
            type: z.type,
            ratio: (1.0 - newRatio) * (z.geometry.area / (state.dimensions.length * state.dimensions.width)),
            priority: z.priority,
            level: z.level,
            constraints: z.constraints
        }));

        updatedConfigs.push({
            id: zoneConfig.id || `zone_${Math.random().toString(36).substr(2, 5)}`,
            name: zoneConfig.name || `${zoneConfig.type} Zone`,
            type: zoneConfig.type,
            ratio: newRatio,
            priority: zoneConfig.priority || 1,
            level: zoneConfig.level || 0,
            constraints: zoneConfig.constraints || {}
        });

        // Recalculate partitioning geometry
        const newZones = SpaceAllocationEngine.allocate(state.dimensions, updatedConfigs, state.reservations || []);

        // Recalculate workflow distances
        const updatedWorkflow = WorkflowEngine.calculateWorkflowDistances(newZones, state.workflow || []);

        StateStore.setState({
            zones: newZones,
            workflow: updatedWorkflow
        });

        window.EventBus.publish('layout:loaded');

        if (window.AppController) {
            window.AppController.isDirty = true;
        }
    }

    /**
     * Remove a zone.
     * @param {string} zoneId - Zone ID.
     */
    static deleteZone(zoneId) {
        const state = StateStore.getState();
        const currentZones = (state.zones || []).filter(z => z.id !== zoneId);

        // Remove all storage infrastructure entities owned by this zone
        // (racks + their shelves/slots + aisles) so re-save doesn't hit FK violations.
        if (window.LayoutEngine) {
            const entities = window.LayoutEngine.getEntities();
            const owned = new Set();
            const queue = entities
                .filter(e => e.parent_id === zoneId || e.rack_properties?.zone_id === zoneId || e.aisle_properties?.zone_id === zoneId)
                .map(e => e.id);

            queue.forEach(id => {
                if (owned.has(id)) return;
                owned.add(id);
                entities.filter(e => e.parent_id === id).forEach(child => {
                    if (!owned.has(child.id)) {
                        owned.add(child.id);
                        entities.filter(e => e.parent_id === child.id).forEach(g => owned.add(g.id));
                    }
                });
            });

            owned.forEach(id => window.LayoutEngine.removeEntity(id));
        }

        if (currentZones.length === 0) {
            StateStore.setState({ zones: [], workflow: [], relationships: [] });
            window.EventBus.publish('layout:loaded');
            return;
        }

        const totalArea = state.dimensions.length * state.dimensions.width;
        const updatedConfigs = currentZones.map(z => ({
            id: z.id,
            name: z.name,
            type: z.type,
            ratio: z.geometry.area / totalArea,
            priority: z.priority,
            level: z.level,
            constraints: z.constraints
        }));

        const newZones = SpaceAllocationEngine.allocate(state.dimensions, updatedConfigs, state.reservations || []);

        // Filter and recalculate workflow links
        const currentWorkflow = (state.workflow || []).filter(wf => wf.from_zone !== zoneId && wf.to_zone !== zoneId);
        const updatedWorkflow = WorkflowEngine.calculateWorkflowDistances(newZones, currentWorkflow);

        StateStore.setState({
            zones: newZones,
            workflow: updatedWorkflow
        });

        window.EventBus.publish('layout:loaded');

        if (window.AppController) {
            window.AppController.isDirty = true;
        }
    }
}

window.ZonePlannerEngine = ZonePlannerEngine;
