/**
 * SelectionManager.js
 * Contextual 3D Object Selection Manager.
 * Highlights selected objects with blue outline, positions the floating action toolbar
 * over the object, and updates the Right Object Properties Drawer.
 * Fully supports Edit, Move, Duplicate, and Delete operations.
 */
import { Raycaster } from './Raycaster.js';
import { RackObject } from '../objects/RackObject.js';
import { getProductsForRack, getProductsForPharmaRack, getProductsForGenericRack, getProductStorageSummary } from '../../data/PharmaCatalog.js';

export class SelectionManager {
    constructor(camera, scene, containerElement, propertiesDrawer, cameraController = null, warehouseScene = null) {
        this.camera = camera;
        this.scene = scene;
        this.container = containerElement;
        this.drawer = propertiesDrawer;
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.raycaster = new Raycaster(camera, scene);
        this.selectedObject = null;
        this.hoveredObject = null;
        this.hoverCard = null;
        this.lastHoverCheck = 0;

        // Product cards overlay toggle: Defaults to ON, controlled via user toggle button
        this.productCardsEnabled = localStorage.getItem('omnistock_show_product_cards') !== '0';
        this.isEditMode = false;

        this.moveWidget = null;
        this.contextMenu = null;

        this.initEvents();
        this.initDrawerCallbacks();
        this.initProductCardToggleButtons();
        this.initEditModeToggleButtons();
        this.updateProductCardToggleUI();
        this.updateEditModeUI();
    }

    setCameraController(cameraController) {
        this.cameraController = cameraController;
    }

    setWarehouseScene(warehouseScene) {
        this.warehouseScene = warehouseScene;
    }

