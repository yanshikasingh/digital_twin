/**
 * WarehouseViewManager.js
 * Manages the full-screen Warehouse Center view (#warehouse-center-view).
 * Loads real facility structure data from api.php/v1/warehouse-* and integrates
 * with the 3D Digital Twin (View in 3D / Open Digital Twin).
 */
export class WarehouseViewManager {
    constructor(viewId, cameraController, warehouseScene, selectionManager) {
        this.view = document.getElementById(viewId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.selectionManager = selectionManager;

        this.rackPositions = {
            101: { x: -11.0, z: -6.5 }, 102: { x: -11.0, z: -2.0 }, 103: { x: -11.0, z: 2.5 },
            104: { x: -4.5, z: -6.5 }, 105: { x: -4.5, z: -2.0 }, 106: { x: -4.5, z: 2.5 },
            107: { x: 2.0, z: -6.5 }, 108: { x: 2.0, z: -2.0 }, 109: { x: 2.0, z: 2.5 },
            110: { x: 8.5, z: -6.5 }, 111: { x: 8.5, z: -2.0 }, 112: { x: 8.5, z: 2.5 }
        };
        this.rackFacing = {
            101: 1, 102: 1, 103: 1, 104: -1, 105: -1, 106: -1,
            107: 1, 108: 1, 109: 1, 110: -1, 111: -1, 112: -1
        };
        this.zoneKeys = {
            'Storage Zone A': 'storage-a',
            'Storage Zone B': 'storage-b',
            'Cold Storage': 'cold',
            'Bulk Storage': 'bulk'
        };

        this.overview = null;
        this.racks = null;
        this.zones = null;
        this.locations = null;

        this.init();
        this.loadOverview();
    }

    init() {
        document.getElementById('rail-warehouses-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        document.getElementById('rail-home-btn')?.addEventListener('click', () => this.hide());
        document.getElementById('rail-twin-btn')?.addEventListener('click', () => this.hide());
        document.getElementById('rail-inventory-btn')?.addEventListener('click', () => this.hide());

        document.getElementById('whc-close-btn')?.addEventListener('click', () => this.close());

        document.querySelectorAll('.whc-nav').forEach(nav => {
            nav.addEventListener('click', () => this.switchView(nav.dataset.whcNav));
        });

        document.getElementById('whc-open-twin')?.addEventListener('click', () => this.openTwin());

        document.getElementById('whc-rack-zone')?.addEventListener('change', () => this.renderRacks());

        const search = document.getElementById('whc-loc-search');
        if (search) {
            let debounce;
            search.addEventListener('input', () => {
                clearTimeout(debounce);
                debounce = setTimeout(() => this.renderLocations(), 250);
            });
        }
        ['whc-loc-zone', 'whc-loc-rack', 'whc-loc-status'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', () => this.renderLocations());
        });
        document.getElementById('whc-loc-reset')?.addEventListener('click', () => this.resetLocFilters());

        document.querySelector('.whc-content')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-3d]');
            if (btn) {
                const rack = btn.dataset.rack;
                if (rack) {
                    this.focusRack(rack);
                } else if (btn.dataset.zone) {
                    this.focusZone(btn.dataset.zone);
                }
                return;
            }
            const twin = e.target.closest('[data-open-twin]');
            if (twin) this.openTwin();
        });
    }

    switchView(name) {
        document.querySelectorAll('.whc-nav').forEach(n => n.classList.toggle('active', n.dataset.whcNav === name));
        document.querySelectorAll('.whc-view').forEach(v => v.classList.toggle('active', v.dataset.whcView === name));

        if (name === 'overview') this.loadOverview();
        if (name === 'warehouses') this.loadOverview();
        if (name === 'zones') this.loadZones();
        if (name === 'racks') this.loadRacks();
        if (name === 'locations') this.loadLocations();
        if (name === 'layout') this.loadZones();
        if (name === 'docks') this.loadDocks();
        if (name === 'equipment') this.loadEquipment();
        if (name === 'staff') this.loadStaff();
        if (name === 'operations') this.loadOperations();
        if (name === 'maintenance') this.loadMaintenance();
        if (name === 'documents') this.loadDocuments();
        if (name === 'analytics') this.loadAnalytics();
    }

    show() {
        if (!this.view) return;
        document.getElementById('wms-dashboard-view')?.classList.remove('is-active');
        document.getElementById('inventory-center-view')?.classList.remove('is-active');
        this.view.classList.add('is-active');

        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-inventory-btn')?.classList.remove('active');
        document.getElementById('rail-warehouses-btn')?.classList.add('active');

        const sidebar = document.getElementById('dt-sliding-sidebar');
        if (sidebar && sidebar.classList.contains('is-open')) {
            document.getElementById('close-sidebar-btn')?.click();
        }

        this.loadOverview();
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        document.getElementById('rail-warehouses-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.getElementById('wms-dashboard-view')?.classList.remove('is-active');
        document.getElementById('inventory-center-view')?.classList.remove('is-active');
        document.getElementById('warehouse-center-view')?.classList.remove('is-active');
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    openTwin() {
        this.close();
    }

    resetLocFilters() {
        const search = document.getElementById('whc-loc-search');
        if (search) search.value = '';
        ['whc-loc-zone', 'whc-loc-rack', 'whc-loc-status'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        this.renderLocations();
    }

    async loadOverview() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-overview')).json();
            if (res.status === 'success' && res.data) {
                this.overview = res.data;
                this.renderOverview();
                this.renderWarehouses();
            }
        } catch (e) {
            console.warn('[Warehouse Overview Warning]:', e.message);
        }
    }

    async loadZones() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-zones')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.zones = res.data;
                this.renderZones();
                this.populateSelect('whc-loc-zone', this.zones.map(z => ({ value: z.zone_code, label: z.zone_name })));
                this.renderLayout();
            }
        } catch (e) {
            console.warn('[Warehouse Zones Warning]:', e.message);
        }
    }

    async loadRacks() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-racks')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.racks = res.data;
                this.populateSelect('whc-rack-zone', this.racks
                    .filter((v, i, a) => a.findIndex(x => x.zone_code === v.zone_code) === i)
                    .map(r => ({ value: r.zone_code, label: r.zone_name })));
                this.renderRacks();
            }
        } catch (e) {
            console.warn('[Warehouse Racks Warning]:', e.message);
        }
    }

    async loadLocations() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-locations')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.locations = res.data;
                this.populateSelect('whc-loc-rack', this.racks || [], 'rack_id', 'rack_id');
                this.renderLocations();
            }
        } catch (e) {
            console.warn('[Warehouse Locations Warning]:', e.message);
        }
    }

    async loadDocks() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-docks')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.renderDocks(res.data);
            }
        } catch (e) {
            console.warn('[Warehouse Docks Warning]:', e.message);
        }
    }

    async loadEquipment() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-equipment')).json();
            if (res.status === 'success' && res.data) {
                this.renderEquipment(res.data);
            }
        } catch (e) {
            console.warn('[Warehouse Equipment Warning]:', e.message);
        }
    }

    async loadStaff() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-staff')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.renderStaff(res.data);
            }
        } catch (e) {
            console.warn('[Warehouse Staff Warning]:', e.message);
        }
    }

    async loadAnalytics() {
        try {
            const res = await (await fetch('api.php/v1/warehouse-analytics')).json();
            if (res.status === 'success' && res.data) {
                this.renderAnalytics(res.data);
            }
        } catch (e) {
            console.warn('[Warehouse Analytics Warning]:', e.message);
        }
    }

    populateSelect(id, options, valueKey = 'value', labelKey = 'label') {
        const el = document.getElementById(id);
        if (!el) return;
        const current = el.value;
        el.innerHTML = '<option value="">All</option>' + options.map(o => {
            const v = o[valueKey];
            const l = o[labelKey];
            return `<option value="${this.escapeHtml(v)}">${this.escapeHtml(l)}</option>`;
        }).join('');
        el.value = current;
    }

    fillSelect(id, options) {
        const el = document.getElementById(id);
        if (!el) return;
        const current = el.value;
        el.innerHTML = '<option value="">All</option>' + options.map(o => `<option value="${this.escapeHtml(o)}">${this.escapeHtml(o)}</option>`).join('');
        el.value = current;
    }

    renderOverview() {
        const d = this.overview;
        if (!d) return;
        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        setVal('whc-ov-whs', Number(d.total_warehouses || 0).toLocaleString());
        setVal('whc-ov-active', Number(d.active_warehouses || 0).toLocaleString());
        setVal('whc-ov-zones', Number(d.total_zones || 0).toLocaleString());
        setVal('whc-ov-racks', Number(d.total_racks || 0).toLocaleString());
        setVal('whc-ov-slots', Number(d.total_slots || 0).toLocaleString());
        setVal('whc-ov-docks', Number(d.total_docks || 0).toLocaleString());
        setVal('whc-ov-equip', `${Number(d.total_equipment || 0).toLocaleString()} / ${Number(d.total_fleet || 0).toLocaleString()}`);
        setVal('whc-ov-staff', Number(d.total_workers || 0).toLocaleString());
        this.renderWarehouses();
    }

    renderWarehouses() {
        const body = document.getElementById('whc-ov-body');
        const body2 = document.getElementById('whc-whs-body');
        if (!body && !body2) return;
        const d = this.overview || {};
        const rowsHtml = (d.warehouses || []).map(w => {
            const util = w.utilization === null ? '—' : `${w.utilization}%`;
            const status = w.is_digital_twin ? 'Digital Twin' : 'Active';
            const statusClass = w.is_digital_twin ? 'teal' : 'green';
            const twinBtn = w.is_digital_twin
                ? `<button class="inv-3d-btn" data-open-twin="1">3D →</button>`
                : `<button class="inv-3d-btn" disabled style="opacity:.45;cursor:not-allowed;" title="Only WH-APEX-01 is mapped to the Digital Twin">3D →</button>`;
            const row = `<tr>
                <td><strong>${this.escapeHtml(w.code)}</strong><br><span style="color:#64748b;font-size:11px;">${this.escapeHtml(w.name)}</span></td>
                <td>${this.escapeHtml(w.type)}</td>
                <td class="num">${Number(w.zones).toLocaleString()}</td>
                <td class="num">${Number(w.racks).toLocaleString()}</td>
                <td class="num">${Number(w.slots).toLocaleString()}</td>
                <td class="num">${Number(w.docks).toLocaleString()}</td>
                <td class="num">${Number(w.area).toLocaleString()}</td>
                <td class="num">${util}</td>
                <td><span class="status-pill ${statusClass}">${status}</span></td>
                <td>${twinBtn}</td>
            </tr>`;
            return row;
        }).join('');
        if (body) body.innerHTML = rowsHtml;
        if (body2) {
            const rows2 = (d.warehouses || []).map(w => {
                const util = w.utilization === null ? '—' : `${w.utilization}%`;
                const status = w.is_digital_twin ? 'Digital Twin' : w.status;
                const actions = w.is_digital_twin
                    ? `<button class="inv-3d-btn" data-open-twin="1">Digital Twin</button>`
                    : `<span style="color:#94a3b8;font-size:11px;">View / Edit / Configure</span>`;
                return `<tr>
                    <td><strong>${this.escapeHtml(w.code)}</strong></td>
                    <td>${this.escapeHtml(w.name)}</td>
                    <td>${this.escapeHtml(w.type)}</td>
                    <td><span class="status-pill ${w.is_digital_twin ? 'teal' : 'green'}">${this.escapeHtml(status)}</span></td>
                    <td class="num">${Number(w.area).toLocaleString()}</td>
                    <td class="num">${Number(w.storage_area).toLocaleString()}</td>
                    <td class="num">${util}</td>
                    <td>${actions}</td>
                </tr>`;
            }).join('');
            body2.innerHTML = rows2;
        }
    }

    renderZones() {
        const body = document.getElementById('whc-zone-body');
        if (!body) return;
        body.innerHTML = this.zones.map(z => {
            const util = z.utilization === null ? '—' : `${z.utilization}%`;
            const zone3d = z.zone_key ? `<button class="inv-3d-btn" data-zone="${this.escapeHtml(z.zone_name)}">3D →</button>` : '<span style="color:#cbd5e1;">—</span>';
            return `<tr>
                <td><strong>${this.escapeHtml(z.zone_name)}</strong></td>
                <td><code>${this.escapeHtml(z.zone_code)}</code></td>
                <td>${this.escapeHtml(z.zone_type)}</td>
                <td class="num">${Number(z.racks).toLocaleString()}</td>
                <td class="num">${Number(z.shelves).toLocaleString()}</td>
                <td class="num">${Number(z.slots).toLocaleString()}</td>
                <td class="num">${Number(z.stock_units).toLocaleString()}</td>
                <td class="num">${util}</td>
                <td><span class="status-pill ${z.status === 'Active' ? 'green' : 'amber'}">${this.escapeHtml(z.status)}</span></td>
                <td>${zone3d}</td>
            </tr>`;
        }).join('');
    }

    renderRacks() {
        const body = document.getElementById('whc-rack-body');
        const count = document.getElementById('whc-rack-count');
        if (!body) return;
        const zoneFilter = document.getElementById('whc-rack-zone')?.value || '';
        const rows = zoneFilter ? this.racks.filter(r => r.zone_code === zoneFilter) : this.racks;
        if (count) count.textContent = `${rows.length} rack(s)`;
        body.innerHTML = rows.map(r => {
            const util = r.utilization === null ? '—' : `${r.utilization}%`;
            return `<tr>
                <td><strong>${this.escapeHtml(r.rack_id)}</strong></td>
                <td>${this.escapeHtml(r.zone_name)}</td>
                <td>${this.escapeHtml(r.rack_type)}</td>
                <td>${this.escapeHtml(r.aisle)} · ${this.escapeHtml(r.bay)}</td>
                <td class="num">${Number(r.shelves).toLocaleString()}</td>
                <td class="num">${Number(r.slots).toLocaleString()}</td>
                <td class="num">${Number(r.occupied_slots).toLocaleString()}</td>
                <td class="num">${util}</td>
                <td><span class="status-pill ${r.status === 'Operational' ? 'green' : 'amber'}">${this.escapeHtml(r.status)}</span></td>
                <td><button class="inv-3d-btn" data-rack="${r.rack_number}">View in 3D</button></td>
            </tr>`;
        }).join('');
    }

    renderLocations() {
        const body = document.getElementById('whc-loc-body');
        const count = document.getElementById('whc-loc-count');
        if (!body || !this.locations) return;
        const zone = document.getElementById('whc-loc-zone')?.value || '';
        const rack = document.getElementById('whc-loc-rack')?.value || '';
        const status = document.getElementById('whc-loc-status')?.value || '';
        const search = (document.getElementById('whc-loc-search')?.value || '').toLowerCase();

        const rows = this.locations.filter(l => {
            if (zone && l.zone_code !== zone) return false;
            if (rack && l.rack_id !== rack) return false;
            if (status && l.status !== status) return false;
            if (search && !l.slot_id.toLowerCase().includes(search) && !l.shelf_id.toLowerCase().includes(search)) return false;
            return true;
        });
        if (count) count.textContent = `${rows.length} location(s)`;
        body.innerHTML = rows.map(l => {
            const availClass = l.availability === 'Empty' ? 'green' : 'amber';
            return `<tr>
                <td><code>${this.escapeHtml(l.slot_id)}</code></td>
                <td>${this.escapeHtml(l.zone_name)}</td>
                <td>${this.escapeHtml(l.rack_id)}</td>
                <td class="num">${Number(l.level).toLocaleString()}</td>
                <td class="num">${Number(l.position).toLocaleString()}</td>
                <td class="num">${Number(l.capacity).toLocaleString()}</td>
                <td class="num">${Number(l.on_hand).toLocaleString()}</td>
                <td><span class="status-pill ${availClass}">${this.escapeHtml(l.availability)}</span></td>
                <td><button class="inv-3d-btn" data-rack="${l.rack_number}">3D →</button></td>
            </tr>`;
        }).join('') || '<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:24px;">No locations match the current filters.</td></tr>';
    }

    renderLayout() {
        const el = document.getElementById('whc-2d-layout');
        if (!el) return;
        const zoneMeta = {
            'Z-REC': { label: 'Receiving Zone', color: '#0369a1', sub: 'Inbound docks & staging' },
            'Z-ST-A': { label: 'Storage Zone A', color: '#0d9488', sub: 'Racks 101-103' },
            'Z-ST-B': { label: 'Storage Zone B', color: '#0f766e', sub: 'Racks 104-106' },
            'Z-CLD': { label: 'Cold Storage', color: '#7c3aed', sub: 'Racks 107-109' },
            'Z-BLK': { label: 'Bulk Storage', color: '#b45309', sub: 'Racks 110-112' },
            'Z-DSP': { label: 'Dispatch Zone', color: '#c2410c', sub: 'Outbound docks & staging' }
        };
        const zones = this.zones || [];
        const cell = (code) => {
            const m = zoneMeta[code] || { label: code, color: '#475569', sub: '' };
            const z = zones.find(x => x.zone_code === code);
            const extra = z ? ` · ${z.racks} racks · ${z.slots} slots` : '';
            return `<div class="whc-2d-cell" style="background:${m.color};">
                ${m.label}<span class="sub">${m.sub}${extra}</span>
            </div>`;
        };
        el.innerHTML = `
            ${cell('Z-REC')}
            ${cell('Z-ST-A')}
            ${cell('Z-DSP')}
            ${cell('Z-ST-B')}
            ${cell('Z-CLD')}
            ${cell('Z-BLK')}
            <div class="whc-2d-cell whc-2d-center" style="background:#334155;">
                Loading Docks (A1-A3 Inbound · B1-B3 Outbound) — Conveyors 301/302 — AGV Fleet — Exterior Yard
                <span class="sub">Open the Digital Twin for full 3D interaction</span>
            </div>`;
    }

    renderDocks(docks) {
        const body = document.getElementById('whc-dock-body');
        if (!body) return;
        body.innerHTML = docks.map(d => `
            <tr>
                <td><strong>${this.escapeHtml(d.dock_id)}</strong></td>
                <td>${this.escapeHtml(d.type)}</td>
                <td><span class="status-pill ${d.status === 'In Use' ? 'amber' : 'green'}">${this.escapeHtml(d.status)}</span></td>
                <td>${d.truck ? `<strong>${this.escapeHtml(d.truck)}</strong>` : '—'}</td>
                <td>${d.loading ? '<span class="inv-move-chip outbound">Loading</span>' : '<span class="inv-move-chip inbound">Idle</span>'}</td>
            </tr>`).join('');
    }

    renderEquipment(data) {
        const eqBody = document.getElementById('whc-eq-body');
        const fleetBody = document.getElementById('whc-fleet-body');
        if (eqBody) {
            document.getElementById('whc-eq-count').textContent = data.equipment.length;
            eqBody.innerHTML = data.equipment.map(e => `
                <tr>
                    <td><code>${this.escapeHtml(e.asset_id)}</code></td>
                    <td>${this.escapeHtml(e.type)}</td>
                    <td><span class="status-pill ${e.status === 'Operational' ? 'green' : 'amber'}">${this.escapeHtml(e.status)}</span></td>
                    <td>${e.assigned_to ? this.escapeHtml(e.assigned_to) : '—'}</td>
                </tr>`).join('');
        }
        if (fleetBody) {
            document.getElementById('whc-fleet-count').textContent = data.fleet.length;
            fleetBody.innerHTML = data.fleet.map(f => {
                const batClass = f.battery >= 70 ? 'green' : f.battery >= 40 ? 'amber' : 'red';
                return `<tr>
                    <td><strong>${this.escapeHtml(f.vehicle_code)}</strong></td>
                    <td>${this.escapeHtml(f.type)}</td>
                    <td><span class="status-pill ${f.status === 'Idle' ? 'blue' : 'amber'}">${this.escapeHtml(f.status)}</span></td>
                    <td class="num"><span class="status-pill ${batClass}">${f.battery}%</span></td>
                    <td>(${Number(f.position_x).toFixed(1)}, ${Number(f.position_z).toFixed(1)})</td>
                </tr>`;
            }).join('');
        }
    }

    renderStaff(workers) {
        const body = document.getElementById('whc-staff-body');
        if (!body) return;
        body.innerHTML = workers.map(w => `
            <tr>
                <td><code>${this.escapeHtml(w.employee_id)}</code></td>
                <td>${this.escapeHtml(w.role)}</td>
                <td>${this.escapeHtml(w.shift)}</td>
                <td>${w.zone ? this.escapeHtml(w.zone) : '—'}</td>
                <td><span class="status-pill ${w.status === 'Available' ? 'green' : 'amber'}">${this.escapeHtml(w.status)}</span></td>
            </tr>`).join('');
    }

    renderAnalytics(d) {
        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        setVal('whc-an-facility', (d.warehouse.utilization ?? 0) + '%');
        setVal('whc-an-slot', (d.slot_utilization.utilization ?? 0) + '%');
        setVal('whc-an-stock', Number(d.slot_utilization.total_stock_units || 0).toLocaleString());
        setVal('whc-an-free', Number(d.warehouse.free_area || 0).toLocaleString() + ' m²');

        const zonesEl = document.getElementById('whc-an-zones');
        if (zonesEl) {
            zonesEl.innerHTML = d.zones.map(z => this.barRow(z.zone_name, z.utilization, z.occupied_area + ' / ' + z.total_area + ' m²')).join('');
        }
        const racksEl = document.getElementById('whc-an-racks');
        if (racksEl) {
            racksEl.innerHTML = d.racks.map(r => this.barRow('Rack ' + r.rack_number + ' · ' + r.zone_name, r.utilization, r.occupied_slots + ' / ' + r.slots + ' slots')).join('');
        }
    }

    async loadOperations() {
        const body = document.getElementById('whc-ops-body');
        if (body) body.innerHTML = '<tr><td colspan="7" class="inv-loading"><i class="ri-loader-4-line spin"></i> Loading live operational tasks...</td></tr>';
        try {
            const res = await fetch('api.php/v1/warehouse-operations');
            const json = await res.json();
            if (json.status === 'success') {
                this.renderOperations(json.data);
            }
        } catch (e) {
            console.error('[Warehouse Operations Fetch Error]:', e);
        }
    }

    renderOperations(ops) {
        const body = document.getElementById('whc-ops-body');
        if (!body) return;
        if (!ops || ops.length === 0) {
            body.innerHTML = '<tr><td colspan="7" class="inv-empty">No active operational tasks found.</td></tr>';
            return;
        }
        body.innerHTML = ops.map(o => {
            const prioClass = o.priority === 'High' || o.priority === 'Critical' ? 'status-pill red' : 'status-pill blue';
            const statClass = o.status === 'Completed' || o.status === 'In Progress' ? 'status-pill green' : 'status-pill gray';
            return `<tr>
                <td><strong>${this.escapeHtml(o.id)}</strong></td>
                <td><i class="ri-flashlight-line" style="color:#0d9488; margin-right:4px;"></i>${this.escapeHtml(o.type)}</td>
                <td><span class="${prioClass}">${this.escapeHtml(o.priority)}</span></td>
                <td>${this.escapeHtml(o.zone || 'Storage Zone A')}</td>
                <td>${this.escapeHtml(o.worker)}</td>
                <td>${this.escapeHtml(o.vehicle)}</td>
                <td><span class="${statClass}">${this.escapeHtml(o.status)}</span></td>
            </tr>`;
        }).join('');
    }

    async loadMaintenance() {
        const body = document.getElementById('whc-mnt-body');
        if (body) body.innerHTML = '<tr><td colspan="8" class="inv-loading"><i class="ri-loader-4-line spin"></i> Loading maintenance records...</td></tr>';
        try {
            const res = await fetch('api.php/v1/warehouse-maintenance');
            const json = await res.json();
            if (json.status === 'success') {
                this.renderMaintenance(json.data);
            }
        } catch (e) {
            console.error('[Warehouse Maintenance Fetch Error]:', e);
        }
    }

    renderMaintenance(list) {
        const body = document.getElementById('whc-mnt-body');
        if (!body) return;
        if (!list || list.length === 0) {
            body.innerHTML = '<tr><td colspan="8" class="inv-empty">No maintenance records found.</td></tr>';
            return;
        }
        body.innerHTML = list.map(m => {
            const statClass = m.status === 'Completed' || m.status === 'Passed' ? 'status-pill green' : (m.status === 'In Progress' ? 'status-pill orange' : 'status-pill blue');
            return `<tr>
                <td><strong>${this.escapeHtml(m.id)}</strong></td>
                <td>${this.escapeHtml(m.asset)}</td>
                <td>${this.escapeHtml(m.type)}</td>
                <td>${this.escapeHtml(m.last_service)}</td>
                <td><strong>${this.escapeHtml(m.next_service)}</strong></td>
                <td>${this.escapeHtml(m.technician)}</td>
                <td>${this.escapeHtml(m.cost)}</td>
                <td><span class="${statClass}">${this.escapeHtml(m.status)}</span></td>
            </tr>`;
        }).join('');
    }

    async loadDocuments() {
        const body = document.getElementById('whc-doc-body');
        if (body) body.innerHTML = '<tr><td colspan="8" class="inv-loading"><i class="ri-loader-4-line spin"></i> Loading warehouse document vault...</td></tr>';
        try {
            const res = await fetch('api.php/v1/warehouse-documents');
            const json = await res.json();
            if (json.status === 'success') {
                this.renderDocuments(json.data);
            }
        } catch (e) {
            console.error('[Warehouse Documents Fetch Error]:', e);
        }
    }

    renderDocuments(docs) {
        const body = document.getElementById('whc-doc-body');
        if (!body) return;
        if (!docs || docs.length === 0) {
            body.innerHTML = '<tr><td colspan="8" class="inv-empty">No warehouse documents found.</td></tr>';
            return;
        }
        body.innerHTML = docs.map(d => {
            const statClass = d.status === 'Valid' || d.status === 'Active' ? 'status-pill green' : 'status-pill gray';
            return `<tr>
                <td><strong>${this.escapeHtml(d.id)}</strong></td>
                <td><i class="ri-file-text-line" style="color:#0284c7; margin-right:4px;"></i>${this.escapeHtml(d.title)}</td>
                <td>${this.escapeHtml(d.category)}</td>
                <td><span class="status-pill blue">${this.escapeHtml(d.type)}</span></td>
                <td>${this.escapeHtml(d.size)}</td>
                <td>${this.escapeHtml(d.uploaded)}</td>
                <td>${this.escapeHtml(d.expires)}</td>
                <td><span class="${statClass}">${this.escapeHtml(d.status)}</span></td>
            </tr>`;
        }).join('');
    }

    barRow(label, pct, sub) {
        const p = pct === null || pct === undefined ? 0 : pct;
        const cls = p >= 85 ? 'hot' : p >= 60 ? 'warn' : '';
        return `<div class="whc-bar-row">
            <span title="${this.escapeHtml(sub)}">${this.escapeHtml(label)}</span>
            <div class="whc-bar-track"><div class="whc-bar-fill ${cls}" style="width:${Math.min(p, 100)}%"></div></div>
            <span class="pct">${p}%</span>
        </div>`;
    }

    focusRack(rackNum) {
        const n = Number(rackNum);
        const pos = this.rackPositions[n];
        const face = this.rackFacing[n];
        if (!pos) return;
        this.close();
        this.cameraController?.viewFrom(
            { x: pos.x, y: 3.0, z: pos.z },
            { x: pos.x + face * 4.8, y: 7.0, z: pos.z + 3.0 }
        );
        const rackObj = this.warehouseScene?.getObjectById(`rack_${n}`);
        if (rackObj && this.selectionManager) {
            this.selectionManager.selectObject(rackObj);
        }
    }

    focusZone(zoneName) {
        this.close();
        if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
            this.warehouseScene.focusZone(zoneName, this.cameraController);
        } else {
            this.warehouseScene?.highlightZone(zoneName);
        }
    }

    escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
}
