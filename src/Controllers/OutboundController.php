<?php
namespace App\Controllers;

use PDO;

class OutboundController {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
        $this->ensureTables();
    }

    private function ensureTables(): void {
        $this->pdo->exec("
            CREATE TABLE IF NOT EXISTS `outbound_waves` (
                `id` VARCHAR(50) PRIMARY KEY,
                `wave_number` VARCHAR(50) UNIQUE NOT NULL,
                `wave_type` VARCHAR(50) DEFAULT 'Standard',
                `priority` VARCHAR(20) DEFAULT 'Normal',
                `total_orders` INT DEFAULT 0,
                `total_items` INT DEFAULT 0,
                `status` VARCHAR(50) DEFAULT 'RELEASED',
                `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                `completed_at` DATETIME NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `outbound_orders` (
                `id` VARCHAR(50) PRIMARY KEY,
                `order_number` VARCHAR(50) UNIQUE NOT NULL,
                `wave_id` VARCHAR(50) NULL,
                `customer_name` VARCHAR(100) NOT NULL,
                `destination_city` VARCHAR(100) NOT NULL,
                `carrier` VARCHAR(100) NOT NULL,
                `priority` VARCHAR(20) DEFAULT 'Normal',
                `status` VARCHAR(50) DEFAULT 'PENDING',
                `assigned_dock` VARCHAR(50) NULL,
                `assigned_truck` VARCHAR(50) NULL,
                `total_weight_kg` DOUBLE DEFAULT 0.0,
                `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                `shipped_at` DATETIME NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `outbound_order_items` (
                `id` INT AUTO_INCREMENT PRIMARY KEY,
                `order_id` VARCHAR(50) NOT NULL,
                `sku` VARCHAR(50) NOT NULL,
                `ordered_qty` INT NOT NULL,
                `picked_qty` INT DEFAULT 0,
                `source_rack` VARCHAR(50) NULL,
                `source_slot` VARCHAR(50) NULL,
                `status` VARCHAR(50) DEFAULT 'PENDING'
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `picking_tasks` (
                `id` VARCHAR(50) PRIMARY KEY,
                `order_id` VARCHAR(50) NOT NULL,
                `sku` VARCHAR(50) NOT NULL,
                `quantity` INT NOT NULL,
                `source_rack` VARCHAR(50) NOT NULL,
                `assigned_picker` VARCHAR(50) DEFAULT 'AGV-01',
                `status` VARCHAR(50) DEFAULT 'ASSIGNED',
                `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                `completed_at` DATETIME NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `packing_stations` (
                `id` VARCHAR(50) PRIMARY KEY,
                `station_code` VARCHAR(50) UNIQUE NOT NULL,
                `conveyor_line` VARCHAR(50) DEFAULT 'Conveyor 301',
                `operator_name` VARCHAR(100) NOT NULL,
                `current_order_id` VARCHAR(50) NULL,
                `packages_packed_today` INT DEFAULT 0,
                `status` VARCHAR(50) DEFAULT 'Active'
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `outbound_shipments` (
                `id` VARCHAR(50) PRIMARY KEY,
                `shipment_code` VARCHAR(50) UNIQUE NOT NULL,
                `bol_number` VARCHAR(50) UNIQUE NOT NULL,
                `order_id` VARCHAR(50) NOT NULL,
                `carrier_name` VARCHAR(100) NOT NULL,
                `trailer_number` VARCHAR(50) NOT NULL,
                `dock_id` VARCHAR(50) NOT NULL,
                `total_pallets` INT DEFAULT 1,
                `total_cartons` INT DEFAULT 1,
                `total_weight` DOUBLE DEFAULT 0.0,
                `status` VARCHAR(50) DEFAULT 'MANIFESTED',
                `dispatched_at` DATETIME NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");
    }

    public function getOverview(): void {
        $stats = [
            'pending_orders' => (int)($this->pdo->query("SELECT COUNT(*) FROM outbound_orders WHERE status = 'PENDING'")->fetchColumn() ?: 0),
            'picking_orders' => (int)($this->pdo->query("SELECT COUNT(*) FROM outbound_orders WHERE status IN ('WAVE_ALLOCATED', 'PICKING')")->fetchColumn() ?: 0),
            'packed_orders'  => (int)($this->pdo->query("SELECT COUNT(*) FROM outbound_orders WHERE status = 'PACKED'")->fetchColumn() ?: 0),
            'staged_orders'  => (int)($this->pdo->query("SELECT COUNT(*) FROM outbound_orders WHERE status = 'STAGED'")->fetchColumn() ?: 0),
            'dispatched_today' => (int)($this->pdo->query("SELECT COUNT(*) FROM outbound_orders WHERE status = 'DISPATCHED'")->fetchColumn() ?: 0),
            'active_waves'   => (int)($this->pdo->query("SELECT COUNT(*) FROM outbound_waves WHERE status != 'COMPLETED'")->fetchColumn() ?: 0),
            'active_packers' => (int)($this->pdo->query("SELECT COUNT(*) FROM packing_stations WHERE status = 'Active'")->fetchColumn() ?: 0),
        ];

        // Seed if empty
        if ($stats['pending_orders'] === 0 && $stats['picking_orders'] === 0 && $stats['packed_orders'] === 0) {
            $this->seedInitialOutbound();
            $this->getOverview();
            return;
        }

        echo json_encode([
            'status' => 'success',
            'data' => $stats
        ]);
    }

    public function getOrders(): void {
        $stmt = $this->pdo->query("SELECT * FROM outbound_orders ORDER BY created_at DESC");
        $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($orders as &$ord) {
            $itemStmt = $this->pdo->prepare("SELECT * FROM outbound_order_items WHERE order_id = ?");
            $itemStmt->execute([$ord['id']]);
            $ord['items'] = $itemStmt->fetchAll(PDO::FETCH_ASSOC);
        }

        echo json_encode(['status' => 'success', 'data' => $orders]);
    }

    public function getWaves(): void {
        $stmt = $this->pdo->query("SELECT * FROM outbound_waves ORDER BY created_at DESC");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getPickingTasks(): void {
        $stmt = $this->pdo->query("
            SELECT p.*, o.order_number, o.customer_name 
            FROM picking_tasks p 
            JOIN outbound_orders o ON p.order_id = o.id 
            ORDER BY p.created_at DESC
        ");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getPackingStations(): void {
        $stmt = $this->pdo->query("SELECT * FROM packing_stations ORDER BY station_code ASC");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getShipments(): void {
        $stmt = $this->pdo->query("
            SELECT s.*, o.order_number, o.customer_name, o.destination_city 
            FROM outbound_shipments s 
            JOIN outbound_orders o ON s.order_id = o.id 
            ORDER BY s.bol_number DESC
        ");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function createOrder(): void {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input || empty($input['customer_name'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing order fields.']);
            return;
        }

        $id = 'ord-' . substr(uniqid(), 7);
        $orderNumber = 'ORD-' . rand(10000, 99999);
        $customer = $input['customer_name'];
        $city = $input['destination_city'] ?? 'Austin, TX';
        $carrier = $input['carrier'] ?? 'TransGlobal Freight';
        $priority = $input['priority'] ?? 'Normal';
        $assignedDock = $input['assigned_dock'] ?? 'DOCK-B1';
        $assignedTruck = $input['assigned_truck'] ?? 'TRK-404-APX';
        $totalWeight = (float)($input['total_weight_kg'] ?? 150.0);

        $stmt = $this->pdo->prepare("
            INSERT INTO outbound_orders (id, order_number, customer_name, destination_city, carrier, priority, status, assigned_dock, assigned_truck, total_weight_kg)
            VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
        ");
        $stmt->execute([$id, $orderNumber, $customer, $city, $carrier, $priority, $assignedDock, $assignedTruck, $totalWeight]);

        // Insert items
        if (!empty($input['items']) && is_array($input['items'])) {
            $itemStmt = $this->pdo->prepare("
                INSERT INTO outbound_order_items (order_id, sku, ordered_qty, source_rack, source_slot, status)
                VALUES (?, ?, ?, ?, ?, 'PENDING')
            ");
            foreach ($input['items'] as $item) {
                $sku = $item['sku'] ?? 'SKU-1001';
                $qty = (int)($item['ordered_qty'] ?? 10);
                $rack = $item['source_rack'] ?? 'RACK-101';
                $slot = $item['source_slot'] ?? 'SLOT-101-01';
                $itemStmt->execute([$id, $sku, $qty, $rack, $slot]);

                // Create picking task
                $pickId = 'pick-' . substr(uniqid(), 8);
                $this->pdo->prepare("
                    INSERT INTO picking_tasks (id, order_id, sku, quantity, source_rack, assigned_picker, status)
                    VALUES (?, ?, ?, ?, ?, 'AGV-01', 'ASSIGNED')
                ")->execute([$pickId, $id, $sku, $qty, $rack]);
            }
        }

        echo json_encode([
            'status' => 'success',
            'message' => "Outbound order {$orderNumber} successfully registered.",
            'order_id' => $id,
            'order_number' => $orderNumber
        ]);
    }

    public function advanceOrderStatus(string $orderId): void {
        $stmt = $this->pdo->prepare("SELECT * FROM outbound_orders WHERE id = ?");
        $stmt->execute([$orderId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Order not found']);
            return;
        }

        $nextStatusMap = [
            'PENDING' => 'PICKING',
            'WAVE_ALLOCATED' => 'PICKING',
            'PICKING' => 'PACKED',
            'PACKED' => 'STAGED',
            'STAGED' => 'DISPATCHED'
        ];

        $curr = $order['status'];
        $next = $nextStatusMap[$curr] ?? $curr;

        $update = $this->pdo->prepare("UPDATE outbound_orders SET status = ?, shipped_at = IF(? = 'DISPATCHED', NOW(), shipped_at) WHERE id = ?");
        $update->execute([$next, $next, $orderId]);

        // If next is PACKED or STAGED, ensure shipment BOL is ready
        if ($next === 'PACKED' || $next === 'STAGED') {
            $shpId = 'shp-' . substr(uniqid(), 8);
            $bol = 'BOL-' . rand(10000, 99999) . '-US';
            $this->pdo->prepare("
                INSERT IGNORE INTO outbound_shipments (id, shipment_code, bol_number, order_id, carrier_name, trailer_number, dock_id, total_pallets, total_cartons, total_weight, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, 2, 24, ?, 'MANIFESTED')
            ")->execute([$shpId, 'SHP-' . rand(1000, 9999), $bol, $orderId, $order['carrier'], $order['assigned_truck'] ?? 'TRK-404-APX', $order['assigned_dock'] ?? 'DOCK-B1', $order['total_weight_kg']]);
        }

        echo json_encode([
            'status' => 'success',
            'message' => "Order {$order['order_number']} moved from {$curr} to {$next}.",
            'new_status' => $next
        ]);
    }

    private function seedInitialOutbound(): void {
        $this->pdo->exec("
            INSERT IGNORE INTO outbound_waves (id, wave_number, wave_type, priority, total_orders, total_items, status) VALUES
            ('wave-001', 'WV-2026-0901', 'Batch Pick', 'Urgent', 4, 380, 'PICKING'),
            ('wave-002', 'WV-2026-0902', 'Zone Wave', 'Normal', 6, 520, 'RELEASED'),
            ('wave-003', 'WV-2026-0903', 'Direct Cross-Dock', 'High', 2, 140, 'PACKING');

            INSERT IGNORE INTO outbound_orders (id, order_number, wave_id, customer_name, destination_city, carrier, priority, status, assigned_dock, assigned_truck, total_weight_kg) VALUES
            ('ord-101', 'ORD-89401', 'wave-001', 'BestBuy Retail Hub #42', 'Dallas, TX', 'TransGlobal Freight', 'Urgent', 'PICKING', 'DOCK-B1', 'TRK-404-APX', 480.5),
            ('ord-102', 'ORD-89402', 'wave-001', 'Metro Electronics Supercenter', 'Houston, TX', 'BlueLine Carriers', 'Normal', 'PICKING', 'DOCK-B2', 'TRK-405-APX', 320.0),
            ('ord-103', 'ORD-89403', 'wave-003', 'PharmaCare Regional Depot', 'Austin, TX', 'Swiftline Logistics', 'High', 'PACKED', 'DOCK-B3', 'TRK-406-APX', 190.2),
            ('ord-104', 'ORD-89404', 'wave-002', 'OmniTech Solutions', 'San Antonio, TX', 'DHL Supply Chain', 'Normal', 'WAVE_ALLOCATED', 'DOCK-B1', 'TRK-404-APX', 650.0),
            ('ord-105', 'ORD-89405', 'wave-002', 'Apex Superstores West', 'Phoenix, AZ', 'FedEx Freight', 'Normal', 'STAGED', 'DOCK-B2', 'TRK-405-APX', 820.0);

            INSERT IGNORE INTO outbound_order_items (order_id, sku, ordered_qty, picked_qty, source_rack, source_slot, status) VALUES
            ('ord-101', 'SKU-1001', 50, 50, 'RACK-101', 'SLOT-101-01', 'PICKED'),
            ('ord-101', 'SKU-1004', 120, 80, 'RACK-104', 'SLOT-104-01', 'PICKING'),
            ('ord-102', 'SKU-1001', 40, 40, 'RACK-102', 'SLOT-102-02', 'PICKED'),
            ('ord-103', 'SKU-1003', 100, 100, 'RACK-103', 'SLOT-103-01', 'PACKED'),
            ('ord-104', 'SKU-1004', 200, 0, 'RACK-105', 'SLOT-105-01', 'PENDING'),
            ('ord-105', 'SKU-1002', 80, 80, 'RACK-106', 'SLOT-106-01', 'PACKED');

            INSERT IGNORE INTO picking_tasks (id, order_id, sku, quantity, source_rack, assigned_picker, status) VALUES
            ('pick-01', 'ord-101', 'SKU-1004', 40, 'RACK-104', 'AGV-01', 'IN_PROGRESS'),
            ('pick-02', 'ord-104', 'SKU-1004', 200, 'RACK-105', 'AGV-02', 'ASSIGNED'),
            ('pick-03', 'ord-101', 'SKU-1001', 50, 'RACK-101', 'AGV-03', 'COMPLETED');

            INSERT IGNORE INTO packing_stations (id, station_code, conveyor_line, operator_name, current_order_id, packages_packed_today, status) VALUES
            ('pk-01', 'PACK-STATION-01', 'Conveyor 301', 'Marcus Vance', 'ord-103', 142, 'Active'),
            ('pk-02', 'PACK-STATION-02', 'Conveyor 302', 'Elena Rostova', 'ord-105', 118, 'Active'),
            ('pk-03', 'PACK-STATION-03', 'Conveyor 301', 'Samir Patel', NULL, 85, 'Idle');

            INSERT IGNORE INTO outbound_shipments (id, shipment_code, bol_number, order_id, carrier_name, trailer_number, dock_id, total_pallets, total_cartons, total_weight, status) VALUES
            ('shp-01', 'SHP-2026-8801', 'BOL-99201-US', 'ord-103', 'Swiftline Logistics', 'TRK-406-APX', 'DOCK-B3', 2, 24, 190.2, 'MANIFESTED'),
            ('shp-02', 'SHP-2026-8802', 'BOL-99202-US', 'ord-105', 'FedEx Freight', 'TRK-405-APX', 'DOCK-B2', 4, 48, 820.0, 'LOADED');
        ");
    }
}
