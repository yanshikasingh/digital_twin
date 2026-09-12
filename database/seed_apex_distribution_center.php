<?php
/**
 * database/seed_apex_distribution_center.php
 * Seeds real warehouse telemetry data into omnistock_twin MySQL database
 * for OmniStock Apex Distribution Center (WH-01).
 */

$pdo = require_once __DIR__ . '/../config/db.php';

echo "[OmniStock Seeder] Seeding real data for OmniStock Apex Distribution Center (WH-01)...\n";

try {
    // 1. Ensure Table Schemas Exist
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `warehouses` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `warehouse_code` VARCHAR(50) UNIQUE NOT NULL,
            `warehouse_name` VARCHAR(100) NOT NULL,
            `type` VARCHAR(50) NOT NULL,
            `status` VARCHAR(50) NOT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `racks` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `warehouse_id` INT DEFAULT 1,
            `rack_code` VARCHAR(50) UNIQUE NOT NULL,
            `zone_name` VARCHAR(50) NOT NULL,
            `occupancy_pct` INT NOT NULL,
            `pallet_count` INT NOT NULL,
            `max_capacity` INT NOT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `products` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `sku` VARCHAR(50) UNIQUE NOT NULL,
            `name` VARCHAR(100) NOT NULL,
            `category` VARCHAR(50) NOT NULL,
            `quantity` INT NOT NULL,
            `reorder_point` INT NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `fleet_vehicles` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `vehicle_code` VARCHAR(50) UNIQUE NOT NULL,
            `name` VARCHAR(100) NOT NULL,
            `status` VARCHAR(50) NOT NULL,
            `battery_pct` FLOAT NOT NULL,
            `speed` FLOAT DEFAULT 1.2
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `warehouse_workers` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `employee_id` VARCHAR(50) UNIQUE NOT NULL,
            `name` VARCHAR(100) NOT NULL,
            `role` VARCHAR(50) NOT NULL,
            `status` VARCHAR(50) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `dock_doors` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `dock_code` VARCHAR(50) UNIQUE NOT NULL,
            `name` VARCHAR(100) NOT NULL,
            `status` VARCHAR(50) NOT NULL,
            `assigned_truck` VARCHAR(100) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 2. Seed Warehouse Main Facility Record
    $pdo->exec("
        INSERT INTO `warehouses` (`id`, `warehouse_code`, `warehouse_name`, `type`, `status`)
        VALUES (1, 'WH-APEX-01', 'OmniStock Apex Distribution Center (WH-01)', 'Fulfillment Center', 'Active')
        ON DUPLICATE KEY UPDATE `warehouse_name` = 'OmniStock Apex Distribution Center (WH-01)', `status` = 'Active';
    ");

    // 3. Seed 12 Industrial Racks (Zone A, Zone B, Cold Storage, Bulk Storage)
    $racks = [
        ['RACK-101', 'High-Bay (Zone A)', 67, 8, 12],
        ['RACK-102', 'High-Bay (Zone A)', 67, 8, 12],
        ['RACK-103', 'High-Bay (Zone A)', 67, 8, 12],
        ['RACK-104', 'Picking (Zone B)', 50, 6, 12],
        ['RACK-105', 'Picking (Zone B)', 50, 6, 12],
        ['RACK-106', 'Picking (Zone B)', 50, 6, 12],
        ['RACK-107', 'Cold Storage', 50, 6, 12],
        ['RACK-108', 'Cold Storage', 50, 6, 12],
        ['RACK-109', 'Cold Storage', 50, 6, 12],
        ['RACK-110', 'Bulk Storage', 33, 4, 12],
        ['RACK-111', 'Bulk Storage', 33, 4, 12],
        ['RACK-112', 'Bulk Storage', 33, 4, 12]
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `racks` (`rack_code`, `zone_name`, `occupancy_pct`, `pallet_count`, `max_capacity`)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `zone_name` = VALUES(`zone_name`), `occupancy_pct` = VALUES(`occupancy_pct`), `pallet_count` = VALUES(`pallet_count`);
    ");
    foreach ($racks as $r) {
        $stmt->execute($r);
    }

    // 4. Seed Real Products & SKUs
    $products = [
        ['SKU-204', 'Kraft Industrial Cartons 40x40', 'Packaging', 23, 25],
        ['SKU-108', 'Structural Steel Deck Grates', 'Racking', 15, 20],
        ['SKU-312', 'Conveyor Motor Belts 300', 'Spare Parts', 8, 10],
        ['SKU-501', 'Heavy Duty Pallet Wrap Rolls', 'Supplies', 450, 50],
        ['SKU-602', 'Barcode Scanner Assemblies', 'Electronics', 120, 15],
        ['SKU-708', 'Polyolefin Shrink Film Reels', 'Packaging', 310, 40]
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `products` (`sku`, `name`, `category`, `quantity`, `reorder_point`)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `quantity` = VALUES(`quantity`);
    ");
    foreach ($products as $p) {
        $stmt->execute($p);
    }

    // 5. Seed Real AGV Vehicles
    $vehicles = [
        ['AGV-01', 'Autonomous Heavy Forklift 01', 'Moving', 88.0, 1.4],
        ['AGV-02', 'Autonomous High Stacker 02', 'Idle', 94.0, 0.0],
        ['AGV-03', 'Autonomous Transport AGV 03', 'Moving', 91.0, 1.2]
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `fleet_vehicles` (`vehicle_code`, `name`, `status`, `battery_pct`, `speed`)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `status` = VALUES(`status`), `battery_pct` = VALUES(`battery_pct`);
    ");
    foreach ($vehicles as $v) {
        $stmt->execute($v);
    }

    // 6. Seed Real Workers
    $workers = [
        ['EMP-101', 'Alex Vance', 'Shift Manager', 'Active'],
        ['EMP-102', 'Maria Santos', 'Inventory Specialist', 'Active'],
        ['EMP-103', 'David Kim', 'Yard & Dock Supervisor', 'Active']
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `warehouse_workers` (`employee_id`, `name`, `role`, `status`)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `role` = VALUES(`role`);
    ");
    foreach ($workers as $w) {
        $stmt->execute($w);
    }

    // 7. Seed Real Dock Doors & Fleet Trucks
    $docks = [
        ['DOCK-01', 'Sectional Dock Door 1', 'Occupied', 'Freightliner Cascadia #TRK-101'],
        ['DOCK-02', 'Sectional Dock Door 2', 'Occupied', 'Volvo VNL 860 #TRK-102'],
        ['DOCK-03', 'Sectional Dock Door 3', 'Occupied', 'Kenworth T680 #TRK-103'],
        ['DOCK-04', 'Yard Staging Area 4', 'Staged', 'Peterbilt 579 #TRK-104']
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `dock_doors` (`dock_code`, `name`, `status`, `assigned_truck`)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `status` = VALUES(`status`), `assigned_truck` = VALUES(`assigned_truck`);
    ");
    foreach ($docks as $d) {
        $stmt->execute($d);
    }

    echo "[OmniStock Seeder] SUCCESS: Database omnistock_twin seeded cleanly for OmniStock Apex Distribution Center (WH-01)!\n";

} catch (\Exception $e) {
    echo "[OmniStock Seeder] Error seeding database: " . $e->getMessage() . "\n";
}
