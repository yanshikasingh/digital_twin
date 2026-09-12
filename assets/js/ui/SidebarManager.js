/**
 * SidebarManager.js
 * Manages the Collapsible Slide-In Left "Digital Twin Operations" Drawer,
 * Compact Rail Items, 9 Dynamic Sub-Modules, Camera Level Presets,
 * Dynamic Zone Filtering, Rack & Inventory Selection with Product Cards,
 * and Live Database Telemetry Synchronization across all 7 Warehouses.
 */
export class SidebarManager {
    constructor(sidebarId, toggleBtnId, cameraController, warehouseScene, selectionManager = null) {
        this.sidebar = document.getElementById(sidebarId);
        this.toggleBtn = document.getElementById(toggleBtnId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.selectionManager = selectionManager;

        this.isOpen = false;
        this.currentWarehouseCode = 'WH-GEN-01';

        this.initSidebar();
        this.initWarehouseSync();
        this.startLiveTelemetrySync(4000);
    }

    setSelectionManager(selectionManager) {
        this.selectionManager = selectionManager;
    }

    initSidebar() {
        if (!this.sidebar) return;

        // Hamburger Toggle Listener
        if (this.toggleBtn) {
            this.toggleBtn.addEventListener('click', () => this.toggle());
        }

        // Close Button Listener
        const closeBtn = document.getElementById('close-sidebar-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.close());
        }

        // Home Rail Button
        const homeBtn = document.getElementById('rail-home-btn');
        if (homeBtn) {
            homeBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.close();
                this.warehouseScene?.highlightZone(null);
                this.cameraController?.reset();
                document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
                homeBtn.classList.add('active');
            });
        }

