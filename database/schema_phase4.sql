USE `omnistock_twin`;

-- 1. product_profiles
CREATE TABLE IF NOT EXISTS `product_profiles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `profile_name` VARCHAR(100) UNIQUE NOT NULL,
    `storage_rules` TEXT NULL,
    `handling_rules` TEXT NULL,
    `temperature` VARCHAR(50) DEFAULT 'Ambient',
    `packaging` VARCHAR(100) DEFAULT 'Carton'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. products
CREATE TABLE IF NOT EXISTS `products` (
    `sku` VARCHAR(50) PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `profile_id` INT NULL,
    `weight` DOUBLE DEFAULT 0.0,
    `size_class` VARCHAR(20) DEFAULT 'Medium',
    `weight_class` VARCHAR(20) DEFAULT 'Light',
    `abc_class` VARCHAR(5) DEFAULT 'C',
    `xyz_class` VARCHAR(5) DEFAULT 'Z',
    `temperature_requirement` VARCHAR(50) DEFAULT 'Ambient',
    `hazard_classification` VARCHAR(50) DEFAULT 'None',
    `fragile` TINYINT(1) DEFAULT 0,
    `turnover_rate` VARCHAR(20) DEFAULT 'Low',
    `expiry_requirement` VARCHAR(20) DEFAULT 'FIFO',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`profile_id`) REFERENCES `product_profiles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. inventory_batches
CREATE TABLE IF NOT EXISTS `inventory_batches` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` VARCHAR(50) NOT NULL,
    `batch_number` VARCHAR(50) NOT NULL,
    `manufacture_date` DATE NULL,
    `expiry_date` DATE NULL,
    `supplier_id` VARCHAR(50) NULL,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. inventory_locations
CREATE TABLE IF NOT EXISTS `inventory_locations` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `entity_slot_id` VARCHAR(50) NOT NULL,
    `product_id` VARCHAR(50) NOT NULL,
    `batch_id` INT NULL,
    `quantity` INT DEFAULT 0,
    `reserved_quantity` INT DEFAULT 0,
    `status` VARCHAR(50) DEFAULT 'Received',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`entity_slot_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`sku`) ON DELETE CASCADE,
    FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. inventory_states
CREATE TABLE IF NOT EXISTS `inventory_states` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `inventory_id` INT NOT NULL,
    `state` VARCHAR(50) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`inventory_id`) REFERENCES `inventory_locations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. inventory_movements
CREATE TABLE IF NOT EXISTS `inventory_movements` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `movement_type` VARCHAR(50) NOT NULL,
    `product_id` VARCHAR(50) NOT NULL,
    `from_slot` VARCHAR(50) NULL,
    `to_slot` VARCHAR(50) NULL,
    `quantity` INT NOT NULL,
    `performed_by` VARCHAR(100) DEFAULT 'System',
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. inventory_reservations
CREATE TABLE IF NOT EXISTS `inventory_reservations` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` VARCHAR(50) NOT NULL,
    `slot_id` VARCHAR(50) NOT NULL,
    `reserved_quantity` INT NOT NULL,
    `order_id` VARCHAR(50) NULL,
    `expires_at` TIMESTAMP NULL,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`sku`) ON DELETE CASCADE,
    FOREIGN KEY (`slot_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. inventory_reservation_history
CREATE TABLE IF NOT EXISTS `inventory_reservation_history` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `reservation_id` INT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `released_at` TIMESTAMP NULL,
    `order_id` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'Active'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. replenishment_rules
CREATE TABLE IF NOT EXISTS `replenishment_rules` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` VARCHAR(50) NOT NULL,
    `minimum_quantity` INT NOT NULL,
    `maximum_quantity` INT NOT NULL,
    `preferred_zone` VARCHAR(50) NULL,
    `strategy` VARCHAR(50) DEFAULT 'FIFO',
    FOREIGN KEY (`product_id`) REFERENCES `products` (`sku`) ON DELETE CASCADE,
    FOREIGN KEY (`preferred_zone`) REFERENCES `warehouse_entities` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. storage_compatibility
CREATE TABLE IF NOT EXISTS `storage_compatibility` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_type` VARCHAR(50) NOT NULL,
    `allowed_zone` VARCHAR(50) NULL,
    `allowed_temperature` VARCHAR(50) DEFAULT 'Ambient',
    `hazard_rules` VARCHAR(255) DEFAULT 'None',
    `fragile_rules` VARCHAR(255) DEFAULT 'None'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. inventory_events
CREATE TABLE IF NOT EXISTS `inventory_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `event_type` VARCHAR(50) NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
