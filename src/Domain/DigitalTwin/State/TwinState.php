<?php
namespace App\Domain\DigitalTwin\State;

use App\Domain\DigitalTwin\Entities\RackTwin;
use App\Domain\DigitalTwin\Entities\VehicleTwin;

/**
 * Pure In-Memory Digital Twin State Snapshot Container.
 * Storage-agnostic and free of SQL, HTTP, or WebSockets logic.
 */
class TwinState {
    private int $timestamp;
    private array $racks = []; // rack_id => RackTwin
    private array $vehicles = []; // vehicle_id => VehicleTwin
    private array $ambientTelemetry = [];

    public function __construct(int $timestamp = 0, array $ambientTelemetry = []) {
        $this->timestamp = $timestamp > 0 ? $timestamp : time();
        $this->ambientTelemetry = $ambientTelemetry;
    }

    public function getTimestamp(): int {
        return $this->timestamp;
    }

    public function setRackTwin(RackTwin $rack): void {
        $this->racks[$rack->getRackId()] = $rack;
    }

    public function getRackTwin(int $rackId): ?RackTwin {
        return $this->racks[$rackId] ?? null;
    }

    public function getAllRackTwins(): array {
        return array_values($this->racks);
    }

    public function setVehicleTwin(VehicleTwin $vehicle): void {
        $this->vehicles[$vehicle->getVehicleId()] = $vehicle;
    }

    public function getVehicleTwin(int $vehicleId): ?VehicleTwin {
        return $this->vehicles[$vehicleId] ?? null;
    }

    public function getAllVehicleTwins(): array {
        return array_values($this->vehicles);
    }

    public function setAmbientTelemetry(array $telemetry): void {
        $this->ambientTelemetry = $telemetry;
    }

    public function getAmbientTelemetry(): array {
        return $this->ambientTelemetry;
    }

    /**
     * Deep clone state for non-mutating simulation scenario execution.
     */
    public function clone(): self {
        $cloned = new self($this->timestamp, $this->ambientTelemetry);
        foreach ($this->racks as $id => $rack) {
            $cloned->racks[$id] = clone $rack;
        }
        foreach ($this->vehicles as $id => $vehicle) {
            $cloned->vehicles[$id] = clone $vehicle;
        }
        return $cloned;
    }

    public function toArray(): array {
        return [
            'timestamp' => $this->timestamp,
            'racks' => array_map(fn(RackTwin $r) => $r->toArray(), array_values($this->racks)),
            'vehicles' => array_map(fn(VehicleTwin $v) => $v->toArray(), array_values($this->vehicles)),
            'ambient_telemetry' => $this->ambientTelemetry
        ];
    }
}
