<?php
/**
 * test_db_phase3.php
 *
 * Diagnostic script that migrates Phase 3 schemas and checks connection properties.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Phase 3 Database Diagnostics ===\n\n";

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

    // Verify Phase 3 tables, run migrations if empty
    $tables = [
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

    if (!empty($missing)) {
        echo "⚠ Missing Phase 3 tables detected: " . implode(', ', $missing) . ". Migrating database...\n";
        
        $sqlPath = __DIR__ . '/database/schema_phase3.sql';
        if (!file_exists($sqlPath)) {
            throw new Exception("Phase 3 Schema file not found at: $sqlPath");
        }

        $sql = file_get_contents($sqlPath);
        $pdo->exec($sql);
        echo "✔ Phase 3 Migration script executed successfully.\n";
    } else {
        echo "✔ All 6 relational Phase 3 tables exist and are ready.\n";
    }

    // Insert default storage profiles if empty
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM storage_profiles");
    $row = $stmt->fetch();
    if ($row['count'] == 0) {
        echo "ℹ Seeding default storage profiles...\n";
        $profiles = [
            [
                'name' => 'Selective Pallet Rack',
                'description' => 'Standard warehouse storage layout with high selectivity.',
                'default_levels' => 5,
                'default_depth' => 1.1,
                'default_capacity' => 10,
                'default_max_weight' => 2000.0,
                'default_aisle_width' => 3.2
            ],
            [
                'name' => 'Drive-In Rack',
                'description' => 'High-density warehouse storage for LIFO inventory routing.',
                'default_levels' => 4,
                'default_depth' => 4.4,
                'default_capacity' => 16,
                'default_max_weight' => 3000.0,
                'default_aisle_width' => 3.4
            ],
            [
                'name' => 'Push Back Rack',
                'description' => 'High-density multi-lane pallet flow layout.',
                'default_levels' => 4,
                'default_depth' => 3.3,
                'default_capacity' => 12,
                'default_max_weight' => 2500.0,
                'default_aisle_width' => 3.0
            ],
            [
                'name' => 'Double Deep Rack',
                'description' => 'Higher density layout requiring deep-reach forks.',
                'default_levels' => 5,
                'default_depth' => 2.2,
                'default_capacity' => 20,
                'default_max_weight' => 2000.0,
                'default_aisle_width' => 3.2
            ],
            [
                'name' => 'Cantilever Rack',
                'description' => 'Specialized rack for long, heavy items like steel or timber.',
                'default_levels' => 3,
                'default_depth' => 1.5,
                'default_capacity' => 6,
                'default_max_weight' => 5000.0,
                'default_aisle_width' => 3.5
            ],
            [
                'name' => 'Carton Flow Rack',
                'description' => 'Gravity-fed roller shelf lanes for picking lines.',
                'default_levels' => 4,
                'default_depth' => 1.5,
                'default_capacity' => 24,
                'default_max_weight' => 500.0,
                'default_aisle_width' => 2.2
            ],
            [
                'name' => 'Mobile Rack',
                'description' => 'Motorized movable racks on floor-embedded rails.',
                'default_levels' => 5,
                'default_depth' => 1.1,
                'default_capacity' => 10,
                'default_max_weight' => 2000.0,
                'default_aisle_width' => 1.5
            ],
            [
                'name' => 'Cold Storage Rack',
                'description' => 'Heavy-duty layout engineered for sub-zero environments.',
                'default_levels' => 4,
                'default_depth' => 1.1,
                'default_capacity' => 8,
                'default_max_weight' => 1500.0,
                'default_aisle_width' => 3.0
            ]
        ];

        $stmtInsert = $pdo->prepare("INSERT INTO storage_profiles (name, description, default_levels, default_depth, default_capacity, default_max_weight, default_aisle_width) VALUES (?, ?, ?, ?, ?, ?, ?)");
        foreach ($profiles as $prof) {
            $stmtInsert->execute([
                $prof['name'],
                $prof['description'],
                $prof['default_levels'],
                $prof['default_depth'],
                $prof['default_capacity'],
                $prof['default_max_weight'],
                $prof['default_aisle_width']
            ]);
        }
        echo "✔ Storage profiles seeded successfully.\n";
    }

    echo "\n✔ DB STATUS: SUCCESS. Diagnostics complete.\n";

} catch (\Exception $e) {
    http_response_code(500);
    echo "✘ Database error: " . $e->getMessage() . "\n";
    echo "DB STATUS: FAILED.\n";
}