        // Digital Twin Rail Button (Opens 3D canvas and operations drawer)
        document.getElementById('rail-twin-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
            document.getElementById('rail-twin-btn')?.classList.add('active');
            document.querySelectorAll('.wms-dashboard-container').forEach(c => {
                c.classList.remove('active');
                c.classList.remove('is-active');
            });
            this.open();
        });

        // Warehouses Rail Button (Triggers Warehouse Switcher dropdown directly)
        document.getElementById('rail-warehouses-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
            document.getElementById('rail-warehouses-btn')?.classList.add('active');
            // Open Warehouse Switcher dropdown
            const switcherBtn = document.getElementById('warehouse-switcher-btn');
            if (switcherBtn) {
                switcherBtn.click();
            }
        });

        // Module Rail Items (Close sidebar when opening full-screen module views)
        ['rail-inventory-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => {
                this.close();
            });
        });

        this.bindStaticSubModules();
        this.refreshDynamicContent();
    }

    initWarehouseSync() {
        window.addEventListener('warehouseChanged', (e) => {
            if (e.detail) {
                this.currentWarehouseCode = e.detail.warehouse_code || e.detail.code || 'WH-GEN-01';
                this.updateWarehouseMetadata(e.detail);
                this.updateWarehouseDimensionsUI();
                setTimeout(() => this.refreshDynamicContent(), 200);
            }
        });

        window.addEventListener('warehouseDimensionsChanged', (e) => {
            if (e.detail) {
                this.updateWarehouseDimensionsUI(e.detail);
            }
        });
    }

    updateWarehouseDimensionsUI(detail = null) {
        let dims = detail ? detail.dimensions : (this.warehouseScene ? this.warehouseScene.getWarehouseDimensions() : { length: 38.0, width: 28.0 });
        const dimText = document.getElementById('sidebar-wh-dimensions-text');
        const areaText = document.getElementById('sidebar-wh-area-text');
        if (dimText && dims) {
            dimText.textContent = `${dims.length.toFixed(1)}m × ${dims.width.toFixed(1)}m`;
        }
        if (areaText && dims) {
            const areaVal = (dims.length * dims.width).toFixed(1);
            areaText.textContent = `${Number(areaVal).toLocaleString()} m²`;
        }
    }

    updateWarehouseMetadata(wh) {
        const subtitleEl = this.sidebar.querySelector('.dt-sidebar-subtitle');
        if (subtitleEl) {
            subtitleEl.textContent = `${wh.warehouse_name || 'Central Logistics Hub'} · ${wh.warehouse_code || this.currentWarehouseCode}`;
        }

        const capEl = document.getElementById('sidebar-overview-cap');
        if (capEl && wh.capacity) {
            capEl.textContent = wh.capacity;
        }

        const occEl = document.getElementById('sidebar-overview-occ');
        if (occEl && wh.occupancy) {
            occEl.textContent = `${wh.occupancy} Full`;
        }
    }

    refreshDynamicContent() {
        this.updateWarehouseDimensionsUI();
        this.renderDynamicZones();
        this.renderDynamicRacks();
        this.renderDynamicEquipment();
    }

    renderDynamicZones() {
        const zoneContainer = this.sidebar.querySelector('.dt-module:nth-of-type(3) .dt-segmented') || document.querySelector('[aria-label="Zones"]');
        if (!zoneContainer) return;

        const allObjects = this.warehouseScene ? this.warehouseScene.getAllObjects() : [];
        const uniqueZones = new Set();
        allObjects.forEach(obj => {
            if (obj.data && obj.data.zone) {
                uniqueZones.add(obj.data.zone);
            }
        });

        if (uniqueZones.size === 0) {
            uniqueZones.add('Storage Zone A');
            uniqueZones.add('Storage Zone B');
            uniqueZones.add('Cold Storage');
            uniqueZones.add('Bulk Storage');
        }

        zoneContainer.innerHTML = Array.from(uniqueZones).map((zone, idx) => {
            const shortName = zone.replace('Storage ', '').replace('Cleanroom ', '').replace('Zone ', '');
            return `<button class="dt-sidebar-btn" data-zone="${zone}">${shortName}</button>`;
        }).join('');

        zoneContainer.querySelectorAll('.dt-sidebar-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const zoneName = btn.dataset.zone;
                this.setActiveButtonElement(btn);
                if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
                    this.warehouseScene.focusZone(zoneName, this.cameraController);
                } else {
                    this.warehouseScene?.highlightZone(zoneName);
                }
                if (window.UIToast) {
                    window.UIToast.showInfo(`Focused on ${zoneName}`);
                }
            });
        });
    }

    renderDynamicRacks() {
        const rackGrid = this.sidebar.querySelector('.dt-chip-grid');
        if (!rackGrid) return;

        const allObjects = this.warehouseScene ? this.warehouseScene.getAllObjects() : [];
        const racks = allObjects.filter(obj => obj && obj.constructor && obj.constructor.name === 'RackObject');

        if (racks.length === 0) return;

        rackGrid.innerHTML = racks.map(rack => {
            const name = rack.data?.name || `Rack ${rack.id}`;
            const shortName = name.replace('Refrigerated ', '').replace('Biologics Cold Vault ', 'Vault ').replace('Vaccine Cryo Storage ', 'Cryo ').replace('Solid Dose Tablets ', 'Tabs ').replace('Controlled Substances ', 'Vault ').replace('General Bay ', '');
            return `<button class="dt-sidebar-btn dt-rack-chip" data-rack-id="${rack.id}" title="${name}">${shortName}</button>`;
        }).join('');

        rackGrid.querySelectorAll('.dt-rack-chip').forEach(btn => {
            btn.addEventListener('click', () => {
                const rackId = btn.dataset.rackId;
                const rackObj = this.warehouseScene?.getObjectById(`rack_${rackId}`);
                if (rackObj && rackObj.getGroup) {
                    const worldPos = new THREE.Vector3();
                    rackObj.getGroup().getWorldPosition(worldPos);

                    // Smooth camera angle looking at rack pick face
                    this.cameraController?.viewFrom(
                        { x: worldPos.x, y: 2.8, z: worldPos.z },
                        { x: worldPos.x + 3.8, y: 6.2, z: worldPos.z + 3.2 }
                    );

                    this.warehouseScene?.highlightZone(null);
                    this.setActiveButtonElement(btn);

                    // Select rack and open properties drawer with photos
                    if (this.selectionManager) {
                        this.selectionManager.selectObject(rackObj);
                    }
                }
            });
        });
    }

    renderDynamicEquipment() {
        const whCode = (this.currentWarehouseCode || '').toUpperCase();
        const convBtn1 = document.getElementById('sub-conv-301');
        const convBtn2 = document.getElementById('sub-conv-302');
        const isFulfill = whCode.includes('FULFILL') || whCode === 'WH-FULFILL-07';

        if (convBtn1) convBtn1.style.display = isFulfill ? 'inline-flex' : 'none';
        if (convBtn2) convBtn2.style.display = isFulfill ? 'inline-flex' : 'none';
    }

    startLiveTelemetrySync(intervalMs = 4000) {
        this.fetchSidebarTelemetry();
        setInterval(() => this.fetchSidebarTelemetry(), intervalMs);
    }

    async fetchSidebarTelemetry() {
        try {
            const response = await fetch('api.php/v1/dashboard/summary');
            if (!response.ok) return;
            const res = await response.json();
            if (res.status === 'success' && res.data) {
                this.updateSidebarData(res.data);
            }
        } catch (e) {
            // Handled gracefully in background
        }
    }

    updateSidebarData(data) {
        const capEl = document.getElementById('sidebar-overview-cap');
        if (capEl && data.total_inventory) {
            capEl.textContent = data.total_inventory.toLocaleString() + ' Units';
        }
        const occEl = document.getElementById('sidebar-overview-occ');
        if (occEl && data.capacity_pct) {
            occEl.textContent = data.capacity_pct + '% Full';
        }

        const dockEl = document.getElementById('sidebar-dock-status');
        if (dockEl && data.scene_objects) {
            dockEl.textContent = (data.scene_objects.delivery_trucks_count - 1) + ' Docked';
        }
    }

    toggle() {
        if (this.isOpen) {
            this.close();
        } else {
            this.open();
        }
    }

    open() {
        if (!this.sidebar) return;
        this.sidebar.classList.add('is-open');
        this.isOpen = true;
        this.refreshDynamicContent();
        window.dispatchEvent(new Event('resize'));
    }

    close() {
        if (!this.sidebar) return;
        this.sidebar.classList.remove('is-open');
        this.isOpen = false;
        window.dispatchEvent(new Event('resize'));
    }

    setActiveButton(buttonId) {
        this.sidebar?.querySelectorAll('.dt-sidebar-btn').forEach(el => el.classList.remove('active'));
        document.getElementById(buttonId)?.classList.add('active');
    }

    setActiveButtonElement(buttonEl) {
        this.sidebar?.querySelectorAll('.dt-sidebar-btn').forEach(el => el.classList.remove('active'));
        buttonEl.classList.add('active');
    }

    bindStaticSubModules() {
        // 1. Overview Sub-Module Trigger
        document.getElementById('dt-sub-overview-btn')?.addEventListener('click', () => {
            this.setActiveButton('dt-sub-overview-btn');
            this.warehouseScene?.highlightZone(null);
            document.getElementById('facility-overview-btn')?.click();
        });

        // 2. 3D Layout Camera Level Presets (4 clearly distinct wide-lens views)
        document.getElementById('preset-level-1')?.addEventListener('click', () => {
            this.setActiveButton('preset-level-1');
            this.warehouseScene?.highlightZone(null);
            this.cameraController?.viewFrom({ x: -11.0, y: 1.5, z: 0 }, { x: -6.2, y: 6.0, z: 4.0 });
        });

        document.getElementById('preset-level-2')?.addEventListener('click', () => {
            this.setActiveButton('preset-level-2');
            this.warehouseScene?.highlightZone(null);
            this.cameraController?.viewFrom({ x: 0, y: 1.0, z: 0 }, { x: 0, y: 13.0, z: 20.0 });
        });

        document.getElementById('preset-level-3')?.addEventListener('click', () => {
            this.setActiveButton('preset-level-3');
            this.warehouseScene?.highlightZone(null);
            this.cameraController?.viewFrom({ x: 0, y: 0, z: 0 }, { x: 0, y: 22.0, z: 24.0 });
        });

        document.getElementById('preset-level-4')?.addEventListener('click', () => {
            this.setActiveButton('preset-level-4');
            this.warehouseScene?.highlightZone(null);
            this.cameraController?.viewFrom({ x: 0, y: 0, z: 0 }, { x: 0, y: 34.0, z: 36.0 });
        });

        // 3. Static Zone Sub-Module Triggers (Zone A, Zone B, Cold, Bulk)
        const staticZoneBtns = [
            { id: 'zone-btn-storage-a', key: 'storage-a', label: 'Zone A' },
            { id: 'zone-btn-storage-b', key: 'storage-b', label: 'Zone B' },
            { id: 'zone-btn-cold',      key: 'cold',      label: 'Cold Storage' },
            { id: 'zone-btn-bulk',      key: 'bulk',      label: 'Bulk Storage' }
        ];
        staticZoneBtns.forEach(z => {
            document.getElementById(z.id)?.addEventListener('click', (e) => {
                this.setActiveButton(z.id);
                if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
                    this.warehouseScene.focusZone(z.key, this.cameraController);
                } else {
                    this.warehouseScene?.highlightZone(z.key);
                }
                if (window.UIToast) {
                    window.UIToast.showInfo(`Focused on ${z.label}`);
                }
            });
        });

        // 6. Equipment Sub-Module Triggers (individual AGV & conveyor focus)
        const equipmentFocus = {
            'sub-agv-201': { target: { x: -7.8, y: 1.2, z: -4.2 }, camera: { x: -7.8, y: 3.8, z: 2.2 } },
            'sub-agv-202': { target: { x: -1.2, y: 1.2, z: 0.2 }, camera: { x: -1.2, y: 3.8, z: 6.6 } },
            'sub-agv-203': { target: { x: 5.2, y: 1.2, z: -4.2 }, camera: { x: 5.2, y: 3.8, z: 2.2 } },
            'sub-conv-301': { target: { x: 13.5, y: 0.8, z: -3.5 }, camera: { x: 8.0, y: 4.5, z: -6.0 } },
            'sub-conv-302': { target: { x: 13.5, y: 0.8, z: 3.5 }, camera: { x: 8.0, y: 4.5, z: 7.0 } }
        };
        Object.entries(equipmentFocus).forEach(([btnId, cam]) => {
            document.getElementById(btnId)?.addEventListener('click', () => {
                this.setActiveButton(btnId);
                this.warehouseScene?.highlightZone(null);
                this.cameraController?.viewFrom(cam.target, cam.camera);
            });
        });

        // 7. Loading Docks Sub-Module Triggers
        document.getElementById('sub-docks-btn')?.addEventListener('click', () => {
            this.setActiveButton('sub-docks-btn');
            this.warehouseScene?.highlightZone(null);
            this.cameraController?.viewFrom({ x: -19.0, y: 2.5, z: 0 }, { x: -28.0, y: 7.0, z: 3.0 });
        });

        // 8. Yard / Exterior Sub-Module Triggers
        document.getElementById('sub-yard-btn')?.addEventListener('click', () => {
            this.setActiveButton('sub-yard-btn');
            this.warehouseScene?.highlightZone(null);
            this.cameraController?.viewFrom({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 14.0, z: 30.0 });
        });
    }
}
