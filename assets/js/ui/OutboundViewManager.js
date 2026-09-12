/**
 * assets/js/ui/OutboundViewManager.js
 * Manages Outbound Center: Orders, Waves, Picking Tasks, Packing Benches, BOL Shipments,
 * State Machine workflows, Form Creation, and 3D Camera highlights.
 */
export class OutboundViewManager {
    constructor(viewId, cameraController, warehouseScene, selectionManager) {
        this.view = document.getElementById(viewId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.selectionManager = selectionManager;
        this.activeTab = 'overview';

        this.init();
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-outbound-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button
        document.getElementById('outb-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Tab click listeners
        document.querySelectorAll('.outb-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.outbTab);
            });
        });

        this.initCreateOrder();
        this.createFloatingReturnButton();
    }

    createFloatingReturnButton() {
        if (document.getElementById('outb-floating-return-btn')) return;
        const btn = document.createElement('button');
        btn.id = 'outb-floating-return-btn';
        btn.className = 'dt-inspect-btn';
        btn.innerHTML = '<i class="ri-arrow-go-back-line"></i> Return to Outbound Center';
        btn.style.cssText = 'position: fixed; bottom: 20px; right: 24px; z-index: 9999; display: none; background: #2563eb; color: #ffffff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; box-shadow: 0 4px 14px rgba(37,99,235,0.4); cursor: pointer;';
        
        btn.addEventListener('click', () => {
            btn.style.display = 'none';
            this.show();
        });
        document.body.appendChild(btn);
    }

    initCreateOrder() {
        document.getElementById('outb-new-order-btn')?.addEventListener('click', () => this.toggleCreateForm());
        document.getElementById('outb-order-cancel-btn')?.addEventListener('click', () => this.toggleCreateForm(false));
        document.getElementById('outb-order-add-item-btn')?.addEventListener('click', () => this.addOrderItemRow());
        document.getElementById('outb-order-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitNewOrder();
        });
    }

    toggleCreateForm(force) {
        const wrap = document.getElementById('outb-order-create-wrap');
        if (!wrap) return;
        const show = typeof force === 'boolean' ? force : wrap.style.display === 'none';
        wrap.style.display = show ? 'block' : 'none';
        if (show && !wrap.dataset.seeded) {
            this.addOrderItemRow();
            wrap.dataset.seeded = '1';
        }
    }

    addOrderItemRow() {
        const tbody = document.getElementById('outb-order-items-body');
        if (!tbody) return;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <select class="outb-item-sku" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;">
                    <option value="SKU-1001">SKU-1001 (Samsung 55" QLED TV)</option>
                    <option value="SKU-1002">SKU-1002 (Industrial Solvent 25L)</option>
                    <option value="SKU-1003">SKU-1003 (Cold-Chain Vaccine 10ml)</option>
                    <option value="SKU-1004">SKU-1004 (Kraft Shipping Cartons)</option>
                </select>
            </td>
            <td><input type="number" class="outb-item-qty" min="1" value="10" required style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;"></td>
            <td>
                <select class="outb-item-rack" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;">
                    <option value="RACK-101">RACK-101 (Zone A)</option>
                    <option value="RACK-102">RACK-102 (Zone A)</option>
                    <option value="RACK-103">RACK-103 (Cold Storage)</option>
                    <option value="RACK-104">RACK-104 (Bulk Storage)</option>
                    <option value="RACK-105">RACK-105 (Zone B)</option>
                </select>
            </td>
            <td style="text-align:center;"><button type="button" class="dt-inspect-btn outb-item-remove-btn">&times;</button></td>
        `;
        row.querySelector('.outb-item-remove-btn').addEventListener('click', () => row.remove());
        tbody.appendChild(row);
    }

    async submitNewOrder() {
        const items = [];
        document.querySelectorAll('#outb-order-items-body tr').forEach(tr => {
            const sku = tr.querySelector('.outb-item-sku')?.value.trim();
            const qty = parseInt(tr.querySelector('.outb-item-qty')?.value);
            const rack = tr.querySelector('.outb-item-rack')?.value;
            if (sku && qty > 0) items.push({ sku, ordered_qty: qty, source_rack: rack });
        });

        const payload = {
            customer_name: document.getElementById('outb-ord-customer')?.value.trim(),
            destination_city: document.getElementById('outb-ord-city')?.value.trim(),
            carrier: document.getElementById('outb-ord-carrier')?.value,
            priority: document.getElementById('outb-ord-priority')?.value,
            assigned_dock: document.getElementById('outb-ord-dock')?.value,
            assigned_truck: document.getElementById('outb-ord-truck')?.value,
            items: items
        };

        try {
            const res = await fetch('api.php/v1/outbound/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.status === 'success') {
                if (window.UIToast) window.UIToast.showSuccess(data.message);
                document.getElementById('outb-order-form')?.reset();
                this.toggleCreateForm(false);
                this.loadOrders();
                this.loadOverview();
            } else {
                if (window.UIToast) window.UIToast.showError(data.message || 'Failed to create order');
            }
        } catch (e) {
            if (window.UIToast) window.UIToast.showError('Error connecting to outbound API');
        }
    }

    show() {
        if (!this.view) return;
        document.querySelectorAll('.wms-dashboard-container').forEach(c => {
            c.classList.remove('is-active');
            c.classList.remove('active');
        });
        this.view.classList.add('is-active');
        this.view.classList.add('active');
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-outbound-btn')?.classList.add('active');
        
        const returnBtn = document.getElementById('outb-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'none';

        this.loadOverview();
        this.switchTab(this.activeTab);
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        this.view.classList.remove('active');
        document.getElementById('rail-outbound-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
    }

    switchTab(tabKey) {
        this.activeTab = tabKey;
        document.querySelectorAll('.outb-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.outbTab === tabKey);
        });
        document.querySelectorAll('.outb-panel').forEach(p => {
            p.classList.toggle('active', p.dataset.outbPanel === tabKey);
        });

        if (tabKey === 'overview') this.loadOverview();
        else if (tabKey === 'orders') this.loadOrders();
        else if (tabKey === 'waves') this.loadWaves();
        else if (tabKey === 'picking') this.loadPicking();
        else if (tabKey === 'packing') this.loadPacking();
        else if (tabKey === 'shipments') this.loadShipments();
    }

    async loadOverview() {
        try {
            const res = await fetch('api.php/v1/outbound/overview');
            const resData = await res.json();
            if (resData.status === 'success') {
                const d = resData.data;
                document.getElementById('outb-ov-pending').innerText = d.pending_orders;
                document.getElementById('outb-ov-picking').innerText = d.picking_orders;
                document.getElementById('outb-ov-packed').innerText = d.packed_orders;
                document.getElementById('outb-ov-staged').innerText = d.staged_orders;
                document.getElementById('outb-ov-dispatched').innerText = d.dispatched_today;
                document.getElementById('outb-ov-waves').innerText = d.active_waves;
            }
        } catch (e) {
            console.error('[OutboundView] Overview error', e);
        }
    }

    async loadOrders() {
        const tbody = document.getElementById('outb-orders-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:16px;">Loading Outbound Orders...</td></tr>';

        try {
            const res = await fetch('api.php/v1/outbound/orders');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(ord => {
                    const tr = document.createElement('tr');
                    const statusClass = this.getStatusClass(ord.status);
                    tr.innerHTML = `
                        <td><strong>${ord.order_number}</strong></td>
                        <td>${ord.customer_name}</td>
                        <td>${ord.destination_city}</td>
                        <td>${ord.carrier}</td>
                        <td><span class="status-pill ${ord.priority === 'Urgent' ? 'red' : 'blue'}">${ord.priority}</span></td>
                        <td><span class="status-pill ${statusClass}">${ord.status}</span></td>
                        <td><button class="dt-inspect-btn outb-advance-btn" data-id="${ord.id}"><i class="ri-arrow-right-line"></i> Advance Stage</button></td>
                        <td><button class="dt-inspect-btn outb-focus-btn" data-truck="${ord.assigned_truck || 'TRK-404-APX'}"><i class="ri-focus-3-line"></i> 3D Dock</button></td>
                    `;
                    tr.querySelector('.outb-advance-btn').addEventListener('click', () => this.advanceOrder(ord.id));
                    tr.querySelector('.outb-focus-btn').addEventListener('click', () => this.focus3DVehicle(ord.assigned_truck || 'TRK-404-APX'));
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:red;">Failed to load orders.</td></tr>';
        }
    }

    async advanceOrder(orderId) {
        try {
            const res = await fetch(`api.php/v1/outbound/advance/${orderId}`, { method: 'POST' });
            const data = await res.json();
            if (data.status === 'success') {
                if (window.UIToast) window.UIToast.showSuccess(data.message);
                this.loadOrders();
                this.loadOverview();
            } else {
                if (window.UIToast) window.UIToast.showError(data.message || 'Error updating order');
            }
        } catch (e) {
            if (window.UIToast) window.UIToast.showError('API communication error');
        }
    }

    async loadWaves() {
        const tbody = document.getElementById('outb-waves-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:16px;">Loading Waves...</td></tr>';

        try {
            const res = await fetch('api.php/v1/outbound/waves');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(w => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${w.wave_number}</strong></td>
                        <td>${w.wave_type}</td>
                        <td><span class="status-pill ${w.priority === 'Urgent' ? 'red' : 'blue'}">${w.priority}</span></td>
                        <td class="num">${w.total_orders} Orders</td>
                        <td class="num">${w.total_items} Items</td>
                        <td><span class="status-pill green">${w.status}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="6">Error loading waves.</td></tr>';
        }
    }

    async loadPicking() {
        const tbody = document.getElementById('outb-picking-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Loading Pick Tasks...</td></tr>';

        try {
            const res = await fetch('api.php/v1/outbound/picking');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(p => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${p.order_number}</strong></td>
                        <td>${p.sku}</td>
                        <td class="num">${p.quantity}</td>
                        <td><span class="status-pill purple">${p.source_rack}</span></td>
                        <td><strong>${p.assigned_picker}</strong></td>
                        <td><span class="status-pill ${p.status === 'COMPLETED' ? 'green' : 'amber'}">${p.status}</span></td>
                        <td><button class="dt-inspect-btn outb-focus-rack" data-rack="${p.source_rack}"><i class="ri-focus-3-line"></i> Inspect Rack</button></td>
                    `;
                    tr.querySelector('.outb-focus-rack').addEventListener('click', () => {
                        const rackId = p.source_rack.toLowerCase().replace('-', '_');
                        this.focus3DRack(rackId);
                    });
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="7">Error loading picking tasks.</td></tr>';
        }
    }

    async loadPacking() {
        const grid = document.getElementById('outb-packing-grid');
        if (!grid) return;
        grid.innerHTML = '<div style="padding:16px;">Loading Packing Stations...</div>';

        try {
            const res = await fetch('api.php/v1/outbound/packing');
            const data = await res.json();
            if (data.status === 'success') {
                grid.innerHTML = '';
                data.data.forEach(pk => {
                    const card = document.createElement('div');
                    card.className = 'wms-kpi-card';
                    card.style.flex = '1 1 300px';
                    card.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-weight:700; color:#1e293b;"><i class="ri-table-line" style="color:#2563eb;"></i> ${pk.station_code}</span>
                            <span class="status-pill ${pk.status === 'Active' ? 'green' : 'amber'}">${pk.status}</span>
                        </div>
                        <div style="margin-top:8px; font-size:12px; color:#64748b;">
                            <div>Line: <strong>${pk.conveyor_line}</strong></div>
                            <div>Operator: <strong>${pk.operator_name}</strong></div>
                            <div>Packed Today: <strong>${pk.packages_packed_today} cartons</strong></div>
                        </div>
                        <button class="dt-inspect-btn outb-focus-conveyor" style="margin-top:10px; width:100%; justify-content:center;"><i class="ri-focus-3-line"></i> Inspect Conveyor Line</button>
                    `;
                    card.querySelector('.outb-focus-conveyor').addEventListener('click', () => this.focus3DConveyor());
                    grid.appendChild(card);
                });
            }
        } catch (e) {
            grid.innerHTML = '<div style="color:red;">Error loading packing stations.</div>';
        }
    }

    async loadShipments() {
        const tbody = document.getElementById('outb-shipments-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Loading Bills of Lading / Manifests...</td></tr>';

        try {
            const res = await fetch('api.php/v1/outbound/shipments');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(s => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${s.bol_number}</strong></td>
                        <td>${s.order_number} (${s.customer_name})</td>
                        <td>${s.carrier_name}</td>
                        <td>${s.trailer_number}</td>
                        <td><span class="status-pill blue">${s.dock_id}</span></td>
                        <td class="num">${s.total_weight} kg (${s.total_pallets} Plts)</td>
                        <td><span class="status-pill green">${s.status}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="7">Error loading shipments.</td></tr>';
        }
    }

    getStatusClass(status) {
        switch (status) {
            case 'PENDING': return 'blue';
            case 'PICKING': return 'amber';
            case 'PACKED': return 'orange';
            case 'STAGED': return 'cyan';
            case 'DISPATCHED': return 'green';
            default: return 'green';
        }
    }

    focus3DRack(rackId) {
        this.hide();
        const returnBtn = document.getElementById('outb-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'block';

        const obj = this.warehouseScene.getObjectById(rackId) || this.warehouseScene.getObjectById('rack_101');
        if (obj) {
            this.selectionManager.selectObject(obj);
            this.cameraController.focusOn(obj.position, 9);
            if (window.UIToast) window.UIToast.showInfo(`Focused 3D camera on ${rackId.toUpperCase()}`);
        }
    }

    focus3DVehicle(truckCode) {
        this.hide();
        const returnBtn = document.getElementById('outb-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'block';

        const truckKey = truckCode.toLowerCase().replace(/[^a-z0-9]/g, '_');
        const obj = this.warehouseScene.getObjectById(truckKey) || this.warehouseScene.getObjectById('dock_b1') || this.warehouseScene.getObjectById('rack_101');
        if (obj) {
            this.cameraController.focusOn(obj.position, 12);
            if (window.UIToast) window.UIToast.showInfo(`Focused 3D camera on Outbound Dock / Trailer`);
        }
    }

    focus3DConveyor() {
        this.hide();
        const returnBtn = document.getElementById('outb-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'block';

        const conv = this.warehouseScene.getObjectById('conveyor_301') || this.warehouseScene.getObjectById('rack_101');
        if (conv) {
            this.cameraController.focusOn(conv.position, 10);
            if (window.UIToast) window.UIToast.showInfo('Focused 3D camera on Conveyor Packing Line');
        }
    }
}
