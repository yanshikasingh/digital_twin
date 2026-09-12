-- ============================================================================
-- Omnistock Digital Twin — Unified Master Database Schema (Phases 1-7)
-- Database: omnistock_twin
-- Target RDBMS: MySQL 5.7+ / MariaDB 10.2+ / InnoDB / utf8mb4
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `omnistock_twin` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `omnistock_twin`;

SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- PHASE 1: CORE SPATIAL INFRASTRUCTURE & WAREHOUSE ENTITY MODEL
-- ============================================================================

-- 1. Warehouses master table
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

-- 2. Warehouse Entities (Polymorphic Spatial Objects)
CREATE TABLE IF NOT EXISTS `warehouse_entities` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `parent_id` VARCHAR(50) NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`parent_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Entity Spatial Transform (Position, Rotation, Scale)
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

-- 4. Entity Spatial Geometry Dimensions
CREATE TABLE IF NOT EXISTS `entity_geometry` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `length` DOUBLE DEFAULT 0.0,
    `width` DOUBLE DEFAULT 0.0,
    `height` DOUBLE DEFAULT 0.0,
    `shape` VARCHAR(50) DEFAULT 'rectangle',
    `points_json` TEXT NULL,
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Entity Material & 3D Render Styling
CREATE TABLE IF NOT EXISTS `entity_render` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `material` VARCHAR(50) DEFAULT 'default',
    `layer` VARCHAR(50) DEFAULT 'default',
    `visible` TINYINT(1) DEFAULT 1,
    `color` VARCHAR(20) DEFAULT '#ffffff',
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Entity Descriptive Metadata
CREATE TABLE IF NOT EXISTS `entity_metadata` (
    `entity_id` VARCHAR(50) PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `tags` VARCHAR(255) NULL,
    FOREIGN KEY (`entity_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Warehouse Global Viewport & Grid Settings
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

-- 8. Warehouse Physical Measurements & Metrics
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

