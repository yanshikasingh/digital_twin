<?php
namespace App\Presentation\Controllers;

use App\Application\Warehouse\WarehouseApplicationService;
use App\Infrastructure\Database\Repositories\MySQLWarehouseRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Warehouse domain resources.
 * Receives HTTP requests, delegates to WarehouseApplicationService, and formats JSON responses.
 */
class WarehouseController {
    private WarehouseApplicationService $service;

    public function __construct($pdoOrService) {
        if ($pdoOrService instanceof WarehouseApplicationService) {
            $this->service = $pdoOrService;
        } else if ($pdoOrService instanceof PDO) {
            $repo = new MySQLWarehouseRepository($pdoOrService);
            $this->service = new WarehouseApplicationService($repo);
        } else {
            throw new Exception("Invalid dependency passed to WarehouseController");
        }
    }

    public function listWarehouses(): void {
        try {
            $warehouses = $this->service->getAllWarehouses();
            $this->jsonResponse(['status' => 'success', 'data' => $warehouses]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listTemplates(): void {
        try {
            $templates = $this->service->getZoneTemplates();
            $this->jsonResponse(['status' => 'success', 'data' => $templates]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function listStorageProfiles(): void {
        try {
            $profiles = $this->service->getStorageProfiles();
            $this->jsonResponse(['status' => 'success', 'data' => $profiles]);
        } catch (Exception $e) {
            $this->jsonResponse(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function getWarehouseDetails($id): void {
        try {
            $data = $this->service->getWarehouseDetails((int)$id);
            if (!$data) {
                $this->jsonResponse(['status' => 'error', 'message' => 'Warehouse not found.'], 404);
                return;
            }
            $this->jsonResponse(['status' => 'success', 'data' => $data]);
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
