/**
 * engines/InteractionEngine.js
 *
 * Captures pointer, keyboard, and coordinate conversions events.
 */
class InteractionEngineClass {
    constructor() {
        this.domElement = null;
        this.camera = null;
        this.plane = null; // Horizontal ground intersection plane
        this.raycaster = null;
        this.measurePoints = [];
        this.isMeasuring = false;

        if (window.THREE) {
            this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
            this.raycaster = new THREE.Raycaster();
        }
        this.isMouseOverDashboard = false;
        this.hoverHideTimeout = null;
    }

    init(camera, domElement) {
        this.camera = camera;
        this.domElement = domElement;

        this.isDragging = false;
        this.draggedEntityId = null;
        this.dragOffset = new THREE.Vector3();
        this.dragStartPositions = new Map();
        this._hoverThrottleLast = 0;
        this._lastHoveredId = null;

        // Hook interaction listeners
        this.domElement.addEventListener('mousedown', (e) => this._onMouseDown(e));
        this.domElement.addEventListener('mousemove', (e) => this._onMouseMove(e));
        this.domElement.addEventListener('mouseup', (e) => this._onMouseUp(e));
        this.domElement.addEventListener('click', (e) => this._onClick(e));
        this.domElement.addEventListener('dblclick', (e) => this._onDblClick(e));
        this.domElement.addEventListener('mouseleave', () => this._onMouseLeave());
        this.domElement.addEventListener('contextmenu', (e) => this._onContextMenu(e));

        // Hook HTML5 Drag & Drop for Product Library drag in 3D
        this.domElement.addEventListener('dragover', (e) => {
            e.preventDefault();
            const slotId = this._raycastSlot(e.clientX, e.clientY);
            if (slotId) {
                const slotMesh = SceneBuilder.entityMeshes.get(slotId);
                SceneBuilder.updateHoverHighlight(slotId, slotMesh);
                if (window.draggedSku) {
                    SceneBuilder.showProductDragPreview(window.draggedSku, slotId);
                }
            } else {
                SceneBuilder.updateHoverHighlight(null, null);
                SceneBuilder.hideProductDragPreview();
            }
        });

        this.domElement.addEventListener('dragleave', () => {
            SceneBuilder.updateHoverHighlight(null, null);
            SceneBuilder.hideProductDragPreview();
        });

        this.domElement.addEventListener('drop', (e) => {
            e.preventDefault();
            const sku = e.dataTransfer.getData('text/plain') || window.draggedSku;
            const slotId = this._raycastSlot(e.clientX, e.clientY);
            SceneBuilder.updateHoverHighlight(null, null);
            SceneBuilder.hideProductDragPreview();
            if (slotId && sku) {
                const placement = {
                    id: 'placement_' + Math.random().toString(36).substr(2, 9),
                    sku: sku,
                    slotId: slotId
                };
                if (window.HistoryService) {
                    HistoryService.execute(new PlaceProductCommand(placement));
                }
            }
            window.draggedSku = null;
        });
    }

    _onMouseLeave() {
        this._lastHoveredId = null;
        this.domElement.style.cursor = 'default';
        if (window.SceneBuilder) {
            window.SceneBuilder.updateHoverHighlight(null, null);
        }
        this._updateHoverDashboard(null, null, 0, 0);
    }

