<?php
namespace App\Application\Warehouse;

use App\Infrastructure\Database\Repositories\MySQLWarehouseFacilityRepository;

/**
 * Application Service for the Warehouse Facility module (structure & configuration).
 */
class WarehouseFacilityApplicationService {
    private MySQLWarehouseFacilityRepository $repository;

    public function __construct(MySQLWarehouseFacilityRepository $repository) {
        $this->repository = $repository;
    }

    public function getWarehouseOverview(): array {
        return $this->repository->findWarehouseOverview();
    }

    public function getWarehouseZones(): array {
        return $this->repository->findWarehouseZones();
    }

    public function getWarehouseRacks(): array {
        return $this->repository->findWarehouseRacks();
    }

    public function getWarehouseLocations(array $filters = []): array {
        return $this->repository->findWarehouseLocations($filters);
    }

    public function getWarehouseDocks(): array {
        return $this->repository->findWarehouseDocks();
    }

    public function getWarehouseEquipment(): array {
        return $this->repository->findWarehouseEquipment();
    }

    public function getWarehouseStaff(): array {
        return $this->repository->findWarehouseStaff();
    }

    public function getWarehouseAnalytics(): array {
        return $this->repository->findWarehouseAnalytics();
    }

    public function getWarehouseOperations(): array {
        return $this->repository->findWarehouseOperations();
    }

    public function getWarehouseMaintenance(): array {
        return $this->repository->findWarehouseMaintenance();
    }

    public function getWarehouseDocuments(): array {
        return $this->repository->findWarehouseDocuments();
    }
}
