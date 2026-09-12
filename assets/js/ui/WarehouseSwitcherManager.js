/**
 * assets/js/ui/WarehouseSwitcherManager.js
 * Manages Multi-Site Warehouse switching across the Digital Twin platform.
 * Provides a top navigation interactive facility dropdown and modal switcher.
 */
export class WarehouseSwitcherManager {
    constructor(triggerBtnId, dropdownId, cameraController, warehouseScene) {
        this.triggerBtn = document.getElementById(triggerBtnId);
        this.dropdown = document.getElementById(dropdownId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;

        this.currentWarehouse = {
            id: 1,
            code: 'WH-GEN-01',
            name: 'OmniStock Central DC (Austin, TX)',
            type: 'General warehouse',
            units: '14,400 Units',
            occupancy: '52% Full'
        };

        this.warehouses = [
            {
                id: 1,
                warehouse_code: 'WH-GEN-01',
                warehouse_name: 'OmniStock Central DC (Austin, TX)',
                type: 'General warehouse',
                emoji: '🏢',
                icon: 'ri-building-4-line',
                features: 'Shelves/racks, loading area, normal ventilation',
                status: 'Active',
                capacity: '14,400 Units',
                racks: 12,
                agvs: 3,
                docks: 6,
                occupancy: '52%'
            },
            {
                id: 2,
                warehouse_code: 'WH-COLD-02',
                warehouse_name: 'Midwest Cold-Chain Logistics (Chicago, IL)',
                type: 'Cold storage',
                emoji: '❄️',
                icon: 'ri-temp-cold-line',
                features: 'Insulated walls, refrigeration, temp sensors, sealed doors',
                status: 'Active',
                capacity: '16,000 Units',
                racks: 16,
                agvs: 4,
                docks: 8,
                occupancy: '68%'
            },
            {
                id: 3,
                warehouse_code: 'WH-FROST-03',
                warehouse_name: 'Northern Cryo-Freeze Depot (Minneapolis, MN)',
                type: 'Frozen storage',
                emoji: '🧊',
                icon: 'ri-snowflake-line',
                features: 'Heavy insulation, freezing systems, very low temperatures (-25°C)',
                status: 'Active',
                capacity: '12,500 Units',
                racks: 14,
                agvs: 2,
                docks: 6,
                occupancy: '61%'
            },
            {
                id: 4,
                warehouse_code: 'WH-GRAIN-04',
                warehouse_name: 'Heartland Agro Silo Complex (Des Moines, IA)',
                type: 'Grain warehouse',
                emoji: '🌾',
                icon: 'ri-plant-line',
                features: 'Large silos/bins, moisture control, aeration ventilation',
                status: 'Active',
                capacity: '25,000 MT',
                racks: 8,
                agvs: 2,
                docks: 4,
                occupancy: '75%'
            },
            {
                id: 5,
                warehouse_code: 'WH-PHARMA-05',
                warehouse_name: 'BioHealth Cleanroom Hub (Boston, MA)',
                type: 'Pharmaceutical',
                emoji: '💊',
                icon: 'ri-capsule-line',
                features: 'Temp/humidity monitoring, controlled access, specialized storage',
                status: 'Active',
                capacity: '9,800 Units',
                racks: 10,
                agvs: 2,
                docks: 4,
                occupancy: '44%'
            },
            {
                id: 6,
                warehouse_code: 'WH-HAZMAT-06',
                warehouse_name: 'Gulf Coast Hazmat Terminal (Houston, TX)',
                type: 'Hazardous-material warehouse',
                emoji: '🔥',
                icon: 'ri-fire-line',
                features: 'Special ventilation, fire protection, separated containment zones',
                status: 'Active',
                capacity: '11,200 Units',
                racks: 12,
                agvs: 2,
                docks: 5,
                occupancy: '58%'
            },
            {
                id: 7,
                warehouse_code: 'WH-FULFILL-07',
                warehouse_name: 'Metro DFW Mega Fulfillment Center (Dallas, TX)',
                type: 'Fulfillment center',
                emoji: '📦',
                icon: 'ri-box-3-line',
                features: 'Huge rack system + picking/packing areas + conveyor systems',
                status: 'Active',
                capacity: '32,000 Units',
                racks: 24,
                agvs: 8,
                docks: 14,
                occupancy: '84%'
            }
        ];

        this.init();
    }

    init() {
        this.loadStoredWarehouse();
        this.fetchWarehouses();

        this.triggerBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleDropdown();
        });

        document.addEventListener('click', (e) => {
            if (this.dropdown && !this.dropdown.contains(e.target) && !this.triggerBtn?.contains(e.target)) {
                this.closeDropdown();
            }
        });