    initEditModeToggleButtons() {
        const topEditBtn = document.getElementById('toggle-edit-mode-btn');
        const sidebarEditBtn = document.getElementById('sidebar-toggle-edit-mode-btn');
        const extendAreaBtn = document.getElementById('sidebar-extend-area-btn');

        topEditBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleEditMode();
        });

        sidebarEditBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleEditMode();
        });

        extendAreaBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            if (!this.isEditMode) {
                this.setEditMode(true);
            }
            this.openWarehouseExtentEditor();
        });
    }

    setEditMode(enabled) {
        this.isEditMode = !!enabled;
        this.warehouseScene?.setEditMode(this.isEditMode);
        this.updateEditModeUI();

        if (this.isEditMode) {
            if (window.UIToast) {
                window.UIToast.showSuccess('Edit Mode: ON (Permission granted to edit racks and warehouse area)');
            }
        } else {
            this.hideMoveWidget();
            this.hideContextMenu();
            if (window.UIToast) {
                window.UIToast.showInfo('Edit Mode: OFF (Warehouse layout and area dimensions locked)');
            }
        }

        // If drawer is currently open, refresh drawer view with updated isEditMode
        if (this.drawer) {
            if (this.drawer.isWarehouseExtentMode) {
                this.openWarehouseExtentEditor();
            } else if (this.selectedObject && this.selectedObject.data) {
                this.drawer.show(this.selectedObject.data, this.isEditMode);
            }
        }
    }

    toggleEditMode() {
        this.setEditMode(!this.isEditMode);
    }

    updateEditModeUI() {
        const topEditBtn = document.getElementById('toggle-edit-mode-btn');
        const sidebarEditBtn = document.getElementById('sidebar-toggle-edit-mode-btn');
        const statusText = document.getElementById('edit-mode-status-text');

        if (this.isEditMode) {
            topEditBtn?.classList.add('active');
            sidebarEditBtn?.classList.add('active');
            if (statusText) statusText.textContent = 'ON';
        } else {
            topEditBtn?.classList.remove('active');
            sidebarEditBtn?.classList.remove('active');
            if (statusText) statusText.textContent = 'OFF';
        }
    }

    openWarehouseExtentEditor() {
        if (!this.drawer) return;
        const dims = this.warehouseScene ? this.warehouseScene.getWarehouseDimensions() : { length: 38.0, width: 28.0, height: 8.5 };
        const whCode = this.warehouseScene ? this.warehouseScene.currentWarehouseCode : 'WH-GEN-01';

        this.drawer.showWarehouseExtentEditor(
            dims,
            (l, w, h) => {
                this.warehouseScene?.setWarehouseDimensions(l, w, h, true);
            },
            this.isEditMode,
            whCode
        );
    }

    initProductCardToggleButtons() {
        const topToggleBtn = document.getElementById('toggle-product-card-overlay-btn');
        const floatToggleBtn = document.getElementById('floating-toggle-prod-cards-btn');
        const sidebarToggleBtn = document.getElementById('sidebar-toggle-prod-cards-btn');

        topToggleBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleProductCards();
        });

        floatToggleBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleProductCards();
        });

        sidebarToggleBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleProductCards();
        });
    }

    setProductCardsEnabled(enabled) {
        this.productCardsEnabled = !!enabled;
        try {
            localStorage.setItem('omnistock_show_product_cards', this.productCardsEnabled ? '1' : '0');
        } catch (e) {}
        this.updateProductCardToggleUI();

        if (!this.productCardsEnabled) {
            this.hideHoverCard();
            if (window.UIToast) {
                window.UIToast.showInfo('Product Cards Overlay: OFF');
            }
        } else {
            if (window.UIToast) {
                window.UIToast.showSuccess('Product Cards Overlay: ON (Active)');
            }
            if (this.selectedObject && this.selectedObject.getGroup) {
                const worldPos = new THREE.Vector3();
                this.selectedObject.getGroup().getWorldPosition(worldPos);
                const screenPos = worldPos.clone().project(this.camera);
                const halfW = this.container.clientWidth / 2;
                const halfH = this.container.clientHeight / 2;
                const clientX = (screenPos.x * halfW) + halfW + this.container.getBoundingClientRect().left;
                const clientY = -(screenPos.y * halfH) + halfH + this.container.getBoundingClientRect().top;
                this.showHoverCard(this.selectedObject, clientX, clientY);
            }
        }
    }

    toggleProductCards() {
        this.setProductCardsEnabled(!this.productCardsEnabled);
    }

    updateProductCardToggleUI() {
        const topToggleBtn = document.getElementById('toggle-product-card-overlay-btn');
        const floatToggleBtn = document.getElementById('floating-toggle-prod-cards-btn');
        const statusText = document.getElementById('prod-cards-status-text');

        if (this.productCardsEnabled) {
            topToggleBtn?.classList.add('active');
            floatToggleBtn?.classList.add('active');
            if (statusText) statusText.textContent = 'ON';
        } else {
            topToggleBtn?.classList.remove('active');
            floatToggleBtn?.classList.remove('active');
            if (statusText) statusText.textContent = 'OFF';
        }
    }

    initEvents() {
        this.container.addEventListener('pointerdown', (e) => this.onPointerDown(e));
        this.container.addEventListener('pointermove', (e) => this.onPointerMove(e));
        this.container.addEventListener('pointerleave', () => {
            this.hoveredObject = null;
            this.hideHoverCard();
            this.hideBoxInspectCard();
            this.container.style.cursor = 'default';
        });
        this.container.addEventListener('mouseleave', () => {
            this.hoveredObject = null;
            this.hideHoverCard();
            this.hideBoxInspectCard();
            this.container.style.cursor = 'default';
        });
        this.container.addEventListener('contextmenu', (e) => this.onContextMenu(e));
        
        document.addEventListener('click', () => this.hideContextMenu());
        window.addEventListener('blur', () => {
            this.hideContextMenu();
            this.hideHoverCard();
            this.hideBoxInspectCard();
        });

        // Window resize
        window.addEventListener('resize', () => {
            this.hideContextMenu();
            this.hideHoverCard();
            this.hideBoxInspectCard();
        });
    }

    onContextMenu(event) {
        if (event.target !== this.container.querySelector('canvas')) return;
        event.preventDefault();

        this.hideHoverCard();
        this.hideBoxInspectCard();
        this.hideContextMenu();

        const intersect = this.raycaster.cast(event, this.container);
        if (intersect && intersect.object) {
            // Check if right clicked on an individual box
            let boxObj = intersect.object;
            while (boxObj && (!boxObj.userData || !boxObj.userData.isBox) && boxObj.parent && boxObj !== this.scene) {
                boxObj = boxObj.parent;
            }

            if (boxObj && boxObj.userData && boxObj.userData.isBox) {
                const boxData = boxObj.userData;
                let targetInstance = boxData.instance;
                if (!targetInstance && boxData.rackId && this.warehouseScene?.objectsMap) {
                    targetInstance = this.warehouseScene.objectsMap.get(`rack_${boxData.rackId}`);
                }
                if (targetInstance) {
                    this.selectObject(targetInstance);
                    this.showContextMenu(event.clientX, event.clientY, targetInstance);
                    return;
                }
            }

            let curr = intersect.object;
            while (curr && (!curr.userData || !curr.userData.instance) && curr.parent) {
                curr = curr.parent;
            }

            if (curr && curr.userData && curr.userData.instance) {
                const instance = curr.userData.instance;
                if (curr.userData.type === 'warehouse_floor' || curr.userData.type === 'warehouse_structure') {
                    this.showFloorContextMenu(event.clientX, event.clientY);
                    return;
                }

                // Selected an object (e.g. rack, truck, vehicle, conveyor)
                this.selectObject(instance);
                if (this.drawer && instance && instance.data) {
                    this.drawer.show(instance.data, this.isEditMode);
                }
                this.showContextMenu(event.clientX, event.clientY, instance);
                return;
            }
        }

        // Right clicked empty canvas space / floor
        this.showFloorContextMenu(event.clientX, event.clientY);
    }

    showContextMenu(clientX, clientY, objectInstance) {
        const data = objectInstance?.data || {};
        const type = data.type || (data.name && data.name.toLowerCase().includes('agv') ? 'vehicle' :
                     (data.name && data.name.toLowerCase().includes('conveyor') ? 'conveyor' :
                     (data.name && data.name.toLowerCase().includes('truck') ? 'truck' :
                     (data.name && data.name.toLowerCase().includes('chamber') ? 'cold_room' :
                     (data.name && data.name.toLowerCase().includes('workstation') ? 'workstation' :
                     (data.name && data.name.toLowerCase().includes('worker') ? 'worker' : 'rack'))))));

        if (type === 'cold_room') {
            this.showColdRoomContextMenu(clientX, clientY, objectInstance);
        } else if (type === 'vehicle') {
            this.showVehicleContextMenu(clientX, clientY, objectInstance);
        } else if (type === 'conveyor') {
            this.showConveyorContextMenu(clientX, clientY, objectInstance);
        } else if (type === 'truck') {
            this.showTruckContextMenu(clientX, clientY, objectInstance);
        } else if (type === 'workstation' || type === 'worker') {
            this.showWorkstationContextMenu(clientX, clientY, objectInstance);
        } else {
            this.showRackContextMenu(clientX, clientY, objectInstance);
        }
    }

    ensureContextMenuElement() {
        if (!this.contextMenu) {
            this.contextMenu = document.createElement('div');
            this.contextMenu.id = 'dt-3d-context-menu';
            this.contextMenu.className = 'dt-context-menu';
            document.body.appendChild(this.contextMenu);
        }
        return this.contextMenu;
    }

    showColdRoomContextMenu(clientX, clientY, objectInstance) {
        const menu = this.ensureContextMenuElement();
        const data = objectInstance?.data || {};
        const temp = data.temp !== undefined ? data.temp : -4.1;

        menu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-temp-cold-line" style="color:#0284c7;"></i>
                    <span>${data.name || 'Cold Storage Chamber'}</span>
                </div>
                <div class="dt-ctx-subtitle">Walk-In Chilled Vault · Current: <b>${temp.toFixed(1)}°C</b></div>
            </div>
            <div class="dt-ctx-item" id="ctx-cold-cryo">
                <i class="ri-snowy-line" style="color:#0284c7;"></i>
                <span>Set Deep Freeze (-25°C)</span>
            </div>
            <div class="dt-ctx-item" id="ctx-cold-chill">
                <i class="ri-temp-cold-line" style="color:#0369a1;"></i>
                <span>Set Chilled Vault (-4°C)</span>
            </div>
            <div class="dt-ctx-item" id="ctx-cold-fresh">
                <i class="ri-plant-line" style="color:#16a34a;"></i>
                <span>Set Fresh Produce (+2°C)</span>
            </div>
            <div class="dt-ctx-item" id="ctx-cold-defrost">
                <i class="ri-fire-line" style="color:#ea580c;"></i>
                <span>Trigger Defrost Cycle (0°C)</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-cold-toggle-door">
                <i class="ri-door-open-line"></i>
                <span>Toggle Insulated Chamber Door</span>
            </div>
            <div class="dt-ctx-item" id="ctx-cold-toggle-fans">
                <i class="ri-refresh-line"></i>
                <span>Toggle Evaporator Chiller Fans</span>
            </div>
            <div class="dt-ctx-item" id="ctx-cold-haccp">
                <i class="ri-shield-check-line" style="color:#16a34a;"></i>
                <span>GDP/FDA Cold-Chain Audit Log</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-cold-focus">
                <i class="ri-focus-3-line"></i>
                <span>Focus Camera Inside Chamber</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-cold-cryo')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleColdChamberTemp(-25.2);
        });
        document.getElementById('ctx-cold-chill')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleColdChamberTemp(-4.1);
        });
        document.getElementById('ctx-cold-fresh')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleColdChamberTemp(2.4);
        });
        document.getElementById('ctx-cold-defrost')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleColdChamberDefrost();
        });
        document.getElementById('ctx-cold-toggle-door')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleColdChamberDoor();
        });
        document.getElementById('ctx-cold-toggle-fans')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleColdChamberFans();
        });
        document.getElementById('ctx-cold-haccp')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess('Generated Cold-Chain GDP/FDA compliance certification log');
        });
        document.getElementById('ctx-cold-focus')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.cameraController?.viewFrom({ x: 2.0, y: 2.8, z: -2.0 }, { x: 7.0, y: 6.8, z: 3.5 });
        });
    }

    showVehicleContextMenu(clientX, clientY, objectInstance) {
        const menu = this.ensureContextMenuElement();
        const data = objectInstance?.data || {};

        menu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-e-bike-2-line" style="color:#ea580c;"></i>
                    <span>${data.name || 'AGV Forklift'}</span>
                </div>
                <div class="dt-ctx-subtitle">Battery: <b>${data.battery || '90%'}</b> · Speed: <b>${data.speed || 1.8} m/s</b></div>
            </div>
            <div class="dt-ctx-item" id="ctx-agv-dispatch">
                <i class="ri-send-plane-fill" style="color:#ea580c;"></i>
                <span>Dispatch Mission ➔ Conveyor Line</span>
            </div>
            <div class="dt-ctx-item" id="ctx-agv-charge">
                <i class="ri-battery-charge-line" style="color:#16a34a;"></i>
                <span>Send to Fast-Charging Pad</span>
            </div>
            <div class="dt-ctx-item" id="ctx-agv-lift">
                <i class="ri-arrow-up-line"></i>
                <span>Lift Forks (+0.5m Pallet Lift)</span>
            </div>
            <div class="dt-ctx-item" id="ctx-agv-lower">
                <i class="ri-arrow-down-line"></i>
                <span>Lower Forks Ground Level</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-agv-move">
                <i class="ri-drag-move-fill"></i>
                <span>Nudge 3D Position</span>
            </div>
            <div class="dt-ctx-item" id="ctx-agv-rotate">
                <i class="ri-refresh-line"></i>
                <span>Rotate 90°</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-agv-follow">
                <i class="ri-focus-3-line"></i>
                <span>Lock Follow Camera</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-agv-dispatch')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Dispatched ${data.name || 'AGV'} to Conveyor Intake Bay`);
        });
        document.getElementById('ctx-agv-charge')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Sent ${data.name || 'AGV'} to Fast-Charging Dock`);
        });
        document.getElementById('ctx-agv-lift')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Lifted forks on ${data.name || 'AGV'}`);
        });
        document.getElementById('ctx-agv-lower')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showInfo(`Lowered forks on ${data.name || 'AGV'}`);
        });
        document.getElementById('ctx-agv-move')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleMove();
        });
        document.getElementById('ctx-agv-rotate')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.rotateObject();
        });
        document.getElementById('ctx-agv-follow')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (this.cameraController && objectInstance.getGroup) {
                const worldPos = new THREE.Vector3();
                objectInstance.getGroup().getWorldPosition(worldPos);
                this.cameraController.viewFrom({ x: worldPos.x, y: 2.2, z: worldPos.z }, { x: worldPos.x + 3.8, y: 5.2, z: worldPos.z + 3.8 });
            }
        });
    }

    showConveyorContextMenu(clientX, clientY, objectInstance) {
        const menu = this.ensureContextMenuElement();
        const data = objectInstance?.data || {};

        menu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-git-merge-line" style="color:#0284c7;"></i>
                    <span>${data.name || 'Conveyor Line'}</span>
                </div>
                <div class="dt-ctx-subtitle">${data.direction || 'Inbound'} Flow · ${data.throughput || 420} Cartons/hr</div>
            </div>
            <div class="dt-ctx-item" id="ctx-conv-toggle">
                <i class="ri-play-circle-line" style="color:#16a34a;"></i>
                <span>Start / Pause Conveyor Motor</span>
            </div>
            <div class="dt-ctx-item" id="ctx-conv-reverse">
                <i class="ri-repeat-line" style="color:#0284c7;"></i>
                <span>Reverse Flow Direction</span>
            </div>
            <div class="dt-ctx-item" id="ctx-conv-spawn">
                <i class="ri-box-3-line" style="color:#f59e0b;"></i>
                <span>+ Spawn Carton Load on Belt</span>
            </div>
            <div class="dt-ctx-item" id="ctx-conv-clear">
                <i class="ri-brush-line" style="color:#64748b;"></i>
                <span>Clear Belt &amp; Reset Photo-Eye Jams</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-conv-focus">
                <i class="ri-focus-3-line"></i>
                <span>Focus Camera on Conveyor</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-conv-toggle')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Toggled motor drive for ${data.name || 'Conveyor'}`);
        });
        document.getElementById('ctx-conv-reverse')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showInfo(`Reversed conveyor direction`);
        });
        document.getElementById('ctx-conv-spawn')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Spawned active parcel on conveyor belt`);
        });
        document.getElementById('ctx-conv-clear')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showInfo(`Cleared belt and verified sensor alignment`);
        });
        document.getElementById('ctx-conv-focus')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (this.cameraController && objectInstance.getGroup) {
                const worldPos = new THREE.Vector3();
                objectInstance.getGroup().getWorldPosition(worldPos);
                this.cameraController.viewFrom({ x: worldPos.x, y: 2.0, z: worldPos.z }, { x: worldPos.x + 4.5, y: 5.5, z: worldPos.z + 4.5 });
            }
        });
    }

    showTruckContextMenu(clientX, clientY, objectInstance) {
        const menu = this.ensureContextMenuElement();
        const data = objectInstance?.data || {};

        menu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-truck-line" style="color:#2563eb;"></i>
                    <span>${data.name || 'Delivery Truck'}</span>
                </div>
                <div class="dt-ctx-subtitle">${data.carrier || 'Logistics Carrier'} · ${data.dockBay || 'Dock Bay'}</div>
            </div>
            <div class="dt-ctx-item" id="ctx-truck-door">
                <i class="ri-door-lock-line" style="color:#2563eb;"></i>
                <span>Open / Close Dock Sectional Door</span>
            </div>
            <div class="dt-ctx-item" id="ctx-truck-unload">
                <i class="ri-download-2-line" style="color:#16a34a;"></i>
                <span>Start Inbound Pallet Unloading</span>
            </div>
            <div class="dt-ctx-item" id="ctx-truck-load">
                <i class="ri-upload-2-line" style="color:#0284c7;"></i>
                <span>Start Outbound Order Loading</span>
            </div>
            <div class="dt-ctx-item" id="ctx-truck-dispatch">
                <i class="ri-check-double-line" style="color:#ea580c;"></i>
                <span>Clear Departure Clearance</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-truck-focus">
                <i class="ri-focus-3-line"></i>
                <span>Focus Camera on Dock Bay</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-truck-door')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Toggled dock door at ${data.dockBay || 'Dock Bay'}`);
        });
        document.getElementById('ctx-truck-unload')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Started inbound unloading for ${data.name || 'Truck'}`);
        });
        document.getElementById('ctx-truck-load')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess(`Started outbound loading for ${data.name || 'Truck'}`);
        });
        document.getElementById('ctx-truck-dispatch')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showWarning(`Granted departure clearance to ${data.name || 'Truck'}`);
        });
        document.getElementById('ctx-truck-focus')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (this.cameraController && objectInstance.getGroup) {
                const worldPos = new THREE.Vector3();
                objectInstance.getGroup().getWorldPosition(worldPos);
                this.cameraController.viewFrom({ x: worldPos.x, y: 3.5, z: worldPos.z }, { x: worldPos.x + 7.5, y: 7.5, z: worldPos.z + 7.5 });
            }
        });
    }

    showWorkstationContextMenu(clientX, clientY, objectInstance) {
        const menu = this.ensureContextMenuElement();
        const data = objectInstance?.data || {};

        menu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-tools-line" style="color:#059669;"></i>
                    <span>${data.name || 'Packing Workstation'}</span>
                </div>
                <div class="dt-ctx-subtitle">${data.worker || 'Logistics Staff'} · ${data.throughput || 128} UPH</div>
            </div>
            <div class="dt-ctx-item" id="ctx-ws-pickpack">
                <i class="ri-box-3-line" style="color:#059669;"></i>
                <span>Assign High-Speed Pick &amp; Pack</span>
            </div>
            <div class="dt-ctx-item" id="ctx-ws-qa">
                <i class="ri-shield-check-line" style="color:#16a34a;"></i>
                <span>Assign Strict QA &amp; Inspection</span>
            </div>
            <div class="dt-ctx-item" id="ctx-ws-break">
                <i class="ri-cup-line" style="color:#64748b;"></i>
                <span>Set Station on Break</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-ws-focus">
                <i class="ri-focus-3-line"></i>
                <span>Focus Camera on Workstation</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-ws-pickpack')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess('Assigned Pick & Pack role to workstation');
        });
        document.getElementById('ctx-ws-qa')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showSuccess('Assigned Quality Inspection & Audit role');
        });
        document.getElementById('ctx-ws-break')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (window.UIToast) window.UIToast.showInfo('Station set to break status');
        });
        document.getElementById('ctx-ws-focus')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (this.cameraController && objectInstance.getGroup) {
                const worldPos = new THREE.Vector3();
                objectInstance.getGroup().getWorldPosition(worldPos);
                this.cameraController.viewFrom({ x: worldPos.x, y: 2.0, z: worldPos.z }, { x: worldPos.x + 3.8, y: 4.8, z: worldPos.z + 3.8 });
            }
        });
    }

    showRackContextMenu(clientX, clientY, objectInstance) {
        const menu = this.ensureContextMenuElement();
        const data = objectInstance?.data || {};
        const name = data.name || 'Warehouse Rack';
        const zone = data.zone || 'Storage Zone';

        let editSectionHtml = '';
        if (this.isEditMode) {
            editSectionHtml = `
                <div class="dt-ctx-item" id="ctx-action-add-floor">
                    <i class="ri-stack-line" style="color:#0284c7;"></i>
                    <span>Add Floor Level (+1 Floor)</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-rem-floor">
                    <i class="ri-indeterminate-circle-line" style="color:#ef4444;"></i>
                    <span>Delete Top Floor (-1 Floor)</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-add-box">
                    <i class="ri-box-3-line" style="color:#16a34a;"></i>
                    <span>Add Box Cargo (+Box Load)</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-edit">
                    <i class="ri-pencil-line"></i>
                    <span>Edit Dimensions, Slots & Floors</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-move">
                    <i class="ri-drag-move-fill"></i>
                    <span>Move 3D Position</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-duplicate">
                    <i class="ri-file-copy-line"></i>
                    <span>Duplicate Rack</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-rotate">
                    <i class="ri-refresh-line"></i>
                    <span>Rotate 90°</span>
                </div>
                <div class="dt-ctx-item danger" id="ctx-action-delete">
                    <i class="ri-delete-bin-line"></i>
                    <span>Delete Entire Rack</span>
                </div>
                <div class="dt-ctx-divider"></div>
                <div class="dt-ctx-item" id="ctx-action-extent">
                    <i class="ri-aspect-ratio-line"></i>
                    <span>Extend Warehouse Area</span>
                </div>
            `;
        } else {
            editSectionHtml = `
                <div class="dt-ctx-lock-banner">
                    <div style="display:flex; align-items:center; gap:4px; font-weight:700;">
                        <i class="ri-lock-line"></i> Edit Mode: OFF
                    </div>
                    <div style="font-size:10px; color:#b45309;">Enable Edit Mode to customize floors, dimensions, or boxes.</div>
                    <button class="dt-ctx-lock-btn" id="ctx-btn-enable-edit">
                        <i class="ri-edit-2-line"></i> Turn ON Edit Mode
                    </button>
                </div>
                <div class="dt-ctx-item" id="ctx-action-view">
                    <i class="ri-eye-line"></i>
                    <span>View Rack Properties</span>
                </div>
                <div class="dt-ctx-item" id="ctx-action-products">
                    <i class="ri-box-3-line"></i>
                    <span>Inspect Stored Products</span>
                </div>
            `;
        }

        menu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-archive-line" style="color:#0284c7;"></i>
                    <span>${name}</span>
                </div>
                <div class="dt-ctx-subtitle">${zone} · ${data.numTiers || data.tiers || 3} Floors ${data.capacity ? `· ${data.capacity} Units` : ''}</div>
            </div>
            ${editSectionHtml}
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-action-focus">
                <i class="ri-focus-3-line"></i>
                <span>Focus Camera View</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-action-add-floor')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleAddFloor();
        });
        document.getElementById('ctx-action-rem-floor')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleRemoveFloor();
        });
        document.getElementById('ctx-action-add-box')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleAddBox();
        });
        document.getElementById('ctx-action-edit')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleEdit();
        });
        document.getElementById('ctx-action-move')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleMove();
        });
        document.getElementById('ctx-action-duplicate')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleDuplicate();
        });
        document.getElementById('ctx-action-rotate')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.rotateObject();
        });
        document.getElementById('ctx-action-delete')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.handleDelete();
        });
        document.getElementById('ctx-action-extent')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.openWarehouseExtentEditor();
        });
        document.getElementById('ctx-btn-enable-edit')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.setEditMode(true);
            this.handleEdit();
        });
        document.getElementById('ctx-action-view')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (this.drawer && objectInstance.data) {
                this.drawer.show(objectInstance.data);
            }
        });
        document.getElementById('ctx-action-products')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.showHoverCard(objectInstance, clientX, clientY);
        });
        document.getElementById('ctx-action-focus')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (this.cameraController && objectInstance.getGroup) {
                const worldPos = new THREE.Vector3();
                objectInstance.getGroup().getWorldPosition(worldPos);
                this.cameraController.viewFrom(
                    { x: worldPos.x, y: 2.8, z: worldPos.z },
                    { x: worldPos.x + 4.2, y: 6.5, z: worldPos.z + 3.2 }
                );
            }
        });
    }

    handleColdChamberTemp(temp) {
        if (!this.selectedObject) return;
        if (typeof this.selectedObject.setTemperature === 'function') {
            this.selectedObject.setTemperature(temp);
        } else if (this.selectedObject.data) {
            this.selectedObject.data.temp = temp;
            this.selectedObject.data.targetTemp = temp - 1.0;
        }
        if (this.drawer) this.drawer.show(this.selectedObject.data, this.isEditMode);
        if (window.UIToast) window.UIToast.showSuccess(`Cold Storage Chamber setpoint updated to ${temp.toFixed(1)}°C`);
    }

    handleColdChamberDoor() {
        if (!this.selectedObject) return;
        if (typeof this.selectedObject.toggleDoor === 'function') {
            this.selectedObject.toggleDoor();
        } else if (this.selectedObject.data) {
            this.selectedObject.data.doorOpen = !this.selectedObject.data.doorOpen;
        }
        const state = this.selectedObject.data?.doorOpen ? 'Open (85°)' : 'Closed & Sealed';
        if (this.drawer) this.drawer.show(this.selectedObject.data, this.isEditMode);
        if (window.UIToast) window.UIToast.showInfo(`Cold Room Chamber door is now ${state}`);
    }

    handleColdChamberFans() {
        if (!this.selectedObject) return;
        if (typeof this.selectedObject.toggleFans === 'function') {
            this.selectedObject.toggleFans();
        } else if (this.selectedObject.data) {
            this.selectedObject.data.fansRunning = !this.selectedObject.data.fansRunning;
        }
        const state = this.selectedObject.data?.fansRunning ? 'ACTIVE' : 'OFF';
        if (this.drawer) this.drawer.show(this.selectedObject.data, this.isEditMode);
        if (window.UIToast) window.UIToast.showSuccess(`Evaporator cooling fans are now ${state}`);
    }

    handleColdChamberDefrost() {
        if (!this.selectedObject) return;
        if (this.selectedObject.data) {
            this.selectedObject.data.temp = 0.5;
            this.selectedObject.data.defrostActive = true;
        }
        if (this.drawer) this.drawer.show(this.selectedObject.data, this.isEditMode);
        if (window.UIToast) window.UIToast.showWarning(`Initiated 15-minute evaporator defrost heating cycle`);
    }

    showFloorContextMenu(clientX, clientY) {
        if (!this.contextMenu) {
            this.contextMenu = document.createElement('div');
            this.contextMenu.id = 'dt-3d-context-menu';
            this.contextMenu.className = 'dt-context-menu';
            document.body.appendChild(this.contextMenu);
        }

        const dims = this.warehouseScene ? this.warehouseScene.getWarehouseDimensions() : { length: 38, width: 28 };
        const area = (dims.length * dims.width).toFixed(0);

        this.contextMenu.innerHTML = `
            <div class="dt-ctx-header">
                <div class="dt-ctx-title">
                    <i class="ri-building-4-line" style="color:#0284c7;"></i>
                    <span>Warehouse Floor (${this.warehouseScene?.currentWarehouseCode || 'WH-GEN-01'})</span>
                </div>
                <div class="dt-ctx-subtitle">${dims.length}m × ${dims.width}m · ${area} m² Total Area</div>
            </div>
            <div class="dt-ctx-item" id="ctx-floor-extend">
                <i class="ri-aspect-ratio-line"></i>
                <span>Extend Warehouse Area</span>
                <span class="dt-ctx-badge">${this.isEditMode ? 'Active' : 'Edit'}</span>
            </div>
            <div class="dt-ctx-item" id="ctx-floor-toggle-edit">
                <i class="ri-edit-2-line"></i>
                <span>${this.isEditMode ? 'Turn OFF Edit Mode' : 'Turn ON Edit Mode'}</span>
            </div>
            <div class="dt-ctx-divider"></div>
            <div class="dt-ctx-item" id="ctx-floor-zoom-aerial">
                <i class="ri-fullscreen-line" style="color:#0284c7;"></i>
                <span>Wide Aerial Bird's Eye View</span>
            </div>
            <div class="dt-ctx-item" id="ctx-floor-zoom-topdown">
                <i class="ri-compass-3-line" style="color:#16a34a;"></i>
                <span>Top-Down Blueprint Plan View</span>
            </div>
            <div class="dt-ctx-item" id="ctx-floor-reset-cam">
                <i class="ri-home-4-line"></i>
                <span>Fit Warehouse in View</span>
            </div>
        `;

        this.positionContextMenu(clientX, clientY);

        document.getElementById('ctx-floor-extend')?.addEventListener('click', () => {
            this.hideContextMenu();
            if (!this.isEditMode) this.setEditMode(true);
            this.openWarehouseExtentEditor();
        });
        document.getElementById('ctx-floor-toggle-edit')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.toggleEditMode();
        });
        document.getElementById('ctx-floor-zoom-aerial')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.cameraController?.zoomAerial();
        });
        document.getElementById('ctx-floor-zoom-topdown')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.cameraController?.zoomTopDown();
        });
        document.getElementById('ctx-floor-reset-cam')?.addEventListener('click', () => {
            this.hideContextMenu();
            this.cameraController?.reset();
        });
    }

    positionContextMenu(clientX, clientY) {
        if (!this.contextMenu) return;
        this.contextMenu.style.display = 'flex';

        const menuW = 240;
        const menuH = 260;
        let x = clientX + 4;
        let y = clientY + 4;

        if (x + menuW > window.innerWidth - 10) x = clientX - menuW - 4;
        if (y + menuH > window.innerHeight - 10) y = clientY - menuH - 4;

        this.contextMenu.style.left = `${Math.max(10, x)}px`;
        this.contextMenu.style.top = `${Math.max(10, y)}px`;
    }

    hideContextMenu() {
        if (this.contextMenu) {
            this.contextMenu.style.display = 'none';
        }
    }

    initDrawerCallbacks() {
        if (!this.drawer) return;

        this.drawer.setSaveCallback((updatedData) => {
            if (!this.selectedObject) return;
            this.selectedObject.data = { ...this.selectedObject.data, ...updatedData };
            if (this.selectedObject.group) {
                this.selectedObject.group.name = updatedData.name;
            }
            if (typeof this.selectedObject.setDimensions === 'function') {
                this.selectedObject.setDimensions(updatedData);
            } else if (typeof this.selectedObject.rebuildMesh === 'function') {
                this.selectedObject.rebuildMesh();
            }
            this.warehouseScene?.persistCurrentWarehouseLayout();
            if (window.UIToast) {
                window.UIToast.showSuccess(`Updated ${updatedData.name} properties & architecture`);
            }
        });

        this.drawer.setLiveUpdateCallback?.((updatedData) => {
            this.handleLiveUpdate(updatedData);
        });

        this.drawer.setActionCallback((action, payload) => {
            if (action === 'move') this.handleMove();
            else if (action === 'duplicate') this.handleDuplicate();
            else if (action === 'delete') this.handleDelete();
            else if (action === 'rotate') this.rotateObject();
            else if (action === 'add_floor') this.handleAddFloor();
            else if (action === 'remove_floor') this.handleRemoveFloor(payload?.floor);
            else if (action === 'delete_floor') this.handleDeleteFloor(payload?.floor);
            else if (action === 'add_box') this.handleAddBox();
            else if (action === 'remove_box') this.handleRemoveBox();
            else if (action === 'delete_box' || action === 'clear_slot') this.handleClearSlot(payload?.floor, payload?.slot);
            else if (action === 'delete_slot_layer') this.handleDeleteSlotLayer(payload?.floor, payload?.slot, payload?.layer);
            else if (action === 'add_slot_layer') this.handleAddSlotLayer(payload?.floor, payload?.slot);
            else if (action === 'cycle_slot' && payload) {
                this.handleCycleSlot(payload.floor, payload.slot);
            }
            // ❄️ Cold Chamber Actions
            else if (action === 'set_temperature') {
                this.handleColdChamberTemp(payload?.temp || -4.1);
            } else if (action === 'trigger_defrost') {
                this.handleColdChamberDefrost();
            } else if (action === 'toggle_door') {
                this.handleColdChamberDoor();
            } else if (action === 'toggle_fans') {
                this.handleColdChamberFans();
            } else if (action === 'haccp_audit') {
                if (window.UIToast) window.UIToast.showSuccess('Generated Cold-Chain GDP/FDA compliance certification log');
            } else if (action === 'focus_shelf') {
                const shelfId = payload?.shelfId || 107;
                const targetShelf = this.warehouseScene?.objectsMap?.get(`rack_${shelfId}`);
                if (targetShelf) {
                    this.selectObject(targetShelf);
                    this.drawer?.show(targetShelf.data, this.isEditMode);
                }
            }
            // 🚜 Vehicle / AGV Actions
            else if (action === 'dispatch_mission') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.status = 'Moving (En Route)';
                    this.selectedObject.data.mission = 'Aisle B Pick ➔ Dock Bay 2 Staging';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Dispatched ${this.selectedObject?.data?.name || 'AGV'} to Dock Bay 2`);
            } else if (action === 'charge_battery') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.status = 'Charging (Fast-Dock)';
                    this.selectedObject.data.battery = '100%';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Fast-charge initialized. Battery replenished to 100%`);
            } else if (action === 'lift_forks') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.forkElevation = Math.min(3.5, (parseFloat(this.selectedObject.data.forkElevation) || 1.2) + 0.5).toFixed(1);
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Forks lifted to ${this.selectedObject?.data?.forkElevation || '1.7'}m elevation`);
            } else if (action === 'lower_forks') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.forkElevation = '0.0';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showInfo('Forks lowered to ground level (0.0m)');
            } else if (action === 'follow_vehicle') {
                if (this.cameraController && this.selectedObject?.getGroup) {
                    const worldPos = new THREE.Vector3();
                    this.selectedObject.getGroup().getWorldPosition(worldPos);
                    this.cameraController.viewFrom({ x: worldPos.x, y: 2.2, z: worldPos.z }, { x: worldPos.x + 3.8, y: 5.2, z: worldPos.z + 3.8 });
                }
            }
            // 🔄 Conveyor Actions
            else if (action === 'toggle_conveyor') {
                if (this.selectedObject?.data) {
                    const running = this.selectedObject.data.status?.toLowerCase().includes('run');
                    this.selectedObject.data.status = running ? 'Stopped' : 'Running';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Conveyor motor drive ${this.selectedObject?.data?.status || 'Toggled'}`);
            } else if (action === 'reverse_conveyor') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.direction = this.selectedObject.data.direction === 'Inbound' ? 'Outbound' : 'Inbound';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showInfo(`Conveyor flow reversed to ${this.selectedObject?.data?.direction || 'Opposite'}`);
            } else if (action === 'spawn_box') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.cartons = (this.selectedObject.data.cartons || 2) + 1;
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess('Active parcel spawned on conveyor belt');
            } else if (action === 'clear_conveyor') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.cartons = 0;
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showInfo('Conveyor belt cleared and sensors calibrated');
            }
            // 🚛 Truck / Dock Bay Actions
            else if (action === 'toggle_dock_door') {
                if (window.UIToast) window.UIToast.showSuccess(`Toggled dock door at ${this.selectedObject?.data?.dockBay || 'Dock Bay'}`);
            } else if (action === 'start_unloading') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.status = 'Inbound Unloading';
                    this.selectedObject.data.loadProgress = Math.max(0, (this.selectedObject.data.loadProgress || 50) - 20);
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Started pallet unloading from ${this.selectedObject?.data?.name || 'Trailer'}`);
            } else if (action === 'start_loading') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.status = 'Outbound Loading';
                    this.selectedObject.data.loadProgress = Math.min(100, (this.selectedObject.data.loadProgress || 50) + 20);
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Started cargo loading for ${this.selectedObject?.data?.name || 'Trailer'}`);
            } else if (action === 'dispatch_truck') {
                if (this.selectedObject?.data) {
                    this.selectedObject.data.status = 'Departure Clearance Granted';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showWarning(`Granted departure clearance to ${this.selectedObject?.data?.name || 'Trailer'}`);
            }
            // 🛠️ Workstation / Staff Actions
            else if (action === 'assign_role') {
                const role = payload?.role || 'Pick & Pack';
                if (this.selectedObject?.data) {
                    this.selectedObject.data.role = role;
                    this.selectedObject.data.status = role === 'Break' ? 'On Break' : 'Active';
                    this.drawer?.show(this.selectedObject.data, this.isEditMode);
                }
                if (window.UIToast) window.UIToast.showSuccess(`Assigned role: ${role}`);
            }
        });
    }

    handleDeleteSlotLayer(floorNum, slotNum, layerNum = null) {
        if (!this.selectedObject) return;
        const res = (typeof this.selectedObject.deleteSlotLayer === 'function')
            ? this.selectedObject.deleteSlotLayer(floorNum, slotNum, layerNum)
            : null;

        this.warehouseScene?.persistCurrentWarehouseLayout();
        if (this.drawer) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
        if (window.UIToast) {
            const count = res ? res.count : 0;
            if (count === 0) {
                window.UIToast.showInfo(`Deleted Box from Floor ${floorNum}, Bay ${slotNum} (Now Empty)`);
            } else {
                window.UIToast.showSuccess(`Deleted Box #${layerNum || (count + 1)} from Floor ${floorNum}, Bay ${slotNum} (${count} layer${count > 1 ? 's' : ''} remaining)`);
            }
        }
    }

    handleAddSlotLayer(floorNum, slotNum) {
        if (!this.selectedObject) return;
        const res = (typeof this.selectedObject.addSlotLayer === 'function')
            ? this.selectedObject.addSlotLayer(floorNum, slotNum)
            : null;

        this.warehouseScene?.persistCurrentWarehouseLayout();
        if (this.drawer) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
        if (window.UIToast) {
            const count = res ? res.count : 1;
            window.UIToast.showSuccess(`Added Box Layer to Floor ${floorNum}, Bay ${slotNum} (${count} layer${count > 1 ? 's' : ''} total)`);
        }
    }

    handleClearSlot(floorNum, slotNum) {
        if (!this.selectedObject) return;
        if (typeof this.selectedObject.deleteBox === 'function') {
            this.selectedObject.deleteBox(floorNum, slotNum);
        } else if (typeof this.selectedObject.clearSlot === 'function') {
            this.selectedObject.clearSlot(floorNum, slotNum);
        }

        this.warehouseScene?.persistCurrentWarehouseLayout();
        if (this.drawer) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
        if (window.UIToast) {
            window.UIToast.showInfo(`Cleared all cargo from Floor ${floorNum}, Bay ${slotNum}`);
        }
    }

    handleDeleteFloor(floorNum = null) {
        if (!this.isEditMode) {
            this.setEditMode(true);
        }
        if (!this.selectedObject || typeof this.selectedObject.removeFloor !== 'function') return;

        const currentTiers = this.selectedObject.data?.numTiers || 3;
        if (currentTiers <= 1) {
            if (window.UIToast) {
                window.UIToast.showInfo('Minimum 1 shelf floor required.');
            }
            return;
        }

        const targetFloor = floorNum || currentTiers;
        const success = this.selectedObject.removeFloor(targetFloor);
        if (success) {
            this.updateToolbarPosition();
            this.warehouseScene?.persistCurrentWarehouseLayout();
            if (this.drawer) {
                this.drawer.show(this.selectedObject.data, this.isEditMode);
            }
            if (window.UIToast) {
                window.UIToast.showSuccess(`Deleted Floor ${targetFloor} from ${this.selectedObject.data?.name || 'Rack'} (${this.selectedObject.data?.numTiers} Floors remaining)`);
            }
        }
    }

    handleDeleteBox(floorNum, slotNum) {
        this.handleClearSlot(floorNum, slotNum);
    }

    handleCycleSlot(floorNum, slotNum) {
        if (!this.selectedObject || typeof this.selectedObject.cycleSlotBox !== 'function') return;
        const res = this.selectedObject.cycleSlotBox(floorNum, slotNum);
        this.warehouseScene?.persistCurrentWarehouseLayout();
        if (this.drawer) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
        if (window.UIToast) {
            const count = res ? res.count : 0;
            if (count === 0) {
                window.UIToast.showInfo(`Floor ${floorNum}, Bay ${slotNum} cleared (Empty)`);
            } else {
                window.UIToast.showSuccess(`Floor ${floorNum}, Bay ${slotNum}: ${count} layer${count > 1 ? 's' : ''} placed`);
            }
        }
    }

    handleAddFloor() {
        if (!this.isEditMode) {
            this.setEditMode(true);
        }
        if (!this.selectedObject || typeof this.selectedObject.addFloor !== 'function') return;

        const success = this.selectedObject.addFloor();
        if (success) {
            this.warehouseScene?.persistCurrentWarehouseLayout();
            if (this.drawer) {
                this.drawer.show(this.selectedObject.data, this.isEditMode);
            }
            if (window.UIToast) {
                window.UIToast.showSuccess(`Added Floor on Top to ${this.selectedObject.data.name} (${this.selectedObject.data.numTiers} Floors Total)`);
            }
        } else {
            if (window.UIToast) {
                window.UIToast.showInfo(`Maximum 7 shelf floors reached for this rack.`);
            }
        }
    }

    handleRemoveFloor(floorNum = null) {
        if (!this.isEditMode) {
            this.setEditMode(true);
        }
        if (!this.selectedObject || typeof this.selectedObject.removeFloor !== 'function') return;

        const success = this.selectedObject.removeFloor(floorNum);
        if (success) {
            this.warehouseScene?.persistCurrentWarehouseLayout();
            if (this.drawer) {
                this.drawer.show(this.selectedObject.data, this.isEditMode);
            }
            if (window.UIToast) {
                window.UIToast.showInfo(`Removed Floor from ${this.selectedObject.data.name} (${this.selectedObject.data.numTiers} Floors Total)`);
            }
        } else {
            if (window.UIToast) {
                window.UIToast.showInfo(`Minimum 1 shelf floor required.`);
            }
        }
    }

    handleAddBox() {
        if (!this.isEditMode) {
            this.setEditMode(true);
        }
        if (!this.selectedObject || typeof this.selectedObject.addBox !== 'function') return;

        const success = this.selectedObject.addBox();
        this.warehouseScene?.persistCurrentWarehouseLayout();
        if (this.drawer) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
        if (window.UIToast) {
            if (success) {
                window.UIToast.showSuccess(`Added Box / Pallet Cargo to ${this.selectedObject.data?.name || 'Rack'}`);
            } else {
                window.UIToast.showInfo(`All slots are at maximum 3-layer capacity. Use "+ Floor" to add another shelf floor!`);
            }
        }
    }

    handleRemoveBox() {
        if (!this.isEditMode) {
            this.setEditMode(true);
        }
        if (!this.selectedObject || typeof this.selectedObject.removeBox !== 'function') return;

        const success = this.selectedObject.removeBox();
        this.warehouseScene?.persistCurrentWarehouseLayout();
        if (this.drawer) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
        if (window.UIToast) {
            if (success) {
                window.UIToast.showInfo(`Reduced cargo box from ${this.selectedObject.data?.name || 'Rack'}`);
            } else {
                window.UIToast.showInfo(`Rack is already empty of cargo.`);
            }
        }
    }

    handleLiveUpdate(updatedData) {
        if (!this.selectedObject || typeof this.selectedObject.setDimensions !== 'function') return;
        this.selectedObject.setDimensions(updatedData);
    }

    onPointerMove(event) {
        if (!this.productCardsEnabled || event.target !== this.container.querySelector('canvas')) {
            this.hoveredObject = null;
            this.hideHoverCard();
            this.hideBoxInspectCard();
            this.container.style.cursor = 'default';
            return;
        }

        const intersect = this.raycaster.cast(event, this.container);
        if (intersect && intersect.object) {
            // 1. Check if hovering directly on an individual cargo box
            let boxObj = intersect.object;
            while (boxObj && (!boxObj.userData || !boxObj.userData.isBox) && boxObj.parent && boxObj !== this.scene) {
                boxObj = boxObj.parent;
            }

            if (boxObj && boxObj.userData && boxObj.userData.isBox) {
                this.hideHoverCard();
                this.showBoxInspectCard(boxObj.userData, event.clientX, event.clientY);
                this.container.style.cursor = 'pointer';
                return;
            }

            // 2. Otherwise check if hovering directly over a rack body
            let curr = intersect.object;
            while (curr && (!curr.userData || !curr.userData.instance) && curr.parent) {
                curr = curr.parent;
            }

            if (curr && curr.userData && curr.userData.instance) {
                const instance = curr.userData.instance;
                const isRack = curr.userData.type === 'rack' || 
                               instance instanceof RackObject || 
                               instance.type === 'rack' || 
                               (instance.data && instance.data.type === 'rack') ||
                               (typeof instance.id === 'number' && instance.id >= 101 && instance.id <= 120);

                if (isRack) {
                    this.hideBoxInspectCard();
                    this.hoveredObject = instance;
                    this.showHoverCard(instance, event.clientX, event.clientY);
                    this.container.style.cursor = 'pointer';
                    return;
                }
            }
        }

        // When cursor leaves rack's body, immediately hide product cards
        this.hoveredObject = null;
        this.hideHoverCard();
        this.hideBoxInspectCard();
        this.container.style.cursor = 'default';
    }

    showBoxInspectCard(boxData, clientX, clientY) {
        if (!boxData || !this.productCardsEnabled) {
            this.hideBoxInspectCard();
            return;
        }

        if (!this.boxInspectHud) {
            this.boxInspectHud = document.createElement('div');
            this.boxInspectHud.id = 'dt-box-inspect-hud';
            this.boxInspectHud.className = 'dt-box-inspect-hud';
            document.body.appendChild(this.boxInspectHud);
        }

        const prod = boxData.product || {};
        const floor = boxData.floor || 1;
        const slot = boxData.slot || 1;
        const layer = boxData.layer || 1;
        const rackName = boxData.rackName || 'Rack';
        const batch = boxData.batch || `LOT-2026-F${floor}S${slot}`;
        const expiry = boxData.expiry || '2028-06';
        const sku = boxData.sku || `SKU-F${floor}S${slot}`;
        const temp = boxData.storageTemp || 'Ambient (18-24°C)';
        const qty = prod.stockQty ? `${(prod.stockQty).toLocaleString()} Units` : '1,000 Units';

        const thumbHtml = prod.photo ? `<img src="${prod.photo}" alt="${prod.name || 'Product'}" class="dt-box-hud-thumb">` : `<div class="dt-box-hud-thumb" style="display:flex;align-items:center;justify-content:center;font-size:24px;background:#e0f2fe;color:#0284c7;">📦</div>`;

        this.boxInspectHud.innerHTML = `
            <div class="dt-box-hud-header">
                <span class="dt-box-hud-pos-pill">
                    <i class="ri-box-3-line"></i> Floor ${floor} · Bay ${slot} · Box #${layer}
                </span>
                <span class="status-pill green" style="font-size:9px; padding:1px 6px;">VERIFIED STOCK</span>
            </div>

            <div class="dt-box-hud-content">
                ${thumbHtml}
                <div class="dt-box-hud-info">
                    <div class="dt-box-hud-title">${prod.name || 'Stored Inventory Cargo'}</div>
                    <div class="dt-box-hud-cat">${prod.category || prod.commonUse || 'Industrial Cargo'}</div>
                    <div style="font-size:10px; color:#475569; font-weight:600;">${prod.dosage || prod.form || 'Standard Unit Pack'}</div>
                </div>
            </div>

            <div class="dt-box-hud-specs-grid">
                <div class="dt-box-hud-spec-item">
                    <span class="dt-box-hud-spec-label">SKU CODE</span>
                    <span class="dt-box-hud-spec-val" style="font-family:monospace; color:#0284c7;">${sku}</span>
                </div>
                <div class="dt-box-hud-spec-item">
                    <span class="dt-box-hud-spec-label">BATCH / LOT</span>
                    <span class="dt-box-hud-spec-val" style="font-family:monospace;">${batch}</span>
                </div>
                <div class="dt-box-hud-spec-item">
                    <span class="dt-box-hud-spec-label">STORAGE TEMP</span>
                    <span class="dt-box-hud-spec-val">${temp}</span>
                </div>
                <div class="dt-box-hud-spec-item">
                    <span class="dt-box-hud-spec-label">EXPIRY DATE</span>
                    <span class="dt-box-hud-spec-val" style="color:#16a34a;">${expiry}</span>
                </div>
            </div>

            <div class="dt-box-hud-footer">
                <span><i class="ri-map-pin-2-line"></i> ${rackName}</span>
                <span style="color:#0284c7; font-weight:700;"><i class="ri-cursor-line"></i> Click box to select shelf</span>
            </div>
        `;

        this.updateBoxInspectHudPosition(clientX, clientY);
        this.boxInspectHud.style.display = 'flex';
    }

    updateBoxInspectHudPosition(clientX, clientY) {
        if (!this.boxInspectHud) return;
        const w = 320;
        const h = 210;
        let x = clientX + 16;
        let y = clientY + 16;
        if (x + w > window.innerWidth - 15) x = clientX - w - 16;
        if (y + h > window.innerHeight - 15) y = clientY - h - 16;
        this.boxInspectHud.style.left = `${Math.max(10, x)}px`;
        this.boxInspectHud.style.top = `${Math.max(10, y)}px`;
    }

    hideBoxInspectCard() {
        if (this.boxInspectHud) {
            this.boxInspectHud.style.display = 'none';
        }
    }

    showHoverCard(objectInstance, clientX, clientY) {
        if (!objectInstance || !this.productCardsEnabled) {
            this.hideHoverCard();
            return;
        }

        const isRack = (objectInstance instanceof RackObject) ||
                       (objectInstance.type === 'rack') ||
                       (objectInstance.data && objectInstance.data.type === 'rack') ||
                       (objectInstance.id && String(objectInstance.id).toLowerCase().includes('rack')) ||
                       (typeof objectInstance.id === 'number' && objectInstance.id >= 101 && objectInstance.id <= 120);

        if (!isRack) {
            this.hideHoverCard();
            return;
        }

        if (!this.hoverCard) {
            this.hoverCard = document.createElement('div');
            this.hoverCard.id = 'dt-rack-hover-card';
            this.hoverCard.className = 'dt-rack-hover-card';
            document.body.appendChild(this.hoverCard);
        }

        const data = objectInstance.data || {};
        let products = data.products;
        if (!Array.isArray(products) || products.length === 0) {
            const whCode = this.warehouseScene ? this.warehouseScene.currentWarehouseCode : 'WH-GEN-01';
            products = getProductsForRack(objectInstance.id, whCode);
            data.products = products;
        }

        let tempBadge = '';
        const isColdRack = (data.zone && data.zone.toLowerCase().includes('cold')) ||
                           (data.name && (data.name.toLowerCase().includes('cold') || data.name.toLowerCase().includes('chill') || data.name.toLowerCase().includes('dairy') || data.name.toLowerCase().includes('produce')));

        if (data.name && data.name.includes('-25')) {
            tempBadge = '<span style="font-size:9.5px; font-weight:700; color:#0284c7; background:#e0f2fe; padding:2px 6px; border-radius:4px;"><i class="ri-temp-cold-line"></i> -25.2°C Cryo</span>';
        } else if (data.name && data.name.includes('2-8')) {
            tempBadge = '<span style="font-size:9.5px; font-weight:700; color:#0284c7; background:#e0f2fe; padding:2px 6px; border-radius:4px;"><i class="ri-temp-cold-line"></i> 2-8°C Vault</span>';
        } else if (isColdRack) {
            tempBadge = '<span style="font-size:9.5px; font-weight:700; color:#0284c7; background:#e0f2fe; padding:2px 6px; border-radius:4px;"><i class="ri-temp-cold-line"></i> 2-4°C Chilled</span>';
        } else if (data.zone && (data.zone.includes('ISO') || data.zone.includes('Cleanroom'))) {
            tempBadge = '<span style="font-size:9.5px; font-weight:700; color:#059669; background:#dcfce7; padding:2px 6px; border-radius:4px;"><i class="ri-shield-check-line"></i> ISO 7 Clean</span>';
        }

        const whCode = (this.warehouseScene?.currentWarehouseCode || '').toUpperCase();
        let sectionTitle = 'Stored Inventory Cargo';
        let useIcon = isColdRack ? 'ri-temp-cold-line' : 'ri-shopping-bag-3-line';
        if (whCode.includes('PHARMA')) {
            sectionTitle = 'Stored Pharmaceutical Products';
            useIcon = 'ri-heart-pulse-line';
        } else if (whCode.includes('COLD') || isColdRack) {
            sectionTitle = 'Stored Refrigerated Goods (2-4°C)';
            useIcon = 'ri-temp-cold-line';
        } else if (whCode.includes('FROST') || whCode.includes('FREEZ')) {
            sectionTitle = 'Sub-Zero Cryo Storage (-25°C)';
            useIcon = 'ri-snowy-line';
        } else if (whCode.includes('GRAIN')) {
            sectionTitle = 'Stored Agricultural Crops & Silo Grains';
            useIcon = 'ri-plant-line';
        } else if (whCode.includes('HAZMAT')) {
            sectionTitle = 'Stored Regulated Chemical Substances';
            useIcon = 'ri-alert-line';
        } else if (whCode.includes('FULFILL')) {
            sectionTitle = 'High-Velocity E-Commerce Inventory';
            useIcon = 'ri-box-3-line';
        }

        const productsHtml = (products && products.length) ? products.map(p => {
            const locSummary = getProductStorageSummary(p, products, data.numTiers || 3, 3, data.slots || {});
            return `
            <div class="dt-hover-product-card">
                <img src="${p.photo}" alt="${p.name}" class="dt-hover-product-thumb">
                <div class="dt-hover-product-info">
                    <div class="dt-hover-product-name">
                        <span>${p.name}</span>
                    </div>
                    <div>
                        <span class="dt-use-badge">
                            <i class="${useIcon}"></i> ${p.commonUse || 'Industrial Application'}
                        </span>
                    </div>
                    <div style="font-size: 9px; color: #0284c7; font-weight: 700; margin-top: 1px; display: flex; align-items: center; gap: 3px;">
                        <i class="ri-box-3-fill" style="font-size: 10px;"></i>
                        <span>${locSummary.locationText}</span>
                    </div>
                    <div class="dt-hover-meta-row" style="margin-top: 2px;">
                        <span class="dt-hover-sku">${p.sku || 'SKU'}</span>
                        <span class="dt-hover-qty">${(p.stockQty || 1000).toLocaleString()} ${p.sku && p.sku.includes('GRAIN') ? 'Bu' : 'Units'}</span>
                    </div>
                </div>
            </div>
            `;
        }).join('') : '<div style="font-size:11px; color:#94a3b8; font-style:italic;">No products assigned</div>';

        const prodCount = (products || []).length;
        this.hoverCard.className = 'dt-rack-hover-card';
        if (prodCount >= 4) {
            this.hoverCard.classList.add(prodCount > 6 ? 'is-extra-wide' : 'is-wide');
        } else if (prodCount >= 3) {
            this.hoverCard.classList.add('is-wide');
        }

        this.hoverCard.innerHTML = `
            <div class="dt-hover-header">
                <div>
                    <div class="dt-hover-title">
                        <i class="ri-archive-line" style="color:#2563eb;"></i>
                        <span>${data.name || 'Warehouse Rack'}</span>
                    </div>
                    <div style="font-size: 10px; color: #64748b; margin-top: 2px;">
                        <i class="ri-map-pin-line"></i> ${data.location || 'Bay Aisle'}
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                    <div style="display:flex; flex-direction:column; align-items:flex-end; gap:2px;">
                        <span class="dt-hover-zone">${data.zone || 'Storage Zone'}</span>
                        ${tempBadge}
                    </div>
                    <button type="button" class="dt-hover-close-btn" id="dt-hover-card-close-btn" title="Close" style="background:rgba(0,0,0,0.05); border:none; color:#475569; font-size:18px; cursor:pointer; width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; line-height:1;"><i class="ri-close-line"></i></button>
                </div>
            </div>

            <div class="dt-hover-products-title">
                <span>${sectionTitle}</span>
                <span>${(products || []).length} Product${(products || []).length === 1 ? '' : 's'}</span>
            </div>

            <div class="dt-hover-product-list">
                ${productsHtml}
            </div>

            <div class="dt-hover-footer">
                <i class="ri-cursor-line"></i> Click rack to select & inspect 3D properties
            </div>
        `;

        document.getElementById('dt-hover-card-close-btn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.hideHoverCard();
        });

        this.hoverCard.style.display = 'block';
        this.updateHoverCardPosition(clientX, clientY);
    }

    updateHoverCardPosition(clientX, clientY) {
        if (!this.hoverCard) return;

        const cardRect = this.hoverCard.getBoundingClientRect();
        const cardWidth = cardRect.width || (this.hoverCard.classList.contains('is-extra-wide') ? 780 : (this.hoverCard.classList.contains('is-wide') ? 640 : 360));
        const cardHeight = cardRect.height || 260;

        let posX = clientX + 20;
        let posY = clientY + 20;

        if (posX + cardWidth > window.innerWidth - 16) {
            posX = clientX - cardWidth - 20;
        }
        if (posY + cardHeight > window.innerHeight - 16) {
            posY = clientY - cardHeight - 20;
        }

        posX = Math.max(16, Math.min(window.innerWidth - cardWidth - 16, posX));
        posY = Math.max(16, Math.min(window.innerHeight - cardHeight - 16, posY));

        this.hoverCard.style.left = `${posX}px`;
        this.hoverCard.style.top = `${posY}px`;
    }

    hideHoverCard() {
        if (this.hoverCard) {
            this.hoverCard.style.display = 'none';
        }
    }

    onPointerDown(event) {
        // Ignore right clicks or clicks on UI elements
        if (event.button !== 0 || event.target !== this.container.querySelector('canvas')) return;

        const intersect = this.raycaster.cast(event, this.container);
        if (intersect && intersect.object) {
            // 1. Check if an individual box was clicked
            let boxObj = intersect.object;
            while (boxObj && (!boxObj.userData || !boxObj.userData.isBox) && boxObj.parent && boxObj !== this.scene) {
                boxObj = boxObj.parent;
            }

            if (boxObj && boxObj.userData && boxObj.userData.isBox) {
                const boxData = boxObj.userData;
                let targetInstance = boxData.instance;
                if (!targetInstance && boxData.rackId && this.warehouseScene?.objectsMap) {
                    targetInstance = this.warehouseScene.objectsMap.get(`rack_${boxData.rackId}`);
                }

                if (targetInstance) {
                    this.selectObject(targetInstance, event.clientX, event.clientY);
                } else if (this.drawer && boxData.product) {
                    this.deselectAll();
                    const prod = boxData.product;
                    this.drawer.show({
                        name: prod.name || 'Stored Cargo Box',
                        type: 'rack',
                        zone: boxData.zone || 'Storage Zone',
                        location: `Floor ${boxData.floor || 1}, Bay ${boxData.slot || 1}`,
                        products: [prod]
                    }, this.isEditMode);
                }

                if (this.productCardsEnabled) {
                    this.showBoxInspectCard(boxData, event.clientX, event.clientY);
                }

                if (window.UIToast) {
                    window.UIToast.showSuccess(`Inspecting Box: ${boxData.product?.name || 'Cargo Unit'} · Floor ${boxData.floor || 1}, Bay ${boxData.slot || 1} (Layer #${boxData.layer || 1})`);
                }
                return;
            }

            // 2. Generic object selection
            let curr = intersect.object;
            while (curr && (!curr.userData || !curr.userData.instance) && curr.parent) {
                curr = curr.parent;
            }

            if (curr && curr.userData && curr.userData.instance) {
                if (curr.userData.type === 'warehouse_floor' || curr.userData.type === 'warehouse_structure') {
                    if (this.isEditMode) {
                        this.openWarehouseExtentEditor();
                        return;
                    }
                }
                this.selectObject(curr.userData.instance, event.clientX, event.clientY);
                return;
            }
        }

        // Clicked empty space
        this.deselectAll();
    }

    selectObject(objectInstance, clientX = 0, clientY = 0) {
        if (!objectInstance) return;
        if (objectInstance.constructor && objectInstance.constructor.name === 'WarehouseObject') {
            this.openWarehouseExtentEditor();
            return;
        }

        if (this.selectedObject !== objectInstance) {
            this.deselectAll();
            this.selectedObject = objectInstance;
            if (this.selectedObject && typeof this.selectedObject.setHighlight === 'function') {
                this.selectedObject.setHighlight(true);
            }
        }

        // On mobile or when product cards overlay is ON, display 3D product card overlay
        const isRack = (objectInstance instanceof RackObject) ||
                       (objectInstance.type === 'rack') ||
                       (objectInstance.data && objectInstance.data.type === 'rack') ||
                       (objectInstance.id && String(objectInstance.id).toLowerCase().includes('rack')) ||
                       (typeof objectInstance.id === 'number' && objectInstance.id >= 101 && objectInstance.id <= 120);

        if (this.productCardsEnabled && isRack) {
            this.showHoverCard(objectInstance, clientX || (window.innerWidth / 2), clientY || (window.innerHeight / 2));
        } else {
            this.hideHoverCard();
        }
        this.hideBoxInspectCard();

        // Always show the side panel (Properties Drawer) safely
        if (this.drawer && this.selectedObject && this.selectedObject.data) {
            this.drawer.show(this.selectedObject.data, this.isEditMode);
        }
    }

    deselectAll() {
        if (this.selectedObject && typeof this.selectedObject.setHighlight === 'function') {
            this.selectedObject.setHighlight(false);
        }
        this.selectedObject = null;
        this.hideMoveWidget();
        this.hideHoverCard();
        this.hideBoxInspectCard();
        if (this.drawer) {
            this.drawer.hide();
        }
    }

    showToolbar() {}
    hideToolbar() {}
    updateToolbarPosition() {}

    handleEdit() {
        if (!this.selectedObject) return;
        const data = this.selectedObject.data || {};

        if (!this.isEditMode) {
            this.setEditMode(true);
        }

        // Focus camera on object
        if (this.cameraController && this.selectedObject.getGroup) {
            const worldPos = new THREE.Vector3();
            this.selectedObject.getGroup().getWorldPosition(worldPos);
            this.cameraController.viewFrom(
                { x: worldPos.x, y: 3.0, z: worldPos.z },
                { x: worldPos.x + 4.5, y: 6.5, z: worldPos.z + 3.5 }
            );
        }

        if (this.drawer) {
            this.drawer.show(data, true);
            this.drawer.enableEditMode();
        }

        if (window.UIToast) {
            window.UIToast.showInfo(`Editing properties for ${data.name || 'selected object'}`);
        }
    }

    handleMove() {
        if (!this.selectedObject) return;
        this.showMoveWidget();
        if (window.UIToast) {
            window.UIToast.showInfo(`Move mode active for ${this.selectedObject.data?.name || 'object'}. Use arrow controls to adjust position.`);
        }
    }

    showMoveWidget() {
        if (!this.selectedObject) return;
        const group = this.selectedObject.getGroup();
        if (!group) return;

        if (!this.moveWidget) {
            this.moveWidget = document.createElement('div');
            this.moveWidget.className = 'dt-move-widget';
            this.moveWidget.innerHTML = `
                <div style="font-weight: 700; font-size: 11px; text-transform: uppercase; color: #1e293b; margin-bottom: 8px; display:flex; justify-content:space-between; align-items:center;">
                    <span><i class="ri-drag-move-fill" style="color:#2563eb;"></i> Nudge 3D Position</span>
                    <button id="close-move-widget-btn" style="background:none; border:none; cursor:pointer; color:#64748b; font-size:14px;"><i class="ri-close-line"></i></button>
                </div>
                <div class="dt-move-grid">
                    <div></div>
                    <button class="dt-move-btn" id="move-forward-btn" title="Move Forward (-Z)"><i class="ri-arrow-up-s-line"></i></button>
                    <div></div>
                    <button class="dt-move-btn" id="move-left-btn" title="Move Left (-X)"><i class="ri-arrow-left-s-line"></i></button>
                    <button class="dt-move-btn" id="move-rotate-btn" title="Rotate 90°"><i class="ri-refresh-line"></i></button>
                    <button class="dt-move-btn" id="move-right-btn" title="Move Right (+X)"><i class="ri-arrow-right-s-line"></i></button>
                    <div></div>
                    <button class="dt-move-btn" id="move-back-btn" title="Move Backward (+Z)"><i class="ri-arrow-down-s-line"></i></button>
                    <div></div>
                </div>
                <div class="dt-move-coords" id="move-coords-display">X: 0.0m | Z: 0.0m</div>
            `;
            this.container.appendChild(this.moveWidget);

            document.getElementById('close-move-widget-btn')?.addEventListener('click', () => this.hideMoveWidget());
            
            document.getElementById('move-left-btn')?.addEventListener('click', () => this.nudgeObject(-1.0, 0));
            document.getElementById('move-right-btn')?.addEventListener('click', () => this.nudgeObject(1.0, 0));
            document.getElementById('move-forward-btn')?.addEventListener('click', () => this.nudgeObject(0, -1.0));
            document.getElementById('move-back-btn')?.addEventListener('click', () => this.nudgeObject(0, 1.0));
            document.getElementById('move-rotate-btn')?.addEventListener('click', () => this.rotateObject());
        }

        this.moveWidget.style.display = 'block';
        this.updateCoordsDisplay();
    }

    hideMoveWidget() {
        if (this.moveWidget) {
            this.moveWidget.style.display = 'none';
        }
    }

    nudgeObject(deltaX, deltaZ) {
        if (!this.selectedObject) return;
        const group = this.selectedObject.getGroup();
        if (!group) return;

        group.position.x += deltaX;
        group.position.z += deltaZ;

        // Keep internal data synchronized
        if (this.selectedObject.data) {
            this.selectedObject.data.location = `Custom Position / X:${group.position.x.toFixed(1)}m, Z:${group.position.z.toFixed(1)}m`;
            if (this.drawer) {
                this.drawer.show(this.selectedObject.data);
            }
        }

        this.warehouseScene?.persistCurrentWarehouseLayout();
        this.updateToolbarPosition();
        this.updateCoordsDisplay();
    }

    rotateObject() {
        if (!this.selectedObject) return;
        const group = this.selectedObject.getGroup();
        if (!group) return;

        group.rotation.y += Math.PI / 2;
        this.warehouseScene?.persistCurrentWarehouseLayout();
        this.updateToolbarPosition();
        this.updateCoordsDisplay();
        if (window.UIToast) {
            window.UIToast.showSuccess('Rotated 90 degrees');
        }
    }

    updateCoordsDisplay() {
        const display = document.getElementById('move-coords-display');
        if (!display || !this.selectedObject) return;
        const group = this.selectedObject.getGroup();
        display.textContent = `X: ${group.position.x.toFixed(1)}m | Y: ${group.position.y.toFixed(1)}m | Z: ${group.position.z.toFixed(1)}m`;
    }

    updateMoveWidgetPosition() {
        // Kept stationary in fixed UI dock per user UX requirements
    }

    handleDuplicate() {
        if (!this.selectedObject) return;
        const srcData = this.selectedObject.data || {};
        const srcGroup = this.selectedObject.getGroup();

        const newId = (parseInt(this.selectedObject.id, 10) || 500) + Math.floor(Math.random() * 899 + 100);
        const newPos = {
            x: (srcGroup ? srcGroup.position.x : 0) + 3.6,
            y: srcGroup ? srcGroup.position.y : 0,
            z: srcGroup ? srcGroup.position.z : 0
        };

        const newRack = new RackObject(newId, {
            ...srcData,
            name: `${srcData.name || 'Rack'} (Copy)`,
            location: `Adjacent Bay / X:${newPos.x.toFixed(1)}m, Z:${newPos.z.toFixed(1)}m`,
            pos: newPos
        });

        // Set position
        newRack.getGroup().position.set(newPos.x, newPos.y, newPos.z);
        if (srcGroup) {
            newRack.getGroup().rotation.y = srcGroup.rotation.y;
        }

        this.scene.add(newRack.getGroup());
        if (this.warehouseScene && this.warehouseScene.objectsMap) {
            this.warehouseScene.objectsMap.set(`rack_${newId}`, newRack);
        }

        this.warehouseScene?.persistCurrentWarehouseLayout();
        this.selectObject(newRack);

        if (window.UIToast) {
            window.UIToast.showSuccess(`Duplicated ${srcData.name || 'Rack'} to new location`);
        }
    }

    handleDelete() {
        if (!this.selectedObject) return;
        const data = this.selectedObject.data || {};
        const group = this.selectedObject.getGroup();

        if (group && group.parent) {
            group.parent.remove(group);
        }

        if (this.warehouseScene && this.warehouseScene.objectsMap) {
            for (let [key, obj] of this.warehouseScene.objectsMap.entries()) {
                if (obj === this.selectedObject) {
                    this.warehouseScene.objectsMap.delete(key);
                    break;
                }
            }
        }

        this.warehouseScene?.persistCurrentWarehouseLayout();
        this.deselectAll();

        if (window.UIToast) {
            window.UIToast.showWarning(`Deleted "${data.name || 'Object'}" from 3D warehouse floor`);
        }
    }
}

