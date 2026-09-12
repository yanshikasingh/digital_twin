<?php
/**
 * api.php
 *
 * RESTful API Front Controller / Router for OmniStock Digital Twin (v1).
 * Maps routes to database operations.
 */

// Error configuration
ini_set('display_errors', 0);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: OPTIONS, GET, POST, PUT, DELETE");
header("Access-Control-Max-Age: 3600");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: SAMEORIGIN");
header("Referrer-Policy: strict-origin-when-cross-origin");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// Load database connection
$pdo = require_once __DIR__ . '/config/db.php';

// Load Domain, Infrastructure, Application, & Modular Controllers
require_once __DIR__ . '/src/Domain/Warehouse/Warehouse.php';
require_once __DIR__ . '/src/Domain/Warehouse/Rack.php';
require_once __DIR__ . '/src/Domain/Warehouse/Zone.php';
require_once __DIR__ . '/src/Domain/Inventory/InventoryItem.php';
require_once __DIR__ . '/src/Domain/Inventory/StockLevel.php';
require_once __DIR__ . '/src/Domain/Logistics/Vehicle.php';
require_once __DIR__ . '/src/Domain/Logistics/Route.php';

require_once __DIR__ . '/src/Infrastructure/Database/Repositories/MySQLWarehouseRepository.php';
require_once __DIR__ . '/src/Infrastructure/Database/Repositories/MySQLInventoryRepository.php';
require_once __DIR__ . '/src/Infrastructure/Database/Repositories/MySQLFleetRepository.php';
require_once __DIR__ . '/src/Infrastructure/Database/Repositories/MySQLWarehouseFacilityRepository.php';

require_once __DIR__ . '/src/Domain/DigitalTwin/Entities/RackTwin.php';
require_once __DIR__ . '/src/Domain/DigitalTwin/Entities/VehicleTwin.php';
require_once __DIR__ . '/src/Domain/DigitalTwin/State/TwinState.php';
require_once __DIR__ . '/src/Domain/DigitalTwin/Services/TwinSynchronizationService.php';

require_once __DIR__ . '/src/Application/Warehouse/WarehouseApplicationService.php';
require_once __DIR__ . '/src/Application/Inventory/InventoryApplicationService.php';
require_once __DIR__ . '/src/Application/Logistics/FleetApplicationService.php';
require_once __DIR__ . '/src/Application/Warehouse/WarehouseFacilityApplicationService.php';
require_once __DIR__ . '/src/Application/DigitalTwin/TwinApplicationService.php';

require_once __DIR__ . '/src/Controllers/WarehouseController.php';
require_once __DIR__ . '/src/Controllers/InventoryController.php';
require_once __DIR__ . '/src/Controllers/FleetController.php';
require_once __DIR__ . '/src/Controllers/TelemetryController.php';
require_once __DIR__ . '/src/Controllers/AIController.php';
require_once __DIR__ . '/src/Controllers/WarehouseFacilityController.php';
require_once __DIR__ . '/src/Controllers/InboundController.php';
require_once __DIR__ . '/src/Controllers/OutboundController.php';
require_once __DIR__ . '/src/Controllers/LogisticsController.php';
require_once __DIR__ . '/src/Controllers/SupplierController.php';
require_once __DIR__ . '/src/Controllers/AnalyticsController.php';
require_once __DIR__ . '/src/Controllers/SettingsController.php';
require_once __DIR__ . '/src/Presentation/Controllers/TwinController.php';

$warehouseRepo = new \App\Infrastructure\Database\Repositories\MySQLWarehouseRepository($pdo);
$warehouseAppService = new \App\Application\Warehouse\WarehouseApplicationService($warehouseRepo);

$inventoryRepo = new \App\Infrastructure\Database\Repositories\MySQLInventoryRepository($pdo);
$inventoryAppService = new \App\Application\Inventory\InventoryApplicationService($inventoryRepo);

$fleetRepo = new \App\Infrastructure\Database\Repositories\MySQLFleetRepository($pdo);
$fleetAppService = new \App\Application\Logistics\FleetApplicationService($fleetRepo);

$warehouseController = new \App\Controllers\WarehouseController($warehouseAppService);
$inventoryController = new \App\Controllers\InventoryController($inventoryAppService);
$fleetController     = new \App\Controllers\FleetController($fleetAppService);
$telemetryController = new \App\Controllers\TelemetryController($pdo);
$aiController        = new \App\Controllers\AIController($pdo);
// Parse Request URI
$requestUri = $_SERVER['REQUEST_URI'];
// Remove base path to get clean route
$scriptName = $_SERVER['SCRIPT_NAME'];
$basePath = dirname($scriptName);
$routePath = str_replace($basePath, '', $requestUri);
$routePath = parse_url($routePath, PHP_URL_PATH);
$routePath = trim($routePath, '/');

// Strip api.php or api prefix if present
if (strpos($routePath, 'api.php') === 0) {
    $routePath = substr($routePath, 7);
} else if (strpos($routePath, 'api') === 0) {
    $routePath = substr($routePath, 3);
}
$routePath = trim($routePath, '/');

// Expected route structures:
// v1/warehouses
// v1/warehouses/{id}

$segments = explode('/', $routePath);

if (count($segments) < 2 || $segments[0] !== 'v1') {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid API route. Use /api/v1/...']);
    exit;
}

$resource = isset($segments[1]) ? $segments[1] : null;
$id = isset($segments[2]) ? $segments[2] : null;
$action = isset($segments[3]) ? $segments[3] : null;

