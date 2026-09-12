/**
 * engines/SceneBuilder.js
 *
 * Converts logical SceneGraph and Entity components into Three.js Mesh objects.
 */
class SceneBuilderClass {
    constructor() {
        this.scene = null;
        this.gridHelper = null;
        this.floorMesh = null;
        this.wallMeshes = [];
        this.entityMeshes = new Map();
        this.selectionMesh = null;
        this.currentGridVisible = null;
        this.currentGridSize = null;
        this.zoneMeshes = new Map();
        this.workflowArrows = [];
        this.reservationMeshes = new Map();
        this.pickingRouteLines = [];
        this.vehicleMeshes = new Map();
        this.workerMeshes = new Map();
        this.equipmentMeshes = new Map();
        this.chargingMeshes = new Map();
        this.dockMeshes = new Map();
        this.deviceMeshes = new Map();
        this.rfidPulses = [];
        this.conveyorParticles = [];
        this._measureMarkers = [];
        this._measureLine = null;
        this.dragGhostMesh = null;
        this._productMeshes = new Map();
        this._productAnimations = new Map();

        // Event bindings
        if (window.EventBus) {
            window.EventBus.subscribe('layout:loaded', (entities) => this.rebuildScene());
            window.EventBus.subscribe('layout:entity:added', (entity) => this.addEntityMesh(entity));
            window.EventBus.subscribe('layout:entity:removed', (id) => this.removeEntityMesh(id));
            window.EventBus.subscribe('layout:entity:updated', (entity) => this.updateEntityMesh(entity));
            window.EventBus.subscribe('theme:updated', () => this.rebuildScene());
            window.EventBus.subscribe('state:changed', (state) => this._onStateChanged(state));
            window.EventBus.subscribe('telemetry:rfid', (data) => this.triggerRFIDPulse(data.deviceId));
            window.EventBus.subscribe('selection:changed', () => this.updateSelectionHighlight());
        }
    }

    init(threeScene) {
        this.scene = threeScene;
        this.rebuildScene();
        this.initAmbientEffects();
        this.originalMaterialStates = new Map();
        
        if (window.THREE && THREE.TransformControls && window.CameraManager) {
            const activeCamera = CameraManager.getActiveCamera();
            const domElement = document.getElementById('canvas3d');
            
            this.transformControls = new THREE.TransformControls(activeCamera, domElement);
            this.transformControls.size = 0.85;
            this.transformControls.setMode('translate');
            this.transformControls.showY = false;

            this.lastAttachedPos = new THREE.Vector3();
            this.lastAttachedRotY = 0;
            this.isGizmoDragging = false;

            this.transformControls.addEventListener('change', () => {
                const object = this.transformControls.object;
                if (object && this.isGizmoDragging) {
                    const state = StateStore.getState();
                    const { length, width } = state.dimensions;

                    // Clamp the primary object so its full footprint stays inside the warehouse
                    if (object.userData && object.userData.id && this.entityMeshes.has(object.userData.id)) {
                        const half = this._getFootprintHalfExtents(object.userData.id);
                        const clamped = this._clampFootprintCenter(object.position.x, object.position.z, half.halfX, half.halfZ, length, width);
                        object.position.x = clamped.x;
                        object.position.z = clamped.z;
                    }

                    const dx = object.position.x - this.lastAttachedPos.x;
                    const dz = object.position.z - this.lastAttachedPos.z;
                    const dry = object.rotation.y - this.lastAttachedRotY;
                    
                    if (dx !== 0 || dz !== 0 || dry !== 0) {
                        const currentIds = state.selection.selectedEntityIds || [];
                        const primaryId = state.selection.selectedEntityId;

                        currentIds.forEach(id => {
                            if (id !== primaryId) {
                                const mesh = this.entityMeshes.get(id) || this.zoneMeshes.get(id);
                                if (mesh) {
                                    if (this.entityMeshes.has(id)) {
                                        const half = this._getFootprintHalfExtents(id);
                                        const clamped = this._clampFootprintCenter(mesh.position.x + dx, mesh.position.z + dz, half.halfX, half.halfZ, length, width);
                                        mesh.position.x = clamped.x;
                                        mesh.position.z = clamped.z;
                                    } else {
                                        mesh.position.x += dx;
                                        mesh.position.z += dz;
                                    }
                                    mesh.rotation.y += dry;
                                }
                            }
                        });

                        // Move rack children (shelves, slots & products) along with the rack
                        const allRackIds = [primaryId, ...currentIds];
                        const seenRacks = new Set();
                        allRackIds.forEach(id => {
                            if (seenRacks.has(id)) return;
                            seenRacks.add(id);
                            const ent = window.ObjectRegistry ? window.ObjectRegistry.get(id) : null;
                            if (ent && ent.type === 'rack') {
                                this._moveRackChildrenMeshes(id, dx, dz, dry, this.lastAttachedPos);
                                if (window.PhysicsEngine) {
                                    const rackMesh = this.entityMeshes.get(id);
                                    if (rackMesh) {
                                        PhysicsEngine.setTransform(id, rackMesh.position, rackMesh.quaternion);
                                    }
                                }
                            }
                        });

                        this.lastAttachedPos.copy(object.position);
                        this.lastAttachedRotY = object.rotation.y;
                    }
                }
            });

            this.transformControls.addEventListener('dragging-changed', (event) => {
                if (CameraManager.controls) {
                    CameraManager.controls.enabled = !event.value;
                }
                
                const object = this.transformControls.object;
                if (!object) return;

                if (event.value) {
                    this.isGizmoDragging = true;
                    this.lastAttachedPos.copy(object.position);
                    this.lastAttachedRotY = object.rotation.y;
                    
                    this.dragStartPositions = new Map();
                    const state = StateStore.getState();
                    const currentIds = state.selection.selectedEntityIds || [];
                    currentIds.forEach(id => {
                        const ent = ObjectRegistry.get(id);
                        const zone = (state.zones || []).find(z => z.id === id);
                        if (ent) {
                            const mesh = this.entityMeshes.get(id);
                            this.dragStartPositions.set(id, {
                                x: ent.transform.position.x,
                                z: ent.transform.position.z,
                                rotationY: ent.transform.rotation.y,
                                scale: mesh ? { x: mesh.scale.x, y: mesh.scale.y, z: mesh.scale.z } : { x: 1, y: 1, z: 1 },
                                geom: {
                                    length: ent.geometry.length,
                                    width: ent.geometry.width,
                                    height: ent.geometry.height
                                }
                            });
                        } else if (zone) {
                            this.dragStartPositions.set(id, {
                                x: zone.geometry.center.x,
                                z: zone.geometry.center.z,
                                area: zone.geometry.area,
                                polygon: JSON.parse(JSON.stringify(zone.geometry.polygon))
                            });
                        }
                    });
                } else {
                    this.isGizmoDragging = false;
                    const state = StateStore.getState();
                    const currentIds = state.selection.selectedEntityIds || [];
                    const commands = [];

                    currentIds.forEach(id => {
                        const startVal = this.dragStartPositions.get(id);
                        if (!startVal) return;

                        const ent = ObjectRegistry.get(id);
                        const zone = (state.zones || []).find(z => z.id === id);

                        if (ent) {
                            const entMesh = this.entityMeshes.get(id);
                            if (entMesh) {
                                const newPos = { x: entMesh.position.x, y: 0.0, z: entMesh.position.z };
                                const newRotY = entMesh.rotation.y;
                                const moved = newPos.x !== startVal.x || newPos.z !== startVal.z;
                                const rotated = newRotY !== startVal.rotationY;

                                if (moved || rotated) {
                                    LayoutEngine.updateEntity(id, {
                                        transform: {
                                            position: newPos,
                                            rotation: { y: newRotY }
                                        }
                                    });
                                }
                                if (moved) {
                                    commands.push(new MoveEntityCommand(id, { x: startVal.x, y: 0.0, z: startVal.z }, newPos));
                                }
                                if (rotated) {
                                    commands.push(new RotateEntityCommand(id, startVal.rotationY, newRotY));
                                }

                                // Sync physics body for rack
                                if (window.PhysicsEngine) {
                                    PhysicsEngine.setTransform(id, entMesh.position, entMesh.quaternion);
                                }

                                // When a rack is moved/rotated via gizmo, update all children (shelves/slots/products) data positions & physics
                                if (ent.type === 'rack' && (moved || rotated)) {
                                    const rackDx = newPos.x - startVal.x;
                                    const rackDz = newPos.z - startVal.z;
                                    const rackDry = newRotY - startVal.rotationY;
                                    const rackPivot = { x: startVal.x, z: startVal.z };
                                    this._commitRackChildrenMove(id, rackDx, rackDz, rackDry, rackPivot, commands);
                                }

                                // Bake scale-gizmo changes into geometry (resize)
                                if (startVal.scale && startVal.geom &&
                                    (entMesh.scale.x !== startVal.scale.x || entMesh.scale.y !== startVal.scale.y || entMesh.scale.z !== startVal.scale.z)) {
                                    const newGeom = {
                                        length: Math.max(0.1, startVal.geom.length * entMesh.scale.x),
                                        width: Math.max(0.1, startVal.geom.width * entMesh.scale.z),
                                        height: Math.max(0.1, startVal.geom.height * entMesh.scale.y)
                                    };
                                    LayoutEngine.updateEntity(id, { geometry: newGeom });
                                    entMesh.scale.set(1, 1, 1);
                                    commands.push(new ResizeEntityCommand(id, startVal.geom, newGeom));
                                }
                            }
                        } else if (zone) {
                            const zoneMesh = this.zoneMeshes.get(id);
                            if (zoneMesh) {
                                const dx = zoneMesh.position.x - startVal.x;
                                const dz = zoneMesh.position.z - startVal.z;
                                if (dx !== 0 || dz !== 0) {
                                    const newPoly = startVal.polygon.map(p => ({ x: p.x + dx, z: p.z + dz }));
                                    const newGeom = {
                                        center: { x: zoneMesh.position.x, z: zoneMesh.position.z },
                                        area: startVal.area,
                                        polygon: newPoly
                                    };
                                    StateStore.setState({
                                        zones: StateStore.getState().zones.map(item => item.id === id ? Object.assign({}, item, { geometry: newGeom }) : item)
                                    });
                                    commands.push(new UpdateZoneCommand(id, { geometry: { center: { x: startVal.x, z: startVal.z }, area: startVal.area, polygon: startVal.polygon } }, { geometry: newGeom }));
                                }
                            }
                        }
                    });

                    if (commands.length > 0) {
                        const composite = commands.length === 1 ? commands[0] : new CompositeCommand(commands);
                        HistoryService.execute(composite);
                    }

                    if (window.App) {
                        window.App.isDirty = true;
                    }
                    window.EventBus.publish('layout:loaded');
                }
            });

            this.scene.add(this.transformControls);
        }
    }

    _onStateChanged(state) {
        if (!this.scene) return;

        // Background color setting
        if (state.workspaceSettings && state.workspaceSettings.backgroundColor) {
            const bgHex = state.workspaceSettings.backgroundColor;
            if (this.scene.background && typeof this.scene.background.set === 'function') {
                this.scene.background.set(bgHex);
            } else {
                this.scene.background = new THREE.Color(bgHex);
            }
            if (this.scene.fog) {
                this.scene.fog.color.set(bgHex);
            }
        }

        // Check if dimensions changed to rebuild structure
        const length = state.dimensions.length;
        const width = state.dimensions.width;
        const height = state.dimensions.height;

        if (this.currentLength !== length || this.currentWidth !== width || this.currentHeight !== height) {
            this.rebuildBaseWarehouse(length, width, height);
            this.rebuildGrid();
        }

        // Check if grid settings changed
        const gridVisible = state.grid.visible;
        const gridSize = state.grid.size;
        if (this.currentGridVisible !== gridVisible || this.currentGridSize !== gridSize) {
            this.currentGridVisible = gridVisible;
            this.currentGridSize = gridSize;
            this.rebuildGrid();
        }

        // Apply Layer visibility
        this.applyLayersVisibility();
    }

    rebuildScene() {
        if (!this.scene) return;
        
        Logger.debug('[SceneBuilder] Rebuilding scene meshes...');

        if (this._productMeshes) this._productMeshes.clear();
        if (this._productAnimations) this._productAnimations.clear();

        // Clear existing entity meshes
        for (const [id, mesh] of this.entityMeshes) {
            this.scene.remove(mesh);
        }
        this.entityMeshes.clear();

        // Clear zones
        for (const [id, mesh] of this.zoneMeshes) {
            this.scene.remove(mesh);
        }
        this.zoneMeshes.clear();

        // Clear workflow arrows
        for (const arrow of this.workflowArrows) {
            this.scene.remove(arrow);
        }
        this.workflowArrows = [];

        // Clear reservations
        for (const [id, mesh] of this.reservationMeshes) {
            this.scene.remove(mesh);
        }
        this.reservationMeshes.clear();

        // Clear picking routes
        if (this.pickingRouteLines) {
            for (const line of this.pickingRouteLines) {
                this.scene.remove(line);
            }
        }
        this.pickingRouteLines = [];

        // Clear vehicles
        for (const [id, mesh] of this.vehicleMeshes) {
            this.scene.remove(mesh);
        }
        this.vehicleMeshes.clear();

        // Clear workers
        for (const [id, mesh] of this.workerMeshes) {
            this.scene.remove(mesh);
        }
        this.workerMeshes.clear();

        // Clear equipment
        for (const [id, mesh] of this.equipmentMeshes) {
            this.scene.remove(mesh);
        }
        this.equipmentMeshes.clear();

        // Clear devices
        for (const [id, mesh] of this.deviceMeshes) {
            this.scene.remove(mesh);
        }
        this.deviceMeshes.clear();

        // Clear RFID pulses
        for (const pulse of this.rfidPulses) {
            if (pulse.mesh && pulse.mesh.parent) {
                pulse.mesh.parent.remove(pulse.mesh);
            }
        }
        this.rfidPulses = [];

        // Clear conveyor particles
        for (const p of this.conveyorParticles) {
            if (p.mesh && p.mesh.parent) {
                p.mesh.parent.remove(p.mesh);
            }
        }
        this.conveyorParticles = [];

        if (window.TwinIdentityManager) {
            window.TwinIdentityManager.clear();
        }

        // Clear charging stations
        for (const [id, mesh] of this.chargingMeshes) {
            this.scene.remove(mesh);
        }
        this.chargingMeshes.clear();

        // Clear docks
        for (const [id, mesh] of this.dockMeshes) {
            this.scene.remove(mesh);
        }
        this.dockMeshes.clear();

        // Clear labels div
        const labelsOverlay = document.getElementById('labels-overlay');
        if (labelsOverlay) labelsOverlay.innerHTML = '';

        // Clear transient measurement visuals / drag ghost
        this.clearMeasurementVisuals();
        this.hideDragGhost();
        this._gridCoordLabels = [];

        // Clear base layers
        if (this.floorMesh) {
            this.scene.remove(this.floorMesh);
            this.floorMesh = null;
        }
        for (const wall of this.wallMeshes) {
            this.scene.remove(wall);
        }
        this.wallMeshes = [];

        // Clear grid
        if (this.gridHelper) {
            this.scene.remove(this.gridHelper);
            this.gridHelper = null;
        }

        // Reset PhysicsEngine world when rebuilding layout
        if (window.PhysicsEngine && typeof window.PhysicsEngine.reset === 'function') {
            window.PhysicsEngine.reset();
        }

        // Retrieve current state from StateStore
        if (window.StateStore) {
            const state = window.StateStore.getState();
            const { length, width, height } = state.dimensions;
            this.rebuildBaseWarehouse(length, width, height);
            this.rebuildGrid();

            // Re-render entities
            if (window.LayoutEngine) {
                const entities = window.LayoutEngine.getEntities();
                for (const entity of entities) {
                    this.addEntityMesh(entity);
                }
            }

            // Draw Reservations
            const reservations = state.reservations || [];
            reservations.forEach(res => this.addReservationMesh(res));

            // Draw Zones
            const zones = state.zones || [];
            zones.forEach(zone => this.addZoneMesh(zone));

            // Draw Workflow Directed Connections
            const workflow = state.workflow || [];
            const zonesMap = new Map(zones.map(z => [z.id, z]));
            workflow.forEach(edge => this.addWorkflowArrow(edge, zonesMap));

            // Draw Picking Route
            if (state.pickingRoute) {
                this.drawPickingRoute(state.pickingRoute);
            }

            // Draw WES Fleet vehicles
            const vehicles = state.vehicles || [];
            vehicles.forEach(v => this.addVehicleMesh(v));

            // Draw WES Workforce workers
            const workers = state.workers || [];
            workers.forEach(w => this.addWorkerMesh(w));

            // Draw WES Docks
            const docks = state.docks || [];
            docks.forEach(d => this.addDockDoorMesh(d, state));

            // Draw WES Charging slots
            const stations = state.chargingStations || [];
            stations.forEach(cs => this.addChargingStationMesh(cs));

            // Draw WES Equipment
            const equipment = state.equipment || [];
            equipment.forEach(eq => this.addEquipmentMesh(eq));

            // Apply visibility constraints immediately
            this.applyLayersVisibility();
        }
    }

