<?php
namespace App\Domain\Simulation\Engine;

use App\Domain\DigitalTwin\State\TwinState;
use App\Domain\Simulation\Scenarios\Scenario;
use App\Domain\Simulation\Events\SimulationEvent;

/**
 * Pure Simulation Engine.
 * Operates exclusively on cloned TwinState instances in-memory to guarantee
 * zero database mutations during predictive scenario execution.
 */
class SimulationEngine {
    public function executeScenario(Scenario $scenario, TwinState $initialState): array {
        // Deep clone state to guarantee total isolation from live operational state
        $simulatedState = $initialState->clone();
        $params = $scenario->getParameters();
        $duration = $scenario->getDurationSteps();

        $simulationEvents = [];
        $bottleneckCount = 0;
        $totalDelaySeconds = 0.0;

        // Check parameter disruptions
        $disabledRacks = $params['disabled_racks'] ?? [];
        foreach ($disabledRacks as $rackId) {
            $rack = $simulatedState->getRackTwin((int)$rackId);
            if ($rack) {
                $simulationEvents[] = new SimulationEvent(
                    1,
                    'disruption',
                    "Rack R-{$rackId} marked unavailable for picking/putaway.",
                    ['rack_id' => $rackId]
                );
            }
        }

        // Run tick simulation steps
        for ($step = 1; $step <= $duration; $step++) {
            // Check vehicle bottlenecks
            foreach ($simulatedState->getAllVehicleTwins() as $vehicle) {
                if ($vehicle->getBatteryPct() < 15.0) {
                    $simulationEvents[] = new SimulationEvent(
                        $step,
                        'low_battery',
                        "Vehicle {$vehicle->getVehicleCode()} forced into emergency charging mode.",
                        ['vehicle_id' => $vehicle->getVehicleId()]
                    );
                    $bottleneckCount++;
                    $totalDelaySeconds += 45.0;
                }
            }
        }

        return [
            'scenario' => $scenario->toArray(),
            'initial_timestamp' => $initialState->getTimestamp(),
            'simulated_steps' => $duration,
            'metrics' => [
                'total_disruptions' => count($disabledRacks),
                'bottleneck_events' => $bottleneckCount,
                'predicted_delay_sec' => $totalDelaySeconds,
                'simulated_throughput_pct' => max(0.0, 100.0 - ($bottleneckCount * 5.0))
            ],
            'events' => array_map(fn(SimulationEvent $e) => $e->toArray(), $simulationEvents)
        ];
    }
}
