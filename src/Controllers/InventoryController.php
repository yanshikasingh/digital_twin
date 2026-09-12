<?php
namespace App\Controllers;

use App\Application\Inventory\InventoryApplicationService;
use App\Infrastructure\Database\Repositories\MySQLInventoryRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Inventory resources.
 * Thin HTTP adapter mapping requests to InventoryApplicationService.
 */
class InventoryController {
    private InventoryApplicationService $service;

    public function __construct($pdoOrService) {
        if ($pdoOrService instanceof InventoryApplicationService) {
            $this->service = $pdoOrService;
        } else if ($pdoOrService instanceof PDO) {
            $repo = new MySQLInventoryRepository($pdoOrService);
            $this->service = new InventoryApplicationService($repo);
        } else {
            throw new Exception("Invalid dependency passed to InventoryController");
        }
    }

    public function listProducts(): void {
        try {
            $products = $this->service->getAllProducts();
            echo json_encode(['status' => 'success', 'data' => $products]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listProductProfiles(): void {
        try {
            $profiles = $this->service->getProductProfiles();
            echo json_encode(['status' => 'success', 'data' => $profiles]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listInventoryLocations(): void {
        try {
            $locations = $this->service->getInventoryLocations();
            echo json_encode(['status' => 'success', 'data' => $locations]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listInventoryMovements(): void {
        try {
            $movements = $this->service->getInventoryMovements();
            echo json_encode(['status' => 'success', 'data' => $movements]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getInventoryStatistics(): void {
        try {
            $stats = $this->service->getInventoryStatistics();
            echo json_encode(['status' => 'success', 'data' => $stats]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getInventoryOverview(): void {
        try {
            $data = $this->service->getInventoryOverview();
            echo json_encode(['status' => 'success', 'data' => $data]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getStockLevels(): void {
        try {
            $data = $this->service->getStockLevels($_GET);
            echo json_encode(['status' => 'success', 'data' => $data]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listInventoryBatches(): void {
        try {
            $data = $this->service->getInventoryBatches();
            echo json_encode(['status' => 'success', 'data' => $data]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listReorderNeeds(): void {
        try {
            $data = $this->service->getReorderNeeds();
            echo json_encode(['status' => 'success', 'data' => $data]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
