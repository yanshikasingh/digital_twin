<?php
namespace App\Presentation\Controllers;

use App\Application\Simulation\SimulationApplicationService;
use Exception;

/**
 * Presentation Controller for Simulation scenario execution endpoints.
 */
class SimulationController {
    private SimulationApplicationService $service;

    public function __construct(SimulationApplicationService $service) {
        $this->service = $service;
    }

    public function runSimulation(): void {
        try {
            $input = json_decode(file_get_contents('php://input'), true) ?: [];
            $scenarioId = $input['scenario_id'] ?? 'default_scenario';
            $name = $input['name'] ?? 'What-If Simulation';
            $parameters = $input['parameters'] ?? [];
            $duration = (int)($input['duration_steps'] ?? 60);

            $result = $this->service->runScenario($scenarioId, $name, $parameters, $duration);

            $this->jsonResponse(['status' => 'success', 'data' => $result]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    private function jsonResponse(array $data, int $statusCode = 200): void {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode($data);
    }
}
