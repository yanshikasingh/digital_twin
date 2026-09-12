/**
 * assets/js/app.js
 *
 * Front-end Application UI Coordinator and WebGL Initializer.
 */
class AppController {
    constructor() {
        window.App = this;
        this.scene = null;
        this.renderer = null;
        this.controls = null;
        this.currentStep = 1;
        this.warehouseId = null;

        // Autosave management
        this.autosaveTimer = null;
        this.isDirty = false;

        // Explorer collapse + rebuild debounce state (Phase 4)
        this._explorerCollapsed = {};
        this._explorerRebuildTimer = null;
        this._backupTimer = null;

        document.addEventListener('DOMContentLoaded', () => this.init());
    }

    async init() {
        Logger.info('[AppController] Initializing core components...');

        await this.loadConfigurations();

        this.initWebGL();
        this.initWizard();
        this.initToolbar();
        this.initToolbarControls();
        this.initSettings();
        this.initProductLibrary();
        this.initEventBindings();
        this.initLayoutEditor();
        this.initDialogs();
        this.initPhase6UI();

        // Load default initial dimensions from wizard
        this.updateStateFromWizard();

        // Fetch existing warehouses list
        this.loadWarehouses();

        // Warehouse selector hook
        const whSelect = document.getElementById('warehouse-select');
        if (whSelect) {
            whSelect.addEventListener('change', (e) => {
                const id = e.target.value;
                if (id) {
                    this.openWarehouse(id);
                }
            });
        }
    }

    async loadConfigurations() {
        try {
            Logger.info('[AppController] Loading configuration files...');
            const [engineRes, cameraRes, gridRes] = await Promise.all([
                fetch('config/engine.json').then(r => r.json()),
                fetch('config/camera.json').then(r => r.json()),
                fetch('config/grid.json').then(r => r.json())
            ]);

            // Save settings to StateStore
            StateStore.setState({
                grid: {
                    size: gridRes.defaultSize,
                    snap: gridRes.snapToGrid,
                    visible: true
                },
                theme: engineRes.defaultTheme,
                camera: {
                    mode: cameraRes.modes[0],
                    angle: cameraRes.angles[0]
                }
            });

            this.autosaveIntervalMs = engineRes.autosaveIntervalMs || 10000;
            Logger.setLevel(engineRes.loggingLevel || 'DEBUG');

            // Apply camera configuration
            CameraManager.configure(cameraRes);

            Logger.info('[AppController] Configurations loaded successfully.');
        } catch (err) {
            Logger.error('[AppController] Failed to load config files, using defaults.', err);
            this.autosaveIntervalMs = 10000;
        }
    }

    initWebGL() {
        const container = document.getElementById('canvas3d');
        const width = container.clientWidth;
        const height = container.clientHeight;

        // 1. Create Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0f172a); // Slate-900 base background color
        this.scene.fog = null;

        // 2. Lights — hemisphere key + warm rim fill + shadow-casting directional
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.85);
        this.scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
        dirLight.position.set(60, 120, 45);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 1;
        dirLight.shadow.camera.far = 600;
        dirLight.shadow.camera.left = -160;
        dirLight.shadow.camera.right = 160;
        dirLight.shadow.camera.top = 160;
        dirLight.shadow.camera.bottom = -160;
        dirLight.shadow.bias = -0.0008;
        this.scene.add(dirLight);
        this.sunLight = dirLight;

        // Cool fill light opposite the key for balanced definition
        const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
        fillLight.position.set(-80, 40, -60);
        this.scene.add(fillLight);

        // 3. Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;
        container.appendChild(this.renderer.domElement);

        // 4. Cameras via CameraManager
        CameraManager.init(width / height, width, height);
        const activeCamera = CameraManager.getActiveCamera();

        // 5. Controls
        this.controls = new THREE.OrbitControls(activeCamera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.02; // Limit below ground plane rotation
        CameraManager.setControls(this.controls);

        // 6. Bind Engines to Scene/DOM element
        SceneBuilder.init(this.scene);
        SelectionEngine.init(activeCamera, this.renderer.domElement);
        InteractionEngine.init(activeCamera, this.renderer.domElement);

        // Initialize Physics Engine asynchronously
        if (window.PhysicsEngine) {
            window.PhysicsEngine.init();
        }

        // Resize hook
        window.addEventListener('resize', () => this.onResize());

        // Run rendering loop
        this.animate();
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const now = performance.now();
        const delta = this._lastFrameTime ? (now - this._lastFrameTime) / 1000 : 0.016;
        this._lastFrameTime = now;

        // Auto-recover if the container size changed or initialized at 0x0
        const container = document.getElementById('canvas3d');
        if (container && this.renderer) {
            const size = new THREE.Vector2();
            this.renderer.getSize(size);
            if (size.x !== container.clientWidth || size.y !== container.clientHeight) {
                if (container.clientWidth > 0 && container.clientHeight > 0) {
                    this.onResize();
                }
            }
        }

        // Update Physics simulation step
        if (window.PhysicsEngine && window.PhysicsEngine.isEnabled()) {
            window.PhysicsEngine.update(delta);
        }

        if (window.SceneBuilder && typeof window.SceneBuilder.updateAnimations === 'function') {
            window.SceneBuilder.updateAnimations();
        }

        // Update controls
        if (this.controls) {
            this.controls.update();
        }

        // Render passes via RenderPipeline
        if (this.renderer && this.scene && CameraManager.getActiveCamera()) {
            RenderPipeline.render(this.scene, CameraManager.getActiveCamera(), this.renderer);
        }
    }

    onResize() {
        const container = document.getElementById('canvas3d');
        const width = container.clientWidth;
        const height = container.clientHeight;

        if (this.renderer) {
            this.renderer.setSize(width, height);
        }

        CameraManager.handleResize(width / height, width, height);
    }

