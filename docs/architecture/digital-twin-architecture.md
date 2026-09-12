# Digital Twin Architecture: OmniStock Platform

## 1. Digital Twin Conceptual Model

The Digital Twin layer bridges live operational data with real-time 3D spatial visualization.

```text
Operational DB Record (MySQL)
           ↓
   Domain Entity Model (`src/Domain/Warehouse/Rack.php`)
           ↓
   Synchronization Service (`src/Application/TwinSynchronizationService.php`)
           ↓
   Digital Twin Entity (`src/Domain/DigitalTwin/Entities/RackTwin.php`)
           ↓
   Twin State Snapshot (`src/Domain/DigitalTwin/State/TwinState.php`)
           ↓
   Domain Event Emission (`InventoryChanged`, `RackStatusChanged`)
           ↓
   Transport Layer (SSE / WebSockets / Polling)
           ↓
   Frontend Twin Client (`assets/js/twin/TwinStateClient.js`)
           ↓
   Frontend Twin Event Bus (`assets/js/twin/TwinEventBus.js`)
           ↓
   3D Visual Representation (`assets/js/3d/objects/RackObject.js`)
```

---

## 2. Digital Twin Layer Breakdown (`src/Domain/DigitalTwin/`)

### 2.1 Entities (`Entities/`)
- `WarehouseTwin.php`: Live boundary, temperature, ambient telemetry state.
- `RackTwin.php`: Real-time rack occupancy, weight load percentage, structural availability.
- `ShelfTwin.php`: Slot occupancy, temperature zone compliance.
- `VehicleTwin.php`: Live battery %, X/Y/Z coordinates, velocity, current task ID.
- `ProductTwin.php`: SKU location pointer, batch expiry state, quarantine status.

### 2.2 State (`State/`)
- `TwinState.php`: Immutable in-memory snapshot of all active twin entities.
- `WarehouseState.php`: Spatial state graph.
- `InventoryState.php`: Stock availability matrix.

### 2.3 Events (`Events/`)
- `TwinEvent.php`: Abstract twin event interface.
- `InventoryChanged.php`: Emitted when stock is allocated, moved, or updated.
- `VehicleMoved.php`: Emitted on telemetry position tick.
- `RackStatusChanged.php`: Emitted when rack load or structural status alters.

### 2.4 Synchronization Service (`Services/`)
- `TwinSynchronizationService.php`: Listens to application-level persistence operations and updates `TwinState` snapshot without exposing database internals to the twin.
