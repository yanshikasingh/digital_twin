/**
 * engines/SelectionEngine.js
 *
 * Coordinates cursor raycasting and selection logic.
 */
class SelectionEngineClass {
    constructor() {
        this.raycaster = null;
        this.camera = null;
        this.domElement = null;

        this.marqueeStart = { x: 0, y: 0 };
        this.marqueeDiv = null;
        this.isMarqueeActive = false;

        if (window.THREE) {
            this.raycaster = new THREE.Raycaster();
        }
    }

    init(camera, domElement) {
        this.camera = camera;
        this.domElement = domElement;

        // Hook selection marquee events
        this.domElement.addEventListener('mousedown', (e) => {
            if (e.shiftKey && e.button === 0) {
                // Don't start a marquee while the measure tool is capturing points
                if (window.InteractionEngine && InteractionEngine.isMeasuring) return;
                this._startMarquee(e);
            }
        });
        window.addEventListener('mousemove', (e) => this._updateMarquee(e));
        window.addEventListener('mouseup', (e) => this._endMarquee(e));
    }

    /**
     * Cast ray and select closest entity.
     * @param {number} clientX
     * @param {number} clientY
     * @param {THREE.Object3D[]} meshes
     * @param {boolean} isMultiSelect
     * @returns {string|null} Entity ID
     */
    selectAt(clientX, clientY, meshes, isMultiSelect = false) {
        if (!this.raycaster || !this.camera || !this.domElement) return null;

        const ndc = CoordinateConverter.screenToNDC(clientX, clientY, this.domElement);
        const mouseVec = new THREE.Vector2(ndc.x, ndc.y);
        
        this.raycaster.setFromCamera(mouseVec, this.camera);
        const intersects = this.raycaster.intersectObjects(meshes, true);

        let entityId = null;
        if (intersects.length > 0) {
            let obj = intersects[0].object;
            while (obj && !obj.userData.id) {
                obj = obj.parent;
            }
            if (obj && obj.userData.id) {
                entityId = obj.userData.id;
            }
        }

        // Prevent selection of locked layer objects
        if (entityId && this._isEntityLayerLocked(entityId)) {
            return null;
        }

        if (isMultiSelect) {
            this.toggleSelection(entityId);
        } else {
            this.setSelection(entityId);
        }
        return entityId;
    }

    toggleSelection(entityId) {
        if (!entityId) return;
        if (window.StateStore) {
            const state = StateStore.getState();
            let currentIds = state.selection.selectedEntityIds || [];
            
            if (currentIds.length === 0 && state.selection.selectedEntityId) {
                currentIds = [state.selection.selectedEntityId];
            }

            if (currentIds.includes(entityId)) {
                currentIds = currentIds.filter(id => id !== entityId);
            } else {
                currentIds.push(entityId);
            }

            const primaryId = currentIds[currentIds.length - 1] || null;
            
            const prevSelection = state.selection || {};
            let focusMode = prevSelection.focusMode || false;
            let focusedRackId = prevSelection.focusedRackId || null;

            if (primaryId === null) {
                focusMode = false;
                focusedRackId = null;
            } else {
                const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
                const entity = entities.find(e => e.id === primaryId);
                const isZone = (state.zones || []).some(z => z.id === primaryId);
                
                if (isZone || (entity && entity.type !== 'rack' && entity.type !== 'shelf' && entity.type !== 'slot')) {
                    focusMode = false;
                    focusedRackId = null;
                } else if (entity && entity.type === 'rack') {
                    focusMode = true;
                    focusedRackId = primaryId;
                }
            }

            StateStore.setState({
                selection: {
                    selectedEntityId: primaryId,
                    selectedEntityIds: currentIds,
                    focusMode: focusMode,
                    focusedRackId: focusedRackId
                }
            });

            if (window.EventBus) {
                window.EventBus.publish('selection:changed', primaryId);
            }
        }
    }

    setSelection(entityIdOrIds) {
        if (window.StateStore) {
            let ids = [];
            let primaryId = null;
            if (Array.isArray(entityIdOrIds)) {
                ids = entityIdOrIds;
                primaryId = ids[ids.length - 1] || null;
            } else if (entityIdOrIds) {
                ids = [entityIdOrIds];
                primaryId = entityIdOrIds;
            }

            const state = StateStore.getState();
            const prevSelection = state.selection || {};

            let focusMode = prevSelection.focusMode || false;
            let focusedRackId = prevSelection.focusedRackId || null;

            if (primaryId === null) {
                focusMode = false;
                focusedRackId = null;
            } else {
                const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
                const entity = entities.find(e => e.id === primaryId);
                const isZone = (state.zones || []).some(z => z.id === primaryId);
                
                if (isZone || (entity && entity.type !== 'rack' && entity.type !== 'shelf' && entity.type !== 'slot')) {
                    focusMode = false;
                    focusedRackId = null;
                } else if (entity && entity.type === 'rack') {
                    focusMode = true;
                    focusedRackId = primaryId;
                }
            }

            StateStore.setState({
                selection: {
                    selectedEntityId: primaryId,
                    selectedEntityIds: ids,
                    focusMode: focusMode,
                    focusedRackId: focusedRackId
                }
            });
            
            if (window.EventBus) {
                window.EventBus.publish('selection:changed', primaryId);
            }
        }
    }

