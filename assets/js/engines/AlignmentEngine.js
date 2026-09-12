/**
 * engines/AlignmentEngine.js
 *
 * Calculations for aligning and distributing multi-selected entities and zones.
 */
class AlignmentEngineClass {
    /**
     * Parse layout bounds for all selected items.
     * @returns {Object[]} Selection bounds models
     */
    _getSelectedItems() {
        if (!window.StateStore) return [];
        const state = StateStore.getState();
        const selectedIds = state.selection.selectedEntityIds || [];
        if (selectedIds.length <= 1) return [];

        return selectedIds.map(id => {
            const entity = ObjectRegistry.get(id);
            const zone = (state.zones || []).find(z => z.id === id);
            
            if (entity) {
                const pos = entity.transform.position;
                const len = entity.geometry.length;
                const wid = entity.geometry.width;
                return {
                    id,
                    type: 'entity',
                    entity,
                    cx: pos.x,
                    cz: pos.z,
                    length: len,
                    width: wid,
                    minX: pos.x - len / 2,
                    maxX: pos.x + len / 2,
                    minZ: pos.z - wid / 2,
                    maxZ: pos.z + wid / 2
                };
            } else if (zone) {
                const center = zone.geometry.center;
                const xs = zone.geometry.polygon.map(p => p.x);
                const zs = zone.geometry.polygon.map(p => p.z);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                const minZ = Math.min(...zs);
                const maxZ = Math.max(...zs);
                const len = maxX - minX;
                const wid = maxZ - minZ;
                return {
                    id,
                    type: 'zone',
                    zone,
                    cx: center.x,
                    cz: center.z,
                    length: len,
                    width: wid,
                    minX,
                    maxX,
                    minZ,
                    maxZ
                };
            }
            return null;
        }).filter(Boolean);
    }

    /**
     * Apply alignment translations and register to HistoryService.
     * @param {Object[]} items 
     * @param {Function} calculator 
     */
    _applyAlignment(items, calculator) {
        const commands = [];

        items.forEach(item => {
            const targets = calculator(item);
            if (item.type === 'entity') {
                const oldPos = { ...item.entity.transform.position };
                const newPos = { x: targets.x, y: 0.0, z: targets.z };
                
                commands.push(new MoveEntityCommand(item.id, oldPos, newPos));
            } else if (item.type === 'zone') {
                const dx = targets.x - item.cx;
                const dz = targets.z - item.cz;
                const oldPoly = JSON.parse(JSON.stringify(item.zone.geometry.polygon));
                const newPoly = oldPoly.map(p => ({ x: p.x + dx, z: p.z + dz }));

                const oldData = {
                    geometry: {
                        center: { x: item.cx, z: item.cz },
                        area: item.zone.geometry.area,
                        polygon: oldPoly
                    }
                };
                const newData = {
                    geometry: {
                        center: { x: targets.x, z: targets.z },
                        area: item.zone.geometry.area,
                        polygon: newPoly
                    }
                };
                commands.push(new UpdateZoneCommand(item.id, oldData, newData));
            }
        });

        if (commands.length > 0) {
            const composite = new CompositeCommand(commands);
            HistoryService.execute(composite);
            window.EventBus.publish('layout:loaded');
        }
    }

    alignLeft() {
        const items = this._getSelectedItems();
        if (items.length === 0) return;

        const globalMinX = Math.min(...items.map(item => item.minX));
        this._applyAlignment(items, (item) => ({
            x: globalMinX + item.length / 2,
            z: item.cz
        }));
    }

    alignRight() {
        const items = this._getSelectedItems();
        if (items.length === 0) return;

        const globalMaxX = Math.max(...items.map(item => item.maxX));
        this._applyAlignment(items, (item) => ({
            x: globalMaxX - item.length / 2,
            z: item.cz
        }));
    }

    alignFront() {
        const items = this._getSelectedItems();
        if (items.length === 0) return;

        const globalMinZ = Math.min(...items.map(item => item.minZ));
        this._applyAlignment(items, (item) => ({
            x: item.cx,
            z: globalMinZ + item.width / 2
        }));
    }

    alignBack() {
        const items = this._getSelectedItems();
        if (items.length === 0) return;

        const globalMaxZ = Math.max(...items.map(item => item.maxZ));
        this._applyAlignment(items, (item) => ({
            x: item.cx,
            z: globalMaxZ - item.width / 2
        }));
    }

    alignCenter() {
        const items = this._getSelectedItems();
        if (items.length === 0) return;

        const avgX = items.reduce((acc, item) => acc + item.cx, 0) / items.length;
        const avgZ = items.reduce((acc, item) => acc + item.cz, 0) / items.length;
        this._applyAlignment(items, () => ({
            x: avgX,
            z: avgZ
        }));
    }

    distributeEvenly() {
        const items = this._getSelectedItems();
        if (items.length <= 2) return;

        const minX = Math.min(...items.map(item => item.cx));
        const maxX = Math.max(...items.map(item => item.cx));
        const minZ = Math.min(...items.map(item => item.cz));
        const maxZ = Math.max(...items.map(item => item.cz));

        const spanX = maxX - minX;
        const spanZ = maxZ - minZ;

        if (spanX >= spanZ) {
            items.sort((a, b) => a.cx - b.cx);
            const step = spanX / (items.length - 1);
            
            this._applyAlignment(items, (item) => {
                const targetX = minX + items.indexOf(item) * step;
                return { x: targetX, z: item.cz };
            });
        } else {
            items.sort((a, b) => a.cz - b.cz);
            const step = spanZ / (items.length - 1);
            
            this._applyAlignment(items, (item) => {
                const targetZ = minZ + items.indexOf(item) * step;
                return { x: item.cx, z: targetZ };
            });
        }
    }
}

window.AlignmentEngine = new AlignmentEngineClass();