        // Search input in dropdown
        const searchInput = document.getElementById('wh-switcher-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.renderDropdownItems(e.target.value.trim().toLowerCase());
            });
        }
    }

    loadStoredWarehouse() {
        try {
            const saved = localStorage.getItem('omnistock_active_warehouse');
            if (saved) {
                const parsed = JSON.parse(saved);
                const match = this.warehouses.find(w => w.warehouse_code === parsed?.code);
                if (match) {
                    this.currentWarehouse = {
                        id: match.id,
                        code: match.warehouse_code,
                        name: match.warehouse_name,
                        type: match.type,
                        units: match.capacity,
                        occupancy: match.occupancy + ' Full'
                    };
                    this.applyWarehouseUI(this.currentWarehouse);
                    this.warehouseScene?.loadWarehouse(this.currentWarehouse.code);
                    return;
                }
            }
        } catch (e) {
            console.warn('[WarehouseSwitcher] Error reading local storage', e);
        }

        // Default to General warehouse (WH-GEN-01)
        this.currentWarehouse = {
            id: 1,
            code: 'WH-GEN-01',
            name: 'OmniStock Central DC (Austin, TX)',
            type: 'General warehouse',
            units: '14,400 Units',
            occupancy: '52% Full'
        };
        try {
            localStorage.setItem('omnistock_active_warehouse', JSON.stringify(this.currentWarehouse));
        } catch (e) {}
        this.applyWarehouseUI(this.currentWarehouse);
        this.warehouseScene?.loadWarehouse(this.currentWarehouse.code);
    }

    async fetchWarehouses() {
        try {
            const res = await fetch('api.php/v1/warehouses');
            const data = await res.json();
            if (data.status === 'success' && Array.isArray(data.data) && data.data.length > 0) {
                const validWarehouses = data.data.filter(w => !w.warehouse_code?.startsWith('WH-SEEDED-'));
                if (validWarehouses.length > 0) {
                    // Update metadata with live DB rows
                    const metaMap = {
                        'WH-GEN-01':    { emoji: '🏢', icon: 'ri-building-4-line', features: 'Shelves/racks, loading area, normal ventilation', capacity: '14,400 Units', racks: 12, agvs: 3, docks: 6, occupancy: '52%' },
                        'WH-COLD-02':   { emoji: '❄️', icon: 'ri-temp-cold-line', features: 'Insulated walls, refrigeration, temp sensors, sealed doors', capacity: '16,000 Units', racks: 16, agvs: 4, docks: 8, occupancy: '68%' },
                        'WH-DFW-02':    { emoji: '❄️', icon: 'ri-temp-cold-line', features: 'Insulated walls, refrigeration, temp sensors, sealed doors', capacity: '16,000 Units', racks: 16, agvs: 4, docks: 8, occupancy: '68%' },
                        'WH-ORD-03':    { emoji: '❄️', icon: 'ri-temp-cold-line', features: 'Insulated walls, refrigeration, temp sensors, sealed doors', capacity: '16,000 Units', racks: 16, agvs: 4, docks: 8, occupancy: '68%' },
                        'WH-FROST-03':  { emoji: '🧊', icon: 'ri-snowflake-line', features: 'Heavy insulation, freezing systems, very low temperatures (-25°C)', capacity: '12,500 Units', racks: 14, agvs: 2, docks: 6, occupancy: '61%' },
                        'WH-GRAIN-04':  { emoji: '🌾', icon: 'ri-plant-line', features: 'Large silos/bins, moisture control, aeration ventilation', capacity: '25,000 MT', racks: 8, agvs: 2, docks: 4, occupancy: '75%' },
                        'WH-PHARMA-05': { emoji: '💊', icon: 'ri-capsule-line', features: 'Temp/humidity monitoring, controlled access, specialized storage', capacity: '9,800 Units', racks: 10, agvs: 2, docks: 4, occupancy: '44%' },
                        'WH-HAZMAT-06': { emoji: '🔥', icon: 'ri-fire-line', features: 'Special ventilation, fire protection, separated containment zones', capacity: '11,200 Units', racks: 12, agvs: 2, docks: 5, occupancy: '58%' },
                        'WH-FULFILL-07':{ emoji: '📦', icon: 'ri-box-3-line', features: 'Huge rack system + picking/packing areas + conveyor systems', capacity: '32,000 Units', racks: 24, agvs: 8, docks: 14, occupancy: '84%' }
                    };

                    this.warehouses = validWarehouses.map((w, idx) => {
                        const code = w.warehouse_code || `WH-0${idx + 1}`;
                        const typeLower = (w.type || '').toLowerCase();
                        let meta = metaMap[code];
                        if (!meta) {
                            if (typeLower.includes('cold')) meta = metaMap['WH-COLD-02'];
                            else if (typeLower.includes('frost') || typeLower.includes('freez')) meta = metaMap['WH-FROST-03'];
                            else if (typeLower.includes('grain')) meta = metaMap['WH-GRAIN-04'];
                            else if (typeLower.includes('pharma')) meta = metaMap['WH-PHARMA-05'];
                            else if (typeLower.includes('hazmat')) meta = metaMap['WH-HAZMAT-06'];
                            else if (typeLower.includes('fulfill')) meta = metaMap['WH-FULFILL-07'];
                            else meta = metaMap['WH-GEN-01'];
                        }

                        return {
                            id: w.id || idx + 1,
                            warehouse_code: code,
                            warehouse_name: w.warehouse_name || `Facility ${idx + 1}`,
                            type: w.type || 'General warehouse',
                            emoji: meta.emoji,
                            icon: meta.icon,
                            features: meta.features,
                            status: w.status || 'Active',
                            capacity: meta.capacity,
                            racks: meta.racks,
                            agvs: meta.agvs,
                            docks: meta.docks,
                            occupancy: meta.occupancy
                        };
                    });
                }
            }
        } catch (e) {
            console.warn('[WarehouseSwitcher] Using default warehouse network', e);
        }
        this.renderDropdownItems();
    }

    toggleDropdown() {
        if (!this.dropdown) return;
        const isOpen = this.dropdown.classList.contains('is-open');
        if (isOpen) {
            this.closeDropdown();
        } else {
            this.openDropdown();
        }
    }

    openDropdown() {
        if (!this.dropdown) return;
        this.dropdown.classList.add('is-open');
        this.renderDropdownItems();
        setTimeout(() => document.getElementById('wh-switcher-search')?.focus(), 100);
    }

    closeDropdown() {
        if (!this.dropdown) return;
        this.dropdown.classList.remove('is-open');
    }

    renderDropdownItems(filter = '') {
        const list = document.getElementById('wh-switcher-list');
        if (!list) return;

        list.innerHTML = '';
        const filtered = this.warehouses.filter(w => 
            w.warehouse_name.toLowerCase().includes(filter) || 
            w.warehouse_code.toLowerCase().includes(filter) ||
            w.type.toLowerCase().includes(filter) ||
            (w.features && w.features.toLowerCase().includes(filter))
        );

        if (filtered.length === 0) {
            list.innerHTML = '<div style="padding:16px; text-align:center; color:#64748b; font-size:12px;">No facilities match your search.</div>';
            return;
        }

        filtered.forEach(w => {
            const isSelected = w.warehouse_code === this.currentWarehouse.code;
            const item = document.createElement('div');
            item.className = `dt-wh-item ${isSelected ? 'selected' : ''}`;
            item.innerHTML = `
                <div class="dt-wh-item-head">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <span style="font-size: 18px; line-height: 1;">${w.emoji || '🏢'}</span>
                        <div>
                            <div class="dt-wh-name">${w.warehouse_name}</div>
                            <div class="dt-wh-code">${w.warehouse_code} · <span style="color:#0f172a; font-weight:600;">${w.type}</span></div>
                        </div>
                    </div>
                    <span class="status-pill ${w.status === 'Active' ? 'green' : 'amber'}">${w.status}</span>
                </div>
                <div style="font-size: 11px; color: #475569; margin: 4px 0 2px; padding: 3px 6px; background: #f8fafc; border-radius: 4px; border: 1px solid #f1f5f9;">
                    <i class="ri-information-line" style="color: #3b82f6;"></i> ${w.features}
                </div>
                <div class="dt-wh-metrics">
                    <span><i class="ri-stack-line"></i> ${w.racks} Racks</span>
                    <span><i class="ri-robot-line"></i> ${w.agvs} AGVs</span>
                    <span><i class="ri-truck-line"></i> ${w.docks} Docks</span>
                    <span style="font-weight:700; color:#1e40af;">${w.capacity}</span>
                </div>
            `;

            item.addEventListener('click', () => {
                this.selectWarehouse(w);
            });

            list.appendChild(item);
        });
    }

    selectWarehouse(warehouse) {
        this.currentWarehouse = {
            id: warehouse.id,
            code: warehouse.warehouse_code,
            name: warehouse.warehouse_name,
            type: warehouse.type,
            units: warehouse.capacity,
            occupancy: warehouse.occupancy || '50%'
        };

        try {
            localStorage.setItem('omnistock_active_warehouse', JSON.stringify(this.currentWarehouse));
        } catch (e) {}

        this.applyWarehouseUI(this.currentWarehouse);
        this.closeDropdown();

        // Rebuild 3D Warehouse layout with 100% isolation for the target facility
        this.warehouseScene?.loadWarehouse(this.currentWarehouse.code);

        if (window.UIToast) {
            window.UIToast.showSuccess(`Switched active warehouse to ${this.currentWarehouse.name}`);
        }

        // Animate 3D Camera reset / fit
        this.cameraController?.reset();

        // Dispatch custom event for all other modules
        window.dispatchEvent(new CustomEvent('warehouseChanged', { detail: this.currentWarehouse }));
    }

    applyWarehouseUI(wh) {
        // Top navbar trigger label
        const codeEl = document.getElementById('current-wh-code');
        const nameEl = document.getElementById('current-wh-name');
        if (codeEl) codeEl.innerText = wh.code;
        if (nameEl) nameEl.innerText = wh.name;

        // Sidebar Subtitle
        const sidebarSub = document.querySelector('.dt-sidebar-subtitle');
        if (sidebarSub) {
            sidebarSub.innerText = `${wh.name} · ${wh.code}`;
        }

        // Top Facility Overview Modal Title
        const modalTitle = document.querySelector('.dt-modal-title');
        if (modalTitle) {
            modalTitle.innerHTML = `<i class="ri-building-4-line" style="color: #3b82f6;"></i> ${wh.name} — Facility Overview &amp; Telemetry`;
        }
    }
}