    _startMarquee(e) {
        this.marqueeStart = { x: e.clientX, y: e.clientY };
        this.marqueeDiv = document.createElement('div');
        this.marqueeDiv.className = 'selection-marquee';
        this.marqueeDiv.style.left = `${e.clientX}px`;
        this.marqueeDiv.style.top = `${e.clientY}px`;
        this.marqueeDiv.style.width = '0px';
        this.marqueeDiv.style.height = '0px';
        document.body.appendChild(this.marqueeDiv);
        this.isMarqueeActive = true;
        if (window.CameraManager && CameraManager.controls) {
            CameraManager.controls.enabled = false;
        }
    }

    _updateMarquee(e) {
        if (!this.isMarqueeActive || !this.marqueeDiv) return;
        const currentX = e.clientX;
        const currentY = e.clientY;

        const left = Math.min(this.marqueeStart.x, currentX);
        const top = Math.min(this.marqueeStart.y, currentY);
        const width = Math.abs(this.marqueeStart.x - currentX);
        const height = Math.abs(this.marqueeStart.y - currentY);

        this.marqueeDiv.style.left = `${left}px`;
        this.marqueeDiv.style.top = `${top}px`;
        this.marqueeDiv.style.width = `${width}px`;
        this.marqueeDiv.style.height = `${height}px`;
    }

    _endMarquee(e) {
        if (!this.isMarqueeActive || !this.marqueeDiv) return;
        this.isMarqueeActive = false;
        if (window.CameraManager && CameraManager.controls) {
            CameraManager.controls.enabled = true;
        }

        const left = parseFloat(this.marqueeDiv.style.left);
        const top = parseFloat(this.marqueeDiv.style.top);
        const width = parseFloat(this.marqueeDiv.style.width);
        const height = parseFloat(this.marqueeDiv.style.height);
        
        this.marqueeDiv.remove();
        this.marqueeDiv = null;

        if (width < 5 && height < 5) return;

        const right = left + width;
        const bottom = top + height;

        const selectedIds = [];
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const zones = window.StateStore ? (window.StateStore.getState().zones || []) : [];
        
        const allCandidates = entities.map(ent => ({
            id: ent.id,
            worldPos: new THREE.Vector3(
                ent.transform.position.x,
                0.0,
                ent.transform.position.z
            )
        })).concat(zones.map(z => ({
            id: z.id,
            worldPos: new THREE.Vector3(
                z.geometry.center.x,
                0.0,
                z.geometry.center.z
            )
        })));

        allCandidates.forEach(cand => {
            if (this._isEntityLayerLocked(cand.id)) return;
            const screenPos = this.worldToScreen(cand.worldPos);
            if (screenPos.z <= 1) {
                if (screenPos.x >= left && screenPos.x <= right && screenPos.y >= top && screenPos.y <= bottom) {
                    selectedIds.push(cand.id);
                }
            }
        });

        // Resolve shelves/slots to their parent rack (unless in rack focus mode)
        const resolved = selectedIds.map(id => this._resolveTargetId(id));
        this.setSelection([...new Set(resolved)]);
    }

    /**
     * Map a marquee-selected id to its editable target (parent rack for
     * shelves/slots when not in rack focus mode).
     */
    _resolveTargetId(id) {
        const state = window.StateStore ? window.StateStore.getState() : null;
        const inFocusMode = state && state.selection && state.selection.focusMode;
        if (inFocusMode) return id;

        const entity = (window.LayoutEngine ? window.LayoutEngine.getEntities() : []).find(e => e.id === id);
        if (entity && (entity.type === 'shelf' || entity.type === 'slot')) {
            let parentId = entity.parent_id;
            while (parentId) {
                const parent = ObjectRegistry.get(parentId);
                if (parent && parent.type === 'rack') return parentId;
                parentId = parent ? parent.parent_id : null;
            }
        }
        return id;
    }

    _isEntityLayerLocked(id) {
        if (!id) return false;
        if (!window.StateStore) return false;
        const state = StateStore.getState();
        
        // Find if it's a zone (Storage Area)
        const isZone = (state.zones || []).some(z => z.id === id);
        let layerId = null;
        
        // Find if it's a product instance
        const isProduct = state.workspaceSettings && state.workspaceSettings.productPlacements && state.workspaceSettings.productPlacements.some(p => p.id === id);

        if (isProduct) {
            layerId = 'shelves'; // Products share lock status with shelves
        } else if (isZone) {
            layerId = 'zones';
        } else {
            const entity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === id) : null;
            if (entity) {
                if (entity.type === 'rack') layerId = 'racks';
                else if (entity.type === 'shelf') layerId = 'shelves';
                else if (entity.type === 'slot') layerId = 'shelves'; // slots belong to shelves/slots
                else if (entity.type === 'gate') layerId = 'gates';
                else if (entity.render && entity.render.layer) layerId = entity.render.layer;
            }
        }
        
        if (!layerId) return false;
        const layer = (state.layers || []).find(l => l.id === layerId);
        return layer ? !!layer.locked : false;
    }

    worldToScreen(worldPos) {
        if (!this.camera || !this.domElement) return { x: 0, y: 0, z: 2 };
        const tempV = new THREE.Vector3().copy(worldPos).project(this.camera);
        const rect = this.domElement.getBoundingClientRect();
        const x = (tempV.x * 0.5 + 0.5) * rect.width + rect.left;
        const y = (tempV.y * -0.5 + 0.5) * rect.height + rect.top;
        return { x, y, z: tempV.z };
    }
}

window.SelectionEngine = new SelectionEngineClass();
