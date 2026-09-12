<?php
/**
 * Warehouse domain routes dispatch handler.
 */

use App\Controllers\WarehouseController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    $controller = new WarehouseController($pdo);

    if ($method === 'GET') {
        if ($resource === 'templates') {
            $controller->listTemplates();
            return true;
        }
        if ($resource === 'storage-profiles') {
            $controller->listStorageProfiles();
            return true;
        }
        if ($resource === 'warehouses') {
            if ($id !== null && is_numeric($id)) {
                $controller->getWarehouseDetails((int)$id);
            } else {
                $controller->listWarehouses();
            }
            return true;
        }
    }

    if ($method === 'PUT' || $method === 'POST' || $method === 'PATCH') {
        if ($resource === 'warehouses' && $id !== null) {
            $controller->updateWarehouseDimensions($id);
            return true;
        }
    }
    return false;
};
