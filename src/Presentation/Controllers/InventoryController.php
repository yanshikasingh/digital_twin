<?php
namespace App\Presentation\Controllers;

use App\Application\Inventory\InventoryApplicationService;
use App\Infrastructure\Database\Repositories\MySQLInventoryRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Inventory domain resources.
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
            $this->jsonResponse(['status' => 'success', 'data' => $products]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listProductProfiles(): void {
        try {
            $profiles = $this->service->getProductProfiles();
            $this->jsonResponse(['status' => 'success', 'data' => $profiles]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listInventoryLocations(): void {
        try {
            $locations = $this->service->getInventoryLocations();
            $this->jsonResponse(['status' => 'success', 'data' => $locations]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listInventoryMovements(): void {
        try {
            $movements = $this->service->getInventoryMovements();
            $this->jsonResponse(['status' => 'success', 'data' => $movements]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function getInventoryStatistics(): void {
        try {
            $stats = $this->service->getInventoryStatistics();
            $this->jsonResponse(['status' => 'success', 'data' => $stats]);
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
