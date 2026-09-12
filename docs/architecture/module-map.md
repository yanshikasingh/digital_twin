# Module Map: OmniStock Platform

## 1. Domain Modules & File Map

### Warehouse Domain (`src/Domain/Warehouse/`)
- `Warehouse.php`: Core warehouse entity, spatial dimensions, boundaries.
- `Rack.php`: Rack dimensions, bay count, max weight capacity.
- `Shelf.php`: Shelf vertical elevation, slot count.
- `Zone.php`: Zone boundary, temperature requirement, clearance rules.
- `WarehousePolicy.php`: Aisle width regulations, emergency exit buffer rules.
- `WarehouseRules.php`: Spatial collision checking algorithms.

### Inventory Domain (`src/Domain/Inventory/`)
- `InventoryItem.php`: Stock SKU, dimensions, stackability limits, hazard flags.
- `StockLevel.php`: Quantity on hand, reserved stock, allocated stock.
- `InventoryPolicy.php`: Min/max inventory thresholds, turnover rules.

### Logistics Domain (`src/Domain/Logistics/`)
- `Vehicle.php`: Vehicle ID, AGV type, max payload weight, battery discharge rate.
- `Route.php`: Spatial waypoint path, speed limits, turning clearance.

### Digital Twin Domain (`src/Domain/DigitalTwin/`)
- `Entities/`: `WarehouseTwin`, `RackTwin`, `ShelfTwin`, `VehicleTwin`, `ProductTwin`.
- `State/`: `TwinState`, `WarehouseState`, `InventoryState`.
- `Events/`: `TwinEvent`, `InventoryChanged`, `VehicleMoved`, `RackStatusChanged`.
- `Services/`: `TwinService`, `TwinSynchronizationService`.
- `Factories/`: `TwinFactory`.

### Simulation Domain (`src/Domain/Simulation/`)
- `Scenarios/`: `Scenario.php`.
- `Events/`: `SimulationEvent.php`.
- `Engine/`: `SimulationEngine.php`.
- `Services/`: `SimulationService.php`.
