/**
 * assets/js/ui/SettingsViewManager.js
 * Manages Settings Center: Digital Twin Rendering parameters,
 * Sensor / IoT polling intervals, Facility profile, and Notification rules.
 */
export class SettingsViewManager {
    constructor(viewId) {
        this.view = document.getElementById(viewId);
        this.init();
    }

    init() {
        // Rail menu button click
        document.getElementById('rail-settings-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.show();
        });

        // Close button
        document.getElementById('set-close-btn')?.addEventListener('click', () => {
            this.close();
        });

        // Close when other views open
        ['rail-home-btn', 'rail-twin-btn', 'rail-inventory-btn', 'rail-warehouses-btn', 'rail-inbound-btn', 'rail-outbound-btn', 'rail-logistics-btn', 'rail-fleet-btn', 'rail-suppliers-btn', 'rail-analytics-btn'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => this.hide());
        });

        // Save Settings Form
        document.getElementById('set-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveSettings();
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
        document.getElementById('rail-settings-btn')?.classList.add('active');

        this.loadSettings();
        window.dispatchEvent(new Event('resize'));
    }

    hide() {
        if (!this.view) return;
        this.view.classList.remove('is-active');
        this.view.classList.remove('active');
        document.getElementById('rail-settings-btn')?.classList.remove('active');
    }

    close() {
        this.hide();
        document.querySelectorAll('.dt-rail-item').forEach(el => el.classList.remove('active'));
        document.getElementById('rail-twin-btn')?.classList.add('active');
        window.dispatchEvent(new Event('resize'));
    }

    async loadSettings() {
        try {
            const res = await fetch('api.php/v1/settings');
            const data = await res.json();
            if (data.status === 'success') {
                const map = {};
                data.data.forEach(item => {
                    map[item.setting_key] = item.setting_value;
                });

                if (document.getElementById('set-fac-name')) document.getElementById('set-fac-name').value = map['facility.name'] || 'OmniStock Apex Distribution Center';
                if (document.getElementById('set-fac-code')) document.getElementById('set-fac-code').value = map['facility.code'] || 'WH-APEX-01';
                if (document.getElementById('set-fac-tz')) document.getElementById('set-fac-tz').value = map['facility.timezone'] || 'America/Chicago';
                if (document.getElementById('set-twin-quality')) document.getElementById('set-twin-quality').value = map['3d.render_quality'] || 'High (Anti-Aliasing)';
                if (document.getElementById('set-iot-poll')) document.getElementById('set-iot-poll').value = map['iot.telemetry_poll_sec'] || '4';
                if (document.getElementById('set-cold-thresh')) document.getElementById('set-cold-thresh').value = map['iot.temperature_alert_threshold_c'] || '8.0';
            }
        } catch (e) {
            console.error('[SettingsView] Error loading settings', e);
        }
    }

    async saveSettings() {
        const payload = {
            'facility.name': document.getElementById('set-fac-name')?.value,
            'facility.code': document.getElementById('set-fac-code')?.value,
            'facility.timezone': document.getElementById('set-fac-tz')?.value,
            '3d.render_quality': document.getElementById('set-twin-quality')?.value,
            'iot.telemetry_poll_sec': document.getElementById('set-iot-poll')?.value,
            'iot.temperature_alert_threshold_c': document.getElementById('set-cold-thresh')?.value
        };

        try {
            const res = await fetch('api.php/v1/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.status === 'success') {
                if (window.UIToast) window.UIToast.showSuccess(data.message || 'Settings saved successfully');
            } else {
                if (window.UIToast) window.UIToast.showError(data.message || 'Error saving settings');
            }
        } catch (e) {
            if (window.UIToast) window.UIToast.showError('API communication error');
        }
    }
}
