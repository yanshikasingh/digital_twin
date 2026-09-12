<?php
namespace App\Infrastructure\Database\Repositories;

use PDO;

/**
 * Infrastructure MySQL Repository for Warehouse data access.
 * Encapsulates all direct PDO queries for warehouses, measurements, and spatial entities.
 */
class MySQLWarehouseRepository {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    public function ensureRealWarehouses(): void {
        try {
            // Remove legacy test seeds
            $this->pdo->exec("DELETE FROM warehouses WHERE warehouse_code LIKE 'WH-SEEDED-%'");

            // Insert 7 authentic warehouse types matching industrial classifications
            $this->pdo->exec("
                INSERT INTO `warehouses` (`id`, `warehouse_code`, `warehouse_name`, `type`, `status`) VALUES
                (1, 'WH-GEN-01', 'OmniStock Central DC (Austin, TX)', 'General warehouse', 'Active'),
                (2, 'WH-COLD-02', 'Midwest Cold-Chain Logistics (Chicago, IL)', 'Cold storage', 'Active'),
                (3, 'WH-FROST-03', 'Northern Cryo-Freeze Depot (Minneapolis, MN)', 'Frozen storage', 'Active'),
                (4, 'WH-GRAIN-04', 'Heartland Agro Silo Complex (Des Moines, IA)', 'Grain warehouse', 'Active'),
                (5, 'WH-PHARMA-05', 'BioHealth Cleanroom Hub (Boston, MA)', 'Pharmaceutical', 'Active'),
                (6, 'WH-HAZMAT-06', 'Gulf Coast Hazmat Terminal (Houston, TX)', 'Hazardous-material warehouse', 'Active'),
                (7, 'WH-FULFILL-07', 'Metro DFW Mega Fulfillment Center (Dallas, TX)', 'Fulfillment center', 'Active')
                ON DUPLICATE KEY UPDATE 
                    `warehouse_code` = VALUES(`warehouse_code`),
                    `warehouse_name` = VALUES(`warehouse_name`),
                    `type` = VALUES(`type`),
                    `status` = 'Active';

                UPDATE `warehouses` SET `warehouse_code` = 'WH-COLD-02', `warehouse_name` = 'Midwest Cold-Chain Logistics (Chicago, IL)', `type` = 'Cold storage' WHERE `id` = 2;
                UPDATE `warehouses` SET `warehouse_code` = 'WH-GEN-01', `warehouse_name` = 'OmniStock Central DC (Austin, TX)', `type` = 'General warehouse' WHERE `id` = 1;

                INSERT IGNORE INTO `warehouse_measurements` (`warehouse_id`, `length`, `width`, `height`, `area`, `volume`, `usable_area`, `reserved_area`, `storage_area`, `free_area`) VALUES
                (1, 120.0, 80.0, 10.0, 9600.0, 96000.0, 8200.0, 1400.0, 5200.0, 3000.0),
                (2, 100.0, 70.0, 11.0, 7000.0, 77000.0, 5800.0, 1200.0, 4200.0, 1600.0),
                (3, 90.0, 60.0, 12.0, 5400.0, 64800.0, 4600.0, 800.0, 3400.0, 1200.0),
                (4, 140.0, 90.0, 18.0, 12600.0, 226800.0, 11000.0, 1600.0, 8500.0, 2500.0),
                (5, 80.0, 60.0, 9.0, 4800.0, 43200.0, 4200.0, 600.0, 2800.0, 1400.0),
                (6, 110.0, 75.0, 10.0, 8250.0, 82500.0, 6800.0, 1450.0, 4500.0, 2300.0),
                (7, 220.0, 140.0, 16.0, 30800.0, 492800.0, 27500.0, 3300.0, 18500.0, 9000.0)
                ON DUPLICATE KEY UPDATE `area` = VALUES(`area`);
            ");
        } catch (\Exception $e) {}
    }