    _onMouseDown(e) {
        if (!this.camera || !this.domElement || this.isMeasuring) return;
        // Shift+drag is reserved for the marquee (box) selection tool
        if (e.shiftKey && e.button === 0) return;

        const ndc = CoordinateConverter.screenToNDC(e.clientX, e.clientY, this.domElement);
        const mouseVec = new THREE.Vector2(ndc.x, ndc.y);
        this.raycaster.setFromCamera(mouseVec, this.camera);

        const meshes = Array.from(SceneBuilder.entityMeshes.values())
            .concat(Array.from(SceneBuilder.zoneMeshes.values()));
        const intersects = this.raycaster.intersectObjects(meshes, true);

        if (intersects.length > 0) {
            let obj = intersects[0].object;
            while (obj && !obj.userData.id) {
                obj = obj.parent;
            }
            if (obj && obj.userData.id) {
                const entityId = obj.userData.id;
                
                // Block drag if entity's layer is locked
                if (this._isEntityLocked(entityId)) {
                    return;
                }

                // Intercept if clicking a placed product instance
                const state = StateStore.getState();
                const isProduct = state.workspaceSettings && state.workspaceSettings.productPlacements && state.workspaceSettings.productPlacements.some(p => p.id === entityId);
                if (isProduct) {
                    this.isDraggingProduct = true;
                    this.draggedProductId = entityId;
                    this.draggedProductMesh = obj;
                    
                    if (CameraManager.controls) {
                        CameraManager.controls.enabled = false;
                    }
                    e.stopPropagation();
                    return;
                }
                const entity = ObjectRegistry.get(entityId) || (StateStore.getState().zones || []).find(z => z.id === entityId);
                
                let dragTargetId = entityId;
                let dragTargetMesh = obj;

                // If it is a shelf or slot, resolve back to its parent Rack unless we are in Focus Mode
                const inFocusMode = state.selection && state.selection.focusMode;
                
                if (entity && (entity.type === 'shelf' || entity.type === 'slot') && !inFocusMode) {
                    let parentId = entity.parent_id;
                    while (parentId) {
                        const parent = ObjectRegistry.get(parentId);
                        if (parent && parent.type === 'rack') {
                            dragTargetId = parentId;
                            dragTargetMesh = SceneBuilder.entityMeshes.get(parentId);
                            break;
                        }
                        parentId = parent ? parent.parent_id : null;
                    }
                }

                if (inFocusMode) {
                    const focusRackId = state.selection.focusedRackId;
                    const isFocusRack = (dragTargetId === focusRackId);
                    
                    const dragEntity = ObjectRegistry.get(dragTargetId);
                    const isChildShelf = (dragEntity && dragEntity.type === 'shelf' && dragEntity.parent_id === focusRackId);
                    const isChildSlot = (dragEntity && dragEntity.type === 'slot' && dragEntity.parent_id && dragEntity.parent_id.startsWith(`shelf_${focusRackId}`));
                    
                    if (!isFocusRack && !isChildShelf && !isChildSlot) {
                        e.stopPropagation();
                        return;
                    }
                }

                this.isDragging = true;
                this.draggedEntityId = dragTargetId;
                
                if (window.SceneBuilder) {
                    window.SceneBuilder.showDragGhost(dragTargetId);
                }
                
                const dragEntity = ObjectRegistry.get(dragTargetId);
                if (dragEntity && dragEntity.type === 'shelf') {
                    this.isDraggingShelf = true;
                    this.dragStartClientY = e.clientY;
                    this.dragStartShelfY = dragEntity.transform.position.y;
                } else {
                    this.isDraggingShelf = false;
                }

                // Snapshot drag-start positions for undo/redo
                const selState = StateStore.getState();
                const selIds = selState.selection.selectedEntityIds || [];
                const idsToCapture = selIds.includes(dragTargetId) ? selIds : [...selIds, dragTargetId];
                this.dragStartPositions = new Map();
                idsToCapture.forEach(capId => {
                    const capEnt = ObjectRegistry.get(capId);
                    const capZone = (selState.zones || []).find(z => z.id === capId);
                    if (capEnt) {
                        this.dragStartPositions.set(capId, {
                            pos: { x: capEnt.transform.position.x, y: capEnt.transform.position.y, z: capEnt.transform.position.z }
                        });
                    } else if (capZone) {
                        this.dragStartPositions.set(capId, {
                            zone: true,
                            center: { x: capZone.geometry.center.x, z: capZone.geometry.center.z },
                            geometry: {
                                center: { x: capZone.geometry.center.x, z: capZone.geometry.center.z },
                                area: capZone.geometry.area,
                                polygon: JSON.parse(JSON.stringify(capZone.geometry.polygon))
                            }
                        });
                    }
                });
                if (this.isDraggingShelf) {
                    LayoutEngine.getEntities().forEach(capEnt => {
                        if (capEnt.type === 'slot' && capEnt.parent_id === dragTargetId) {
                            this.dragStartPositions.set(capEnt.id, {
                                pos: { x: capEnt.transform.position.x, y: capEnt.transform.position.y, z: capEnt.transform.position.z }
                            });
                        }
                    });
                }
                if (dragEntity && dragEntity.type === 'rack') {
                    LayoutEngine.getEntities().forEach(capEnt => {
                        if (capEnt.type === 'shelf' && capEnt.parent_id === dragTargetId) {
                            this.dragStartPositions.set(capEnt.id, {
                                pos: { x: capEnt.transform.position.x, y: capEnt.transform.position.y, z: capEnt.transform.position.z }
                            });
                        } else if (capEnt.type === 'slot' && capEnt.parent_id && capEnt.parent_id.startsWith('shelf_' + dragTargetId)) {
                            this.dragStartPositions.set(capEnt.id, {
                                pos: { x: capEnt.transform.position.x, y: capEnt.transform.position.y, z: capEnt.transform.position.z }
                            });
                        }
                    });
                }

                if (e.ctrlKey) {
                    SelectionEngine.toggleSelection(dragTargetId);
                } else {
                    const currentIds = state.selection.selectedEntityIds || [];
                    if (!currentIds.includes(dragTargetId)) {
                        SelectionEngine.setSelection(dragTargetId);
                    }
                }

                if (CameraManager.controls) {
                    CameraManager.controls.enabled = false;
                }

                const target = new THREE.Vector3();
                if (this.raycaster.ray.intersectPlane(this.plane, target)) {
                    if (dragTargetMesh) {
                        this.dragOffset.copy(dragTargetMesh.position).sub(target);
                    }
                }
                e.stopPropagation();
            }
        }
    }

