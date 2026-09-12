# Data Flow Specification: OmniStock Digital Twin

## 1. Primary Data Pipelines

### Pipeline A: Operational API Mutating Data Flow
```text
Client HTTP POST /v1/inventory-movements
   │
   ▼
Presentation: `InventoryController` parses JSON request
   │
   ▼
Application: `InventoryApplicationService` validates request
   │
   ▼
Domain: `InventoryItem` executes domain validation rules
   │
   ▼
Infrastructure: `MySQLInventoryRepository` executes SQL transaction
   │
   ▼
Application Event: `InventoryMovedEvent` dispatched to EventBus
   │
   ▼
Twin Service: `TwinSynchronizationService` updates `InventoryState` inside `TwinState`
   │
   ▼
Transport: SSE / Polling / WebSocket serializes updated `TwinState` JSON
   │
   ▼
Frontend: `TwinStateClient` updates local JS state store & emits event on `TwinEventBus`
   │
   ▼
3D Core: `RackObject.js` updates box meshes and shelf highlighting
```

---

### Pipeline B: What-If Simulation Flow (Non-Mutating)
```text
Client triggers scenario "Simulate Conveyor Jam C-1"
   │
   ▼
Application: `SimulationApplicationService` receives scenario request
   │
   ▼
Twin State Cloning: `TwinState::clone()` creates isolated in-memory snapshot
   │
   ▼
Simulation Engine: `SimulationEngine` runs predictive steps on cloned snapshot
   │
   ▼
Result: Predictive metrics generated (bottlenecks, queue delay)
   │
   ▼
Database Impact: ZERO (Primary MySQL tables are untouched)
```
