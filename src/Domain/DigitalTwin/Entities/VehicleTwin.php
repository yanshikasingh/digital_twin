<?php
namespace App\Domain\DigitalTwin\Entities;

/**
 * Digital Twin Entity representing an AGV / Forklift Fleet Vehicle.
 */
class VehicleTwin {
    private int $vehicleId;
    private string $vehicleCode;
    private array $position; // ['x' => float, 'y' => float, 'z' => float]
    private float $heading; // 0.0 - 360.0 degrees
    private float $speed;
    private float $batteryPct;
    private ?string $activeTaskId;

    public function __construct(
        int $vehicleId,
        string $vehicleCode,
        array $position = ['x' => 0.0, 'y' => 0.0, 'z' => 0.0],
        float $heading = 0.0,
        float $speed = 0.0,
        float $batteryPct = 100.0,
        ?string $activeTaskId = null
    ) {
        $this->vehicleId = $vehicleId;
        $this->vehicleCode = $vehicleCode;
        $this->position = $position;
        $this->heading = $heading;
        $this->speed = $speed;
        $this->batteryPct = $batteryPct;
        $this->activeTaskId = $activeTaskId;
    }

    public function getVehicleId(): int {
        return $this->vehicleId;
    }

    public function getVehicleCode(): string {
        return $this->vehicleCode;
    }

    public function getPosition(): array {
        return $this->position;
    }

    public function getHeading(): float {
        return $this->heading;
    }

    public function getSpeed(): float {
        return $this->speed;
    }

    public function getBatteryPct(): float {
        return $this->batteryPct;
    }

    public function getActiveTaskId(): ?string {
        return $this->activeTaskId;
    }

    public function updatePosition(array $newPosition, float $heading, float $speed): void {
        $this->position = $newPosition;
        $this->heading = $heading;
        $this->speed = $speed;
    }

    public function toArray(): array {
        return [
            'vehicle_id' => $this->vehicleId,
            'vehicle_code' => $this->vehicleCode,
            'position' => $this->position,
            'heading' => $this->heading,
            'speed' => $this->speed,
            'battery_pct' => $this->batteryPct,
            'active_task_id' => $this->activeTaskId
        ];
    }
}