    _onMouseMove(e) {
        if (!this.camera || !this.domElement) return;

        const ndc = CoordinateConverter.screenToNDC(e.clientX, e.clientY, this.domElement);
        const mouseVec = new THREE.Vector2(ndc.x, ndc.y);
        this.raycaster.setFromCamera(mouseVec, this.camera);
        
        // Hover highlight check when not dragging (throttled, only on id change)
        if (!this.isDragging && window.SceneBuilder) {
            const now = performance.now();
            if (now - this._hoverThrottleLast > 40) {
                this._hoverThrottleLast = now;
                const meshes = Array.from(SceneBuilder.entityMeshes.values())
                    .concat(Array.from(SceneBuilder.zoneMeshes.values()));
                
                // Add products to raycasting list
                const productGroup = SceneBuilder.scene.getObjectByName('products_layer');
                const products = productGroup ? productGroup.children : [];
                const rayMeshes = meshes.concat(products);

                const intersects = this.raycaster.intersectObjects(rayMeshes, true);

                let hoveredId = null;
                let hoveredMesh = null;
                if (intersects.length > 0) {
                    let obj = intersects[0].object;
                    const hitPoint = intersects[0].point;
                    const dist = this.camera.position.distanceTo(hitPoint);
                    
                    while (obj && !obj.userData.id) {
                        obj = obj.parent;
                    }
                    if (obj && obj.userData.id) {
                        const id = obj.userData.id;
                        const ent = window.ObjectRegistry ? window.ObjectRegistry.get(id) : null;
                        const isProduct = obj.userData.type === 'product';
                        
                        if (dist > 35 && (isProduct || (ent && (ent.type === 'shelf' || ent.type === 'slot')))) {
                            // Resolve to parent rack when zoomed out
                            const rackId = this._getParentRackId(id);
                            if (rackId) {
                                hoveredId = rackId;
                                hoveredMesh = window.SceneBuilder.entityMeshes.get(rackId) || obj;
                            } else {
                                hoveredId = id;
                                hoveredMesh = obj;
                            }
                        } else {
                            hoveredId = id;
                            hoveredMesh = obj;
                        }
                    }
                }
                this.domElement.style.cursor = hoveredId ? 'pointer' : 'default';
                if (hoveredId !== this._lastHoveredId) {
                    this._lastHoveredId = hoveredId;
                    window.SceneBuilder.updateHoverHighlight(hoveredId, hoveredMesh);
                }
                this._updateHoverDashboard(hoveredId, hoveredMesh, e.clientX, e.clientY);
            }
        } else {
            this._updateHoverDashboard(null, null, 0, 0);
        }

        const target = new THREE.Vector3();
        const intersect = this.raycaster.ray.intersectPlane(this.plane, target);

        if (intersect) {
            const snapX = GridEngine.snapValue(target.x);
            const snapZ = GridEngine.snapValue(target.z);

            // Live preview while the measure tool is awaiting its second point
            if (this.isMeasuring && this.measurePoints.length === 1) {
                const hoverMeshes = Array.from(SceneBuilder.entityMeshes.values())
                    .concat(Array.from(SceneBuilder.zoneMeshes.values()));
                const intersects = this.raycaster.intersectObjects(hoverMeshes, true);
                
                let hoverId = null;
                if (intersects.length > 0) {
                    let obj = intersects[0].object;
                    while (obj && !obj.userData.id) {
                        obj = obj.parent;
                    }
                    if (obj && obj.userData.id) {
                        hoverId = obj.userData.id;
                    }
                }
                
                let clearDist = null;
                this.measureEntities = this.measureEntities || [];
                if (this.measureEntities[0] && hoverId && this.measureEntities[0] !== hoverId) {
                    const entA = ObjectRegistry.get(this.measureEntities[0]) || (StateStore.getState().zones || []).find(z => z.id === this.measureEntities[0]);
                    const entB = ObjectRegistry.get(hoverId) || (StateStore.getState().zones || []).find(z => z.id === hoverId);
                    if (entA && entB) {
                        const polyA = GeometryEngine.getCorners2D(entA);
                        const polyB = GeometryEngine.getCorners2D(entB);
                        clearDist = GeometryEngine.minDistanceBetweenPolygons(polyA, polyB);
                    }
                }

                if (window.EventBus) {
                    window.EventBus.publish('measure:preview', {
                        from: this.measurePoints[0],
                        to: new Vector2(target.x, target.z),
                        hoverEntityId: hoverId,
                        clearance: clearDist
                    });
                }
            }
            
            if (window.EventBus) {
                window.EventBus.publish('pointer:moved', {
                    raw: target,
                    snapped: new Vector3(snapX, 0, snapZ)
                });
            }

            if (this.isDraggingProduct) {
                const hoverSlotId = this._raycastSlot(e.clientX, e.clientY);
                if (hoverSlotId) {
                    const slotMesh = SceneBuilder.entityMeshes.get(hoverSlotId);
                    SceneBuilder.updateHoverHighlight(hoverSlotId, slotMesh);
                    const state = StateStore.getState();
                    const placement = state.workspaceSettings.productPlacements.find(p => p.id === this.draggedProductId);
                    if (placement) {
                        SceneBuilder.showProductDragPreview(placement.sku, hoverSlotId);
                    }
                } else {
                    SceneBuilder.updateHoverHighlight(null, null);
                    SceneBuilder.hideProductDragPreview();
                }
                return;
            }

            if (this.isDragging && this.draggedEntityId) {
                if (this.isDraggingShelf) {
                    const dy = (e.clientY - this.dragStartClientY) * -0.015;
                    let newY = this.dragStartShelfY + dy;
                    
                    const shelf = ObjectRegistry.get(this.draggedEntityId);
                    if (shelf) {
                        const rack = ObjectRegistry.get(shelf.parent_id);
                        if (rack) {
                            const maxH = rack.geometry.height;
                            newY = Math.max(0.1, Math.min(maxH - 0.1, newY));
                        }
                        
                        LayoutEngine.updateEntity(this.draggedEntityId, {
                            transform: {
                                position: { y: newY }
                            }
                        });

                        const slots = LayoutEngine.getEntities().filter(ent => ent.type === 'slot' && ent.parent_id === this.draggedEntityId);
                        slots.forEach(slot => {
                            LayoutEngine.updateEntity(slot.id, {
                                transform: {
                                    position: { y: newY + 0.1 }
                                }
                            });
                        });
                        
                        if (window.EventBus) window.EventBus.publish('layout:loaded');
                    }
                    if (window.SceneBuilder) window.SceneBuilder.updateDragGhost();
                    return;
                }
                let newPos = target.clone().add(this.dragOffset);
                const state = StateStore.getState();
                
                if (state.grid && state.grid.snap) {
                    newPos.x = GridEngine.snapValue(newPos.x);
                    newPos.z = GridEngine.snapValue(newPos.z);
                }

                const { length, width } = state.dimensions;
                const currentIds = state.selection.selectedEntityIds || [];
                const multiDrag = currentIds.includes(this.draggedEntityId) && currentIds.length > 1;

                if (multiDrag) {
                    // Multi-dragging: compute delta from the active (primary) object
                    const activeEntity = ObjectRegistry.get(this.draggedEntityId);
                    const activeZone = (state.zones || []).find(z => z.id === this.draggedEntityId);
                    
                    const oldCenterX = activeEntity ? activeEntity.transform.position.x : (activeZone ? activeZone.geometry.center.x : 0);
                    const oldCenterZ = activeEntity ? activeEntity.transform.position.z : (activeZone ? activeZone.geometry.center.z : 0);
                    
                    const dx = newPos.x - oldCenterX;
                    const dz = newPos.z - oldCenterZ;

                    if (dx !== 0 || dz !== 0) {
                        currentIds.forEach(id => {
                            const ent = ObjectRegistry.get(id);
                            const z = (state.zones || []).find(zone => zone.id === id);

                            if (z) {
                                const half = this._getHalfExtents(z);
                                const clamped = this._clampInsideWarehouse(z.geometry.center.x + dx, z.geometry.center.z + dz, half.halfX, half.halfZ, length, width);
                                const actualDX = clamped.x - z.geometry.center.x;
                                const actualDZ = clamped.z - z.geometry.center.z;
                                
                                const newPoly = z.geometry.polygon.map(p => ({ x: p.x + actualDX, z: p.z + actualDZ }));
                                const updatedZones = StateStore.getState().zones.map(item => {
                                    if (item.id === id) {
                                        return Object.assign({}, item, {
                                            geometry: Object.assign({}, item.geometry, {
                                                center: { x: clamped.x, z: clamped.z },
                                                polygon: newPoly
                                            })
                                        });
                                    }
                                    return item;
                                });
                                StateStore.setState({ zones: updatedZones });
                            } else if (ent) {
                                const half = this._getHalfExtents(ent);
                                const clamped = this._clampInsideWarehouse(ent.transform.position.x + dx, ent.transform.position.z + dz, half.halfX, half.halfZ, length, width);
                                LayoutEngine.updateEntity(id, {
                                    transform: {
                                        position: { x: clamped.x, y: 0.0, z: clamped.z }
                                    }
                                });
                                if (ent.type === 'rack') {
                                    const mdx = clamped.x - ent.transform.position.x;
                                    const mdz = clamped.z - ent.transform.position.z;
                                    this._moveRackChildren(id, mdx, mdz);
                                }
                            }
                        });
                        if (window.EventBus) window.EventBus.publish('layout:loaded');
                    }
                } else {
                    // Single dragging
                    const zone = (state.zones || []).find(z => z.id === this.draggedEntityId);
                    if (zone) {
                        const half = this._getHalfExtents(zone);
                        const clamped = this._clampInsideWarehouse(newPos.x, newPos.z, half.halfX, half.halfZ, length, width);
                        newPos.x = clamped.x;
                        newPos.z = clamped.z;

                        const offsetDX = newPos.x - zone.geometry.center.x;
                        const offsetDZ = newPos.z - zone.geometry.center.z;
                        
                        const newPoly = zone.geometry.polygon.map(p => ({ x: p.x + offsetDX, z: p.z + offsetDZ }));
                        const updatedZones = state.zones.map(z => {
                            if (z.id === this.draggedEntityId) {
                                return Object.assign({}, z, {
                                    geometry: Object.assign({}, z.geometry, {
                                        center: { x: newPos.x, z: newPos.z },
                                        polygon: newPoly
                                    })
                                });
                            }
                            return z;
                        });
                        StateStore.setState({ zones: updatedZones });
                        if (window.EventBus) window.EventBus.publish('layout:loaded');
                        this._publishDragDistance(newPos.x, newPos.z);
                    } else {
                        const ent = ObjectRegistry.get(this.draggedEntityId);
                        if (ent) {
                            const half = this._getHalfExtents(ent);
                            const clamped = this._clampInsideWarehouse(newPos.x, newPos.z, half.halfX, half.halfZ, length, width);
                            newPos.x = clamped.x;
                            newPos.z = clamped.z;
                        }
                        const rackEnt = ObjectRegistry.get(this.draggedEntityId);
                        const oldX = rackEnt ? rackEnt.transform.position.x : 0;
                        const oldZ = rackEnt ? rackEnt.transform.position.z : 0;
                        LayoutEngine.updateEntity(this.draggedEntityId, {
                            transform: {
                                position: { x: newPos.x, y: 0.0, z: newPos.z }
                            }
                        });
                        if (rackEnt && rackEnt.type === 'rack' && (newPos.x !== oldX || newPos.z !== oldZ)) {
                            this._moveRackChildren(this.draggedEntityId, newPos.x - oldX, newPos.z - oldZ);
                        }
                        this._publishDragDistance(newPos.x, newPos.z);
                    }
                }
                if (window.SceneBuilder) window.SceneBuilder.updateDragGhost();
            }
        }
    }

