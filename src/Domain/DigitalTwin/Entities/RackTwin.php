<?php
namespace App\Domain\DigitalTwin\Entities;

/**
 * Digital Twin Entity representing a Storage Rack.
 */
class RackTwin {
    private int $rackId;
    private string $rackCode;
    private float $occupancyPercentage;
    private float $currentLoadKg;
    private float $maxLoadKg;
    private string $status; // 'operational', 'maintenance', 'overloaded', 'empty'

    public function __construct(
        int $rackId,
        string $rackCode,
        float $occupancyPercentage = 0.0,
        float $currentLoadKg = 0.0,
        float $maxLoadKg = 5000.0,
        string $status = 'operational'
    ) {
        $this->rackId = $rackId;
        $this->rackCode = $rackCode;
        $this->occupancyPercentage = max(0.0, min(100.0, $occupancyPercentage));
        $this->currentLoadKg = $currentLoadKg;
        $this->maxLoadKg = $maxLoadKg;
        $this->status = $status;
    }

    public function getRackId(): int {
        return $this->rackId;
    }

    public function getRackCode(): string {
        return $this->rackCode;
    }

    public function getOccupancyPercentage(): float {
        return $this->occupancyPercentage;
    }

    public function getCurrentLoadKg(): float {
        return $this->currentLoadKg;
    }

    public function isOverloaded(): bool {
        return $this->currentLoadKg > $this->maxLoadKg;
    }

    public function getStatus(): string {
        return $this->isOverloaded() ? 'overloaded' : $this->status;
    }

    public function toArray(): array {
        return [
            'rack_id' => $this->rackId,
            'rack_code' => $this->rackCode,
            'occupancy_pct' => $this->occupancyPercentage,
            'current_load_kg' => $this->currentLoadKg,
            'max_load_kg' => $this->maxLoadKg,
            'status' => $this->getStatus(),
            'is_overloaded' => $this->isOverloaded()
        ];
    }
}