-- 9. Warehouse Event Source Audit Log
CREATE TABLE IF NOT EXISTS `warehouse_event_source_log` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `event_type` VARCHAR(100) NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Warehouse Layout Snapshots & Version History
CREATE TABLE IF NOT EXISTS `warehouse_versions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `version_number` INT NOT NULL,
    `layout_json` LONGTEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHASE 2: SPATIAL ZONES & WORKFLOW GRAPH
-- ============================================================================

-- 11. Warehouse Spatial Zones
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

-- 12. Zone Environmental & Capacity Constraints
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

-- 13. Zone Utilization Statistics
CREATE TABLE IF NOT EXISTS `zone_statistics` (
    `zone_id` VARCHAR(50) PRIMARY KEY,
    `total_area` DOUBLE DEFAULT 0.0,
    `usable_area` DOUBLE DEFAULT 0.0,
    `occupied_area` DOUBLE DEFAULT 0.0,
    `free_area` DOUBLE DEFAULT 0.0,
    `utilization` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Zone Adjacency Relationships
CREATE TABLE IF NOT EXISTS `zone_relationships` (
    `zone_id` VARCHAR(50) NOT NULL,
    `related_zone_id` VARCHAR(50) NOT NULL,
    `relationship` VARCHAR(50) NOT NULL,
    `distance` DOUBLE DEFAULT 0.0,
    PRIMARY KEY (`zone_id`, `related_zone_id`),
    FOREIGN KEY (`zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE,
    FOREIGN KEY (`related_zone_id`) REFERENCES `warehouse_zones` (`zone_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Pre-built Zone Templates
CREATE TABLE IF NOT EXISTS `zone_templates` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `layout_json` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Zone Workflow Graph & Directed Path Network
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

-- 17. Reserved Areas
CREATE TABLE IF NOT EXISTS `reservation_areas` (
    `reservation_id` VARCHAR(50) PRIMARY KEY,
    `locked` TINYINT(1) DEFAULT 1,
    `level` INT DEFAULT 0,
    FOREIGN KEY (`reservation_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Spatial Optimization Rules
CREATE TABLE IF NOT EXISTS `optimization_rules` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `rule_name` VARCHAR(100) NOT NULL,
    `rule_value` VARCHAR(100) NOT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHASE 3: MULTI-TIER RACKS, SHELVES, STORAGE SLOTS & AISLE NETWORK
-- ============================================================================

-- 19. Warehouse Racks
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

-- 20. Rack Dimensional Configuration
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

-- 21. Rack Shelves
CREATE TABLE IF NOT EXISTS `warehouse_shelves` (
    `shelf_id` VARCHAR(50) PRIMARY KEY,
    `rack_id` VARCHAR(50) NULL,
    `shelf_number` INT NOT NULL,
    `capacity` INT DEFAULT 0,
    `status` VARCHAR(50) NOT NULL,
    FOREIGN KEY (`shelf_id`) REFERENCES `warehouse_entities` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`rack_id`) REFERENCES `warehouse_racks` (`rack_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Individual Storage Slots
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

-- 23. Preset Storage Profiles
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

-- 24. Aisle Network Topology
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

-- ============================================================================
-- PHASE 4: PRODUCT CATALOG, INVENTORY LOCATIONS & STOCK MOVEMENTS
-- ============================================================================

-- 25. Product Handling & Storage Profiles
CREATE TABLE IF NOT EXISTS `product_profiles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `profile_name` VARCHAR(100) UNIQUE NOT NULL,
    `storage_rules` TEXT NULL,
    `handling_rules` TEXT NULL,
    `temperature` VARCHAR(50) DEFAULT 'Ambient',
    `packaging` VARCHAR(100) DEFAULT 'Carton'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. Products Master (SKUs)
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

-- 27. Inventory Batches / Lots
CREATE TABLE IF NOT EXISTS `inventory_batches` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` VARCHAR(50) NOT NULL,
    `batch_number` VARCHAR(50) NOT NULL,
    `manufacture_date` DATE NULL,
    `expiry_date` DATE NULL,
    `supplier_id` VARCHAR(50) NULL,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`sku`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. Physical Stock Locations (Mapping Products to Storage Slots)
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

-- 29. Inventory Lifecycle State History
CREATE TABLE IF NOT EXISTS `inventory_states` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `inventory_id` INT NOT NULL,
    `state` VARCHAR(50) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`inventory_id`) REFERENCES `inventory_locations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. Stock Movements Log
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

-- 31. Active Inventory Reservations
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

-- 32. Inventory Reservation History
CREATE TABLE IF NOT EXISTS `inventory_reservation_history` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `reservation_id` INT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `released_at` TIMESTAMP NULL,
    `order_id` VARCHAR(50) NULL,
    `status` VARCHAR(50) DEFAULT 'Active'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 33. Automated Replenishment Rules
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

-- 34. Product-Zone Storage Compatibility Rules
CREATE TABLE IF NOT EXISTS `storage_compatibility` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_type` VARCHAR(50) NOT NULL,
    `allowed_zone` VARCHAR(50) NULL,
    `allowed_temperature` VARCHAR(50) DEFAULT 'Ambient',
    `hazard_rules` VARCHAR(255) DEFAULT 'None',
    `fragile_rules` VARCHAR(255) DEFAULT 'None'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 35. Inventory System Events Log
CREATE TABLE IF NOT EXISTS `inventory_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `event_type` VARCHAR(50) NOT NULL,
    `payload` LONGTEXT NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHASE 5: FLEET AGVS, WORKFORCE & WAREHOUSE MISSIONS
-- ============================================================================

-- 36. Warehouse Missions
CREATE TABLE IF NOT EXISTS `warehouse_missions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `mission_type` VARCHAR(100) NOT NULL,
    `priority` VARCHAR(20) DEFAULT 'Normal',
    `status` VARCHAR(50) DEFAULT 'Created',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 37. Fleet Vehicles (AGVs, Forklifts, AMRs)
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

-- 38. Warehouse Workers / Operators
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

-- 39. Warehouse Operational Tasks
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

-- 40. Mission Tasks Sequence Mapping
CREATE TABLE IF NOT EXISTS `mission_tasks` (
    `mission_id` INT NOT NULL,
    `task_id` VARCHAR(50) NOT NULL,
    `sequence` INT DEFAULT 0,
    PRIMARY KEY (`mission_id`, `task_id`),
    FOREIGN KEY (`mission_id`) REFERENCES `warehouse_missions` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`task_id`) REFERENCES `warehouse_tasks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 41. AGV Charging Stations
CREATE TABLE IF NOT EXISTS `charging_stations` (
    `station_id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `location_x` DOUBLE DEFAULT 0.0,
    `location_z` DOUBLE DEFAULT 0.0,
    `status` VARCHAR(50) DEFAULT 'Available',
    `queue_length` INT DEFAULT 0,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 42. Operations Timeline Log
CREATE TABLE IF NOT EXISTS `operation_timeline` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `event` VARCHAR(100) NOT NULL,
    `entity` VARCHAR(100) NOT NULL,
    `payload` TEXT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 43. Material Handling Equipment Assets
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

-- 44. Inbound / Outbound Dock Doors
CREATE TABLE IF NOT EXISTS `dock_doors` (
    `id` VARCHAR(50) PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `dock_code` VARCHAR(50) UNIQUE NOT NULL,
    `dock_type` VARCHAR(50) DEFAULT 'Inbound',
    `status` VARCHAR(50) DEFAULT 'Available',
    `current_truck` VARCHAR(100) NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 45. Truck Delivery Schedule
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

-- 46. Workforce Productivity & Performance Metrics
CREATE TABLE IF NOT EXISTS `workforce_performance` (
    `worker_id` VARCHAR(50) PRIMARY KEY,
    `tasks_completed` INT DEFAULT 0,
    `distance_walked` DOUBLE DEFAULT 0.0,
    `pick_rate` DOUBLE DEFAULT 0.0,
    `utilization` DOUBLE DEFAULT 0.0,
    FOREIGN KEY (`worker_id`) REFERENCES `warehouse_workers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 47. Fleet Vehicle Event Audit Log
CREATE TABLE IF NOT EXISTS `fleet_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `vehicle_id` VARCHAR(50) NOT NULL,
    `event_type` VARCHAR(100) NOT NULL,
    `payload` TEXT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`vehicle_id`) REFERENCES `fleet_vehicles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHASE 6: IOT SENSOR DEVICES, TELEMETRY STREAM & ALARM ESCALATION
-- ============================================================================

-- 48. IoT Device Functional Groups
CREATE TABLE IF NOT EXISTS `device_groups` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `warehouse_id` INT NOT NULL,
    `group_name` VARCHAR(100) NOT NULL,
    `group_description` TEXT NULL,
    FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 49. Sensor Devices Master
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

-- 50. Device Hardware Capabilities Key-Value Store
CREATE TABLE IF NOT EXISTS `device_capabilities` (
    `device_id` VARCHAR(50) NOT NULL,
    `feature` VARCHAR(100) NOT NULL,
    `value` VARCHAR(255) NOT NULL,
    PRIMARY KEY (`device_id`, `feature`),
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 51. Device Calibration Logs
CREATE TABLE IF NOT EXISTS `device_calibration` (
    `device_id` VARCHAR(50) PRIMARY KEY,
    `last_calibrated` DATETIME NOT NULL,
    `next_due` DATETIME NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Valid',
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 52. Device Health & Network Heartbeat Status
CREATE TABLE IF NOT EXISTS `device_health` (
    `device_id` VARCHAR(50) PRIMARY KEY,
    `online` TINYINT DEFAULT 1,
    `last_seen` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `latency` INT DEFAULT 0,
    `battery` INT DEFAULT 100,
    `signal_strength` INT DEFAULT 100,
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 53. Live Telemetry Data Stream
CREATE TABLE IF NOT EXISTS `telemetry_stream` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `device_id` VARCHAR(50) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `payload` TEXT NOT NULL,
    `quality` VARCHAR(20) DEFAULT 'Good',
    FOREIGN KEY (`device_id`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE,
    INDEX `idx_device_time` (`device_id`, `timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 54. Environmental Sensor Time-Series Readings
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

-- 55. RFID Gate Scanning Events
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

-- 56. Industrial PLC Controller Signal Events
CREATE TABLE IF NOT EXISTS `plc_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `controller` VARCHAR(50) NOT NULL,
    `signal` VARCHAR(100) NOT NULL,
    `value` VARCHAR(100) NOT NULL,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`controller`) REFERENCES `sensor_devices` (`id`) ON DELETE CASCADE,
    INDEX `idx_controller_time` (`controller`, `timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 57. Telemetry Alarm Evaluation Rules
CREATE TABLE IF NOT EXISTS `telemetry_rules` (
    `rule_id` VARCHAR(50) PRIMARY KEY,
    `device_type` VARCHAR(50) NULL,
    `condition_expression` VARCHAR(255) NOT NULL,
    `severity` VARCHAR(20) DEFAULT 'Warning',
    `enabled` TINYINT DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 58. Alarm Escalation & Event Log
CREATE TABLE IF NOT EXISTS `alarm_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `severity` VARCHAR(20) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `message` TEXT NOT NULL,
    `status` VARCHAR(50) DEFAULT 'Active',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 59. Alarm Operator Acknowledgements
CREATE TABLE IF NOT EXISTS `telemetry_acknowledgements` (
    `alarm_id` INT PRIMARY KEY,
    `acknowledged_by` VARCHAR(100) NOT NULL,
    `time` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`alarm_id`) REFERENCES `alarm_events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 60. Real-World to Digital Twin Synchronization Tracker
CREATE TABLE IF NOT EXISTS `digital_twin_sync` (
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(50) NOT NULL,
    `sync_status` VARCHAR(50) DEFAULT 'Synced',
    `last_sync` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`entity_type`, `entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHASE 7: AI PREDICTIVE MODELS, ANOMALY LOGS & SIMULATION SNAPSHOTS
-- ============================================================================

-- 61. Registered Prediction Models
CREATE TABLE IF NOT EXISTS `prediction_models` (
    `id` VARCHAR(50) PRIMARY KEY,
    `model_name` VARCHAR(100) NOT NULL,
    `version` VARCHAR(50) NOT NULL,
    `training_date` DATETIME NOT NULL,
    `accuracy` DECIMAL(5,2) NOT NULL,
    `status` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 62. Generated AI Predictions Output
CREATE TABLE IF NOT EXISTS `ai_predictions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `prediction_type` VARCHAR(100) NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(50) NOT NULL,
    `predicted_value` TEXT NOT NULL,
    `confidence` DECIMAL(5,2) NOT NULL,
    `generated_at` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 63. Optimization Recommendations
CREATE TABLE IF NOT EXISTS `optimization_recommendations` (
    `id` VARCHAR(50) PRIMARY KEY,
    `recommendation_type` VARCHAR(100) NOT NULL,
    `priority` VARCHAR(50) NOT NULL,
    `description` TEXT NOT NULL,
    `expected_benefit` VARCHAR(100) NOT NULL,
    `status` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 64. Detected Anomaly Events
CREATE TABLE IF NOT EXISTS `anomaly_events` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(50) NOT NULL,
    `anomaly_type` VARCHAR(100) NOT NULL,
    `severity` VARCHAR(50) NOT NULL,
    `detected_at` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 65. Inventory Demand Forecasting History
CREATE TABLE IF NOT EXISTS `forecasting_history` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `sku` VARCHAR(50) NOT NULL,
    `forecast_date` DATE NOT NULL,
    `predicted_quantity` INT NOT NULL,
    `actual_quantity` INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 66. AI Decision Log & Explainability Audit
CREATE TABLE IF NOT EXISTS `decision_logs` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `decision` VARCHAR(100) NOT NULL,
    `reason` TEXT NOT NULL,
    `confidence` DECIMAL(5,2) NOT NULL,
    `accepted` TINYINT(1) NOT NULL,
    `executed_at` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 67. ML Feature Store
CREATE TABLE IF NOT EXISTS `feature_store` (
    `feature_id` INT AUTO_INCREMENT PRIMARY KEY,
    `entity` VARCHAR(100) NOT NULL,
    `feature_name` VARCHAR(100) NOT NULL,
    `feature_value` DOUBLE NOT NULL,
    `generated_at` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 68. Model Performance Monitoring Metrics
CREATE TABLE IF NOT EXISTS `model_monitoring` (
    `model_id` VARCHAR(50) PRIMARY KEY,
    `accuracy` DECIMAL(5,2) NOT NULL,
    `drift` VARCHAR(50) NOT NULL,
    `precision_score` DECIMAL(5,2) NOT NULL,
    `recall_score` DECIMAL(5,2) NOT NULL,
    `last_checked` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 69. Recommendation Feedback Audit
CREATE TABLE IF NOT EXISTS `recommendation_feedback` (
    `recommendation_id` VARCHAR(50) PRIMARY KEY,
    `accepted` TINYINT(1) NOT NULL,
    `rating` INT NOT NULL,
    `reason` TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 70. 3D Simulation State Snapshots
CREATE TABLE IF NOT EXISTS `simulation_snapshots` (
    `snapshot_id` VARCHAR(50) PRIMARY KEY,
    `scenario` VARCHAR(100) NOT NULL,
    `state_json` LONGTEXT NOT NULL,
    `created_at` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 71. AI Goal Optimization Profiles
CREATE TABLE IF NOT EXISTS `ai_goal_profiles` (
    `goal` VARCHAR(50) PRIMARY KEY,
    `weights` TEXT NOT NULL,
    `constraints` TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- END OF UNIFIED MASTER SCHEMA MIGRATION SCRIPT
-- ============================================================================
