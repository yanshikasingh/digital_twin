/**
 * PropertiesDrawer.js
 * Manages the interactive Right Object Properties Drawer UI.
 * Supports:
 * - Dynamic Floor / Tier levels ("Add Floor on Top" without reducing shelf spacing).
 * - Positional Cargo Box Loading: Pick exact floor & bay slot position (Floor 1..N, Bay 1..M) to place/remove boxes.
 * - Interactive Real-Time Height & Breadth (Depth) extent controls.
 * - Live 3D updates in Three.js viewport.
 */
import { getProductsForRack, getProductsForPharmaRack, getProductsForGenericRack, getProductForSlot, getProductStorageSummary } from '../data/PharmaCatalog.js';

export class PropertiesDrawer {
    constructor(drawerElementId = 'object-properties-drawer') {
        this.drawer = document.getElementById(drawerElementId);
        this.currentData = null;
        this.isEditing = false;
        this.isMinimized = false;
        this.selectedSlot = null; // Currently inspected { floor, slot }
        this.onSaveCallback = null;
        this.onActionCallback = null;
        this.onLiveUpdateCallback = null;
        this.slotHoverPopover = null;
        this.slotHoverTimeout = null;
        this.activeHoverTarget = null;

        this.initMinibarAndControls();
    }

    initMinibarAndControls() {
        // Desktop / Header Close Button
        const closeBtn = document.getElementById('close-properties-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hide();
            });
        }

        // Header Minimize Button (Shrink to 1-Line Bar)
        const minimizeBtn = document.getElementById('minimize-properties-btn');
        if (minimizeBtn) {
            minimizeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.minimize();
            });
        }

        // 1-Line Minibar Click -> Expand into Full Details
        const minibar = document.getElementById('drawer-minibar');
        if (minibar) {
            minibar.addEventListener('click', (e) => {
                if (e.target.closest('#close-minibar-btn')) return;
                this.expand();
            });
        }

        // Minibar Close 'X' Button -> Hide completely
        const minibarClose = document.getElementById('close-minibar-btn');
        if (minibarClose) {
            minibarClose.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hide();
            });
        }
    }

    updateMinibarSummary(data = {}, type = 'rack') {
        const textEl = document.getElementById('drawer-minibar-text');
        const iconEl = document.getElementById('drawer-minibar-icon');
        if (!textEl) return;

        let summary = '';
        let iconClass = 'ri-information-line';

        if (this.isWarehouseExtentMode) {
            const dims = this.currentDimensions || { length: 38, width: 28, height: 8.5 };
            const area = (dims.length * dims.width).toFixed(0);
            summary = `📐 Warehouse: ${dims.length}m × ${dims.width}m (${area} m²) • H: ${dims.height}m`;
            iconClass = 'ri-aspect-ratio-line';
        } else if (type === 'cold_room') {
            const temp = data.temp !== undefined ? data.temp : -4.1;
            summary = `❄️ ${data.name || 'Cold Storage'} • Sensor: ${temp}°C • Optimal`;
            iconClass = 'ri-temp-cold-line';
        } else if (type === 'vehicle') {
            summary = `🤖 ${data.name || 'AGV Robot'} • Battery: ${data.battery || '88%'} • Active`;
            iconClass = 'ri-truck-line';
        } else if (type === 'conveyor') {
            summary = `🔄 ${data.name || 'Conveyor Loop'} • Speed: 1.2 m/s • Operational`;
            iconClass = 'ri-repeat-2-line';
        } else if (type === 'truck') {
            summary = `🚛 ${data.name || 'Freight Truck'} • Dock 1 • Cargo: 1,200 Boxes`;
            iconClass = 'ri-truck-fill';
        } else if (type === 'workstation') {
            summary = `🖥️ ${data.name || 'Workstation'} • ${data.zone || 'Packing Zone'}`;
            iconClass = 'ri-computer-line';
        } else if (type === 'worker') {
            summary = `👷 ${data.name || 'Warehouse Specialist'} • ${data.status || 'Active'}`;
            iconClass = 'ri-user-smile-line';
        } else {
            // Default Storage Rack
            const tiers = data.numTiers || data.tiers || 3;
            let products = data.products;
            if (!Array.isArray(products) || products.length === 0) {
                let activeWhCode = 'WH-GEN-01';
                try {
                    const saved = localStorage.getItem('omnistock_active_warehouse');
                    if (saved) {
                        const parsed = JSON.parse(saved);
                        if (parsed && parsed.code) activeWhCode = parsed.code;
                    }
                } catch (e) {}
                products = getProductsForRack(data.id || 101, activeWhCode);
            }
            const prodName = (products && products[0] && products[0].name) ? ` · ${products[0].name}` : '';
            const prodCount = (products && products.length > 1) ? ` (+${products.length - 1} more)` : '';
            summary = `📦 ${data.name || 'Storage Rack'}${prodName}${prodCount} • ${tiers} Tiers • ${data.status || 'Active'}`;
            iconClass = 'ri-archive-line';
        }

        textEl.textContent = summary;
        if (iconEl) {
            iconEl.className = `dt-minibar-icon ${iconClass}`;
        }
    }

    minimize() {
        if (!this.drawer) return;
        this.drawer.classList.add('minimized');
        this.drawer.classList.remove('collapsed');
        this.isMinimized = true;
    }

    expand() {
        if (!this.drawer) return;
        this.drawer.classList.remove('minimized');
        this.drawer.classList.remove('collapsed');
        this.isMinimized = false;
    }

    hide() {
        this.hideSlotHoverPopover(true);
        if (this.drawer) {
            this.drawer.classList.add('collapsed');
            this.drawer.classList.remove('minimized');
            this.isMinimized = false;
        }
    }

    setSaveCallback(cb) {
        this.onSaveCallback = cb;
    }

    setActionCallback(cb) {
        this.onActionCallback = cb;
    }

    setLiveUpdateCallback(cb) {
        this.onLiveUpdateCallback = cb;
    }

    show(data = {}, isEditMode = false) {
        if (!this.drawer) return;
        this.currentData = {
            length: 3.4,
            width: 1.2,
            height: 4.5,
            numTiers: 3,
            boxType: 'cardboard',
            boxDensity: 'medium',
            slots: {},
            ...data
        };
        if (this.currentData.tiers) {
            this.currentData.numTiers = this.currentData.tiers;
        }

        this.isEditMode = !!isEditMode;
        this.isEditing = false;
        this.isWarehouseExtentMode = false;
        this.selectedSlot = null;
        this.renderViewMode();

        const type = data.type || (data.name && data.name.toLowerCase().includes('agv') ? 'vehicle' :
                     (data.name && data.name.toLowerCase().includes('conveyor') ? 'conveyor' :
                     (data.name && data.name.toLowerCase().includes('truck') ? 'truck' :
                     (data.name && data.name.toLowerCase().includes('chamber') ? 'cold_room' :
                     (data.name && data.name.toLowerCase().includes('workstation') ? 'workstation' :
                     (data.name && data.name.toLowerCase().includes('worker') ? 'worker' : 'rack'))))));

        this.updateMinibarSummary(this.currentData, type);

        // On mobile viewports, start in sleek 1-line minibar summary mode
        if (window.innerWidth <= 768) {
            this.minimize();
        } else {
            this.expand();
        }
    }

    setEditMode(isEditMode) {
        this.isEditMode = !!isEditMode;
        if (!this.isWarehouseExtentMode && this.currentData && !this.drawer.classList.contains('collapsed')) {
            this.renderViewMode();
        }
    }

    renderViewMode() {
        const body = this.drawer.querySelector('.dt-drawer-body');
        if (!body) return;

        const data = this.currentData || {};
        const type = data.type || (data.name && data.name.toLowerCase().includes('agv') ? 'vehicle' :
                     (data.name && data.name.toLowerCase().includes('conveyor') ? 'conveyor' :
                     (data.name && data.name.toLowerCase().includes('truck') ? 'truck' :
                     (data.name && data.name.toLowerCase().includes('chamber') ? 'cold_room' :
                     (data.name && data.name.toLowerCase().includes('workstation') ? 'workstation' :
                     (data.name && data.name.toLowerCase().includes('worker') ? 'worker' : 'rack'))))));

        if (type === 'cold_room') {
            this.renderColdChamberView(data);
        } else if (type === 'vehicle') {
            this.renderVehicleView(data);
        } else if (type === 'conveyor') {
            this.renderConveyorView(data);
        } else if (type === 'truck') {
            this.renderTruckView(data);
        } else if (type === 'workstation') {
            this.renderWorkstationView(data);
        } else if (type === 'worker') {
            this.renderWorkerView(data);
        } else {
            this.renderRackView(data);
        }
    }

    renderColdChamberView(data) {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-temp-cold-line" style="color:#0284c7; margin-right:4px;"></i> Cold Storage Chamber`;
        if (!body) return;

        const currentTemp = data.temp !== undefined ? data.temp : -4.1;
        const targetTemp = data.targetTemp !== undefined ? data.targetTemp : -5.0;
        const humidity = data.humidity || 86;
        const fansRunning = data.fansRunning !== false;
        const doorOpen = !!data.doorOpen;

        body.innerHTML = `
            <div style="background: linear-gradient(135deg, rgba(2,132,199,0.12), rgba(56,189,248,0.06)); border: 1px solid rgba(56,189,248,0.4); border-radius: 10px; padding: 12px; margin-bottom: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11px; font-weight:800; color:#0284c7; text-transform:uppercase; letter-spacing:0.5px;">
                        <i class="ri-dashboard-2-line"></i> Chamber Telemetry
                    </span>
                    <span class="status-pill green">OPTIMAL COOLING</span>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                    <div style="background:#ffffff; padding:8px; border-radius:8px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9.5px; color:#64748b; font-weight:700;">CURRENT SENSOR</div>
                        <div style="font-size:20px; font-weight:900; color:#0369a1; font-family:monospace;" id="chamber-live-temp">${currentTemp.toFixed(1)}°C</div>
                    </div>
                    <div style="background:#ffffff; padding:8px; border-radius:8px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9.5px; color:#64748b; font-weight:700;">TARGET SETPOINT</div>
                        <div style="font-size:20px; font-weight:900; color:#0284c7; font-family:monospace;" id="chamber-target-temp">${targetTemp.toFixed(1)}°C</div>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:10.5px; color:#475569; margin-top:8px; padding:0 4px;">
                    <span><i class="ri-drop-line" style="color:#0284c7;"></i> Humidity: <b>${humidity}% RH</b></span>
                    <span><i class="ri-door-open-line" style="color:${doorOpen ? '#16a34a' : '#64748b'};"></i> Door: <b>${doorOpen ? 'Open (85°)' : 'Sealed'}</b></span>
                </div>
            </div>

            <!-- Temperature Setpoint Control -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:8px; display:flex; justify-content:space-between;">
                    <span><i class="ri-equalizer-line" style="color:#0284c7;"></i> Temperature Presets</span>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-bottom:8px;">
                    <button class="dt-sidebar-btn" id="btn-temp-cryo" style="font-size:11px; ${currentTemp <= -20 ? 'border-color:#0284c7; background:#e0f2fe; color:#0369a1; font-weight:700;' : ''}">
                        <i class="ri-snowy-line"></i> -25°C Deep Freeze
                    </button>
                    <button class="dt-sidebar-btn" id="btn-temp-chill" style="font-size:11px; ${(currentTemp > -20 && currentTemp <= -2) ? 'border-color:#0284c7; background:#e0f2fe; color:#0369a1; font-weight:700;' : ''}">
                        <i class="ri-temp-cold-line"></i> -4°C Chilled Vault
                    </button>
                    <button class="dt-sidebar-btn" id="btn-temp-fresh" style="font-size:11px; ${currentTemp > 0 ? 'border-color:#0284c7; background:#e0f2fe; color:#0369a1; font-weight:700;' : ''}">
                        <i class="ri-plant-line"></i> +2°C Fresh Dairy
                    </button>
                    <button class="dt-sidebar-btn" id="btn-temp-defrost" style="font-size:11px;">
                        <i class="ri-fire-line" style="color:#ea580c;"></i> 0°C Defrost Cycle
                    </button>
                </div>
            </div>

            <!-- Evaporator & Door Hardware Controls -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:8px;">
                    <i class="ri-cpu-line" style="color:#0284c7;"></i> System Operations
                </div>
                <div style="display:flex; flex-direction:column; gap:6px;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="btn-toggle-door" style="width:100%; justify-content:center;">
                        <i class="${doorOpen ? 'ri-door-closed-line' : 'ri-door-open-line'}"></i> ${doorOpen ? 'Close & Seal Cold Room Door' : 'Open Insulated Chamber Door'}
                    </button>
                    <button class="dt-sidebar-btn" id="btn-toggle-fans" style="width:100%; justify-content:center;">
                        <i class="ri-refresh-line"></i> ${fansRunning ? 'Evaporator Fans: ACTIVE (Eco)' : 'Evaporator Fans: OFF'}
                    </button>
                    <button class="dt-sidebar-btn" id="btn-haccp-audit" style="width:100%; justify-content:center; color:#16a34a; border-color:#bbf7d0;">
                        <i class="ri-shield-check-line"></i> Generate FDA/GDP Cold-Chain Audit
                    </button>
                </div>
            </div>

            <!-- Internal Bays Quick Jump -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:6px;">
                    <i class="ri-layout-masonry-line" style="color:#0284c7;"></i> Internal Chamber Shelves
                </div>
                <div style="display:grid; grid-template-columns: 1fr; gap:6px;">
                    <button class="dt-sidebar-btn" id="btn-jump-bay-a" style="justify-content:space-between; font-size:11px;">
                        <span><i class="ri-archive-line" style="color:#0284c7;"></i> Bay A (Shelf L-107 - Dairy)</span>
                        <span class="dt-pill dt-pill-green">Active</span>
                    </button>
                    <button class="dt-sidebar-btn" id="btn-jump-bay-b" style="justify-content:space-between; font-size:11px;">
                        <span><i class="ri-archive-line" style="color:#0284c7;"></i> Bay B (Vault B-108 - Produce)</span>
                        <span class="dt-pill dt-pill-green">Active</span>
                    </button>
                    <button class="dt-sidebar-btn" id="btn-jump-bay-c" style="justify-content:space-between; font-size:11px;">
                        <span><i class="ri-archive-line" style="color:#0284c7;"></i> Bay C (Shelf R-109 - Meats)</span>
                        <span class="dt-pill dt-pill-green">Active</span>
                    </button>
                </div>
            </div>
        `;

        // Bind Cold Chamber buttons
        document.getElementById('btn-temp-cryo')?.addEventListener('click', () => {
            this.onActionCallback?.('set_temperature', { temp: -25.2, target: -26.0 });
        });
        document.getElementById('btn-temp-chill')?.addEventListener('click', () => {
            this.onActionCallback?.('set_temperature', { temp: -4.1, target: -5.0 });
        });
        document.getElementById('btn-temp-fresh')?.addEventListener('click', () => {
            this.onActionCallback?.('set_temperature', { temp: 2.4, target: 2.0 });
        });
        document.getElementById('btn-temp-defrost')?.addEventListener('click', () => {
            this.onActionCallback?.('trigger_defrost', {});
        });
        document.getElementById('btn-toggle-door')?.addEventListener('click', () => {
            this.onActionCallback?.('toggle_door', {});
        });
        document.getElementById('btn-toggle-fans')?.addEventListener('click', () => {
            this.onActionCallback?.('toggle_fans', {});
        });
        document.getElementById('btn-haccp-audit')?.addEventListener('click', () => {
            this.onActionCallback?.('haccp_audit', {});
        });
        document.getElementById('btn-jump-bay-a')?.addEventListener('click', () => {
            this.onActionCallback?.('focus_shelf', { shelfId: 107 });
        });
        document.getElementById('btn-jump-bay-b')?.addEventListener('click', () => {
            this.onActionCallback?.('focus_shelf', { shelfId: 108 });
        });
        document.getElementById('btn-jump-bay-c')?.addEventListener('click', () => {
            this.onActionCallback?.('focus_shelf', { shelfId: 109 });
        });
    }

    renderVehicleView(data) {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-e-bike-2-line" style="color:#ea580c; margin-right:4px;"></i> Autonomous AGV Forklift`;
        if (!body) return;

        const battery = data.battery || '88%';
        const status = data.status || 'Moving (Active)';
        const speed = data.speed || 1.8;
        const forkElevation = data.forkElevation || 1.2;
        const payload = data.payload || 'Pallet #PL-882 (650 kg)';
        const mission = data.mission || 'Aisle A Rack 102 ➔ Conveyor Intake';

        body.innerHTML = `
            <!-- AGV Status Card -->
            <div style="background: linear-gradient(135deg, rgba(234,88,12,0.12), rgba(251,146,60,0.06)); border: 1px solid rgba(251,146,60,0.4); border-radius: 10px; padding: 12px; margin-bottom: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11px; font-weight:800; color:#ea580c; text-transform:uppercase;">
                        <i class="ri-radar-line"></i> Telematics &amp; Fleet Sync
                    </span>
                    <span class="status-pill green">${status}</span>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                    <div style="background:#ffffff; padding:8px; border-radius:8px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9.5px; color:#64748b; font-weight:700;">BATTERY LEVEL</div>
                        <div style="font-size:20px; font-weight:900; color:#16a34a; font-family:monospace;">${battery}</div>
                    </div>
                    <div style="background:#ffffff; padding:8px; border-radius:8px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9.5px; color:#64748b; font-weight:700;">DRIVE SPEED</div>
                        <div style="font-size:20px; font-weight:900; color:#ea580c; font-family:monospace;">${speed} m/s</div>
                    </div>
                </div>
                <div style="font-size:11px; color:#475569; margin-top:8px;">
                    <i class="ri-box-3-line" style="color:#ea580c;"></i> Payload: <b>${payload}</b>
                </div>
            </div>

            <!-- Active Mission Tracker -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:6px;">
                    <i class="ri-route-line" style="color:#ea580c;"></i> Current Route Mission
                </div>
                <div style="background:#ffffff; padding:8px 10px; border-radius:6px; border:1px solid #e2e8f0; font-size:11px; font-weight:700; color:#1e293b; margin-bottom:8px;">
                    ${mission}
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="btn-dispatch-mission" style="font-size:11px;">
                        <i class="ri-send-plane-fill"></i> Dispatch Mission
                    </button>
                    <button class="dt-sidebar-btn" id="btn-charge-agv" style="font-size:11px; color:#16a34a; border-color:#bbf7d0;">
                        <i class="ri-battery-charge-line"></i> Fast Charge
                    </button>
                </div>
            </div>

            <!-- Fork & Mast Hydraulics Control -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:8px;">
                    <i class="ri-drag-move-2-line" style="color:#ea580c;"></i> Fork Mast Elevation (${forkElevation}m)
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                    <button class="dt-sidebar-btn" id="btn-lift-forks" style="font-size:11px;">
                        <i class="ri-arrow-up-line"></i> Lift Forks (+0.5m)
                    </button>
                    <button class="dt-sidebar-btn" id="btn-lower-forks" style="font-size:11px;">
                        <i class="ri-arrow-down-line"></i> Lower Ground (0.0m)
                    </button>
                </div>
            </div>

            <!-- Position & Camera Controls -->
            <div style="display:flex; flex-direction:column; gap:6px;">
                <button class="dt-sidebar-btn" id="btn-follow-agv" style="width:100%; justify-content:center;">
                    <i class="ri-focus-3-line"></i> Lock Follow Camera
                </button>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                    <button class="dt-sidebar-btn" id="drawer-move-btn"><i class="ri-drag-move-fill"></i> Nudge Position</button>
                    <button class="dt-sidebar-btn" id="drawer-dup-btn"><i class="ri-refresh-line"></i> Rotate 90°</button>
                </div>
            </div>
        `;

        document.getElementById('btn-dispatch-mission')?.addEventListener('click', () => this.onActionCallback?.('dispatch_mission', {}));
        document.getElementById('btn-charge-agv')?.addEventListener('click', () => this.onActionCallback?.('charge_battery', {}));
        document.getElementById('btn-lift-forks')?.addEventListener('click', () => this.onActionCallback?.('lift_forks', {}));
        document.getElementById('btn-lower-forks')?.addEventListener('click', () => this.onActionCallback?.('lower_forks', {}));
        document.getElementById('btn-follow-agv')?.addEventListener('click', () => this.onActionCallback?.('follow_vehicle', {}));
        document.getElementById('drawer-move-btn')?.addEventListener('click', () => this.onActionCallback?.('move', {}));
        document.getElementById('drawer-dup-btn')?.addEventListener('click', () => this.onActionCallback?.('rotate', {}));
    }

    renderConveyorView(data) {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-git-merge-line" style="color:#0284c7; margin-right:4px;"></i> Roller Conveyor System`;
        if (!body) return;

        const status = data.status || 'Running';
        const isRunning = status.toLowerCase().includes('run');
        const speed = data.speed || 1.2;
        const direction = data.direction || 'Inbound';
        const throughput = data.throughput || 420;

        body.innerHTML = `
            <div style="background: linear-gradient(135deg, rgba(2,132,199,0.12), rgba(56,189,248,0.06)); border: 1px solid rgba(56,189,248,0.4); border-radius: 10px; padding: 12px; margin-bottom: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11px; font-weight:800; color:#0284c7; text-transform:uppercase;">
                        <i class="ri-dashboard-3-line"></i> Conveyor Drive Telemetry
                    </span>
                    <span class="status-pill ${isRunning ? 'green' : 'amber'}">${isRunning ? 'RUNNING' : 'STOPPED'}</span>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                    <div style="background:#ffffff; padding:8px; border-radius:8px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9.5px; color:#64748b; font-weight:700;">BELT SPEED</div>
                        <div style="font-size:20px; font-weight:900; color:#0284c7; font-family:monospace;">${speed} m/s</div>
                    </div>
                    <div style="background:#ffffff; padding:8px; border-radius:8px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9.5px; color:#64748b; font-weight:700;">THROUGHPUT</div>
                        <div style="font-size:20px; font-weight:900; color:#16a34a; font-family:monospace;">${throughput} /hr</div>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:10.5px; color:#475569; margin-top:8px;">
                    <span><i class="ri-arrow-left-right-line" style="color:#0284c7;"></i> Direction: <b>${direction} Flow</b></span>
                    <span><i class="ri-shield-check-line" style="color:#16a34a;"></i> Photo-Eye: <b>Clear (No Jam)</b></span>
                </div>
            </div>

            <!-- Conveyor Controls -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:8px;">
                    <i class="ri-settings-3-line" style="color:#0284c7;"></i> Belt &amp; Motor Operations
                </div>
                <div style="display:flex; flex-direction:column; gap:6px;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="btn-toggle-conveyor" style="width:100%; justify-content:center;">
                        <i class="${isRunning ? 'ri-pause-circle-line' : 'ri-play-circle-line'}"></i> ${isRunning ? 'Stop Conveyor Motor' : 'Start Conveyor Motor'}
                    </button>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                        <button class="dt-sidebar-btn" id="btn-reverse-conveyor" style="font-size:11px;">
                            <i class="ri-repeat-line"></i> Reverse Direction
                        </button>
                        <button class="dt-sidebar-btn" id="btn-spawn-box" style="font-size:11px; color:#16a34a; border-color:#bbf7d0;">
                            <i class="ri-box-3-line"></i> + Spawn Carton
                        </button>
                    </div>
                    <button class="dt-sidebar-btn" id="btn-clear-conveyor" style="width:100%; justify-content:center; color:#64748b;">
                        <i class="ri-brush-line"></i> Clear Belt &amp; Reset Sensor Jams
                    </button>
                </div>
            </div>
        `;

        document.getElementById('btn-toggle-conveyor')?.addEventListener('click', () => this.onActionCallback?.('toggle_conveyor', {}));
        document.getElementById('btn-reverse-conveyor')?.addEventListener('click', () => this.onActionCallback?.('reverse_conveyor', {}));
        document.getElementById('btn-spawn-box')?.addEventListener('click', () => this.onActionCallback?.('spawn_box', {}));
        document.getElementById('btn-clear-conveyor')?.addEventListener('click', () => this.onActionCallback?.('clear_conveyor', {}));
    }

    renderTruckView(data) {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-truck-line" style="color:#2563eb; margin-right:4px;"></i> Logistics Trailer &amp; Dock Bay`;
        if (!body) return;

        const carrier = data.carrier || 'FedEx Freight';
        const dockBay = data.dockBay || 'Dock Bay 1';
        const status = data.status || 'Docked & Active';
        const loadProgress = data.loadProgress !== undefined ? data.loadProgress : 65;
        const reeferTemp = data.reeferTemp || '-20.4°C';

        body.innerHTML = `
            <div style="background: linear-gradient(135deg, rgba(37,99,235,0.12), rgba(96,165,250,0.06)); border: 1px solid rgba(96,165,250,0.4); border-radius: 10px; padding: 12px; margin-bottom: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11px; font-weight:800; color:#2563eb; text-transform:uppercase;">
                        <i class="ri-map-pin-2-line"></i> ${dockBay}
                    </span>
                    <span class="status-pill green">${status}</span>
                </div>
                <div style="font-size:13px; font-weight:800; color:#1e293b; margin-bottom:4px;">${carrier}</div>
                <div style="font-size:11px; color:#64748b; margin-bottom:8px;">Reefer Unit: <b style="color:#0284c7;">${reeferTemp}</b></div>
                <div style="background:#ffffff; border-radius:6px; padding:8px; border:1px solid #e2e8f0;">
                    <div style="display:flex; justify-content:space-between; font-size:10px; font-weight:700; color:#475569; margin-bottom:4px;">
                        <span>LOADING PROGRESS</span>
                        <span style="color:#16a34a;">${loadProgress}% Complete</span>
                    </div>
                    <div style="width:100%; height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
                        <div style="width:${loadProgress}%; height:100%; background:#16a34a; border-radius:4px;"></div>
                    </div>
                </div>
            </div>

            <!-- Dock Actions -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:8px;">
                    <i class="ri-door-line" style="color:#2563eb;"></i> Dock Bay Operations
                </div>
                <div style="display:flex; flex-direction:column; gap:6px;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="btn-toggle-dock-door" style="width:100%; justify-content:center;">
                        <i class="ri-door-lock-line"></i> Open / Close Dock Sectional Door
                    </button>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                        <button class="dt-sidebar-btn" id="btn-start-unload" style="font-size:11px; color:#16a34a; border-color:#bbf7d0;">
                            <i class="ri-download-2-line"></i> Start Unloading
                        </button>
                        <button class="dt-sidebar-btn" id="btn-start-load" style="font-size:11px; color:#0284c7; border-color:#bae6fd;">
                            <i class="ri-upload-2-line"></i> Start Loading
                        </button>
                    </div>
                    <button class="dt-sidebar-btn" id="btn-dispatch-truck" style="width:100%; justify-content:center; color:#ea580c; border-color:#fed7aa;">
                        <i class="ri-check-double-line"></i> Clearance Departure &amp; Call Next
                    </button>
                </div>
            </div>
        `;

        document.getElementById('btn-toggle-dock-door')?.addEventListener('click', () => this.onActionCallback?.('toggle_dock_door', {}));
        document.getElementById('btn-start-unload')?.addEventListener('click', () => this.onActionCallback?.('start_unloading', {}));
        document.getElementById('btn-start-load')?.addEventListener('click', () => this.onActionCallback?.('start_loading', {}));
        document.getElementById('btn-dispatch-truck')?.addEventListener('click', () => this.onActionCallback?.('dispatch_truck', {}));
    }

    renderWorkstationView(data) {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-tools-line" style="color:#059669; margin-right:4px;"></i> Packing &amp; QA Workstation`;
        if (!body) return;

        const worker = data.worker || 'Alex Rivera (Lead Specialist)';
        const throughput = data.throughput || 128;
        const passRate = data.qaPassRate || '99.4%';

        body.innerHTML = `
            <div style="background: linear-gradient(135deg, rgba(5,150,105,0.12), rgba(52,211,153,0.06)); border: 1px solid rgba(52,211,153,0.4); border-radius: 10px; padding: 12px; margin-bottom: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11px; font-weight:800; color:#059669; text-transform:uppercase;">
                        <i class="ri-user-star-line"></i> Staff Assigned
                    </span>
                    <span class="status-pill green">ACTIVE</span>
                </div>
                <div style="font-size:13px; font-weight:800; color:#1e293b; margin-bottom:6px;">${worker}</div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                    <div style="background:#ffffff; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9px; color:#64748b; font-weight:700;">THROUGHPUT</div>
                        <div style="font-size:16px; font-weight:900; color:#059669;">${throughput} UPH</div>
                    </div>
                    <div style="background:#ffffff; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0; text-align:center;">
                        <div style="font-size:9px; color:#64748b; font-weight:700;">QA PASS RATE</div>
                        <div style="font-size:16px; font-weight:900; color:#16a34a;">${passRate}</div>
                    </div>
                </div>
            </div>

            <!-- Role Selector -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px;">
                <div style="font-size:11px; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:8px;">
                    <i class="ri-briefcase-line" style="color:#059669;"></i> Assign Task Role
                </div>
                <div style="display:flex; flex-direction:column; gap:6px;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="btn-task-pick-pack" style="justify-content:center;">
                        <i class="ri-box-3-line"></i> High-Speed Pick &amp; Pack Mode
                    </button>
                    <button class="dt-sidebar-btn" id="btn-task-qa" style="justify-content:center;">
                        <i class="ri-shield-check-line"></i> Strict Quality Inspection &amp; Audit
                    </button>
                    <button class="dt-sidebar-btn" id="btn-task-break" style="justify-content:center; color:#64748b;">
                        <i class="ri-cup-line"></i> Set Station on Break
                    </button>
                </div>
            </div>
        `;

        document.getElementById('btn-task-pick-pack')?.addEventListener('click', () => this.onActionCallback?.('assign_role', { role: 'Pick & Pack' }));
        document.getElementById('btn-task-qa')?.addEventListener('click', () => this.onActionCallback?.('assign_role', { role: 'QA Inspection' }));
        document.getElementById('btn-task-break')?.addEventListener('click', () => this.onActionCallback?.('assign_role', { role: 'Break' }));
    }

    renderWorkerView(data) {
        this.renderWorkstationView(data);
    }

    renderRackView(data) {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-archive-line" style="color:#0284c7; margin-right:4px;"></i> Object Properties`;
        if (!body) return;

        const statusClass = (data.status === 'Operational' || data.status === 'Collected' || data.status === 'Active') ? 'green' : 'amber';

        const isCold = (data.zone && data.zone.toLowerCase().includes('cold')) ||
                       (data.name && (data.name.toLowerCase().includes('refrigerat') || data.name.toLowerCase().includes('chill') || data.name.toLowerCase().includes('freez') || data.name.toLowerCase().includes('°c')));

        let coldTelemetryHtml = '';
        if (isCold) {
            const isFrozen = (data.name && data.name.includes('-25')) || (data.zone && data.zone.toLowerCase().includes('frost'));
            const tempVal = isFrozen ? '-25.2°C' : '-4.1°C';
            const targetVal = isFrozen ? '-26.0°C' : '-5.0°C';
            const rhVal = isFrozen ? '68% RH' : '86% RH';

            coldTelemetryHtml = `
            <div style="background: rgba(2, 132, 199, 0.08); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 8px; padding: 10px 12px; margin-bottom: 12px;">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                    <span style="font-size: 11px; font-weight: 700; color: #0284c7; text-transform: uppercase; letter-spacing: 0.5px;">
                        <i class="ri-temp-cold-line" style="color: #38bdf8; margin-right: 4px;"></i> Cold-Chain Telemetry
                    </span>
                    <span style="font-size: 10px; background: #0284c7; color: #fff; padding: 1px 6px; border-radius: 4px; font-weight: 600;">ACTIVE COOLING</span>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px;">
                    <div style="background: rgba(255,255,255,0.7); padding: 6px 8px; border-radius: 6px;">
                        <div style="font-size: 9px; color: #64748b; font-weight: 600;">SENSOR TEMP</div>
                        <div style="font-size: 14px; font-weight: 800; color: #0369a1;">${tempVal}</div>
                    </div>
                    <div style="background: rgba(255,255,255,0.7); padding: 6px 8px; border-radius: 6px;">
                        <div style="font-size: 9px; color: #64748b; font-weight: 600;">TARGET SETPOINT</div>
                        <div style="font-size: 14px; font-weight: 800; color: #0284c7;">${targetVal}</div>
                    </div>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 10px; color: #475569; margin-top: 6px; padding: 0 2px;">
                    <span><i class="ri-drop-line" style="color: #0284c7;"></i> Humidity: <b>${rhVal}</b></span>
                    <span><i class="ri-shield-check-line" style="color: #16a34a;"></i> Seal: <b>100% OK</b></span>
                </div>
            </div>
            `;
        }

        const currentTiers = parseInt(data.numTiers || data.tiers || 3, 10);
        const currentL = parseFloat(data.length || 3.4).toFixed(1);
        const currentW = parseFloat(data.width || 1.2).toFixed(1);
        const currentH = parseFloat(data.height || 4.5).toFixed(1);

        // Count loaded slots
        const numSlots = Math.max(1, Math.floor(parseFloat(currentL) / 1.05));
        let filledSlotsCount = 0;
        const totalSlotsCount = currentTiers * numSlots;
        const slots = data.slots || {};

        for (let t = 1; t <= currentTiers; t++) {
            for (let s = 1; s <= numSlots; s++) {
                const sl = slots[`F${t}_S${s}`];
                if (sl && sl.count > 0) filledSlotsCount++;
            }
        }
        const occupancyPct = Math.round((filledSlotsCount / totalSlotsCount) * 100);

        // Get stored products for active facility
        let products = data.products;
        if (!Array.isArray(products) || products.length === 0) {
            let activeWhCode = 'WH-GEN-01';
            try {
                const saved = localStorage.getItem('omnistock_active_warehouse');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed && parsed.code) activeWhCode = parsed.code;
                }
            } catch (e) {}
            products = getProductsForRack(data.id || 101, activeWhCode);
        }

        // Render Positional Slot Matrix Preview
        const slotMatrixHtml = this.generateSlotMatrixHtml(currentTiers, numSlots, slots, this.isEditMode, products);

        const productsHtml = (products && products.length) ? `
            <div style="margin-top: 14px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                <div style="font-size: 11px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
                    <span><i class="${isCold ? 'ri-temp-cold-line' : 'ri-archive-line'}" style="color: #2563eb;"></i> Stored Inventory Products</span>
                    <span style="font-size: 10px; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 4px; font-weight: 700;">${products.length} SKU${products.length > 1 ? 's' : ''}</span>
                </div>
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    ${products.map(p => `
                        <div style="display: flex; gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 10px; align-items: center;">
                            <img src="${p.photo}" alt="${p.name}" style="width: 46px; height: 46px; border-radius: 8px; object-fit: cover; border: 1px solid #cbd5e1; background: #ffffff; flex-shrink: 0;">
                            <div style="flex: 1; min-width: 0;">
                                <div style="font-size: 12px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.name}</div>
                                <div style="margin-top: 2px;">
                                    <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 9.5px; font-weight: 700; color: #0369a1; background: #e0f2fe; padding: 1.5px 6px; border-radius: 4px; border: 1px solid #bae6fd;">
                                        <i class="${isCold ? 'ri-temp-cold-line' : (p.sku && p.sku.includes('PHARM') ? 'ri-heart-pulse-line' : 'ri-check-line')}"></i> ${p.commonUse || (isCold ? 'Cold Storage Item' : 'Inventory Item')}
                                    </span>
                                </div>
                                <div style="display: flex; justify-content: space-between; font-size: 10px; color: #64748b; margin-top: 3px;">
                                    <span style="font-family: monospace; font-weight: 600; color: #475569;">${p.sku || 'SKU'}</span>
                                    <span style="font-weight: 700; color: #16a34a;">${(p.stockQty || 1000).toLocaleString()} Units</span>
                                </div>
                                ${p.batch ? `<div style="font-size: 9px; color: #94a3b8; margin-top: 2px;">Lot: <b>${p.batch}</b> | Exp: <b>${p.expiry || 'N/A'}</b></div>` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : '';

        let actionsHtml = '';
        if (this.isEditMode) {
            actionsHtml = `
                <!-- Quick Floor & Box Actions (Edit Mode Active) -->
                <div style="margin-top: 14px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px 12px;">
                    <div style="font-size: 11px; font-weight: 700; color: #166534; text-transform: uppercase; margin-bottom: 8px; display:flex; justify-content:space-between; align-items:center;">
                        <span><i class="ri-edit-2-line"></i> Quick Rack Actions</span>
                        <span style="font-size: 9.5px; background: #dcfce7; color: #15803d; padding: 2px 6px; border-radius: 4px;">EDIT MODE ON</span>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px;">
                        <button class="dt-sidebar-btn" id="drawer-quick-add-floor-btn" style="background:#ffffff; color:#0284c7; border-color:#bae6fd; font-size:11px; font-weight:700;">
                            <i class="ri-add-circle-line"></i> + Floor on Top
                        </button>
                        <button class="dt-sidebar-btn" id="drawer-quick-rem-floor-btn" style="background:#ffffff; color:#475569; font-size:11px;">
                            <i class="ri-indeterminate-circle-line"></i> - Rem Top Floor
                        </button>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
                        <button class="dt-sidebar-btn" id="drawer-quick-add-box-btn" style="background:#ffffff; color:#16a34a; border-color:#bbf7d0; font-size:11px; font-weight:700;">
                            <i class="ri-box-3-line"></i> + Add Box
                        </button>
                        <button class="dt-sidebar-btn" id="drawer-quick-rem-box-btn" style="background:#ffffff; color:#64748b; font-size:11px;">
                            <i class="ri-delete-bin-line"></i> - Less Boxes
                        </button>
                    </div>
                </div>

                <div style="margin-top: 10px; display: flex; flex-direction: column; gap: 8px;">
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="drawer-edit-btn" style="width: 100%;">
                        <i class="ri-layout-masonry-line"></i> Customize Position Slots & Floors
                    </button>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                        <button class="dt-sidebar-btn" id="drawer-move-btn">
                            <i class="ri-drag-move-fill"></i> Move Position
                        </button>
                        <button class="dt-sidebar-btn" id="drawer-dup-btn">
                            <i class="ri-file-copy-line"></i> Duplicate
                        </button>
                    </div>
                    <button class="dt-sidebar-btn" id="drawer-del-btn" style="color: #ef4444; border-color: #fca5a5;">
                        <i class="ri-delete-bin-line"></i> Delete Rack
                    </button>
                </div>
            `;
        } else {
            actionsHtml = `
                <div style="margin-top: 14px; padding: 10px 12px; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; text-align: center;">
                    <div style="font-size: 11px; font-weight: 700; color: #64748b; margin-bottom: 2px;">
                        <i class="ri-lock-line" style="color: #94a3b8;"></i> View Only Mode
                    </div>
                    <div style="font-size: 10px; color: #94a3b8; line-height: 1.4;">
                        Turn ON <b>Edit Mode</b> in the top navbar to add floors on top or place boxes into specific slot positions.
                    </div>
                </div>
            `;
        }

        body.innerHTML = `
            ${coldTelemetryHtml}

            <!-- Architecture & Dimensions Summary -->
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px;">
                <div style="font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; margin-bottom: 6px; display:flex; justify-content:space-between;">
                    <span><i class="ri-building-line" style="color:#0284c7;"></i> Rack Structure</span>
                    <span style="color:#0284c7; font-weight:800;">${currentTiers} Floors (${currentH}m Height)</span>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 11px;">
                    <div style="background: #ffffff; padding: 6px 8px; border-radius: 6px; border: 1px solid #e2e8f0;">
                        <div style="font-size: 9px; color: #94a3b8; font-weight: 600;">HEIGHT × BREADTH</div>
                        <div style="font-weight: 700; color: #1e293b;">${currentH}m H × ${currentW}m B</div>
                    </div>
                    <div style="background: #ffffff; padding: 6px 8px; border-radius: 6px; border: 1px solid #e2e8f0;">
                        <div style="font-size: 9px; color: #94a3b8; font-weight: 600;">BAY LENGTH</div>
                        <div style="font-weight: 700; color: #1e293b;">${currentL}m Length</div>
                    </div>
                </div>
                <div style="margin-top: 6px; background: #ffffff; padding: 6px 8px; border-radius: 6px; border: 1px solid #e2e8f0; font-size: 11px; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <span style="font-size: 9px; color: #94a3b8; font-weight: 600; display:block;">SLOT OCCUPANCY</span>
                        <span style="font-weight: 800; color: #1e293b;">${filledSlotsCount} / ${totalSlotsCount} Slots Loaded</span>
                    </div>
                    <span style="font-size: 11px; font-weight: 800; color: #16a34a; background: #dcfce7; padding: 2px 6px; border-radius: 4px;">${occupancyPct}%</span>
                </div>
            </div>

            <!-- Positional Slot Matrix Grid -->
            ${slotMatrixHtml}

            <div class="dt-prop-group" style="margin-top: 12px;">
                <label class="dt-prop-label">OBJECT NAME</label>
                <div class="dt-prop-value-box" id="prop-object-name">${data.name || 'Industrial Rack'}</div>
            </div>

            <div class="dt-prop-group">
                <label class="dt-prop-label">STORED PRODUCT(S) &amp; BOX LOCATIONS</label>
                <div class="dt-prop-value-box" id="prop-stored-products" style="background: #f0f9ff; border: 1px solid #bae6fd; padding: 6px 10px;">
                    ${(products && products.length > 0) ? products.map(p => {
                        const locSummary = getProductStorageSummary(p, products, currentTiers, numSlots, slots);
                        return `
                        <div style="display: flex; flex-direction: column; gap: 2px; padding: 4px 0; ${products.length > 1 ? 'border-bottom: 1px dashed #bae6fd;' : ''}">
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; color: #0369a1;">
                                <i class="ri-box-3-fill" style="color: #0284c7; font-size: 13px; flex-shrink: 0;"></i>
                                <span style="white-space: normal; line-height: 1.3;">${p.name}</span>
                            </div>
                            <div style="font-size: 10px; color: #64748b; padding-left: 19px; display: flex; align-items: center; gap: 4px;">
                                <i class="ri-map-pin-2-line" style="color: #0284c7; font-size: 11px;"></i>
                                <span><b>Boxes in:</b> <span style="color:#0f172a; font-weight:600;">${locSummary.locationText}</span> ${locSummary.boxCount !== null ? `<b style="color:#16a34a;">(${locSummary.boxCount} boxes)</b>` : ''}</span>
                            </div>
                        </div>
                        `;
                    }).join('') : '<span style="color: #94a3b8; font-weight: 500;">No assigned products</span>'}
                </div>
            </div>

            <div class="dt-prop-group">
                <label class="dt-prop-label">ZONE</label>
                <div class="dt-prop-value-box" id="prop-zone">${data.zone || 'Storage Zone A'}</div>
            </div>

            <div class="dt-prop-group">
                <label class="dt-prop-label">CAPACITY</label>
                <div class="dt-prop-value-box" id="prop-capacity">${(data.capacity || (currentTiers * 1500)).toLocaleString()} Units</div>
            </div>

            <div class="dt-prop-group">
                <label class="dt-prop-label">STATUS</label>
                <div>
                    <span class="status-pill ${statusClass}" id="prop-status">${data.status || 'Operational'}</span>
                </div>
            </div>

            <div class="dt-prop-group">
                <label class="dt-prop-label">LOCATION</label>
                <div class="dt-prop-value-box" id="prop-location">${data.location || 'Aisle Corridor / Bay 1'}</div>
            </div>

            ${productsHtml}
            ${actionsHtml}
        `;

        // Slot Cell Hover & Click Handlers
        body.querySelectorAll('.dt-slot-cell').forEach(cell => {
            const f = parseInt(cell.dataset.floor, 10);
            const s = parseInt(cell.dataset.slot, 10);

            // Hover popover with individual box layers & delete option
            cell.addEventListener('mouseenter', () => {
                this.showSlotHoverPopover(cell, f, s);
            });
            cell.addEventListener('mouseleave', () => {
                this.hideSlotHoverPopover();
            });

            // Direct Slot Cell Click Handler (only active in edit mode)
            cell.addEventListener('click', () => {
                if (this.isEditMode) {
                    this.onActionCallback?.('cycle_slot', { floor: f, slot: s });
                }
            });
        });

        // Direct Floor Delete Button Handler
        body.querySelectorAll('.dt-del-floor-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (this.isEditMode) {
                    const f = parseInt(btn.dataset.delFloor, 10);
                    this.onActionCallback?.('delete_floor', { floor: f });
                }
            });
        });

        if (this.isEditMode) {
            document.getElementById('drawer-quick-add-floor-btn')?.addEventListener('click', () => this.onActionCallback?.('add_floor'));
            document.getElementById('drawer-quick-rem-floor-btn')?.addEventListener('click', () => this.onActionCallback?.('remove_floor'));
            document.getElementById('drawer-quick-add-box-btn')?.addEventListener('click', () => this.onActionCallback?.('add_box'));
            document.getElementById('drawer-quick-rem-box-btn')?.addEventListener('click', () => this.onActionCallback?.('remove_box'));
            document.getElementById('drawer-edit-btn')?.addEventListener('click', () => this.enableEditMode());
            document.getElementById('drawer-move-btn')?.addEventListener('click', () => this.onActionCallback?.('move'));
            document.getElementById('drawer-dup-btn')?.addEventListener('click', () => this.onActionCallback?.('duplicate'));
            document.getElementById('drawer-del-btn')?.addEventListener('click', () => this.onActionCallback?.('delete'));
        }

        // If user is currently interacting with a slot popover, re-link and refresh content smoothly
        if (this.activeHoverTarget && this.isHoveringPopover) {
            const { floorNum, slotNum } = this.activeHoverTarget;
            const newCell = body.querySelector(`.dt-slot-cell[data-floor="${floorNum}"][data-slot="${slotNum}"]`);
            if (newCell) {
                this.showSlotHoverPopover(newCell, floorNum, slotNum);
            }
        }
    }

    /**
     * Ensures the global floating slot hover popover DOM element exists
     */
    ensureSlotHoverPopover() {
        if (!this.slotHoverPopover) {
            let el = document.getElementById('dt-slot-hover-popover');
            if (!el) {
                el = document.createElement('div');
                el.id = 'dt-slot-hover-popover';
                el.className = 'dt-slot-hover-popover';
                document.body.appendChild(el);
            }
            el.addEventListener('mouseenter', () => {
                this.isHoveringPopover = true;
                if (this.slotHoverTimeout) {
                    clearTimeout(this.slotHoverTimeout);
                    this.slotHoverTimeout = null;
                }
            });
            el.addEventListener('mouseleave', () => {
                this.isHoveringPopover = false;
                this.hideSlotHoverPopover();
            });
            this.slotHoverPopover = el;
        }
        return this.slotHoverPopover;
    }

    /**
     * Displays an interactive floating hover card for the hovered cargo slot
     * with individual box layer breakdown and dedicated delete options.
     */
    showSlotHoverPopover(targetCell, floorNum, slotNum, editContext = null) {
        if (this.slotHoverTimeout) {
            clearTimeout(this.slotHoverTimeout);
            this.slotHoverTimeout = null;
        }

        const popover = this.ensureSlotHoverPopover();
        
        // Find live DOM element in drawer if targetCell was replaced during re-render
        const liveCell = (targetCell && document.body.contains(targetCell))
            ? targetCell
            : (this.drawer?.querySelector(`.dt-slot-cell[data-floor="${floorNum}"][data-slot="${slotNum}"]`) || targetCell);

        this.activeHoverTarget = { targetCell: liveCell, floorNum, slotNum, editContext };

        const data = this.currentData || {};
        let products = data.products;
        if (!Array.isArray(products) || products.length === 0) {
            let activeWhCode = 'WH-GEN-01';
            try {
                const saved = localStorage.getItem('omnistock_active_warehouse');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed && parsed.code) activeWhCode = parsed.code;
                }
            } catch (e) {}
            products = getProductsForRack(data.id || 101, activeWhCode);
        }

        const slots = (editContext && editContext.currentSlots) ? editContext.currentSlots : (data.slots || {});
        const key = `F${floorNum}_S${slotNum}`;
        const sl = slots[key];
        const count = sl && sl.count > 0 ? sl.count : 0;
        const type = sl && sl.type ? sl.type : (data.boxType || 'cardboard');
        const itemProduct = getProductForSlot(products, floorNum, slotNum, data.numTiers || 3);

        const boxIconMap = {
            'cardboard': '📦 Kraft Cardboard',
            'wood_crate': '🪵 Wooden Crate',
            'pharma': '💊 Pharma Shipper',
            'cold_vault': '❄️ Cold Vault Box',
            'plastic_tote': '🟦 Logistics Tote',
            'metal_cage': '🗄️ Metal Wire Cage',
            'mixed': '🔀 Mixed Inventory'
        };

        const typeName = boxIconMap[type] || '📦 Cargo Box';

        let boxRowsHtml = '';
        const isEdit = this.isEditMode || !!editContext;

        if (count > 0) {
            for (let layer = count; layer >= 1; layer--) {
                const layerLabel = count === 1 ? 'Single Box' : (layer === count ? 'Top Box' : (layer === 1 ? 'Bottom Box' : `Box #${layer}`));
                const delBtnHtml = isEdit ? `
                    <button type="button" class="dt-popover-del-btn" data-popover-del-layer="${layer}" title="Delete this individual box layer (${layerLabel})">
                        <i class="ri-delete-bin-line"></i> Delete Box
                    </button>
                ` : '';

                const prodTitle = itemProduct ? itemProduct.name : `Box #${layer}`;
                const prodMeta = itemProduct 
                    ? `${itemProduct.sku || ''} · ${itemProduct.batch || 'LOT-2026'}`
                    : typeName;
                const thumbHtml = (itemProduct && itemProduct.photo)
                    ? `<img src="${itemProduct.photo}" alt="${prodTitle}" style="width:28px; height:28px; border-radius:6px; object-fit:cover; border:1px solid #cbd5e1; flex-shrink:0; background:#ffffff;">`
                    : `<div class="dt-popover-box-badge">#${layer}</div>`;

                boxRowsHtml += `
                    <div class="dt-popover-box-row" style="align-items: center;">
                        <div class="dt-popover-box-info" style="align-items: center; gap: 8px; flex: 1; min-width: 0;">
                            ${thumbHtml}
                            <div style="flex: 1; min-width: 0;">
                                <div class="dt-popover-box-title" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 155px; font-weight: 800;" title="${prodTitle}">
                                    ${prodTitle}
                                </div>
                                <div class="dt-popover-box-desc" style="max-width: 155px; margin-top: 1px;">
                                    <span class="dt-popover-box-tag">${layerLabel}</span> <span style="color:#64748b; font-size:9.5px;">${prodMeta}</span>
                                </div>
                            </div>
                        </div>
                        ${delBtnHtml}
                    </div>
                `;
            }
        } else {
            boxRowsHtml = `
                <div class="dt-popover-empty-notice">
                    <i class="ri-inbox-line"></i>
                    <span>This bay slot is currently empty.</span>
                </div>
            `;
        }

        const addLayerBtn = (isEdit && count < 3) ? `
            <button type="button" class="dt-popover-action-btn dt-popover-add-btn" id="popover-btn-add-layer">
                <i class="ri-add-circle-line"></i> + Add Box
            </button>
        ` : '';

        const clearBayBtn = (isEdit && count > 0) ? `
            <button type="button" class="dt-popover-action-btn dt-popover-clear-btn" id="popover-btn-clear-bay">
                <i class="ri-delete-bin-7-line"></i> Clear Bay
            </button>
        ` : '';

        const footerHtml = isEdit ? `
            <div class="dt-popover-footer">
                ${addLayerBtn}
                ${clearBayBtn}
            </div>
        ` : `
            <div class="dt-popover-footer" style="font-size:10px; color:#94a3b8; justify-content:center; padding-top:6px; border-top:1px solid #f1f5f9;">
                <i class="ri-lock-line" style="margin-right:3px;"></i> Turn ON Edit Mode to add or remove boxes
            </div>
        `;

        const headerSubtitle = (itemProduct && count > 0)
            ? `<div style="font-size:10.5px; font-weight:700; color:#0369a1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:180px; margin-top:2px;" title="${itemProduct.name}">📦 ${itemProduct.name}</div>`
            : '';

        popover.innerHTML = `
            <div class="dt-popover-header">
                <div style="min-width:0; flex:1;">
                    <div class="dt-popover-title">
                        <i class="ri-layout-masonry-line" style="color: #0284c7;"></i>
                        <span>Floor ${floorNum} · Bay ${slotNum}</span>
                    </div>
                    ${headerSubtitle}
                </div>
                <span class="dt-popover-badge ${count > 0 ? 'loaded' : 'empty'}">${count > 0 ? `${count} Box${count > 1 ? 'es' : ''}` : 'Empty'}</span>
            </div>
            <div class="dt-popover-body">
                ${boxRowsHtml}
            </div>
            ${footerHtml}
        `;

        // Bind delete layer buttons
        popover.querySelectorAll('[data-popover-del-layer]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const layer = parseInt(btn.dataset.popoverDelLayer, 10);
                
                if (editContext) {
                    const newCount = Math.max(0, count - 1);
                    editContext.currentSlots[key] = { type: type, count: newCount };
                    editContext.triggerLiveUpdate();
                    editContext.renderEditorContent();
                } else {
                    this.onActionCallback?.('delete_slot_layer', { floor: floorNum, slot: slotNum, layer: layer });
                }

                setTimeout(() => {
                    if (this.activeHoverTarget && this.activeHoverTarget.floorNum === floorNum && this.activeHoverTarget.slotNum === slotNum) {
                        this.showSlotHoverPopover(liveCell, floorNum, slotNum, editContext);
                    }
                }, 40);
            });
        });

        // Bind add layer button
        popover.querySelector('#popover-btn-add-layer')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (editContext) {
                const newCount = Math.min(3, count + 1);
                editContext.currentSlots[key] = { type: type, count: newCount };
                editContext.triggerLiveUpdate();
                editContext.renderEditorContent();
            } else {
                this.onActionCallback?.('add_slot_layer', { floor: floorNum, slot: slotNum });
            }

            setTimeout(() => {
                if (this.activeHoverTarget && this.activeHoverTarget.floorNum === floorNum && this.activeHoverTarget.slotNum === slotNum) {
                    this.showSlotHoverPopover(liveCell, floorNum, slotNum, editContext);
                }
            }, 40);
        });

        // Bind clear bay button
        popover.querySelector('#popover-btn-clear-bay')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (editContext) {
                editContext.currentSlots[key] = { type: type, count: 0 };
                editContext.triggerLiveUpdate();
                editContext.renderEditorContent();
            } else {
                this.onActionCallback?.('delete_box', { floor: floorNum, slot: slotNum });
            }

            setTimeout(() => {
                if (this.activeHoverTarget && this.activeHoverTarget.floorNum === floorNum && this.activeHoverTarget.slotNum === slotNum) {
                    this.showSlotHoverPopover(liveCell, floorNum, slotNum, editContext);
                }
            }, 40);
        });

        // Position popover relative to liveCell
        if (liveCell && liveCell.getBoundingClientRect) {
            popover.style.display = 'block';
            popover.style.visibility = 'hidden';

            const rect = liveCell.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                const popW = 240;
                const popH = popover.offsetHeight || 150;

                // Position to the left of the drawer cell
                let left = rect.left - popW - 10;
                if (left < 10) {
                    left = rect.right + 10;
                }

                let top = rect.top + (rect.height / 2) - (popH / 2);
                if (top < 10) top = 10;
                if (top + popH > window.innerHeight - 10) {
                    top = Math.max(10, window.innerHeight - popH - 10);
                }

                popover.style.left = `${left}px`;
                popover.style.top = `${top}px`;
            }
            popover.style.visibility = 'visible';
            popover.classList.add('visible');
        }
    }

    /**
     * Hides the floating slot hover popover
     */
    hideSlotHoverPopover(immediate = false) {
        if (this.slotHoverTimeout) {
            clearTimeout(this.slotHoverTimeout);
            this.slotHoverTimeout = null;
        }

        const doHide = () => {
            if (this.isHoveringPopover && !immediate) return;
            if (this.slotHoverPopover) {
                this.slotHoverPopover.classList.remove('visible');
                this.slotHoverPopover.style.display = 'none';
                this.activeHoverTarget = null;
            }
        };

        if (immediate) {
            doHide();
        } else {
            this.slotHoverTimeout = setTimeout(doHide, 180);
        }
    }

    /**
     * Generates the visual Floor & Bay Slot Matrix HTML
     */
    generateSlotMatrixHtml(numTiers, numSlots, slots, isInteractive = false, products = []) {
        const boxIconMap = {
            'cardboard': '📦',
            'wood_crate': '🪵',
            'pharma': '💊',
            'cold_vault': '❄️',
            'plastic_tote': '🟦',
            'metal_cage': '🗄️',
            'mixed': '🔀'
        };

        let tiersHtml = '';
        // Render from Top Floor down to Floor 1
        for (let t = numTiers; t >= 1; t--) {
            let slotsHtml = '';
            for (let s = 1; s <= numSlots; s++) {
                const key = `F${t}_S${s}`;
                const sl = slots[key];
                const isLoaded = sl && sl.count > 0;
                const icon = isLoaded ? (boxIconMap[sl.type] || '📦') : '➕';
                const label = isLoaded ? `${sl.count}x` : 'Empty';
                const typeClass = isLoaded ? 'loaded' : 'empty';
                const itemProd = isLoaded ? getProductForSlot(products, t, s, numTiers) : null;
                const prodName = itemProd ? itemProd.name : '';
                const prodShort = prodName ? (prodName.length > 13 ? prodName.substring(0, 11) + '…' : prodName) : '';
                const cellTitle = isLoaded
                    ? `Floor ${t}, Bay ${s}: ${prodName ? `${prodName} (${sl.count}x boxes)` : `${sl.type} (${sl.count} layers)`}`
                    : `Floor ${t}, Bay ${s}: Empty Slot`;

                slotsHtml += `
                    <div class="dt-slot-cell ${typeClass} ${isInteractive ? 'interactive' : ''}" data-floor="${t}" data-slot="${s}" title="${cellTitle}">
                        <div class="dt-slot-icon">${icon}</div>
                        <div class="dt-slot-sub">Bay ${s} · ${label}</div>
                        ${(isLoaded && prodShort) ? `<div style="font-size:7.5px; color:#0369a1; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:68px; line-height:1; margin-top:2px;" title="${prodName}">${prodShort}</div>` : ''}
                    </div>
                `;
            }

            tiersHtml += `
                <div class="dt-slot-tier-row">
                    <div class="dt-slot-tier-label" style="display:flex; justify-content:space-between; align-items:center;">
                        <span>Floor ${t}${t === numTiers ? ' (Top)' : (t === 1 ? ' (Ground)' : '')}</span>
                        ${(numTiers > 1 && isInteractive) ? `<button type="button" class="dt-del-floor-btn" data-del-floor="${t}" title="Delete Floor ${t}">✕ Del Floor</button>` : ''}
                    </div>
                    <div class="dt-slot-tier-grid" style="grid-template-columns: repeat(${numSlots}, 1fr);">
                        ${slotsHtml}
                    </div>
                </div>
            `;
        }

        return `
            <div class="dt-slot-matrix-container">
                <div class="dt-slot-matrix-header">
                    <span><i class="ri-layout-masonry-line" style="color:#0284c7;"></i> Positional Cargo Slots</span>
                    <span style="font-size:10px; color:#64748b;">Floor 1 to ${numTiers}</span>
                </div>
                <div class="dt-slot-tiers-wrapper">
                    ${tiersHtml}
                </div>
            </div>
        `;
    }

    /**
     * Interactive Slot Matrix & Architecture Editor
     */
    enableEditMode() {
        if (!this.drawer) return;
        this.isEditing = true;
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-layout-masonry-line" style="color:#0284c7; margin-right:4px;"></i> Custom Slot & Floor Editor`;
        if (!body) return;

        const data = this.currentData || {};
        let currentTiers = parseInt(data.numTiers || data.tiers || 3, 10);
        let currentL = parseFloat(data.length || 3.4);
        let currentW = parseFloat(data.width || 1.2);
        let currentH = parseFloat(data.height || 4.5);
        let currentSlots = data.slots ? { ...data.slots } : {};
        let activeSelectedSlot = this.selectedSlot || { floor: currentTiers, slot: 1 };
        let activeBoxMaterial = data.boxType || 'cardboard';

        const numSlots = Math.max(1, Math.floor(currentL / 1.05));

        const renderEditorContent = () => {
            const matrixHtml = this.generateSlotMatrixHtml(currentTiers, numSlots, currentSlots, true, data.products || []);
            const slotKey = `F${activeSelectedSlot.floor}_S${activeSelectedSlot.slot}`;
            const targetSlot = currentSlots[slotKey] || null;
            const currentSlotCount = targetSlot ? targetSlot.count : 0;
            const currentSlotType = targetSlot ? targetSlot.type : activeBoxMaterial;

            body.innerHTML = `
                <form id="drawer-edit-form" style="display: flex; flex-direction: column; gap: 14px;">

                    <!-- 1. FLOOR LEVEL MANAGEMENT (Add Floor on Top) -->
                    <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <span style="font-size: 11px; font-weight: 800; color: #0284c7; text-transform: uppercase;">
                                <i class="ri-stack-line"></i> Shelf Floors / Levels
                            </span>
                            <span style="font-size: 11px; font-weight: 800; color: #0369a1; background: #e0f2fe; padding: 2px 8px; border-radius: 4px;" id="val-display-tiers">
                                ${currentTiers} Floors (${currentH.toFixed(1)}m H)
                            </span>
                        </div>

                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px;">
                            <button type="button" class="dt-sidebar-btn dt-sidebar-btn-primary" id="btn-add-floor-top" style="font-size:11.5px;">
                                <i class="ri-add-circle-line"></i> + Add Floor on Top
                            </button>
                            <button type="button" class="dt-sidebar-btn" id="btn-rem-floor-top" style="font-size:11.5px; background:#ffffff;">
                                <i class="ri-indeterminate-circle-line"></i> - Remove Top Floor
                            </button>
                        </div>
                        <div style="font-size:10px; color:#64748b; text-align:center;">
                            Adding a floor extends total height upward without shrinking lower shelf spaces.
                        </div>
                    </div>

                    <!-- 2. POSITIONAL BOX SLOTS MATRIX -->
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <span style="font-size: 11px; font-weight: 800; color: #1e293b; text-transform: uppercase;">
                                <i class="ri-hand-coin-line" style="color:#2563eb;"></i> Click Slot to Place Box
                            </span>
                            <span style="font-size: 10px; font-weight: 700; color: #2563eb;">
                                Selected: Floor ${activeSelectedSlot.floor}, Bay ${activeSelectedSlot.slot}
                            </span>
                        </div>

                        ${matrixHtml}

                        <!-- Active Slot Inspector & Placement Control -->
                        <div style="margin-top: 10px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px;">
                            <div style="font-size: 11px; font-weight: 700; color: #1e293b; margin-bottom: 8px; display:flex; justify-content:space-between;">
                                <span>Target Position: <b>Floor ${activeSelectedSlot.floor}, Bay ${activeSelectedSlot.slot}</b></span>
                                <span style="color:#0284c7; font-weight:800;">${currentSlotCount > 0 ? `${currentSlotCount} Layers` : 'Empty'}</span>
                            </div>

                            <!-- Layer Stacking Quick Buttons -->
                            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-bottom: 8px;">
                                <button type="button" class="dt-extent-preset-btn ${currentSlotCount === 0 ? 'active' : ''}" data-layer="0" style="padding:4px 0; font-size:10.5px;">Empty (0)</button>
                                <button type="button" class="dt-extent-preset-btn ${currentSlotCount === 1 ? 'active' : ''}" data-layer="1" style="padding:4px 0; font-size:10.5px;">1 Layer</button>
                                <button type="button" class="dt-extent-preset-btn ${currentSlotCount === 2 ? 'active' : ''}" data-layer="2" style="padding:4px 0; font-size:10.5px;">2 Layers</button>
                                <button type="button" class="dt-extent-preset-btn ${currentSlotCount === 3 ? 'active' : ''}" data-layer="3" style="padding:4px 0; font-size:10.5px;">3 Full</button>
                            </div>

                            <!-- Individual Box Action: Delete Box Button -->
                            ${currentSlotCount > 0 ? `
                                <div style="margin-bottom: 8px;">
                                    <button type="button" class="dt-sidebar-btn" id="btn-delete-active-box" style="width:100%; background:#fee2e2; border-color:#fca5a5; color:#dc2626; font-weight:700; font-size:11px; padding:6px 10px;">
                                        <i class="ri-delete-bin-line"></i> Delete Box Cargo (Floor ${activeSelectedSlot.floor}, Bay ${activeSelectedSlot.slot})
                                    </button>
                                </div>
                            ` : ''}

                            <!-- Box Material for Selected Slot -->
                            <div>
                                <label class="dt-prop-label" style="font-size:9.5px; margin-bottom:2px;">BOX CARGO MATERIAL</label>
                                <select id="select-slot-material" class="dt-search-input" style="padding: 6px 10px; font-size:11.5px; font-weight:600;">
                                    <option value="cardboard" ${currentSlotType === 'cardboard' ? 'selected' : ''}>📦 Kraft Brown Cardboard Cartons</option>
                                    <option value="wood_crate" ${currentSlotType === 'wood_crate' ? 'selected' : ''}>🪵 Industrial Wooden Crates</option>
                                    <option value="pharma" ${currentSlotType === 'pharma' ? 'selected' : ''}>💊 Cleanroom Pharma Shippers</option>
                                    <option value="cold_vault" ${currentSlotType === 'cold_vault' ? 'selected' : ''}>❄️ Cold Storage Vault Coolers</option>
                                    <option value="plastic_tote" ${currentSlotType === 'plastic_tote' ? 'selected' : ''}>🟦 Logistics Picking Bins</option>
                                    <option value="metal_cage" ${currentSlotType === 'metal_cage' ? 'selected' : ''}>🗄️ Steel Wire Cages</option>
                                </select>
                            </div>

                            <!-- Fill All / Clear All helper buttons -->
                            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px;">
                                <button type="button" class="dt-sidebar-btn" id="btn-fill-all-slots" style="font-size:10.5px; padding:4px 8px; background:#f8fafc;">
                                    <i class="ri-check-double-line"></i> Fill All Slots
                                </button>
                                <button type="button" class="dt-sidebar-btn" id="btn-clear-all-slots" style="font-size:10.5px; padding:4px 8px; background:#f8fafc; color:#ef4444;">
                                    <i class="ri-delete-bin-line"></i> Clear All Slots
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- 3. RACK EXTENTS: HEIGHT & BREADTH (DEPTH) -->
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
                        <span style="font-size: 11px; font-weight: 800; color: #475569; text-transform: uppercase; display:block; margin-bottom:10px;">
                            <i class="ri-ruler-2-line" style="color:#2563eb;"></i> Dimensions (Height & Breadth)
                        </span>

                        <!-- Breadth (Depth) -->
                        <div style="margin-bottom: 10px;">
                            <div style="display:flex; justify-content:space-between; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 4px;">
                                <span>Rack Breadth (Depth):</span>
                                <span style="font-weight: 800; color: #0284c7;" id="val-display-breadth">${currentW.toFixed(1)}m</span>
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <input type="range" id="slider-rack-breadth" min="0.8" max="3.0" step="0.1" value="${currentW}" class="dt-extent-slider" style="flex:1;">
                                <input type="number" id="num-rack-breadth" min="0.8" max="3.0" step="0.1" value="${currentW}" style="width: 55px; padding: 4px 6px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; font-weight:700;">
                            </div>
                        </div>

                        <!-- Bay Length -->
                        <div>
                            <div style="display:flex; justify-content:space-between; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 4px;">
                                <span>Rack Bay Length:</span>
                                <span style="font-weight: 800; color: #0284c7;" id="val-display-length">${currentL.toFixed(1)}m</span>
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <input type="range" id="slider-rack-length" min="1.8" max="6.5" step="0.1" value="${currentL}" class="dt-extent-slider" style="flex:1;">
                                <input type="number" id="num-rack-length" min="1.8" max="6.5" step="0.1" value="${currentL}" style="width: 55px; padding: 4px 6px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; font-weight:700;">
                            </div>
                        </div>
                    </div>

                    <!-- 4. OBJECT NAME & METADATA -->
                    <div class="dt-prop-group">
                        <label class="dt-prop-label" for="edit-prop-name">OBJECT NAME</label>
                        <input type="text" id="edit-prop-name" class="dt-search-input" value="${data.name || ''}" style="padding: 8px 12px;" required>
                    </div>

                    <div class="dt-prop-group">
                        <label class="dt-prop-label" for="edit-prop-zone">ZONE</label>
                        <select id="edit-prop-zone" class="dt-search-input" style="padding: 8px 12px; cursor: pointer;">
                            <option value="Storage A" ${data.zone === 'Storage A' ? 'selected' : ''}>Storage Zone A</option>
                            <option value="Storage B" ${data.zone === 'Storage B' ? 'selected' : ''}>Storage Zone B</option>
                            <option value="Cold Storage" ${data.zone === 'Cold Storage' ? 'selected' : ''}>Cold Storage</option>
                            <option value="Bulk Storage" ${data.zone === 'Bulk Storage' ? 'selected' : ''}>Bulk Storage</option>
                            <option value="Cleanroom ISO 7" ${data.zone === 'Cleanroom ISO 7' ? 'selected' : ''}>Cleanroom ISO 7</option>
                        </select>
                    </div>

                    <div class="dt-prop-group">
                        <label class="dt-prop-label" for="edit-prop-location">LOCATION DESCRIPTION</label>
                        <input type="text" id="edit-prop-location" class="dt-search-input" value="${data.location || ''}" style="padding: 8px 12px;" required>
                    </div>

                    <!-- Save & Cancel Action Buttons -->
                    <div style="margin-top: 4px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                        <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary">
                            <i class="ri-check-line"></i> Save Changes
                        </button>
                        <button type="button" class="dt-sidebar-btn" id="drawer-cancel-edit-btn">
                            Cancel
                        </button>
                    </div>
                </form>
            `;

            attachEditorEvents();

            if (this.activeHoverTarget && this.isHoveringPopover) {
                const { floorNum, slotNum, editContext } = this.activeHoverTarget;
                const newCell = body.querySelector(`.dt-slot-cell[data-floor="${floorNum}"][data-slot="${slotNum}"]`);
                if (newCell) {
                    this.showSlotHoverPopover(newCell, floorNum, slotNum, editContext);
                }
            }
        };

        const triggerLiveUpdate = () => {
            const updated = {
                length: currentL,
                width: currentW,
                height: currentH,
                numTiers: currentTiers,
                tiers: currentTiers,
                boxType: activeBoxMaterial,
                slots: currentSlots
            };
            this.onLiveUpdateCallback?.(updated);
        };

        const attachEditorEvents = () => {
            const editContext = {
                currentSlots,
                triggerLiveUpdate,
                renderEditorContent
            };

            // Slot Matrix Click & Hover Handler
            body.querySelectorAll('.dt-slot-cell.interactive').forEach(cell => {
                const f = parseInt(cell.dataset.floor, 10);
                const s = parseInt(cell.dataset.slot, 10);
                if (f === activeSelectedSlot.floor && s === activeSelectedSlot.slot) {
                    cell.classList.add('selected');
                }

                cell.addEventListener('mouseenter', () => {
                    this.showSlotHoverPopover(cell, f, s, editContext);
                });
                cell.addEventListener('mouseleave', () => {
                    this.hideSlotHoverPopover();
                });

                cell.addEventListener('click', () => {
                    activeSelectedSlot = { floor: f, slot: s };
                    this.selectedSlot = activeSelectedSlot;
                    renderEditorContent();
                });
            });

            // Direct Floor Delete Button Handler in Editor
            body.querySelectorAll('.dt-del-floor-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (currentTiers <= 1) return;
                    const targetFloor = parseInt(btn.dataset.delFloor, 10);
                    const tierHeight = currentH / currentTiers;

                    // Re-index slots
                    const newSlots = {};
                    let newFloorIdx = 1;
                    for (let t = 1; t <= currentTiers; t++) {
                        if (t === targetFloor) continue;
                        for (let s = 1; s <= numSlots; s++) {
                            const oldKey = `F${t}_S${s}`;
                            const newKey = `F${newFloorIdx}_S${s}`;
                            if (currentSlots[oldKey]) {
                                newSlots[newKey] = currentSlots[oldKey];
                            }
                        }
                        newFloorIdx++;
                    }
                    currentSlots = newSlots;
                    currentTiers -= 1;
                    currentH = parseFloat((currentTiers * tierHeight).toFixed(2));
                    activeSelectedSlot = { floor: Math.min(activeSelectedSlot.floor, currentTiers), slot: activeSelectedSlot.slot };
                    this.selectedSlot = activeSelectedSlot;
                    triggerLiveUpdate();
                    renderEditorContent();
                });
            });

            // Delete Active Box Button Handler
            document.getElementById('btn-delete-active-box')?.addEventListener('click', () => {
                const key = `F${activeSelectedSlot.floor}_S${activeSelectedSlot.slot}`;
                currentSlots[key] = null;
                triggerLiveUpdate();
                renderEditorContent();
            });

            // Layer Count Buttons for Target Slot
            body.querySelectorAll('[data-layer]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const count = parseInt(btn.dataset.layer, 10);
                    const key = `F${activeSelectedSlot.floor}_S${activeSelectedSlot.slot}`;
                    if (count === 0) {
                        currentSlots[key] = null;
                    } else {
                        currentSlots[key] = {
                            type: activeBoxMaterial,
                            count: count
                        };
                    }
                    triggerLiveUpdate();
                    renderEditorContent();
                });
            });

            // Material Selector for Target Slot
            document.getElementById('select-slot-material')?.addEventListener('change', (e) => {
                activeBoxMaterial = e.target.value;
                const key = `F${activeSelectedSlot.floor}_S${activeSelectedSlot.slot}`;
                if (currentSlots[key] && currentSlots[key].count > 0) {
                    currentSlots[key].type = activeBoxMaterial;
                } else {
                    currentSlots[key] = { type: activeBoxMaterial, count: 2 };
                }
                triggerLiveUpdate();
                renderEditorContent();
            });

            // Fill All / Clear All Slots
            document.getElementById('btn-fill-all-slots')?.addEventListener('click', () => {
                for (let t = 1; t <= currentTiers; t++) {
                    for (let s = 1; s <= numSlots; s++) {
                        currentSlots[`F${t}_S${s}`] = { type: activeBoxMaterial, count: 2 };
                    }
                }
                triggerLiveUpdate();
                renderEditorContent();
            });

            document.getElementById('btn-clear-all-slots')?.addEventListener('click', () => {
                for (let t = 1; t <= currentTiers; t++) {
                    for (let s = 1; s <= numSlots; s++) {
                        currentSlots[`F${t}_S${s}`] = null;
                    }
                }
                triggerLiveUpdate();
                renderEditorContent();
            });

            // Add Floor on Top Handler
            document.getElementById('btn-add-floor-top')?.addEventListener('click', () => {
                if (currentTiers >= 7) return;
                const tierHeight = currentH / currentTiers;
                currentTiers += 1;
                currentH = parseFloat((currentTiers * tierHeight).toFixed(2));
                // Add slots for new top floor
                for (let s = 1; s <= numSlots; s++) {
                    currentSlots[`F${currentTiers}_S${s}`] = { type: activeBoxMaterial, count: 2 };
                }
                activeSelectedSlot = { floor: currentTiers, slot: 1 };
                triggerLiveUpdate();
                renderEditorContent();
            });

            // Remove Top Floor Handler
            document.getElementById('btn-rem-floor-top')?.addEventListener('click', () => {
                if (currentTiers <= 1) return;
                const tierHeight = currentH / currentTiers;
                // Delete slots of top floor
                for (let s = 1; s <= numSlots; s++) {
                    delete currentSlots[`F${currentTiers}_S${s}`];
                }
                currentTiers -= 1;
                currentH = parseFloat((currentTiers * tierHeight).toFixed(2));
                activeSelectedSlot = { floor: currentTiers, slot: 1 };
                triggerLiveUpdate();
                renderEditorContent();
            });

            // Breadth & Length Sliders
            const sliderW = document.getElementById('slider-rack-breadth');
            const numW = document.getElementById('num-rack-breadth');
            const valW = document.getElementById('val-display-breadth');
            const handleBreadth = (val) => {
                currentW = Math.max(0.8, Math.min(3.0, parseFloat(val)));
                if (sliderW) sliderW.value = currentW;
                if (numW) numW.value = currentW;
                if (valW) valW.textContent = `${currentW.toFixed(1)}m`;
                triggerLiveUpdate();
            };
            sliderW?.addEventListener('input', (e) => handleBreadth(e.target.value));
            numW?.addEventListener('input', (e) => handleBreadth(e.target.value));

            const sliderL = document.getElementById('slider-rack-length');
            const numL = document.getElementById('num-rack-length');
            const valL = document.getElementById('val-display-length');
            const handleLength = (val) => {
                currentL = Math.max(1.8, Math.min(6.5, parseFloat(val)));
                if (sliderL) sliderL.value = currentL;
                if (numL) numL.value = currentL;
                if (valL) valL.textContent = `${currentL.toFixed(1)}m`;
                triggerLiveUpdate();
            };
            sliderL?.addEventListener('input', (e) => handleLength(e.target.value));
            numL?.addEventListener('input', (e) => handleLength(e.target.value));

            // Cancel Button
            document.getElementById('drawer-cancel-edit-btn')?.addEventListener('click', () => {
                this.isEditing = false;
                this.renderViewMode();
            });

            // Save / Submit
            document.getElementById('drawer-edit-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const calculatedCap = Math.round(currentTiers * numSlots * 750);
                const updated = {
                    ...this.currentData,
                    name: document.getElementById('edit-prop-name')?.value.trim() || this.currentData.name,
                    zone: document.getElementById('edit-prop-zone')?.value || this.currentData.zone,
                    location: document.getElementById('edit-prop-location')?.value.trim() || this.currentData.location,
                    length: currentL,
                    width: currentW,
                    height: currentH,
                    numTiers: currentTiers,
                    tiers: currentTiers,
                    boxType: activeBoxMaterial,
                    slots: currentSlots,
                    capacity: calculatedCap
                };

                this.currentData = updated;
                this.isEditing = false;
                this.renderViewMode();

                if (this.onSaveCallback) {
                    this.onSaveCallback(updated);
                }
            });
        };

        renderEditorContent();
    }

    /**
     * Renders the interactive Warehouse Area & Dimensions Extent Editor.
     */
    showWarehouseExtentEditor(dimensions = {}, onDimensionChange = null, isEditMode = false, warehouseCode = 'WH-GEN-01') {
        if (!this.drawer) return;
        this.currentDimensions = {
            length: dimensions.length || 38.0,
            width: dimensions.width || 28.0,
            height: dimensions.height || 8.5
        };
        this.onDimensionChangeCallback = onDimensionChange;
        this.isWarehouseExtentMode = true;
        this.isEditMode = isEditMode;
        this.activeWarehouseCode = warehouseCode;

        this.renderWarehouseExtentView();
        this.updateMinibarSummary(this.currentDimensions, 'extent');

        if (window.innerWidth <= 768) {
            this.minimize();
        } else {
            this.expand();
        }
    }

    renderWarehouseExtentView() {
        const body = this.drawer.querySelector('.dt-drawer-body');
        const titleEl = this.drawer.querySelector('.dt-drawer-title');
        if (titleEl) titleEl.innerHTML = `<i class="ri-aspect-ratio-line" style="color:#0284c7; margin-right:4px;"></i> Warehouse Area & Extents`;
        if (!body) return;

        const current = this.currentDimensions || { length: 38.0, width: 28.0, height: 8.5 };
        const area = (current.length * current.width).toFixed(0);
        const volume = (current.length * current.width * current.height).toFixed(0);

        let permissionBannerHtml = '';
        if (this.isEditMode) {
            permissionBannerHtml = `
                <div class="dt-extent-perm-banner active">
                    <div style="display:flex; align-items:center; gap:6px;">
                        <i class="ri-shield-check-fill" style="color:#16a34a; font-size:14px;"></i>
                        <span>Edit Permission Granted</span>
                    </div>
                    <span style="font-size:10px; color:#15803d; background:#dcfce7; padding:2px 6px; border-radius:4px; font-weight:700;">ACTIVE</span>
                </div>
            `;
        } else {
            permissionBannerHtml = `
                <div class="dt-extent-perm-banner locked">
                    <div style="display:flex; align-items:center; gap:6px;">
                        <i class="ri-lock-2-fill" style="color:#dc2626; font-size:14px;"></i>
                        <span>View Only (Locked)</span>
                    </div>
                    <span style="font-size:10px; color:#b91c1c; background:#fee2e2; padding:2px 6px; border-radius:4px; font-weight:700;">LOCKED</span>
                </div>
                <div style="font-size:10.5px; color:#64748b; line-height:1.4; margin-bottom:10px; background:#f8fafc; padding:8px 10px; border-radius:6px; border:1px solid #e2e8f0;">
                    <i class="ri-information-line" style="color:#0284c7;"></i> Turn ON <b>Edit Mode</b> in the top navbar to resize the warehouse floor area.
                </div>
            `;
        }

        const disabledAttr = this.isEditMode ? '' : 'disabled';

        body.innerHTML = `
            ${permissionBannerHtml}

            <!-- Live Calculated Telemetry -->
            <div class="dt-extent-stats-grid">
                <div class="dt-extent-stat-card">
                    <span class="dt-extent-stat-label">FLOOR FOOTPRINT</span>
                    <span class="dt-extent-stat-val" id="extent-area-display">${area} m²</span>
                    <span class="dt-extent-stat-sub">${(area * 10.7639).toFixed(0)} sq ft</span>
                </div>
                <div class="dt-extent-stat-card">
                    <span class="dt-extent-stat-label">STORAGE VOLUME</span>
                    <span class="dt-extent-stat-val" id="extent-vol-display">${volume} m³</span>
                    <span class="dt-extent-stat-sub">${(volume * 35.3147).toFixed(0)} cu ft</span>
                </div>
            </div>

            <form id="warehouse-extent-form" style="display: flex; flex-direction: column; gap: 14px; margin-top: 12px;">
                <!-- 1. Length Extent Control -->
                <div class="dt-prop-group">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <label class="dt-prop-label" for="slider-extent-length" style="margin-bottom:0;">WAREHOUSE LENGTH (X-AXIS)</label>
                        <span style="font-size: 11px; font-weight: 700; color: #0284c7;" id="val-extent-length">${current.length} m</span>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <input type="range" id="slider-extent-length" min="20" max="150" step="1" value="${current.length}" class="dt-extent-slider" ${disabledAttr} style="flex:1;">
                        <input type="number" id="num-extent-length" min="20" max="150" step="1" value="${current.length}" ${disabledAttr} style="width: 60px; padding: 4px 6px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; font-weight:700;">
                    </div>
                </div>

                <!-- 2. Width Extent Control -->
                <div class="dt-prop-group">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <label class="dt-prop-label" for="slider-extent-width" style="margin-bottom:0;">WAREHOUSE WIDTH (Z-AXIS)</label>
                        <span style="font-size: 11px; font-weight: 700; color: #0284c7;" id="val-extent-width">${current.width} m</span>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <input type="range" id="slider-extent-width" min="15" max="100" step="1" value="${current.width}" class="dt-extent-slider" ${disabledAttr} style="flex:1;">
                        <input type="number" id="num-extent-width" min="15" max="100" step="1" value="${current.width}" ${disabledAttr} style="width: 60px; padding: 4px 6px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; font-weight:700;">
                    </div>
                </div>

                <!-- 3. Ceiling Height Control -->
                <div class="dt-prop-group">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <label class="dt-prop-label" for="slider-extent-height" style="margin-bottom:0;">CEILING CLEAR HEIGHT (Y-AXIS)</label>
                        <span style="font-size: 11px; font-weight: 700; color: #0284c7;" id="val-extent-height">${current.height} m</span>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <input type="range" id="slider-extent-height" min="6" max="30" step="0.5" value="${current.height}" class="dt-extent-slider" ${disabledAttr} style="flex:1;">
                        <input type="number" id="num-extent-height" min="6" max="30" step="0.5" value="${current.height}" ${disabledAttr} style="width: 60px; padding: 4px 6px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; font-weight:700;">
                    </div>
                </div>

                <!-- Quick Preset Dimension Buttons -->
                ${this.isEditMode ? `
                    <div style="margin-top: 2px;">
                        <label class="dt-prop-label" style="display:block; margin-bottom:6px;">QUICK SIZE PRESETS</label>
                        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px;">
                            <button type="button" class="dt-extent-preset-btn" data-l="38" data-w="28" data-h="8.5">Standard (38×28m)</button>
                            <button type="button" class="dt-extent-preset-btn" data-l="55" data-w="38" data-h="10.5">Extended (55×38m)</button>
                            <button type="button" class="dt-extent-preset-btn" data-l="80" data-w="50" data-h="12.0">Mega Hub (80×50m)</button>
                        </div>
                    </div>
                ` : ''}

                <!-- Submit / Save Button -->
                <div style="margin-top: 8px;">
                    ${this.isEditMode ? `
                        <button type="submit" class="dt-sidebar-btn dt-sidebar-btn-primary" style="width: 100%;">
                            <i class="ri-save-3-line"></i> Save Warehouse Dimensions
                        </button>
                    ` : `
                        <button type="button" class="dt-sidebar-btn" id="extent-btn-enable-edit" style="width: 100%; color: #0284c7; border-color: #38bdf8;">
                            <i class="ri-edit-2-line"></i> Turn ON Edit Mode to Modify
                        </button>
                    `}
                </div>
            </form>
        `;

        const sliderL = document.getElementById('slider-extent-length');
        const numL = document.getElementById('num-extent-length');
        const valL = document.getElementById('val-extent-length');

        const sliderW = document.getElementById('slider-extent-width');
        const numW = document.getElementById('num-extent-width');
        const valW = document.getElementById('val-extent-width');

        const sliderH = document.getElementById('slider-extent-height');
        const numH = document.getElementById('num-extent-height');
        const valH = document.getElementById('val-extent-height');

        const areaDisp = document.getElementById('extent-area-display');
        const volDisp = document.getElementById('extent-vol-display');

        const handleDimChange = (l, w, h) => {
            const length = parseFloat(l);
            const width = parseFloat(w);
            const height = parseFloat(h);

            if (valL) valL.textContent = `${length} m`;
            if (valW) valW.textContent = `${width} m`;
            if (valH) valH.textContent = `${height} m`;

            const a = (length * width).toFixed(0);
            const v = (length * width * height).toFixed(0);
            if (areaDisp) areaDisp.textContent = `${a} m²`;
            if (volDisp) volDisp.textContent = `${v} m³`;

            this.currentDimensions = { length, width, height };

            if (this.onDimensionChangeCallback) {
                this.onDimensionChangeCallback(length, width, height);
            }
        };

        sliderL?.addEventListener('input', (e) => {
            if (numL) numL.value = e.target.value;
            handleDimChange(e.target.value, sliderW?.value || 28, sliderH?.value || 8.5);
        });
        numL?.addEventListener('input', (e) => {
            if (sliderL) sliderL.value = e.target.value;
            handleDimChange(e.target.value, sliderW?.value || 28, sliderH?.value || 8.5);
        });

        sliderW?.addEventListener('input', (e) => {
            if (numW) numW.value = e.target.value;
            handleDimChange(sliderL?.value || 38, e.target.value, sliderH?.value || 8.5);
        });
        numW?.addEventListener('input', (e) => {
            if (sliderW) sliderW.value = e.target.value;
            handleDimChange(sliderL?.value || 38, e.target.value, sliderH?.value || 8.5);
        });

        sliderH?.addEventListener('input', (e) => {
            if (numH) numH.value = e.target.value;
            handleDimChange(sliderL?.value || 38, sliderW?.value || 28, e.target.value);
        });
        numH?.addEventListener('input', (e) => {
            if (sliderH) sliderH.value = e.target.value;
            handleDimChange(sliderL?.value || 38, sliderW?.value || 28, e.target.value);
        });

        body.querySelectorAll('.dt-extent-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const newL = parseFloat(btn.dataset.l);
                const newW = parseFloat(btn.dataset.w);
                const newH = parseFloat(btn.dataset.h);
                if (sliderL) sliderL.value = newL;
                if (numL) numL.value = newL;
                if (sliderW) sliderW.value = newW;
                if (numW) numW.value = newW;
                if (sliderH) sliderH.value = newH;
                if (numH) numH.value = newH;
                handleDimChange(newL, newW, newH);
            });
        });

        document.getElementById('warehouse-extent-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const l = parseFloat(inputL?.value || 38);
            const w = parseFloat(inputW?.value || 28);
            const h = parseFloat(inputH?.value || 8.5);

            if (this.onDimensionChangeCallback) {
                this.onDimensionChangeCallback(l, w, h);
            }

            if (window.UIToast) {
                window.UIToast.showSuccess(`Warehouse dimensions saved: ${l}m × ${w}m (${(l * w).toFixed(0)} m²)`);
            }
        });
    }

    hide() {
        this.hideSlotHoverPopover(true);
        if (this.drawer) {
            this.drawer.classList.add('collapsed');
        }
    }
}
