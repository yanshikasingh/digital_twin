<?php
/**
 * routes/suppliers.php
 * Suppliers domain routes dispatch handler.
 */

use App\Controllers\SupplierController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'suppliers') {
        return false;
    }

    $controller = new SupplierController($pdo);

    if ($method === 'GET') {
        if ($id === 'overview' || $id === null) {
            $controller->getOverview();
            return true;
        }
        if ($id === 'list' || $id === 'directory') {
            $controller->getSuppliers();
            return true;
        }
        if ($id === 'pos' || $id === 'orders') {
            $controller->getPurchaseOrders();
            return true;
        }
    }

    if ($method === 'POST') {
        if ($id === 'create' || $id === 'list' || $id === null) {
            $controller->createSupplier();
            return true;
        }
    }

    return false;
};
