<?php
namespace App\Application\Logistics;

use App\Infrastructure\Database\Repositories\MySQLFleetRepository;

/**
 * Application Service for Logistics & Fleet domain use cases.
 */
class FleetApplicationService {
    private MySQLFleetRepository $repository;

    public function __construct(MySQLFleetRepository $repository) {
        $this->repository = $repository;
    }

    public function getFleetVehicles(): array {
        return $this->repository->findAllVehicles();
    }

    public function getWarehouseWorkers(): array {
        return $this->repository->findAllWorkers();
    }

    public function getWarehouseTasks(): array {
        return $this->repository->findAllTasks();
    }

    public function getWarehouseMissions(): array {
        return $this->repository->findAllMissions();
    }

    public function getDockDoors(): array {
        return $this->repository->findAllDockDoors();
    }
}
