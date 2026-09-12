/**
 * InventoryViewManager.js
 * Manages the full-screen Inventory Center view (#inventory-center-view).
 * Loads real inventory data from api.php/v1/inventory/* and integrates with the
 * 3D Digital Twin via "View in 3D" rack/zone camera focus.
 */
export class InventoryViewManager {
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

        this.allStock = null;
        this.loadedTabs = {};

        this.init();
        this.loadOverview();
    }

    init() {
        document.getElementById('rail-inventory-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        document.getElementById('inv-close-btn')?.addEventListener('click', () => this.close());

        ['rail-home-btn', 'rail-twin-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn', 'rail-help-btn', 'rail-logout-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        document.querySelectorAll('.inv-tab').forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.invTab));
        });

        const search = document.getElementById('inv-stock-search');
        if (search) {
            let debounce;
            search.addEventListener('input', () => {
                clearTimeout(debounce);
                debounce = setTimeout(() => this.loadStock(), 300);
            });
        }

        ['inv-stock-zone', 'inv-stock-rack', 'inv-stock-category', 'inv-stock-status'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', () => this.loadStock());
        });

        document.getElementById('inv-stock-reset')?.addEventListener('click', () => this.resetFilters());

        document.getElementById('inv-stock-body')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.inv-3d-btn');
            if (!btn) return;
            if (btn.dataset.rack) {
                this.focusRack(btn.dataset.rack);
            } else if (btn.dataset.zone) {
                this.focusZone(btn.dataset.zone);
            }
        });
    }

    switchTab(name) {
        document.querySelectorAll('.inv-tab').forEach(t => t.classList.toggle('active', t.dataset.invTab === name));
        document.querySelectorAll('.inv-panel').forEach(p => p.classList.toggle('active', p.dataset.invPanel === name));

        if (name === 'stock') this.loadStock();
        if (name === 'movements') this.loadMovements();
        if (name === 'batches') this.loadBatches();
        if (name === 'reorder') this.loadReorder();
        if (name === 'overview') this.loadOverview();
    }

    show() {
        if (!this.view) return;
        document.getElementById('wms-dashboard-view')?.classList.remove('is-active');
        this.view.classList.add('is-active');

        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-inventory-btn')?.classList.add('active');

        const sidebar = document.getElementById('dt-sliding-sidebar');
        if (sidebar && sidebar.classList.contains('is-open')) {
            document.getElementById('close-sidebar-btn')?.click();
        }

        this.loadOverview();
        this.loadStock();
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        document.getElementById('rail-inventory-btn')?.classList.remove('active');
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

    resetFilters() {
        const search = document.getElementById('inv-stock-search');
        if (search) search.value = '';
        ['inv-stock-zone', 'inv-stock-rack', 'inv-stock-category', 'inv-stock-status'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        this.loadStock();
    }

    async loadOverview() {
        try {
            const res = await (await fetch('api.php/v1/inventory-overview')).json();
            if (res.status === 'success' && res.data) {
                this.renderOverview(res.data);
            }
        } catch (e) {
            console.warn('[Inventory Overview Warning]:', e.message);
        }
    }

    async loadStock() {
        try {
            if (!this.allStock) {
                const res = await (await fetch('api.php/v1/inventory-stock')).json();
                if (res.status === 'success') {
                    this.allStock = res.data;
                    this.populateStockFilters();
                }
            }
            const params = new URLSearchParams();
            const search = document.getElementById('inv-stock-search')?.value.trim() || '';
            if (search) params.set('search', search);
            ['zone', 'rack', 'category', 'status'].forEach(key => {
                const el = document.getElementById('inv-stock-' + key);
                const val = el ? el.value : '';
                if (val) params.set(key, val);
            });
            const qs = params.toString();
            const res = await (await fetch('api.php/v1/inventory-stock' + (qs ? '?' + qs : ''))).json();
            if (res.status === 'success') {
                this.loadedTabs.stock = true;
                this.renderStock(res.data);
            }
        } catch (e) {
            console.warn('[Inventory Stock Warning]:', e.message);
        }
    }

    async loadMovements() {
        try {
            const res = await (await fetch('api.php/v1/inventory-movements')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.loadedTabs.movements = true;
                this.renderMovements(res.data);
            }
        } catch (e) {
            console.warn('[Inventory Movements Warning]:', e.message);
        }
    }

    async loadBatches() {
        try {
            const res = await (await fetch('api.php/v1/inventory-batches')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.loadedTabs.batches = true;
                this.renderBatches(res.data);
            }
        } catch (e) {
            console.warn('[Inventory Batches Warning]:', e.message);
        }
    }

    async loadReorder() {
        try {
            const res = await (await fetch('api.php/v1/inventory-reorder')).json();
            if (res.status === 'success' && Array.isArray(res.data)) {
                this.loadedTabs.reorder = true;
                this.renderReorder(res.data);
            }
        } catch (e) {
            console.warn('[Inventory Reorder Warning]:', e.message);
        }
    }

    populateStockFilters() {
        const zones = new Set();
        const racks = new Set();
        const categories = new Set();
        const statuses = new Set();
        (this.allStock || []).forEach(row => {
            if (row.zone) zones.add(row.zone);
            if (row.rack) racks.add('Rack ' + row.rack);
            if (row.category) categories.add(row.category);
            if (row.status) statuses.add(row.status);
        });
        this.fillSelect('inv-stock-zone', [...zones].sort());
        this.fillSelect('inv-stock-rack', [...racks].sort());
        this.fillSelect('inv-stock-category', [...categories].sort());
        this.fillSelect('inv-stock-status', [...statuses].sort());
    }

    fillSelect(id, options) {
        const el = document.getElementById(id);
        if (!el) return;
        const current = el.value;
        el.innerHTML = '<option value="">All</option>' + options.map(o => `<option value="${this.escapeHtml(o)}">${this.escapeHtml(o)}</option>`).join('');
        el.value = current;
    }

    renderOverview(data) {
        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        setVal('inv-ov-skus', Number(data.total_skus || 0).toLocaleString());
        setVal('inv-ov-units', Number(data.total_units || 0).toLocaleString());
        setVal('inv-ov-available', Number(data.available_units || 0).toLocaleString());
        setVal('inv-ov-reserved', Number(data.reserved_units || 0).toLocaleString());
        setVal('inv-ov-blocked', Number(data.blocked_units || 0).toLocaleString());
        setVal('inv-ov-low', Number(data.low_stock_count || 0).toLocaleString());
        setVal('inv-ov-out', Number(data.out_of_stock_count || 0).toLocaleString());
        setVal('inv-ov-value', '$' + Number(data.estimated_value || 0).toLocaleString());

        const skuList = document.getElementById('inv-ov-sku-list');
        if (skuList && Array.isArray(data.sku_stock)) {
            skuList.innerHTML = data.sku_stock.map(item => `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <span><strong>${this.escapeHtml(item.sku)}</strong> (${this.escapeHtml(item.name)})</span>
                    <span style="display: flex; align-items: center; gap: 8px;">
                        <span style="color: #1e40af; font-weight: 700;">${Number(item.quantity).toLocaleString()} units</span>
                        <span class="status-pill ${item.status === 'Low Stock' ? 'amber' : item.status === 'Out of Stock' ? 'red' : 'green'}">${item.status}</span>
                    </span>
                </div>`).join('');
        }

        const moves = document.getElementById('inv-ov-moves');
        if (moves) {
            this.loadMovementsPreview(moves);
        }
    }

    async loadMovementsPreview(container) {
        try {
            const res = await (await fetch('api.php/v1/inventory-movements')).json();
            const rows = (res.status === 'success' && Array.isArray(res.data)) ? res.data.slice(0, 8) : [];
            container.innerHTML = rows.map(m => `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <span>${this.escapeHtml(m.product_id)} | ${this.escapeHtml(m.movement_type)} ${Number(m.quantity).toLocaleString()} units ${m.from_slot ? 'from ' + this.escapeHtml(m.from_slot) : ''}${m.to_slot ? ' to ' + this.escapeHtml(m.to_slot) : ''}</span>
                    <span class="wms-feed-time">${this.escapeHtml((m.timestamp || '').slice(0, 16).replace('T', ' '))}</span>
                </div>`).join('') || '<span style="color:#94a3b8;">No movements recorded yet.</span>';
        } catch (e) {
            container.innerHTML = '<span style="color:#94a3b8;">Movement feed unavailable.</span>';
        }
    }

    renderStock(rows) {
        const body = document.getElementById('inv-stock-body');
        const count = document.getElementById('inv-stock-count');
        if (count) count.textContent = rows.length + ' location(s)';
        if (!body) return;
        body.innerHTML = rows.map(row => {
            const zoneLabel = row.rack ? `${this.escapeHtml(row.zone)} · Rack ${this.escapeHtml(row.rack)}` : this.escapeHtml(row.zone || '—');
            const statusPill = {
                'Available': 'green',
                'Reserved': 'amber',
                'Quarantine': 'red',
                'Damaged': 'red',
                'Blocked': 'orange'
            }[row.status] || 'blue';
            const viewBtn = row.rack
                ? `<button class="inv-3d-btn" data-rack="${this.escapeHtml(row.rack)}">3D →</button>`
                : `<button class="inv-3d-btn" data-zone="${this.escapeHtml(row.zone || '')}">3D →</button>`;
            return `<tr>
                <td><strong>${this.escapeHtml(row.sku)}</strong></td>
                <td>${this.escapeHtml(row.product_name)}</td>
                <td class="num">${Number(row.available).toLocaleString()}</td>
                <td class="num">${Number(row.reserved).toLocaleString()}</td>
                <td>${this.escapeHtml(row.location)}</td>
                <td>${zoneLabel}</td>
                <td><span class="status-pill ${statusPill}">${this.escapeHtml(row.status)}</span></td>
                <td>${viewBtn}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:24px;">No stock locations match the selected filters.</td></tr>';
    }

    renderMovements(rows) {
        const body = document.getElementById('inv-moves-body');
        if (!body) return;
        body.innerHTML = rows.map(m => `
            <tr>
                <td>${this.escapeHtml(m.id)}</td>
                <td><span class="inv-move-chip ${this.escapeHtml(m.movement_type)}">${this.escapeHtml(m.movement_type)}</span></td>
                <td><strong>${this.escapeHtml(m.product_id)}</strong></td>
                <td>${this.escapeHtml(m.product_name || '')}</td>
                <td class="num">${Number(m.quantity).toLocaleString()}</td>
                <td>${m.from_slot ? this.escapeHtml(m.from_slot) : '—'}</td>
                <td>${m.to_slot ? this.escapeHtml(m.to_slot) : '—'}</td>
                <td>${this.escapeHtml(m.performed_by || 'System')}</td>
                <td>${this.escapeHtml((m.timestamp || '').slice(0, 16).replace('T', ' '))}</td>
            </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:24px;">No movements recorded.</td></tr>';
    }

    renderBatches(rows) {
        const body = document.getElementById('inv-batches-body');
        if (!body) return;
        body.innerHTML = rows.map(b => {
            let daysClass = '';
            if (b.days_left !== null && b.days_left !== undefined) {
                if (b.days_left < 0) daysClass = 'inv-batch-critical';
                else if (b.days_left <= 90) daysClass = b.days_left <= 30 ? 'inv-batch-critical' : 'inv-batch-warn';
            }
            const days = b.days_left === null ? '—' : `<span class="${daysClass}">${Number(b.days_left).toLocaleString()}</span>`;
            return `<tr>
                <td><strong>${this.escapeHtml(b.batch_number)}</strong></td>
                <td>${this.escapeHtml(b.sku)}</td>
                <td>${this.escapeHtml(b.product_name)}</td>
                <td>${b.manufacture_date ? this.escapeHtml(b.manufacture_date) : '—'}</td>
                <td>${b.expiry_date ? this.escapeHtml(b.expiry_date) : '—'}</td>
                <td class="num">${days}</td>
                <td class="num">${Number(b.on_hand).toLocaleString()}</td>
                <td class="num">${Number(b.locations).toLocaleString()}</td>
                <td>${b.supplier ? this.escapeHtml(b.supplier) : '—'}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:24px;">No batches recorded.</td></tr>';
    }

    renderReorder(rows) {
        const body = document.getElementById('inv-reorder-body');
        if (!body) return;
        body.innerHTML = rows.map(r => {
            const pill = r.status === 'Low Stock' ? 'amber' : r.status === 'Out of Stock' ? 'red' : 'green';
            const zoneLabel = r.preferred_zone ? r.preferred_zone.replace('Z-ST-A', 'Zone A').replace('Z-ST-B', 'Zone B').replace('Z-CLD', 'Cold Storage').replace('Z-BLK', 'Bulk Storage') : '—';
            return `<tr>
                <td><strong>${this.escapeHtml(r.sku)}</strong></td>
                <td>${this.escapeHtml(r.product_name)}</td>
                <td class="num">${Number(r.on_hand).toLocaleString()}</td>
                <td class="num">${Number(r.minimum_quantity).toLocaleString()}</td>
                <td class="num">${Number(r.maximum_quantity).toLocaleString()}</td>
                <td class="num">${Number(r.suggested_order).toLocaleString()}</td>
                <td>${this.escapeHtml(zoneLabel)}</td>
                <td><span class="status-pill ${pill}">${this.escapeHtml(r.status)}</span></td>
            </tr>`;
        }).join('') || '<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:24px;">No replenishment rules configured.</td></tr>';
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
