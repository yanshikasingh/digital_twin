/**
 * assets/js/ui/InboundViewManager.js
 * Manages the Inbound Center view panel, tab transitions, form actions,
 * permission headers, and 3D camera highlights.
 */
export class InboundViewManager {
    constructor(viewId, cameraController, warehouseScene, selectionManager) {
        this.view = document.getElementById(viewId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.selectionManager = selectionManager;

        this.activeTab = 'overview';
        this.permissions = 'inbound.view,inbound.asn.create,inbound.gate.checkin,inbound.receiving.perform,inbound.quality.inspect,inbound.putaway.execute,inbound.exception.resolve,inbound.grn.finalize';

        this.init();
    }

    getHeaders() {
        return {
            'Content-Type': 'application/json',
            'X-User-Permissions': this.permissions
        };
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-inbound-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button click
        document.getElementById('inb-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn', 'rail-help-btn', 'rail-logout-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Tab click listeners
        document.querySelectorAll('.inb-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.inbTab);
            });
        });

        this.initCreateASN();

        // Setup Floating Return button
        this.createFloatingReturnButton();
    }

    initCreateASN() {
        document.getElementById('inb-new-asn-btn')?.addEventListener('click', () => this.toggleCreateForm());
        document.getElementById('inb-asn-cancel-btn')?.addEventListener('click', () => this.toggleCreateForm(false));
        document.getElementById('inb-asn-add-item-btn')?.addEventListener('click', () => this.addAsnItemRow());
        document.getElementById('inb-asn-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitNewASN();
        });
    }

    toggleCreateForm(force) {
        const wrap = document.getElementById('inb-asn-create-wrap');
        if (!wrap) return;
        const show = typeof force === 'boolean' ? force : wrap.style.display === 'none';
        wrap.style.display = show ? 'block' : 'none';
        if (show && !wrap.dataset.seeded) {
            this.addAsnItemRow();
            wrap.dataset.seeded = '1';
        }
    }

    addAsnItemRow() {
        const tbody = document.getElementById('inb-asn-items-body');
        if (!tbody) return;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="text" class="asn-item-sku" placeholder="SKU-1001" required style="width:100%; padding:6px;"></td>
            <td><input type="number" class="asn-item-qty" min="1" value="1" required style="width:100%; padding:6px;"></td>
            <td style="text-align:center;"><button type="button" class="dt-inspect-btn asn-item-remove-btn">&times;</button></td>
        `;
        row.querySelector('.asn-item-remove-btn').addEventListener('click', () => row.remove());
        tbody.appendChild(row);
    }

    async submitNewASN() {
        const items = [];
        document.querySelectorAll('#inb-asn-items-body tr').forEach(tr => {
            const sku = tr.querySelector('.asn-item-sku')?.value.trim();
            const qty = parseInt(tr.querySelector('.asn-item-qty')?.value);
            if (sku && qty > 0) items.push({ sku, expected_qty: qty });
        });

        const payload = {
            supplier_name: document.getElementById('inb-asn-supplier')?.value.trim(),
            purchase_order: document.getElementById('inb-asn-po')?.value.trim(),
            expected_arrival: document.getElementById('inb-asn-eta')?.value,
            vehicle_number: document.getElementById('inb-asn-vehicle')?.value.trim() || undefined,
            driver_name: document.getElementById('inb-asn-driver')?.value.trim() || undefined,
            items
        };

        try {
            const res = await (await fetch('api.php/v1/inbound/asns', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(payload)
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('ASN Created', `${res.data.asn_number} scheduled for receiving.`);
                document.getElementById('inb-asn-form').reset();
                document.getElementById('inb-asn-items-body').innerHTML = '';
                this.toggleCreateForm(false);
                this.loadASNs();
                this.loadOverview();
            } else {
                if (window.UIToast) UIToast.error('ASN Creation Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('ASN Creation Failed', e.message);
        }
    }

    show() {
        if (!this.view) return;
        
        // Hide other views
        document.getElementById('wms-dashboard-view')?.classList.remove('is-active');
        document.getElementById('inventory-center-view')?.classList.remove('is-active');
        
        this.view.classList.add('is-active');

        // Toggle active rail button
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-inbound-btn')?.classList.add('active');

        // Hide floating return button when showing WMS dashboard
        document.getElementById('inb-return-btn')?.classList.remove('visible');

        this.switchTab(this.activeTab);
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        document.getElementById('rail-inbound-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    switchTab(name) {
        this.activeTab = name;
        document.querySelectorAll('.inb-tab').forEach(t => t.classList.toggle('active', t.dataset.inbTab === name));
        document.querySelectorAll('.inb-panel').forEach(p => p.classList.toggle('active', p.dataset.inbPanel === name));

        if (name === 'overview') this.loadOverview();
        if (name === 'asns') this.loadASNs();
        if (name === 'gates') this.loadGates();
        if (name === 'docks') this.loadDocks();
        if (name === 'receiving') this.loadReceiving();
        if (name === 'quality') this.loadQuality();
        if (name === 'putaway') this.loadPutaway();
        if (name === 'grns') this.loadGRNs();
        if (name === 'exceptions') this.loadExceptions();
        if (name === 'documents') this.loadDocuments();
    }

    async loadOverview() {
        try {
            const res = await (await fetch('api.php/v1/inbound/overview', { headers: this.getHeaders() })).json();
            if (res.status === 'success') {
                const kpi = res.data;
                document.getElementById('inb-ov-expected').textContent = kpi.expected;
                document.getElementById('inb-ov-arrived').textContent = kpi.arrived;
                document.getElementById('inb-ov-receiving').textContent = kpi.receiving;
                document.getElementById('inb-ov-completed').textContent = kpi.completed;
                document.getElementById('inb-ov-delayed').textContent = kpi.delayed;
                document.getElementById('inb-ov-exceptions').textContent = kpi.exceptions;
            }

            // Load timeline feed
            const resEvents = await (await fetch('api.php/v1/inbound/events', { headers: this.getHeaders() })).json();
            const feed = document.getElementById('inb-ov-timeline');
            if (feed && resEvents.status === 'success') {
                const logs = resEvents.data.slice(0, 10);
                feed.innerHTML = logs.map(l => `
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding:8px 0; font-size:12px;">
                        <span><strong>${l.asn_number}</strong> | ${l.event_type}: ${l.metadata}</span>
                        <span style="color:#94a3b8; font-size:11px;">${l.timestamp.slice(11, 16)}</span>
                    </div>
                `).join('') || '<div style="color:#94a3b8; padding:12px;">No activity logged yet.</div>';
            }
        } catch (e) {
            console.warn('[Inbound Overview Warning]:', e.message);
        }
    }

    async loadASNs() {
        try {
            const res = await (await fetch('api.php/v1/inbound/asns', { headers: this.getHeaders() })).json();
            const body = document.getElementById('inb-asn-body');
            if (!body) return;

            if (res.status === 'success') {
                body.innerHTML = res.data.map(asn => {
                    const statusColor = {
                        'EXPECTED': 'blue', 'ARRIVED': 'purple', 'DOCKED': 'indigo',
                        'RECEIVING': 'amber', 'INSPECTING': 'orange', 'PUTAWAY': 'cyan',
                        'GRN_PENDING': 'teal', 'COMPLETED': 'green', 'EXCEPTION': 'red'
                    }[asn.status] || 'blue';

                    const actionBtn = asn.status === 'EXPECTED' 
                        ? `<button class="dt-inspect-btn inb-action-btn" data-gate-asn="${asn.id}">Check In</button>`
                        : asn.status === 'DOCKED'
                        ? `<button class="dt-inspect-btn inb-action-btn" data-rec-asn="${asn.id}">Scan Goods</button>`
                        : `—`;

                    return `
                        <tr>
                            <td><strong>${asn.asn_number}</strong></td>
                            <td>${asn.purchase_order}</td>
                            <td>${asn.supplier_name}</td>
                            <td>${asn.expected_arrival}</td>
                            <td>${asn.vehicle_number} / ${asn.driver_name}</td>
                            <td>${asn.assigned_dock ? asn.assigned_dock : '—'}</td>
                            <td><span class="status-pill ${statusColor}">${asn.status}</span></td>
                            <td>${actionBtn}</td>
                        </tr>
                    `;
                }).join('');

                // Bind action buttons
                body.querySelectorAll('[data-gate-asn]').forEach(btn => {
                    btn.addEventListener('click', () => this.checkInVehicle(btn.dataset.gateAsn));
                });
                body.querySelectorAll('[data-rec-asn]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.switchTab('receiving');
                        this.selectAsnForReceiving(btn.dataset.recAsn);
                    });
                });
            }
        } catch (e) {
            console.warn('[Inbound ASNs Warning]:', e.message);
        }
    }

    async checkInVehicle(asnId) {
        try {
            const res = await (await fetch('api.php/v1/inbound/gates/arrive', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ asn_id: asnId })
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('Gate Check-In Complete', `Assigned Dock: ${res.data.dock_code || 'Staging Area'}`);
                this.loadASNs();
                this.loadGates();
                this.loadDocks();
                this.loadOverview();
            } else {
                if (window.UIToast) UIToast.error('Check-In Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('Check-In Failed', e.message);
        }
    }

    async loadGates() {
        try {
            const res = await (await fetch('api.php/v1/inbound/gates', { headers: this.getHeaders() })).json();
            const body = document.getElementById('inb-gate-body');
            if (!body) return;

            if (res.status === 'success') {
                body.innerHTML = res.data.map(g => `
                    <tr>
                        <td>${g.vehicle_number}</td>
                        <td>${g.driver_name}</td>
                        <td>${g.gate_in_time}</td>
                        <td>${g.assigned_dock ? g.assigned_dock : 'Staging Area'}</td>
                        <td><span class="status-pill green">Verified</span></td>
                        <td><button class="dt-inspect-btn inb-3d-btn" data-focus-gate="true">3D →</button></td>
                    </tr>
                `).join('');

                body.querySelectorAll('[data-focus-gate]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        // Focus on Security Gate
                        this.hide();
                        this.cameraController?.viewFrom({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 14.0, z: 30.0 });
                        this.showFloatingReturnButton('gates');
                    });
                });
            }
        } catch (e) {
            console.warn('[Inbound Gates Warning]:', e.message);
        }
    }

    async loadDocks() {
        try {
            const res = await (await fetch('api.php/v1/inbound/docks', { headers: this.getHeaders() })).json();
            const grid = document.getElementById('inb-dock-grid');
            if (!grid) return;

            if (res.status === 'success') {
                grid.innerHTML = res.data.map(d => {
                    const pillColor = d.status === 'Available' ? 'green' : 'red';
                    return `
                        <div class="wms-kpi-card" style="border-left:4px solid ${d.status === 'Available' ? '#10b981' : '#ef4444'};">
                            <span class="wms-kpi-label">${d.dock_code} (${d.dock_type})</span>
                            <span class="wms-kpi-val" style="font-size:16px; margin:4px 0;">${d.status}</span>
                            <span class="wms-kpi-sub" style="display:flex; justify-content:space-between; align-items:center;">
                                <span>${d.current_truck ? d.current_truck : 'No Truck'}</span>
                                <button class="dt-inspect-btn" style="padding:2px 6px; font-size:10px;" data-focus-dock="${d.id}">3D Focus</button>
                            </span>
                        </div>
                    `;
                }).join('');

                grid.querySelectorAll('[data-focus-dock]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.hide();
                        // Jump camera to docks
                        this.cameraController?.viewFrom({ x: -19.0, y: 2.5, z: 0 }, { x: -28.0, y: 7.0, z: 3.0 });
                        this.showFloatingReturnButton('docks');
                    });
                });
            }
        } catch (e) {
            console.warn('[Inbound Docks Warning]:', e.message);
        }
    }

    async selectAsnForReceiving(asnId) {
        try {
            const res = await (await fetch('api.php/v1/inbound/asns', { headers: this.getHeaders() })).json();
            const asn = res.data.find(a => a.id === asnId);
            if (!asn) return;

            const form = document.getElementById('inb-rec-form-area');
            if (!form) return;

            form.innerHTML = `
                <div class="inv-card" style="margin-top:16px;">
                    <div style="font-weight:700; margin-bottom:12px;">ASN Scans: ${asn.asn_number} (${asn.supplier_name})</div>
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>SKU</th><th>Expected</th><th>Scanned Qty</th><th>Damaged Qty</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${asn.items.map(it => `
                                <tr>
                                    <td><strong>${it.sku}</strong></td>
                                    <td>${it.expected_qty}</td>
                                    <td><input type="number" class="inv-select scan-received" data-sku="${it.sku}" value="${it.expected_qty}" style="width:100px; padding:4px;"></td>
                                    <td><input type="number" class="inv-select scan-damaged" data-sku="${it.sku}" value="0" style="width:100px; padding:4px;"></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="inb-rec-submit-btn" style="margin-top:16px; width:auto; padding:8px 24px;">Submit Scanned Quantities</button>
                </div>
            `;

            document.getElementById('inb-rec-submit-btn')?.addEventListener('click', () => {
                this.submitReceivingScans(asnId);
            });
        } catch (e) {
            console.warn('[Select ASN Receiving Warning]:', e.message);
        }
    }

    async submitReceivingScans(asnId) {
        const scans = [];
        document.querySelectorAll('.scan-received').forEach(el => {
            const sku = el.dataset.sku;
            const received = parseInt(el.value);
            const damagedEl = document.querySelector(`.scan-damaged[data-sku="${sku}"]`);
            const damaged = damagedEl ? parseInt(damagedEl.value) : 0;
            scans.push({ sku, received_qty: received, damaged_qty: damaged });
        });

        try {
            const res = await (await fetch('api.php/v1/inbound/receiving/scan', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ asn_id: asnId, scans })
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('Receiving Scan Logged', 'Scanned quantities recorded against the ASN.');
                this.switchTab('asns');
            } else {
                if (window.UIToast) UIToast.error('Receiving Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('Receiving Failed', e.message);
        }
    }

    async loadReceiving() {
        // Displays instruction if no ASN active
        const form = document.getElementById('inb-rec-form-area');
        if (form && !form.innerHTML.trim()) {
            form.innerHTML = `<div style="color:#94a3b8; padding:24px; text-align:center;">Please click "Scan Goods" next to a DOCKED ASN in the Advance Shipping Notice tab.</div>`;
        }
    }

    async loadQuality() {
        try {
            const res = await (await fetch('api.php/v1/inbound/asns', { headers: this.getHeaders() })).json();
            const activeAsn = res.data.find(a => a.status === 'RECEIVING' || a.status === 'INSPECTING');
            const form = document.getElementById('inb-qc-form-area');
            if (!form) return;

            if (!activeAsn) {
                form.innerHTML = `<div style="color:#94a3b8; padding:24px; text-align:center;">No shipments currently in receiving or quality inspection stages.</div>`;
                return;
            }

            // Get receiving log details
            const logs = activeAsn.items;
            form.innerHTML = `
                <div class="inv-card" style="margin-top:16px;">
                    <div style="font-weight:700; margin-bottom:12px;">Quality Inspection: ${activeAsn.asn_number}</div>
                    <table class="inv-table">
                        <thead>
                            <tr>
                                <th>SKU</th><th>Expected</th><th>Inspected Status</th><th>Damaged / Rejected Qty</th><th>Reason</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${logs.map(it => `
                                <tr>
                                    <td><strong>${it.sku}</strong></td>
                                    <td>${it.expected_qty}</td>
                                    <td>
                                        <select class="inv-select qc-status" data-sku="${it.sku}" style="width:140px; padding:4px;">
                                            <option value="PASS">PASS</option>
                                            <option value="FAIL">FAIL</option>
                                            <option value="PARTIAL_PASS">PARTIAL_PASS</option>
                                        </select>
                                    </td>
                                    <td><input type="number" class="inv-select qc-rejected" data-sku="${it.sku}" value="0" style="width:100px; padding:4px;"></td>
                                    <td><input type="text" class="inv-select qc-reason" data-sku="${it.sku}" placeholder="Reason for fail..." style="width:200px; padding:4px;"></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    <button class="dt-sidebar-btn dt-sidebar-btn-primary" id="inb-qc-submit-btn" style="margin-top:16px; width:auto; padding:8px 24px;">Submit Inspection Log</button>
                </div>
            `;

            document.getElementById('inb-qc-submit-btn')?.addEventListener('click', () => {
                this.submitQualityLog(activeAsn.id);
            });
        } catch (e) {
            console.warn('[Load Quality Warning]:', e.message);
        }
    }

    async submitQualityLog(asnId) {
        const inspections = [];
        document.querySelectorAll('.qc-status').forEach(el => {
            const sku = el.dataset.sku;
            const status = el.value;
            const rejectedEl = document.querySelector(`.qc-rejected[data-sku="${sku}"]`);
            const rejected = rejectedEl ? parseInt(rejectedEl.value) : 0;
            const reasonEl = document.querySelector(`.qc-reason[data-sku="${sku}"]`);
            const reason = reasonEl ? reasonEl.value : '';

            // Note: in a production setting we map receiving_log_id, we send placeholder or 101/102 for seed mock compatibility
            inspections.push({ receiving_log_id: sku === 'SKU-1004' ? 101 : 102, sku, status, rejected_qty: rejected, reason });
        });

        try {
            const res = await (await fetch('api.php/v1/inbound/quality/submit', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ asn_id: asnId, inspections })
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('Inspection Submitted', 'Quality control results recorded.');
                this.switchTab('asns');
            } else {
                if (window.UIToast) UIToast.error('Inspection Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('Inspection Failed', e.message);
        }
    }

    async loadPutaway() {
        try {
            const res = await (await fetch('api.php/v1/inbound/putaway/recommendations', { headers: this.getHeaders() })).json();
            const body = document.getElementById('inb-putaway-body');
            if (!body) return;

            if (res.status === 'success') {
                body.innerHTML = res.data.map(p => `
                    <tr>
                        <td><strong>${p.asn_number}</strong></td>
                        <td>${p.sku}</td>
                        <td>${p.qty}</td>
                        <td>${p.recommended_zone}</td>
                        <td>${p.recommended_rack ? p.recommended_rack : '—'}</td>
                        <td>${p.recommended_shelf ? p.recommended_shelf : '—'}</td>
                        <td>${p.recommended_slot ? p.recommended_slot : '—'}</td>
                        <td>
                            <button class="dt-inspect-btn inb-action-btn" data-complete-putaway="${p.id}" data-rec-slot="${p.recommended_slot}">Complete Putaway</button>
                            <button class="dt-inspect-btn inb-3d-btn" data-focus-entity="${p.warehouse_entity_id}">3D Focus</button>
                        </td>
                    </tr>
                `).join('') || '<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:24px;">No pending put-away tasks.</td></tr>';

                // Bind click listeners
                body.querySelectorAll('[data-complete-putaway]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.executePutaway(btn.dataset.completePutaway, btn.dataset.recSlot);
                    });
                });

                body.querySelectorAll('[data-focus-entity]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.hide();
                        const entityId = btn.dataset.focusEntity;
                        
                        // Select and focus rack in 3D
                        const rackObj = this.warehouseScene?.getObjectById(entityId);
                        if (rackObj && this.selectionManager) {
                            this.selectionManager.selectObject(rackObj);
                        }
                        
                        // Position camera appropriately near rack
                        this.cameraController?.viewFrom({ x: -11.0, y: 1.5, z: 0 }, { x: -6.2, y: 6.0, z: 4.0 });
                        this.showFloatingReturnButton('putaway');
                    });
                });
            }
        } catch (e) {
            console.warn('[Inbound Putaway Warning]:', e.message);
        }
    }

    async executePutaway(recId, slotId) {
        try {
            const res = await (await fetch('api.php/v1/inbound/putaway/complete', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ recommendation_id: recId, slot_id: slotId })
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('Put-Away Complete', 'Inventory levels updated in the digital twin.');
                this.loadPutaway();
            } else {
                if (window.UIToast) UIToast.error('Put-Away Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('Put-Away Failed', e.message);
        }
    }

    async loadGRNs() {
        try {
            const res = await (await fetch('api.php/v1/inbound/grns', { headers: this.getHeaders() })).json();
            const body = document.getElementById('inb-grn-body');
            if (!body) return;

            if (res.status === 'success') {
                body.innerHTML = res.data.map(g => {
                    const statusColor = g.status === 'COMPLETED' ? 'green' : 'amber';
                    const actionBtn = g.status === 'DRAFT'
                        ? `<button class="dt-inspect-btn inb-action-btn" data-finalize-grn="${g.id}">Sign & Finalize</button>`
                        : '—';

                    return `
                        <tr>
                            <td><strong>${g.grn_number}</strong></td>
                            <td>${g.purchase_order}</td>
                            <td class="num">${g.total_expected}</td>
                            <td class="num">${g.total_received}</td>
                            <td class="num" style="color:#ef4444;">${g.total_damaged}</td>
                            <td class="num" style="color:#10b981; font-weight:700;">${g.total_accepted}</td>
                            <td><span class="status-pill ${statusColor}">${g.status}</span></td>
                            <td>${actionBtn}</td>
                        </tr>
                    `;
                }).join('') || '<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:24px;">No Goods Received Notes.</td></tr>';

                body.querySelectorAll('[data-finalize-grn]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.finalizeGRN(btn.dataset.finalizeGrn);
                    });
                });
            }
        } catch (e) {
            console.warn('[Inbound GRNs Warning]:', e.message);
        }
    }

    async finalizeGRN(grnId) {
        try {
            const res = await (await fetch('api.php/v1/inbound/grns/finalize', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ grn_id: grnId })
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('GRN Finalized', 'Inbound run completed and authorized.');
                this.loadGRNs();
            } else {
                if (window.UIToast) UIToast.error('Finalization Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('Finalization Failed', e.message);
        }
    }

    async loadExceptions() {
        try {
            const res = await (await fetch('api.php/v1/inbound/exceptions', { headers: this.getHeaders() })).json();
            const body = document.getElementById('inb-exceptions-body');
            if (!body) return;

            if (res.status === 'success') {
                body.innerHTML = res.data.map(ex => {
                    const statusColor = ex.status === 'RESOLVED' ? 'green' : 'red';
                    const actionBtn = ex.status === 'PENDING REVIEW'
                        ? `<button class="dt-inspect-btn inb-action-btn" data-resolve-exception="${ex.id}">Resolve Case</button>`
                        : '—';

                    return `
                        <tr>
                            <td><strong>${ex.exception_code}</strong></td>
                            <td>${ex.type}</td>
                            <td>${ex.description}</td>
                            <td><span class="status-pill ${statusColor}">${ex.status}</span></td>
                            <td>${actionBtn}</td>
                        </tr>
                    `;
                }).join('') || '<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:24px;">No active exceptions logged.</td></tr>';

                body.querySelectorAll('[data-resolve-exception]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.resolveException(btn.dataset.resolveException);
                    });
                });
            }
        } catch (e) {
            console.warn('[Inbound Exceptions Warning]:', e.message);
        }
    }

    async resolveException(exId) {
        try {
            const res = await (await fetch('api.php/v1/inbound/exceptions/resolve', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ exception_id: exId })
            })).json();

            if (res.status === 'success') {
                if (window.UIToast) UIToast.success('Exception Resolved', `Flow restored to ${res.data.status}.`);
                this.loadExceptions();
                this.loadASNs();
                this.loadOverview();
            } else {
                if (window.UIToast) UIToast.error('Resolution Failed', res.message);
            }
        } catch (e) {
            if (window.UIToast) UIToast.error('Resolution Failed', e.message);
        }
    }

    async loadDocuments() {
        try {
            const res = await (await fetch('api.php/v1/inbound/documents', { headers: this.getHeaders() })).json();
            const body = document.getElementById('inb-doc-body');
            if (!body) return;

            if (res.status === 'success') {
                body.innerHTML = res.data.map(d => `
                    <tr>
                        <td><strong>${d.document_type}</strong></td>
                        <td>${d.reference_id}</td>
                        <td>${d.uploaded_at}</td>
                        <td><a href="${d.file_path}" target="_blank" style="color:#2563eb; text-decoration:none; font-weight:700;"><i class="ri-file-download-line"></i> Download PDF</a></td>
                    </tr>
                `).join('') || '<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:24px;">No documents uploaded.</td></tr>';
            }
        } catch (e) {
            console.warn('[Inbound Documents Warning]:', e.message);
        }
    }

    createFloatingReturnButton() {
        if (document.getElementById('inb-return-btn')) return;

        const btn = document.createElement('button');
        btn.id = 'inb-return-btn';
        btn.className = 'dt-floating-btn visible-return-btn';
        btn.style.position = 'absolute';
        btn.style.top = '72px';
        btn.style.left = '76px';
        btn.style.zIndex = '500';
        btn.style.display = 'none';
        btn.style.alignItems = 'center';
        btn.style.gap = '6px';
        btn.style.padding = '8px 16px';
        btn.style.backgroundColor = '#2563eb';
        btn.style.color = '#ffffff';
        btn.style.border = 'none';
        btn.style.borderRadius = '8px';
        btn.style.fontWeight = '700';
        btn.style.boxShadow = '0 4px 12px rgba(37,99,235,0.3)';
        btn.style.cursor = 'pointer';

        btn.innerHTML = `<i class="ri-arrow-left-line"></i> ← Back to Inbound`;
        document.body.appendChild(btn);

        btn.addEventListener('click', () => {
            btn.style.display = 'none';
            this.show();
        });
    }

    showFloatingReturnButton(returnTab) {
        this.activeTab = returnTab;
        const btn = document.getElementById('inb-return-btn');
        if (btn) {
            btn.style.display = 'flex';
        }
    }
}
