<?php
/**
 * test_db_phase2.php
 *
 * Diagnostic script that migrates Phase 2 schemas and checks connection properties.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Phase 2 Database Diagnostics ===\n\n";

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
    echo "✔ Selected database '$db'.\n";

    // Verify Phase 2 tables, run migrations if empty
    $tables = [
        'warehouse_zones',
        'zone_constraints',
        'zone_statistics',
        'zone_relationships',
        'zone_templates',
        'workflow_graph',
        'reservation_areas',
        'optimization_rules'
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
            echo "⚠ Missing Phase 2 tables detected: " . implode(', ', $missing) . ". Migrating database...\n";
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

        $sqlPath = __DIR__ . '/database/schema_phase2.sql';
        if (!file_exists($sqlPath)) {
            throw new Exception("Phase 2 Schema file not found at: $sqlPath");
        }

        $sql = file_get_contents($sqlPath);
        $pdo->exec($sql);
        echo "✔ Phase 2 Migration script executed successfully.\n";
    } else {
        echo "✔ All 8 relational Phase 2 tables exist and are ready.\n";
    }

    // Insert default templates if table is empty
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM zone_templates");
    $row = $stmt->fetch();
    if ($row['count'] == 0) {
        echo "ℹ Seeding default zone templates...\n";
        $templates = [
            [
                'name' => 'E-Commerce Preset',
                'description' => 'Optimized for high-turnover picking, with bulk storage and dedicated packing fields.',
                'layout_json' => json_encode([
                    'zones' => [
                        ['type' => 'Receiving', 'ratio' => 0.15],
                        ['type' => 'QC', 'ratio' => 0.05],
                        ['type' => 'Storage', 'ratio' => 0.50],
                        ['type' => 'Packing', 'ratio' => 0.15],
                        ['type' => 'Dispatch', 'ratio' => 0.15]
                    ]
                ])
            ],
            [
                'name' => 'Cold Storage Preset',
                'description' => 'Dedicated insulated zones with distinct temperature configurations.',
                'layout_json' => json_encode([
                    'zones' => [
                        ['type' => 'Receiving', 'ratio' => 0.15],
                        ['type' => 'Cold Storage', 'ratio' => 0.50],
                        ['type' => 'QC', 'ratio' => 0.10],
                        ['type' => 'Dispatch', 'ratio' => 0.15],
                        ['type' => 'Office', 'ratio' => 0.10]
                    ]
                ])
            ]
        ];

        $insertStmt = $pdo->prepare("INSERT INTO zone_templates (name, description, layout_json) VALUES (?, ?, ?)");
        foreach ($templates as $tpl) {
            $insertStmt->execute([$tpl['name'], $tpl['description'], $tpl['layout_json']]);
        }
        echo "✔ Seeded default zone templates.\n";
    }

    echo "\n✔ DB STATUS: SUCCESS. Diagnostics complete.";
} catch (\PDOException $e) {
    echo "✘ Database Error: " . $e->getMessage() . "\n";
    echo "\nDB STATUS: FAILED.";
} catch (\Exception $e) {
    echo "✘ General Error: " . $e->getMessage() . "\n";
    echo "\nDB STATUS: FAILED.";
}
