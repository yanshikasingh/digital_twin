<?php
namespace App\Domain\DigitalTwin\Services;

use App\Domain\DigitalTwin\Entities\RackTwin;
use App\Domain\DigitalTwin\Entities\VehicleTwin;
use App\Domain\DigitalTwin\State\TwinState;
use App\Infrastructure\Database\Repositories\MySQLWarehouseRepository;
use App\Infrastructure\Database\Repositories\MySQLFleetRepository;

/**
 * Synchronization Service mapping repository data into TwinState snapshots.
 */
class TwinSynchronizationService {
    private MySQLWarehouseRepository $warehouseRepo;
    private MySQLFleetRepository $fleetRepo;

    public function __construct(
        MySQLWarehouseRepository $warehouseRepo,
        MySQLFleetRepository $fleetRepo
    ) {
        $this->warehouseRepo = $warehouseRepo;
        $this->fleetRepo = $fleetRepo;
    }

    public function buildLiveStateSnapshot(): TwinState {
        $state = new TwinState(time());

        // Sync Fleet Vehicles
        $vehicles = $this->fleetRepo->findAllVehicles();
        foreach ($vehicles as $v) {
            $vTwin = new VehicleTwin(
                (int)$v['id'],
                $v['vehicle_code'],
                [
                    'x' => (float)($v['x'] ?? 0.0),
                    'y' => (float)($v['y'] ?? 0.0),
                    'z' => (float)($v['z'] ?? 0.0)
                ],
                (float)($v['heading'] ?? 0.0),
                (float)($v['speed'] ?? 0.0),
                (float)($v['battery_pct'] ?? 100.0),
                $v['active_task_id'] ?? null
            );
            $state->setVehicleTwin($vTwin);
        }

        // Sync Warehouse Racks (from default warehouse ID 1)
        $whDetails = $this->warehouseRepo->findWarehouseDetails(1);
        if ($whDetails && isset($whDetails['entities'])) {
            foreach ($whDetails['entities'] as $entity) {
                if ($entity['entity_type'] === 'rack') {
                    $rTwin = new RackTwin(
                        (int)$entity['id'],
                        $entity['metadata']['name'] ?? ('RACK-' . $entity['id']),
                        50.0, // Default occupancy %
                        500.0, // Default load kg
                        5000.0,
                        'operational'
                    );
                    $state->setRackTwin($rTwin);
                }
            }
        }

        return $state;
    }
}
