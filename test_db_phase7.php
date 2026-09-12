<?php
// test_db_phase7.php
// Seeder for Phase 7 AI & Predictive tables

header('Content-Type: text/plain');

echo "=== OmniStock Phase 7 AI & Telemetry Database Diagnostics ===\n\n";

$host = 'localhost';
$user = 'root';
$pass = '';
$db   = 'omnistock_twin';

$conn = new mysqli($host, $user, $pass);
if ($conn->connect_error) {
    die("❌ Connection to MySQL server failed: " . $conn->connect_error . "\n");
}
echo "✔ Connection to MySQL server succeeded.\n";

if (!$conn->select_db($db)) {
    die("❌ Database selection failed: " . $conn->error . "\n");
}
echo "✔ Selected database '$db'.\n";

// Dropping existing Phase 7 tables to ensure clean seeding
echo "ℹ Dropping existing Phase 7 tables...\n";
$tablesToDrop = [
    'recommendation_feedback',
    'simulation_snapshots',
    'ai_goal_profiles',
    'model_monitoring',
    'feature_store',
    'decision_logs',
    'forecasting_history',
    'anomaly_events',
    'optimization_recommendations',
    'ai_predictions',
    'prediction_models'
];

// Disable foreign key checks temporarily
$conn->query("SET FOREIGN_KEY_CHECKS = 0;");
foreach ($tablesToDrop as $tbl) {
    $conn->query("DROP TABLE IF EXISTS `$tbl` CASCADE;");
}
$conn->query("SET FOREIGN_KEY_CHECKS = 1;");
echo "✔ Cleaned up tables.\n";

// Executing schema creation
echo "ℹ Running Phase 7 Schema migration...\n";
$schemaFile = __DIR__ . '/database/schema_phase7.sql';
if (!file_exists($schemaFile)) {
    die("❌ Schema file not found: $schemaFile\n");
}

$schemaSql = file_get_contents($schemaFile);
if ($conn->multi_query($schemaSql)) {
    do {
        if ($res = $conn->store_result()) {
            $res->free();
        }
    } while ($conn->more_results() && $conn->next_result());
    echo "✔ Phase 7 Migration script executed successfully.\n";
} else {
    die("❌ Migration failed: " . $conn->error . "\n");
}

// 1. Seed prediction_models
echo "ℹ Seeding prediction_models...\n";
$models = [
    ['M-DEMAND-01', 'Time-Series Demand Forecaster', '2.1.0', '2026-08-01 10:00:00', 94.20, 'Active'],
    ['M-OCCUP-01', 'Warehouse Occupancy Predictor', '1.4.0', '2026-08-02 11:30:00', 96.50, 'Active'],
    ['M-ANOMALY-01', 'Equipment Thermal Anomaly Classifier', '1.0.2', '2026-07-28 09:00:00', 91.80, 'Active'],
    ['M-ROUTING-01', 'AGV Picking Path Optimizer', '3.0.1', '2026-08-03 14:00:00', 98.10, 'Active']
];
$stmt = $conn->prepare("INSERT INTO prediction_models (id, model_name, version, training_date, accuracy, status) VALUES (?, ?, ?, ?, ?, ?)");
foreach ($models as $m) {
    $stmt->bind_param("ssssds", $m[0], $m[1], $m[2], $m[3], $m[4], $m[5]);
    $stmt->execute();
}

// 2. Seed model_monitoring
echo "ℹ Seeding model_monitoring...\n";
$monitoring = [
    ['M-DEMAND-01', 94.20, 'Low', 0.95, 0.93, '2026-08-03 18:00:00'],
    ['M-OCCUP-01', 96.50, 'None', 0.97, 0.96, '2026-08-03 18:30:00'],
    ['M-ANOMALY-01', 91.80, 'Medium', 0.90, 0.92, '2026-08-03 19:00:00'],
    ['M-ROUTING-01', 98.10, 'Low', 0.98, 0.98, '2026-08-03 19:30:00']
];
$stmt = $conn->prepare("INSERT INTO model_monitoring (model_id, accuracy, drift, precision_score, recall_score, last_checked) VALUES (?, ?, ?, ?, ?, ?)");
foreach ($monitoring as $mm) {
    $stmt->bind_param("sdsdds", $mm[0], $mm[1], $mm[2], $mm[3], $mm[4], $mm[5]);
    $stmt->execute();
}

