<?php
/**
 * Inventory domain routes dispatch handler.
 */

use App\Controllers\InventoryController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    $controller = new InventoryController($pdo);

    if ($method === 'GET') {
        if ($resource === 'products') {
            $controller->listProducts();
            return true;
        }
        if ($resource === 'product-profiles') {
            $controller->listProductProfiles();
            return true;
        }
        if ($resource === 'inventory-locations') {
            $controller->listInventoryLocations();
            return true;
        }
        if ($resource === 'inventory-movements') {
            $controller->listInventoryMovements();
            return true;
        }
        if ($resource === 'inventory-statistics') {
            $controller->getInventoryStatistics();
            return true;
        }
        if ($resource === 'inventory-overview') {
            $controller->getInventoryOverview();
            return true;
        }
        if ($resource === 'inventory-stock') {
            $controller->getStockLevels();
            return true;
        }
        if ($resource === 'inventory-batches') {
            $controller->listInventoryBatches();
            return true;
        }
        if ($resource === 'inventory-reorder') {
            $controller->listReorderNeeds();
            return true;
        }
    }
    return false;
};
