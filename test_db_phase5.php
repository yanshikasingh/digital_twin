<?php
/**
 * test_db_phase5.php
 *
 * Diagnostic script that migrates Phase 5 WES Fleet & Operations schemas, seeds sample vehicles, workers, appointments, and charging slots.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Phase 5 WES Fleet Database Diagnostics ===\n\n";

try {
    // 1. Establish connection
    $dsnNoDb = "mysql:host=$host;charset=$charset";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];
    $pdo = new PDO($dsnNoDb, $user, $pass, $options);
    echo "✔ Connection to MySQL server succeeded.\n";

    // 2. Run CREATE DATABASE
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    echo "✔ Database '$db' validated / created successfully.\n";

    // 3. Connect to database
    $pdo->exec("USE `$db`");
    echo "✔ Selected database '$db'.\n";

    // Retrieve active warehouse ID
    $stmt = $pdo->query("SELECT id FROM warehouses LIMIT 1");
    $warehouseId = $stmt->fetchColumn() ?: 1;
    echo "ℹ Target warehouse ID for seeding: $warehouseId\n";

    // Drop old tables first to ensure clean updates
    echo "ℹ Dropping existing Phase 5 tables to apply new structure...\n";
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
    $tablesToDrop = [
        'fleet_events',
        'workforce_performance',
        'truck_schedule',
        'dock_doors',
        'equipment_assets',
        'operation_timeline',
        'charging_stations',
        'mission_tasks',
        'warehouse_tasks',
        'warehouse_workers',
        'fleet_vehicles',
        'warehouse_missions'
    ];
    foreach ($tablesToDrop as $tbl) {
        $pdo->exec("DROP TABLE IF EXISTS `$tbl`");
    }
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
    echo "✔ Cleaned up tables.\n";

    // Migrate Phase 5 tables
    echo "ℹ Running Phase 5 Schema migration...\n";
    $sqlPath = __DIR__ . '/database/schema_phase5.sql';
    if (!file_exists($sqlPath)) {
        throw new Exception("Phase 5 Schema file not found at: $sqlPath");
    }

    $sql = file_get_contents($sqlPath);
    $pdo->exec($sql);
    echo "✔ Phase 5 Migration script executed successfully.\n";

    // Seed Vehicles
    echo "ℹ Seeding fleet vehicles...\n";
    $stmt = $pdo->prepare("INSERT INTO fleet_vehicles (id, warehouse_id, vehicle_code, vehicle_type, status, battery_level, current_x, current_z) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    $vehicles = [
        ['V-01', $warehouseId, 'FL-01', 'Forklift', 'Available', 100, 5.0, 2.0],
        ['V-02', $warehouseId, 'AGV-01', 'AGV', 'Available', 95, 12.0, 3.0],
        ['V-03', $warehouseId, 'RT-01', 'Reach Truck', 'Available', 85, 20.0, 4.0]
    ];
    foreach ($vehicles as $v) {
        $stmt->execute($v);
    }
    echo "✔ Vehicles seeded.\n";

    // Seed Workers
    echo "ℹ Seeding workers...\n";
    $stmt = $pdo->prepare("INSERT INTO warehouse_workers (id, warehouse_id, employee_id, role, status, shift, current_zone, current_x, current_z) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $workers = [
        ['W-01', $warehouseId, 'EMP-101', 'Picker', 'Available', 'Morning', 'Storage Zone 1', 6.0, 2.0],
        ['W-02', $warehouseId, 'EMP-102', 'Picker', 'Available', 'Morning', 'Storage Zone 2', 14.0, 3.0],
        ['W-03', $warehouseId, 'EMP-103', 'Loader', 'Available', 'Morning', 'Receiving Dock', 2.0, 8.0]
    ];
    foreach ($workers as $w) {
        $stmt->execute($w);
    }
    echo "✔ Workers seeded.\n";

    // Seed workforce performance
    echo "ℹ Seeding workforce performance metrics...\n";
    $stmt = $pdo->prepare("INSERT INTO workforce_performance (worker_id, tasks_completed, distance_walked, pick_rate, utilization) VALUES (?, 0, 0.0, 0.0, 0.0)");
    foreach ($workers as $w) {
        $stmt->execute([$w[0]]);
    }
    echo "✔ Workforce performance rows seeded.\n";

    // Seed Dock Doors
    echo "ℹ Seeding dock doors...\n";
    $stmt = $pdo->prepare("INSERT INTO dock_doors (id, warehouse_id, dock_code, dock_type, status) VALUES (?, ?, ?, ?, ?)");
    $docks = [
        ['DK-01', $warehouseId, 'DOCK-A1', 'Inbound', 'Available'],
        ['DK-02', $warehouseId, 'DOCK-A2', 'Inbound', 'Available'],
        ['DK-03', $warehouseId, 'DOCK-B1', 'Outbound', 'Available']
    ];
    foreach ($docks as $d) {
        $stmt->execute($d);
    }
    echo "✔ Dock doors seeded.\n";

    // Seed Truck Appointments schedule
    echo "ℹ Seeding carrier schedules...\n";
    $stmt = $pdo->prepare("INSERT INTO truck_schedule (warehouse_id, truck_number, carrier, arrival_time, departure_time, assigned_dock, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $appointments = [
        [$warehouseId, 'TRK-9021', 'FedEx Express', date('Y-m-d H:i:s', strtotime('-1 hours')), date('Y-m-d H:i:s', strtotime('+1 hours')), 'DK-01', 'Docked'],
        [$warehouseId, 'TRK-4512', 'DHL Log', date('Y-m-d H:i:s', strtotime('+2 hours')), date('Y-m-d H:i:s', strtotime('+3 hours')), 'DK-02', 'Scheduled'],
        [$warehouseId, 'TRK-7890', 'UPS Freight', date('Y-m-d H:i:s', strtotime('+4 hours')), date('Y-m-d H:i:s', strtotime('+5 hours')), null, 'Scheduled']
    ];
    foreach ($appointments as $app) {
        $stmt->execute($app);
    }
    echo "✔ Carrier schedule seeded.\n";

    // Seed Charging stations
    echo "ℹ Seeding charging stations...\n";
    $stmt = $pdo->prepare("INSERT INTO charging_stations (station_id, warehouse_id, location_x, location_z, status, queue_length) VALUES (?, ?, ?, ?, ?, ?)");
    $stations = [
        ['CS-01', $warehouseId, 5.0, 2.0, 'Available', 0],
        ['CS-02', $warehouseId, 10.0, 2.0, 'Available', 0]
    ];
    foreach ($stations as $cs) {
        $stmt->execute($cs);
    }
    echo "✔ Charging terminals seeded.\n";

    // Seed Equipment Assets
    echo "ℹ Seeding equipment assets...\n";
    $stmt = $pdo->prepare("INSERT INTO equipment_assets (asset_id, warehouse_id, type, status, assigned_to, location_x, location_z) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $equipment = [
        ['EQ-1001', $warehouseId, 'Handheld Scanner', 'Available', 'W-01', 6.0, 2.0],
        ['EQ-1002', $warehouseId, 'RF Terminal', 'Available', 'W-02', 14.0, 3.0],
        ['EQ-1003', $warehouseId, 'Label Printer', 'Available', null, 25.0, 1.0]
    ];
    foreach ($equipment as $eq) {
        $stmt->execute($eq);
    }
    echo "✔ Equipment assets seeded.\n";

    echo "\n✔ DB STATUS: SUCCESS. Phase 5 Fleet & Workforce Diagnostics complete.\n";

} catch (Exception $e) {
    echo "\n❌ ERROR: " . $e->getMessage() . "\n";
}
