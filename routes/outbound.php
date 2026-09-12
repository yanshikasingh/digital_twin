<?php
/**
 * routes/outbound.php
 * Outbound domain routes dispatch handler.
 */

use App\Controllers\OutboundController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'outbound') {
        return false;
    }

    $controller = new OutboundController($pdo);

    if ($method === 'GET') {
        if ($id === 'overview' || $id === null) {
            $controller->getOverview();
            return true;
        }
        if ($id === 'orders') {
            $controller->getOrders();
            return true;
        }
        if ($id === 'waves') {
            $controller->getWaves();
            return true;
        }
        if ($id === 'picking') {
            $controller->getPickingTasks();
            return true;
        }
        if ($id === 'packing') {
            $controller->getPackingStations();
            return true;
        }
        if ($id === 'shipments' || $id === 'bol') {
            $controller->getShipments();
            return true;
        }
    }

    if ($method === 'POST') {
        if ($id === 'orders') {
            $controller->createOrder();
            return true;
        }
        if ($id === 'advance' && $action !== null) {
            $controller->advanceOrderStatus($action);
            return true;
        }
        if ($action === 'advance') {
            $controller->advanceOrderStatus($id);
            return true;
        }
    }

    return false;
};
