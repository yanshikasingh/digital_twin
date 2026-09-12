<?php
/**
 * routes/logistics.php
 * Logistics & Carrier domain routes dispatch handler.
 */

use App\Controllers\LogisticsController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'logistics') {
        return false;
    }

    $controller = new LogisticsController($pdo);

    if ($method === 'GET') {
        if ($id === 'overview' || $id === null) {
            $controller->getOverview();
            return true;
        }
        if ($id === 'shipments') {
            $controller->getShipments();
            return true;
        }
        if ($id === 'carriers') {
            $controller->getCarriers();
            return true;
        }
        if ($id === 'routes') {
            $controller->getRoutes();
            return true;
        }
    }

    if ($method === 'POST') {
        if ($id === 'shipments') {
            $controller->createShipment();
            return true;
        }
    }

    return false;
};