    _onMouseUp(e) {
        if (this.isDragging) {
            this.isDragging = false;
            this.draggedEntityId = null;
            this.isDraggingShelf = false;
            if (window.SceneBuilder) {
                window.SceneBuilder.hideDragGhost();
            }
            if (CameraManager.controls) {
                CameraManager.controls.enabled = true;
            }
            if (window.EventBus) {
                window.EventBus.publish('measure:drag_distance_end');
            }
            this._commitDragCommands();
            if (window.App) {
                window.App.isDirty = true;
            }
        }

        if (this.isDraggingProduct) {
            const destSlotId = this._raycastSlot(e.clientX, e.clientY);
            if (destSlotId) {
                const state = StateStore.getState();
                const placement = state.workspaceSettings?.productPlacements?.find(p => p.id === this.draggedProductId);
                if (placement && placement.slotId !== destSlotId) {
                    if (window.HistoryService) {
                        HistoryService.execute(new MoveProductCommand(this.draggedProductId, placement.slotId, destSlotId));
                    }
                }
            }
            this.isDraggingProduct = false;
            this.draggedProductId = null;
            this.draggedProductMesh = null;
            if (window.SceneBuilder) {
                window.SceneBuilder.updateHoverHighlight(null, null);
                window.SceneBuilder.hideProductDragPreview();
            }
            if (CameraManager.controls) {
                CameraManager.controls.enabled = true;
            }
            e.stopPropagation();
            return;
        }
    }

