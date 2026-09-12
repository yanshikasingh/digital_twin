<?php
/**
 * routes/settings.php
 * Settings & Configuration domain routes dispatch handler.
 */

use App\Controllers\SettingsController;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'settings') {
        return false;
    }

    $controller = new SettingsController($pdo);

    if ($method === 'GET') {
        $controller->getAll();
        return true;
    }

    if ($method === 'POST' || $method === 'PUT') {
        $controller->updateSettings();
        return true;
    }

    return false;
};