    applyLayersVisibility() {
        if (!this.scene || !window.StateStore) return;
        const state = window.StateStore.getState();
        const layers = state.layers || [];
        const isolated = state.workspaceSettings?.isolatedLayerId || null;

        const isVisible = (layerId) => {
            // Isolation hides all object layers except the isolated one;
            // structure/grid/labels stay as reference layers.
            if (isolated && layerId !== 'structure' && layerId !== 'grid' && layerId !== 'labels' && layerId !== isolated) {
                return false;
            }
            const layer = layers.find(l => l.id === layerId);
            return layer ? !!layer.visible : true;
        };

        // 1. Structure layer
        const structureVis = isVisible('structure');
        if (this.floorMesh) this.floorMesh.visible = structureVis;
        this.wallMeshes.forEach(mesh => mesh.visible = structureVis);

        // 2. Racks layer
        const racksVis = isVisible('racks');
        // 3. Shelves layer
        const shelvesVis = isVisible('shelves');

        const isParentVisible = (ent) => {
            if (!ent.parent_id) return true;
            const parent = window.ObjectRegistry ? window.ObjectRegistry.get(ent.parent_id) : null;
            if (!parent) return true;
            if (parent.type === 'rack') return racksVis;
            if (parent.type === 'shelf') return shelvesVis && isParentVisible(parent);
            return true;
        };

        for (const [id, mesh] of this.entityMeshes) {
            const entity = window.ObjectRegistry ? window.ObjectRegistry.get(id) : null;
            if (entity) {
                if (entity.type === 'rack') {
                    mesh.visible = racksVis;
                } else if (entity.type === 'shelf' || entity.type === 'slot') {
                    mesh.visible = shelvesVis && isParentVisible(entity);
                } else if (entity.type === 'gate') {
                    mesh.visible = isVisible('gates');
                } else if (entity.render && entity.render.layer) {
                    mesh.visible = isVisible(entity.render.layer);
                } else {
                    mesh.visible = racksVis; // fallback
                }
            }
        }

        // 4. Storage Areas (zones) layer
        const zonesVis = isVisible('zones');
        for (const [id, mesh] of this.zoneMeshes) {
            mesh.visible = zonesVis;
        }

        // 5. Grid layer
        const gridVis = isVisible('grid') && state.grid.visible;
        if (this.gridHelper) this.gridHelper.visible = gridVis;

        // 6. Labels layer
        const labelsVis = isVisible('labels');
        const labelsOverlay = document.getElementById('labels-overlay');
        if (labelsOverlay) {
            labelsOverlay.style.display = labelsVis ? 'block' : 'none';
        }

        // 7. Operations fleet/workforce/equipment/docks/charging/devices visibility under isolation
        const vehiclesVis = !isolated;
        const workersVis = !isolated;
        const docksVis = !isolated;
        const chargingVis = !isolated;
        const equipmentVis = !isolated;
        const devicesVis = !isolated;

        if (this.vehicleMeshes) {
            for (const [id, mesh] of this.vehicleMeshes) mesh.visible = vehiclesVis;
        }
        if (this.workerMeshes) {
            for (const [id, mesh] of this.workerMeshes) mesh.visible = workersVis;
        }
        if (this.dockMeshes) {
            for (const [id, mesh] of this.dockMeshes) mesh.visible = docksVis;
        }
        if (this.chargingMeshes) {
            for (const [id, mesh] of this.chargingMeshes) mesh.visible = chargingVis;
        }
        if (this.equipmentMeshes) {
            for (const [id, mesh] of this.equipmentMeshes) mesh.visible = equipmentVis;
        }
        if (this.deviceMeshes) {
            for (const [id, mesh] of this.deviceMeshes) mesh.visible = devicesVis;
        }
    }

    rebuildBaseWarehouse(length, width, height) {
        this.currentLength = length;
        this.currentWidth = width;
        this.currentHeight = height;

        if (length <= 0 || width <= 0) return;

        const theme = window.StateStore ? window.StateStore.getState().theme : 'dark';

        // 1. Build Floor
        const floorGeo = new THREE.PlaneGeometry(length, width);
        const floorMat = MaterialManager.get('floor', theme);
        this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
        this.floorMesh.receiveShadow = true;
        
        // Rotate horizontal and offset center to keep bottom-left at (0, 0)
        this.floorMesh.rotation.x = -Math.PI / 2;
        this.floorMesh.position.set(length / 2, 0, width / 2);
        this.scene.add(this.floorMesh);

        // 2. Build Walls (4 bounding walls)
        const wallMat = MaterialManager.get('wall', theme);
        const thickness = 0.3;

        // Front Wall
        const frontWallGeo = new THREE.BoxGeometry(length, height, thickness);
        const frontWall = new THREE.Mesh(frontWallGeo, wallMat);
        frontWall.position.set(length / 2, height / 2, 0);
        frontWall.castShadow = true;
        frontWall.receiveShadow = true;
        this.scene.add(frontWall);
        this.wallMeshes.push(frontWall);

        // Back Wall
        const backWallGeo = new THREE.BoxGeometry(length, height, thickness);
        const backWall = new THREE.Mesh(backWallGeo, wallMat);
        backWall.position.set(length / 2, height / 2, width);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        this.scene.add(backWall);
        this.wallMeshes.push(backWall);

        // Left Wall
        const leftWallGeo = new THREE.BoxGeometry(thickness, height, width);
        const leftWall = new THREE.Mesh(leftWallGeo, wallMat);
        leftWall.position.set(0, height / 2, width / 2);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        this.scene.add(leftWall);
        this.wallMeshes.push(leftWall);

        // Right Wall
        const rightWallGeo = new THREE.BoxGeometry(thickness, height, width);
        const rightWall = new THREE.Mesh(rightWallGeo, wallMat);
        rightWall.position.set(length, height / 2, width / 2);
        rightWall.castShadow = true;
        rightWall.receiveShadow = true;
        this.scene.add(rightWall);
        this.wallMeshes.push(rightWall);

        // Physics Integration: static wall collision bodies (4 bounding walls).
        // Kept in sync with the wall meshes above; bodies are removed first so
        // dimension changes (updateSceneStructure path) stay fresh.
        if (window.PhysicsEngine && window.PhysicsBodyFactory) {
            const wallDefs = [
                { id: '__wall_front__', position: { x: length / 2, y: height / 2, z: 0 }, geometry: { length: length, width: thickness, height: height } },
                { id: '__wall_back__', position: { x: length / 2, y: height / 2, z: width }, geometry: { length: length, width: thickness, height: height } },
                { id: '__wall_left__', position: { x: 0, y: height / 2, z: width / 2 }, geometry: { length: thickness, width: width, height: height } },
                { id: '__wall_right__', position: { x: length, y: height / 2, z: width / 2 }, geometry: { length: thickness, width: width, height: height } }
            ];
            wallDefs.forEach(wall => {
                window.PhysicsEngine.removeBody(wall.id);
                window.PhysicsBodyFactory.createWallBody(wall);
            });
        }

        Logger.debug(`[SceneBuilder] Built warehouse base: ${length}m x ${width}m`);
    }

    rebuildGrid() {
        if (!this.scene) return;

        if (this.gridHelper) {
            this.scene.remove(this.gridHelper);
            this.gridHelper = null;
        }

        const state = window.StateStore ? window.StateStore.getState() : null;
        if (!state || !state.grid.visible) return;

        const length = state.dimensions.length;
        const width = state.dimensions.width;
        const gridSize = state.grid.size || 1.0;

        // Major line interval (every 5 cells, matching common floor grid legibility)
        const majorEvery = 5;
        const majorStep = Math.max(gridSize * majorEvery, 1);

        // Theme-aware colors, kept in sync with --grid-color in theme.css/phase6.css
        let minorColor = 0x334155;
        let majorColor = 0x3b82f6;
        let opacity = 0.45;
        if (state.theme === 'light') {
            minorColor = 0xcbd5e0;
            majorColor = 0x64748b;
            opacity = 0.5;
        } else if (state.theme === 'blueprint') {
            minorColor = 0x2563eb;
            majorColor = 0xf59e0b;
            opacity = 0.5;
        }
        if (typeof state.grid.opacity === 'number') {
            opacity = state.grid.opacity;
        }

        // Generate grid helper lines — two layers: minor + major
        this.gridHelper = new THREE.Group();

        const minorMaterial = new THREE.LineBasicMaterial({
            color: minorColor,
            transparent: true,
            opacity: opacity * 0.55
        });
        const majorMaterial = new THREE.LineBasicMaterial({
            color: majorColor,
            transparent: true,
            opacity: opacity
        });

        // X Lines
        for (let z = 0; z <= width; z += gridSize) {
            const major = Math.round(z / majorStep) * majorStep === z;
            const points = [];
            points.push(new THREE.Vector3(0, 0.01, z));
            points.push(new THREE.Vector3(length, 0.01, z));
            const geom = new THREE.BufferGeometry().setFromPoints(points);
            const line = new THREE.Line(geom, major ? majorMaterial : minorMaterial);
            this.gridHelper.add(line);
        }

        // Z Lines
        for (let x = 0; x <= length; x += gridSize) {
            const major = Math.round(x / majorStep) * majorStep === x;
            const points = [];
            points.push(new THREE.Vector3(x, 0.01, 0));
            points.push(new THREE.Vector3(x, 0.01, width));
            const geom = new THREE.BufferGeometry().setFromPoints(points);
            const line = new THREE.Line(geom, major ? majorMaterial : minorMaterial);
            this.gridHelper.add(line);
        }

        this.scene.add(this.gridHelper);
    }

    createRackMesh(entity, theme) {
        const geom = entity.geometry;
        const group = new THREE.Group();

        const length = geom.length;
        const width = geom.width;
        const height = geom.height;
        const levels = entity.rack_properties?.levels || 4;

        // Uprights material (steel gray)
        const metalMaterial = new THREE.MeshStandardMaterial({
            color: 0x475569,
            metalness: 0.8,
            roughness: 0.2
        });

        // Horizontal beams material (orange safety steel)
        const orangeBeamMaterial = new THREE.MeshStandardMaterial({
            color: 0xea580c,
            metalness: 0.7,
            roughness: 0.3
        });

        const postThickness = 0.14;
        const postGeo = new THREE.BoxGeometry(postThickness, height, postThickness);

        const positions = [
            { x: -width / 2 + postThickness / 2, z: -length / 2 + postThickness / 2 },
            { x: width / 2 - postThickness / 2, z: -length / 2 + postThickness / 2 },
            { x: -width / 2 + postThickness / 2, z: length / 2 - postThickness / 2 },
            { x: width / 2 - postThickness / 2, z: length / 2 - postThickness / 2 }
        ];

        positions.forEach(pos => {
            const post = new THREE.Mesh(postGeo, metalMaterial);
            post.position.set(pos.x, height / 2, pos.z);
            post.castShadow = true;
            group.add(post);
        });

        const levelHeightStep = height / levels;
        const beamThickness = 0.08;
        const beamHeight = 0.14;

        const frontBackBeamGeo = new THREE.BoxGeometry(beamThickness, beamHeight, length);
        
        for (let l = 1; l <= levels; l++) {
            const h = l * levelHeightStep;

            const fBeam = new THREE.Mesh(frontBackBeamGeo, orangeBeamMaterial);
            fBeam.position.set(-width / 2 + postThickness / 2, h - beamHeight / 2, 0);
            fBeam.castShadow = true;
            group.add(fBeam);

            const bBeam = new THREE.Mesh(frontBackBeamGeo, orangeBeamMaterial);
            bBeam.position.set(width / 2 - postThickness / 2, h - beamHeight / 2, 0);
            bBeam.castShadow = true;
            group.add(bBeam);
            
            const sideBeamGeo = new THREE.BoxGeometry(width - postThickness, 0.06, 0.06);
            const leftSideBeam = new THREE.Mesh(sideBeamGeo, metalMaterial);
            leftSideBeam.position.set(0, h - beamHeight / 2, -length / 2 + postThickness / 2);
            leftSideBeam.castShadow = true;
            group.add(leftSideBeam);

            const rightSideBeam = new THREE.Mesh(sideBeamGeo, metalMaterial);
            rightSideBeam.position.set(0, h - beamHeight / 2, length / 2 - postThickness / 2);
            rightSideBeam.castShadow = true;
            group.add(rightSideBeam);
        }

        return group;
    }

