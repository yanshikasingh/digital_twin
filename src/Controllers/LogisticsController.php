<?php
namespace App\Controllers;

use PDO;

class LogisticsController {
    private PDO $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
        $this->ensureTables();
    }

    private function ensureTables(): void {
        $this->pdo->exec("
            CREATE TABLE IF NOT EXISTS `carrier_directory` (
                `id` VARCHAR(50) PRIMARY KEY,
                `carrier_code` VARCHAR(50) UNIQUE NOT NULL,
                `carrier_name` VARCHAR(100) NOT NULL,
                `service_type` VARCHAR(50) DEFAULT 'Full Truckload',
                `contact_phone` VARCHAR(50) NOT NULL,
                `contact_email` VARCHAR(100) NOT NULL,
                `on_time_rate` DECIMAL(5,2) DEFAULT 95.0,
                `status` VARCHAR(50) DEFAULT 'Active'
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `logistics_shipments` (
                `id` VARCHAR(50) PRIMARY KEY,
                `tracking_number` VARCHAR(50) UNIQUE NOT NULL,
                `carrier_id` VARCHAR(50) NOT NULL,
                `type` VARCHAR(20) DEFAULT 'Outbound',
                `origin` VARCHAR(100) NOT NULL,
                `destination` VARCHAR(100) NOT NULL,
                `vehicle_plate` VARCHAR(50) NOT NULL,
                `driver_name` VARCHAR(100) NOT NULL,
                `driver_phone` VARCHAR(50) NULL,
                `status` VARCHAR(50) DEFAULT 'In Transit',
                `current_location` VARCHAR(100) NOT NULL,
                `eta` DATETIME NOT NULL,
                `freight_cost` DECIMAL(10,2) DEFAULT 0.00,
                `carbon_footprint_kg` DOUBLE DEFAULT 0.0
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

            CREATE TABLE IF NOT EXISTS `logistics_routes` (
                `id` VARCHAR(50) PRIMARY KEY,
                `route_code` VARCHAR(50) UNIQUE NOT NULL,
                `origin_hub` VARCHAR(100) NOT NULL,
                `destination_hub` VARCHAR(100) NOT NULL,
                `distance_km` DOUBLE DEFAULT 0.0,
                `estimated_hours` DOUBLE DEFAULT 0.0,
                `active_trucks` INT DEFAULT 0,
                `status` VARCHAR(50) DEFAULT 'Optimal'
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");
    }

    public function getOverview(): void {
        $stats = [
            'active_shipments' => (int)($this->pdo->query("SELECT COUNT(*) FROM logistics_shipments WHERE status IN ('In Transit', 'Out for Delivery')")->fetchColumn() ?: 0),
            'in_transit'       => (int)($this->pdo->query("SELECT COUNT(*) FROM logistics_shipments WHERE status = 'In Transit'")->fetchColumn() ?: 0),
            'delivered_today'  => (int)($this->pdo->query("SELECT COUNT(*) FROM logistics_shipments WHERE status = 'Delivered'")->fetchColumn() ?: 0),
            'delayed'          => (int)($this->pdo->query("SELECT COUNT(*) FROM logistics_shipments WHERE status = 'Delayed'")->fetchColumn() ?: 0),
            'partner_carriers' => (int)($this->pdo->query("SELECT COUNT(*) FROM carrier_directory WHERE status = 'Active'")->fetchColumn() ?: 0),
            'avg_on_time_pct'  => round((float)($this->pdo->query("SELECT AVG(on_time_rate) FROM carrier_directory")->fetchColumn() ?: 96.5), 1),
            'active_routes'    => (int)($this->pdo->query("SELECT COUNT(*) FROM logistics_routes")->fetchColumn() ?: 0),
        ];

        if ($stats['active_shipments'] === 0 && $stats['partner_carriers'] === 0) {
            $this->seedInitialLogistics();
            $this->getOverview();
            return;
        }

        echo json_encode(['status' => 'success', 'data' => $stats]);
    }

    public function getShipments(): void {
        $stmt = $this->pdo->query("
            SELECT s.*, c.carrier_name, c.service_type 
            FROM logistics_shipments s 
            LEFT JOIN carrier_directory c ON s.carrier_id = c.id 
            ORDER BY s.eta ASC
        ");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getCarriers(): void {
        $stmt = $this->pdo->query("SELECT * FROM carrier_directory ORDER BY on_time_rate DESC");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function getRoutes(): void {
        $stmt = $this->pdo->query("SELECT * FROM logistics_routes ORDER BY active_trucks DESC");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    public function createShipment(): void {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input || empty($input['destination'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing shipment details.']);
            return;
        }

        $id = 'lsh-' . substr(uniqid(), 7);
        $tracking = 'TRK-US-' . rand(10000, 99999);
        $carrierId = $input['carrier_id'] ?? 'car-01';
        $type = $input['type'] ?? 'Outbound';
        $origin = $input['origin'] ?? 'WH-APEX-01 (Austin)';
        $dest = $input['destination'];
        $plate = $input['vehicle_plate'] ?? ('TX-' . rand(100, 999) . '-APX');
        $driver = $input['driver_name'] ?? 'Assigned Logistics Driver';
        $phone = $input['driver_phone'] ?? '+1 512-555-0199';
        $location = $origin;
        $eta = !empty($input['eta']) ? $input['eta'] : date('Y-m-d H:i:s', strtotime('+4 hours'));
        $cost = (float)($input['freight_cost'] ?? 450.0);
        $carbon = (float)($input['carbon_footprint_kg'] ?? 85.0);

        $stmt = $this->pdo->prepare("
            INSERT INTO logistics_shipments (id, tracking_number, carrier_id, type, origin, destination, vehicle_plate, driver_name, driver_phone, status, current_location, eta, freight_cost, carbon_footprint_kg)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'In Transit', ?, ?, ?, ?)
        ");
        $stmt->execute([$id, $tracking, $carrierId, $type, $origin, $dest, $plate, $driver, $phone, $location, $eta, $cost, $carbon]);

        echo json_encode([
            'status' => 'success',
            'message' => "Shipment {$tracking} successfully dispatched.",
            'tracking_number' => $tracking,
            'id' => $id
        ]);
    }

    private function seedInitialLogistics(): void {
        $this->pdo->exec("
            INSERT IGNORE INTO carrier_directory (id, carrier_code, carrier_name, service_type, contact_phone, contact_email, on_time_rate, status) VALUES
            ('car-01', 'TGF', 'TransGlobal Freight', 'Full Truckload', '+1 (800) 555-0199', 'dispatch@transglobal.com', 97.5, 'Active'),
            ('car-02', 'BLC', 'BlueLine Carriers', 'LTL & Regional', '+1 (800) 555-0244', 'support@bluelinefreight.com', 94.8, 'Active'),
            ('car-03', 'SLL', 'Swiftline Logistics', 'Cold-Chain Express', '+1 (800) 555-0377', 'operations@swiftline.com', 99.1, 'Active'),
            ('car-04', 'DHL', 'DHL Supply Chain', 'Intermodal & Air', '+1 (800) 555-0411', 'enterprise@dhl.com', 98.2, 'Active'),
            ('car-05', 'FDX', 'FedEx Freight', 'Priority Ground', '+1 (800) 555-0588', 'logistics@fedex.com', 96.4, 'Active'),
            ('car-06', 'YRL', 'YellowRoad Lines', 'Heavy Haulage', '+1 (800) 555-0622', 'fleet@yellowroad.com', 92.0, 'Active');

            INSERT IGNORE INTO logistics_shipments (id, tracking_number, carrier_id, type, origin, destination, vehicle_plate, driver_name, driver_phone, status, current_location, eta, freight_cost, carbon_footprint_kg) VALUES
            ('lsh-01', 'TRK-US-89001', 'car-01', 'Outbound', 'WH-APEX-01 (Austin)', 'Dallas Hub', 'TX-784-KLP', 'David Miller', '+1 512-555-0101', 'In Transit', 'I-35 North Mile 142', DATE_ADD(NOW(), INTERVAL 3 HOUR), 650.00, 142.5),
            ('lsh-02', 'TRK-US-89002', 'car-03', 'Outbound', 'WH-APEX-01 (Austin)', 'Houston Medical Center', 'TX-992-MED', 'Sarah Jenkins', '+1 512-555-0102', 'In Transit', 'Hwy 71 East Mile 45', DATE_ADD(NOW(), INTERVAL 2 HOUR), 820.00, 110.0),
            ('lsh-03', 'TRK-US-89003', 'car-02', 'Inbound', 'Chicago Supplier Hub', 'WH-APEX-01 (Austin)', 'IL-441-TRK', 'Robert King', '+1 312-555-0189', 'In Transit', 'St. Louis Staging Yard', DATE_ADD(NOW(), INTERVAL 14 HOUR), 1450.00, 390.0),
            ('lsh-04', 'TRK-US-89004', 'car-05', 'Outbound', 'WH-APEX-01 (Austin)', 'San Antonio DC', 'TX-118-FDX', 'Carlos Alvarez', '+1 210-555-0177', 'Out for Delivery', 'San Antonio Metro Area', DATE_ADD(NOW(), INTERVAL 1 HOUR), 380.00, 68.0),
            ('lsh-05', 'TRK-US-89005', 'car-04', 'Inbound', 'Atlanta Distribution Hub', 'WH-APEX-01 (Austin)', 'GA-902-DHL', 'Michael Zhang', '+1 404-555-0155', 'Scheduled', 'Atlanta Freight Terminal', DATE_ADD(NOW(), INTERVAL 26 HOUR), 1800.00, 480.0);

            INSERT IGNORE INTO logistics_routes (id, route_code, origin_hub, destination_hub, distance_km, estimated_hours, active_trucks, status) VALUES
            ('rt-01', 'RT-ATX-DFW', 'Austin WH-APEX-01', 'Dallas-Fort Worth DC', 315.0, 3.5, 4, 'Optimal'),
            ('rt-02', 'RT-ATX-HOU', 'Austin WH-APEX-01', 'Houston Intermodal Hub', 265.0, 2.8, 3, 'Optimal'),
            ('rt-03', 'RT-ATX-SAT', 'Austin WH-APEX-01', 'San Antonio Cross-Dock', 128.0, 1.4, 2, 'Optimal'),
            ('rt-04', 'RT-ATX-PHX', 'Austin WH-APEX-01', 'Phoenix Regional Center', 1620.0, 15.2, 2, 'Congested');
        ");
    }
}
