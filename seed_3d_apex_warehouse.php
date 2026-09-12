<?php
/**
 * seed_3d_apex_warehouse.php
 *
 * Creates a NEW warehouse ("OmniStock Apex Distribution Center", WH-APEX-01)
 * whose dataset mirrors the 3D Digital Twin scene built in
 * assets/js/3d/scene/WarehouseScene.js:
 *   - Structure: 38m x 28m x 8.5m
 *   - 12 rack bays (101-112) across 4 aisles/zones (Storage A, Storage B,
 *     Cold Storage, Bulk Storage) with the exact capacities used by the scene
 *   - 144 storage slots, 72 loaded pallets = 14,400 inventory units
 *     (matches dashboard: 72 loaded / 144 max slots, 288 cartons, 50% capacity)
 *   - 3 AGV forklifts (AGV-01/02/03), 2 conveyors, 6 dock doors + 7 trucks,
 *     3 workers
 */

header('Content-Type: text/plain; charset=UTF-8');

$host = 'localhost';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';
$db = 'omnistock_twin';

echo "=== OmniStock Apex (3D Scene) Warehouse Seed ===\n\n";

try {
    $dsn = "mysql:host=$host;dbname=$db;charset=$charset";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];
    $pdo = new PDO($dsn, $user, $pass, $options);
    echo "Connected to '$db'.\n";

    $pdo->beginTransaction();

    // ------------------------------------------------------------------
    // 0. Idempotency: drop previous Apex warehouse (cascade cleans children)
    // ------------------------------------------------------------------
    $stmt = $pdo->prepare("SELECT id FROM warehouses WHERE warehouse_code = 'WH-APEX-01'");
    $stmt->execute();
    if ($old = $stmt->fetch()) {
        $pdo->prepare("DELETE FROM warehouses WHERE id = ?")->execute([$old['id']]);
        echo "Removed previous WH-APEX-01 (id {$old['id']}).\n";
    }

    // ------------------------------------------------------------------
    // 1. Warehouse
    // ------------------------------------------------------------------
    $pdo->prepare("INSERT INTO warehouses (warehouse_code, warehouse_name, type, status, shape)
                   VALUES ('WH-APEX-01', 'OmniStock Apex Distribution Center', 'Distribution Center', 'Active', 'rectangle')")
        ->execute();
    $whId = $pdo->lastInsertId();
    echo "Created warehouse (id $whId).\n";

    // 2. Settings
    $workspaceJson = json_encode([
        'units' => 'm',
        'backgroundColor' => '#0c0f1d',
        'productLibrary' => [
            ['sku' => 'SKU-1001', 'name' => 'Samsung 55" QLED 4K Smart TV', 'category' => 'Electronics', 'color' => '#3b82f6', 'width' => 0.6, 'height' => 0.5, 'depth' => 0.6, 'shape_3d' => 'box'],
            ['sku' => 'SKU-1002', 'name' => 'Industrial Flammable Solvent 25L', 'category' => 'Chemicals', 'color' => '#ef4444', 'width' => 0.6, 'height' => 0.9, 'depth' => 0.6, 'shape_3d' => 'cylinder'],
            ['sku' => 'SKU-1003', 'name' => 'Cold-Chain Vaccine 10ml Vial', 'category' => 'Pharma', 'color' => '#a855f7', 'width' => 0.4, 'height' => 0.4, 'depth' => 0.4, 'shape_3d' => 'box'],
            ['sku' => 'SKU-1004', 'name' => 'Standard Palletized Cartons 40x40', 'category' => 'General', 'color' => '#eab308', 'width' => 1.2, 'height' => 1.0, 'depth' => 1.0, 'shape_3d' => 'box']
        ],
        'cameraBookmarks' => [
            ['name' => 'Overview', 'position' => ['x' => 0.0, 'y' => 26.0, 'z' => 34.0], 'target' => ['x' => 0.0, 'y' => 0.0, 'z' => 0.0]]
        ]
    ]);
    $pdo->prepare("INSERT INTO warehouse_settings
                   (warehouse_id, grid_size, grid_visible, theme, measurement_unit, camera_mode, default_zoom, snap_to_grid, workspace_json, show_coordinates, show_compass, show_measurements)
                   VALUES (?, 1.0, 1, 'dark', 'm', 'perspective', 1.0, 1, ?, 1, 1, 1)")
        ->execute([$whId, $workspaceJson]);

    // 3. Measurements (match 3D WarehouseObject: 38 x 28 x 8.5)
    $area = 38.0 * 28.0;
    $volume = $area * 8.5;
    $pdo->prepare("INSERT INTO warehouse_measurements (warehouse_id, length, width, height, area, volume, usable_area, reserved_area, storage_area, free_area)
                   VALUES (?, 38.0, 28.0, 8.5, ?, ?, 1064.0, 55.0, 660.0, 349.0)")
        ->execute([$whId, $area, $volume]);

    // ------------------------------------------------------------------
    // 4. Rename the 4 shared products to realistic items (matches 3D scene)
    // ------------------------------------------------------------------
    $productUpdates = [
        ['SKU-1001', 'Samsung 55" QLED 4K Smart TV', 1, 18.5, 'Medium', 'Heavy', 'A', 'X', 'Ambient', 'None', 1, 'High', 'FIFO'],
        ['SKU-1002', 'Industrial Flammable Solvent 25L', 2, 22.0, 'Medium', 'Heavy', 'B', 'Y', 'Ambient', 'Flammable Liquid', 0, 'Medium', 'FIFO'],
        ['SKU-1003', 'Cold-Chain Vaccine 10ml Vial', 3, 1.2, 'Small', 'Light', 'A', 'X', 'Cold (-20°C)', 'None', 1, 'High', 'FEFO'],
        ['SKU-1004', 'Standard Palletized Cartons 40x40', 4, 14.0, 'Large', 'Heavy', 'C', 'Z', 'Ambient', 'None', 0, 'Low', 'FIFO']
    ];
    $stmtUpd = $pdo->prepare("UPDATE products SET name = ?, profile_id = ?, weight = ?, size_class = ?, weight_class = ?,
                              abc_class = ?, xyz_class = ?, temperature_requirement = ?, hazard_classification = ?, fragile = ?,
                              turnover_rate = ?, expiry_requirement = ? WHERE sku = ?");
    foreach ($productUpdates as $p) {
        $stmtUpd->execute([$p[1], $p[2], $p[3], $p[4], $p[5], $p[6], $p[7], $p[8], $p[9], $p[10], $p[11], $p[12], $p[0]]);
    }
    echo "Updated 4 products to realistic names.\n";

    // ------------------------------------------------------------------
    // 5. Zones (scene coordinates, warehouse spans x[-19..19] z[-14..14])
    // ------------------------------------------------------------------
    $zones = [
        ['Z-REC', 'Z-REC', 'Receiving Zone', 'Receiving', '#10b981', -19.0, -13.0, -14.0, 14.0, 0.30, 20.0, 40.0],
        ['Z-ST-A', 'Z-ST-A', 'Storage Zone A', 'Storage', '#3b82f6', -13.5, -8.5, -7.5, 3.5, 0.67, 20.0, 45.0],
        ['Z-ST-B', 'Z-ST-B', 'Storage Zone B', 'Storage', '#8b5cf6', -7.0, -2.0, -7.5, 3.5, 0.50, 20.0, 45.0],
        ['Z-CLD', 'Z-CLD', 'Cold Storage', 'Cold Storage', '#06b6d4', -0.5, 4.5, -7.5, 3.5, 0.50, -20.0, 30.0],
        ['Z-BLK', 'Z-BLK', 'Bulk Storage', 'Bulk Storage', '#f59e0b', 6.0, 11.0, -7.5, 3.5, 0.33, 18.0, 40.0],
        ['Z-DSP', 'Z-DSP', 'Dispatch Zone', 'Dispatch', '#ef4444', 13.0, 19.0, -14.0, 14.0, 0.25, 20.0, 40.0]
    ];

    $stmtEntAny = $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, ?, ?)");
    $stmtEnt   = $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, 'zone', null)");
    $stmtTrans = $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z, rotation_x, rotation_y, rotation_z, scale_x, scale_y, scale_z) VALUES (?, ?, 0.0, ?, 0, 0, 0, 1, 1, 1)");
    $stmtGeom  = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape, points_json) VALUES (?, ?, ?, 0.0, 'polygon', ?)");
    $stmtRend  = $pdo->prepare("INSERT INTO entity_render (entity_id, material, layer, visible, color) VALUES (?, 'zone', 'zones', 1, ?)");
    $stmtMeta  = $pdo->prepare("INSERT INTO entity_metadata (entity_id, name, description, tags) VALUES (?, ?, ?, 'zone')");
    $stmtZone  = $pdo->prepare("INSERT INTO warehouse_zones (zone_id, zone_code, zone_name, zone_type, status, priority, level) VALUES (?, ?, ?, ?, 'Active', 1, 0)");
    $stmtCon   = $pdo->prepare("INSERT INTO zone_constraints (zone_id, min_area, max_area, temperature, humidity, fire_rating, forklift_access, pedestrian_access, reserved_margin) VALUES (?, 0.0, 400.0, ?, ?, 'standard', 1, 1, 0.5)");
    $stmtStats = $pdo->prepare("INSERT INTO zone_statistics (zone_id, total_area, usable_area, occupied_area, free_area, utilization) VALUES (?, ?, ?, ?, ?, ?)");

    $zoneAreas = [];
    foreach ($zones as $z) {
        [$id, $code, $name, $type, $color, $x1, $x2, $z1, $z2, $util, $temp, $hum] = $z;
        $cx = ($x1 + $x2) / 2;
        $cz = ($z1 + $z2) / 2;
        $len = $x2 - $x1;
        $wid = $z2 - $z1;
        $area = $len * $wid;
        $polygon = json_encode([['x' => $x1, 'z' => $z1], ['x' => $x2, 'z' => $z1], ['x' => $x2, 'z' => $z2], ['x' => $x1, 'z' => $z2]]);

        $stmtEnt->execute([$id, $whId]);
        $stmtTrans->execute([$id, $cx, $cz]);
        $stmtGeom->execute([$id, $len, $wid, $polygon]);
        $stmtRend->execute([$id, $color]);
        $stmtMeta->execute([$id, $name, $type . ' area for Apex DC']);
        $stmtZone->execute([$id, $code, $name, $type]);
        $stmtCon->execute([$id, $temp, $hum]);
        $occupied = round($area * $util, 1);
        $stmtStats->execute([$id, $area, $area, $occupied, round($area - $occupied, 1), $util]);
        $zoneAreas[$id] = ['area' => $area, 'util' => $util];
    }
    echo "Created 6 zones.\n";

    // Zone adjacency relationships
    $stmtRel = $pdo->prepare("INSERT INTO zone_relationships (zone_id, related_zone_id, relationship, distance) VALUES (?, ?, ?, ?)");
    $rels = [
        ['Z-REC', 'Z-ST-A', 'adjacent', 2.0], ['Z-REC', 'Z-ST-B', 'adjacent', 2.0],
        ['Z-ST-A', 'Z-ST-B', 'adjacent', 1.5], ['Z-ST-B', 'Z-CLD', 'adjacent', 1.5],
        ['Z-CLD', 'Z-BLK', 'adjacent', 1.5], ['Z-BLK', 'Z-DSP', 'adjacent', 1.5],
        ['Z-ST-A', 'Z-CLD', 'path', 5.0], ['Z-ST-B', 'Z-DSP', 'path', 6.0]
    ];
    foreach ($rels as $r) $stmtRel->execute($r);

    // Workflow graph (material flow)
    $stmtWf = $pdo->prepare("INSERT INTO workflow_graph (warehouse_id, from_zone, to_zone, priority, distance) VALUES (?, ?, ?, ?, ?)");
    $flows = [
        ['Z-REC', 'Z-ST-A', 1, 4.0], ['Z-REC', 'Z-CLD', 2, 5.0],
        ['Z-ST-A', 'Z-ST-B', 3, 3.0], ['Z-ST-B', 'Z-DSP', 4, 6.0],
        ['Z-BLK', 'Z-DSP', 5, 4.0], ['Z-CLD', 'Z-DSP', 6, 7.0]
    ];
    foreach ($flows as $f) $stmtWf->execute(array_merge([$whId], $f));

    // ------------------------------------------------------------------
    // 6. Racks 101-112 (exact scene configs), 4 levels x 3 slots = 144 slots
    // ------------------------------------------------------------------
    $racks = [
        // id, name, zone, capacity, x, z, status
        ['RACK-101', 'Rack R-101', 'Z-ST-A', 2000, -11.0, -6.5, 'Operational'],
        ['RACK-102', 'Rack R-102', 'Z-ST-A', 2500, -11.0, -2.0, 'Operational'],
        ['RACK-103', 'Rack R-103', 'Z-ST-A', 2500, -11.0,  2.5, 'Operational'],
        ['RACK-104', 'Rack R-104', 'Z-ST-B', 1800,  -4.5, -6.5, 'Operational'],
        ['RACK-105', 'Rack R-105', 'Z-ST-B', 2200,  -4.5, -2.0, 'Operational'],
        ['RACK-106', 'Rack R-106', 'Z-ST-B', 2200,  -4.5,  2.5, 'Operational'],
        ['RACK-107', 'Rack R-107', 'Z-CLD', 1500,   2.0, -6.5, 'Operational'],
        ['RACK-108', 'Rack R-108', 'Z-CLD', 1500,   2.0, -2.0, 'Operational'],
        ['RACK-109', 'Rack R-109', 'Z-CLD', 1500,   2.0,  2.5, 'Operational'],
        ['RACK-110', 'Rack R-110', 'Z-BLK', 3000,   8.5, -6.5, 'Operational'],
        ['RACK-111', 'Rack R-111', 'Z-BLK', 3000,   8.5, -2.0, 'Operational'],
        ['RACK-112', 'Rack R-112', 'Z-BLK', 3000,   8.5,  2.5, 'Operational']
    ];
    // Pallets to load per rack (matches dashboard zone utilization 67/50/50/33)
    $loadCounts = ['RACK-101' => 8, 'RACK-102' => 8, 'RACK-103' => 8,
                   'RACK-104' => 6, 'RACK-105' => 6, 'RACK-106' => 6,
                   'RACK-107' => 6, 'RACK-108' => 6, 'RACK-109' => 6,
                   'RACK-110' => 4, 'RACK-111' => 4, 'RACK-112' => 4];
    // Which SKU each rack stores
    $rackSku = ['RACK-101' => 'SKU-1001', 'RACK-102' => 'SKU-1004', 'RACK-103' => 'SKU-1001',
                'RACK-104' => 'SKU-1004', 'RACK-105' => 'SKU-1001', 'RACK-106' => 'SKU-1004',
                'RACK-107' => 'SKU-1003', 'RACK-108' => 'SKU-1003', 'RACK-109' => 'SKU-1003',
                'RACK-110' => 'SKU-1002', 'RACK-111' => 'SKU-1004', 'RACK-112' => 'SKU-1002'];

    $stmtRack   = $pdo->prepare("INSERT INTO warehouse_racks (rack_id, zone_id, rack_type, status, level) VALUES (?, ?, 'Selective Pallet Rack', ?, 0)");
    $stmtRackCf = $pdo->prepare("INSERT INTO rack_configuration (rack_id, levels, slots_per_shelf, depth, capacity, max_weight, rack_material, aisle_width) VALUES (?, 4, 3, 1.2, ?, 12000.0, 'steel', 3.2)");
    $stmtRackGeo = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape) VALUES (?, ?, ?, ?, 'rectangle')");
    $stmtRackTrans = $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z, rotation_x, rotation_y, rotation_z, scale_x, scale_y, scale_z) VALUES (?, ?, 0.0, ?, 0, 0, 0, 1, 1, 1)");
    $stmtShelf  = $pdo->prepare("INSERT INTO warehouse_shelves (shelf_id, rack_id, shelf_number, capacity, status) VALUES (?, ?, ?, 3, 'Available')");
    $stmtSlot   = $pdo->prepare("INSERT INTO warehouse_slots (slot_id, shelf_id, slot_code, position_index, capacity, occupied) VALUES (?, ?, ?, ?, 1, 0)");

    $loadedSlots = [];
    $rackPos = [];

    foreach ($racks as $r) {
        [$rackId, $name, $zoneId, $capacity, $x, $z, $status] = $r;

        $stmtEntAny->execute([$rackId, $whId, 'rack', $zoneId]);
        $stmtRackTrans->execute([$rackId, $x, $z]);
        $stmtRackGeo->execute([$rackId, 4.2, 1.2, 6.0]);
        $stmtRend->execute([$rackId, '#fbbf24']);
        $stmtMeta->execute([$rackId, $name, $capacity . ' kg capacity selective pallet rack']);
        $stmtRack->execute([$rackId, $zoneId, $status]);
        $stmtRackCf->execute([$rackId, $capacity]);
        $rackPos[$rackId] = ['x' => $x, 'z' => $z, 'load' => $loadCounts[$rackId], 'sku' => $rackSku[$rackId]];

        // 4 shelf levels x 3 slots
        for ($level = 1; $level <= 4; $level++) {
            $shelfId = "SH-$rackId-L$level";
            $shelfY = 0.5 + ($level - 1) * 1.5;

            $stmtEntAny->execute([$shelfId, $whId, 'shelf', $rackId]);
            $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z) VALUES (?, ?, ?, ?)")->execute([$shelfId, $x, $shelfY, $z]);
            $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height) VALUES (?, 4.2, 1.2, 0.1)")->execute([$shelfId]);
            $pdo->prepare("INSERT INTO entity_render (entity_id, color) VALUES (?, '#64748b')")->execute([$shelfId]);
            $pdo->prepare("INSERT INTO entity_metadata (entity_id, name) VALUES (?, ?)")->execute([$shelfId, "Level $level"]);
            $stmtShelf->execute([$shelfId, $rackId, $level]);

            for ($pos = 1; $pos <= 3; $pos++) {
                $slotId = "SL-$rackId-L$level-P$pos";
                $slotZ = $z - 1.4 + ($pos - 1) * 1.4;

                $stmtEntAny->execute([$slotId, $whId, 'slot', $shelfId]);
                $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z) VALUES (?, ?, ?, ?)")->execute([$slotId, $x, $shelfY + 0.1, $slotZ]);
                $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height) VALUES (?, 1.4, 1.2, 1.2)")->execute([$slotId]);
                $pdo->prepare("INSERT INTO entity_render (entity_id, color) VALUES (?, '#475569')")->execute([$slotId]);

                $slotCode = "RACK-" . substr($rackId, 5) . "-L$level-P$pos";
                $pdo->prepare("INSERT INTO entity_metadata (entity_id, name) VALUES (?, ?)")->execute([$slotId, $slotCode]);
                $stmtSlot->execute([$slotId, $shelfId, $slotCode, $pos]);

                $loadedSlots[$slotId] = [
                    'code' => $slotCode,
                    'rack' => $rackId,
                    'index' => ($level - 1) * 3 + $pos
                ];
            }
        }
    }
    echo "Created 12 racks, 48 shelves, 144 slots.\n";

    // ------------------------------------------------------------------
    // 7. Aisles (corridors between rack rows)
    // ------------------------------------------------------------------
    $aisles = [
        ['AIS-1', 'Main Aisle A-B', 'Z-ST-A', -8.5, -7.0, 3.2],
        ['AIS-2', 'Main Aisle B-Cold', 'Z-ST-B', -2.0, -0.5, 3.2],
        ['AIS-3', 'Main Aisle Cold-Bulk', 'Z-CLD', 4.5, 6.0, 3.2],
        ['AIS-4', 'Arterial Aisle', 'Z-BLK', 11.5, 13.0, 4.5]
    ];
    $stmtAisle = $pdo->prepare("INSERT INTO aisle_network (aisle_id, zone_id, width, direction, forklift_type, speed_limit) VALUES (?, ?, ?, 'both', 'counterbalance', 8.0)");
    $stmtAisleGeo = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape) VALUES (?, ?, ?, 0.1, 'rectangle')");
    foreach ($aisles as $a) {
        [$aid, $aname, $zoneId, $ax1, $ax2, $aw] = $a;
        $cx = ($ax1 + $ax2) / 2;
        $stmtEntAny->execute([$aid, $whId, 'aisle', null]);
        $stmtRackTrans->execute([$aid, $cx, 0.0]);
        $stmtAisleGeo->execute([$aid, $ax2 - $ax1, 28.0]);
        $stmtRend->execute([$aid, '#334155']);
        $stmtMeta->execute([$aid, $aname, 'Forklift corridor']);
        $stmtAisle->execute([$aid, $zoneId, $aw]);
    }
    echo "Created 4 aisles.\n";

    // ------------------------------------------------------------------
    // 8. Reserved expansion area
    // ------------------------------------------------------------------
    $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES ('RSV-EXP', ?, 'reservation', null)")->execute([$whId]);
    $rsvPoly = json_encode([['x' => 6.0, 'z' => -14.0], ['x' => 11.0, 'z' => -14.0], ['x' => 11.0, 'z' => -7.5], ['x' => 6.0, 'z' => -7.5]]);
    $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z) VALUES ('RSV-EXP', 8.5, 0.0, -10.75)")->execute();
    $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape, points_json) VALUES ('RSV-EXP', 5.0, 6.5, 0.0, 'polygon', ?)")->execute([$rsvPoly]);
    $pdo->prepare("INSERT INTO entity_render (entity_id, material, layer, visible, color) VALUES ('RSV-EXP', 'reservation', 'reservations', 1, '#94a3b8')")->execute();
    $pdo->prepare("INSERT INTO entity_metadata (entity_id, name, description, tags) VALUES ('RSV-EXP', 'Expansion Area', 'Reserved for future racking expansion', 'reserved')")->execute();
    $pdo->prepare("INSERT INTO reservation_areas (reservation_id, locked, level) VALUES ('RSV-EXP', 1, 0)")->execute();

    // Optimization rules
    $stmtRule = $pdo->prepare("INSERT INTO optimization_rules (warehouse_id, rule_name, rule_value) VALUES (?, ?, ?)");
    foreach ([['aisle_min_width', '3.2'], ['forklift_turning_radius', '2.8'], ['emergency_exit_clearance', '1.2'], ['expansion_reserved_pct', '10']] as $rule) {
        $stmtRule->execute([$whId, $rule[0], $rule[1]]);
    }

    // ------------------------------------------------------------------
    // 9. Inventory: 4 batches, 72 loaded slots x 200 units = 14,400 units
    // ------------------------------------------------------------------
    $batches = [
        ['SKU-1001', 'B-2026-0142', date('Y-m-d', strtotime('-60 days')), date('Y-m-d', strtotime('+24 months')), 'Samsung Logistics Distributors'],
        ['SKU-1002', 'B-2026-0188', date('Y-m-d', strtotime('-40 days')), date('Y-m-d', strtotime('+12 months')), 'ChemPure Industrial Supplies'],
        ['SKU-1003', 'B-2026-0210', date('Y-m-d', strtotime('-30 days')), date('Y-m-d', strtotime('+18 months')), 'GlobalMed Cold Chain'],
        ['SKU-1004', 'B-2026-0110', date('Y-m-d', strtotime('-90 days')), date('Y-m-d', strtotime('+36 months')), 'Apex Packaging Group']
    ];
    $batchIds = [];
    $stmtBatch = $pdo->prepare("INSERT INTO inventory_batches (product_id, batch_number, manufacture_date, expiry_date, supplier_id) VALUES (?, ?, ?, ?, ?)");
    foreach ($batches as $b) {
        $stmtBatch->execute([$b[0], $b[1], $b[2], $b[3], $b[4]]);
        $batchIds[$b[0]] = $pdo->lastInsertId();
    }

    $stmtLoc = $pdo->prepare("INSERT INTO inventory_locations (warehouse_id, entity_slot_id, product_id, batch_id, quantity, reserved_quantity, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $loaded = 0;
    foreach ($loadedSlots as $slotId => $info) {
        $rackId = $info['rack'];
        if ($info['index'] > $rackPos[$rackId]['load']) continue; // load first N slots per rack

        $sku = $rackPos[$rackId]['sku'];
        $quantity = 200;
        $status = 'Available';
        $reserved = 0;
        if ($loaded % 17 === 0) { $status = 'Reserved'; $reserved = 20; }
        if ($loaded % 41 === 0) { $status = 'Quarantine'; $reserved = 0; }

        $stmtLoc->execute([$whId, $slotId, $sku, $batchIds[$sku], $quantity, $reserved, $status]);
        $pdo->prepare("UPDATE warehouse_slots SET occupied = 1 WHERE slot_id = ?")->execute([$slotId]);
        $loaded++;
    }
    echo "Loaded $loaded pallets (quantity 200 each = " . ($loaded * 200) . " units).\n";

    // Inventory reservations
    $stmtResv = $pdo->prepare("INSERT INTO inventory_reservations (product_id, slot_id, reserved_quantity, order_id) VALUES (?, ?, ?, ?)");
    $reservedSlots = $pdo->query("SELECT entity_slot_id, product_id FROM inventory_locations WHERE warehouse_id = $whId AND reserved_quantity > 0 LIMIT 2")->fetchAll();
    foreach ($reservedSlots as $i => $rs) {
        $stmtResv->execute([$rs['product_id'], $rs['entity_slot_id'], 20, 'ORD-APX-10' . (21 + $i)]);
    }

    // Recent stock movements
    $moveSlots = $pdo->query("SELECT entity_slot_id FROM inventory_locations WHERE warehouse_id = $whId LIMIT 6")->fetchAll(PDO::FETCH_COLUMN);
    $stmtMov = $pdo->prepare("INSERT INTO inventory_movements (movement_type, product_id, from_slot, to_slot, quantity, performed_by, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $movements = [
        ['inbound', 'SKU-1004', null, $moveSlots[0], 200, 'Ahmed Hassan', date('Y-m-d 08:05:00')],
        ['inbound', 'SKU-1001', null, $moveSlots[1], 200, 'Ahmed Hassan', date('Y-m-d 08:40:00')],
        ['putaway', 'SKU-1004', $moveSlots[0], $moveSlots[2], 200, 'John Carter', date('Y-m-d 09:15:00')],
        ['putaway', 'SKU-1003', null, $moveSlots[3], 200, 'Maria Lopez', date('Y-m-d 09:50:00')],
        ['outbound', 'SKU-1001', $moveSlots[1], null, 200, 'John Carter', date('Y-m-d 10:20:00')],
        ['outbound', 'SKU-1002', $moveSlots[4], null, 200, 'Maria Lopez', date('Y-m-d 10:45:00')],
        ['adjustment', 'SKU-1004', $moveSlots[2], $moveSlots[2], 12, 'System', date('Y-m-d 11:10:00')],
        ['inbound', 'SKU-1003', null, $moveSlots[5], 200, 'Ahmed Hassan', date('Y-m-d 11:30:00')]
    ];
    foreach ($movements as $m) $stmtMov->execute($m);
    echo "Logged 8 stock movements.\n";

    // ------------------------------------------------------------------
    // 10. Fleet (3 AGVs from scene), workers (3), performance, docks, trucks
    // ------------------------------------------------------------------
    $agvs = [
        ['AGV-01-APX', 'AGV-01-APX', 'AGV', 'Moving', 88, -7.8, -4.2],
        ['AGV-02-APX', 'AGV-02-APX', 'AGV', 'Idle', 94, -1.2, 0.2],
        ['AGV-03-APX', 'AGV-03-APX', 'AGV', 'Moving', 91, 5.2, -4.2]
    ];
    $stmtV = $pdo->prepare("INSERT INTO fleet_vehicles (id, warehouse_id, vehicle_code, vehicle_type, status, battery_level, speed, capacity, current_x, current_z) VALUES (?, ?, ?, ?, ?, ?, 3.5, 1500.0, ?, ?)");
    foreach ($agvs as $v) {
        $stmtV->execute([$v[0], $whId, $v[1], $v[2], $v[3], $v[4], $v[5], $v[6]]);
    }
    echo "Created 3 AGVs.\n";

    $workers = [
        ['W-APX-01', 'EMP-1001-APX', 'John Carter', 'Picker', 'Available', 'Morning', 'Z-ST-A', -11.0, -4.0],
        ['W-APX-02', 'EMP-1002-APX', 'Maria Lopez', 'Picker', 'Available', 'Morning', 'Z-ST-B', -4.5, 0.0],
        ['W-APX-03', 'EMP-1003-APX', 'Ahmed Hassan', 'Loader', 'Available', 'Morning', 'Z-REC', -16.0, 0.0]
    ];
    $stmtW = $pdo->prepare("INSERT INTO warehouse_workers (id, warehouse_id, employee_id, role, status, shift, current_zone, current_x, current_z) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($workers as $w) {
        $stmtW->execute([$w[0], $whId, $w[1], $w[3], $w[4], $w[5], $w[6], $w[7], $w[8]]);
    }
    $stmtPerf = $pdo->prepare("INSERT INTO workforce_performance (worker_id, tasks_completed, distance_walked, pick_rate, utilization) VALUES (?, ?, ?, ?, ?)");
    $perfData = ['W-APX-01' => [156, 3.2, 34.0, 0.82], 'W-APX-02' => [178, 3.8, 41.0, 0.90], 'W-APX-03' => [89, 1.1, 0.0, 0.65]];
    foreach ($perfData as $wid => $d) $stmtPerf->execute(array_merge([$wid], $d));
    echo "Created 3 workers.\n";

    // Docks (left x=-22.8 inbound, right x=22.8 outbound, per scene)
    $docks = [
        ['DK-APX-01', 'DOCK-APX-A1', 'Inbound', 'TRK-401-APX'],
        ['DK-APX-02', 'DOCK-APX-A2', 'Inbound', 'TRK-402-APX'],
        ['DK-APX-03', 'DOCK-APX-A3', 'Inbound', 'TRK-403-APX'],
        ['DK-APX-04', 'DOCK-APX-B1', 'Outbound', 'TRK-404-APX'],
        ['DK-APX-05', 'DOCK-APX-B2', 'Outbound', 'TRK-405-APX'],
        ['DK-APX-06', 'DOCK-APX-B3', 'Outbound', 'TRK-406-APX']
    ];
    $stmtD = $pdo->prepare("INSERT INTO dock_doors (id, warehouse_id, dock_code, dock_type, status, current_truck) VALUES (?, ?, ?, ?, 'In Use', ?)");
    foreach ($docks as $d) $stmtD->execute([$d[0], $whId, $d[1], $d[2], $d[3]]);

    $trucks = [
        ['TRK-401-APX', 'TransGlobal Freight', -7.0, 'Docked'], ['TRK-402-APX', 'BlueLine Carriers', 0.0, 'Docked'],
        ['TRK-403-APX', 'Swiftline Logistics', 7.0, 'Docked'], ['TRK-404-APX', 'DHL Supply Chain', -7.0, 'Docked'],
        ['TRK-405-APX', 'Maersk Distribution', 0.0, 'Docked'], ['TRK-406-APX', 'FedEx Freight', 7.0, 'Docked'],
        ['TRK-407-APX', 'YellowRoad Lines', 24.0, 'Staging']
    ];
    $stmtT = $pdo->prepare("INSERT INTO truck_schedule (warehouse_id, truck_number, carrier, arrival_time, departure_time, assigned_dock, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
    foreach ($trucks as $i => $t) {
        $dockId = $i < 6 ? $docks[$i][0] : null;
        $stmtT->execute([$whId, $t[0], $t[1], date('Y-m-d 06:00:00', strtotime("+$i minutes")), date('Y-m-d 13:00:00'), $dockId, $t[3]]);
    }
    echo "Created 6 dock doors and 7 trucks.\n";

    // Charging stations & equipment (incl. 2 conveyors from scene)
    $stmtC = $pdo->prepare("INSERT INTO charging_stations (station_id, warehouse_id, location_x, location_z, status, queue_length) VALUES (?, ?, ?, ?, 'Available', 0)");
    foreach ([['CS-APX-01', -5.0, 5.0], ['CS-APX-02', 5.0, 5.0], ['CS-APX-03', 0.0, 6.0]] as $cs) $stmtC->execute([$cs[0], $whId, $cs[1], $cs[2]]);

    $equipment = [
        ['EQ-APX-CONV301', 'Roller Conveyor 301', 'Conveyor', 'W-APX-01', 13.5, -3.5],
        ['EQ-APX-CONV302', 'Roller Conveyor 302', 'Conveyor', 'W-APX-02', 13.5, 3.5],
        ['EQ-APX-SCN01', 'Handheld Scanner', 'Handheld Scanner', 'W-APX-01', -11.0, -4.0],
        ['EQ-APX-SCN02', 'Handheld Scanner', 'Handheld Scanner', 'W-APX-02', -4.5, 0.0],
        ['EQ-APX-RF01', 'RF Terminal', 'RF Terminal', 'W-APX-03', -16.0, 0.0]
    ];
    $stmtEq = $pdo->prepare("INSERT INTO equipment_assets (asset_id, warehouse_id, type, status, assigned_to, location_x, location_z) VALUES (?, ?, ?, 'Operational', ?, ?, ?)");
    foreach ($equipment as $eq) {
        $stmtEq->execute([$eq[0], $whId, $eq[2], $eq[3], $eq[4], $eq[5]]);
    }
    echo "Created 3 charging stations and 5 equipment assets.\n";

    // ------------------------------------------------------------------
    // 11. Missions & tasks
    // ------------------------------------------------------------------
    $pdo->prepare("INSERT INTO warehouse_missions (warehouse_id, mission_type, priority, status) VALUES (?, 'Inbound Receiving Wave 01', 'High', 'In Progress')")->execute([$whId]);
    $m1 = $pdo->lastInsertId();
    $pdo->prepare("INSERT INTO warehouse_missions (warehouse_id, mission_type, priority, status) VALUES (?, 'Outbound Pick Wave 02', 'Normal', 'In Progress')")->execute([$whId]);
    $m2 = $pdo->lastInsertId();

    $tasks = [
        ['T-APX-01', 'Receive TRK-401 trailer', 'Receiving', 'High', 'In Progress', 'W-APX-03', 'AGV-01-APX', -16.0, 0.0, -11.0, -6.5, $m1],
        ['T-APX-02', 'Putaway cartons to Rack 101', 'Putaway', 'High', 'In Progress', 'W-APX-01', 'AGV-01-APX', -11.0, -6.5, -11.0, -6.5, $m1],
        ['T-APX-03', 'Pick SKU-1004 for Order ORD-APX-1021', 'Picking', 'Normal', 'In Progress', 'W-APX-02', 'AGV-02-APX', -4.5, 0.0, 13.5, 0.0, $m2],
        ['T-APX-04', 'Stage outbound for Dock 4', 'Dispatch', 'Normal', 'Created', 'W-APX-03', 'AGV-03-APX', 13.5, 0.0, 22.8, 0.0, $m2]
    ];
    $stmtTask = $pdo->prepare("INSERT INTO warehouse_tasks (id, warehouse_id, task_type, priority, status, assigned_worker, assigned_vehicle, start_x, start_z, end_x, end_z) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($tasks as $t) $stmtTask->execute([$t[0], $whId, $t[2], $t[3], $t[4], $t[5], $t[6], $t[7], $t[8], $t[9], $t[10]]);
    $stmtMt = $pdo->prepare("INSERT INTO mission_tasks (mission_id, task_id, sequence) VALUES (?, ?, ?)");
    $stmtMt->execute([$m1, 'T-APX-01', 1]);
    $stmtMt->execute([$m1, 'T-APX-02', 2]);
    $stmtMt->execute([$m2, 'T-APX-03', 1]);
    $stmtMt->execute([$m2, 'T-APX-04', 2]);
    echo "Created 2 missions and 4 tasks.\n";

    // ------------------------------------------------------------------
    // 12. IoT devices, telemetry & alarms
    // ------------------------------------------------------------------
    $pdo->prepare("INSERT INTO device_groups (warehouse_id, group_name, group_description) VALUES (?, 'Environmental Monitoring', 'Cold chain and ambient climate sensors')")->execute([$whId]);
    $grpEnv = $pdo->lastInsertId();
    $pdo->prepare("INSERT INTO device_groups (warehouse_id, group_name, group_description) VALUES (?, 'Access & Tracking', 'RFID readers and dock trackers')")->execute([$whId]);
    $grpRf = $pdo->lastInsertId();

    $sensors = [
        ['SNS-APX-CLD01', 'TEMP-APX-CLD01', 'Temperature Sensor', 'Honeywell', 'v2.1', 'Online', 'Z-CLD', $grpEnv, 2.0, 4.0, -2.0],
        ['SNS-APX-CLD02', 'TEMP-APX-CLD02', 'Temperature Sensor', 'Honeywell', 'v2.1', 'Online', 'Z-CLD', $grpEnv, 2.0, 4.0, 2.0],
        ['SNS-APX-HUM01', 'HUM-APX-ST01', 'Humidity Sensor', 'Sensirion', 'v1.8', 'Online', 'Z-ST-A', $grpEnv, -11.0, 3.0, 0.0],
        ['SNS-APX-RFID01', 'RFID-APX-01', 'RFID Reader', 'Zebra', 'v5.0', 'Online', 'Z-REC', $grpRf, -16.0, 2.0, 0.0]
    ];
    $stmtS = $pdo->prepare("INSERT INTO sensor_devices (id, device_code, device_type, manufacturer, firmware, status, warehouse_id, zone_id, group_id, location_x, location_y, location_z) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($sensors as $s) $stmtS->execute([$s[0], $s[1], $s[2], $s[3], $s[4], $s[5], $whId, $s[6], $s[7], $s[8], $s[9], $s[10]]);

    $stmtCap = $pdo->prepare("INSERT INTO device_capabilities (device_id, feature, value) VALUES (?, ?, ?)");
    foreach ($sensors as $s) {
        $stmtCap->execute([$s[0], 'range', '-40..60 C']);
        $stmtCap->execute([$s[0], 'protocol', 'LoRaWAN']);
        $pdo->prepare("INSERT INTO device_health (device_id, online, latency, battery, signal_strength) VALUES (?, 1, 12, 100, 92)")->execute([$s[0]]);
        $pdo->prepare("INSERT INTO device_calibration (device_id, last_calibrated, next_due, status) VALUES (?, ?, ?, 'Valid')")
            ->execute([$s[0], date('Y-m-d', strtotime('-30 days')), date('Y-m-d', strtotime('+335 days'))]);
    }
    echo "Created 4 IoT sensors.\n";

    // 24h of hourly readings for the 2 cold sensors
    $stmtRead = $pdo->prepare("INSERT INTO sensor_readings (sensor_id, temperature, humidity, battery, `signal`, created_at) VALUES (?, ?, ?, 100, 90, ?)");
    for ($h = 24; $h >= 1; $h--) {
        $ts = date('Y-m-d H:00:00', strtotime("-{$h} hours"));
        $temp = round(-20 + sin($h / 3) * 1.5 + ($h % 4) * 0.1, 1);
        $stmtRead->execute(['SNS-APX-CLD01', $temp, 30, $ts]);
        $stmtRead->execute(['SNS-APX-CLD02', round($temp + 0.3, 1), 31, $ts]);
    }
    // Recent telemetry stream payloads
    $stmtTel = $pdo->prepare("INSERT INTO telemetry_stream (device_id, timestamp, payload, quality) VALUES (?, ?, ?, 'Good')");
    foreach ([['SNS-APX-CLD01', '{"temperature":-19.8,"humidity":29.5}'], ['SNS-APX-CLD02', '{"temperature":-19.5,"humidity":30.1}'], ['SNS-APX-HUM01', '{"temperature":19.8,"humidity":47.2}']] as $tl) {
        $stmtTel->execute([$tl[0], date('Y-m-d H:i:s'), $tl[1]]);
    }

    // Alarms
    $stmtAlarm = $pdo->prepare("INSERT INTO alarm_events (severity, category, message, status, created_at) VALUES (?, ?, ?, 'Active', ?)");
    $stmtAlarm->execute(['Warning', 'Environmental', 'SNS-APX-CLD02 temperature -18.9°C (1.1°C above -20.0°C setpoint)', date('Y-m-d H:i:s', strtotime('-2 hours'))]);
    $stmtAlarm->execute(['Info', 'Fleet', 'AGV-02-APX battery at 94%, no action required', date('Y-m-d H:i:s', strtotime('-4 hours'))]);
    $stmtAlarm->execute(['Warning', 'Inventory', 'SKU-1002 flammable solvent near dispatch staging', date('Y-m-d H:i:s', strtotime('-6 hours'))]);
    echo "Created IoT telemetry, 48 readings, and 3 alarms.\n";

    // ------------------------------------------------------------------
    // 13. AI / analytics layer
    // ------------------------------------------------------------------
    $stmtRec = $pdo->prepare("
        INSERT INTO optimization_recommendations (id, recommendation_type, priority, description, expected_benefit, status) 
        VALUES (?, ?, ?, ?, ?, 'Open')
        ON DUPLICATE KEY UPDATE 
            recommendation_type = VALUES(recommendation_type),
            priority = VALUES(priority),
            description = VALUES(description),
            expected_benefit = VALUES(expected_benefit),
            status = VALUES(status)
    ");
    $stmtRec->execute(['R-APX-01', 'Zone Realignment', 'High', 'Consolidate fast-moving SKU-1001 to Storage Zone A front bays to shorten pick travel.', '12% pick time reduction',]);
    $stmtRec->execute(['R-APX-02', 'Capacity Rebalance', 'Medium', 'Move 20 pallets from Storage Zone A (67% full) to Bulk Storage to free high-bay slots.', '+8% free slots in Zone A',]);
    $stmtRec->execute(['R-APX-03', 'Cold Chain Routing', 'Low', 'Batch vaccine picks for Dock 4 to reduce cold chain exposure time.', '15 min saved per shift',]);

    $stmtPred = $pdo->prepare("INSERT INTO ai_predictions (prediction_type, entity_type, entity_id, predicted_value, confidence, generated_at) VALUES (?, ?, ?, ?, ?, ?)");
    $stmtPred->execute(['occupancy', 'warehouse', 'WH-APEX-01', '{"days":7,"predicted_pct":78}', 0.87, date('Y-m-d H:i:s', strtotime('-1 hour'))]);
    $stmtPred->execute(['replenishment', 'product', 'SKU-1004', '{"days_to_zero":6,"units":1400}', 0.81, date('Y-m-d H:i:s', strtotime('-1 hour'))]);
    $stmtPred->execute(['capacity', 'zone', 'Z-ST-A', '{"days":3,"predicted_pct":92}', 0.74, date('Y-m-d H:i:s', strtotime('-1 hour'))]);

    $pdo->prepare("INSERT INTO anomaly_events (entity_type, entity_id, anomaly_type, severity, detected_at) VALUES ('sensor', 'SNS-APX-CLD02', 'Temperature deviation', 'High', ?)")
        ->execute([date('Y-m-d H:i:s', strtotime('-2 hours'))]);
    $pdo->prepare("INSERT INTO anomaly_events (entity_type, entity_id, anomaly_type, severity, detected_at) VALUES ('vehicle', 'AGV-02-APX', 'Extended idle time', 'Low', ?)")
        ->execute([date('Y-m-d H:i:s', strtotime('-5 hours'))]);

    $stmtDec = $pdo->prepare("INSERT INTO decision_logs (decision, reason, confidence, accepted, executed_at) VALUES (?, ?, ?, ?, ?)");
    $stmtDec->execute(['Consolidate SKU-1001 to Zone A', 'High pick frequency detected via feature analysis', 0.86, 1, date('Y-m-d H:i:s', strtotime('-1 day'))]);
    $stmtDec->execute(['Reorder SKU-1004', 'Forecasted stockout in 6 days', 0.81, 1, date('Y-m-d H:i:s', strtotime('-1 day'))]);

    $stmtFc = $pdo->prepare("INSERT INTO forecasting_history (sku, forecast_date, predicted_quantity, actual_quantity) VALUES (?, ?, ?, 0)");
    for ($d = 1; $d <= 7; $d++) {
        $fd = date('Y-m-d', strtotime("+$d days"));
        $stmtFc->execute(['SKU-1001', $fd, 240 + $d * 10]);
        $stmtFc->execute(['SKU-1004', $fd, 1800 - $d * 60]);
    }

    $stmtFeat = $pdo->prepare("INSERT INTO feature_store (entity, feature_name, feature_value, generated_at) VALUES (?, ?, ?, ?)");
    $featRows = [
        ['WH-APEX-01', 'occupancy_pct', 50.0], ['WH-APEX-01', 'pick_orders_per_hour', 24.0],
        ['Z-ST-A', 'utilization_pct', 67.0], ['Z-CLD', 'avg_temp', -19.7],
        ['AGV-01-APX', 'distance_today_km', 6.4], ['SKU-1001', 'pick_frequency_7d', 148.0]
    ];
    foreach ($featRows as $f) $stmtFeat->execute([$f[0], $f[1], $f[2], date('Y-m-d H:i:s')]);

    $stmtMon = $pdo->prepare("INSERT INTO model_monitoring (model_id, accuracy, drift, precision_score, recall_score, last_checked) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE accuracy=VALUES(accuracy), drift=VALUES(drift), precision_score=VALUES(precision_score), recall_score=VALUES(recall_score), last_checked=VALUES(last_checked)");
    $mon = [
        ['M-OCCUP-01', 91.2, 'none', 0.90, 0.88], ['M-DEMAND-01', 88.4, 'none', 0.87, 0.85],
        ['M-ROUTING-01', 93.1, 'none', 0.92, 0.90], ['M-ANOMALY-01', 89.7, 'none', 0.89, 0.86]
    ];
    foreach ($mon as $md) $stmtMon->execute([$md[0], $md[1], $md[2], $md[3], $md[4], date('Y-m-d H:i:s')]);
    echo "Created AI recommendations, predictions, forecasts and model metrics.\n";

    // ------------------------------------------------------------------
    // 14. Operations timeline, version snapshot, twin sync
    // ------------------------------------------------------------------
    $stmtTimeline = $pdo->prepare("INSERT INTO operation_timeline (warehouse_id, timestamp, event, entity, payload) VALUES (?, ?, ?, ?, ?)");
    $tl = [
        [date('Y-m-d H:i:s'), 'Inbound trailer docked', 'TRK-401-APX', 'DOCK-APX-A1, 34 pallets'],
        [date('Y-m-d H:i:s', strtotime('-18 minutes')), 'Putaway completed', 'RACK-101', '8 pallets, SKU-1001'],
        [date('Y-m-d H:i:s', strtotime('-42 minutes')), 'AGV dispatched', 'AGV-01-APX', 'Aisle A putaway route'],
        [date('Y-m-d H:i:s', strtotime('-1 hour')), 'Cold storage verified', 'SNS-APX-CLD01', '-19.8°C within setpoint'],
        [date('Y-m-d H:i:s', strtotime('-2 hours')), 'Outbound trailer dispatched', 'TRK-404-APX', '18 pallets to regional hub'],
        [date('Y-m-d H:i:s', strtotime('-3 hours')), 'Conveyor throughput', 'CONV-301', '120 cartons/hr']
    ];
    foreach ($tl as $t) $stmtTimeline->execute(array_merge([$whId], $t));

    $pdo->prepare("INSERT INTO warehouse_versions (warehouse_id, version_number, layout_json) VALUES (?, 1, ?)")
        ->execute([$whId, json_encode(['version' => 1, 'zones' => array_column($zones, 0), 'racks' => array_column($racks, 0), 'slots' => 144, 'loaded_pallets' => $loaded])]);

    $stmtSync = $pdo->prepare("
        INSERT INTO digital_twin_sync (entity_type, entity_id, sync_status, last_sync) 
        VALUES (?, ?, 'Synced', ?)
        ON DUPLICATE KEY UPDATE sync_status = VALUES(sync_status), last_sync = VALUES(last_sync)
    ");
    $stmtSync->execute(['warehouse', 'WH-APEX-01', date('Y-m-d H:i:s')]);
    foreach ($zones as $z) $stmtSync->execute(['zone', $z[0], date('Y-m-d H:i:s')]);
    foreach ($racks as $r) $stmtSync->execute(['rack', $r[0], date('Y-m-d H:i:s')]);
    foreach (['AGV-01-APX', 'AGV-02-APX', 'AGV-03-APX'] as $v) $stmtSync->execute(['vehicle', $v, date('Y-m-d H:i:s')]);
    foreach (['SNS-APX-CLD01', 'SNS-APX-CLD02', 'SNS-APX-HUM01', 'SNS-APX-RFID01'] as $sd) $stmtSync->execute(['sensor', $sd, date('Y-m-d H:i:s')]);
    echo "Created timeline, version snapshot and twin sync records.\n";

    $pdo->commit();

    // Automatically invoke comprehensive real products seeding
    require_once __DIR__ . '/database/seed_real_products.php';

    echo "\n============================================================\n";
    echo "SUCCESS: Apex 3D warehouse created (id $whId).\n";
    echo "  Warehouse  : OmniStock Apex Distribution Center (WH-APEX-01)\n";
    echo "  Dimensions : 38m x 28m x 8.5m (1,064 m2 / 9,044 m3)\n";
    echo "  Zones      : 6\n";
    echo "  Racks      : 12 (Rack 101-112), 48 shelves, 144 slots\n";
    echo "  Inventory  : $loaded pallets loaded, " . ($loaded * 200) . " units\n";
    echo "  Fleet      : 3 AGVs, 3 workers, 6 dock doors, 7 trucks\n";
    echo "  IoT        : 4 sensors, 3 alarms\n";
    echo "============================================================\n";

} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo "\nERROR: " . $e->getMessage() . "\n";
}
