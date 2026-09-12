<?php
/**
 * Logistics & Fleet domain routes dispatch handler.
 */

use App\Controllers\FleetController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'fleet') {
        return false;
    }

    $controller = new FleetController($pdo);

    if ($method === 'GET') {
        if ($id === 'overview' || $id === null) {
            $controller->getOverview();
            return true;
        }
        if ($id === 'vehicles') {
            $controller->listFleetVehicles();
            return true;
        }
        if ($id === 'workers') {
            $controller->listWarehouseWorkers();
            return true;
        }
        if ($id === 'tasks') {
            $controller->listWarehouseTasks();
            return true;
        }
        if ($id === 'missions') {
            $controller->listWarehouseMissions();
            return true;
        }
        if ($id === 'docks') {
            $controller->listDockDoors();
            return true;
        }
    }
    return false;
};