    createShelfMesh(entity, theme) {
        const geom = entity.geometry;
        const shelfGeo = new THREE.BoxGeometry(geom.width, geom.height, geom.length);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.5
        });
        const mesh = new THREE.Mesh(shelfGeo, mat);
        mesh.position.set(0, geom.height / 2, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
    }

    createSlotMesh(entity, theme) {
        const geom = entity.geometry;
        const group = new THREE.Group();

        // Get status and color
        const state = window.StateStore ? window.StateStore.getState() : null;
        const placedInThisSlot = state && state.workspaceSettings && state.workspaceSettings.productPlacements ?
            state.workspaceSettings.productPlacements.filter(p => p.slotId === entity.id) : [];
        // Fall back to database stock (inventory_locations) when the slot has no manual product placements,
        // so stored inventory is always visible in the scene without duplicating or inventing data.
        const inventoryStock = (state && Array.isArray(state.inventory) && placedInThisSlot.length === 0) ?
            state.inventory.filter(il => il.entity_slot_id === entity.id && (parseInt(il.quantity) || 0) > 0) : [];
        const inventoryCrateCount = inventoryStock.reduce((sum, il) => sum + Math.min(parseInt(il.quantity) || 1, 6), 0);
        const placedCount = placedInThisSlot.length + inventoryCrateCount;
        const isReserved = state && state.reservations ? state.reservations.some(r => r.slot_id === entity.id) : false;
        const hasReplenishRule = state && state.replenishmentSuggestions ? state.replenishmentSuggestions.some(r => r.to_slot === entity.id) : false;

        let statusColor = 0x64748b; // Gray (Empty)
        if (placedCount > 0) {
            if (placedCount >= 3) {
                statusColor = 0xef4444; // Red (Full)
            } else if (placedCount === 2) {
                statusColor = 0xf97316; // Orange (Nearly Full)
            } else {
                statusColor = 0x3b82f6; // Blue (Partially Filled)
            }
        } else if (isReserved) {
            statusColor = 0xeab308; // Yellow (Reserved)
        } else if (hasReplenishRule) {
            statusColor = 0xf97316; // Orange (Replenishment Needed)
        }

        // Apply Heatmap overlay if active
        if (state && state.heatmapType && state.heatmapType !== 'none') {
            if (state.heatmapType === 'category') {
                if (placedCount > 0) {
                    const p = placedInThisSlot[0];
                    const lib = state.workspaceSettings.productLibrary?.find(l => l.sku === p.sku);
                    statusColor = lib && lib.color ? new THREE.Color(lib.color).getHex() : 0x3b82f6;
                } else {
                    statusColor = 0x64748b;
                }
            } else if (state.heatmapType === 'density') {
                const totalWeight = placedInThisSlot.reduce((sum, p) => {
                    const lib = state.workspaceSettings.productLibrary?.find(l => l.sku === p.sku);
                    return sum + (lib ? (lib.width * lib.height * lib.depth * 500) : 100);
                }, 0);
                const slotCapacity = entity.slot_properties?.capacity || 300;
                const density = Math.min(1.0, totalWeight / slotCapacity);
                statusColor = new THREE.Color().lerpColors(new THREE.Color(0x3b82f6), new THREE.Color(0x8b5cf6), density).getHex();
            } else if (state.heatmapType === 'occupancy') {
                const occupancyRatio = Math.min(1.0, placedCount / 3);
                statusColor = new THREE.Color().lerpColors(new THREE.Color(0x22c55e), new THREE.Color(0xef4444), occupancyRatio).getHex();
            } else {
                const movements = state.movements || [];
                const allSlots = window.LayoutEngine ? window.LayoutEngine.getEntities().filter(e => e.type === 'slot') : [];
                const heatmapData = window.InventoryStatisticsEngine ? window.InventoryStatisticsEngine.calculateHeatmapData(state.inventory || [], movements, allSlots, state.heatmapType) : {};
                const intensity = heatmapData[entity.id] || 0.0;
                const hue = (1.0 - intensity) * 200;
                statusColor = new THREE.Color(`hsl(${hue}, 90%, 50%)`).getHex();
            }
        }

        // Wireframe outline of slot
        const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(geom.width, geom.height, geom.length));
        const lineMat = new THREE.LineBasicMaterial({
            color: statusColor,
            transparent: true,
            opacity: 0.6
        });
        const wireframe = new THREE.LineSegments(edges, lineMat);
        wireframe.position.set(0, geom.height / 2, 0);
        group.add(wireframe);

        // Draw visual products inside slots
        if (placedCount > 0) {
            const productLibrary = state && state.workspaceSettings && state.workspaceSettings.productLibrary ?
                state.workspaceSettings.productLibrary : [];
            const productDb = (state && Array.isArray(state.products)) ? state.products : [];

            const resolveProductDetail = (sku) => {
                const template = productLibrary.find(lib => lib.sku === sku);
                const prod = productDb.find(p => p.sku === sku);
                let color = template ? template.color : '#eab308';
                if (prod) {
                    const temp = prod.temperature_requirement;
                    const hazard = prod.hazard_classification;
                    if (temp === 'Frozen') color = '#60a5fa';
                    else if (temp === 'Cold') color = '#38bdf8';
                    else if (hazard === 'Flammable') color = '#f97316';
                    else if (hazard === 'Biohazard') color = '#a3e635';
                    else if (hazard && hazard !== 'None') color = '#ef4444';
                }
                const baseSize = template ? template.width : 0.5;
                return {
                    name: template ? template.name : (prod ? prod.name : sku),
                    category: template ? template.category : (prod && prod.profile_id === 2 ? 'Barrels' : 'Cartons'),
                    color: color,
                    width: baseSize,
                    height: template ? template.height : baseSize,
                    depth: template ? template.depth : baseSize,
                    shape_3d: template ? template.shape_3d : 'box'
                };
            };

            // Manual placements first, then DB stock (one crate per stored unit, capped for clarity)
            const productsWithDetails = [];
            placedInThisSlot.forEach(placement => {
                const detail = resolveProductDetail(placement.sku);
                productsWithDetails.push({
                    id: placement.id,
                    sku: placement.sku,
                    name: detail.name,
                    category: detail.category,
                    color: detail.color,
                    width: detail.width,
                    height: detail.height,
                    depth: detail.depth,
                    shape_3d: detail.shape_3d,
                    fromInventory: false
                });
            });
            inventoryStock.forEach(il => {
                const detail = resolveProductDetail(il.product_id);
                const units = Math.min(parseInt(il.quantity) || 1, 6);
                for (let u = 0; u < units; u++) {
                    productsWithDetails.push({
                        id: `inv_${il.id}_${u}`,
                        sku: il.product_id,
                        name: detail.name,
                        category: detail.category,
                        color: detail.color,
                        width: detail.width,
                        height: detail.height,
                        depth: detail.depth,
                        shape_3d: detail.shape_3d,
                        fromInventory: true
                    });
                }
            });

            // Call GeometryEngine packer to get relative offsets
            const placements3D = window.GeometryEngine ?
                window.GeometryEngine.arrangeProductsInSlot(geom, productsWithDetails) : [];

            placements3D.forEach(p3d => {
                let cargoGeo;
                if (p3d.shape_3d === 'cylinder' || p3d.category === 'Barrels') {
                    cargoGeo = new THREE.CylinderGeometry(p3d.width / 2, p3d.width / 2, p3d.height, 16);
                } else {
                    cargoGeo = new THREE.BoxGeometry(p3d.width, p3d.height, p3d.depth);
                }

                const cargoMat = new THREE.MeshStandardMaterial({
                    color: new THREE.Color(p3d.color),
                    roughness: 0.7,
                    metalness: 0.1
                });
                const productMesh = new THREE.Mesh(cargoGeo, cargoMat);
                productMesh.castShadow = true;
                productMesh.receiveShadow = true;
                
                // Position relative to slot center:
                productMesh.position.set(p3d.x, p3d.y + p3d.height / 2, p3d.z);
                
                // Set metadata for SelectionEngine to select individual instances
                productMesh.userData = {
                    id: p3d.sku,
                    type: 'product',
                    sku: p3d.sku
                };
                
                const origPlacement = placedInThisSlot.find(item => item.id === p3d.id) || placedInThisSlot.find(item => item.sku === p3d.sku);
                const prodId = origPlacement ? origPlacement.id : (p3d.id || `prod_${entity.id}_${Math.random().toString(36).substr(2, 5)}`);

                productMesh.userData.id = origPlacement ? origPlacement.id : prodId;
                productMesh.userData.slotId = entity.id;

                // Product meshes are registered in SceneGraph as children of the slot / shelf
                // World position:
                const worldX = entity.transform.position.x + p3d.x;
                const worldY = entity.transform.position.y + p3d.y + p3d.height / 2;
                const worldZ = entity.transform.position.z + p3d.z;

                const prodGroup = new THREE.Group();
                prodGroup.position.set(worldX, worldY, worldZ);
                prodGroup.userData = { id: prodId, slotId: entity.id, type: 'product' };
                prodGroup.add(productMesh);

                this.scene.add(prodGroup);
                this.entityMeshes.set(prodId, prodGroup);

                if (this._productMeshes) {
                    this._productMeshes.set(prodId, prodGroup);
                }

                // Register with SceneGraph hierarchy
                if (window.SceneGraph) {
                    window.SceneGraph.add(prodId, entity.id);
                }

                // Physics Registration for product boxes
                if (window.PhysicsEngine && window.PhysicsBodyFactory) {
                    const prodEntity = {
                        id: prodId,
                        type: 'product',
                        position: { x: worldX, y: worldY, z: worldZ },
                        width: p3d.width,
                        height: p3d.height,
                        depth: p3d.depth,
                        weight: p3d.weight || 15
                    };
                    window.PhysicsBodyFactory.createBodyForEntity(prodEntity, 'product');
                    window.PhysicsEngine.registerMesh(prodId, prodGroup);
                }
            });
        }

        return group;
    }

    /**
     * Axis-aligned half-extents of an entity footprint, accounting for Y rotation.
     */
    _getFootprintHalfExtents(id) {
        const ent = window.ObjectRegistry ? window.ObjectRegistry.get(id) : null;
        if (ent && ent.geometry && ent.geometry.length && ent.geometry.width) {
            const ry = ent.transform && ent.transform.rotation ? (ent.transform.rotation.y || 0) : 0;
            const halfL = ent.geometry.length / 2;
            const halfW = ent.geometry.width / 2;
            const cosA = Math.abs(Math.cos(ry));
            const sinA = Math.abs(Math.sin(ry));
            return {
                halfX: cosA * halfL + sinA * halfW,
                halfZ: sinA * halfL + cosA * halfW
            };
        }
        return { halfX: 0, halfZ: 0 };
    }

    /**
     * Clamp a center point so the object's footprint stays inside the warehouse.
     */
    _clampFootprintCenter(x, z, halfX, halfZ, length, width, wallBuffer = 0.15) {
        const minX = halfX + wallBuffer;
        const maxX = length - halfX - wallBuffer;
        const minZ = halfZ + wallBuffer;
        const maxZ = width - halfZ - wallBuffer;
        return {
            x: maxX > minX ? Math.max(minX, Math.min(maxX, x)) : length / 2,
            z: maxZ > minZ ? Math.max(minZ, Math.min(maxZ, z)) : width / 2
        };
    }

    /**
     * Move and rotate the Three.js meshes (and physics bodies) of all shelves, slots,
     * and product placements belonging to a rack. Used during live gizmo dragging
     * so the entire rack hierarchy moves and rotates as a single rigid assembly.
     */
    _moveRackChildrenMeshes(rackId, dx, dz, dry = 0, rackPivot = null) {
        if (!window.LayoutEngine) return;
        const state = window.StateStore ? window.StateStore.getState() : null;
        const productPlacements = (state && state.workspaceSettings && state.workspaceSettings.productPlacements) ? state.workspaceSettings.productPlacements : [];

        // Find all child shelves & slots
        const childShelfIds = new Set();
        const childSlotIds = new Set();

        LayoutEngine.getEntities().forEach(child => {
            const isShelf = child.type === 'shelf' && child.parent_id === rackId;
            const isSlot = child.type === 'slot' && child.parent_id && (child.parent_id === rackId || child.parent_id.startsWith('shelf_' + rackId));
            
            if (isShelf) childShelfIds.add(child.id);
            if (isSlot) childSlotIds.add(child.id);

            if (isShelf || isSlot) {
                const childMesh = this.entityMeshes.get(child.id);
                if (childMesh) {
                    if (dry !== 0 && rackPivot) {
                        // Rotate relative to rack pivot
                        const relX = childMesh.position.x - rackPivot.x;
                        const relZ = childMesh.position.z - rackPivot.z;
                        const cosA = Math.cos(dry);
                        const sinA = Math.sin(dry);
                        const rotX = relX * cosA - relZ * sinA;
                        const rotZ = relX * sinA + relZ * cosA;

                        childMesh.position.x = rackPivot.x + rotX + dx;
                        childMesh.position.z = rackPivot.z + rotZ + dz;
                        childMesh.rotation.y += dry;
                    } else {
                        childMesh.position.x += dx;
                        childMesh.position.z += dz;
                    }

                    // Sync physics body position & rotation
                    if (window.PhysicsEngine) {
                        PhysicsEngine.setTransform(child.id, childMesh.position, childMesh.quaternion);
                    }
                }
            }
        });

        // Also update all product meshes placed in slots belonging to this rack
        if (this._productMeshes) {
            this._productMeshes.forEach((prodMesh, prodId) => {
                const slotId = prodMesh.userData ? prodMesh.userData.slotId : null;
                if (slotId && (childSlotIds.has(slotId) || slotId.includes(rackId))) {
                    if (dry !== 0 && rackPivot) {
                        const relX = prodMesh.position.x - rackPivot.x;
                        const relZ = prodMesh.position.z - rackPivot.z;
                        const cosA = Math.cos(dry);
                        const sinA = Math.sin(dry);
                        const rotX = relX * cosA - relZ * sinA;
                        const rotZ = relX * sinA + relZ * cosA;

                        prodMesh.position.x = rackPivot.x + rotX + dx;
                        prodMesh.position.z = rackPivot.z + rotZ + dz;
                        prodMesh.rotation.y += dry;
                    } else {
                        prodMesh.position.x += dx;
                        prodMesh.position.z += dz;
                    }

                    if (window.PhysicsEngine) {
                        PhysicsEngine.setTransform(prodId, prodMesh.position, prodMesh.quaternion);
                    }
                }
            });
        }
    }

    /**
     * After a rack gizmo drag or movement ends, commit updated data positions and rotations
     * for all shelves, slots, and product placements belonging to the rack.
     */
    _commitRackChildrenMove(rackId, dx, dz, dry = 0, rackPivot = null, commands = []) {
        if (!window.LayoutEngine) return;
        const state = window.StateStore ? window.StateStore.getState() : null;
        const childSlotIds = new Set();

        LayoutEngine.getEntities().forEach(child => {
            const isShelf = child.type === 'shelf' && child.parent_id === rackId;
            const isSlot = child.type === 'slot' && child.parent_id && (child.parent_id === rackId || child.parent_id.startsWith('shelf_' + rackId));

            if (isSlot) childSlotIds.add(child.id);

            if (isShelf || isSlot) {
                const oldPos = { x: child.transform.position.x, y: child.transform.position.y, z: child.transform.position.z };
                const oldRotY = child.transform.rotation ? (child.transform.rotation.y || 0) : 0;

                let newPos = { x: oldPos.x + dx, y: oldPos.y, z: oldPos.z + dz };
                let newRotY = oldRotY + dry;

                if (dry !== 0 && rackPivot) {
                    const relX = oldPos.x - rackPivot.x;
                    const relZ = oldPos.z - rackPivot.z;
                    const cosA = Math.cos(dry);
                    const sinA = Math.sin(dry);
                    newPos.x = rackPivot.x + (relX * cosA - relZ * sinA) + dx;
                    newPos.z = rackPivot.z + (relX * sinA + relZ * cosA) + dz;
                }

                LayoutEngine.updateEntity(child.id, {
                    transform: {
                        position: newPos,
                        rotation: { x: child.transform.rotation?.x || 0, y: newRotY, z: child.transform.rotation?.z || 0 }
                    }
                });

                if (commands && window.MoveEntityCommand) {
                    commands.push(new MoveEntityCommand(child.id, oldPos, newPos));
                }

                if (window.PhysicsEngine) {
                    const mesh = this.entityMeshes.get(child.id);
                    if (mesh) {
                        PhysicsEngine.setTransform(child.id, mesh.position, mesh.quaternion);
                    }
                }
            }
        });

        // Update stored productPlacement data positions
        if (state && state.workspaceSettings && Array.isArray(state.workspaceSettings.productPlacements)) {
            let updatedPlacements = false;
            const placements = state.workspaceSettings.productPlacements.map(p => {
                if (p.slotId && (childSlotIds.has(p.slotId) || p.slotId.includes(rackId))) {
                    updatedPlacements = true;
                    let newX = (p.x || 0) + dx;
                    let newZ = (p.z || 0) + dz;

                    if (dry !== 0 && rackPivot) {
                        const relX = (p.x || 0) - rackPivot.x;
                        const relZ = (p.z || 0) - rackPivot.z;
                        const cosA = Math.cos(dry);
                        const sinA = Math.sin(dry);
                        newX = rackPivot.x + (relX * cosA - relZ * sinA) + dx;
                        newZ = rackPivot.z + (relX * sinA + relZ * cosA) + dz;
                    }

                    return Object.assign({}, p, { x: newX, z: newZ });
                }
                return p;
            });

            if (updatedPlacements) {
                StateStore.setState({
                    workspaceSettings: Object.assign({}, state.workspaceSettings, { productPlacements: placements })
                });
            }
        }
    }

    addEntityMesh(entity) {
        if (!this.scene) return;

        Logger.debug(`[SceneBuilder] Rendering entity mesh: ${entity.id}`);

        this.removeEntityMesh(entity.id);

        const theme = window.StateStore ? window.StateStore.getState().theme : 'dark';
        const geom = entity.geometry;
        const pos = entity.transform.position;
        const rot = entity.transform.rotation;
        const scale = entity.transform.scale;

        let mesh;

        if (entity.type === 'rack') {
            mesh = this.createRackMesh(entity, theme);
        } else if (entity.type === 'shelf') {
            mesh = this.createShelfMesh(entity, theme);
        } else if (entity.type === 'slot') {
            mesh = this.createSlotMesh(entity, theme);
        } else {
            let meshGeo;
            if (geom.shape === 'polygon' && geom.points) {
                const shape = new THREE.Shape();
                geom.points.forEach((p, idx) => {
                    if (idx === 0) shape.moveTo(p.x, p.y);
                    else shape.lineTo(p.x, p.y);
                });
                const extrudeSettings = { depth: geom.height, bevelEnabled: false };
                meshGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
            } else {
                meshGeo = new THREE.BoxGeometry(geom.length, geom.height, geom.width);
            }

            const materialType = entity.render.material || 'default';
            const mat = MaterialManager.get(materialType, theme);
            mesh = new THREE.Mesh(meshGeo, mat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            if (geom.shape !== 'polygon') {
                mesh.position.set(0, geom.height / 2, 0);
            } else {
                mesh.rotation.x = -Math.PI / 2;
            }
        }

        // Apply global offsets
        const containerGroup = new THREE.Group();
        containerGroup.position.set(pos.x, pos.y, pos.z);
        containerGroup.rotation.y = rot.y;
        containerGroup.scale.set(scale.x, scale.y, scale.z);
        containerGroup.userData = { id: entity.id };
        
        containerGroup.add(mesh);

        this.scene.add(containerGroup);
        this.entityMeshes.set(entity.id, containerGroup);

        // Physics Integration: register physics body and mesh reference
        if (window.PhysicsEngine && window.PhysicsBodyFactory) {
            window.PhysicsBodyFactory.createBodyForEntity(entity);
            window.PhysicsEngine.registerMesh(entity.id, containerGroup);
        }
    }

    removeEntityMesh(id) {
        if (this.entityMeshes.has(id)) {
            const mesh = this.entityMeshes.get(id);
            this.scene.remove(mesh);
            this.entityMeshes.delete(id);
        }

        // Physics Integration: unregister physics body & mesh
        if (window.PhysicsEngine) {
            window.PhysicsEngine.removeBody(id);
        }
    }

    updateEntityMesh(entity) {
        this.addEntityMesh(entity);
    }

    updateSelectionHighlight() {
        if (!this.scene) return;
        
        this.selectionMeshes = this.selectionMeshes || [];
        this.selectionMeshes.forEach(m => this.scene.remove(m));
        this.selectionMeshes = [];

        const state = window.StateStore ? window.StateStore.getState() : null;
        if (!state) return;

        const ids = state.selection.selectedEntityIds || [];
        const primaryId = state.selection.selectedEntityId;

        if (this._selectionGlowMesh) {
            if (this._selectionGlowMesh.parent) {
                this._selectionGlowMesh.parent.remove(this._selectionGlowMesh);
            }
            this._selectionGlowMesh = null;
        }

        const productPlacements = state.workspaceSettings && state.workspaceSettings.productPlacements ? state.workspaceSettings.productPlacements : [];

        ids.forEach(id => {
            const isProduct = productPlacements.some(p => p.id === id);
            if (isProduct) {
                const mesh = this._productMeshes?.get(id);
                if (mesh) {
                    const outline = new THREE.BoxHelper(mesh, 0x3b82f6);
                    this.selectionMeshes.push(outline);
                    this.scene.add(outline);
                    
                    const geom = mesh.geometry.clone();
                    const mat = new THREE.MeshBasicMaterial({
                        color: 0x3b82f6,
                        transparent: true,
                        opacity: 0.25,
                        side: THREE.BackSide
                    });
                    const glowMesh = new THREE.Mesh(geom, mat);
                    glowMesh.position.copy(mesh.position);
                    glowMesh.rotation.copy(mesh.rotation);
                    glowMesh.scale.copy(mesh.scale).multiplyScalar(1.08);
                    mesh.parent.add(glowMesh);
                    this._selectionGlowMesh = glowMesh;
                }
            } else {
                const mesh = this.entityMeshes.get(id) || this.zoneMeshes.get(id);
                if (mesh) {
                    const outline = new THREE.BoxHelper(mesh, 0xf59e0b);
                    this.selectionMeshes.push(outline);
                    this.scene.add(outline);
                }
            }
        });

        if (this.transformControls) {
            if (primaryId && ids.length > 0) {
                const mesh = this.entityMeshes.get(primaryId) || this.zoneMeshes.get(primaryId);
                if (mesh) {
                    this.transformControls.attach(mesh);
                } else {
                    this.transformControls.detach();
                }
            } else {
                this.transformControls.detach();
            }
        }
    }

    clearAlertMeshes() {
        if (this.alertMeshes) {
            for (const marker of this.alertMeshes) {
                if (marker.parent) marker.parent.remove(marker);
            }
        }
        this.alertMeshes = [];
    }

    /**
     * Renders the operational health overlay: damaged stock, expiring inventory,
     * low/under-stock slots, and temperature-violation slots.
     * Rebuilds only when the alert signature changes.
     */
    renderAlerts() {
        if (!this.scene) return;

        const state = window.StateStore ? window.StateStore.getState() : null;
        if (!state || state.alertsVisible === false) {
            this.alertSignature = null;
            this.clearAlertMeshes();
            return;
        }

        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const slots = entities.filter(e => e.type === 'slot');
        const inventory = state.inventory || [];
        const zones = state.zones || [];
        const zoneById = new Map(zones.map(z => [z.id, z]));
        const shelfById = new Map(entities.filter(e => e.type === 'shelf').map(s => [s.id, s]));
        const rackById = new Map(entities.filter(e => e.type === 'rack').map(r => [r.id, r]));
        const slotByEntityId = new Map(slots.map(s => [s.id, s]));

        const slotZoneMap = new Map();
        for (const s of slots) {
            const shelf = shelfById.get(s.parent_id);
            const rack = shelf ? rackById.get(shelf.parent_id) : null;
            slotZoneMap.set(s.id, zoneById.get(rack?.rack_properties?.zone_id));
        }

        const rules = state.replenishmentRules || [];
        const alerts = [];

        for (const il of inventory) {
            const slot = slotByEntityId.get(il.entity_slot_id);
            if (!slot) continue;

            const qty = parseInt(il.quantity || 0);
            const reserved = parseInt(il.reserved_quantity || 0);
            const rule = rules.find(r => r.product_id === il.product_id);
            const min = rule ? parseInt(rule.minimum_quantity) : 0;

            if (il.status === 'Damaged' || il.status === 'Quality Inspection') {
                alerts.push({ slot, color: 0xef4444, kind: 'damaged' });
            }

            if (il.expiry_date) {
                const daysLeft = (new Date(il.expiry_date).getTime() - Date.now()) / 86400000;
                if (daysLeft < 30) {
                    alerts.push({ slot, color: 0xf59e0b, kind: 'expiring' });
                }
            }

            if (qty <= reserved || (min > 0 && qty < min)) {
                alerts.push({ slot, color: 0xf97316, kind: 'low_stock' });
            }

            const zone = slotZoneMap.get(slot.id);
            const zoneTemp = zone?.constraints?.temperature ?? 20;
            const req = il.temperature_requirement;
            const policyCfg = (window.InventoryPolicyEngine && window.InventoryPolicyEngine.config) || { coldMaxTemp: 8, frozenMaxTemp: -10 };
            if ((req === 'Cold' && zoneTemp > policyCfg.coldMaxTemp) || (req === 'Frozen' && zoneTemp > policyCfg.frozenMaxTemp)) {
                alerts.push({ slot, color: 0xa855f7, kind: 'temp_violation' });
            }
        }

        const signature = alerts.map(a => `${a.slot.id}:${a.kind}`).sort().join('|');

        // Re-apply if the signature changed OR any previously applied marker was
        // detached by a container rebuild (e.g. slot status change re-created the mesh).
        if (signature === this.alertSignature && this.alertMeshes && this.alertMeshes.length === alerts.length) {
            const allPresent = this.alertMeshes.every(m => m.parent && m.parent.parent === this.scene);
            if (allPresent) return;
        }
        this.alertSignature = signature;

        this.clearAlertMeshes();
        this.alertMeshes = [];

        for (const alert of alerts) {
            const container = this.entityMeshes.get(alert.slot.id);
            if (!container) continue;
            const geom = alert.slot.geometry;
            const markerGeo = new THREE.BoxGeometry(geom.width + 0.2, 0.08, geom.length + 0.2);
            const markerMat = new THREE.MeshBasicMaterial({ color: alert.color, transparent: true, opacity: 0.9 });
            const marker = new THREE.Mesh(markerGeo, markerMat);
            marker.position.set(0, (geom.height || 0.4) + 0.2, 0);
            marker.renderOrder = 999;
            container.add(marker);
            this.alertMeshes.push(marker);
        }
    }

    addZoneMesh(zone) {
        if (!this.scene || !zone.geometry.polygon || zone.geometry.polygon.length === 0) return;

        const shape = new THREE.Shape();
        zone.geometry.polygon.forEach((p, idx) => {
            if (idx === 0) shape.moveTo(p.x, p.z);
            else shape.lineTo(p.x, p.z);
        });
        const geometry = new THREE.ShapeGeometry(shape);
        
        const colors = {
            'Receiving': 0x2563eb,
            'Storage': 0x10b981,
            'Bulk Storage': 0x059669,
            'Cold Storage': 0x06b6d4,
            'Dispatch': 0xf97316,
            'Office': 0x8b5cf6,
            'QC': 0xeab308,
            'Packing': 0xec4899
        };
        const color = colors[zone.type] || 0x64748b;

        const material = new THREE.MeshBasicMaterial({
            color: color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.35
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.02;
        mesh.userData = { id: zone.id, type: 'zone' };

        this.scene.add(mesh);
        this.zoneMeshes.set(zone.id, mesh);
    }

    addReservationMesh(res) {
        if (!this.scene || !res.polygon || res.polygon.length === 0) return;

        const points = [];
        res.polygon.forEach(p => {
            points.push(new THREE.Vector3(p.x, 0.03, p.z));
        });
        points.push(new THREE.Vector3(res.polygon[0].x, 0.03, res.polygon[0].z));

        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({
            color: 0xef4444,
            linewidth: 2
        });

        const line = new THREE.Line(geometry, material);
        line.userData = { id: res.id, type: 'reservation' };

        this.scene.add(line);
        this.reservationMeshes.set(res.id, line);
    }

    addWorkflowArrow(edge, zonesMap) {
        const fromZ = zonesMap.get(edge.from_zone);
        const toZ = zonesMap.get(edge.to_zone);

        if (fromZ && toZ) {
            const start = new THREE.Vector3(fromZ.geometry.center.x, 0.05, fromZ.geometry.center.z);
            const end = new THREE.Vector3(toZ.geometry.center.x, 0.05, toZ.geometry.center.z);

            const direction = new THREE.Vector3().subVectors(end, start);
            const length = direction.length();
            direction.normalize();

            if (length <= 3.0) return; // Ignore arrows that are too short

            const arrowHelper = new THREE.ArrowHelper(
                direction,
                start,
                length - 2.0,
                0xf59e0b,
                1.5,
                0.8
            );

            this.scene.add(arrowHelper);
            this.workflowArrows.push(arrowHelper);
        }
    }

    updateLabels(camera, width, height) {
        const labelsOverlay = document.getElementById('labels-overlay');
        if (!labelsOverlay || !window.StateStore) return;

        const state = window.StateStore.getState();
        const zones = state.zones || [];
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const racks = entities.filter(e => e.type === 'rack');
        const shelves = entities.filter(e => e.type === 'shelf');
        const slots = entities.filter(e => e.type === 'slot');
        const placements = state.workspaceSettings?.productPlacements || [];

        const projectPoint = (vec3) => {
            const tempV = vec3.clone().project(camera);
            const x = (tempV.x * 0.5 + 0.5) * width;
            const y = (tempV.y * -0.5 + 0.5) * height;
            return { x, y, z: tempV.z };
        };

        const activeLabels = new Set();

        // 1. Zone Labels
        zones.forEach(zone => {
            const center3D = new THREE.Vector3(zone.geometry.center.x, 0.1, zone.geometry.center.z);
            const dist = camera.position.distanceTo(center3D);
            if (dist > 75) return;

            const labelId = `label-zone-${zone.id}`;
            activeLabels.add(labelId);

            let labelDiv = document.getElementById(labelId);
            if (!labelDiv) {
                labelDiv = document.createElement('div');
                labelDiv.id = labelId;
                labelDiv.className = 'zone-floating-label';
                labelDiv.style.position = 'absolute';
                labelDiv.style.transform = 'translate(-50%, -50%)';
                labelDiv.style.background = 'rgba(15, 23, 42, 0.9)';
                labelDiv.style.border = '1px solid var(--border-color)';
                labelDiv.style.borderRadius = '4px';
                labelDiv.style.padding = '3px 6px';
                labelDiv.style.color = '#f8fafc';
                labelDiv.style.fontSize = '10px';
                labelDiv.style.fontFamily = 'monospace';
                labelDiv.style.pointerEvents = 'none';
                labelDiv.style.whiteSpace = 'nowrap';
                labelsOverlay.appendChild(labelDiv);
            }

            const pos2D = projectPoint(center3D);
            if (pos2D.z > 1) {
                labelDiv.style.display = 'none';
            } else {
                labelDiv.style.display = 'block';
                labelDiv.style.left = `${pos2D.x}px`;
                labelDiv.style.top = `${pos2D.y}`;
                labelDiv.innerHTML = `<span style="font-weight: bold; color: var(--dt-primary);">${zone.name}</span><br>${zone.type}`;
            }
        });

        // 2. Rack Labels & Overlays (LOD based)
        racks.forEach(r => {
            const rackTopY = r.transform.position.y + r.geometry.height + 0.4;
            const center3D = new THREE.Vector3(r.transform.position.x, rackTopY, r.transform.position.z);
            const dist = camera.position.distanceTo(center3D);

            const rShelves = shelves.filter(s => s.parent_id === r.id);
            const rShelfIds = rShelves.map(s => s.id);
            const rSlots = slots.filter(s => rShelfIds.includes(s.parent_id));
            const rSlotIds = rSlots.map(s => s.id);
            const rPlacements = placements.filter(p => rSlotIds.includes(p.slotId));
            
            const totalSlots = rSlots.length;
            const occupiedSlots = rPlacements.length;
            const occupancy = totalSlots > 0 ? Math.round((occupiedSlots / totalSlots) * 100) : 0;

            const statusLabelId = `rack-status-${r.id}`;
            const ribbonLabelId = `rack-ribbon-${r.id}`;
            const nameLabelId = `rack-name-${r.id}`;

            // LOD 1: Far Zoom
            if (dist > 45) {
                activeLabels.add(nameLabelId);
                let nameLabel = document.getElementById(nameLabelId);
                if (!nameLabel) {
                    nameLabel = document.createElement('div');
                    nameLabel.id = nameLabelId;
                    nameLabel.className = 'rack-floating-label';
                    nameLabel.style.position = 'absolute';
                    nameLabel.style.transform = 'translate(-50%, -50%)';
                    nameLabel.style.background = 'rgba(15, 23, 42, 0.8)';
                    nameLabel.style.borderRadius = '3px';
                    nameLabel.style.padding = '2px 4px';
                    nameLabel.style.color = '#fff';
                    nameLabel.style.fontSize = '9px';
                    nameLabel.style.fontFamily = 'monospace';
                    nameLabel.style.pointerEvents = 'none';
                    labelsOverlay.appendChild(nameLabel);
                }

                const pos2D = projectPoint(center3D);
                if (pos2D.z > 1) {
                    nameLabel.style.display = 'none';
                } else {
                    nameLabel.style.display = 'block';
                    nameLabel.style.left = `${pos2D.x}px`;
                    nameLabel.style.top = `${pos2D.y}px`;
                    nameLabel.textContent = r.metadata?.name || r.id;
                    nameLabel.style.opacity = Math.max(0.2, 1.0 - (dist - 45) / 35);
                }
            } 
            // LOD 2: Medium Zoom
            else if (dist >= 18 && dist <= 45) {
                activeLabels.add(statusLabelId);
                activeLabels.add(ribbonLabelId);

                let statusBadge = document.getElementById(statusLabelId);
                if (!statusBadge) {
                    statusBadge = document.createElement('div');
                    statusBadge.id = statusLabelId;
                    statusBadge.className = 'rack-status-badge';
                    labelsOverlay.appendChild(statusBadge);
                }

                let ribbon = document.getElementById(ribbonLabelId);
                if (!ribbon) {
                    ribbon = document.createElement('div');
                    ribbon.id = ribbonLabelId;
                    ribbon.className = 'rack-category-ribbon';
                    labelsOverlay.appendChild(ribbon);
                }

                const pos2D = projectPoint(center3D);
                if (pos2D.z > 1) {
                    statusBadge.style.display = 'none';
                    ribbon.style.display = 'none';
                } else {
                    statusBadge.style.display = 'flex';
                    statusBadge.style.left = `${pos2D.x}px`;
                    statusBadge.style.top = `${pos2D.y}px`;

                    let dot = occupancy > 85 ? '🔴' : (occupancy > 60 ? '🟡' : '🟢');
                    statusBadge.innerHTML = `<span class="rack-status-indicator" style="background: ${occupancy > 85 ? '#ef4444' : (occupancy > 60 ? '#eab308' : '#22c55e')};"></span> ${occupancy}% (${occupiedSlots}/${totalSlots})`;

                    ribbon.style.display = 'block';
                    ribbon.style.left = `${pos2D.x}px`;
                    ribbon.style.top = `${pos2D.y - 18}px`;

                    const categories = [...new Set(rPlacements.map(p => {
                        const lib = state.workspaceSettings.productLibrary?.find(l => l.sku === p.sku);
                        return lib ? lib.category : 'General';
                    }))];
                    let text = 'Empty';
                    if (categories.length > 0) {
                        text = '📦 ' + categories.slice(0, 2).join(' • ');
                        if (categories.length > 2) text += ` • +${categories.length - 2}`;
                    }
                    ribbon.textContent = text;
                }
            } 
            // LOD 3: Near Zoom
            else {
                rShelves.forEach(s => {
                    const shelfLabelId = `label-shelf-${s.id}`;
                    activeLabels.add(shelfLabelId);

                    let shelfLabel = document.getElementById(shelfLabelId);
                    if (!shelfLabel) {
                        shelfLabel = document.createElement('div');
                        shelfLabel.id = shelfLabelId;
                        shelfLabel.className = 'shelf-floating-label';
                        shelfLabel.style.position = 'absolute';
                        shelfLabel.style.transform = 'translate(-120%, -50%)';
                        shelfLabel.style.background = 'rgba(71, 85, 105, 0.95)';
                        shelfLabel.style.borderRadius = '3px';
                        shelfLabel.style.padding = '2px 4px';
                        shelfLabel.style.color = '#e2e8f0';
                        shelfLabel.style.fontSize = '8px';
                        shelfLabel.style.fontFamily = 'monospace';
                        shelfLabel.style.pointerEvents = 'none';
                        labelsOverlay.appendChild(shelfLabel);
                    }

                    const parentRotY = s.transform.rotation.y || 0;
                    const shelfLength = s.geometry.length;
                    const cos = Math.cos(parentRotY);
                    const sin = Math.sin(parentRotY);
                    const localZ = -shelfLength / 2;
                    const rx = localZ * sin;
                    const rz = localZ * cos;

                    const shelfEdge3D = new THREE.Vector3(
                        s.transform.position.x + rx,
                        s.transform.position.y,
                        s.transform.position.z + rz
                    );
                    const pos2D = projectPoint(shelfEdge3D);
                    if (pos2D.z > 1) {
                        shelfLabel.style.display = 'none';
                    } else {
                        shelfLabel.style.display = 'block';
                        shelfLabel.style.left = `${pos2D.x}px`;
                        shelfLabel.style.top = `${pos2D.y}px`;
                        
                        const sSlots = slots.filter(sl => sl.parent_id === s.id);
                        const sPlacements = placements.filter(p => sSlots.some(sl => sl.id === p.slotId));
                        shelfLabel.textContent = `${s.metadata.name || 'Level ' + s.shelf_properties?.shelf_number} [📦 ${sPlacements.length}/${sSlots.length}]`;
                    }
                });

                rSlots.forEach(slot => {
                    const labelId = `label-slot-${slot.id}`;
                    activeLabels.add(labelId);

                    let labelDiv = document.getElementById(labelId);
                    if (!labelDiv) {
                        labelDiv = document.createElement('div');
                        labelDiv.id = labelId;
                        labelDiv.className = 'slot-floating-label';
                        labelDiv.style.position = 'absolute';
                        labelDiv.style.transform = 'translate(-50%, -50%)';
                        labelDiv.style.background = 'rgba(15, 23, 42, 0.95)';
                        labelDiv.style.border = '1px solid #0ea5e9';
                        labelDiv.style.borderRadius = '3px';
                        labelDiv.style.padding = '2px 4px';
                        labelDiv.style.color = '#38bdf8';
                        labelDiv.style.fontSize = '8px';
                        labelDiv.style.fontFamily = 'monospace';
                        labelDiv.style.pointerEvents = 'none';
                        labelsOverlay.appendChild(labelDiv);
                    }

                    const center3D = new THREE.Vector3(slot.transform.position.x, slot.transform.position.y + 0.1, slot.transform.position.z);
                    const pos2D = projectPoint(center3D);
                    if (pos2D.z > 1) {
                        labelDiv.style.display = 'none';
                    } else {
                        labelDiv.style.display = 'block';
                        labelDiv.style.left = `${pos2D.x}px`;
                        labelDiv.style.top = `${pos2D.y}px`;
                        labelDiv.textContent = slot.slot_properties?.slot_code || slot.id;
                    }
                });
            }
        });

        // Cleanup stale labels
        labelsOverlay.querySelectorAll('.rack-floating-label, .rack-status-badge, .rack-category-ribbon, .shelf-floating-label, .slot-floating-label, .zone-floating-label').forEach(el => {
            if (!activeLabels.has(el.id)) el.remove();
        });

        // Update Warehouse Live HUD statistics
        this.updateWarehouseStatsHUD();

        // Coordinate Labels
        this.updateGridCoordinateLabels(camera, width, height);
    }

    initAmbientEffects() {
        if (!this.scene) return;
        
        // 1. Dust Particles
        const particleCount = 150;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        
        const state = StateStore.getState();
        const length = state.dimensions.length || 60;
        const width = state.dimensions.width || 40;
        const height = state.dimensions.height || 15;
        
        for (let i = 0; i < particleCount * 3; i += 3) {
            positions[i] = Math.random() * length;
            positions[i + 1] = Math.random() * height;
            positions[i + 2] = Math.random() * width;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 16, 16);
        
        const texture = new THREE.CanvasTexture(canvas);
        
        const material = new THREE.PointsMaterial({
            size: 0.15,
            map: texture,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        
        this.dustParticles = new THREE.Points(geometry, material);
        this.scene.add(this.dustParticles);
    }

    updateAmbientEffects(deltaTime) {
        if (this.dustParticles && window.StateStore) {
            const state = StateStore.getState();
            const toggle = document.getElementById('legend-toggle-ambient');
            if (toggle && toggle.checked === false) {
                this.dustParticles.visible = false;
                return;
            }
            this.dustParticles.visible = true;
            
            const positions = this.dustParticles.geometry.attributes.position.array;
            const length = state.dimensions.length || 60;
            const width = state.dimensions.width || 40;
            const height = state.dimensions.height || 15;
            
            for (let i = 0; i < positions.length; i += 3) {
                positions[i + 1] += 0.05 * deltaTime;
                positions[i] += Math.sin(positions[i + 1] * 2) * 0.01;
                
                if (positions[i + 1] > height) {
                    positions[i + 1] = 0;
                    positions[i] = Math.random() * length;
                }
            }
            this.dustParticles.geometry.attributes.position.needsUpdate = true;
        }
    }

    updateDynamicLights() {
        if (!this.scene) return;
        
        const state = StateStore.getState();
        const primaryId = state.selection?.selectedEntityId;
        const toggle = document.getElementById('legend-toggle-lighting');
        const enableSpotlight = toggle ? toggle.checked : false;

        if (primaryId && enableSpotlight !== false) {
            const mesh = this.entityMeshes.get(primaryId) || this._productMeshes?.get(primaryId);
            if (mesh) {
                if (!this.selectionSpotlight) {
                    this.selectionSpotlight = new THREE.SpotLight(0x06b6d4, 5.0, 15, Math.PI / 6, 0.5, 1.0);
                    this.scene.add(this.selectionSpotlight);
                }
                const worldPos = new THREE.Vector3();
                mesh.getWorldPosition(worldPos);
                
                this.selectionSpotlight.position.set(worldPos.x, worldPos.y + 6, worldPos.z);
                this.selectionSpotlight.target.position.copy(worldPos);
                this.selectionSpotlight.target.updateMatrixWorld();
                this.selectionSpotlight.visible = true;
            } else {
                if (this.selectionSpotlight) this.selectionSpotlight.visible = false;
            }
        } else {
            if (this.selectionSpotlight) this.selectionSpotlight.visible = false;
        }

        const hoveredId = window.InteractionEngine?._lastHoveredId;
        if (hoveredId) {
            const mesh = this.entityMeshes.get(hoveredId) || this._productMeshes?.get(hoveredId);
            if (mesh) {
                if (!this.hoverSpotlight) {
                    this.hoverSpotlight = new THREE.SpotLight(0xffffff, 2.5, 12, Math.PI / 4, 0.4, 1.0);
                    this.scene.add(this.hoverSpotlight);
                }
                const worldPos = new THREE.Vector3();
                mesh.getWorldPosition(worldPos);
                this.hoverSpotlight.position.set(worldPos.x, worldPos.y + 5, worldPos.z);
                this.hoverSpotlight.target.position.copy(worldPos);
                this.hoverSpotlight.target.updateMatrixWorld();
                this.hoverSpotlight.visible = true;
            } else {
                if (this.hoverSpotlight) this.hoverSpotlight.visible = false;
            }
        } else {
            if (this.hoverSpotlight) this.hoverSpotlight.visible = false;
        }
    }

    updateWarehouseStatsHUD() {
        const hud = document.getElementById('warehouse-stats-hud');
        if (!hud) return;

        const state = StateStore.getState();
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const racks = entities.filter(e => e.type === 'rack');
        const shelves = entities.filter(e => e.type === 'shelf');
        const slots = entities.filter(e => e.type === 'slot');
        const placements = state.workspaceSettings?.productPlacements || [];
        const stock = (Array.isArray(state.inventory) ? state.inventory : [])
            .filter(il => (parseInt(il.quantity) || 0) > 0 && slots.some(s => s.id === il.entity_slot_id));
        const stockSlotIds = new Set(stock.map(il => il.entity_slot_id));

        let occupiedRacksCount = 0;
        racks.forEach(r => {
            const rShelves = shelves.filter(s => s.parent_id === r.id);
            const rShelfIds = rShelves.map(s => s.id);
            const rSlots = slots.filter(s => rShelfIds.includes(s.parent_id));
            const rSlotIds = rSlots.map(s => s.id);
            const hasProduct = placements.some(p => rSlotIds.includes(p.slotId)) ||
                stock.some(il => rSlotIds.includes(il.entity_slot_id));
            if (hasProduct) occupiedRacksCount++;
        });

        const totalSlotsCount = slots.length;
        const occupiedSlotsCount = placements.length + stockSlotIds.size;
        const availableSlotsCount = Math.max(0, totalSlotsCount - occupiedSlotsCount);

        const uniqueCategories = new Set(placements.map(p => {
            const lib = state.workspaceSettings.productLibrary?.find(l => l.sku === p.sku);
            return lib ? lib.category : 'General';
        }));
        stock.forEach(il => {
            const lib = state.workspaceSettings.productLibrary?.find(l => l.sku === il.product_id);
            uniqueCategories.add(lib ? lib.category : 'General');
        });

        const occupiedRacksEl = document.getElementById('hud-occupied-racks');
        if (occupiedRacksEl) occupiedRacksEl.textContent = `${occupiedRacksCount} / ${racks.length}`;

        const availableSpaceEl = document.getElementById('hud-available-space');
        if (availableSpaceEl) availableSpaceEl.textContent = availableSlotsCount;

        const totalProductsEl = document.getElementById('hud-total-products');
        if (totalProductsEl) totalProductsEl.textContent = occupiedSlotsCount;

        const activeCategoriesEl = document.getElementById('hud-active-categories');
        if (activeCategoriesEl) activeCategoriesEl.textContent = uniqueCategories.size;

        const lastSavedEl = document.getElementById('hud-last-saved');
        if (lastSavedEl) {
            const timeStr = state.lastSavedAt ? new Date(state.lastSavedAt).toLocaleTimeString() : 'Never';
            lastSavedEl.textContent = `Last Saved: ${timeStr}`;
        }
    }

    updateGridCoordinateLabels(camera, width, height) {
        const labelsOverlay = document.getElementById('labels-overlay');
        if (!labelsOverlay || !window.StateStore) return;

        const state = window.StateStore.getState();
        const gridLayer = (state.layers || []).find(l => l.id === 'grid');
        const gridVisible = state.grid.visible && (!gridLayer || gridLayer.visible);

        const clearLabels = () => {
            if (this._gridCoordLabels && this._gridCoordLabels.length) {
                this._gridCoordLabels.forEach(({ el }) => el.remove());
                this._gridCoordLabels = [];
            }
        };

        if (!gridVisible) {
            clearLabels();
            return;
        }

        const length = state.dimensions.length;
        const depth = state.dimensions.width;
        const gridSize = state.grid.size || 1.0;
        const signature = `${gridSize}|${length}|${depth}`;

        const needsRebuild = !this._gridCoordLabels ||
            this._gridCoordLabels._sig !== signature ||
            (this._gridCoordLabels.length > 0 && !this._gridCoordLabels[0].el.isConnected);

        if (needsRebuild) {
            clearLabels();
            this._gridCoordLabels = [];
            this._gridCoordLabels._sig = signature;

            const maxTicks = 60;
            const xStep = Math.max(1, Math.ceil(Math.floor(length / gridSize) / maxTicks)) * gridSize;
            const zStep = Math.max(1, Math.ceil(Math.floor(depth / gridSize) / maxTicks)) * gridSize;

            const makeLabel = (x, y, z, text, offset) => {
                const el = document.createElement('div');
                el.className = 'grid-coord-label';
                el.style.position = 'absolute';
                el.style.color = 'rgba(148, 163, 184, 0.85)';
                el.style.fontSize = '9px';
                el.style.fontFamily = 'monospace';
                el.style.pointerEvents = 'none';
                el.style.whiteSpace = 'nowrap';
                el.style.textShadow = '0 0 3px rgba(0,0,0,0.9)';
                if (offset === 'bottom') el.style.transform = 'translate(-50%, 6px)';
                else if (offset === 'left') el.style.transform = 'translate(6px, -50%)';
                else el.style.transform = 'translate(-50%, -50%)';
                el.textContent = text;
                labelsOverlay.appendChild(el);
                this._gridCoordLabels.push({ el, worldPos: new THREE.Vector3(x, y, z) });
            };

            const fmt = (v) => {
                const s = v.toFixed(2);
                return s.replace(/\.?0+$/, '');
            };

            for (let x = 0; x <= length + 0.0001; x += xStep) {
                makeLabel(x, 0.02, 0, fmt(x), 'bottom');
            }
            for (let z = zStep; z <= depth + 0.0001; z += zStep) {
                makeLabel(0, 0.02, z, fmt(z), 'left');
            }
        }

            this._gridCoordLabels.forEach(({ el, worldPos }) => {
                const tempV = worldPos.clone().project(camera);
                if (tempV.z > 1) {
                    el.style.display = 'none';
                } else {
                    el.style.display = 'block';
                    el.style.left = `${(tempV.x * 0.5 + 0.5) * width}px`;
                    el.style.top = `${(tempV.y * -0.5 + 0.5) * height}px`;
                }
            });
        }

        createMeasurementMarker(x, z, colorHex = 0x0ea5e9) {
            if (!this.scene) return null;
            const geo = new THREE.SphereGeometry(0.18, 14, 14);
            const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(x, 0.35, z);
            this.scene.add(mesh);
            this._measureMarkers.push(mesh);
            return mesh;
        }

        setMeasureLine(points) {
            if (!this.scene) return;
            this.clearMeasureLine();
            if (!points || points.length < 2) return;
            const pts = points.map(p => new THREE.Vector3(p.x, 0.35, p.z));
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            const mat = new THREE.LineBasicMaterial({ color: 0x0ea5e9 });
            this._measureLine = new THREE.Line(geo, mat);
            this.scene.add(this._measureLine);
        }

        clearMeasureLine() {
            if (this._measureLine) {
                this.scene.remove(this._measureLine);
                if (this._measureLine.geometry) this._measureLine.geometry.dispose();
                if (this._measureLine.material) this._measureLine.material.dispose();
                this._measureLine = null;
            }
        }

        clearMeasurementVisuals() {
            this._measureMarkers.forEach(mesh => {
                this.scene.remove(mesh);
                if (mesh.geometry) mesh.geometry.dispose();
                if (mesh.material) mesh.material.dispose();
            });
            this._measureMarkers = [];
            this.clearMeasureLine();
        }

    drawPickingRoute(routePoints) {
        if (!this.scene) return;

        // Clear existing picking routes
        if (this.pickingRouteLines) {
            for (const line of this.pickingRouteLines) {
                this.scene.remove(line);
            }
        }
        this.pickingRouteLines = [];

        if (!routePoints || routePoints.length < 2) return;

        const points = [];
        routePoints.forEach(p => {
            points.push(new THREE.Vector3(p.x, 0.2, p.z));
        });

        // 1. Draw glowing neon path line
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            linewidth: 3,
            transparent: true,
            opacity: 0.8
        });
        const line = new THREE.Line(geometry, material);
        this.scene.add(line);
        this.pickingRouteLines.push(line);

        // 2. Draw arrows at route segments
        for (let i = 0; i < routePoints.length - 1; i++) {
            const start = new THREE.Vector3(routePoints[i].x, 0.2, routePoints[i].z);
            const end = new THREE.Vector3(routePoints[i+1].x, 0.2, routePoints[i+1].z);
            const dir = new THREE.Vector3().subVectors(end, start);
            const len = dir.length();
            dir.normalize();

            if (len > 2.0) {
                const arrow = new THREE.ArrowHelper(dir, start.addScaledVector(dir, 0.5), 1.0, 0x38bdf8, 0.3, 0.2);
                this.scene.add(arrow);
                this.pickingRouteLines.push(arrow);
            }
        }
    }

    addVehicleMesh(v) {
        if (!this.scene) return;

        const group = new THREE.Group();
        group.position.set(parseFloat(v.current_x) || 0.0, 0.0, parseFloat(v.current_z) || 0.0);
        group.userData = { id: v.id, type: 'vehicle', data: v };

        let baseColor = 0xeab308;
        if (v.vehicle_type === 'AGV') {
            baseColor = 0x2563eb;
        } else if (v.vehicle_type === 'Reach Truck') {
            baseColor = 0xd97706;
        }

        const chassisGeo = new THREE.BoxGeometry(1.5, 0.8, 1.0);
        const chassisMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.5 });
        const chassis = new THREE.Mesh(chassisGeo, chassisMat);
        chassis.position.y = 0.4;
        chassis.castShadow = true;
        group.add(chassis);

        if (v.vehicle_type !== 'AGV') {
            const mastGeo = new THREE.BoxGeometry(0.1, 2.8, 0.8);
            const mastMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
            const mast = new THREE.Mesh(mastGeo, mastMat);
            mast.position.set(0.7, 1.4, 0.0);
            mast.castShadow = true;
            group.add(mast);

            const forkGeo = new THREE.BoxGeometry(0.8, 0.05, 0.1);
            const forkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 });
            
            const forkLeft = new THREE.Mesh(forkGeo, forkMat);
            forkLeft.position.set(1.1, 0.15, -0.2);
            group.add(forkLeft);

            const forkRight = new THREE.Mesh(forkGeo, forkMat);
            forkRight.position.set(1.1, 0.15, 0.2);
            group.add(forkRight);

            if (v.status === 'Busy') {
                const boxGeo = new THREE.BoxGeometry(0.9, 0.8, 0.9);
                const boxMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 });
                const cargoBox = new THREE.Mesh(boxGeo, boxMat);
                cargoBox.position.set(1.2, 0.6, 0.0);
                cargoBox.castShadow = true;
                group.add(cargoBox);
            }
        } else {
            const stripesGeo = new THREE.BoxGeometry(1.4, 0.05, 0.9);
            const stripesMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 });
            const stripes = new THREE.Mesh(stripesGeo, stripesMat);
            stripes.position.y = 0.42;
            group.add(stripes);
        }

        const battLevel = parseInt(v.battery_level || 100);
        const ringGeo = new THREE.RingGeometry(0.8, 0.85, 32);
        ringGeo.rotateX(-Math.PI / 2);
        const ringColor = battLevel < 20 ? 0xef4444 : (v.status === 'Charging' ? 0x10b981 : 0xeab308);
        const ringMat = new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 0.02;
        group.add(ring);

        this.scene.add(group);
        this.vehicleMeshes.set(v.id, group);
    }

    addWorkerMesh(w) {
        if (!this.scene) return;

        const group = new THREE.Group();
        group.position.set(parseFloat(w.current_x) || 0.0, 0.0, parseFloat(w.current_z) || 0.0);
        group.userData = { id: w.id, type: 'worker', data: w };

        const bodyGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.6, 16);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7 });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.8;
        body.castShadow = true;
        group.add(body);

        const headGeo = new THREE.SphereGeometry(0.25, 16, 16);
        const headMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.9 });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.7;
        head.castShadow = true;
        group.add(head);

        const ringGeo = new THREE.RingGeometry(0.4, 0.45, 16);
        ringGeo.rotateX(-Math.PI / 2);
        const ringColor = w.status === 'Available' ? 0x10b981 : 0xf97316;
        const ringMat = new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 0.02;
        group.add(ring);

        this.scene.add(group);
        this.workerMeshes.set(w.id, group);
    }

    addEquipmentMesh(eq) {
        if (!this.scene) return;

        const group = new THREE.Group();
        group.position.set(parseFloat(eq.location_x) || 0.0, 0.0, parseFloat(eq.location_z) || 0.0);

        const boxGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
        const boxMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
        const box = new THREE.Mesh(boxGeo, boxMat);
        box.position.y = 0.2;
        box.castShadow = true;
        group.add(box);

        this.scene.add(group);
        this.equipmentMeshes.set(eq.asset_id, group);
    }

    addChargingStationMesh(cs) {
        if (!this.scene) return;

        const group = new THREE.Group();
        group.position.set(parseFloat(cs.location_x) || 0.0, 0.0, parseFloat(cs.location_z) || 0.0);

        const baseGeo = new THREE.BoxGeometry(1.2, 0.05, 1.2);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.receiveShadow = true;
        group.add(base);

        const pillarGeo = new THREE.BoxGeometry(0.2, 1.5, 0.2);
        const pillarColor = cs.status === 'Available' ? 0x10b981 : 0xeab308;
        const pillarMat = new THREE.MeshStandardMaterial({ color: pillarColor, roughness: 0.3 });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.y = 0.75;
        pillar.castShadow = true;
        group.add(pillar);

        this.scene.add(group);
        this.chargingMeshes.set(cs.station_id, group);
    }

    addDockDoorMesh(d, state) {
        if (!this.scene) return;

        const group = new THREE.Group();
        let xPos = 10.0;
        if (d.id === 'DK-02') xPos = 20.0;
        if (d.id === 'DK-03') xPos = 30.0;

        group.position.set(xPos, 0.0, 0.2);

        const doorGeo = new THREE.BoxGeometry(3.2, 3.8, 0.1);
        const isDocked = d.status === 'Busy' || d.current_truck;
        const doorColor = isDocked ? 0x10b981 : 0x475569;
        
        const doorMat = new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.6 });
        const door = new THREE.Mesh(doorGeo, doorMat);
        door.position.y = isDocked ? 3.0 : 1.9;
        group.add(door);

        if (isDocked) {
            const trailerGeo = new THREE.BoxGeometry(3.0, 4.0, 12.0);
            const trailerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
            const trailer = new THREE.Mesh(trailerGeo, trailerMat);
            trailer.position.set(0.0, 2.0, -6.0);
            group.add(trailer);
        }

        this.scene.add(group);
        this.dockMeshes.set(d.id, group);
    }

    /**
     * Renders or updates IoT device meshes in the 3D scene based on the registry.
     */
    renderIoTDevices() {
        if (!this.scene || !window.DeviceRegistryService) return;

        const devices = window.DeviceRegistryService.getAllDevices();
        devices.forEach(dev => {
            if (!this.deviceMeshes.has(dev.id)) {
                this.addIoTDeviceMesh(dev);
            } else {
                // Update dynamic state (e.g. alarm color shift)
                const group = this.deviceMeshes.get(dev.id);
                const indicator = group.getObjectByName('status_indicator');
                if (indicator) {
                    // Check active alarms for this device
                    const alarms = window.AlarmEscalationEngine ? window.AlarmEscalationEngine.getActiveAlarms() : [];
                    const deviceAlarm = alarms.find(a => a.category === dev.device_code && a.status === 'Active');

                    let color = 0x10b981; // Green (Normal)
                    if (deviceAlarm) {
                        color = deviceAlarm.severity === 'Critical' ? 0xef4444 : 0xf59e0b; // Red (Critical) vs Yellow (Warning)
                    } else if (dev.online === 0) {
                        color = 0x64748b; // Grey (Offline)
                    }

                    indicator.material.color.setHex(color);
                }
            }
        });

        // 1. Process active RFID scan pulse ring expansions
        const now = Date.now();
        for (let i = this.rfidPulses.length - 1; i >= 0; i--) {
            const p = this.rfidPulses[i];
            const elapsed = now - p.timestamp;
            if (elapsed > 1500) {
                this.scene.remove(p.mesh);
                this.rfidPulses.splice(i, 1);
            } else {
                const progress = elapsed / 1500;
                p.mesh.scale.set(1 + progress * 5, 1 + progress * 5, 1 + progress * 5);
                p.mesh.material.opacity = 1 - progress;
            }
        }

        // 2. Process PLC Conveyor animation particles
        const conveyorSpeed = (window.DeviceSimulatorEngine && window.DeviceSimulatorEngine.states['PLC-CONV-01'] && window.DeviceSimulatorEngine.states['PLC-CONV-01'].value !== '0.0 m/s') ? 0.25 : 0.0;
        
        if (conveyorSpeed > 0 && this.conveyorParticles.length === 0) {
            for (let i = 0; i < 5; i++) {
                const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
                const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2 });
                const pMesh = new THREE.Mesh(geo, mat);
                
                const startX = 10.0 + i * 4.0;
                pMesh.position.set(startX, 0.15, 5.0);
                this.scene.add(pMesh);
                this.conveyorParticles.push({ mesh: pMesh, initialX: startX });
            }
        }

        if (this.conveyorParticles.length > 0) {
            const speedModifier = (window.SimulationClock && window.SimulationClock.speed) || 1;
            this.conveyorParticles.forEach(p => {
                if (conveyorSpeed > 0) {
                    p.mesh.position.x += conveyorSpeed * 0.1 * speedModifier;
                    if (p.mesh.position.x > 30.0) {
                        p.mesh.position.x = 10.0;
                    }
                    p.mesh.visible = true;
                } else {
                    p.mesh.visible = false;
                }
            });
        }
    }

    /**
     * Physically constructs a device twin representation.
     */
    addIoTDeviceMesh(dev) {
        const group = new THREE.Group();
        group.position.set(parseFloat(dev.location_x) || 0.0, parseFloat(dev.location_y) || 0.0, parseFloat(dev.location_z) || 0.0);

        const indGeo = new THREE.SphereGeometry(0.15, 16, 16);
        const indMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
        const indicator = new THREE.Mesh(indGeo, indMat);
        indicator.name = 'status_indicator';
        indicator.position.y = 0.45;
        group.add(indicator);

        if (dev.device_type === 'Temperature' || dev.device_type === 'Humidity') {
            const baseGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.4, 8);
            const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
            const base = new THREE.Mesh(baseGeo, baseMat);
            base.position.y = 0.2;
            group.add(base);
        } else if (dev.device_type === 'RFID Reader') {
            const frameGeo = new THREE.BoxGeometry(0.15, 3.2, 0.15);
            const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
            
            const leftPillar = new THREE.Mesh(frameGeo, frameMat);
            leftPillar.position.set(-1.0, 1.6, 0);
            group.add(leftPillar);

            const rightPillar = new THREE.Mesh(frameGeo, frameMat);
            rightPillar.position.set(1.0, 1.6, 0);
            group.add(rightPillar);

            const barGeo = new THREE.BoxGeometry(2.15, 0.15, 0.15);
            const crossbar = new THREE.Mesh(barGeo, frameMat);
            crossbar.position.set(0, 3.2, 0);
            group.add(crossbar);

            indicator.position.set(0, 3.4, 0);
        } else if (dev.device_type === 'PLC Controller') {
            const cabinetGeo = new THREE.BoxGeometry(0.5, 0.7, 0.3);
            const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.3 });
            const cabinet = new THREE.Mesh(cabinetGeo, cabinetMat);
            cabinet.position.y = 0.35;
            group.add(cabinet);

            indicator.position.set(0.15, 0.55, 0.16);
        } else {
            const scGeo = new THREE.BoxGeometry(0.25, 0.25, 0.25);
            const scMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
            const scanner = new THREE.Mesh(scGeo, scMat);
            scanner.position.y = 0.125;
            group.add(scanner);
        }

        this.scene.add(group);
        this.deviceMeshes.set(dev.id, group);

        if (window.TwinIdentityManager) {
            window.TwinIdentityManager.registerTwin(dev.id, group);
        }
    }

    /**
     * Trigger a visual expanding pulse wave on RFID reader scans.
     */
    triggerRFIDPulse(deviceId) {
        if (!this.scene) return;

        const group = this.deviceMeshes.get(deviceId);
        if (!group) return;

        const ringGeo = new THREE.RingGeometry(0.2, 0.25, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 1.0
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(group.position);
        ring.position.y += 3.2;

        this.scene.add(ring);
        this.rfidPulses.push({
            mesh: ring,
            timestamp: Date.now()
        });
    }

    /**
     * Project live data values onto the 2D floating HTML overlay space.
     */
    renderTelemetryOverlay() {
        const labelsOverlay = document.getElementById('labels-overlay');
        if (!labelsOverlay || !window.DeviceRegistryService) return;

        const camera = window.CameraManager ? window.CameraManager.getActiveCamera() : null;
        if (!camera || !this.renderer) return;

        const canvas = this.renderer.domElement;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;

        const projectPoint = (vec3) => {
            const tempV = vec3.clone().project(camera);
            const x = (tempV.x * 0.5 + 0.5) * width;
            const y = (tempV.y * -0.5 + 0.5) * height;
            return { x, y, z: tempV.z };
        };

        const devices = window.DeviceRegistryService.getAllDevices();
        devices.forEach(dev => {
            let labelDiv = document.getElementById(`label-device-${dev.id}`);
            if (!labelDiv) {
                labelDiv = document.createElement('div');
                labelDiv.id = `label-device-${dev.id}`;
                labelDiv.className = 'device-floating-label';
                labelDiv.style.position = 'absolute';
                labelDiv.style.transform = 'translate(-50%, -100%)';
                labelDiv.style.background = 'rgba(15, 23, 42, 0.85)';
                labelDiv.style.border = '1px solid rgba(56, 189, 248, 0.4)';
                labelDiv.style.borderRadius = '4px';
                labelDiv.style.padding = '2px 5px';
                labelDiv.style.color = '#38bdf8';
                labelDiv.style.fontSize = '9px';
                labelDiv.style.fontFamily = 'monospace';
                labelDiv.style.pointerEvents = 'none';
                labelDiv.style.whiteSpace = 'nowrap';
                labelsOverlay.appendChild(labelDiv);
            }

            const group = this.deviceMeshes.get(dev.id);
            if (group) {
                const center3D = group.position.clone();
                center3D.y += 0.8;
                if (dev.device_type === 'RFID Reader') center3D.y += 2.8;

                const pos2D = projectPoint(center3D);

                if (pos2D.z > 1) {
                    labelDiv.style.display = 'none';
                } else {
                    labelDiv.style.display = 'block';
                    labelDiv.style.left = `${pos2D.x}px`;
                    labelDiv.style.top = `${pos2D.y}px`;

                    const states = (window.DeviceSimulatorEngine && window.DeviceSimulatorEngine.states) || {};
                    const ds = states[dev.device_code] || {};
                    let valText = 'Online';

                    if (dev.device_type === 'Temperature') {
                        valText = ds.temperature !== undefined ? `${ds.temperature.toFixed(1)}°C` : 'N/A';
                    } else if (dev.device_type === 'Humidity') {
                        valText = ds.humidity !== undefined ? `${ds.humidity.toFixed(1)}%` : 'N/A';
                    } else if (dev.device_type === 'RFID Reader') {
                        valText = ds.tag_id ? `Scan: ${ds.tag_id}` : 'Idle';
                    } else if (dev.device_type === 'PLC Controller') {
                        valText = ds.value || 'Idle';
                    }

                    labelDiv.innerHTML = `<span style="font-weight: bold;">${dev.device_code}</span>: ${valText}`;
                }
            }
        });

        const activeIds = new Set(devices.map(d => `label-device-${d.id}`));
        labelsOverlay.querySelectorAll('.device-floating-label').forEach(el => {
            if (!activeIds.has(el.id)) {
                el.remove();
            }
        });
    }

    /**
     * Visualizes temperature heatmaps inside the warehouse zones.
     */
    renderHeatmaps() {
        if (!this.scene || !window.DeviceRegistryService) return;

        const sensors = window.DeviceRegistryService.getDevicesByType('Temperature');
        sensors.forEach(sensor => {
            const meshName = `heatmap_ring_${sensor.id}`;
            let ring = this.scene.getObjectByName(meshName);

            const states = (window.DeviceSimulatorEngine && window.DeviceSimulatorEngine.states) || {};
            const ds = states[sensor.device_code] || {};
            const temp = ds.temperature || 4.0;

            const maxTemp = 8.0;
            const ratio = Math.min(1.0, Math.max(0.0, temp / maxTemp));
            
            const hue = (1.0 - ratio) * 240;
            const heatColor = new THREE.Color(`hsl(${hue.toFixed(0)}, 90%, 50%)`);

            if (!ring) {
                const geo = new THREE.CylinderGeometry(4.0, 4.0, 0.05, 32);
                const mat = new THREE.MeshBasicMaterial({
                    color: heatColor,
                    transparent: true,
                    opacity: 0.15,
                    side: THREE.DoubleSide
                });
                ring = new THREE.Mesh(geo, mat);
                ring.name = meshName;
                
                ring.position.set(parseFloat(sensor.location_x) || 0.0, 0.02, parseFloat(sensor.location_z) || 0.0);
                this.scene.add(ring);
            } else {
                ring.material.color.copy(heatColor);
            }
        });
    }

    /**
     * Render risk predictions overlays (such as capacity spikes warnings).
     */
    renderPredictions() {
        if (!this.scene) return;

        const state = window.StateStore ? window.StateStore.getState() : null;
        const predictions = (state && state.aiPredictions) || [];
        
        predictions.forEach(p => {
            if (p.prediction_type === 'Occupancy Overload Forecast') {
                const csZone = this.scene.getObjectByName('zone_Cold Storage');
                if (csZone) {
                    const elapsed = Date.now() % 1000;
                    csZone.material.color.setHex(elapsed > 500 ? 0xef4444 : 0x1e293b);
                    csZone.material.opacity = elapsed > 500 ? 0.35 : 0.15;
                }
            }
        });
    }

    /**
     * Render optimized TSP picking paths overlay on top of standard routes.
     */
    renderOptimizationPaths() {
        if (!this.scene) return;

        const name = 'optimized_routing_line';
        let line = this.scene.getObjectByName(name);
        if (line) this.scene.remove(line);

        const state = window.StateStore ? window.StateStore.getState() : null;
        if (state && state.pickingRoute && state.pickingRoute.length > 0) {
            const points = window.OptimizationEngine ? window.OptimizationEngine.optimizePath(state.pickingRoute) : state.pickingRoute;
            
            const threePoints = points.map(p => new THREE.Vector3(p.x, 0.2, p.z));
            const geometry = new THREE.BufferGeometry().setFromPoints(threePoints);
            const material = new THREE.LineDashedMaterial({
                color: 0x10b981,
                dashSize: 0.5,
                gapSize: 0.2,
                linewidth: 2
            });
            line = new THREE.Line(geometry, material);
            line.name = name;
            line.computeLineDistances();
            this.scene.add(line);
        }
    }

    /**
     * Renders wireframe meshes at suggested physical targets for layout optimizations.
     */
    renderGhostLayout() {
        if (!this.scene) return;

        const name = 'opt_ghost_mesh_R-B1-36';
        let ghost = this.scene.getObjectByName(name);

        const recs = (window.RecommendationWorkflowEngine && window.RecommendationWorkflowEngine.recommendations) || [];
        const isB12Pending = recs.some(r => r.id === 'REC-LAY-01' && (r.status === 'Generated' || r.status === 'Reviewed' || r.status === 'Approved'));

        if (isB12Pending) {
            if (!ghost) {
                const geo = new THREE.BoxGeometry(2.0, 3.0, 1.2);
                const mat = new THREE.MeshBasicMaterial({
                    color: 0xf59e0b,
                    wireframe: true,
                    transparent: true,
                    opacity: 0.60
                });
                ghost = new THREE.Mesh(geo, mat);
                ghost.name = name;
                ghost.position.set(66.0, 1.5, 34.0);
                this.scene.add(ghost);
            }
        } else {
            if (ghost) {
                this.scene.remove(ghost);
            }
        }
    }

    /**
     * Renders warning hazard circles around anomaly sensors.
     */
    renderRiskHeatmaps() {
        if (!this.scene) return;

        const name = 'anomaly_hazard_ring_TEMP-101';
        let ring = this.scene.getObjectByName(name);

        const anomalies = (window.AnomalyDetectionEngine && window.AnomalyDetectionEngine.anomalies) || [];
        const activeAnomaly = anomalies.some(an => an.entity_id === 'TEMP-101');

        if (activeAnomaly) {
            const tempSensor = window.DeviceRegistryService ? window.DeviceRegistryService.getAllDevices().find(d => d.device_code === 'TEMP-101') : null;
            if (tempSensor) {
                if (!ring) {
                    const geo = new THREE.RingGeometry(0.6, 0.7, 32);
                    const mat = new THREE.MeshBasicMaterial({
                        color: 0xef4444,
                        side: THREE.DoubleSide,
                        transparent: true,
                        opacity: 0.8
                    });
                    ring = new THREE.Mesh(geo, mat);
                    ring.name = name;
                    ring.rotation.x = Math.PI / 2;
                    ring.position.set(parseFloat(tempSensor.location_x), 0.1, parseFloat(tempSensor.location_z));
                    this.scene.add(ring);
                } else {
                    const scale = 1.0 + Math.sin(Date.now() * 0.005) * 0.2;
                    ring.scale.set(scale, scale, scale);
                }
            }
        } else {
            if (ring) this.scene.remove(ring);
        }
    }

    /**
     * Projects confidence tag labels above recommendation outlines.
     */
    renderConfidenceOverlay() {
        const labelsOverlay = document.getElementById('labels-overlay');
        if (!labelsOverlay) return;

        const recs = (window.RecommendationWorkflowEngine && window.RecommendationWorkflowEngine.recommendations) || [];
        const isB12Pending = recs.some(r => r.id === 'REC-LAY-01' && (r.status === 'Generated' || r.status === 'Reviewed' || r.status === 'Approved'));

        let labelDiv = document.getElementById('label-opt-ghost-R-B1-36');
        
        if (isB12Pending) {
            if (!labelDiv) {
                labelDiv = document.createElement('div');
                labelDiv.id = 'label-opt-ghost-R-B1-36';
                labelDiv.className = 'device-floating-label';
                labelDiv.style.position = 'absolute';
                labelDiv.style.transform = 'translate(-50%, -100%)';
                labelDiv.style.background = 'rgba(245, 158, 11, 0.9)';
                labelDiv.style.border = '1px solid #f59e0b';
                labelDiv.style.borderRadius = '4px';
                labelDiv.style.padding = '2px 6px';
                labelDiv.style.color = '#0f172a';
                labelDiv.style.fontSize = '10px';
                labelDiv.style.fontWeight = 'bold';
                labelDiv.style.fontFamily = 'monospace';
                labelDiv.style.pointerEvents = 'none';
                labelDiv.style.whiteSpace = 'nowrap';
                labelsOverlay.appendChild(labelDiv);
            }

            const camera = window.CameraManager ? window.CameraManager.getActiveCamera() : null;
            if (camera && this.renderer) {
                const canvas = this.renderer.domElement;
                const width = canvas.clientWidth;
                const height = canvas.clientHeight;

                const tempV = new THREE.Vector3(66.0, 3.2, 34.0).project(camera);
                const x = (tempV.x * 0.5 + 0.5) * width;
                const y = (tempV.y * -0.5 + 0.5) * height;

                if (tempV.z > 1) {
                    labelDiv.style.display = 'none';
                } else {
                    labelDiv.style.display = 'block';
                    labelDiv.style.left = `${x}px`;
                    labelDiv.style.top = `${y}px`;
                    labelDiv.innerHTML = `AI Layout Option REC-LAY-01: Move R-B1-36 to (66, 34) (Confidence: 94.2%)`;
                }
            }
        } else {
            if (labelDiv) labelDiv.remove();
        }
    }

    /**
     * Set dimming states on entities based on active selected Rack / Component ID.
     */
    applyRackFocus(rackId) {
        this.originalMaterialStates = this.originalMaterialStates || new Map();
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const state = StateStore.getState();
        const focusRackId = (state.selection && state.selection.focusMode) ? state.selection.focusedRackId : rackId;
        
        const getBelongsToRack = (id) => {
            if (id === focusRackId) return true;
            const entity = entities.find(e => e.id === id);
            if (entity && entity.parent_id) {
                return getBelongsToRack(entity.parent_id);
            }
            return false;
        };

        for (const [id, meshGroup] of this.entityMeshes) {
            const belongs = getBelongsToRack(id);
            meshGroup.traverse(child => {
                if (child.isMesh && child.material) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    mats.forEach(mat => {
                        const key = `${id}_${child.uuid}`;
                        if (!this.originalMaterialStates.has(key)) {
                            this.originalMaterialStates.set(key, {
                                opacity: mat.opacity,
                                transparent: mat.transparent,
                                visible: child.visible
                            });
                        }
                        if (belongs) {
                            mat.transparent = false;
                            mat.opacity = 1.0;
                            child.visible = true;
                        } else {
                            mat.transparent = true;
                            mat.opacity = 0.1;
                        }
                    });
                }
            });
        }

        // Dim zones as well
        for (const [id, mesh] of this.zoneMeshes) {
            const belongs = id === rackId;
            mesh.traverse(child => {
                if (child.isMesh && child.material) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    mats.forEach(mat => {
                        const key = `${id}_${child.uuid}`;
                        if (!this.originalMaterialStates.has(key)) {
                            this.originalMaterialStates.set(key, {
                                opacity: mat.opacity,
                                transparent: mat.transparent,
                                visible: child.visible
                            });
                        }
                        if (belongs) {
                            mat.transparent = true;
                            mat.opacity = 0.4;
                            child.visible = true;
                        } else {
                            mat.transparent = true;
                            mat.opacity = 0.02;
                        }
                    });
                }
            });
        }
    }

    /**
     * Restore original opacities and visibility attributes.
     */
    clearRackFocus() {
        if (!this.originalMaterialStates) return;
        for (const [id, meshGroup] of this.entityMeshes) {
            meshGroup.traverse(child => {
                if (child.isMesh && child.material) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    mats.forEach(mat => {
                        const key = `${id}_${child.uuid}`;
                        const orig = this.originalMaterialStates.get(key);
                        if (orig) {
                            mat.opacity = orig.opacity;
                            mat.transparent = orig.transparent;
                            child.visible = orig.visible;
                        }
                    });
                }
            });
        }

        for (const [id, mesh] of this.zoneMeshes) {
            mesh.traverse(child => {
                if (child.isMesh && child.material) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    mats.forEach(mat => {
                        const key = `${id}_${child.uuid}`;
                        const orig = this.originalMaterialStates.get(key);
                        if (orig) {
                            mat.opacity = orig.opacity;
                            mat.transparent = orig.transparent;
                            child.visible = orig.visible;
                        }
                    });
                }
            });
        }
        this.originalMaterialStates.clear();
    }

    updateHoverHighlight(id, mesh) {
        // Clean up any existing hover visuals
        if (this.hoverHighlightMesh) {
            this.scene.remove(this.hoverHighlightMesh);
            this.hoverHighlightMesh = null;
        }
        if (this._hoverGlowMesh) {
            if (this._hoverGlowMesh.parent) {
                this._hoverGlowMesh.parent.remove(this._hoverGlowMesh);
            }
            this._hoverGlowMesh = null;
        }
        // No 3D highlight — a compact tooltip is shown by InteractionEngine instead
    }

    /**
     * Show a semi-transparent "drag ghost" footprint around the object being moved.
     */
    showDragGhost(id) {
        this.hideDragGhost();
        if (!this.scene) return;
        const mesh = this.entityMeshes.get(id) || this.zoneMeshes.get(id);
        if (!mesh) return;
        this.dragGhostMesh = new THREE.BoxHelper(mesh, 0x38bdf8);
        this.scene.add(this.dragGhostMesh);
        this.dragGhostMesh.update();
    }

    updateDragGhost() {
        if (this.dragGhostMesh) {
            this.dragGhostMesh.update();
        }
    }

    hideDragGhost() {
        if (this.dragGhostMesh) {
            this.scene.remove(this.dragGhostMesh);
            this.dragGhostMesh = null;
        }
    }

    getProductDetails(placement, state) {
        const productLibrary = state && state.workspaceSettings && state.workspaceSettings.productLibrary ?
            state.workspaceSettings.productLibrary : [];
        const template = productLibrary.find(lib => lib.sku === placement.sku);
        return {
            id: placement.id,
            sku: placement.sku,
            name: template ? template.name : 'Unknown Product',
            category: template ? template.category : 'Cartons',
            color: template ? template.color : '#eab308',
            width: template ? template.width : 0.5,
            height: template ? template.height : 0.5,
            depth: template ? template.depth : 0.5,
            shape_3d: template ? template.shape_3d : 'box'
        };
    }

    updateSlotWireframeColor(slotId) {
        const slotGroup = this.entityMeshes.get(slotId);
        if (!slotGroup) return;
        
        const state = window.StateStore ? window.StateStore.getState() : null;
        const placedInThisSlot = state && state.workspaceSettings && state.workspaceSettings.productPlacements ?
            state.workspaceSettings.productPlacements.filter(p => p.slotId === slotId) : [];
        const placedCount = placedInThisSlot.length;

        const slotEntity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === slotId) : null;
        const templates = state && state.workspaceSettings && state.workspaceSettings.productLibrary ?
            state.workspaceSettings.productLibrary : [];
        const total = (slotEntity && window.GeometryEngine) ?
            window.GeometryEngine.computeSlotCapacity(slotEntity.geometry, templates) : 3;

        let statusColor = 0x10b981; // Green: empty
        if (placedCount > 0) {
            if (placedCount >= total) {
                statusColor = 0x8b5cf6; // Purple: full
            } else {
                statusColor = 0x2563eb; // Blue: partially filled
            }
        }
        
        slotGroup.traverse(child => {
            if (child.isLineSegments) {
                if (child.material) child.material.color.setHex(statusColor);
            }
        });

        // Refresh the capacity widget if this slot is currently selected
        if (state && state.selection && (state.selection.selectedEntityId === slotId || (state.selection.selectedEntityIds || []).includes(slotId))) {
            if (window.EventBus) {
                window.EventBus.publish('slot:capacity:changed', slotId);
            }
        }
    }

    updateProductMesh(placementId, action) {
        this._productMeshes = this._productMeshes || new Map();
        this._productAnimations = this._productAnimations || new Map();
        
        const state = window.StateStore ? window.StateStore.getState() : null;
        if (!state) return;
        
        const placement = state.workspaceSettings && state.workspaceSettings.productPlacements ?
            state.workspaceSettings.productPlacements.find(p => p.id === placementId) : null;
            
        if (action === 'delete') {
            const mesh = this._productMeshes.get(placementId);
            if (mesh) {
                const oldSlotId = mesh.userData.slotId;
                this._productAnimations.set(placementId, {
                    type: 'scale',
                    startTime: Date.now(),
                    duration: 200,
                    startScale: mesh.scale.x,
                    endScale: 0.01,
                    mesh: mesh,
                    onComplete: () => {
                        if (mesh.parent) mesh.parent.remove(mesh);
                        this._productMeshes.delete(placementId);
                        if (oldSlotId) this.updateSlotWireframeColor(oldSlotId);
                    }
                });
            }
            return;
        }
        
        if (!placement) return;
        
        const slotId = placement.slotId;
        const slotGroup = this.entityMeshes.get(slotId);
        if (!slotGroup) return;
        
        const slotEntity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === slotId) : null;
        if (!slotEntity) return;
        
        const placedInThisSlot = state.workspaceSettings.productPlacements.filter(p => p.slotId === slotId);
        const productsWithDetails = placedInThisSlot.map(p => this.getProductDetails(p, state));
        const placements3D = window.GeometryEngine ?
            window.GeometryEngine.arrangeProductsInSlot(slotEntity.geometry, productsWithDetails) : [];
            
        const p3d = placements3D.find(item => item.id === placementId);
        if (!p3d) return;
        
        const targetPos = new THREE.Vector3(p3d.x, p3d.y + p3d.height / 2, p3d.z);
        let mesh = this._productMeshes.get(placementId);
        
        if (action === 'add' || !mesh) {
            let cargoGeo;
            if (p3d.shape_3d === 'cylinder' || p3d.category === 'Barrels') {
                cargoGeo = new THREE.CylinderGeometry(p3d.width / 2, p3d.width / 2, p3d.height, 16);
            } else {
                cargoGeo = new THREE.BoxGeometry(p3d.width, p3d.height, p3d.depth);
            }

            const cargoMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(p3d.color),
                roughness: 0.7,
                metalness: 0.1
            });
            
            mesh = new THREE.Mesh(cargoGeo, cargoMat);
            mesh.scale.set(0.01, 0.01, 0.01);
            mesh.position.copy(targetPos);
            mesh.userData = { id: placementId, type: 'product', sku: p3d.sku, slotId: slotId };
            
            slotGroup.add(mesh);
            this._productMeshes.set(placementId, mesh);
            
            this._productAnimations.set(placementId, {
                type: 'scale',
                startTime: Date.now(),
                duration: 200,
                startScale: 0.01,
                endScale: 1.0,
                mesh: mesh,
                onComplete: () => {
                    this.updateSlotWireframeColor(slotId);
                }
            });
            
            placedInThisSlot.forEach(other => {
                if (other.id !== placementId) {
                    this.updateProductMesh(other.id, 'rearrange');
                }
            });
            
        } else if (action === 'move') {
            const oldSlotId = mesh.userData.slotId;
            mesh.userData.slotId = slotId;
            
            if (mesh.parent !== slotGroup) {
                const worldPos = new THREE.Vector3();
                mesh.getWorldPosition(worldPos);
                slotGroup.worldToLocal(worldPos);
                mesh.position.copy(worldPos);
                slotGroup.add(mesh);
            }
            
            this._productAnimations.set(placementId, {
                type: 'position',
                startTime: Date.now(),
                duration: 200,
                startPos: mesh.position.clone(),
                endPos: targetPos,
                mesh: mesh,
                onComplete: () => {
                    this.updateSlotWireframeColor(slotId);
                    if (oldSlotId && oldSlotId !== slotId) {
                        this.updateSlotWireframeColor(oldSlotId);
                    }
                }
            });
            
            if (oldSlotId && oldSlotId !== slotId) {
                const oldPlaced = state.workspaceSettings.productPlacements.filter(p => p.slotId === oldSlotId);
                oldPlaced.forEach(p => this.updateProductMesh(p.id, 'rearrange'));
            }
            
            placedInThisSlot.forEach(other => {
                if (other.id !== placementId) {
                    this.updateProductMesh(other.id, 'rearrange');
                }
            });
            
        } else if (action === 'rearrange') {
            this._productAnimations.set(placementId, {
                type: 'position',
                startTime: Date.now(),
                duration: 200,
                startPos: mesh.position.clone(),
                endPos: targetPos,
                mesh: mesh
            });
        } else if (action === 'update') {
            mesh.material.color.setHex(new THREE.Color(p3d.color).getHex());
            if (mesh.geometry) mesh.geometry.dispose();
            if (p3d.shape_3d === 'cylinder' || p3d.category === 'Barrels') {
                mesh.geometry = new THREE.CylinderGeometry(p3d.width / 2, p3d.width / 2, p3d.height, 16);
            } else {
                mesh.geometry = new THREE.BoxGeometry(p3d.width, p3d.height, p3d.depth);
            }
            mesh.position.copy(targetPos);
        }
    }

    showProductDragPreview(sku, slotId) {
        this.hideProductDragPreview();
        
        const state = window.StateStore ? window.StateStore.getState() : null;
        if (!state) return;
        
        const slotGroup = this.entityMeshes.get(slotId);
        if (!slotGroup) return;
        
        const slotEntity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === slotId) : null;
        if (!slotEntity) return;
        
        const placedInThisSlot = state.workspaceSettings.productPlacements.filter(p => p.slotId === slotId);
        const productLibrary = state.workspaceSettings.productLibrary || [];
        const template = productLibrary.find(lib => lib.sku === sku);
        if (!template) return;
        
        const mockPlacements = [...placedInThisSlot, { id: 'temp_preview', sku: sku }];
        const productsWithDetails = mockPlacements.map(p => this.getProductDetails(p, state));
        const placements3D = window.GeometryEngine ?
            window.GeometryEngine.arrangeProductsInSlot(slotEntity.geometry, productsWithDetails) : [];
            
        const p3d = placements3D.find(item => item.id === 'temp_preview');
        if (!p3d) return;
        
        let cargoGeo;
        if (p3d.shape_3d === 'cylinder' || p3d.category === 'Barrels') {
            cargoGeo = new THREE.CylinderGeometry(p3d.width / 2, p3d.width / 2, p3d.height, 16);
        } else {
            cargoGeo = new THREE.BoxGeometry(p3d.width, p3d.height, p3d.depth);
        }

        const cargoMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(p3d.color),
            transparent: true,
            opacity: 0.5
        });
        
        this._productPreviewMesh = new THREE.Mesh(cargoGeo, cargoMat);
        this._productPreviewMesh.position.set(p3d.x, p3d.y + p3d.height / 2, p3d.z);
        
        slotGroup.add(this._productPreviewMesh);
        this._productPreviewSlotId = slotId;
    }

    hideProductDragPreview() {
        if (this._productPreviewMesh) {
            if (this._productPreviewMesh.parent) {
                this._productPreviewMesh.parent.remove(this._productPreviewMesh);
            }
            this._productPreviewMesh = null;
            this._productPreviewSlotId = null;
        }
    }

    updateAnimations() {
        if (!this._productAnimations || this._productAnimations.size === 0) return;
        const now = Date.now();
        for (const [id, anim] of this._productAnimations.entries()) {
            const elapsed = now - anim.startTime;
            const progress = Math.min(1, elapsed / anim.duration);
            const ease = 1 - Math.pow(1 - progress, 3); // Cubic Ease Out
            
            if (anim.type === 'scale') {
                const scale = anim.startScale + (anim.endScale - anim.startScale) * ease;
                anim.mesh.scale.set(scale, scale, scale);
            } else if (anim.type === 'position') {
                anim.mesh.position.lerpVectors(anim.startPos, anim.endPos, ease);
            }
            
            if (progress >= 1) {
                if (anim.onComplete) anim.onComplete();
                this._productAnimations.delete(id);
            }
        }
    }
}

window.SceneBuilder = new SceneBuilderClass();
