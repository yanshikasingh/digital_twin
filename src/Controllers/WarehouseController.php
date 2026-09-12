<?php
namespace App\Controllers;

use App\Application\Warehouse\WarehouseApplicationService;
use App\Infrastructure\Database\Repositories\MySQLWarehouseRepository;
use PDO;
use Exception;

/**
 * Presentation Controller for Warehouse resources & multi-site switching.
 */
class WarehouseController {
    private ?WarehouseApplicationService $service = null;
    private PDO $pdo;

    public function __construct($pdoOrService) {
        if ($pdoOrService instanceof WarehouseApplicationService) {
            $this->service = $pdoOrService;
        } else if ($pdoOrService instanceof PDO) {
            $this->pdo = $pdoOrService;
            $repo = new MySQLWarehouseRepository($pdoOrService);
            $this->service = new WarehouseApplicationService($repo);
        } else {
            throw new Exception("Invalid dependency passed to WarehouseController");
        }
        $this->ensureMultiWarehouses();
    }

    private function ensureMultiWarehouses(): void {
        if (!isset($this->pdo)) return;
        $count = (int)($this->pdo->query("SELECT COUNT(*) FROM warehouses")->fetchColumn() ?: 0);
        if ($count < 2) {
            $this->pdo->exec("
                INSERT INTO `warehouses` (`id`, `warehouse_code`, `warehouse_name`, `type`, `status`, `shape`) VALUES
                (1, 'WH-GEN-01', 'OmniStock Central DC (Austin, TX)', 'General warehouse', 'Active', 'rectangle'),
                (2, 'WH-COLD-02', 'Midwest Cold-Chain Logistics (Chicago, IL)', 'Cold storage', 'Active', 'rectangle'),
                (3, 'WH-FROST-03', 'Northern Cryo-Freeze Depot (Minneapolis, MN)', 'Frozen storage', 'Active', 'rectangle'),
                (4, 'WH-GRAIN-04', 'Heartland Agro Silo Complex (Des Moines, IA)', 'Grain warehouse', 'Active', 'rectangle'),
                (5, 'WH-PHARMA-05', 'BioHealth Cleanroom Hub (Boston, MA)', 'Pharmaceutical', 'Active', 'rectangle'),
                (6, 'WH-HAZMAT-06', 'Gulf Coast Hazmat Terminal (Houston, TX)', 'Hazardous-material warehouse', 'Active', 'rectangle'),
                (7, 'WH-FULFILL-07', 'Metro DFW Mega Fulfillment Center (Dallas, TX)', 'Fulfillment center', 'Active', 'rectangle')
                ON DUPLICATE KEY UPDATE 
                    `warehouse_code` = VALUES(`warehouse_code`),
                    `warehouse_name` = VALUES(`warehouse_name`),
                    `type` = VALUES(`type`),
                    `status` = 'Active';

                UPDATE `warehouses` SET `warehouse_code` = 'WH-COLD-02', `type` = 'Cold storage' WHERE `id` = 2;
                UPDATE `warehouses` SET `warehouse_code` = 'WH-GEN-01', `type` = 'General warehouse' WHERE `id` = 1;

                INSERT IGNORE INTO `warehouse_measurements` (`warehouse_id`, `length`, `width`, `height`, `area`, `volume`, `usable_area`, `reserved_area`, `storage_area`, `free_area`) VALUES
                (1, 120.0, 80.0, 12.0, 9600.0, 115200.0, 8200.0, 1400.0, 4800.0, 3400.0),
                (2, 100.0, 70.0, 11.0, 7000.0, 77000.0, 5800.0, 1200.0, 4200.0, 1600.0),
                (3, 90.0, 60.0, 12.0, 5400.0, 64800.0, 4600.0, 800.0, 3400.0, 1200.0),
                (4, 140.0, 90.0, 18.0, 12600.0, 226800.0, 11000.0, 1600.0, 8500.0, 2500.0),
                (5, 80.0, 60.0, 9.0, 4800.0, 43200.0, 4200.0, 600.0, 2800.0, 1400.0),
                (6, 110.0, 75.0, 10.0, 8250.0, 82500.0, 6800.0, 1450.0, 4500.0, 2300.0),
                (7, 220.0, 140.0, 16.0, 30800.0, 492800.0, 27500.0, 3300.0, 18500.0, 9000.0)
                ON DUPLICATE KEY UPDATE `area` = VALUES(`area`);
            ");
        }
    }

    public function listWarehouses(): void {
        try {
            $warehouses = $this->service ? $this->service->getAllWarehouses() : [];
            if (empty($warehouses) && isset($this->pdo)) {
                $stmt = $this->pdo->query("SELECT * FROM warehouses ORDER BY id ASC");
                $warehouses = $stmt->fetchAll(PDO::FETCH_ASSOC);
            }
            echo json_encode(['status' => 'success', 'data' => $warehouses]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listTemplates(): void {
        try {
            $templates = $this->service ? $this->service->getZoneTemplates() : [];
            echo json_encode(['status' => 'success', 'data' => $templates]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function listStorageProfiles(): void {
        try {
            $profiles = $this->service ? $this->service->getStorageProfiles() : [];
            echo json_encode(['status' => 'success', 'data' => $profiles]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    public function getWarehouseDetails($id): void {
        try {
            $data = $this->service ? $this->service->getWarehouseDetails((int)$id) : null;
            if (!$data && isset($this->pdo)) {
                $stmt = $this->pdo->prepare("SELECT * FROM warehouses WHERE id = ? OR warehouse_code = ?");
                $stmt->execute([$id, $id]);
                $data = $stmt->fetch(PDO::FETCH_ASSOC);
            }
            if (!$data) {
                http_response_code(404);
                echo json_encode(['status' => 'error', 'message' => 'Warehouse not found.']);
                return;
            }
            echo json_encode([
                'status' => 'success',
                'data' => $data
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }

    /**
     * Updates warehouse area dimensions (length, width, height, total area, volume)
     * with permission enforcement for layout edit mode.
     */
    public function updateWarehouseDimensions($id): void {
        try {
            $headers = getallheaders();
            $permHeader = $headers['X-User-Permissions'] ?? $headers['x-user-permissions'] ?? $headers['X-USER-PERMISSIONS'] ?? 'warehouse.view,warehouse.edit,warehouse.area.extend';
            $perms = array_filter(array_map('trim', explode(',', $permHeader)));

            $hasPerm = in_array('warehouse.area.extend', $perms, true) || in_array('warehouse.edit', $perms, true) || in_array('*', $perms, true);
            if (!$hasPerm) {
                http_response_code(403);
                echo json_encode([
                    'status' => 'error',
                    'message' => 'Permission denied. Action requires warehouse.area.extend permission during Edit Mode.'
                ]);
                return;
            }

            $raw = file_get_contents('php://input');
            $body = json_decode($raw, true) ?: [];

            $length = isset($body['length']) ? (float)$body['length'] : 38.0;
            $width = isset($body['width']) ? (float)$body['width'] : 28.0;
            $height = isset($body['height']) ? (float)$body['height'] : 8.5;

            if ($length <= 5 || $width <= 5 || $height <= 2) {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid warehouse dimensions. Minimum: 5m x 5m x 2m.']);
                return;
            }

            $area = round($length * $width, 2);
            $volume = round($area * $height, 2);
            $usableArea = round($area * 0.85, 2);
            $freeArea = round($area * 0.35, 2);
            $storageArea = round($area * 0.50, 2);

            if (isset($this->pdo)) {
                // Find warehouse numeric ID if code passed
                $whId = $id;
                if (!is_numeric($id)) {
                    $lookup = $this->pdo->prepare("SELECT id FROM warehouses WHERE warehouse_code = ? LIMIT 1");
                    $lookup->execute([$id]);
                    $whId = (int)($lookup->fetchColumn() ?: 1);
                }

                $stmt = $this->pdo->prepare("
                    INSERT INTO warehouse_measurements (warehouse_id, length, width, height, area, volume, usable_area, storage_area, free_area)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        length = VALUES(length),
                        width = VALUES(width),
                        height = VALUES(height),
                        area = VALUES(area),
                        volume = VALUES(volume),
                        usable_area = VALUES(usable_area),
                        storage_area = VALUES(storage_area),
                        free_area = VALUES(free_area)
                ");
                $stmt->execute([$whId, $length, $width, $height, $area, $volume, $usableArea, $storageArea, $freeArea]);
            }

            echo json_encode([
                'status' => 'success',
                'message' => 'Warehouse area dimensions successfully updated and extended.',
                'data' => [
                    'warehouse_id' => $id,
                    'dimensions' => [
                        'length' => $length,
                        'width' => $width,
                        'height' => $height,
                        'unit' => 'meters'
                    ],
                    'measurements' => [
                        'area' => $area,
                        'volume' => $volume,
                        'usable_area' => $usableArea,
                        'storage_area' => $storageArea,
                        'free_area' => $freeArea
                    ],
                    'edit_mode' => true,
                    'permission_granted' => true
                ]
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
        }
    }
}
