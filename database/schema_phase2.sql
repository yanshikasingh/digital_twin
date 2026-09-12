USE `omnistock_twin`;

-- 1. warehouse_zones (Joined on warehouse_entities.id)
CREATE TABLE IF NOT EXISTS `warehouse_zones` (
    `zone_id` VARCHAR(50) PRIMARY KEY,
    `parent_zone_id` VARCHAR(50) NULL,
    `zone_code` VARCHAR(50) NOT NULL,
    `zone_name` VARCHAR(100) NOT NULL,
    `zone_type` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `priority` INT DEFAULT 1,
    `level` INT DEFAULT 0,
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`parent_zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. zone_constraints
CREATE TABLE IF NOT EXISTS `zone_constraints` (
    `zone_id` VARCHAR(50) PRIMARY KEY,
    `min_area` DOUBLE DEFAULT 0.0,
    `max_area` DOUBLE DEFAULT 0.0,
    `temperature` DOUBLE DEFAULT 20.0,
    `humidity` DOUBLE DEFAULT 40.0,
    `fire_rating` VARCHAR(50) DEFAULT 'standard',
    `forklift_access` TINYINT(1) DEFAULT 1,
    `pedestrian_access` TINYINT(1) DEFAULT 1,
    `reserved_margin` DOUBLE DEFAULT 0.5,
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. zone_statistics
CREATE TABLE IF NOT EXISTS `zone_statistics` (
    `zone_id` VARCHAR(50) PRIMARY KEY,
    `total_area` DOUBLE DEFAULT 0.0,
    `usable_area` DOUBLE DEFAULT 0.0,
    `occupied_area` DOUBLE DEFAULT 0.0,
    `free_area` DOUBLE DEFAULT 0.0,
    `utilization` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. zone_relationships
CREATE TABLE IF NOT EXISTS `zone_relationships` (
    `zone_id` VARCHAR(50) NOT NULL,
    `related_zone_id` VARCHAR(50) NOT NULL,
    `relationship` VARCHAR(50) NOT NULL,
    `distance` DOUBLE DEFAULT 0.0,
    PRIMARY KEY (`zone_id`, `related_zone_id`),
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE,
    FOREIGN KEY (`related_zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. zone_templates
CREATE TABLE IF NOT EXISTS `zone_templates` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `layout_json` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. workflow_graph
CREATE TABLE IF NOT EXISTS `workflow_graph` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `from_zone` VARCHAR(50) NOT NULL,
    `to_zone` VARCHAR(50) NOT NULL,
    `priority` INT DEFAULT 1,
    `distance` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`from_zone`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE,
    FOREIGN KEY (`to_zone`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. reservation_areas (Joined on warehouse_entities.id)
CREATE TABLE IF NOT EXISTS `reservation_areas` (
    `reservation_id` VARCHAR(50) PRIMARY KEY,
    `locked` TINYINT(1) DEFAULT 1,
    `level` INT DEFAULT 0,
    FOREIGN KEY (`reservation_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. optimization_rules
CREATE TABLE IF NOT EXISTS `optimization_rules` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `rule_name` VARCHAR(100) NOT NULL,
    `rule_value` VARCHAR(100) NOT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
