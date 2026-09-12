<?php
/**
 * database/seed_inbound_data.php
 * Seeding script for Phase 8 WMS Inbound system.
 */

$pdo = require __DIR__ . '/../config/db.php';

echo "[OmniStock Seeder] Seeding WMS Inbound Operations data...\n";

try {
    // 1. Resolve Warehouse ID for WH-APEX-01
    $stmt = $pdo->prepare("SELECT id FROM warehouses WHERE warehouse_code = 'WH-APEX-01' LIMIT 1");
    $stmt->execute();
    $wh = $stmt->fetch();
    if (!$wh) {
        throw new Exception("WH-APEX-01 warehouse not found. Please seed main warehouse first.");
    }
    $whId = (int)$wh['id'];

    // 2. Clear old inbound data to allow clean re-seed
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 0;");
    $pdo->exec("TRUNCATE TABLE inbound_events;");
    $pdo->exec("TRUNCATE TABLE goods_received_notes;");
    $pdo->exec("TRUNCATE TABLE inbound_documents;");
    $pdo->exec("TRUNCATE TABLE inbound_exceptions;");
    $pdo->exec("TRUNCATE TABLE putaway_recommendations;");
    $pdo->exec("TRUNCATE TABLE quality_inspections;");
    $pdo->exec("TRUNCATE TABLE receiving_log;");
    $pdo->exec("TRUNCATE TABLE gate_arrivals;");
    $pdo->exec("TRUNCATE TABLE inbound_asn_items;");
    $pdo->exec("TRUNCATE TABLE inbound_asns;");
    $pdo->exec("SET FOREIGN_KEY_CHECKS = 1;");

    // 3. Seed inbound_asns
    $asns = [
        [
            'id' => 'asn_1',
            'asn_number' => 'ASN-2026-001',
            'supplier_id' => 'SUPP-101',
            'supplier_name' => 'Samsung Logistics Distributors',
            'purchase_order' => 'PO-45821',
            'expected_arrival' => date('Y-m-d 10:30:00'),
            'vehicle_number' => 'TRK-501-APX',
            'driver_name' => 'Alex Carter',
            'assigned_dock' => null,
            'status' => 'EXPECTED',
            'previous_status' => null
        ],
        [
            'id' => 'asn_2',
            'asn_number' => 'ASN-2026-002',
            'supplier_id' => 'SUPP-103',
            'supplier_name' => 'GlobalMed Cold Chain',
            'purchase_order' => 'PO-45822',
            'expected_arrival' => date('Y-m-d 14:00:00'),
            'vehicle_number' => 'TRK-502-APX',
            'driver_name' => 'Sarah Connor',
            'assigned_dock' => null,
            'status' => 'ARRIVED',
            'previous_status' => null
        ],
        [
            'id' => 'asn_3',
            'asn_number' => 'ASN-2026-003',
            'supplier_id' => 'SUPP-102',
            'supplier_name' => 'ChemPure Industrial Supplies',
            'purchase_order' => 'PO-45823',
            'expected_arrival' => date('Y-m-d 16:30:00'),
            'vehicle_number' => 'TRK-503-APX',
            'driver_name' => 'John Doe',
            'assigned_dock' => 'DK-APX-02',
            'status' => 'DOCKED',
            'previous_status' => null
        ],
        [
            'id' => 'asn_4',
            'asn_number' => 'ASN-2026-004',
            'supplier_id' => 'SUPP-104',
            'supplier_name' => 'Apex Packaging Group',
            'purchase_order' => 'PO-45824',
            'expected_arrival' => date('Y-m-d 09:00:00'),
            'vehicle_number' => 'TRK-504-APX',
            'driver_name' => 'Bob Marley',
            'assigned_dock' => 'DK-APX-03',
            'status' => 'RECEIVING',
            'previous_status' => null
        ],
        [
            'id' => 'asn_5',
            'asn_number' => 'ASN-2026-005',
            'supplier_id' => 'SUPP-101',
            'supplier_name' => 'Samsung Logistics Distributors',
            'purchase_order' => 'PO-45825',
            'expected_arrival' => date('Y-m-d 08:00:00', strtotime('-1 day')),
            'vehicle_number' => 'TRK-505-APX',
            'driver_name' => 'Elena Rostova',
            'assigned_dock' => 'DK-APX-01',
            'status' => 'COMPLETED',
            'previous_status' => null
        ]
    ];

    $stmt = $pdo->prepare("
        INSERT INTO `inbound_asns` (`id`, `asn_number`, `supplier_id`, `supplier_name`, `purchase_order`, `expected_arrival`, `vehicle_number`, `driver_name`, `assigned_dock`, `status`, `previous_status`)
        VALUES (:id, :asn_number, :supplier_id, :supplier_name, :purchase_order, :expected_arrival, :vehicle_number, :driver_name, :assigned_dock, :status, :previous_status)
    ");
    foreach ($asns as $asn) {
        $stmt->execute($asn);
    }

    // 4. Seed inbound_asn_items
    $items = [
        ['asn_id' => 'asn_1', 'sku' => 'SKU-1001', 'expected_qty' => 100],
        ['asn_id' => 'asn_1', 'sku' => 'SKU-1004', 'expected_qty' => 200],
        ['asn_id' => 'asn_2', 'sku' => 'SKU-1003', 'expected_qty' => 50],
        ['asn_id' => 'asn_3', 'sku' => 'SKU-1002', 'expected_qty' => 80],
        ['asn_id' => 'asn_4', 'sku' => 'SKU-1004', 'expected_qty' => 150],
        ['asn_id' => 'asn_4', 'sku' => 'SKU-1001', 'expected_qty' => 50],
        ['asn_id' => 'asn_5', 'sku' => 'SKU-1001', 'expected_qty' => 80]
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `inbound_asn_items` (`asn_id`, `sku`, `expected_qty`)
        VALUES (?, ?, ?)
    ");
    foreach ($items as $item) {
        $stmt->execute([$item['asn_id'], $item['sku'], $item['expected_qty']]);
    }

    // 5. Seed gate_arrivals
    $gate = [
        ['asn_id' => 'asn_2', 'vehicle_number' => 'TRK-502-APX', 'driver_name' => 'Sarah Connor', 'gate_in_time' => date('Y-m-d 13:45:00'), 'gate_out_time' => null, 'assigned_dock' => null, 'security_verified' => 1, 'status' => 'Checked-In'],
        ['asn_id' => 'asn_3', 'vehicle_number' => 'TRK-503-APX', 'driver_name' => 'John Doe', 'gate_in_time' => date('Y-m-d 15:10:00'), 'gate_out_time' => null, 'assigned_dock' => 'DK-APX-02', 'security_verified' => 1, 'status' => 'Docked'],
        ['asn_id' => 'asn_4', 'vehicle_number' => 'TRK-504-APX', 'driver_name' => 'Bob Marley', 'gate_in_time' => date('Y-m-d 08:35:00'), 'gate_out_time' => null, 'assigned_dock' => 'DK-APX-03', 'security_verified' => 1, 'status' => 'Docked']
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `gate_arrivals` (`asn_id`, `vehicle_number`, `driver_name`, `gate_in_time`, `gate_out_time`, `assigned_dock`, `security_verified`, `status`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    foreach ($gate as $g) {
        $stmt->execute([$g['asn_id'], $g['vehicle_number'], $g['driver_name'], $g['gate_in_time'], $g['gate_out_time'], $g['assigned_dock'], $g['security_verified'], $g['status']]);
    }

    // 6. Seed receiving_log (Active receiving session for ASN-2026-004)
    $stmt = $pdo->prepare("
        INSERT INTO `receiving_log` (`id`, `asn_id`, `sku`, `expected_qty`, `received_qty`, `damaged_qty`, `missing_qty`, `received_by`, `received_at`)
        VALUES 
        (101, 'asn_4', 'SKU-1004', 150, 150, 0, 0, 'EMP-102', NOW()),
        (102, 'asn_4', 'SKU-1001', 50, 40, 8, 2, 'EMP-102', NOW())
    ");
    $stmt->execute();

    // 7. Seed quality_inspections (for the logs in ASN-2026-004)
    $stmt = $pdo->prepare("
        INSERT INTO `quality_inspections` (`receiving_log_id`, `sku`, `inspection_status`, `inspector`, `damaged_qty`, `rejected_qty`, `reason`, `quarantine_location`, `inspected_at`)
        VALUES 
        (101, 'SKU-1004', 'PASS', 'Alex Vance', 0, 0, null, null, NOW()),
        (102, 'SKU-1001', 'PARTIAL_PASS', 'Alex Vance', 8, 10, '8 boxes wet/water damage, 2 boxes completely crushed', 'Z-REC', NOW())
    ");
    $stmt->execute();

    // 8. Seed putaway_recommendations (for ASN-2026-004 items)
    $stmt = $pdo->prepare("
        INSERT INTO `putaway_recommendations` (`receiving_log_id`, `sku`, `qty`, `recommended_zone`, `recommended_rack`, `recommended_shelf`, `recommended_slot`, `warehouse_entity_id`, `status`, `completed_at`)
        VALUES 
        (101, 'SKU-1004', 150, 'storage-b', 'rack_104', 'shelf_1', 'slot_104_1', 'rack_104', 'PENDING', null),
        (102, 'SKU-1001', 30, 'storage-a', 'rack_101', 'shelf_1', 'slot_101_1', 'rack_101', 'PENDING', null)
    ");
    $stmt->execute();

    // 9. Seed inbound_exceptions (for ASN-2026-004)
    $stmt = $pdo->prepare("
        INSERT INTO `inbound_exceptions` (`exception_code`, `type`, `reference_id`, `description`, `status`)
        VALUES 
        ('EX-INC-1001', 'Quantity Mismatch', 'asn_4', 'SKU-1001: Expected 50, Scanned 40. Deficit of 10 units.', 'PENDING REVIEW'),
        ('EX-INC-1002', 'Damaged Goods', 'asn_4', 'SKU-1001: 8 units water damaged during transit.', 'PENDING REVIEW')
    ");
    $stmt->execute();

    // 10. Seed inbound_documents
    $stmt = $pdo->prepare("
        INSERT INTO `inbound_documents` (`reference_id`, `document_type`, `file_path`)
        VALUES 
        ('asn_1', 'Purchase Order', 'uploads/docs/po_45821.pdf'),
        ('asn_2', 'ASN', 'uploads/docs/asn_2026_002.pdf'),
        ('asn_3', 'Purchase Order', 'uploads/docs/po_45823.pdf'),
        ('asn_4', 'Purchase Order', 'uploads/docs/po_45824.pdf')
    ");
    $stmt->execute();

    // 11. Seed goods_received_notes (GRN completed for ASN-2026-005)
    $grnCompletedAt = date('Y-m-d 10:15:00', strtotime('-1 day'));
    $stmt = $pdo->prepare("
        INSERT INTO `goods_received_notes` (`grn_number`, `asn_id`, `purchase_order`, `total_expected`, `total_received`, `total_damaged`, `total_accepted`, `status`, `completed_at`)
        VALUES 
        ('GRN-2026-001', 'asn_5', 'PO-45825', 80, 80, 0, 80, 'COMPLETED', :completed_at)
    ");
    $stmt->execute(['completed_at' => $grnCompletedAt]);

    // 12. Seed inbound_events
    $events = [
        ['asn_1', 'ASN_CREATED', 'System', null, 'EXPECTED', 'ASN shipment record created and logged.'],
        ['asn_2', 'ASN_CREATED', 'System', null, 'EXPECTED', 'ASN shipment record created and logged.'],
        ['asn_2', 'GATE_CHECKIN', 'EMP-103', 'EXPECTED', 'ARRIVED', 'Truck checked in at gate. Driver Sarah Connor verified.'],
        ['asn_3', 'ASN_CREATED', 'System', null, 'EXPECTED', 'ASN shipment record created and logged.'],
        ['asn_3', 'GATE_CHECKIN', 'EMP-103', 'EXPECTED', 'ARRIVED', 'Truck checked in at gate. Driver John Doe verified.'],
        ['asn_3', 'DOCK_ASSIGNED', 'EMP-103', 'ARRIVED', 'DOCKED', 'Dock DOCK-APX-A2 assigned. Truck backed in.'],
        ['asn_4', 'ASN_CREATED', 'System', null, 'EXPECTED', 'ASN shipment record created and logged.'],
        ['asn_4', 'GATE_CHECKIN', 'EMP-103', 'EXPECTED', 'ARRIVED', 'Truck checked in at gate.'],
        ['asn_4', 'DOCK_ASSIGNED', 'EMP-103', 'ARRIVED', 'DOCKED', 'Dock DOCK-APX-A3 assigned.'],
        ['asn_4', 'RECEIVING_STARTED', 'EMP-102', 'DOCKED', 'RECEIVING', 'Receiving run started.'],
        ['asn_5', 'ASN_CREATED', 'System', null, 'EXPECTED', 'ASN shipment record created.'],
        ['asn_5', 'GATE_CHECKIN', 'EMP-103', 'EXPECTED', 'ARRIVED', 'Truck checked in.'],
        ['asn_5', 'DOCK_ASSIGNED', 'EMP-103', 'ARRIVED', 'DOCKED', 'Dock DOCK-APX-A1 assigned.'],
        ['asn_5', 'RECEIVING_STARTED', 'EMP-102', 'DOCKED', 'RECEIVING', 'Receiving scan started.'],
        ['asn_5', 'PUTAWAY_COMPLETED', 'EMP-102', 'RECEIVING', 'GRN_PENDING', 'All items put away.'],
        ['asn_5', 'GRN_FINALIZED', 'EMP-101', 'GRN_PENDING', 'COMPLETED', 'GRN finalized. Stocks physically registered.']
    ];
    $stmt = $pdo->prepare("
        INSERT INTO `inbound_events` (`inbound_id`, `event_type`, `user_id`, `old_status`, `new_status`, `metadata`)
        VALUES (?, ?, ?, ?, ?, ?)
    ");
    foreach ($events as $ev) {
        $stmt->execute($ev);
    }

    echo "[OmniStock Seeder] SUCCESS: Inbound Operations seeded cleanly.\n";

} catch (Exception $e) {
    echo "[OmniStock Seeder] ERROR: Seeding failed: " . $e->getMessage() . "\n";
    exit(1);
}
