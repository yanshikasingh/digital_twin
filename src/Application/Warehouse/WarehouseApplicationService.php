<?php
namespace App\Application\Warehouse;

use App\Infrastructure\Database\Repositories\MySQLWarehouseRepository;

/**
 * Application Service for Warehouse domain use cases.
 * Orchestrates repository access and domain transformations.
 */
class WarehouseApplicationService {
    private MySQLWarehouseRepository $repository;

    public function __construct(MySQLWarehouseRepository $repository) {
        $this->repository = $repository;
    }

    public function getAllWarehouses(): array {
        return $this->repository->findAllWarehouses();
    }

    public function getZoneTemplates(): array {
        return $this->repository->findTemplates();
    }

    public function getStorageProfiles(): array {
        return $this->repository->findStorageProfiles();
    }

    public function getWarehouseDetails(int $id): ?array {
        return $this->repository->findWarehouseDetails($id);
    }
}
