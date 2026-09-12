/**
 * engines/AlarmEscalationEngine.js
 *
 * Manages alarm lifecycles, warning transitions, and user acknowledgment handshakes.
 */
class AlarmEscalationEngineClass {
    constructor() {
        this.activeAlarms = new Map();
        
        if (window.EventBus) {
            window.EventBus.subscribe('rule:violated', (data) => this.handleViolation(data));
        }
    }

    /**
     * Load alarms from database
     */
    async fetchActiveAlarms() {
        try {
            const res = await fetch('api.php/v1/iot/alerts');
            const result = await res.json();
            if (result.status === 'success') {
                this.activeAlarms.clear();
                result.data.forEach(alarm => {
                    if (alarm.status !== 'Resolved') {
                        this.activeAlarms.set(alarm.id, alarm);
                    }
                });
                
                if (window.EventBus) {
                    window.EventBus.publish('alarms:list:updated', this.getActiveAlarms());
                }
            }
        } catch (err) {
            if (window.Logger) {
                window.Logger.error('[AlarmEscalationEngine] Failed to load alarms:', err);
            }
        }
    }

    /**
     * Process rule violation and escalate
     * @param {Object} violation
     */
    handleViolation(violation) {
        // Search if there is already an active alarm for this device code
        const existing = this.getActiveAlarms().find(a => a.category === violation.deviceCode && a.status === 'Active');

        if (existing) {
            // Escalate if severity increases: Warning -> Critical -> Emergency
            const severityRank = { 'Warning': 1, 'Critical': 2, 'Emergency': 3 };
            const currentRank = severityRank[existing.severity] || 0;
            const newRank = severityRank[violation.severity] || 0;

            if (newRank > currentRank) {
                existing.severity = violation.severity;
                existing.message = `[ESCALATED] ${violation.message}`;
                
                if (window.EventBus) {
                    window.EventBus.publish('alarm:escalated', existing);
                    window.EventBus.publish('alarms:list:updated', this.getActiveAlarms());
                }
            }
        } else {
            // Create a mock active local alarm (until refreshed from database)
            const id = 'ALM-' + Math.random().toString(36).substr(2, 5).toUpperCase();
            const newAlarm = {
                id: id,
                severity: violation.severity,
                category: violation.deviceCode,
                message: violation.message,
                status: 'Active',
                created_at: violation.timestamp || new Date().toISOString()
            };

            this.activeAlarms.set(id, newAlarm);

            if (window.EventBus) {
                window.EventBus.publish('alarm:new', newAlarm);
                window.EventBus.publish('alarms:list:updated', this.getActiveAlarms());
            }
        }
    }

    /**
     * Acknowledge an alarm and call backend
     * @param {string|number} alarmId
     * @param {string} user
     */
    async acknowledge(alarmId, user = 'Operator') {
        try {
            // If the ID is a mock string (e.g. starting with ALM-), just resolve locally
            if (typeof alarmId === 'string' && alarmId.startsWith('ALM-')) {
                this.activeAlarms.delete(alarmId);
                if (window.EventBus) {
                    window.EventBus.publish('alarms:list:updated', this.getActiveAlarms());
                }
                return true;
            }

            const res = await fetch('api.php/v1/iot/alerts/acknowledge', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ alarm_id: alarmId, acknowledged_by: user })
            });
            const result = await res.json();

            if (result.status === 'success') {
                this.activeAlarms.delete(alarmId);
                await this.fetchActiveAlarms();
                return true;
            }
            return false;
        } catch (err) {
            return false;
        }
    }

    /**
     * Get list of active alarms
     */
    getActiveAlarms() {
        return Array.from(this.activeAlarms.values());
    }
}

window.AlarmEscalationEngine = new AlarmEscalationEngineClass();
