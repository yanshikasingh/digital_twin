-- database/schema_phase8.sql
-- Phase 8: Comprehensive Inbound Operations & Warehouse Management System

USE `omnistock_twin`;

-- 1. inbound_asns
CREATE TABLE IF NOT EXISTS `inbound_asns` (
    `id` VARCHAR(50) PRIMARY KEY,
    `asn_number` VARCHAR(50) UNIQUE NOT NULL,
    `supplier_id` VARCHAR(50) NULL,
    `supplier_name` VARCHAR(100) NOT NULL,
    `purchase_order` VARCHAR(50) NOT NULL,
    `expected_arrival` DATETIME NOT NULL,
    `vehicle_number` VARCHAR(50) NOT NULL,
    `driver_name` VARCHAR(100) NOT NULL,
    `assigned_dock` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'EXPECTED', -- 'EXPECTED', 'ARRIVED', 'DOCKED', 'RECEIVING', 'INSPECTING', 'PUTAWAY', 'GRN_PENDING', 'COMPLETED'
    `previous_status` VARCHAR(50) NULL, -- used to restore state after resolving EXCEPTION
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`assigned_dock`) REFERENCES `dock_doors` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. inbound_asn_items
CREATE TABLE IF NOT EXISTS `inbound_asn_items` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `asn_id` VARCHAR(50) NOT NULL,
    `sku` VARCHAR(50) NOT NULL,
    `expected_qty` INT NOT NULL,
    FOREIGN KEY (`asn_id`) REFERENCES `inbound_asns` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`sku`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. gate_arrivals
CREATE TABLE IF NOT EXISTS `gate_arrivals` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `asn_id` VARCHAR(50) NULL,
    `vehicle_number` VARCHAR(50) NOT NULL,
    `driver_name` VARCHAR(100) NOT NULL,
    `gate_in_time` DATETIME NOT NULL,
    `gate_out_time` DATETIME NULL,
    `assigned_dock` VARCHAR(50) NULL,
    `security_verified` TINYINT(1) DEFAULT 0,
    `status` VARCHAR(50) DEFAULT 'Checked-In', -- 'Checked-In', 'Docked', 'Departed'
    FOREIGN KEY (`asn_id`) REFERENCES `inbound_asns` (`id`) ON DELETE SET NULL,
    FOREIGN KEY (`assigned_dock`) REFERENCES `dock_doors` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. receiving_log
CREATE TABLE IF NOT EXISTS `receiving_log` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `asn_id` VARCHAR(50) NOT NULL,
    `sku` VARCHAR(50) NOT NULL,
    `expected_qty` INT NOT NULL,
    `received_qty` INT DEFAULT 0,
    `damaged_qty` INT DEFAULT 0,
    `missing_qty` INT DEFAULT 0,
    `received_by` VARCHAR(50) NULL,
    `received_at` DATETIME NULL,
    FOREIGN KEY (`asn_id`) REFERENCES `inbound_asns` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`sku`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. quality_inspections
CREATE TABLE IF NOT EXISTS `quality_inspections` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `receiving_log_id` INT NOT NULL,
    `sku` VARCHAR(50) NOT NULL,
    `inspection_status` VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'PASS', 'FAIL', 'PARTIAL_PASS'
    `inspector` VARCHAR(100) NULL,
    `damaged_qty` INT DEFAULT 0,
    `rejected_qty` INT DEFAULT 0,
    `reason` TEXT NULL,
    `quarantine_location` VARCHAR(100) NULL,
    `inspected_at` DATETIME NULL,
    FOREIGN KEY (`receiving_log_id`) REFERENCES `receiving_log` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`sku`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. putaway_recommendations
CREATE TABLE IF NOT EXISTS `putaway_recommendations` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `receiving_log_id` INT NOT NULL,
    `sku` VARCHAR(50) NOT NULL,
    `qty` INT NOT NULL,
    `recommended_zone` VARCHAR(50) NOT NULL,
    `recommended_rack` VARCHAR(50) NULL,
    `recommended_shelf` VARCHAR(50) NULL,
    `recommended_slot` VARCHAR(50) NULL,
    `warehouse_entity_id` VARCHAR(50) NULL, -- targets a 3D model node (e.g. rack_101)
    `status` VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'COMPLETED'
    `completed_at` DATETIME NULL,
    FOREIGN KEY (`receiving_log_id`) REFERENCES `receiving_log` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`sku`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. inbound_exceptions
CREATE TABLE IF NOT EXISTS `inbound_exceptions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `exception_code` VARCHAR(50) UNIQUE NOT NULL,
    `type` VARCHAR(100) NOT NULL, -- 'Quantity Mismatch', 'Damaged Goods', 'Wrong Product', 'Missing Documents', 'Late Arrival'
    `reference_id` VARCHAR(50) NOT NULL, -- ASN ID or PO number
    `description` TEXT NOT NULL,
    `status` VARCHAR(50) DEFAULT 'PENDING REVIEW', -- 'PENDING REVIEW', 'RESOLVED'
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `resolved_at` DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. inbound_documents
CREATE TABLE IF NOT EXISTS `inbound_documents` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `reference_id` VARCHAR(50) NOT NULL, -- ASN ID or PO number
    `document_type` VARCHAR(100) NOT NULL, -- 'Purchase Order', 'ASN', 'GRN', 'Inspection Report'
    `file_path` VARCHAR(255) NOT NULL,
    `uploaded_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. goods_received_notes
CREATE TABLE IF NOT EXISTS `goods_received_notes` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `grn_number` VARCHAR(50) UNIQUE NOT NULL,
    `asn_id` VARCHAR(50) NOT NULL,
    `purchase_order` VARCHAR(50) NOT NULL,
    `total_expected` INT NOT NULL,
    `total_received` INT NOT NULL,
    `total_damaged` INT NOT NULL,
    `total_accepted` INT NOT NULL,
    `status` VARCHAR(50) DEFAULT 'DRAFT', -- 'DRAFT', 'COMPLETED'
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `completed_at` DATETIME NULL,
    FOREIGN KEY (`asn_id`) REFERENCES `inbound_asns` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. inbound_events
CREATE TABLE IF NOT EXISTS `inbound_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `inbound_id` VARCHAR(50) NOT NULL, -- references inbound_asns.id
    `event_type` VARCHAR(100) NOT NULL,
    `user_id` VARCHAR(50) DEFAULT 'System',
    `old_status` VARCHAR(50) NULL,
    `new_status` VARCHAR(50) NOT NULL,
    `metadata` TEXT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`inbound_id`) REFERENCES `inbound_asns` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
