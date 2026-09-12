<?php
namespace App\Controllers;

use App\Application\Warehouse\WarehouseFacilityApplicationService;
use App\Infrastructure\Database\Repositories\MySQLWarehouseFacilityRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Warehouse Facility resources.
 * Thin HTTP adapter mapping requests to WarehouseFacilityApplicationService.
 */
class WarehouseFacilityController {
    private WarehouseFacilityApplicationService $service;

    public function __construct($pdoOrService) {
        if ($pdoOrService instanceof WarehouseFacilityApplicationService) {
            $this->service = $pdoOrService;
        } else if ($pdoOrService instanceof PDO) {
            $repo = new MySQLWarehouseFacilityRepository($pdoOrService);
            $this->service = new WarehouseFacilityApplicationService($repo);
        } else {
            throw new Exception("Invalid dependency passed to WarehouseFacilityController");
        }
    }

    public function getWarehouseOverview(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseOverview()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseZones(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseZones()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseRacks(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseRacks()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseLocations(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseLocations($_GET)]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseDocks(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseDocks()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseEquipment(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseEquipment()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseStaff(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseStaff()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseAnalytics(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseAnalytics()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseOperations(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseOperations()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseMaintenance(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseMaintenance()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseDocuments(): void {
        try {
            echo json_encode(['status' => 'success', 'data' => $this->service->getWarehouseDocuments()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
