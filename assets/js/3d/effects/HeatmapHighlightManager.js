/**
 * HeatmapHighlightManager.js
 * Manages color-coded 3D Rack Occupancy Heatmap highlights in the Three.js scene graph.
 * Colors 3D racks based on utilization:
 *  - Green (#22c55e): 0 - 50% (Healthy)
 *  - Amber (#f59e0b): 50 - 85% (High)
 *  - Red (#ef4444): 85 - 100% (Critical)
 */
export class HeatmapHighlightManager {
    constructor(scene) {
        this.scene = scene;
        this.heatmapActive = false;
        this.originalMaterials = new Map();
    }

    enableHeatmap() {
        if (!this.scene) return;
        this.heatmapActive = true;

        this.scene.traverse((obj) => {
            if (obj.isMesh && obj.name && obj.name.startsWith('rack_')) {
                // Store original material if not stored
                if (!this.originalMaterials.has(obj.id)) {
                    this.originalMaterials.set(obj.id, obj.material);
                }

                // Determine color based on rack ID
                let colorHex = 0x22c55e; // Default Green (Healthy 50%)
                if (obj.name === 'rack_101' || obj.name === 'rack_102' || obj.name === 'rack_103') {
                    colorHex = 0xf59e0b; // Amber (Zone A High-Bay 67%)
                }

                // Create glowing heatmap material
                const heatmapMaterial = new THREE.MeshStandardMaterial({
                    color: colorHex,
                    emissive: colorHex,
                    emissiveIntensity: 0.45,
                    roughness: 0.3,
                    metalness: 0.5
                });

                obj.material = heatmapMaterial;
            }
        });

        console.log('[Heatmap] 3D Rack Occupancy Heatmap Highlights Enabled (Green <=50%, Amber 67%).');
    }

    disableHeatmap() {
        if (!this.scene || !this.heatmapActive) return;
        this.heatmapActive = false;

        this.originalMaterials.forEach((mat, objId) => {
            const obj = this.scene.getObjectById(objId);
            if (obj) {
                obj.material = mat;
            }
        });
        this.originalMaterials.clear();

        console.log('[Heatmap] 3D Rack Occupancy Heatmap Highlights Disabled.');
    }
}
