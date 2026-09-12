<?php
/**
 * test_db_phase4.php
 *
 * Diagnostic script that migrates Phase 4 schemas (with WES additions), seeds sample product profiles, products, compatibility profiles, and checks database setup.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Phase 4 WES Database Diagnostics ===\n\n";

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

    // Drop old tables first to ensure clean updates
    echo "ℹ Dropping existing Phase 4 tables to apply new structure...\n";
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
    $tablesToDrop = [
        'inventory_events',
        'storage_compatibility',
        'replenishment_rules',
        'inventory_reservation_history',
        'inventory_reservations',
        'inventory_movements',
        'inventory_states',
        'inventory_locations',
        'inventory_batches',
        'products',
        'product_profiles'
    ];
    foreach ($tablesToDrop as $tbl) {
        $pdo->exec("DROP TABLE IF EXISTS `$tbl`");
    }
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
    echo "✔ Cleaned up tables.\n";

    // Migrate Phase 4 tables
    echo "ℹ Running Phase 4 Schema migration...\n";
    $sqlPath = __DIR__ . '/database/schema_phase4.sql';
    if (!file_exists($sqlPath)) {
        throw new Exception("Phase 4 Schema file not found at: $sqlPath");
    }

    $sql = file_get_contents($sqlPath);
    $pdo->exec($sql);
    echo "✔ Phase 4 Migration script executed successfully.\n";

    // Seed default profiles
    echo "ℹ Seeding product profiles...\n";
    $profiles = [
        [
            'profile_name' => 'Electronics',
            'storage_rules' => 'Keep dry, avoid electrostatic discharge, store in low-humidity racks.',
            'handling_rules' => 'Fragile, handle with anti-static packaging.',
            'temperature' => 'Ambient',
            'packaging' => 'Anti-static carton'
        ],
        [
            'profile_name' => 'Chemicals',
            'storage_rules' => 'Flammable segregation, store in bulk chemical zone, keep away from exits and heating elements.',
            'handling_rules' => 'Wear PPE, avoid tipping.',
            'temperature' => 'Ambient',
            'packaging' => 'Steel drum / safety container'
        ],
        [
            'profile_name' => 'Pharma',
            'storage_rules' => 'Cold chain verification, store in cold storage zone.',
            'handling_rules' => 'FEFO compliance, inspect expiration daily.',
            'temperature' => 'Cold',
            'packaging' => 'Insulated box with ice pack'
        ],
        [
            'profile_name' => 'General',
            'storage_rules' => 'No special zone constraints, standard storage slots.',
            'handling_rules' => 'Standard pallet lifting.',
            'temperature' => 'Ambient',
            'packaging' => 'Standard pallet / shrink wrap'
        ]
    ];

    $stmtInsert = $pdo->prepare("INSERT INTO product_profiles (profile_name, storage_rules, handling_rules, temperature, packaging) VALUES (?, ?, ?, ?, ?)");
    foreach ($profiles as $prof) {
        $stmtInsert->execute([
            $prof['profile_name'],
            $prof['storage_rules'],
            $prof['handling_rules'],
            $prof['temperature'],
            $prof['packaging']
        ]);
    }
    echo "✔ Profiles seeded.\n";

    // Fetch profile map to link products
    $profileMap = [];
    $stmt = $pdo->query("SELECT id, profile_name FROM product_profiles");
    foreach ($stmt->fetchAll() as $row) {
        $profileMap[$row['profile_name']] = (int)$row['id'];
    }

    // Seed default products
    echo "ℹ Seeding products...\n";
    $products = [
        [
            'sku' => 'SKU-1001',
            'name' => 'Premium Tech Gizmo',
            'profile_id' => $profileMap['Electronics'],
            'weight' => 2.5,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temperature_requirement' => 'Ambient',
            'hazard_classification' => 'None',
            'fragile' => 1,
            'turnover_rate' => 'High',
            'expiry_requirement' => 'FIFO'
        ],
        [
            'sku' => 'SKU-1002',
            'name' => 'Industrial Flammable Solvent',
            'profile_id' => $profileMap['Chemicals'],
            'weight' => 45.0,
            'size_class' => 'Medium',
            'weight_class' => 'Heavy',
            'abc_class' => 'B',
            'xyz_class' => 'Y',
            'temperature_requirement' => 'Ambient',
            'hazard_classification' => 'Flammable',
            'fragile' => 0,
            'turnover_rate' => 'Medium',
            'expiry_requirement' => 'FIFO'
        ],
        [
            'sku' => 'SKU-1003',
            'name' => 'Medical Vaccine Dose',
            'profile_id' => $profileMap['Pharma'],
            'weight' => 0.2,
            'size_class' => 'Small',
            'weight_class' => 'Light',
            'abc_class' => 'A',
            'xyz_class' => 'X',
            'temperature_requirement' => 'Cold',
            'hazard_classification' => 'Biohazard',
            'fragile' => 1,
            'turnover_rate' => 'High',
            'expiry_requirement' => 'FEFO'
        ],
        [
            'sku' => 'SKU-1004',
            'name' => 'Standard Pallet Cargo',
            'profile_id' => $profileMap['General'],
            'weight' => 600.0,
            'size_class' => 'Large',
            'weight_class' => 'Heavy',
            'abc_class' => 'C',
            'xyz_class' => 'Z',
            'temperature_requirement' => 'Ambient',
            'hazard_classification' => 'None',
            'fragile' => 0,
            'turnover_rate' => 'Low',
            'expiry_requirement' => 'FIFO'
        ]
    ];

    $stmtInsert = $pdo->prepare("INSERT INTO products (sku, name, profile_id, weight, size_class, weight_class, abc_class, xyz_class, temperature_requirement, hazard_classification, fragile, turnover_rate, expiry_requirement) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($products as $p) {
        $stmtInsert->execute([
            $p['sku'], $p['name'], $p['profile_id'], $p['weight'],
            $p['size_class'], $p['weight_class'], $p['abc_class'], $p['xyz_class'],
            $p['temperature_requirement'], $p['hazard_classification'], $p['fragile'],
            $p['turnover_rate'], $p['expiry_requirement']
        ]);
    }
    echo "✔ Products seeded.\n";

    // Seed default compatibility rules
    echo "ℹ Seeding storage compatibility configurations...\n";
    $compatibilities = [
        [
            'product_type' => 'Electronics',
            'allowed_zone' => 'Storage',
            'allowed_temperature' => 'Ambient',
            'hazard_rules' => 'No Hazmat',
            'fragile_rules' => 'Padding Required'
        ],
        [
            'product_type' => 'Chemicals',
            'allowed_zone' => 'Bulk Storage',
            'allowed_temperature' => 'Ambient',
            'hazard_rules' => 'Explosion-Proof Area Only',
            'fragile_rules' => 'None'
        ],
        [
            'product_type' => 'Pharma',
            'allowed_zone' => 'Cold Storage',
            'allowed_temperature' => 'Cold',
            'hazard_rules' => 'Segregate biohazard waste',
            'fragile_rules' => 'Handle with Care'
        ],
        [
            'product_type' => 'General',
            'allowed_zone' => 'Storage',
            'allowed_temperature' => 'Ambient',
            'hazard_rules' => 'None',
            'fragile_rules' => 'None'
        ]
    ];

    $stmtInsert = $pdo->prepare("INSERT INTO storage_compatibility (product_type, allowed_zone, allowed_temperature, hazard_rules, fragile_rules) VALUES (?, ?, ?, ?, ?)");
    foreach ($compatibilities as $c) {
        $stmtInsert->execute([
            $c['product_type'], $c['allowed_zone'], $c['allowed_temperature'], $c['hazard_rules'], $c['fragile_rules']
        ]);
    }
    echo "✔ Storage compatibility profiles seeded successfully.\n";

    echo "\n✔ DB STATUS: SUCCESS. Phase 4 Diagnostics complete.\n";

} catch (\Exception $e) {
    http_response_code(500);
    echo "✘ Database error: " . $e->getMessage() . "\n";
    echo "DB STATUS: FAILED.\n";
}
