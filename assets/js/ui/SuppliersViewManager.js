/**
 * assets/js/ui/SuppliersViewManager.js
 * Manages Supplier Relationship Center: Vendor Directory, Scorecards,
 * Purchase Orders, Quality & On-Time Performance metrics, and Onboarding.
 */
export class SuppliersViewManager {
    constructor(viewId) {
        this.view = document.getElementById(viewId);
        this.activeTab = 'directory';

        this.init();
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-suppliers-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button
        document.getElementById('sup-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-analytics-btn', 'rail-settings-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Tab click listeners
        document.querySelectorAll('.sup-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.supTab);
            });
        });

        this.initCreateSupplier();
    }

    initCreateSupplier() {
        document.getElementById('sup-new-btn')?.addEventListener('click', () => this.toggleCreateForm());
        document.getElementById('sup-cancel-btn')?.addEventListener('click', () => this.toggleCreateForm(false));
        document.getElementById('sup-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitNewSupplier();
        });
    }

    toggleCreateForm(force) {
        const wrap = document.getElementById('sup-create-wrap');
        if (!wrap) return;
        const show = typeof force === 'boolean' ? force : wrap.style.display === 'none';
        wrap.style.display = show ? 'block' : 'none';
    }

    async submitNewSupplier() {
        const payload = {
            company_name: document.getElementById('sup-input-name')?.value.trim(),
            category: document.getElementById('sup-input-cat')?.value,
            contact_person: document.getElementById('sup-input-contact')?.value.trim(),
            email: document.getElementById('sup-input-email')?.value.trim(),
            phone: document.getElementById('sup-input-phone')?.value.trim(),
            city: document.getElementById('sup-input-city')?.value.trim(),
            lead_time_days: parseInt(document.getElementById('sup-input-lead')?.value || 3)
        };

        try {
            const res = await fetch('api.php/v1/suppliers/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.status === 'success') {
                if (window.UIToast) window.UIToast.showSuccess(data.message);
                document.getElementById('sup-form')?.reset();
                this.toggleCreateForm(false);
                this.loadDirectory();
                this.loadOverview();
            } else {
                if (window.UIToast) window.UIToast.showError(data.message || 'Failed to add supplier');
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
        document.getElementById('rail-suppliers-btn')?.classList.add('active');

        this.loadOverview();
        this.switchTab(this.activeTab);
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        this.view.classList.remove('active');
        document.getElementById('rail-suppliers-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    switchTab(tabKey) {
        this.activeTab = tabKey;
        document.querySelectorAll('.sup-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.supTab === tabKey);
        });
        document.querySelectorAll('.sup-panel').forEach(p => {
            p.classList.toggle('active', p.dataset.supPanel === tabKey);
        });

        if (tabKey === 'directory') this.loadDirectory();
        else if (tabKey === 'pos') this.loadPOs();
    }

    async loadOverview() {
        try {
            const res = await fetch('api.php/v1/suppliers/overview');
            const data = await res.json();
            if (data.status === 'success') {
                const d = data.data;
                document.getElementById('sup-ov-total').innerText = d.total_suppliers;
                document.getElementById('sup-ov-active').innerText = d.active_suppliers;
                document.getElementById('sup-ov-openpos').innerText = d.open_pos;
                document.getElementById('sup-ov-povalue').innerText = `$${(d.total_po_value / 1000).toFixed(1)}k`;
                document.getElementById('sup-ov-otd').innerText = `${d.avg_otd_pct}%`;
                document.getElementById('sup-ov-quality').innerText = `${d.avg_quality_pass}%`;
            }
        } catch (e) {
            console.error('[SuppliersView] Overview error', e);
        }
    }

    async loadDirectory() {
        const tbody = document.getElementById('sup-directory-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Loading Supplier Directory...</td></tr>';

        try {
            const res = await fetch('api.php/v1/suppliers/list');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(s => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${s.company_name}</strong><br><small style="color:#64748b;">${s.supplier_code}</small></td>
                        <td><span class="status-pill blue">${s.category}</span></td>
                        <td>${s.contact_person}<br><small style="color:#64748b;">${s.email}</small></td>
                        <td>${s.city}, ${s.country}</td>
                        <td class="num"><strong style="color:#16a34a;">${s.on_time_delivery_pct}%</strong></td>
                        <td class="num"><strong style="color:#2563eb;">${s.quality_pass_pct}%</strong></td>
                        <td><span class="status-pill green">${s.status}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="7">Error loading suppliers.</td></tr>';
        }
    }

    async loadPOs() {
        const tbody = document.getElementById('sup-pos-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:16px;">Loading Purchase Orders...</td></tr>';

        try {
            const res = await fetch('api.php/v1/suppliers/pos');
            const data = await res.json();
            if (data.status === 'success') {
                tbody.innerHTML = '';
                data.data.forEach(po => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${po.po_number}</strong></td>
                        <td>${po.company_name || 'Vendor'}</td>
                        <td>${po.issue_date}</td>
                        <td>${po.expected_delivery}</td>
                        <td class="num"><strong>$${parseFloat(po.total_amount).toLocaleString()}</strong></td>
                        <td><span class="status-pill purple">${po.payment_terms}</span></td>
                        <td><span class="status-pill green">${po.status}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="7">Error loading purchase orders.</td></tr>';
        }
    }
}
