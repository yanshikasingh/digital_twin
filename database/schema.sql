CREATE DATABASE IF NOT EXISTS `omnistock_twin`;
USE `omnistock_twin`;

-- 1. warehouses
CREATE TABLE IF NOT EXISTS `warehouses` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_code` VARCHAR(50) UNIQUE NOT NULL,
    `warehouse_name` VARCHAR(100) NOT NULL,
    `type` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `shape` VARCHAR(50) DEFAULT 'rectangle',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. warehouse_entities
CREATE TABLE IF NOT EXISTS `warehouse_entities` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `parent_id` VARCHAR(50) NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`parent_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. entity_transform
CREATE TABLE IF NOT EXISTS `entity_transform` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `x` DOUBLE DEFAULT 0.0,
    `y` DOUBLE DEFAULT 0.0,
    `z` DOUBLE DEFAULT 0.0,
    `rotation_x` DOUBLE DEFAULT 0.0,
    `rotation_y` DOUBLE DEFAULT 0.0,
    `rotation_z` DOUBLE DEFAULT 0.0,
    `scale_x` DOUBLE DEFAULT 1.0,
    `scale_y` DOUBLE DEFAULT 1.0,
    `scale_z` DOUBLE DEFAULT 1.0,
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. entity_geometry
CREATE TABLE IF NOT EXISTS `entity_geometry` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `length` DOUBLE DEFAULT 0.0,
    `width` DOUBLE DEFAULT 0.0,
    `height` DOUBLE DEFAULT 0.0,
    `shape` VARCHAR(50) DEFAULT 'rectangle',
    `points_json` TEXT NULL,
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. entity_render
CREATE TABLE IF NOT EXISTS `entity_render` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `material` VARCHAR(50) DEFAULT 'default',
    `layer` VARCHAR(50) DEFAULT 'default',
    `visible` TINYINT(1) DEFAULT 1,
    `color` VARCHAR(20) DEFAULT '#ffffff',
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. entity_metadata
CREATE TABLE IF NOT EXISTS `entity_metadata` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `tags` VARCHAR(255) NULL,
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. warehouse_settings
CREATE TABLE IF NOT EXISTS `warehouse_settings` (
    `warehouse_id` INT PRIMARY KEY,
    `grid_size` DOUBLE DEFAULT 1.0,
    `grid_visible` TINYINT(1) DEFAULT 1,
    `theme` VARCHAR(50) DEFAULT 'dark',
    `measurement_unit` VARCHAR(10) DEFAULT 'm',
    `camera_mode` VARCHAR(50) DEFAULT 'perspective',
    `default_zoom` DOUBLE DEFAULT 1.0,
    `snap_to_grid` TINYINT(1) DEFAULT 1,
    `workspace_json` LONGTEXT NULL,
    `show_coordinates` TINYINT(1) DEFAULT 1,
    `show_compass` TINYINT(1) DEFAULT 1,
    `show_measurements` TINYINT(1) DEFAULT 1,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. warehouse_measurements
CREATE TABLE IF NOT EXISTS `warehouse_measurements` (
    `warehouse_id` INT PRIMARY KEY,
    `length` DOUBLE DEFAULT 0.0,
    `width` DOUBLE DEFAULT 0.0,
    `height` DOUBLE DEFAULT 0.0,
    `area` DOUBLE DEFAULT 0.0,
    `volume` DOUBLE DEFAULT 0.0,
    `usable_area` DOUBLE DEFAULT 0.0,
    `reserved_area` DOUBLE DEFAULT 0.0,
    `storage_area` DOUBLE DEFAULT 0.0,
    `free_area` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. warehouse_event_source_log
CREATE TABLE IF NOT EXISTS `warehouse_event_source_log` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `event_type` VARCHAR(100) NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. warehouse_versions
CREATE TABLE IF NOT EXISTS `warehouse_versions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `version_number` INT NOT NULL,
    `layout_json` LONGTEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