$wesResources = ['products', 'product-profiles', 'inventory-locations', 'inventory-movements', 'inventory-reservations', 'inventory-events', 'inventory-states', 'inventory-statistics', 'inventory-overview', 'inventory-stock', 'inventory-batches', 'inventory-reorder', 'replenishment-rules', 'fleet', 'iot', 'ai', 'twin', 'simulation', 'dashboard', 'warehouse-overview', 'warehouse-zones', 'warehouse-racks', 'warehouse-locations', 'warehouse-docks', 'warehouse-equipment', 'warehouse-staff', 'warehouse-analytics', 'inbound', 'outbound', 'logistics', 'suppliers', 'analytics', 'settings'];
if ($resource !== 'warehouses' && $resource !== 'templates' && $resource !== 'storage-profiles' && !in_array($resource, $wesResources)) {
    http_response_code(404);
    echo json_encode(['status' => 'error', 'message' => 'Resource not found.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// Dispatch to modular route handlers
$dashboardRouter = require __DIR__ . '/routes/dashboard.php';
if ($dashboardRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$warehouseRouter = require __DIR__ . '/routes/warehouse.php';
if ($warehouseRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$warehouseFacilityRouter = require __DIR__ . '/routes/warehouse-facility.php';
if ($warehouseFacilityRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$inventoryRouter = require __DIR__ . '/routes/inventory.php';
if ($inventoryRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$inboundRouter = require __DIR__ . '/routes/inbound.php';
if ($inboundRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$outboundRouter = require __DIR__ . '/routes/outbound.php';
if ($outboundRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$logisticsRouter = require __DIR__ . '/routes/logistics.php';
if ($logisticsRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$fleetRouter = require __DIR__ . '/routes/fleet.php';
if ($fleetRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$suppliersRouter = require __DIR__ . '/routes/suppliers.php';
if ($suppliersRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$analyticsRouter = require __DIR__ . '/routes/analytics.php';
if ($analyticsRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$settingsRouter = require __DIR__ . '/routes/settings.php';
if ($settingsRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$twinRouter = require __DIR__ . '/routes/twin.php';
if ($twinRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

$simulationRouter = require __DIR__ . '/routes/simulation.php';
if ($simulationRouter($pdo, $resource, $id, $method, $action)) {
    exit;
}

switch ($method) {
    case 'GET':
        if ($resource === 'templates') {
            listTemplates($pdo);
        } else if ($resource === 'storage-profiles') {
            listStorageProfiles($pdo);
        } else if ($resource === 'products') {
            listProducts($pdo);
        } else if ($resource === 'product-profiles') {
            listProductProfiles($pdo);
        } else if ($resource === 'inventory-locations') {
            listInventoryLocations($pdo);
        } else if ($resource === 'inventory-movements') {
            listInventoryMovements($pdo);
        } else if ($resource === 'inventory-events') {
            listInventoryEvents($pdo);
        } else if ($resource === 'inventory-states') {
            listInventoryStates($pdo);
        } else if ($resource === 'inventory-statistics') {
            getInventoryStatistics($pdo);
        } else if ($resource === 'inventory-reservations') {
            listInventoryReservations($pdo);
        } else if ($resource === 'replenishment-rules') {
            listReplenishmentRules($pdo);
        } else if ($resource === 'fleet') {
            if ($id === 'vehicles') {
                listFleetVehicles($pdo);
            } else if ($id === 'workers') {
                listWarehouseWorkers($pdo);
            } else if ($id === 'tasks') {
                listWarehouseTasks($pdo);
            } else if ($id === 'missions') {
                listWarehouseMissions($pdo);
            } else if ($id === 'docks') {
                listDockDoors($pdo);
            } else if ($id === 'truck-appointments') {
                listTruckAppointments($pdo);
            } else if ($id === 'timeline') {
                listOperationTimeline($pdo);
            } else if ($id === 'equipment') {
                listEquipmentAssets($pdo);
            } else if ($id === 'charging-stations') {
                listChargingStations($pdo);
            } else {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid fleet sub-resource.']);
            }
        } else if ($resource === 'iot') {
            if ($id === 'devices') {
                listIoTDevices($pdo);
            } else if ($id === 'alerts') {
                listIoTAlerts($pdo);
            } else if ($id === 'health') {
                listIoTHealth($pdo);
            } else if ($id === 'replay') {
                getIoTReplay($pdo);
            } else if ($id === 'rules') {
                listIoTRules($pdo);
            } else {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid IoT sub-resource.']);
            }
        } else if ($resource === 'ai') {
            if ($id === 'predictions') {
                listAIPredictions($pdo);
            } else if ($id === 'recommendations') {
                listAIRecommendations($pdo);
            } else if ($id === 'anomalies') {
                listAIAnomalies($pdo);
            } else if ($id === 'features') {
                listAIFeatures($pdo);
            } else if ($id === 'models') {
                listAIModels($pdo);
            } else if ($id === 'report') {
                getAIReport($pdo);
            } else {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid AI sub-resource.']);
            }
        } else if ($id) {
            getWarehouseDetails($pdo, $id);
        } else {
            listWarehouses($pdo);
        }
        break;

    case 'POST':
        if ($resource === 'warehouses') {
            createWarehouse($pdo);
        } else if ($resource === 'products') {
            createProduct($pdo);
        } else if ($resource === 'inventory-movements') {
            createInventoryMovement($pdo);
        } else if ($resource === 'inventory-reservations') {
            if ($id === 'release') {
                releaseInventoryReservation($pdo);
            } else {
                createInventoryReservation($pdo);
            }
        } else if ($resource === 'inventory-events') {
            createInventoryEvent($pdo);
        } else if ($resource === 'inventory-states') {
            createInventoryState($pdo);
        } else if ($resource === 'fleet') {
            if ($id === 'vehicles') {
                updateFleetVehicle($pdo);
            } else if ($id === 'tasks') {
                if ($action === 'update') {
                    updateWarehouseTaskStatus($pdo);
                } else {
                    createWarehouseTask($pdo);
                }
            } else if ($id === 'missions') {
                createWarehouseMission($pdo);
            } else if ($id === 'timeline') {
                createTimelineEvent($pdo);
            } else {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid fleet POST sub-resource.']);
            }
        } else if ($resource === 'iot') {
            if ($id === 'telemetry') {
                ingestTelemetry($pdo);
            } else if ($id === 'rules') {
                createIoTRule($pdo);
            } else if ($id === 'alerts' && $action === 'acknowledge') {
                acknowledgeAlert($pdo);
            } else {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid IoT POST sub-resource.']);
            }
        } else if ($resource === 'ai') {
            if ($id === 'recommendations') {
                if ($action === 'action') {
                    applyAIRecommendation($pdo);
                } else if ($action === 'feedback') {
                    submitAIFeedback($pdo);
                } else {
                    http_response_code(400);
                    echo json_encode(['status' => 'error', 'message' => 'Invalid AI recommendations action.']);
                }
            } else if ($id === 'scenario') {
                runAIScenario($pdo);
            } else {
                http_response_code(400);
                echo json_encode(['status' => 'error', 'message' => 'Invalid AI POST sub-resource.']);
            }
        } else {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Invalid POST resource.']);
        }
        break;

    case 'PUT':
        if ($id) {
            updateWarehouse($pdo, $id);
        } else {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing warehouse ID for updates.']);
        }
        break;

    case 'DELETE':
        if ($id) {
            deleteWarehouse($pdo, $id);
        } else {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing warehouse ID for deletion.']);
        }
        break;

    default:
        http_response_code(405);
        echo json_encode(['status' => 'error', 'message' => 'Method not allowed.']);
        break;
}

/**
 * Endpoint functions
 */

function listWarehouses($pdo) {
    try {
        $stmt = $pdo->query("SELECT w.*, m.length, m.width, m.height, m.area, m.volume 
                             FROM warehouses w
                             LEFT JOIN warehouse_measurements m ON w.id = m.warehouse_id
                             ORDER BY w.created_at DESC");
        $warehouses = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $warehouses]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listTemplates($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM zone_templates ORDER BY id ASC");
        $templates = $stmt->fetchAll();
        foreach ($templates as &$tpl) {
            $tpl['layout_json'] = json_decode($tpl['layout_json'], true);
        }
        echo json_encode(['status' => 'success', 'data' => $templates]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listStorageProfiles($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM storage_profiles ORDER BY name ASC");
        $profiles = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $profiles]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function getWarehouseDetails($pdo, $id) {
    try {
        // Fetch warehouse
        $stmt = $pdo->prepare("SELECT * FROM warehouses WHERE id = ?");
        $stmt->execute([$id]);
        $warehouse = $stmt->fetch();

        if (!$warehouse) {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Warehouse not found.']);
            exit;
        }

        // Fetch settings
        $stmt = $pdo->prepare("SELECT * FROM warehouse_settings WHERE warehouse_id = ?");
        $stmt->execute([$id]);
        $settings = $stmt->fetch();

        // Decode workspace UI state (camera bookmarks, workspace prefs, layer config)
        $workspaceState = isset($settings['workspace_json']) && $settings['workspace_json']
            ? json_decode($settings['workspace_json'], true)
            : null;
        if (!is_array($workspaceState)) $workspaceState = [];

        // Fetch measurements
        $stmt = $pdo->prepare("SELECT * FROM warehouse_measurements WHERE warehouse_id = ?");
        $stmt->execute([$id]);
        $measurements = $stmt->fetch();

        // Fetch entities (excluding zones and reservations which are loaded in separate keys)
        $stmt = $pdo->prepare("SELECT e.id, e.entity_type, e.parent_id,
                                      t.x, t.y, t.z, t.rotation_x, t.rotation_y, t.rotation_z, t.scale_x, t.scale_y, t.scale_z,
                                      g.length, g.width, g.height, g.shape, g.points_json,
                                      r.material, r.layer, r.visible, r.color,
                                      m.name, m.description, m.tags
                               FROM warehouse_entities e
                               LEFT JOIN entity_transform t ON e.id = t.entity_id
                               LEFT JOIN entity_geometry g ON e.id = g.entity_id
                               LEFT JOIN entity_render r ON e.id = r.entity_id
                               LEFT JOIN entity_metadata m ON e.id = m.entity_id
                               WHERE e.warehouse_id = ? AND e.entity_type NOT IN ('zone', 'reservation')");
        $stmt->execute([$id]);
        $entities = $stmt->fetchAll();

        // Fetch Rack Properties
        $stmt = $pdo->prepare("SELECT r.*, c.levels, c.slots_per_shelf, c.depth, c.capacity, c.max_weight, c.rack_material, c.aisle_width 
                               FROM warehouse_racks r
                               LEFT JOIN rack_configuration c ON r.rack_id = c.rack_id
                               INNER JOIN warehouse_entities e ON r.rack_id = e.id
                               WHERE e.warehouse_id = ?");
        $stmt->execute([$id]);
        $rackPropsRows = $stmt->fetchAll();
        $rackPropsMap = [];
        foreach ($rackPropsRows as $row) {
            $rackPropsMap[$row['rack_id']] = $row;
        }

        // Fetch Shelf Properties
        $stmt = $pdo->prepare("SELECT s.* 
                               FROM warehouse_shelves s
                               INNER JOIN warehouse_entities e ON s.shelf_id = e.id
                               WHERE e.warehouse_id = ?");
        $stmt->execute([$id]);
        $shelfPropsRows = $stmt->fetchAll();
        $shelfPropsMap = [];
        foreach ($shelfPropsRows as $row) {
            $shelfPropsMap[$row['shelf_id']] = $row;
        }

        // Fetch Slot Properties
        $stmt = $pdo->prepare("SELECT sl.* 
                               FROM warehouse_slots sl
                               INNER JOIN warehouse_entities e ON sl.slot_id = e.id
                               WHERE e.warehouse_id = ?");
        $stmt->execute([$id]);
        $slotPropsRows = $stmt->fetchAll();
        $slotPropsMap = [];
        foreach ($slotPropsRows as $row) {
            $slotPropsMap[$row['slot_id']] = $row;
        }

        // Fetch Aisle Properties
        $stmt = $pdo->prepare("SELECT a.* 
                               FROM aisle_network a
                               INNER JOIN warehouse_entities e ON a.aisle_id = e.id
                               WHERE e.warehouse_id = ?");
        $stmt->execute([$id]);
        $aislePropsRows = $stmt->fetchAll();
        $aislePropsMap = [];
        foreach ($aislePropsRows as $row) {
            $aislePropsMap[$row['aisle_id']] = $row;
        }

        // Fetch Zones (Phase 2 - Joined on warehouse_entities.id)
        $stmt = $pdo->prepare("SELECT e.id, e.parent_id,
                                      t.x, t.y, t.z,
                                      g.points_json, g.length, g.width, g.height,
                                      z.zone_code, z.zone_name, z.zone_type, z.status, z.priority, z.level,
                                      c.min_area, c.max_area, c.temperature, c.humidity, c.fire_rating, c.forklift_access, c.pedestrian_access, c.reserved_margin,
                                      s.total_area, s.usable_area, s.occupied_area, s.free_area, s.utilization
                               FROM warehouse_entities e
                               INNER JOIN warehouse_zones z ON e.id = z.zone_id
                               LEFT JOIN entity_transform t ON e.id = t.entity_id
                               LEFT JOIN entity_geometry g ON e.id = g.entity_id
                               LEFT JOIN zone_constraints c ON z.zone_id = c.zone_id
                               LEFT JOIN zone_statistics s ON z.zone_id = s.zone_id
                               WHERE e.warehouse_id = ?");
        $stmt->execute([$id]);
        $zonesRows = $stmt->fetchAll();

        $zones = array_map(function($z) {
            return [
                'id' => $z['id'],
                'parent_zone_id' => $z['parent_id'],
                'code' => $z['zone_code'],
                'name' => $z['zone_name'],
                'type' => $z['zone_type'],
                'status' => $z['status'],
                'priority' => (int)$z['priority'],
                'level' => (int)$z['level'],
                'geometry' => [
                    'polygon' => $z['points_json'] ? json_decode($z['points_json'], true) : [],
                    'area' => (float)$z['total_area'],
                    'perimeter' => 0.0,
                    'center' => ['x' => (float)$z['x'], 'z' => (float)$z['z']],
                    'rotation' => 0.0
                ],
                'constraints' => [
                    'min_area' => (float)$z['min_area'],
                    'max_area' => (float)$z['max_area'],
                    'temperature' => (float)$z['temperature'],
                    'humidity' => (float)$z['humidity'],
                    'fire_rating' => $z['fire_rating'],
                    'forklift' => (bool)$z['forklift_access'],
                    'pedestrian' => (bool)$z['pedestrian_access'],
                    'margin' => (float)$z['reserved_margin']
                ],
                'statistics' => [
                    'total_area' => (float)$z['total_area'],
                    'usable_area' => (float)$z['usable_area'],
                    'occupied_area' => (float)$z['occupied_area'],
                    'free_area' => (float)$z['free_area'],
                    'utilization' => (float)$z['utilization']
                ]
            ];
        }, $zonesRows);

        // Fetch relationships
        $relationships = [];
        if (!empty($zonesRows)) {
            $zoneIds = array_column($zonesRows, 'id');
            $inClause = implode(',', array_fill(0, count($zoneIds), '?'));
            $stmt = $pdo->prepare("SELECT * FROM zone_relationships WHERE zone_id IN ($inClause)");
            $stmt->execute($zoneIds);
            $relationships = $stmt->fetchAll();
        }

        // Fetch workflow graph
        $stmt = $pdo->prepare("SELECT * FROM workflow_graph WHERE warehouse_id = ? ORDER BY priority ASC");
        $stmt->execute([$id]);
        $workflow = $stmt->fetchAll();

        // Fetch reservation areas (Joined on warehouse_entities)
        $stmt = $pdo->prepare("SELECT e.id, e.entity_type,
                                      g.points_json,
                                      r.locked, r.level
                               FROM warehouse_entities e
                               INNER JOIN reservation_areas r ON e.id = r.reservation_id
                               LEFT JOIN entity_geometry g ON e.id = g.entity_id
                               WHERE e.warehouse_id = ?");
        $stmt->execute([$id]);
        $reservationsRows = $stmt->fetchAll();
        $reservations = array_map(function($r) {
            return [
                'id' => $r['id'],
                'type' => $r['entity_type'],
                'polygon' => $r['points_json'] ? json_decode($r['points_json'], true) : [],
                'locked' => (bool)$r['locked'],
                'level' => (int)$r['level']
            ];
        }, $reservationsRows);

        // Fetch optimization rules
        $stmt = $pdo->prepare("SELECT * FROM optimization_rules WHERE warehouse_id = ?");
        $stmt->execute([$id]);
        $optimization = $stmt->fetchAll();

        // Build logical JSON schema response
        $layout = [
            'manifest' => [
                'warehouseId' => (int)$warehouse['id'],
                'warehouseCode' => $warehouse['warehouse_code'],
                'warehouseName' => $warehouse['warehouse_name'],
                'type' => $warehouse['type'],
                'status' => $warehouse['status'],
                'createdAt' => $warehouse['created_at'],
                'updatedAt' => $warehouse['updated_at']
            ],
            'schemaVersion' => '2.0.0',
            'engineVersion' => '2.0.0',
            'appVersion' => '2.0.0',
            'units' => [
                'distance' => $settings['measurement_unit'] ?? 'm',
                'weight' => 'kg',
                'temperature' => 'celsius',
                'volume' => ($settings['measurement_unit'] ?? 'm') . '3',
                'area' => ($settings['measurement_unit'] ?? 'm') . '2'
            ],
            'dimensions' => [
                'length' => (float)($measurements['length'] ?? 0),
                'width' => (float)($measurements['width'] ?? 0),
                'height' => (float)($measurements['height'] ?? 0),
                'wallThickness' => 0.3
            ],
            'grid' => [
                'size' => (float)($settings['grid_size'] ?? 1.0),
                'snap' => (bool)($settings['snap_to_grid'] ?? true),
                'visible' => (bool)($settings['grid_visible'] ?? true)
            ],
            'theme' => $settings['theme'] ?? 'dark',
            'camera' => [
                'mode' => $settings['camera_mode'] ?? 'perspective',
                'defaultZoom' => (float)($settings['default_zoom'] ?? 1.0)
            ],
            'cameraBookmarks' => $workspaceState['cameraBookmarks'] ?? [],
            'workspaceSettings' => $workspaceState['workspaceSettings'] ?? ['units' => 'm', 'backgroundColor' => '#0c0f1d'],
            'layers' => $workspaceState['layers'] ?? null,
            'entities' => array_map(function($e) use ($rackPropsMap, $shelfPropsMap, $slotPropsMap, $aislePropsMap) {
                $item = [
                    'id' => $e['id'],
                    'type' => $e['entity_type'],
                    'parent_id' => $e['parent_id'],
                    'transform' => [
                        'position' => ['x' => (float)$e['x'], 'y' => (float)$e['y'], 'z' => (float)$e['z']],
                        'rotation' => ['x' => (float)$e['rotation_x'], 'y' => (float)$e['rotation_y'], 'z' => (float)$e['rotation_z']],
                        'scale' => ['x' => (float)$e['scale_x'], 'y' => (float)$e['scale_y'], 'z' => (float)$e['scale_z']]
                    ],
                    'geometry' => [
                        'length' => (float)$e['length'],
                        'width' => (float)$e['width'],
                        'height' => (float)$e['height'],
                        'shape' => $e['shape'],
                        'points' => $e['points_json'] ? json_decode($e['points_json'], true) : null
                    ],
                    'render' => [
                        'material' => $e['material'],
                        'layer' => $e['layer'],
                        'visible' => (bool)$e['visible'],
                        'color' => $e['color']
                    ],
                    'metadata' => [
                        'name' => $e['name'],
                        'description' => $e['description'],
                        'tags' => $e['tags'] ? explode(',', $e['tags']) : []
                    ]
                ];
                if ($e['entity_type'] === 'rack' && isset($rackPropsMap[$e['id']])) {
                    $item['rack_properties'] = $rackPropsMap[$e['id']];
                }
                if ($e['entity_type'] === 'shelf' && isset($shelfPropsMap[$e['id']])) {
                    $item['shelf_properties'] = $shelfPropsMap[$e['id']];
                }
                if ($e['entity_type'] === 'slot' && isset($slotPropsMap[$e['id']])) {
                    $item['slot_properties'] = $slotPropsMap[$e['id']];
                }
                if ($e['entity_type'] === 'aisle' && isset($aislePropsMap[$e['id']])) {
                    $item['aisle_properties'] = $aislePropsMap[$e['id']];
                }
                return $item;
            }, $entities),
            'zones' => $zones,
            'relationships' => $relationships,
            'workflow' => $workflow,
            'reservations' => $reservations,
            'optimization' => $optimization,
            'statistics' => [
                'totalArea' => (float)($measurements['area'] ?? 0),
                'totalVolume' => (float)($measurements['volume'] ?? 0),
                'usableArea' => (float)($measurements['usable_area'] ?? 0),
                'reservedArea' => (float)($measurements['reserved_area'] ?? 0),
                'storageArea' => (float)($measurements['storage_area'] ?? 0),
                'freeArea' => (float)($measurements['free_area'] ?? 0)
            ]
        ];

        echo json_encode(['status' => 'success', 'data' => $layout]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createWarehouse($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);

        if (empty($input['warehouse_code']) || empty($input['warehouse_name']) || empty($input['dimensions'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing required data parameters.']);
            exit;
        }

        $pdo->beginTransaction();

        // 1. Insert warehouse
        $stmt = $pdo->prepare("INSERT INTO warehouses (warehouse_code, warehouse_name, type, status, shape) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([
            $input['warehouse_code'],
            $input['warehouse_name'],
            $input['type'] ?? 'Distribution Center',
            $input['status'] ?? 'Active',
            $input['shape'] ?? 'rectangle'
        ]);
        $warehouseId = $pdo->lastInsertId();

        // Calculate volumes
        $length = (float)$input['dimensions']['length'];
        $width = (float)$input['dimensions']['width'];
        $height = (float)$input['dimensions']['height'];
        $area = $length * $width;
        $volume = $area * $height;

        // 2. Insert settings
        $stmt = $pdo->prepare("INSERT INTO warehouse_settings (warehouse_id, theme, grid_size, snap_to_grid) VALUES (?, ?, ?, ?)");
        $stmt->execute([
            $warehouseId,
            $input['settings']['theme'] ?? 'dark',
            (float)($input['settings']['grid_size'] ?? 1.0),
            (int)($input['settings']['snap_to_grid'] ?? 1)
        ]);

        // 3. Insert measurements
        $stmt = $pdo->prepare("INSERT INTO warehouse_measurements (warehouse_id, length, width, height, area, volume, usable_area, free_area) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $warehouseId,
            $length,
            $width,
            $height,
            $area,
            $volume,
            $area, // Usable area initially equal to total area
            $area
        ]);

        // 4. Log event sourcing
        $stmt = $pdo->prepare("INSERT INTO warehouse_event_source_log (warehouse_id, event_type, payload) VALUES (?, 'WarehouseCreated', ?)");
        $eventPayload = json_encode(['warehouse_id' => $warehouseId, 'code' => $input['warehouse_code'], 'dimensions' => $input['dimensions']]);
        $stmt->execute([$warehouseId, $eventPayload]);

        // 5. Create default initial layout version
        $stmt = $pdo->prepare("INSERT INTO warehouse_versions (warehouse_id, version_number, layout_json) VALUES (?, 1, ?)");
        $stmt->execute([$warehouseId, json_encode(['entities' => []])]);

        $pdo->commit();

        echo json_encode(['status' => 'success', 'data' => ['warehouse_id' => $warehouseId]]);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function updateWarehouse($pdo, $id) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Invalid JSON input.']);
            exit;
        }

        $pdo->beginTransaction();

        // Verify warehouse exists
        $stmt = $pdo->prepare("SELECT id FROM warehouses WHERE id = ?");
        $stmt->execute([$id]);
        if (!$stmt->fetch()) {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Warehouse not found.']);
            exit;
        }

        // Update settings if passed
        if (isset($input['grid']) || isset($input['theme']) || isset($input['camera']) ||
            isset($input['cameraBookmarks']) || isset($input['workspaceSettings']) || isset($input['layers'])) {
            $workspaceJson = json_encode([
                'cameraBookmarks' => $input['cameraBookmarks'] ?? null,
                'workspaceSettings' => $input['workspaceSettings'] ?? null,
                'layers' => $input['layers'] ?? null
            ]);
            $stmt = $pdo->prepare("UPDATE warehouse_settings 
                                   SET grid_size = ?, grid_visible = ?, theme = ?, camera_mode = ?, snap_to_grid = ?, workspace_json = ?
                                   WHERE warehouse_id = ?");
            $stmt->execute([
                (float)($input['grid']['size'] ?? 1.0),
                (int)($input['grid']['visible'] ?? 1),
                $input['theme'] ?? 'dark',
                $input['camera']['mode'] ?? 'perspective',
                (int)($input['grid']['snap'] ?? 1),
                $workspaceJson,
                $id
            ]);
        }

        // Update measurements if passed
        if (isset($input['dimensions']) || isset($input['statistics'])) {
            $length = (float)($input['dimensions']['length'] ?? 0);
            $width = (float)($input['dimensions']['width'] ?? 0);
            $height = (float)($input['dimensions']['height'] ?? 0);
            $area = $length * $width;
            $volume = $area * $height;

            $stmt = $pdo->prepare("UPDATE warehouse_measurements 
                                   SET length = ?, width = ?, height = ?, area = ?, volume = ?, 
                                       usable_area = ?, reserved_area = ?, free_area = ?
                                   WHERE warehouse_id = ?");
            $stmt->execute([
                $length, $width, $height, $area, $volume,
                (float)($input['statistics']['usableArea'] ?? $area),
                (float)($input['statistics']['reservedArea'] ?? 0),
                (float)($input['statistics']['freeArea'] ?? $area),
                $id
            ]);
        }

        // Sync entities (Delta Logic to protect inventory slots)
        if (isset($input['entities']) || isset($input['zones']) || isset($input['reservations'])) {
            // Order entities parent-first and neutralize dangling parent references
            // so FK constraints (warehouse_entities.parent_id -> warehouse_entities.id) hold.
            if (isset($input['entities']) && is_array($input['entities'])) {
                $known = [];
                foreach (['zones', 'reservations', 'entities'] as $group) {
                    if (!empty($input[$group]) && is_array($input[$group])) {
                        foreach ($input[$group] as $item) {
                            if (!empty($item['id'])) $known[$item['id']] = true;
                        }
                    }
                }
                $entityList = $input['entities'];
                $byId = [];
                foreach ($entityList as $e) { if (!empty($e['id'])) $byId[$e['id']] = $e; }

                $sorted = [];
                $done = [];
                $temp = [];
                $visit = function($e) use (&$visit, &$done, &$temp, &$sorted, $byId) {
                    $eid = $e['id'];
                    if (isset($done[$eid]) || isset($temp[$eid])) return;
                    $temp[$eid] = true;
                    $pid = $e['parent_id'] ?? null;
                    if ($pid && isset($byId[$pid])) $visit($byId[$pid]);
                    unset($temp[$eid]);
                    $done[$eid] = true;
                    $sorted[] = $e;
                };
                foreach ($entityList as $e) { $visit($e); }

                $parentCheck = $pdo->prepare("SELECT COUNT(*) FROM warehouse_entities WHERE id = ? AND warehouse_id = ?");
                $existsRef = function($ref) use ($known, $parentCheck, $id) {
                    if (!$ref) return true;
                    if (isset($known[$ref])) return true;
                    $parentCheck->execute([$ref, $id]);
                    return (int)$parentCheck->fetchColumn() > 0;
                };
                foreach ($sorted as $i => $e) {
                    $changed = false;
                    // Dangling parent_id
                    $pid = $e['parent_id'] ?? null;
                    if ($pid && !$existsRef($pid)) {
                        $e['parent_id'] = null;
                        $changed = true;
                    }
                    // Dangling extension FK references
                    if (isset($e['rack_properties']) && isset($e['rack_properties']['zone_id']) && !$existsRef($e['rack_properties']['zone_id'])) {
                        $e['rack_properties']['zone_id'] = null;
                        $changed = true;
                    }
                    if (isset($e['shelf_properties']) && isset($e['shelf_properties']['rack_id']) && !$existsRef($e['shelf_properties']['rack_id'])) {
                        $e['shelf_properties']['rack_id'] = null;
                        $changed = true;
                    }
                    if (isset($e['slot_properties']) && isset($e['slot_properties']['shelf_id']) && !$existsRef($e['slot_properties']['shelf_id'])) {
                        $e['slot_properties']['shelf_id'] = null;
                        $changed = true;
                    }
                    if (isset($e['aisle_properties']) && isset($e['aisle_properties']['zone_id']) && !$existsRef($e['aisle_properties']['zone_id'])) {
                        $e['aisle_properties']['zone_id'] = null;
                        $changed = true;
                    }
                    if ($changed) $sorted[$i] = $e;
                }
                $input['entities'] = $sorted;
            }

            $incomingIds = [];
            if (isset($input['entities'])) {
                foreach ($input['entities'] as $e) { if (!empty($e['id'])) $incomingIds[] = $e['id']; }
            }
            if (isset($input['zones'])) {
                foreach ($input['zones'] as $z) { if (!empty($z['id'])) $incomingIds[] = $z['id']; }
            }
            if (isset($input['reservations'])) {
                foreach ($input['reservations'] as $r) { if (!empty($r['id'])) $incomingIds[] = $r['id']; }
            }

            if (!empty($incomingIds)) {
                $placeholders = implode(',', array_fill(0, count($incomingIds), '?'));
                $stmt = $pdo->prepare("DELETE FROM warehouse_entities WHERE warehouse_id = ? AND id NOT IN ($placeholders)");
                $stmt->execute(array_merge([$id], $incomingIds));
            } else {
                $stmt = $pdo->prepare("DELETE FROM warehouse_entities WHERE warehouse_id = ?");
                $stmt->execute([$id]);
            }
        }

        // Re-insert/Update zones (first, so rack/shelf/slot entities can reference them via parent_id)
        if (isset($input['zones'])) {
            foreach ($input['zones'] as $zone) {
                // 1. Entity Base
                $stmt = $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, 'zone', ?)
                                       ON DUPLICATE KEY UPDATE parent_id = VALUES(parent_id)");
                $stmt->execute([
                    $zone['id'],
                    $id,
                    $zone['parent_zone_id'] ?? null
                ]);

                // 2. Transform (Center point)
                $geom = $zone['geometry'] ?? [];
                $stmt = $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z, rotation_x, rotation_y, rotation_z, scale_x, scale_y, scale_z) 
                                       VALUES (?, ?, 0, ?, 0, 0, 0, 1, 1, 1)
                                       ON DUPLICATE KEY UPDATE x=VALUES(x), z=VALUES(z)");
                $stmt->execute([
                    $zone['id'],
                    (float)($geom['center']['x'] ?? 0.0),
                    (float)($geom['center']['z'] ?? 0.0)
                ]);

                // 3. Geometry (Polygon points json)
                $polygonJson = isset($geom['polygon']) ? json_encode($geom['polygon']) : '[]';
                $stmt = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape, points_json) 
                                       VALUES (?, 0, 0, 0, 'polygon', ?)
                                       ON DUPLICATE KEY UPDATE points_json=VALUES(points_json)");
                $stmt->execute([
                    $zone['id'],
                    $polygonJson
                ]);

                // 4. Zone Core Metadata
                $stmt = $pdo->prepare("INSERT INTO warehouse_zones (zone_id, parent_zone_id, zone_code, zone_name, zone_type, status, priority, level) 
                                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE parent_zone_id=VALUES(parent_zone_id), zone_code=VALUES(zone_code), zone_name=VALUES(zone_name), zone_type=VALUES(zone_type), status=VALUES(status), priority=VALUES(priority), level=VALUES(level)");
                $stmt->execute([
                    $zone['id'],
                    $zone['parent_zone_id'] ?? null,
                    $zone['code'] ?? $zone['id'],
                    $zone['name'] ?? 'Zone',
                    $zone['type'] ?? 'Storage',
                    $zone['status'] ?? 'Active',
                    (int)($zone['priority'] ?? 1),
                    (int)($zone['level'] ?? 0)
                ]);

                // 5. Constraints
                $cons = $zone['constraints'] ?? [];
                $stmt = $pdo->prepare("INSERT INTO zone_constraints (zone_id, min_area, max_area, temperature, humidity, fire_rating, forklift_access, pedestrian_access, reserved_margin) 
                                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE min_area=VALUES(min_area), max_area=VALUES(max_area), temperature=VALUES(temperature), humidity=VALUES(humidity), fire_rating=VALUES(fire_rating), forklift_access=VALUES(forklift_access), pedestrian_access=VALUES(pedestrian_access), reserved_margin=VALUES(reserved_margin)");
                $stmt->execute([
                    $zone['id'],
                    (float)($cons['min_area'] ?? 0),
                    (float)($cons['max_area'] ?? 0),
                    (float)($cons['temperature'] ?? 20.0),
                    (float)($cons['humidity'] ?? 40.0),
                    $cons['fire_rating'] ?? 'standard',
                    (int)($cons['forklift'] ?? 1),
                    (int)($cons['pedestrian'] ?? 1),
                    (float)($cons['margin'] ?? 0.5)
                ]);

                // 6. Statistics
                $stats = $zone['statistics'] ?? [];
                $stmt = $pdo->prepare("INSERT INTO zone_statistics (zone_id, total_area, usable_area, occupied_area, free_area, utilization) 
                                       VALUES (?, ?, ?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE total_area=VALUES(total_area), usable_area=VALUES(usable_area), occupied_area=VALUES(occupied_area), free_area=VALUES(free_area), utilization=VALUES(utilization)");
                $stmt->execute([
                    $zone['id'],
                    (float)($stats['total_area'] ?? 0),
                    (float)($stats['usable_area'] ?? 0),
                    (float)($stats['occupied_area'] ?? 0),
                    (float)($stats['free_area'] ?? 0),
                    (float)($stats['utilization'] ?? 0)
                ]);
            }
        }

        // Re-insert/Update entities
        if (isset($input['entities'])) {
            // Pre-save validation: slot_codes must be non-empty and unique (DB column is UNIQUE NOT NULL)
            $slotCodes = [];
            foreach ($input['entities'] as $entity) {
                if ($entity['type'] !== 'slot') continue;
                $code = $entity['slot_properties']['slot_code'] ?? $entity['id'] ?? null;
                if ($code === null || trim((string)$code) === '') {
                    http_response_code(400);
                    echo json_encode(['error' => "Slot entity '{$entity['id']}' has an empty slot_code."]);
                    exit;
                }
                if (isset($slotCodes[$code])) {
                    http_response_code(400);
                    echo json_encode(['error' => "Duplicate slot_code '{$code}' on slot entities '{$slotCodes[$code]}' and '{$entity['id']}'. Regenerate the affected rack shelves/slots and try again."]);
                    exit;
                }
                $slotCodes[$code] = $entity['id'];
            }

            foreach ($input['entities'] as $entity) {
                // 1. Entity Base
                $stmt = $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type, parent_id) VALUES (?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE parent_id = VALUES(parent_id)");
                $stmt->execute([
                    $entity['id'],
                    $id,
                    $entity['type'],
                    $entity['parent_id'] ?? null
                ]);

                // 2. Transform Component
                $pos = $entity['transform']['position'] ?? ['x'=>0,'y'=>0,'z'=>0];
                $rot = $entity['transform']['rotation'] ?? ['x'=>0,'y'=>0,'z'=>0];
                $scale = $entity['transform']['scale'] ?? ['x'=>1,'y'=>1,'z'=>1];

                $stmt = $pdo->prepare("INSERT INTO entity_transform (entity_id, x, y, z, rotation_x, rotation_y, rotation_z, scale_x, scale_y, scale_z) 
                                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE x=VALUES(x), y=VALUES(y), z=VALUES(z), rotation_x=VALUES(rotation_x), rotation_y=VALUES(rotation_y), rotation_z=VALUES(rotation_z), scale_x=VALUES(scale_x), scale_y=VALUES(scale_y), scale_z=VALUES(scale_z)");
                $stmt->execute([
                    $entity['id'],
                    (float)$pos['x'], (float)$pos['y'], (float)$pos['z'],
                    (float)$rot['x'], (float)$rot['y'], (float)$rot['z'],
                    (float)$scale['x'], (float)$scale['y'], (float)$scale['z']
                ]);

                // 3. Geometry Component
                $geom = $entity['geometry'] ?? ['length'=>0,'width'=>0,'height'=>0,'shape'=>'rectangle'];
                $pointsJson = isset($geom['points']) ? json_encode($geom['points']) : null;
                $stmt = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape, points_json) 
                                       VALUES (?, ?, ?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE length=VALUES(length), width=VALUES(width), height=VALUES(height), shape=VALUES(shape), points_json=VALUES(points_json)");
                $stmt->execute([
                    $entity['id'],
                    (float)$geom['length'], (float)$geom['width'], (float)$geom['height'],
                    $geom['shape'] ?? 'rectangle',
                    $pointsJson
                ]);

                // 4. Render Component
                $render = $entity['render'] ?? ['material'=>'default','layer'=>'default','visible'=>true,'color'=>'#ffffff'];
                $stmt = $pdo->prepare("INSERT INTO entity_render (entity_id, material, layer, visible, color) 
                                       VALUES (?, ?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE material=VALUES(material), layer=VALUES(layer), visible=VALUES(visible), color=VALUES(color)");
                $stmt->execute([
                    $entity['id'],
                    $render['material'] ?? 'default',
                    $render['layer'] ?? 'default',
                    (int)($render['visible'] ?? 1),
                    $render['color'] ?? '#ffffff'
                ]);

                // 5. Metadata Component
                $meta = $entity['metadata'] ?? ['name'=>'Untitled','description'=>'','tags'=>[]];
                $tagsStr = is_array($meta['tags'] ?? null) ? implode(',', $meta['tags']) : '';
                $stmt = $pdo->prepare("INSERT INTO entity_metadata (entity_id, name, description, tags) 
                                       VALUES (?, ?, ?, ?)
                                       ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), tags=VALUES(tags)");
                $stmt->execute([
                    $entity['id'],
                    $meta['name'] ?? 'Untitled',
                    $meta['description'] ?? '',
                    $tagsStr
                ]);

                // 6. Racks extension
                if ($entity['type'] === 'rack' && isset($entity['rack_properties'])) {
                    $props = $entity['rack_properties'];
                    $stmt = $pdo->prepare("INSERT INTO warehouse_racks (rack_id, zone_id, rack_type, status, level) VALUES (?, ?, ?, ?, ?)
                                           ON DUPLICATE KEY UPDATE zone_id=VALUES(zone_id), rack_type=VALUES(rack_type), status=VALUES(status), level=VALUES(level)");
                    $stmt->execute([
                        $entity['id'],
                        $props['zone_id'] ?? null,
                        $props['rack_type'] ?? 'Selective Pallet Rack',
                        $props['status'] ?? 'Active',
                        (int)($props['level'] ?? 0)
                    ]);

                    $stmt = $pdo->prepare("INSERT INTO rack_configuration (rack_id, levels, slots_per_shelf, depth, capacity, max_weight, rack_material, aisle_width) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                                           ON DUPLICATE KEY UPDATE levels=VALUES(levels), slots_per_shelf=VALUES(slots_per_shelf), depth=VALUES(depth), capacity=VALUES(capacity), max_weight=VALUES(max_weight), rack_material=VALUES(rack_material), aisle_width=VALUES(aisle_width)");
                    $stmt->execute([
                        $entity['id'],
                        (int)($props['levels'] ?? 1),
                        (int)($props['slots_per_shelf'] ?? $props['capacity'] ?? 3),
                        (float)($props['depth'] ?? 1.0),
                        (int)($props['capacity'] ?? 0),
                        (float)($props['max_weight'] ?? 0.0),
                        $props['rack_material'] ?? 'steel',
                        (float)($props['aisle_width'] ?? 3.0)
                    ]);
                }

                // 7. Shelves extension
                if ($entity['type'] === 'shelf' && isset($entity['shelf_properties'])) {
                    $props = $entity['shelf_properties'];
                    $stmt = $pdo->prepare("INSERT INTO warehouse_shelves (shelf_id, rack_id, shelf_number, capacity, status) VALUES (?, ?, ?, ?, ?)
                                           ON DUPLICATE KEY UPDATE rack_id=VALUES(rack_id), shelf_number=VALUES(shelf_number), capacity=VALUES(capacity), status=VALUES(status)");
                    $stmt->execute([
                        $entity['id'],
                        $props['rack_id'] ?? $entity['parent_id'],
                        (int)($props['shelf_number'] ?? 1),
                        (int)($props['capacity'] ?? 0),
                        $props['status'] ?? 'Active'
                    ]);
                }

                // 8. Slots extension
                if ($entity['type'] === 'slot' && isset($entity['slot_properties'])) {
                    $props = $entity['slot_properties'];
                    $stmt = $pdo->prepare("INSERT INTO warehouse_slots (slot_id, shelf_id, slot_code, position_index, capacity, occupied) VALUES (?, ?, ?, ?, ?, ?)
                                           ON DUPLICATE KEY UPDATE shelf_id=VALUES(shelf_id), slot_code=VALUES(slot_code), position_index=VALUES(position_index), capacity=VALUES(capacity), occupied=VALUES(occupied)");
                    $stmt->execute([
                        $entity['id'],
                        $props['shelf_id'] ?? $entity['parent_id'],
                        $props['slot_code'] ?? $entity['id'],
                        (int)($props['position_index'] ?? $props['slot_number'] ?? 0),
                        (int)($props['capacity'] ?? 0),
                        (int)($props['occupied'] ?? 0)
                    ]);
                }

                // 9. Aisles extension
                if ($entity['type'] === 'aisle' && isset($entity['aisle_properties'])) {
                    $props = $entity['aisle_properties'];
                    $stmt = $pdo->prepare("INSERT INTO aisle_network (aisle_id, zone_id, width, direction, forklift_type, speed_limit) VALUES (?, ?, ?, ?, ?, ?)
                                           ON DUPLICATE KEY UPDATE zone_id=VALUES(zone_id), width=VALUES(width), direction=VALUES(direction), forklift_type=VALUES(forklift_type), speed_limit=VALUES(speed_limit)");
                    $stmt->execute([
                        $entity['id'],
                        $props['zone_id'] ?? null,
                        (float)($props['width'] ?? 3.0),
                        $props['direction'] ?? 'both',
                        $props['forklift_type'] ?? 'counterbalance',
                        (float)($props['speed_limit'] ?? 5.0)
                    ]);
                }
            }
        }

        // Sync zone relationships
        if (isset($input['relationships'])) {
            if (!empty($input['zones'])) {
                $zoneIds = array_column($input['zones'], 'id');
                if (!empty($zoneIds)) {
                    $inClause = implode(',', array_fill(0, count($zoneIds), '?'));
                    $stmt = $pdo->prepare("DELETE FROM zone_relationships WHERE zone_id IN ($inClause)");
                    $stmt->execute($zoneIds);
                }
            }

            foreach ($input['relationships'] as $rel) {
                $stmt = $pdo->prepare("INSERT IGNORE INTO zone_relationships (zone_id, related_zone_id, relationship, distance) VALUES (?, ?, ?, ?)");
                $stmt->execute([
                    $rel['zone_id'],
                    $rel['related_zone_id'],
                    $rel['relationship'],
                    (float)($rel['distance'] ?? 0.0)
                ]);
            }
        }

        // Sync workflow graphs
        if (isset($input['workflow'])) {
            $stmt = $pdo->prepare("DELETE FROM workflow_graph WHERE warehouse_id = ?");
            $stmt->execute([$id]);

            foreach ($input['workflow'] as $wf) {
                $stmt = $pdo->prepare("INSERT INTO workflow_graph (warehouse_id, from_zone, to_zone, priority, distance) VALUES (?, ?, ?, ?, ?)");
                $stmt->execute([
                    $id,
                    $wf['from_zone'],
                    $wf['to_zone'],
                    (int)($wf['priority'] ?? 1),
                    (float)($wf['distance'] ?? 0.0)
                ]);
            }
        }

        // Re-insert/Update reservations
        if (isset($input['reservations'])) {
            foreach ($input['reservations'] as $res) {
                // 1. Entity Base
                $stmt = $pdo->prepare("INSERT INTO warehouse_entities (id, warehouse_id, entity_type) VALUES (?, ?, 'reservation')
                                       ON DUPLICATE KEY UPDATE warehouse_id = VALUES(warehouse_id)");
                $stmt->execute([$res['id'], $id]);

                // 2. Geometry
                $polygonJson = isset($res['polygon']) ? json_encode($res['polygon']) : '[]';
                $stmt = $pdo->prepare("INSERT INTO entity_geometry (entity_id, length, width, height, shape, points_json) 
                                       VALUES (?, 0, 0, 0, 'polygon', ?)
                                       ON DUPLICATE KEY UPDATE points_json=VALUES(points_json)");
                $stmt->execute([
                    $res['id'],
                    $polygonJson
                ]);

                // 3. Core Table
                $stmt = $pdo->prepare("INSERT INTO reservation_areas (reservation_id, locked, level) VALUES (?, ?, ?)
                                       ON DUPLICATE KEY UPDATE locked=VALUES(locked), level=VALUES(level)");
                $stmt->execute([
                    $res['id'],
                    (int)($res['locked'] ?? 1),
                    (int)($res['level'] ?? 0)
                ]);
            }
        }

        // Sync optimization rules
        if (isset($input['optimization'])) {
            $stmt = $pdo->prepare("DELETE FROM optimization_rules WHERE warehouse_id = ?");
            $stmt->execute([$id]);

            foreach ($input['optimization'] as $opt) {
                $stmt = $pdo->prepare("INSERT INTO optimization_rules (warehouse_id, rule_name, rule_value) VALUES (?, ?, ?)");
                $stmt->execute([
                    $id,
                    $opt['rule_name'],
                    $opt['rule_value']
                ]);
            }
        }

        // Add to Event Sourced Log
        $stmt = $pdo->prepare("INSERT INTO warehouse_event_source_log (warehouse_id, event_type, payload) VALUES (?, 'LayoutSaved', ?)");
        $stmt->execute([$id, json_encode(['entities_count' => count($input['entities'] ?? [])])]);

        // Add version
        $stmt = $pdo->prepare("SELECT MAX(version_number) as max_v FROM warehouse_versions WHERE warehouse_id = ?");
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        $nextVersion = ($row['max_v'] ?? 0) + 1;

        $stmt = $pdo->prepare("INSERT INTO warehouse_versions (warehouse_id, version_number, layout_json) VALUES (?, ?, ?)");
        $stmt->execute([$id, $nextVersion, json_encode($input)]);

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => 'Warehouse updated successfully.', 'version' => $nextVersion]);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    } finally {
        $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
    }
}

function deleteWarehouse($pdo, $id) {
    try {
        $stmt = $pdo->prepare("DELETE FROM warehouses WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['status' => 'success', 'message' => 'Warehouse deleted successfully.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listProducts($pdo) {
    try {
        $stmt = $pdo->query("SELECT p.*, pp.profile_name FROM products p LEFT JOIN product_profiles pp ON p.profile_id = pp.id ORDER BY p.sku ASC");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listProductProfiles($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM product_profiles ORDER BY profile_name ASC");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listInventoryLocations($pdo) {
    try {
        $stmt = $pdo->query("SELECT il.*, p.name as product_name, p.sku, p.abc_class, p.temperature_requirement, p.hazard_classification, p.fragile,
                                    ib.batch_number, ib.expiry_date
                             FROM inventory_locations il
                             INNER JOIN products p ON il.product_id = p.sku
                             LEFT JOIN inventory_batches ib ON il.batch_id = ib.id
                             ORDER BY il.id ASC");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listInventoryMovements($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM inventory_movements ORDER BY timestamp DESC LIMIT 100");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listInventoryEvents($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM inventory_events ORDER BY timestamp DESC LIMIT 100");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listInventoryStates($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM inventory_states ORDER BY timestamp DESC, id DESC LIMIT 100");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function releaseExpiredReservations($pdo) {
    try {
        $stmt = $pdo->prepare("SELECT * FROM inventory_reservations WHERE expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP");
        $stmt->execute();
        $expired = $stmt->fetchAll();
        foreach ($expired as $res) {
            $stmtUpd = $pdo->prepare("UPDATE inventory_locations SET reserved_quantity = GREATEST(0, reserved_quantity - ?) WHERE entity_slot_id = ? AND product_id = ?");
            $stmtUpd->execute([(int)$res['reserved_quantity'], $res['slot_id'], $res['product_id']]);

            $stmtDel = $pdo->prepare("DELETE FROM inventory_reservations WHERE id = ?");
            $stmtDel->execute([$res['id']]);

            $stmtHist = $pdo->prepare("UPDATE inventory_reservation_history SET released_at = CURRENT_TIMESTAMP, status = 'Expired' WHERE reservation_id = ? AND status = 'Active'");
            $stmtHist->execute([$res['id']]);

            $stmtEvent = $pdo->prepare("INSERT INTO inventory_events (event_type, payload) VALUES ('ReservationExpired', ?)");
            $stmtEvent->execute([json_encode(['reservation_id' => $res['id'], 'product_id' => $res['product_id'], 'slot_id' => $res['slot_id'], 'released_quantity' => $res['reserved_quantity']])]);
        }
        return count($expired);
    } catch (\Exception $e) {
        return 0;
    }
}

function listInventoryReservations($pdo) {
    try {
        $swept = releaseExpiredReservations($pdo);
        $stmt = $pdo->query("SELECT r.*, p.name AS product_name, il.quantity, il.status AS inventory_status
                             FROM inventory_reservations r
                             INNER JOIN products p ON r.product_id = p.sku
                             LEFT JOIN inventory_locations il ON il.entity_slot_id = r.slot_id AND il.product_id = r.product_id
                             ORDER BY r.expires_at ASC, r.id DESC");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data, 'expired_released' => $swept]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listReplenishmentRules($pdo) {
    try {
        $stmt = $pdo->query("SELECT rr.*, p.name AS product_name FROM replenishment_rules rr
                             LEFT JOIN products p ON rr.product_id = p.sku
                             ORDER BY rr.id ASC");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function getInventoryStatistics($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : null;
        if (!$warehouseId) {
            $stmt = $pdo->query("SELECT id FROM warehouses LIMIT 1");
            $warehouseId = $stmt->fetchColumn() ?: 1;
        }

        $stmt = $pdo->prepare("SELECT COUNT(*) as total FROM warehouse_entities WHERE entity_type = 'slot' AND warehouse_id = ?");
        $stmt->execute([$warehouseId]);
        $totalSlots = $stmt->fetchColumn() ?: 0;

        $stmt = $pdo->prepare("SELECT COUNT(DISTINCT entity_slot_id) as occupied FROM inventory_locations WHERE warehouse_id = ? AND quantity > 0");
        $stmt->execute([$warehouseId]);
        $occupiedSlots = $stmt->fetchColumn() ?: 0;

        $occupancy = $totalSlots > 0 ? ($occupiedSlots / $totalSlots) * 100 : 0;

        $stmt = $pdo->prepare("SELECT SUM(quantity) as total_qty FROM inventory_locations WHERE warehouse_id = ?");
        $stmt->execute([$warehouseId]);
        $totalQty = $stmt->fetchColumn() ?: 0;

        $density = $totalSlots > 0 ? $totalQty / $totalSlots : 0;

        $stmt = $pdo->prepare("SELECT product_id, SUM(quantity) as quantity FROM inventory_locations WHERE warehouse_id = ? GROUP BY product_id");
        $stmt->execute([$warehouseId]);
        $skuDist = $stmt->fetchAll();

        echo json_encode([
            'status' => 'success',
            'data' => [
                'total_slots' => (int)$totalSlots,
                'occupied_slots' => (int)$occupiedSlots,
                'occupancy_percentage' => round($occupancy, 2),
                'total_quantity' => (int)$totalQty,
                'density' => round($density, 2),
                'sku_distribution' => $skuDist
            ]
        ]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createProduct($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['sku']) || empty($input['name'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing SKU or Name']);
            exit;
        }
        $stmt = $pdo->prepare("INSERT INTO products (sku, name, profile_id, weight, size_class, weight_class, abc_class, xyz_class, temperature_requirement, hazard_classification, fragile, turnover_rate, expiry_requirement)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                               ON DUPLICATE KEY UPDATE name = ?, profile_id = ?, weight = ?, size_class = ?, weight_class = ?, abc_class = ?, xyz_class = ?, temperature_requirement = ?, hazard_classification = ?, fragile = ?, turnover_rate = ?, expiry_requirement = ?");
        $stmt->execute([
            $input['sku'], $input['name'], $input['profile_id'] ?? null, (float)($input['weight'] ?? 0),
            $input['size_class'] ?? 'Medium', $input['weight_class'] ?? 'Light', $input['abc_class'] ?? 'C', $input['xyz_class'] ?? 'Z',
            $input['temperature_requirement'] ?? 'Ambient', $input['hazard_classification'] ?? 'None', (int)($input['fragile'] ?? 0),
            $input['turnover_rate'] ?? 'Low', $input['expiry_requirement'] ?? 'FIFO',
            $input['name'], $input['profile_id'] ?? null, (float)($input['weight'] ?? 0),
            $input['size_class'] ?? 'Medium', $input['weight_class'] ?? 'Light', $input['abc_class'] ?? 'C', $input['xyz_class'] ?? 'Z',
            $input['temperature_requirement'] ?? 'Ambient', $input['hazard_classification'] ?? 'None', (int)($input['fragile'] ?? 0),
            $input['turnover_rate'] ?? 'Low', $input['expiry_requirement'] ?? 'FIFO'
        ]);
        echo json_encode(['status' => 'success', 'message' => 'Product saved successfully.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createInventoryMovement($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['product_id']) || empty($input['quantity']) || empty($input['movement_type'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing product_id, quantity, or movement_type.']);
            exit;
        }

        $pdo->beginTransaction();

        $stmt = $pdo->prepare("INSERT INTO inventory_movements (movement_type, product_id, from_slot, to_slot, quantity, performed_by) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $input['movement_type'],
            $input['product_id'],
            $input['from_slot'] ?? null,
            $input['to_slot'] ?? null,
            (int)$input['quantity'],
            $input['performed_by'] ?? 'System'
        ]);

        $warehouseId = (int)($input['warehouse_id'] ?? 1);

        if ($input['movement_type'] === 'Put-away') {
            $batchId = null;
            if (!empty($input['batch_number'])) {
                $stmtBatch = $pdo->prepare("INSERT IGNORE INTO inventory_batches (product_id, batch_number, manufacture_date, expiry_date) VALUES (?, ?, ?, ?)");
                $stmtBatch->execute([
                    $input['product_id'],
                    $input['batch_number'],
                    $input['manufacture_date'] ?? null,
                    $input['expiry_date'] ?? null
                ]);
                $stmtGetBatch = $pdo->prepare("SELECT id FROM inventory_batches WHERE product_id = ? AND batch_number = ?");
                $stmtGetBatch->execute([$input['product_id'], $input['batch_number']]);
                $batchId = $stmtGetBatch->fetch()['id'] ?? null;
            }

            $stmtLoc = $pdo->prepare("INSERT INTO inventory_locations (warehouse_id, entity_slot_id, product_id, batch_id, quantity, reserved_quantity, status)
                                      VALUES (?, ?, ?, ?, ?, 0, 'Available')
                                      ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)");
            $stmtLoc->execute([
                $warehouseId,
                $input['to_slot'],
                $input['product_id'],
                $batchId,
                (int)$input['quantity']
            ]);

            $stmtGetLoc = $pdo->prepare("SELECT id FROM inventory_locations WHERE warehouse_id = ? AND entity_slot_id = ? AND product_id = ?");
            $stmtGetLoc->execute([$warehouseId, $input['to_slot'], $input['product_id']]);
            $locId = $stmtGetLoc->fetch()['id'];

            $stmtState = $pdo->prepare("INSERT INTO inventory_states (inventory_id, state) VALUES (?, 'Available')");
            $stmtState->execute([$locId]);

            $stmtSlot = $pdo->prepare("UPDATE warehouse_slots SET occupied = 1 WHERE slot_id = ?");
            $stmtSlot->execute([$input['to_slot']]);

        } else if ($input['movement_type'] === 'Relocation') {
            $stmtDecr = $pdo->prepare("UPDATE inventory_locations SET quantity = quantity - ? WHERE warehouse_id = ? AND entity_slot_id = ? AND product_id = ?");
            $stmtDecr->execute([(int)$input['quantity'], $warehouseId, $input['from_slot'], $input['product_id']]);

            $stmtCheckQty = $pdo->prepare("SELECT id, quantity FROM inventory_locations WHERE warehouse_id = ? AND entity_slot_id = ? AND product_id = ?");
            $stmtCheckQty->execute([$warehouseId, $input['from_slot'], $input['product_id']]);
            $sourceLoc = $stmtCheckQty->fetch();
            if ($sourceLoc && $sourceLoc['quantity'] <= 0) {
                $stmtDel = $pdo->prepare("DELETE FROM inventory_locations WHERE id = ?");
                $stmtDel->execute([$sourceLoc['id']]);

                $stmtSlot = $pdo->prepare("UPDATE warehouse_slots SET occupied = 0 WHERE slot_id = ?");
                $stmtSlot->execute([$input['from_slot']]);
            }

            $batchId = null;
            if (!empty($input['batch_id'])) {
                $batchId = (int)$input['batch_id'];
            }
            $stmtIncr = $pdo->prepare("INSERT INTO inventory_locations (warehouse_id, entity_slot_id, product_id, batch_id, quantity, reserved_quantity, status)
                                      VALUES (?, ?, ?, ?, ?, 0, 'Available')
                                      ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)");
            $stmtIncr->execute([
                $warehouseId,
                $input['to_slot'],
                $input['product_id'],
                $batchId,
                (int)$input['quantity']
            ]);

            $stmtGetLoc = $pdo->prepare("SELECT id FROM inventory_locations WHERE warehouse_id = ? AND entity_slot_id = ? AND product_id = ?");
            $stmtGetLoc->execute([$warehouseId, $input['to_slot'], $input['product_id']]);
            $locId = $stmtGetLoc->fetch()['id'];

            $stmtState = $pdo->prepare("INSERT INTO inventory_states (inventory_id, state) VALUES (?, 'Available')");
            $stmtState->execute([$locId]);

            $stmtSlot = $pdo->prepare("UPDATE warehouse_slots SET occupied = 1 WHERE slot_id = ?");
            $stmtSlot->execute([$input['to_slot']]);

        } else if ($input['movement_type'] === 'Picking') {
            $stmtDecr = $pdo->prepare("UPDATE inventory_locations SET quantity = quantity - ? WHERE warehouse_id = ? AND entity_slot_id = ? AND product_id = ?");
            $stmtDecr->execute([(int)$input['quantity'], $warehouseId, $input['from_slot'], $input['product_id']]);

            $stmtCheckQty = $pdo->prepare("SELECT id, quantity FROM inventory_locations WHERE warehouse_id = ? AND entity_slot_id = ? AND product_id = ?");
            $stmtCheckQty->execute([$warehouseId, $input['from_slot'], $input['product_id']]);
            $sourceLoc = $stmtCheckQty->fetch();
            if ($sourceLoc && $sourceLoc['quantity'] <= 0) {
                $stmtDel = $pdo->prepare("DELETE FROM inventory_locations WHERE id = ?");
                $stmtDel->execute([$sourceLoc['id']]);

                $stmtSlot = $pdo->prepare("UPDATE warehouse_slots SET occupied = 0 WHERE slot_id = ?");
                $stmtSlot->execute([$input['from_slot']]);
            }
        }

        $stmtEvent = $pdo->prepare("INSERT INTO inventory_events (event_type, payload) VALUES (?, ?)");
        $stmtEvent->execute([$input['movement_type'], json_encode($input)]);

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => 'Inventory movement processed successfully.']);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createInventoryReservation($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['product_id']) || empty($input['slot_id']) || empty($input['reserved_quantity'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing product_id, slot_id, or reserved_quantity.']);
            exit;
        }

        $pdo->beginTransaction();

        $expiresAt = isset($input['expires_at']) ? $input['expires_at'] : date('Y-m-d H:i:s', strtotime('+2 hours'));

        $stmt = $pdo->prepare("INSERT INTO inventory_reservations (product_id, slot_id, reserved_quantity, order_id, expires_at) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([
            $input['product_id'],
            $input['slot_id'],
            (int)$input['reserved_quantity'],
            $input['order_id'] ?? null,
            $expiresAt
        ]);
        $reservationId = $pdo->lastInsertId();

        $stmtUpdateLoc = $pdo->prepare("UPDATE inventory_locations SET reserved_quantity = reserved_quantity + ? WHERE entity_slot_id = ? AND product_id = ?");
        $stmtUpdateLoc->execute([(int)$input['reserved_quantity'], $input['slot_id'], $input['product_id']]);

        $stmtHist = $pdo->prepare("INSERT INTO inventory_reservation_history (reservation_id, order_id, status) VALUES (?, ?, 'Active')");
        $stmtHist->execute([$reservationId, $input['order_id'] ?? null]);

        $stmtEvent = $pdo->prepare("INSERT INTO inventory_events (event_type, payload) VALUES ('Reserved', ?)");
        $stmtEvent->execute([json_encode(['reservation_id' => $reservationId, 'product_id' => $input['product_id'], 'slot_id' => $input['slot_id'], 'order_id' => $input['order_id'] ?? null, 'quantity' => $input['reserved_quantity']])]);

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => 'Inventory reservation completed.', 'reservation_id' => $reservationId]);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function releaseInventoryReservation($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['reservation_id'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing reservation_id.']);
            exit;
        }

        $pdo->beginTransaction();

        $stmtRes = $pdo->prepare("SELECT * FROM inventory_reservations WHERE id = ?");
        $stmtRes->execute([$input['reservation_id']]);
        $res = $stmtRes->fetch();

        if ($res) {
            $stmtUpdateLoc = $pdo->prepare("UPDATE inventory_locations SET reserved_quantity = GREATEST(0, reserved_quantity - ?) WHERE entity_slot_id = ? AND product_id = ?");
            $stmtUpdateLoc->execute([(int)$res['reserved_quantity'], $res['slot_id'], $res['product_id']]);

            $stmtDel = $pdo->prepare("DELETE FROM inventory_reservations WHERE id = ?");
            $stmtDel->execute([$input['reservation_id']]);

            $stmtHist = $pdo->prepare("UPDATE inventory_reservation_history SET released_at = CURRENT_TIMESTAMP, status = 'Released' WHERE reservation_id = ? AND status = 'Active'");
            $stmtHist->execute([$input['reservation_id']]);

            $stmtEvent = $pdo->prepare("INSERT INTO inventory_events (event_type, payload) VALUES ('Released', ?)");
            $stmtEvent->execute([json_encode(['reservation_id' => $input['reservation_id'], 'product_id' => $res['product_id'] ?? null, 'slot_id' => $res['slot_id'] ?? null, 'released_quantity' => $res['reserved_quantity']])]);
        }

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => 'Inventory reservation released.']);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createInventoryEvent($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['event_type']) || empty($input['payload'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing event_type or payload']);
            exit;
        }
        $payloadStr = is_array($input['payload']) ? json_encode($input['payload']) : $input['payload'];
        $stmt = $pdo->prepare("INSERT INTO inventory_events (event_type, payload) VALUES (?, ?)");
        $stmt->execute([$input['event_type'], $payloadStr]);
        echo json_encode(['status' => 'success', 'message' => 'Event logged.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createInventoryState($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['inventory_id']) || empty($input['state'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing inventory_id or state']);
            exit;
        }
        $stmt = $pdo->prepare("INSERT INTO inventory_states (inventory_id, state) VALUES (?, ?)");
        $stmt->execute([(int)$input['inventory_id'], $input['state']]);

        $stmtUpdate = $pdo->prepare("UPDATE inventory_locations SET status = ? WHERE id = ?");
        $stmtUpdate->execute([$input['state'], (int)$input['inventory_id']]);

        echo json_encode(['status' => 'success', 'message' => 'State updated.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listFleetVehicles($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT * FROM fleet_vehicles WHERE warehouse_id = ? ORDER BY id ASC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function updateFleetVehicle($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['id'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing vehicle id']);
            exit;
        }
        $stmt = $pdo->prepare("UPDATE fleet_vehicles SET status = ?, battery_level = ?, current_x = ?, current_z = ? WHERE id = ?");
        $stmt->execute([
            $input['status'] ?? 'Available',
            (int)($input['battery_level'] ?? 100),
            (float)($input['current_x'] ?? 0.0),
            (float)($input['current_z'] ?? 0.0),
            $input['id']
        ]);
        echo json_encode(['status' => 'success', 'message' => 'Vehicle updated successfully.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listWarehouseWorkers($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT ww.*, wp.tasks_completed, wp.distance_walked, wp.pick_rate, wp.utilization 
                               FROM warehouse_workers ww
                               LEFT JOIN workforce_performance wp ON ww.id = wp.worker_id
                               WHERE ww.warehouse_id = ?
                               ORDER BY ww.id ASC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listWarehouseTasks($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT * FROM warehouse_tasks WHERE warehouse_id = ? ORDER BY id DESC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createWarehouseTask($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['id']) || empty($input['task_type'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing task id or task_type']);
            exit;
        }
        $warehouseId = isset($input['warehouse_id']) ? (int)$input['warehouse_id'] : 1;
        $stmt = $pdo->prepare("INSERT INTO warehouse_tasks (id, warehouse_id, task_type, priority, status, assigned_worker, assigned_vehicle, start_x, start_z, end_x, end_z, inventory_id)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $input['id'],
            $warehouseId,
            $input['task_type'],
            $input['priority'] ?? 'Normal',
            $input['status'] ?? 'Created',
            $input['assigned_worker'] ?? null,
            $input['assigned_vehicle'] ?? null,
            (float)($input['start_x'] ?? 0.0),
            (float)($input['start_z'] ?? 0.0),
            (float)($input['end_x'] ?? 0.0),
            (float)($input['end_z'] ?? 0.0),
            $input['inventory_id'] ?? null
        ]);
        echo json_encode(['status' => 'success', 'message' => 'Task created.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function updateWarehouseTaskStatus($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['id']) || empty($input['status'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing task id or status']);
            exit;
        }
        $stmt = $pdo->prepare("UPDATE warehouse_tasks SET status = ? WHERE id = ?");
        $stmt->execute([$input['status'], $input['id']]);
        echo json_encode(['status' => 'success', 'message' => 'Task status updated.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listWarehouseMissions($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        
        $stmt = $pdo->prepare("SELECT wm.*, mt.task_id, mt.sequence, wt.task_type, wt.status as task_status, wt.assigned_vehicle, wt.assigned_worker
                               FROM warehouse_missions wm
                               LEFT JOIN mission_tasks mt ON wm.id = mt.mission_id
                               LEFT JOIN warehouse_tasks wt ON mt.task_id = wt.id
                               WHERE wm.warehouse_id = ?
                               ORDER BY wm.id DESC, mt.sequence ASC");
        $stmt->execute([$warehouseId]);
        $rows = $stmt->fetchAll();

        $missions = [];
        foreach ($rows as $row) {
            $mId = $row['id'];
            if (!isset($missions[$mId])) {
                $missions[$mId] = [
                    'id' => $row['id'],
                    'mission_type' => $row['mission_type'],
                    'priority' => $row['priority'],
                    'status' => $row['status'],
                    'created_at' => $row['created_at'],
                    'tasks' => []
                ];
            }
            if ($row['task_id']) {
                $missions[$mId]['tasks'][] = [
                    'task_id' => $row['task_id'],
                    'sequence' => $row['sequence'],
                    'task_type' => $row['task_type'],
                    'status' => $row['task_status'],
                    'assigned_vehicle' => $row['assigned_vehicle'],
                    'assigned_worker' => $row['assigned_worker']
                ];
            }
        }
        
        echo json_encode(['status' => 'success', 'data' => array_values($missions)]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createWarehouseMission($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['mission_type']) || empty($input['tasks'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing mission_type or tasks array.']);
            exit;
        }

        $pdo->beginTransaction();

        $warehouseId = isset($input['warehouse_id']) ? (int)$input['warehouse_id'] : 1;
        $stmt = $pdo->prepare("INSERT INTO warehouse_missions (warehouse_id, mission_type, priority, status) VALUES (?, ?, ?, 'Created')");
        $stmt->execute([
            $warehouseId,
            $input['mission_type'],
            $input['priority'] ?? 'Normal'
        ]);
        $missionId = $pdo->lastInsertId();

        $stmtTask = $pdo->prepare("INSERT INTO warehouse_tasks (id, warehouse_id, task_type, priority, status, assigned_worker, assigned_vehicle, start_x, start_z, end_x, end_z, inventory_id)
                                   VALUES (?, ?, ?, ?, 'Created', ?, ?, ?, ?, ?, ?, ?)");
        $stmtLink = $pdo->prepare("INSERT INTO mission_tasks (mission_id, task_id, sequence) VALUES (?, ?, ?)");

        foreach ($input['tasks'] as $idx => $t) {
            $taskId = isset($t['id']) ? $t['id'] : ('TSK-' . substr(md5(uniqid(mt_rand(), true)), 0, 5));
            $stmtTask->execute([
                $taskId,
                $warehouseId,
                $t['task_type'],
                $t['priority'] ?? 'Normal',
                $t['assigned_worker'] ?? null,
                $t['assigned_vehicle'] ?? null,
                (float)($t['start_x'] ?? 0.0),
                (float)($t['start_z'] ?? 0.0),
                (float)($t['end_x'] ?? 0.0),
                (float)($t['end_z'] ?? 0.0),
                $t['inventory_id'] ?? null
            ]);

            $stmtLink->execute([
                $missionId,
                $taskId,
                $idx
            ]);
        }

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => 'Mission and tasks successfully created.', 'mission_id' => $missionId]);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listDockDoors($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT * FROM dock_doors WHERE warehouse_id = ? ORDER BY id ASC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listTruckAppointments($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT ts.*, dd.dock_code FROM truck_schedule ts
                               LEFT JOIN dock_doors dd ON ts.assigned_dock = dd.id
                               WHERE ts.warehouse_id = ?
                               ORDER BY ts.arrival_time ASC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listOperationTimeline($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT * FROM operation_timeline WHERE warehouse_id = ? ORDER BY timestamp ASC LIMIT 200");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createTimelineEvent($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['event']) || empty($input['entity'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing event name or entity reference']);
            exit;
        }
        $warehouseId = isset($input['warehouse_id']) ? (int)$input['warehouse_id'] : 1;
        $payloadStr = isset($input['payload']) ? (is_array($input['payload']) ? json_encode($input['payload']) : $input['payload']) : null;
        
        $stmt = $pdo->prepare("INSERT INTO operation_timeline (warehouse_id, event, entity, payload) VALUES (?, ?, ?, ?)");
        $stmt->execute([$warehouseId, $input['event'], $input['entity'], $payloadStr]);
        echo json_encode(['status' => 'success', 'message' => 'Timeline event logged.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listEquipmentAssets($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT * FROM equipment_assets WHERE warehouse_id = ? ORDER BY asset_id ASC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listChargingStations($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("SELECT * FROM charging_stations WHERE warehouse_id = ? ORDER BY station_id ASC");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listIoTDevices($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        
        $stmt = $pdo->prepare("
            SELECT sd.*, dg.group_name, dc.last_calibrated, dc.next_due, dc.status AS calibration_status,
                   dh.online, dh.last_seen, dh.latency, dh.battery, dh.signal_strength
            FROM sensor_devices sd
            LEFT JOIN device_groups dg ON sd.group_id = dg.id
            LEFT JOIN device_calibration dc ON sd.id = dc.device_id
            LEFT JOIN device_health dh ON sd.id = dh.device_id
            WHERE sd.warehouse_id = ?
            ORDER BY sd.id ASC
        ");
        $stmt->execute([$warehouseId]);
        $devices = $stmt->fetchAll();

        $stmtCap = $pdo->prepare("SELECT feature, value FROM device_capabilities WHERE device_id = ?");
        foreach ($devices as &$dev) {
            $stmtCap->execute([$dev['id']]);
            $dev['capabilities'] = $stmtCap->fetchAll();
        }

        echo json_encode(['status' => 'success', 'data' => $devices]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listIoTAlerts($pdo) {
    try {
        $stmt = $pdo->query("
            SELECT ae.*, ta.acknowledged_by, ta.time AS acknowledged_at
            FROM alarm_events ae
            LEFT JOIN telemetry_acknowledgements ta ON ae.id = ta.alarm_id
            ORDER BY ae.created_at DESC
            LIMIT 100
        ");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listIoTHealth($pdo) {
    try {
        $warehouseId = isset($_GET['warehouse_id']) ? (int)$_GET['warehouse_id'] : 1;
        $stmt = $pdo->prepare("
            SELECT dh.*, sd.device_code, sd.device_type
            FROM device_health dh
            INNER JOIN sensor_devices sd ON dh.device_id = sd.id
            WHERE sd.warehouse_id = ?
            ORDER BY sd.id ASC
        ");
        $stmt->execute([$warehouseId]);
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function getIoTReplay($pdo) {
    try {
        $deviceId = isset($_GET['device_id']) ? $_GET['device_id'] : null;
        $startTime = isset($_GET['start_time']) ? $_GET['start_time'] : null;
        $endTime = isset($_GET['end_time']) ? $_GET['end_time'] : null;

        $sql = "SELECT ts.*, sd.device_type 
                FROM telemetry_stream ts 
                INNER JOIN sensor_devices sd ON ts.device_id = sd.id";
        $params = [];
        $conditions = [];

        if ($deviceId) {
            $conditions[] = "ts.device_id = ?";
            $params[] = $deviceId;
        }
        if ($startTime) {
            $conditions[] = "ts.timestamp >= ?";
            $params[] = $startTime;
        }
        if ($endTime) {
            $conditions[] = "ts.timestamp <= ?";
            $params[] = $endTime;
        }

        if (!empty($conditions)) {
            $sql .= " WHERE " . implode(" AND ", $conditions);
        }
        $sql .= " ORDER BY ts.timestamp ASC LIMIT 500";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $data = $stmt->fetchAll();

        foreach ($data as &$row) {
            $row['payload'] = json_decode($row['payload'], true);
        }

        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listIoTRules($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM telemetry_rules ORDER BY rule_id ASC");
        $data = $stmt->fetchAll();
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function ingestTelemetry($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['device_code'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing device_code']);
            exit;
        }

        $deviceCode = $input['device_code'];
        $quality = $input['quality'] ?? 'Good';
        $payload = $input['payload'] ?? [];
        $timestamp = $input['timestamp'] ?? date('Y-m-d H:i:s');

        $stmtDev = $pdo->prepare("SELECT id, device_type, warehouse_id FROM sensor_devices WHERE device_code = ?");
        $stmtDev->execute([$deviceCode]);
        $device = $stmtDev->fetch();

        if (!$device) {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Device not found in registry']);
            exit;
        }

        $deviceId = $device['id'];
        $deviceType = $device['device_type'];

        $stmtStream = $pdo->prepare("INSERT INTO telemetry_stream (device_id, timestamp, payload, quality) VALUES (?, ?, ?, ?)");
        $stmtStream->execute([$deviceId, $timestamp, json_encode($payload), $quality]);

        $battery = isset($payload['battery']) ? (int)$payload['battery'] : 100;
        $signal = isset($payload['signal_strength']) ? (int)$payload['signal_strength'] : 100;
        $latency = isset($payload['latency']) ? (int)$payload['latency'] : 10;

        $stmtHealth = $pdo->prepare("
            INSERT INTO device_health (device_id, online, last_seen, latency, battery, signal_strength)
            VALUES (?, 1, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE online = 1, last_seen = ?, latency = ?, battery = ?, signal_strength = ?
        ");
        $stmtHealth->execute([
            $deviceId, $timestamp, $latency, $battery, $signal,
            $timestamp, $latency, $battery, $signal
        ]);

        if ($deviceType === 'Temperature' || $deviceType === 'Humidity') {
            $stmtRead = $pdo->prepare("INSERT INTO sensor_readings (sensor_id, temperature, humidity, battery, `signal`, created_at) VALUES (?, ?, ?, ?, ?, ?)");
            $stmtRead->execute([
                $deviceId,
                isset($payload['temperature']) ? (float)$payload['temperature'] : null,
                isset($payload['humidity']) ? (float)$payload['humidity'] : null,
                $battery,
                $signal,
                $timestamp
            ]);
        } else if ($deviceType === 'RFID Reader') {
            $stmtRFID = $pdo->prepare("INSERT INTO rfid_events (reader_id, tag_id, event_type, location, timestamp) VALUES (?, ?, ?, ?, ?)");
            $stmtRFID->execute([
                $deviceId,
                $payload['tag_id'] ?? 'PALLET-UNKNOWN',
                $payload['event_type'] ?? 'Scan',
                $payload['location'] ?? 'Gate',
                $timestamp
            ]);

            if (!empty($payload['tag_id']) && ($payload['event_type'] === 'InboundScan' || $payload['event_type'] === 'Moved')) {
                if (isset($payload['slot_id']) && isset($payload['inventory_id'])) {
                    $stmtMove = $pdo->prepare("UPDATE inventory_locations SET entity_slot_id = ? WHERE id = ?");
                    $stmtMove->execute([$payload['slot_id'], $payload['inventory_id']]);
                }
            }
        } else if ($deviceType === 'PLC Controller') {
            $stmtPLC = $pdo->prepare("INSERT INTO plc_events (controller, `signal`, `value`, `timestamp`) VALUES (?, ?, ?, ?)");
            $stmtPLC->execute([
                $deviceId,
                $payload['signal'] ?? 'Status',
                $payload['value'] ?? 'Idle',
                $timestamp
            ]);
        }

        $stmtRules = $pdo->prepare("SELECT * FROM telemetry_rules WHERE device_type = ? OR device_type = 'All' ORDER BY CASE severity WHEN 'Emergency' THEN 3 WHEN 'Critical' THEN 2 WHEN 'Warning' THEN 1 ELSE 0 END DESC");
        $stmtRules->execute([$deviceType]);
        $rules = $stmtRules->fetchAll();

        $raisedAlarms = [];
        foreach ($rules as $rule) {
            if (!$rule['enabled']) continue;
            
            $expr = $rule['condition_expression'];
            $triggered = false;

            if (preg_match('/^([a-zA-Z0-9_]+)\s*(>|<|>=|<=|==|!=)\s*([0-9\.-]+)$/', trim($expr), $matches)) {
                $varName = $matches[1];
                $op = $matches[2];
                $val = (float)$matches[3];

                if (isset($payload[$varName])) {
                    $currVal = (float)$payload[$varName];
                    switch ($op) {
                        case '>':  $triggered = ($currVal > $val); break;
                        case '<':  $triggered = ($currVal < $val); break;
                        case '>=': $triggered = ($currVal >= $val); break;
                        case '<=': $triggered = ($currVal <= $val); break;
                        case '==': $triggered = ($currVal == $val); break;
                        case '!=': $triggered = ($currVal != $val); break;
                    }
                }
            }

            if ($triggered) {
                $message = "Rule [{$rule['rule_id']}] violated: {$expr} (Current: " . ($payload[$varName] ?? 'N/A') . ") on device {$deviceCode}";
                $stmtCheck = $pdo->prepare("SELECT id FROM alarm_events WHERE category = ? AND status = 'Active'");
                $stmtCheck->execute([$deviceCode]);
                if (!$stmtCheck->fetch()) {
                    $stmtAlarm = $pdo->prepare("INSERT INTO alarm_events (severity, category, message, status, created_at) VALUES (?, ?, ?, 'Active', ?)");
                    $stmtAlarm->execute([$rule['severity'], $deviceCode, $message, $timestamp]);
                    $raisedAlarms[] = [
                        'rule_id' => $rule['rule_id'],
                        'severity' => $rule['severity'],
                        'message' => $message
                    ];
                }
            }
        }

        $stmtSync = $pdo->prepare("
            INSERT INTO digital_twin_sync (entity_type, entity_id, sync_status, last_sync)
            VALUES ('device', ?, 'Synced', ?)
            ON DUPLICATE KEY UPDATE sync_status = 'Synced', last_sync = ?
        ");
        $stmtSync->execute([$deviceId, $timestamp, $timestamp]);

        echo json_encode([
            'status' => 'success',
            'message' => 'Telemetry ingested successfully.',
            'alarms_raised' => $raisedAlarms
        ]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function createIoTRule($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['rule_id']) || empty($input['condition_expression'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing rule_id or condition_expression']);
            exit;
        }

        $stmt = $pdo->prepare("
            INSERT INTO telemetry_rules (rule_id, device_type, condition_expression, severity, enabled)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE device_type = ?, condition_expression = ?, severity = ?, enabled = ?
        ");
        $stmt->execute([
            $input['rule_id'],
            $input['device_type'] ?? 'All',
            $input['condition_expression'],
            $input['severity'] ?? 'Warning',
            (int)($input['enabled'] ?? 1),
            $input['device_type'] ?? 'All',
            $input['condition_expression'],
            $input['severity'] ?? 'Warning',
            (int)($input['enabled'] ?? 1)
        ]);

        echo json_encode(['status' => 'success', 'message' => 'Rule configured successfully.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function acknowledgeAlert($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['alarm_id']) || empty($input['acknowledged_by'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing alarm_id or acknowledged_by']);
            exit;
        }

        $pdo->beginTransaction();

        $stmtAck = $pdo->prepare("INSERT INTO telemetry_acknowledgements (alarm_id, acknowledged_by) VALUES (?, ?) ON DUPLICATE KEY UPDATE acknowledged_by = VALUES(acknowledged_by)");
        $stmtAck->execute([$input['alarm_id'], $input['acknowledged_by']]);

        $stmtAlarm = $pdo->prepare("UPDATE alarm_events SET status = 'Resolved' WHERE id = ?");
        $stmtAlarm->execute([$input['alarm_id']]);

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => 'Alert successfully acknowledged & resolved.']);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listAIPredictions($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM ai_predictions ORDER BY id DESC");
        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listAIRecommendations($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM optimization_recommendations ORDER BY priority DESC");
        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listAIAnomalies($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM anomaly_events ORDER BY detected_at DESC");
        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listAIFeatures($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM feature_store ORDER BY generated_at DESC");
        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function listAIModels($pdo) {
    try {
        $stmt = $pdo->query("
            SELECT pm.id, pm.model_name, pm.version, pm.training_date, pm.accuracy, pm.status,
                   mm.drift, mm.precision_score, mm.recall_score, mm.last_checked
            FROM prediction_models pm
            LEFT JOIN model_monitoring mm ON pm.id = mm.model_id
        ");
        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['status' => 'success', 'data' => $data]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function getAIReport($pdo) {
    try {
        $pStmt = $pdo->query("SELECT COUNT(*) FROM ai_predictions");
        $predictionsCount = $pStmt->fetchColumn();

        $aStmt = $pdo->query("SELECT COUNT(*) FROM anomaly_events");
        $anomaliesCount = $aStmt->fetchColumn();

        $rStmt = $pdo->query("SELECT COUNT(*) FROM optimization_recommendations WHERE status = 'Generated'");
        $recsCount = $rStmt->fetchColumn();

        $report = "=== EXECUTIVE WAREHOUSE OPERATIONS & INTELLIGENCE REPORT ===\n\n";
        $report .= "Date Generated: " . date('Y-m-d H:i:s') . "\n";
        $report .= "Active Predictions: " . $predictionsCount . "\n";
        $report .= "Detected System Anomalies: " . $anomaliesCount . "\n";
        $report .= "Pending Optimizations: " . $recsCount . "\n\n";
        
        $report .= "1. RECOMMENDED OPTIMIZATIONS:\n";
        $stmt = $pdo->query("SELECT * FROM optimization_recommendations");
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $report .= " - [{$row['id']}] {$row['recommendation_type']} ({$row['priority']}): {$row['description']}. Expected: {$row['expected_benefit']}.\n";
        }
        $report .= "\n2. CRITICAL PREDICTIONS & ANOMALIES:\n";
        $stmt = $pdo->query("SELECT * FROM anomaly_events");
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $report .= " - [{$row['severity']}] {$row['entity_type']} ({$row['entity_id']}): {$row['anomaly_type']}.\n";
        }
        
        echo json_encode(['status' => 'success', 'report' => $report]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function applyAIRecommendation($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['recommendation_id']) || empty($input['action'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing recommendation_id or action']);
            exit;
        }

        $id = $input['recommendation_id'];
        $action = $input['action'];

        $pdo->beginTransaction();

        $stmt = $pdo->prepare("SELECT * FROM optimization_recommendations WHERE id = ?");
        $stmt->execute([$id]);
        $rec = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$rec) {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Recommendation not found']);
            exit;
        }

        $newStatus = 'Generated';
        if ($action === 'Review') $newStatus = 'Reviewed';
        else if ($action === 'Approve') $newStatus = 'Approved';
        else if ($action === 'Execute') $newStatus = 'Executed';
        else if ($action === 'Rollback') $newStatus = 'Approved';

        $stmtUpdate = $pdo->prepare("UPDATE optimization_recommendations SET status = ? WHERE id = ?");
        $stmtUpdate->execute([$newStatus, $id]);

        if ($newStatus === 'Executed') {
            if ($id === 'REC-LAY-01') {
                $stmtEnt = $pdo->prepare("UPDATE entity_transform SET x = 66.0, z = 34.0 WHERE entity_id = 'R-B1-36'");
                $stmtEnt->execute();
            } else if ($id === 'REC-REP-01') {
                $stmtMove = $pdo->prepare("
                    INSERT INTO inventory_movements (movement_type, product_id, to_slot, quantity, performed_by)
                    VALUES ('Replenishment', 'SKU-1002', 'SL-R-A1-L1-P2-36', 25, 'AI-Optimized')
                ");
                $stmtMove->execute();
            }

            $stmtLog = $pdo->prepare("INSERT INTO decision_logs (decision, reason, confidence, accepted, executed_at) VALUES (?, ?, ?, ?, NOW())");
            $decisionText = "$id Executed: {$rec['recommendation_type']}";
            $reason = $rec['description'];
            $confidence = 94.20;
            $accepted = 1;
            $stmtLog->execute([$decisionText, $reason, $confidence, $accepted]);
        }

        $pdo->commit();
        echo json_encode(['status' => 'success', 'message' => "Recommendation status successfully updated to: $newStatus", 'new_status' => $newStatus]);
    } catch (\Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function submitAIFeedback($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input['recommendation_id']) || !isset($input['accepted'])) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Missing recommendation_id or accepted status']);
            exit;
        }

        $stmt = $pdo->prepare("
            INSERT INTO recommendation_feedback (recommendation_id, accepted, rating, reason)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE accepted = VALUES(accepted), rating = VALUES(rating), reason = VALUES(reason)
        ");
        $stmt->execute([
            $input['recommendation_id'],
            $input['accepted'],
            isset($input['rating']) ? intval($input['rating']) : 5,
            isset($input['reason']) ? $input['reason'] : ''
        ]);

        echo json_encode(['status' => 'success', 'message' => 'Feedback logged successfully.']);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}

function runAIScenario($pdo) {
    try {
        $input = json_decode(file_get_contents('php://input'), true);
        $scenario = isset($input['scenario']) ? $input['scenario'] : 'Default Scenario';
        $spike = isset($input['order_spike']) ? floatval($input['order_spike']) : 0.0;
        $fleetReduction = isset($input['fleet_reduction']) ? intval($input['fleet_reduction']) : 0;

        $baseOccupancy = 78.5;
        $predictedOccupancy = $baseOccupancy + ($spike * 35.0);
        $predictedCongestion = $spike > 0.25 ? 'High Risk' : 'Low Risk';
        $predictedTravelIncrease = ($spike * 50) + ($fleetReduction * 15);

        $snapshotId = 'SNP-' . rand(1000, 9999);
        $stateJson = json_encode([
            'scenario' => $scenario,
            'spike_pct' => $spike,
            'fleet_reduction_count' => $fleetReduction,
            'predicted_occupancy' => $predictedOccupancy,
            'predicted_travel_increase_pct' => $predictedTravelIncrease,
            'predicted_congestion' => $predictedCongestion
        ]);

        $stmt = $pdo->prepare("INSERT INTO simulation_snapshots (snapshot_id, scenario, state_json, created_at) VALUES (?, ?, ?, NOW())");
        $stmt->execute([$snapshotId, $scenario, $stateJson]);

        echo json_encode([
            'status' => 'success',
            'snapshot_id' => $snapshotId,
            'data' => [
                'predicted_occupancy' => $predictedOccupancy,
                'predicted_congestion' => $predictedCongestion,
                'predicted_travel_increase' => $predictedTravelIncrease
            ]
        ]);
    } catch (\Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
}
