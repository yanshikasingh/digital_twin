<?php
/**
 * database/seed_phase9_data.php
 * Seeds realistic data for Outbound, Logistics, Fleet, Suppliers, Analytics, and Settings
 */

$pdo = require __DIR__ . '/../config/db.php';

echo "[Seed Phase 9] Applying schema...\n";
$schemaSql = file_get_contents(__DIR__ . '/schema_phase9.sql');
$pdo->exec($schemaSql);
echo "[Seed Phase 9] Schema applied successfully.\n";

echo "[Seed Phase 9] Seeding Outbound Waves & Orders...\n";
$pdo->exec("
    INSERT IGNORE INTO outbound_waves (id, wave_number, wave_type, priority, total_orders, total_items, status) VALUES
    ('wave-001', 'WV-2026-0901', 'Batch Pick', 'Urgent', 4, 380, 'PICKING'),
    ('wave-002', 'WV-2026-0902', 'Zone Wave', 'Normal', 6, 520, 'RELEASED'),
    ('wave-003', 'WV-2026-0903', 'Direct Cross-Dock', 'High', 2, 140, 'PACKING'),
    ('wave-004', 'WV-2026-0904', 'Standard Evening', 'Normal', 8, 710, 'PLANNED');
");

$pdo->exec("
    INSERT IGNORE INTO outbound_orders (id, order_number, wave_id, customer_name, destination_city, carrier, priority, status, assigned_dock, assigned_truck, total_weight_kg) VALUES
    ('ord-101', 'ORD-89401', 'wave-001', 'BestBuy Retail Hub #42', 'Dallas, TX', 'TransGlobal Freight', 'Urgent', 'PICKING', 'DOCK-B1', 'TRK-404-APX', 480.5),
    ('ord-102', 'ORD-89402', 'wave-001', 'Metro Electronics Supercenter', 'Houston, TX', 'BlueLine Carriers', 'Normal', 'PICKING', 'DOCK-B2', 'TRK-405-APX', 320.0),
    ('ord-103', 'ORD-89403', 'wave-003', 'PharmaCare Regional Depot', 'Austin, TX', 'Swiftline Logistics', 'High', 'PACKED', 'DOCK-B3', 'TRK-406-APX', 190.2),
    ('ord-104', 'ORD-89404', 'wave-002', 'OmniTech Solutions', 'San Antonio, TX', 'DHL Supply Chain', 'Normal', 'WAVE_ALLOCATED', 'DOCK-B1', 'TRK-404-APX', 650.0),
    ('ord-105', 'ORD-89405', 'wave-002', 'Apex Superstores West', 'Phoenix, AZ', 'FedEx Freight', 'Normal', 'STAGED', 'DOCK-B2', 'TRK-405-APX', 820.0),
    ('ord-106', 'ORD-89406', NULL, 'Global Chemical Resellers', 'Denver, CO', 'YellowRoad Lines', 'Urgent', 'PENDING', NULL, NULL, 540.0);
");

$pdo->exec("
    INSERT IGNORE INTO outbound_order_items (order_id, sku, ordered_qty, picked_qty, source_rack, source_slot, status) VALUES
    ('ord-101', 'SKU-1001', 50, 50, 'RACK-101', 'SLOT-101-01', 'PICKED'),
    ('ord-101', 'SKU-1004', 120, 80, 'RACK-104', 'SLOT-104-01', 'PICKING'),
    ('ord-102', 'SKU-1001', 40, 40, 'RACK-102', 'SLOT-102-02', 'PICKED'),
    ('ord-103', 'SKU-1003', 100, 100, 'RACK-103', 'SLOT-103-01', 'PACKED'),
    ('ord-104', 'SKU-1004', 200, 0, 'RACK-105', 'SLOT-105-01', 'PENDING'),
    ('ord-105', 'SKU-1002', 80, 80, 'RACK-106', 'SLOT-106-01', 'PACKED');
");

$pdo->exec("
    INSERT IGNORE INTO picking_tasks (id, order_id, sku, quantity, source_rack, assigned_picker, status) VALUES
    ('pick-01', 'ord-101', 'SKU-1004', 40, 'RACK-104', 'AGV-01', 'IN_PROGRESS'),
    ('pick-02', 'ord-104', 'SKU-1004', 200, 'RACK-105', 'AGV-02', 'ASSIGNED'),
    ('pick-03', 'ord-101', 'SKU-1001', 50, 'RACK-101', 'AGV-03', 'COMPLETED');
");

$pdo->exec("
    INSERT IGNORE INTO packing_stations (id, station_code, conveyor_line, operator_name, current_order_id, packages_packed_today, status) VALUES
    ('pk-01', 'PACK-STATION-01', 'Conveyor 301', 'Marcus Vance', 'ord-103', 142, 'Active'),
    ('pk-02', 'PACK-STATION-02', 'Conveyor 302', 'Elena Rostova', 'ord-105', 118, 'Active'),
    ('pk-03', 'PACK-STATION-03', 'Conveyor 301', 'Samir Patel', NULL, 85, 'Idle');
");

$pdo->exec("
    INSERT IGNORE INTO outbound_shipments (id, shipment_code, bol_number, order_id, carrier_name, trailer_number, dock_id, total_pallets, total_cartons, total_weight, status) VALUES
    ('shp-01', 'SHP-2026-8801', 'BOL-99201-US', 'ord-103', 'Swiftline Logistics', 'TRK-406-APX', 'DOCK-B3', 2, 24, 190.2, 'MANIFESTED'),
    ('shp-02', 'SHP-2026-8802', 'BOL-99202-US', 'ord-105', 'FedEx Freight', 'TRK-405-APX', 'DOCK-B2', 4, 48, 820.0, 'LOADED');
");

echo "[Seed Phase 9] Seeding Carriers & Logistics...\n";
$pdo->exec("
    INSERT IGNORE INTO carrier_directory (id, carrier_code, carrier_name, service_type, contact_phone, contact_email, on_time_rate, status) VALUES
    ('car-01', 'TGF', 'TransGlobal Freight', 'Full Truckload', '+1 (800) 555-0199', 'dispatch@transglobal.com', 97.5, 'Active'),
    ('car-02', 'BLC', 'BlueLine Carriers', 'LTL & Regional', '+1 (800) 555-0244', 'support@bluelinefreight.com', 94.8, 'Active'),
    ('car-03', 'SLL', 'Swiftline Logistics', 'Cold-Chain Express', '+1 (800) 555-0377', 'operations@swiftline.com', 99.1, 'Active'),
    ('car-04', 'DHL', 'DHL Supply Chain', 'Intermodal & Air', '+1 (800) 555-0411', 'enterprise@dhl.com', 98.2, 'Active'),
    ('car-05', 'FDX', 'FedEx Freight', 'Priority Ground', '+1 (800) 555-0588', 'logistics@fedex.com', 96.4, 'Active'),
    ('car-06', 'YRL', 'YellowRoad Lines', 'Heavy Haulage', '+1 (800) 555-0622', 'fleet@yellowroad.com', 92.0, 'Active');
");

$pdo->exec("
    INSERT IGNORE INTO logistics_shipments (id, tracking_number, carrier_id, type, origin, destination, vehicle_plate, driver_name, driver_phone, status, current_location, eta, freight_cost, carbon_footprint_kg) VALUES
    ('lsh-01', 'TRK-US-89001', 'car-01', 'Outbound', 'WH-APEX-01 (Austin)', 'Dallas Hub', 'TX-784-KLP', 'David Miller', '+1 512-555-0101', 'In Transit', 'I-35 North Mile 142', DATE_ADD(NOW(), INTERVAL 3 HOUR), 650.00, 142.5),
    ('lsh-02', 'TRK-US-89002', 'car-03', 'Outbound', 'WH-APEX-01 (Austin)', 'Houston Medical Center', 'TX-992-MED', 'Sarah Jenkins', '+1 512-555-0102', 'In Transit', 'Hwy 71 East Mile 45', DATE_ADD(NOW(), INTERVAL 2 HOUR), 820.00, 110.0),
    ('lsh-03', 'TRK-US-89003', 'car-02', 'Inbound', 'Chicago Supplier Hub', 'WH-APEX-01 (Austin)', 'IL-441-TRK', 'Robert King', '+1 312-555-0189', 'In Transit', 'St. Louis Staging Yard', DATE_ADD(NOW(), INTERVAL 14 HOUR), 1450.00, 390.0),
    ('lsh-04', 'TRK-US-89004', 'car-05', 'Outbound', 'WH-APEX-01 (Austin)', 'San Antonio DC', 'TX-118-FDX', 'Carlos Alvarez', '+1 210-555-0177', 'Out for Delivery', 'San Antonio Metro Area', DATE_ADD(NOW(), INTERVAL 1 HOUR), 380.00, 68.0),
    ('lsh-05', 'TRK-US-89005', 'car-04', 'Inbound', 'Atlanta Distribution Hub', 'WH-APEX-01 (Austin)', 'GA-902-DHL', 'Michael Zhang', '+1 404-555-0155', 'Scheduled', 'Atlanta Freight Terminal', DATE_ADD(NOW(), INTERVAL 26 HOUR), 1800.00, 480.0);
");

$pdo->exec("
    INSERT IGNORE INTO logistics_routes (id, route_code, origin_hub, destination_hub, distance_km, estimated_hours, active_trucks, status) VALUES
    ('rt-01', 'RT-ATX-DFW', 'Austin WH-APEX-01', 'Dallas-Fort Worth DC', 315.0, 3.5, 4, 'Optimal'),
    ('rt-02', 'RT-ATX-HOU', 'Austin WH-APEX-01', 'Houston Intermodal Hub', 265.0, 2.8, 3, 'Optimal'),
    ('rt-03', 'RT-ATX-SAT', 'Austin WH-APEX-01', 'San Antonio Cross-Dock', 128.0, 1.4, 2, 'Optimal'),
    ('rt-04', 'RT-ATX-PHX', 'Austin WH-APEX-01', 'Phoenix Regional Center', 1620.0, 15.2, 2, 'Congested');
");

echo "[Seed Phase 9] Seeding Suppliers & Scorecards...\n";
$pdo->exec("
    INSERT IGNORE INTO supplier_directory (id, supplier_code, company_name, category, contact_person, email, phone, city, country, on_time_delivery_pct, quality_pass_pct, lead_time_days, status) VALUES
    ('sup-01', 'SUP-SAMS', 'Samsung Logistics & Electronics Corp', 'Electronics', 'Min-Jun Park', 'b2b@samsung-supply.com', '+1 (800) 726-7864', 'Dallas, TX', 'USA', 98.4, 99.8, 2, 'Active'),
    ('sup-02', 'SUP-PHAR', 'BioVax Cold-Chain Pharma Ltd', 'Cold-Chain Pharma', 'Dr. Claire Laurent', 'orders@biovaxpharma.com', '+1 (800) 412-9900', 'Cambridge, MA', 'USA', 99.2, 100.0, 1, 'Active'),
    ('sup-03', 'SUP-CHEM', 'Apex Industrial Chemical Solvents', 'Chemicals', 'Arthur Pendelton', 'sales@apexsolvents.com', '+1 (800) 334-1122', 'Houston, TX', 'USA', 94.6, 97.5, 4, 'Active'),
    ('sup-04', 'SUP-PACK', 'OmniBox Kraft Packaging Supplies', 'General Goods', 'Jessica Morales', 'orders@omniboxpackaging.com', '+1 (800) 887-2233', 'Chicago, IL', 'USA', 96.0, 99.1, 3, 'Active');
");

$pdo->exec("
    INSERT IGNORE INTO purchase_orders (id, po_number, supplier_id, issue_date, expected_delivery, total_amount, status, payment_terms) VALUES
    ('po-01', 'PO-45821', 'sup-01', '2026-09-01', '2026-09-12', 125000.00, 'Approved', 'Net 30'),
    ('po-02', 'PO-45822', 'sup-02', '2026-09-05', '2026-09-14', 280000.00, 'Approved', 'Net 15'),
    ('po-03', 'PO-45823', 'sup-03', '2026-09-08', '2026-09-18', 45000.00, 'Approved', 'Net 45'),
    ('po-04', 'PO-45820', 'sup-04', '2026-08-25', '2026-09-05', 18500.00, 'Received', 'Net 30');
");

echo "[Seed Phase 9] Seeding Analytics & KPIs...\n";
$pdo->exec("
    INSERT IGNORE INTO analytics_kpi_snapshots (metric_category, metric_key, metric_label, metric_value, unit, change_pct, trend) VALUES
    ('Throughput', 'daily_inbound_units', 'Daily Inbound Throughput', 1420.0, 'units/day', 12.5, 'up'),
    ('Throughput', 'daily_outbound_units', 'Daily Outbound Throughput', 1680.0, 'units/day', 8.4, 'up'),
    ('Throughput', 'order_cycle_time', 'Average Order Cycle Time', 24.5, 'mins', -15.2, 'up'),
    ('Space', 'facility_occupancy', 'Total Facility Occupancy', 50.2, '%', 2.1, 'neutral'),
    ('Space', 'honeycomb_index', 'Honeycombing Loss Ratio', 6.4, '%', -1.8, 'up'),
    ('Workforce', 'pick_rate_worker_hr', 'Workforce Picking Rate', 118.0, 'picks/hr', 5.6, 'up'),
    ('Accuracy', 'inventory_accuracy_rate', 'Inventory Accuracy (Cycle Count)', 99.85, '%', 0.15, 'up'),
    ('AI', 'prediction_confidence_avg', 'AI Optimization Confidence', 96.4, '%', 3.2, 'up');
");

echo "[Seed Phase 9] Seeding System Settings...\n";
$pdo->exec("
    INSERT IGNORE INTO system_settings (setting_key, setting_value, category, description) VALUES
    ('facility.name', 'OmniStock Apex Distribution Center', 'General', 'Primary warehouse facility name'),
    ('facility.code', 'WH-APEX-01', 'General', 'Facility identification code'),
    ('facility.timezone', 'America/Chicago', 'General', 'Facility operational timezone'),
    ('facility.operating_hours', '06:00 - 23:00 CST', 'General', 'Operating shift schedule'),
    ('3d.render_quality', 'High (Anti-Aliasing)', 'DigitalTwin', '3D WebGL renderer quality profile'),
    ('3d.shadows_enabled', 'true', 'DigitalTwin', 'Enable dynamic shadows in 3D scene'),
    ('3d.camera_orbit_speed', '1.0', 'DigitalTwin', 'Camera rotation sensitivity'),
    ('iot.telemetry_poll_sec', '4', 'Telemetry', 'Live sensor polling interval (seconds)'),
    ('iot.temperature_alert_threshold_c', '8.0', 'Telemetry', 'Cold storage max threshold in Celsius'),
    ('notifications.email_alerts', 'true', 'Notifications', 'Send email for high severity exceptions'),
    ('notifications.sms_dispatch', 'true', 'Notifications', 'SMS notification for driver gate arrivals'),
    ('security.session_timeout_min', '60', 'Security', 'User authentication session lifetime in minutes');
");

echo "[Seed Phase 9] Successfully completed seeding for all modules!\n";
