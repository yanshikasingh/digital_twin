/**
 * engines/DeviceSimulatorEngine.js
 *
 * Generates simulated telemetry values (temperature drift, humidity variations,
 * periodic RFID scans, PLC signals, and battery discharge) for testing.
 */
class DeviceSimulatorEngineClass {
    constructor() {
        this.timer = null;
        this.isRunning = false;
        this.simSpeed = 1;
        this.tickCount = 0;
        this.tempMultiplier = 1.0; // allows users to simulate high temperatures to test alarms

        // Initial simulated states
        this.states = {
            'TEMP-101': { temperature: 4.2, battery: 94, signal_strength: 88, latency: 15 },
            'TEMP-102': { temperature: 3.8, battery: 92, signal_strength: 85, latency: 18 },
            'HUM-101': { humidity: 48.5, battery: 87, signal_strength: 90, latency: 22 },
            'PLC-CONV-01': { signal: 'ConveyorSpeed', value: '0.0 m/s', latency: 2 },
            'BC-SCAN-01': { barcode: '', action_type: 'Idle', battery: 76, signal_strength: 72, latency: 25 }
        };
    }

    /**
     * Start the simulator loop
     */
    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.loop();
        if (window.Logger) {
            window.Logger.info('[DeviceSimulatorEngine] Simulator started.');
        }
    }

    /**
     * Stop the simulator loop
     */
    stop() {
        this.isRunning = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        if (window.Logger) {
            window.Logger.info('[DeviceSimulatorEngine] Simulator stopped.');
        }
    }

    /**
     * Core simulation step
     */
    loop() {
        if (!this.isRunning) return;

        this.tickCount++;
        this.updateSimulationValues();

        // Queue next tick (every 2 seconds, scaled by clock speed if available)
        const clockSpeed = (window.SimulationClock && window.SimulationClock.speed) || 1;
        const interval = Math.max(500, 2000 / clockSpeed);
        this.timer = setTimeout(() => this.loop(), interval);
    }

    /**
     * Generate new values and submit to TelemetryGateway
     */
    async updateSimulationValues() {
        // 1. Update TEMP-101 and TEMP-102 (Temperature drifts via sine wave + noise)
        const sineWave = Math.sin(this.tickCount * 0.05);
        
        // TEMP-101 temperature
        this.states['TEMP-101'].temperature = (4.0 + (sineWave * 1.5) + (Math.random() - 0.5) * 0.2) * this.tempMultiplier;
        this.states['TEMP-101'].battery = Math.max(1, this.states['TEMP-101'].battery - (Math.random() < 0.05 ? 1 : 0));
        await window.TelemetryGateway.submitTelemetry('TEMP-101', this.states['TEMP-101']);

        // TEMP-102 temperature
        this.states['TEMP-102'].temperature = (3.5 + (Math.cos(this.tickCount * 0.04) * 1.2) + (Math.random() - 0.5) * 0.2) * this.tempMultiplier;
        this.states['TEMP-102'].battery = Math.max(1, this.states['TEMP-102'].battery - (Math.random() < 0.04 ? 1 : 0));
        await window.TelemetryGateway.submitTelemetry('TEMP-102', this.states['TEMP-102']);

        // 2. Update HUM-101 (Humidity drifts)
        this.states['HUM-101'].humidity = 50.0 + Math.sin(this.tickCount * 0.02) * 5.0 + (Math.random() - 0.5) * 0.5;
        this.states['HUM-101'].battery = Math.max(1, this.states['HUM-101'].battery - (Math.random() < 0.03 ? 1 : 0));
        await window.TelemetryGateway.submitTelemetry('HUM-101', this.states['HUM-101']);

        // 3. PLC Conveyor state (runs periodically)
        const plcActive = (this.tickCount % 10 < 7); // Conveyor runs 7 ticks, stops 3 ticks
        this.states['PLC-CONV-01'].value = plcActive ? '1.5 m/s' : '0.0 m/s';
        this.states['PLC-CONV-01'].signal = plcActive ? 'ConveyorRunning' : 'ConveyorStopped';
        await window.TelemetryGateway.submitTelemetry('PLC-CONV-01', this.states['PLC-CONV-01']);

        // 4. RFID scans (periodically registers sweeps at gates)
        if (this.tickCount % 5 === 0) {
            const randomTagIdx = Math.floor(Math.random() * 5);
            const rfidData = {
                tag_id: `PALLET-00${1000 + randomTagIdx}`,
                event_type: Math.random() > 0.5 ? 'InboundScan' : 'Moved',
                location: 'Dock A1 Gate',
                battery: 100,
                signal_strength: 95,
                latency: 5
            };
            
            // Link to a random slot for automatic inventory sync
            const state = window.StateStore ? window.StateStore.getState() : null;
            if (state && state.inventory && state.inventory.length > 0) {
                // Pick a random inventory item
                const randomItem = state.inventory[Math.floor(Math.random() * state.inventory.length)];
                
                // Find empty slots
                const allEntities = window.LayoutEngine ? window.LayoutEngine.getEntities() : [];
                const slots = allEntities.filter(e => e.type === 'slot');
                const emptySlots = slots.filter(s => {
                    return !(state.inventory || []).some(il => il.entity_slot_id === s.id);
                });
                
                if (emptySlots.length > 0) {
                    const randomEmptySlot = emptySlots[Math.floor(Math.random() * emptySlots.length)];
                    rfidData.tag_id = randomItem.sku;
                    rfidData.slot_id = randomEmptySlot.id;
                    rfidData.inventory_id = randomItem.id;
                }
            }

            await window.TelemetryGateway.submitTelemetry('RFID-GATE-01', rfidData);
        }

        // Periodically verify Outbound gates
        if (this.tickCount % 8 === 0) {
            const rfidData = {
                tag_id: `PALLET-007788`,
                event_type: 'OutboundScan',
                location: 'Dock B1 Gate',
                battery: 100,
                signal_strength: 91,
                latency: 6
            };
            await window.TelemetryGateway.submitTelemetry('RFID-GATE-02', rfidData);
        }

        // Publish clock update to notify UI of new telemetry changes
        if (window.EventBus) {
            window.EventBus.publish('telemetry:tick', this.states);
        }
    }
}

window.DeviceSimulatorEngine = new DeviceSimulatorEngineClass();
