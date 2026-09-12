/**
 * DashboardViewManager.js
 * Manages the Operational Command Center Dashboard View (#wms-dashboard-view).
 * Polls real database data from api.php/v1/dashboard/summary and updates DOM metrics dynamically.
 * Integrates 3D Rack Occupancy Heatmap highlights via HeatmapHighlightManager.
 */
export class DashboardViewManager {
    constructor(dashboardId, cameraController, heatmapManager, warehouseScene = null) {
        this.dashboardView = document.getElementById(dashboardId);
        this.cameraController = cameraController;
        this.heatmapManager = heatmapManager;
        this.warehouseScene = warehouseScene;

        this.initDashboardView();
        this.startLivePolling(4000);
    }

    setWarehouseScene(warehouseScene) {
        this.warehouseScene = warehouseScene;
    }

    initDashboardView() {
        if (!this.dashboardView) return;

        // Rail Home Button -> Show Dashboard View
        const homeRailBtn = document.getElementById('rail-home-btn');
        if (homeRailBtn) {
            homeRailBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.showDashboard();
            });
        }

        // Rail Twin Button & All Other Modules -> Hide Dashboard View
        ['rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn', 'rail-settings-btn', 'rail-help-btn', 'rail-logout-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => {
                this.dashboardView?.classList.remove('is-active');
            });
        });

        // Open 3D Digital Twin Shortcut Buttons
        document.getElementById('dash-open-3d-btn')?.addEventListener('click', () => {
            this.showDigitalTwin();
            this.cameraController?.reset();
        });

        // View Heatmap in Digital Twin Button
        document.getElementById('util-open-heatmap-btn')?.addEventListener('click', () => {
            this.showDigitalTwin();
            this.heatmapManager?.enableHeatmap();
            this.cameraController?.focusOn({ x: -1, y: 1.2, z: 1 }, 14);
        });

        // Zone 3D Camera Focus Shortcuts from Dashboard
        document.getElementById('dash-zone-a-btn')?.addEventListener('click', () => {
            this.showDigitalTwin();
            this.heatmapManager?.enableHeatmap();
            if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
                this.warehouseScene.focusZone('storage-a', this.cameraController);
            } else {
                this.cameraController?.focusOn({ x: -11.0, y: 1.5, z: -2.0 }, 10.0);
            }
        });

        document.getElementById('dash-zone-b-btn')?.addEventListener('click', () => {
            this.showDigitalTwin();
            this.heatmapManager?.enableHeatmap();
            if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
                this.warehouseScene.focusZone('storage-b', this.cameraController);
            } else {
                this.cameraController?.focusOn({ x: -4.5, y: 1.5, z: -2.0 }, 10.0);
            }
        });

        document.getElementById('dash-zone-cold-btn')?.addEventListener('click', () => {
            this.showDigitalTwin();
            this.heatmapManager?.enableHeatmap();
            if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
                this.warehouseScene.focusZone('cold', this.cameraController);
            } else {
                this.cameraController?.focusOn({ x: 2.0, y: 1.5, z: -2.0 }, 10.0);
            }
        });

        document.getElementById('dash-zone-bulk-btn')?.addEventListener('click', () => {
            this.showDigitalTwin();
            this.heatmapManager?.enableHeatmap();
            if (this.warehouseScene && typeof this.warehouseScene.focusZone === 'function') {
                this.warehouseScene.focusZone('bulk', this.cameraController);
            } else {
                this.cameraController?.focusOn({ x: 8.5, y: 1.5, z: -2.0 }, 10.0);
            }
        });
    }

    startLivePolling(intervalMs = 4000) {
        this.fetchLiveDashboardData();
        setInterval(() => this.fetchLiveDashboardData(), intervalMs);
    }

    async fetchLiveDashboardData() {
        try {
            const response = await fetch('api.php/v1/dashboard/summary');
            if (!response.ok) return;
            const res = await response.json();
            if (res.status === 'success' && res.data) {
                this.updateDashboardMetrics(res.data);
            }
        } catch (e) {
            console.warn('[Dashboard Data Sync Warning]:', e.message);
        }
    }

    updateDashboardMetrics(data) {
        // 1. Top 6 KPI Cards
        const totalInvEl = document.getElementById('kpi-total-inventory');
        if (totalInvEl && data.total_inventory) {
            totalInvEl.textContent = data.total_inventory.toLocaleString();
        }

        const capPctEl = document.getElementById('kpi-capacity-pct');
        if (capPctEl && data.capacity_pct) {
            capPctEl.textContent = data.capacity_pct + '%';
        }

        const heroValEl = document.getElementById('util-hero-val');
        if (heroValEl && data.capacity_pct) {
            heroValEl.textContent = data.capacity_pct + '%';
        }

        const inboundEl = document.getElementById('kpi-inbound-today');
        if (inboundEl && data.inbound_today) {
            inboundEl.textContent = data.inbound_today.toLocaleString();
        }

        const outboundEl = document.getElementById('kpi-outbound-today');
        if (outboundEl && data.outbound_today) {
            outboundEl.textContent = data.outbound_today.toLocaleString();
        }

        const ordersEl = document.getElementById('kpi-orders-today');
        if (ordersEl && data.orders_today) {
            ordersEl.textContent = data.orders_today.toLocaleString();
        }

        const lowStockEl = document.getElementById('kpi-low-stock-count');
        if (lowStockEl && data.low_stock_count) {
            lowStockEl.textContent = data.low_stock_count;
        }

        // 2. Zone Utilization Bars
        if (data.zone_utilization) {
            const zA = document.getElementById('util-zone-a-fill');
            if (zA) zA.style.width = (data.zone_utilization.zone_a || 67) + '%';
            const zB = document.getElementById('util-zone-b-fill');
            if (zB) zB.style.width = (data.zone_utilization.zone_b || 50) + '%';
            const zCold = document.getElementById('util-zone-cold-fill');
            if (zCold) zCold.style.width = (data.zone_utilization.cold_storage || 50) + '%';
            const zBulk = document.getElementById('util-zone-bulk-fill');
            if (zBulk) zBulk.style.width = (data.zone_utilization.bulk_storage || 33) + '%';
        }

        // 3. Warehouse Name Header
        const whNameEl = document.getElementById('dash-wh-name');
        if (whNameEl && data.warehouse_name) {
            whNameEl.textContent = data.warehouse_name + ' (' + (data.warehouse_code || '') + ')';
        }

        // 4. Today's Operations Table
        const opsBody = document.getElementById('ops-table-body');
        if (opsBody && data.operations_today) {
            const order = ['receiving', 'putaway', 'picking', 'packing', 'dispatch'];
            const labels = {
                receiving: 'Receiving', putaway: 'Putaway', picking: 'Picking',
                packing: 'Packing', dispatch: 'Dispatch'
            };
            opsBody.innerHTML = order.map(op => {
                const row = data.operations_today[op] || { active: 0, completed: 0 };
                return `<tr>
                    <td>${labels[op]}</td>
                    <td><span class="status-pill blue">${row.active}</span></td>
                    <td>${row.completed}</td>
                </tr>`;
            }).join('');
        }

        // 5. Alerts & Exceptions
        const alertsList = document.getElementById('alerts-list');
        if (alertsList && Array.isArray(data.alerts) && data.alerts.length) {
            alertsList.innerHTML = data.alerts.map(a => {
                const level = ['critical', 'warning', 'normal'].includes(a.level) ? a.level : 'normal';
                const icon = a.icon || (level === 'critical' ? 'ri-alert-line' : level === 'warning' ? 'ri-error-warning-line' : 'ri-checkbox-circle-line');
                return `<div class="wms-alert-item ${level}">
                    <i class="${icon}"></i>
                    <div><strong>${this.escapeHtml(a.title)}</strong> ${this.escapeHtml(a.message)}</div>
                </div>`;
            }).join('');
        }

        // 6. Live Activity Feed
        const activityFeed = document.getElementById('activity-feed');
        if (activityFeed && Array.isArray(data.activity_logs) && data.activity_logs.length) {
            activityFeed.innerHTML = data.activity_logs.map(log => `
                <div class="wms-feed-item">
                    <span>${this.escapeHtml(log.event)}</span>
                    <span class="wms-feed-time">${this.escapeHtml(log.time)}</span>
                </div>`).join('');
        }

        // 7. SKU Stock Levels
        const skuList = document.getElementById('sku-stock-list');
        if (skuList && Array.isArray(data.low_stock_items) && data.low_stock_items.length) {
            skuList.innerHTML = data.low_stock_items.map(item => `
                <div class="wms-feed-item">
                    <span><strong>${this.escapeHtml(item.sku)}</strong> (${this.escapeHtml(item.name)})</span>
                    <span style="color: #1e40af; font-weight: 700;">${Number(item.quantity || 0).toLocaleString()} units</span>
                </div>`).join('');
        }

        // 8. 3D Digital Twin Live Snapshot Card
        if (data.scene_objects) {
            const objEl = document.getElementById('snapshot-objects');
            if (objEl) objEl.textContent = data.scene_objects.total_3d_objects;
            const vehEl = document.getElementById('snapshot-vehicles');
            if (vehEl) {
                vehEl.textContent = (data.scene_objects.agv_forklifts_count || 0) + (data.scene_objects.delivery_trucks_count || 0);
            }
            const occEl = document.getElementById('snapshot-occupancy');
            if (occEl && data.capacity_pct) occEl.textContent = data.capacity_pct + '%';
        }

        console.log('[Real DB Sync] Command Center metrics updated live from MySQL database.');
    }

    escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    showDashboard() {
        if (!this.dashboardView) return;
        this.dashboardView.classList.add('is-active');

        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-home-btn')?.classList.add('active');

        this.heatmapManager?.disableHeatmap();
    }

    showDigitalTwin() {
        if (!this.dashboardView) return;
        this.dashboardView.classList.remove('is-active');

        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');

        window.dispatchEvent(new Event('resize'));
    }
}
