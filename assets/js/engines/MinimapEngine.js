/**
 * engines/MinimapEngine.js
 *
 * Renders a high-performance 2D top-down visual map of the warehouse layout.
 * Tracks camera position, selection highlights, and provides quick navigation clicks.
 */
class MinimapEngineClass {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.zoomLevel = 1.0;
    }

    init() {
        this.canvas = document.getElementById('minimap-canvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');

        // Bind UI navigation click
        this.canvas.addEventListener('click', (e) => this._onCanvasClick(e));

        // Toolbar bindings
        document.getElementById('minimap-zoom-in')?.addEventListener('click', () => {
            this.zoomLevel = Math.min(2.5, this.zoomLevel + 0.15);
            this.draw();
        });
        document.getElementById('minimap-zoom-out')?.addEventListener('click', () => {
            this.zoomLevel = Math.max(0.5, this.zoomLevel - 0.15);
            this.draw();
        });
        document.getElementById('minimap-reset')?.addEventListener('click', () => {
            this.zoomLevel = 1.0;
            if (window.CameraManager && window.StateStore) {
                const state = StateStore.getState();
                CameraManager.fitToWarehouse(state.dimensions.length, state.dimensions.width, state.dimensions.height);
            }
            this.draw();
        });

        // Redraw on layout or state adjustments
        if (window.EventBus) {
            EventBus.subscribe('layout:loaded', () => this.draw());
            EventBus.subscribe('state:changed', () => this.draw());
        }
    }

    draw() {
        if (!this.canvas || !this.ctx || !window.StateStore) return;
        
        const state = StateStore.getState();
        const { length, width } = state.dimensions;
        if (length <= 0 || width <= 0) return;

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Calculate scaling
        const margin = 6;
        const availW = this.canvas.width - margin * 2;
        const availH = this.canvas.height - margin * 2;
        
        // Base scale fitting the warehouse bounds
        const baseScale = Math.min(availW / length, availH / width);
        const scale = baseScale * this.zoomLevel;

        // Centering offsets
        const dx = (this.canvas.width - length * scale) / 2;
        const dy = (this.canvas.height - width * scale) / 2;

        this.ctx.save();
        
        // Draw floor outline
        this.ctx.strokeStyle = state.theme === 'light' ? '#cbd5e1' : '#334155';
        this.ctx.lineWidth = 2;
        this.ctx.fillStyle = state.theme === 'light' ? '#f8fafc' : '#111827';
        this.ctx.beginPath();
        this.ctx.rect(dx, dy, length * scale, width * scale);
        this.ctx.fill();
        this.ctx.stroke();

        // 1. Draw Zones (Climate/Storage boundaries)
        const zones = state.zones || [];
        zones.forEach(z => {
            if (z.geometry && z.geometry.polygon && z.geometry.polygon.length > 0) {
                this.ctx.beginPath();
                z.geometry.polygon.forEach((pt, idx) => {
                    const px = dx + pt.x * scale;
                    const py = dy + pt.z * scale;
                    if (idx === 0) this.ctx.moveTo(px, py);
                    else this.ctx.lineTo(px, py);
                });
                this.ctx.closePath();
                this.ctx.fillStyle = z.color ? z.color + '1a' : '#3b82f61a'; // 10% opacity hex
                this.ctx.strokeStyle = z.color || '#3b82f6';
                this.ctx.lineWidth = 1;
                this.ctx.fill();
                this.ctx.stroke();
            }
        });

        // 2. Draw Racks & Compute Occupancies
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const racks = entities.filter(e => e.type === 'rack');
        const shelves = entities.filter(e => e.type === 'shelf');
        const slots = entities.filter(e => e.type === 'slot');
        const placements = state.workspaceSettings?.productPlacements || [];
        const selectedId = state.selection?.selectedEntityId;

        racks.forEach(r => {
            const rx = dx + r.transform.position.x * scale;
            const rz = dy + r.transform.position.z * scale;
            
            // Length runs along Z, Width runs along X (rotated values)
            const rLen = r.geometry.length * scale;
            const rWid = r.geometry.width * scale;

            // Draw rack block centered on its anchor point
            this.ctx.save();
            this.ctx.translate(rx, rz);
            this.ctx.rotate(r.transform.rotation.y || 0);

            // Compute occupancy of this specific rack
            const rShelves = shelves.filter(s => s.parent_id === r.id);
            const rShelfIds = rShelves.map(s => s.id);
            const rSlots = slots.filter(s => rShelfIds.includes(s.parent_id));
            const rSlotIds = rSlots.map(s => s.id);
            const rPlacements = placements.filter(p => rSlotIds.includes(p.slotId));
            
            const occupancy = rSlots.length > 0 ? (rPlacements.length / rSlots.length) : 0;
            
            // Map colors based on occupancy range
            let fillColor = '#22c55e'; // Green (0-60%)
            if (occupancy > 0.85) fillColor = '#ef4444'; // Red (85-100%)
            else if (occupancy > 0.60) fillColor = '#eab308'; // Yellow (60-85%)

            this.ctx.fillStyle = fillColor + '66'; // 40% transparency
            this.ctx.strokeStyle = selectedId === r.id ? '#22d3ee' : fillColor; // cyan highlight if selected
            this.ctx.lineWidth = selectedId === r.id ? 2 : 1;

            // Draw centered box
            this.ctx.beginPath();
            this.ctx.rect(-rWid / 2, -rLen / 2, rWid, rLen);
            this.ctx.fill();
            this.ctx.stroke();
            this.ctx.restore();
        });

        // 3. Draw Camera View Position & Heading vector
        if (window.CameraManager && CameraManager.camera && CameraManager.controls) {
            const camPos = CameraManager.camera.position;
            const camTar = CameraManager.controls.target;

            // Project camera coordinate (x, z) on floor
            const cx = dx + camPos.x * scale;
            const cy = dy + camPos.z * scale;
            const tx = dx + camTar.x * scale;
            const ty = dy + camTar.z * scale;

            // Draw camera location dot
            this.ctx.fillStyle = '#10b981'; // Green dot
            this.ctx.shadowColor = '#10b981';
            this.ctx.shadowBlur = 8;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, 4, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0; // reset

            // Draw camera heading line pointing at target
            this.ctx.strokeStyle = '#10b981';
            this.ctx.lineWidth = 1;
            this.ctx.setLineDash([3, 2]); // dotted line
            this.ctx.beginPath();
            this.ctx.moveTo(cx, cy);
            this.ctx.lineTo(tx, ty);
            this.ctx.stroke();
            this.ctx.setLineDash([]); // reset
        }

        this.ctx.restore();
    }

    _onCanvasClick(e) {
        if (!window.StateStore || !window.CameraManager) return;

        const state = StateStore.getState();
        const { length, width } = state.dimensions;
        if (length <= 0 || width <= 0) return;

        const rect = this.canvas.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;

        // Scaling constants
        const margin = 6;
        const availW = this.canvas.width - margin * 2;
        const availH = this.canvas.height - margin * 2;
        const baseScale = Math.min(availW / length, availH / width);
        const scale = baseScale * this.zoomLevel;

        const dx = (this.canvas.width - length * scale) / 2;
        const dy = (this.canvas.height - width * scale) / 2;

        // Convert clicked canvas coordinate to 3D X/Z coordinates
        const clickX = (clientX - dx) / scale;
        const clickZ = (clientY - dy) / scale;

        // Clamp to warehouse dimensions
        const targetX = Math.max(0, Math.min(length, clickX));
        const targetZ = Math.max(0, Math.min(width, clickZ));

        // Animate camera controls target smoothly
        if (CameraManager.controls) {
            const target = new THREE.Vector3(targetX, 0, targetZ);
            const offset = CameraManager.camera.position.clone().sub(CameraManager.controls.target);
            const position = target.clone().add(offset);
            CameraManager._animatePosition(position, target);
        }
    }
}

window.MinimapEngine = new MinimapEngineClass();
document.addEventListener('DOMContentLoaded', () => MinimapEngine.init());
