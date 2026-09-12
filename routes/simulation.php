<?php
/**
 * Simulation domain routes dispatch handler.
 */

use App\Presentation\Controllers\SimulationController;
use App\Application\Simulation\SimulationApplicationService;
use App\Domain\Simulation\Engine\SimulationEngine;
use App\Application\DigitalTwin\TwinApplicationService;
use App\Domain\DigitalTwin\Services\TwinSynchronizationService;
use App\Infrastructure\Database\Repositories\MySQLWarehouseRepository;
use App\Infrastructure\Database\Repositories\MySQLFleetRepository;

return function (PDO $pdo, string $resource, ?string $id, string $method, ?string $action = null) {
    if ($resource !== 'simulation') {
        return false;
    }

    $whRepo = new MySQLWarehouseRepository($pdo);
    $fleetRepo = new MySQLFleetRepository($pdo);
    $syncService = new TwinSynchronizationService($whRepo, $fleetRepo);
    $twinAppService = new TwinApplicationService($syncService);
    $engine = new SimulationEngine();
    $simAppService = new SimulationApplicationService($engine, $twinAppService);
    $controller = new SimulationController($simAppService);

    if ($method === 'POST') {
        $controller->runSimulation();
        return true;
    }
    return false;
};
