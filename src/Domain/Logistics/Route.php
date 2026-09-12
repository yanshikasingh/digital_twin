<?php
namespace App\Domain\Logistics;

/**
 * Pure Domain Entity representing a Vehicle Routing Path.
 */
class Route {
    private int $id;
    private int $vehicleId;
    private array $waypoints; // array of ['x' => float, 'y' => float, 'z' => float]
    private float $totalDistance;
    private float $speedLimit;

    public function __construct(
        int $id,
        int $vehicleId,
        array $waypoints = [],
        float $totalDistance = 0.0,
        float $speedLimit = 2.0
    ) {
        $this->id = $id;
        $this->vehicleId = $vehicleId;
        $this->waypoints = $waypoints;
        $this->totalDistance = $totalDistance;
        $this->speedLimit = $speedLimit;
    }

    public function getId(): int {
        return $this->id;
    }

    public function getVehicleId(): int {
        return $this->vehicleId;
    }

    public function getWaypoints(): array {
        return $this->waypoints;
    }

    public function getTotalDistance(): float {
        return $this->totalDistance;
    }

    public function getSpeedLimit(): float {
        return $this->speedLimit;
    }

    public function estimateTravelTimeSeconds(): float {
        if ($this->speedLimit <= 0.0) return 0.0;
        return $this->totalDistance / $this->speedLimit;
    }

    public function toArray(): array {
        return [
            'id' => $this->id,
            'vehicle_id' => $this->vehicleId,
            'waypoints' => $this->waypoints,
            'total_distance' => $this->totalDistance,
            'speed_limit' => $this->speedLimit,
            'estimated_travel_time_sec' => $this->estimateTravelTimeSeconds()
        ];
    }
}