    /**
     * Creation Wizard Management
     */
    initWizard() {
        const prevBtn = document.getElementById('wizard-prev-btn');
        const nextBtn = document.getElementById('wizard-next-btn');

        prevBtn.addEventListener('click', () => this.navigateWizard(-1));
        nextBtn.addEventListener('click', () => this.navigateWizard(1));

        // Listen for dimension inputs to provide live blueprint updates
        ['w-length', 'w-width', 'w-height'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => this.updateStateFromWizard());
        });

        // Add Reserved space button event
        document.getElementById('add-reserved-btn').addEventListener('click', () => this.addReservedSpaceFromUI());
    }

    updateStateFromWizard() {
        const length = parseFloat(document.getElementById('w-length').value) || 0;
        const width = parseFloat(document.getElementById('w-width').value) || 0;
        const height = parseFloat(document.getElementById('w-height').value) || 0;

        // Calculate statistics live
        const area = length * width;
        const volume = area * height;

        // Push updates to StateStore
        StateStore.setState({
            dimensions: { length, width, height },
            statistics: {
                totalArea: area,
                totalVolume: volume,
                usableArea: area // defaults to area
            }
        });

        // Update confirmation metrics
        document.getElementById('confirm-area').textContent = `${area.toFixed(0)} m²`;
        document.getElementById('confirm-volume').textContent = `${volume.toFixed(0)} m³`;
    }

    navigateWizard(direction) {
        const nextBtn = document.getElementById('wizard-next-btn');
        const prevBtn = document.getElementById('wizard-prev-btn');

        // Check if finalizing layout generation from step 6
        if (this.currentStep === 6 && direction === 1) {
            this.generateDigitalWarehouse();
            return;
        }

        const currentStepDiv = document.querySelector(`.wizard-step[data-step="${this.currentStep}"]`);

        // Save current step data to local state
        this.updateStateFromWizard();

        if (currentStepDiv) {
            currentStepDiv.classList.remove('active');
        }

        this.currentStep += direction;

        const nextStepDiv = document.querySelector(`.wizard-step[data-step="${this.currentStep}"]`);
        if (nextStepDiv) {
            nextStepDiv.classList.add('active');
        }

        // Manage button labels
        prevBtn.disabled = this.currentStep === 1;

        if (this.currentStep === 6) {
            nextBtn.textContent = 'Generate Layout';
        } else {
            nextBtn.textContent = 'Next';
        }
    }

    async generateDigitalWarehouse() {
        Logger.info('[AppController] Posting warehouse blueprint properties...');

        const state = StateStore.getState();
        const payload = {
            warehouse_code: document.getElementById('w-code').value,
            warehouse_name: document.getElementById('w-name').value,
            type: document.getElementById('w-type').value,
            status: 'Active',
            shape: document.getElementById('w-shape').value,
            dimensions: {
                length: state.dimensions.length,
                width: state.dimensions.width,
                height: state.dimensions.height
            },
            settings: {
                theme: state.theme,
                grid_size: state.grid.size,
                snap_to_grid: state.grid.snap ? 1 : 0
            }
        };

        try {
            const res = await fetch('api.php/v1/warehouses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();

            if (result.status === 'success') {
                this.warehouseId = result.data.warehouse_id;
                StateStore.setState({
                    manifest: {
                        id: this.warehouseId,
                        code: payload.warehouse_code,
                        name: payload.warehouse_name,
                        type: payload.type
                    }
                });

                Logger.info(`[AppController] Warehouse created successfully. ID: ${this.warehouseId}`);
                
                // Switch sidebar layout to zone planner
                this.showZonePlannerPanel(true);

                // Re-center camera fit
                CameraManager.fitToWarehouse(state.dimensions.length, state.dimensions.width, state.dimensions.height);

                // Setup autosave loop (every 10 seconds)
                this.setupAutosave();

                // Reload warehouses select list
                this.loadWarehouses();
                if (window.EventBus) window.EventBus.publish('warehouse:created', this.warehouseId);
                if (window.UIToast) UIToast.success('Warehouse Created', `Digital twin "${payload.warehouse_name}" is ready.`);

                alert('Digital Twin Warehouse Generated Successfully!');
            } else {
                throw new Error(result.message);
            }
        } catch (err) {
            Logger.error('[AppController] Generation failed:', err);
            alert('Failed to generate warehouse database configuration: ' + err.message);
        }
    }

    addReservedSpaceFromUI() {
        const type = document.getElementById('res-type').value;
        const state = StateStore.getState();

        // Calculate default centered positions
        const wLength = state.dimensions.length;
        const wWidth = state.dimensions.width;

        // Build generic Entity following ECS component scheme
        const entity = {
            id: `${type}_${Math.random().toString(36).substr(2, 5)}`,
            type: 'ReservedSpace',
            parent_id: null,
            transform: {
                position: { x: wLength / 2, y: 0.0, z: wWidth / 2 },
                rotation: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 }
            },
            geometry: {
                length: 6.0,
                width: 4.0,
                height: 3.0,
                shape: 'rectangle'
            },
            render: {
                material: type, // Matches office, safety, or loading dock colors
                layer: 'zones',
                visible: true,
                color: type === 'office' ? '#0ea5e9' : (type === 'dock' ? '#10b981' : '#ef4444')
            },
            metadata: {
                name: `${type.toUpperCase()} AREA`,
                description: 'Designated structural space block',
                tags: ['reserved', type]
            }
        };

        // Resolve collision placement check: shift if colliding
        let position = { x: wLength / 2, y: 0.0, z: wWidth / 2 };
        let collision = true;
        let attempts = 0;
        const step = entity.geometry.length + 1.0; // shift length + 1m spacing

        while (collision && attempts < 20) {
            entity.transform.position = { ...position };
            const validation = ConstraintEngine.validateEntity(entity, StateStore.getState());
            if (validation.valid) {
                collision = false;
            } else {
                position.x += step;
                if (position.x + entity.geometry.length / 2 > wLength) {
                    position.x = entity.geometry.length / 2 + 1.0;
                    position.z += entity.geometry.width + 1.0;
                }
                attempts++;
            }
        }

        // Validate positioning constraints first
        const validation = ConstraintEngine.validateEntity(entity, state);
        if (!validation.valid) {
            alert('Constraint Error: ' + validation.message);
            return;
        }

        // Add logical element via History Command execution
        HistoryService.execute(new AddEntityCommand(entity));
        this.isDirty = true;
    }

    updateStatistics() {
        const entities = LayoutEngine.getEntities();
        const state = StateStore.getState();

        const totalArea = state.dimensions.length * state.dimensions.width;
        let reservedArea = 0;

        entities.forEach(ent => {
            if (ent.type === 'ReservedSpace') {
                reservedArea += ent.geometry.length * ent.geometry.width;
            }
        });

        let stats = {
            totalArea: totalArea,
            totalVolume: totalArea * state.dimensions.height,
            usableArea: totalArea - reservedArea,
            reservedArea: reservedArea,
            storageArea: 0.0,
            freeArea: totalArea - reservedArea,
            zoneCount: state.zones ? state.zones.length : 0
        };

        if (window.ZoneStatisticsEngine) {
            stats = ZoneStatisticsEngine.calculate(state.dimensions, state.zones || [], state.reservations || []);
            stats.reservedArea += reservedArea;
            stats.usableArea = stats.totalArea - stats.reservedArea;
            stats.freeArea = Math.max(0, stats.totalArea - (stats.storageArea + stats.reservedArea));
        }

        StateStore.setState({
            statistics: {
                totalArea: stats.totalArea,
                totalVolume: stats.totalVolume,
                usableArea: stats.usableArea,
                reservedArea: stats.reservedArea,
                storageArea: stats.storageArea,
                freeArea: stats.freeArea
            }
        });

        // Diagnostics preview call for AI Context Builder
        if (window.AIContextBuilder) {
            const aiContext = AIContextBuilder.build(StateStore.getState(), entities);
            Logger.debug('[AppController] Compiled AI Context Snapshot Preview:', aiContext);
        }
    }

    /**
     * Left floating toolbar actions
     */
    initToolbar() {
        // Toggle camera projection mode (Perspective vs. Ortho)
        document.getElementById('tool-camera-ortho').addEventListener('click', () => {
            const cameraState = StateStore.getState().camera;
            const newMode = cameraState.mode === 'perspective' ? 'orthographic' : 'perspective';
            StateStore.setState({ camera: { mode: newMode } });
        });

        // Toggle Grid Visibility
        document.getElementById('tool-grid-toggle').addEventListener('click', () => {
            const gridState = StateStore.getState().grid;
            StateStore.setState({ grid: { visible: !gridState.visible } });
        });

        // Measure Tool
        const measureBtn = document.getElementById('tool-measure');
        measureBtn.addEventListener('click', () => {
            measureBtn.classList.toggle('active');
            const isActive = measureBtn.classList.contains('active');
            InteractionEngine.toggleMeasurementTool(isActive);
            const readout = document.getElementById('measurement-readout');
            if (readout) {
                readout.textContent = isActive ? '| Click first point...' : '';
            }
            if (!isActive && window.SceneBuilder) {
                SceneBuilder.clearMeasurementVisuals();
                this._hideDragDistance();
            }
        });
    }

    /**
     * Top toolbar actions: Save, Reset Layout, and Camera controls.
     */
    initToolbarControls() {
        // Save Layout (manual)
        const saveBtn = document.getElementById('save-btn');
        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                if (!this.warehouseId) {
                    alert('Please create or open a warehouse first.');
                    if (window.UIToast) UIToast.warning('No Warehouse Open', 'Create or open a warehouse before saving.');
                    return;
                }
                const ok = await SaveService.saveNow(this);
                if (ok) {
                    if (window.UIToast) UIToast.success('Layout Saved', 'All changes persisted successfully.');
                    alert('Layout saved successfully.');
                } else {
                    if (window.UIToast) UIToast.error('Save Failed', 'Could not persist the layout. Check the console for details.');
                    alert('Failed to save layout. Check the browser console for details.');
                }
            });
        }

        // Reset Layout (clear all objects)
        const resetBtn = document.getElementById('reset-layout-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => this.resetLayoutFromUI());
        }

        // Camera Controls
        const zoomInBtn = document.getElementById('camera-zoom-in-btn');
        if (zoomInBtn) {
            zoomInBtn.addEventListener('click', () => CameraManager.zoomIn(0.7));
        }

        const zoomOutBtn = document.getElementById('camera-zoom-out-btn');
        if (zoomOutBtn) {
            zoomOutBtn.addEventListener('click', () => CameraManager.zoomOut(1.4));
        }

        const resetCamBtn = document.getElementById('camera-reset-btn');
        if (resetCamBtn) {
            resetCamBtn.addEventListener('click', () => {
                if (window.SelectionEngine) {
                    SelectionEngine.setSelection(null);
                }
                CameraManager.resetFocusView();
                SceneBuilder.clearRackFocus();
            });
        }

        const physicsBtn = document.getElementById('physics-toggle-btn');
        if (physicsBtn) {
            physicsBtn.addEventListener('click', () => {
                if (!window.PhysicsEngine) return;
                const newState = !window.PhysicsEngine.isEnabled();
                window.PhysicsEngine.setEnabled(newState);
                physicsBtn.classList.toggle('active', newState);
                if (window.UIToast) {
                    UIToast.info(`Physics simulation ${newState ? 'ENABLED' : 'DISABLED'}`);
                }
            });
        }

        // Ctrl/Cmd+S quick save; copy/paste (Ctrl+C / Ctrl+V) is handled centrally by HistoryService
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
                e.preventDefault();
                if (this.warehouseId && this.isDirty) {
                    SaveService.saveNow(this);
                }
            }
        });

        // Warn before closing with unsaved changes (recoverable via localStorage backup)
        window.addEventListener('beforeunload', (e) => {
            if (this.isDirty && this.warehouseId) {
                e.preventDefault();
                e.returnValue = '';
            }
        });
    }

    /**
     * Remove every object (racks, shelves, slots, gates, storage areas)
     * from the current layout. The operation is undoable via the command stack.
     */
    async resetLayoutFromUI() {
        if (!this.warehouseId) {
            alert('Please create or open a warehouse first.');
            return;
        }

        const state = StateStore.getState();
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        const zones = state.zones || [];

        if (entities.length === 0 && zones.length === 0) {
            alert('The layout is already empty.');
            return;
        }

        const confirmed = await this.showConfirmDialog({
            title: 'Reset Layout',
            message: `Remove all ${entities.length} object(s) and ${zones.length} storage area(s) from this layout? This can be undone.`,
            confirmText: 'Remove All',
            danger: true
        });
        if (!confirmed) {
            return;
        }

        const commands = [];
        entities.forEach(ent => commands.push(new RemoveEntityCommand(ent.id)));
        zones.forEach(zone => {
            const oldData = JSON.parse(JSON.stringify(zone));
            commands.push({
                execute: () => {
                    const filtered = StateStore.getState().zones.filter(z => z.id !== zone.id);
                    StateStore.setState({ zones: filtered });
                    window.EventBus.publish('layout:loaded');
                },
                undo: () => {
                    const restored = [...StateStore.getState().zones, oldData];
                    StateStore.setState({ zones: restored });
                    window.EventBus.publish('layout:loaded');
                }
            });
        });

        if (commands.length > 0) {
            const composite = new CompositeCommand(commands);
            HistoryService.execute(composite);
        }

        if (window.SelectionEngine) {
            SelectionEngine.setSelection(null);
        }
        SceneBuilder.clearRackFocus();
        window.EventBus.publish('layout:loaded');
        this.isDirty = true;
        this.updateStatistics();
        Logger.info(`[AppController] Layout reset: removed ${entities.length} entities and ${zones.length} zones.`);
    }

    /**
     * Settings Panel modal logic
     */
    initSettings() {
        const modal = document.getElementById('settings-modal');
        document.getElementById('open-settings-btn').addEventListener('click', () => {
            this.updateSettingsUIFromState();
            modal.classList.add('open');
        });
        document.getElementById('close-settings-btn').addEventListener('click', () => {
            modal.classList.remove('open');
        });

        // Live grid opacity readout
        const opacityInput = document.getElementById('settings-grid-opacity');
        if (opacityInput) {
            opacityInput.addEventListener('input', () => {
                const valueLabel = document.getElementById('settings-grid-opacity-value');
                if (valueLabel) valueLabel.textContent = parseFloat(opacityInput.value).toFixed(2);
            });
        }

        document.getElementById('save-settings-btn').addEventListener('click', () => {
            const theme = document.getElementById('settings-theme').value;
            const units = document.getElementById('settings-units').value;
            const bgColor = document.getElementById('settings-bg-color').value;
            const gridSize = parseFloat(document.getElementById('settings-grid-size').value) || 1.0;
            const snapSize = parseFloat(document.getElementById('settings-snap-size').value) || 0.5;
            const gridVisible = document.getElementById('settings-grid-visible').checked;
            const gridSnap = document.getElementById('settings-grid-snap').checked;
            const gridOpacity = parseFloat(document.getElementById('settings-grid-opacity').value);

            StateStore.setState({
                theme: theme,
                grid: {
                    size: gridSize,
                    snapDistance: snapSize,
                    visible: gridVisible,
                    snap: gridSnap,
                    opacity: isNaN(gridOpacity) ? 0.45 : gridOpacity
                },
                workspaceSettings: {
                    units: units,
                    backgroundColor: bgColor
                }
            });

            // Rebuild grid in 3D scene
            if (window.SceneBuilder) {
                SceneBuilder.rebuildGrid();
            }

            modal.classList.remove('open');
            this.isDirty = true;
            
            // Rebuild tree & readouts because units might have changed!
            const searchVal = document.getElementById('explorer-search') ? document.getElementById('explorer-search').value : '';
            this.rebuildWarehouseExplorer(searchVal);
            this.updateStatistics();
        });
    }

    updateSettingsUIFromState() {
        const state = StateStore.getState();
        
        const settingsTheme = document.getElementById('settings-theme');
        if (settingsTheme) settingsTheme.value = state.theme || 'dark';
        
        const settingsUnits = document.getElementById('settings-units');
        if (settingsUnits) settingsUnits.value = state.workspaceSettings?.units || 'm';
        
        const settingsBgColor = document.getElementById('settings-bg-color');
        if (settingsBgColor) settingsBgColor.value = state.workspaceSettings?.backgroundColor || '#0c0f1d';
        
        const settingsGridSize = document.getElementById('settings-grid-size');
        if (settingsGridSize) settingsGridSize.value = state.grid?.size || 1.0;
        
        const settingsSnapSize = document.getElementById('settings-snap-size');
        if (settingsSnapSize) settingsSnapSize.value = state.grid?.snapDistance || 0.5;
        
        const settingsGridVisible = document.getElementById('settings-grid-visible');
        if (settingsGridVisible) settingsGridVisible.checked = state.grid?.visible !== undefined ? state.grid.visible : true;
        
        const settingsGridSnap = document.getElementById('settings-grid-snap');
        if (settingsGridSnap) settingsGridSnap.checked = state.grid?.snap !== undefined ? state.grid.snap : true;

        const opacityInput = document.getElementById('settings-grid-opacity');
        if (opacityInput) {
            const opacity = typeof state.grid?.opacity === 'number' ? state.grid.opacity : 0.45;
            opacityInput.value = opacity;
            const opacityValue = document.getElementById('settings-grid-opacity-value');
            if (opacityValue) opacityValue.textContent = opacity.toFixed(2);
        }
    }

    /**
     * Phase 6 — professional UI wiring: boot splash dismissal, welcome overlay,
     * header theme + fullscreen toggles. Non-invasive: everything guards on
     * element existence so existing functionality is untouched.
     */
    initPhase6UI() {
        // Dismiss boot splash shortly after the app is interactive
        const splash = document.getElementById('boot-splash');
        if (splash) {
            const dismiss = () => splash.classList.add('hidden');
            setTimeout(dismiss, 650);
            if (document.readyState === 'complete') {
                setTimeout(dismiss, 400);
            }
        }

        // Theme toggle cycles dark -> light -> blueprint
        const themeBtn = document.getElementById('theme-toggle-btn');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => {
                const order = ['dark', 'light', 'blueprint'];
                const current = StateStore.getState().theme || 'dark';
                const next = order[(order.indexOf(current) + 1) % order.length];
                StateStore.setState({ theme: next });
                if (window.ThemeManager) ThemeManager.setTheme(next);
                if (window.SceneBuilder) SceneBuilder.rebuildGrid();
                if (window.UIToast) UIToast.info('Theme updated', `Switched to ${next} theme.`);
                this.updateSettingsUIFromState();
            });
        }

        // Fullscreen toggle
        const fsBtn = document.getElementById('fullscreen-toggle-btn');
        if (fsBtn) {
            fsBtn.addEventListener('click', () => {
                if (document.fullscreenElement) {
                    document.exitFullscreen();
                } else {
                    document.documentElement.requestFullscreen();
                }
            });
            document.addEventListener('fullscreenchange', () => {
                const icon = fsBtn.querySelector('[data-lucide], svg, i');
                if (icon) icon.setAttribute('data-lucide', document.fullscreenElement ? 'shrink' : 'expand');
                if (window.lucide) lucide.createIcons({ nodes: [fsBtn] });
            });
        }

        // Welcome overlay
        this._welcomeOverlay = document.getElementById('welcome-overlay');
        this._welcomeList = document.getElementById('welcome-recent-list');

        const createBtn = document.getElementById('welcome-create-btn');
        if (createBtn) {
            createBtn.addEventListener('click', () => {
                this.setWelcomeVisible(false);
                // Bring the creation wizard forward
                if (window.App && this.showZonePlannerPanel) this.showZonePlannerPanel(false);
                const firstStep = document.querySelector('.wizard-step[data-step="1"]');
                if (firstStep) firstStep.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
        }

        const openBtn = document.getElementById('welcome-open-btn');
        if (openBtn) {
            openBtn.addEventListener('click', () => {
                const select = document.getElementById('warehouse-select');
                if (select) {
                    select.focus();
                    if (select.options.length > 1) select.size = 6;
                    setTimeout(() => { if (select) select.size = 1; }, 1200);
                }
            });
        }

        // Hide welcome overlay once a warehouse is loaded/created
        if (window.EventBus) {
            EventBus.subscribe('layout:loaded', () => this.setWelcomeVisible(false));
            EventBus.subscribe('warehouse:created', () => this.setWelcomeVisible(false));
        }

        // Populate recent warehouses from the select, then reflect initial state
        this.refreshWelcomeRecent();
        this.setWelcomeVisible(!this.warehouseId);
    }

    /** Show/hide the empty-workspace welcome overlay. */
    setWelcomeVisible(show) {
        if (!this._welcomeOverlay) {
            this._welcomeOverlay = document.getElementById('welcome-overlay');
        }
        if (this._welcomeOverlay) {
            this._welcomeOverlay.classList.toggle('hidden', !show);
        }
    }

    /** Refresh the "Recent Warehouses" list from the warehouse selector options. */
    refreshWelcomeRecent() {
        if (!this._welcomeList) {
            this._welcomeList = document.getElementById('welcome-recent-list');
        }
        if (!this._welcomeList) return;

        const select = document.getElementById('warehouse-select');
        const options = select ? Array.from(select.options).filter(o => o.value) : [];
        if (options.length === 0) {
            this._welcomeList.innerHTML = '<div style="font-size: 12px; color: var(--text-muted); padding: 6px 2px;">No warehouses yet — create your first blueprint above.</div>';
            return;
        }
        this._welcomeList.innerHTML = '';
        options.slice(-5).reverse().forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'recent-item';
            btn.innerHTML = '<i data-lucide="warehouse"></i>';
            btn.appendChild(document.createTextNode(opt.textContent));
            btn.addEventListener('click', () => {
                this.setWelcomeVisible(false);
                const whSelect = document.getElementById('warehouse-select');
                if (whSelect) whSelect.value = opt.value;
                this.openWarehouse(opt.value);
            });
            this._welcomeList.appendChild(btn);
        });
        if (window.lucide) lucide.createIcons({ nodes: [this._welcomeList] });
    }

    initEventBindings() {
        if (!window.EventBus) return;

        EventBus.subscribe('layout:entity:added', () => {
            this.updateStatistics();
            this.scheduleBackup();
        });
        EventBus.subscribe('layout:entity:removed', () => {
            this.updateStatistics();
            this.scheduleBackup();
        });
        EventBus.subscribe('layout:entity:updated', (entity) => {
            // Rack children (shelves/slots) are synced explicitly: drags move them
            // via InteractionEngine._moveRackChildren, and inspector edits go through
            // updatePropertiesFromInputs (gated + debounced). No full rebuild here,
            // otherwise every drag frame would regenerate children.
            this.updateStatistics();
            this.scheduleBackup();
        });

        // Pointer coordinate readouts in footer
        EventBus.subscribe('pointer:moved', (data) => {
            const coords = data.snapped;
            document.getElementById('coordinates-readout').textContent =
                `X = ${coords.x.toFixed(1)}m, Z = ${coords.z.toFixed(1)}m`;
        });

        // Re-draw selection inspector card details
        EventBus.subscribe('selection:changed', (id) => {
            const inspector = document.getElementById('inspector-properties');
            this._propEdit = null;
            
            const duplicateBtn = document.getElementById('op-duplicate-btn');
            const rotateBtn = document.getElementById('op-rotate-btn');
            const deleteBtn = document.getElementById('op-delete-btn');
            const deselectBtn = document.getElementById('op-deselect-btn');

            // Alignment buttons
            const alignLeftBtn = document.getElementById('align-left-btn');
            const alignRightBtn = document.getElementById('align-right-btn');
            const alignFrontBtn = document.getElementById('align-front-btn');
            const alignBackBtn = document.getElementById('align-back-btn');
            const alignCenterBtn = document.getElementById('align-center-btn');
            const alignDistBtn = document.getElementById('align-distribute-btn');

            const state = StateStore.getState();
            const ids = state.selection.selectedEntityIds || [];

            // Update Selected Count readout
            const selCountVal = document.getElementById('selected-count-val');
            if (selCountVal) selCountVal.textContent = ids.length;

            const hasSelection = ids.length > 0;
            const hasMultiple = ids.length > 1;

            if (duplicateBtn) duplicateBtn.disabled = !hasSelection;
            if (rotateBtn) rotateBtn.disabled = !hasSelection;
            if (deleteBtn) deleteBtn.disabled = !hasSelection;
            if (deselectBtn) deselectBtn.disabled = !hasSelection;

            if (alignLeftBtn) alignLeftBtn.disabled = !hasMultiple;
            if (alignRightBtn) alignRightBtn.disabled = !hasMultiple;
            if (alignFrontBtn) alignFrontBtn.disabled = !hasMultiple;
            if (alignBackBtn) alignBackBtn.disabled = !hasMultiple;
            if (alignCenterBtn) alignCenterBtn.disabled = !hasMultiple;
            if (alignDistBtn) alignDistBtn.disabled = !(ids.length >= 3);

            // Hide all sub-editors by default
            const slotsGroup = document.getElementById('prop-rack-slots-group');
            const shelfDetails = document.getElementById('prop-shelf-details');
            const slotDetails = document.getElementById('prop-slot-details');
            const productDetails = document.getElementById('prop-product-details');
            const focusBanner = document.getElementById('focus-mode-banner');

            if (slotsGroup) slotsGroup.style.display = 'none';
            if (shelfDetails) shelfDetails.style.display = 'none';
            if (slotDetails) slotDetails.style.display = 'none';
            if (productDetails) productDetails.style.display = 'none';
            if (focusBanner) focusBanner.style.display = 'none';

            const inFocus = state.selection && state.selection.focusMode;
            if (inFocus && focusBanner) {
                focusBanner.style.display = 'block';
            }

            if (!hasSelection) {
                if (inspector) inspector.style.display = 'none';
                if (!inFocus) {
                    CameraManager.resetFocusView();
                    SceneBuilder.clearRackFocus();
                }
                return;
            }

            if (inspector) inspector.style.display = 'block';

            const isSingle = (ids.length === 1);
            document.getElementById('prop-pos-x').disabled = !isSingle;
            document.getElementById('prop-pos-y').disabled = !isSingle;
            document.getElementById('prop-pos-z').disabled = !isSingle;
            document.getElementById('prop-rot-x').disabled = !isSingle;
            document.getElementById('prop-rot-y').disabled = !isSingle;
            document.getElementById('prop-rot-z').disabled = !isSingle;
            document.getElementById('prop-name').disabled = !isSingle;
            document.getElementById('prop-dim-length').disabled = !isSingle;
            document.getElementById('prop-dim-width').disabled = !isSingle;
            document.getElementById('prop-dim-height').disabled = !isSingle;

            const levelsGroup = document.getElementById('prop-levels-group');
            if (levelsGroup) levelsGroup.style.display = 'none';

            if (isSingle) {
                const singleId = ids[0];
                document.getElementById('prop-id').textContent = singleId;
                
                const placement = state.workspaceSettings && state.workspaceSettings.productPlacements ?
                    state.workspaceSettings.productPlacements.find(p => p.id === singleId) : null;
                const zone = (state.zones || []).find(z => z.id === singleId);
                const entity = ObjectRegistry.get(singleId);

                let type = '';
                let px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0;
                let len = 0, wid = 0, hei = 0;
                let isRack = false;
                let isShelf = false;
                let isSlot = false;

                if (placement) {
                    type = 'Product';
                    const template = state.workspaceSettings.productLibrary.find(lib => lib.sku === placement.sku);
                    
                    const slotEntity = ObjectRegistry.get(placement.slotId);
                    if (slotEntity) {
                        px = slotEntity.transform.position.x;
                        py = slotEntity.transform.position.y;
                        pz = slotEntity.transform.position.z;
                        
                        const placedInThisSlot = state.workspaceSettings.productPlacements.filter(p => p.slotId === placement.slotId);
                        const productsWithDetails = placedInThisSlot.map(item => {
                            const temp = state.workspaceSettings.productLibrary.find(lib => lib.sku === item.sku);
                            return {
                                sku: item.sku,
                                width: temp ? temp.width : 0.5,
                                height: temp ? temp.height : 0.5,
                                depth: temp ? temp.depth : 0.5,
                                category: temp ? temp.category : 'Cartons',
                                shape_3d: temp ? temp.shape_3d : 'box'
                            };
                        });
                        const placements3D = window.GeometryEngine.arrangeProductsInSlot(slotEntity.geometry, productsWithDetails);
                        const p3d = placements3D.find(item => item.sku === placement.sku);
                        if (p3d) {
                            px += p3d.x;
                            py += p3d.y + p3d.height/2;
                            pz += p3d.z;
                            len = p3d.width;
                            wid = p3d.depth;
                            hei = p3d.height;
                        } else {
                            len = template ? template.width : 0.5;
                            wid = template ? template.depth : 0.5;
                            hei = template ? template.height : 0.5;
                        }
                    }

                    if (productDetails) productDetails.style.display = 'block';
                    document.getElementById('prop-prod-id').textContent = placement.id;
                    document.getElementById('prop-prod-sku').value = placement.sku;
                    document.getElementById('prop-prod-name').value = template ? template.name : '';
                    document.getElementById('prop-prod-category').value = template ? template.category : 'Cartons';
                    document.getElementById('prop-prod-color').value = template ? template.color : '#eab308';
                    document.getElementById('prop-prod-shape').value = template ? (template.shape_3d || 'box') : 'box';
                    document.getElementById('prop-prod-w').value = template ? template.width : 0.5;
                    document.getElementById('prop-prod-h').value = template ? template.height : 0.5;
                    document.getElementById('prop-prod-d').value = template ? template.depth : 0.5;
                } else if (zone) {
                    type = 'Storage Area';
                    px = zone.geometry.center.x;
                    pz = zone.geometry.center.z;
                    const xs = zone.geometry.polygon.map(p => p.x);
                    const zs = zone.geometry.polygon.map(p => p.z);
                    len = Math.max(...xs) - Math.min(...xs);
                    wid = Math.max(...zs) - Math.min(...zs);
                    hei = 0.1;
                } else if (entity) {
                    type = entity.type;
                    px = entity.transform.position.x;
                    py = entity.transform.position.y;
                    pz = entity.transform.position.z;
                    rx = Math.round((entity.transform.rotation.x || 0) * 180 / Math.PI);
                    ry = Math.round((entity.transform.rotation.y || 0) * 180 / Math.PI);
                    rz = Math.round((entity.transform.rotation.z || 0) * 180 / Math.PI);
                    len = entity.geometry.length;
                    wid = entity.geometry.width;
                    hei = entity.geometry.height;
                    isRack = entity.type === 'rack';
                    isShelf = entity.type === 'shelf';
                    isSlot = entity.type === 'slot';
                }

                document.getElementById('prop-type').textContent = type.toUpperCase();
                document.getElementById('prop-name').value = (zone ? zone.name : (entity && entity.metadata?.name)) || '';
                document.getElementById('prop-pos-x').value = px.toFixed(1);
                document.getElementById('prop-pos-y').value = py.toFixed(1);
                document.getElementById('prop-pos-z').value = pz.toFixed(1);
                document.getElementById('prop-rot-x').value = rx;
                document.getElementById('prop-rot-y').value = ry;
                document.getElementById('prop-rot-z').value = rz;
                document.getElementById('prop-dim-length').value = len.toFixed(1);
                document.getElementById('prop-dim-width').value = wid.toFixed(1);
                document.getElementById('prop-dim-height').value = hei.toFixed(1);

                // Zones are 2D: disable height / rotation / Y position inputs
                const isZone = !!zone;
                document.getElementById('prop-pos-y').disabled = isZone;
                document.getElementById('prop-rot-x').disabled = isZone;
                document.getElementById('prop-rot-y').disabled = isZone;
                document.getElementById('prop-rot-z').disabled = isZone;
                document.getElementById('prop-dim-height').disabled = isZone;

                if (isRack) {
                    if (levelsGroup) levelsGroup.style.display = 'block';
                    if (slotsGroup) slotsGroup.style.display = 'block';
                    document.getElementById('prop-rack-levels').value = entity.rack_properties?.levels || 4;
                    document.getElementById('prop-rack-slots-per-shelf').value = entity.rack_properties?.slots_per_shelf ?? entity.rack_properties?.capacity ?? 3;

                    // Automatically enter Focus Mode
                    if (!inFocus || state.selection.focusedRackId !== singleId) {
                        StateStore.setState({
                            selection: Object.assign({}, state.selection, {
                                focusMode: true,
                                focusedRackId: singleId
                            })
                        });
                        if (focusBanner) focusBanner.style.display = 'block';
                    }

                    CameraManager.focusOnRack(entity);
                    SceneBuilder.applyRackFocus(entity.id);
                } else if (isShelf) {
                    if (shelfDetails) shelfDetails.style.display = 'block';
                    document.getElementById('prop-shelf-name').value = entity.metadata?.name || '';
                    document.getElementById('prop-shelf-y').value = entity.transform.position.y.toFixed(2);
                    document.getElementById('prop-shelf-height').value = entity.geometry.height.toFixed(2);
                } else if (isSlot) {
                    if (slotDetails) slotDetails.style.display = 'block';
                    document.getElementById('prop-slot-code').value = entity.slot_properties?.slot_code || entity.id;
                    document.getElementById('prop-slot-len').value = entity.geometry.length.toFixed(2);
                    document.getElementById('prop-slot-wid').value = entity.geometry.width.toFixed(2);
                    document.getElementById('prop-slot-hei').value = entity.geometry.height.toFixed(2);

                    this.refreshSlotCapacityUI(entity.id);
                } else {
                    if (!inFocus) {
                        SceneBuilder.applyRackFocus(singleId);
                    }
                }
            } else {
                document.getElementById('prop-id').textContent = 'Multi-Selection';
                document.getElementById('prop-type').textContent = `${ids.length} Objects Selected`;
                
                document.getElementById('prop-name').value = '';
                document.getElementById('prop-pos-x').value = '';
                document.getElementById('prop-pos-y').value = '';
                document.getElementById('prop-pos-z').value = '';
                document.getElementById('prop-rot-x').value = '';
                document.getElementById('prop-rot-y').value = '';
                document.getElementById('prop-rot-z').value = '';
                document.getElementById('prop-dim-length').value = '';
                document.getElementById('prop-dim-width').value = '';
                document.getElementById('prop-dim-height').value = '';

                if (!inFocus) {
                    SceneBuilder.clearRackFocus();
                }
            }

            // Closest box-to-box distance for exactly 2 elements
            const distGroup = document.getElementById('prop-distance-group');
            if (ids.length === 2) {
                const ent1 = ObjectRegistry.get(ids[0]) || (state.zones || []).find(z => z.id === ids[0]);
                const ent2 = ObjectRegistry.get(ids[1]) || (state.zones || []).find(z => z.id === ids[1]);
                if (ent1 && ent2) {
                    // Distance calculator
                    const getBoxDistance = (e1, e2) => {
                        let cx1, cz1, len1, dep1;
                        let cx2, cz2, len2, dep2;
                        
                        if (e1.transform) {
                            cx1 = e1.transform.position.x;
                            cz1 = e1.transform.position.z;
                            len1 = e1.geometry.length;
                            dep1 = e1.geometry.width;
                        } else {
                            cx1 = e1.geometry.center.x;
                            cz1 = e1.geometry.center.z;
                            const xs = e1.geometry.polygon.map(p => p.x);
                            const zs = e1.geometry.polygon.map(p => p.z);
                            len1 = Math.max(...xs) - Math.min(...xs);
                            dep1 = Math.max(...zs) - Math.min(...zs);
                        }

                        if (e2.transform) {
                            cx2 = e2.transform.position.x;
                            cz2 = e2.transform.position.z;
                            len2 = e2.geometry.length;
                            dep2 = e2.geometry.width;
                        } else {
                            cx2 = e2.geometry.center.x;
                            cz2 = e2.geometry.center.z;
                            const xs = e2.geometry.polygon.map(p => p.x);
                            const zs = e2.geometry.polygon.map(p => p.z);
                            len2 = Math.max(...xs) - Math.min(...xs);
                            dep2 = Math.max(...zs) - Math.min(...zs);
                        }

                        const dx = Math.max(0, Math.abs(cx1 - cx2) - (len1 + len2) / 2);
                        const dz = Math.max(0, Math.abs(cz1 - cz2) - (dep1 + dep2) / 2);
                        return Math.sqrt(dx * dx + dz * dz);
                    };

                    const distance = getBoxDistance(ent1, ent2);
                    if (distGroup) {
                        distGroup.style.display = 'block';
                        document.getElementById('prop-distance-val').textContent = `${distance.toFixed(2)} m`;
                    }
                } else {
                    if (distGroup) distGroup.style.display = 'none';
                }
            } else {
                if (distGroup) distGroup.style.display = 'none';
            }
        });

        // UI Panel metrics updates
        EventBus.subscribe('state:changed', (state) => {
            document.getElementById('inspect-area').textContent = this.formatArea(state.statistics.totalArea);
            document.getElementById('inspect-volume').textContent = this.formatVolume(state.statistics.totalVolume);
            document.getElementById('inspect-usable').textContent = this.formatArea(state.statistics.usableArea);
            document.getElementById('inspect-reserved').textContent = this.formatArea(state.statistics.reservedArea);

            // Active layer configuration update
            this.rebuildLayersChecklist(state.layers);

            // Sync quick settings checkboxes with layers/grid visible state
            const gridLyr = state.layers.find(l => l.id === 'grid');
            const gridToggleEl = document.getElementById('legend-toggle-grid');
            if (gridToggleEl && gridLyr) {
                gridToggleEl.checked = !!gridLyr.visible;
            }
            
            const labelsLyr = state.layers.find(l => l.id === 'labels');
            const labelsToggleEl = document.getElementById('legend-toggle-labels');
            if (labelsToggleEl && labelsLyr) {
                labelsToggleEl.checked = !!labelsLyr.visible;
            }

            // Rebuild explorer (debounced so selection/camera toggles don't rebuild per-frame)
            const searchVal = document.getElementById('explorer-search') ? document.getElementById('explorer-search').value : '';
            this.scheduleExplorerRebuild(searchVal);

            // Active camera description
            document.getElementById('active-camera-angle').textContent =
                `Camera: ${state.camera.mode.toUpperCase()}`;

            // Backup layout for crash recovery (only when real layout mutations exist)
            if (this.warehouseId && this.isDirty) {
                this.scheduleBackup();
            }
        });

        // Measure tool events
        EventBus.subscribe('measure:point_added', (point) => {
            const readout = document.getElementById('measurement-readout');
            if (readout) {
                readout.textContent = `| Selecting second point...`;
            }
            if (window.SceneBuilder) {
                SceneBuilder.clearMeasurementVisuals();
                SceneBuilder.createMeasurementMarker(point.x, point.y);
            }
        });

        EventBus.subscribe('measure:preview', (data) => {
            if (window.SceneBuilder) {
                SceneBuilder.setMeasureLine([data.from, data.to]);
            }
            const readout = document.getElementById('measurement-readout');
            if (readout && window.GeometryEngine) {
                const dist = GeometryEngine.distance2D(data.from.x, data.from.y, data.to.x, data.to.y);
                let text = `| Distance: ${this.formatDistance(dist)}`;
                if (data.clearance !== undefined && data.clearance !== null) {
                    text += ` | Spacing: ${this.formatDistance(data.clearance)}`;
                }
                readout.textContent = text;
            }
        });

        EventBus.subscribe('measure:completed', (data) => {
            const readout = document.getElementById('measurement-readout');
            if (readout) {
                let text = `| Measured Distance: ${this.formatDistance(data.distance)}`;
                if (data.clearance !== undefined && data.clearance !== null) {
                    const isRack = (data.entityAId && data.entityAId.startsWith('rack')) && (data.entityBId && data.entityBId.startsWith('rack'));
                    const spacingLabel = isRack ? 'Rack Spacing' : 'Aisle Width';
                    text += ` | ${spacingLabel}: ${this.formatDistance(data.clearance)}`;
                }
                readout.textContent = text;
                const measureBtn = document.getElementById('tool-measure');
                if (measureBtn) measureBtn.classList.remove('active');
            }
            if (window.SceneBuilder) {
                SceneBuilder.clearMeasurementVisuals();
                data.points.forEach(p => SceneBuilder.createMeasurementMarker(p.x, p.y));
                SceneBuilder.setMeasureLine(data.points);
                this._showMeasureLabel(data.points, data.distance, data.clearance);
            }
        });

        // Live box-to-box distance while dragging an object
        EventBus.subscribe('measure:drag_distance', (data) => {
            this._showDragDistance(data);
        });

        EventBus.subscribe('measure:drag_distance_end', () => {
            this._hideDragDistance();
        });

        EventBus.subscribe('slot:capacity:changed', (slotId) => {
            this.refreshSlotCapacityUI(slotId);
        });

        // Phase 7: Interactive Legend Listeners
        const legend = document.getElementById('visual-legend');
        const collapseBtn = document.getElementById('legend-collapse-btn');
        collapseBtn?.addEventListener('click', () => {
            legend?.classList.toggle('collapsed');
        });

        const heatSelect = document.getElementById('legend-heatmap-select');
        heatSelect?.addEventListener('change', (e) => {
            StateStore.setState({ heatmapType: e.target.value });
            SceneBuilder.rebuildScene();
        });

        const gridToggle = document.getElementById('legend-toggle-grid');
        gridToggle?.addEventListener('change', (e) => {
            const gridState = StateStore.getState().grid;
            const layers = StateStore.getState().layers || [];
            const newLayers = layers.map(l => l.id === 'grid' ? Object.assign({}, l, { visible: e.target.checked }) : l);
            StateStore.setState({
                grid: Object.assign({}, gridState, { visible: e.target.checked }),
                layers: newLayers
            });
            SceneBuilder.rebuildGrid();
        });

        const labelsToggle = document.getElementById('legend-toggle-labels');
        labelsToggle?.addEventListener('change', (e) => {
            const layers = StateStore.getState().layers || [];
            const newLayers = layers.map(l => l.id === 'labels' ? Object.assign({}, l, { visible: e.target.checked }) : l);
            StateStore.setState({ layers: newLayers });
            SceneBuilder.applyLayersVisibility();
        });

        // Draggable Legend
        const handle = document.getElementById('legend-drag-handle');
        if (handle && legend) {
            let isDragging = false;
            let startX, startY, origLeft, origTop;

            handle.addEventListener('mousedown', (e) => {
                isDragging = true;
                startX = e.clientX;
                startY = e.clientY;
                const rect = legend.getBoundingClientRect();
                origLeft = rect.left;
                origTop = rect.top;
                
                legend.style.bottom = 'auto';
                legend.style.left = `${origLeft}px`;
                legend.style.top = `${origTop}px`;
                
                e.preventDefault();
            });

            document.addEventListener('mousemove', (e) => {
                if (!isDragging) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                legend.style.left = `${origLeft + dx}px`;
                legend.style.top = `${origTop + dy}px`;
            });

            document.addEventListener('mouseup', () => {
                isDragging = false;
            });
        }

        // Draggable + collapsible Warehouse Stats HUD
        const hud = document.getElementById('warehouse-stats-hud');
        const hudHandle = document.getElementById('hud-drag-handle');
        const hudCollapseBtn = document.getElementById('hud-collapse-btn');
        if (hud && hudHandle) {
            let hudDragging = false;
            let hudStartX, hudStartY, hudOrigLeft, hudOrigTop;

            hudCollapseBtn?.addEventListener('click', () => {
                hud.classList.toggle('collapsed');
            });

            hudHandle.addEventListener('mousedown', (e) => {
                if (e.target.closest('button')) return;
                hudDragging = true;
                hudStartX = e.clientX;
                hudStartY = e.clientY;
                const rect = hud.getBoundingClientRect();
                hudOrigLeft = rect.left;
                hudOrigTop = rect.top;

                hud.style.bottom = 'auto';
                hud.style.left = `${hudOrigLeft}px`;
                hud.style.top = `${hudOrigTop}px`;
                hud.classList.add('dragging');

                e.preventDefault();
            });

            document.addEventListener('mousemove', (e) => {
                if (!hudDragging) return;
                const dx = e.clientX - hudStartX;
                const dy = e.clientY - hudStartY;
                hud.style.left = `${hudOrigLeft + dx}px`;
                hud.style.top = `${hudOrigTop + dy}px`;
            });

            document.addEventListener('mouseup', () => {
                if (!hudDragging) return;
                hudDragging = false;
                hud.classList.remove('dragging');
            });
        }
    }

    _getMeasureLabel() {
        let label = document.getElementById('measure-distance-label');
        if (!label) {
            const overlay = document.getElementById('labels-overlay');
            if (!overlay) return null;
            label = document.createElement('div');
            label.id = 'measure-distance-label';
            label.style.position = 'absolute';
            label.style.transform = 'translate(-50%, -140%)';
            label.style.background = 'rgba(14, 165, 233, 0.9)';
            label.style.borderRadius = '4px';
            label.style.padding = '2px 8px';
            label.style.color = '#ffffff';
            label.style.fontSize = '11px';
            label.style.fontFamily = 'monospace';
            label.style.fontWeight = 'bold';
            label.style.pointerEvents = 'none';
            label.style.whiteSpace = 'nowrap';
            label.style.zIndex = '60';
            overlay.appendChild(label);
        }
        return label;
    }

    _projectToOverlay(worldPos) {
        const canvas = document.getElementById('canvas3d');
        const cam = window.CameraManager && CameraManager.camera ? CameraManager.camera : window.SelectionEngine ? SelectionEngine.camera : null;
        if (!canvas || !cam) return null;
        const tempV = new THREE.Vector3().copy(worldPos).project(cam);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        return {
            x: (tempV.x * 0.5 + 0.5) * w,
            y: (tempV.y * -0.5 + 0.5) * h,
            z: tempV.z
        };
    }

    _showMeasureLabel(points, distance, clearance) {
        const label = this._getMeasureLabel();
        if (!label) return;
        const mid = {
            x: (points[0].x + points[1].x) / 2,
            z: (points[0].y + points[1].y) / 2
        };
        const sp = this._projectToOverlay(new THREE.Vector3(mid.x, 0, mid.z));
        if (!sp || sp.z > 1) {
            label.style.display = 'none';
            return;
        }
        label.style.display = 'block';
        label.style.left = `${sp.x}px`;
        label.style.top = `${sp.y}px`;
        if (clearance !== undefined && clearance !== null) {
            label.textContent = `P2P: ${this.formatDistance(distance)} | Clearance: ${this.formatDistance(clearance)}`;
        } else {
            label.textContent = this.formatDistance(distance);
        }
    }

    _showDragDistance(data) {
        const label = this._getMeasureLabel();
        if (!label) return;
        const sp = this._projectToOverlay(new THREE.Vector3(data.x, 0, data.z));
        if (!sp || sp.z > 1 || !data.name) {
            label.style.display = 'none';
            return;
        }
        label.style.display = 'block';
        label.style.left = `${sp.x}px`;
        label.style.top = `${sp.y}px`;
        label.textContent = `→ ${data.name}: ${this.formatDistance(data.distance)}`;
    }

    _hideDragDistance() {
        const label = document.getElementById('measure-distance-label');
        if (label) label.style.display = 'none';
    }

    rebuildLayersChecklist(layers) {
        const container = document.getElementById('layer-list-container');
        container.innerHTML = '';

        layers.forEach(lyr => {
            const item = document.createElement('div');
            item.className = 'layer-item';

            const isVisible = lyr.visible;
            const isLocked = !!lyr.locked;
            const isolatedId = StateStore.getState().workspaceSettings?.isolatedLayerId || null;
            const isIsolated = isolatedId === lyr.id;
            item.innerHTML = `
                <span class="stat-label">${lyr.name}</span>
                <div class="layer-actions" style="display: flex; gap: 10px; align-items: center;">
                    <span class="layer-toggle" data-layer="${lyr.id}" title="${isVisible ? 'Hide layer' : 'Show layer'}">
                        <i data-lucide="${isVisible ? 'eye' : 'eye-off'}" style="width: 14px; height: 14px;"></i>
                    </span>
                    <span class="layer-toggle" data-lock="${lyr.id}" title="${isLocked ? 'Unlock layer' : 'Lock layer'}">
                        <i data-lucide="${isLocked ? 'lock' : 'unlock'}" style="width: 14px; height: 14px;"></i>
                    </span>
                    <span class="layer-toggle" data-isolate="${lyr.id}" title="${isIsolated ? 'Exit isolation' : 'Isolate layer'}">
                        <i data-lucide="${isIsolated ? 'layers' : 'focus'}" style="width: 14px; height: 14px;"></i>
                    </span>
                </div>
            `;

            // Visibility toggle
            item.querySelector('[data-layer]').addEventListener('click', () => {
                const updated = layers.map(l => l.id === lyr.id ? { ...l, visible: !l.visible } : l);
                const updates = { layers: updated };
                if (lyr.id === 'grid') {
                    const gridState = StateStore.getState().grid || {};
                    updates.grid = Object.assign({}, gridState, { visible: !lyr.visible });
                }
                StateStore.setState(updates);
            });

            // Lock toggle
            item.querySelector('[data-lock]').addEventListener('click', () => {
                const updated = layers.map(l => l.id === lyr.id ? { ...l, locked: !l.locked } : l);
                StateStore.setState({ layers: updated });
            });

            // Isolate toggle (only this object layer stays visible)
            item.querySelector('[data-isolate]').addEventListener('click', () => {
                const ws = Object.assign({}, StateStore.getState().workspaceSettings || {});
                if (ws.isolatedLayerId === lyr.id) {
                    ws.isolatedLayerId = null;
                } else {
                    ws.isolatedLayerId = lyr.id;
                }
                StateStore.setState({ workspaceSettings: ws });
            });

            container.appendChild(item);
        });

        lucide.createIcons({
            attrs: {
                style: 'width: 14px; height: 14px;'
            }
        });
    }

    /**
     * Autosave loop implementation
     */
    setupAutosave() {
        SaveService.startAutosave(this, this.autosaveIntervalMs);
    }

    async loadWarehouses() {
        try {
            Logger.info('[AppController] Fetching warehouses list...');
            const res = await fetch('api.php/v1/warehouses');
            const result = await res.json();

            if (result.status === 'success') {
                const select = document.getElementById('warehouse-select');
                if (select) {
                    select.innerHTML = '<option value="">-- Open Warehouse --</option>';
                    result.data.forEach(wh => {
                        const opt = document.createElement('option');
                        opt.value = wh.id;
                        opt.textContent = `${wh.warehouse_name} (${wh.warehouse_code})`;
                        select.appendChild(opt);
                    });
                }
                this.refreshWelcomeRecent();
            }
        } catch (err) {
            Logger.error('[AppController] Failed to load warehouses list:', err);
            if (window.UIToast) UIToast.error('Connection Error', 'Could not fetch the warehouse list.');
        }
    }

    async openWarehouse(id) {
        try {
            Logger.info(`[AppController] Opening warehouse ID: ${id}`);
            const res = await fetch(`api.php/v1/warehouses/${id}`);
            const result = await res.json();

            if (result.status === 'success') {
                const layout = result.data;
                this.warehouseId = layout.manifest.warehouseId;

                // Check local storage recovery
                const backupKey = `omnistock_warehouse_backup_${id}`;
                const backupStr = localStorage.getItem(backupKey);
                let loadedBackup = false;
                if (backupStr) {
                    try {
                        const backup = JSON.parse(backupStr);
                        const dbUpdatedAt = (result.data.manifest && result.data.manifest.updatedAt) ? new Date(result.data.manifest.updatedAt).getTime() : 0;
                        const backupTime = backup.timestamp ? new Date(backup.timestamp).getTime() : 0;
                        if (backupTime > dbUpdatedAt) {
                            const restore = await this.showConfirmDialog({
                                title: 'Recover Unsaved Work',
                                message: `We found unsaved changes for this warehouse from ${new Date(backupTime).toLocaleString()}. Would you like to restore them?`,
                                confirmText: 'Restore'
                            });
                            if (restore) {
                                this.loadLayoutData(backup.layoutData);
                                loadedBackup = true;
                                this.isDirty = true;
                            } else {
                                localStorage.removeItem(backupKey);
                            }
                        }
                    } catch (err) {
                        Logger.error('Failed to restore local backup:', err);
                    }
                }

                if (!loadedBackup) {
                    this.loadLayoutData(layout);
                    this.isDirty = false;
                }

                // Load WES inventory positions
                await this.loadWESInventory();

                // Switch sidebar layout to zone planner
                this.showZonePlannerPanel(true);

                // Recalculate camera fits
                CameraManager.fitToWarehouse(layout.dimensions.length, layout.dimensions.width, layout.dimensions.height);

                // Start autosave
                this.setupAutosave();

                Logger.info(`[AppController] Warehouse ${this.warehouseId} loaded successfully.`);
                if (window.UIToast) UIToast.success('Warehouse Opened', `Blueprint "${layout.manifest.name || layout.manifest.warehouseId}" loaded.`);
            }
        } catch (err) {
            Logger.error(`[AppController] Failed to load warehouse ${id}:`, err);
            if (window.UIToast) UIToast.error('Load Failed', `Could not open warehouse ${id}.`);
            alert('Failed to load layout configuration: ' + err.message);
        }
    }

     async initZonePlanner() {
         // Load Templates
         await this.loadTemplates();

         // Template application click
         const applyBtn = document.getElementById('apply-template-btn');
         if (applyBtn) {
             applyBtn.addEventListener('click', () => {
                 const select = document.getElementById('zone-template-select');
                 const tplId = parseInt(select.value);
                 if (tplId && this.templates) {
                     const template = this.templates.find(t => t.id === tplId);
                     if (template) {
                         ZonePlannerEngine.applyTemplate(template);
                         alert(`Applied template: ${template.name}`);
                     }
                 } else {
                     alert('Please select a valid blueprint template first.');
                 }
             });
         }

         // Optimize Layout click
         const optimizeBtn = document.getElementById('optimize-layout-btn');
         if (optimizeBtn) {
             optimizeBtn.addEventListener('click', () => {
                 const state = StateStore.getState();
                 if (!state.zones || state.zones.length === 0) {
                     alert('No active zones to optimize. Apply a template first.');
                     return;
                 }
                 const optimized = OptimizationEngine.optimize(state.dimensions, state.zones, state.optimization || []);
                 StateStore.setState({ zones: optimized });
                 window.EventBus.publish('layout:loaded');
                 this.isDirty = true;
                 alert('⚡ Spatial layout optimization completed successfully!');
             });
         }

         // Zone Wizard Modal setup
         const zModal = document.getElementById('zone-wizard-modal');
         const openBtn = document.getElementById('open-zone-wizard-btn');
         const closeBtn = document.getElementById('close-zone-wizard-btn');

         if (openBtn) openBtn.addEventListener('click', () => {
             zModal.classList.add('open');
             this.currentZoneStep = 1;
             this.showZoneWizardStep(1);
         });

         if (closeBtn) closeBtn.addEventListener('click', () => {
             zModal.classList.remove('open');
         });

         // Toggle allocation groups
         const areaMode = document.getElementById('zw-area-mode');
         if (areaMode) {
             areaMode.addEventListener('change', (e) => {
                 const mode = e.target.value;
                 document.getElementById('zw-area-percent-group').style.display = mode === 'percent' ? 'block' : 'none';
                 document.getElementById('zw-area-absolute-group').style.display = mode === 'absolute' ? 'block' : 'none';
             });
         }

         // Percentage range slider readout
         const percentSlider = document.getElementById('zw-area-percent');
         if (percentSlider) {
             percentSlider.addEventListener('input', (e) => {
                 document.getElementById('zw-area-percent-val').textContent = `${e.target.value}%`;
             });
         }

         // Modal Wizard Next/Back navigation buttons
         const nextBtn = document.getElementById('zw-next-btn');
         const prevBtn = document.getElementById('zw-prev-btn');

         if (prevBtn) {
             prevBtn.addEventListener('click', () => {
                 if (this.currentZoneStep > 1) {
                     this.currentZoneStep--;
                     this.showZoneWizardStep(this.currentZoneStep);
                 }
             });
         }

         if (nextBtn) {
             nextBtn.addEventListener('click', () => {
                 if (this.currentZoneStep === 6) {
                     // Generate Zone
                     this.generateZoneFromWizard();
                     zModal.classList.remove('open');
                 } else {
                     this.currentZoneStep++;
                     this.showZoneWizardStep(this.currentZoneStep);
                 }
             });
         }
     }

     async loadTemplates() {
         try {
             const res = await fetch('api.php/v1/templates');
             const result = await res.json();
             if (result.status === 'success') {
                 this.templates = result.data;
                 const select = document.getElementById('zone-template-select');
                 if (select) {
                     select.innerHTML = '<option value="">-- Select Template --</option>';
                     this.templates.forEach(t => {
                         const opt = document.createElement('option');
                         opt.value = t.id;
                         opt.textContent = t.name;
                         select.appendChild(opt);
                     });
                 }
             }
         } catch (err) {
             Logger.error('[AppController] Failed to load zone templates:', err);
         }
     }

     showZoneWizardStep(step) {
         const steps = document.querySelectorAll('.zone-wizard-step');
         steps.forEach(s => s.style.display = 'none');

         const activeStep = document.querySelector(`.zone-wizard-step[data-step="${step}"]`);
         if (activeStep) activeStep.style.display = 'block';

         const prevBtn = document.getElementById('zw-prev-btn');
         const nextBtn = document.getElementById('zw-next-btn');

         if (prevBtn) prevBtn.disabled = step === 1;
         if (nextBtn) nextBtn.textContent = step === 6 ? 'Generate Zone' : 'Next';

         // Step 6 preview calculation details
         if (step === 6) {
             this.updateZoneWizardPreview();
         }
     }

     updateZoneWizardPreview() {
         const state = StateStore.getState();
         const totalArea = state.dimensions.length * state.dimensions.width;
         
         const mode = document.getElementById('zw-area-mode').value;
         let calculatedArea = 0.0;

         if (mode === 'percent') {
             const pct = parseInt(document.getElementById('zw-area-percent').value) || 15;
             calculatedArea = totalArea * (pct / 100);
         } else {
             calculatedArea = parseFloat(document.getElementById('zw-area-absolute').value) || 600;
         }

         const width = state.dimensions.width;
         const estLength = calculatedArea / width;

         document.getElementById('zw-preview-area').textContent = `${calculatedArea.toFixed(0)} m²`;
         document.getElementById('zw-preview-dims').textContent = `${estLength.toFixed(1)}m length x ${width.toFixed(1)}m width`;

         // Generate temporary zone coordinate footprint to test clearances
         const tempZone = {
             id: 'temp_zone_preview',
             name: document.getElementById('zw-name').value,
             type: document.getElementById('zw-type').value,
             constraints: {
                 temperature: parseFloat(document.getElementById('zw-temp').value) || 20,
                 humidity: parseFloat(document.getElementById('zw-humidity').value) || 40
             },
             geometry: {
                 polygon: [
                     { x: 0, z: 0 },
                     { x: estLength, z: 0 },
                     { x: estLength, z: width },
                     { x: 0, z: width }
                 ],
                 area: calculatedArea,
                 center: { x: estLength / 2, z: width / 2 }
             }
         };

         const testZones = [...(state.zones || []), tempZone];

         // Constraint check warnings
         const warnings = ZoneValidationEngine.validate(testZones, state.workflow || [], state.reservations || []);
         const statusEl = document.getElementById('zw-preview-status');
         if (warnings.length > 0) {
             statusEl.textContent = 'Adjacency/Clearance Warnings Exist';
             statusEl.style.color = 'var(--warning)';
         } else {
             statusEl.textContent = 'Compliant';
             statusEl.style.color = 'var(--success)';
         }
     }

     generateZoneFromWizard() {
         const state = StateStore.getState();
         const totalArea = state.dimensions.length * state.dimensions.width;
         
         const mode = document.getElementById('zw-area-mode').value;
         let ratio = 0.15;

         if (mode === 'percent') {
             const pct = parseInt(document.getElementById('zw-area-percent').value) || 15;
             ratio = pct / 100;
         } else {
             const area = parseFloat(document.getElementById('zw-area-absolute').value) || 600;
             ratio = area / totalArea;
         }

         const name = document.getElementById('zw-name').value;
         const type = document.getElementById('zw-type').value;
         const priority = parseInt(document.getElementById('zw-priority').value) || 1;
         const temp = parseFloat(document.getElementById('zw-temp').value) || 20;
         const humidity = parseFloat(document.getElementById('zw-humidity').value) || 40;
         const forklift = document.getElementById('zw-forklift').checked;
         const pedestrian = document.getElementById('zw-pedestrian').checked;

         ZonePlannerEngine.addZone({
              name: name,
              type: type,
              ratio: ratio,
              priority: priority,
              level: 0,
              constraints: {
                  temperature: temp,
                  humidity: humidity,
                  forklift: forklift,
                  pedestrian: pedestrian
              }
          });

          alert(`Successfully generated zone: ${name}`);
      }

      async initStoragePlanner() {
          const modal = document.getElementById('storage-wizard-modal');
          const openBtn = document.getElementById('open-storage-wizard-btn');
          const closeBtn = document.getElementById('close-storage-wizard-btn');

          if (openBtn) {
              openBtn.addEventListener('click', () => {
                  const state = StateStore.getState();
                  const zones = state.zones || [];
                  const select = document.getElementById('sw-zone-select');
                  if (select) {
                      select.innerHTML = '<option value="">-- Choose Zone --</option>';
                      zones.filter(z => z.type.includes('Storage') || z.type.includes('Receiving') || z.type.includes('QC') || z.type.includes('Packing')).forEach(z => {
                          const opt = document.createElement('option');
                          opt.value = z.id;
                          opt.textContent = `${z.name} (${z.type})`;
                          select.appendChild(opt);
                      });
                  }
                  this.loadStorageProfiles();
                  modal.classList.add('open');
                  this.currentStorageStep = 1;
                  this.showStorageWizardStep(1);
              });
          }

          if (closeBtn) {
              closeBtn.addEventListener('click', () => {
                  modal.classList.remove('open');
              });
          }

          const profSel = document.getElementById('sw-profile-select');
          if (profSel) {
              profSel.addEventListener('change', () => {
                  const profileId = parseInt(profSel.value);
                  if (profileId && this.storageProfiles) {
                      const profile = this.storageProfiles.find(p => p.id === profileId);
                      if (profile) {
                          document.getElementById('sw-profile-desc').textContent = profile.description || '';
                          document.getElementById('sw-rack-height').value = profile.default_levels * 1.8;
                          document.getElementById('sw-rack-depth').value = profile.default_depth;
                          document.getElementById('sw-rack-levels').value = profile.default_levels;
                          document.getElementById('sw-rack-weight').value = profile.default_max_weight;
                          
                          const forkliftSel = document.getElementById('sw-forklift-select');
                          if (profile.name.includes('VNA')) {
                              forkliftSel.value = 'VNA';
                          } else if (profile.name.includes('Drive-In') || profile.name.includes('Double Deep')) {
                              forkliftSel.value = 'Reach Truck';
                          } else if (profile.name.includes('Carton Flow')) {
                              forkliftSel.value = 'Manual';
                          } else if (profile.name.includes('Mobile')) {
                              forkliftSel.value = 'AGV';
                          } else {
                              forkliftSel.value = 'Counterbalance';
                          }
                      }
                  }
              });
          }

          const nextBtn = document.getElementById('sw-next-btn');
          const prevBtn = document.getElementById('sw-prev-btn');

          if (nextBtn) {
              nextBtn.addEventListener('click', () => {
                  this.navigateStorageWizard(1);
              });
          }

          if (prevBtn) {
              prevBtn.addEventListener('click', () => {
                  this.navigateStorageWizard(-1);
              });
          }
      }

      async loadStorageProfiles() {
          try {
              const res = await fetch('api.php/v1/storage-profiles');
              const result = await res.json();
              if (result.status === 'success') {
                  this.storageProfiles = result.data;
                  const select = document.getElementById('sw-profile-select');
                  if (select) {
                      select.innerHTML = '<option value="">-- Choose Profile --</option>';
                      this.storageProfiles.forEach(p => {
                          const opt = document.createElement('option');
                          opt.value = p.id;
                          opt.textContent = p.name;
                          select.appendChild(opt);
                      });
                  }
              }
          } catch (err) {
              Logger.error('[AppController] Failed to load storage profiles:', err);
          }
      }

      showStorageWizardStep(step) {
          const steps = document.querySelectorAll('.storage-wizard-step');
          steps.forEach(div => {
              div.style.display = parseInt(div.getAttribute('data-step')) === step ? 'block' : 'none';
          });

          const nextBtn = document.getElementById('sw-next-btn');
          const prevBtn = document.getElementById('sw-prev-btn');

          if (prevBtn) prevBtn.disabled = step === 1;
          if (nextBtn) nextBtn.textContent = step === 6 ? 'Generate Storage' : 'Next';

          if (step === 6) {
              this.updateStorageWizardPreview();
          }
      }

      navigateStorageWizard(direction) {
          if (this.currentStorageStep === 6 && direction === 1) {
              this.generateStorageFromWizard();
              return;
          }

          if (this.currentStorageStep === 1 && direction === 1) {
              const zoneId = document.getElementById('sw-zone-select').value;
              if (!zoneId) {
                  alert('Please select a target zone to allocate storage.');
                  return;
              }
          }

          if (this.currentStorageStep === 2 && direction === 1) {
              const profileId = document.getElementById('sw-profile-select').value;
              if (!profileId) {
                  alert('Please select a storage rack profile.');
                  return;
              }
          }

          this.currentStorageStep += direction;
          this.showStorageWizardStep(this.currentStorageStep);
      }

      updateStorageWizardPreview() {
          const state = StateStore.getState();
          const zoneId = document.getElementById('sw-zone-select').value;
          const zone = state.zones.find(z => z.id === zoneId);
          if (!zone) return;

          const config = {
              height: parseFloat(document.getElementById('sw-rack-height').value) || 9.0,
              length: parseFloat(document.getElementById('sw-rack-length').value) || 2.7,
              depth: parseFloat(document.getElementById('sw-rack-depth').value) || 1.1,
              levels: parseInt(document.getElementById('sw-rack-levels').value) || 5,
              maxWeight: parseFloat(document.getElementById('sw-rack-weight').value) || 3000,
              forkliftType: document.getElementById('sw-forklift-select').value,
              goal: document.getElementById('sw-goal-select').value
          };

          const profSel = document.getElementById('sw-profile-select');
          const selectedProfileText = profSel.options[profSel.selectedIndex]?.text || 'Selective Pallet Rack';
          config.rackType = selectedProfileText;

          const zoneArea = zone.geometry.area;
          const estimate = StorageAllocationEngine.estimateCapacity(zoneArea, config);

          document.getElementById('sw-est-racks').textContent = estimate.racks;
          document.getElementById('sw-est-shelves').textContent = estimate.shelves;
          document.getElementById('sw-est-slots').textContent = estimate.slots;
          document.getElementById('sw-est-util').textContent = `${estimate.utilization}%`;

          const testLayout = RackPlannerEngine.generateStorageLayout(zone, config, state.dimensions, state.manifest.code);
          const warnings = RackValidationEngine.validate(state.dimensions, testLayout.entities.filter(e => e.type === 'rack'), testLayout.aisles);

          const statusEl = document.getElementById('sw-preview-status');
          if (warnings.length > 0) {
              statusEl.innerHTML = warnings.map(w => `<div style="color: var(--warning); margin-bottom: 2px;">⚠️ ${w.message}</div>`).join('');
          } else {
              statusEl.textContent = 'Compliant — Safe Clearances & Accessible Forklift Corridors.';
              statusEl.style.color = 'var(--success)';
          }
      }

      generateStorageFromWizard() {
          const state = StateStore.getState();
          const zoneId = document.getElementById('sw-zone-select').value;
          const zone = state.zones.find(z => z.id === zoneId);
          if (!zone) return;

          const config = {
              height: parseFloat(document.getElementById('sw-rack-height').value) || 9.0,
              length: parseFloat(document.getElementById('sw-rack-length').value) || 2.7,
              depth: parseFloat(document.getElementById('sw-rack-depth').value) || 1.1,
              levels: parseInt(document.getElementById('sw-rack-levels').value) || 5,
              maxWeight: parseFloat(document.getElementById('sw-rack-weight').value) || 3000,
              forkliftType: document.getElementById('sw-forklift-select').value,
              goal: document.getElementById('sw-goal-select').value
          };

          const profSel = document.getElementById('sw-profile-select');
          const selectedProfileText = profSel.options[profSel.selectedIndex]?.text || 'Selective Pallet Rack';
          config.rackType = selectedProfileText;

          Logger.info('[AppController] Generating racks storage layout in zone:', zone.name);

          const layoutResult = RackPlannerEngine.generateStorageLayout(zone, config, state.dimensions, state.manifest.code);

          layoutResult.entities.forEach(entity => {
              LayoutEngine.addEntity(entity);
          });

          layoutResult.aisles.forEach(aisle => {
              const aisleEntity = {
                  id: aisle.id,
                  type: 'aisle',
                  parent_id: zoneId,
                  transform: {
                      position: { x: (aisle.geometry.polygon[0].x + aisle.geometry.polygon[1].x)/2, y: 0.01, z: (aisle.geometry.polygon[0].z + aisle.geometry.polygon[2].z)/2 },
                      rotation: { x: 0, y: 0, z: 0 },
                      scale: { x: 1, y: 1, z: 1 }
                  },
                  geometry: {
                      length: Math.abs(aisle.geometry.polygon[2].z - aisle.geometry.polygon[0].z) || 1.0,
                      width: Math.abs(aisle.geometry.polygon[1].x - aisle.geometry.polygon[0].x) || 1.0,
                      height: 0.02,
                      shape: 'polygon',
                      points: aisle.geometry.polygon
                  },
                  render: {
                      material: 'floor_lane',
                      layer: 'aisles',
                      visible: true,
                      color: '#eab308'
                  },
                  metadata: {
                      name: aisle.name,
                      description: 'Access aisle corridor',
                      tags: ['aisle', zoneId]
                  },
                  aisle_properties: Object.assign({}, aisle.aisle_properties, { zone_id: aisle.aisle_properties?.zone_id || zoneId })
              };
              LayoutEngine.addEntity(aisleEntity);
          });

          const allEntities = LayoutEngine.getEntities();
          StateStore.setState({ entities: allEntities });

          this.updateStatistics();
          document.getElementById('storage-wizard-modal').classList.remove('open');
          window.EventBus.publish('layout:loaded');
          this.isDirty = true;

          alert(`Successfully generated storage infrastructure inside ${zone.name}!`);
     }

     showZonePlannerPanel(show) {
         const creatorPanel = document.querySelector('aside.left-panel:not(#zone-planner-panel)');
         const plannerPanel = document.getElementById('zone-planner-panel');
         if (creatorPanel && plannerPanel) {
             if (show) {
                 creatorPanel.style.display = 'none';
                 plannerPanel.style.display = 'flex';
             } else {
                 creatorPanel.style.display = 'flex';
                 plannerPanel.style.display = 'none';
             }
         }
     }

    /**
     * Debounced explorer rebuild so rapid state changes (selection, camera toggles)
     * don't rebuild the full tree on every frame.
     */
    scheduleExplorerRebuild(searchQuery) {
        clearTimeout(this._explorerRebuildTimer);
        this._explorerRebuildTimer = setTimeout(() => {
            this._explorerRebuildTimer = null;
            this.rebuildWarehouseExplorer(searchQuery || '');
        }, 80);
    }

    /**
     * Debounced crash-recovery backup write. Layout mutations call this instead of
     * writing the full JSON to localStorage on every state change.
     */
    scheduleBackup() {
        if (!this.warehouseId) return;
        clearTimeout(this._backupTimer);
        this._backupTimer = setTimeout(() => {
            this._backupTimer = null;
            this.backupLayout();
        }, 2000);
    }

    /**
     * Record the collapsed state of an explorer node so it survives rebuilds.
     */
    _setExplorerCollapsed(key, collapsed) {
        this._explorerCollapsed[key] = !!collapsed;
    }

     rebuildWarehouseExplorer(searchQuery = '') {
        const container = document.getElementById('zones-tree-container');
        if (!container) return;
        container.innerHTML = '';

        const state = StateStore.getState();
        const zones = state.zones || [];
        const entities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
        
        const q = searchQuery.toLowerCase().trim();

        // Helper to format names with search highlight
        const formatName = (name) => {
            if (!q) return name;
            const idx = name.toLowerCase().indexOf(q);
            if (idx === -1) return name;
            return name.substring(0, idx) + 
                   `<span style="background: rgba(250, 204, 21, 0.45); padding: 0 2px; border-radius: 2px; color: #ffffff;">${name.substring(0, idx) ? '' : ''}${name.substring(idx, idx + q.length)}</span>` + 
                   name.substring(idx + q.length);
        };

        // Filter gates
        const gatesList = entities.filter(e => e.type === 'gate');
        const matchedGates = gatesList.filter(e => {
            const name = e.metadata?.name || e.id;
            return name.toLowerCase().includes(q);
        });

        // Filter zones (Storage Areas)
        const matchedZones = zones.filter(z => {
            const name = z.name || z.id;
            return name.toLowerCase().includes(q);
        });

        // Filter racks & shelves hierarchy
        const racksList = entities.filter(e => e.type === 'rack');
        const matchedRacks = [];

        racksList.forEach(rack => {
            const rackName = rack.metadata?.name || rack.id;
            const rackMatched = rackName.toLowerCase().includes(q);
            
            const shelves = entities.filter(e => e.type === 'shelf' && e.parent_id === rack.id);
            const matchedShelves = shelves.filter(s => {
                const sName = s.metadata?.name || `Level ${s.shelf_properties?.shelf_number || 1}`;
                return sName.toLowerCase().includes(q);
            });

            if (rackMatched || matchedShelves.length > 0) {
                matchedRacks.push({
                    rack,
                    shelves,
                    matched: rackMatched,
                    matchedShelves: matchedShelves.map(s => s.id)
                });
            }
        });

        // Filter products
        const productPlacements = state.workspaceSettings?.productPlacements || [];
        const productLibrary = state.workspaceSettings?.productLibrary || [];
        const matchedProducts = [];
        productPlacements.forEach(p => {
            const template = productLibrary.find(lib => lib.sku === p.sku);
            const name = template ? template.name : 'Product';
            const matches = name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
            if (matches) {
                matchedProducts.push({
                    placement: p,
                    name: name,
                    sku: p.sku
                });
            }
        });

        // Check if any results at all
        if (q && matchedGates.length === 0 && matchedZones.length === 0 && matchedRacks.length === 0 && matchedProducts.length === 0) {
            container.innerHTML = '<div style="color: var(--text-muted); font-size: 11px; padding: 10px 4px; text-align: center;">No matches found.</div>';
            return;
        }

        // Warehouse Root
        const rootDiv = document.createElement('div');
        rootDiv.className = 'explorer-node';
        
        const rootHeader = document.createElement('div');
        rootHeader.className = 'explorer-node-header';
        rootHeader.innerHTML = `
            <div class="explorer-node-label" style="font-weight: bold; color: var(--accent);">
                <i data-lucide="warehouse" style="width: 13px; height: 13px;"></i>
                <span>${state.manifest.name || 'Warehouse Layout'}</span>
            </div>
        `;
        rootDiv.appendChild(rootHeader);

        const rootChildren = document.createElement('div');
        rootChildren.className = 'explorer-node-children';
        rootChildren.style.display = 'block';

        // 1. GATES FOLDER
        if (!q || matchedGates.length > 0) {
            const gatesFolder = document.createElement('div');
            gatesFolder.className = 'explorer-node';
            
            const gatesHeader = document.createElement('div');
            gatesHeader.className = 'explorer-node-header';
            gatesHeader.innerHTML = `
                <div class="explorer-node-label">
                    <span class="folder-chevron" style="font-size: 8px; color: var(--accent); margin-right: 4px;">▼</span>
                    <i data-lucide="folder" style="width: 12px; height: 12px; color: #f59e0b;"></i>
                    <span>Gates (${gatesList.length})</span>
                </div>
            `;
            gatesFolder.appendChild(gatesHeader);

            const gatesChildren = document.createElement('div');
            gatesChildren.className = 'explorer-node-children';
            const gatesCollapsed = q ? false : !!this._explorerCollapsed['gates'];
            gatesChildren.style.display = gatesCollapsed ? 'none' : 'block';
            if (gatesCollapsed) {
                const gChev = gatesHeader.querySelector('.folder-chevron');
                if (gChev) gChev.textContent = '▶';
            }

            const listToDraw = q ? matchedGates : gatesList;
            listToDraw.forEach(gate => {
                const name = gate.metadata?.name || 'Gate';
                const node = document.createElement('div');
                node.className = 'explorer-node';
                
                const activeClass = state.selection.selectedEntityId === gate.id ? 'active' : '';
                node.innerHTML = `
                    <div class="explorer-node-header ${activeClass}" data-id="${gate.id}">
                        <div class="explorer-node-label">
                            <i data-lucide="door-closed" style="width: 11px; height: 11px; color: #38bdf8;"></i>
                            <span>${formatName(name)}</span>
                        </div>
                        <div class="explorer-node-actions">
                            <button class="explorer-action-btn rename-btn" data-id="${gate.id}" title="Rename"><i data-lucide="edit-2"></i></button>
                            <button class="explorer-action-btn delete-btn" data-id="${gate.id}" title="Delete"><i data-lucide="trash-2"></i></button>
                        </div>
                    </div>
                `;
                
                // Events
                node.querySelector('.explorer-node-header').addEventListener('click', (e) => {
                    if (e.target.closest('.explorer-action-btn')) return;
                    this.selectAndFocusObject(gate.id);
                });
                node.querySelector('.rename-btn').addEventListener('click', () => this.renameObjectPrompt(gate.id, name));
                node.querySelector('.delete-btn').addEventListener('click', () => this.deleteObjectPrompt(gate.id));
                
                gatesChildren.appendChild(node);
            });

            gatesFolder.appendChild(gatesChildren);
            
            // Expand/collapse gates folder
            gatesHeader.addEventListener('click', (e) => {
                const chev = gatesHeader.querySelector('.folder-chevron');
                const isCollapsed = gatesChildren.style.display === 'none';
                gatesChildren.style.display = isCollapsed ? 'block' : 'none';
                if (chev) chev.textContent = isCollapsed ? '▼' : '▶';
                this._setExplorerCollapsed('gates', !isCollapsed);
            });

            rootChildren.appendChild(gatesFolder);
        }

        // 2. STORAGE AREAS FOLDER
        if (!q || matchedZones.length > 0) {
            const zonesFolder = document.createElement('div');
            zonesFolder.className = 'explorer-node';
            
            const zonesHeader = document.createElement('div');
            zonesHeader.className = 'explorer-node-header';
            zonesHeader.innerHTML = `
                <div class="explorer-node-label">
                    <span class="folder-chevron" style="font-size: 8px; color: var(--accent); margin-right: 4px;">▼</span>
                    <i data-lucide="folder" style="width: 12px; height: 12px; color: #f59e0b;"></i>
                    <span>Storage Areas (${zones.length})</span>
                </div>
            `;
            zonesFolder.appendChild(zonesHeader);

            const zonesChildren = document.createElement('div');
            zonesChildren.className = 'explorer-node-children';
            const zonesCollapsed = q ? false : !!this._explorerCollapsed['zones'];
            zonesChildren.style.display = zonesCollapsed ? 'none' : 'block';
            if (zonesCollapsed) {
                const zChev = zonesHeader.querySelector('.folder-chevron');
                if (zChev) zChev.textContent = '▶';
            }

            const listToDraw = q ? matchedZones : zones;
            listToDraw.forEach(zone => {
                const name = zone.name || 'Zone';
                const node = document.createElement('div');
                node.className = 'explorer-node';
                
                const activeClass = state.selection.selectedEntityId === zone.id ? 'active' : '';
                node.innerHTML = `
                    <div class="explorer-node-header ${activeClass}" data-id="${zone.id}">
                        <div class="explorer-node-label">
                            <i data-lucide="layout" style="width: 11px; height: 11px; color: #10b981;"></i>
                            <span>${formatName(name)}</span>
                        </div>
                        <div class="explorer-node-actions">
                            <button class="explorer-action-btn rename-btn" data-id="${zone.id}" title="Rename"><i data-lucide="edit-2"></i></button>
                            <button class="explorer-action-btn delete-btn" data-id="${zone.id}" title="Delete"><i data-lucide="trash-2"></i></button>
                        </div>
                    </div>
                `;
                
                // Events
                node.querySelector('.explorer-node-header').addEventListener('click', (e) => {
                    if (e.target.closest('.explorer-action-btn')) return;
                    this.selectAndFocusObject(zone.id);
                });
                node.querySelector('.rename-btn').addEventListener('click', () => this.renameObjectPrompt(zone.id, name));
                node.querySelector('.delete-btn').addEventListener('click', () => this.deleteObjectPrompt(zone.id));
                
                zonesChildren.appendChild(node);
            });

            zonesFolder.appendChild(zonesChildren);
            
            // Expand/collapse zones folder
            zonesHeader.addEventListener('click', (e) => {
                const chev = zonesHeader.querySelector('.folder-chevron');
                const isCollapsed = zonesChildren.style.display === 'none';
                zonesChildren.style.display = isCollapsed ? 'block' : 'none';
                if (chev) chev.textContent = isCollapsed ? '▼' : '▶';
                this._setExplorerCollapsed('zones', !isCollapsed);
            });

            rootChildren.appendChild(zonesFolder);
        }

        // 3. RACKS FOLDER
        if (!q || matchedRacks.length > 0) {
            const racksFolder = document.createElement('div');
            racksFolder.className = 'explorer-node';
            
            const racksHeader = document.createElement('div');
            racksHeader.className = 'explorer-node-header';
            racksHeader.innerHTML = `
                <div class="explorer-node-label">
                    <span class="folder-chevron" style="font-size: 8px; color: var(--accent); margin-right: 4px;">▼</span>
                    <i data-lucide="folder" style="width: 12px; height: 12px; color: #f59e0b;"></i>
                    <span>Racks (${racksList.length})</span>
                </div>
            `;
            racksFolder.appendChild(racksHeader);

            const racksChildren = document.createElement('div');
            racksChildren.className = 'explorer-node-children';
            const racksCollapsed = q ? false : !!this._explorerCollapsed['racks'];
            racksChildren.style.display = racksCollapsed ? 'none' : 'block';
            if (racksCollapsed) {
                const rChev = racksHeader.querySelector('.folder-chevron');
                if (rChev) rChev.textContent = '▶';
            }

            racksList.forEach(rack => {
                // If filtering, only draw if it matches
                const filterMatch = matchedRacks.find(mr => mr.rack.id === rack.id);
                if (q && !filterMatch) return;

                const name = rack.metadata?.name || 'Rack';
                const rackNode = document.createElement('div');
                rackNode.className = 'explorer-node';
                
                const activeClass = state.selection.selectedEntityId === rack.id ? 'active' : '';
                
                const shelves = entities.filter(e => e.type === 'shelf' && e.parent_id === rack.id);
                
                rackNode.innerHTML = `
                    <div class="explorer-node-header ${activeClass}" data-id="${rack.id}">
                        <div class="explorer-node-label">
                            <span class="rack-chevron" style="font-size: 8px; color: var(--accent); margin-right: 4px;">${shelves.length > 0 ? '▶' : '•'}</span>
                            <i data-lucide="grid" style="width: 11px; height: 11px; color: #a855f7;"></i>
                            <span>${formatName(name)}</span>
                        </div>
                        <div class="explorer-node-actions">
                            <button class="explorer-action-btn rename-btn" data-id="${rack.id}" title="Rename"><i data-lucide="edit-2"></i></button>
                            <button class="explorer-action-btn delete-btn" data-id="${rack.id}" title="Delete"><i data-lucide="trash-2"></i></button>
                        </div>
                    </div>
                `;
                
                const rackCollapsed = q ? false : (this._explorerCollapsed.hasOwnProperty('rack_' + rack.id) ? !!this._explorerCollapsed['rack_' + rack.id] : true);
                const shelfChildren = document.createElement('div');
                shelfChildren.className = 'explorer-node-children';
                shelfChildren.style.display = (q || !rackCollapsed) ? 'block' : 'none'; // expand on search
                if (q || !rackCollapsed) {
                    const chev = rackNode.querySelector('.rack-chevron');
                    if (chev) chev.textContent = '▼';
                }

                shelves.forEach(shelf => {
                    // If filtering, only draw if shelf matches or parent matched
                    const isShelfMatch = filterMatch ? filterMatch.matched || filterMatch.matchedShelves.includes(shelf.id) : true;
                    if (q && !isShelfMatch) return;

                    const shelfName = shelf.metadata?.name || `Level ${shelf.shelf_properties?.shelf_number || 1}`;
                    const shelfNode = document.createElement('div');
                    shelfNode.className = 'explorer-node';
                    
                    const shelfActiveClass = state.selection.selectedEntityId === shelf.id ? 'active' : '';
                    shelfNode.innerHTML = `
                        <div class="explorer-node-header ${shelfActiveClass}" data-id="${shelf.id}">
                            <div class="explorer-node-label" style="padding-left: 10px;">
                                <i data-lucide="menu" style="width: 10px; height: 10px; color: #e2e8f0;"></i>
                                <span>${formatName(shelfName)}</span>
                            </div>
                            <div class="explorer-node-actions">
                                <button class="explorer-action-btn rename-btn" data-id="${shelf.id}" title="Rename"><i data-lucide="edit-2"></i></button>
                                <button class="explorer-action-btn delete-btn" data-id="${shelf.id}" title="Delete"><i data-lucide="trash-2"></i></button>
                            </div>
                        </div>
                    `;

                    // Shelf events
                    shelfNode.querySelector('.explorer-node-header').addEventListener('click', (e) => {
                        if (e.target.closest('.explorer-action-btn')) return;
                        this.selectAndFocusObject(shelf.id);
                    });
                    shelfNode.querySelector('.rename-btn').addEventListener('click', () => this.renameObjectPrompt(shelf.id, shelfName));
                    shelfNode.querySelector('.delete-btn').addEventListener('click', () => this.deleteObjectPrompt(shelf.id));

                    shelfChildren.appendChild(shelfNode);
                });

                rackNode.appendChild(shelfChildren);

                // Rack events
                rackNode.querySelector('.explorer-node-header').addEventListener('click', (e) => {
                    if (e.target.closest('.explorer-action-btn')) return;
                    
                    const isCollapsed = shelfChildren.style.display === 'none';
                    shelfChildren.style.display = isCollapsed ? 'block' : 'none';
                    const chev = rackNode.querySelector('.rack-chevron');
                    if (chev) chev.textContent = isCollapsed ? '▼' : '▶';
                    this._setExplorerCollapsed('rack_' + rack.id, !isCollapsed);
                    this.selectAndFocusObject(rack.id);
                });
                rackNode.querySelector('.rename-btn').addEventListener('click', () => this.renameObjectPrompt(rack.id, name));
                rackNode.querySelector('.delete-btn').addEventListener('click', () => this.deleteObjectPrompt(rack.id));

                racksChildren.appendChild(rackNode);
            });

            racksFolder.appendChild(racksChildren);
            
            // Expand/collapse racks folder
            racksHeader.addEventListener('click', (e) => {
                const chev = racksHeader.querySelector('.folder-chevron');
                const isCollapsed = racksChildren.style.display === 'none';
                racksChildren.style.display = isCollapsed ? 'block' : 'none';
                if (chev) chev.textContent = isCollapsed ? '▼' : '▶';
                this._setExplorerCollapsed('racks', !isCollapsed);
            });

            rootChildren.appendChild(racksFolder);
        }

        // 4. PRODUCTS FOLDER
        if (!q || matchedProducts.length > 0) {
            const prodsFolder = document.createElement('div');
            prodsFolder.className = 'explorer-node';
            
            const prodsHeader = document.createElement('div');
            prodsHeader.className = 'explorer-node-header';
            prodsHeader.innerHTML = `
                <div class="explorer-node-label">
                    <span class="folder-chevron" style="font-size: 8px; color: var(--accent); margin-right: 4px;">▼</span>
                    <i data-lucide="folder" style="width: 12px; height: 12px; color: #f59e0b;"></i>
                    <span>Products (${productPlacements.length})</span>
                </div>
            `;
            prodsFolder.appendChild(prodsHeader);

            const prodsChildren = document.createElement('div');
            prodsChildren.className = 'explorer-node-children';
            const prodsCollapsed = q ? false : !!this._explorerCollapsed['products'];
            prodsChildren.style.display = prodsCollapsed ? 'none' : 'block';
            if (prodsCollapsed) {
                const pChev = prodsHeader.querySelector('.folder-chevron');
                if (pChev) pChev.textContent = '▶';
            }

            prodsHeader.addEventListener('click', (e) => {
                const chev = prodsHeader.querySelector('.folder-chevron');
                const isCollapsed = prodsChildren.style.display === 'none';
                prodsChildren.style.display = isCollapsed ? 'block' : 'none';
                if (chev) chev.textContent = isCollapsed ? '▼' : '▶';
                this._setExplorerCollapsed('products', !isCollapsed);
            });

            const listToDraw = q ? matchedProducts : productPlacements.map(p => {
                const template = productLibrary.find(lib => lib.sku === p.sku);
                return {
                    placement: p,
                    name: template ? template.name : 'Product',
                    sku: p.sku
                };
            });

            listToDraw.forEach(item => {
                const node = document.createElement('div');
                node.className = 'explorer-node-header';
                if (state.selection?.selectedEntityId === item.placement.id) {
                    node.classList.add('active');
                }
                node.innerHTML = `
                    <div class="explorer-node-label" style="padding-left: 14px;">
                        <i data-lucide="package" style="width: 11px; height: 11px; color: var(--accent);"></i>
                        <span>${formatName(item.name)} <span style="font-size: 9px; color: var(--text-muted);">(${item.sku})</span></span>
                    </div>
                    <div class="explorer-node-actions">
                        <button class="explorer-action-btn delete-prod-instance-btn" data-id="${item.placement.id}">
                            <i data-lucide="trash-2" style="width: 10px; height: 10px; color: #ef4444;"></i>
                        </button>
                    </div>
                `;

                node.addEventListener('click', (e) => {
                    if (e.target.closest('.delete-prod-instance-btn')) return;
                    StateStore.setState({ selection: { selectedEntityId: item.placement.id, selectedEntityIds: [item.placement.id] } });
                    window.EventBus.publish('selection:changed', item.placement.id);

                    const mesh = SceneBuilder._productMeshes.get(item.placement.id);
                    if (mesh) {
                        const worldPos = new THREE.Vector3();
                        mesh.getWorldPosition(worldPos);
                        const target = new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z);
                        const position = new THREE.Vector3(target.x + 4, target.y + 3, target.z + 4);
                        CameraManager._animatePosition(position, target);
                    }
                });

                const delBtn = node.querySelector('.delete-prod-instance-btn');
                if (delBtn) {
                    delBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (window.HistoryService) {
                            HistoryService.execute(new DeleteProductCommand(item.placement));
                        }
                    });
                }

                prodsChildren.appendChild(node);
            });

            prodsFolder.appendChild(prodsChildren);
            rootChildren.appendChild(prodsFolder);
        }

        rootDiv.appendChild(rootChildren);
        container.appendChild(rootDiv);

        lucide.createIcons({
            attrs: {
                style: 'width: 12px; height: 12px;'
            }
        });
    }

    selectAndFocusObject(id) {
        if (!id) return;
        const state = StateStore.getState();
        
        // Select it in StateStore
        StateStore.setState({ selection: { selectedEntityId: id, selectedEntityIds: [id] } });
        window.EventBus.publish('selection:changed', id);

        // Calculate focus target
        let targetX = 0, targetZ = 0, targetY = 0;
        const zone = (state.zones || []).find(z => z.id === id);
        if (zone) {
            targetX = zone.geometry.center.x;
            targetZ = zone.geometry.center.z;
        } else {
            const entity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === id) : null;
            if (entity) {
                targetX = entity.transform.position.x;
                targetZ = entity.transform.position.z;
                targetY = (entity.geometry.height || 2) / 2;
            }
        }

        if (window.CameraManager) {
            const target = new THREE.Vector3(targetX, targetY, targetZ);
            const offsetDist = 12;
            const position = new THREE.Vector3(target.x + offsetDist, target.y + offsetDist * 0.8, target.z + offsetDist);
            CameraManager._animatePosition(position, target);
        }
    }

    async renameObjectPrompt(id, currentName) {
        const newName = await this.showPromptDialog({
            title: 'Rename Object',
            label: `Enter new name for "${currentName}":`,
            value: currentName
        });
        if (newName !== null && newName.trim() !== '') {
            this.renameObject(id, newName.trim());
        }
    }

    renameObject(id, newName) {
        if (!id || !newName) return;
        const state = StateStore.getState();
        const zone = (state.zones || []).find(z => z.id === id);
        const entity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === id) : null;

        if (zone) {
            const before = zone.name;
            const cmd = {
                execute: () => {
                    const updatedZones = StateStore.getState().zones.map(z => z.id === id ? { ...z, name: newName } : z);
                    StateStore.setState({ zones: updatedZones });
                    this.rebuildWarehouseExplorer();
                    this.isDirty = true;
                },
                undo: () => {
                    const restoredZones = StateStore.getState().zones.map(z => z.id === id ? { ...z, name: before } : z);
                    StateStore.setState({ zones: restoredZones });
                    this.rebuildWarehouseExplorer();
                    this.isDirty = true;
                }
            };
            HistoryService.execute(cmd);
        } else if (entity) {
            const before = entity.metadata?.name || '';
            const cmd = {
                execute: () => {
                    LayoutEngine.updateEntity(id, { metadata: { name: newName } });
                    this.rebuildWarehouseExplorer();
                    this.isDirty = true;
                },
                undo: () => {
                    LayoutEngine.updateEntity(id, { metadata: { name: before } });
                    this.rebuildWarehouseExplorer();
                    this.isDirty = true;
                }
            };
            HistoryService.execute(cmd);
        }
    }

    async deleteObjectPrompt(id) {
        const name = this._getObjectName(id);
        const confirmed = await this.showConfirmDialog({
            title: 'Delete Object',
            message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
            confirmText: 'Delete',
            danger: true
        });
        if (confirmed) {
            this.deleteObject(id);
        }
    }

    _getObjectName(id) {
        const state = StateStore.getState();
        const zone = (state.zones || []).find(z => z.id === id);
        if (zone) return zone.name;
        const entity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === id) : null;
        return entity ? (entity.metadata?.name || entity.id) : id;
    }

    deleteObject(id) {
        const state = StateStore.getState();
        const zone = (state.zones || []).find(z => z.id === id);
        if (zone) {
            ZonePlannerEngine.deleteZone(id);
        } else {
            const entity = window.LayoutEngine ? window.LayoutEngine.getEntities().find(e => e.id === id) : null;
            if (entity) {
                HistoryService.execute(new RemoveEntityCommand(id));
                StateStore.setState({ selection: { selectedEntityId: null, selectedEntityIds: [] } });
                window.EventBus.publish('selection:changed', null);
                this.isDirty = true;
            }
        }
    }

    // Camera Bookmarks Methods
    rebuildBookmarksList() {
        const container = document.getElementById('bookmarks-list-container');
        if (!container) return;
        container.innerHTML = '';

        const state = StateStore.getState();
        const bookmarks = state.cameraBookmarks || [];

        if (bookmarks.length === 0) {
            container.innerHTML = '<div style="color: var(--text-muted); font-size: 11px; padding: 6px 4px; text-align: center;">No bookmarks saved yet.</div>';
            return;
        }

        bookmarks.forEach((b, idx) => {
            const item = document.createElement('div');
            item.className = 'bookmark-item';
            item.innerHTML = `
                <span class="bookmark-label" title="Click to view">${b.name}</span>
                <div class="bookmark-actions">
                    <button class="explorer-action-btn rename-b-btn" data-idx="${idx}" title="Rename bookmark"><i data-lucide="edit-2"></i></button>
                    <button class="explorer-action-btn delete-b-btn" data-idx="${idx}" title="Delete bookmark"><i data-lucide="trash-2"></i></button>
                </div>
            `;

            // Restore bookmark view
            item.querySelector('.bookmark-label').addEventListener('click', () => {
                if (window.CameraManager && CameraManager.controls) {
                    const pos = new THREE.Vector3(b.position.x, b.position.y, b.position.z);
                    const tar = new THREE.Vector3(b.target.x, b.target.y, b.target.z);
                    CameraManager._animatePosition(pos, tar);
                }
            });

            // Rename bookmark
            item.querySelector('.rename-b-btn').addEventListener('click', async () => {
                const newName = await this.showPromptDialog({
                    title: 'Rename Bookmark',
                    label: 'Enter a new name for this bookmark:',
                    value: b.name
                });
                if (newName !== null && newName.trim() !== '') {
                    const updated = state.cameraBookmarks.map((bk, i) => i === idx ? { ...bk, name: newName.trim() } : bk);
                    StateStore.setState({ cameraBookmarks: updated });
                    this.rebuildBookmarksList();
                    this.isDirty = true;
                }
            });

            // Delete bookmark
            item.querySelector('.delete-b-btn').addEventListener('click', async () => {
                const confirmed = await this.showConfirmDialog({
                    title: 'Delete Bookmark',
                    message: `Delete bookmark "${b.name}"?`,
                    confirmText: 'Delete',
                    danger: true
                });
                if (!confirmed) return;
                const updated = state.cameraBookmarks.filter((bk, i) => i !== idx);
                StateStore.setState({ cameraBookmarks: updated });
                this.rebuildBookmarksList();
                this.isDirty = true;
            });

            container.appendChild(item);
        });

        lucide.createIcons({
            attrs: {
                style: 'width: 10px; height: 10px;'
            }
        });
    }

    saveCameraBookmark() {
        const input = document.getElementById('bookmark-name-input');
        if (!input) return;
        const name = input.value.trim();
        if (!name) {
            alert('Please enter a name for the bookmark.');
            return;
        }

        if (!window.CameraManager || !CameraManager.camera || !CameraManager.controls) return;
        
        const pos = CameraManager.camera.position.clone();
        const tar = CameraManager.controls.target.clone();

        const state = StateStore.getState();
        const bookmarks = state.cameraBookmarks || [];
        
        const newBookmark = {
            name: name,
            position: { x: pos.x, y: pos.y, z: pos.z },
            target: { x: tar.x, y: tar.y, z: tar.z }
        };

        StateStore.setState({ cameraBookmarks: [...bookmarks, newBookmark] });
        input.value = '';
        this.rebuildBookmarksList();
        this.isDirty = true;
    }

    // Units and display helpers
    formatDistance(meters) {
        if (meters === undefined || meters === null || isNaN(meters)) return '-';
        const state = StateStore.getState();
        const isFeet = state.workspaceSettings?.units === 'ft';
        if (isFeet) {
            return `${(meters * 3.28084).toFixed(1)} ft`;
        }
        return `${meters.toFixed(1)} m`;
    }

    formatArea(sqMeters) {
        if (sqMeters === undefined || sqMeters === null || isNaN(sqMeters)) return '-';
        const state = StateStore.getState();
        const isFeet = state.workspaceSettings?.units === 'ft';
        if (isFeet) {
            return `${(sqMeters * 10.7639).toFixed(0)} ft²`;
        }
        return `${sqMeters.toFixed(0)} m²`;
    }

    formatVolume(cuMeters) {
        if (cuMeters === undefined || cuMeters === null || isNaN(cuMeters)) return '-';
        const state = StateStore.getState();
        const isFeet = state.workspaceSettings?.units === 'ft';
        if (isFeet) {
            return `${(cuMeters * 35.3147).toFixed(0)} ft³`;
        }
        return `${cuMeters.toFixed(0)} m³`;
    }

    // JSON Import/Export
    exportLayoutToJSON() {
        const state = StateStore.getState();
        const entities = LayoutEngine.getEntities();
        
        const exportData = {
            version: 'Phase4-Workspace',
            timestamp: new Date().toISOString(),
            manifest: {
                warehouseId: this.warehouseId,
                warehouseCode: state.manifest.code,
                warehouseName: state.manifest.name,
                type: state.manifest.type,
                status: state.manifest.status,
                createdAt: state.manifest.createdAt,
                updatedAt: state.manifest.updatedAt
            },
            warehouse: {
                id: this.warehouseId,
                name: state.manifest.name,
                code: state.manifest.code,
                type: state.manifest.type,
                status: state.manifest.status,
            },
            dimensions: state.dimensions,
            units: {
                distance: state.workspaceSettings?.units || 'm',
                weight: 'kg',
                temperature: 'celsius',
                volume: (state.workspaceSettings?.units || 'm') + '3',
                area: (state.workspaceSettings?.units || 'm') + '2'
            },
            grid: state.grid,
            theme: state.theme,
            camera: state.camera || { mode: 'perspective' },
            workspaceSettings: state.workspaceSettings,
            cameraBookmarks: state.cameraBookmarks || [],
            layers: state.layers || [],
            statistics: state.statistics,
            zones: state.zones || [],
            entities: entities,
            workflow: state.workflow || [],
            reservations: state.reservations || [],
            relationships: state.relationships || [],
            optimization: state.optimization || []
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${state.manifest.code || 'warehouse'}_layout_${new Date().toISOString().substring(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    async importLayoutFromJSON(file) {
        if (!file) return;
        this.showLoadingIndicator(true, 'Importing Layout...');
        
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                // Validation check
                if (!data.dimensions || !data.entities) {
                    throw new Error('Invalid project file format.');
                }

                this.loadLayoutData(data);

                this.showLoadingIndicator(false);
                alert('Layout successfully imported! Save now to persist to the database.');
                this.isDirty = true;
            } catch (err) {
                this.showLoadingIndicator(false);
                alert(`Import failed: ${err.message}`);
            }
        };
        reader.readAsText(file);
    }

    showLoadingIndicator(show, text = 'Loading...') {
        const overlay = document.getElementById('global-loading-indicator');
        const textEl = document.getElementById('loading-indicator-text');
        if (overlay) {
            overlay.style.display = show ? 'flex' : 'none';
        }
        if (textEl && text) {
            textEl.textContent = text;
        }
    }

    /**
     * Wire up the reusable confirm/prompt dialogs (Phase 4 workspace polish).
     */
    initDialogs() {
        if (this._dialogsInit) return;
        this._dialogsInit = true;
        this._dialogHandlers = {};

        const closeAll = () => {
            const confirmModal = document.getElementById('confirm-dialog');
            const promptModal = document.getElementById('prompt-dialog');
            if (confirmModal) confirmModal.classList.remove('open');
            if (promptModal) promptModal.classList.remove('open');
        };

        document.querySelectorAll('[data-close-dialog]').forEach(btn => {
            btn.addEventListener('click', () => {
                const dlg = btn.dataset.closeDialog;
                closeAll();
                if (this._dialogHandlers[dlg]) {
                    const h = this._dialogHandlers[dlg];
                    this._dialogHandlers[dlg] = null;
                    h('cancel');
                }
            });
        });

        document.querySelectorAll('[data-dialog-action]').forEach(btn => {
            btn.addEventListener('click', () => {
                const dlg = btn.dataset.dialog;
                const action = btn.dataset.dialogAction;
                closeAll();
                if (this._dialogHandlers[dlg]) {
                    const h = this._dialogHandlers[dlg];
                    this._dialogHandlers[dlg] = null;
                    h(action);
                }
            });
        });
    }

    /**
     * Promise-based confirmation dialog. Resolves true when the user confirms.
     */
    showConfirmDialog({ title = 'Confirm', message = 'Are you sure?', confirmText = 'Confirm', danger = false } = {}) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirm-dialog');
            if (!modal) { resolve(window.confirm(message)); return; }
            document.getElementById('confirm-dialog-title').textContent = title;
            document.getElementById('confirm-dialog-message').textContent = message;
            const okBtn = document.getElementById('confirm-dialog-ok');
            okBtn.textContent = confirmText;
            okBtn.style.background = danger ? '#ef4444' : '';
            this._dialogHandlers['confirm'] = (action) => {
                this._dialogHandlers['confirm'] = null;
                resolve(action === 'ok');
            };
            modal.classList.add('open');
        });
    }

    /**
     * Promise-based text prompt dialog. Resolves the entered value or null when cancelled.
     */
    showPromptDialog({ title = 'Rename', label = '', value = '' } = {}) {
        return new Promise((resolve) => {
            const modal = document.getElementById('prompt-dialog');
            if (!modal) { resolve(window.prompt(label, value)); return; }
            document.getElementById('prompt-dialog-title').textContent = title;
            document.getElementById('prompt-dialog-label').textContent = label;
            const input = document.getElementById('prompt-dialog-input');
            input.value = value;
            input.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    const h = this._dialogHandlers['prompt'];
                    if (h) { this._dialogHandlers['prompt'] = null; closePrompt(); h('ok'); }
                } else if (e.key === 'Escape') {
                    const h = this._dialogHandlers['prompt'];
                    if (h) { this._dialogHandlers['prompt'] = null; closePrompt(); h('cancel'); }
                }
            };
            const closePrompt = () => {
                if (modal) modal.classList.remove('open');
            };
            this._dialogHandlers['prompt'] = (action) => {
                this._dialogHandlers['prompt'] = null;
                if (action === 'ok') {
                    resolve(input.value);
                } else {
                    resolve(null);
                }
            };
            modal.classList.add('open');
            setTimeout(() => { input.focus(); input.select(); }, 50);
        });
    }

    backupLayout() {
        if (!this.warehouseId) return;
        const state = StateStore.getState();
        const entities = LayoutEngine.getEntities();
        const payload = {
            grid: state.grid,
            theme: state.theme,
            camera: state.camera,
            dimensions: state.dimensions,
            statistics: state.statistics,
            entities: entities,
            zones: state.zones || [],
            workflow: state.workflow || [],
            reservations: state.reservations || [],
            relationships: state.relationships || [],
            optimization: state.optimization || [],
            cameraBookmarks: state.cameraBookmarks || [],
            workspaceSettings: state.workspaceSettings
        };
        const backupData = {
            timestamp: new Date().toISOString(),
            layoutData: payload
        };
        localStorage.setItem(`omnistock_warehouse_backup_${this.warehouseId}`, JSON.stringify(backupData));
    }

    loadLayoutData(layout) {
        // Clear command stack history
        if (window.HistoryService) {
            HistoryService.clear();
        }

        // Load layout settings into StateStore
        const loadState = {
            manifest: {
                id: layout.warehouse?.id || layout.manifest?.warehouseId || layout.manifest?.id || this.warehouseId,
                code: layout.warehouse?.code || layout.manifest?.warehouseCode || layout.manifest?.code || '',
                name: layout.warehouse?.name || layout.manifest?.warehouseName || layout.manifest?.name || 'Imported Warehouse',
                type: layout.warehouse?.type || layout.manifest?.type || 'General',
                status: layout.warehouse?.status || layout.manifest?.status || 'draft'
            },
            dimensions: {
                length: layout.dimensions.length,
                width: layout.dimensions.width,
                height: layout.dimensions.height,
                unit: layout.units?.distance || layout.dimensions.unit || 'm',
                wallThickness: layout.dimensions.wallThickness || 0.2
            },
            grid: {
                size: layout.grid.size,
                snap: layout.grid.snap,
                visible: layout.grid.visible,
                snapDistance: layout.grid.snapDistance || 0.5
            },
            theme: layout.theme || 'dark',
            workspaceSettings: layout.workspaceSettings || { units: 'm', backgroundColor: '#0c0f1d' },
            cameraBookmarks: layout.cameraBookmarks || [],
            camera: {
                mode: layout.camera?.mode || 'perspective'
            },
            statistics: layout.statistics,
            zones: layout.zones || [],
            workflow: layout.workflow || [],
            reservations: layout.reservations || [],
            relationships: layout.relationships || [],
            optimization: layout.optimization || []
        };
        if (Array.isArray(layout.layers) && layout.layers.length) {
            loadState.layers = layout.layers;
        }
        StateStore.setState(loadState);

        // Load entities logical data
        LayoutEngine.loadLayout(layout);
        
        // Rebuild elements
        this._explorerCollapsed = {};
        this.rebuildWarehouseExplorer();
        this.rebuildBookmarksList();
        this.updateSettingsUIFromState();
        this.renderProductLibrary();
        this.syncWESInventoryState();
        
        // Trigger 3D Scene rebuild
        if (window.SceneBuilder) {
            SceneBuilder.rebuildScene();
        }
    }

    showContextMenu(data) {
        const { clientX, clientY, entityId } = data;

        // Right-click add shortcuts were removed; only show a menu when an
        // entity is under the cursor (rename / delete / etc.). Empty-ground
        // right-click now does nothing.
        if (!entityId) {
            const existing = document.getElementById('canvas-context-menu');
            if (existing) existing.style.display = 'none';
            return;
        }
        
        let menu = document.getElementById('canvas-context-menu');
        if (!menu) {
            menu = document.createElement('div');
            menu.id = 'canvas-context-menu';
            menu.className = 'context-menu';
            document.body.appendChild(menu);
        }

        menu.innerHTML = '';
        menu.style.left = `${clientX}px`;
        menu.style.top = `${clientY}px`;
        menu.style.display = 'block';

        if (entityId) {
            const state = StateStore.getState();
            const isProduct = state.workspaceSettings && state.workspaceSettings.productPlacements && state.workspaceSettings.productPlacements.some(p => p.id === entityId);
            
            if (isProduct) {
                StateStore.setState({ selection: { selectedEntityId: entityId, selectedEntityIds: [entityId] } });
                window.EventBus.publish('selection:changed', entityId);

                // Copy
                const copyItem = document.createElement('div');
                copyItem.className = 'context-menu-item';
                copyItem.innerHTML = `<i data-lucide="copy" style="width: 12px; height: 12px;"></i> Copy`;
                copyItem.addEventListener('click', () => {
                    const placement = state.workspaceSettings.productPlacements.find(p => p.id === entityId);
                    if (placement && window.HistoryService) {
                        HistoryService.clipboard = [{ kind: 'product', data: { sku: placement.sku, slotId: placement.slotId } }];
                        Logger.info(`[AppController] Product copied: SKU ${placement.sku}`);
                    }
                });
                menu.appendChild(copyItem);

                // Paste
                const hasClipboard = window.HistoryService && HistoryService.clipboard && HistoryService.clipboard.length > 0;
                const pasteItem = document.createElement('div');
                pasteItem.className = 'context-menu-item' + (hasClipboard ? '' : ' disabled');
                pasteItem.innerHTML = `<i data-lucide="clipboard" style="width: 12px; height: 12px;"></i> Paste`;
                if (hasClipboard) {
                    pasteItem.addEventListener('click', () => {
                        const placement = state.workspaceSettings.productPlacements.find(p => p.id === entityId);
                        const clipItem = HistoryService.clipboard.find(c => c.kind === 'product');
                        if (placement && placement.slotId && clipItem) {
                            const newPlacement = {
                                id: 'placement_' + Math.random().toString(36).substr(2, 9),
                                sku: clipItem.data.sku,
                                slotId: placement.slotId
                            };
                            if (window.HistoryService) {
                                HistoryService.execute(new PlaceProductCommand(newPlacement));
                            }
                        }
                    });
                }
                menu.appendChild(pasteItem);

                // Duplicate
                const dupItem = document.createElement('div');
                dupItem.className = 'context-menu-item';
                dupItem.innerHTML = `<i data-lucide="copy" style="width: 12px; height: 12px;"></i> Duplicate`;
                dupItem.addEventListener('click', () => {
                    const placement = state.workspaceSettings.productPlacements.find(p => p.id === entityId);
                    if (placement) {
                        this.placeProductInSlot(placement.sku, placement.slotId);
                    }
                });
                menu.appendChild(dupItem);

                // Focus Camera
                const focusItem = document.createElement('div');
                focusItem.className = 'context-menu-item';
                focusItem.innerHTML = `<i data-lucide="eye" style="width: 12px; height: 12px;"></i> Focus Camera`;
                focusItem.addEventListener('click', () => {
                    const mesh = SceneBuilder._productMeshes?.get(entityId);
                    if (mesh) {
                        const worldPos = new THREE.Vector3();
                        mesh.getWorldPosition(worldPos);
                        const target = new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z);
                        const position = new THREE.Vector3(target.x + 4, target.y + 3, target.z + 4);
                        CameraManager._animatePosition(position, target);
                    }
                });
                menu.appendChild(focusItem);

                const divider = document.createElement('div');
                divider.className = 'context-menu-divider';
                menu.appendChild(divider);

                // Delete
                const delItem = document.createElement('div');
                delItem.className = 'context-menu-item danger';
                delItem.innerHTML = `<i data-lucide="trash-2" style="width: 12px; height: 12px;"></i> Delete`;
                delItem.addEventListener('click', () => {
                    const placement = state.workspaceSettings.productPlacements.find(p => p.id === entityId);
                    if (placement && window.HistoryService) {
                        HistoryService.execute(new DeleteProductCommand(placement));
                    }
                });
                menu.appendChild(delItem);

                if (window.lucide) lucide.createIcons();
                return;
            }

            // First, select the entity
            StateStore.setState({ selection: { selectedEntityId: entityId, selectedEntityIds: [entityId] } });
            window.EventBus.publish('selection:changed', entityId);

            const isZone = (StateStore.getState().zones || []).some(z => z.id === entityId);
            const entName = this._getObjectName(entityId);

            // Item actions
            const focusItem = document.createElement('div');
            focusItem.className = 'context-menu-item';
            focusItem.innerHTML = `<i data-lucide="eye" style="width: 12px; height: 12px;"></i> Focus View`;
            focusItem.addEventListener('click', () => {
                this.selectAndFocusObject(entityId);
            });
            menu.appendChild(focusItem);

            const renameItem = document.createElement('div');
            renameItem.className = 'context-menu-item';
            renameItem.innerHTML = `<i data-lucide="edit-3" style="width: 12px; height: 12px;"></i> Rename`;
            renameItem.addEventListener('click', () => {
                this.renameObjectPrompt(entityId, entName);
            });
            menu.appendChild(renameItem);

            if (!isZone) {
                const dupItem = document.createElement('div');
                dupItem.className = 'context-menu-item';
                dupItem.innerHTML = `<i data-lucide="copy" style="width: 12px; height: 12px;"></i> Duplicate`;
                dupItem.addEventListener('click', () => {
                    this.duplicateSelectedFromUI();
                });
                menu.appendChild(dupItem);

                const rotItem = document.createElement('div');
                rotItem.className = 'context-menu-item';
                rotItem.innerHTML = `<i data-lucide="rotate-cw" style="width: 12px; height: 12px;"></i> Rotate 90°`;
                rotItem.addEventListener('click', () => {
                    this.rotateSelectedFromUI();
                });
                menu.appendChild(rotItem);
            }

            const divider = document.createElement('div');
            divider.className = 'context-menu-divider';
            menu.appendChild(divider);

            const delItem = document.createElement('div');
            delItem.className = 'context-menu-item danger';
            delItem.innerHTML = `<i data-lucide="trash-2" style="width: 12px; height: 12px;"></i> Delete`;
            delItem.addEventListener('click', () => {
                this.deleteObjectPrompt(entityId);
            });
            menu.appendChild(delItem);
        }
        // NOTE: right-click on empty ground no longer shows "Add Rack / Storage Area /
        // Gate" shortcuts — those actions live in the top bar (+ Add Rack / Shelf / Area / Gate).

        lucide.createIcons({
            attrs: {
                style: 'width: 12px; height: 12px;'
            }
        });

        // Close on next click anywhere
        const closeMenu = () => {
            menu.style.display = 'none';
            document.removeEventListener('click', closeMenu);
        };
        setTimeout(() => document.addEventListener('click', closeMenu), 60);
    }

     initWES() {
         Logger.info('[AppController] Initializing WES features...');

         // Workspace tabs toggles
         const showTab = (tabName) => {
             const plannerPanel = document.getElementById('zone-planner-panel');
             const wesPanel = document.getElementById('wes-panel');

             if (tabName === 'space') {
                 if (plannerPanel) plannerPanel.style.display = 'flex';
                 if (wesPanel) wesPanel.style.display = 'none';
             } else {
                 if (plannerPanel) plannerPanel.style.display = 'none';
                 if (wesPanel) wesPanel.style.display = 'flex';
                 this.loadWESInventory();
             }
         };

         document.getElementById('tab-space-planner')?.addEventListener('click', () => showTab('space'));
         document.getElementById('tab-wes')?.addEventListener('click', () => showTab('wes'));
         document.getElementById('tab-space-planner-wes')?.addEventListener('click', () => showTab('space'));
         document.getElementById('tab-wes-wes')?.addEventListener('click', () => showTab('wes'));

         // Sub-tabs switcher
         const subtabs = ['inventory', 'receiving', 'picking', 'replenishment', 'fleet', 'timeline', 'iot', 'ai'];
         subtabs.forEach(st => {
             document.getElementById(`subtab-${st}`)?.addEventListener('click', (e) => {
                 subtabs.forEach(t => {
                     document.getElementById(`subtab-${t}`)?.classList.remove('active');
                     const workspace = document.getElementById(`wes-workspace-${t}`);
                     if (workspace) workspace.style.display = 'none';
                 });
                 e.target.classList.add('active');
                 const activeWorkspace = document.getElementById(`wes-workspace-${st}`);
                 if (activeWorkspace) activeWorkspace.style.display = 'block';
             });
         });

         // Simulation Clock Controls
         document.getElementById('wes-clock-play-btn')?.addEventListener('click', () => {
             window.SimulationClock.resume();
         });
         document.getElementById('wes-clock-pause-btn')?.addEventListener('click', () => {
             window.SimulationClock.pause();
         });
         document.getElementById('wes-clock-speed-select')?.addEventListener('change', (e) => {
             window.SimulationClock.setSpeed(parseInt(e.target.value));
         });

         // Digital Heatmap Select
         document.getElementById('wes-heatmap-select')?.addEventListener('change', (e) => {
             const type = e.target.value;
             StateStore.setState({ heatmapType: type });
             SceneBuilder.rebuildScene();
         });

         // Change lifecycle state transitions
         document.getElementById('wes-apply-state-btn')?.addEventListener('click', async () => {
             if (!this.selectedInventoryItem) return;
             const targetState = document.getElementById('wes-state-select').value;
             if (!targetState) return;

             const success = await window.InventoryLifecycleEngine.transition(this.selectedInventoryItem, targetState);
             if (success) {
                 alert(`Successfully transitioned to "${targetState}"`);
                 await this.loadWESInventory();
                 window.EventBus.publish('selection:changed', this.selectedInventoryItem.entity_slot_id);
             } else {
                 alert('State transition failed: violation of lifecycle flow rule.');
             }
         });

         // Run Put-away Optimizer
         document.getElementById('wes-run-putaway-btn')?.addEventListener('click', () => {
             const sku = document.getElementById('wes-receiving-product').value;
             const qty = parseInt(document.getElementById('wes-receiving-qty').value) || 1;
             
             const state = StateStore.getState();
             const product = (state.products || []).find(p => p.sku === sku);
             if (!product) {
                 alert('Invalid product SKU selected.');
                 return;
             }

             const allEntities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
             const slots = allEntities.filter(e => e.type === 'slot');
             const emptySlots = slots.filter(s => {
                 const hasInv = (state.inventory || []).some(il => il.entity_slot_id === s.id);
                 const hasRes = (state.reservations || []).some(r => r.slot_id === s.id);
                 return !hasInv && !hasRes;
             });

             if (emptySlots.length === 0) {
                 alert('No empty slots available in the warehouse!');
                 return;
             }

             const optimized = window.PutawayOptimizationEngine.optimizePutaway(emptySlots, product, allEntities, state.zones || []);
             if (optimized.length > 0) {
                 const best = optimized[0];
                 const recPanel = document.getElementById('wes-putaway-recommendation');
                 if (recPanel) recPanel.style.display = 'block';

                 document.getElementById('wes-rec-slot-code').textContent = best.slot.metadata.name;
                 document.getElementById('wes-rec-path').textContent = `Move to Rack ${best.slot.id.split('-')[0]}, Score: ${best.score.toFixed(0)}/100`;

                 const parentShelf = allEntities.find(e => e.id === best.slot.parent_id);
                 const parentRack = parentShelf ? allEntities.find(e => e.id === parentShelf.parent_id) : null;
                 const zoneId = parentRack?.rack_properties?.zone_id;
                 const zone = (state.zones || []).find(z => z.id === zoneId);

                 const policyCheck = window.InventoryPolicyEngine.evaluateStoragePolicy(product, best.slot, zone, state.zones || []);
                 const policyText = document.getElementById('wes-rec-policy');
                 if (policyText) {
                     policyText.textContent = policyCheck.complies ? 'Compliant' : policyCheck.reason;
                     policyText.style.color = policyCheck.complies ? 'var(--success)' : 'var(--error)';
                 }

                 this.currentPutawayRecommendation = {
                     slot: best.slot,
                     product: product,
                     qty: qty,
                     batch: document.getElementById('wes-receiving-batch').value || 'BATCH-' + Math.random().toString(36).substring(2, 5).toUpperCase(),
                     expiry: document.getElementById('wes-receiving-expiry').value || null
                 };

                 StateStore.setState({ selection: { selectedEntityId: best.slot.id } });
                 window.EventBus.publish('selection:changed', best.slot.id);
             }
         });

         // Accept Put-away Clicked
         document.getElementById('wes-accept-putaway-btn')?.addEventListener('click', async () => {
             const rec = this.currentPutawayRecommendation;
             if (!rec) return;

             try {
                 if (window.InventoryValidationEngine) {
                     const state = StateStore.getState();
                     const validation = window.InventoryValidationEngine.validateCapacity(rec.slot, rec.product, rec.qty, state.inventory || []);
                     if (!validation.valid) {
                         alert('Cannot put-away: ' + validation.reason);
                         return;
                     }
                 }

                 const state = StateStore.getState();
                 const taskId = 'TSK-' + Math.random().toString(36).substring(2, 7).toUpperCase();
                 const slotPos = rec.slot.transform.position;

                 const startX = 10.0;
                 const startZ = 0.5;

                 const tasksList = [{
                     id: taskId,
                     task_type: 'Put-away',
                     priority: 'High',
                     start_x: startX,
                     start_z: startZ,
                     end_x: slotPos.x,
                     end_z: slotPos.z,
                     inventory_id: null
                 }];

                 const vehicle = window.TaskSchedulerEngine.findBestVehicle(tasksList[0], state.vehicles || [], window.ResourceManager);
                 const worker = window.TaskSchedulerEngine.findBestWorker(tasksList[0], state.workers || [], window.ResourceManager);

                 if (vehicle && worker) {
                     tasksList[0].assigned_vehicle = vehicle.id;
                     tasksList[0].assigned_worker = worker.id;
                 }

                 const mission = await window.MissionEngine.launchMission('Inbound Put-away', 'High', tasksList, this.warehouseId || 1);
                 
                 if (mission) {
                     const route = window.VehicleRoutingEngine.calculateRoute({ x: startX, z: startZ }, { x: slotPos.x, z: slotPos.z }, state.zones || []);
                     
                     if (vehicle) window.ResourceManager.allocateResource(vehicle.id, 'vehicle', `Put-away to Slot ${rec.slot.metadata.name}`);
                     if (worker) window.ResourceManager.allocateResource(worker.id, 'worker', `Put-away to Slot ${rec.slot.metadata.name}`);

                     if (vehicle) {
                         window.MovementSimulationEngine.assignRoute(vehicle.id, route, 'vehicle', {
                             id: taskId,
                             mission_id: mission.id,
                             task_type: 'Put-away'
                         });
                         vehicle.status = 'Busy';
                     }
                     if (worker) {
                         window.MovementSimulationEngine.assignRoute(worker.id, route, 'worker');
                         worker.status = 'Busy';
                     }

                     const payload = {
                         movement_type: 'Put-away',
                         product_id: rec.product.sku,
                         to_slot: rec.slot.id,
                         quantity: rec.qty,
                         batch_number: rec.batch,
                         expiry_date: rec.expiry,
                         warehouse_id: this.warehouseId || 1,
                         performed_by: 'Operator'
                     };
                     await fetch('api.php/v1/inventory-movements', {
                         method: 'POST',
                         headers: { 'Content-Type': 'application/json' },
                         body: JSON.stringify(payload)
                     });

                     alert(`Mission launched! Forklift ${vehicle?.vehicle_code || 'assigned'} and Worker ${worker?.employee_id || 'assigned'} are executing the put-away.`);
                     const recPanel = document.getElementById('wes-putaway-recommendation');
                     if (recPanel) recPanel.style.display = 'none';
                     await this.loadWESInventory();
                 } else {
                     alert('Could not dispatch mission: no resources or database queue failure.');
                 }
             } catch (err) {
                 Logger.error('Put-away execution error:', err);
             }
         });

         // Override Put-away Clicked
         document.getElementById('wes-override-putaway-btn')?.addEventListener('click', () => {
             alert('Optimizer bypassed. Please click on any slot on the grid, and enter manual inventory placement details.');
             const recPanel = document.getElementById('wes-putaway-recommendation');
             if (recPanel) recPanel.style.display = 'none';
         });

         // Generate Pick Route Clicked
         document.getElementById('wes-generate-pick-route-btn')?.addEventListener('click', () => {
             const orderVal = document.getElementById('wes-picking-order-select').value;
             if (!orderVal) {
                 alert('Please choose an order to pick.');
                 return;
             }

             const state = StateStore.getState();
             const inventory = state.inventory || [];
             const routeSteps = [];
             const routePoints = [];

             routePoints.push({ x: 0, z: 0 });

             let itemsToPick = [];
             if (orderVal === 'order1') {
                 itemsToPick = [
                     { sku: 'SKU-1002', qty: 2 },
                     { sku: 'SKU-1001', qty: 1 }
                 ];
             } else if (orderVal === 'order2') {
                 itemsToPick = [
                     { sku: 'SKU-1003', qty: 1 }
                 ];
             } else if (orderVal === 'order3') {
                 itemsToPick = [
                     { sku: 'SKU-1004', qty: 1 }
                 ];
             }

             for (const item of itemsToPick) {
                 const availableStock = inventory.filter(il => il.product_id === item.sku && il.status === 'Available');
                 let remainingToPick = item.qty;

                 for (const stock of availableStock) {
                     if (remainingToPick <= 0) break;
                     const pickQty = Math.min(remainingToPick, parseInt(stock.quantity));
                     remainingToPick -= pickQty;

                     const slotEntity = ObjectRegistry.get(stock.entity_slot_id);
                     if (slotEntity) {
                         const pos = slotEntity.transform.position;
                         routePoints.push({ x: pos.x, z: pos.z });
                         routeSteps.push({
                             slotId: slotEntity.id,
                             code: slotEntity.metadata.name,
                             sku: item.sku,
                             qty: pickQty,
                             batchId: stock.batch_id
                         });
                     }
                 }
                 if (remainingToPick > 0) {
                     alert(`Shortage Alert: Cannot fulfill order fully. Missing ${remainingToPick} units of SKU: ${item.sku}.`);
                 }
             }

             routePoints.push({ x: 0, z: 0 });

             if (routeSteps.length === 0) {
                 alert('No available compliant stock found for this order.');
                 return;
             }

             StateStore.setState({ pickingRoute: routePoints });
             SceneBuilder.rebuildScene();

             const routePanel = document.getElementById('wes-picking-route-panel');
             if (routePanel) routePanel.style.display = 'block';
             const stepsDiv = document.getElementById('wes-picking-route-steps');
             if (stepsDiv) {
                 stepsDiv.innerHTML = routeSteps.map((step, index) => 
                     `<div style="margin-bottom: 6px;">${index+1}. Pick ${step.qty}x ${step.sku} from Slot <b>${step.code}</b></div>`
                 ).join('');
             }

             this.currentPickingSession = routeSteps;
         });

         // Confirm Pick Clicked
         document.getElementById('wes-execute-pick-btn')?.addEventListener('click', async () => {
             const session = this.currentPickingSession;
             if (!session) return;

             try {
                 const state = StateStore.getState();
                 const taskId = 'TSK-' + Math.random().toString(36).substring(2, 7).toUpperCase();

                 for (const step of session) {
                     const slotEntity = ObjectRegistry.get(step.slotId);
                     const slotPos = slotEntity ? slotEntity.transform.position : { x: 10.0, z: 5.0 };

                     const tasksList = [{
                         id: taskId,
                         task_type: 'Picking',
                         priority: 'Normal',
                         start_x: slotPos.x,
                         start_z: slotPos.z,
                         end_x: 0.0,
                         end_z: 0.0,
                         inventory_id: step.batchId
                     }];

                     const vehicle = window.TaskSchedulerEngine.findBestVehicle(tasksList[0], state.vehicles || [], window.ResourceManager);
                     const worker = window.TaskSchedulerEngine.findBestWorker(tasksList[0], state.workers || [], window.ResourceManager);

                     const mission = await window.MissionEngine.launchMission('Outbound Picking', 'Normal', tasksList, this.warehouseId || 1);
                     if (mission) {
                         const route = window.VehicleRoutingEngine.calculateRoute({ x: slotPos.x, z: slotPos.z }, { x: 0.0, z: 0.0 }, state.zones || []);
                         
                         if (vehicle) window.ResourceManager.allocateResource(vehicle.id, 'vehicle', `Picking from Slot ${step.code}`);
                         if (worker) window.ResourceManager.allocateResource(worker.id, 'worker', `Picking from Slot ${step.code}`);

                         if (vehicle) {
                             window.MovementSimulationEngine.assignRoute(vehicle.id, route, 'vehicle', {
                                 id: taskId,
                                 mission_id: mission.id,
                                 task_type: 'Picking'
                             });
                             vehicle.status = 'Busy';
                         }
                         if (worker) {
                             window.MovementSimulationEngine.assignRoute(worker.id, route, 'worker');
                             worker.status = 'Busy';
                         }
                     }

                     const payload = {
                         movement_type: 'Picking',
                         product_id: step.sku,
                         from_slot: step.slotId,
                         quantity: step.qty,
                         batch_id: step.batchId,
                         warehouse_id: this.warehouseId || 1,
                         performed_by: 'Picking operator'
                     };
                     await fetch('api.php/v1/inventory-movements', {
                         method: 'POST',
                         headers: { 'Content-Type': 'application/json' },
                         body: JSON.stringify(payload)
                     });
                 }

                 alert('Picking mission launched successfully! Forklifts moving to pick inventory.');
                 const routePanel = document.getElementById('wes-picking-route-panel');
                 if (routePanel) routePanel.style.display = 'none';
                 StateStore.setState({ pickingRoute: null });
                 await this.loadWESInventory();
             } catch (err) {
                 Logger.error('Pick execution failed:', err);
             }
         });

         // Scan Replenishment Levels Clicked
         document.getElementById('wes-run-replenish-scan-btn')?.addEventListener('click', () => {
             const state = StateStore.getState();
             const inventory = state.inventory || [];
             const rules = state.replenishmentRules || [];
             const allEntities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
             const slots = allEntities.filter(e => e.type === 'slot');

             const suggestions = window.ReplenishmentEngine.suggestReplenishments(inventory, rules, slots, allEntities);
             const panel = document.getElementById('wes-replenish-panel');
             if (panel) panel.style.display = 'block';

             const listDiv = document.getElementById('wes-replenish-list');
             if (listDiv) {
                 if (suggestions.length === 0) {
                     listDiv.innerHTML = '<div style="color: var(--success);">All picking locations have optimal inventory levels.</div>';
                     const execBtn = document.getElementById('wes-execute-replenish-btn');
                     if (execBtn) execBtn.style.display = 'none';
                     this.pendingReplenishments = [];
                 } else {
                     listDiv.innerHTML = suggestions.map((s, idx) => {
                         const fromSlot = allEntities.find(e => e.id === s.from_slot)?.metadata?.name || s.from_slot;
                         const toSlot = allEntities.find(e => e.id === s.to_slot)?.metadata?.name || s.to_slot;
                         return `<div style="margin-bottom: 6px;">${idx+1}. Transfer ${s.quantity}x ${s.product_id} from Bulk Slot <b>${fromSlot}</b> to Storage Pick Slot <b>${toSlot}</b></div>`;
                     }).join('');
                     const execBtn = document.getElementById('wes-execute-replenish-btn');
                     if (execBtn) execBtn.style.display = 'block';
                     this.pendingReplenishments = suggestions;

                     StateStore.setState({ replenishmentSuggestions: suggestions });
                     SceneBuilder.rebuildScene();
                 }
             }
         });

         // Execute Replenishment Clicked
         document.getElementById('wes-execute-replenish-btn')?.addEventListener('click', async () => {
             const relocs = this.pendingReplenishments;
             if (!relocs || relocs.length === 0) return;

             try {
                 const state = StateStore.getState();
                 const taskId = 'TSK-' + Math.random().toString(36).substring(2, 7).toUpperCase();

                 for (const s of relocs) {
                     const fromSlotEntity = ObjectRegistry.get(s.from_slot);
                     const toSlotEntity = ObjectRegistry.get(s.to_slot);

                     if (fromSlotEntity && toSlotEntity) {
                         const fPos = fromSlotEntity.transform.position;
                         const tPos = toSlotEntity.transform.position;

                         const tasksList = [{
                             id: taskId,
                             task_type: 'Relocation',
                             priority: 'Normal',
                             start_x: fPos.x,
                             start_z: fPos.z,
                             end_x: tPos.x,
                             end_z: tPos.z,
                             inventory_id: s.batch_id
                         }];

                         const vehicle = window.TaskSchedulerEngine.findBestVehicle(tasksList[0], state.vehicles || [], window.ResourceManager);
                         const worker = window.TaskSchedulerEngine.findBestWorker(tasksList[0], state.workers || [], window.ResourceManager);

                         const mission = await window.MissionEngine.launchMission('Replenishment Relocation', 'Normal', tasksList, this.warehouseId || 1);
                         if (mission) {
                             const route = window.VehicleRoutingEngine.calculateRoute({ x: fPos.x, z: fPos.z }, { x: tPos.x, z: tPos.z }, state.zones || []);
                             
                             if (vehicle) window.ResourceManager.allocateResource(vehicle.id, 'vehicle', `Replenish slot ${toSlotEntity.metadata.name}`);
                             if (worker) window.ResourceManager.allocateResource(worker.id, 'worker', `Replenish slot ${toSlotEntity.metadata.name}`);

                             if (vehicle) {
                                 window.MovementSimulationEngine.assignRoute(vehicle.id, route, 'vehicle', {
                                     id: taskId,
                                     mission_id: mission.id,
                                     task_type: 'Relocation'
                                 });
                                 vehicle.status = 'Busy';
                             }
                             if (worker) {
                                 window.MovementSimulationEngine.assignRoute(worker.id, route, 'worker');
                                 worker.status = 'Busy';
                             }
                         }
                     }

                     const payload = {
                         movement_type: 'Relocation',
                         product_id: s.product_id,
                         from_slot: s.from_slot,
                         to_slot: s.to_slot,
                         quantity: s.quantity,
                         batch_id: s.batch_id,
                         warehouse_id: this.warehouseId || 1,
                         performed_by: 'Replenishment operator'
                     };
                     await fetch('api.php/v1/inventory-movements', {
                         method: 'POST',
                         headers: { 'Content-Type': 'application/json' },
                         body: JSON.stringify(payload)
                     });
                 }

                 alert('Replenishment relocation mission dispatched to floor AGVs.');
                 const panel = document.getElementById('wes-replenish-panel');
                 if (panel) panel.style.display = 'none';
                 StateStore.setState({ replenishmentSuggestions: [] });
                 await this.loadWESInventory();
             } catch (err) {
                 Logger.error('Replenishment execution error:', err);
             }
         });

         // Start Simulation tick clock loop
         this.startSimulationLoop();

         // Initialize Phase 6 IoT Features
         this.initIoT();

         // Initialize Phase 7 AI Features
         this.initAI();
     }

     startSimulationLoop() {
         const runLoop = () => {
             const clock = window.SimulationClock;
             if (clock && !clock.isPaused) {
                 const state = StateStore.getState();
                 clock.tick(state);

                 if (window.MovementSimulationEngine) {
                     window.MovementSimulationEngine.simulateStep(state, clock.speed);
                 }

                 if (state.vehicles && window.ChargingEngine) {
                     state.vehicles.forEach(v => {
                         const isMoving = window.MovementSimulationEngine.activeRoutes.has(v.id);
                         window.ChargingEngine.decayBattery(v, isMoving);
                     });
                 }

                 // Charging station dispatch: route low-battery vehicles to the nearest free station
                 if (state.vehicles && state.chargingStations && window.ChargingEngine && window.VehicleRoutingEngine) {
                     state.vehicles.forEach(v => {
                         // Finished charging -> release the station
                         if (v.chargingAt && v.status === 'Available' && parseInt(v.battery_level) >= 100) {
                             const st = state.chargingStations.find(s => s.station_id === v.chargingAt);
                             if (st) st.status = 'Available';
                             delete v.chargingAt;
                         }

                         // Low battery + idle -> dispatch to a station
                         if (v.status === 'ChargingNeeded' && !window.MovementSimulationEngine.activeRoutes.has(v.id)) {
                             const station = window.ChargingEngine.findChargingStation(v, state.chargingStations);
                             if (station) {
                                 station.status = 'In Use';
                                 v.chargingAt = station.station_id;
                                 const route = window.VehicleRoutingEngine.calculateRoute(
                                     { x: v.current_x, z: v.current_z },
                                     { x: station.location_x, z: station.location_z },
                                     state.zones || []
                                 );
                                 window.MovementSimulationEngine.assignRoute(v.id, route, 'vehicle');
                                 v.status = 'Moving to Charge';
                             }
                         } else if (v.chargingAt && !window.MovementSimulationEngine.activeRoutes.has(v.id) && v.status !== 'Charging' && v.status !== 'Available') {
                             // Already at the station -> begin charging
                             const st = state.chargingStations.find(s => s.station_id === v.chargingAt);
                             const atStation = st && Math.abs(parseFloat(v.current_x) - st.location_x) < 0.6 && Math.abs(parseFloat(v.current_z) - st.location_z) < 0.6;
                             if (atStation) v.status = 'Charging';
                         }
                     });
                 }

                 // Traffic prediction: forecast upcoming route intersections
                 if (window.TrafficPredictionEngine && window.MovementSimulationEngine) {
                     const routeMap = {};
                     for (const [rid, session] of window.MovementSimulationEngine.activeRoutes.entries()) {
                         routeMap[rid] = session.route;
                     }
                     window.TrafficPredictionEngine.predictedCongestion = window.TrafficPredictionEngine.predictCongestion(routeMap);
                 }

                 if (state.vehicles && window.TrafficControlEngine) {
                     window.TrafficControlEngine.evaluateTraffic(state.vehicles, state.zones || []);
                 }

                 // Persist fleet state to DB periodically (throttled)
                 this._fleetPersistTick = ((this._fleetPersistTick || 0) + 1) % 15;
                 if (this._fleetPersistTick === 0 && state.vehicles && state.vehicles.length) {
                     state.vehicles.forEach(v => {
                         if (!v.id) return;
                         fetch('api.php/v1/fleet/vehicles', {
                             method: 'POST',
                             headers: { 'Content-Type': 'application/json' },
                             body: JSON.stringify({
                                 id: v.id,
                                 status: v.status,
                                 battery_level: parseInt(v.battery_level || 0),
                                 current_x: parseFloat(v.current_x || 0),
                                 current_z: parseFloat(v.current_z || 0)
                             })
                         }).catch(() => {});
                     });
                 }

                 SceneBuilder.rebuildScene();
                 this.updateFleetAndTimelineUI(state);
             }
             setTimeout(runLoop, 1000 / (window.SimulationClock?.speed || 1));
         };
         runLoop();
     }

     updateFleetAndTimelineUI(state) {
         const fleetDiv = document.getElementById('wes-fleet-list');
         if (fleetDiv && state.vehicles) {
             fleetDiv.innerHTML = state.vehicles.map(v => `
                 <div style="margin-bottom: 6px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); padding-bottom: 4px;">
                     <b>${v.vehicle_code}</b> (${v.vehicle_type})<br>
                     Status: <span style="color: ${v.status === 'Available' ? 'var(--success)' : 'var(--warning)'}">${v.status}</span> | Batt: ${v.battery_level}%<br>
                     Pos: (${parseFloat(v.current_x).toFixed(1)}, ${parseFloat(v.current_z).toFixed(1)})
                 </div>
             `).join('');
         }

         const wfDiv = document.getElementById('wes-workforce-list');
         if (wfDiv && state.workers) {
             wfDiv.innerHTML = state.workers.map(w => `
                 <div style="margin-bottom: 6px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); padding-bottom: 4px;">
                     <b>${w.id}</b> - ${w.role}<br>
                     Status: <span style="color: ${w.status === 'Available' ? 'var(--success)' : 'var(--warning)'}">${w.status}</span> | Zone: ${w.current_zone || 'None'}
                 </div>
             `).join('');
         }

         const timelineDiv = document.getElementById('wes-timeline-list');
         if (timelineDiv && window.OperationsOrchestrator?.timeline) {
             timelineDiv.innerHTML = window.OperationsOrchestrator.timeline.slice().reverse().map(ev => `
                 <div style="margin-bottom: 6px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); padding-bottom: 4px; font-size: 10px;">
                     <span style="color: var(--accent-color); font-weight: bold;">[${ev.event}]</span> ${ev.entity}<br>
                     <span style="color: #64748b; font-size: 9px;">${new Date(ev.timestamp).toLocaleTimeString()}</span>
                 </div>
             `).join('');
         }
     }

     async loadWESInventory() {
         if (!this.warehouseId) return;

         try {
             const [prodRes, locRes, resRes, rulesRes, movementsRes, fleetVehiclesRes, fleetWorkersRes, fleetDocksRes, fleetScheduleRes, fleetEquipmentRes, fleetTimelineRes, fleetChargingRes, fleetMissionsRes] = await Promise.all([
                 fetch('api.php/v1/products').then(r => r.json()),
                 fetch('api.php/v1/inventory-locations').then(r => r.json()),
                 fetch('api.php/v1/inventory-reservations').then(r => r.json()),
                 fetch('api.php/v1/replenishment-rules').then(r => r.json()),
                 fetch('api.php/v1/inventory-movements').then(r => r.json()),
                 fetch(`api.php/v1/fleet/vehicles?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/workers?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/docks?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/truck-appointments?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/equipment?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/timeline?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/charging-stations?warehouse_id=${this.warehouseId}`).then(r => r.json()),
                 fetch(`api.php/v1/fleet/missions?warehouse_id=${this.warehouseId}`).then(r => r.json())
             ]);

             const products = prodRes.status === 'success' ? prodRes.data : [];
             const locations = locRes.status === 'success' ? locRes.data : [];
             const reservations = resRes.status === 'success' ? resRes.data : [];
             const rules = rulesRes.status === 'success' ? rulesRes.data : [];
             const movements = movementsRes.status === 'success' ? movementsRes.data : [];
             
             const vehicles = fleetVehiclesRes.status === 'success' ? fleetVehiclesRes.data : [];
             const workers = fleetWorkersRes.status === 'success' ? fleetWorkersRes.data : [];
             const docks = fleetDocksRes.status === 'success' ? fleetDocksRes.data : [];
             const appointments = fleetScheduleRes.status === 'success' ? fleetScheduleRes.data : [];
             const equipment = fleetEquipmentRes.status === 'success' ? fleetEquipmentRes.data : [];
             const timeline = fleetTimelineRes.status === 'success' ? fleetTimelineRes.data : [];
             const chargingStations = fleetChargingRes.status === 'success' ? fleetChargingRes.data : [];
             const missions = fleetMissionsRes.status === 'success' ? fleetMissionsRes.data : [];

             if (window.ReservationEngine) {
                 window.ReservationEngine.setReservations(reservations);
             }
             if (window.MissionEngine) {
                 window.MissionEngine.setMissions(missions);
             }
             if (window.EquipmentManagementEngine) {
                 window.EquipmentManagementEngine.setAssets(equipment);
             }
             if (window.OperationsOrchestrator) {
                 window.OperationsOrchestrator.setTimeline(timeline);
             }

             // Merge database products into workspaceSettings.productLibrary
             const state = StateStore.getState();
             const lib = state.workspaceSettings.productLibrary || [];
             products.forEach(p => {
                 if (!lib.some(item => item.sku === p.sku)) {
                     lib.push({
                         sku: p.sku,
                         name: p.name,
                         category: 'Cartons',
                         color: '#eab308',
                         width: 0.8,
                         height: 0.8,
                         depth: 0.8,
                         shape_3d: 'box'
                     });
                 }
             });

             StateStore.setState({
                 products,
                 inventory: locations,
                 reservations,
                 replenishmentRules: rules,
                 movements,
                 vehicles,
                 workers,
                 docks,
                 appointments,
                 equipment,
                 chargingStations,
                 missions,
                 workspaceSettings: {
                     productLibrary: lib
                 }
             });

             this.syncWESInventoryState();

             const slots = window.LayoutEngine ? window.LayoutEngine.getEntities().filter(e => e.type === 'slot') : [];
             const stats = window.InventoryStatisticsEngine.calculate(locations, slots);

             const kpiOcc = document.getElementById('wes-kpi-occupancy');
             const kpiQty = document.getElementById('wes-kpi-qty');
             const kpiDen = document.getElementById('wes-kpi-density');
             const kpiCub = document.getElementById('wes-kpi-cube');

             if (kpiOcc) kpiOcc.textContent = `${stats.occupancyPercent.toFixed(1)}%`;
             if (kpiQty) kpiQty.textContent = `${stats.totalQuantity} units`;
             if (kpiDen) kpiDen.textContent = stats.density.toFixed(2);
             if (kpiCub) kpiCub.textContent = `${stats.cubeUtilizationPercent.toFixed(1)}%`;

             const prodSelect = document.getElementById('wes-receiving-product');
             if (prodSelect) {
                 prodSelect.innerHTML = products.map(p => `<option value="${p.sku}">${p.sku} - ${p.name}</option>`).join('');
             }

             SceneBuilder.rebuildScene();

             // Refresh live HUD once stock has been loaded and scene rebuilt
             if (window.SceneBuilder && typeof window.SceneBuilder.updateWarehouseStatsHUD === 'function') {
                 window.SceneBuilder.updateWarehouseStatsHUD();
             }
         } catch (err) {
             Logger.error('Failed to load WES inventory details:', err);
         }
     }

     initIoT() {
         Logger.info('[AppController] Initializing IoT Telemetry Engine UI...');

         if (window.TimeSynchronizationEngine) {
             window.TimeSynchronizationEngine.syncWithServer();
         }
         if (window.TelemetryRulesEngine) {
             window.TelemetryRulesEngine.loadRules();
         }
         if (window.SynchronizationEngine) {
             window.SynchronizationEngine.start(2500);
         }

         const simBtn = document.getElementById('iot-sim-toggle-btn');
         simBtn?.addEventListener('click', () => {
             if (window.DeviceSimulatorEngine) {
                 if (window.DeviceSimulatorEngine.isRunning) {
                     window.DeviceSimulatorEngine.stop();
                     simBtn.textContent = 'Start Simulator';
                     simBtn.classList.remove('btn-secondary');
                     simBtn.classList.add('btn-primary');
                 } else {
                     window.DeviceSimulatorEngine.start();
                     simBtn.textContent = 'Stop Simulator';
                     simBtn.classList.remove('btn-primary');
                     simBtn.classList.add('btn-secondary');
                 }
             }
         });

         const tempMult = document.getElementById('iot-temp-mult');
         tempMult?.addEventListener('change', (e) => {
             if (window.DeviceSimulatorEngine) {
                 window.DeviceSimulatorEngine.tempMultiplier = parseFloat(e.target.value) || 1.0;
             }
         });

         const loadReplayBtn = document.getElementById('iot-replay-load-btn');
         const playReplayBtn = document.getElementById('iot-replay-play-btn');
         const stopReplayBtn = document.getElementById('iot-replay-stop-btn');
         const slider = document.getElementById('iot-replay-slider');
         const timeDisplay = document.getElementById('iot-replay-time-display');

         loadReplayBtn?.addEventListener('click', async () => {
             if (window.TelemetryReplayEngine) {
                 const end = new Date();
                 const start = new Date(end.getTime() - 3600 * 1000);
                 const fmt = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
                 
                 loadReplayBtn.textContent = 'Loading...';
                 const success = await window.TelemetryReplayEngine.loadReplayData(fmt(start), fmt(end));
                 loadReplayBtn.textContent = 'Load Logs';
                 
                 if (success && window.TelemetryReplayEngine.records.length > 0) {
                     playReplayBtn.disabled = false;
                     stopReplayBtn.disabled = false;
                     slider.disabled = false;
                     slider.max = window.TelemetryReplayEngine.records.length - 1;
                     slider.value = 0;
                     alert(`Loaded ${window.TelemetryReplayEngine.records.length} historical logs!`);
                 } else {
                     alert('No historical telemetry logs found. Run the simulator for a few seconds to populate some records first!');
                 }
             }
         });

         playReplayBtn?.addEventListener('click', () => {
             if (window.TelemetryReplayEngine) {
                 if (window.TelemetryReplayEngine.isPlaying) {
                     window.TelemetryReplayEngine.pause();
                     playReplayBtn.textContent = 'Play';
                 } else {
                     window.TelemetryReplayEngine.play();
                     playReplayBtn.textContent = 'Pause';
                     if (simBtn) {
                         simBtn.textContent = 'Start Simulator';
                         simBtn.classList.remove('btn-secondary');
                         simBtn.classList.add('btn-primary');
                     }
                 }
             }
         });

         stopReplayBtn?.addEventListener('click', () => {
             if (window.TelemetryReplayEngine) {
                 window.TelemetryReplayEngine.stop();
                 playReplayBtn.textContent = 'Play';
                 slider.value = 0;
                 timeDisplay.textContent = '00:00';
             }
         });

         slider?.addEventListener('input', (e) => {
             if (window.TelemetryReplayEngine) {
                 window.TelemetryReplayEngine.seek(parseInt(e.target.value));
             }
         });

         if (window.EventBus) {
             EventBus.subscribe('replay:tick', (data) => {
                 if (slider) slider.value = data.index;
                 if (timeDisplay) timeDisplay.textContent = data.timestamp.split(' ')[1].slice(0, 5);
             });

             EventBus.subscribe('alarms:list:updated', (alarms) => {
                 this.renderAlarmsList(alarms);
                 const badge = document.getElementById('iot-kpi-alerts');
                 if (badge) {
                     badge.textContent = alarms.length;
                     badge.style.color = alarms.length > 0 ? 'var(--danger)' : 'var(--success)';
                 }
             });

             EventBus.subscribe('telemetry:tick', () => {
                 this.renderDevicesList();
                 this.updateIoTKPIs();
             });
             EventBus.subscribe('iot:registry:loaded', () => {
                 this.renderDevicesList();
                 this.updateIoTKPIs();
             });
         }
     }

     renderDevicesList() {
         const list = document.getElementById('iot-device-tree-list');
         if (!list || !window.DeviceRegistryService) return;

         const devices = window.DeviceRegistryService.getAllDevices();
         list.innerHTML = '';

         if (devices.length === 0) {
             list.innerHTML = '<div style="font-size: 10px; color: var(--text-muted);">No devices connected.</div>';
             return;
         }

         devices.forEach(dev => {
             const row = document.createElement('div');
             row.className = 'layer-item';
             row.style.padding = '4px 6px';
             row.style.cursor = 'pointer';
             row.style.borderBottom = '1px solid rgba(255,255,255,0.03)';

             const activeAlarms = (window.AlarmEscalationEngine && window.AlarmEscalationEngine.getActiveAlarms()) || [];
             const isAlarmed = activeAlarms.some(a => a.category === dev.device_code && a.status === 'Active');
             const statusColor = isAlarmed ? 'var(--danger)' : (dev.online ? 'var(--success)' : 'var(--text-muted)');

             row.innerHTML = `
                 <span class="stat-label" style="font-size: 11px;">
                     <span class="save-dot" style="background-color: ${statusColor}; display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin-right: 6px;"></span>
                     ${dev.device_code} <span style="font-size: 9px; color: var(--text-muted);">(${dev.device_type})</span>
                 </span>
                 <span style="font-size: 10px; font-weight: bold; color: ${statusColor};">${isAlarmed ? 'ALARM' : (dev.online ? 'ONLINE' : 'OFFLINE')}</span>
             `;

             row.addEventListener('click', () => {
                 if (window.StateStore) {
                     window.StateStore.setState({ selection: { selectedEntityId: dev.id } });
                     window.EventBus.publish('selection:changed', dev.id);
                 }
             });

             list.appendChild(row);
         });
     }

     renderAlarmsList(alarms) {
         const list = document.getElementById('iot-alerts-history-list');
         if (!list) return;

         list.innerHTML = '';

         if (alarms.length === 0) {
             list.innerHTML = '<div style="font-size: 10px; color: var(--text-muted);">No active alarms.</div>';
             return;
         }

         alarms.forEach(alarm => {
             const card = document.createElement('div');
             card.className = 'recommendation-box';
             card.style.margin = '4px 0';
             card.style.border = '1px solid rgba(239, 68, 68, 0.4)';
             card.style.background = 'rgba(239, 68, 68, 0.05)';
             card.style.padding = '6px';

             card.innerHTML = `
                 <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                     <span style="font-size: 10px; font-weight: bold; color: var(--danger);">${alarm.severity.toUpperCase()} ALERT</span>
                     <button class="btn btn-secondary" style="padding: 2px 6px; font-size: 9px; border-radius: 3px;" id="ack-btn-${alarm.id}">Acknowledge</button>
                 </div>
                 <div style="font-size: 10px; color: var(--text-primary);">${alarm.message}</div>
                 <div style="font-size: 8px; color: var(--text-muted); text-align: right; margin-top: 3px;">${alarm.created_at}</div>
             `;

             card.querySelector(`#ack-btn-${alarm.id}`).addEventListener('click', async (e) => {
                 e.stopPropagation();
                 if (window.AlarmEscalationEngine) {
                     const success = await window.AlarmEscalationEngine.acknowledge(alarm.id, 'Operator-Twin');
                     if (success) {
                         alert('Alert Acknowledged & Resolved.');
                     }
                 }
             });

             list.appendChild(card);
         });
     }

     updateIoTKPIs() {
         if (!window.DeviceRegistryService) return;

         const devices = window.DeviceRegistryService.getAllDevices();
         const online = devices.filter(d => d.online === 1).length;
         const offline = devices.length - online;

         const labelDevs = document.getElementById('iot-kpi-devices');
         if (labelDevs) labelDevs.textContent = `${online} / ${offline}`;

         const states = (window.DeviceSimulatorEngine && window.DeviceSimulatorEngine.states) || {};
         
         let totalLatency = 0;
         let latencyCount = 0;
         for (const code in states) {
             if (states[code].latency !== undefined) {
                 totalLatency += states[code].latency;
                 latencyCount++;
             }
         }
         const avgLatency = latencyCount > 0 ? Math.round(totalLatency / latencyCount) : 12;

         const labelSync = document.getElementById('iot-kpi-sync');
         if (labelSync) labelSync.textContent = `99.9% / ${avgLatency}ms`;

         const rfidReads = (window.DeviceSimulatorEngine && window.DeviceSimulatorEngine.tickCount) ? Math.round(window.DeviceSimulatorEngine.tickCount * 0.3 * 60) : 0;
         const labelRfid = document.getElementById('iot-kpi-rfid');
         if (labelRfid) labelRfid.textContent = `${rfidReads}/min`;
     }

     initAI() {
         Logger.info('[AppController] Initializing AI Intelligence Engine UI...');

         if (window.AIModelRegistry) {
             window.AIModelRegistry.loadModels();
         }
         if (window.FeatureStore) {
             window.FeatureStore.loadFeatures();
         }
         if (window.ForecastingEngine) {
             window.ForecastingEngine.loadForecasts();
         }
         if (window.RecommendationWorkflowEngine) {
             window.RecommendationWorkflowEngine.loadRecommendations();
         }
         if (window.AnomalyDetectionEngine) {
             window.AnomalyDetectionEngine.loadAnomalies();
         }

         const goalSelect = document.getElementById('ai-goal-selector');
         goalSelect?.addEventListener('change', (e) => {
             if (window.AIGoalManager) {
                 window.AIGoalManager.setGoal(e.target.value);
                 const lbl = document.getElementById('ai-kpi-goals');
                 if (lbl) lbl.textContent = e.target.value;
             }
         });

         const spikeSlider = document.getElementById('whatif-spike-slider');
         const spikeLbl = document.getElementById('whatif-spike-lbl');
         const fleetSlider = document.getElementById('whatif-fleet-slider');
         const fleetLbl = document.getElementById('whatif-fleet-lbl');

         spikeSlider?.addEventListener('input', (e) => {
             if (spikeLbl) spikeLbl.textContent = `${e.target.value}%`;
         });
         fleetSlider?.addEventListener('input', (e) => {
             if (fleetLbl) fleetLbl.textContent = `${e.target.value} Active`;
         });

         document.getElementById('whatif-run-btn')?.addEventListener('click', async () => {
             if (window.ScenarioAnalysisEngine) {
                 const spikeVal = parseFloat(spikeSlider.value) / 100.0;
                 const fleetVal = 4 - parseInt(fleetSlider.value);
                 
                 const res = await window.ScenarioAnalysisEngine.evaluateScenario('Interactive Sandbox Scenario', {
                     orderSpikePct: spikeVal,
                     fleetReduction: fleetVal
                 });

                 const resultBox = document.getElementById('whatif-result-box');
                 if (resultBox && res) {
                     resultBox.style.display = 'block';
                     document.getElementById('whatif-result-occ').textContent = `Predicted Occupancy: ${parseFloat(res.predicted_occupancy).toFixed(1)}%`;
                     document.getElementById('whatif-result-cong').textContent = `Congestion Risk: ${res.predicted_congestion}`;
                     document.getElementById('whatif-result-travel').textContent = `Expected Travel Delay: +${parseFloat(res.predicted_travel_increase).toFixed(1)}%`;
                 }
             }
         });

         document.getElementById('whatif-reset-btn')?.addEventListener('click', () => {
             if (spikeSlider) {
                 spikeSlider.value = 0;
                 if (spikeLbl) spikeLbl.textContent = '0%';
             }
             if (fleetSlider) {
                 fleetSlider.value = 4;
                 if (fleetLbl) fleetLbl.textContent = '4 Active';
             }
             const resultBox = document.getElementById('whatif-result-box');
             if (resultBox) resultBox.style.display = 'none';
         });

         document.getElementById('ai-generate-report-btn')?.addEventListener('click', async () => {
             if (window.ReportGenerationEngine) {
                 const report = await window.ReportGenerationEngine.fetchDailyReport();
                 alert(report);
             }
         });

         if (window.EventBus) {
             EventBus.subscribe('ai:recommendations:updated', (recs) => {
                 this.renderOptimizationsList(recs);
             });
             EventBus.subscribe('ai:anomalies:loaded', (anomalies) => {
                 this.renderAIAnomaliesList(anomalies);
             });
             EventBus.subscribe('ai:models:loaded', (models) => {
                 this.updateAIKPIs(models);
             });
         }
     }

     renderOptimizationsList(recs) {
         const list = document.getElementById('ai-optimizations-list');
         if (!list) return;

         list.innerHTML = '';

         if (recs.length === 0) {
             list.innerHTML = '<div style="font-size: 10px; color: var(--text-muted);">No recommendations pending.</div>';
             return;
         }

         recs.forEach(r => {
             const card = document.createElement('div');
             card.className = 'recommendation-box';
             card.style.margin = '2px 0';
             card.style.cursor = 'pointer';
             card.style.border = '1px solid var(--border-color)';
             card.style.padding = '6px';

             let buttonHtml = '';
             if (r.status === 'Generated') {
                 buttonHtml = `<button class="btn btn-primary" style="padding: 2px 6px; font-size: 9px;" id="act-btn-${r.id}">Review</button>`;
             } else if (r.status === 'Reviewed') {
                 buttonHtml = `<button class="btn btn-primary" style="padding: 2px 6px; font-size: 9px;" id="act-btn-${r.id}">Approve</button>`;
             } else if (r.status === 'Approved') {
                 buttonHtml = `<button class="btn btn-primary" style="padding: 2px 6px; font-size: 9px;" id="act-btn-${r.id}">Execute</button>`;
             } else if (r.status === 'Executed') {
                 buttonHtml = `
                     <span style="font-size:9px; color:var(--success); font-weight:bold;">EXECUTED</span>
                     <div style="display:flex; gap:3px; margin-top:4px;">
                         <button class="btn btn-secondary" style="padding: 1px 4px; font-size: 8px;" id="fb-btn-${r.id}">Feedback</button>
                         <button class="btn btn-secondary" style="padding: 1px 4px; font-size: 8px;" id="rb-btn-${r.id}">Rollback</button>
                     </div>
                 `;
             }

             card.innerHTML = `
                 <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px;">
                     <span style="font-size: 9px; font-weight: bold; color: ${r.priority === 'High' ? 'var(--danger)' : 'var(--accent)'};">${r.recommendation_type.toUpperCase()}</span>
                     <div id="btn-container-${r.id}">${buttonHtml}</div>
                 </div>
                 <div style="font-size: 10px; color: var(--text-primary);">${r.description}</div>
                 <div style="font-size: 9px; color: var(--text-secondary); margin-top: 3px;">Expected: <strong>${r.expected_benefit}</strong></div>
             `;

             card.addEventListener('click', () => {
                 if (window.StateStore) {
                     window.StateStore.setState({ selection: { selectedEntityId: r.id } });
                     window.EventBus.publish('selection:changed', r.id);
                 }
             });

             const actBtn = card.querySelector(`#act-btn-${r.id}`);
             if (actBtn) {
                 actBtn.addEventListener('click', async (e) => {
                     e.stopPropagation();
                     const actionMap = { 'Generated': 'Review', 'Reviewed': 'Approve', 'Approved': 'Execute' };
                     const action = actionMap[r.status];
                     if (window.RecommendationWorkflowEngine && action) {
                         const success = await window.RecommendationWorkflowEngine.transition(r.id, action);
                         if (success) {
                             alert(`Recommendation transitioned to: ${action} status.`);
                         }
                     }
                 });
             }

             const fbBtn = card.querySelector(`#fb-btn-${r.id}`);
             if (fbBtn) {
                 fbBtn.addEventListener('click', async (e) => {
                     e.stopPropagation();
                     const rating = prompt("Rate expected benefit quality (1-5 stars):", "5");
                     const comment = prompt("Enter verification feedback reason:", "Performed correctly. Travel cycles match simulation estimates.");
                     if (rating && window.HumanFeedbackEngine) {
                         const success = await window.HumanFeedbackEngine.submitFeedback(r.id, true, parseInt(rating), comment);
                         if (success) {
                             if (window.DecisionSupportEngine) {
                                 window.DecisionSupportEngine.logAudit(r.id, `Feedback submitted (Rating: ${rating})`);
                             }
                             alert('Feedback submitted. Thank you!');
                         }
                     }
                 });
             }

             const rbBtn = card.querySelector(`#rb-btn-${r.id}`);
             if (rbBtn) {
                 rbBtn.addEventListener('click', async (e) => {
                     e.stopPropagation();
                     if (window.RecommendationWorkflowEngine) {
                         const success = await window.RecommendationWorkflowEngine.transition(r.id, 'Rollback');
                         if (success) {
                             if (window.DecisionSupportEngine) {
                                  window.DecisionSupportEngine.logAudit(r.id, 'Rollback Executed');
                             }
                             alert('Layout changes reverted.');
                         }
                     }
                 });
             }

             list.appendChild(card);
         });
     }

     renderAIAnomaliesList(anomalies) {
         const list = document.getElementById('ai-anomalies-list');
         if (!list) return;

         list.innerHTML = '';

         if (anomalies.length === 0) {
             list.innerHTML = '<div style="font-size: 10px; color: var(--text-muted);">No active anomalies detected.</div>';
             return;
         }

         anomalies.forEach(an => {
             const row = document.createElement('div');
             row.className = 'layer-item';
             row.style.padding = '4px 6px';
             row.style.borderBottom = '1px solid rgba(255,255,255,0.03)';

             const color = an.severity === 'Critical' ? 'var(--danger)' : 'var(--warning)';

                 row.innerHTML = `
                 <span class="stat-label" style="font-size: 10px;">
                     <span class="save-dot" style="background-color: ${color}; display: inline-block; width:6px; height:6px; border-radius:50%; margin-right:6px;"></span>
                     ${an.anomaly_type} <span style="font-size: 9px; color: var(--text-muted);">(${an.entity_id})</span>
                 </span>
                 <span style="font-size: 9px; font-weight: bold; color: ${color};">${an.severity.toUpperCase()}</span>
             `;

             list.appendChild(row);
         });
     }

     initLayoutEditor() {
         // Add Buttons
         const addRackBtn = document.getElementById('add-rack-btn');
         const addShelfBtn = document.getElementById('add-shelf-btn');
         const addAreaBtn = document.getElementById('add-area-btn');
         const addGateBtn = document.getElementById('add-gate-btn');

         if (addRackBtn) addRackBtn.addEventListener('click', () => this.addRackFromUI());
         if (addShelfBtn) addShelfBtn.addEventListener('click', () => this.addShelfFromUI());
         if (addAreaBtn) addAreaBtn.addEventListener('click', () => this.addStorageAreaFromUI());
         if (addGateBtn) addGateBtn.addEventListener('click', () => this.addGateFromUI());

         // Operations Buttons
         const rotateBtn = document.getElementById('op-rotate-btn');
         const duplicateBtn = document.getElementById('op-duplicate-btn');
         const deleteBtn = document.getElementById('op-delete-btn');
         const deselectBtn = document.getElementById('op-deselect-btn');

         if (rotateBtn) rotateBtn.addEventListener('click', () => this.rotateSelectedFromUI());
         if (duplicateBtn) duplicateBtn.addEventListener('click', () => this.duplicateSelectedFromUI());
         if (deleteBtn) deleteBtn.addEventListener('click', () => this.deleteSelectedFromUI());
         if (deselectBtn) deselectBtn.addEventListener('click', () => this.deselectFromUI());

         // Alignment Buttons
         const alignLeftBtn = document.getElementById('align-left-btn');
         const alignRightBtn = document.getElementById('align-right-btn');
         const alignFrontBtn = document.getElementById('align-front-btn');
         const alignBackBtn = document.getElementById('align-back-btn');
         const alignCenterBtn = document.getElementById('align-center-btn');
         const alignDistBtn = document.getElementById('align-distribute-btn');

         if (alignLeftBtn) alignLeftBtn.addEventListener('click', () => AlignmentEngine.alignLeft());
         if (alignRightBtn) alignRightBtn.addEventListener('click', () => AlignmentEngine.alignRight());
         if (alignFrontBtn) alignFrontBtn.addEventListener('click', () => AlignmentEngine.alignFront());
         if (alignBackBtn) alignBackBtn.addEventListener('click', () => AlignmentEngine.alignBack());
         if (alignCenterBtn) alignCenterBtn.addEventListener('click', () => AlignmentEngine.alignCenter());
         if (alignDistBtn) alignDistBtn.addEventListener('click', () => AlignmentEngine.distributeEvenly());

         // Grid Configuration
         const gridVisibleChk = document.getElementById('grid-visible-chk');
         const gridSnapChk = document.getElementById('grid-snap-chk');
         const gridSizeSel = document.getElementById('grid-size-sel');

         if (gridVisibleChk) {
             gridVisibleChk.addEventListener('change', (e) => {
                 const state = StateStore.getState();
                 StateStore.setState({ grid: Object.assign({}, state.grid, { visible: e.target.checked }) });
                 SceneBuilder.rebuildGrid();
             });
         }
         if (gridSnapChk) {
             gridSnapChk.addEventListener('change', (e) => {
                 const state = StateStore.getState();
                 StateStore.setState({ grid: Object.assign({}, state.grid, { snap: e.target.checked }) });
             });
         }
         if (gridSizeSel) {
             gridSizeSel.addEventListener('change', (e) => {
                 const state = StateStore.getState();
                 StateStore.setState({ grid: Object.assign({}, state.grid, { size: parseFloat(e.target.value) }) });
                 SceneBuilder.rebuildGrid();
             });
         }

         // Properties Inputs
         const propInputs = ['prop-pos-x', 'prop-pos-y', 'prop-pos-z', 'prop-rot-x', 'prop-rot-y', 'prop-rot-z', 'prop-dim-length', 'prop-dim-width', 'prop-dim-height', 'prop-rack-levels', 'prop-rack-slots-per-shelf'];
         propInputs.forEach(id => {
             const el = document.getElementById(id);
             if (el) {
                 el.addEventListener('focus', () => this.capturePropEdit());
                 el.addEventListener('input', () => this.updatePropertiesFromInputs());
                 el.addEventListener('blur', () => this.commitPropEdit());
             }
         });

         // Name field (text) uses the same capture/commit pattern
         const propName = document.getElementById('prop-name');
         if (propName) {
             propName.addEventListener('focus', () => this.capturePropEdit());
             propName.addEventListener('input', () => this.updatePropertiesFromInputs());
             propName.addEventListener('blur', () => this.commitPropEdit());
         }

         // Focus mode Exit Button
         const exitFocusBtn = document.getElementById('exit-focus-btn');
         if (exitFocusBtn) {
             exitFocusBtn.addEventListener('click', () => {
                 const state = StateStore.getState();
                 StateStore.setState({
                     selection: {
                         selectedEntityId: null,
                         selectedEntityIds: [],
                         focusMode: false,
                         focusedRackId: null
                     }
                 });
                 window.EventBus.publish('selection:changed', null);
                 window.EventBus.publish('layout:loaded');
             });
         }

         // Shelf properties sub-editor bindings
         const propShelfName = document.getElementById('prop-shelf-name');
         const propShelfY = document.getElementById('prop-shelf-y');
         const propShelfHeight = document.getElementById('prop-shelf-height');
         const propAddShelfBtn = document.getElementById('prop-add-shelf-btn');
         const propDeleteShelfBtn = document.getElementById('prop-delete-shelf-btn');

         if (propShelfName) propShelfName.addEventListener('input', () => this.updateShelfFromUI());
         if (propShelfY) propShelfY.addEventListener('input', () => this.updateShelfFromUI());
         if (propShelfHeight) propShelfHeight.addEventListener('input', () => this.updateShelfFromUI());
         if (propAddShelfBtn) propAddShelfBtn.addEventListener('click', () => this.addShelfFromUI());
         if (propDeleteShelfBtn) propDeleteShelfBtn.addEventListener('click', () => this.deleteShelfFromUI());

         // Slot properties sub-editor bindings
         const propSlotCode = document.getElementById('prop-slot-code');
         const propSlotLen = document.getElementById('prop-slot-len');
         const propSlotWid = document.getElementById('prop-slot-wid');
         const propSlotHei = document.getElementById('prop-slot-hei');
         const propAddSlotBtn = document.getElementById('prop-add-slot-btn');
         const propDeleteSlotBtn = document.getElementById('prop-delete-slot-btn');

         if (propSlotCode) propSlotCode.addEventListener('input', () => this.updateSlotFromUI());
         if (propSlotLen) propSlotLen.addEventListener('input', () => this.updateSlotFromUI());
         if (propSlotWid) propSlotWid.addEventListener('input', () => this.updateSlotFromUI());
         if (propSlotHei) propSlotHei.addEventListener('input', () => this.updateSlotFromUI());
         if (propAddSlotBtn) propAddSlotBtn.addEventListener('click', () => this.addSlotFromUI());
         if (propDeleteSlotBtn) propDeleteSlotBtn.addEventListener('click', () => this.deleteSlotFromUI());

         // Explorer Search input
         const searchInput = document.getElementById('explorer-search');
         if (searchInput) {
             searchInput.addEventListener('input', (e) => {
                 this.scheduleExplorerRebuild(e.target.value);
             });
         }

         // Camera Bookmarks Add Button
         const addBookmarkBtn = document.getElementById('add-bookmark-btn');
         if (addBookmarkBtn) {
             addBookmarkBtn.addEventListener('click', () => this.saveCameraBookmark());
         }

         // Export Layout Button
         const exportJsonBtn = document.getElementById('export-json-btn');
         if (exportJsonBtn) {
             exportJsonBtn.addEventListener('click', () => this.exportLayoutToJSON());
         }

         // Import Layout Button & File Input
         const importJsonBtn = document.getElementById('import-json-btn');
         const importFileInput = document.getElementById('import-file-input');
         if (importJsonBtn && importFileInput) {
             importJsonBtn.addEventListener('click', () => importFileInput.click());
             importFileInput.addEventListener('change', (e) => {
                 const file = e.target.files[0];
                 if (file) {
                     this.importLayoutFromJSON(file);
                     importFileInput.value = ''; // Reset input
                 }
             });
         }

         // Context Menu EventBus subscription
         if (window.EventBus) {
             EventBus.subscribe('ui:contextmenu', (data) => this.showContextMenu(data));
         }
     }

     addRackFromUI() {
         const state = StateStore.getState();
         const entity = {
             id: `rack_${Math.random().toString(36).substr(2, 5)}`,
             type: 'rack',
             parent_id: null,
             transform: {
                 position: { x: state.dimensions.length / 2, y: 0.0, z: state.dimensions.width / 2 },
                 rotation: { x: 0, y: 0, z: 0 },
                 scale: { x: 1, y: 1, z: 1 }
             },
             geometry: {
                 length: 5.4,
                 width: 1.4,
                 height: 7.2
             },
             render: {
                 material: 'rack',
                 layer: 'racks',
                 visible: true
             },
             metadata: {
                 name: 'Standard Rack',
                 description: 'Pallet racking system component'
             },
             rack_properties: {
                 levels: 4
             }
         };
         const controller = this;
         const cmd = {
             execute: () => {
                 LayoutEngine.addEntity(entity);
                 controller.rebuildRackShelvesAndSlots(entity);
                 window.EventBus.publish('layout:loaded');
             },
             undo: () => {
                 LayoutEngine.getEntities().forEach(e => {
                     if (e.parent_id === entity.id || (e.type === 'slot' && e.parent_id && e.parent_id.startsWith('shelf_' + entity.id))) {
                         LayoutEngine.removeEntity(e.id);
                     }
                 });
                 LayoutEngine.removeEntity(entity.id);
                 window.EventBus.publish('layout:loaded');
             }
         };
         HistoryService.execute(cmd);

         StateStore.setState({ selection: { selectedEntityId: entity.id } });
         window.EventBus.publish('selection:changed', entity.id);
         this.isDirty = true;
     }

      _getRackSlotsPerShelf(rack) {
          return parseInt(rack.rack_properties?.slots_per_shelf ?? rack.rack_properties?.capacity ?? 3) || 3;
      }

      _createShelfEntity(rack, shelfNumber, shelfY) {
          const parentRotY = rack.transform.rotation.y || 0;
          return {
              id: `shelf_${rack.id}_lvl${shelfNumber}`,
              type: 'shelf',
              parent_id: rack.id,
              transform: {
                  position: { x: rack.transform.position.x, y: shelfY - 0.05, z: rack.transform.position.z },
                  rotation: { x: 0, y: parentRotY, z: 0 },
                  scale: { x: 1, y: 1, z: 1 }
              },
              geometry: {
                  length: rack.geometry.length,
                  width: rack.geometry.width,
                  height: 0.08,
                  shape: 'box'
              },
              render: {
                  material: 'steel_beam',
                  layer: 'shelves',
                  visible: true,
                  color: '#94a3b8'
              },
              metadata: {
                  name: `Level ${shelfNumber} Shelf`,
                  description: `Load-bearing shelf for level ${shelfNumber}`,
                  tags: ['shelf', rack.id]
              },
              shelf_properties: {
                  rack_id: rack.id,
                  shelf_number: shelfNumber,
                  capacity: 1000,
                  status: 'Active'
              }
          };
      }

      _createSlotEntity(rack, shelf, slotIndex, slotsPerShelf, slotLength, heightStep, shelfY) {
          const parentRotY = rack.transform.rotation.y || 0;
          const cos = Math.cos(parentRotY);
          const sin = Math.sin(parentRotY);
          const localZ = (slotIndex - (slotsPerShelf + 1) / 2) * slotLength;
          const rx = localZ * sin;
          const rz = localZ * cos;
          const shelfNumber = shelf.shelf_properties?.shelf_number || slotIndex;
          return {
              id: `slot_${shelf.id}_idx${slotIndex}`,
              type: 'slot',
              parent_id: shelf.id,
              transform: {
                  position: { x: rack.transform.position.x + rx, y: shelfY + 0.1, z: rack.transform.position.z + rz },
                  rotation: { x: 0, y: parentRotY, z: 0 },
                  scale: { x: 1, y: 1, z: 1 }
              },
              geometry: {
                  length: slotLength - 0.1,
                  width: rack.geometry.width - 0.05,
                  height: Math.max(0.2, heightStep - 0.2),
                  shape: 'box'
              },
              render: {
                  material: 'slot',
                  layer: 'slots',
                  visible: true,
                  color: '#38bdf8'
              },
              metadata: {
                  name: `${rack.id}-${shelfNumber}-${slotIndex}`,
                  description: `Storage Slot Level ${shelfNumber} Position ${slotIndex}`
              },
              slot_properties: {
                  shelf_id: shelf.id,
                  slot_number: slotIndex,
                  slot_code: `${rack.id}-${shelfNumber}-${slotIndex}`,
                  position_index: slotIndex,
                  occupied: 0,
                  capacity: 1
              }
          };
      }

      _syncShelfSlots(shelf, slotsPerShelf, rack, heightStep, slotLength) {
          const existingSlots = LayoutEngine.getEntities().filter(e => e.type === 'slot' && e.parent_id === shelf.id);
          const slotsByIndex = new Map();
          existingSlots.forEach(s => {
              slotsByIndex.set(s.slot_properties?.position_index ?? s.slot_properties?.slot_number, s);
          });
          const shelfY = shelf.transform.position.y;

          for (let s = 1; s <= slotsPerShelf; s++) {
              const slot = slotsByIndex.get(s);
              if (!slot) {
                  LayoutEngine.addEntity(this._createSlotEntity(rack, shelf, s, slotsPerShelf, slotLength, heightStep, shelfY));
              } else {
                  // Keep manual slot_code/metadata; reposition and re-stretch structurally
                  const parentRotY = rack.transform.rotation.y || 0;
                  const cos = Math.cos(parentRotY);
                  const sin = Math.sin(parentRotY);
                  const localZ = (s - (slotsPerShelf + 1) / 2) * slotLength;
                  LayoutEngine.updateEntity(slot.id, {
                      transform: {
                          position: {
                              x: rack.transform.position.x + localZ * sin,
                              y: shelfY + 0.1,
                              z: rack.transform.position.z + localZ * cos
                          }
                      },
                      geometry: {
                          length: slotLength - 0.1,
                          width: rack.geometry.width - 0.05,
                          height: Math.max(0.2, heightStep - 0.2)
                      }
                  });
              }
          }

          existingSlots.forEach(s => {
              const idx = s.slot_properties?.position_index ?? s.slot_properties?.slot_number;
              if (idx > slotsPerShelf) {
                  LayoutEngine.removeEntity(s.id);
              }
          });
      }

      rebuildRackShelvesAndSlots(rackEntity) {
          const levels = parseInt(rackEntity.rack_properties?.levels) || 4;
          const slotsPerShelf = this._getRackSlotsPerShelf(rackEntity);
          const rackHeight = rackEntity.geometry.height;
          const rackLength = rackEntity.geometry.length;
          const rackDepth = rackEntity.geometry.width;
          const heightStep = rackHeight / (levels + 1);
          const slotLength = rackLength / slotsPerShelf;

          // Match existing shelves by shelf number so manual edits are preserved
          const existingShelves = LayoutEngine.getEntities().filter(e => e.type === 'shelf' && e.parent_id === rackEntity.id);
          const shelvesByNum = new Map();
          existingShelves.forEach(s => shelvesByNum.set(s.shelf_properties?.shelf_number, s));

          for (let l = 1; l <= levels; l++) {
              let shelf = shelvesByNum.get(l);
              if (!shelf) {
                  shelf = this._createShelfEntity(rackEntity, l, l * heightStep);
                  LayoutEngine.addEntity(shelf);
              } else {
                  // Preserve manual Y position (clamped inside rack); stretch width/length to the rack
                  const clampedY = Math.max(0.1, Math.min(rackHeight - 0.1, shelf.transform.position.y));
                  LayoutEngine.updateEntity(shelf.id, {
                      transform: { position: { y: clampedY } },
                      geometry: { length: rackLength, width: rackDepth }
                  });
              }
              this._syncShelfSlots(shelf, slotsPerShelf, rackEntity, heightStep, slotLength);
          }

          // Remove shelves (and their slots) above the configured level count
          existingShelves.forEach(s => {
              const num = s.shelf_properties?.shelf_number || 999;
              if (num > levels) {
                  LayoutEngine.getEntities().forEach(e => {
                      if (e.type === 'slot' && e.parent_id === s.id) LayoutEngine.removeEntity(e.id);
                  });
                  LayoutEngine.removeEntity(s.id);
              }
          });
      }


      updateShelfFromUI() {
          const state = StateStore.getState();
          const selectedId = state.selection.selectedEntityId;
          if (!selectedId) return;

          const name = document.getElementById('prop-shelf-name').value;
          const y = parseFloat(document.getElementById('prop-shelf-y').value) || 0.0;
          const h = parseFloat(document.getElementById('prop-shelf-height').value) || 0.08;

          const shelf = ObjectRegistry.get(selectedId);
          if (shelf && shelf.type === 'shelf') {
              LayoutEngine.updateEntity(selectedId, {
                  transform: { position: { y: y } },
                  geometry: { height: h },
                  metadata: { name: name }
              });

              // Adjust slot vertical positions dynamically
              const slots = LayoutEngine.getEntities().filter(e => e.type === 'slot' && e.parent_id === selectedId);
              slots.forEach(slot => {
                  LayoutEngine.updateEntity(slot.id, {
                      transform: { position: { y: y + 0.1 } }
                  });
              });

              window.EventBus.publish('layout:loaded');
              this.isDirty = true;
          }
      }

      updateSlotFromUI() {
          const state = StateStore.getState();
          const selectedId = state.selection.selectedEntityId;
          if (!selectedId) return;

          const code = document.getElementById('prop-slot-code').value;
          const len = parseFloat(document.getElementById('prop-slot-len').value) || 1.0;
          const wid = parseFloat(document.getElementById('prop-slot-wid').value) || 1.0;
          const hei = parseFloat(document.getElementById('prop-slot-hei').value) || 1.0;

          const slot = ObjectRegistry.get(selectedId);
          if (slot && slot.type === 'slot') {
              LayoutEngine.updateEntity(selectedId, {
                  geometry: { length: len, width: wid, height: hei },
                  metadata: { name: code },
                  slot_properties: Object.assign({}, slot.slot_properties, { slot_code: code })
              });

              window.EventBus.publish('layout:loaded');
              this.isDirty = true;
          }
      }

      addShelfFromUI() {
          const state = StateStore.getState();
          const rackId = state.selection.focusedRackId;
          if (!rackId) return;

          const rack = ObjectRegistry.get(rackId);
          if (!rack) return;

          const shelves = LayoutEngine.getEntities().filter(e => e.type === 'shelf' && e.parent_id === rackId);
          const nextLevel = shelves.length + 1;
          const shelfId = `shelf_${rackId}_lvl${nextLevel}`;
          
          const rackHeight = rack.geometry.height;
          const nextY = Math.min(rackHeight - 0.2, (nextLevel * (rackHeight / (nextLevel + 1))));

          const parentPos = rack.transform.position;
          const parentRotY = rack.transform.rotation.y || 0;

          const shelfEntity = {
              id: shelfId,
              type: 'shelf',
              parent_id: rackId,
              transform: {
                  position: { x: parentPos.x, y: nextY - 0.05, z: parentPos.z },
                  rotation: { x: 0, y: parentRotY, z: 0 },
                  scale: { x: 1, y: 1, z: 1 }
              },
              geometry: {
                  length: rack.geometry.length,
                  width: rack.geometry.width,
                  height: 0.08,
                  shape: 'box'
              },
              render: {
                  material: 'steel_beam',
                  layer: 'shelves',
                  visible: true,
                  color: '#94a3b8'
              },
              metadata: {
                  name: `Level ${nextLevel} Shelf`,
                  description: `Load-bearing shelf for level ${nextLevel}`,
                  tags: ['shelf', rackId]
              },
              shelf_properties: {
                  rack_id: rackId,
                  shelf_number: nextLevel,
                  capacity: 1000,
                  status: 'Active'
              }
          };

          const addCmd = new AddEntityCommand(shelfEntity);
          HistoryService.execute(addCmd);

          const configLevels = rack.rack_properties?.levels || 4;
          LayoutEngine.updateEntity(rackId, {
              rack_properties: Object.assign({}, rack.rack_properties, { levels: configLevels + 1 })
          });

          const slotsPerShelf = this._getRackSlotsPerShelf(rack);
          const slotLength = rack.geometry.length / slotsPerShelf;
          const heightStep = rack.geometry.height / (nextLevel + 1);
          const commands = [];
          
          for (let s = 1; s <= slotsPerShelf; s++) {
              const slotId = `slot_${shelfId}_idx${s}`;
              const cos = Math.cos(parentRotY);
              const sin = Math.sin(parentRotY);
              const localZ = (s - (slotsPerShelf + 1) / 2) * slotLength;
              const rx = localZ * sin;
              const rz = localZ * cos;

              const slotEntity = {
                  id: slotId,
                  type: 'slot',
                  parent_id: shelfId,
                  transform: {
                      position: { x: parentPos.x + rx, y: nextY + 0.1, z: parentPos.z + rz },
                      rotation: { x: 0, y: parentRotY, z: 0 },
                      scale: { x: 1, y: 1, z: 1 }
                  },
                  geometry: {
                      length: slotLength - 0.1,
                      width: rack.geometry.width - 0.05,
                      height: Math.max(0.2, heightStep - 0.2),
                      shape: 'box'
                  },
                  render: {
                      material: 'slot',
                      layer: 'slots',
                      visible: true,
                      color: '#38bdf8'
                  },
                  metadata: {
                      name: `${rackId}-${nextLevel}-${s}`,
                      description: `Storage Slot Level ${nextLevel} Position ${s}`
                  },
                  slot_properties: {
                      shelf_id: shelfId,
                      slot_number: s,
                      slot_code: `${rackId}-${nextLevel}-${s}`,
                      position_index: s,
                      occupied: 0,
                      capacity: 1
                  }
              };
              commands.push(new AddEntityCommand(slotEntity));
          }
          const composite = new CompositeCommand(commands);
          HistoryService.execute(composite);

          window.EventBus.publish('layout:loaded');
          SelectionEngine.setSelection(shelfId);
          this.isDirty = true;
      }

      deleteShelfFromUI() {
          const state = StateStore.getState();
          const selectedId = state.selection.selectedEntityId;
          if (!selectedId) return;

          const shelf = ObjectRegistry.get(selectedId);
          if (shelf && shelf.type === 'shelf') {
              const commands = [];
              commands.push(new RemoveEntityCommand(selectedId));

              const slots = LayoutEngine.getEntities().filter(e => e.type === 'slot' && e.parent_id === selectedId);
              slots.forEach(slot => {
                  commands.push(new RemoveEntityCommand(slot.id));
              });

              const composite = new CompositeCommand(commands);
              HistoryService.execute(composite);

              const rackId = shelf.parent_id;
              const rack = ObjectRegistry.get(rackId);
              if (rack) {
                  const configLevels = Math.max(1, (rack.rack_properties?.levels || 4) - 1);
                  LayoutEngine.updateEntity(rackId, {
                      rack_properties: Object.assign({}, rack.rack_properties, { levels: configLevels })
                  });
              }

              SelectionEngine.setSelection(rackId);
              window.EventBus.publish('layout:loaded');
              this.isDirty = true;
          }
      }

      addSlotFromUI() {
          const state = StateStore.getState();
          const shelfId = state.selection.selectedEntityId;
          const shelf = ObjectRegistry.get(shelfId);
          if (!shelf || shelf.type !== 'shelf') return;

          const rackId = shelf.parent_id;
          const rack = ObjectRegistry.get(rackId);
          if (!rack) return;

          const existingSlots = LayoutEngine.getEntities().filter(e => e.type === 'slot' && e.parent_id === shelfId);
          const existingIndexes = existingSlots.map(s => s.slot_properties?.position_index ?? s.slot_properties?.slot_number ?? 0);
          const nextIdx = (existingIndexes.length ? Math.max.apply(Math, existingIndexes) : 0) + 1;
          const slotId = `slot_${shelfId}_idx${nextIdx}`;

          const parentPos = rack.transform.position;
          const parentRotY = rack.transform.rotation.y || 0;
          
          const slotsPerShelf = this._getRackSlotsPerShelf(rack);
          const slotLength = rack.geometry.length / slotsPerShelf;
          const heightStep = rack.geometry.height / (parseInt(rack.rack_properties?.levels) || 4);
          const localZ = (nextIdx - (slotsPerShelf + 1) / 2) * slotLength;
          const cos = Math.cos(parentRotY);
          const sin = Math.sin(parentRotY);
          const rx = localZ * sin;
          const rz = localZ * cos;

          const slotEntity = {
              id: slotId,
              type: 'slot',
              parent_id: shelfId,
              transform: {
                  position: { x: parentPos.x + rx, y: shelf.transform.position.y + 0.1, z: parentPos.z + rz },
                  rotation: { x: 0, y: parentRotY, z: 0 },
                  scale: { x: 1, y: 1, z: 1 }
              },
              geometry: {
                  length: slotLength - 0.1,
                  width: rack.geometry.width - 0.05,
                  height: Math.max(0.2, heightStep - 0.2),
                  shape: 'box'
              },
              render: {
                  material: 'slot',
                  layer: 'slots',
                  visible: true,
                  color: '#38bdf8'
              },
              metadata: {
                  name: `${rackId}-${shelf.shelf_properties?.shelf_number || 1}-${nextIdx}`,
                  description: `Storage Slot Level ${shelf.shelf_properties?.shelf_number || 1} Position ${nextIdx}`
              },
              slot_properties: {
                  shelf_id: shelfId,
                  slot_number: nextIdx,
                  slot_code: `${rackId}-${shelf.shelf_properties?.shelf_number || 1}-${nextIdx}`,
                  position_index: nextIdx,
                  occupied: 0,
                  capacity: 1
              }
          };

          const addCmd = new AddEntityCommand(slotEntity);
          HistoryService.execute(addCmd);
          window.EventBus.publish('layout:loaded');
          SelectionEngine.setSelection(slotId);
          this.isDirty = true;
      }

      deleteSlotFromUI() {
          const state = StateStore.getState();
          const selectedId = state.selection.selectedEntityId;
          if (!selectedId) return;

          const slot = ObjectRegistry.get(selectedId);
          if (slot && slot.type === 'slot') {
              const shelfId = slot.parent_id;
              const removeCmd = new RemoveEntityCommand(selectedId);
              HistoryService.execute(removeCmd);

              SelectionEngine.setSelection(shelfId);
              window.EventBus.publish('layout:loaded');
              this.isDirty = true;
          }
      }

      addStorageAreaFromUI() {
          const state = StateStore.getState();
          const id = `zone_${Math.random().toString(36).substr(2, 5)}`;
          const w = 12.0;
          const l = 16.0;
          const cx = state.dimensions.length / 2;
          const cz = state.dimensions.width / 2;

          const zone = {
              id: id,
              name: 'Storage Area ' + id.substr(5).toUpperCase(),
              type: 'Storage',
              priority: 3,
              constraints: { temperature: 20, humidity: 40 },
              geometry: {
                  center: { x: cx, z: cz },
                  area: w * l,
                  polygon: [
                      { x: cx - w/2, z: cz - l/2 },
                      { x: cx + w/2, z: cz - l/2 },
                      { x: cx + w/2, z: cz + l/2 },
                      { x: cx - w/2, z: cz + l/2 }
                  ]
              }
          };

         const zoneData = zone;
         const cmd = {
             execute: () => {
                 const current = StateStore.getState().zones || [];
                 if (!current.some(z => z.id === zoneData.id)) {
                     StateStore.setState({ zones: [...current, zoneData] });
                 }
                 window.EventBus.publish('layout:loaded');
             },
             undo: () => {
                 StateStore.setState({ zones: (StateStore.getState().zones || []).filter(z => z.id !== zoneData.id) });
                 window.EventBus.publish('layout:loaded');
             }
         };
         HistoryService.execute(cmd);
         StateStore.setState({ selection: { selectedEntityId: id } });
         window.EventBus.publish('selection:changed', id);
         this.isDirty = true;
     }

      addGateFromUI() {
          const state = StateStore.getState();
          const entity = {
              id: `gate_${Math.random().toString(36).substr(2, 5)}`,
              type: 'gate',
              parent_id: null,
              transform: {
                  position: { x: 0.1, y: 0.0, z: state.dimensions.width / 2 },
                  rotation: { x: 0, y: 0, z: 0 },
                  scale: { x: 1, y: 1, z: 1 }
              },
              geometry: {
                  length: 0.3,
                  width: 3.5,
                  height: 4.0
              },
              render: {
                  material: 'dock',
                  layer: 'zones',
                  visible: true
              },
              metadata: {
                  name: 'Loading Gate',
                  description: 'Inbound / Outbound warehouse dock gate'
              }
          };
         HistoryService.execute(new AddEntityCommand(entity));
         StateStore.setState({ selection: { selectedEntityId: entity.id } });
         window.EventBus.publish('selection:changed', entity.id);
         this.isDirty = true;
     }

      rotateSelectedFromUI() {
          const state = StateStore.getState();
          const ids = state.selection.selectedEntityIds || [];
          if (ids.length === 0) return;

          const commands = [];
          ids.forEach(id => {
              const zone = (state.zones || []).find(z => z.id === id);
              const entity = ObjectRegistry.get(id);

              if (zone) {
                  const center = zone.geometry.center;
                  const oldPoly = JSON.parse(JSON.stringify(zone.geometry.polygon));
                  const newPoly = oldPoly.map(p => {
                      const dx = p.x - center.x;
                      const dz = p.z - center.z;
                      return { x: center.x - dz, z: center.z + dx };
                  });
                  commands.push(new UpdateZoneCommand(id, { geometry: { center, area: zone.geometry.area, polygon: oldPoly } }, { geometry: { center, area: zone.geometry.area, polygon: newPoly } }));
              } else if (entity) {
                  const oldRot = entity.transform.rotation.y || 0;
                  const newRot = oldRot + Math.PI / 2;
                  commands.push(new RotateEntityCommand(id, oldRot, newRot));
              }
          });

          if (commands.length > 0) {
              const composite = new CompositeCommand(commands);
              HistoryService.execute(composite);
              window.EventBus.publish('layout:loaded');
          }
          this.isDirty = true;
      }

      duplicateSelectedFromUI() {
          const state = StateStore.getState();
          const ids = state.selection.selectedEntityIds || [];
          if (ids.length === 0) return;

          const commands = [];
          const newIds = [];

          ids.forEach(id => {
              const zone = (state.zones || []).find(z => z.id === id);
              const entity = ObjectRegistry.get(id);

              if (zone) {
                  const newId = `zone_${Math.random().toString(36).substr(2, 5)}`;
                  const clone = JSON.parse(JSON.stringify(zone));
                  clone.id = newId;
                  clone.name = 'Storage Area ' + newId.substr(5).toUpperCase();
                  clone.geometry.center.x += 2.0;
                  clone.geometry.polygon.forEach(p => p.x += 2.0);
                  
                  commands.push({
                      execute: () => {
                          const updated = [...StateStore.getState().zones, clone];
                          StateStore.setState({ zones: updated });
                      },
                      undo: () => {
                          const filtered = StateStore.getState().zones.filter(z => z.id !== newId);
                          StateStore.setState({ zones: filtered });
                      }
                  });
                  newIds.push(newId);
              } else if (entity) {
                  const newId = `${entity.type}_${Math.random().toString(36).substr(2, 5)}`;
                  const clone = JSON.parse(JSON.stringify(entity));
                  clone.id = newId;
                  clone.metadata.name = entity.metadata.name + ' (Copy)';
                  clone.transform.position.x += 2.0;

                  commands.push(new AddEntityCommand(clone));
                  newIds.push(newId);
              }
          });

          if (commands.length > 0) {
              const composite = new CompositeCommand(commands);
              HistoryService.execute(composite);
              
              if (window.SelectionEngine) {
                  window.SelectionEngine.setSelection(newIds);
              }
              
              newIds.forEach(newId => {
                  const ent = ObjectRegistry.get(newId);
                  if (ent && ent.type === 'rack') {
                      this.rebuildRackShelvesAndSlots(ent);
                  }
              });

              window.EventBus.publish('layout:loaded');
          }
          this.isDirty = true;
      }

      getDescendantEntityIds(id) {
          const result = [];
          const frontier = [id];
          while (frontier.length) {
              const parentId = frontier.pop();
              LayoutEngine.getEntities().forEach(e => {
                  if (e.parent_id === parentId && !result.includes(e.id)) {
                      result.push(e.id);
                      frontier.push(e.id);
                  }
              });
          }
          return result;
      }

      deleteSelectedFromUI() {
          const state = StateStore.getState();
          const ids = state.selection.selectedEntityIds || [];
          if (ids.length === 0) return;

          const commands = [];
          ids.forEach(id => {
              const zone = (state.zones || []).find(z => z.id === id);
              const entity = ObjectRegistry.get(id);

              if (zone) {
                  // Delete the zone plus any entities parented to it (e.g. wizard racks)
                  LayoutEngine.getEntities().forEach(e => {
                      if (e.parent_id === id) {
                          commands.push(new RemoveEntityCommand(e.id));
                          this.getDescendantEntityIds(e.id).forEach(childId => {
                              commands.push(new RemoveEntityCommand(childId));
                          });
                      }
                  });
                  const oldData = JSON.parse(JSON.stringify(zone));
                  commands.push({
                      execute: () => {
                          const filtered = StateStore.getState().zones.filter(z => z.id !== id);
                          StateStore.setState({ zones: filtered });
                      },
                      undo: () => {
                          const restored = [...StateStore.getState().zones, oldData];
                          StateStore.setState({ zones: restored });
                      }
                  });
              } else if (entity) {
                  // Delete the entity and all its descendants (shelves/slots under a rack)
                  this.getDescendantEntityIds(id).forEach(childId => {
                      commands.push(new RemoveEntityCommand(childId));
                  });
                  commands.push(new RemoveEntityCommand(id));
              }
          });

          if (commands.length > 0) {
              const composite = new CompositeCommand(commands);
              HistoryService.execute(composite);
              if (window.SelectionEngine) {
                  window.SelectionEngine.setSelection([]);
              }
              window.EventBus.publish('layout:loaded');
          }
          this.isDirty = true;
      }

      deselectFromUI() {
          if (window.SelectionEngine) {
              window.SelectionEngine.setSelection([]);
          }
      }

      /**
       * Capture the current entity/zone state before an inspector field is edited.
       */
      capturePropEdit() {
          const selectedId = StateStore.getState().selection.selectedEntityId;
          if (!selectedId) return;
          const zone = (StateStore.getState().zones || []).find(z => z.id === selectedId);
          const entity = ObjectRegistry.get(selectedId);
          if (entity) {
              this._propEdit = { entityId: selectedId, before: JSON.parse(JSON.stringify(entity)) };
          } else if (zone) {
              this._propEdit = { entityId: selectedId, before: JSON.parse(JSON.stringify(zone)) };
          }
      }

      /**
       * Push an undoable command for the inspector edit that just ended (on blur).
       */
      commitPropEdit() {
          if (!this._propEdit) return;
          const { entityId, before, beforeGeom } = this._propEdit;
          this._propEdit = null;
          if (StateStore.getState().selection.selectedEntityId !== entityId) return;

          const zone = (StateStore.getState().zones || []).find(z => z.id === entityId);
          const entity = ObjectRegistry.get(entityId);

          if (zone && before) {
              const after = JSON.parse(JSON.stringify(zone));
              const zoneBefore = { name: before.name, geometry: before.geometry };
              const zoneAfter = { name: after.name, geometry: after.geometry };
              if (JSON.stringify(zoneBefore) !== JSON.stringify(zoneAfter)) {
                  HistoryService.execute(new UpdateZoneCommand(entityId, zoneBefore, zoneAfter));
              }
          } else if (zone && beforeGeom) {
              const afterGeom = JSON.parse(JSON.stringify(zone.geometry));
              if (JSON.stringify(beforeGeom) !== JSON.stringify(afterGeom)) {
                  HistoryService.execute(new UpdateZoneCommand(entityId, { geometry: beforeGeom }, { geometry: afterGeom }));
              }
          } else if (entity && before) {
              const after = JSON.parse(JSON.stringify(entity));
              if (JSON.stringify(before) !== JSON.stringify(after)) {
                  const cmd = {
                      execute: () => {
                          LayoutEngine.updateEntity(entityId, after);
                          window.EventBus.publish('layout:loaded');
                      },
                      undo: () => {
                          LayoutEngine.updateEntity(entityId, before);
                          window.EventBus.publish('layout:loaded');
                      }
                  };
                  HistoryService.execute(cmd);
              }
          }
      }

      updatePropertiesFromInputs() {
          const selectedId = StateStore.getState().selection.selectedEntityId;
          if (!selectedId) return;

          const nameInput = document.getElementById('prop-name');
          const nameVal = nameInput ? nameInput.value.trim() : '';
          const px = parseFloat(document.getElementById('prop-pos-x').value) || 0;
          const py = parseFloat(document.getElementById('prop-pos-y').value) || 0;
          const pz = parseFloat(document.getElementById('prop-pos-z').value) || 0;
          const rx = (parseFloat(document.getElementById('prop-rot-x').value) || 0) * Math.PI / 180;
          const ry = (parseFloat(document.getElementById('prop-rot-y').value) || 0) * Math.PI / 180;
          const rz = (parseFloat(document.getElementById('prop-rot-z').value) || 0) * Math.PI / 180;
          const len = parseFloat(document.getElementById('prop-dim-length').value) || 1.0;
          const wid = parseFloat(document.getElementById('prop-dim-width').value) || 1.0;
          const hei = parseFloat(document.getElementById('prop-dim-height').value) || 1.0;

          const state = StateStore.getState();
          const zone = (state.zones || []).find(z => z.id === selectedId);
          const entity = ObjectRegistry.get(selectedId);

          if (zone) {
              const updatedZones = state.zones.map(z => {
                  if (z.id === selectedId) {
                      const halfL = len / 2;
                      const halfW = wid / 2;
                      const newPoly = [
                          { x: px - halfL, z: pz - halfW },
                          { x: px + halfL, z: pz - halfW },
                          { x: px + halfL, z: pz + halfW },
                          { x: px - halfL, z: pz + halfW }
                      ];
                      const updatedZone = Object.assign({}, z, {
                          geometry: Object.assign({}, z.geometry, {
                              center: { x: px, z: pz },
                              area: len * wid,
                              polygon: newPoly
                          })
                      });
                      if (nameVal) {
                          updatedZone.name = nameVal;
                          if (updatedZone.metadata) {
                              updatedZone.metadata = Object.assign({}, updatedZone.metadata, { name: nameVal });
                          }
                      }
                      return updatedZone;
                  }
                  return z;
              });
              StateStore.setState({ zones: updatedZones });
              window.EventBus.publish('layout:loaded');
          } else if (entity) {
              const updates = {
                  transform: {
                      position: { x: px, y: py, z: pz },
                      rotation: { x: rx, y: ry, z: rz }
                  },
                  geometry: {
                      length: len,
                      width: wid,
                      height: hei
                  }
              };

              if (nameVal) {
                  updates.metadata = Object.assign({}, entity.metadata, { name: nameVal });
              }

              if (entity.type === 'rack') {
                  const levels = parseInt(document.getElementById('prop-rack-levels').value) || 4;
                  const slotsPerShelf = parseInt(document.getElementById('prop-rack-slots-per-shelf').value) || 3;
                  const prevLevels = parseInt(entity.rack_properties?.levels) || 4;
                  const prevSlots = this._getRackSlotsPerShelf(entity);
                  const posChanged = px !== entity.transform.position.x || py !== entity.transform.position.y || pz !== entity.transform.position.z;
                  const structuralChange = levels !== prevLevels || slotsPerShelf !== prevSlots;
                  const geomChanged = len !== entity.geometry.length || wid !== entity.geometry.width || hei !== entity.geometry.height;

                  updates.rack_properties = Object.assign({}, entity.rack_properties, {
                      levels: levels,
                      slots_per_shelf: slotsPerShelf
                  });
                  LayoutEngine.updateEntity(selectedId, updates);

                  if (posChanged) {
                      const dx = px - entity.transform.position.x;
                      const dy = py - entity.transform.position.y;
                      const dz = pz - entity.transform.position.z;
                      LayoutEngine.getEntities().forEach(desc => {
                          if ((desc.type === 'shelf' && desc.parent_id === selectedId) ||
                              (desc.type === 'slot' && desc.parent_id && desc.parent_id.startsWith('shelf_' + selectedId))) {
                              LayoutEngine.updateEntity(desc.id, {
                                  transform: {
                                      position: { x: desc.transform.position.x + dx, y: desc.transform.position.y + dy, z: desc.transform.position.z + dz }
                                  }
                              });
                          }
                      });
                  }

                  if (structuralChange || geomChanged) {
                      clearTimeout(this._rackRebuildTimer);
                      this._rackRebuildTimer = setTimeout(() => {
                          const rackObj = ObjectRegistry.get(selectedId);
                          if (rackObj) this.rebuildRackShelvesAndSlots(rackObj);
                          window.EventBus.publish('layout:loaded');
                      }, 300);
                  }
              } else {
                  LayoutEngine.updateEntity(selectedId, updates);
              }
              window.EventBus.publish('layout:loaded');
          }
          this.isDirty = true;
      }

  initProductLibrary() {
      // Render library list
      this.renderProductLibrary();

      // Product search input
      const searchInput = document.getElementById('product-search');
      if (searchInput) {
          searchInput.addEventListener('input', (e) => {
              this.renderProductLibrary(e.target.value);
          });
      }

      // Add custom template button
      const addBtn = document.getElementById('add-product-library-btn');
      const modal = document.getElementById('product-template-modal');
      if (addBtn && modal) {
          addBtn.addEventListener('click', () => {
              document.getElementById('pt-action').value = 'create';
              document.getElementById('pt-sku').value = 'PROD-' + Math.random().toString(36).substr(2, 5).toUpperCase();
              document.getElementById('pt-sku').disabled = false;
              document.getElementById('pt-name').value = '';
              document.getElementById('pt-category').value = 'Cartons';
              document.getElementById('pt-color').value = '#eab308';
              document.getElementById('pt-width').value = '0.5';
              document.getElementById('pt-height').value = '0.5';
              document.getElementById('pt-depth').value = '0.5';
              modal.classList.add('open');
          });
      }

      // Modal close buttons
      const closeBtn = document.getElementById('close-product-template-btn');
      const cancelBtn = document.getElementById('pt-cancel-btn');
      if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('open'));
      if (cancelBtn) cancelBtn.addEventListener('click', () => modal.classList.remove('open'));

      // Save custom product template action
      const saveBtn = document.getElementById('pt-save-btn');
      if (saveBtn) {
          saveBtn.addEventListener('click', () => {
              const action = document.getElementById('pt-action').value;
              const origSku = document.getElementById('pt-original-sku').value;
              const sku = document.getElementById('pt-sku').value.trim();
              const name = document.getElementById('pt-name').value.trim() || 'Custom Product';
              const category = document.getElementById('pt-category').value;
              const color = document.getElementById('pt-color').value;
              const width = parseFloat(document.getElementById('pt-width').value) || 0.5;
              const height = parseFloat(document.getElementById('pt-height').value) || 0.5;
              const depth = parseFloat(document.getElementById('pt-depth').value) || 0.5;

              if (!sku) {
                  alert('Please enter a valid SKU.');
                  return;
              }

              const state = StateStore.getState();
              const lib = state.workspaceSettings.productLibrary || [];

              if (action === 'create') {
                  if (lib.some(p => p.sku === sku)) {
                      alert('SKU already exists in library.');
                      return;
                  }
                  lib.push({ sku, name, category, color, width, height, depth, shape_3d: category === 'Barrels' ? 'cylinder' : 'box' });
              } else {
                  const idx = lib.findIndex(p => p.sku === origSku);
                  if (idx !== -1) {
                      lib[idx] = { sku: origSku, name, category, color, width, height, depth, shape_3d: category === 'Barrels' ? 'cylinder' : 'box' };
                  }
              }

              StateStore.setState({
                  workspaceSettings: {
                      productLibrary: lib
                  }
              });

              modal.classList.remove('open');
              this.isDirty = true;
              this.renderProductLibrary();
              
              // Localized product updates
              const affectedPlacements = (state.workspaceSettings.productPlacements || []).filter(p => p.sku === origSku);
              affectedPlacements.forEach(p => {
                  if (window.SceneBuilder) SceneBuilder.updateProductMesh(p.id, 'update');
              });
          });
      }

      // Live inspector edits bindings
      const inspectorName = document.getElementById('prop-prod-name');
      const inspectorCategory = document.getElementById('prop-prod-category');
      const inspectorColor = document.getElementById('prop-prod-color');
      const inspectorShape = document.getElementById('prop-prod-shape');
      const inspectorW = document.getElementById('prop-prod-w');
      const inspectorH = document.getElementById('prop-prod-h');
      const inspectorD = document.getElementById('prop-prod-d');

      const updateTemplate = (sku, updates) => {
          const state = StateStore.getState();
          const lib = state.workspaceSettings.productLibrary || [];
          const idx = lib.findIndex(p => p.sku === sku);
          if (idx !== -1) {
              lib[idx] = Object.assign({}, lib[idx], updates);
              StateStore.setState({
                  workspaceSettings: {
                      productLibrary: lib
                  }
              });
              this.isDirty = true;
              this.renderProductLibrary();
              
              // Localized product updates
              const affectedPlacements = (state.workspaceSettings.productPlacements || []).filter(p => p.sku === sku);
              affectedPlacements.forEach(p => {
                  if (window.SceneBuilder) SceneBuilder.updateProductMesh(p.id, 'update');
              });
          }
      };

      if (inspectorName) {
          inspectorName.addEventListener('input', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { name: e.target.value });
          });
      }
      if (inspectorCategory) {
          inspectorCategory.addEventListener('change', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { category: e.target.value, shape_3d: e.target.value === 'Barrels' ? 'cylinder' : 'box' });
          });
      }
      if (inspectorColor) {
          inspectorColor.addEventListener('input', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { color: e.target.value });
          });
      }
      if (inspectorShape) {
          inspectorShape.addEventListener('change', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { shape_3d: e.target.value });
          });
      }
      if (inspectorW) {
          inspectorW.addEventListener('input', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { width: parseFloat(e.target.value) || 0.5 });
          });
      }
      if (inspectorH) {
          inspectorH.addEventListener('input', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { height: parseFloat(e.target.value) || 0.5 });
          });
      }
      if (inspectorD) {
          inspectorD.addEventListener('input', (e) => {
              const sku = document.getElementById('prop-prod-sku').value;
              if (sku) updateTemplate(sku, { depth: parseFloat(e.target.value) || 0.5 });
          });
      }

      // Inspector duplicate product button
      const dupBtn = document.getElementById('prop-duplicate-prod-btn');
      if (dupBtn) {
          dupBtn.addEventListener('click', () => {
              const placementId = document.getElementById('prop-prod-id').textContent;
              const state = StateStore.getState();
              const placement = state.workspaceSettings.productPlacements.find(p => p.id === placementId);
              if (placement) {
                  this.placeProductInSlot(placement.sku, placement.slotId);
              }
          });
      }

      // Inspector delete product button
      const delBtn = document.getElementById('prop-delete-prod-btn');
      if (delBtn) {
          delBtn.addEventListener('click', () => {
              const placementId = document.getElementById('prop-prod-id').textContent;
              const state = StateStore.getState();
              const placement = state.workspaceSettings?.productPlacements?.find(p => p.id === placementId);
              if (placement && window.HistoryService) {
                  HistoryService.execute(new DeleteProductCommand(placement));
              }
          });
      }
  }

  renderProductLibrary(filterQuery = '') {
      const state = StateStore.getState();
      const lib = state.workspaceSettings.productLibrary || [];
      const container = document.getElementById('product-library-list');
      if (!container) return;

      const filtered = lib.filter(p => {
          const term = filterQuery.toLowerCase();
          return p.sku.toLowerCase().includes(term) || p.name.toLowerCase().includes(term) || p.category.toLowerCase().includes(term);
      });

      container.innerHTML = filtered.map(p => `
          <div class="product-card" draggable="true" data-sku="${p.sku}">
              <div class="product-color-indicator" style="background-color: ${p.color};"></div>
              <div class="product-info">
                  <div class="product-title">${p.name}</div>
                  <div class="product-subtitle">${p.sku} | ${p.category} | ${p.width}x${p.height}x${p.depth}m</div>
              </div>
              <div class="product-actions">
                  <button class="explorer-action-btn edit-pt-btn" data-sku="${p.sku}"><i data-lucide="pencil" style="width: 10px; height: 10px;"></i></button>
                  <button class="explorer-action-btn delete-pt-btn" data-sku="${p.sku}"><i data-lucide="trash-2" style="width: 10px; height: 10px; color: var(--error);"></i></button>
              </div>
          </div>
      `).join('');

      // Wire edit & delete events on library templates
      container.querySelectorAll('.edit-pt-btn').forEach(btn => {
          btn.addEventListener('click', (e) => {
              e.stopPropagation();
              const sku = btn.getAttribute('data-sku');
              const template = lib.find(p => p.sku === sku);
              if (template) {
                  document.getElementById('pt-action').value = 'edit';
                  document.getElementById('pt-original-sku').value = sku;
                  document.getElementById('pt-sku').value = sku;
                  document.getElementById('pt-sku').disabled = true;
                  document.getElementById('pt-name').value = template.name;
                  document.getElementById('pt-category').value = template.category;
                  document.getElementById('pt-color').value = template.color;
                  document.getElementById('pt-width').value = template.width;
                  document.getElementById('pt-height').value = template.height;
                  document.getElementById('pt-depth').value = template.depth;
                  document.getElementById('product-template-modal').classList.add('open');
              }
          });
      });

      container.querySelectorAll('.delete-pt-btn').forEach(btn => {
          btn.addEventListener('click', async (e) => {
              e.stopPropagation();
              const sku = btn.getAttribute('data-sku');
              const confirm = await this.showConfirmDialog({
                  title: 'Delete Product Template',
                  message: `Are you sure you want to delete template ${sku}? This will also remove all visual placements of this product in the warehouse.`,
                  confirmText: 'Delete'
              });
              if (confirm) {
                  const newLib = lib.filter(p => p.sku !== sku);
                  const state = StateStore.getState();
                  const newPlacements = (state.workspaceSettings.productPlacements || []).filter(p => p.sku !== sku);
                  StateStore.setState({
                      workspaceSettings: {
                          productLibrary: newLib,
                          productPlacements: newPlacements
                      }
                  });
                  this.isDirty = true;
                  this.renderProductLibrary();
                  this.syncWESInventoryState();
                  SceneBuilder.rebuildScene();
              }
          });
      });

      // Wire HTML5 Dragstart
      container.querySelectorAll('.product-card').forEach(card => {
          card.addEventListener('dragstart', (e) => {
              e.dataTransfer.setData('text/plain', card.getAttribute('data-sku'));
          });
      });

      if (window.lucide) {
          lucide.createIcons();
      }
  }

  placeProductInSlot(sku, slotId) {
      const placement = {
          id: 'placement_' + Math.random().toString(36).substr(2, 9),
          sku: sku,
          slotId: slotId
      };
      if (window.HistoryService) {
          HistoryService.execute(new PlaceProductCommand(placement));
      }
  }

  moveProductPlacement(placementId, newSlotId) {
      const state = StateStore.getState();
      const placement = state.workspaceSettings?.productPlacements?.find(p => p.id === placementId);
      if (placement && placement.slotId !== newSlotId) {
          if (window.HistoryService) {
              HistoryService.execute(new MoveProductCommand(placementId, placement.slotId, newSlotId));
          }
      }
  }

  syncWESInventoryState() {
      const state = StateStore.getState();
      const placements = state.workspaceSettings.productPlacements || [];

      // Start from existing DB stock (inventory_locations) so it is never lost,
      // then merge placement-derived entries for slots/skus without DB rows.
      const inventory = (Array.isArray(state.inventory) ? state.inventory : []).map(il => ({ ...il }));
      const existing = new Set(inventory.map(il => `${il.entity_slot_id}_${il.product_id}`));

      // Group placements by slotId and sku
      const groups = {};
      placements.forEach(p => {
          const key = `${p.slotId}_${p.sku}`;
          if (!groups[key]) {
              groups[key] = { slotId: p.slotId, sku: p.sku, qty: 0 };
          }
          groups[key].qty++;
      });

      Object.values(groups).forEach(g => {
          if (!existing.has(`${g.slotId}_${g.sku}`)) {
              inventory.push({
                  entity_slot_id: g.slotId,
                  product_id: g.sku,
                  quantity: g.qty,
                  status: 'Received'
              });
          }
      });

      StateStore.setState({ inventory });
      
      // Update stats
      const slots = window.LayoutEngine ? window.LayoutEngine.getEntities().filter(e => e.type === 'slot') : [];
      
      // Update sidebar stats
      const totalProducts = placements.length;
      const occupiedSlotsSet = new Set(placements.map(p => p.slotId));
      const totalSlots = slots.length;
      const occupiedSlotsCount = occupiedSlotsSet.size;
      const emptySlotsCount = Math.max(0, totalSlots - occupiedSlotsCount);
      const occupancyRate = totalSlots > 0 ? (occupiedSlotsCount / totalSlots) * 100 : 0.0;
      
      const statsTotal = document.getElementById('stats-total-products');
      const statsOccupied = document.getElementById('stats-occupied-slots');
      const statsEmpty = document.getElementById('stats-empty-slots');
      const statsRate = document.getElementById('stats-occupancy-rate');
      
      if (statsTotal) statsTotal.textContent = totalProducts;
      if (statsOccupied) statsOccupied.textContent = occupiedSlotsCount;
      if (statsEmpty) statsEmpty.textContent = emptySlotsCount;
      if (statsRate) statsRate.textContent = `${occupancyRate.toFixed(1)}%`;

      if (window.InventoryStatisticsEngine && typeof window.InventoryStatisticsEngine.calculate === 'function') {
          const stats = window.InventoryStatisticsEngine.calculate(inventory, slots);
          const kpiOcc = document.getElementById('wes-kpi-occupancy');
          const kpiQty = document.getElementById('wes-kpi-qty');
          const kpiDen = document.getElementById('wes-kpi-density');
          const kpiCub = document.getElementById('wes-kpi-cube');

          if (kpiOcc) kpiOcc.textContent = `${stats.occupancyPercent.toFixed(1)}%`;
          if (kpiQty) kpiQty.textContent = `${stats.totalQuantity} units`;
          if (kpiDen) kpiDen.textContent = stats.density.toFixed(2);
          if (kpiCub) kpiCub.textContent = `${stats.cubeUtilizationPercent.toFixed(1)}%`;
      }
  }

  /**
   * Refresh the capacity visualizer for a given slot from active placements.
   */
  refreshSlotCapacityUI(slotId) {
      const state = StateStore.getState();
      const slotEntity = slotId ? ObjectRegistry.get(slotId) : null;
      if (!slotEntity || slotEntity.type !== 'slot') return;

      const placedInThisSlot = (state.workspaceSettings?.productPlacements || []).filter(p => p.slotId === slotEntity.id);
      const used = placedInThisSlot.length;
      const templates = state.workspaceSettings?.productLibrary || [];
      const total = window.GeometryEngine ?
          GeometryEngine.computeSlotCapacity(slotEntity.geometry, templates) : 3;
      const remaining = Math.max(0, total - used);
      const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

      const numbersEl = document.getElementById('prop-slot-capacity-numbers');
      const barEl = document.getElementById('prop-slot-capacity-bar');
      const pctEl = document.getElementById('prop-slot-capacity-percent');
      if (numbersEl) numbersEl.textContent = `${total} / ${used} / ${remaining}`;
      if (barEl) barEl.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}% Used`;
  }
}

window.AppController = new AppController();
