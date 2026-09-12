/**
 * engines/TelemetryRulesEngine.js
 *
 * Rules engine executing configurable parameters and conditions to detect violations.
 */
class TelemetryRulesEngineClass {
    constructor() {
        this.rules = [];
    }

    /**
     * Set active rules catalog.
     * @param {Object[]} rules
     */
    setRules(rules) {
        this.rules = rules;
    }

    /**
     * Fetch rules from backend
     */
    async loadRules() {
        try {
            const res = await fetch('api.php/v1/iot/rules');
            const result = await res.json();
            if (result.status === 'success') {
                this.rules = result.data;
            }
        } catch (err) {
            // Use defaults if fetch fails
            this.rules = [
                { rule_id: 'R-TEMP-HIGH', device_type: 'Temperature', condition_expression: 'temperature > 8.0', severity: 'Critical', enabled: 1 },
                { rule_id: 'R-TEMP-WARN', device_type: 'Temperature', condition_expression: 'temperature > 5.0', severity: 'Warning', enabled: 1 },
                { rule_id: 'R-HUM-HIGH', device_type: 'Humidity', condition_expression: 'humidity > 65.0', severity: 'Warning', enabled: 1 },
                { rule_id: 'R-BATT-LOW', device_type: 'All', condition_expression: 'battery < 15.0', severity: 'Warning', enabled: 1 }
            ];
        }
    }

    /**
     * Evaluate a normalized event packet against our rules.
     * @param {Object} eventPacket
     */
    evaluate(eventPacket) {
        if (!eventPacket || eventPacket.type !== 'sensor_reading') return;

        const metrics = eventPacket.metrics || {};
        const matchingRules = this.rules.filter(r => r.enabled && (r.device_type === eventPacket.deviceType || r.device_type === 'All' || r.device_type === eventPacket.deviceCode));

        matchingRules.forEach(rule => {
            const expr = rule.condition_expression;
            // Match simple expressions: e.g. "temperature > 8.0"
            const parts = expr.split(/\s+/);
            if (parts.length === 3) {
                const metricName = parts[0];
                const operator = parts[1];
                const limit = parseFloat(parts[2]);

                if (metrics[metricName] !== undefined && metrics[metricName] !== null) {
                    const value = metrics[metricName];
                    let violated = false;

                    switch (operator) {
                        case '>': violated = (value > limit); break;
                        case '<': violated = (value < limit); break;
                        case '>=': violated = (value >= limit); break;
                        case '<=': violated = (value <= limit); break;
                        case '==': violated = (value == limit); break;
                        case '!=': violated = (value != limit); break;
                    }

                    if (violated) {
                        const violationData = {
                            ruleId: rule.rule_id,
                            deviceCode: eventPacket.deviceCode,
                            metricName: metricName,
                            value: value,
                            limit: limit,
                            severity: rule.severity,
                            timestamp: eventPacket.timestamp,
                            message: `Telemetry alert: ${metricName} is ${value} (exceeds ${operator} ${limit})`
                        };

                        if (window.EventBus) {
                            window.EventBus.publish('rule:violated', violationData);
                        }
                    }
                }
            }
        });
    }
}

window.TelemetryRulesEngine = new TelemetryRulesEngineClass();
