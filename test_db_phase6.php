<?php
/**
 * test_db_phase6.php
 *
 * Diagnostic script that migrates Phase 6 IoT & Live Telemetry schemas, seeds sample devices, capabilities, calibrations, and default rules.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Phase 6 IoT & Telemetry Database Diagnostics ===\n\n";

try {
    // 1. Establish connection
    $dsnNoDb = "mysql:host=$host;charset=$charset";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];
    $pdo = new PDO($dsnNoDb, $user, $pass, $options);
    echo "✔ Connection to MySQL server succeeded.\n";

    // 2. Database validation
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `$db`");
    echo "✔ Selected database '$db'.\n";

    // Retrieve active warehouse ID
    $stmt = $pdo->query("SELECT id FROM warehouses LIMIT 1");
    $warehouseId = $stmt->fetchColumn() ?: 1;
    echo "ℹ Target warehouse ID for seeding: $warehouseId\n";

    // Drop old tables first to ensure clean updates
    echo "ℹ Dropping existing Phase 6 tables to apply new structure...\n";
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
    $tablesToDrop = [
        'digital_twin_sync',
        'telemetry_acknowledgements',
        'alarm_events',
        'telemetry_rules',
        'plc_events',
        'rfid_events',
        'sensor_readings',
        'telemetry_stream',
        'device_health',
        'device_calibration',
        'device_capabilities',
        'sensor_devices',
        'device_groups'
    ];
    foreach ($tablesToDrop as $tbl) {
        $pdo->exec("DROP TABLE IF EXISTS `$tbl`");
    }
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
    echo "✔ Cleaned up tables.\n";

    // Migrate Phase 6 tables
    echo "ℹ Running Phase 6 Schema migration...\n";
    $sqlPath = __DIR__ . '/database/schema_phase6.sql';
    if (!file_exists($sqlPath)) {
        throw new Exception("Phase 6 Schema file not found at: $sqlPath");
    }

    $sql = file_get_contents($sqlPath);
    $pdo->exec($sql);
    echo "✔ Phase 6 Migration script executed successfully.\n";

    // Seed Device Groups
    echo "ℹ Seeding device groups...\n";
    $stmtGroup = $pdo->prepare("INSERT INTO device_groups (warehouse_id, group_name, group_description) VALUES (?, ?, ?)");
    $groups = [
        [$warehouseId, 'Cold Storage Zones', 'Beacons regulating climate-controlled buffers'],
        [$warehouseId, 'Inbound Loading Docks', 'Readers and sensors scanning arriving cargo'],
        [$warehouseId, 'Outbound Loading Docks', 'Docks gates and cameras monitoring dispatches'],
        [$warehouseId, 'Conveyor Belts Systems', 'PLCs driving conveyor speeds and sorter flips']
    ];
    foreach ($groups as $g) {
        $stmtGroup->execute($g);
    }
    
    // Retrieve group IDs
    $groupIds = $pdo->query("SELECT id, group_name FROM device_groups")->fetchAll(PDO::FETCH_KEY_PAIR);
    $coldGroupId = array_search('Cold Storage Zones', $groupIds);
    $inboundGroupId = array_search('Inbound Loading Docks', $groupIds);
    $outboundGroupId = array_search('Outbound Loading Docks', $groupIds);
    $conveyorGroupId = array_search('Conveyor Belts Systems', $groupIds);

    // Seed Devices
    echo "ℹ Seeding sensor_devices registry...\n";
    $stmtDevice = $pdo->prepare("INSERT INTO sensor_devices (id, device_code, device_type, manufacturer, firmware, status, warehouse_id, zone_id, group_id, location_x, location_y, location_z) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    
    // Format: [id, code, type, manufacturer, firmware, status, wh_id, zone, group_id, x, y, z]
    $devices = [
        ['TEMP-101', 'TEMP-101', 'Temperature', 'Sensirion', 'v2.1.4', 'Online', $warehouseId, 'Z-01', $coldGroupId, 10.0, 1.5, 10.0],
        ['TEMP-102', 'TEMP-102', 'Temperature', 'Sensirion', 'v2.1.4', 'Online', $warehouseId, 'Z-01', $coldGroupId, 22.0, 1.5, 12.0],
        ['HUM-101', 'HUM-101', 'Humidity', 'Honeywell', 'v1.0.8', 'Online', $warehouseId, 'Z-02', null, 15.0, 1.5, 20.0],
        ['RFID-GATE-01', 'RFID-GATE-01', 'RFID Reader', 'Impinj', 'v4.2.1', 'Online', $warehouseId, 'Z-03', $inboundGroupId, 10.0, 2.5, 0.8],
        ['RFID-GATE-02', 'RFID-GATE-02', 'RFID Reader', 'Impinj', 'v4.2.1', 'Online', $warehouseId, 'Z-04', $outboundGroupId, 30.0, 2.5, 0.8],
        ['PLC-CONV-01', 'PLC-CONV-01', 'PLC Controller', 'Siemens', 'S7-1200', 'Online', $warehouseId, null, $conveyorGroupId, 15.0, 0.2, 5.0],
        ['BC-SCAN-01', 'BC-SCAN-01', 'Barcode Scanner', 'Zebra', 'DS3608', 'Online', $warehouseId, null, $inboundGroupId, 5.0, 1.0, 2.0]
    ];
    foreach ($devices as $d) {
        $stmtDevice->execute($d);
    }

    // Seed Capabilities
    echo "ℹ Seeding device_capabilities...\n";
    $stmtCap = $pdo->prepare("INSERT INTO device_capabilities (device_id, feature, value) VALUES (?, ?, ?)");
    $capabilities = [
        ['TEMP-101', 'sampling_rate', '2s'],
        ['TEMP-101', 'range', '-40 to 80 °C'],
        ['TEMP-102', 'sampling_rate', '2s'],
        ['TEMP-102', 'range', '-40 to 80 °C'],
        ['HUM-101', 'sampling_rate', '5s'],
        ['HUM-101', 'range', '0 to 100% RH'],
        ['RFID-GATE-01', 'read_range', '8m'],
        ['RFID-GATE-01', 'power_level', '30dBm'],
        ['RFID-GATE-02', 'read_range', '8m'],
        ['RFID-GATE-02', 'power_level', '30dBm'],
        ['PLC-CONV-01', 'protocols', 'Profinet, ModbusTCP'],
        ['PLC-CONV-01', 'digital_inputs', '14 channels'],
        ['BC-SCAN-01', 'scan_type', '1D/2D Imager'],
        ['BC-SCAN-01', 'interface', 'Bluetooth LE']
    ];
    foreach ($capabilities as $c) {
        $stmtCap->execute($c);
    }

    // Seed Calibration
    echo "ℹ Seeding device_calibration maps...\n";
    $stmtCal = $pdo->prepare("INSERT INTO device_calibration (device_id, last_calibrated, next_due, status) VALUES (?, ?, ?, ?)");
    $calibrations = [
        ['TEMP-101', '2026-01-15 08:00:00', '2027-01-15 08:00:00', 'Valid'],
        ['TEMP-102', '2026-02-10 09:00:00', '2027-02-10 09:00:00', 'Valid'],
        ['HUM-101', '2025-11-20 14:30:00', '2026-11-20 14:30:00', 'Valid'],
        ['RFID-GATE-01', '2026-03-01 10:00:00', '2027-03-01 10:00:00', 'Valid'],
        ['RFID-GATE-02', '2026-03-01 11:00:00', '2027-03-01 11:00:00', 'Valid'],
        ['PLC-CONV-01', '2025-08-01 12:00:00', '2026-08-01 12:00:00', 'Valid'],
        ['BC-SCAN-01', '2026-05-15 16:00:00', '2027-05-15 16:00:00', 'Valid']
    ];
    foreach ($calibrations as $cal) {
        $stmtCal->execute($cal);
    }

    // Seed Health
    echo "ℹ Seeding device_health rows...\n";
    $stmtHealth = $pdo->prepare("INSERT INTO device_health (device_id, online, last_seen, latency, battery, signal_strength) VALUES (?, ?, ?, ?, ?, ?)");
    $healths = [
        ['TEMP-101', 1, date('Y-m-d H:i:s'), 15, 94, 88],
        ['TEMP-102', 1, date('Y-m-d H:i:s'), 18, 92, 85],
        ['HUM-101', 1, date('Y-m-d H:i:s'), 22, 87, 90],
        ['RFID-GATE-01', 1, date('Y-m-d H:i:s'), 5, 100, 95], // powered
        ['RFID-GATE-02', 1, date('Y-m-d H:i:s'), 6, 100, 93], // powered
        ['PLC-CONV-01', 1, date('Y-m-d H:i:s'), 2, 100, 100], // wired
        ['BC-SCAN-01', 1, date('Y-m-d H:i:s'), 25, 76, 72]
    ];
    foreach ($healths as $h) {
        $stmtHealth->execute($h);
    }

    // Seed Telemetry Rules
    echo "ℹ Seeding default telemetry rules...\n";
    $stmtRule = $pdo->prepare("INSERT INTO telemetry_rules (rule_id, device_type, condition_expression, severity, enabled) VALUES (?, ?, ?, ?, ?)");
    $rules = [
        ['R-TEMP-HIGH', 'Temperature', 'temperature > 8.0', 'Critical', 1],
        ['R-TEMP-WARN', 'Temperature', 'temperature > 5.0', 'Warning', 1],
        ['R-HUM-HIGH', 'Humidity', 'humidity > 65.0', 'Warning', 1],
        ['R-BATT-LOW', 'All', 'battery < 15.0', 'Warning', 1]
    ];
    foreach ($rules as $r) {
        $stmtRule->execute($r);
    }

    // Seed Initial Twin Sync Registry
    echo "ℹ Seeding digital_twin_sync tags...\n";
    $stmtSync = $pdo->prepare("INSERT INTO digital_twin_sync (entity_type, entity_id, sync_status, last_sync) VALUES (?, ?, ?, ?)");
    foreach ($devices as $d) {
        $stmtSync->execute(['device', $d[0], 'Synced', date('Y-m-d H:i:s')]);
    }

    echo "\n✔ DB STATUS: SUCCESS. Phase 6 IoT & Telemetry Diagnostics complete.\n";

} catch (Exception $e) {
    echo "\n❌ ERROR: " . $e->getMessage() . "\n";
}