    /**
     * Push undoable move commands for everything moved during the last drag.
     */
    _commitDragCommands() {
        if (!this.dragStartPositions || this.dragStartPositions.size === 0) return;

        const state = StateStore.getState();
        const commands = [];

        this.dragStartPositions.forEach((startVal, id) => {
            const ent = ObjectRegistry.get(id);
            const zone = (state.zones || []).find(z => z.id === id);

            if (ent && startVal.pos) {
                const cur = ent.transform.position;
                if (cur.x !== startVal.pos.x || cur.y !== startVal.pos.y || cur.z !== startVal.pos.z) {
                    commands.push(new MoveEntityCommand(id, startVal.pos, { x: cur.x, y: cur.y, z: cur.z }));
                }
            } else if (zone && startVal.geometry) {
                const cur = zone.geometry;
                if (cur.center.x !== startVal.center.x || cur.center.z !== startVal.center.z) {
                    commands.push(new UpdateZoneCommand(
                        id,
                        { geometry: startVal.geometry },
                        {
                            geometry: {
                                center: { x: cur.center.x, z: cur.center.z },
                                area: cur.area,
                                polygon: JSON.parse(JSON.stringify(cur.polygon))
                            }
                        }
                    ));
                }
            }
        });

        if (commands.length > 0) {
            const composite = commands.length === 1 ? commands[0] : new CompositeCommand(commands);
            HistoryService.execute(composite);
        }
        this.dragStartPositions.clear();
    }

    _moveRackChildren(rackId, dx, dz) {
        if (!dx && !dz) return;
        if (window.LayoutEngine && typeof window.LayoutEngine.moveRackAssembly === 'function') {
            window.LayoutEngine.moveRackAssembly(rackId, dx, dz, 0);
        }
    }

