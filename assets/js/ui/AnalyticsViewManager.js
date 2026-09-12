/**
 * assets/js/ui/AnalyticsViewManager.js
 * Manages Analytics & AI Hub: Throughput metrics, Anomaly detection,
 * Heatmap & space utilization, Workforce efficiency, and ABC classification.
 */
export class AnalyticsViewManager {
    constructor(viewId) {
        this.view = document.getElementById(viewId);
        this.activeTab = 'kpis';

        this.init();
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-analytics-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button
        document.getElementById('anl-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-settings-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Tab click listeners
        document.querySelectorAll('.anl-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.anlTab);
            });
        });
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
        document.getElementById('rail-analytics-btn')?.classList.add('active');

        this.loadOverview();
        this.switchTab(this.activeTab);
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        this.view.classList.remove('active');
        document.getElementById('rail-analytics-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    switchTab(tabKey) {
        this.activeTab = tabKey;
        document.querySelectorAll('.anl-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.anlTab === tabKey);
        });
        document.querySelectorAll('.anl-panel').forEach(p => {
            p.classList.toggle('active', p.dataset.anlPanel === tabKey);
        });

        if (tabKey === 'kpis') this.loadOverview();
    }

    async loadOverview() {
        const kpiGrid = document.getElementById('anl-kpi-grid');
        const anomalyList = document.getElementById('anl-anomaly-list');
        const abcList = document.getElementById('anl-abc-list');
        const throughputList = document.getElementById('anl-throughput-list');

        try {
            const res = await fetch('api.php/v1/analytics/overview');
            const data = await res.json();
            if (data.status === 'success') {
                const d = data.data;

                // KPI Grid
                if (kpiGrid && d.kpi_cards) {
                    kpiGrid.innerHTML = '';
                    d.kpi_cards.forEach(k => {
                        const card = document.createElement('div');
                        card.className = 'wms-kpi-card';
                        card.innerHTML = `
                            <span class="wms-kpi-label">${k.metric_label}</span>
                            <div style="display:flex; justify-content:space-between; align-items:baseline; margin-top:4px;">
                                <span class="wms-kpi-val">${k.metric_value} <small style="font-size:11px; font-weight:normal; color:#64748b;">${k.unit}</small></span>
                                <span style="font-size:12px; font-weight:700; color:${k.trend === 'up' ? '#16a34a' : '#2563eb'};">
                                    ${k.change_pct > 0 ? '+' : ''}${k.change_pct}%
                                </span>
                            </div>
                        `;
                        kpiGrid.appendChild(card);
                    });
                }

                // ABC Distribution
                if (abcList && d.abc_distribution) {
                    abcList.innerHTML = '';
                    d.abc_distribution.forEach(abc => {
                        const row = document.createElement('div');
                        row.className = 'wms-feed-item';
                        row.innerHTML = `
                            <div>
                                <strong>${abc.class}</strong><br>
                                <small style="color:#64748b;">${abc.skus}</small>
                            </div>
                            <div style="text-align:right;">
                                <span style="font-weight:700; color:#1e40af;">${abc.units} units</span><br>
                                <small style="color:#16a34a; font-weight:600;">${abc.pct}% of value</small>
                            </div>
                        `;
                        abcList.appendChild(row);
                    });
                }

                // Hourly Throughput
                if (throughputList && d.hourly_throughput) {
                    throughputList.innerHTML = '';
                    d.hourly_throughput.forEach(tp => {
                        const row = document.createElement('div');
                        row.className = 'wms-feed-item';
                        row.innerHTML = `
                            <span><strong>${tp.hour}</strong></span>
                            <span>In: <strong style="color:#0284c7;">+${tp.inbound}</strong> | Out: <strong style="color:#ea580c;">-${tp.outbound}</strong></span>
                        `;
                        throughputList.appendChild(row);
                    });
                }

                // AI Anomalies
                if (anomalyList && d.ai_anomalies) {
                    anomalyList.innerHTML = '';
                    d.ai_anomalies.forEach(an => {
                        const row = document.createElement('div');
                        row.className = 'wms-feed-item';
                        row.innerHTML = `
                            <div>
                                <div style="display:flex; gap:6px; align-items:center;">
                                    <span class="status-pill ${an.severity === 'Low' ? 'blue' : 'amber'}">${an.type}</span>
                                    <strong style="font-size:12px;">${an.entity}</strong>
                                </div>
                                <div style="font-size:11px; color:#64748b; margin-top:2px;">${an.desc}</div>
                            </div>
                            <span class="wms-feed-time">${an.time}</span>
                        `;
                        anomalyList.appendChild(row);
                    });
                }
            }
        } catch (e) {
            console.error('[AnalyticsView] Error loading analytics', e);
        }
    }
}
