# System Architecture: OmniStock Enterprise Warehouse Digital Twin

## 1. High-Level Architecture Overview

The OmniStock Enterprise Warehouse Digital Twin platform separates business application concerns, live digital twin modeled state, hypothetical simulation execution, and 3D web rendering.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           PRESENTATION LAYER                            │
│  HTTP API Controllers (PHP)                 Frontend 3D Core (JavaScript)│
│  `src/Presentation/Controllers/`           `assets/js/3d/`             │
└──────────────────┬──────────────────────────────────────┬───────────────┘
                   │                                      │
                   ▼                                      │
┌──────────────────────────────────────┐                  │
│          APPLICATION LAYER           │                  │
│  Use-case Orchestration & Services   │                  │
│  `src/Application/`                  │                  │
└──────────────────┬───────────────────┘                  │
                   │                                      │
                   ▼                                      │
┌──────────────────────────────────────┐                  │
│             DOMAIN LAYER             │                  │
│  Authoritative Domain Business Rules │                  │
│  `src/Domain/`                       │                  │
└──────────────────┬───────────────────┘                  │
                   │                                      │
                   ▼                                      │
┌──────────────────────────────────────┐                  │
│          DIGITAL TWIN STATE          │                  │
│  Live Entity Graph & Snapshot        │                  │
│  `src/Domain/DigitalTwin/State/`     │                  │
└──────────┬────────────────┬──────────┘                  │
           │                │                             │
           ▼                ▼                             ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────────┐
│  INFRASTRUCTURE  │  │    SIMULATION    │  │    FRONTEND TWIN CLIENT  │
│  MySQL Persistence│  │ Isolated Scenarios│  │  `assets/js/twin/`       │
│  `src/Infras...` │  │ `src/Domain/Sim..`│  │                          │
└──────────────────┘  └──────────────────┘  └──────────────────────────┘
```

---

## 2. Core Architectural Guarantees

1. **Backend Single Source of Truth**: All domain logic and business validation rules reside exclusively in `src/Domain/`. The browser application consumes API state and handles client-side visual presentation calculations only.
2. **Decoupled Digital Twin State**: `TwinState.php` represents live modeled state snapshots in-memory and is strictly independent of MySQL queries, HTTP transport, and WebSockets.
3. **Isolated Simulation Scenarios**: What-if scenario executions operate on deep-cloned `TwinState` instances in-memory to guarantee that predictive simulation never mutates primary operational database tables.
4. **Isolated 3D Visual Rendering**: Classes under `assets/js/3d/` (`RackObject.js`, `WarehouseObject.js`) handle Three.js mesh generation and rendering loop execution only. They contain zero database queries or API fetch logic.
