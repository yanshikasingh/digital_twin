<?php
namespace App\Application\Simulation;

use App\Domain\Simulation\Engine\SimulationEngine;
use App\Domain\Simulation\Scenarios\Scenario;
use App\Application\DigitalTwin\TwinApplicationService;

/**
 * Application Service for What-If Simulation scenario execution.
 */
class SimulationApplicationService {
    private SimulationEngine $engine;
    private TwinApplicationService $twinAppService;

    public function __construct(
        SimulationEngine $engine,
        TwinApplicationService $twinAppService
    ) {
        $this->engine = $engine;
        $this->twinAppService = $twinAppService;
    }

    public function runScenario(
        string $scenarioId,
        string $name,
        array $parameters = [],
        int $durationSteps = 60
    ): array {
        $scenario = new Scenario($scenarioId, $name, '', $parameters, $durationSteps);
        $liveTwinState = $this->twinAppService->getLiveState();

        return $this->engine->executeScenario($scenario, $liveTwinState);
    }
}
