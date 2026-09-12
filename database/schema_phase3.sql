USE `omnistock_twin`;

-- 1. warehouse_racks (Joined on warehouse_entities.id)
CREATE TABLE IF NOT EXISTS `warehouse_racks` (
    `rack_id` VARCHAR(50) PRIMARY KEY,
    `zone_id` VARCHAR(50) NULL,
    `rack_type` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `level` INT DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`rack_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. rack_configuration
CREATE TABLE IF NOT EXISTS `rack_configuration` (
    `rack_id` VARCHAR(50) PRIMARY KEY,
    `levels` INT DEFAULT 1,
    `slots_per_shelf` INT DEFAULT 3,
    `depth` DOUBLE DEFAULT 1.0,
    `capacity` INT DEFAULT 0,
    `max_weight` DOUBLE DEFAULT 0.0,
    `rack_material` VARCHAR(50) DEFAULT 'steel',
    `aisle_width` DOUBLE DEFAULT 3.0,
    FOREIGN KEY (`rack_id`) REFERENCES `warehouse_racks` (`rack_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. warehouse_shelves (Joined on warehouse_entities.id)
CREATE TABLE IF NOT EXISTS `warehouse_shelves` (
    `shelf_id` VARCHAR(50) PRIMARY KEY,
    `rack_id` VARCHAR(50) NULL,
    `shelf_number` INT NOT NULL,
    `capacity` INT DEFAULT 0,
    `status` VARCHAR(50) NOT NULL,
    FOREIGN KEY (`shelf_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`rack_id`) REFERENCES `warehouse_racks` (`rack_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. warehouse_slots (Joined on warehouse_entities.id)
CREATE TABLE IF NOT EXISTS `warehouse_slots` (
    `slot_id` VARCHAR(50) PRIMARY KEY,
    `shelf_id` VARCHAR(50) NULL,
    `slot_code` VARCHAR(100) UNIQUE NOT NULL,
    `position_index` INT DEFAULT 0,
    `capacity` INT DEFAULT 0,
    `occupied` TINYINT(1) DEFAULT 0,
    FOREIGN KEY (`slot_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`shelf_id`) REFERENCES `warehouse_shelves` (`shelf_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. storage_profiles
CREATE TABLE IF NOT EXISTS `storage_profiles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) UNIQUE NOT NULL,
    `description` TEXT NULL,
    `default_levels` INT DEFAULT 4,
    `default_depth` DOUBLE DEFAULT 1.1,
    `default_capacity` INT DEFAULT 12,
    `default_max_weight` DOUBLE DEFAULT 2000.0,
    `default_aisle_width` DOUBLE DEFAULT 3.2
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. aisle_network (Joined on warehouse_entities.id)
CREATE TABLE IF NOT EXISTS `aisle_network` (
    `aisle_id` VARCHAR(50) PRIMARY KEY,
    `zone_id` VARCHAR(50) NULL,
    `width` DOUBLE DEFAULT 3.0,
    `direction` VARCHAR(20) DEFAULT 'both',
    `forklift_type` VARCHAR(50) DEFAULT 'counterbalance',
    `speed_limit` DOUBLE DEFAULT 5.0,
    FOREIGN KEY (`aisle_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