    /**
     * Compute the axis-aligned half-extents of an entity or zone footprint.
     * Entities are rotated into the X/Z plane based on their Y rotation.
     */
    _getHalfExtents(item) {
        if (item && item.transform) {
            const ry = item.transform.rotation ? item.transform.rotation.y || 0 : 0;
            const halfL = (item.geometry && item.geometry.length ? item.geometry.length : 0) / 2;
            const halfW = (item.geometry && item.geometry.width ? item.geometry.width : 0) / 2;
            const cosA = Math.abs(Math.cos(ry));
            const sinA = Math.abs(Math.sin(ry));
            return {
                halfX: cosA * halfL + sinA * halfW,
                halfZ: sinA * halfL + cosA * halfW
            };
        }
        // Zone: use its polygon bounding box
        const polygon = (item && item.geometry && item.geometry.polygon) || [];
        if (polygon.length) {
            const xs = polygon.map(p => p.x);
            const zs = polygon.map(p => p.z);
            return {
                halfX: (Math.max(...xs) - Math.min(...xs)) / 2,
                halfZ: (Math.max(...zs) - Math.min(...zs)) / 2
            };
        }
        return { halfX: 0, halfZ: 0 };
    }

    /**
     * Publish the live box-to-box distance from the dragged entity to the
     * nearest other entity/zone so the UI can show it while dragging.
     */
    _publishDragDistance(x, z) {
        if (!window.EventBus || !window.StateStore) return;
        const state = StateStore.getState();
        const draggedId = this.draggedEntityId;
        const draggedEnt = ObjectRegistry.get(draggedId);
        const draggedHalf = draggedEnt ? this._getHalfExtents(draggedEnt) : { halfX: 0, halfZ: 0 };

        const boxDist = (bX, bZ, bHalf) => {
            const dx = Math.max(0, Math.abs(x - bX) - (draggedHalf.halfX + bHalf.halfX));
            const dz = Math.max(0, Math.abs(z - bZ) - (draggedHalf.halfZ + bHalf.halfZ));
            return Math.sqrt(dx * dx + dz * dz);
        };

        let nearestId = null;
        let nearestName = null;
        let nearestDist = Infinity;

        LayoutEngine.getEntities().forEach(e => {
            if (e.id === draggedId || e.type === 'shelf' || e.type === 'slot') return;
            const half = this._getHalfExtents(e);
            const d = boxDist(e.transform.position.x, e.transform.position.z, half);
            if (d < nearestDist) {
                nearestDist = d;
                nearestId = e.id;
                nearestName = e.metadata?.name || e.id;
            }
        });

        (state.zones || []).forEach(z => {
            if (z.id === draggedId) return;
            const half = this._getHalfExtents(z);
            const d = boxDist(z.geometry.center.x, z.geometry.center.z, half);
            if (d < nearestDist) {
                nearestDist = d;
                nearestId = z.id;
                nearestName = z.name || z.id;
            }
        });

        window.EventBus.publish('measure:drag_distance', {
            id: draggedId,
            x,
            z,
            nearestId,
            name: nearestName,
            distance: nearestDist === Infinity ? null : nearestDist
        });
    }

    /**
     * Clamp an object's center so its full footprint stays inside the warehouse.
     * If the object is larger than the warehouse, keep it centered.
     */
    _clampInsideWarehouse(x, z, halfX, halfZ, length, width, wallBuffer = 0.15) {
        const minX = halfX + wallBuffer;
        const maxX = length - halfX - wallBuffer;
        const minZ = halfZ + wallBuffer;
        const maxZ = width - halfZ - wallBuffer;
        return {
            x: maxX > minX ? Math.max(minX, Math.min(maxX, x)) : length / 2,
            z: maxZ > minZ ? Math.max(minZ, Math.min(maxZ, z)) : width / 2
        };
    }

    _onClick(e) {
        if (this.isMeasuring) {
            const ndc = CoordinateConverter.screenToNDC(e.clientX, e.clientY, this.domElement);
            const mouseVec = new THREE.Vector2(ndc.x, ndc.y);
            this.raycaster.setFromCamera(mouseVec, this.camera);

            const meshes = Array.from(SceneBuilder.entityMeshes.values())
                .concat(Array.from(SceneBuilder.zoneMeshes.values()));
            const intersects = this.raycaster.intersectObjects(meshes, true);
            
            let clickedEntityId = null;
            if (intersects.length > 0) {
                let obj = intersects[0].object;
                while (obj && !obj.userData.id) {
                    obj = obj.parent;
                }
                if (obj && obj.userData.id) {
                    clickedEntityId = obj.userData.id;
                }
            }

            const target = new THREE.Vector3();
            if (this.raycaster.ray.intersectPlane(this.plane, target)) {
                const point = new Vector2(target.x, target.z);
                this.measurePoints.push(point);
                this.measureEntities = this.measureEntities || [];
                this.measureEntities.push(clickedEntityId);

                if (window.Logger) {
                    Logger.info(`[InteractionEngine] Clicked point for measurement: (${point.x.toFixed(2)}m, ${point.y.toFixed(2)}m), Entity: ${clickedEntityId}`);
                }

                if (this.measurePoints.length === 2) {
                    const dist = GeometryEngine.distance2D(
                        this.measurePoints[0].x, this.measurePoints[0].y,
                        this.measurePoints[1].x, this.measurePoints[1].y
                    );
                    
                    let clearDist = null;
                    if (this.measureEntities[0] && this.measureEntities[1] && this.measureEntities[0] !== this.measureEntities[1]) {
                        const entA = ObjectRegistry.get(this.measureEntities[0]) || (StateStore.getState().zones || []).find(z => z.id === this.measureEntities[0]);
                        const entB = ObjectRegistry.get(this.measureEntities[1]) || (StateStore.getState().zones || []).find(z => z.id === this.measureEntities[1]);
                        if (entA && entB) {
                            const polyA = GeometryEngine.getCorners2D(entA);
                            const polyB = GeometryEngine.getCorners2D(entB);
                            clearDist = GeometryEngine.minDistanceBetweenPolygons(polyA, polyB);
                        }
                    }

                    if (window.EventBus) {
                        window.EventBus.publish('measure:completed', {
                            points: [...this.measurePoints],
                            distance: dist,
                            entityAId: this.measureEntities[0],
                            entityBId: this.measureEntities[1],
                            clearance: clearDist
                        });
                    }
                    this.measurePoints = [];
                    this.measureEntities = [];
                    this.isMeasuring = false;
                } else {
                    if (window.EventBus) {
                        window.EventBus.publish('measure:point_added', point);
                    }
                }
            }
        }
    }

