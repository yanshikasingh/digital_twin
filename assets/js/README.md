# OmniStock Digital Twin — Frontend JavaScript Architecture

This directory contains the modular JavaScript codebase powering the 3D WebGL viewport, physics engine, IoT telemetry stream, and AI predictive analytics platform.

## Directory Structure & Sub-Domains

```
assets/js/
├── core/                        <-- Base Application Services
│   ├── CoordinateConverter.js   (Grid to 3D world space coordinate translation)
│   ├── Diagnostics.js           (FPS, draw call, memory, and performance monitoring)
│   ├── EventBus.js              (Decoupled pub/sub event dispatcher)
│   ├── Logger.js                (Console logging & error reporting)
│   ├── MaterialManager.js       (Three.js material & shader cache)
│   ├── ObjectRegistry.js        (Entity ID to 3D Mesh handle registry)
│   ├── SceneGraph.js            (Spatial node graph: Warehouse -> Zone -> Rack -> Slot)
│   ├── StateStore.js            (Global reactive state container)
│   ├── ThemeManager.js          (Viewport lighting & theme switcher)
│   └── UIToast.js               (Non-blocking UI toast alerts)
│
├── math/                        <-- 3D Vector & Matrix Utilities
│   ├── Vector2.js, Vector3.js, Matrix4.js
│   ├── BoundingBox.js, Ray.js, Polygon.js
│
├── physics/                     <-- Cannon-es Physics World Configuration
│   └── PhysicsConfig.js
│
├── services/                    <-- Persistence & Context Services
│   ├── AIContextBuilder.js, AIModelRegistry.js, DeviceRegistryService.js
│   ├── FeatureStore.js, HistoryService.js, SaveService.js
│   ├── SimulationSnapshotManager.js, TwinIdentityManager.js
│
├── twin/                        <-- 3D Viewport & Spatial Engines
│   ├── SceneBuilder.js          (Procedural 3D mesh generator)
│   ├── LayoutEngine.js, RackPlannerEngine.js, SlotGenerationEngine.js
│   ├── GeometryEngine.js, RenderPipeline.js, InteractionEngine.js
│   └── ZonePlannerEngine.js, ZoneStatisticsEngine.js
│
├── simulation/                  <-- Physics & Movement Engines
│   ├── PhysicsEngine.js         (Cannon-es rigid body integration)
│   ├── PhysicsBodyFactory.js, CollisionResponseSystem.js
│   ├── VehiclePhysicsController.js, ConveyorPhysicsController.js
│   ├── MovementSimulationEngine.js, VehicleRoutingEngine.js, TrafficControlEngine.js
│   └── MissionEngine.js, TaskSchedulerEngine.js, OperationsOrchestrator.js
│
├── telemetry/                   <-- IoT & Sensor Streaming Engines
│   ├── IoTAbstractionLayer.js, TelemetryGateway.js
│   ├── TelemetryReplayEngine.js, TelemetryRulesEngine.js
│   ├── AlarmEscalationEngine.js, DeviceSimulatorEngine.js
│   └── EventStreamingLayer.js, SynchronizationEngine.js
│
├── ai/                          <-- AI Predictive & Decision Engines
│   ├── AnomalyDetectionEngine.js, ForecastingEngine.js
│   ├── DecisionSupportEngine.js, ExplainabilityEngine.js
│   ├── PutawayOptimizationEngine.js, RecommendationEngine.js
│   └── ScenarioAnalysisEngine.js, ModelMonitoringEngine.js
│
└── app.js                       <-- Master Application Bootstrapper
```

## Running & Ingestion
All scripts are loaded via ES module references or script tags in `index.php`.
