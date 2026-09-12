<?php
namespace App\Presentation\Controllers;

use App\Application\Logistics\FleetApplicationService;
use App\Infrastructure\Database\Repositories\MySQLFleetRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Logistics & Fleet resources.
 */
class FleetController {
    private FleetApplicationService $service;

    public function __construct($pdoOrService) {
        if ($pdoOrService instanceof FleetApplicationService) {
            $this->service = $pdoOrService;
        } else if ($pdoOrService instanceof PDO) {
            $repo = new MySQLFleetRepository($pdoOrService);
            $this->service = new FleetApplicationService($repo);
        } else {
            throw new Exception("Invalid dependency passed to FleetController");
        }
    }

    public function listFleetVehicles(): void {
        try {
            $vehicles = $this->service->getFleetVehicles();
            $this->jsonResponse(['status' => 'success', 'data' => $vehicles]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listWarehouseWorkers(): void {
        try {
            $workers = $this->service->getWarehouseWorkers();
            $this->jsonResponse(['status' => 'success', 'data' => $workers]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listWarehouseTasks(): void {
        try {
            $tasks = $this->service->getWarehouseTasks();
            $this->jsonResponse(['status' => 'success', 'data' => $tasks]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listWarehouseMissions(): void {
        try {
            $missions = $this->service->getWarehouseMissions();
            $this->jsonResponse(['status' => 'success', 'data' => $missions]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listDockDoors(): void {
        try {
            $docks = $this->service->getDockDoors();
            $this->jsonResponse(['status' => 'success', 'data' => $docks]);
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
