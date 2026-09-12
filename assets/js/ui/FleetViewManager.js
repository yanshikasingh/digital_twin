/**
 * assets/js/ui/FleetViewManager.js
 * Manages Fleet Command Center: AGVs, Forklifts, Delivery Trucks,
 * Battery / Telemetry status, Active missions, Operator dispatch, and 3D focus.
 */
export class FleetViewManager {
    constructor(viewId, cameraController, warehouseScene) {
        this.view = document.getElementById(viewId);
        this.cameraController = cameraController;
        this.warehouseScene = warehouseScene;
        this.activeTab = 'vehicles';

        this.init();
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-fleet-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button
        document.getElementById('flt-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Tab click listeners
        document.querySelectorAll('.flt-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.fltTab);
            });
        });

        this.createFloatingReturnButton();
    }

    createFloatingReturnButton() {
        if (document.getElementById('flt-floating-return-btn')) return;
        const btn = document.createElement('button');
        btn.id = 'flt-floating-return-btn';
        btn.className = 'dt-inspect-btn';
        btn.innerHTML = '<i class="ri-arrow-go-back-line"></i> Return to Fleet Command';
        btn.style.cssText = 'position: fixed; bottom: 20px; right: 24px; z-index: 9999; display: none; background: #d97706; color: #ffffff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; box-shadow: 0 4px 14px rgba(217,119,6,0.4); cursor: pointer;';
        
        btn.addEventListener('click', () => {
            btn.style.display = 'none';
            this.show();
        });
        document.body.appendChild(btn);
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
        document.getElementById('rail-fleet-btn')?.classList.add('active');
        
        const returnBtn = document.getElementById('flt-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'none';

        this.loadOverview();
        this.switchTab(this.activeTab);
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        this.view.classList.remove('active');
        document.getElementById('rail-fleet-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    switchTab(tabKey) {
        this.activeTab = tabKey;
        document.querySelectorAll('.flt-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.fltTab === tabKey);
        });
        document.querySelectorAll('.flt-panel').forEach(p => {
            p.classList.toggle('active', p.dataset.fltPanel === tabKey);
        });

        if (tabKey === 'vehicles') this.loadVehicles();
        else if (tabKey === 'tasks') this.loadTasks();
        else if (tabKey === 'workers') this.loadWorkers();
    }

    async loadOverview() {
        try {
            const res = await fetch('api.php/v1/fleet/overview');
            const data = await res.json();
            if (data.status === 'success') {
                const d = data.data;
                document.getElementById('flt-ov-total').innerText = d.total_vehicles;
                document.getElementById('flt-ov-agvs').innerText = d.active_agvs;
                document.getElementById('flt-ov-trucks').innerText = d.active_trucks;
                document.getElementById('flt-ov-battery').innerText = `${d.avg_battery_pct}%`;
                document.getElementById('flt-ov-workers').innerText = d.active_workers;
                document.getElementById('flt-ov-tasks').innerText = d.pending_tasks;
            }
        } catch (e) {
            console.error('[FleetView] Overview error', e);
        }
    }

    async loadVehicles() {
        const tbody = document.getElementById('flt-vehicles-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Loading Fleet Equipment...</td></tr>';

        try {
            const res = await fetch('api.php/v1/fleet/vehicles');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(v => {
                    const tr = document.createElement('tr');
                    const batteryColor = v.battery_level > 50 ? '#16a34a' : (v.battery_level > 20 ? '#d97706' : '#dc2626');
                    tr.innerHTML = `
                        <td><strong>${v.vehicle_code}</strong></td>
                        <td><span class="status-pill ${v.vehicle_type === 'AGV' ? 'orange' : 'blue'}">${v.vehicle_type}</span></td>
                        <td><span class="status-pill green">${v.status}</span></td>
                        <td>
                            <div style="display:flex; align-items:center; gap:8px;">
                                <div style="flex:1; background:#e2e8f0; height:8px; border-radius:4px; overflow:hidden;">
                                    <div style="background:${batteryColor}; width:${v.battery_level}%; height:100%;"></div>
                                </div>
                                <span style="font-weight:700; font-size:12px;">${v.battery_level}%</span>
                            </div>
                        </td>
                        <td class="num">${v.speed} m/s</td>
                        <td class="num">${v.capacity} kg</td>
                        <td><button class="dt-inspect-btn flt-focus-btn" data-id="${v.vehicle_code}"><i class="ri-focus-3-line"></i> 3D Focus</button></td>
                    `;
                    tr.querySelector('.flt-focus-btn').addEventListener('click', () => this.focus3DVehicle(v.vehicle_code));
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="7">Error loading fleet vehicles.</td></tr>';
        }
    }

    async loadTasks() {
        const tbody = document.getElementById('flt-tasks-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:16px;">Loading Active Tasks...</td></tr>';

        try {
            const res = await fetch('api.php/v1/fleet/tasks');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(t => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${t.id}</strong></td>
                        <td>${t.task_type}</td>
                        <td><span class="status-pill ${t.priority === 'High' ? 'red' : 'blue'}">${t.priority}</span></td>
                        <td><strong>${t.assigned_vehicle || t.assigned_worker || 'Automated'}</strong></td>
                        <td><span class="status-pill green">${t.status}</span></td>
                        <td>(${t.start_x}, ${t.start_z}) → (${t.end_x}, ${t.end_z})</td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="6">Error loading tasks.</td></tr>';
        }
    }

    async loadWorkers() {
        const grid = document.getElementById('flt-workers-grid');
        if (!grid) return;
        grid.innerHTML = '<div style="padding:16px;">Loading Workforce Directory...</div>';

        try {
            const res = await fetch('api.php/v1/fleet/workers');
            const data = await res.json();
            if (data.status === 'success') {
                grid.innerHTML = '';
                data.data.forEach(w => {
                    const card = document.createElement('div');
                    card.className = 'wms-kpi-card';
                    card.style.flex = '1 1 260px';
                    card.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-weight:700; color:#1e293b;"><i class="ri-user-smile-line" style="color:#2563eb;"></i> ${w.employee_id}</span>
                            <span class="status-pill green">${w.status}</span>
                        </div>
                        <div style="margin-top:10px; font-size:12px; color:#64748b; line-height:1.6;">
                            <div>Role: <strong>${w.role}</strong></div>
                            <div>Shift: <strong>${w.shift}</strong></div>
                            <div>Current Zone: <strong>${w.current_zone || 'Facility Floor'}</strong></div>
                        </div>
                    `;
                    grid.appendChild(card);
                });
            }
        } catch (e) {
            grid.innerHTML = '<div style="color:red;">Error loading workforce.</div>';
        }
    }

    focus3DVehicle(code) {
        this.hide();
        const returnBtn = document.getElementById('flt-floating-return-btn');
        if (returnBtn) returnBtn.style.display = 'block';

        const agvKey = code.toLowerCase().replace(/[^a-z0-9]/g, '_');
        const obj = this.warehouseScene.getObjectById(agvKey) || this.warehouseScene.getObjectById('agv_01') || this.warehouseScene.getObjectById('rack_101');
        if (obj) {
            this.cameraController.focusOn(obj.position, 8);
            if (window.UIToast) window.UIToast.showInfo(`Focused 3D camera on ${code}`);
        }
    }
}
