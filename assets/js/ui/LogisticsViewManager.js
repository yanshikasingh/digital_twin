/**
 * assets/js/ui/LogisticsViewManager.js
 * Manages Logistics Hub: Active Shipments, Tracking, Partner Carriers,
 * Route optimization schedules, Yard Staging, and 3D truck focus.
 */
export class LogisticsViewManager {
    constructor(viewId, cameraController, warehouseScene) {
        this.view = document.getElementById(viewId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.activeTab = 'overview';

        this.init();
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-logistics-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button
        document.getElementById('log-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Tab click listeners
        document.querySelectorAll('.log-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.logTab);
            });
        });

        this.initCreateShipment();
        this.createFloatingReturnButton();
    }

    createFloatingReturnButton() {
        if (document.getElementById('log-floating-return-btn')) return;
        const btn = document.createElement('button');
        btn.id = 'log-floating-return-btn';
        btn.className = 'dt-inspect-btn';
        btn.innerHTML = '<i class="ri-arrow-go-back-line"></i> Return to Logistics Hub';
        btn.style.cssText = 'position: fixed; bottom: 20px; right: 24px; z-index: 9999; display: none; background: #0284c7; color: #ffffff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; box-shadow: 0 4px 14px rgba(2,132,199,0.4); cursor: pointer;';
        
        btn.addEventListener('click', () => {
            btn.style.display = 'none';
            this.show();
        });
        document.body.appendChild(btn);
    }

    initCreateShipment() {
        document.getElementById('log-new-shipment-btn')?.addEventListener('click', () => this.toggleCreateForm());
        document.getElementById('log-shipment-cancel-btn')?.addEventListener('click', () => this.toggleCreateForm(false));
        document.getElementById('log-shipment-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitNewShipment();
        });
    }

    toggleCreateForm(force) {
        const wrap = document.getElementById('log-shipment-create-wrap');
        if (!wrap) return;
        const show = typeof force === 'boolean' ? force : wrap.style.display === 'none';
        wrap.style.display = show ? 'block' : 'none';
    }

    async submitNewShipment() {
        const payload = {
            destination: document.getElementById('log-ship-dest')?.value.trim(),
            carrier_id: document.getElementById('log-ship-carrier')?.value,
            type: document.getElementById('log-ship-type')?.value,
            driver_name: document.getElementById('log-ship-driver')?.value.trim(),
            driver_phone: document.getElementById('log-ship-phone')?.value.trim(),
            freight_cost: parseFloat(document.getElementById('log-ship-cost')?.value || 500)
        };

        try {
            const res = await fetch('api.php/v1/logistics/shipments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.status === 'success') {
                if (window.UIToast) window.UIToast.showSuccess(data.message);
                document.getElementById('log-shipment-form')?.reset();
                this.toggleCreateForm(false);
                this.loadShipments();
                this.loadOverview();
            } else {
                if (window.UIToast) window.UIToast.showError(data.message || 'Failed to dispatch shipment');
            }
        } catch (e) {
            if (window.UIToast) window.UIToast.showError('API communication error');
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
        document.getElementById('rail-logistics-btn')?.classList.add('active');
        
        const returnBtn = document.getElementById('log-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'none';

        this.loadOverview();
        this.switchTab(this.activeTab);
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        this.view.classList.remove('active');
        document.getElementById('rail-logistics-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    switchTab(tabKey) {
        this.activeTab = tabKey;
        document.querySelectorAll('.log-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.logTab === tabKey);
        });
        document.querySelectorAll('.log-panel').forEach(p => {
            p.classList.toggle('active', p.dataset.logPanel === tabKey);
        });

        if (tabKey === 'overview') this.loadOverview();
        else if (tabKey === 'shipments') this.loadShipments();
        else if (tabKey === 'carriers') this.loadCarriers();
        else if (tabKey === 'routes') this.loadRoutes();
    }

    async loadOverview() {
        try {
            const res = await fetch('api.php/v1/logistics/overview');
            const data = await res.json();
            if (data.status === 'success') {
                const d = data.data;
                document.getElementById('log-ov-active').innerText = d.active_shipments;
                document.getElementById('log-ov-intransit').innerText = d.in_transit;
                document.getElementById('log-ov-delivered').innerText = d.delivered_today;
                document.getElementById('log-ov-delayed').innerText = d.delayed;
                document.getElementById('log-ov-carriers').innerText = d.partner_carriers;
                document.getElementById('log-ov-ontime').innerText = `${d.avg_on_time_pct}%`;
            }
        } catch (e) {
            console.error('[LogisticsView] Overview error', e);
        }
    }

    async loadShipments() {
        const tbody = document.getElementById('log-shipments-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:16px;">Loading Shipments...</td></tr>';

        try {
            const res = await fetch('api.php/v1/logistics/shipments');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(s => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${s.tracking_number}</strong></td>
                        <td><span class="status-pill ${s.type === 'Inbound' ? 'purple' : 'blue'}">${s.type}</span></td>
                        <td>${s.carrier_name || 'Fleet Truck'}</td>
                        <td>${s.origin} → <strong>${s.destination}</strong></td>
                        <td>${s.driver_name} (${s.vehicle_plate})</td>
                        <td><span class="status-pill green">${s.status}</span></td>
                        <td>${s.current_location}</td>
                        <td><button class="dt-inspect-btn log-focus-truck"><i class="ri-focus-3-line"></i> 3D Yard</button></td>
                    `;
                    tr.querySelector('.log-focus-truck').addEventListener('click', () => this.focus3DYard());
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="8">Error loading shipments.</td></tr>';
        }
    }

    async loadCarriers() {
        const grid = document.getElementById('log-carriers-grid');
        if (!grid) return;
        grid.innerHTML = '<div style="padding:16px;">Loading Carrier Directory...</div>';

        try {
            const res = await fetch('api.php/v1/logistics/carriers');
            const data = await res.json();
            if (data.status === 'success') {
                grid.innerHTML = '';
                data.data.forEach(c => {
                    const card = document.createElement('div');
                    card.className = 'wms-kpi-card';
                    card.style.flex = '1 1 280px';
                    card.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-weight:700; color:#1e293b;"><i class="ri-truck-line" style="color:#0284c7;"></i> ${c.carrier_name}</span>
                            <span class="status-pill green">${c.status}</span>
                        </div>
                        <div style="margin-top:10px; font-size:12px; color:#64748b; line-height:1.6;">
                            <div>Service: <strong>${c.service_type}</strong></div>
                            <div>Contact: <strong>${c.contact_phone}</strong></div>
                            <div>Email: <strong>${c.contact_email}</strong></div>
                            <div style="margin-top:6px; font-size:13px; font-weight:700; color:#0284c7;">
                                On-Time Delivery: ${c.on_time_rate}%
                            </div>
                        </div>
                    `;
                    grid.appendChild(card);
                });
            }
        } catch (e) {
            grid.innerHTML = '<div style="color:red;">Error loading carriers.</div>';
        }
    }

    async loadRoutes() {
        const tbody = document.getElementById('log-routes-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:16px;">Loading Route Schedules...</td></tr>';

        try {
            const res = await fetch('api.php/v1/logistics/routes');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(r => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${r.route_code}</strong></td>
                        <td>${r.origin_hub} → ${r.destination_hub}</td>
                        <td class="num">${r.distance_km} km</td>
                        <td class="num">${r.estimated_hours} hrs</td>
                        <td class="num"><span class="status-pill blue">${r.active_trucks} Trucks</span></td>
                        <td><span class="status-pill ${r.status === 'Optimal' ? 'green' : 'amber'}">${r.status}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="6">Error loading routes.</td></tr>';
        }
    }

    focus3DYard() {
        this.hide();
        const returnBtn = document.getElementById('log-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'block';

        const truckObj = this.warehouseScene.getObjectById('dock_b1') || this.warehouseScene.getObjectById('rack_101');
        if (truckObj) {
            this.cameraController.focusOn(truckObj.position, 13);
            if (window.UIToast) window.UIToast.showInfo('Focused 3D camera on Yard Delivery Fleet');
        }
    }
}
