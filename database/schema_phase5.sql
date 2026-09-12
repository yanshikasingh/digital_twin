USE `omnistock_twin`;

-- 1. warehouse_missions
CREATE TABLE IF NOT EXISTS `warehouse_missions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `mission_type` VARCHAR(100) NOT NULL,
    `priority` VARCHAR(20) DEFAULT 'Normal',
    `status` VARCHAR(50) DEFAULT 'Created',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. fleet_vehicles
CREATE TABLE IF NOT EXISTS `fleet_vehicles` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `vehicle_code` VARCHAR(50) UNIQUE NOT NULL,
    `vehicle_type` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Available',
    `battery_level` INT DEFAULT 100,
    `fuel_level` INT DEFAULT 100,
    `speed` DOUBLE DEFAULT 0.0,
    `capacity` DOUBLE DEFAULT 0.0,
    `current_x` DOUBLE DEFAULT 0.0,
    `current_z` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. warehouse_workers
CREATE TABLE IF NOT EXISTS `warehouse_workers` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `employee_id` VARCHAR(50) UNIQUE NOT NULL,
    `role` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Available',
    `shift` VARCHAR(50) DEFAULT 'Morning',
    `current_zone` VARCHAR(50) NULL,
    `current_x` DOUBLE DEFAULT 0.0,
    `current_z` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. warehouse_tasks
CREATE TABLE IF NOT EXISTS `warehouse_tasks` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `task_type` VARCHAR(100) NOT NULL,
    `priority` VARCHAR(20) DEFAULT 'Normal',
    `status` VARCHAR(50) DEFAULT 'Created',
    `assigned_worker` VARCHAR(50) NULL,
    `assigned_vehicle` VARCHAR(50) NULL,
    `start_x` DOUBLE DEFAULT 0.0,
    `start_z` DOUBLE DEFAULT 0.0,
    `end_x` DOUBLE DEFAULT 0.0,
    `end_z` DOUBLE DEFAULT 0.0,
    `inventory_id` INT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`assigned_worker`) REFERENCES `warehouse_workers` (`id`) ON DELETE SET NULL,
    FOREIGN KEY (`assigned_vehicle`) REFERENCES `fleet_vehicles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. mission_tasks
CREATE TABLE IF NOT EXISTS `mission_tasks` (
    `mission_id` INT NOT NULL,
    `task_id` VARCHAR(50) NOT NULL,
    `sequence` INT DEFAULT 0,
    PRIMARY KEY (`mission_id`, `task_id`),
    FOREIGN KEY (`mission_id`) REFERENCES `warehouse_missions` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`task_id`) REFERENCES `warehouse_tasks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. charging_stations
CREATE TABLE IF NOT EXISTS `charging_stations` (
    `station_id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `location_x` DOUBLE DEFAULT 0.0,
    `location_z` DOUBLE DEFAULT 0.0,
    `status` VARCHAR(50) DEFAULT 'Available',
    `queue_length` INT DEFAULT 0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. operation_timeline
CREATE TABLE IF NOT EXISTS `operation_timeline` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `event` VARCHAR(100) NOT NULL,
    `entity` VARCHAR(100) NOT NULL,
    `payload` TEXT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. equipment_assets
CREATE TABLE IF NOT EXISTS `equipment_assets` (
    `asset_id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `type` VARCHAR(50) NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Available',
    `assigned_to` VARCHAR(50) NULL,
    `location_x` DOUBLE DEFAULT 0.0,
    `location_z` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`assigned_to`) REFERENCES `warehouse_workers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. dock_doors
CREATE TABLE IF NOT EXISTS `dock_doors` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `dock_code` VARCHAR(50) UNIQUE NOT NULL,
    `dock_type` VARCHAR(50) DEFAULT 'Inbound',
    `status` VARCHAR(50) DEFAULT 'Available',
    `current_truck` VARCHAR(100) NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. truck_schedule
CREATE TABLE IF NOT EXISTS `truck_schedule` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `truck_number` VARCHAR(50) NOT NULL,
    `carrier` VARCHAR(100) NOT NULL,
    `arrival_time` DATETIME NULL,
    `departure_time` DATETIME NULL,
    `assigned_dock` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'Scheduled',
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`assigned_dock`) REFERENCES `dock_doors` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. workforce_performance
CREATE TABLE IF NOT EXISTS `workforce_performance` (
    `worker_id` VARCHAR(50) PRIMARY KEY,
    `tasks_completed` INT DEFAULT 0,
    `distance_walked` DOUBLE DEFAULT 0.0,
    `pick_rate` DOUBLE DEFAULT 0.0,
    `utilization` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`worker_id`) REFERENCES `warehouse_workers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. fleet_events
CREATE TABLE IF NOT EXISTS `fleet_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `vehicle_id` VARCHAR(50) NOT NULL,
    `event_type` VARCHAR(100) NOT NULL,
    `payload` TEXT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`vehicle_id`) REFERENCES `fleet_vehicles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