// 3. Seed ai_goal_profiles
echo "ℹ Seeding ai_goal_profiles...\n";
$goals = [
    ['Minimize Travel', '{"travel":0.80,"capacity":0.20,"energy":0.40}', '{"max_congestions":2,"max_wait_seconds":15}'],
    ['Maximize Capacity', '{"travel":0.15,"capacity":0.90,"energy":0.10}', '{"min_aisle_width_meters":1.20}'],
    ['Balance Workforce', '{"travel":0.40,"workforce_load":0.85,"energy":0.30}', '{"max_hours_per_shift":8}']
];
$stmt = $conn->prepare("INSERT INTO ai_goal_profiles (goal, weights, constraints) VALUES (?, ?, ?)");
foreach ($goals as $g) {
    $stmt->bind_param("sss", $g[0], $g[1], $g[2]);
    $stmt->execute();
}

// 4. Seed feature_store
echo "ℹ Seeding feature_store...\n";
$features = [
    ['Warehouse-1', '7d_moving_avg_demand', 145.50, '2026-08-03 20:00:00'],
    ['Zone-Cold-Storage', 'average_zone_temperature_trend', 4.10, '2026-08-03 20:00:00'],
    ['Fleet-AGVs', 'average_vehicle_idle_time_pct', 15.20, '2026-08-03 20:00:00'],
    ['Worker-All', 'average_picking_productivity_units_hour', 42.80, '2026-08-03 20:00:00']
];
$stmt = $conn->prepare("INSERT INTO feature_store (entity, feature_name, feature_value, generated_at) VALUES (?, ?, ?, ?)");
foreach ($features as $f) {
    $stmt->bind_param("ssds", $f[0], $f[1], $f[2], $f[3]);
    $stmt->execute();
}

// 5. Seed ai_predictions
echo "ℹ Seeding ai_predictions...\n";
$predictions = [
    ['Occupancy Overload Forecast', 'Zone', 'Zone-Cold-Storage', 'Predicted to reach 97% capacity (Cold storage overload limit 95%)', 92.50, '2026-08-03 20:00:00'],
    ['Inventory Depletion Spike', 'Product', 'SKU-1002', 'Predicted stockout risk in 2 days. Normal sales spike expected.', 88.00, '2026-08-03 20:00:00']
];
$stmt = $conn->prepare("INSERT INTO ai_predictions (prediction_type, entity_type, entity_id, predicted_value, confidence, generated_at) VALUES (?, ?, ?, ?, ?, ?)");
foreach ($predictions as $p) {
    $stmt->bind_param("ssssds", $p[0], $p[1], $p[2], $p[3], $p[4], $p[5]);
    $stmt->execute();
}

// 6. Seed optimization_recommendations
echo "ℹ Seeding optimization_recommendations...\n";
$recommendations = [
    ['REC-LAY-01', 'Rack Placement Optimization', 'High', 'Move Rack B12 closer to main Dispatch Gate A1. Reason: high velocity SKU-1001 pick count.', '12% picking travel reduction', 'Generated'],
    ['REC-REP-01', 'Slotting Replenishment', 'Medium', 'Transfer 25 units of SKU-1002 from Bulk Bulk-04 to Picking slot P-14. Reason: impending stockout.', 'Prevent stockout tomorrow', 'Generated'],
    ['REC-FLT-01', 'Fleet Charge Schedule', 'High', 'Reroute vehicle AGV-02 to charging pad C1 immediately before next picking wave.', 'Avoid operational depletion during peaks', 'Generated']
];
$stmt = $conn->prepare("INSERT INTO optimization_recommendations (id, recommendation_type, priority, description, expected_benefit, status) VALUES (?, ?, ?, ?, ?, ?)");
foreach ($recommendations as $r) {
    $stmt->bind_param("ssssss", $r[0], $r[1], $r[2], $r[3], $r[4], $r[5]);
    $stmt->execute();
}

// 7. Seed anomaly_events
echo "ℹ Seeding anomaly_events...\n";
$anomalies = [
    ['Sensor', 'TEMP-101', 'Unexpected temperature drift. Read: 8.5C (Threshold limit 5.0C).', 'Critical', '2026-08-03 19:45:00'],
    ['AGV', 'AGV-01', 'Off-route trajectory pattern detected. Positional drift coordinates X:12 Z:8.', 'Warning', '2026-08-03 19:50:00']
];
$stmt = $conn->prepare("INSERT INTO anomaly_events (entity_type, entity_id, anomaly_type, severity, detected_at) VALUES (?, ?, ?, ?, ?)");
foreach ($anomalies as $an) {
    $stmt->bind_param("sssss", $an[0], $an[1], $an[2], $an[3], $an[4]);
    $stmt->execute();
}

echo "\n✔ DB STATUS: SUCCESS. Phase 7 AI & Telemetry Diagnostics complete.\n";
$conn->close();
?>
