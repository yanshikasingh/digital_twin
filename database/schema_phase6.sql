USE `omnistock_twin`;

-- 1. device_groups
CREATE TABLE IF NOT EXISTS `device_groups` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `group_name` VARCHAR(100) NOT NULL,
    `group_description` TEXT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. sensor_devices
CREATE TABLE IF NOT EXISTS `sensor_devices` (
    `id` VARCHAR(50) PRIMARY KEY,
    `device_code` VARCHAR(50) UNIQUE NOT NULL,
    `device_type` VARCHAR(50) NOT NULL,
    `manufacturer` VARCHAR(100) NULL,
    `firmware` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'Online',
    `warehouse_id` INT NOT NULL,
    `zone_id` VARCHAR(50) NULL,
    `group_id` INT NULL,
    `location_x` DOUBLE DEFAULT 0.0,
    `location_y` DOUBLE DEFAULT 0.0,
    `location_z` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`group_id`) REFERENCES `device_groups` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. device_capabilities
CREATE TABLE IF NOT EXISTS `device_capabilities` (
    `device_id` VARCHAR(50) NOT NULL,
    `feature` VARCHAR(100) NOT NULL,
    `value` VARCHAR(255) NOT NULL,
    PRIMARY KEY (`device_id`, `feature`),
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. device_calibration
CREATE TABLE IF NOT EXISTS `device_calibration` (
    `device_id` VARCHAR(50) PRIMARY KEY,
    `last_calibrated` DATETIME NOT NULL,
    `next_due` DATETIME NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Valid',
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. device_health
CREATE TABLE IF NOT EXISTS `device_health` (
    `device_id` VARCHAR(50) PRIMARY KEY,
    `online` TINYINT DEFAULT 1,
    `last_seen` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `latency` INT DEFAULT 0,
    `battery` INT DEFAULT 100,
    `signal_strength` INT DEFAULT 100,
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. telemetry_stream
CREATE TABLE IF NOT EXISTS `telemetry_stream` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `device_id` VARCHAR(50) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `payload` TEXT NOT NULL,
    `quality` VARCHAR(20) DEFAULT 'Good',
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE,
    INDEX `idx_device_time` (`device_id`, `timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. sensor_readings
CREATE TABLE IF NOT EXISTS `sensor_readings` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `sensor_id` VARCHAR(50) NOT NULL,
    `temperature` DOUBLE DEFAULT NULL,
    `humidity` DOUBLE DEFAULT NULL,
    `battery` INT DEFAULT NULL,
    `signal` INT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`sensor_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE,
    INDEX `idx_sensor_time` (`sensor_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. rfid_events
CREATE TABLE IF NOT EXISTS `rfid_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `reader_id` VARCHAR(50) NOT NULL,
    `tag_id` VARCHAR(100) NOT NULL,
    `event_type` VARCHAR(50) NOT NULL,
    `location` VARCHAR(100) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`reader_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE,
    INDEX `idx_reader_time` (`reader_id`, `timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. plc_events
CREATE TABLE IF NOT EXISTS `plc_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `controller` VARCHAR(50) NOT NULL,
    `signal` VARCHAR(100) NOT NULL,
    `value` VARCHAR(100) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`controller`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE,
    INDEX `idx_controller_time` (`controller`, `timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. telemetry_rules
CREATE TABLE IF NOT EXISTS `telemetry_rules` (
    `rule_id` VARCHAR(50) PRIMARY KEY,
    `device_type` VARCHAR(50) NULL,
    `condition_expression` VARCHAR(255) NOT NULL,
    `severity` VARCHAR(20) DEFAULT 'Warning',
    `enabled` TINYINT DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. alarm_events
CREATE TABLE IF NOT EXISTS `alarm_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `severity` VARCHAR(20) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `message` TEXT NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Active',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. telemetry_acknowledgements
CREATE TABLE IF NOT EXISTS `telemetry_acknowledgements` (
    `alarm_id` INT PRIMARY KEY,
    `acknowledged_by` VARCHAR(100) NOT NULL,
    `time` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`alarm_id`) REFERENCES `alarm_events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. digital_twin_sync
CREATE TABLE IF NOT EXISTS `digital_twin_sync` (
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(50) NOT NULL,
    `sync_status` VARCHAR(50) DEFAULT 'Synced',
    `last_sync` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`entity_type`, `entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