    public function findAllWarehouses(): array {
        $this->ensureRealWarehouses();
        $stmt = $this->pdo->query("
            SELECT w.*, m.length, m.width, m.height, m.area, m.volume 
            FROM warehouses w
            LEFT JOIN warehouse_measurements m ON w.id = m.warehouse_id
            WHERE w.warehouse_code NOT LIKE 'WH-SEEDED-%'
            ORDER BY w.id ASC
        ");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findTemplates(): array {
        $stmt = $this->pdo->query("SELECT * FROM zone_templates ORDER BY id ASC");
        $templates = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($templates as &$tpl) {
            if (isset($tpl['layout_json']) && is_string($tpl['layout_json'])) {
                $tpl['layout_json'] = json_decode($tpl['layout_json'], true);
            }
        }
        return $templates;
    }

    public function findStorageProfiles(): array {
        $stmt = $this->pdo->query("SELECT * FROM storage_profiles ORDER BY name ASC");
        return $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    }

    public function findWarehouseDetails(int $id): ?array {
        $stmt = $this->pdo->prepare("SELECT * FROM warehouses WHERE id = ?");
        $stmt->execute([$id]);
        $warehouse = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$warehouse) {
            return null;
        }

        // Settings
        $stmt = $this->pdo->prepare("SELECT * FROM warehouse_settings WHERE warehouse_id = ?");
        $stmt->execute([$id]);
        $settings = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

        // Measurements
        $stmt = $this->pdo->prepare("SELECT * FROM warehouse_measurements WHERE warehouse_id = ?");
        $stmt->execute([$id]);
        $measurements = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

        // Spatial Node Entity Tree Graph
        $stmt = $this->pdo->prepare("
            SELECT e.id, e.entity_type, e.parent_id,
                   t.x, t.y, t.z, t.rotation_x, t.rotation_y, t.rotation_z, t.scale_x, t.scale_y, t.scale_z,
                   g.length, g.width, g.height, g.shape, g.points_json,
                   r.material, r.layer, r.visible, r.color,
                   m.name, m.description, m.tags
            FROM warehouse_entities e
            LEFT JOIN entity_transform t ON e.id = t.entity_id
            LEFT JOIN entity_geometry g ON e.id = g.entity_id
            LEFT JOIN entity_render r ON e.id = r.entity_id
            LEFT JOIN entity_metadata m ON e.id = m.entity_id
            WHERE e.warehouse_id = ?
        ");
        $stmt->execute([$id]);
        $entitiesRaw = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $entities = [];
        foreach ($entitiesRaw as $row) {
            $entities[] = [
                'id' => (int)$row['id'],
                'entity_type' => $row['entity_type'],
                'parent_id' => $row['parent_id'] !== null ? (int)$row['parent_id'] : null,
                'transform' => [
                    'x' => (float)$row['x'], 'y' => (float)$row['y'], 'z' => (float)$row['z'],
                    'rotation' => ['x' => (float)$row['rotation_x'], 'y' => (float)$row['rotation_y'], 'z' => (float)$row['rotation_z']],
                    'scale' => ['x' => (float)$row['scale_x'], 'y' => (float)$row['scale_y'], 'z' => (float)$row['scale_z']]
                ],
                'geometry' => [
                    'length' => (float)$row['length'], 'width' => (float)$row['width'], 'height' => (float)$row['height'],
                    'shape' => $row['shape'],
                    'points' => !empty($row['points_json']) ? json_decode($row['points_json'], true) : null
                ],
                'render' => [
                    'material' => $row['material'], 'layer' => $row['layer'],
                    'visible' => (bool)$row['visible'], 'color' => $row['color']
                ],
                'metadata' => [
                    'name' => $row['name'], 'description' => $row['description'],
                    'tags' => !empty($row['tags']) ? explode(',', $row['tags']) : []
                ]
            ];
        }

        return [
            'warehouse' => $warehouse,
            'settings' => $settings,
            'measurements' => $measurements,
            'entities' => $entities
        ];
    }
}
