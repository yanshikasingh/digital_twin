<?php
/**
 * Digital Twin domain routes dispatch handler.
 */

use App\Presentation\Controllers\TwinController;
use App\Application\DigitalTwin\TwinApplicationService;
use App\Domain\DigitalTwin\Services\TwinSynchronizationService;
use App\Infrastructure\Database\Repositories\MySQLWarehouseRepository;
use App\Infrastructure\Database\Repositories\MySQLFleetRepository;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'twin') {
        return false;
    }

    $whRepo = new MySQLWarehouseRepository($pdo);
    $fleetRepo = new MySQLFleetRepository($pdo);
    $syncService = new TwinSynchronizationService($whRepo, $fleetRepo);
    $appService = new TwinApplicationService($syncService);
    $controller = new TwinController($appService);

    if ($method === 'GET') {
        if ($id === 'state' || $id === null) {
            $controller->getLiveState();
            return true;
        }
        if ($id === 'refresh') {
            $controller->refreshLiveState();
            return true;
        }
    }
    return false;
};
