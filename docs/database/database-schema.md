# Database Schema Reference: OmniStock Platform

## 1. Tables & Primary Key References

### Spatial Layout & Blueprint Tables
- `warehouses`: `id` (INT PK), `code` (VARCHAR), `name` (VARCHAR), `status` (VARCHAR).
- `warehouse_measurements`: `id` (INT PK), `warehouse_id` (FK), `length`, `width`, `height`, `area`, `volume`, `unit`.
- `warehouse_settings`: `id` (INT PK), `warehouse_id` (FK), `wall_thickness`, `grid_size`, `ambient_temperature`.
- `warehouse_entities`: `id` (INT PK), `warehouse_id` (FK), `entity_type` (zone/rack/shelf/dock), `parent_id` (FK self).
- `entity_transform`: `entity_id` (FK), `x`, `y`, `z`, `rotation_x`, `rotation_y`, `rotation_z`, `scale_x`, `scale_y`, `scale_z`.
- `entity_geometry`: `entity_id` (FK), `length`, `width`, `height`, `shape`, `points_json`.
- `entity_render`: `entity_id` (FK), `material`, `layer`, `visible`, `color`.
- `entity_metadata`: `entity_id` (FK), `name`, `description`, `tags`.

### Inventory & Storage Tables
- `products`: `id` (INT PK), `sku`, `name`, `category`, `length`, `width`, `height`, `weight`.
- `product_profiles`: `product_id` (FK), `temperature_min`, `temperature_max`, `hazardous_class`, `stackable`.
- `inventory_locations`: `id` (INT PK), `warehouse_id` (FK), `entity_id` (FK rack/shelf), `slot_code`, `status`.
- `inventory_movements`: `id` (INT PK), `product_id` (FK), `from_location_id` (FK), `to_location_id` (FK), `quantity`, `timestamp`.

### Fleet & Telemetry Tables
- `fleet_vehicles`: `id` (INT PK), `warehouse_id` (FK), `vehicle_code`, `type`, `battery_pct`, `status`.
- `vehicle_telemetry`: `id` (INT PK), `vehicle_id` (FK), `x`, `y`, `z`, `speed`, `heading`, `timestamp`.
- `iot_devices`: `id` (INT PK), `warehouse_id` (FK), `device_code`, `sensor_type`, `location_entity_id`.
- `sensor_telemetry`: `id` (INT PK), `device_id` (FK), `reading_value`, `unit`, `timestamp`.