    _isEntityLocked(id) {
        if (!id) return false;
        if (!window.StateStore) return false;
        const state = StateStore.getState();
        
        const isProduct = state.workspaceSettings && state.workspaceSettings.productPlacements && state.workspaceSettings.productPlacements.some(p => p.id === id);
        const isZone = (state.zones || []).some(z => z.id === id);
        let layerId = null;

        if (isProduct) {
            layerId = 'shelves';
        } else if (isZone) {
            layerId = 'zones';
        } else {
            const entity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === id) : null;
            if (entity) {
                if (entity.type === 'rack') layerId = 'racks';
                else if (entity.type === 'shelf') layerId = 'shelves';
                else if (entity.type === 'slot') layerId = 'shelves';
                else if (entity.type === 'gate') layerId = 'gates';
                else if (entity.render && entity.render.layer) layerId = entity.render.layer;
            }
        }
        if (!layerId) return false;
        const layer = (state.layers || []).find(l => l.id === layerId);
        return layer ? !!layer.locked : false;
    }

    _onContextMenu(e) {
        e.preventDefault();
        
        const ndc = CoordinateConverter.screenToNDC(e.clientX, e.clientY, this.domElement);
        const mouseVec = new THREE.Vector2(ndc.x, ndc.y);
        this.raycaster.setFromCamera(mouseVec, this.camera);
        
        const meshes = Array.from(SceneBuilder.entityMeshes.values())
            .concat(Array.from(SceneBuilder.zoneMeshes.values()));
        const intersects = this.raycaster.intersectObjects(meshes, true);
        
        let hitId = null;
        if (intersects.length > 0) {
            let obj = intersects[0].object;
            while (obj && !obj.userData.id) {
                obj = obj.parent;
            }
            if (obj && obj.userData.id) {
                hitId = obj.userData.id;
            }
        }

        if (window.EventBus) {
            window.EventBus.publish('ui:contextmenu', {
                clientX: e.clientX,
                clientY: e.clientY,
                entityId: hitId
            });
        }
    }

    toggleMeasurementTool(enable) {
        this.isMeasuring = enable;
        this.measurePoints = [];
        this.measureEntities = [];
        if (window.Logger) {
            Logger.info(`[InteractionEngine] Measurement tool: ${enable ? 'ENABLED' : 'DISABLED'}`);
        }
    }

    _onDblClick(e) {
        if (this.isMeasuring) return;
        const meshes = Array.from(SceneBuilder.entityMeshes.values())
            .concat(Array.from(SceneBuilder.zoneMeshes.values()));
        
        const productGroup = SceneBuilder.scene.getObjectByName('products_layer');
        const products = productGroup ? productGroup.children : [];
        const rayMeshes = meshes.concat(products);

        const selectedId = SelectionEngine.selectAt(e.clientX, e.clientY, rayMeshes);
        if (selectedId) {
            const entity = ObjectRegistry.get(selectedId);
            const state = StateStore.getState();
            const product = state.workspaceSettings?.productPlacements?.find(p => p.id === selectedId);

            if (product) {
                const mesh = SceneBuilder._productMeshes?.get(product.id);
                if (mesh) {
                    const worldPos = new THREE.Vector3();
                    mesh.getWorldPosition(worldPos);
                    const target = worldPos.clone();
                    const position = new THREE.Vector3(worldPos.x + 1.5, worldPos.y + 1.2, worldPos.z + 1.5);
                    CameraManager._animatePosition(position, target);
                }
            } else if (entity && entity.type === 'rack') {
                CameraManager.focusOnRack(entity);
                SceneBuilder.applyRackFocus(entity.id);
            } else if (entity && entity.type === 'shelf') {
                const target = new THREE.Vector3(entity.transform.position.x, entity.transform.position.y, entity.transform.position.z);
                const position = new THREE.Vector3(target.x + 3, target.y + 2, target.z + 3);
                CameraManager._animatePosition(position, target);
            } else if (entity) {
                const target = new THREE.Vector3(entity.transform.position.x, entity.geometry.height / 2, entity.transform.position.z);
                const position = new THREE.Vector3(target.x + 6, target.y + 4, target.z + 6);
                CameraManager._animatePosition(position, target);
                SceneBuilder.applyRackFocus(entity.id);
            }
        } else {
            const state = StateStore.getState();
            CameraManager.fitToWarehouse(state.dimensions.length, state.dimensions.width, state.dimensions.height);
            SceneBuilder.clearRackFocus();
        }
    }

    _updateHoverDashboard(hoveredId, hoveredMesh, clientX, clientY) {
        const dashboard = document.getElementById('floating-hover-dashboard');
        if (!dashboard) return;

        if (!hoveredId || !hoveredMesh) {
            dashboard.classList.add('hidden');
            return;
        }

        const state = StateStore.getState();
        const entity = ObjectRegistry.get(hoveredId);

        // Only show tooltip for racks
        if (!entity || entity.type !== 'rack') {
            dashboard.classList.add('hidden');
            return;
        }

        // Compute rack stats
        const shelves = LayoutEngine.getEntities().filter(e => e.type === 'shelf' && e.parent_id === entity.id);
        const shelfIds = shelves.map(s => s.id);
        const slots = LayoutEngine.getEntities().filter(e => e.type === 'slot' && shelfIds.includes(e.parent_id));
        const slotIds = slots.map(s => s.id);

        const placements = state.workspaceSettings?.productPlacements || [];
        const productsInRack = placements.filter(p => slotIds.includes(p.slotId));
        const inventoryInRack = (Array.isArray(state.inventory) ? state.inventory : [])
            .filter(il => slotIds.includes(il.entity_slot_id) && (parseInt(il.quantity) || 0) > 0);

        const occupiedCount = productsInRack.length + inventoryInRack.length;
        const occupancy = slots.length > 0 ? Math.round((occupiedCount / slots.length) * 100) : 0;

        const rackName = entity.metadata?.name || entity.id;
        const dotColor = occupancy > 85 ? '#ef4444' : (occupancy > 60 ? '#eab308' : '#22c55e');

        dashboard.innerHTML = `
            <span class="hover-tip-dot" style="background:${dotColor};"></span>
            <span class="hover-tip-name">${rackName}</span>
            <span class="hover-tip-sep">·</span>
            <span class="hover-tip-stat">${shelves.length} shelves</span>
            <span class="hover-tip-sep">·</span>
            <span class="hover-tip-stat">${occupancy}%</span>
        `;

        // Position near cursor
        const rect = this.domElement.getBoundingClientRect();
        const tipW = 220;
        const tipH = 32;
        let left = clientX - rect.left + 16;
        let top = clientY - rect.top - tipH - 8;

        if (left + tipW > rect.width) left = clientX - rect.left - tipW - 16;
        if (top < 4) top = clientY - rect.top + 16;

        dashboard.style.left = `${left}px`;
        dashboard.style.top = `${top}px`;
        dashboard.classList.remove('hidden');
    }

    /**
     * Raycast helper to find slot entity under coordinate.
     */
    _raycastSlot(clientX, clientY) {
        if (!this.raycaster || !this.camera || !this.domElement) return null;
        const ndc = CoordinateConverter.screenToNDC(clientX, clientY, this.domElement);
        const mouseVec = new THREE.Vector2(ndc.x, ndc.y);
        this.raycaster.setFromCamera(mouseVec, this.camera);
        
        const meshes = Array.from(SceneBuilder.entityMeshes.values());
        const intersects = this.raycaster.intersectObjects(meshes, true);
        
        for (let i = 0; i < intersects.length; i++) {
            let obj = intersects[i].object;
            while (obj && obj !== SceneBuilder.scene) {
                if (obj.userData && obj.userData.id) {
                    const entity = ObjectRegistry.get(obj.userData.id);
                    if (entity && entity.type === 'slot') {
                        return entity.id;
                    }
                }
                obj = obj.parent;
            }
        }
        return null;
    }

    _getParentRackId(id) {
        if (!window.StateStore || !window.ObjectRegistry) return null;
        const state = StateStore.getState();
        const product = state.workspaceSettings?.productPlacements?.find(p => p.id === id || p.sku === id);
        let targetId = id;
        if (product) {
            targetId = product.slotId;
        }
        
        let ent = ObjectRegistry.get(targetId);
        if (!ent) return null;
        if (ent.type === 'rack') return ent.id;
        if (ent.type === 'shelf') return ent.parent_id;
        if (ent.type === 'slot') {
            const shelf = ObjectRegistry.get(ent.parent_id);
            return shelf ? shelf.parent_id : null;
        }
        return null;
    }
}

window.InteractionEngine = new InteractionEngineClass();
