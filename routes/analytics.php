<?php
/**
 * routes/analytics.php
 * Analytics & AI Intelligence domain routes dispatch handler.
 */

use App\Controllers\AnalyticsController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'analytics') {
        return false;
    }

    $controller = new AnalyticsController($pdo);

    if ($method === 'GET') {
        if ($id === 'overview' || $id === null) {
            $controller->getOverview();
            return true;
        }
    }

    return false;
};
