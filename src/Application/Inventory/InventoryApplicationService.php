<?php
namespace App\Application\Inventory;

use App\Infrastructure\Database\Repositories\MySQLInventoryRepository;

/**
 * Application Service for Inventory domain use cases.
 */
class InventoryApplicationService {
    private MySQLInventoryRepository $repository;

    public function __construct(MySQLInventoryRepository $repository) {
        $this->repository = $repository;
    }

    public function getAllProducts(): array {
        return $this->repository->findAllProducts();
    }

    public function getProductProfiles(): array {
        return $this->repository->findProductProfiles();
    }

    public function getInventoryLocations(): array {
        return $this->repository->findInventoryLocations();
    }

    public function getInventoryMovements(int $limit = 100): array {
        return $this->repository->findInventoryMovements($limit);
    }

    public function getInventoryStatistics(): array {
        return $this->repository->calculateInventoryStatistics();
    }

    public function getInventoryOverview(): array {
        return $this->repository->findInventoryOverview();
    }

    public function getStockLevels(array $filters = []): array {
        return $this->repository->findStockLevels($filters);
    }

    public function getInventoryBatches(): array {
        return $this->repository->findInventoryBatches();
    }

    public function getReorderNeeds(): array {
        return $this->repository->findReorderNeeds();
    }
}
