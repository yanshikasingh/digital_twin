<?php
/**
 * test_db.php
 *
 * Diagnostic script that verifies database connectivity and migrates the 10 schemas automatically if needed.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Database Diagnostics ===\n\n";

try {
    // 1. Establish connection without DB name to verify MySQL server is running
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
    $pdo->exec("DROP TABLE IF EXISTS `zone_geometry`");
    echo "✔ Selected database '$db' and dropped stale tables.\n";

    // 4. Verify tables, run migrations if empty
    $tables = [
        'warehouses',
        'warehouse_entities',
        'entity_transform',
        'entity_geometry',
        'entity_render',
        'entity_metadata',
        'warehouse_settings',
        'warehouse_measurements',
        'warehouse_event_source_log',
        'warehouse_versions',
        'warehouse_zones',
        'zone_constraints',
        'zone_statistics',
        'zone_relationships',
        'zone_templates',
        'workflow_graph',
        'reservation_areas',
        'optimization_rules',
        'warehouse_racks',
        'rack_configuration',
        'warehouse_shelves',
        'warehouse_slots',
        'storage_profiles',
        'aisle_network'
    ];

    $missing = [];
    foreach ($tables as $tbl) {
        try {
            $pdo->query("SELECT 1 FROM `$tbl` LIMIT 1");
        } catch (\PDOException $e) {
            $missing[] = $tbl;
        }
    }

    // Detect Phase 2 schema drift: tables may already exist from an older
    // schema design (warehouse_zones.id / reservation_areas.id) that is not
    // compatible with schema_phase2.sql (warehouse_zones.zone_id / reservation_areas.reservation_id).
    $drifted = false;
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'warehouse_zones' AND COLUMN_NAME = 'zone_id'");
    $stmt->execute([$db]);
    $drifted = ((int)$stmt->fetchColumn() === 0);
    if (!$drifted) {
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'reservation_areas' AND COLUMN_NAME = 'reservation_id'");
        $stmt->execute([$db]);
        $drifted = ((int)$stmt->fetchColumn() === 0);
    }

    if (!empty($missing) || $drifted) {
        if (!empty($missing)) {
            echo "⚠ Missing tables detected: " . implode(', ', $missing) . ". Migrating database...\n";
        }
        if ($drifted) {
            echo "⚠ Phase 2 schema drift detected (stale table definitions). Recreating Phase 2 tables...\n";
            $phase2Tables = [
                'workflow_graph',
                'zone_constraints',
                'zone_statistics',
                'zone_relationships',
                'optimization_rules',
                'warehouse_zones',
                'reservation_areas'
            ];
            $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
            foreach ($phase2Tables as $tbl) {
                $pdo->exec("DROP TABLE IF EXISTS `$tbl`");
            }
            $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
        }

        $sqlPath = __DIR__ . '/database/schema.sql';
        if (!file_exists($sqlPath)) {
            throw new Exception("Schema file not found at: $sqlPath");
        }

        $sql = file_get_contents($sqlPath);
        $pdo->exec($sql);

        $sqlPathPhase2 = __DIR__ . '/database/schema_phase2.sql';
        if (file_exists($sqlPathPhase2)) {
            $sqlPhase2 = file_get_contents($sqlPathPhase2);
            $pdo->exec($sqlPhase2);
            echo "✔ Phase 2 Migration schema executed.\n";
        }
        $sqlPathPhase3 = __DIR__ . '/database/schema_phase3.sql';
        if (file_exists($sqlPathPhase3)) {
            $sqlPhase3 = file_get_contents($sqlPathPhase3);
            $pdo->exec($sqlPhase3);
            echo "✔ Phase 3 Migration schema executed.\n";
        }
        echo "✔ Migration script executed successfully.\n";
    } else {
        echo "✔ All database tables exist and are ready.\n";
    }

    // 5. Test table read/writes
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("INSERT INTO warehouses (warehouse_code, warehouse_name, type, status) VALUES ('WH-TEST-XYZ', 'Diagnostics Testing', 'Manufacturing', 'Active')");
    $stmt->execute();
    $testId = $pdo->lastInsertId();

    $stmt = $pdo->prepare("SELECT warehouse_name FROM warehouses WHERE id = ?");
    $stmt->execute([$testId]);
    $row = $stmt->fetch();
    
    if ($row && $row['warehouse_name'] === 'Diagnostics Testing') {
        echo "✔ Relational Write/Read transaction test passed.\n";
    } else {
        throw new Exception("Read validation failed.");
    }
    
    // Rollback test insert
    $pdo->rollBack();
    echo "✔ Database transaction rollback successful (cleared test inserts).\n";

    echo "\n✔ DB STATUS: SUCCESS. Diagnostics complete.";
} catch (\PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo "✘ Database Error: " . $e->getMessage() . "\n";
    echo "\nDB STATUS: FAILED.";
} catch (\Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo "✘ General Error: " . $e->getMessage() . "\n";
    echo "\nDB STATUS: FAILED.";
}
