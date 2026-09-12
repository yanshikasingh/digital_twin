<?php
namespace App\Domain\Logistics;

/**
 * Pure Domain Entity representing an AGV / Forklift Fleet Vehicle.
 * Free of SQL, HTTP, or WebSockets dependencies.
 */
class Vehicle {
    private int $id;
    private string $code;
    private string $type; // 'AGV', 'AMR', 'Forklift'
    private float $batteryLevel; // 0.0 - 100.0
    private string $status; // 'idle', 'moving', 'charging', 'error'
    private float $maxPayloadKg;
    private float $currentSpeed;

    public function __construct(
        int $id,
        string $code,
        string $type = 'AGV',
        float $batteryLevel = 100.0,
        string $status = 'idle',
        float $maxPayloadKg = 1000.0,
        float $currentSpeed = 0.0
    ) {
        $this->id = $id;
        $this->code = $code;
        $this->type = $type;
        $this->batteryLevel = max(0.0, min(100.0, $batteryLevel));
        $this->status = $status;
        $this->maxPayloadKg = $maxPayloadKg;
        $this->currentSpeed = $currentSpeed;
    }

    public function getId(): int {
        return $this->id;
    }

    public function getCode(): string {
        return $this->code;
    }

    public function getType(): string {
        return $this->type;
    }

    public function getBatteryLevel(): float {
        return $this->batteryLevel;
    }

    public function getStatus(): string {
        return $this->status;
    }

    public function isLowBattery(float $threshold = 20.0): bool {
        return $this->batteryLevel <= $threshold;
    }

    public function getMaxPayloadKg(): float {
        return $this->maxPayloadKg;
    }

    public function getCurrentSpeed(): float {
        return $this->currentSpeed;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'type' => $this->type,
            'battery_level' => $this->batteryLevel,
            'status' => $this->status,
            'low_battery' => $this->isLowBattery(),
            'max_payload_kg' => $this->maxPayloadKg,
            'current_speed' => $this->currentSpeed
        ];
    }
}
