-- database/schema_phase9.sql
-- Phase 9: Comprehensive Schema for Outbound, Logistics, Suppliers, Analytics, and Settings

USE `omnistock_twin`;

-- 1. OUTBOUND: outbound_waves
CREATE TABLE IF NOT EXISTS `outbound_waves` (
    `id` VARCHAR(50) PRIMARY KEY,
    `wave_number` VARCHAR(50) UNIQUE NOT NULL,
    `wave_type` VARCHAR(50) DEFAULT 'Standard',
    `priority` VARCHAR(20) DEFAULT 'Normal', -- 'High', 'Normal', 'Urgent'
    `total_orders` INT DEFAULT 0,
    `total_items` INT DEFAULT 0,
    `status` VARCHAR(50) DEFAULT 'RELEASED', -- 'PLANNED', 'RELEASED', 'PICKING', 'PACKING', 'STAGED', 'COMPLETED'
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `completed_at` DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. OUTBOUND: outbound_orders
CREATE TABLE IF NOT EXISTS `outbound_orders` (
    `id` VARCHAR(50) PRIMARY KEY,
    `order_number` VARCHAR(50) UNIQUE NOT NULL,
    `wave_id` VARCHAR(50) NULL,
    `customer_name` VARCHAR(100) NOT NULL,
    `destination_city` VARCHAR(100) NOT NULL,
    `carrier` VARCHAR(100) NOT NULL,
    `priority` VARCHAR(20) DEFAULT 'Normal',
    `status` VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'WAVE_ALLOCATED', 'PICKING', 'PACKED', 'STAGED', 'DISPATCHED', 'DELIVERED'
    `assigned_dock` VARCHAR(50) NULL,
    `assigned_truck` VARCHAR(50) NULL,
    `total_weight_kg` DOUBLE DEFAULT 0.0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `shipped_at` DATETIME NULL,
    FOREIGN KEY (`wave_id`) REFERENCES `outbound_waves` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. OUTBOUND: outbound_order_items
CREATE TABLE IF NOT EXISTS `outbound_order_items` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_id` VARCHAR(50) NOT NULL,
    `sku` VARCHAR(50) NOT NULL,
    `ordered_qty` INT NOT NULL,
    `picked_qty` INT DEFAULT 0,
    `source_rack` VARCHAR(50) NULL,
    `source_slot` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'PICKED', 'PACKED'
    FOREIGN KEY (`order_id`) REFERENCES `outbound_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. OUTBOUND: picking_tasks
CREATE TABLE IF NOT EXISTS `picking_tasks` (
    `id` VARCHAR(50) PRIMARY KEY,
    `order_id` VARCHAR(50) NOT NULL,
    `sku` VARCHAR(50) NOT NULL,
    `quantity` INT NOT NULL,
    `source_rack` VARCHAR(50) NOT NULL,
    `assigned_picker` VARCHAR(50) DEFAULT 'AGV-01',
    `status` VARCHAR(50) DEFAULT 'ASSIGNED', -- 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED'
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `completed_at` DATETIME NULL,
    FOREIGN KEY (`order_id`) REFERENCES `outbound_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. OUTBOUND: packing_stations
CREATE TABLE IF NOT EXISTS `packing_stations` (
    `id` VARCHAR(50) PRIMARY KEY,
    `station_code` VARCHAR(50) UNIQUE NOT NULL,
    `conveyor_line` VARCHAR(50) DEFAULT 'Conveyor 301',
    `operator_name` VARCHAR(100) NOT NULL,
    `current_order_id` VARCHAR(50) NULL,
    `packages_packed_today` INT DEFAULT 0,
    `status` VARCHAR(50) DEFAULT 'Active' -- 'Active', 'Idle', 'Maintenance'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. OUTBOUND: outbound_shipments (Bills of Lading)
CREATE TABLE IF NOT EXISTS `outbound_shipments` (
    `id` VARCHAR(50) PRIMARY KEY,
    `shipment_code` VARCHAR(50) UNIQUE NOT NULL,
    `bol_number` VARCHAR(50) UNIQUE NOT NULL,
    `order_id` VARCHAR(50) NOT NULL,
    `carrier_name` VARCHAR(100) NOT NULL,
    `trailer_number` VARCHAR(50) NOT NULL,
    `dock_id` VARCHAR(50) NOT NULL,
    `total_pallets` INT DEFAULT 1,
    `total_cartons` INT DEFAULT 1,
    `total_weight` DOUBLE DEFAULT 0.0,
    `status` VARCHAR(50) DEFAULT 'MANIFESTED', -- 'MANIFESTED', 'LOADED', 'DISPATCHED'
    `dispatched_at` DATETIME NULL,
    FOREIGN KEY (`order_id`) REFERENCES `outbound_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. LOGISTICS: carrier_directory
CREATE TABLE IF NOT EXISTS `carrier_directory` (
    `id` VARCHAR(50) PRIMARY KEY,
    `carrier_code` VARCHAR(50) UNIQUE NOT NULL,
    `carrier_name` VARCHAR(100) NOT NULL,
    `service_type` VARCHAR(50) DEFAULT 'Full Truckload', -- 'FTL', 'LTL', 'Parcel', 'Cold-Chain'
    `contact_phone` VARCHAR(50) NOT NULL,
    `contact_email` VARCHAR(100) NOT NULL,
    `on_time_rate` DECIMAL(5,2) DEFAULT 95.0,
    `status` VARCHAR(50) DEFAULT 'Active'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. LOGISTICS: logistics_shipments
CREATE TABLE IF NOT EXISTS `logistics_shipments` (
    `id` VARCHAR(50) PRIMARY KEY,
    `tracking_number` VARCHAR(50) UNIQUE NOT NULL,
    `carrier_id` VARCHAR(50) NOT NULL,
    `type` VARCHAR(20) DEFAULT 'Outbound', -- 'Inbound', 'Outbound'
    `origin` VARCHAR(100) NOT NULL,
    `destination` VARCHAR(100) NOT NULL,
    `vehicle_plate` VARCHAR(50) NOT NULL,
    `driver_name` VARCHAR(100) NOT NULL,
    `driver_phone` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'In Transit', -- 'Scheduled', 'Dispatched', 'In Transit', 'Out for Delivery', 'Delivered', 'Delayed'
    `current_location` VARCHAR(100) NOT NULL,
    `eta` DATETIME NOT NULL,
    `freight_cost` DECIMAL(10,2) DEFAULT 0.00,
    `carbon_footprint_kg` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`carrier_id`) REFERENCES `carrier_directory` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. LOGISTICS: logistics_routes
CREATE TABLE IF NOT EXISTS `logistics_routes` (
    `id` VARCHAR(50) PRIMARY KEY,
    `route_code` VARCHAR(50) UNIQUE NOT NULL,
    `origin_hub` VARCHAR(100) NOT NULL,
    `destination_hub` VARCHAR(100) NOT NULL,
    `distance_km` DOUBLE DEFAULT 0.0,
    `estimated_hours` DOUBLE DEFAULT 0.0,
    `active_trucks` INT DEFAULT 0,
    `status` VARCHAR(50) DEFAULT 'Optimal' -- 'Optimal', 'Congested', 'Rerouted'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. SUPPLIERS: supplier_directory
CREATE TABLE IF NOT EXISTS `supplier_directory` (
    `id` VARCHAR(50) PRIMARY KEY,
    `supplier_code` VARCHAR(50) UNIQUE NOT NULL,
    `company_name` VARCHAR(100) NOT NULL,
    `category` VARCHAR(50) NOT NULL, -- 'Electronics', 'Cold-Chain Pharma', 'Chemicals', 'General Goods'
    `contact_person` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(50) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `country` VARCHAR(100) DEFAULT 'USA',
    `on_time_delivery_pct` DECIMAL(5,2) DEFAULT 98.0,
    `quality_pass_pct` DECIMAL(5,2) DEFAULT 99.2,
    `lead_time_days` INT DEFAULT 3,
    `status` VARCHAR(50) DEFAULT 'Active' -- 'Active', 'Under Review', 'Suspended'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. SUPPLIERS: purchase_orders
CREATE TABLE IF NOT EXISTS `purchase_orders` (
    `id` VARCHAR(50) PRIMARY KEY,
    `po_number` VARCHAR(50) UNIQUE NOT NULL,
    `supplier_id` VARCHAR(50) NOT NULL,
    `issue_date` DATE NOT NULL,
    `expected_delivery` DATE NOT NULL,
    `total_amount` DECIMAL(12,2) NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Approved', -- 'Draft', 'Approved', 'Shipped', 'Received', 'Closed'
    `payment_terms` VARCHAR(50) DEFAULT 'Net 30',
    FOREIGN KEY (`supplier_id`) REFERENCES `supplier_directory` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. ANALYTICS: analytics_kpi_snapshots
CREATE TABLE IF NOT EXISTS `analytics_kpi_snapshots` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `metric_category` VARCHAR(50) NOT NULL, -- 'Throughput', 'Space', 'Workforce', 'Accuracy', 'AI'
    `metric_key` VARCHAR(50) NOT NULL,
    `metric_label` VARCHAR(100) NOT NULL,
    `metric_value` DOUBLE NOT NULL,
    `unit` VARCHAR(20) DEFAULT '',
    `change_pct` DECIMAL(5,2) DEFAULT 0.0,
    `trend` VARCHAR(20) DEFAULT 'up', -- 'up', 'down', 'neutral'
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. SETTINGS: system_settings
CREATE TABLE IF NOT EXISTS `system_settings` (
    `setting_key` VARCHAR(100) PRIMARY KEY,
    `setting_value` TEXT NOT NULL,
    `category` VARCHAR(50) NOT NULL, -- 'General', 'DigitalTwin', 'Telemetry', 'Notifications', 'Security'
    `description` VARCHAR(255) NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
