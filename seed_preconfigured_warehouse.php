<?php
/**
 * seed_preconfigured_warehouse.php
 *
 * Creates a pre-seeded digital twin warehouse with pre-configured zones, 
 * racks, shelves, slots, loaded inventory, vehicles, and workers.
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Pre-Seeded Warehouse Creation ===\n\n";

try {
    $dsn = "mysql:host=$host;dbname=$db;charset=$charset";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];
    $pdo = new PDO($dsn, $user, $pass, $options);
    echo "✔ Connected to database '$db'.\n";

    $pdo->beginTransaction();

    // 1. Insert Warehouse
    $warehouseCode = 'WH-SEEDED-' . rand(100, 999);
    $warehouseName = 'Seeded Smart DC ' . rand(100, 999);
    $stmt = $pdo->prepare("INSERT INTO warehouses (warehouse_code, warehouse_name, type, status, shape) VALUES (?, ?, 'Distribution Center', 'Active', 'rectangle')");
    $stmt->execute([$warehouseCode, $warehouseName]);
    $warehouseId = $pdo->lastInsertId();
    echo "✔ Created warehouse '$warehouseName' (Code: $warehouseCode, ID: $warehouseId).\n";

    // 2. Insert Settings
    $stmt = $pdo->prepare("INSERT INTO warehouse_settings (warehouse_id, grid_size, grid_visible, theme, measurement_unit, camera_mode, default_zoom, snap_to_grid) VALUES (?, 1.0, 1, 'dark', 'm', 'perspective', 1.0, 1)");
    $stmt->execute([$warehouseId]);

    // 3. Insert Measurements
    $stmt = $pdo->prepare("INSERT INTO warehouse_measurements (warehouse_id, length, width, height, area, volume, usable_area, free_area) VALUES (?, 80.0, 60.0, 12.0, 4800.0, 57600.0, 4800.0, 4800.0)");
    $stmt->execute([$warehouseId]);
    echo "✔ Configured warehouse bounds (80m x 60m x 12m).\n";

    // 4. Create Zones
    $zones = [
        ['Z-REC', 'Receiving Zone', 'Receiving', '#10b981', 10.0, 30.0, 20.0, 60.0, 'Inbound unloading and sorting area'],
        ['Z-ST1', 'Storage Zone 1', 'Storage', '#3b82f6', 35.0, 30.0, 30.0, 60.0, 'Primary ambient selective pallet storage'],
        ['Z-ST2', 'Storage Zone 2', 'Storage', '#8b5cf6', 65.0, 30.0, 30.0, 60.0, 'Secondary zone with bulk capacity'],
        ['Z-DSP', 'Dispatch Zone', 'Dispatch', '#ef4444', 75.0, 30.0, 10.0, 60.0, 'Outbound shipping staging line']
    ];

    $stmtEnt = $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, ?, null)");
    $stmtTrans = $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z, rotation_x, rotation_y, rotation_z, scale_x, scale_y, scale_z) VALUES (?, ?, 0.0, ?, 0, 0, 0, 1, 1, 1)");
    $stmtGeom = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape) VALUES (?, ?, ?, 0.0, 'rectangle')");
    $stmtRend = $pdo->prepare("INSERT INTO entity_render (entity_id, material, layer, visible, color) VALUES (?, 'zone', 'zones', 1, ?)");
    $stmtMeta = $pdo->prepare("INSERT INTO entity_metadata (entity_id, name, description, tags) VALUES (?, ?, ?, 'zone')");

    $stmtZone = $pdo->prepare("INSERT INTO warehouse_zones (zone_id, zone_code, zone_name, zone_type, status, priority, level) VALUES (?, ?, ?, ?, 'Active', 1, 0)");
    $stmtZoneConst = $pdo->prepare("INSERT INTO zone_constraints (zone_id, min_area, max_area, temperature, humidity, forklift_access, pedestrian_access) VALUES (?, 0.0, 2000.0, 20.0, 40.0, 1, 1)");
    $stmtZoneStats = $pdo->prepare("INSERT INTO zone_statistics (zone_id, total_area, usable_area) VALUES (?, ?, ?)");

    foreach ($zones as $z) {
        $zoneId = $z[0] . '-' . $warehouseId;
        $area = $z[6] * $z[7];

        $stmtEnt->execute([$zoneId, $warehouseId, 'zone']);
        $stmtTrans->execute([$zoneId, $z[4], $z[5]]);
        $stmtGeom->execute([$zoneId, $z[6], $z[7]]);
        $stmtRend->execute([$zoneId, $z[3]]);
        $stmtMeta->execute([$zoneId, $z[1], $z[8]]);

        $stmtZone->execute([$zoneId, $z[0], $z[1], $z[2]]);
        $stmtZoneConst->execute([$zoneId]);
        $stmtZoneStats->execute([$zoneId, $area, $area]);
    }
    echo "✔ Created 4 layout zones.\n";

    // 5. Create Racks, Shelves, Slots
    $racks = [
        ['R-A1', 'RACK-A1', 'Z-ST1-' . $warehouseId, 30.0, 15.0],
        ['R-A2', 'RACK-A2', 'Z-ST1-' . $warehouseId, 30.0, 45.0],
        ['R-B1', 'RACK-B1', 'Z-ST2-' . $warehouseId, 60.0, 30.0]
    ];

    $stmtRack = $pdo->prepare("INSERT INTO warehouse_racks (rack_id, zone_id, rack_type, status) VALUES (?, ?, 'Selective Pallet Rack', 'Available')");
    $stmtRackConf = $pdo->prepare("INSERT INTO rack_configuration (rack_id, levels, depth, capacity, max_weight, rack_material, aisle_width) VALUES (?, 4, 1.5, 24, 8000.0, 'steel', 3.2)");
    $stmtShelf = $pdo->prepare("INSERT INTO warehouse_shelves (shelf_id, rack_id, shelf_number, capacity, status) VALUES (?, ?, ?, 6, 'Available')");
    $stmtSlot = $pdo->prepare("INSERT INTO warehouse_slots (slot_id, shelf_id, slot_code, position_index, capacity, occupied) VALUES (?, ?, ?, ?, 1, 0)");

    // Seeder placeholder for created slots to place inventory into them later
    $createdSlots = [];

    foreach ($racks as $r) {
        $rackId = $r[0] . '-' . $warehouseId;
        
        // Entity, Geometry, Transform, Render, Meta
        $stmtEnt->execute([$rackId, $warehouseId, 'rack']);
        $stmtTrans->execute([$rackId, $r[3], $r[4]]);
        
        // geometry: length=12.0, width=1.5, height=6.0
        $stmtGeom->execute([$rackId, 12.0, 1.5]);
        $pdo->prepare("UPDATE entity_geometry SET height = 6.0 WHERE entity_id = ?")->execute([$rackId]);
        
        $stmtRend->execute([$rackId, '#fbbf24']); // Yellow rack frame
        $stmtMeta->execute([$rackId, $r[1], 'Heavy duty selective rack block']);
        
        $stmtRack->execute([$rackId, $r[2]]);
        $stmtRackConf->execute([$rackId]);

        // Build 4 Shelves inside this Rack
        for ($level = 1; $level <= 4; $level++) {
            $shelfId = "S-" . $r[0] . "-L" . $level . "-" . $warehouseId;
            $shelfY = 0.5 + ($level - 1) * 1.5;

            // Shelf Entity
            $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, 'shelf', ?)")->execute([$shelfId, $warehouseId, $rackId]);
            $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z) VALUES (?, ?, ?, ?)")->execute([$shelfId, $r[3], $shelfY, $r[4]]);
            $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height) VALUES (?, 12.0, 1.5, 0.1)")->execute([$shelfId]);
            $pdo->prepare("INSERT INTO entity_render (entity_id, color) VALUES (?, '#64748b')")->execute([$shelfId]);
            $pdo->prepare("INSERT INTO entity_metadata (entity_id, name) VALUES (?, ?)")->execute([$shelfId, "Level " . $level]);

            $stmtShelf->execute([$shelfId, $rackId, $level]);

            // Build 6 Slots per Shelf
            for ($pos = 1; $pos <= 6; $pos++) {
                $slotId = "SL-" . $r[0] . "-L" . $level . "-P" . $pos . "-" . $warehouseId;
                $slotX = ($r[3] - 5.0) + ($pos - 1) * 2.0;

                // Slot Entity
                $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, 'slot', ?)")->execute([$slotId, $warehouseId, $shelfId]);
                $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z) VALUES (?, ?, ?, ?)")->execute([$slotId, $slotX, $shelfY + 0.1, $r[4]]);
                $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height) VALUES (?, 1.8, 1.3, 1.2)")->execute([$slotId]);
                $pdo->prepare("INSERT INTO entity_render (entity_id, color) VALUES (?, '#475569')")->execute([$slotId]);
                
                $slotCode = $r[0] . "-L" . $level . "-P" . $pos . "-" . $warehouseId;
                $pdo->prepare("INSERT INTO entity_metadata (entity_id, name) VALUES (?, ?)")->execute([$slotId, $slotCode]);

                $stmtSlot->execute([$slotId, $shelfId, $slotCode, $pos]);

                $createdSlots[] = [
                    'id' => $slotId,
                    'code' => $slotCode
                ];
            }
        }
    }
    echo "✔ Generated 3 racks with 12 shelves and 72 storage slots.\n";

    // 6. Seed WES Inventory loaded directly into slots
    echo "ℹ Seeding inventory items...\n";
    $inventoryItems = [
        ['SKU-1001', 5, 'BATCH-001', date('Y-m-d', strtotime('+12 months'))],
        ['SKU-1002', 8, 'BATCH-002', date('Y-m-d', strtotime('+18 months'))],
        ['SKU-1003', 10, 'BATCH-003', date('Y-m-d', strtotime('+3 months'))],
        ['SKU-1004', 3, 'BATCH-004', date('Y-m-d', strtotime('+24 months'))]
    ];

    $stmtInvLoc = $pdo->prepare("INSERT INTO inventory_locations (warehouse_id, entity_slot_id, product_id, batch_id, quantity, status) VALUES (?, ?, ?, ?, ?, 'Available')");
    $stmtInvBatch = $pdo->prepare("INSERT INTO inventory_batches (product_id, batch_number, expiry_date) VALUES (?, ?, ?)");

    $productPlacements = [];

    foreach ($createdSlots as $index => $slot) {
        $inv = $inventoryItems[$index % count($inventoryItems)];

        // Create Batch
        $stmtInvBatch->execute([$inv[0], $inv[2], $inv[3]]);
        $batchId = $pdo->lastInsertId();

        // Create Stock Location
        $stmtInvLoc->execute([$warehouseId, $slot['id'], $inv[0], $batchId, $inv[1]]);

        // Mark Slot as occupied
        $pdo->prepare("UPDATE warehouse_slots SET occupied = 1 WHERE slot_id = ?")->execute([$slot['id']]);

        // Add 3D placement mapping
        $productPlacements[] = [
            'id' => 'PL-' . $slot['id'],
            'sku' => $inv[0],
            'slotId' => $slot['id']
        ];
    }
    echo "✔ Loaded database inventory into all " . count($createdSlots) . " slots.\n";

    // Update warehouse_settings workspace_json to include product placements and product library definitions
    $workspaceJson = json_encode([
        'units' => 'm',
        'backgroundColor' => '#0c0f1d',
        'productLibrary' => [
            ['sku' => 'SKU-1001', 'name' => 'Premium Tech Gizmo', 'category' => 'Electronics', 'color' => '#3b82f6', 'width' => 0.6, 'height' => 0.5, 'depth' => 0.6, 'shape_3d' => 'box'],
            ['sku' => 'SKU-1002', 'name' => 'Industrial Flammable Solvent', 'category' => 'Chemicals', 'color' => '#ef4444', 'width' => 0.6, 'height' => 0.9, 'depth' => 0.6, 'shape_3d' => 'cylinder'],
            ['sku' => 'SKU-1003', 'name' => 'Medical Vaccine Dose', 'category' => 'Pharma', 'color' => '#a855f7', 'width' => 0.4, 'height' => 0.4, 'depth' => 0.4, 'shape_3d' => 'box'],
            ['sku' => 'SKU-1004', 'name' => 'Standard Pallet Cargo', 'category' => 'General', 'color' => '#eab308', 'width' => 1.2, 'height' => 1.0, 'depth' => 1.0, 'shape_3d' => 'box']
        ],
        'productPlacements' => $productPlacements,
        'cameraBookmarks' => [
            ['name' => 'Overview', 'position' => ['x' => 40.0, 'y' => 38.0, 'z' => 72.0], 'target' => ['x' => 40.0, 'y' => 0.0, 'z' => 30.0]]
        ]
    ]);

    $pdo->prepare("UPDATE warehouse_settings SET workspace_json = ? WHERE warehouse_id = ?")->execute([$workspaceJson, $warehouseId]);
    echo "✔ Configured 3D workspace settings with product models and placements.\n";

    // 7. Seed WES Fleet, Workers, Docks, Equipment
    echo "ℹ Seeding operations fleet, workers, and accessories...\n";
    
    // Seed Vehicles
    $stmtV = $pdo->prepare("INSERT INTO fleet_vehicles (id, warehouse_id, vehicle_code, vehicle_type, status, battery_level, current_x, current_z) VALUES (?, ?, ?, ?, 'Available', 100, ?, ?)");
    $stmtV->execute(['V-01-' . $warehouseId, $warehouseId, 'FL-01-' . $warehouseId, 'Forklift', 5.0, 5.0]);
    $stmtV->execute(['V-02-' . $warehouseId, $warehouseId, 'AGV-01-' . $warehouseId, 'AGV', 15.0, 15.0]);
    $stmtV->execute(['V-03-' . $warehouseId, $warehouseId, 'RT-01-' . $warehouseId, 'Reach Truck', 25.0, 20.0]);

    // Seed Workers
    $stmtW = $pdo->prepare("INSERT INTO warehouse_workers (id, warehouse_id, employee_id, role, status, shift, current_zone, current_x, current_z) VALUES (?, ?, ?, ?, 'Available', 'Morning', ?, ?, ?)");
    $stmtW->execute(['W-01-' . $warehouseId, $warehouseId, 'EMP-101-' . $warehouseId, 'Picker', 'Storage Zone 1', 35.0, 15.0]);
    $stmtW->execute(['W-02-' . $warehouseId, $warehouseId, 'EMP-102-' . $warehouseId, 'Picker', 'Storage Zone 2', 65.0, 25.0]);
    $stmtW->execute(['W-03-' . $warehouseId, $warehouseId, 'EMP-103-' . $warehouseId, 'Loader', 'Receiving Dock', 10.0, 5.0]);

    // Seed dock doors
    $stmtD = $pdo->prepare("INSERT INTO dock_doors (id, warehouse_id, dock_code, dock_type, status) VALUES (?, ?, ?, ?, 'Available')");
    $stmtD->execute(['DK-01-' . $warehouseId, $warehouseId, 'DOCK-A1-' . $warehouseId, 'Inbound']);
    $stmtD->execute(['DK-02-' . $warehouseId, $warehouseId, 'DOCK-A2-' . $warehouseId, 'Inbound']);
    $stmtD->execute(['DK-03-' . $warehouseId, $warehouseId, 'DOCK-B1-' . $warehouseId, 'Outbound']);

    // Seed Charging stations
    $stmtC = $pdo->prepare("INSERT INTO charging_stations (station_id, warehouse_id, location_x, location_z, status) VALUES (?, ?, ?, ?, 'Available')");
    $stmtC->execute(['CS-01-' . $warehouseId, $warehouseId, 5.0, 2.0]);
    $stmtC->execute(['CS-02-' . $warehouseId, $warehouseId, 10.0, 2.0]);

    // Seed Equipment Assets
    $stmtEq = $pdo->prepare("INSERT INTO equipment_assets (asset_id, warehouse_id, type, status, assigned_to, location_x, location_z) VALUES (?, ?, ?, 'Available', ?, ?, ?)");
    $stmtEq->execute(['EQ-1001-' . $warehouseId, $warehouseId, 'Handheld Scanner', 'W-01-' . $warehouseId, 35.0, 15.0]);
    $stmtEq->execute(['EQ-1002-' . $warehouseId, $warehouseId, 'RF Terminal', 'W-02-' . $warehouseId, 65.0, 25.0]);

    echo "✔ Seeded fleet and workers.\n";

    $pdo->commit();
    echo "\n✔ SUCCESS: Pre-configured warehouse successfully created! Warehouse ID: $warehouseId.\n";

} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo "\n❌ ERROR: " . $e->getMessage() . "\n";
}
