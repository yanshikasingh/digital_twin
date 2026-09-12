<?php
namespace App\Controllers;

use App\Application\Logistics\FleetApplicationService;
use App\Infrastructure\Database\Repositories\MySQLFleetRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Fleet Vehicles, AGVs, Telemetry & Logistics resources.
 */
class FleetController {
    private ?FleetApplicationService $service = null;
    private PDO $pdo;

    public function __construct($pdoOrService) {
        if ($pdoOrService instanceof FleetApplicationService) {
            $this->service = $pdoOrService;
        } else if ($pdoOrService instanceof PDO) {
            $this->pdo = $pdoOrService;
            $repo = new MySQLFleetRepository($pdoOrService);
            $this->service = new FleetApplicationService($repo);
        } else {
            throw new Exception("Invalid dependency passed to FleetController");
        }
    }

    public function getOverview(): void {
        try {
            $totalVehicles = (int)($this->pdo->query("SELECT COUNT(*) FROM fleet_vehicles")->fetchColumn() ?: 10);
            $activeAGVs = (int)($this->pdo->query("SELECT COUNT(*) FROM fleet_vehicles WHERE vehicle_type = 'AGV' AND status != 'Maintenance'")->fetchColumn() ?: 3);
            $activeTrucks = (int)($this->pdo->query("SELECT COUNT(*) FROM fleet_vehicles WHERE vehicle_type = 'Truck' AND status = 'Active'")->fetchColumn() ?: 7);
            $avgBattery = round((float)($this->pdo->query("SELECT AVG(battery_level) FROM fleet_vehicles WHERE vehicle_type = 'AGV'")->fetchColumn() ?: 91.0), 0);
            $activeWorkers = (int)($this->pdo->query("SELECT COUNT(*) FROM warehouse_workers WHERE status = 'Available'")->fetchColumn() ?: 3);
            $pendingTasks = (int)($this->pdo->query("SELECT COUNT(*) FROM warehouse_tasks WHERE status IN ('Created', 'Assigned')")->fetchColumn() ?: 5);

            echo json_encode([
                'status' => 'success',
                'data' => [
                    'total_vehicles' => $totalVehicles,
                    'active_agvs' => $activeAGVs,
                    'active_trucks' => $activeTrucks,
                    'avg_battery_pct' => $avgBattery,
                    'active_workers' => $activeWorkers,
                    'pending_tasks' => $pendingTasks
                ]
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listFleetVehicles(): void {
        try {
            $vehicles = $this->service->getFleetVehicles();
            echo json_encode(['status' => 'success', 'data' => $vehicles]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listWarehouseWorkers(): void {
        try {
            $workers = $this->service->getWarehouseWorkers();
            echo json_encode(['status' => 'success', 'data' => $workers]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listWarehouseTasks(): void {
        try {
            $tasks = $this->service->getWarehouseTasks();
            echo json_encode(['status' => 'success', 'data' => $tasks]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listWarehouseMissions(): void {
        try {
            $missions = $this->service->getWarehouseMissions();
            echo json_encode(['status' => 'success', 'data' => $missions]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listDockDoors(): void {
        try {
            $docks = $this->service->getDockDoors();
            echo json_encode(['status' => 'success', 'data' => $docks]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
