<?php
/**
 * Warehouse Facility domain routes dispatch handler.
 */

use App\Controllers\WarehouseFacilityController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    $controller = new WarehouseFacilityController($pdo);

    if ($method === 'GET') {
        if ($resource === 'warehouse-overview') {
            $controller->getWarehouseOverview();
            return true;
        }
        if ($resource === 'warehouse-zones') {
            $controller->getWarehouseZones();
            return true;
        }
        if ($resource === 'warehouse-racks') {
            $controller->getWarehouseRacks();
            return true;
        }
        if ($resource === 'warehouse-locations') {
            $controller->getWarehouseLocations();
            return true;
        }
        if ($resource === 'warehouse-docks') {
            $controller->getWarehouseDocks();
            return true;
        }
        if ($resource === 'warehouse-equipment') {
            $controller->getWarehouseEquipment();
            return true;
        }
        if ($resource === 'warehouse-staff') {
            $controller->getWarehouseStaff();
            return true;
        }
        if ($resource === 'warehouse-analytics') {
            $controller->getWarehouseAnalytics();
            return true;
        }
        if ($resource === 'warehouse-operations') {
            $controller->getWarehouseOperations();
            return true;
        }
        if ($resource === 'warehouse-maintenance') {
            $controller->getWarehouseMaintenance();
            return true;
        }
        if ($resource === 'warehouse-documents') {
            $controller->getWarehouseDocuments();
            return true;
        }
    }
    return false;
};
